// Drive the public fitting room in an isolated browser profile. No game hooks,
// canvas mocks or changes to the build under test. --reference captures the
// same gallery on the pre-painting build for side-by-side visual comparison.
// --all-pairs crosses every wing with every companion on all 164 looks.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const key='starDuel.constellation.v1.local';
function snapshots(out){
 fs.mkdirSync(out,{recursive:true});
 const output=name=>path.join(out,name);
 return {output,shot:(p,id)=>p.screenshot({path:output(id+'.jpg'),quality:96})};
}
// Each image appears once. The same characters, looks and scenes are used on
// both builds. Include the two naturally winged people and a long train.
const gallery=[
 [0,41,20,20,1], [33,2007,21,23,9], [35,2011,22,25,7],
 [4,4,23,24,2], [5,5,24,21,8], [16,16,25,22,6],
];
async function page(browser,{url,errors},state={}){
 const origin=new URL(url).origin,offline=url.startsWith('file:');
 const p=await launch.page(browser,{viewport:{width:1600,height:900},offline,hasTouch:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(18000);
 p.on('request',request=>{if(/^https?:/.test(request.url())&&new URL(request.url()).origin!==origin)errors.push('Network request '+request.url().slice(0,70))});
 p.on('pageerror',e=>errors.push(e.message.slice(0,140)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))});
 await p.addInitScript(entries=>{for(const [id,val] of Object.entries(entries))localStorage.setItem(id,JSON.stringify(val))},state);
 await p.goto(url);return p;
}
const select=(p,id,v)=>p.locator(`[data-do="${id}"]`+(v==null?'':`[data-v="${v}"]`)).first().tap();
const ready=async(p,fn,arg)=>{const token=await p.waitForFunction(fn,arg);await token.dispose()};
async function catalogue(p,{output,shot},before=false){
 await select(p,'experience');await select(p,'silkTrial');await p.locator('#silk-mirror[data-ready]').waitFor();
 for(const [i,config] of gallery.entries()){
  const [person,suit,wings,pet,scene]=config;
  await select(p,'silkScenes');await select(p,'silkScene',scene);
  await ready(p,s=>document.querySelector('.silkBackdrop').dataset.readyScene===String(s),scene);
  const images=await p.evaluate(async([person,suit,wings,pet])=>{
   const click=(k,v)=>document.querySelector(`[data-do="silk${k}"]`+(v==null?'':`[data-v="${v}"]`)).click();
   click('Tab','roles');click('Role',person);click('ResetLook');
   if(person===0||person>=30){click('Tab','suit');click('Item','suit:'+suit)}
   const rows=[];
   for(const [part,id] of [['wings',wings],['pet',pet]]){
    click('Tab',part);click('Item',part+':'+id);
    const selected=document.querySelector(`.silkItems button[aria-pressed=true] img`);
    selected.loading='eager';await selected.decode();
    rows.push([selected.dataset.asset,selected.src.startsWith('data:')?selected.src.slice(0,16):selected.getAttribute('src'),selected.naturalWidth,selected.naturalHeight]);
   }
   click('Tab','wings');document.querySelector('.silkItems [aria-pressed=true]').scrollIntoView({block:'center'});
   delete document.querySelector('#silk-mirror').dataset.person;
   return rows;
  },[person,suit,wings,pet]);
  for(const [n,[asset,type,w,h]] of images.entries()){
   assert.equal(asset,n?'air-pet-'+(pet-20):'air-wings-'+(wings-20));
   if(p.url().startsWith('file:'))assert.equal(type,before?'data:image/svg+x':'data:image/webp;');
   else assert.match(type,new RegExp('^silk-flight'+(n?'P'+(pet-20):'W'+(wings-20))+'-[a-f0-9]{16}\\.webp$'));
   if(!before)assert.deepEqual([w,h],n?[480,460]:[1416,1000]);
  }
  await ready(p,id=>document.querySelector('#silk-mirror').dataset.person===String(id),person);
  await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(260);
  await shot(p,'gallery-'+i);
  await p.locator('.silkMirror').screenshot({path:output('mirror-'+i+'.png')});
  console.log('Gallery',i,config.join('/'),images.map(v=>v[0]));
 }
}

