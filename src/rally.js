// Short studio-processed local samples. A single announcer handles both teams.
// A pair of almost simultaneous taps shares one voice. Neither tap is dropped by scoring.
const rally=(()=>{
 const clips=@CALLS@,decoded=new Map();
 const captions=['FIGHT!','FIRST BLOOD','DOUBLE KILL','TRIPLE KILL','QUADRA KILL','PENTA KILL','UNSTOPPABLE','DOMINATING','LEGENDARY','GODLIKE','PERFECT','K.O.','VICTORY'];
 let source=null,pending=null,timer=0,epoch=0,last=-5000,level=-1;
 const active=()=>S.hype===true&&S.sound&&!document.hidden&&!readingAloud;
 function decode(i){
  if(!ac||!clips[i])return Promise.resolve(null);
  if(!decoded.has(i))decoded.set(i,ac.decodeAudioData(base64Bytes(clips[i]).buffer).catch(()=>null));
  return decoded.get(i);
 }
 // Clips 13–15 count down. Clip 16 is the shared ultimate, separate from the streak.
 const ultimate=16;
 function stop(){
  ++epoch;clearTimeout(timer);pending=null;level=-1;last=-5000;
  if(source){try{source.stop()}catch{}source=null;syncMix()}
 }
 function call(i){
  if(!active()||game?.state==='paused')return;
  unlock();if(!ac||!effectBus)return;
  const at=performance.now();
  const beat=i===0||(i>=13&&i<=15),end=i===11||i===12;
  // A beat may interrupt the previous number (including an early skip).
  // Never stack simultaneous casts, and let a result supersede a cast.
  if(!beat&&!end){
   if(source&&(level===ultimate||(at-last<500&&i<=level)))return;
   if(pending!=null&&i<=pending)return;
  }
  pending=i;clearTimeout(timer);
  const promise=decode(i),token=++epoch;
  timer=setTimeout(async()=>{
   const buf=await promise;
   if(token!==epoch)return;
   pending=null;
   if((beat&&i!==0&&performance.now()-at>390)||!buf||!active()||game?.state==='paused')return;
   if(source)try{source.stop()}catch{}
   const s=ac.createBufferSource(),g=ac.createGain();
   s.buffer=buf;source=s;last=performance.now();level=i;
   g.gain.value=.95;s.connect(g);g.connect(effectBus);
   s.onended=()=>{if(source===s){source=null;level=-1;syncMix()}s.disconnect();g.disconnect()};
   syncMix();s.start();
  },beat?0:58);
 }
 function streak(n){return n<1?0:n<=5?n:6+(n-6)%5}
 function report(i,n,cast=false){
  if(!S.hype||!n)return;
  const id=streak(n);
  const el=$('#streak'+i);
  if(el){
   el.innerHTML=`<b>${n}</b><span>${captions[id]}<small>连对 ${n} 题</small></span>`;
   el.getAnimations?.().forEach(a=>a.cancel());
   el.animate?.(lowFX()?[{opacity:1},{opacity:1}]:[
    {opacity:0,transform:`translateX(${i?50:-50}%) scale(1.6)`},
    {opacity:1,transform:'scale(1.07)',offset:.112},
    {opacity:1,transform:'scale(.96)',offset:.23},
    {opacity:1,transform:'scale(1)',offset:.82},
    {opacity:0,transform:'translateY(-10%)'}
   ],{duration:Math.min(1300,(n%3?895:1280)*Math.min(1,S.rules.pace)),easing:'ease-out'});
  }
  call(cast?ultimate:id);
 }
 function button(){
  return `<button type="button" class="btn toolbar-btn hypeButton" data-do="hype" aria-pressed="${!!S.hype}" title="劲爆模式 · 倒计时、连对与大招英文播报" aria-label="劲爆模式">${icon('flame')}<span>劲爆模式</span><i></i></button>`;
 }
 function apply(){
  document.body.classList.toggle('hype',!!S.hype);
  $$('[data-do="hype"]').forEach(b=>b.setAttribute('aria-pressed',String(!!S.hype)));
  if(!S.hype){
   stop();$$('.streak').forEach(b=>b.getAnimations?.().forEach(a=>a.cancel()));
  }
 }
 act.hype=()=>{
  S.hype=!S.hype;apply();playCue(S.hype?'hypeOn':'hypeOff');save();
  if(S.hype){
   call(0);
   say(S.sound?'劲爆模式已开 · 倒计时、连对和大招英文播报':'劲爆模式已开 · 打开音效可听英文播报',1500);
  }else say('劲爆模式已关',900);
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 return {call,report,stop,apply,button,streak,cast:()=>call(ultimate),speaking:()=>!!source};
})();
