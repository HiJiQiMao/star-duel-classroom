// Repeated real matches, keeping the same offline tab, timer, hall and class.
// In particular, a score-based winner must never leak into an HP prize draw.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [file='index.html',out='dist/hero-series',engine='chrome',cycles='4']=process.argv.slice(2);
const key='starDuel.constellation.v1.local',names=['红枫','蓝鲸'];
const sample={teams:names.map((name,i)=>({name,hero:i?'nova03':'nova00',members:[{name:'',face:i}]})),
 rules:{timer:0,goal:8,pace:.75},silkRules:{kind:'duel',goal:1,timer:0,reward:'auto'},
 history:[],current:'hero-series',sound:false,music:false,announcer:'off',
 decks:[{name:'快速计算',id:'hero-series',tag:'口算',list:Array.from({length:40},(_,i)=>[`${i+5} + 2 = ?`,String(i+7),'2','3','4','加上二。'])}]};
async function run(){
 assert.ok(Number.isSafeInteger(+cycles)&&+cycles>0);
 fs.mkdirSync(out,{recursive:true});
 const b=await launch(engine),p=await launch.page(b,{offline:true,hasTouch:true,viewport:{width:1280,height:720}});
 const cdp=b.browserType().name()==='chromium'?await p.context().newCDPSession(p):null;
 const errors=[],rounds=[],ranked=[],archive=[],rollup=names.map(()=>({wins:0,losses:0,draws:0,score:0}));
 const started=Date.now();let active='',remember='',taps=0,undos=0,visits=0;
 p.setDefaultTimeout(16000);
 p.on('pageerror',e=>errors.push(e.message.slice(0,220)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,170))});
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url().slice(0,100))});
 const button=(action,value)=>p.locator(`[data-do="${action}"]${value==null?'':`[data-v=${JSON.stringify(String(value))}]`}:visible`).first();
 const tap=(action,value)=>button(action,value).tap();
 const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const hp=async(...left)=>assert.deepEqual(await p.locator('.forceTrack').evaluateAll(items=>items.map(m=>Number(m.getAttribute('aria-valuenow')))),left);
 async function begin(mode,goal,rule){
  const opts=[mode,goal,rule].join('/');
  if(remember===opts)await tap('again');
  else{
   if(remember)await tap('hall');
   await tap('mode',mode);await tap('rules');await p.fill('#customGoal',String(goal));
   await tap('setRule',(mode==='rush'?'rushFinish:':'duelFinish:')+JSON.stringify(rule));await tap('saveRules');
   await tap('lock',0);await tap('lock',1);
  }
  await tap('startNow');await p.locator('#board0 .ans:enabled').first().waitFor();
  if(rule==='hp')await hp(...Array(2).fill(10*(goal+Math.floor(goal/3))));
  else{await hp();assert.deepEqual(await p.locator('.questionRail span').allTextContents(),Array(2).fill('进度 0 / '+goal))}
  active=mode;remember=opts;
 }
 async function answer(i,right=true){
  const board=p.locator('#board'+i);await board.locator('.ans:enabled').first().waitFor();
  const label=await board.locator('.questionText').innerText();
  assert.match(label,/^\d+ \+ 2 = \?$/);
  const value=right?parseInt(label,10)+2:2;
  await board.locator('.ans:enabled span').filter({hasText:new RegExp('^'+value+'$')}).tap();taps++;
 }
 async function correct(i){
  await tap('pause');await tap('undo',i);await tap('resume');undos++;
 }
 async function draw(action,who,kind){
  await tap(action);assert.equal(await p.inputValue('#rwSrcSel'),'result:'+kind);
  assert.deepEqual(await p.locator('#rwTargetSel option').allTextContents(),who);
  await p.keyboard.press('Escape');await p.locator('#modal[open]').waitFor({state:'hidden'});
 }
 async function end(){await tap('pause');await tap('end');await tap('yes')}
 async function result(reason,scores,left,expected,absent=-1){
  await p.locator('.stage.result').waitFor();const state=await read(),r=state.history[0];
  assert.equal(r.mode,active);assert.equal(r.reason,reason);assert.equal(r.finish,left?'hp':'score');
  assert.equal(!!r.perfectWin,remember.endsWith('/first'));assert.deepEqual(r.sides.map(s=>s.score),scores);
  if(left){
   assert.deepEqual(r.objective.left,left);
   assert.deepEqual((await p.locator('.cardStats .points strong').allTextContents()).map(Number),left);
   for(const [i,s] of r.sides.entries()){
    let dealt=0,hits=0,streak=0;
    for(const a of s.log){
     if(a.missed){assert.equal(a.chosen,'');continue}
     if(!a.right){streak=0;assert.ok(!a.damage);continue}
     hits++;streak++;
     const power=hits%3===0?20:streak>1?15:10;
     assert.equal(a.power,power);assert.equal(a.damage,Math.min(power,r.objective.max-dealt));dealt+=a.damage;
    }
    assert.equal(left[1-i],r.objective.max-dealt);
   }
  }else assert.ok(r.sides.every(s=>s.log.every(q=>q.damage==null)));
  assert.ok(!archive.includes(r.id));archive.unshift(r.id);archive.length=Math.min(30,archive.length);
  assert.deepEqual(state.history.map(record=>record.id),archive);
  assert.equal(await p.locator('.winnerLine h1').innerText(),expected==='blank'?'本局无人得分':expected==='tie'?'平局':names[expected]+'胜利');
  if(expected==='blank')assert.equal(await button('drawReward').count(),0);
  else{
   ranked.unshift(r.id);
   for(const [i,row] of rollup.entries()){
    assert.equal(!!r.sides[i].inactive,i===absent);if(i===absent)continue;
    row[expected==='tie'?'draws':expected===i?'wins':'losses']++;
    row.score+=5+(expected===i?15:0)+Math.min(20,Math.floor(scores[i]/10));
   }
   if(expected==='tie')await draw('drawReward',names,'all');
   else{
    await draw('drawReward',[names[expected]],'win');
    if(absent===-1)await draw('drawPenalty',[names[1-expected]],'lose');
    else assert.equal(await button('drawPenalty').count(),0);
   }
  }
  assert.equal(state.points.matches,ranked.length);assert.deepEqual(state.points.ids,ranked.slice(0,30));
  for(const [i,row] of rollup.entries())for(const k of Object.keys(row))assert.equal(state.points.groups[names[i]]?.[k]||0,row[k],names[i]+' '+k);
  assert.deepEqual(errors,[]);
  const metrics=await p.evaluate(()=>({elements:document.getElementsByTagName('*').length,canvases:document.querySelectorAll('canvas').length}));
  if(cdp){
   // No forced collection. Browser process memory is distinct from JS heap.
   const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage');
   metrics.heapMiB=Math.round(usedSize/1048576*10)/10;
   if(Number.isFinite(backingStorageSize))metrics.backingMiB=Math.round(backingStorageSize/1048576*10)/10;
  }
  rounds.push({id:rounds.length+1,scenario:remember,reason,scores,left,expected,absent,...metrics});
  console.log('OK',rounds.length,remember,reason,scores,left??'',expected);
 }
 async function fittingRoom(){
  const before=await read();await tap('hall');remember='';await tap('silkSetup');await tap('silkStart');
  for(const i of [0,1]){
   const board=p.locator('#silkLane'+i),label=await board.locator('h2').innerText();
   await board.locator('.silkOption span').filter({hasText:new RegExp('^'+(parseInt(label,10)+2)+'$')}).tap();
  }
  await p.locator('.silkResult').waitFor();assert.deepEqual(await p.locator('.silkStat strong').allTextContents(),['10 分','10 分']);
  await tap('silkHall');await p.locator('.starHall').waitFor();const after=await read();
  for(const k of ['rules','points','history'])assert.deepEqual(after[k],before[k]);
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.silk.class.'))),[]);visits++;
 }
 try{
  await p.addInitScript(([k,data])=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(data))},[key,sample]);
  await p.goto(pathToFileURL(path.resolve(file)).href);await tap('enterGame');
  for(let n=0;n<+cycles;n++){
   await begin('classic',8,'hp');await answer(0);await answer(1);await answer(0);await answer(0);await hp(90,55);
   await correct(0);await hp(90,75);await answer(0);await answer(0);await answer(0);await answer(0);await answer(0);
   await result('血量清零',[90,10],[90,0],0);
   await begin('classic',8,'hp');await answer(0);await answer(0,false);await answer(1);await answer(1);await answer(0);await end();
   await result('老师结算',[20,20],[75,80],1);
   await begin('classic',8,'hp');await answer(1);await answer(0);await end();await result('老师结算',[10,10],[90,90],'tie');
   await begin('classic',8,'hp');await answer(0,false);await end();await result('老师结算',[0,0],[100,100],'blank');
   await begin('rush',3,'hp');await answer(1);await correct('both');await hp(40,40);
   for(let i=0;i<3;i++)await answer(0);
   await result('血量清零',[40,0],[40,0],0,1);
   await begin('rush',3,'hp');await answer(1);await answer(0);await answer(1);
   await result('抢答结束',[10,20],[15,30],1);
   await begin('classic',2,'score');await answer(0,false);await answer(1);await answer(0);await answer(1);
   await result('双方完成',[10,20],null,1);
   await begin('classic',2,'first');await answer(0);await answer(1);await answer(0);await result('率先满分',[20,10],null,0);
   await begin('classic',16,'hp');
   for(let j=0;j<8;j++){await answer(0);if(j!==7)await answer(1);if(j!==7)await answer(0,false)}
   await end();await result('老师结算',[100,90],[100,110],1);
   if(!n)await p.screenshot({path:path.join(out,'lower-score-wins.jpg'),quality:95});
   await fittingRoom();
  }
  const before=await read();await p.reload();await tap('enterGame');await tap('classTools');await tap('history');
  await p.locator('.record').first().waitFor();const reopened=await read();
  for(const k of ['points','rules','history'])assert.deepEqual(reopened[k],before[k]);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,{seconds:Math.round((Date.now()-started)/1000),rounds:rounds.length,ranked:ranked.length,taps,undos,visits,history:archive.length,errors});
 }catch(err){
  await p.screenshot({path:path.join(out,'failed.jpg')}).catch(()=>{});
  console.error(errors,await p.locator('body').innerText({timeout:900}).then(s=>s.slice(-350)).catch(()=>''));throw err;
 }finally{fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(rounds,null,2)+'\n');await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,820));process.exitCode=1});
