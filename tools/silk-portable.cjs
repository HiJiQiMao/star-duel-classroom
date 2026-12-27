// Only synthetic data and disposable browser profiles. Save-picker calls use
// an in-memory sink. Download its last complete Blob to test the real file.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launchBrowser=require('./silk-browser.cjs');
const [input='dist/index.html',out='dist/silk-portable',channel='chrome']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const key='starDuel.constellation.v1.local',issues=[],steps=[];
const ok=stage=>{steps.push(stage);console.log('OK',stage)};
const file=name=>path.resolve(out,name+'.html');
const button=(p,id,v)=>p.locator(`[data-do="${id}"]${v===undefined?'':`[data-v="${v}"]`}:visible`).first();
const tap=(p,id,v)=>button(p,id,v).click();
const close=async p=>{await p.keyboard.press('Escape');await p.locator('#modal[open]').waitFor({state:'hidden'})};
const config={offline:true,reducedMotion:'reduce',viewport:{width:1280,height:720},acceptDownloads:true};
async function page(browser){
 const p=await launchBrowser.page(browser,config);p.setDefaultTimeout(14500);
 p.on('pageerror',err=>issues.push(err.message.slice(0,128)));
 p.on('request',req=>{if(/^https?:/.test(req.url()))issues.push('Unexpected network request')});
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,128))});
 return p;
}
async function download(p,action,name){
 const ready=p.waitForEvent('download',{timeout:40000});await action();const d=await ready;
 await d.saveAs(file(name));await d.delete();assert.ok(fs.statSync(file(name)).size>60*1024*1024);
}
function checkPack(data,named){
 assert.equal(data.startMode,'silk');assert.equal(data.library.current,'test');
 assert.equal(data.library.decks[0].list[0][0],'新第一题');
 assert.equal(data.silkRules.kind,'rush');assert.equal(data.silkRules.goal,2);
 assert.equal(data.silkRules.diy,17);assert.equal(data.silkRules.reward,'everyone');
 assert.equal(data.silkRules.order,true);assert.ok(!data.history&&!data.leaderboard&&!data.roll);
 assert.ok(!/pinned|attempts|\.silk\.class|students|私有队员|私人队伍|缺席标记/.test(JSON.stringify(data)));
 if(named){
  assert.equal(data.roster.classes[0].people.at(-1),'仅随名单保存');assert.equal(data.roster.classes[0].people.length,7);
  assert.deepEqual(Object.keys(data.roster.classes[0]).sort(),['id','label','people']);
 }else{assert.equal(data.roster,undefined);assert.ok(!/课堂专用样本|仅随名单保存|同学甲/.test(JSON.stringify(data)))}
}
async function source(browser){
 const p=await page(browser);
 await p.addInitScript(key=>{
  const sink=window.sink={count:0,aborted:0,cancel:true,fail:false};
  window.showSaveFilePicker=async()=>{
   if(sink.cancel){sink.cancel=false;throw new DOMException('cancel','AbortError')}
   return {name:'课堂模拟文件.html',async createWritable(){
    let pending;
    return {async write(blob){pending=blob;if(sink.fail)throw Error('storage')},
     async close(){sink.file=pending;sink.count++},async abort(){sink.aborted++}};
   }};
  };
  const people=['同学甲·11','缺席同学·3','同学甲·1','同学乙·01','同学丙·10','同学丁·30'];
  const list=Array.from({length:12},(_,i)=>['题目'+(i+1),'正解'+(i+1),'备选甲','备选乙','备选丙','讲解']);
  const data={teams:[{name:'私人队伍',members:[{name:'私有队员',face:0}],hero:'nova00'},{name:'乙',members:[{name:'私有队员',face:0}],hero:'nova03'}],
   classes:[{id:'demo',label:'课堂专用样本',people,progress:{absent:'缺席同学·3',mark:'缺席标记'}}],lastClass:'demo',
   decks:[{id:'test',name:'模拟练习',tag:'综合',list}],current:'test',history:[],sound:false,music:false,
   silkRules:{kind:'duel',goal:1,order:true,timer:0,reward:'auto'}};
  localStorage.setItem(key,JSON.stringify(data));
 },key);
 await p.goto(pathToFileURL(path.resolve(input)).href);await tap(p,'enterGame');await tap(p,'silkSetup');
 await tap(p,'silkChoose');const find=p.locator('#silkFind');
 for(const text of ['同学甲','3']){await find.fill(text);await find.press('Enter');assert.equal(await p.locator('.silkOrder button:enabled').count(),0)}
 for(const text of ['１','01']){await find.fill(text);await find.press('Enter');assert.equal(await find.inputValue(),'')}
 assert.deepEqual(await p.locator('.silkOrder button').allTextContents(),['1P同学甲·1','2P同学乙·01']);
 await tap(p,'silkConfirm');ok('Unambiguous exact school numbers with shared prefixes, full-width numerals and absences');
 const link=async()=>{await tap(p,'silkBank');await tap(p,'packDeck');await p.check('#linkHTML');assert.ok(await p.isChecked('#withClasses'));await tap(p,'exportGame')};
 await link();assert.equal(await p.evaluate(()=>window.sink.count),0);
 await tap(p,'exportGame');await p.waitForFunction(()=>window.sink.count===1);await close(p);
 await tap(p,'silkStart');
 for(let i=0;i<2;i++)await p.locator(`#silkLane${i} .silkOption`).filter({hasText:'正解'}).click();
 await p.locator('.silkResult').waitFor();await tap(p,'silkSetup');
 assert.deepEqual(await p.evaluate(k=>[JSON.parse(localStorage.getItem(k)).history.length,!!localStorage.getItem(k+'.silk.class.demo'),window.sink.count],key),[1,true,1]);
 ok('Cancellation leaves the dialog usable. A complete match saves a real wardrobe locally without rewriting the HTML');
 await tap(p,'silkSettings');await p.fill('#silk-goal','2');await tap(p,'silkReward','everyone');await p.fill('#silk-diy','17');await tap(p,'silkApply');
 await p.waitForFunction(()=>window.sink.count===2);await tap(p,'silkSettings');await tap(p,'silkApply');
 await tap(p,'silkKind','rush');await p.waitForFunction(()=>window.sink.count>=3);
 assert.equal(await p.evaluate(()=>window.sink.count),3);
 await tap(p,'silkBank');await tap(p,'editQuestion','0');await p.fill('#qField0','新第一题');await tap(p,'saveQuestion');
 await p.waitForFunction(()=>window.sink.count===4);await tap(p,'useDeck');await tap(p,'silkHall');
 await tap(p,'classroomList');await tap(p,'editClass');const roster=p.locator('#pasteClass');
 await roster.fill(await roster.inputValue()+'\n仅随名单保存');await tap(p,'pasteClass');await tap(p,'saveClass');
 await p.waitForFunction(()=>window.sink.count===5);await close(p);
 await download(p,()=>p.evaluate(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(window.sink.file);a.download='sample.html';document.body.append(a);a.click();a.remove()}),'linked');
 ok('A settings-only write, no duplicate on unchanged settings, new play mode, edited deck and roster updated from the hall');
 await tap(p,'silkSetup');await tap(p,'silkBank');await tap(p,'unlinkHTML');await close(p);
 await tap(p,'silkSettings');await p.fill('#silk-goal','3');await tap(p,'silkApply');
 await p.waitForTimeout(420);assert.equal(await p.evaluate(()=>window.sink.count),5);
 await p.evaluate(()=>{window.sink.fail=true});await link();await p.waitForFunction(()=>window.sink.aborted===1);
 await p.locator('.bankStorage.warning').waitFor();assert.equal(await p.evaluate(()=>window.sink.count),5);
 ok('Stop following and simulated disk-full abort both protect the previously completed file');
 await p.context().close();
}
async function reopen(browser){
 const p=await page(browser);await p.goto(pathToFileURL(file('linked')).href);
 checkPack(JSON.parse(await p.locator('#pack').textContent()),true);
 await tap(p,'enterGame');await p.locator('.silkSetup').waitFor();
 assert.equal(await p.locator('.silkKinds [aria-pressed=true]').getAttribute('data-v'),'rush');
 await tap(p,'silkArchive');await p.locator('.silkEmpty').waitFor();await close(p);
 await tap(p,'silkHall');await tap(p,'rules');await tap(p,'startupSettings');
 const testValue=String(1000+Math.floor(Math.random()*9000));
 await p.fill('#pin-new',testValue);await p.fill('#pin-repeat',testValue);
 const next=()=>p.locator('#startupSettings [data-gate=submit]').click();await next();
 await p.waitForSelector('#pin-names');assert.equal(await p.isChecked('#pin-names'),false);
 await download(p,next,'private-copy');await p.context().close();
 const q=await page(browser);await q.goto(pathToFileURL(file('private-copy')).href);
 await q.fill('#pin-current',testValue);await q.locator('[data-gate=submit]').click();await q.waitForSelector('.enterGame');
 checkPack(JSON.parse(await q.locator('#pack').textContent()),false);
 await tap(q,'enterGame');await q.waitForSelector('.silkSetup');assert.match(await button(q,'silkChoose').innerText(),/学号选人/);
 await tap(q,'silkChoose');assert.equal(await q.locator('#silkClass option').count(),1);
 // The closed native select in Firefox can have empty innerText. Verify
 // the actual selected option as well as the one-option privacy boundary.
 assert.match(await q.locator('#silkClass').evaluate(el=>el.selectedOptions[0]?.textContent),/^通用学号 \d+–\d+ · \d+ 人$/);
 assert.doesNotMatch(await q.innerText('.silkPeople'),/同学甲|同学乙|课堂专用样本/);await close(q);
 await tap(q,'silkStart');await q.locator('.silkShared .silkQuestion').filter({hasText:'新第一题'}).waitFor();
 await q.context().close();ok('Linked and startup-protected copies reopen offline with the right material. No personal records or default name export');
}
(async()=>{
 const browser=await launchBrowser(channel);
 try{
  await source(browser);await reopen(browser);assert.deepEqual(issues,[]);
  fs.writeFileSync(path.resolve(out,'portable.json'),JSON.stringify({channel,steps,issues},null,2));
 }finally{await browser.close()}
})().catch(err=>{console.error(err.stack.slice(0,680),issues);process.exitCode=1});
