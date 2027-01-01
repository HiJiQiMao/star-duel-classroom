'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
// Run after npm run dev. Simulate synchronous desktop IPC with dialogs backed by the real portable store.
const launch=require('./silk-browser.cjs'),pt=require('../desktop/portable.cjs');
const [file='dist/index.html',out='dist/reward-transfer',channel='chrome']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const input=path.resolve(file),folder=fs.mkdtempSync(path.join(out,'prizes-'));
const custom={win:'试验星卡甲\n试验星卡甲\n试验星卡乙',lose:'试验趣味朗读\n试验趣味鼓掌',public:false};
const report={errors:[]},click=(p,id)=>p.locator('button[data-do="'+id+'"]:visible').first().click();
async function open(browser,html=input,dir=''){
 const p=await launch.page(browser,{offline:true,acceptDownloads:true,reducedMotion:'reduce',viewport:{width:1440,height:900}});
 p.on('pageerror',e=>report.errors.push(e.message));p.setDefaultTimeout(10000);
 if(dir){
  const io={banks:pt.openBanks(dir),classes:pt.openClasses(dir)};
  p.on('dialog',async dialog=>{
    const [which,op,payload]=JSON.parse(dialog.message());
    if(!['banks','classes'].includes(which)||!['load','save'].includes(op))throw Error('unexpected request');
    const result=io[which][op](payload);
    if(!['ok','new'].includes(result.status))throw Error(result.status);
    await dialog.accept(JSON.stringify(result));
  });
  await p.addInitScript(()=>{
   const bridge=which=>({load:()=>JSON.parse(prompt(JSON.stringify([which,'load']))),save:value=>JSON.parse(prompt(JSON.stringify([which,'save',value])))});
   window.starDuelBanks=bridge('banks');window.starDuelClasses=bridge('classes');
  });
 }
 await p.goto(pathToFileURL(html).href,{timeout:60000});await click(p,'enterGame');
 return p;
}
async function edit(p,setup=custom){
 await click(p,'luckyHub');
 await click(p,'editRewards');await p.fill('#rwWinText',setup.win);await p.fill('#rwLoseText',setup.lose);await click(p,'saveRewards');
 await p.locator('[data-do="rewardVisibility"][data-v="'+(setup.public?'public':'secret')+'"]').click();
 await click(p,'close');
}
async function read(p){
 await click(p,'luckyHub');
 const isPublic=(await p.locator('[data-do="rewardVisibility"][data-v="public"]').getAttribute('aria-pressed'))==='true';
 await click(p,'editRewards');
 const result={win:await p.inputValue('#rwWinText'),lose:await p.inputValue('#rwLoseText'),public:isPublic};
 await click(p,'close');await click(p,'close');
 return result;
}
async function spin(p,penalty=false){
 await click(p,'luckyHub');
 if(penalty)await p.locator('[data-do="drawRewardSwitch"][data-v="lose"]').click();
 await click(p,'spinLuckyWheel');await p.waitForSelector('#rwPop3D:not([hidden])');
 const value=await p.innerText('#rwPopText');await click(p,'close');return value;
}
async function download(p,kind,{one=false,hide=false}={}){
 await click(p,'classTools');await click(p,'packQuick');await p.selectOption('#exportKind',kind);
 if(one)await p.selectOption('#exportScope','one');
 if(hide)await p.uncheck('#withRewards');
 const out=path.join(folder,(one?'single':hide?'hidden':'transfer')+'.'+kind),wait=p.waitForEvent('download',{timeout:55000});
 await click(p,'exportGame');const file=await wait;await file.saveAs(out);await file.delete();return out;
}
async function importFile(p,file,choice){
 await click(p,'library');await p.setInputFiles('#course',file);await p.locator('[data-do="yes"]').waitFor();
 const check=p.locator('#courseRewards');
 if(choice==='absent')assert.equal(await check.count(),0);
 else{
  assert.equal(await check.isChecked(),choice==='fresh');
  if(choice==='cancel'){await click(p,'close');await click(p,'close');return}
  if(choice==='replace')await check.check();
 }
 await click(p,'yes');await p.locator('#modal.htmlReminder[open]').waitFor();await click(p,'close');
}
async function reopen(p){
 await p.reload({timeout:60000});await click(p,'enterGame');
}
async function linked(p){
 await p.evaluate(()=>{
  window.sink={count:0};
  window.showSaveFilePicker=async()=>({name:'test.html',async createWritable(){
   let pending;
   return {async write(blob){pending=blob},async close(){window.sink.file=pending;window.sink.count++},async abort(){}};
  }});
 });
 await click(p,'classTools');await click(p,'packQuick');await p.check('#linkHTML');await click(p,'exportGame');
 const check=async(expected,count)=>{
  await p.waitForFunction(min=>window.sink.count>=min,count,{timeout:40000});
  const value=await p.evaluate(async()=>{
   const html=await window.sink.file.slice(0,2097152).text();
   const json=JSON.parse(new DOMParser().parseFromString(html,'text/html').getElementById('pack').textContent);
   return {win:json.rewards.win.join('\n'),lose:json.rewards.lose.join('\n'),public:json.rewardPublic};
  });
  assert.deepEqual(value,expected);
 };
 await check(custom,1);
 await edit(p,{...custom,win:'新奖品'});await check({...custom,win:'新奖品'},2);
 await click(p,'luckyHub');await p.locator('[data-do="rewardVisibility"][data-v="public"]').click();await click(p,'close');
 await check({...custom,win:'新奖品',public:true},3);
}
async function run(){
 const browser=await launch(channel);
 try{
  let p=await open(browser);
  const defaults=await read(p);
  await edit(p);await reopen(p);assert.deepEqual(await read(p),custom);
  const json=await download(p,'json'),html=await download(p,'html');
  const hidden=await download(p,'json',{hide:true}),one=await download(p,'json',{one:true});
  assert.doesNotMatch(fs.readFileSync(hidden,'utf8'),/试验星卡|试验趣味|rewardPublic|rewards/);
  const data=JSON.parse(fs.readFileSync(json,'utf8'));
  assert.equal(data.rewardPublic,false);assert.deepEqual(data.rewards.win,custom.win.split('\n'));
  await linked(p);await p.context().close();
  console.log('PASS same device, HTML/JSON export, opt-out and linked file updates');
  p=await open(browser,html);
  assert.deepEqual(await read(p),custom);
  assert(custom.win.split('\n').includes(await spin(p)));
  assert(custom.lose.split('\n').includes(await spin(p,true)));
  await p.context().close();
  console.log('PASS fresh HTML and actual draw');
  p=await open(browser);
  await importFile(p,json,'fresh');await reopen(p);assert.deepEqual(await read(p),custom);
  const local={win:'本机专用',lose:'本机挑战',public:true};
  await edit(p,local);await importFile(p,json,'cancel');assert.deepEqual(await read(p),local);
  await importFile(p,json,'protect');assert.deepEqual(await read(p),local);
  await importFile(p,hidden,'absent');assert.deepEqual(await read(p),local);
  delete data.rewards;
  const legacy=path.join(folder,'legacy.json');fs.writeFileSync(legacy,JSON.stringify(data));
  await importFile(p,legacy,'absent');assert.deepEqual(await read(p),local);
  await importFile(p,one,'replace');await reopen(p);assert.deepEqual(await read(p),custom);
  await p.context().close();
  console.log('PASS whole-bank and single-bank import, existing pool preserved or explicitly replaced');
  const A=path.join(folder,'A'),B=path.join(folder,'B');fs.mkdirSync(A);fs.mkdirSync(B);
  p=await open(browser,input,A);await edit(p);await reopen(p);assert.deepEqual(await read(p),custom);
  await p.context().close();
  for(const name of fs.readdirSync(A))fs.copyFileSync(path.join(A,name),path.join(B,name));
  p=await open(browser,input,B);assert.deepEqual(await read(p),custom);
  assert(custom.win.split('\n').includes(await spin(p)));
  assert(custom.lose.split('\n').includes(await spin(p,true)));
  await click(p,'luckyHub');await click(p,'editRewards');await click(p,'resetRewards');await click(p,'saveRewards');await click(p,'close');
  await reopen(p);assert.deepEqual(await read(p),{...defaults,public:false});
  await p.context().close();
  p=await open(browser,input,A);assert.deepEqual(await read(p),custom);
  await p.context().close();assert.deepEqual(report.errors,[]);
  console.log('PASS portable transfer, reload, actual draw, independent reset and original folder intact');
  fs.unlinkSync(html);
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
