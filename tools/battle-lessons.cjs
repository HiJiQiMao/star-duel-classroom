// Save a mixed set of classroom rules through the actual settings dialogs.
// Check an exported HTML lesson both as a standalone game and as an import.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [file='index.html',out='dist/battle-lessons',engine='chrome']=process.argv.slice(2);
const address=pathToFileURL(path.resolve(file)).href,errors=[];
const finishKeys=['finish','duelFinish','rushFinish','soloFinish','relayRule'];
const variants=[
 {finish:'first',duelFinish:'score',rushFinish:'hp',soloFinish:'score',relayRule:'hp',kind:'trio',reward:'everyone',diy:17},
 {finish:'score',duelFinish:'hp',rushFinish:'score',soloFinish:'hp',relayRule:'classic',kind:'awaken',reward:'winner',diy:60},
 {finish:'score',duelFinish:'first',rushFinish:'score',soloFinish:'score',relayRule:'hp',kind:'solo',reward:'everyone',diy:10}
];
async function run(){
 fs.mkdirSync(out,{recursive:true});const work=fs.mkdtempSync(path.resolve(out,'run-'));
 const browser=await launch(engine);let p;
 const button=(act,v)=>p.locator(`button[data-do="${act}"]${v==null?'':`[data-v=${JSON.stringify(String(v))}]`}:visible`).first();
 const tap=(act,v)=>button(act,v).tap();
 const rule=(key,value)=>button('setRule',key+':'+JSON.stringify(value));
 async function open(url=address){
  if(p)await p.context().close();
  p=await launch.page(browser,{offline:true,hasTouch:true,acceptDownloads:true,viewport:{width:1280,height:720},reducedMotion:'reduce'});
  p.setDefaultTimeout(18000);
  p.on('pageerror',e=>errors.push(e.message.slice(0,160)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,100))});
  await p.goto(url,{timeout:60000});await tap('enterGame');
 }
 async function settings(config,write){
  for(const [mode,keys] of [['hall',['finish','duelFinish','relayRule']],['rush',['rushFinish']],['solo',['soloFinish']]]){
   if(mode!=='hall')await tap('mode',mode);
   await tap('rules');
   if(write&&mode==='hall')await p.fill('#customGoal','4');
   for(const key of keys){
    if(write)await rule(key,config[key]).tap();
    assert.equal(await rule(key,config[key]).getAttribute('aria-pressed'),'true',key+' '+config[key]);
   }
   assert.equal(await p.inputValue('#customGoal'),'4');await tap(write?'saveRules':'close');
   if(mode!=='hall')await tap('hall');
  }
 }
 async function wardrobe(c,write){
  if(write)await tap('silkKind',c.kind);
  assert.equal(await button('silkKind',c.kind).getAttribute('aria-pressed'),'true');
  await tap('silkSettings');
  if(write){
   await tap('silkReward',c.reward);await p.fill('#silk-diy',String(c.diy));
   await p.fill('#silk-goal','3');await p.fill('#silk-timer','111');
   for(const k of ['order','slow','low'])await p.locator(`[data-silk-rule=${k}]`).check();
  }
  assert.equal(await button('silkReward',c.reward).getAttribute('aria-pressed'),'true');
  for(const [k,n] of [['goal',3],['timer',111],['diy',c.diy]])assert.equal(await p.inputValue('#silk-'+k),String(n));
  for(const k of ['order','slow','low'])assert.ok(await p.locator(`[data-silk-rule=${k}]`).isChecked());
  await tap(write?'silkApply':'close');
 }
 async function inspect(c){
  await wardrobe(c,false);await tap('silkHall');await settings(c,false);
  // Open the real game and check that the formerly independent preferences
  // are still independent in the arena after loading the lesson.
  await tap('mode','classic');await tap('lock',0);await tap('lock',1);await tap('startNow');
  await p.locator('#board0 .question').first().waitFor();
  assert.equal(await p.locator('[role=meter]').count(),c.duelFinish==='hp'?2:0);
  assert.equal(await p.locator('.ringTitle i').innerText(),{hp:'血量对战 · 清零即胜',score:'比总分',first:'满分即胜'}[c.duelFinish]);
 }
 const course=ext=>path.join(work,`课堂设置.${ext}`);
 try{
  for(const c of variants){
   await open();await settings(c,true);await tap('silkSetup');await wardrobe(c,true);await tap('silkBank');
   for(const ext of ['json','html']){
    await tap('packDeck');await p.selectOption('#exportScope','one');await p.selectOption('#exportKind',ext);
    const event=p.waitForEvent('download',{timeout:70000});await tap('exportGame');const download=await event;
    await download.saveAs(course(ext));await download.delete();
   }
   const lesson=JSON.parse(fs.readFileSync(course('json'),'utf8').replace(/^\uFEFF/,''));
   for(const key of finishKeys)assert.equal(lesson.rules[key],c[key]);
   assert.equal(lesson.startMode,'silk');assert.equal(lesson.rules.goal,4);
   for(const key of ['points','history','roll','roster'])assert.ok(!(key in lesson));
   assert.deepEqual(lesson.silkRules,{kind:c.kind,reward:c.reward,diy:c.diy,goal:3,timer:111,slow:true,low:true,order:true});
   await open(pathToFileURL(course('html')).href);await inspect(c);
   for(const ext of ['json','html']){
    await open();await tap('silkSetup');await tap('silkBank');await p.setInputFiles('#course',course(ext));await tap('yes');
    await p.locator('#modal.htmlReminder[open] .dialogFoot [data-do=close]').tap();await inspect(c);
   }
   console.log('OK',engine,finishKeys.map(k=>c[k]).join('/'),c.kind,c.reward,c.diy,'HTML open + JSON and HTML imports');
  }
  assert.deepEqual(errors,[]);console.log('PASS',engine,'9 new lesson loads, no external requests or script errors');
 }catch(error){
  if(p){console.error(errors,await p.locator('body').innerText({timeout:900}).then(s=>s.slice(-380)).catch(()=>''));
   await p.screenshot({path:path.join(out,'failed.jpg')}).catch(()=>{})}
  throw error;
 }finally{
  await browser.close();
  for(const ext of ['json','html'])if(fs.existsSync(course(ext)))fs.unlinkSync(course(ext));
  fs.rmdirSync(work);
 }
}
run().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1});
