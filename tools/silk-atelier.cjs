// Public UI only. Exercise the studio paths separately from the existing
// four-seat whiteboard, archive, image, audio and lesson portability suites.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [input='dist/index.html',out='dist/atelier',channel='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local';
fs.mkdirSync(out,{recursive:true});
const source=pathToFileURL(path.resolve(input)).href;
async function run(){
 const browser=await launch(channel),errors=[];
 let p;
 const click=(a,v)=>p.locator(`[data-do="${a}"]`+(v==null?'':`[data-v="${v}"]`)).first().click();
 const wait=async selector=>p.locator(selector).first().waitFor();
 const shot=async name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:94});
 const close=()=>p.locator('#modal .dialogFoot [data-do="close"]').first().click();
 const until=async(fn,arg)=>{const h=await p.waitForFunction(fn,arg);await h.dispose()};
 const profile=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const open=async(kind='duel',options={})=>{
  if(p)await p.context().close();
  p=await launch.page(browser,{viewport:{width:1280,height:720},offline:true,hasTouch:true,acceptDownloads:true});
  p.setDefaultTimeout(14500);p.on('pageerror',e=>errors.push(e.stack.slice(0,350)));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url().slice(0,100))});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,175))});
  const list=Array.from({length:12},(_,i)=>[`${i+1} + 20 等于多少？`,String(i+21),'1','2','3','想一想十位和个位。']);
  const state={teams:[{name:'星',hero:'nova00',members:[]},{name:'月',hero:'nova03',members:[]}],
   music:false,sound:false,decks:[{id:'test',name:'数一数',tag:'数学',list}],current:'test',history:[],
   silkRules:{kind,goal:2,order:true,timer:90},...options};
  await p.addInitScript(({key,state})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state))},{key,state});
  await p.goto(source);await click('enterGame');await click('silkSetup');await wait('#silk-seat-0[data-ready]');
 };
 const ready=()=>wait('[data-do=silkDownloadPrint]:enabled');
 const dimensions=()=>p.locator('.silkPrint canvas').evaluate(c=>[c.width,c.height]);
 const answer=async(i=0,correct=true)=>{
  const lane=p.locator('#silkLane'+i),q=await p.locator(`.silkShared .silkQuestion h2,#silkLane${i} .silkQuestion h2`).first().innerText();
  const value=correct?String(parseInt(q)+20):'1';await lane.locator('.silkOption span').filter({hasText:new RegExp('^'+value+'$')}).first().tap();
 };
 const quit=async()=>{await click('silkPause');await click('silkQuit');await click('yes');await wait('.silkSetup')};
 try{
  await open();await click('silkTrialFromSetup');await wait('#silk-mirror[data-ready]');
  assert.equal(await p.locator('[data-do=silkItem][aria-pressed=true]').getAttribute('data-v'),'suit:40');
  const portrait=()=>p.locator('#silk-mirror').evaluate(c=>[c.width,c.height,getComputedStyle(c).animationName]);
  const full=await portrait();assert.ok(full[0]>=800);assert.equal(full[2],'none');
  const rail=await p.locator('.silkTabs').evaluate(t=>[t.children.length,t.scrollHeight-t.clientHeight]);
  assert.ok(rail[0]>=15&&rail[1]<=1,'All trial categories must be visible '+rail);
  await click('silkCloser');await until(w=>document.querySelector('#silk-mirror').width>w,full[0]);
  const detail=await portrait();assert.equal(detail[0],1292);await p.locator('.silkItems img').evaluateAll(icons=>Promise.all(icons.map(icon=>icon.decode())));await shot('detail');await click('silkCloser');
  await click('silkTab','skirt');const last=p.locator('.silkItems button').last();await last.scrollIntoViewIfNeeded();
  assert.ok((await last.boundingBox()).height>85);await click('silkPhoto');await ready();assert.deepEqual(await dimensions(),[1440,1920]);
  await click('silkPhotoPick',30);await ready();assert.deepEqual(await dimensions(),[2560,1600]);await shot('duet');
  await p.evaluate(()=>{for(const i of [1,31,2])document.querySelector(`[data-do=silkPhotoPick][data-v="${i}"]`).click()});
  await ready();assert.deepEqual(await dimensions(),[2560,1080]);assert.equal(await p.locator('.silkPhotoPicks [aria-pressed=true]').count(),4);
  // First remove and then re-add the mirror character. The last saved
  // student/trial data must never replace a current, unsaved dress.
  await click('silkPhotoPick',0);await ready();assert.deepEqual(await dimensions(),[2560,1300]);
  await click('silkPhotoPick',0);await ready();
  await click('silkKeepPrint');assert.ok(await p.locator('[data-do=silkKeepPrint]').isDisabled());
  const saved=await p.evaluate(k=>JSON.parse(localStorage.getItem(k+'.silk.trial.album')),key);
  assert.deepEqual(Object.keys(saved[0]).sort(),['looks','scene']);assert.equal(saved[0].looks.length,4);assert.equal(saved[0].looks.at(-1).suit,40);
  await close();await click('silkAlbum');await click('silkViewPrint',0);await ready();
  const downloading=p.waitForEvent('download');await click('silkDownloadPrint');const f=await downloading;
  const data=fs.readFileSync(await f.path());assert.equal(data.toString('ascii',1,4),'PNG');assert.equal(data.readUInt32BE(16),2560);assert.equal(data.readUInt32BE(20),1080);await f.delete();
  await close();await close();await click('silkCloseMirror');assert.ok(!(await profile()).history.length);
  console.log('HD mirror, close-up, overscroll, 1/2/3/4 models, rapid selection, local album, real PNG',full,detail);
  await open('solo',{silkRules:{kind:'solo',order:true,goal:1,timer:90}});
  await click('silkChoose');assert.equal(await p.locator('.silkPeople button').count(),40);await click('silkRange');
  for(const [id,value] of [['First','8'],['Last','11'],['Absent','9-10']])await p.fill('#exp'+id,value);
  await click('numberRangeSave');await click('silkChoose');assert.equal(await p.locator('.silkPeople button:disabled').count(),2);
  await p.fill('#silkFind','8');await p.locator('#silkFind').press('Enter');await click('silkLaunchPicked');await wait('#silkBeat');
  const digit=await p.innerText('#silkBeat');assert.equal(digit,'3');await p.keyboard.press('Escape');await wait('[data-do=silkResume]');
  await p.waitForTimeout(1100);assert.equal(await p.innerText('#silkBeat'),'3');await click('silkResume');await wait('.silkOption');
  assert.match(await p.innerText('.silkStatus'),/8 号/);assert.equal(await p.locator('.silkPaper').count(),1);
  await answer();await wait('.silkLoot');await shot('loot');
  assert.equal((await profile()).history[0].sides.length,1);assert.equal((await profile()).history[0].sides[0].score,10);
  await click('silkNext');await click('silkGo');assert.match(await p.innerText('.silkStatus'),/11 号/);await answer();await wait('.silkResult');
  const before=await profile();assert.equal(before.history.length,2);assert.ok(!before.classes?.length);
  await click('silkHall');await click('leaderboard');await click('silkCharm');await wait('#silk-rank-1[data-ready]');
  const rows=await p.locator('.silkTopTable tbody tr').evaluateAll(rs=>rs.map(r=>[...r.cells].map(c=>c.innerText)));
  assert.equal(rows.length,2);for(const row of rows){assert.equal(+row[2],5*(+row[3])+(+row[4]));assert.equal(+row[3],1)}
  await shot('charm');await click('silkBoard','answer');assert.deepEqual(await p.locator('.silkTopTable tbody td:first-child').allInnerTexts(),['1','1']);
  await close();await wait('.hkTabs');assert.deepEqual((await profile()).points,before.points);await close();
  console.log('No roster, default and adjusted number range, absent seats, solo loot, draw again, independent charm and tied ranks');
  // Download the real range, restore it, play under the same name, then
  // return to the original numbers. The two sources must be distinguishable.
  await click('silkSetup');await click('silkArchive');
  const takeBackup=async()=>{
   const waiting=p.waitForEvent('download');await click('silkBackup');await click('yes');const file=await waiting;
   const data=JSON.parse(fs.readFileSync(await file.path(),'utf8'));await file.delete();return data;
  };
  const savedNumbers=await takeBackup();
  assert.deepEqual(savedNumbers.roster.map(row=>[row.name,row.away,row.record?.hits]),[['8 号',false,1],['9 号',true,undefined],['10 号',true,undefined],['11 号',false,1]]);
  await p.locator('#silkPrivateFile').setInputFiles({name:'numbers.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(savedNumbers))});
  await click('yes');await wait('.silkSetup');await click('silkChoose');
  const sources=await p.locator('#silkClass option').allInnerTexts();assert.equal(sources.length,2);assert.notEqual(sources[0],sources[1]);
  assert.equal(await p.locator('.silkPeople button:disabled').count(),2);
  await p.fill('#silkFind','8');await p.locator('#silkFind').press('Enter');await click('silkLaunchPicked');await click('silkGo');
  await answer();await wait('.silkResult');await p.reload();await click('enterGame');await click('silkSetup');await click('silkArchive');
  const restored=await takeBackup();assert.equal(restored.roster[0].record.hits,2);assert.equal(restored.roster[0].record.items.length,2);
  assert.deepEqual(restored.roster.slice(1),savedNumbers.roster.slice(1));
  await p.selectOption('#silkBoardClass','1');assert.deepEqual(await takeBackup(),savedNumbers);
  await close();await click('silkChoose');await p.selectOption('#silkClass','1');await click('silkRange');await p.fill('#expAbsent','9');await click('numberRangeSave');
  await click('silkChoose');assert.equal(await p.locator('.silkPeople button:disabled').count(),1);await close();
  await click('silkArchive');const updated=await takeBackup();savedNumbers.roster[2].away=false;assert.deepEqual(updated,savedNumbers);
  console.log('Private number-range backup and restored class keep separate results and attendance through a reload');
  const long='认真阅读材料后回答。'.repeat(20)+'甲、乙两人各有多少？';
  await open('rush',{decks:[{id:'test',name:'阅读',tag:'语文',list:[[long,'正确','错误','','','有解析'],['另一题','是','否']]}]});
  await click('silkStart');await click('silkGo');await wait('.silkShared .silkPaper');
  assert.equal(await p.locator('.silkPaper').count(),1);assert.equal(await p.locator('.silkRunway .silkModel').count(),2);
  const grip=p.locator('.silkPull'),box=await grip.boundingBox(),paper=p.locator('.silkPaper'),small=await paper.boundingBox();
  await p.mouse.move(box.x+11,box.y+12);await p.mouse.down();await p.mouse.move(box.x+11,box.y-62,{steps:6});await p.mouse.up();
  await wait('.silkShared.silkExpanded');const big=await paper.boundingBox();assert.ok(big.width>1.5*small.width&&big.height>small.height+20);await shot('reading');
  await p.waitForTimeout(450);await grip.tap();assert.equal(await grip.getAttribute('aria-expanded'),'false');
  await p.locator('#silkLane0 .silkOption').filter({hasText:'错误'}).tap();await wait('#silkLane0 .silkFinished');
  assert.equal(await p.locator('.silkCorrection').count(),0);assert.equal(await p.locator('.silkShared h2').innerText(),long);
  await p.locator('#silkLane1 .silkOption').filter({hasText:'正确'}).tap();await p.locator('.silkShared h2').filter({hasText:'另一题'}).waitFor();
  assert.equal(await p.locator('.silkPaper').count(),1);await quit();console.log('Rush uses a single central paper, draggable handle, no early answer and automatic advance');
  await open('awaken');await click('silkStart');await click('silkGo');await wait('.silkDraft');
  assert.equal(await p.locator('.silkMagic').count(),6);await click('silkSelectCard','0:0');await click('silkPause');
  const left=await p.innerText('#silkClock');await p.waitForTimeout(1120);assert.equal(await p.innerText('#silkClock'),left);
  await click('silkResume');await wait('.silkOption');assert.equal(await p.locator('.silkPower').count(),2);
  assert.equal(await p.innerText('#silkClock'),'01:30');await quit();
  // Seed only the synchronous draft. All later input, animations, drops,
  // question generation and the real 6-second timeout above run unmodified.
  async function draft(seed,first,second){
   await click('silkStart');await wait('[data-do=silkGo]');
   await p.evaluate(seed=>{
    const random=Math.random;
    try{
     Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
     document.querySelector('[data-do=silkGo]').click();
    }finally{Math.random=random}
   },seed);
   await wait('.silkDraft');
   for(const [i,key] of [first,second].entries()){
    const pack=p.locator('#silkPack'+i),cards=await pack.locator('button').evaluateAll(a=>a.map(b=>b.dataset.card));
    assert.equal(new Set(cards).size,3);assert.ok(cards.includes(key),key+' missing from '+cards);
    await pack.locator(`[data-card="${key}"]`).tap();
   }
   await wait('.silkOption');
  }
  const prompts=()=>p.locator('.silkQuestion h2').allInnerTexts();
  const power=i=>p.locator('#silkLane'+i+' .silkPower').tap();
  await draft(2,'trade','gift');const a=await prompts();await power(0);assert.deepEqual(await prompts(),a.reverse());
  await answer(1);await wait('#silkLane1 .silkRight');assert.equal(await p.locator('.silkWinPiece').count(),2);
  assert.match(await p.innerText('#silkLane1 .silkStatus'),/10 分/);await answer(0);await wait('#silkLane0 .silkRight');await quit();
  await draft(1,'frost','trade');const questions=await prompts();await power(0);
  const tile=p.locator('#silkLane1 [data-ice]');await tile.waitFor();await shot('seal');
  await power(1);assert.equal(await p.locator('#silkLane1 .silkPower').count(),1);assert.deepEqual(await prompts(),questions);
  await tile.tap();assert.equal(await tile.count(),0);assert.deepEqual(await prompts(),questions);await answer(1);await wait('.silkRight');await quit();
  await draft(12,'eye','shuffle');const values=()=>p.locator('#silkLane0 .silkOption').evaluateAll(a=>a.map(b=>b.dataset.v));
  const old=await values();await power(1);assert.notDeepEqual(await values(),old);await power(0);
  assert.equal(await p.locator('#silkLane0 .silkExcluded:disabled').count(),1);
  const label=await p.locator('#silkLane0 .silkOption').filter({hasText:'21'}).locator('em').innerText();
  await p.keyboard.press(['a','s','d','f']['ABCD'.indexOf(label)]);await wait('.silkRight');await quit();
  await draft(1,'garden','flight');for(const i of [0,1]){
   assert.ok(await p.locator('#silkLane'+i+' .silkPower').isDisabled());await answer(i);
   const image=p.locator('#silkLane'+i+' .silkWinPiece img');await image.waitFor();
   assert.match(await image.getAttribute('data-asset'),i?/^air-wings-/:/^(bunny|kitten)$/);
  }
  await quit();await draft(5,'star','star');await answer(0,false);await wait('#silkLane0 .silkReview');
  await wait('#silkLane0 .silkPower');assert.match(await p.innerText('#silkLane0 .silkPower'),/星光守护/);await quit();
  console.log('Awakening manual and timed drafts, pause, all eight powers, swapped questions, protected and broken ice, shuffled elimination and double prize');
  assert.deepEqual(errors,[]);
 }catch(e){if(p){await shot('failure').catch(()=>{});console.error((await p.locator('body').innerText({timeout:1200}).catch(()=>'' )).slice(0,310))}console.error(errors);throw e}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,950));process.exitCode=1});
