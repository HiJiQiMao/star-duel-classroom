'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.resolve(__dirname,'../src/'+name+'.js'),'utf8');
const source=read('storm-worker'),stage=read('cinema');
function renderFixture({blocked=false,transfer=true,context=true}={}){
 const calls=[],jobs=new Set(),workers=[],surfaces=[],urls=[];
 const root={dataset:{engine:'three'},insertBefore(el){el.parentElement=this}};
 class Plane{
  constructor(){this.dataset={};surfaces.push(this)}
  getContext(name){calls.push(name);return context?{getExtension:()=>null}:null}
  addEventListener(key,cb){this[key]=cb}
  replaceWith(other){other.parentElement=this.parentElement;this.remove()}
  remove(){this.parentElement=null}
 }
 if(transfer)Plane.prototype.transferControlToOffscreen=function(){return {offscreen:true}};
 class Worker{
  constructor(){if(blocked)throw Error('unsupported');this.messages=[];workers.push(this)}
  postMessage(data){this.messages.push(structuredClone(data))}
  terminate(){this.stopped=true}
  respond(data){this.onmessage({data})}
 }
 const env={document:{createElement:()=>new Plane()},window:{HTMLCanvasElement:Plane,Worker,OffscreenCanvas:true,WebGL2RenderingContext:true},
  Worker,URL:{createObjectURL:obj=>{urls.push(obj);return 'blob:1'},revokeObjectURL:url=>{
   assert.equal(url,'blob:1');assert.equal(urls.length,1);urls.pop();
  }},Blob,
  idxList:n=>Array.from({length:n},(_,i)=>i),lowFX:()=>false,setTimeout:cb=>{jobs.add(cb);return cb},clearTimeout:cb=>jobs.delete(cb),
  loadStorm:()=>()=>({prepare(){calls.push('compile')},draw(){calls.push('draw')},resize(...size){calls.push(size)},dispose(){calls.push('dispose')}})};
 const cinema=vm.runInNewContext(source+'\n'+stage+'\ncinema',env);
 return {mount:()=>cinema.hardwareFor({root,canvas:{}}),cinema,workers,calls,surfaces,jobs,root,urls,advance:()=>[...jobs].forEach(f=>{jobs.delete(f);f()})};
}
const layer={x:7,y:9,power:1,radius:3,burst:.2,drive:.4,k:{color:'#123456',light:'#ffeeee',id:'unused'},name:'No roster data',actor:()=>{}};
test('Storm draws the newest positions without blocking play or sending personal information to the renderer',()=>{
 const f=renderFixture(),v=f.mount(),w=f.workers[0];v.el.hidden=false;
 assert.equal(f.urls.length,1);assert.equal(f.jobs.size,1);
 v.api.resize(400,220,1.5);v.api.resize(800,440,1.5);
 for(let i=0;i<12;i++)v.api.draw([layer,layer],i,800,440);
 assert.equal(w.messages.length,1);assert.deepEqual(f.calls,[]);
 w.respond('ready');assert.equal(f.urls.length,0);assert.equal(f.jobs.size,0);assert.equal(v.el.dataset.renderer,'worker');
 assert.deepEqual(w.messages[1],{size:[800,440,1.5]});
 const [actors,t]=w.messages[2].frame;assert.equal(t,11);assert.equal(actors.length,2);
 assert.deepEqual(actors[0],{x:7,y:9,power:1,radius:3,burst:.2,drive:.4,k:{color:'#123456',light:'#ffeeee'}});
 for(let i=12;i<100;i++)v.api.draw([layer,layer],i,800,440);
 assert.equal(w.messages.length,3);w.respond('shown');assert.equal(w.messages[3].frame[1],99);
 v.api.resize(800,440,1.5);v.api.draw([layer,layer],100,800,440);
 f.cinema.detach();w.respond('shown');assert.equal(w.messages.length,4);
 assert.equal(f.mount(),v);assert.equal(f.jobs.size,0);f.cinema.detach();f.advance();assert.ok(w.stopped);
 w.respond('fallback');assert.deepEqual(f.calls,[]);
});
test('A particle worker that closes during startup releases its pending script exactly once',()=>{
 for(const stop of ['dispose','onerror','onmessageerror']){
  const f=renderFixture(),v=f.mount(),w=f.workers[0],api=v.api;
  assert.equal(f.urls.length,1);
  if(stop==='dispose')api.dispose();else w[stop]({preventDefault(){}});
  assert.ok(w.stopped);assert.equal(f.urls.length,0);assert.equal(f.jobs.size,0);
  w.respond('ready');api.dispose();assert.equal(f.urls.length,0);
 }
});
test('Blocked workers, missing canvas transfer and renderer errors use the same main-thread renderer',()=>{
 for(const spec of [{blocked:true},{transfer:false},{}, {timeout:true}]){
  const f=renderFixture(spec),v=f.mount();v.el.hidden=false;
  v.api.resize(1024,600,2);v.api.draw([layer,layer],1,1024,600);
  const w=f.workers[0];if(w){if(spec.timeout)f.advance();else w.respond('fallback');assert.ok(w.stopped)}
  assert.equal(v.el.dataset.renderer,'main');assert.equal(v.el.hidden,false);assert.equal(v.el.parentElement,f.root);
  assert.deepEqual(f.calls,['webgl2','compile',[1024,600,2],'draw']);assert.equal(f.mount(),v);
  assert.equal(f.jobs.size,0);assert.equal(f.urls.length,0);f.cinema.detach();f.advance();assert.equal(f.calls.at(-1),'dispose');
 }
});
test('A lost context releases the overlay and leaves the existing 2D scene available',()=>{
 const f=renderFixture({context:false}),v=f.mount();const w=f.workers[0];w.respond('fallback');
 assert.ok(w.stopped);assert.ok(!v.el.parentElement);assert.equal(f.root.dataset.engine,'canvas');assert.equal(f.mount(),undefined);
 const g=renderFixture({transfer:false}),u=g.mount();u.el.webglcontextlost();assert.equal(g.root.dataset.engine,'canvas');assert.equal(g.mount(),undefined);
});
test('The particle thread uses the original shader API, propagates context loss and stops on failure',()=>{
 const events=[],self={postMessage:msg=>events.push(msg)},gl={},canvas={getContext:key=>key==='webgl2'?gl:null,addEventListener(key,cb){this[key]=cb}};
 vm.runInNewContext(source+'\nstormThread()',{self,loadStorm:()=>(el,ctx)=>{
  assert.equal(el,canvas);assert.equal(ctx,gl);return {prepare(){events.push('prepare')},resize(...args){events.push(args)},draw(...args){events.push(args[1])}};
 }});
 const send=data=>self.onmessage({data});send({canvas,options:{}});send({size:[300,200,2]});send({frame:[[],17]});
 canvas.webglcontextlost();send({frame:[[],19]});assert.deepEqual(events,['prepare','ready',[300,200,2],17,'shown','fallback']);
});
