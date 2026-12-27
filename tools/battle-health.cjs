// Exercise the exported document through its real controls, not a reimplemented
// battle loop. The only fixture is a small, predictable arithmetic bank.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [file='dist/index.html',out='dist/battle-health',engine='chrome',option]=process.argv.slice(2);
const storage='starDuel.constellation.v1.local',errors=[],url=pathToFileURL(path.resolve(file)).href;
const fixture={teams:[{hero:'nova00',name:'赤焰队',members:[]},{hero:'nova03',name:'冰霜队',members:[]}],
 rules:{goal:8,timer:90,finish:'score'},history:[],current:'arithmetic',sound:false,music:false,
 decks:[{id:'arithmetic',name:'快乐口算',tag:'数学',list:Array.from({length:36},(_,i)=>[`${i+3} + 6 = ?`,String(i+9),'2','3','4','先算个位。'])}]};
fs.mkdirSync(out,{recursive:true});
const frames=[[1280,720],[1920,1080],[1366,768],[1024,768],[800,450],[844,390],[390,844],[320,568]];
async function run(){
 const browser=await launch(engine),p=await launch.page(browser,{viewport:{width:1280,height:720},offline:true,hasTouch:true,acceptDownloads:true});
 p.setDefaultTimeout(13000);
 p.on('pageerror',e=>errors.push(e.message.slice(0,220)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,230))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,100))});
 const shot=id=>p.screenshot({path:path.join(out,id+'.jpg'),quality:95});
 const button=(id,v)=>p.locator('button[data-do="'+id+'"]'+(v===undefined?'':'[data-v='+JSON.stringify(String(v))+']')+':visible').first();
 const tap=(id,v)=>button(id,v).tap();
 const ready=sel=>p.locator(sel).first().waitFor();
 const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),storage);
 const setting=(name,value)=>tap('setRule',name+':'+JSON.stringify(value));
 async function rules(n,changes={},snapshot=false){
  await tap('rules');await p.fill('#customGoal',String(n));
  for(const [key,value] of Object.entries(changes)){
   await setting(key,value);
   assert.equal(await button('setRule',key+':'+JSON.stringify(value)).getAttribute('aria-pressed'),'true');
  }
  if(snapshot){await p.waitForTimeout(330);await shot('settings')}
  await tap('saveRules');
 }
 async function start(kind='classic',intro=false){
  await tap('lock',0);if(kind!=='solo')await tap('lock',1);
  if(intro){await p.waitForTimeout(605);await shot('intro')}
  await tap('startNow');await ready('#board0 .ans:enabled');
 }
 async function answer(i,right=true){
  const b=p.locator('#board'+i);await b.locator('.ans:enabled').first().waitFor();
  const value=right?String(parseInt(await b.locator('.questionText').innerText())+6):'2';
  const item=b.locator('.ans:enabled span').filter({hasText:new RegExp('^'+value+'$')});
  await item.tap();
 }
 async function hp(a,b,max){
  const values=await p.locator('.duelist').evaluateAll(duelists=>duelists.map(e=>{
   const m=e.querySelector('[role=meter]');
   return [Number(e.querySelector('strong').innerText),Number(m?.ariaValueNow??m?.getAttribute('aria-valuenow')),
    Number(m?.getAttribute('aria-valuemax')),m?.classList.contains('danger'),m?.classList.contains('empty')];
  }));
  assert.deepEqual(values,[a,b].map(n=>[n,n,max,n>0&&n/max<=.28,n===0]));
 }
 async function result(){
  await ready('.stage.result');await p.waitForTimeout(440);
  const state=await read(),r=state.history[0];
  if(r.finish==='hp'){
   const left=await p.locator('.cardStats .points strong').allTextContents();
   assert.deepEqual(left.map(Number),r.objective.left);
   for(const [i,s] of r.sides.entries()){
    const dealt=s.log.reduce((n,q)=>n+(q.damage||0),0);
    assert.equal(dealt,r.objective.max-r.objective.left[1-i]);
    assert.ok(s.log.every(q=>q.right?q.damage>0&&q.damage<=q.power:!q.damage));
   }
  }
  return r;
 }
 const end=async()=>{await tap('pause');await tap('end');await tap('yes');return result()};
 async function hall(kind){await tap('hall');await tap('mode',kind)}
 async function layout(){
  for(const [width,height] of frames){
   await p.setViewportSize({width,height});await p.waitForTimeout(260);
   const issues=await p.evaluate(()=>{
    const rect=e=>e.getBoundingClientRect(),bad=[];
    const clash=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
    const center=rect(document.querySelector('.centerMeter'));
    for(const el of document.querySelectorAll('.power .points,.forceTrack,.ans,.arenaBar [data-do=pause]')){
     const r=rect(el);if(r.width<1||r.left<-1||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top<-1)bad.push(el.className+' outside');
     if(el.matches('.points')&&[...el.children].some(child=>clash(rect(child),center)))bad.push('clock over '+el.innerText);
    }
    if(clash(...[...document.querySelectorAll('.board')].map(rect)))bad.push('board overlap');
    return bad;
   });
   await shot('play-'+width);assert.deepEqual(issues,[],width+' × '+height+' '+issues);
  }
  await p.setViewportSize({width:1280,height:720});await p.waitForTimeout(270);
 }
 try{
  await p.addInitScript(([k,data])=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(data))},[storage,fixture]);
  await p.goto(url);await tap('enterGame');await tap('mode','classic');
  await rules(8,{},true);await p.waitForTimeout(350);await shot('lobby');await start('classic',true);await hp(100,100,100);
  await answer(0);await hp(100,90,100);await p.waitForTimeout(285);await shot('first');
  await answer(1);await hp(90,90,100);await answer(0);await hp(90,75,100);await p.waitForTimeout(330);await shot('combo');
  await answer(0);await hp(90,55,100);await p.waitForTimeout(450);await shot('ultimate');
  await tap('pause');await p.waitForTimeout(280);await shot('pause');await tap('undo',0);await hp(90,75,100);
  await tap('resume');await answer(0,false);await hp(90,75,100);await tap('pause');await tap('undo',0);await tap('resume');await answer(0);
  await hp(90,55,100);await ready('#board0 .ans:enabled');await layout();
  for(const left of [40,25,5]){await answer(0);await hp(90,left,100)}
  await answer(0);await hp(90,0,100);assert.equal(await p.locator('.ans:enabled').count(),0);
  assert.equal(await p.locator('.centerMeter em').innerText(),'KO');
  await p.waitForTimeout(275);await shot('ko');
  const ko=await result();await shot('result');
  assert.equal(ko.finish,'hp');assert.equal(ko.reason,'血量清零');assert.equal(ko.sides[0].score,90);
  assert.deepEqual(ko.sides[0].log.map(q=>q.damage),[10,15,20,15,15,20,5]);
  await tap('review');await p.waitForTimeout(270);await shot('review');assert.match(await p.locator('.reviewList').innerText(),/大招 · 对方 −20 血/);await tap('close');
  const download=p.waitForEvent('download');await tap('exportCSV');const csv=await download;
  const text=fs.readFileSync(await csv.path(),'utf8');await csv.delete();
  assert.match(text,/初始血量","剩余血量","造成伤害/);assert.match(text,/"血量对战","100","90","100","血量清零"/);
  assert.match(text,/"连击","5"/);assert.match(text,/"大招","20"/);
  console.log('KO, damage, dual live queues, undo, charge, danger, CSV, review and',frames.length,'layouts passed');
  await tap('again');await tap('startNow');await hp(100,100,100);
  await answer(0);await answer(1);await answer(0,false);await answer(1);await answer(0);
  await hp(75,80,100);const reversal=await end();
  assert.deepEqual(reversal.sides.map(s=>s.score),[20,20]);assert.deepEqual(reversal.objective.left,[75,80]);
  assert.match(await p.locator('.winnerLine').innerText(),/冰霜队胜利/);await shot('same-score');
  const group=Object.values((await read()).points.groups).filter(g=>g.wins||g.losses);
  assert.equal(group.length,2);for(const total of group)assert.deepEqual([total.wins,total.losses],[1,1]);
  await tap('again');await tap('startNow');const blank=await end();assert.ok(blank.unranked);
  assert.equal((await read()).points.matches,2);assert.equal(await p.locator('[data-do=drawReward]').count(),0);
  await tap('again');await tap('startNow');await answer(0);await answer(1);await tap('pause');await tap('resume');
  const tied=await end();assert.equal(await p.locator('.winnerLine h1').innerText(),'平局');assert.deepEqual(tied.objective.left,[90,90]);
  console.log('Rematch, equal-points win, HP tie, empty match, leaderboard and rewards passed');
  await hall('rush');await rules(3,{pace:.75});await start('rush');await hp(40,40,40);
  const prompts=await p.locator('.questionText').allInnerTexts();assert.equal(prompts[0],prompts[1]);
  await answer(0,false);await hp(40,40,40);assert.equal(await p.locator('#board0 .correct').count(),0);
  await tap('pause');await tap('undo','both');await tap('resume');await answer(1);await hp(30,40,40);
  await tap('pause');await tap('undo','both');await hp(40,40,40);await tap('resume');
  await answer(0,false);await answer(1);await hp(30,40,40);await answer(1);await hp(15,40,40);await shot('rush');
  await answer(1);const rush=await result();assert.equal(rush.reason,'血量清零');assert.equal(rush.sides[0].unclaimed,2);
  assert.deepEqual(rush.sides[1].log.map(q=>q.damage),[10,15,15]);assert.equal(rush.sides[1].log[2].power,20);
  await hall('random');await tap('rollSize',2);await tap('roll');await tap('enterPick');await start('random');
  await answer(0);await hp(40,30,40);await tap('pause');await tap('skip',1);await hp(40,30,40);await tap('resume');
  await answer(1);await hp(30,30,40);const random=await end();assert.equal(random.mode,'random');assert.equal(random.sides[1].log[0].chosen,'');
  await hall('solo');await rules(8,{motion:'lite'});await start('solo');assert.ok(await p.locator('body.lite').count());
  await answer(0);await hp(100,90,100);await p.waitForFunction(()=>document.querySelector('#board1 .track i')?.matches('.ok,.no'));
  assert.equal(await p.locator('.forceTrack i').first().evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  const solo=await end();assert.equal(solo.mode,'solo');assert.ok(solo.sides[1].log.length);assert.equal(solo.finish,'hp');
  console.log('Rush miss, shared undo, overkill, random pair, teacher skip and automatic opponent passed');
  await hall('classic');await rules(2,{duelFinish:'score'});await start();assert.equal(await p.locator('.forceTrack').count(),0);
  await answer(0);await answer(0);await ready('#board0 .complete');await shot('points');await answer(1);await answer(1);
  const score=await result();assert.equal(score.finish,'score');assert.equal(await p.locator('.winnerLine h1').innerText(),'平局');
  await hall('classic');await rules(2,{duelFinish:'first'});await start();await answer(0);await answer(0);
  const perfect=await result();assert.equal(perfect.reason,'率先满分');assert.equal(perfect.first,0);
  assert.equal((await read()).rules.finish,'score');
  await hall('rush');await rules(3,{rushFinish:'score'});await start('rush');assert.equal(await p.locator('.forceTrack').count(),0);
  await answer(0);const race=await end();assert.equal(race.finish,'score');
  await hall('classic');await rules(2,{duelFinish:'hp'});await start();await hp(20,20,20);
  await answer(0,false);await answer(1);await answer(1,false);await answer(0,false);
  const completed=await result();assert.equal(completed.reason,'双方完成');assert.deepEqual(completed.objective.left,[10,20]);
  console.log('Scoring opt-out, first perfect, preferences, exhaustion without KO passed');
  await p.reload();await tap('enterGame');await tap('classTools');await tap('history');
  await p.locator('.record').filter({hasText:'75 ∶ 80'}).tap();assert.match(await p.locator('#modal').innerText(),/冰霜队胜利/);await tap('close');
  await p.keyboard.press('Escape');await ready('.starHall');
  if(option!=='--quick'){
   await tap('mode','classic');await rules(8,{timer:60});await start();await answer(1);await answer(0);await answer(1);
   await p.locator('.lifeResult').waitFor({timeout:68000});const timed=await result();
   assert.equal(timed.reason,'时间到');assert.equal(timed.seconds,60);assert.deepEqual(timed.objective.left,[75,90]);
   console.log('Real one-minute deadline passed');
  }
  assert.deepEqual(errors,[]);console.log('PASS',engine,'history persisted, no external requests or script errors');
 }catch(error){
  await shot('failed').catch(()=>{});console.error(errors.slice(0,5),await p.locator('body').innerText({timeout:900}).then(text=>text.slice(0,310)).catch(()=>''));throw error;
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error.stack.slice(0,900));process.exitCode=1});
