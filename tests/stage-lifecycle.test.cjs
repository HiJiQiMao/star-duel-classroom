'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const noop=()=>{};

test('Shared rigs release the arena canvas after a normal draw or a render error',()=>{
 let target=null;
 const surface={canvas:{}};
 const workshopRig={
  isIdleReady:()=>true,setEnv:c=>{target=c},drawStance:()=>assert.equal(target,surface)
 };
 const renderer=vm.runInNewContext(read('real-cast').replace('@REALSHEETS@','{}')+'\nrealCast',{workshopRig});
 const draw=()=>renderer.paint(surface,{realRig:{kind:'idle'}},0,true,220,{});
 draw();
 assert.equal(target,null);
 workshopRig.drawStance=()=>{throw Error('lost canvas')};
 assert.throws(draw,/lost canvas/);
 assert.equal(target,null);
});

test('Ultimates share a centred camera, reset on swap and undo, and use the paused match clock',()=>{
 let render,now=200;
 const classes=new Set(),root={classList:{
  add:(...names)=>names.forEach(n=>classes.add(n)),
  remove:(...names)=>names.forEach(n=>classes.delete(n))
 }};
 const canvas={clientWidth:1200,clientHeight:500,parentNode:root,getContext:()=>({save:noop,restore:noop,setTransform:noop})};
 const env={
  screen:'arena',ctx:null,act:{},window:{},document:{addEventListener:noop},devicePixelRatio:1,
  performance:{now:()=>now},requestAnimationFrame:fn=>{render=fn;return 1},cancelAnimationFrame:noop,clearTimeout:noop,
  $:sel=>sel.startsWith('#dojo')?canvas:null,$$:()=>[],lowFX:()=>false,actors:{design:()=>({k:{}})},
  S:{rules:{stageStyle:'ring',pace:1}},game:{},cinema:{sound:noop},highlights:{clash:noop},
  ringStage:{enter:s=>{s.root=root},cancelDraft:noop,paint:noop,size:noop,start:noop,leave:noop,replace:noop}
 };
 const theatre=vm.runInNewContext(read('theatre')+'\ntheatre',env);
 theatre.mount([{},{}],true);
 theatre.strikeAt(0,true,now);
 assert.ok(classes.has('focus0'));
 theatre.strikeAt(1,true,now);
 assert.deepEqual([...classes],['ultimateFocus']);
 theatre.replace(0,{});
 assert.equal(classes.size,0);
 theatre.mount([{},{}]);
 theatre.strikeAt(1,true,now);
 now+=180;theatre.freeze(true);
 now+=4000;theatre.freeze(false);
 render(now);
 assert.ok(classes.has('focus1'));
 render(now+1000);
 assert.equal(classes.size,0);
 theatre.strikeAt(1,true,now+1500);
 theatre.rewind();
 assert.equal(classes.size,0);
 theatre.clear();
});

test('Multiplayer casts release independently and a pause clears all focus timers',()=>{
 const js=read('party'),pending=new Map();
 let id=0;
 const f=vm.runInNewContext(js.slice(js.indexOf('const seatFocus='),js.indexOf('function laneHit('))+
  '\n({partyUltimateFocus,clearPartyFocus,clearSeatFocus})',
  {lowFX:()=>false,setTimeout:fn=>{pending.set(++id,fn);return id},clearTimeout:key=>pending.delete(key)});
 const seat=()=>{const el={active:false,closest:()=>null,style:{setProperty:noop,removeProperty:noop},
  classList:{add(){el.active=true},remove(){el.active=false}}};return el};
 const a=seat(),b=seat(),cast=target=>f.partyUltimateFocus({closest:()=>target},{light:'#abc'});
 cast(a);cast(b);assert.equal(pending.size,2);
 pending.get(1)();assert.ok(!a.active&&b.active);
 cast(a);cast(b);assert.equal(pending.size,2);
 f.clearSeatFocus(a);assert.ok(!a.active&&b.active);
 f.clearPartyFocus();assert.ok(!b.active);assert.equal(pending.size,0);
});