// Observe the real renderer, including the cape at its actual fitted length.
// Comparing against a different costume's hem would count a changed cape as
// a pet. Two small scratch canvases keep this independent of display scale.
function observeLayers(){
 const draw=CanvasRenderingContext2D.prototype.drawImage;
 const scratch=()=>{
  const c=document.createElement('canvas');c.width=380;c.height=470;
  return c.getContext('2d',{willReadFrequently:true});
 };
 const under=scratch(),mask=scratch();
 window.flightCheck={};
 CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
  if(this.canvas.id==='silk-mirror'&&image instanceof HTMLImageElement&&[1416,480].includes(image.naturalWidth)){
   const wing=image.naturalWidth===1416&&image.naturalHeight===1000;
   if(wing||image.naturalWidth===480&&image.naturalHeight===460){
    const transform=this.getTransform(),[x,y,w,h]=args,s=this.canvas.width/380;
    const error=Math.abs(w/h-image.naturalWidth/image.naturalHeight);
    if(wing)window.flightCheck={wing:this.globalCompositeOperation==='destination-over'&&error<1e-6};
    else{
     under.globalCompositeOperation='copy';draw.call(under,this.canvas,0,0,380,470);
     mask.resetTransform();mask.clearRect(0,0,380,470);
     mask.setTransform(transform.a/s,transform.b/s,transform.c/s,transform.d/s,transform.e/s,transform.f/s);
     draw.call(mask,image,x,y,w,h);
     const a=under.getImageData(0,0,380,470).data,b=mask.getImageData(0,0,380,470).data;
     let overlap=0,ink=0;
     for(let at=3;at<a.length;at+=4)if(b[at]>128){ink++;if(a[at]>160)overlap++}
     Object.assign(window.flightCheck,{overlap,ink,correct:error<1e-6&&this.globalCompositeOperation==='source-over'});
    }
   }
  }
  return draw.call(this,image,...args);
 };
}

