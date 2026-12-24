'use strict';
// Optional, offline browser exercise. Run after a build with Playwright available.
// The separate context contains only synthetic classroom data and is discarded.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const storage='starDuel.constellation.v1.local';
const file=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../index.html'))).href;
const channel=process.argv[3]||'chrome';
const digital=['输入负十一点五。','-11.5','','','','','数字填空'];
const passage=['请读完材料，选择「向东」。'+'小船经过灯塔，转弯向东驶去。'.repeat(50),'向东','向北','向南','向西',''];
const quiz=['请选择星星。','星星','月亮','太阳','水滴',''];
function fixture(question,count,lowReach){
 const list=Array.from({length:count},(_,i)=>[`${i+1}. ${question[0]}`,...question.slice(1)]);
 return {teams:[{name:'甲',hero:'nova00',members:[]},{name:'乙',hero:'nova03',members:[]}],
  rules:{partySize:count,timer:0,goal:1},lowReach,sound:false,music:false,announcer:'off',
  classes:[{id:'demo',label:'练习班',people:['小星','小月','小光','小风','小云','小雨','小晴']}],lastClass:'demo',
  current:'lesson',decks:[{name:'模拟练习',id:'lesson',tag:'课堂',list}]};
}
async function inClass(browser,{size,players,question,low=false},run){
 const context=await browser.newContext({offline:true,hasTouch:true,viewport:{width:size[0],height:size[1]}});
 const page=await context.newPage(),errors=[];
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(([key,data])=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(data))},[storage,fixture(question,players,low)]);
  const touch=await context.newCDPSession(page);
  const button=(id,v)=>page.locator(`button[data-do="${id}"]${v==null?'':`[data-v="${v}"]`}`);
  const tap=(id,v)=>button(id,v).tap();
  const board=i=>page.locator('#board'+i);
  const rows=async(sel,n)=>{
   await page.locator(sel).first().waitFor();
   const rects=await page.locator(sel).evaluateAll(nodes=>nodes.map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();return {x,y,width,height};
   }));
   assert.equal(rects.length,n);
   rects.forEach((r,i)=>{
    assert(Math.abs(r.y-rects[0].y)<1&&r.x>=0&&r.x+r.width<=size[0]+1,`standing lanes ${JSON.stringify(rects)}`);
    if(i)assert(r.x>rects[i-1].x+rects[i-1].width);
   });
  };
  // One CDP packet carries every student's finger. Sequential taps cannot catch
  // a button relying solely on the browser's primary click.
  async function fingers(n,find,write=false){
   const rects=await Promise.all(Array.from({length:n},(_,i)=>find(board(i),i).boundingBox()));
   for(let step=0;step<=(write?9:0);step++){
    const touchPoints=rects.map(({x,y,width,height},i)=>({id:i+1,x:x+width/2,y:y+height*(write ? .2+.6*step/9 : .5)}));
    await touch.send('Input.dispatchTouchEvent',{type:step?'touchMove':'touchStart',touchPoints});
   }
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  async function begin(n){
   await rows('.partySlot',n);await tap('partyStart');await tap('startNow');await page.waitForSelector('#board0 .question');
   await rows('.partyLane',n);
   await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.target?.matches('.board,.partyLane,.question')&&isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{}))));
  }
  const profile=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storage);
  await page.goto(file,{waitUntil:'domcontentloaded',timeout:60000});
  await tap('enterGame');await tap('mode','multi');
  await run({page,board,tap,fingers,begin,profile,rows});
  assert.deepEqual(errors,[]);console.log(`通过 ${players} 人 · ${size.join('×')} · ${question[6]||question[0].slice(0,5)}`);
 }finally{await context.close()}
}
async function handwriting(browser,players,size){
 await inClass(browser,{size,players,question:digital,low:true},async({page,begin,tap,fingers,profile,rows})=>{
  const key=v=>fingers(players,(b,i)=>b.locator(`.mixKey[data-v^="${i}:${v}:"]`));
  await begin(players);
  await key('-');await key('pen');
  const stroke=()=>fingers(players,b=>b.locator('canvas'),true);
  const insert=()=>fingers(players,b=>b.locator('.inkRow .mixKey'));
  await stroke();await insert();
  assert.deepEqual(await page.locator('.mixBar output').allTextContents(),Array(players).fill('-1'));
  await stroke();await tap('pause');
  if(size[1]>550)await tap('setReach','normal');
  await tap('resume');await insert();await key('pen');await key('.');await key('5');
  assert.deepEqual(await page.locator('.mixBar output').allTextContents(),Array(players).fill('-11.5'));
  await key('ok');await rows('.stationResults .rankRow',players);
  const state=await profile();
  assert.deepEqual(state.history[0].sides.map(s=>s.score),Array(players).fill(10));
  if(size[1]>550)assert.equal(state.lowReach,false);
 });
}
async function reading(browser){
 await inClass(browser,{players:4,question:passage,size:[1366,768]},async({page,begin,fingers,rows,profile})=>{
  await begin(4);await fingers(4,b=>b.locator('.readPassage'));
  assert.equal(await page.locator('.readingOpen').count(),4);
  await fingers(4,b=>b.locator('.jumpAnswer'));
  const positions=await page.locator('.readingOpen').evaluateAll(items=>items.map(el=>el.scrollTop));
  assert(positions.every(y=>y>0));
  await fingers(4,b=>b.locator('.ans').filter({hasText:'向东'}));
  await rows('.stationResults .rankRow',4);
  assert.deepEqual((await profile()).history[0].sides.map(s=>s.hits),[1,1,1,1]);
 });
}
async function classroom(browser){
 await inClass(browser,{players:3,question:quiz,size:[1024,600]},async({page,tap,profile,rows})=>{
  const initial=await profile();
  await tap('partyName',0);await page.fill('#seatInput','原座位');await tap('saveSeat',0);
  for(const keyboard of [false,true]){
   if(keyboard)await tap('partySize',6);
   await tap('classroomList','seats');await tap('rotateClass');await tap('rotateOption','3');await tap('rotateOption','start');
   await rows('.partySlot',3);await tap('adjustRotation');await tap('rotateOption','person-0');
   await tap('rotateOption','start');assert.equal(await page.locator('#seat0 .seatName b').innerText(),'小月');
   if(keyboard)await page.keyboard.press('Escape');else await tap('leaveBatches');
   await page.waitForSelector('.partyBar .sizeSelect');
   assert.equal(await page.locator('#seat0 .seatName b').innerText(),'原座位');
   assert.equal(await page.locator('.partySlot button.seatName').count(),keyboard?6:3);
   const state=await profile();assert.deepEqual(state.classes,initial.classes);
   assert.equal(state.history?.length||0,0);assert.equal(state.points?.matches||0,0);
  }
 });
}
async function rotation(browser){
 await inClass(browser,{players:7,question:quiz,size:[1024,768]},async({page,tap,begin,fingers,profile})=>{
  await tap('partyBatches');
  for(const n of [4,3]){
   await page.waitForSelector('.batchLobby');assert.equal((await profile()).history?.length||0,0);
   await begin(n);await fingers(n,(b,i)=>b.locator('.ans').filter({hasText:i?'星星':'太阳'}));
  }
  await page.waitForSelector('.batchRanking');const state=await profile();
  assert.equal(state.history.length,1);assert.equal(state.points.matches,1);
  const report=state.history[0];assert.deepEqual(report.sides.map(s=>[s.score,s.batch]),[[0,1],[10,1],[10,1],[10,1],[0,2],[10,2],[10,2]]);
  assert.equal(new Set(report.sides.map(s=>s.log[0].prompt)).size,7);
 });
}
(async()=>{
 const browser=await chromium.launch({channel,headless:true});
 try{
  await handwriting(browser,4,[1366,768]);await handwriting(browser,3,[568,320]);
  await reading(browser);await rotation(browser);await classroom(browser);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
