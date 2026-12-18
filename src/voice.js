let voiceID=0,speakingSide='',wordPending=false;
const wordBuffers=new Map();
const clips=@AUDIO@;
const clipIndex=new Map(builtins.flatMap(d=>d[1]).map(([term],i)=>[norm(term),i]));
let voiceContext,wordSource,voiceTimer,systemSpeaking=false;
function enableVoice(){
 try{
  voiceContext=voiceContext||new(window.AudioContext||window.webkitAudioContext)();
  if(voiceContext.state!=='running')voiceContext.resume().catch(()=>{});
  return voiceContext;
 }catch{return null}
}
function voiceLight(on){
 if(on){wordPending=false;playCue.stop();rally.stop()}
 if(readingAloud===on)return;
 readingAloud=on;syncMix();
 $$('.read').forEach(b=>b.classList.toggle('speaking',on&&b.dataset.v===speakingSide));
}
function stopVoice(){
 voiceID++;wordPending=false;clearTimeout(voiceTimer);voiceLight(false);
 if(wordSource){wordSource.onended=null;try{wordSource.stop();wordSource.disconnect()}catch{}wordSource=null}
 if(systemSpeaking){systemSpeaking=false;try{speechSynthesis.cancel()}catch{}}
}
function localEnglish(){
 try{
  const voices=speechSynthesis.getVoices().filter(v=>v.localService&&/^en\b/i.test(v.lang));
  return voices.find(v=>v.lang==='en-US')||voices.find(v=>v.lang==='en-GB')||voices[0];
 }catch{return null}
}
function speak(term,fail){
 stopVoice();rally.stop();wordPending=true;const id=voiceID;
 let begun=false,failed=false,triedLocal=false;
 const bad=()=>{if(failed||id!==voiceID)return;failed=true;stopVoice();fail?fail():say('无法朗读，请检查设备上的英语语音设置')};
 const systemVoice=()=>{
  if(id!==voiceID||triedLocal)return;
  triedLocal=true;clearTimeout(voiceTimer);
  try{
   const v=localEnglish();if(!v)return bad();
   const line=new SpeechSynthesisUtterance(term.replace('...',' '));
   line.voice=v;line.lang=v.lang;line.rate=.88;line.onerror=bad;
   line.onstart=()=>{if(id===voiceID){begun=true;voiceLight(true)}};
   line.onend=()=>{if(id===voiceID){clearTimeout(voiceTimer);wordPending=false;systemSpeaking=false;voiceLight(false)}};
   systemSpeaking=true;speechSynthesis.speak(line);voiceTimer=setTimeout(()=>{if(!begun)bad()},2200);
  }catch{bad()}
 };
 const index=clipIndex.get(norm(term)),clip=clips[index],ctx=clip&&enableVoice();
 if(!ctx)return systemVoice();
 voiceTimer=setTimeout(systemVoice,1800);
 try{
  let decoded=wordBuffers.get(index);
  if(!decoded){
   decoded=ctx.decodeAudioData(base64Bytes(clip).buffer);
   wordBuffers.set(index,decoded);
   if(wordBuffers.size>12)wordBuffers.delete(wordBuffers.keys().next().value);
   decoded.catch(()=>{if(wordBuffers.get(index)===decoded)wordBuffers.delete(index)});
  }
  Promise.all([ctx.resume(),decoded]).then(([,audio])=>{
   if(id!==voiceID||triedLocal)return;
   clearTimeout(voiceTimer);
   const src=ctx.createBufferSource();wordSource=src;
   src.buffer=audio;src.connect(ctx.destination);
   src.onended=()=>{src.disconnect();if(id===voiceID){wordSource=null;voiceLight(false)}};
   src.start();voiceLight(true);
  }).catch(systemVoice);
 }catch{systemVoice()}
}