// Cover all 104 full portraits and a further 60 layered looks. Compare each
// model against its own unadorned frame, not a fixed skin tone or pixel hash.
async function batch(looks){
 const mirror=document.querySelector('#silk-mirror');
 const click=(k,v)=>{
  const item=document.querySelector(`[data-do="silk${k}"]`+(v==null?'':`[data-v="${v}"]`));
  if(!item)throw Error('Missing '+k+' '+v);item.click();
 };
 const pick=(k,v)=>{click('Tab',k);click('Item',k+':'+v)};
 const surface=document.createElement('canvas');surface.width=380;surface.height=470;
 const ctx=surface.getContext('2d',{willReadFrequently:true});
 const sheet=document.createElement('canvas');sheet.width=190*6;sheet.height=235*looks.length;
 const preview=sheet.getContext('2d');
 const waits=[];
 async function pixels(id,step){
  delete mirror.dataset.person;
  const start=performance.now(),until=start+8500;
  let previous=start,maxGap=0,frames=0;
  while(mirror.dataset.person!==String(id)){
   if(performance.now()>until)throw Error('Unpainted '+JSON.stringify({id,step,frames,maxGap,hidden:document.hidden,
    connected:mirror.isConnected,painted:mirror.dataset.person,toast:document.querySelector('#toast').innerText}));
   await new Promise(r=>requestAnimationFrame(r));
   const now=performance.now();maxGap=Math.max(maxGap,Math.round(now-previous));previous=now;frames++;
  }
  waits.push({id,step,frames,maxGap,ms:Math.round(performance.now()-start)});
  ctx.globalCompositeOperation='copy';ctx.drawImage(mirror,0,0,380,470);
  return ctx.getImageData(0,0,380,470).data;
 }
 const results=[];
 for(const [row,[person,suit,parts,offset=0]] of looks.entries()){
  click('Tab','roles');click('Role',person);click('ResetLook');
  if(suit!==null)pick('suit',suit);
  for(const [k,id] of parts)pick(k,id);
  const base=await pixels(person,'base');
  for(let j=0;j<6;j++){
   const partner=(j+offset)%6;
   window.flightCheck={};pick('wings',20+j);pick('pet',20+partner);
   const image=await pixels(person,`wings:${20+j}/pet:${20+partner}`);
   const {wing,correct,ink,overlap}=window.flightCheck;
   if(!wing||!correct)throw Error(`Wrong layer, dimensions or aspect at ${person}/${j}`);
   let left=0,right=0,body=0,face=0,edge=0;
   for(let y=0,i=0;y<470;y++)for(let x=0;x<380;x++,i+=4){
    if(image[i+3]>50&&(x===0||x===379||y===0||y===469))edge++;
    // The second set of 30 original portraits uses 252–253 alpha, even on
    // fully painted faces. Compare the solid core in both portrait families.
    if(base[i+3]>=240&&image[i+3]>=240)body++;
    if(Math.abs(image[i]-base[i])+Math.abs(image[i+1]-base[i+1])+Math.abs(image[i+2]-base[i+2])+Math.abs(image[i+3]-base[i+3])<=25)continue;
    if(x>169&&x<211&&y>=27&&y<69&&base[i+3]>=248)face++;
    if(y<285&&image[i+3]>128){if(x<130)left++;if(x>250)right++}
   }
   results.push({person,suit,layers:parts.length,kit:j,partner,body,left,right,face,pet:ink,overlap,edge});
   const x=j*190,y=row*235;
   preview.fillStyle=(row+j)%2?'#fcf0e4':'#43395d';preview.fillRect(x,y,190,235);
   preview.drawImage(mirror,x,y,190,235);preview.fillStyle=(row+j)%2?'#422848':'#fff5e6';
   preview.font='12px sans-serif';preview.fillText(String(person+1),x+3,y+14);
  }
  if(person===5||person===35){
   pick('wings',0);pick('pet',0);
   const restored=await pixels(person,'restored');
   if(!restored.every((v,i)=>v===base[i]))throw Error('Native wings did not return '+person+' '+suit);
  }
 }
 return {results,waits,preview:sheet.toDataURL('image/jpeg',.92).split(',')[1]};
}
async function scan(p,{output},allPairs=false){
 await p.evaluate(observeLayers);
 await p.setViewportSize({width:1080,height:680});await p.waitForTimeout(400);
 const roles=Array.from({length:60},(_,i)=>i);
 const variants=[[34,35,36,37,38,39,40,41],[52,53],[49,50],[47,48]];
 const looks=[...roles.map(i=>[i,null,[]]),...roles.flatMap(i=>(i>=30?[2001+2*(i-30)]:variants[i]||[]).map(s=>[i,s,[]])),
  ...roles.map(i=>[i,i>=30?2001+2*(i-30):null,[['head',i%8+1],['cape',i%6+1],['gems',i>=30?[1,2,3,4,6,7][i%6]:i%8+1],
   ...(i>=30?[]:[['skirt',[99,34,35,36,37,38,39,40,41][i%9]],['footwear',1+i%5],['dye',1+i%8]])]])];
 assert.equal(looks.length,164);
 const all=[],timings=[],sets=allPairs?6:1;
 for(let offset=0;offset<sets;offset++){
  const prefix=offset?'mix-'+offset+'-':'';
  const rows=[];
  for(let i=0;i<looks.length;i+=8){
   const group=looks.slice(i,i+8).map(look=>[...look,offset]);
   const {results,waits,preview}=await p.evaluate(batch,group);rows.push(...results);timings.push(...waits);
   fs.writeFileSync(output(prefix+'sheet-'+i+'.jpg'),Buffer.from(preview,'base64'));
   console.log('Fitted',all.length+rows.length,'/',looks.length*6*sets);
  }
  fs.writeFileSync(output(prefix+'fit.json'),JSON.stringify(rows));all.push(...rows);
 }
 // Ensure the extended pass really visited each combination once per look.
 const combinations=new Set(all.map(r=>[r.person,r.suit,r.layers,r.kit,r.partner].join('/')));
 assert.equal(combinations.size,looks.length*6*sets);
 const bad=all.filter(r=>r.edge||r.face||r.left<400||r.right<400||r.body<5000||r.pet<1600||r.overlap/r.pet>.255);
 const ratios=all.map(r=>r.overlap/r.pet);
 console.log('Errors',bad.length,'peak train overlap',Math.max(...ratios),'smallest side/companion',
  Math.min(...all.map(r=>Math.min(r.left,r.right))),Math.min(...all.map(r=>r.pet)));
 assert.deepEqual(bad.slice(0,2),[]);assert.equal(all.length,984*sets);
 // Times include this test's pixel probes and must not be used as touch latency.
 const sorted=timings.map(t=>t.ms).sort((a,b)=>a-b);
 const timing={samples:timings.length,p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1),
  longest:timings.reduce((a,b)=>b.ms>a.ms?b:a),largestFrameGap:Math.max(...timings.map(t=>t.maxGap))};
 fs.writeFileSync(output('paint-waits.json'),JSON.stringify({timing,timings}));
 console.log('Observed paint waits (ms, with probes)',JSON.stringify(timing));
}

