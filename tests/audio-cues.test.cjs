'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=fs.readFileSync(path.join(__dirname,'../src/soundtrack.js'),'utf8');

function mixer(){
 const silent=()=>{},notes=[],groups=[],S={sound:true,music:false},document={hidden:false,addEventListener:silent};
 const audio={currentTime:1,state:'running',createOscillator(){
  const note={connect:silent,disconnect:silent,frequency:{
   setValueAtTime(f){note.startHz=f},exponentialRampToValueAtTime(f){note.endHz=f}
  },start(){notes.push(note)},stop(){}};
  return note;
 },createGain(){
  const gain={setValueAtTime:silent,linearRampToValueAtTime:silent,exponentialRampToValueAtTime:silent,
   setTargetAtTime(v){this.target=v}};
  return {gain,connect(bus){if(bus===effects)groups.push(gain)},disconnect:silent};
 }};
 const effects={};
 const cues=vm.runInNewContext(script+'\nac=audio;effectBus=effects;({play,playCue,read:()=>readingAloud=true})',
  {audio,effects,S,act:{},document,clamp:(n,lo,hi)=>Math.max(lo,Math.min(hi,n))});
 return {...cues,S,document,audio,notes,groups};
}
test('Miss feedback descends, combines simultaneous events and adds impact in hype mode',()=>{
 const m=mixer();m.play('wrong');
 const regular=m.notes.length;
 assert.ok(regular>0&&m.notes[0].startHz>m.notes[0].endHz);
 m.play('wrong');assert.equal(m.groups.length,1);
 m.S.hype=true;m.audio.currentTime+=.25;m.play('wrong');
 assert.ok(m.notes.length>regular*2);assert.equal(m.groups[0].target,0);
});
test('Menu cues respect mute, hidden pages and reading aloud, with quieter miss feedback during speech',()=>{
 const m=mixer();
 m.S.sound=false;m.play('wrong');m.playCue('mode');
 m.S.sound=true;m.document.hidden=true;m.play('wrong');m.playCue('hero');
 m.document.hidden=false;m.read();m.playCue('lock');assert.equal(m.notes.length,0);
 m.play('wrong');assert.ok(m.groups[0].value>0&&m.groups[0].value<1);
});
test('Hype toggles, rule switches and hero selection all schedule distinct cues',()=>{
 const m=mixer(),fingerprints=new Set();
 for(const cue of ['hypeOn','hypeOff','mode','switch','hero','page','random','lock','release']){
  const start=m.notes.length;m.playCue(cue,1);
  assert.ok(m.notes.length>start,cue);
  const signature=m.notes.slice(start).map(n=>n.startHz).join('/');
  assert.ok(!fingerprints.has(signature),cue);fingerprints.add(signature);
 }
});

test('Announcements duck effects and music independently, then release both without changing preferences',()=>{
 const silent=()=>{},state={speaking:false},S={music:true,sound:true};
 const targets={};
 const testBus=key=>({gain:{setTargetAtTime(v){targets[key]=v}}});
 const document={addEventListener:silent,getElementById:silent,body:{classList:{toggle:silent}}};
 const panel={act:{},screen:'arena',game:{state:'play'},document,S,rally:{speaking:()=>state.speaking},testBus};
 const mix=vm.runInNewContext(script+`
  ac={currentTime:0};heardGesture=true;
  musicTracks[0].pending=musicTracks[1].pending=true;
  musicBus=testBus('music');effectBus=testBus('fx');voiceBus=testBus('voice');
  reading=>{readingAloud=!!reading;syncMix()}`,panel);
 mix();const normal={...targets};assert.ok(normal.music>0&&normal.fx>0);assert.equal(normal.voice,0);
 state.speaking=true;mix();
 assert.equal(targets.voice,1);assert.ok(targets.music<normal.music&&targets.fx<normal.fx&&targets.fx>0);
 const during=targets.fx;
 mix(true);assert.ok(targets.fx<during);assert.equal(targets.voice,0);
 state.speaking=false;mix();assert.deepEqual(targets,normal);
 S.music=false;state.speaking=true;mix();assert.equal(targets.music,0);assert.equal(targets.voice,1);
 S.sound=false;mix();assert.deepEqual(targets,{music:0,voice:0,fx:0});
 S.music=true;S.sound=true;document.hidden=true;mix();assert.deepEqual(targets,{music:0,voice:0,fx:0});
});

test('Simultaneous correct answers merge identical notes without dropping a distinct pitch',()=>{
 const m=mixer();
 for(let i=0;i<12;i++)m.play(i?'blue':'red');
 assert.equal(m.notes.length,4);
 m.audio.currentTime+=.1;m.play('red');assert.equal(m.notes.length,6);
});

test('A classroom burst shares one sound per chord without suppressing the next cast',()=>{
 const silent=()=>{},fx=fs.readFileSync(path.join(__dirname,'../src/fx.js'),'utf8');
 const audio=fx.slice(0,fx.indexOf('// One canvas'));
 const groups=[],sources=[];
 const ac={currentTime:0,
  createGain:()=>({gain:{setTargetAtTime(v){this.value=v}},connect(bus){if(bus===effects)groups.push(this)}}),
  createBufferSource:()=>({connect:silent,start(){sources.push(this.buffer)}}),
  createBiquadFilter:()=>({connect:silent,frequency:{}})};
 const effects={},document={hidden:false},S={sound:true};
 const cast=vm.runInNewContext(audio+`
  for(let i=0;i<4;i++)toneBank.set(i,'tone'+i);
  noiseSamples.push(...Array(12).fill('noise'));preparingNoise=true;specialAudio`,
  {ac,effectBus:effects,document,S,unlock:silent});
 for(let i=0;i<12;i++)cast(i%6);
 assert.equal(groups.length,1);assert.equal(sources.length,8);
 assert.equal(new Set(sources).size,5);assert.ok(groups[0].gain.value<.48);
 ac.currentTime+=.1;cast(0);assert.equal(groups.length,2);assert.equal(groups[1].gain.value,.48);
 document.hidden=true;cast(1);document.hidden=false;S.sound=false;cast(2);assert.equal(sources.length,10);
});
