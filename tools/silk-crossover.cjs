// The wardrobe and hero arena share question formatting and two opening
// skills. Verify those changes from the actual student controls.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [input='dist/index.html',out='dist/crossover',channel='chrome']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const previous=['freeze','flip','fog','eye','thunder','steal','double','swap','shield','skipWin','bless','shuffle','charge','magnet','guide','quake'];
const key='starDuel.constellation.v1.local';
(async()=>{
 const browser=await launch(channel),issues=[];
 let p;
 const play=(a,v)=>p.locator(`[data-do="${a}"]`+(v==null?'':`[data-v="${v}"]`)).first().click();
 const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:90});
 const start=async mode=>{
  if(p)await p.context().close();
  p=await launch.page(browser,{viewport:{width:1280,height:720},offline:true,hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(11500);p.on('pageerror',e=>issues.push(e.stack.slice(0,300)));
  p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url().slice(0,99))});
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,142))});
  await p.addInitScript(({key,previous})=>{
   const list=Array.from({length:30},(_,i)=>[`${i+1} + 50 = F_{x}，求 F_x`,String(i+51),'0','1','2','x^{n}']);
   localStorage.setItem(key,JSON.stringify({teams:[{name:'一',hero:'nova00',members:[]},{name:'二',hero:'nova03',members:[]}],
    music:false,sound:false,history:[],chaosCfg:{disabled:previous,opening:true,intervalSec:0,maxHand:2},
    current:'demo',decks:[{name:'挑战',tag:'数学',id:'demo',list}]}));
  },{key,previous});
  await p.goto(pathToFileURL(path.resolve(input)).href);await play('enterGame');await play('mode',mode);
 };
 try{
  await start('chaos');await play('lock',0);await play('lock',1);
  const countdown=p.locator('.countdown.launch');await countdown.waitFor();const at=Date.now();
  const left=p.locator('#board0'),right=p.locator('#board1');
  await left.locator('.chaosPickCard').first().waitFor();const duration=Date.now()-at;
  assert.ok(duration>2200&&duration<6000,'Unexpected opening '+duration);
  await shot('heroes');await left.locator('.chaosPickCard').filter({hasText:'移花接木'}).click();
  await right.locator('.chaosPickCard').filter({hasText:'冰晶封印'}).click();
  const read=async()=>[await left.locator('.questionText').textContent(),await right.locator('.questionText').textContent()];
  const original=await read();assert.notEqual(...original);assert.equal(await left.locator('.questionText sub').count(),2);
  await left.locator('[data-do=castChaos]').first().tap();assert.deepEqual(await read(),original.slice().reverse());
  await right.locator('[data-do=castChaos]').first().tap();const frozen=left.locator('.ans[data-ice]');await frozen.waitFor();await shot('frozen');
  await frozen.tap();assert.equal(await frozen.count(),0);assert.deepEqual(await read(),original.slice().reverse());
  await left.locator('.ans span').filter({hasText:new RegExp('^'+(50+parseInt(original[1]))+'$')}).click();
  await p.locator('#board0.success').waitFor();console.log('Hero draw, countdown',duration,'ms, exchange, break ice, original question score, inline letter scripts');
  for(const mode of ['duo','flags']){
   await start(mode);await play('vStart');await p.locator('.vOpening').waitFor();assert.equal(await p.innerText('.vOpening b'),'3');
   await p.keyboard.press('Escape');await p.locator('[data-do=resume]').waitFor();const value=await p.textContent('.vOpening b');
   await p.waitForTimeout(1080);assert.equal(await p.textContent('.vOpening b'),value);await play('resume');
   if(mode==='duo')await play('vReady');await p.locator('.vOpening').waitFor({state:'hidden'});
   await p.locator('#vRound').filter({hasText:/第 1/}).waitFor();await shot(mode);console.log('OK',mode,'ready, pause, first round');
  }
  assert.deepEqual(issues,[]);
 }catch(e){console.error(issues,(await p.locator('body').innerText()).slice(-310));await shot('failure');throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,680));process.exitCode=1});
