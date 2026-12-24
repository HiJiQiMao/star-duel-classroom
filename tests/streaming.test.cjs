'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const project=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(project,file),'utf8');
const noop=()=>{};

test('The offline cover and audio precede the engine and the heavy atlases follow it exactly once',()=>{
 const html=read(process.env.STAR_DUEL_PREVIEW==='1'?'dist/index.html':'index.html');
 const at=['<script id="pack" type="application/json">','<template id="lobbyMedia">','<script id="engine">','<template id="battleMedia">','<script id="sheet" type="text/plain">'].map(t=>html.indexOf(t));
 assert.ok(at.every((x,i)=>x>0&&(!i||x>at[i-1])));
 const ids=new Set();
 for(const m of html.matchAll(/<i id="art-([a-z0-9-]+)">/g)){
  assert.ok(!ids.has(m[1]),m[1]);ids.add(m[1]);
  assert.equal(m.index<at[2],/^(portrait-|music-|calls-|mandarin-)/.test(m[1]),m[1]);
 }
 for(const k of ['portrait-0','portrait-30','real-0','duel','music-ignite','terrace'])assert.ok(ids.has(k),k);
});

test('Exporting a lesson rebuilds the clean shell with both banks, without copying a live DOM or Blob URL',()=>{
 const document={body:{dataset:{}},head:{outerHTML:`<head>connect-src 'self'</head>`},getElementById:id=>({outerHTML:'<'+id+'>'})};
 const source=read('src/startup-screen.js');
 const format=vm.runInNewContext(source.slice(0,source.indexOf('async function startWithPassword'))+'\ncourseHTML',{document,window:{},shell:'<main>new</main>'});
 const output=format('{"current":"unit"}').join('');
 assert.ok(output.includes("connect-src 'none'"));
 assert.match(output,/<main>new<\/main>\s*<script id="pack" type="application\/json">\{"current":"unit"\}<\/script>\s*<lobbyMedia>\s*<engine>\s*<battleMedia>\s*<sheet>/);
 assert.equal((output.match(/<engine>/g)||[]).length,1);
});

test('Deferred portrait setup shares object URLs and skips already loaded and unknown portraits',()=>{
 const rules=[],blobs=[],idle=[];
 const list=Object.fromEntries(['sky','a','b','c','d','e','f'].map((key,i)=>[key,'data:image/webp;base64,'+Buffer.from([i]).toString('base64')]));
 const projectCode=read('src/resources.js').replace('@ARTWORK@',JSON.stringify(list));
 const api=vm.runInNewContext(projectCode+'\n({installArtwork,finishArtwork,artURLs})',{
  URL:{createObjectURL:blob=>{blobs.push(blob);return 'blob:hero-'+blobs.length}},Blob,atob,
  document:{styleSheets:[{cssRules:rules,insertRule:rule=>rules.push(rule)}]},window:{requestIdleCallback:fn=>idle.push(fn)}
 });
 api.installArtwork(['sky','a','a','missing']);assert.equal(rules.length,2);
 api.finishArtwork();assert.equal(idle.length,1);idle.shift()();assert.equal(rules.length,5);
 const first=api.artURLs.get('a');api.installArtwork();idle.shift()();
 assert.equal(idle.length,0);assert.equal(rules.length,7);assert.equal(blobs.length,7);
 assert.equal(api.artURLs.get('a'),first);assert.equal(api.artURLs.has('missing'),false);
});

test('An arena is created only once after the countdown becomes visible, even on immediate skip or cancellation',()=>{
 let id=0,visits=0,releases=0;
 const frames=new Map();
 const raf=fn=>{frames.set(++id,fn);return id};
 const draw=()=>{const work=[...frames.values()];frames.clear();for(const fn of work)fn(60)};
 const canvas={clientWidth:800,clientHeight:350,parentNode:{classList:{add:noop,remove:noop}},getContext:()=>({save:noop,restore:noop,setTransform:noop})};
 const env={ctx:null,act:{},window:{},document:{addEventListener:noop},devicePixelRatio:1,
  screen:'arena',game:{state:'count'},requestAnimationFrame:raf,cancelAnimationFrame:id=>frames.delete(id),clearTimeout:noop,
  $:sel=>sel.startsWith('#dojo')?canvas:null,$$:()=>[],lowFX:()=>false,actors:{design:()=>({k:{}})},
  S:{rules:{stageStyle:'ring'}},cinema:{sound:noop},highlights:{clash:noop},
  ringStage:{enter:s=>{visits++;s.root=canvas.parentNode},cancelDraft:noop,paint:noop,size:noop,leave:()=>{releases++}}
 };
 const t=vm.runInNewContext(read('src/theatre.js')+'\ntheatre',env);
 t.planIntro([{},{}]);draw();assert.equal(visits,0);t.clear();draw();assert.equal(visits,0);
 t.planIntro([{},{}]);t.prepareIntro();assert.equal(visits,1);draw();draw();assert.equal(frames.size,0);
 t.prepareIntro();assert.equal(visits,1);t.clear();assert.equal(releases,1);
 t.planIntro([{},{}]);draw();draw();assert.equal(visits,2);draw();assert.equal(frames.size,0);
 t.clear();assert.equal(releases,2);
});

