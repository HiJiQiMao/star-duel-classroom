'use strict';
// Go from the original three-player game to the wardrobe and back without
// importing a second class. Only the initial question set is seeded. All
// roster changes, scoring, corrections and outfit saves use the actual UI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
// Optional fourth argument: a previous standalone Star Duel HTML file. The
// upgrade takes place on a private copy, never on either of the originals.
// A fifth argument lists other browsers that should import the same files.
const [file='dist/index.html',out='dist/silk-shared',channel='chrome',previous,receivers='']=process.argv.slice(2);
const targets=new Set([channel,...receivers.split(',').filter(Boolean)]);
if(receivers&&!previous)throw Error('Provide the original HTML before the list of receiving browsers');
const key='starDuel.constellation.v1.local';
const names=previous?['同学甲·01','同学甲·02','同学乙','同学丙']:['同学甲·01','同学甲·02','同学乙·03','同学丙·04'];
const quiz=['太阳从哪边升起？','地图上通常哪边是东方的反面？','东风从哪个方向吹来？'];
const rows=quiz.map((q,i)=>[q,...(i===1?['西','东']:['东','西']),'南','北','方向判断']);
const revision='日出时，太阳在地平线的哪一边？';
const fixture={teams:[{name:'甲',hero:'nova00',members:[]},{name:'乙',hero:'nova03',members:[]}],
 rules:{finish:'score',partySize:3,goal:1,timer:0},sound:false,music:false,announcer:'off',
 current:'compass',decks:[{id:'compass',name:'辨认方向',tag:'科学',list:rows}],classes:[],history:[]};
