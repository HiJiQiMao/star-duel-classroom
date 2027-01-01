// One channel for short game announcements. Only requested lines are decoded.
// No player names leave the device. The local speech service is optional.
const rally=(()=>{
 const clips=@CALLS@,zh=@MANDARIN@,decoded=new Map();
 const captions=['FIGHT!','FIRST BLOOD','DOUBLE KILL','TRIPLE KILL','QUADRA KILL','PENTA KILL','UNSTOPPABLE','DOMINATING','LEGENDARY','GODLIKE','PERFECT','K.O.','VICTORY'];
 const phrases=['开战','率先得分','两连击','三连击','四连击','五连击','势不可挡','乘胜追击','所向披靡','无人能挡','完美连击','一举制胜','胜利','三','二','一','必杀技'];
 const lang=()=>S.announcer==='off'?'off':S.announcer==='en'?'en':'zh';
 const han=value=>/[\u3400-\u9fff]/.test(String(value||''));
 const active=()=>lang()!=='off'&&S.sound&&!document.hidden&&!readingAloud&&!wordPending&&!document.getElementById('lockedGate')&&game?.state!=='paused';
 let current=null,pending=null,epoch=0,timer=0,watch=0,localVoice={zh:undefined,en:undefined},first=false;
 function voice(wanted=lang()){
  const kind=wanted==='en'?'en':'zh';
  if(localVoice[kind]!==undefined)return localVoice[kind];
  try{
   const pattern=kind==='en'?/^en(?:[-_]|$)/i:/^zh[-_](CN|Hans)/i;
   const list=window.speechSynthesis.getVoices().filter(v=>v.localService&&pattern.test(v.lang));
   localVoice[kind]=list.find(v=>v.default)||list[0]||null;
  }catch{localVoice[kind]=null}
  return localVoice[kind];
 }
 try{window.speechSynthesis?.addEventListener?.('voiceschanged',()=>{localVoice={zh:undefined,en:undefined}})}catch{}
 const hasLine=key=>Object.prototype.hasOwnProperty.call(zh,key);
 const line=key=>typeof key==='number'?clips[key]:hasLine(key)?zh[key]:null;
 function decode(key){
  if(decoded.has(key)){
   const old=decoded.get(key);decoded.delete(key);decoded.set(key,old);return old;
  }
  const data=line(key);
  if(!data||!ac)return Promise.resolve(null);
  try{
   const job=decodeSound(ac,data).catch(()=>{if(decoded.get(key)===job)decoded.delete(key);return null});
   decoded.set(key,job);
   if(decoded.size>24)decoded.delete(decoded.keys().next().value);
   return job;
  }catch{return Promise.resolve(null)}
 }
 function finish(entry){
  if(entry!==current)return;
  current=null;clearTimeout(watch);syncMix();
 }
 function silence(){
  const old=current;if(!old)return;
  current=null;clearTimeout(watch);
  if(old.tts){
   old.tts.onend=old.tts.onerror=null;
   try{window.speechSynthesis.cancel()}catch{}
  }else if(old.media)old.media.stop();
  else if(old.node){
   try{
    const t=ac.currentTime;
    old.gain.gain.setTargetAtTime(0,t,.004);
    old.node.stop(t+.018);
   }catch{}
  }
  syncMix();
 }
 function stop(){
  ++epoch;clearTimeout(timer);pending=null;silence();
 }
 function speechFailed(entry){
  if(current!==entry)return;
  silence();
  if(entry.id===epoch&&hasLine(entry.fallback)&&performance.now()-entry.at<2300)
   request(entry.fallback,entry.priority,0);
 }
 function present(entry,buf){
  if(entry.id!==epoch)return;
  pending=null;
  if(!active()||performance.now()-entry.at>entry.ttl)return;
  silence();
  entry.started=performance.now();current=entry;
  try{
   if(entry.voice){
    const u=entry.tts=new SpeechSynthesisUtterance(entry.text);
    u.voice=entry.voice;u.lang=entry.voice.lang;u.volume=.9*(typeof starBridge!=='undefined'&&starBridge?starBridge.volume:1);u.rate=1.08;
    u.onend=()=>finish(entry);
    u.onerror=()=>speechFailed(entry);
    u.onstart=()=>{
     if(current!==entry)return;
     clearTimeout(watch);
     watch=setTimeout(()=>{if(current===entry)silence()},Math.min(7600,1550+entry.text.length*300));
    };
    watch=setTimeout(()=>speechFailed(entry),1500);
    syncMix();window.speechSynthesis.speak(u);
   }else{
    if(!buf){
     const data=line(entry.key);if(!data)return finish(entry);
     entry.media=nativeSound(data,{end:()=>finish(entry),fail:()=>finish(entry)});
     watch=setTimeout(()=>{if(entry===current)silence()},4200);
     syncMix();return;
    }
    const s=entry.node=ac.createBufferSource(),g=entry.gain=ac.createGain();
    s.buffer=buf;g.gain.value=typeof entry.key==='number'?.95:1.04;
    s.connect(g);g.connect(voiceBus);
    s.onended=()=>{s.disconnect();g.disconnect();finish(entry)};
    syncMix();s.start();
   }
  }catch{if(entry.voice)speechFailed(entry);else finish(entry)}
 }
 function request(key,priority,delay=45,ttl=550,local=null,fallback=null){
  if(!active()||key==null)return;
  const now=performance.now();
  if(pending&&priority<pending.priority)return;
  if(current&&priority<6&&priority<=current.priority&&now-current.started<Math.min(1200,priority>=4?560:850))return;
  if(current?.key===key&&now-current.started<620&&priority<6)return;
  if(!local)unlock();
  const entry={id:++epoch,at:now,key,priority,voice:local,text:key,ttl,fallback};
  pending=entry;clearTimeout(timer);
  // Coalesce simultaneous inputs before allocating a decoder.
  timer=setTimeout(()=>{
   if(entry.id!==epoch)return;
   if(local)present(entry,null);else decode(key).then(buf=>present(entry,buf));
  },delay);
 }
 function cue(key,priority=4,text=''){
  if(!active())return;
  // English mode must never send Chinese skill or student text to a Chinese
  // local voice. A missing English voice simply leaves this optional cue
  // silent while the built-in English battle lines remain available.
  if(lang()==='en'){
   const englishText=text&&!han(text)?String(text).slice(0,48):'';
   const local=englishText&&voice('en');
   if(local)request(englishText,priority,42,680,local);
   return;
  }
  const local=text&&voice('zh');
  if(local)request(String(text).slice(0,34),priority,42,680,local,key);
  else if(hasLine(key))request(key,priority);
 }
 function call(i,custom){
  if(!S.hype||!active())return;
  // There is no English draft prompt. Save FIGHT for the first answerable frame.
  if(i===0&&custom==='选取技能'&&lang()==='en')return;
  const beat=i===0||i>=13&&i<=15,end=i===11||i===12;
  if(lang()==='en'&&custom&&!han(custom)){
   const local=voice('en');
   if(local){request(String(custom).slice(0,48),end?8:beat?6:i===16?3:1,beat?0:55,beat?370:610,local);return}
  }
  const key=lang()==='en'?i:custom&&hasLine(custom)?custom:phrases[i];
  request(key,end?8:beat?6:i===16?3:1,beat?0:55,beat?370:610);
 }
 // The studio has its own English recordings. The global language,
 // announcement and mute controls still apply in either game.
 const studioCue={3:17,2:18,1:19,go:20,perfect:21,bravo:22,ready:23};
 const studioZh={3:'三',2:'二',1:'一',go:'开战',perfect:'完美连击',bravo:'胜利',ready:'选取技能'};
 function studio(key){
  if(!S.hype||!active())return;
  const beat=typeof key==='number'||key==='go',win=key==='bravo';
  const clip=lang()==='en'?studioCue[key]:studioZh[key];
  if(typeof clip==='number'||hasLine(clip))request(clip,win?8:beat?6:3,beat?0:42,beat?400:680);
 }
 function countdown(){
  first=false;
  if(!S.hype||!active())return;
  unlock();
  if(ac)for(const id of [13,14,15,0])decode(lang()==='en'?id:phrases[id]);
 }
 function warmCheers(){
  if(!S.hype||!active())return;
  unlock();
  if(ac)for(const key of Object.keys(studioCue))decode(lang()==='en'?studioCue[key]:studioZh[key]);
 }
 function streak(n){return n<1?0:n<=5?n:6+(n-6)%5}
 function report(i,n,cast=false,skill=''){
  if(!S.hype||!n)return;
  const id=streak(n);
  const el=$('#streak'+i);
  if(el){
   const caption=lang()==='en'?captions[id]:(id===1?'答对了':phrases[id]);
   el.innerHTML=`<b>${n}</b><span>${caption}<small>连对 ${n} 题</small></span>`;
   el.getAnimations?.().forEach(a=>a.cancel());
   el.animate?.(lowFX()?[{opacity:1},{opacity:1}]:[
    {opacity:0,transform:`translateX(${i?50:-50}%) scale(1.6)`},
    {opacity:1,transform:'scale(1.07)',offset:.112},
    {opacity:1,transform:'scale(.96)',offset:.23},
    {opacity:1,transform:'scale(1)',offset:.82},
    {opacity:0,transform:'translateY(-10%)'}
   ],{duration:Math.min(1300,(n%3?895:1280)*Math.min(1,S.rules.pace)),easing:'ease-out'});
  }
  if(!first||n>1||cast)call(cast?16:id,skill);
  first=true;
 }
 function button(){
  return `<button type="button" class="btn toolbar-btn hypeButton" data-do="hype" aria-pressed="${!!S.hype}" title="劲爆模式 · 增强出招和连击特效，战斗播报跟随音效开关" aria-label="劲爆模式">${icon('flame')}<span>劲爆模式</span><i></i></button>`;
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
   // Only the actual countdown announces the start. The switch has its own cue.
   say(!S.sound?'劲爆模式已开 · 音效已静音':lang()==='off'?'劲爆模式已开 · 播报已关闭':'劲爆模式已开 · '+(lang()==='en'?'英文':'中文')+'战斗播报',1500);
  }else say('劲爆模式已关',900);
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 return {call,report,stop,apply,button,streak,cue,countdown,warmCheers,studio,lang,cast:()=>call(16),speaking:()=>!!current};
})();