test('Large stage images preserve original PNG and WebP bytes, releasing each temporary URL on success or failure',async()=>{
 const urls=new Map(),active=new Map();let serial=0;
 const URL={createObjectURL:blob=>{const url='blob:asset'+(++serial);urls.set(url,blob);return url},revokeObjectURL:id=>urls.delete(id)};
 const data=Buffer.alloc(525000,233),original=data.toString('base64');
 const picture={addEventListener:(event,f)=>active.set(event,f),removeEventListener:event=>active.delete(event)};
 const code=read('src/resources.js').replace('@ARTWORK@','{}')+'\nsetStageImage';
 const load=vm.runInNewContext(code,{Blob,URL,Uint8Array:{fromBase64:s=>new Uint8Array(Buffer.from(s,'base64'))}});
 for(const [type,event] of [['png','load'],['webp','error']]){
  const text='data:image/'+type+';base64,'+original;
  load(picture,text);assert.equal(picture.decoding,'async');
  const blob=urls.get(picture.src);assert.equal(blob.type,'image/'+type);
  assert.ok(Buffer.from(await blob.arrayBuffer()).equals(data));
  active.get(event)();assert.equal(urls.size,0);assert.equal(active.size,0);
  const compatible=vm.runInNewContext(code,{Blob,URL,Uint8Array:{}});
  compatible(picture,text);assert.equal(picture.src,text);assert.equal(urls.size,0);
 }
 load(picture,'data:image/webp;base64,AA==');assert.equal(picture.src,'data:image/webp;base64,AA==');assert.equal(serial,2);
});

test('Countdown boards are only prepared for this match, then released together without advancing the AI',()=>{
 const text=read('src/battle.js'),source=text.slice(text.indexOf('function prepareBoards('),text.indexOf('function stepIn('));
 const frames=[],idle=[],events=[];
 const boards=[0,1].map(()=>({inert:false,classList:new Set(),setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}}));
 for(const b of boards)b.classList.remove=b.classList.delete;
 const ctx={window:{requestIdleCallback:true},document:{hidden:false},requestAnimationFrame:f=>frames.push(f),requestIdleCallback:f=>idle.push(f),
  $:id=>boards[Number(id.slice(-1))],showBatch:()=>events.push('layout'),scheduleSoloAI:()=>events.push('AI'),warmProblem:()=>events.push('picture')};
 const api=vm.runInNewContext(source+'\n({prepareBoards,revealBoards})',ctx);
 const g=ctx.game={state:'count',mode:'solo',sides:boards.map((_,i)=>({i,questions:[{},i?{}:{pic:'图.png'}]}))};
 api.prepareBoards(g);frames.shift()();ctx.game={...g};idle.shift()();assert.deepEqual(events,[]);
 ctx.game=g;api.prepareBoards(g);frames.shift()();g.state='play';idle.shift()();assert.deepEqual(events,[]);
 g.state='count';api.prepareBoards(g);frames.shift()();idle.shift()();
 assert(boards.every(b=>b.inert&&b['aria-hidden']==='true'&&b.classList.has('waitingForStart')));assert.deepEqual(events,['layout']);
 g.state='play';api.revealBoards(g);assert.deepEqual(events,['layout','picture','AI']);
 assert(boards.every(b=>!b.inert&&!b['aria-hidden']&&!b.classList.size));assert.equal(g.openingBoards,undefined);
 for(const mode of ['pairs','grid','rush','bomb','chaos','boss'])api.prepareBoards({...g,mode});
 assert.equal(frames.length,0);ctx.window.requestIdleCallback=null;api.prepareBoards(g);api.revealBoards(g);
 assert.equal(frames.length,0);assert.deepEqual(events,['layout','picture','AI','layout']);
});
