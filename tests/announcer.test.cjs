'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
const pack=JSON.parse(read('ring/voices/mandarin.json'));
const noop=()=>{};
function player(){
 const tasks=new Map(),started=[],decoded=[];
 let seq=0;
 const ctx={
  S:{sound:true,hype:true},game:{state:'playing'},wordPending:false,readingAloud:false,
  performance:{now:()=>100},act:{},window:{},document:{addEventListener:noop,getElementById:noop},
  syncMix:noop,unlock:noop,effectBus:{},base64Bytes:key=>({buffer:key}),
  ac:{
   decodeAudioData(k){decoded.push(k);return Promise.resolve(k)},
   createBufferSource:()=>({connect:noop,start(){started.push(this.buffer)},stop:noop}),
   createGain:()=>({connect:noop,gain:{setTargetAtTime:noop}})
  },
  setTimeout(fn){tasks.set(++seq,fn);return seq},clearTimeout(id){tasks.delete(id)}
 };
 const map=Object.fromEntries(Object.keys(pack).map(k=>[k,k]));
 const a=vm.runInNewContext(read('rally.js').replace('@CALLS@','{"16":"english"}')
  .replace('@MANDARIN@',JSON.stringify(map))+'\nrally',ctx);
 function flush(){
  for(const [id,fn] of [...tasks])if(tasks.delete(id))fn();
  return new Promise(resolve=>setImmediate(resolve));
 }
 return {a,started,decoded,ctx,flush};
}
test('Mandarin pack covers every ultimate and chaos skill',()=>{
 const heroes=Object.values(JSON.parse(read('skills.json')));
 const chaos=Array.from(read('fun.js').matchAll(/name: '([^']+)', tag: '/g),m=>m[1]);
 assert.ok(heroes.length>=30&&chaos.length>=16);
 for(const name of [...heroes.map(h=>h.skills[4].name),...chaos.slice(-16)])
  assert.ok(pack[name]?.length>2200,name);
});
test('One simultaneous announcement, no overlap with words and no stale decode after stop',async()=>{
 const {a,started,decoded,ctx,flush}=player();
 a.call(16,'天狐焚界');a.call(16,'七曜晶翼');a.call(16,'双重大招');a.call(2);
 await flush();
 assert.deepEqual(started,['双重大招']);assert.deepEqual(decoded,started);
 a.stop();a.call(16,'天狐焚界');flush();a.stop();await flush();
 ctx.wordPending=true;a.call(0);await flush();
 ctx.wordPending=false;ctx.game.state='paused';a.call(0);await flush();
 ctx.game.state='playing';ctx.S.sound=false;a.cue('抽取完成');await flush();
 ctx.S.sound=true;ctx.S.announcer='off';a.call(0);a.cue('抽取完成');await flush();
 assert.deepEqual(started,['双重大招']);
 ctx.S.announcer='en';a.call(16,'七曜晶翼');await flush();
 assert.equal(started.at(-1),'english');
});
test('Names stay local and unavailable or failed voices fall back to the generic line',async()=>{
 for(const localService of [true,false]){
  const {a,started,ctx,flush}=player();
  let spoken=0;
  ctx.window.speechSynthesis={getVoices:()=>[{localService,lang:'zh-CN'}],cancel:noop,speak(u){spoken++;u.onerror()}};
  ctx.SpeechSynthesisUtterance=class{};
  a.cue('请作答',7,'请演示同学作答');await flush();await flush();
  assert.equal(spoken,Number(localService));assert.deepEqual(started,['请作答']);
 }
});
test('The decoded announcement cache reuses recent lines and evicts older ones',async()=>{
 const {a,decoded,flush}=player();
 const keys=Object.keys(pack).slice(0,25);
 for(const key of [...keys,keys[24],keys[0]]){a.cue(key);await flush();a.stop()}
 assert.deepEqual(decoded,[...keys,keys[0]]);
});
