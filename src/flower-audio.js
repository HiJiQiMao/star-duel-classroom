// Short, original mono samples. Bake each stroke once, never decode media during a handoff.
const flowerAudio=(()=>{
 const samples=new Map(),playing=new Set();
 function sample(kind){
  if(samples.has(kind))return samples.get(kind);
  const bell=kind==='bell',rim=kind==='rim',rate=ac.sampleRate;
  const duration=bell ? .77 : rim ? .25 : .52;
  const buffer=ac.createBuffer(1,Math.ceil(rate*duration),rate),data=buffer.getChannelData(0);
  // A pitched membrane, its inharmonic modes, and the short wooden attack.
  // Keep some energy above 200 Hz for classroom displays with small speakers.
  const modes=bell?[[784,1,.17],[1569,.36,.14],[2135,.21,.055],[3233,.1,.05]]:
   rim?[[204,.55,.047],[348,.46,.036],[523,.25,.038],[916,.28,.021],[1572,.43,.012]]:
   [[104,1,.098],[171,.55,.065],[224,.33,.054],[279,.26,.057],[424,.18,.032],[680,.13,.018]];
  const dt=1/rate,turn=2*Math.PI;
  for(const [hz,amp,decay] of modes){
   let phase=0,env=amp;
   const release=Math.exp(-dt/decay),base=hz*turn*dt,settle=Math.exp(-dt/.017);
   let bend=base*(bell ? 0 : rim ? .14 : .38);
   for(let i=0;i<data.length;i++){
    phase+=base+bend;bend*=settle;
    data[i]+=Math.sin(phase)*env;env*=release;
   }
  }
  let peak=.01,noise=0,seed=63;
  for(let i=0;i<data.length;i++){
   const t=i*dt;
   if(!bell&&t<.065){
    seed=(1664525*seed+1013904223)>>>0;
    noise=.52*noise+.48*(seed/2147483648-1);
    data[i]+=noise*(rim ? 1.16 : .75)*Math.exp(-t/.009);
   }
   data[i]*=Math.min(1,t/.0015,(data.length-i)*dt/.022);
   peak=Math.max(peak,Math.abs(data[i]));
  }
  for(let i=0;i<data.length;i++)data[i]/=peak;
  samples.set(kind,buffer);return buffer;
 }
 function stop(){
  for(const note of playing){
   const now=ac.currentTime;
   note.v.gain.setTargetAtTime(0,now,.003);
   note.source.stop(now+.016);
  }
  playing.clear();
 }
 function cue(kind,volume,pitch=1,delay=0){
  if(!S.sound||document.hidden||!ac||!effectBus||readingAloud||ac.state!=='running')return;
  const source=ac.createBufferSource(),v=ac.createGain(),note={source,v};
  source.buffer=sample(kind);source.playbackRate.value=pitch;v.gain.value=volume;
  source.connect(v);v.connect(effectBus);playing.add(note);
  source.onended=()=>{source.disconnect();v.disconnect();playing.delete(note)};
  source.start(ac.currentTime+delay);
 }
 function chime(finish=false){
  cue('bell',.116,.75);cue('bell',.106,1,.095);cue('bell',.09,1.25,.185);
  if(finish)cue('bell',.13,1.5,.29);
 }
 return {stop,cue,chime};
})();
function flowerStrike(n,accent=false){
 const drum=$('.flowerIntro .festivalDrum')||$('.bombRun .festivalDrum');
 if(!lowFX()&&drum){
  move(drum.querySelector('.stick'+n%2),[{transform:'rotate(13deg)'},{transform:'rotate(-6deg)',offset:.52},{transform:'none'}],217);
  move(drum,[{transform:'scale(1.036,.963)'},{transform:'scale(.99,1.022)',offset:.46},{transform:'none'}],215);
 }
 if(accent||n%2===0)flowerAudio.cue('head',accent ? .39 : .255,n%4===2?1.1:1);
 else flowerAudio.cue('rim',.142,n%4===1?1:.93);
}
// Schedule against the same elapsed clock as answers. Drop missed beats after a long frame.
function flowerBeat(g){
 const b=g.bomb,left=g.limit-g.elapsed;
 if(g.state!=='play'||g.phase!=='answer'||left<=0||g.elapsed<b.beatAt)return;
 // Leave room for the final downbeat, even if the previous answer reset the rhythm.
 if(left<170){b.beatAt=g.limit;return}
 const step=left<=3000?245:left<=6000?325:left<=10000?435:620;
 flowerStrike(b.beats,left<=3000&&b.beats%4===0);b.beats++;
 b.beatAt=(g.elapsed-b.beatAt>step*.4?g.elapsed:b.beatAt)+step;
}
