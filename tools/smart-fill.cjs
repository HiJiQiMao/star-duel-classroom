// Exercise the real three-column XLSX in a clean offline profile, including
// the independent workbench importer. No answer uses a submit button.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs'),xlsx=require('../src/xlsx.full.min.js');
const [file='dist/index.html',out='dist/smart-fill',engine='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local',fixture=path.resolve(out,'三列填空题示例.xlsx');
const rows=[['fēn fēn','纷纷'],['画蛇添（ ）','足'],['12＋8',20],['苹果的英文','apple']].map(r=>[...r,'填空题']);
const expected=rows.map(([prompt,answer,kind])=>[prompt,String(answer),kind]);
const sheet=xlsx.utils.aoa_to_sheet([['题目','正确答案','题型'],...rows]),book=xlsx.utils.book_new();
sheet['!cols']=[28,18,16].map(wch=>({wch}));xlsx.utils.book_append_sheet(book,sheet,'题库');
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(fixture,Buffer.from(xlsx.write(book,{bookType:'xlsx',type:'array'})));
async function run(){
 const b=await launch(engine),p=await launch.page(b,{viewport:{width:1280,height:720},hasTouch:true,reducedMotion:'reduce',offline:true});
 const errors=[];p.setDefaultTimeout(13000);
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,100))});
 const snap=id=>p.screenshot({path:path.join(out,id+'.jpg'),quality:90});
 const tap=(id,v)=>p.locator(`[data-do="${id}"]${v==null?'':`[data-v="${v}"]`}:visible`).first().tap();
 const prep=id=>p.locator(`#prepHost [data-a="${id}"]:visible`).first().click();
 async function downloadTemplate(open){
  const pending=p.waitForEvent('download');await open('fillTemplate');
  const item=await pending,filename=path.resolve(out,item.suggestedFilename());
  await item.saveAs(filename);await item.delete();
  const wb=xlsx.read(fs.readFileSync(filename),{type:'buffer'}),data=xlsx.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false});
  assert.deepEqual(data,[['题目','正确答案','题型'],...expected]);return filename;
 }
 const closeNotice=()=>p.locator('#modal.htmlReminder .dialogFoot [data-do=close]').click();
 const state=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 async function checkBank(){
  const s=await state(),d=s.decks.find(d=>d.id===s.current);
  assert.deepEqual(d.list.map(r=>[r[0],r[1],r[6]]),expected);
  return d.id;
 }
 async function fill(scope,value,trial=false){
  if(/^\d+$/.test(value)){
   if(trial)return scope.locator('#number').fill(value);
   for(const digit of value)await scope.locator(`.digits .mixKey[data-v*=":${digit}:"]`).tap();
   return;
  }
  // Repeated labels still need separate tiles, including both p's in apple.
  const tiles=scope.locator(trial?'[data-pick]:not(.picked) span':'.mixChoice:not(.marked) span');
  for(const c of value)await tiles.filter({hasText:new RegExp('^'+c+'$')}).first().tap();
 }
 try{
  await p.addInitScript(k=>{
   if(localStorage.getItem(k))return;
   localStorage.setItem(k,JSON.stringify({sound:false,music:false,history:[],current:'seed',
    teams:[{name:'甲',hero:'nova00',members:[]},{name:'乙',hero:'nova03',members:[]}],
    decks:[{id:'seed',name:'练习',tag:'自选',list:[['甲','一','二'],['乙','二','一']]}],
    silkRules:{kind:'duel',goal:2,order:true,timer:90,reward:'auto'},rules:{goal:2,timer:90,duelFinish:'score'}}));
  },key);
  await p.goto(pathToFileURL(path.resolve(file)).href);await tap('enterGame');await tap('silkSetup');
  await tap('silkBank');await tap('newDeck');await downloadTemplate(tap);await p.setInputFiles('#file',fixture);
  await p.locator('#validation.good').filter({hasText:'4 道'}).waitFor();await p.fill('#deckName','题库导入');
  await tap('saveDeck');await closeNotice();const bank=await checkBank();
  await tap('silkPrepare');await prep('import');await p.locator('#prepHost #files').setInputFiles(await downloadTemplate(prep));
  await p.fill('#prepHost #customName','备课室导入');await prep('commit');await closeNotice();
  const desk=await checkBank();assert.notEqual(bank,desk);await prep('try');
  const stage=p.locator('#prepHost #stage');
  for(const [i,[prompt,answer]] of expected.entries()){
   if(i)await stage.locator('[data-a=next]').click();assert.equal(await stage.locator('.question').textContent(),prompt);
   await fill(stage,answer,true);await stage.getByText('答对了！',{exact:false}).first().waitFor();
  }
  await prep('back');await prep('game');await p.locator('.silkSetup').waitFor();assert.equal((await state()).history.length,0);
  console.log('PASS XLSX via bank and workbench, four preview answers without scoring');
  await tap('silkSettings');await p.fill('#silk-goal','2');await p.locator('input[data-silk-rule=order]').check();await tap('silkApply');
  await tap('silkStart');await tap('silkGo');
  const left=p.locator('#silkLane0'),right=p.locator('#silkLane1');
  await left.locator('.mixChoice').first().waitFor();assert.equal(await left.locator('.mixChoice span').filter({hasText:'纷'}).count(),2);
  assert.ok(await left.locator('.mixChoice').count()>2);await snap('duel');
  await fill(right,'2');await fill(left,'纷纷');await left.locator('.silkRight').waitFor();
  await left.locator('.silkQuestion h2').filter({hasText:rows[1][0]}).waitFor();
  assert.match(await right.locator('.digits output').innerText(),/2/);await fill(right,'0');await right.locator('.silkRight').waitFor();
  await right.locator('.silkQuestion h2').filter({hasText:rows[3][0]}).waitFor();await snap('word');
  await left.locator('.mixChoice span').filter({hasNotText:'足'}).first().tap();
  assert.equal(await left.locator('.silkCorrection strong').textContent(),'足');await fill(right,'apple');
  await p.locator('.silkResult').waitFor();
  assert.deepEqual(await p.locator('.silkStat strong').allTextContents(),['10 分','20 分']);
  console.log('PASS wardrobe duel, independent progress, duplicate tiles, wrong answer and automatic advance');
  await tap('silkSetup');await tap('silkKind','quartet');await tap('silkSettings');
  await p.fill('#silk-goal','1');await tap('silkApply');await tap('silkStart');await tap('silkGo');
  await p.locator('#silkLane3 .mixChoice').first().waitFor();await snap('quartet');
  for(const [i,[prompt,answer]] of expected.entries()){
   const seat=p.locator('#silkLane'+i);assert.equal(await seat.locator('.silkQuestion h2').textContent(),prompt);
   await fill(seat,answer);
  }
  await p.locator('.silkResult').waitFor();assert.deepEqual(await p.locator('.silkStat strong').allTextContents(),Array(4).fill('10 分'));
  assert.equal((await state()).history.length,0,'temporary players must not persist results');
  console.log('PASS four-player mixed fill questions sharing one screen');
  await p.reload();await tap('enterGame');assert.equal(await checkBank(),desk);await tap('mode','classic');
  await tap('lock',0);await tap('lock',1);await tap('startNow');
  const answers=new Map(expected.map(([prompt,a])=>[prompt,a]));
  for(let round=0;round<2;round++)for(const side of [0,1]){
   const board=p.locator('#board'+side);await board.locator('.mixKey:enabled').first().waitFor();
   const prompt=await board.locator('.questionText').textContent(),answer=answers.get(prompt);assert.ok(answer,prompt);
   answers.delete(prompt);await fill(board,answer==='20'?'21':answer);
  }
  await p.locator('.stage.result').waitFor();const history=(await state()).history;assert.equal(history.length,1);
  const log=history[0].sides.flatMap(s=>s.log);assert.equal(log.length,4);
  assert.deepEqual(log.filter(q=>!q.right).map(q=>q.chosen),['21']);
  await tap('retry');await fill(p.locator('.practice'),'20');await tap('nextPractice');
  assert.match(await p.locator('.practiceDone').innerText(),/1 \/ 1/);assert.deepEqual((await state()).history,history);
  await p.reload();await tap('enterGame');await tap('mode','rush');await tap('lock',0);await tap('lock',1);await tap('startNow');
  for(let round=0;round<2;round++){
   const side=p.locator('#board'+round);await side.locator('.mixKey:enabled').first().waitFor();
   const prompt=await side.locator('.questionText').textContent();
   const [a,b]=await Promise.all([0,1].map(i=>p.locator('#board'+i+' .mixChoice span').allTextContents()));
   assert.deepEqual(a,b);await fill(side,expected.find(r=>r[0]===prompt)[1]);
  }
  await p.locator('.stage.result').waitFor();const rush=(await state()).history.find(r=>r.mode==='rush');
  assert.deepEqual(rush.sides.map(s=>s.log.filter(q=>q.right).length),[1,1]);
  console.log('PASS rush, identical options and independent winners');
  assert.deepEqual(errors,[]);console.log('PASS',engine,'classic automatic scoring, numeric mistake and retry, no errors or external requests');
 }catch(e){await snap('failed').catch(()=>{});console.error(errors,(await p.locator('body').innerText()).slice(-320));throw e}
 finally{await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,1400));process.exitCode=1});
