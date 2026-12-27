// Exercise the real Web Audio pipeline. Match decoded buffers to local clips,
// observe starts, pauses and mix levels without replacing the audio engine.
'use strict';
const launchBrowser=require('./silk-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),src=path.join(root,'src');
const mp3=f=>fs.readFileSync(path.join(src,f+'.mp3'));
const mandarin=require('../src/ring/voices/mandarin.json');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const mark={theme:mp3('skyward'),word:Buffer.from(require('../src/clips.json')[0],'base64'),
 waltz:mp3('silk/audio/waltz'),round:mp3('silk/audio/round'),
 enThree:mp3('silk/audio/three'),enTwo:mp3('silk/audio/two'),enOne:mp3('silk/audio/one'),enGo:mp3('silk/audio/go'),
 zhThree:Buffer.from(mandarin.三,'base64'),zhTwo:Buffer.from(mandarin.二,'base64'),zhOne:Buffer.from(mandarin.一,'base64'),zhGo:Buffer.from(mandarin.开战,'base64'),
 en3:mp3('silk/audio/perfect'),enWin:mp3('silk/audio/bravo'),zh3:Buffer.from(mandarin.完美连击,'base64'),zhWin:Buffer.from(mandarin.胜利,'base64')};
const ids=Object.fromEntries(Object.entries(mark).map(([k,v])=>[digest(v),k]));
const profile='starDuel.constellation.v1.local';
async function checkSound(browser,url,lang,issues,offline,fallback=''){
 const context=await launchBrowser.context(browser,{viewport:{width:1280,height:720},hasTouch:true,reducedMotion:'reduce',offline});
 const p=await context.newPage(),requests=[];
 p.setDefaultTimeout(16000);
 p.on('pageerror',e=>issues.push(e.message.slice(0,220)));
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,180))});
 p.on('request',q=>{if(/^https?:/.test(q.url())){
  if(offline||new URL(q.url()).origin!==new URL(url).origin)issues.push('Network request '+q.url().slice(0,85));
  if(q.url().includes('/sound-'))requests.push(new URL(q.url()).pathname.split('/').pop().slice(6).replace(/-[a-f0-9]+\.(mp3|bin)$/,''));
 }});
 await p.addInitScript(({profile,lang,ids,fallback})=>{
  const data={decks:[{id:'audio',name:'听力练习',tag:'英语',list:['exchange','circle','orange','foot','rain','mouse'].map((term,i)=>[term,'答案'+i,'错一','错二','错三','听音认词'])}],
   current:'audio',history:[],teams:[{name:'星',hero:'nova00',members:[]},{name:'云',hero:'nova03',members:[]}],
   music:true,sound:true,hype:true,announcer:lang,silkRules:{order:true,goal:3,kind:'duel',timer:45}};
  localStorage.setItem(profile,JSON.stringify(data));
  const state=window.testAudio={decoded:[],played:[],mix:[],stopped:[],failed:[]};
  if(fallback){
   // Keep the browser's real MP3 playback. Compare its blob bytes with the
   // original files and wait for the actual 'playing' event, not play().
   if(fallback==='missing'){
    for(const key of ['AudioContext','webkitAudioContext'])Object.defineProperty(window,key,{value:undefined,configurable:true});
   }else if(fallback==='decoder')BaseAudioContext.prototype.decodeAudioData=()=>Promise.reject(Error('Simulated unavailable decoder'));
   const urls=new Map(),players=new WeakSet();state.live=0;state.continued=[];
   const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
   URL.createObjectURL=function(blob){
    const url=create.call(this,blob);
    if(blob.type.startsWith('audio/')){
     const hash=blob.arrayBuffer().then(v=>crypto.subtle.digest('SHA-256',v)).then(bytes=>{
      const key=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
      const id=ids[key]||'other';state.decoded.push(id);return id;
     });
     urls.set(url,hash);state.live=urls.size;
    }
    return url;
   };
   URL.revokeObjectURL=function(url){urls.delete(url);state.live=urls.size;return revoke.call(this,url)};
   const proto=HTMLMediaElement.prototype,real=proto.play,volume=Object.getOwnPropertyDescriptor(proto,'volume');
   Object.defineProperty(proto,'volume',{...volume,set(v){if(this.loop)state.mix.push(v);volume.set.call(this,v)}});
   proto.play=function(){
    const job=urls.get(this.src);
    if(job&&!players.has(this)){
     players.add(this);
     // Seeking to the stored offset on Firefox can produce another
     // `playing` event without a pause or a second audio element. Count
     // playback sessions and keep these extra notifications visible.
     let playing=false;
     this.addEventListener('playing',()=>{
      const bucket=playing&&this.loop?'continued':'played';playing=true;
      job.then(id=>state[bucket].push(id));
     });
     this.addEventListener('pause',()=>{playing=false;job.then(id=>state.stopped.push(id))});
     this.addEventListener('error',()=>state.failed.push(this.error?.code));
    }
    return real.call(this);
   };
   return;
  }
  const buffers=new WeakMap(),proto=BaseAudioContext.prototype,real=proto.decodeAudioData;
  proto.decodeAudioData=async function(bytes,...args){
   const raw=bytes.slice(0);
   try{
    const ret=await real.call(this,bytes,...args);
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
    const token=Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('');
    const id=ids[token]||'other';buffers.set(ret,id);state.decoded.push(id);return ret;
   }catch(e){state.failed.push(e.message);throw e}
  };
  const src=AudioBufferSourceNode.prototype;
  for(const [fn,bucket] of [['start','played'],['stop','stopped']]){
   const use=src[fn];src[fn]=function(...args){
    const id=buffers.get(this.buffer);const result=use.apply(this,args);if(id)state[bucket].push(id);return result;
   };
  }
  const target=AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime=function(value,...rest){
   if([.455,.055,.14,0].includes(value)&&state.mix.length<600)state.mix.push(value);return target.call(this,value,...rest);
  };
 },{profile,lang,ids,fallback});
 const button=(a,i)=>p.locator(`[data-do="${a}"]`+(i!=null?`[data-v="${i}"]`:'')).first();
 const click=async(a,i)=>button(a,i).tap();
 const wait=async (fn,arg,ms=12000)=>{const h=await p.waitForFunction(fn,arg,{timeout:ms});await h.dispose()};
 const played=k=>wait(k=>window.testAudio.played.includes(k),k);
 const info=()=>p.evaluate(()=>window.testAudio);
 try{
  await p.goto(url);await button('enterGame').waitFor();await p.waitForTimeout(550);assert.deepEqual(requests,[]);
  await click('enterGame');await played('theme');await click('silkSetup');await played('waltz');await click('silkStart');
  await played('round');await button('silkSpeak',0).waitFor();
  if(lang!=='off')await played(lang+'Go');
  if(!fallback&&lang!=='off')await wait(l=>testAudio.decoded.includes(l+'3')&&testAudio.decoded.includes(l+'Win'),lang);
  assert.ok((await info()).mix.includes(.14));
  await click('silkSpeak',0);await played('word');
  await wait(()=>testAudio.mix.lastIndexOf(.14)>testAudio.mix.lastIndexOf(.055)&&testAudio.mix.includes(.055));
  await p.keyboard.press('m');await wait(()=>testAudio.stopped.includes('round'));
  const old=await info();await click('silkSpeak',0);await p.waitForTimeout(180);
  assert.equal((await info()).played.length,old.played.length);assert.equal(await button('music').getAttribute('aria-pressed'),'false');
  await p.keyboard.press('m');await wait(()=>testAudio.played.filter(k=>k==='round').length>=2);
  await click('music');await p.keyboard.press('m');await p.keyboard.press('m');
  assert.equal(await button('sound').getAttribute('aria-pressed'),'true');assert.equal(await button('music').getAttribute('aria-pressed'),'false');
  await click('music');await p.keyboard.press('Escape');await button('silkResume').waitFor();const time=await p.locator('#silkClock').innerText();
  await p.waitForTimeout(1280);assert.equal(await p.locator('#silkClock').innerText(),time);
  await click('silkResume');
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});
  await button('silkResume').waitFor();const frozen=await p.locator('#silkClock').innerText();
  await p.waitForTimeout(1200);assert.equal(await p.locator('#silkClock').innerText(),frozen);
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
  await click('silkResume');
  // Use the real playing state. A student's answer must not silence the
  // other lane, while finishing the spoken question must end its playback.
  await click('silkSpeak',0);
  await wait(()=>document.querySelector('#silkLane0 .silkRead.speaking'));
  const spoken=await p.evaluate(()=>{
   const lit=()=>!!document.querySelector('#silkLane0 .silkRead.speaking');
   const options=i=>[...document.querySelectorAll(`#silkLane${i} .silkOption`)];
   options(1).find(b=>b.textContent.includes('错一')).click();const own=lit();
   options(0).find(b=>b.textContent.includes('答案0')).click();return {own,after:lit()};
  });
  assert.deepEqual(spoken,{own:true,after:false});
  await wait(()=>testAudio.stopped.includes('word'));
  await p.locator('#silkLane0 .silkProgress').filter({hasText:'第 2 /'}).waitFor();
  for(let i=1;i<3;i++){
   await p.locator('#silkLane0 .silkOption').filter({hasText:'答案'+i}).tap();
   if(i<2)await p.locator('#silkLane0 .silkProgress').filter({hasText:`第 ${i+2} /`}).waitFor();
  }
  if(lang!=='off')await played(lang+'3');
  await p.locator('#silkLane0[data-phase=done]').waitFor();await click('silkPause');await click('silkEnd');await p.locator('.silkResult').waitFor();
  if(lang!=='off')await played(lang+'Win');
  await wait(()=>testAudio.played.filter(k=>k==='waltz').length===2);
  if(fallback)await wait(()=>testAudio.live===1);
  const samples=await info();
  assert.deepEqual(samples.failed,[]);assert.equal(samples.decoded.filter(x=>x==='theme').length,1);
  for(const k of ['round','waltz'])assert.equal(samples.decoded.filter(x=>x===k).length,fallback&&k==='waltz'?2:1);
  assert.deepEqual(samples.played.filter(x=>/^(zh|en)/.test(x)),lang==='off'?[]:['Three','Two','One','Go','3','Win'].map(s=>lang+s));
  assert.equal(samples.played.filter(x=>x==='word').length,2);
  await click('silkHall');await wait(()=>testAudio.played.filter(k=>k==='theme').length===2);
  if(!offline){const expected=['music-skyward','music-waltz','music-round','words',...lang==='off'?[]:[lang==='zh'?'mandarin':'calls']];assert.deepEqual([...requests].sort(),expected.sort())}
  return {lang,engine:fallback||'Web Audio',requests,played:samples.played,continued:samples.continued,decoded:samples.decoded,levels:[...new Set(samples.mix)],faults:samples.failed};
 }catch(e){console.error('Sound',lang,requests,await info().catch(()=>null),issues.slice(0,5));throw e}
 finally{await context.close()}
}
module.exports=checkSound;
// Some headless WebKit ports advertise MP3 support but only open a physical
// file. Test an actual local blob first and report this separately from the
// checks that require working audio. Never count silent play as MP3 playback.
async function canPlayEmbedded(probe){
 await probe.evaluate(raw=>{
  const button=document.createElement('button');button.textContent='Play';document.body.appendChild(button);
  const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(raw),c=>c.charCodeAt(0))],{type:'audio/mpeg'}));
  const sample=new Audio();sample.volume=.05;
  window.support=new Promise(resolve=>{
   const done=ok=>{sample.onplaying=sample.onerror=null;sample.pause();URL.revokeObjectURL(url);resolve(ok)};
   sample.onplaying=()=>done(true);sample.onerror=()=>done(false);
   button.onclick=()=>{sample.src=url;sample.play().catch(()=>done(false))};
   setTimeout(()=>done(false),4500);
  });
 },mark.en3.toString('base64'));
 await probe.locator('button').click();return probe.evaluate(()=>window.support);
}
async function silentLesson(browser,url,issues){
 const p=await launchBrowser.page(browser,{hasTouch:true,offline:true,reducedMotion:'reduce',viewport:{width:1280,height:720}});
 p.setDefaultTimeout(10000);
 const tap=a=>p.locator(`[data-do="${a}"]`).first().tap();
 p.on('pageerror',e=>issues.push(e.message.slice(0,220)));
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,180))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url().slice(0,100))});
 try{
  await p.addInitScript(profile=>localStorage.setItem(profile,JSON.stringify({
   teams:[{name:'一队',hero:'nova00',members:[]},{name:'二队',hero:'nova03',members:[]}],
   decks:[{id:'voice',name:'内嵌播放测试',tag:'英语',list:[['exchange','交换','苹果'],['orange','橙子','苹果']]}],
   current:'voice',music:true,sound:true,hype:true,announcer:'zh',silkRules:{order:true,goal:1,timer:45}
  })),profile);
  await p.goto(url);await tap('enterGame');await tap('silkSetup');
  await p.locator('[data-do=music][aria-pressed=false]').waitFor();
  await tap('silkStart');await tap('silkSpeak');await p.waitForTimeout(420);
  await p.keyboard.press('m');await p.locator('[data-do=sound][aria-pressed=false]').waitFor();
  await p.keyboard.press('Escape');await tap('silkResume');
  await p.locator('#silkLane0 .silkOption').filter({hasText:'交换'}).tap();
  await p.locator('#silkLane1 .silkOption').filter({hasText:'橙子'}).tap();
  await p.locator('.silkResult').waitFor();
  assert.deepEqual(await p.locator('.silkStat strong').allInnerTexts(),['10 分','10 分']);
  console.log('PASS silent lesson, disabled music switch, mute, pause, correct answers, tie and automatic result');
 }finally{await p.context().close()}
}
if(require.main===module){
 const [input='dist/index.html',channel='chrome',groups]=process.argv.slice(2);
 (async()=>{
  const b=await launchBrowser(channel);const issues=[];
  try{
   const probe=await b.newPage();
   const supportsMixer=await probe.evaluate(()=>typeof BaseAudioContext==='function'&&typeof AudioContext==='function');
   const supportsMedia=supportsMixer||await canPlayEmbedded(probe);await probe.context().close();
   const chosen=groups||(supportsMixer?'standard,missing,decoder':supportsMedia?'native':'silent');
   console.log(channel,'Web Audio available:',supportsMixer,'tests:',chosen);
   if(chosen==='silent'){
    console.log('UNAVAILABLE Web Audio and MP3 blobs. Playback not verified.');
    await silentLesson(b,pathToFileURL(path.resolve(input)).href,issues);assert.deepEqual(issues,[]);return;
   }
   for(const group of chosen.split(','))for(const lang of ['en','zh','off']){
    console.log('Offline voice',await checkSound(b,pathToFileURL(path.resolve(input)).href,lang,issues,true,group==='standard'?'':group));
   }
   assert.deepEqual(issues,[]);
  }
  finally{await b.close()}
 })().catch(e=>{console.error(e.stack.slice(0,550));process.exitCode=1});
}
