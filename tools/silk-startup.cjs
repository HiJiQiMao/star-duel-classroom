'use strict';
// Compare the local, self-contained pages, alternating the run order. Use a
// new profile per run. The OS file cache is deliberately left alone. Count
// assignments of wardrobe images separately from the much smaller menu poster.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const launch=require('./silk-browser.cjs');
const [file='index.html',out='dist/silk-startup',browser='chrome',samples='5',previous]=process.argv.slice(2);
function watch(){
 const stat=window.startupTimes={cover:null,opened:null,ready:null,images:[]};
 const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src'),prefix='data:image/webp;base64,';
 function record(value){
  if(typeof value==='string'&&value.startsWith(prefix)){
   stat.images.push({time:performance.now(),length:value.length-prefix.length,tail:value.slice(-32)});
  }
 }
 Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(value){record(value);src.set.call(this,value)}});
 document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement)record(e.target.src)},true);
 document.addEventListener('pointerup',e=>{
  if(e.target.closest('[data-do=silkSetup]')&&stat.opened===null)stat.opened=performance.now();
 },true);
 // Sample the first browser frame with both actual portraits and the stage.
 const frame=()=>{
  if(stat.cover===null&&document.querySelector('.enterGame')?.getBoundingClientRect().width)stat.cover=performance.now();
  if(stat.opened!==null&&document.querySelector('#silk-seat-0[data-ready]')&&document.querySelector('#silk-seat-1[data-ready]')&&document.querySelector('.silkBackdrop')?.naturalWidth){
   stat.ready=performance.now();return;
  }
  requestAnimationFrame(frame);
 };
 requestAnimationFrame(frame);
}
function summary(){
 // Derive the lookup table only after recording the render times. The lookup
 // does not decode or instantiate any image and stores no image bytes on disk.
 const stat=window.startupTimes,media=document.getElementById('battleMedia').content.getElementById('silkMedia').content;
 const lookup=new Map();
 for(const el of media.querySelectorAll('i[id^="silk-"]')){
  const value=el.textContent,mark=value.length+':'+value.slice(-32);
  if(lookup.has(mark))throw Error('Ambiguous image fingerprint');
  lookup.set(mark,el.id.slice(5));
 }
 const keys=before=>[...new Set(stat.images.filter(x=>(x.time<stat.opened)===before).map(x=>lookup.get(x.length+':'+x.tail)).filter(Boolean))].sort();
 const nav=performance.getEntriesByType('navigation')[0];
 return {coverMs:Math.round(stat.cover),loadMs:Math.round(nav.loadEventEnd),setupMs:Math.round(stat.ready-stat.opened),
  packaged:lookup.size,before:keys(true),after:keys(false)};
}
async function measure(b,source,old){
 const p=await launch.page(b,{offline:true,hasTouch:true,viewport:{width:1280,height:720}}),errors=[];
 p.setDefaultTimeout(30000);
 p.on('pageerror',e=>errors.push(e.message.slice(0,130)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,130))});
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('External request')});
 const tap=(name,value)=>p.locator(`button[data-do="${name}"]${value?`[data-v="${value}"]`:''}:visible`).first().tap();
 const ready=async fn=>{const handle=await p.waitForFunction(fn);await handle.dispose()};
 try{
  await p.addInitScript(watch);await p.goto(pathToFileURL(path.resolve(source)).href,{timeout:60000});
  await ready(()=>window.startupTimes.cover!==null);await tap('enterGame');await tap('mode','classic');
  await p.locator('.lobby').waitFor();await p.waitForTimeout(550);await tap('hall');await p.locator('.starHall').waitFor();
  await tap('silkSetup');await ready(()=>window.startupTimes.ready!==null);await p.waitForTimeout(300);
  const row=await p.evaluate(summary);
  assert.ok(row.coverMs>0&&row.loadMs>0&&row.setupMs>0);assert.deepEqual(row.before,[]);
  if(!old){
   assert.equal(row.packaged,192);assert.equal(row.after.length,3);
   assert.equal(row.after.filter(k=>/^p\d+$/.test(k)).length,2);assert.ok(row.after.some(k=>k.startsWith('bg')));
  }
  await tap('silkHall');await p.locator('.starHall').waitFor();assert.equal(await p.locator('.silkModel,.silkBackdrop').count(),0);
  assert.deepEqual(errors,[]);return row;
 }finally{await p.context().close()}
}
async function run(){
 assert.ok(Number.isInteger(+samples)&&+samples>0);fs.mkdirSync(out,{recursive:true});
 const records=[file,previous].filter(Boolean).map((f,i)=>({build:i?'previous':'current',size:fs.statSync(f).size,
  sha256:createHash('sha256').update(fs.readFileSync(f)).digest('hex'),runs:[]}));
 const b=await launch(browser);
 try{
  for(let k=0;k<+samples;k++)for(const record of k%2?records.slice().reverse():records){
   const old=record.build==='previous';const row=await measure(b,old?previous:file,old);
   record.runs.push(row);console.log(record.build,k+1,JSON.stringify(row));
  }
  for(const r of records){
   const median=key=>{
    const x=r.runs.map(s=>s[key]).sort((a,b)=>a-b),mid=x.length>>1;
    return x.length%2?x[mid]:(x[mid-1]+x[mid])/2;
   };
   r.median={coverMs:median('coverMs'),loadMs:median('loadMs'),setupMs:median('setupMs')};
  }
  fs.writeFileSync(path.join(out,'startup.json'),JSON.stringify({browser,version:b.version(),records},null,2)+'\n');
  console.log('PASS',browser,records.map(r=>r.median));
 }finally{await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});
