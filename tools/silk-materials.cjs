// Use a clean file:// browser profile and only generated school data. Exercise
// the ordinary dialogs as a teacher, without private state or game hooks.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launchBrowser=require('./silk-browser.cjs');
const XLSX=require('../src/xlsx.full.min.js');
const [input='dist/index.html',out='dist/silk-materials',channel='chrome']=process.argv.slice(2);
const address=pathToFileURL(path.resolve(input)).href,key='starDuel.constellation.v1.local';
fs.mkdirSync(out,{recursive:true});
const save=name=>path.resolve(out,name),notes=[],issues=[];
const log=label=>{notes.push(label);console.log('OK',label)};
const sheet=(name,rows)=>{
 const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(rows),'测试');
 return {name:name+'.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(XLSX.write(book,{type:'array',bookType:'xlsx'}))};
};
const raw=(name,text)=>({name,mimeType:'text/plain',buffer:Buffer.from('\ufeff'+text,'utf8')});
const roster=sheet('模拟班',[['学号','姓名'],['01','同学甲'],['02','同学甲'],['03','同学乙'],['04','同学丙'],['05','同学丁']]);
const sample=[['题目','正确答案','干扰项1','干扰项2','干扰项3','解析'],...Array.from({length:12},(_,i)=>['模拟题'+(i+1),'正确'+(i+1),'备选甲','备选乙','备选丙','这是课堂讲解 '+(i+1)])];
const sets=[['模拟表格',sheet('模拟表格',sample)],['模拟逗号',raw('模拟逗号.csv',sample.map(row=>row.join(',')).join('\r\n'))],
 ['模拟制表',raw('模拟制表.tsv',sample.map(row=>row.join('\t')).join('\n'))],['模拟词表',raw('模拟词表.txt',sample.slice(1).map(row=>row.slice(0,2).join('\t')).join('\n'))]];
