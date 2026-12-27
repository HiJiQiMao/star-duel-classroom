// Serve only the generated site on a random loopback port. Confirm the real
// browser downloads nothing from any other origin and the exported classroom
// contains the exact same files as its single-document build.
'use strict';
const launchBrowser=require('./silk-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const [root='dist/site',out='dist/silk-site',channel='chrome',reference='dist/index.html']=process.argv.slice(2);
const dir=path.resolve(root),network=[],issues=[],reports=[];
const allFiles=fs.readdirSync(dir).filter(n=>/^(silk|scene|sound)-[\da-z-]+\.(webp|png|mp3|bin)$/i.test(n));
fs.mkdirSync(out,{recursive:true});
const log=(stage,details)=>{console.log(stage,details);reports.push({stage,...details})};
const partial=allFiles.find(n=>n.startsWith('silk-bg9-'));
let corruption=false,broken=0,step='cover',drops=[];
const server=http.createServer((req,res)=>{
 const name=req.url.slice('/lesson/'.length);
 if(!req.url.startsWith('/lesson/')||!['index.html',...allFiles].includes(name)){res.writeHead(404);res.end();return}
 const file=path.join(dir,name),size=fs.statSync(file).size;
 network.push({step,name,size});
 if(step==='broken-scene'&&/^silk-(bg1|p40)-/.test(name)||step==='replace-scene'&&name===partial){
  res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'no-store'});res.end('invalid');return;
 }
 if((step==='cancel'||step==='timeout')&&name===partial){
  const request=step;res.on('close',()=>{drops.push(request)});
  res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'no-store','Content-Length':size});
  res.write(fs.readFileSync(file).subarray(0,128));return;
 }
 if(corruption&&name===partial){
  broken++;res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable'});
  const bytes=fs.readFileSync(file);bytes[bytes.length-5]^=13;res.end(bytes);return;
 }
 res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.png')?'image/png':name.endsWith('.mp3')?'audio/mpeg':name.endsWith('.bin')?'application/octet-stream':'image/webp',
  'Cache-Control':name.endsWith('html')?'no-store':'public, max-age=31536000, immutable','Content-Length':size});
 fs.createReadStream(file).pipe(res);
});
const tap=(p,name)=>p.locator(`[data-do="${name}"]`).first().click();
function checkStep(limit=0){
 const req=network.filter(d=>d.step===step),clothes=req.filter(d=>d.name.startsWith('silk-'));
 log(step,{files:req.length,bytes:req.reduce((total,d)=>total+d.size,0),silk:clothes.length,models:clothes.slice(0,5).map(item=>item.name.split('-')[1])});
 assert.ok(clothes.length<=limit,'Extra wardrobe requests before or during '+step);
}
function contents(file){
 const bytes=fs.readFileSync(file),text=bytes.toString('utf8');
 const resources={};
 for(const m of text.matchAll(/<i id="((?:art|silk)-[A-Za-z0-9-]+)">([^<]+)<\/i>/g)){
  assert.ok(!resources[m[1]]);resources[m[1]]=createHash('sha256').update(m[2]).digest('hex');
 }
 const settings=JSON.parse(text.match(/<script id="pack" type="application\/json">(.*?)<\/script>/s)[1]);
 const policy=text.slice(0,4096).match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1];
 assert.match(policy,/connect-src 'none';/);assert.match(policy,/img-src data: blob:;/);
 return {resources,settings,size:bytes.length,self:text.includes('<template id="silkMedia" data-files='),sha:createHash('sha256').update(bytes).digest('hex')};
}
async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 const b=await launchBrowser(channel);let p;
 async function open(url,offline=false){
  const page=await launchBrowser.page(b,{viewport:{width:1280,height:720},offline,acceptDownloads:true});page.setDefaultTimeout(13000);
  page.on('pageerror',err=>issues.push(err.stack.slice(0,380)));page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,260))});
  page.on('request',req=>{if(/^https?:/.test(req.url())&&(offline||new URL(req.url()).origin!==origin))issues.push('Unexpected network request '+req.url().slice(0,89))});
  await page.addInitScript(()=>{
   const _src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');window.wardrobeImages=[];
   Object.defineProperty(HTMLImageElement.prototype,'src',{..._src,set(value){if(/silk-.*webp$/.test(value))window.wardrobeImages.push(value);_src.set.call(this,value)}});
  });
  await page.goto(url);await page.waitForSelector('.enterGame');await page.waitForTimeout(860);return page;
 }
 try{
  p=await open(origin+'/lesson/index.html');await p.waitForTimeout(850);checkStep();
  assert.deepEqual(network.map(x=>x.name).filter(file=>file!=='index.html'&&!file.startsWith('scene-portrait-')),[]);
  await p.screenshot({path:path.join(out,'web-cover.jpg'),quality:87});
  const original=await p.evaluate(()=>performance.getEntriesByType('paint').map(x=>Math.round(x.startTime)));
  log('paint',{times:original});
  step='experience';await tap(p,'experience');await p.waitForSelector('.experienceDoors');
  await p.keyboard.press('Escape');await p.locator('#modal[open]').waitFor({state:'hidden'});checkStep();
  step='hall';await tap(p,'enterGame');await p.waitForSelector('.starHall');await p.waitForTimeout(1260);checkStep();
  assert.ok(!network.some(x=>x.name.startsWith('scene-terrace')||x.name.startsWith('scene-fighter')));
  await p.screenshot({path:path.join(out,'web-hall.jpg'),quality:87});
  step='classic';await p.locator('[data-do=mode][data-v=classic]').click();await p.waitForSelector('.lobby');await p.waitForTimeout(550);
  await tap(p,'hall');await p.waitForSelector('.starHall');await p.waitForTimeout(350);checkStep();
  step='wardrobe';await tap(p,'silkSetup');await p.waitForSelector('#silk-seat-0[data-ready]');await p.waitForSelector('#silk-seat-1[data-ready]');await p.waitForTimeout(250);
  checkStep(3);assert.equal(network.filter(d=>d.step===step&&d.name.startsWith('silk-')).length,3);
  await p.screenshot({path:path.join(out,'web-setup.jpg'),quality:87});
  step='settings';await tap(p,'silkSettings');await p.fill('#silk-goal','7');await p.locator('[data-do=silkReward][data-v=winner]').click();await p.fill('#silk-diy','17');await tap(p,'silkApply');
  await tap(p,'silkHall');await tap(p,'classTools');await tap(p,'packQuick');checkStep();
  // Simulate a stale, valid-looking image. The live manifest remains intact
  // and no incomplete download is offered, even after other requests finish.
  const downloads=[];p.on('download',file=>downloads.push(file.suggestedFilename()));
  step='missing-entry';
  const full=await p.evaluate(()=>{
   const art=document.getElementById('battleMedia').content.getElementById('silkMedia');
   const files=art.dataset.files;art.dataset.files=files.split(' ').slice(0,-1).join(' ');return files;
  });
  await tap(p,'exportGame');await p.locator('#toast.show').filter({hasText:/目录不完整/}).waitFor();
  assert.equal(downloads.length,0);assert.ok(await p.locator('[data-do=exportGame]').isEnabled());checkStep();
  await p.evaluate(files=>{document.getElementById('battleMedia').content.getElementById('silkMedia').dataset.files=files},full);
  step='cancel';
  const cancelResponse=p.waitForResponse(r=>r.url().endsWith(partial));
  await tap(p,'exportGame');await cancelResponse;
  await p.locator('[data-do=exportGame]').filter({hasText:/%/}).waitFor();
  assert.equal(await p.locator('#exportKind').isDisabled(),true);
  await p.locator('#modal .dialogFoot [data-do=close]').click();
  for(let i=0;!drops.includes('cancel')&&i<60;i++)await p.waitForTimeout(60);
  assert.ok(drops.includes('cancel'));assert.equal(downloads.length,0);
  log(step,{aborted:true,downloads:downloads.length});
  if(!await p.locator('[data-do=packQuick]').isVisible())await tap(p,'classTools');
  await tap(p,'packQuick');
  step='timeout';const start=Date.now();await tap(p,'exportGame');
  await p.locator('#toast.show').filter({hasText:/未完整读取/}).waitFor({timeout:54000});
  assert.ok(Date.now()-start>=29500);assert.equal(downloads.length,0);
  assert.ok(await p.locator('#exportKind').isEnabled());assert.ok(await p.locator('[data-do=exportGame]').isEnabled());
  log(step,{ms:Date.now()-start,downloads:downloads.length});
  await p.locator('#toast.show').waitFor({state:'hidden'});
  step='incomplete';corruption=true;await tap(p,'exportGame');await p.locator('#toast.show').filter({hasText:/未完整读取/}).waitFor({timeout:70000});
  assert.match(await p.locator('#toast').innerText(),/未完整读取/);assert.equal(downloads.length,0);assert.equal(broken,1);
  assert.ok(await p.locator('#exportKind').isVisible());assert.ok(await p.locator('[data-do=exportGame]').isEnabled());
  corruption=false;step='retry';const done=p.waitForEvent('download',{timeout:100000});await tap(p,'exportGame');
  const file=await done,filename=path.resolve(out,'course.html');await file.saveAs(filename);await file.delete();
  const manifest=await p.evaluate(()=>{const tag=document.getElementById('battleMedia').content.getElementById('silkMedia');return [tag.dataset.files.split(' ').length,tag.content.children.length]});
  assert.deepEqual(manifest,[allFiles.filter(x=>x.startsWith('silk-')).length,0]);assert.equal(downloads.length,1);
  await p.context().close();p=null;
  const course=contents(filename),baseline=contents(reference);assert.deepEqual(course.resources,baseline.resources);
  assert.equal(course.settings.startMode,undefined);assert.equal(course.settings.silkRules.goal,7);assert.equal(course.settings.silkRules.reward,'winner');assert.equal(course.settings.silkRules.diy,17);
  assert.ok(!course.settings.roster&&!course.settings.history&&!course.settings.students);assert.equal(course.self,false);
  assert.ok(network.some(r=>r.step==='retry'&&r.name===partial));
  const names=new Set(network.map(row=>row.name));assert.ok(allFiles.every(name=>names.has(name)));
  log('export',{files:allFiles.length,embedded:Object.keys(course.resources).length,size:course.size,recoveries:broken,sha:course.sha});
  step='offline';p=await open(pathToFileURL(filename).href,true);await tap(p,'enterGame');await tap(p,'silkSetup');
  await p.waitForSelector('#silk-seat-1[data-ready]');assert.match(await p.locator('.silkMaterials').innerText(),/7 题/);
  await tap(p,'silkTrialFromSetup');await p.waitForSelector('#silk-mirror[data-ready]');await tap(p,'silkScenes');await p.locator('[data-do=silkScene][data-v="9"]').click();
  await p.waitForFunction(()=>document.querySelector('.silkBackdrop')?.naturalWidth>0);
  await tap(p,'silkCloseMirror');await tap(p,'silkStart');await p.waitForSelector('.silkLane');await p.locator('#silkLane0 .silkOption').first().click();
  await p.waitForSelector('#silkLane0[data-phase=feedback]');assert.equal((await p.evaluate(()=>window.wardrobeImages)).length,0);
  checkStep();await p.context().close();p=null;
  // An incomplete online deployment must still let the class answer. On a
  // failed replacement restore the last usable background and retry normally.
  step='broken-scene';p=await open(origin+'/lesson/index.html');await tap(p,'enterGame');await tap(p,'silkSetup');
  await p.waitForSelector('#silk-seat-1[data-ready]');
  await p.waitForFunction(()=>document.querySelector('.silkBackdrop')?.style.visibility==='hidden');
  assert.equal(await p.locator('#silk-seat-0[data-ready]').count(),0);
  await tap(p,'silkStart');await p.locator('#silkLane0 .silkOption').first().click();
  await p.waitForSelector('#silkLane0[data-phase=feedback]');await tap(p,'silkPause');await tap(p,'silkEnd');
  await p.waitForSelector('.silkResult');step='scene-retry';await tap(p,'silkSetup');
  const ready=id=>p.waitForFunction(id=>{const el=document.querySelector('.silkBackdrop');return el?.naturalWidth&&el.dataset.readyScene===id&&el.dataset.scene===id&&el.style.visibility!=='hidden'},String(id));
  await ready(1);await p.waitForSelector('#silk-seat-0[data-ready]');await tap(p,'silkTrialFromSetup');
  const scene=async id=>{await tap(p,'silkScenes');await p.locator(`[data-do=silkScene][data-v="${id}"]`).click()};
  await scene(2);await ready(2);step='replace-scene';await scene(9);await ready(2);
  assert.equal(network.filter(x=>x.step===step&&x.name===partial).length,1);
  step='recover-scene';await scene(9);await ready(9);log(step,{failedInitial:true,failedReplacement:true,liveQuiz:true,restored:true});
  await p.context().close();p=null;
  step='painted-collection';
  await require('./silk-flight.cjs')(b,origin+'/lesson/index.html',path.join(out,'flight'),'--site');
  const flight=new Set(network.filter(d=>d.step===step&&d.name.startsWith('silk-flight')).map(d=>d.name));
  assert.equal(flight.size,12);log(step,{files:flight.size,players:4});
  for(const lang of ['en','zh','off']){
   step='voice-'+lang;
   log(step,await require('./silk-audio.cjs')(b,origin+'/lesson/index.html',lang,issues,false));
  }
  step='voice-fallback';log(step,await require('./silk-audio.cjs')(b,origin+'/lesson/index.html','zh',issues,false,'missing'));
  assert.deepEqual(issues,[]);log('pass',{issues:issues.length});
 }catch(e){if(p&&!p.isClosed()){
  console.log('page',await p.locator('body').innerText({timeout:1500}).then(s=>s.slice(0,380)).catch(()=>''));
  await p.screenshot({path:path.join(out,'failed.jpg'),quality:85,timeout:5500}).catch(()=>{});
 }console.error('issues',issues.slice(0,4));throw e}
 finally{fs.writeFileSync(path.join(out,'site.json'),JSON.stringify({network,reports,issues},null,2));await b.close();server.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,840));server.close();process.exitCode=1});
