// Each world keeps its own pair of original scores. The first visit to each stage decodes its soundtrack once.
const musicTracks=['@SKYWARD@','@IGNITE@','@WALTZ@','@SILKROUND@'].map(id=>({id,buf:null,position:0,pending:false,error:false}));
const viewCombat=view=>view==='arena'||view==='dojo';
let ac,effectBus,voiceBus,musicBus,track,source,channel,mediaTrack;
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
// Warm the mixer after the first paint. A fast tap may have already started audio.
let mixerPrimed=false;
function prepareMixer(){
 if(!S.sound&&!S.music)return;
 try{
  if(!ac&&!document.hidden&&!heardGesture){
   createMixer();
   if(ac?.state==='running'){mixerPrimed=true;ac.suspend().catch(()=>{})}
  }
  fillNoise();primeTones();
 }catch{}
}
function createMixer(){
 if(ac)return;
 const audio=new (window.AudioContext||window.webkitAudioContext)();
 const effects=audio.createGain(),voice=audio.createGain(),music=audio.createGain();
 effects.gain.value=S.sound?.82:0;voice.gain.value=0;music.gain.value=0;
 const guard=audio.createDynamicsCompressor();
 guard.threshold.value=-11;guard.knee.value=10;guard.ratio.value=5;guard.attack.value=.003;guard.release.value=.14;
 effects.connect(guard);voice.connect(guard);music.connect(guard);
 if(typeof starBridge!=='undefined'&&starBridge){
  const gain=audio.createGain();starBridge.connect(gain);guard.connect(gain);gain.connect(audio.destination);
 }else guard.connect(audio.destination);
 ac=audio;effectBus=effects;voiceBus=voice;musicBus=music;ac.onstatechange=syncMix;
}
function unlock(){
 if(!S.sound&&!S.music)return;
 try{
  if(!ac&&!window.AudioContext&&!window.webkitAudioContext)return;
  createMixer();
  if(mixerPrimed||ac.state!=='running'){mixerPrimed=false;ac.resume().catch(()=>{})}
 }catch{return}
}
function musicLevel(view,reading){
 return reading?.055:view==='silkPlay'?.14:view==='arena'?.226:view==='result'?.29:.455;
}
function nativeMusic(next,active,level){
 // Pause the existing player when teaching or switching tabs. Keep at most
 // one track, releasing its URL on a stage change or a hard playback error.
 if(mediaTrack&&mediaTrack!==next){
  mediaTrack.position=mediaTrack.player.position;mediaTrack.player.stop();
  mediaTrack.player=null;mediaTrack=null;
 }
 if(next&&active&&!next.error&&!next.player){
  next.native=true;mediaTrack=next;
  const player=nativeSound(mediaData(next.id),{loop:true,offset:next.position,level,
   start:()=>{if(next.player===player)document.body.classList.add('hasMusic')},
   fail:error=>{
    if(next.player!==player)return;
    next.player=null;mediaTrack=null;document.body.classList.remove('hasMusic');
    if(error?.name==='NotAllowedError'){heardGesture=false;return}
    next.error=true;
    if(S.music&&(next===musicTracks[0]&&(!viewCombat(screen)||musicTracks[1].error)||next===musicTracks[2]&&screen.startsWith('silk'))){
     S.music=false;paintAudioButtons();say('这台设备无法播放配乐，游戏可以继续');
    }
    syncMix();
   }});
  next.player=player;
 }
 next?.player?.mix(active,level);
}
function syncMix(){
 if(!ac&&!heardGesture)return;
 const hidden=document.hidden||!!document.getElementById('lockedGate');
 const rallySpeaking=!readingAloud&&rally.speaking();
 if(game?.bomb&&(!S.sound||hidden||readingAloud||game.state==='paused'))flowerAudio.stop();
 const active=heardGesture&&S.music&&!hidden&&game?.state!=='paused'&&!(screen==='silkPlay'&&silkHub.paused());
 const wardrobe=screen.startsWith('silk');
 const requested=musicTracks[wardrobe?(screen==='silkPlay'?3:2):viewCombat(screen)?1:0];
 const next=requested.error?musicTracks[wardrobe?2:0]:requested;
 // Keep the two tracks for this game across rounds. Discard the other
 // pair once the crossfade has its own source reference.
 for(let i=0;i<musicTracks.length;i++){
  const song=musicTracks[i];
  if((i>=2)!==wardrobe&&song.buf&&!(source&&song===track))song.buf=null;
 }
 const backing=game?.bomb&&S.sound?.38:1;
 const level=musicLevel(screen,readingAloud||rallySpeaking)*backing;
 const native=!ac||next.native;
 if(native||mediaTrack)nativeMusic(native?next:null,active,level*(next===musicTracks[1]?.78:1));
 if(!ac||!musicBus){
  document.body.classList.toggle('hasMusic',!!mediaTrack&&active);return;
 }
 const now=ac.currentTime;
 effectBus.gain.setTargetAtTime(S.sound&&!hidden?(readingAloud?.22:rallySpeaking?.54:.82):0,now,.012);
 voiceBus.gain.setTargetAtTime(S.sound&&!hidden&&rallySpeaking?1:0,now,.006);
 if(active&&!native&&!next.buf&&!next.pending&&!next.error){
  next.pending=true;
  decodeSound(ac,mediaData(next.id)).then(buffer=>{
   next.buf=buffer;
  }).catch(()=>{
   next.native=true;
  }).finally(()=>{next.pending=false;syncMix()});
 }
 if(source&&(!active||native||track!==next)){
  track.position=(track.position+Math.max(0,now-startTime))%track.buf.duration;
  const ending=source,tail=channel,fade=active?.19:.042;source=null;
  tail.gain.cancelScheduledValues(now);tail.gain.setTargetAtTime(0,now,fade*.23);
  const previous=track;
  ending.onended=()=>{ending.disconnect();tail.disconnect();if((musicTracks.indexOf(previous)>=2)!==screen.startsWith('silk')&&track!==previous)previous.buf=null};
  ending.stop(now+fade);
 }
 if(active&&!native&&next.buf&&!source){
  track=next;source=ac.createBufferSource();source.buffer=track.buf;source.loop=true;
  channel=ac.createGain();channel.gain.value=0;
  channel.gain.setTargetAtTime(track===musicTracks[1]?.78:1,now,.058);
  source.connect(channel);channel.connect(musicBus);source.start(now,track.position);startTime=now;
 }
 musicBus.gain.setTargetAtTime(active?level:0,now,!active?.009:(readingAloud||rallySpeaking)?.026:.15);
 document.body.classList.toggle('hasMusic',!!source&&ac.state==='running'||!!mediaTrack&&active);
}
function beginAudio(){
 if(heardGesture&&(ac?.state==='running'||!ac&&mediaTrack))return;
 heardGesture=true;unlock();syncMix();
}
// Mobile browsers require a gesture. Start with the user's first tap or key, never on page load.
function listenForAudio(e){
 if(e.target?.closest?.('#lockedGate'))return;
 if(e.target?.closest?.('[data-do="music"],[data-do="sound"]'))return;
 if(e.type==='keydown'&&(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!['Enter','NumpadEnter','Space'].includes(e.code)))return;
 beginAudio();
}
document.addEventListener('pointerup',listenForAudio,true);
document.addEventListener('click',listenForAudio,true);
document.addEventListener('keydown',listenForAudio,true);
document.addEventListener('visibilitychange',syncMix);
function audioSetting(key){
 S[key]=!S[key];if(key==='sound'&&!S.sound){playCue.stop();rally.stop();stopVoice()}if(key==='music'&&S.music)musicTracks.forEach(m=>m.error=false);
 heardGesture=true;unlock();syncMix();save();paintAudioButtons();
 if(key==='sound'&&S.sound){fillNoise();primeTones();play('next')}
 const linked=key==='sound'&&S.hype&&rally.lang()!=='off';
 const label=key==='music'?'背景音乐':linked?'音效和播报':'音效';
 say(label+(S[key]?'已开启':'已关闭')+(linked&&!S.sound?' · 保留劲爆特效':''),1300);
}
act.music=()=>audioSetting('music');
act.sound=()=>audioSetting('sound');
const sounds={skill:[587,880,1175],tap:[740],select:[587,880],join:[392,587,784],enter:[294,440,587,740,880,1175],start:[392,523,659,784,1046],tick:[524],go:[988,1318],red:[523,784],blue:[659,988],right:[587,740,880,1175],time:[329,247,196],win:[523,659,784,1046,0,784,880,1046,1318,1568],draw:[523,587,659,523],next:[660,882],wave:[587,740,880,1175]};
// Short, event-driven feedback. All cues share the game's effects bus and limiter.
const playCue=(()=>{
 const pitch=[392,440,494,523,587,659,740,784,880];
 let current=null,lastMiss=-Infinity;
 function stop(){
  if(!current)return;
  const old=current;current=null;
  old.gain.setTargetAtTime(0,ac.currentTime,.004);
 }
 function ring(action,index=0){
  if(!S.sound||document.hidden)return;
  if(readingAloud&&action!=='miss')return;
  unlock();if(!ac||!effectBus)return;
  const now=ac.currentTime;
  if(action==='miss'){
   if(now-lastMiss<.085)return;
   lastMiss=now;
  }
  stop();
  const group=ac.createGain(),t=now+.005,hype=S.hype===true;
  group.gain.value=readingAloud?.27:1;group.connect(effectBus);current=group;
  let left=0;
  function strike(delay,f,end,duration,volume,shape='triangle'){
   const start=t+delay,tail=start+duration;
   const o=ac.createOscillator(),v=ac.createGain();
   o.type=shape;o.frequency.setValueAtTime(f,start);o.frequency.exponentialRampToValueAtTime(end,tail);
   v.gain.setValueAtTime(.0001,start);v.gain.linearRampToValueAtTime(volume,start+.006);
   v.gain.linearRampToValueAtTime(volume*.68,start+duration*.31);
   v.gain.exponentialRampToValueAtTime(.0001,tail);
   o.connect(v);v.connect(group);left++;
   o.onended=()=>{o.disconnect();v.disconnect();if(!--left){group.disconnect();if(group===current)current=null}};
   o.start(start);o.stop(tail+.008);
  }
  const ping=(at,f,d=.15,vol=.105)=>strike(at,f*1.012,f,d,vol,'sine');
  const punch=(strength=.12)=>strike(0,252,85,.145,strength,'sine');
  switch(action){
   case 'miss':
    // Keep the descending interval audible on small classroom speakers.
    strike(0,466,371,.122,.15);strike(.087,349,229,.202,.153);
    ping(.09,659,.1,.04);
    if(hype){punch(.16);strike(.09,205,96,.245,.105)}
    break;
   case 'hypeOn':punch(.13);strike(0,392,990,.095,.11);break;
   case 'hypeOff':ping(0,880,.11);ping(.061,523,.16);break;
   case 'mode':{
    const base=pitch[Math.max(0,index)%pitch.length];
    punch(hype?.16:.115);ping(0,base,.128);ping(.056,base*1.5,.15);ping(.11,base*2,.185,.085);break;
   }
   case 'hero':{
    const base=pitch[index%6];
    strike(0,base*.78,base,.111,.095);ping(.045,base*1.5,.168,.099);
    if(hype)punch(.095);break;
   }
   case 'random':ping(0,523,.08);ping(.04,659,.08);ping(.08,784,.08);ping(.12,1046,.145);break;
   case 'lock':punch(.16);strike(.02,523,523,.135,.102);ping(.093,1046,.235,.096);if(hype)ping(.095,1568,.158,.055);break;
   case 'release':ping(0,784,.095);ping(.05,392,.102);break;
   case 'page':strike(0,index>0?490:806,index>0?806:490,.092,.09,'sine');ping(.04,1046,.06,.035);break;
   case 'switch':ping(0,index?659:880,.09);ping(.048,index?988:587,.12,.093);
  }
 }
 function cue(...args){try{ring(...args)}catch{stop()}}
 cue.stop=stop;
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();lastMiss=-Infinity}});
 return cue;
})();

