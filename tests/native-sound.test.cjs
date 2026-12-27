'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../src/resources.js'),'utf8').split('function mediaData(')[0];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function audioFixture(){
 const calls=[],failures=[],attempts=[];
 let release;
 const soundSlice=()=>new Promise(resolve=>{release=()=>resolve(new Blob(['sample']))});
 const URL={createObjectURL(blob){assert.ok(blob.size>0);calls.push('create');return 'blob:sample'},
  revokeObjectURL(url){assert.equal(url,'blob:sample');calls.push('revoke')}};
 const media={pause(){calls.push('pause')},removeAttribute(k){calls.push('remove '+k)},load(){calls.push('load')},
  play(){calls.push('play');return new Promise((resolve,reject)=>attempts.push({resolve,reject}))}};
 const native=vm.runInNewContext(source+'\nnativeSound',{Audio:function(){return media},URL,Blob,soundSlice,atob,queueMicrotask});
 return {media,attempts,calls,failures,release:()=>release(),start:(data='c2FtcGxl')=>native(data,{
  level:.14,loop:true,offset:7,start:()=>calls.push('start'),end:()=>calls.push('end'),fail:e=>failures.push(e)
 })};
}
test('Stopping before an MP3 finishes loading never allocates a URL or plays stale audio',async()=>{
 const f=audioFixture(),audio=f.start('sound-sample');audio.stop();audio.stop();f.release();await tick();
 assert.deepEqual(f.calls,['pause','remove src','load']);assert.deepEqual(f.failures,[]);
});
test('Paused native audio resumes once at its saved position, ignoring errors from the previous play attempt',async()=>{
 const f=audioFixture(),audio=f.start('sound-sample');
 audio.mix(false,.055);f.release();await tick();assert.deepEqual(f.calls,['pause','create']);
 assert.equal(audio.position,7);assert.equal(f.media.loop,true);
 audio.mix(true,.14);audio.mix(true,.055);assert.equal(f.media.volume,.055);
 audio.mix(false,.055);audio.mix(true,.14);assert.equal(f.attempts.length,2);
 f.attempts[1].resolve();f.media.onplaying();f.attempts[0].reject(Error('old'));await tick();
 assert.deepEqual(f.failures,[]);assert.equal(f.calls.at(-1),'start');
 f.media.onended();audio.stop();assert.equal(f.calls.at(-1),'end');
 assert.equal(f.calls.filter(v=>v==='revoke').length,1);
});
test('A rejected active MP3 triggers fallback once and releases its URL even with a broken player',async()=>{
 const f=audioFixture(),audio=f.start(),error=new DOMException('playback aborted','AbortError');
 f.media.pause=()=>{throw Error('device removed')};f.media.load=()=>{throw Error('no decoder')};
 f.attempts[0].reject(error);await tick();audio.stop();audio.mix(true,.5);
 assert.deepEqual(f.failures,[error]);assert.deepEqual(f.calls,['create','play','remove src','revoke']);
 assert.equal(f.media.onended,null);assert.equal(f.media.onerror,null);assert.equal(f.media.onplaying,null);
});
test('An error event and a late playback rejection cannot fire the fallback twice',async()=>{
 const f=audioFixture(),audio=f.start();f.media.error=Error('decode');f.media.onerror();
 f.attempts[0].reject(Error('late'));await tick();audio.stop();
 assert.deepEqual(f.failures,[f.media.error]);assert.equal(f.calls.filter(n=>n==='revoke').length,1);
});