const button=(p,id,v)=>p.locator(`[data-do="${id}"]${v===undefined?'':`[data-v="${v}"]`}`).first();
const click=(p,id,v)=>button(p,id,v).click();
const prep=(p,id)=>p.locator(`#prepHost [data-a="${id}"]:visible`).first().click();
const wait=(p,selector)=>p.locator(selector).first().waitFor();
const profile=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const shot=(p,name)=>p.screenshot({path:save(name+'.jpg'),quality:85});
const leave=async p=>{
 await wait(p,'#modal.htmlReminder[open]');await p.locator('#modal .dialogFoot [data-do="close"]').click();
};
async function download(p,id,filename){
 const ready=p.waitForEvent('download',{timeout:50000});await click(p,id);const file=await ready;
 await file.saveAs(save(filename));await file.delete();return fs.readFileSync(save(filename),'utf8');
}
async function addPeople(p){
 await click(p,'silkClasses');await p.setInputFiles('#classFile',roster);await wait(p,'#className');
 assert.match(await p.locator('#classPreview').innerText(),/同学甲·01/);assert.match(await p.locator('#classPreview').innerText(),/同学甲·02/);
 assert.doesNotMatch(await p.locator('#classPreview').innerText(),/同学乙·03/);
 await p.check('#allStudentNumbers');assert.match(await p.locator('#classPreview').innerText(),/同学乙·03/);
 await p.selectOption('#numColumn','-1');assert.ok(!await p.locator('#allStudentNumbers').isVisible());
 await p.selectOption('#numColumn','0');await shot(p,'roster-numbers');
 await click(p,'saveClass');await leave(p);await click(p,'classUse','silk');
 await wait(p,'.silkMaterials');assert.match(await p.locator('.silkMaterials').innerText(),/模拟班 · 5 人在场/);
 const c=(await profile(p)).classes[0];assert.equal(c.people.length,5);assert.equal(c.label,'模拟班');
 assert.equal(c.people[2],'同学乙·03');await click(p,'silkChoose');
 const find=p.locator('#silkFind');await find.fill('同学甲');await find.press('Enter');
 assert.equal(await p.locator('.silkPeople [aria-pressed=true]').count(),0);
 await find.fill('０３');await find.press('Enter');assert.equal(await find.inputValue(),'');
 await find.fill('02');await click(p,'silkPickName',1);assert.equal(await find.inputValue(),'');
 assert.equal(await p.locator('.silkPeople [aria-pressed=true]').count(),2);
 await p.keyboard.press('Escape');
 log('Roster XLSX, opt-in IDs, duplicate names, search with full-width digits and keyboard selection');
}
async function addBank(p,name,file){
 await click(p,'silkBank');await click(p,'newDeck');await p.setInputFiles('#file',file);
 await p.locator('#validation').filter({hasText:/12/}).waitFor();await p.fill('#deckName',name);await click(p,'saveDeck');await leave(p);
 const s=await profile(p),d=s.decks.find(x=>x.id===s.current);assert.equal(d.name,name);assert.equal(d.list.length,12);
 assert.match(await p.locator('.silkMaterials').innerText(),new RegExp(name));log(file.name+' / '+d.list.length+' questions');
}
async function editBank(p){
 await click(p,'silkBank');await click(p,'editQuestion','0');await p.fill('#qField0','模拟首题改后');await click(p,'saveQuestion');
 await p.locator('#vList').filter({hasText:'模拟首题改后'}).waitFor();
 const text=await download(p,'deckCSV','materials.csv');assert.match(text,/模拟首题改后/);assert.ok(!text.includes('同学甲'));
 await click(p,'useDeck');await p.locator('.silkMaterials').waitFor();
 await click(p,'silkSettings');await p.fill('#silk-goal','2');await p.fill('#silk-timer','120');
 await p.locator('input[data-silk-rule=order]').check();await click(p,'silkApply');
 await click(p,'silkChoose');await click(p,'silkPickName','0');await click(p,'silkPickName','1');await click(p,'silkConfirm');
 const before=await profile(p);await click(p,'silkPrepare');await wait(p,'#prepHost');await shot(p,'desk');
 await prep(p,'try');await wait(p,'#prepHost #stage .present');await prep(p,'reveal');await shot(p,'preview');await prep(p,'back');await prep(p,'game');
 await wait(p,'.silkSetup');const after=await profile(p);
 assert.deepEqual(before.history,after.history);assert.equal(after.current,before.current);
 assert.deepEqual(await p.locator('.silkPlaque b').allTextContents(),['1P同学甲·01','2P同学甲·02']);
 log('Edit a question, download CSV, preview and reveal without consuming questions, return with seats');
}
async function play(p){
 await click(p,'silkStart');await wait(p,'#silkLane0 .silkQuestion');
 assert.equal(await p.locator('#silkLane0 .silkQuestion h2').innerText(),'模拟首题改后');
 for(let i=0;i<2;i++)for(let seat=0;seat<2;seat++){
  const target=i===0&&!seat?'正确4':'正确'+(1+i+seat*2);
  const lane=p.locator('#silkLane'+seat);await lane.locator('.silkProgress').filter({hasText:`第 ${i+1} /`}).waitFor();
  if(!i&&!seat)await lane.locator('.silkOption').filter({hasNotText:'正确1'}).first().click();
  else await lane.locator('.silkOption').filter({hasText:new RegExp(target+'$')}).click();
 }
 await wait(p,'.silkResult');const s=await profile(p);assert.equal(s.history.length,1);assert.equal(s.history[0].sides[0].hits,1);assert.equal(s.history[0].sides[1].hits,2);
 assert.equal(s.history[0].classLabel,'模拟班');
 const savedBook=()=>p.evaluate(k=>localStorage.getItem(k),key+'.silk.class.'+encodeURIComponent(s.lastClass));
 const previous=await savedBook();assert.ok(previous);
 await click(p,'silkReview');await wait(p,'#reviewStudent');
 assert.equal(await p.locator('.reviewItem').count(),4);
 await p.selectOption('#reviewStudent','1');assert.equal(await p.locator('.reviewItem').count(),2);
 assert.equal(await button(p,'retry').count(),0);await click(p,'wrongOnly');assert.equal(await p.locator('.reviewItem').count(),0);
 await p.selectOption('#reviewStudent','0');assert.equal(await p.locator('.reviewItem').count(),1);
 assert.equal(await button(p,'retry').innerText(),'个人重练');await shot(p,'review-one');
 await click(p,'retry');await p.locator('.practiceOption').filter({hasText:/正确1$/}).click();await click(p,'nextPractice');
 await wait(p,'.practiceDone');assert.match(await p.locator('.practiceDone').innerText(),/1 \/ 1/);
 await click(p,'retry');await wait(p,'.practice');await p.locator('#modal .dialogFoot [data-do=close]').click();
 assert.equal(await p.locator('#reviewStudent').inputValue(),'0');assert.equal(await p.locator('.reviewItem').count(),1);
 const csv=await download(p,'exportCSV','scores.csv');assert.match(csv,/班级.*席位/);
 assert.match(csv,/同学甲·01.*模拟班.*1P/);assert.match(csv,/同学甲·02.*模拟班.*2P/);
 await p.keyboard.press('Escape');await p.locator('#modal[open]').waitFor({state:'hidden'});
 const after=await profile(p);assert.deepEqual(s.history,after.history);assert.deepEqual(s.points,after.points);assert.equal(await savedBook(),previous);
 log('Filter and retry one pupil’s mistakes without affecting points, outfits or history. CSV retains both seats and the class');
 await click(p,'silkTeach');await wait(p,'#modal[open]');await shot(p,'misses');await p.keyboard.press('Escape');
 await p.locator('#modal[open]').waitFor({state:'hidden'});
 await click(p,'silkSetup');await click(p,'silkPrepare');await prep(p,'review');await wait(p,'#prepHost #review');
 assert.match(await p.locator('#prepHost #review').innerText(),/模拟首题改后/);await shot(p,'review');await prep(p,'game');
 await wait(p,'.silkSetup');log('Real answers reach the same history and wrong-question view in the teacher desk');
}
async function exportCourse(p){
 await click(p,'silkBank');await click(p,'packDeck');await p.selectOption('#exportKind','json');await p.selectOption('#exportScope','one');
 const text=await download(p,'exportGame','one.json');assert.ok(!text.includes('同学甲')&&!text.includes('pinned'));
 const data=JSON.parse(text);assert.equal(data.startMode,'silk');assert.equal(data.silkRules.goal,2);assert.equal(data.deck.list[0][0],'模拟首题改后');
 await click(p,'packDeck');await p.selectOption('#exportScope','one');await p.check('#withClasses');
 const html=await download(p,'exportGame','class.html');const pack=JSON.parse(html.match(/<script id="pack" type="application\/json">(.*?)<\/script>/s)[1]);
 assert.equal(pack.roster.classes[0].people.length,5);assert.ok(!pack.history&&!pack.people&&!pack.students);assert.ok(!JSON.stringify(pack).includes('pinned'));
 assert.equal(pack.startMode,'silk');assert.equal(pack.silkRules.goal,2);assert.equal(pack.silkRules.order,true);log('JSON export excludes names. HTML opt-in roster includes five names but no wardrobe or report');
}
async function preserveRoster(p){
 const before=await profile(p),id=before.classes[0].id;
 const oldBook=()=>p.evaluate(k=>localStorage.getItem(k),key+'.silk.class.'+encodeURIComponent(id));
 const records=await oldBook();assert.ok(records);assert.equal(before.history.length,1);
 // The exact same export still creates fresh class IDs on explicit replacement.
 const incoming=JSON.parse(fs.readFileSync(save('one.json'),'utf8'));
 // Loading another teacher's lesson while a pair is standing at the board
 // must never silently convert their seats to practice slots.
 for(const kind of ['quartet','trio','duel']){
  const note={...incoming,silkRules:{...incoming.silkRules,kind}};
  if(!await p.locator('#course').count())await click(p,'silkBank');
  await p.setInputFiles('#course',raw('换人数.json',JSON.stringify(note)));
  await click(p,'yes');await leave(p);await wait(p,'.silkMaterials');
  assert.equal(await p.locator('.silkKinds [data-do=silkKind][aria-pressed=true]').getAttribute('data-v'),kind);
  assert.deepEqual((await p.locator('.silkPlaque b').allTextContents()).slice(0,2),['1P同学甲·01','2P同学甲·02']);
  if(kind==='quartet'){
   assert.equal(await p.locator('.silkVacant').count(),2);assert.equal(await button(p,'silkStart').count(),0);
   // The teacher may want to change the clock before calling two more pupils.
   await click(p,'silkSettings');await p.fill('#silk-timer','83');await click(p,'silkApply');
   assert.equal(await p.locator('dialog[open]').count(),0);
   assert.match(await p.locator('.silkMaterials').innerText(),/83 秒/);
   assert.equal(await p.locator('.silkVacant').count(),2);
   await shot(p,'extra-seats');await p.locator('.silkStart').click();
   assert.equal(await p.locator('.silkPeople [aria-pressed=true]').count(),2);
   await p.keyboard.press('Escape');await click(p,'silkDraw');
   assert.equal(await p.locator('.silkVacant').count(),0);
   assert.deepEqual((await p.locator('.silkPlaque b').allTextContents()).slice(0,2),['1P同学甲·01','2P同学甲·02']);
  }
  assert.equal(await button(p,'silkStart').count(),1);assert.equal(await oldBook(),records);
 }
 log('Loading 4, 3 and 2-seat courses preserves existing pupils and requires filling new seats before launch');
 incoming.roster={classes:[{id,label:'外来班',people:['同学甲·01','同学甲·02']}],lastClass:id};
 for(const replace of [false,true]){
  if(!await p.locator('#course').count())await click(p,'silkBank');
  await p.setInputFiles('#course',raw('含名单课件.json',JSON.stringify(incoming)));
  const checkbox=p.locator('#courseReplaceClasses');await checkbox.waitFor();assert.equal(await checkbox.isChecked(),false);
  if(replace){await checkbox.check();assert.match(await button(p,'yes').innerText(),/替换/)}
  else await shot(p,'preserve-class');
  await click(p,'yes');await leave(p);await wait(p,'.silkMaterials');
  const data=await profile(p);assert.equal(data.history.length,1);assert.equal(await oldBook(),records);
  if(!replace){
   assert.deepEqual(data.classes,before.classes);assert.equal(data.lastClass,before.lastClass);
   await click(p,'silkArchive');await wait(p,'.silkTopTable');assert.equal(await p.locator('.silkTopTable tbody tr').count(),2);
   await p.keyboard.press('Escape');
  }else{
   assert.equal(data.classes[0].label,'外来班');assert.notEqual(data.classes[0].id,id);
   await click(p,'silkArchive');await wait(p,'.silkEmpty');assert.equal(await p.locator('.silkTopTable').count(),0);
   await p.keyboard.press('Escape');
  }
 }
 log('Existing roster and outfits survive importing questions, explicit roster replacement isolates identically named pupils');
}
async function importCourse(p,ext){
 await click(p,'silkBank');await p.setInputFiles('#course',save(ext==='json'?'one.json':'class.html'));
 await click(p,'yes');await leave(p);await wait(p,'.silkMaterials');
 const s=await profile(p);assert.equal(s.silkRules.goal,2);assert.equal(s.history.length,0);assert.equal(s.classes.length,ext==='json'?0:1);
 const d=s.decks.find(d=>d.id===s.current);assert.equal(d.list[0][0],'模拟首题改后');
 log('Import '+ext+' in a clean browser, including rules and the expected class scope');
}
async function run(){
 const b=await launchBrowser(channel);let p;
 const open=async(url=address)=>{
  if(p)await p.context().close();
  p=await launchBrowser.page(b,{offline:true,reducedMotion:'reduce',viewport:{width:1280,height:720},acceptDownloads:true});p.setDefaultTimeout(14000);
  p.on('pageerror',e=>issues.push(e.stack.slice(0,350)));p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,180))});
  p.on('request',q=>{if(/^https?:/.test(q.url()))issues.push('Network '+q.url().slice(0,90))});
  await p.goto(url);await wait(p,'.enterGame');
  if(url!==address){
   assert.match(await p.locator('.enterGame').innerText(),/进入衣橱/);
   assert.match(await p.locator('.coverLesson').innerText(),/星穹衣橱/);await p.waitForTimeout(1050);await shot(p,'lesson-cover');
  }
  await click(p,'enterGame');if(url===address)await click(p,'silkSetup');
  await wait(p,'.silkSetup');assert.equal(await p.locator('.silkPlay').count(),0);return p;
 };
 try{
  await open();await addPeople(p);for(const row of sets)await addBank(p,...row);await editBank(p);await play(p);await exportCourse(p);await preserveRoster(p);
  for(const ext of ['json','html'])await importCourse(await open(),ext);
  await open(pathToFileURL(save('class.html')).href);const details=await p.locator('.silkMaterials').innerText();assert.match(details,/模拟词表/);assert.match(details,/5 人在场/);
  await click(p,'silkDraw');await click(p,'silkStart');await wait(p,'#silkLane0 .silkQuestion');assert.match(await p.locator('#silkLane0').innerText(),/模拟首题改后/);
  log('Double-click exported HTML offline, select two students and start the edited deck');assert.deepEqual(issues,[]);
 }catch(e){
  if(p){console.log('page',await p.locator('body').innerText({timeout:1200}).then(t=>t.slice(-560)).catch(()=>''));await shot(p,'failed').catch(()=>{})}
  console.log('issues',issues.slice(0,3));throw e;
 }finally{fs.writeFileSync(save('materials.json'),JSON.stringify({notes,issues},null,2));await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,590));process.exitCode=1});