// Read the same sparse v1 records a teacher could already have on disk. The
// pins are deliberately different from the pieces expected for correct answers.
function classroom(n){
 const names=['林晓·01','周航·02','苏晴·03','方远·04'];
 const list=Array.from({length:18},(_,i)=>[`${i+2} + 10 = ?`,String(i+12),'1','2','3','先看十位。']);
 const data={teams:[{name:'星',hero:'nova00',members:[]},{name:'月',hero:'nova03',members:[]}],
  sound:false,music:false,current:'flight',decks:[{id:'flight',name:'星光口算',tag:'数学',list}],history:[],
  classes:[{id:'old',label:'四年级一班',people:names}],lastClass:'old',
  silkRules:{kind:['duel','trio','quartet'][n-2],order:true,goal:3,timer:90,reward:'everyone',diy:30}};
 const people=names.map((name,i)=>{
  const person=i%2?30:0,suit=[41,2000,40,2001][i],wings=23+i%3,pet=20+i%3;
  const look={person,suit,wings,pet},items=['wings:'+wings,'pet:'+pet];
  if(suit!==2000)items.push('suit:'+suit);
  return [name,{items,looks:{[person]:look},pinned:{[person]:look},last:person,hits:4-i,attempts:4,rounds:1,wish:'flight'}];
 });
 return {[key]:data,[key+'.silk.class.old']:{version:1,people}};
}
async function checkImages(p,region,min){
 const items=await p.locator(region+' img[data-asset^="air-"]').evaluateAll(async nodes=>{
  const art=document.getElementById('battleMedia').content.getElementById('silkMedia');
  return Promise.all(nodes.map(async node=>{
   const [,part,i]=node.dataset.asset.split('-'),wing=part==='wings';
   const file='silk-flight'+(wing?'W':'P')+i;
   node.loading='eager';await node.decode();
   const valid=art.dataset.files?art.dataset.files.split(' ').find(name=>name.startsWith(file+'-'))===node.getAttribute('src'):
    node.src==='data:image/webp;base64,'+art.content.getElementById(file).textContent;
   return {valid,part,w:node.naturalWidth,h:node.naturalHeight};
  }));
 });
 assert.ok(items.length>=min,region+' incomplete '+JSON.stringify(items));
 for(const {valid,part,w,h} of items){assert.ok(valid,region);assert.deepEqual([w,h],part==='wings'?[1416,1000]:[480,460])}
 return items.map(item=>item.part);
}
async function group(p,n,{output,shot}){
 const click=(id,v)=>select(p,'silk'+id,v);
 const book=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key+'.silk.class.old');
 const models=async (scope,count=n)=>{
  await ready(p,([selector,total])=>{
   const list=[...document.querySelectorAll(selector+' .silkModel')];
   return list.length===total&&list.every(c=>c.dataset.ready&&c.clientWidth>0);
  },[scope,count]);
  const spans=await p.locator(scope+' .silkModel').evaluateAll(list=>list.map(c=>{
   const rect=c.getBoundingClientRect(),w=c.width,h=c.height,scale=Math.min(rect.width/w,rect.height/h);
   const seat=c.closest('.silkSeat,.silkLane,.silkFitting,.silkResultSeat,section').getBoundingClientRect();
   const pixels=c.getContext('2d').getImageData(0,0,w,h).data;let left=w,right=0,bird=0;
   for(let k=3;k<pixels.length;k+=4)if(pixels[k]>120){
    const x=(k>>2)%w;left=Math.min(left,x);right=Math.max(right,x);
    if(x>w*.78&&k/4>w*h*.6)bird++;
   }
   const x=rect.left+(rect.width-w*scale)/2;
   return [Math.round(100*(right-left)/w),Math.round(Math.min(x+left*scale-seat.left,seat.right-x-right*scale)),bird];
  }));
  for(const [width,margin,pet] of spans)assert.ok(width>83&&margin>=-2&&pet>100,scope+' '+JSON.stringify(spans));
 };
 await select(p,'enterGame');await click('Setup');await click('Choose');
 for(let i=0;i<n;i++)await click('PickName',i);
 await click('Confirm');await models('.silkCast');
 const original=await book();assert.equal(original.version,1);
 if(n===2){
  await click('Mirror',0);await p.locator('#silk-mirror[data-ready]').waitFor();
  await checkImages(p,'.silkWishArt',4);
  await ready(p,()=>{const b=document.querySelector('.silkBackdrop');return b.naturalWidth&&b.dataset.readyScene===b.dataset.scene});
  await shot(p,'preference');
  for(const part of ['pet','wings']){
   await click('Tab',part);assert.deepEqual(await checkImages(p,'.silkItems',1),[part]);
  }
  await shot(p,'personal');await click('CloseMirror');await models('.silkCast');
  assert.deepEqual(await book(),original);
 }
 await shot(p,'cast-'+n);await click('Start');await click('Go');
 await models('.silkPlay');await shot(p,'play-'+n);
 const hits=[];
 for(let j=0;j<3;j++){
  await ready(p,n=>document.querySelectorAll('.silkLane .silkOption:first-child').length===n,n);
  // Submit together without serialising four touches across a 1.05 s reveal.
  await p.evaluate(n=>{
   for(let i=0;i<n;i++){
    const lane=document.querySelector('#silkLane'+i),answer=String(parseInt(lane.querySelector('h2').textContent)+10);
    const hit=[...lane.querySelectorAll('.silkOption span')].find(el=>el.textContent===answer);
    if(!hit)throw Error('Missing answer '+i);hit.closest('button').click();
   }
  },n);
  await ready(p,n=>document.querySelectorAll('.silkRight').length===n,n);
  if(j<2){
   const items=await checkImages(p,'.silkWinPiece',n);hits.push(...items);
   assert.ok(items.every(part=>part===(j?'pet':'wings')));
  }else assert.equal(await p.locator('.silkShowtime').count(),n);
  if(n===2){await p.waitForTimeout(150);await shot(p,['wing-prize','pet-prize','streak'][j])}
 }
 await models('.silkFittings');await checkImages(p,'.silkFittings',2*n);await shot(p,'diy-'+n);
 for(let i=0;i<n;i++)await click('Done',i);
 await models('.silkWinners');await shot(p,'finish-'+n);
 const saved=await book();
 for(let i=0;i<4;i++){
  const old=original.people[i][1],rec=saved.people[i][1];
  assert.equal(rec.hits,old.hits+3*Number(i<n));assert.equal(rec.items.length,old.items.length+3*Number(i<n));
  for(const code of old.items)assert.ok(rec.items.includes(code));
  for(const part of ['wings','pet']){
   assert.equal(rec.pinned[old.last][part],old.pinned[old.last][part]);
   if(i<n)assert.ok(rec.looks[old.last][part]!==old.looks[old.last][part]);
  }
 }
 if(n===4){
  await click('Photo');await p.locator('[data-do=silkDownloadPrint]:enabled').waitFor();
  const waiting=p.waitForEvent('download');await click('DownloadPrint');const file=await waiting;
  const data=fs.readFileSync(await file.path());await file.delete();
  assert.equal(data.toString('ascii',1,4),'PNG');assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[2560,1080]);
  fs.writeFileSync(output('group.png'),data);
  await p.locator('#modal .dialogFoot [data-do=close]').first().tap();
  await click('Archive');await models('.silkPodium',3);
  await p.locator('#modal').evaluate(el=>Promise.all(el.getAnimations().filter(a=>a.effect.getComputedTiming().endTime<1000).map(a=>a.finished.catch(()=>{}))));
  await shot(p,'scores');
  await click('Board','style');await models('.silkPodium',3);await shot(p,'charm');
 }
 console.log(n+'P v1 pins, independent answers, automatic dress, combo, DIY and prizes'+(n===4?', group photo and both podiums':''),hits.length);
}
async function verify(browser,url,out,option){
 const before=option==='--reference',errors=[],context={url,errors},files=snapshots(out);let p;
 try{
  if(option!=='--seats'){
   p=await page(browser,context);await catalogue(p,files,before);
   if(!before&&option!=='--gallery'&&option!=='--site')await scan(p,files,option==='--all-pairs');
   await p.context().close();p=null;
  }
  if(!before&&option!=='--gallery')for(const n of option==='--site'?[4]:[2,3,4]){
   p=await page(browser,context,classroom(n));await group(p,n,files);await p.context().close();p=null;
  }
  assert.deepEqual(errors,[]);
 }catch(e){if(p)await files.shot(p,'failed').catch(()=>{});console.error(errors.slice(0,4));throw e}
 finally{if(p)await p.context().close()}
}
module.exports=verify;
async function run(){
 const [input='dist/index.html',out='dist/silk-flight',channel='chrome',option]=process.argv.slice(2);
 const browser=await launch(channel);
 try{await verify(browser,pathToFileURL(path.resolve(input)).href,out,option)}finally{await browser.close()}
}
if(require.main===module)run().catch(e=>{console.error(e.stack.slice(0,820));process.exitCode=1});
