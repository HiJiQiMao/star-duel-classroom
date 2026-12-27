'use strict';
// A real file: page on a projector may not have access to blob: portraits.
// Check the image chosen by CSS (including the narrow three-person crop),
// then time repeated returns to the hall without changing the document.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [input='dist/index.html',out='dist/silk-hall',channel='chrome']=process.argv.slice(2);
const screenshots=[[1280,720],[1920,1080],[760,540],[759,540],[768,720],[390,844],[568,320],[1280,720]];
fs.mkdirSync(out,{recursive:true});
async function run(){
 const browser=await launch(channel,['chrome','msedge'].includes(channel)?{args:['--disable-gpu']}:{});
 const issues=[];
 try{
  const p=await launch.page(browser,{offline:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:1280,height:720}});
  p.setDefaultTimeout(18000);
  p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push('network '+r.url().slice(0,120))});
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,180))});
  p.on('pageerror',e=>issues.push(e.message.slice(0,210)));
  await p.goto(pathToFileURL(path.resolve(input)).href);
  const elapsed=async(button,target)=>p.evaluate(async([button,target])=>{
   const frame=()=>new Promise(r=>requestAnimationFrame(r));
   await frame();const start=performance.now();document.querySelector(`[data-do="${button}"]`).click();
   const handled=performance.now();if(!document.querySelector(target)?.offsetWidth)throw Error('Missing '+target);
   const layout=performance.now();await frame();await frame();
   return [handled-start,layout-handled,performance.now()-start].map(Math.round);
  },[button,target]);
  const initial=await elapsed('enterGame','.starHall');
  // The cover deliberately installs the rest of the 30-hero roster during
  // idle time. Measure stability only after that one-time work has finished.
  await p.waitForFunction(()=>Array.from(document.getElementById('portraitStyles').sheet.cssRules)
   .filter(r=>/^\.nova\d+$/.test(r.selectorText)).length===30);
  const snapshot=async()=>p.evaluate(async()=>{
   const node=document.getElementById('portraitStyles'),sheet=node.sheet;
   const pic=value=>value.trim().replace(/^url\(["']?|["']?\)$/g,'');
   const images=new Map(),errors=[];
   for(const rule of sheet.cssRules){
    if(!rule.selectorText)continue;
    const key=rule.selectorText===':root'?'sky':rule.selectorText.slice(1);
    if(!/^(?:sky|nova\d+)$/.test(key))continue;
    images.set(key,pic(rule.style.getPropertyValue(key==='sky'?'--sky':'--pic')));
   }
   const cards=[...document.querySelectorAll('.starHall .portals :is(.twinArt,.flagArt,.art,.teamSlice)')];
   const seen=new Set();
   for(const card of cards){
    const id=[...card.classList].find(name=>/^nova\d+$/.test(name));
    const child=card.querySelector('span'),display=child&&getComputedStyle(child).display!=='none'?child:card;
    const url=pic(getComputedStyle(display).backgroundImage);
    if(!id||url!==images.get(id)||!url.startsWith('data:image/webp;base64,'))errors.push(id||'unknown');
    seen.add(id);
   }
   const sky=images.get('sky');
   for(const scene of document.querySelectorAll('.starHall .journeyScene')){
    if(!sky||pic(getComputedStyle(scene,'::before').backgroundImage)!==sky)errors.push('sky');
   }
   for(const id of [...seen,'sky']){
    const img=new Image();img.src=images.get(id);await img.decode();if(!img.naturalWidth)errors.push(id);
   }
   const poster=document.querySelector('.starHall .silkPoster');await poster.decode();
   if(!poster.naturalWidth)errors.push('wardrobe');
   return {actors:cards.length,count:sheet.cssRules.length,inline:node.textContent.length,errors};
  });
  let rules;
  for(const [width,height] of screenshots){
   await p.setViewportSize({width,height});await p.waitForTimeout(170);
   const state=await snapshot();assert.deepEqual(state.errors,[],`Art failed at ${width}×${height}: `+state.errors.join(','));
   assert.equal(state.actors,13);assert.equal(state.inline,0,'cached rules would leak into classroom exports');
   if(rules===undefined)rules=state.count;assert.equal(state.count,rules);
   await p.screenshot({path:path.join(out,`hall-${width}x${height}.jpg`),quality:86});
  }
  const times=[];
  for(let i=0;i<12;i++){
   await elapsed('silkSetup','.silkSetup');await p.waitForTimeout(115);
   times.push(await elapsed('silkHall','.starHall'));await p.waitForTimeout(115);
  }
  const last=await snapshot();assert.equal(last.count,rules);assert.equal(last.inline,0);assert.deepEqual(last.errors,[]);
  const median=initial.map((_,i)=>times.map(row=>row[i]).sort((a,b)=>a-b)[5]);
  assert.deepEqual(issues,[]);
  const report={channel,screens:screenshots.length,actors:last.actors,rules,columns:['handlerMs','syncLayoutMs','twoFramesMs'],initial,median,times,issues};
  fs.writeFileSync(path.join(out,'hall.json'),JSON.stringify(report,null,2));
  console.log('Hall portraits and landscape verified, no CSS growth',JSON.stringify(report));
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,730));process.exitCode=1});
