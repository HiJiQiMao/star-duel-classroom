'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
const pack=JSON.parse(read('ring/voices/mandarin.json'));
const noop=()=>{};
function player(){
 const tasks=new Map(),started=[],decoded=[],routes=[];
 let seq=0;
 const ctx={
  S:{sound:true,hype:true},game:{state:'playing'},wordPending:false,readingAloud:false,
  performance:{now:()=>100},act:{},window:{},document:{addEventListener:noop,getElementById:noop},
  syncMix:noop,unlock:noop,effectBus:{},voiceBus:{},decodeSound:(ac,key)=>ac.decodeAudioData(key),
  ac:{
   decodeAudioData(k){decoded.push(k);return Promise.resolve(k)},
   createBufferSource:()=>({connect:noop,start(){started.push(this.buffer)},stop:noop}),
   createGain:()=>({connect:bus=>routes.push(bus),gain:{setTargetAtTime:noop}})
  },
  setTimeout(fn){tasks.set(++seq,fn);return seq},clearTimeout(id){tasks.delete(id)}
 };
 const map=Object.fromEntries(Object.keys(pack).map(k=>[k,k]));
 const a=vm.runInNewContext(read('rally.js').replace('@CALLS@','{"0":"fight","16":"english"}')
  .replace('@MANDARIN@',JSON.stringify(map))+'\nrally',ctx);
 function flush(){
  for(const [id,fn] of [...tasks])if(tasks.delete(id))fn();
  return new Promise(resolve=>setImmediate(resolve));
 }
 return {a,started,decoded,ctx,flush,routes};
}
test('Mandarin pack covers every ultimate and chaos skill',()=>{
 const heroes=Object.values(JSON.parse(read('skills.json')));
 const chaos=Array.from(read('fun.js').matchAll(/name: '([^']+)', tag: '/g),m=>m[1]);
 assert.ok(heroes.length>=30&&chaos.length>=16);
 for(const name of [...heroes.map(h=>h.skills[4].name),...chaos.slice(-16)])
  assert.ok(pack[name]?.length>2200,name);
});
test('One simultaneous announcement, no overlap with words and no stale decode after stop',async()=>{
 const {a,started,decoded,ctx,flush,routes}=player();
 a.call(16,'天狐焚界');a.call(16,'七曜晶翼');a.call(16,'双重大招');a.call(2);
 await flush();
 assert.deepEqual(started,['双重大招']);assert.deepEqual(decoded,started);assert.deepEqual(routes,[ctx.voiceBus]);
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
test('English mode never routes Chinese skill text to the announcer',async()=>{
 const {a,ctx,flush}=player(),spoken=[];
 ctx.S.announcer='en';
 ctx.window.speechSynthesis={
  getVoices:()=>[{localService:true,lang:'zh-CN'},{localService:true,lang:'en-US'}],
  cancel:noop,
  speak(u){spoken.push({text:u.text,lang:u.voice?.lang});u.onend?.()}
 };
 ctx.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
 a.cue('护盾反击',4,'Shield Counter');await flush();
 assert.deepEqual(spoken,[{text:'Shield Counter',lang:'en-US'}]);
 a.stop();a.call(16,'Ultimate Blaze');await flush();
 assert.deepEqual(spoken.at(-1),{text:'Ultimate Blaze',lang:'en-US'});
 a.stop();a.cue('护盾反击',4,'护盾反击');await flush();
 assert.equal(spoken.length,2);
});
test('Awakening skills pass their configured English names to the announcer',()=>{
 const source=read('fun.js');
 const end=source.indexOf('function defaultChaosCfg');
 const rally={cue(...args){this.last=args}};
 const api=vm.runInNewContext(source.slice(source.indexOf('function speakSkill('),end)+'\n({speakSkill,chaosSkillEnglish,CHAOS_SKILLS})',{S:{hype:true,sound:true,announcer:'en'},rally});
 const skill=api.CHAOS_SKILLS.find(s=>s.id==='guide');
 api.speakSkill(skill.name,4,api.chaosSkillEnglish(skill));
 assert.deepEqual(api.chaosSkillEnglish(skill),'Precision Guidance');
 assert.deepEqual(rally.last,['精准制导',4,'Precision Guidance']);
});
test('The decoded announcement cache reuses recent lines and evicts older ones',async()=>{
 const {a,decoded,flush}=player();
 const keys=Object.keys(pack).slice(0,25);
 for(const key of [...keys,keys[24],keys[0]]){a.cue(key);await flush();a.stop()}
 assert.deepEqual(decoded,[...keys,keys[0]]);
});
test('Changing hype does not announce FIGHT twice or leave a delayed voice after turning off',async()=>{
 const {a,ctx,started,flush}=player();
 const cues=[];
 Object.assign(ctx,{$$:()=>[],playCue:id=>cues.push(id),save:noop,say:noop});
 ctx.document.body={classList:{toggle:noop}};
 ctx.S.hype=false;ctx.act.hype();await flush();
 assert.deepEqual(cues,['hypeOn']);assert.deepEqual(started,[]);
 a.call(0);await flush();assert.deepEqual(started,['开战']);
 a.call(16);ctx.act.hype();await flush();assert.equal(a.speaking(),false);
 assert.deepEqual(started,['开战']);assert.deepEqual(cues,['hypeOn','hypeOff']);
});
test('English FIGHT plays at the end of the opening draft, and only once',async()=>{
 const {a,started,ctx,flush}=player();
 ctx.S.announcer='en';
 a.call(0,'选取技能');await flush();assert.equal(started.length,0);
 a.call(0,'开始答题');await flush();assert.deepEqual(started,['fight']);
});
test('Turning hype off suppresses battle skill voices but leaves classroom announcements available',async()=>{
 const {a,started,ctx,flush}=player();
 const game=read('fun.js');
 const skill=vm.runInNewContext(game.slice(game.indexOf('function speakSkill('),game.indexOf('const CHAOS_SKILLS'))+'\nspeakSkill',{S:ctx.S,rally:a});
 ctx.S.hype=false;skill('精准制导');await flush();assert.equal(started.length,0);
 a.cue('抽取完成',7);await flush();assert.deepEqual(started,['抽取完成']);
 a.stop();ctx.S.hype=true;skill('精准制导');await flush();assert.equal(started.at(-1),'精准制导');
});
