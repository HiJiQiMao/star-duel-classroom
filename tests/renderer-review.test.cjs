'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const roster=JSON.parse(read('nova.json')),skills=JSON.parse(read('skills.json'));
const nothing=()=>{};
const actor=(n,index=0)=>({hero:roster[n],d:{id:n},dir:index?-1:1,index,n:0,attacks:0,x:260,y:340,joints:{hand:[0,0]}});
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function renderer(){
 const state={glRequests:0,draws:0,images:0,fallbacks:0,decode:true,compile:true,lost:false};
 const gl=new Proxy({
  getShaderParameter:()=>state.compile,getProgramParameter:()=>true,isContextLost:()=>state.lost,
  createVertexArray:()=>({}),drawElements(){state.draws++}
 },{get:(obj,key)=>obj[key]??nothing});
 const ctx=new Proxy({
  globalAlpha:1,drawImage(){state.images++},getTransform:()=>({a:1}),
  createRadialGradient:()=>({addColorStop:nothing}),createLinearGradient:()=>({addColorStop:nothing})
 },{get:(obj,key)=>obj[key]??nothing});
 const document={createElement:()=>({getContext(type){if(type==='2d')return ctx;state.glRequests++;return gl}})};
 class Image{
  constructor(){this.naturalWidth=1600}
  async decode(){if(!state.decode)throw Error('decode failed')}
 }
 const sheets=Object.fromEntries(['idle','twin',...Array.from({length:12},(_,i)=>i)].map(key=>[key,'sheet'+key]));
 const S={rules:{heroStyle:'real'}};
 const source=[read('resources.js').replace('@ARTWORK@','{}'),read('choreography.js').replace('@SKILLS@',JSON.stringify(skills)),
  read('rigs-real/workshop-rig.js'),read('rigs-real/techniques.js'),read('real-cast.js').replace('@REALSHEETS@',JSON.stringify(sheets)),
  read('duelist.js'),read('ring.js'),'({workshopRig,duelCast,ringStage})'].join('\n');
 const modules=vm.runInNewContext(source,{S,window:{},document,Image,Path2D:class{},act:{},
  lowFX:()=>false,createUltimateMoves:()=>({start:nothing}),arcade:{build:h=>actor(roster.indexOf(h))},
  ensemble:{load(s,a){state.fallbacks++;a.costume=new Image()}}});
 return {...modules,state,S,ctx};
}

test('Party preparation uses byte-identical mesh buffers and safely falls back if workers fail',async()=>{
 const source=read('rigs-real/workshop-rig.js').replace('return { setEnv,','return { buildMesh, setEnv,');
 let code,worker,closed=0;
 const env={URL:{createObjectURL:blob=>(code=blob.code,'blob:local'),revokeObjectURL:nothing},
  Blob:class{constructor(parts){this.code=parts.join('')}},setTimeout,clearTimeout,
  Worker:class{
   constructor(){worker=this;this.world=vm.createContext({postMessage:data=>this.onmessage({data})});vm.runInContext(code,this.world)}
   postMessage(data){queueMicrotask(()=>this.world.onmessage({data}))}
   terminate(){closed++}
  }};
 const r=vm.runInNewContext(source+'\nworkshopRig',env);
 const models=[1,8].map(n=>r.specs.get(n));
 const result=await Promise.all(models.map(g=>r.prepareMesh(g)));
 for(const [i,mesh] of result.entries()){
  const expected=r.buildMesh(models[i]);
  for(const key of ['pts','tris'])assert.ok(Buffer.from(mesh[key].buffer).equals(Buffer.from(expected[key].buffer)));
 }
 worker.postMessage=nothing;
 const waiting=r.prepareMesh(models[0]);worker.onerror({preventDefault:nothing});
 assert.equal(await waiting,null);assert.equal(closed,1);
 delete env.Worker;assert.equal(r.prepareMesh(models[1]),null);
});
test('A slow mesh worker keeps its script until a response, shutdown or timeout and ignores old messages',async()=>{
 const source=read('rigs-real/workshop-rig.js'),workers=[],live=new Set(),timers=new Set(),released=[];
 let serial=0,blocked=false;
 const env={Blob,URL:{
  createObjectURL(){const url='blob:mesh'+(++serial);live.add(url);return url},
  revokeObjectURL(url){released.push(url);assert.ok(live.delete(url))}
 },setTimeout:cb=>{timers.add(cb);return cb},clearTimeout:cb=>timers.delete(cb),Worker:class{
  constructor(url){if(blocked)throw Error('blocked');this.url=url;this.ids=[];workers.push(this)}
  postMessage({id}){this.ids.push(id)}
  terminate(){this.stopped=true}
  finish(){this.onmessage({data:{id:this.ids.shift(),mesh:'ok'}})}
 }};
 const r=vm.runInNewContext(source+'\nworkshopRig',env),model=r.specs.get(1);
 const first=r.prepareMesh(model),again=r.prepareMesh(model),a=workers[0];
 assert.deepEqual([...live],[a.url]);assert.equal(workers.length,1);
 a.finish();assert.equal(await first,'ok');assert.equal(live.size,0);
 a.finish();assert.equal(await again,'ok');assert.deepEqual(released,[a.url]);
 assert.equal(timers.size,1);[...timers][0]();assert.ok(a.stopped);
 const late=r.prepareMesh(model),b=workers[1];
 assert.ok(live.has(b.url));[...timers][0]();assert.equal(await late,null);assert.ok(b.stopped);assert.equal(live.size,0);
 const restart=r.prepareMesh(model),c=workers[2];b.finish();assert.ok(live.has(c.url));
 c.onmessageerror();assert.equal(await restart,null);assert.ok(c.stopped);assert.equal(live.size,0);
 blocked=true;assert.equal(r.prepareMesh(model),null);assert.equal(live.size,0);assert.equal(timers.size,0);
 assert.deepEqual(released,['blob:mesh1','blob:mesh2','blob:mesh3','blob:mesh4']);
});
test('All mesh actors have finite transforms and props use skill weight independently of idle sway',()=>{
 const {workshopRig:r}=renderer();
 assert.equal(r.specs.size,25);
 for(const [hero,g] of r.specs)for(const p of [0,.23,r.score[hero][1],.88,1]){
  const z=r.solo({hero,p,move:{ult:true},recoil:0});
  const pose=r.animateRig(g,1.7,1,z);
  assert.ok(Object.values(pose.bonesMap).flat().every(Number.isFinite),roster[hero].name);
 }
 for(const [id,key,i] of [[4,'furnace',0],[22,'shield',0],[25,'pole',1]]){
  const g=r.specs.get(id),z=r.emptyPose();
  z.weight=.5;z[key]=[12,-18,0];
  const m=r.animateRig(g,1,0,z).bonesMap['extra'+i];
  assert.equal(m[4],g.dir*6);assert.equal(m[5],-9);
 }
});

