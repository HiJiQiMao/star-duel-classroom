// Verify the standalone art review separately from the class game.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),url=require('node:url'),launch=require('./silk-browser.cjs');
const [file='dist/silk-gallery.html',out='dist/gallery-check',engine='chrome']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const loc=url.pathToFileURL(path.resolve(file)).href;
(async()=>{
 const b=await launch(engine),p=await launch.page(b,{offline:true,hasTouch:true,viewport:{width:1366,height:768}});const errors=[];
 p.on('request',q=>{if(/^https?:/.test(q.url()))errors.push('request '+q.url().slice(0,160))});p.on('pageerror',e=>errors.push(e.message.slice(0,160)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});p.setDefaultTimeout(15000);
 const ready=async()=>p.evaluate(()=>Promise.all([...document.querySelectorAll('main section:not([hidden]) img')].map(i=>i.decode())).then(()=>document.body.scrollWidth-innerWidth));
 const snapshot=async(id)=>{assert.ok(await ready()<2,'overflow '+id);await p.screenshot({path:path.join(out,id+'.jpg'),quality:88,fullPage:true})};
 const nav=i=>p.locator('nav button').nth(i).tap();
 try{
  await p.goto(loc);await snapshot('front');
  for(let i=0;i<6;i++){await p.locator('#pick button').nth(i).tap();assert.ok(await ready()<1);await p.locator('.pair button').last().tap();await p.locator('dialog img').evaluate(img=>img.decode());if(i%2)await p.keyboard.press('Escape');else await p.locator('dialog button').tap();await p.locator('dialog').waitFor({state:'hidden',timeout:3500})}
  await nav(1);await snapshot('closet');
  const n=await p.evaluate(async()=>{
   let n=0;
   for(let i=0;i<60;i++){
    document.querySelectorAll('.jump button')[i].click();if(document.querySelector('#role').value!==String(i))throw Error('role mismatch');
    for(const opt of [...document.querySelectorAll('#looks button')]){
     opt.click();let photos=document.querySelectorAll('.piece img');if(photos.length!==6)throw Error('missing');
     await Promise.all([...photos].map(c=>c.decode()));
     for(const c of photos){const r=c.getBoundingClientRect(),container=c.parentNode.getBoundingClientRect();if(r.left>container.left+1||r.right<container.right-1||r.top>container.top+1||r.bottom<container.bottom-1)throw Error(`invalid crop ${i}: ${[r.left,r.right,r.top,r.bottom,container.left,container.right,container.top,container.bottom]}`);n++}
    }
   }return n;
  });assert.equal(n,984);console.log('OK',engine,n,'outfits');await snapshot('last');
  await p.locator('#next').tap();assert.equal(await p.locator('#role').inputValue(),'0');await p.locator('#prev').tap();assert.equal(await p.locator('#role').inputValue(),'59');await p.selectOption('#role','35');await snapshot('layered');
  await nav(2);await snapshot('art');for(let i=0;i<6;i++){await p.locator('#arts button').nth(i).tap();await p.locator('#bg button').nth(i%3).tap();await ready();assert.deepEqual(await p.locator('.artbox img').evaluateAll(els=>els.map(e=>[e.naturalWidth,e.naturalHeight])),[[1416,1000],[480,460]])}await snapshot('art-end');
  await nav(3);await snapshot('class');for(let i=0;i<15;i++){await p.locator('#scene button').nth(i).tap();await ready()};await snapshot('photo');
  for(const [width,height] of [[1920,1080],[1280,720],[768,1024],[390,844],[320,568]]){await p.setViewportSize({width,height});for(let i=0;i<4;i++){await nav(i);await snapshot(`${width}-${i}`)}}
  assert.deepEqual(errors,[]);console.log('OK',engine,'6 comparisons, 12 items, 15 classroom scenes, 6 sizes, no exceptions or external URLs');
 }catch(e){console.error(errors);throw e}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,720));process.exitCode=1})
