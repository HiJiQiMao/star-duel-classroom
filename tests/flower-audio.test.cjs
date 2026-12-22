'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=fs.readFileSync(path.join(__dirname,'../src/flower-audio.js'),'utf8');

function fixture(){
 const buffers=[],played=[],idle=()=>{};
 const ac={sampleRate:44100,state:'running',currentTime:2,
  createBuffer(channels,length,rate){
   const data=new Float32Array(length);
   buffers.push(data);return {getChannelData:()=>data};
  },
  createBufferSource(){
   return {connect:idle,disconnect:idle,playbackRate:{},start(at){this.at=at;played.push(this)},stop(at){this.end=at}};
  },
  createGain(){return {connect:idle,disconnect:idle,gain:{setTargetAtTime:idle}}}
 };
 const env={ac,effectBus:{},S:{sound:true},document:{hidden:false},readingAloud:false,$:idle,lowFX:()=>true};
 const audio=vm.runInNewContext(script+'\nflowerAudio',env);
 const g={state:'play',phase:'answer',elapsed:0,limit:15000,bomb:{beatAt:0,beats:0}};
 return {env,g,audio,buffers,played,beat:time=>{g.elapsed=time;env.flowerBeat(g)}};
}

test('Drums run on the quiz clock, accelerate in stages, and leave space for the last strike',()=>{
 const {g,beat,played}=fixture();
 for(const [t,period] of [[0,620],[5400,435],[9200,325],[12500,245]]){
  const n=played.length;beat(t);beat(t+1);
  assert.equal(g.bomb.beatAt,t+period);assert.equal(played.length,n+1);
 }
 beat(14990);assert.equal(g.bomb.beatAt,g.limit);assert.equal(played.length,4);
 beat(g.limit);assert.equal(played.length,4);
});

test('Handoffs, paused clocks and feedback never strike. Muted, background and reading views stay silent',()=>{
 const {env,g,beat,played}=fixture();
 for(const state of ['paused','closing','count']){g.state=state;beat(0)}
 g.state='play';
 for(const phase of ['handoff','wait']){g.phase=phase;beat(0)}
 assert.equal(g.bomb.beats,0);g.phase='answer';
 env.S.sound=false;beat(0);env.S.sound=true;
 env.document.hidden=true;beat(620);env.document.hidden=false;
 env.readingAloud=true;beat(1240);env.readingAloud=false;
 env.ac.state='suspended';beat(1860);env.ac.state='running';
 assert.equal(played.length,0);beat(2480);assert.equal(played.length,1);
});

test('Drum and flower cues reuse three finite, tapered waveforms. Stop cancels delayed notes as well',()=>{
 const {audio,buffers,played,beat}=fixture();
 for(let i=0;i<6;i++)beat(620*i);
 audio.chime();audio.chime(true);
 assert.equal(buffers.length,3);assert.equal(played.length,13);
 for(const data of buffers){
  assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
  assert.ok(data.some(x=>Math.abs(x)>.7));assert.ok(Math.abs(data[data.length-1])<.001);
 }
 assert.ok(played.at(-1).at>2.2);
 played[0].onended();audio.stop();
 assert.equal(played[0].end,undefined);assert.ok(played.slice(1).every(n=>n.end===2.016));
});