// Several seats can land the same note in a single frame. One onset is enough.
const recentNotes=new Map();
function play(which,chain=1){
 if(which==='wrong')return playCue('miss');
 if(!S.sound||document.hidden)return;
 unlock();if(!ac||!effectBus)return;
 const notes=[440,494,587,659,740,880,988,1175,1319],idx=clamp(chain-1,0,5);
 if(which==='red'||which==='blue'||which==='select'||which==='wave'||which==='match'){
  const key=which==='match'?which+idx:which;
  if(ac.currentTime-(recentNotes.get(key)??-Infinity)<.055)return;
  recentNotes.set(key,ac.currentTime);
 }
 const seq=which==='match'?[notes[idx],notes[idx+2],notes[idx+3]]:sounds[which]||[];
 const sweep=which==='enter'||which==='wave',bright=which==='select'||which==='tap'||which==='skill';
 const delta=sweep?.066:bright?.046:which==='win'?.116:which==='match'?.060:.092;
 const t=ac.currentTime+(which==='wave'?.13:.009);
 function tone(f,at,length,vol,kind='sine',tail=f){
  const o=ac.createOscillator(),g=ac.createGain();
  o.type=kind;o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(tail,at+length);
  g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(vol,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+length);
  o.connect(g);g.connect(effectBus);
  o.onended=()=>{o.disconnect();g.disconnect()};o.start(at);o.stop(at+length+.015);
 }
 if(which==='enter')tone(168,t,.48,.14,'sine',52);
 seq.forEach((f,i)=>{
  if(!f)return;
  const at=t+i*delta;
  tone(f,at,bright?.105:sweep?.49:.245,bright?.037:sweep?.059:.068,bright||sweep?'sine':'triangle');
  if(sweep||which==='match')tone(f*2.003,at,.164,.014);
 });
}
