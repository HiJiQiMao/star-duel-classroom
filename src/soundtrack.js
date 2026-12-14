// Two original scores. The first visit to each stage decodes its soundtrack once.
const skyward='@SKYWARD@';
const musicTracks=[skyward,'@IGNITE@'].map(data=>({data,buf:null,position:0,pending:false,error:false}));
const viewCombat=view=>view==='arena'||view==='dojo';
let ac,effectBus,musicBus,track,source,channel;
let startTime=0,readingAloud=false,heardGesture=false;
function audioButtons(){
 const note=`<svg class="ico" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="M8 17V6l12-3v11M8 9l12-3"/><g fill="currentColor"><ellipse cx="5.4" cy="17.8" rx="2.7" ry="2.15"/><ellipse cx="17.4" cy="14.7" rx="2.7" ry="2.15"/></g><path class="crossNote" d="M3 3l18 18" stroke-linecap="round"/></svg>`;
 const key=(a,title,glyph,on)=>btn(a,glyph+`<span>${title}</span>`,'toolbar-btn audioBtn '+a+'Switch','',`aria-pressed="${on}" title="${on?'关闭':'开启'}${title}" aria-label="${on?'关闭':'开启'}${title}"`);
 return key('music','背景音乐',note+'<i class="levels" aria-hidden="true"><b></b><b></b><b></b><b></b></i>',S.music)+key('sound','音效',icon(S.sound?'sound':'mute'),S.sound);
}
function paintAudioButtons(){
 const old=$('[data-do=music]');
 if(old){const target=old.parentElement,focus=document.activeElement?.dataset.do;
  target.querySelector('[data-do=sound]').remove();old.outerHTML=audioButtons();
  if(['sound','music'].includes(focus))target.querySelector(`[data-do="${focus}"]`).focus({preventScroll:true});
 }
}
// Construct the mixer once before the first animation. Resume and play only on a user gesture.
let mixerPrimed=false;
function prepareMixer(){
 if(!S.sound&&!S.music)return;
 try{
  createMixer();fillNoise();primeTones();
  if(ac?.state==='running'){mixerPrimed=true;ac.suspend().catch(()=>{})}
 }catch{}
}
function createMixer(){
 if(ac)return;
 const audio=new (window.AudioContext||window.webkitAudioContext)();
 const effects=audio.createGain(),music=audio.createGain();
 effects.gain.value=S.sound?.82:0;music.gain.value=0;
 const guard=audio.createDynamicsCompressor();
 guard.threshold.value=-11;guard.knee.value=10;guard.ratio.value=5;guard.attack.value=.003;guard.release.value=.14;
 effects.connect(guard);music.connect(guard);guard.connect(audio.destination);
 ac=audio;effectBus=effects;musicBus=music;ac.onstatechange=syncMix;
}
function unlock(){
 if(!S.sound&&!S.music)return;
 try{
  createMixer();
  if(mixerPrimed||ac.state!=='running'){mixerPrimed=false;ac.resume().catch(()=>{})}
 }catch{return}
}
function musicLevel(view,reading){
 return reading?.055:view==='arena'?.226:view==='result'?.29:.455;
}
function syncMix(){
 if(!ac||!musicBus)return;
 const now=ac.currentTime,hidden=document.hidden;
 const active=heardGesture&&S.music&&!hidden&&game?.state!=='paused';
 effectBus.gain.setTargetAtTime(S.sound&&!hidden?.82:0,now,.008);
 const requested=musicTracks[viewCombat(screen)?1:0];
 const next=requested.error?musicTracks[0]:requested;
 if(active&&!next.buf&&!next.pending&&!next.error){
  next.pending=true;
  ac.decodeAudioData(base64Bytes(next.data).buffer).then(buffer=>{
   next.buf=buffer;
  }).catch(()=>{
   next.error=true;
   if(next===musicTracks[0]&&S.music&&(!viewCombat(screen)||musicTracks[1].error)){
    S.music=false;paintAudioButtons();say('这台设备无法播放配乐，游戏可以继续');
   }
  }).finally(()=>{next.pending=false;syncMix()});
 }
 if(source&&(!active||(next.buf&&track!==next))){
  track.position=(track.position+Math.max(0,now-startTime))%track.buf.duration;
  const ending=source,tail=channel,fade=active?.19:.042;source=null;
  tail.gain.cancelScheduledValues(now);tail.gain.setTargetAtTime(0,now,fade*.23);
  ending.onended=()=>{ending.disconnect();tail.disconnect()};
  ending.stop(now+fade);
 }
 if(active&&next.buf&&!source){
  track=next;source=ac.createBufferSource();source.buffer=track.buf;source.loop=true;
  channel=ac.createGain();channel.gain.value=0;
  channel.gain.setTargetAtTime(track===musicTracks[1]?.78:1,now,.058);
  source.connect(channel);channel.connect(musicBus);source.start(now,track.position);startTime=now;
 }
 musicBus.gain.setTargetAtTime(active?musicLevel(screen,readingAloud||rally.speaking()):0,now,!active?.009:(readingAloud||rally.speaking())?.026:.15);
 document.body.classList.toggle('hasMusic',!!source&&ac.state==='running');
}
function beginAudio(){
 if(heardGesture&&ac?.state==='running')return;
 heardGesture=true;unlock();syncMix();
}
// Mobile browsers require a gesture. Start with the user's first tap or key, never on page load.
function listenForAudio(e){
 if(e.target?.closest?.('[data-do="music"],[data-do="sound"]'))return;
 if(e.type==='keydown'&&(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!['Enter','NumpadEnter','Space'].includes(e.code)))return;
 beginAudio();
}
document.addEventListener('pointerup',listenForAudio,true);
document.addEventListener('click',listenForAudio,true);
document.addEventListener('keydown',listenForAudio,true);
document.addEventListener('visibilitychange',syncMix);
function audioSetting(key){
 S[key]=!S[key];if(key==='sound'&&!S.sound)rally.stop();if(key==='music'&&S.music)musicTracks.forEach(m=>m.error=false);
 heardGesture=true;unlock();syncMix();save();paintAudioButtons();
 if(key==='sound'&&S.sound){fillNoise();primeTones();play('next')}
 say((key==='sound'?'音效':'背景音乐')+(S[key]?'已开启':'已关闭'),1000);
}
act.music=()=>audioSetting('music');
act.sound=()=>audioSetting('sound');
const sounds={tap:[740],select:[587,880],join:[392,587,784],enter:[294,440,587,740,880,1175],start:[392,523,659,784,1046],tick:[524],go:[988,1318],red:[523,784],blue:[659,988],right:[587,740,880,1175],wrong:[247,164],time:[329,247,196],win:[523,659,784,1046,0,784,880,1046,1318,1568],draw:[523,587,659,523],next:[660,882],wave:[587,740,880,1175]};
function play(which,chain=1){
 if(!S.sound||document.hidden)return;
 unlock();if(!ac||!effectBus)return;
 const notes=[440,494,587,659,740,880,988,1175,1319],idx=clamp(chain-1,0,5);
 const seq=which==='match'?[notes[idx],notes[idx+2],notes[idx+3]]:sounds[which]||[];
 const sweep=which==='enter'||which==='wave',bright=which==='select'||which==='tap';
 const delta=sweep?.066:bright?.046:which==='win'?.116:which==='match'?.060:.092;
 const t=ac.currentTime+(which==='wave'?.13:.009);
 function tone(f,at,length,vol,kind='sine',tail=f){
  const o=ac.createOscillator(),g=ac.createGain();
  o.type=kind;o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(tail,at+length);
  g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(vol,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+length);
  o.connect(g);g.connect(effectBus);o.start(at);o.stop(at+length+.015);
 }
 if(which==='enter')tone(168,t,.48,.14,'sine',52);
 seq.forEach((f,i)=>{
  if(!f)return;
  const at=t+i*delta;
  tone(f,at,bright?.105:sweep?.49:.245,bright?.037:sweep?.059:.068,bright||sweep?'sine':'triangle');
  if(sweep||which==='match')tone(f*2.003,at,.164,.014);
 });
}
