// Exercise the finished document using the same touch controls as the classroom.
// node tools/battle-relay.cjs dist/index.html dist/battle-relay chrome
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const launch=require('./silk-browser.cjs');
const [file='dist/index.html',out='dist/battle-relay',engine='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local';
const url=pathToFileURL(path.resolve(file)).href;

function fixture(digits){
 const groups=['红','蓝'].map((color,i)=>({
  id:'g'+i,name:color+'队',members:[color+'1号',color+'2号'],played:[]
 }));
 const teams=groups.map((group,i)=>({name:group.name,hero:i?'nova03':'nova00',members:[]}));
 const list=Array.from({length:24},(_,i)=>digits
  ? [`${i+1}. 输入数字七`,'7','','','','','数字填空']
  : [`${i+1}. 一加一等于几？`,'二','三','四','五','']);
 return {groups,teams,rules:{goal:4,timer:0,pace:.75,relaySize:2,relayChest:false},
  current:'relay',decks:[{id:'relay',name:'接力口算',tag:'数学',list}],
  history:[],sound:false,music:false,announcer:'off'};
}

async function run(){
 fs.mkdirSync(out,{recursive:true});
 const browser=await launch(engine);
 const page=await launch.page(browser,{offline:true,hasTouch:true,viewport:{width:1280,height:720}});
 const errors=[];
 page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,120))});
 const button=(name,value)=>page.locator(`button[data-do="${name}"]${value==null?'':`[data-v=${JSON.stringify(String(value))}]`}:visible`).first();
 const tap=(name,value)=>button(name,value).tap();
 const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
 const choice=(i,correct=true)=>page.locator(`#board${i} .ans:enabled`).filter({hasText:correct?'二':'三'}).first();
 const digit=(i,value)=>page.locator(`#board${i} [data-do=mixInput][data-v^="${i}:${value}:"]:enabled`).first().tap();
 const hero=i=>page.locator(`.duelist.c${i} .matchFace i`).getAttribute('class');
 const names=()=>page.locator('.relayRunner b').allTextContents();
 const health=()=>page.locator('.duelist [role=meter]').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('aria-valuenow'))));
 async function start(digits=false){
  await page.evaluate(([name,value])=>localStorage.setItem(name,JSON.stringify(value)),[key,fixture(digits)]);
  await page.reload();
  await tap('enterGame');await tap('mode','tug');await tap('switchTeamMode','relay');
 }
 async function lock(){
  await tap('lock',0);await tap('lock',1);await tap('startNow');
  await page.locator('#board0 .question').waitFor();
 }
 async function result(early=false){
  if(early){await tap('pause');await tap('end');await tap('yes')}
  await page.locator('.winnerLine h1').waitFor();
  return page.evaluate(k=>JSON.parse(localStorage.getItem(k)).history[0],key);
 }
 async function simultaneous(buttons){
  const cdp=await page.context().newCDPSession(page);
  try{
   const points=[];
   for(const button of buttons){
    const box=await button.boundingBox();
    points.push({id:points.length+1,x:box.x+box.width/2,y:box.y+box.height/2});
   }
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }finally{await cdp.detach()}
 }
 try{
  await page.goto(url,{timeout:60000});
  for(const rule of ['hp','classic']){
   await start();
   if(rule==='hp'){
    for(const [seat,id] of [['0:0','0:nova02'],['0:1','0:nova06'],['1:0','1:nova07'],['1:1','1:nova05']]){
     await tap('relaySeat',seat);await tap('pick',id);
    }
    await shot('draft');
   }else await tap('relayRule',rule);
   await lock();
   const first=await hero(1);
   for(let i=0;i<3;i++)await choice(0).tap();
   await choice(1).waitFor();
   assert.deepEqual(await names(),['红1号','蓝2号']);
   if(rule==='hp'){
    assert.match(first,/nova07/);assert.match(await hero(1),/nova05/);
    assert.deepEqual(await health(),[6,3]);
   }else{
    assert.equal(await hero(1),first);assert.deepEqual(await health(),[]);
   }
   await shot('substitution-'+rule);
   for(const [i,correct] of [[1,false],[1,true],[0,true],[1,true],[1,true]])await choice(i,correct).tap();
   const report=await result();
   assert.deepEqual(report.sides.map(s=>s.score),[50,40]);
   assert.deepEqual(report.objective.left,[1,2]);
   assert.equal(report.objective.relayRule,rule);
   assert.equal(await page.locator('.winnerLine h1').innerText(),rule==='hp'?'蓝队胜利':'红队胜利');
   if(rule==='hp'){
    const download=page.waitForEvent('download');
    await tap('exportCSV');
    const csv=await download;
    const text=fs.readFileSync(await csv.path(),'utf8');
    assert.match(text,/全队剩余血量/);assert.match(text,/蓝2号/);assert.match(text,/月汐/);
    await csv.delete();
   }
   await shot('result-'+rule);
  }
  console.log('Individual picks, hero change, both outcomes and CSV passed');
  await start();
  await tap('pickStyle',1);
  assert.ok(await button('relaySeat','1:1').isDisabled());
  await tap('relaySeat','0:1');
  await tap('pick','0:nova03');
  await tap('lock',0);
  assert.ok(await button('relaySeat','0:0').isDisabled());
  assert.ok(await button('pick','1:nova00').isDisabled());
  assert.ok(await button('pick','1:nova03').isDisabled());
  await tap('lock',0);
  assert.ok(await button('lock',1).isDisabled());
  await tap('pickStyle',0);
  // Give both blue runners the same hero. A KO must still advance the player.
  await tap('relaySeat','1:0');
  await tap('pick','1:nova07');
  await tap('relaySeat','1:1');
  await tap('pick','1:nova07');
  await lock();
  const shared=await hero(1);
  for(let i=0;i<3;i++)await choice(0).tap();
  await choice(1).tap();
  assert.equal(await hero(1),shared);
  assert.deepEqual(await names(),['红1号','蓝2号']);
  const same=await result(true);
  assert.equal(same.sides[1].log[0].player,'蓝2号');
  assert.deepEqual(same.objective.relaySummary.teams[1].runners.map(r=>r.hero),['nova07','nova07']);
  console.log('Draft locks, release and a same-hero substitution passed');
  await start(true);await lock();
  await digit(1,'9');await digit(1,'pen');
  const pad=await page.locator('#board1 canvas').boundingBox();
  await page.mouse.move(pad.x+pad.width/2,pad.y+15);
  await page.mouse.down();
  await page.mouse.move(pad.x+pad.width/2,pad.y+pad.height-15,{steps:5});
  await page.mouse.up();
  for(let n=0;n<3;n++){await digit(0,'7');await digit(0,'ok')}
  assert.equal(await page.locator('#board1 output').innerText(),'输入数字');
  assert.equal(await page.locator('#board1 .inkRow').count(),0);
  await digit(1,'9');
  await tap('pause');await tap('undo',0);await tap('resume');
  assert.deepEqual(await names(),['红1号','蓝1号']);
  assert.deepEqual(await health(),[6,4]);
  assert.equal(await page.locator('#board1 output').innerText(),'输入数字');
  await digit(1,'7');await digit(1,'ok');
  const restored=await result(true);
  assert.equal(restored.sides[1].log[0].player,'蓝1号');
  assert.equal(restored.sides[1].log[0].chosen,'7');
  console.log('Handwriting, partial digits and undo across a KO passed');
  if(browser.browserType().name()==='chromium'){
   for(const order of [[0,1],[1,0]]){
    await start();
    await simultaneous(order.map(i=>button('relaySeat',i+':1')));
    assert.deepEqual(await page.locator('.relaySeats [aria-pressed=true] b').allTextContents(),['红2号','蓝2号']);
    await lock();await choice(0).tap();await choice(0).tap();await choice(0).waitFor();
    await simultaneous(order.map(i=>choice(i)));
    await page.locator('#board1 .ans:enabled').first().waitFor();
    assert.deepEqual(await names(),['红1号','蓝2号']);
    const report=await result(true);
    assert.deepEqual(report.sides[1].log.map(q=>q.player),order[0]===0?[]:['蓝1号']);
   }
   console.log('Two fingers in both orders, without crediting a stale touch to a substitute, passed');
  }
  assert.deepEqual(errors,[]);
 }catch(error){
  await shot('failure').catch(()=>{});
  throw error;
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
