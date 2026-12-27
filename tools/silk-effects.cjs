// Check the live fitting-room overlay against the painted portrait, then
// verify that the same pet is present in a real, independently painted photo.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [input='dist/index.html',out='dist/silk-effects',channel='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local';
async function run(){
 fs.mkdirSync(out,{recursive:true});
 const b=await launch(channel),faults=[];
 let page;
 const visit=async (reducedMotion='no-preference',motion='full')=>{
  if(page)await page.context().close();
  page=await launch.page(b,{offline:true,reducedMotion,viewport:{width:1280,height:720},hasTouch:true});
  page.setDefaultTimeout(13000);
  page.on('request',r=>{if(/^https?:/i.test(r.url()))faults.push(r.url().slice(0,140))});
  page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,160))});
  page.on('pageerror',e=>faults.push(e.message.slice(0,160)));
  await page.addInitScript(({key,motion})=>localStorage.setItem(key,JSON.stringify({motion,sound:false,music:false,silkRules:{kind:'duel'},
   teams:[{name:'花园',hero:'nova00',members:[]},{name:'飞行',hero:'nova03',members:[]}],decks:[]})),{key,motion});
  await page.goto(pathToFileURL(path.resolve(input)).href);
 };
 const pick=(id,v)=>page.locator(`[data-do="${id}"]`+(v==null?'':`[data-v="${v}"]`)).first().tap();
 const shot=name=>page.screenshot({path:path.join(out,name+'.jpg'),quality:94});
 const ready=sel=>page.locator(sel).first().waitFor();
 const waitFor=async(fn,arg)=>{const handle=await page.waitForFunction(fn,arg);await handle.dispose()};
 async function alignment(n){
  await waitFor(n=>document.querySelectorAll('.silkCourier').length===n,n);
  await page.waitForTimeout(670);
  const error=await page.locator('.silkDetails').evaluateAll(layers=>layers.map(el=>{
   const canvas=el.closest('.silkStand').querySelector('canvas');
   const c=canvas.getBoundingClientRect(),r=el.getBoundingClientRect(),s=Math.min(c.width/380,c.height/470);
   return Math.max(Math.abs(c.left+c.width/2-r.left-r.width/2),Math.abs(c.bottom-r.bottom),Math.abs(380*s-r.width),Math.abs(470*s-r.height));
  }));
  assert.equal(error.length,n);assert.ok(Math.max(...error)<2,'Misaligned overlays '+JSON.stringify(error));
  assert.equal(await page.locator('.silkCourier svg [id]').evaluateAll(nodes=>nodes.length-new Set(nodes.map(e=>e.id)).size),0);
 }
 const wearFox=async()=>{await pick('silkTab','pet');await pick('silkItem','pet:26')};
 try{
  await visit();await pick('enterGame');await pick('silkSetup');await pick('silkMirror',0);await wearFox();
  await alignment(1);await shot('mirror');
  const css=async selector=>page.locator(selector).first().evaluate(e=>getComputedStyle(e).animationName);
  assert.equal(await css('#silk-mirror'),'none');assert.equal(await css('.silkFoxTail'),'silkFlick');assert.equal(await css('.silkFoxEye'),'silkBlink');
  await pick('silkPhoto');await ready('[data-do=silkDownloadPrint]:enabled');
  const seal=await page.locator('.silkPrint canvas').evaluate(c=>{
   // The fox's red wax seal is on the envelope, away from the pink gown.
   const s=c.height*.85/470,x=c.width*.5+s*(254+40-190-8),y=c.height*.886+s*(393+10-470*.974+21);
   return [...c.getContext('2d').getImageData(Math.round(x),Math.round(y),1,1).data];
  });
  assert.ok(seal[0]>145&&seal[1]<88&&seal[2]<130,'Missing photo companion '+seal);
  await shot('photo');await page.locator('#modal .dialogFoot [data-do=close]').first().tap();
  await pick('silkSaveLook');await pick('silkMirror',1);await wearFox();await pick('silkSaveLook');
  for(const [width,height] of [[1280,720],[1920,1080],[390,844],[768,1024],[1366,768]]){
   await page.setViewportSize({width,height});await alignment(2);
  }
  await shot('pair');await pick('silkStart');await pick('silkPause');await ready('[data-do=silkResume]');
  await page.waitForTimeout(160);
  const still=()=>page.locator('.silkMarquee').evaluate(e=>[getComputedStyle(e).animationPlayState,getComputedStyle(e).transform]);
  const frozen=await still();assert.equal(frozen[0],'paused');await page.waitForTimeout(350);assert.deepEqual(await still(),frozen);
  await pick('silkResume');assert.equal((await still())[0],'running');await pick('silkGo');await ready('.silkPaper');
  assert.equal(await page.locator('.silkDetails').count(),0);
  const lights=async()=>{
   await ready('#silkLane0 .silkRunway[data-light]');await ready('#silkLane1 .silkRunway[data-light]');
   return page.locator('.silkRunway').evaluateAll(list=>list.map(e=>[e.dataset.light,getComputedStyle(e).backgroundImage.includes('radial-gradient')]));
  };
  assert.deepEqual(await lights(),[['violet',true],['pearl',true]]);
  await pick('silkPause');await ready('.silkHeld');
  assert.equal(await page.locator('.silkSpark').first().evaluate(e=>getComputedStyle(e).animationPlayState),'paused');
  await pick('silkQuit');await pick('yes');await pick('silkKind','rush');
  await pick('silkMirror',0);await pick('silkTab','suit');await pick('silkItem','suit:36');await pick('silkSaveLook');
  await pick('silkMirror',1);await pick('silkRole',0);await pick('silkSaveLook');
  await pick('silkStart');await pick('silkGo');assert.deepEqual(await lights(),[['pearl',true],['violet',true]]);await shot('contrast');
  for(const args of [['reduce','full'],['no-preference','lite']]){
   await visit(...args);await pick('experience');await pick('silkTrial');await wearFox();await ready('.silkStill #silk-mirror[data-ready]');
   await waitFor(()=>{
    const c=document.querySelector('#silk-mirror'),s=c.width/380;
    const pixel=c.getContext('2d').getImageData(Math.round(286*s),Math.round(424*s),1,1).data;
    return pixel[0]>145&&pixel[1]<88&&pixel[2]<130&&pixel[3]>240;
   });
   assert.equal(await page.locator('.silkDetails').count(),0);
  }
  assert.deepEqual(faults,[]);console.log('Live ornaments, independent companions, five resizes, still photo, pause/resume, OS and app reduced motion passed');
 }catch(error){await shot('failed').catch(()=>{});console.log(faults);throw error}finally{await b.close()}
}
run().catch(e=>{console.error(e.stack?.slice(0,750));process.exitCode=1});