const prompts=r=>r.sides.map(s=>s.log[0].prompt).sort();
const expected=(changed=false)=>[changed?revision:quiz[0],...quiz.slice(1)].sort();
async function run(){
 fs.mkdirSync(out,{recursive:true});
 const browser=await launch(channel),errors=[];
 const options={offline:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:1280,height:720}};
 async function openTab(context,label){
  const tab=await context.newPage();tab.setDefaultTimeout(15000);
  const note=(...parts)=>errors.push([label,...parts]);
  tab.on('pageerror',e=>note(e.message));
  tab.on('console',m=>{if(m.type()==='error')note(m.text().slice(0,150),m.location().url?.slice(0,120))});
  // A successful fallback can leave the scores intact after a failed request.
  tab.on('requestfailed',r=>note(r.resourceType(),r.url().slice(0,120),r.failure()?.errorText));
  tab.on('request',r=>{if(/^https?:/i.test(r.url()))note('network '+r.url().slice(0,120))});
  return tab;
 }
 const classroom=await launch.context(browser,options);
 let p=await openTab(classroom,previous?'previous':'current');
 const button=(action,v)=>p.locator(`button[data-do="${action}"]${v===undefined?'':`[data-v="${v}"]`}:visible`).first();
 const tap=(action,v)=>button(action,v).tap();
 const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:85});
 const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const book=id=>p.evaluate(k=>localStorage.getItem(k),key+'.silk.class.'+encodeURIComponent(id));
 const work=previous?fs.mkdtempSync(path.resolve(out,'upgrade-')):null;
 const documentPath=work?path.join(work,'课堂练习 1.html'):path.resolve(file);
 const url=pathToFileURL(documentPath).href;
 const course=ext=>path.join(work,'旧版课件.'+ext);
 async function upgrade(first){
  // Save old-format lessons before replacing the game. Each export contains
  // a deliberately included roster but must exclude reports and attendance.
  await tap('library');
  for(const ext of ['json','html']){
   await tap('packDeck');await p.selectOption('#exportKind',ext);await p.selectOption('#exportScope','one');await p.check('#withClasses');
   const event=p.waitForEvent('download',{timeout:50000});await tap('exportGame');
   const download=await event;await download.saveAs(course(ext));await download.delete();
  }
  // Close the old file before replacing it. Reopen it in the same profile
  // without the first tab's fixture, even if the saved state went missing.
  await p.close();fs.copyFileSync(file,documentPath);p=await openTab(classroom,'upgraded');
  await p.goto(url,{timeout:60000});await tap('enterGame');await button('silkSetup').waitFor();
  const updated=await read();
  for(const field of ['history','points','roll','lastClass','classes','current','decks','shortcut','rules']){
   assert.deepEqual(updated[field],first[field],field+' changed during upgrade');
  }
  console.log('OK same-file upgrade retained old history, points, absences, classes, deck and settings');
 }
 async function checkEarlierCourses(receiver,engine){
  for(const ext of ['json','html']){
   const context=await launch.context(receiver,options);
   try{
    const q=await openTab(context,engine+'-import-'+ext);
    const click=id=>q.locator(`button[data-do="${id}"]:visible`).first().tap();
    await q.goto(url,{timeout:60000});await click('enterGame');await click('silkSetup');await click('silkBank');
    await q.setInputFiles('#course',course(ext));await click('yes');
    await q.locator('#modal.htmlReminder[open] .dialogFoot [data-do=close]').tap();await q.locator('.silkMaterials').waitFor();
    const imported=await q.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(imported.classes.length,1);assert.deepEqual(imported.classes[0].people,names);
    // These legacy lessons were created for points. A new device's HP
    // defaults must not silently introduce a KO into an older exercise.
    assert.deepEqual(['finish','duelFinish','rushFinish','soloFinish'].map(k=>imported.rules[k]),Array(4).fill('score'));
    assert.equal(imported.history.length,0);assert.ok(!imported.roll?.absent&&!imported.points?.matches);
    assert.equal(await q.evaluate(k=>Object.keys(localStorage).filter(id=>id.startsWith(k+'.silk.class.')).length,key),0);
    const bank=imported.decks.find(d=>d.id===imported.current);
    assert.deepEqual(bank.list.map(row=>row[0]).sort(),expected());
    await click('silkDraw');await click('silkStart');await q.locator('.silkLane h2').nth(1).waitFor();
    const questions=await q.locator('.silkQuestion h2').allInnerTexts();
    assert.equal(questions.length,2);assert.ok(questions.every(s=>quiz.includes(s)));
    console.log('OK',engine,'old',ext,'lesson opens in a new profile with original questions, roster and points rules, no scores or absences');
   }finally{await context.close()}
  }
 }
 async function takeSeats(where){
  await tap('classroomList',where);await p.locator('#classStudents').waitFor();
  assert.ok(await button('selectOne',3).isDisabled());
  for(const i of [0,1,2])await tap('selectOne',i);
  await tap('classUse','seats');
 }
 async function completeMulti(changed){
  await tap('startNow');await p.locator('#board0 .question').waitFor();
  for(const i of [0,1,2]){
   const board=p.locator('#board'+i),prompt=await board.locator('.question').innerText();
   const answer=prompt.includes(quiz[1])?'西':'东';
   await board.locator('.ans').filter({hasText:new RegExp(answer+'$')}).tap();
  }
  await p.locator('.stationResults').waitFor();
  const state=await read(),r=state.history[0];
  assert.equal(r.mode,'multi');assert.equal(r.deckId,'compass');
  assert.deepEqual(r.sides.map(s=>s.name),names.slice(0,3));
  assert.deepEqual(r.sides.map(s=>s.score),[10,10,10]);
  assert.deepEqual(prompts(r),expected(changed));
  assert.ok(r.sides.every(s=>s.classId===state.lastClass));
  await tap('hall');return state;
 }
 try{
  await p.addInitScript(([k,value])=>{
   if(location.protocol==='file:'&&!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(value));
  },[key,fixture]);
  if(work)fs.copyFileSync(previous,documentPath,fs.constants.COPYFILE_EXCL);
  await p.goto(url,{timeout:60000});await tap('enterGame');
  await tap('classroomList','hall');
  const csv='\ufeff学号,姓名\n01,同学甲\n02,同学甲\n03,同学乙\n04,同学丙';
  await p.setInputFiles('#classFile',{name:'示例四班.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  if(!previous)await p.check('#allStudentNumbers');
  await tap('saveClass');
  await p.locator('#modal.htmlReminder[open] .dialogFoot [data-do=close]').tap();
  await tap('classUse','two');await tap('rollSettings');await p.fill('#absent',names[3]);await tap('saveRoll');await tap('hall');
  const initial=await read(),id=initial.lastClass;
  assert.equal(initial.classes.length,1);assert.deepEqual(initial.classes[0].people,names);
  assert.equal(initial.roll.absent,names[3]);assert.equal(initial.roll.classId,id);
  await tap('launch');await tap('preset',1);await p.fill('#fastN','1');await takeSeats('quick');await tap('useLaunch','start');
  const first=await completeMulti(false);
  assert.equal(await book(id),null);assert.equal(first.points.matches,1);
  console.log('OK shared roster, excluded pupil, duplicate names, quick launch and first hero match');
  if(work)await upgrade(first);

  await tap('launch');await p.selectOption('#fastMode','silk');await p.locator('.silkMaterials').waitFor();
  assert.match(await p.locator('.silkMaterials').innerText(),/示例四班 · 3 人在场/);
  await tap('silkSettings');await p.fill('#silk-goal','1');await p.fill('#silk-timer','0');
  await p.check('[data-silk-rule=order]');await tap('silkApply');
  await tap('silkChoose');assert.ok(await button('silkPickName',3).isDisabled());
  for(const n of [1,0])await tap('silkPickName',n);
  await tap('silkConfirm');
  for(const [i,wish] of ['flight','garden'].entries()){
   await tap('silkMirror',i);await tap('silkWish',wish);await tap('silkSaveLook');
  }
  await tap('silkBank');await tap('editQuestion',0);await p.fill('#qField0',revision);await tap('saveQuestion');
  await p.locator('#vList').filter({hasText:revision}).waitFor();await tap('useDeck');
  await tap('silkStart');await p.locator('#silkLane0 h2').filter({hasText:revision}).waitFor();
  await p.locator('#silkLane1 h2').filter({hasText:quiz[1]}).waitFor();await shot('two-interests');
  for(const i of [0,1])await p.locator('#silkLane'+i+' .silkOption').filter({hasText:/东$/}).tap();
  await p.locator('.silkResult').waitFor();
  const second=await read(),r=second.history[0];
  assert.equal(r.mode,'silk');assert.equal(r.deckId,'compass');assert.equal(r.classLabel,'示例四班');
  assert.deepEqual(r.sides.map(s=>s.name),[names[1],names[0]]);assert.deepEqual(r.sides.map(s=>s.score),[10,0]);
  assert.deepEqual(second.shortcut,first.shortcut);
  assert.deepEqual(second.rules,{duelFinish:'hp',rushFinish:'hp',soloFinish:'hp',...first.rules});
  assert.deepEqual(second.history[1],first.history[0]);assert.equal(second.points.matches,2);
  await tap('silkSetup');await tap('silkMirror',0);await tap('silkPin');await tap('silkSaveLook');
  const before=await book(id),records=new Map(JSON.parse(before).people);
  assert.equal(records.size,2);
  for(const [i,wish] of ['garden','flight'].entries()){
   const row=records.get(names[i]);assert.equal(row.wish,wish);assert.equal(row.hits,i);
   assert.equal(row.items.length,i);assert.equal(Object.keys(row.pinned).length,i);
  }
  console.log('OK seats reversed, individual themes and pin, updated question, old answers retained');

  await tap('silkHall');await tap('mode','multi');await takeSeats('seats');await tap('partyStart');
  const third=await completeMulti(true);
  assert.deepEqual(third.history.slice(1),second.history);assert.equal(third.points.matches,3);
  assert.deepEqual(third.silkRules,second.silkRules);assert.deepEqual(third.roll,initial.roll);
  assert.equal(await book(id),before);
  const scores=names.map(n=>third.points.students['@class:'+JSON.stringify([id,n])]?.score);
  assert.deepEqual(scores,[17,33,12,undefined]);
  console.log('OK updated question in original PK, same honor keys across games, no extra wardrobe items');

  await p.reload({timeout:60000});await tap('enterGame');await tap('classTools');await tap('history');
  assert.equal(await p.locator('.records .record').count(),3);await shot('shared-history');await tap('past',1);
  await p.selectOption('#reviewStudent','1');await tap('wrongOnly',1);assert.equal(await p.locator('.reviewItem').count(),1);
  await tap('retry',1);await p.locator('.practiceOption').filter({hasText:/西$/}).tap();await tap('nextPractice');
  await p.locator('.practiceDone').waitFor();
  assert.match(await p.locator('.practiceDone').innerText(),/1 \/ 1/);
  const last=await read();assert.deepEqual(last.history,third.history);assert.deepEqual(last.points,third.points);
  assert.equal(last.classes.length,1);assert.equal(last.lastClass,id);assert.equal(await book(id),before);
  console.log('OK reopened classroom, history and individual retry without points or loot');

  // Both players leave the board after answering. A late external observer
  // should see the result. Independently time the full fitting in the page
  // so early settlement, missing trays and double awards are still failures.
  await tap('close');await p.locator('#reviewStudent').waitFor();await tap('close');
  await p.locator('.records').waitFor();await tap('close');await tap('silkSetup');
  await tap('silkSettings');await tap('silkReward','everyone');await p.fill('#silk-diy','10');await tap('silkApply');
  await tap('silkChoose');for(const i of [0,1])await tap('silkPickName',i);
  await tap('silkLaunchPicked');await p.locator('#silkLane0 .silkQuestion').waitFor();
  assert.deepEqual(await p.locator('.silkLane').evaluateAll(nodes=>nodes.map(n=>n.dataset.wish)),['garden','flight']);
  await p.evaluate(()=>{
   const log=window.classroomViews=[];
   const observer=new MutationObserver(()=>{
    const view=document.querySelector('.silkDIY')?'fitting':document.querySelector('.silkResult')?'result':'';
    if(view)log.push({view,at:performance.now(),count:document.querySelectorAll('.silkFitting').length,
     cards:document.querySelectorAll('.silkPiece').length,clock:document.querySelector('#silkClock')?.textContent});
    if(view==='result')observer.disconnect();
   });
   observer.observe(document.getElementById('app'),{childList:true});
  });
  for(const [i,answer] of ['东','西'].entries())await p.locator('#silkLane'+i+' .silkOption').filter({hasText:new RegExp(answer+'$')}).tap();
  await p.locator('.silkDIY').waitFor();await p.waitForTimeout(10900);
  await p.locator('.silkResult').waitFor();
  const events=await p.evaluate(()=>window.classroomViews);
  assert.deepEqual(events.map(s=>s.view),['fitting','result']);
  const [fitting,result]=events,ms=Math.round(result.at-fitting.at);
  assert.equal(fitting.clock,'00:10');assert.equal(fitting.count,2);assert.equal(fitting.cards,2);
  assert.ok(ms>=9990&&ms<12000,JSON.stringify(events));
  assert.equal(await p.locator('.silkFitting').count(),0);
  const final=await read(),changed=new Map(JSON.parse(await book(id)).people);
  assert.equal(final.history.length,4);assert.equal(final.points.matches,4);
  assert.deepEqual(final.history[0].sides.map(s=>s.score),[10,10]);
  for(const n of names.slice(0,2)){
   const from=records.get(n),to=changed.get(n);
   assert.equal(to.items.length,from.items.length+1);assert.equal(to.rounds,from.rounds+1);
   assert.deepEqual(to.pinned,from.pinned);assert.equal(to.wish,from.wish);
  }
  if(work){
   await classroom.close();
   for(const engine of targets){
    const receiver=engine===channel?browser:await launch(engine);
    try{await checkEarlierCourses(receiver,engine)}
    finally{if(receiver!==browser)await receiver.close()}
   }
  }
  assert.deepEqual(errors,[]);console.log('OK',channel,'two unattended trays, automatic settlement once, same pins and no network',ms+'ms');
 }catch(error){
  await shot('failure').catch(()=>{});console.error(errors);throw error;
 }finally{
  await browser.close();
  if(work){
   for(const f of [documentPath,course('json'),course('html')])if(fs.existsSync(f))fs.unlinkSync(f);
   fs.rmdirSync(work);
  }
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
