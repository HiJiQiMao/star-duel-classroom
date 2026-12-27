// Teacher and student flows exercised against a real, unmodified classroom
// build. Fresh offline contexts, synthetic names and courses, no personal data.
'use strict';
const launchBrowser=require('./silk-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const [input='dist/index.html',output='dist/silk-smoke',channel='chrome']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(input)).href,key='starDuel.constellation.v1.local';
fs.mkdirSync(output,{recursive:true});
const errors=[],results=[];
const log=(name,detail=true)=>{console.log(name,detail);results.push({name,detail})};
const sampleClass={format:'star-silk-students-2',label:'测试甲班',roster:[
 {name:'同名',id:'31',record:{attempts:8,correct:5,owned:['person:32','posthead:6','postcape:6','pet:3'],look:{person:32,suit:2004,head:6,cape:6,pet:3},pinned:{32:{person:32,suit:2004,pet:3}}}},
 {name:'同名',id:'17',record:{attempts:5,correct:5,look:{person:0,suit:40,head:3,pet:2},album:[{person:55}]}},
 {name:'请假',id:'15',away:true}, {name:'测试甲',id:'4'},{name:'测试乙',id:'5'}, {name:'测试丙',id:'6'},
]};
const code=v=>typeof v==='string'?v:JSON.stringify(v);
const get=(page,action,value)=>page.locator(`[data-do="${action}"]`+(value!==undefined?`[data-v="${value}"]`:''));
const click=(p,id,v)=>get(p,id,v).first().tap();
const closed=p=>p.locator('#modal:not([open])').waitFor({state:'attached'});
const back=async p=>{await p.locator('#modal .dialogTop [data-do=close]').tap()};
const waitForPage=(p,view)=>p.waitForSelector('body[data-view="'+view+'"]');
async function shot(p,title){await p.waitForTimeout(210);await p.screenshot({path:path.join(output,title+'.jpg'),quality:90})}
async function state(p){return p.evaluate(key=>{
 const local=JSON.parse(localStorage.getItem(key)||'null');
 const books=Object.keys(localStorage).filter(id=>id.startsWith(key+'.silk.class.')).sort().map(id=>({id,people:JSON.parse(localStorage[id]).people}));
 return {books,classes:local?.classes,trial:localStorage.getItem(key+'.silk.trial'),last:local?.lastClass,history:local?.history||[],points:local?.points,rules:local?.silkRules};
},key)}
async function importWardrobe(p,file){
 await p.locator('#silkPrivateFile').setInputFiles({name:'测试.json',mimeType:'application/json',buffer:Buffer.from(code(file))});
 await get(p,'yes').waitFor();await click(p,'yes');await closed(p);await waitForPage(p,'silkSetup');
}
async function receive(p,button,confirm=false){
 const done=p.waitForEvent('download');await click(p,button);if(confirm)await click(p,'yes');
 const file=await done,data=fs.readFileSync(await file.path(),'utf8');await file.delete();return [file.suggestedFilename(),data];
}
async function restoreNames(p){
 const before=await state(p),c=before.classes.find(x=>x.id===before.last);
 const without=c.people.slice(1),retry=[...c.people];
 async function edit(names){
  await click(p,'editClass');await p.fill('#pasteClass',names.join('\n'));await click(p,'pasteClass');
 }
 await click(p,'silkClasses');await edit(without);
 assert.match(await p.locator('#rosterOutfitInfo').innerText(),/1 位同学/);
 assert.ok(await get(p,'saveClass').isEnabled());await click(p,'saveClass');
 await edit(retry);assert.ok(await get(p,'saveClass').isDisabled());
 assert.match(await p.locator('#rosterOutfitInfo').innerText(),/同名·31/);
 await shot(p,'same-name');await p.fill('#className','模拟改名');await click(p,'reviseNames');
 assert.equal(await p.inputValue('#pasteClass'),retry.join('\n'));
 retry[0]='同名·91';await p.fill('#pasteClass',retry.join('\n'));await click(p,'pasteClass');
 assert.equal(await p.inputValue('#className'),'模拟改名');assert.ok(await get(p,'saveClass').isEnabled());
 assert.ok(!await p.locator('#linkPrevious').isVisible());await click(p,'saveClass');await back(p);
 await click(p,'silkChoose');await click(p,'silkPickName',0);await click(p,'silkPickName',1);await click(p,'silkConfirm');
 await click(p,'silkMirror',0);assert.equal(await get(p,'silkRole').count(),2);assert.equal(await get(p,'silkItem').count(),0);
 assert.match(await p.locator('.silkCaseHead small').textContent(),/3 件新单品解锁月芽/);
 await click(p,'silkRole',30);assert.match(await p.locator('.silkCaseHead small').textContent(),/解锁望舒/);
 await click(p,'silkCloseMirror');await click(p,'silkGuest');await click(p,'silkClasses');await edit(c.people);
 await p.fill('#className',c.label);assert.ok(await get(p,'saveClass').isDisabled());
 await p.check('#linkPrevious');await click(p,'saveClass');await back(p);
 const after=await state(p);assert.deepEqual(after.books,before.books);
 assert.deepEqual(after.classes.find(x=>x.id===c.id).people,c.people);
 log('Removed and returning pupils are confirmed, matching names with different IDs start clean, both original books stay intact');
}
async function test(){
 const b=await launchBrowser(channel);let p;
 async function fresh(width,height){
  const page=await launchBrowser.page(b,{viewport:{width,height},offline:true,hasTouch:true,reducedMotion:'reduce',acceptDownloads:true});
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.stack.slice(0,400)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Unexpected network request')});
  await page.goto(url);await get(page,'enterGame').waitFor();return page;
 }
 try{
  p=await fresh(1280,720);await click(p,'experience');await click(p,'dojo');await waitForPage(p,'dojo');
  const retreat=p.locator('body[data-view=dojo] [data-do=cover], body[data-view=dojo] [data-do=dojoBack],body[data-view=dojo] [data-do=experience]');
  if(await retreat.count())await retreat.first().tap();else await p.keyboard.press('Escape');
  await waitForPage(p,'cover');if(!await get(p,'silkTrial').count())await click(p,'experience');
  await click(p,'silkTrial');await p.waitForSelector('#silk-mirror[data-ready]');
  await click(p,'silkTab','roles');await click(p,'silkRole',32);await click(p,'silkTab','wings');await click(p,'silkItem','wings:21');await click(p,'silkTab','pet');await click(p,'silkItem','pet:23');
  await click(p,'silkScenes');await click(p,'silkScene',10);await click(p,'silkSaveLook');await shot(p,'trial');
  let s=await state(p);assert.equal(s.books.length,0);assert.equal(s.history.length,0);assert.equal(JSON.parse(s.trial).last,32);
  await click(p,'silkCloseMirror');await waitForPage(p,'cover');await back(p);await click(p,'enterGame');await click(p,'silkSetup');
  await shot(p,'setup');await click(p,'silkArchive');await shot(p,'empty');
  await importWardrobe(p,sampleClass);s=await state(p);
  assert.equal(s.classes.length,1);assert.equal(s.books[0].people.length,2);assert.equal(s.classes[0].progress.absent,'请假');
  assert.equal(s.books[0].people[0][0],'同名·31');assert.equal(s.books[0].people[0][1].pinned[32].head??0,0);
  assert.equal(s.books[0].people[1][1].items.length,3);assert.ok(!s.books[0].people[1][1].inherited.includes(55));
  log('Legacy whitelist and pre-whitelist records');
  await click(p,'silkArchive');await p.waitForSelector('#silk-rank-0[data-ready]');await shot(p,'scores');
  assert.deepEqual(await p.locator('.silkTopTable tr td:first-child').allTextContents(),['1','1']);
  await click(p,'silkBoard','style');await shot(p,'styles');
  const [anonName,anon]=await receive(p,'silkAnon');assert.ok(!/同名|测试甲班|请假/.test(anonName+anon));assert.ok(anon.includes('魅力值'));
  const [,names]=await receive(p,'silkNamesCSV',true);assert.ok(names.includes('同名·17'));assert.ok(names.includes('同名·31'));
  const [,backup]=await receive(p,'silkBackup',true);const doc=JSON.parse(backup);
  assert.equal(doc.roster[0].record.pinned[32].head,0);
  assert.equal(doc.roster.length,6);assert.equal(doc.roster[2].away,true);assert.equal(doc.roster[0].record.items.includes('wings:21'),false);
  const before=await state(p);await importWardrobe(p,backup);s=await state(p);
  assert.equal(s.classes.length,2);assert.notEqual(s.classes[0].id,s.classes[1].id);assert.notEqual(s.classes[0].label,s.classes[1].label);
  assert.deepEqual(s.books.map(book=>book.people),[before.books[0].people,before.books[0].people]);
  log('Independent anonymous/private files, duplicated classes never overwrite');
  await restoreNames(p);
  await click(p,'silkChoose');await shot(p,'picker');
  assert.equal(await get(p,'silkPickName',2).isDisabled(),true);
  await p.fill('#silkFind','31');assert.equal(await get(p,'silkPickName').count(),1);await click(p,'silkPickName',0);await p.fill('#silkFind','');
  await click(p,'silkPickName',3);await click(p,'silkConfirm');await closed(p);
  await p.waitForSelector('#silk-seat-0[data-person="32"]');await click(p,'silkMirror',1);
  assert.equal(await get(p,'silkRole').count(),2);assert.equal(await get(p,'silkTab').count(),1);await shot(p,'starter');
  await click(p,'silkRole',30);assert.equal(await get(p,'silkPin').count(),0);await click(p,'silkSaveLook');await click(p,'silkSettings');
  await click(p,'silkReward','everyone');await shot(p,'rules');await p.fill('#silk-diy','9');await click(p,'silkApply');assert.ok(await get(p,'silkApply').isVisible());
  await p.fill('#silk-diy','10');await p.fill('#silk-goal','1');await click(p,'silkApply');await closed(p);
  await click(p,'silkStart');await click(p,'silkGo');await click(p,'silkPause');await shot(p,'pause');await click(p,'silkExplain',0);await shot(p,'explain');
  await click(p,'silkResume');await click(p,'silkPause');await click(p,'silkQuit');await click(p,'yes');await closed(p);
  await waitForPage(p,'silkSetup');s=await state(p);assert.equal(s.history.length,0);
  await click(p,'silkGuest');await click(p,'silkStart');await p.locator('#silkLane0 .silkOption').first().tap();await p.locator('#silkLane1 .silkOption').first().tap();
  await p.waitForSelector('.silkDIY,.silkResult');if(await p.locator('.silkDIY').count())await click(p,'silkSkip');await waitForPage(p,'silkResult');
  const practice=await state(p);assert.deepEqual(practice.books,s.books);assert.deepEqual(practice.history,s.history);assert.deepEqual(practice.points,s.points);
  await click(p,'silkSetup');await waitForPage(p,'silkSetup');await click(p,'silkDraw');await p.reload();await click(p,'enterGame');await click(p,'silkSetup');
  const loaded=await state(p);assert.deepEqual(loaded.books,s.books);assert.deepEqual(loaded.rules,s.rules);
  await click(p,'silkTrialFromSetup');await p.waitForSelector('#silk-mirror[data-person="32"]');await click(p,'silkTab','wings');assert.equal(await get(p,'silkItem','wings:21').getAttribute('aria-pressed'),'true');
  await click(p,'silkCloseMirror');await waitForPage(p,'silkSetup');
  log('Pinned characters, filtered attendance, settings, quit, guest match, reload and free fitting remain separate');
  await p.context().close();p=await fresh(390,844);await click(p,'enterGame');await click(p,'silkSetup');await click(p,'silkArchive');await importWardrobe(p,backup);
  s=await state(p);assert.equal(s.classes.length,1);assert.deepEqual(s.books[0].people,before.books[0].people);assert.equal(s.trial,null);
  await shot(p,'mobile');await click(p,'silkArchive');await shot(p,'mobile-board');await back(p);
  await click(p,'silkChoose');await shot(p,'mobile-picker');await back(p);await click(p,'silkSettings');await shot(p,'mobile-settings');await back(p);
  await click(p,'silkArchive');await p.locator('#silkPrivateFile').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{broken')});
  await p.waitForSelector('#toast.show');assert.equal((await state(p)).classes.length,1);
  log('Fresh offline browser restores all six seats, rejects a broken file');assert.deepEqual(errors,[]);
 }catch(e){if(p&&!p.isClosed()){
   console.log('view',await p.locator('body').innerText({timeout:1200}).then(s=>s.slice(0,310)).catch(()=>''));
   await p.screenshot({path:path.join(output,'failed.jpg'),quality:85,timeout:5000}).catch(()=>{});
  }console.error(errors);throw e}
 finally{fs.writeFileSync(path.join(output,'archive.json'),JSON.stringify({results,errors},null,2));await b.close()}
}
test().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1});