test('All 25 mesh actors keep finite skill origins on either side after switching heroes',async()=>{
 const {duelCast,workshopRig:r,ctx}=renderer();
 r.equipSkin=()=>({rig:{dispose:nothing}});r.drawSkin=nothing;r.detail=nothing;r.hasGpu=()=>true;
 for(const [hero] of r.specs)for(const i of [0,1]){
  const a=actor(hero,i),s={w:1280,units:[a]};
  duelCast.load(s,a);await tick();
  a.move={ult:true,impact:.6};a.p=.6;a.joints.hand.fill(NaN);
  duelCast.paint(ctx,a,1.72,false,280,s);
  assert.ok(a.joints.hand.every(Number.isFinite),roster[hero].name);
 }
});

test('One GPU pass draws both afterimages and the hero, and a lost context falls back to plates',async()=>{
 const {state,duelCast,workshopRig:r,ctx}=renderer(),a=actor(26),s={w:1024,units:[a,actor(3)]};
 assert.equal(state.glRequests,0);
 duelCast.load(s,a);await tick();
 assert.ok(duelCast.ready(a));assert.equal(state.glRequests,1);
 const solo=r.solo;
 let phase;r.solo=proxy=>{phase=proxy.p;return solo(proxy)};
 a.move={ult:true,impact:.647};a.p=.647;
 duelCast.paint(ctx,a,1,false,200,s);
 assert.equal(phase,r.score[26][1]);
 assert.equal(state.draws,1);assert.equal(state.images,3);
 assert.ok(a.joints.hand.every(Number.isFinite));
 duelCast.paint(ctx,a,1.1,false,200,s);
 assert.equal(state.draws,2);
 state.lost=true;
 duelCast.paint(ctx,a,1.2,false,200,s);
 assert.equal(state.draws,2);assert.ok(a.realRig.fig.flat.length>0);
 state.lost=false;
 duelCast.paint(ctx,a,1.3,false,200,s);
 assert.equal(state.draws,2);
});

test('Shader failure falls back to Canvas, and rejected image decodes use the original hero and allow retries',async()=>{
 const {state,duelCast}=renderer();
 state.compile=false;
 const a=actor(8);
 duelCast.load({},a);await tick();
 assert.ok(duelCast.ready(a));assert.ok(a.realRig.fig.flat.length);
 state.decode=false;
 const group=[actor(5),actor(6),actor(7),actor(12)];
 for(const unit of group)duelCast.load({},unit);
 await tick();
 assert.equal(state.fallbacks,4);
 for(const unit of group){assert.ok(duelCast.ready(unit));assert.equal(unit.handDrawn,unit.hero.id)}
 state.decode=true;
 for(const unit of group)duelCast.load({},unit);
 await tick();
 for(const unit of group){assert.ok(unit.realRig);assert.ok(duelCast.ready(unit))}
});

test('A long-lived boss survives repeated ally swaps and twelve party casts can overlap',async()=>{
 const {duelCast,ringStage,workshopRig:r}=renderer();
 r.equipSkin=()=>({rig:{dispose:nothing}});
 const s={boss:{lineup:[1,2,4,8,9,10,11,12,13,14].map(i=>roster[i])},units:[actor(1),actor(22,1)]};
 for(const a of s.units)duelCast.load(s,a);
 for(const i of [1,10,14]){
  s.units[0]=actor(i);duelCast.load(s,s.units[0]);
  ringStage.prepareAssist(s,'finish');await tick();
  for(const unit of [...s.units,...s.allies])assert.ok(duelCast.ready(unit),unit.hero.name);
 }
 const seats=[1,2,4,8,9,10,11,12,13,14,15,16].map(i=>actor(i));
 for(const a of seats)duelCast.load({units:[a,{back:0}]},a);
 await tick();
 for(const unit of seats)assert.ok(duelCast.ready(unit),unit.hero.name);
});

test('Cartoon actors retain their four named skills and ultimate without initializing WebGL',()=>{
 const {duelCast,ringStage,S,state}=renderer();
 S.rules.heroStyle='cartoon';
 const a=actor(12),s={units:[a,actor(8)]};
 duelCast.load(s,a);
 assert.ok(!a.handDrawn&&!a.realRig);
 for(let i=0;i<5;i++){
  const m={ult:i===4,skill:i};ringStage.start(s,0,m);
  assert.equal(m.spec.name,skills.nova12.skills[i].name);
 }
 assert.equal(state.glRequests,0);
});
