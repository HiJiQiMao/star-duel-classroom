const instant=new Set(['coverCast','trial','pause','readPassage','jumpAnswer','zoomProblem','stationArt','vMark','mixInput','respond','pickPair','pairRead','pairSide','lock','pick','trySkill','startNow','place','placeGomoku','realm','surprise','partyPick','partyPage','partyLock','partyArrow','partyList','partyTry','partyRandom']);
document.addEventListener('contextmenu',e=>{if(e.target.closest('.stage button,#crop'))e.preventDefault()});
function getButton(e){const b=e.target.closest('button[data-do]');return b&&!b.disabled&&(!modal.open||modal.contains(b))?b:null}
// Cover, album and hall use the first block of the offline document. A tap on
// an action that needs later media should run once, only if it is still current.
if(document.readyState==='loading'){
 const early=new Set(['sound','music','full','hype','help','close','cover','hall','coverCast']);
 let pending;
 const hold=e=>{
  const b=getButton(e);if(!b||e.button!==0)return;
  const id=b.dataset.do;
  if(early.has(id)||id==='enterGame'&&!bundle)return;
  if(id==='album'||id==='mode'&&deck().id&&!['duo','flags'].includes(b.dataset.v)){installArtwork();return}
  if(e.type==='pointerdown'&&!instant.has(id))return;
  if(e.type==='click'&&instant.has(id)&&e.detail>0&&window.PointerEvent)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(pending)pending.removeAttribute('aria-busy');
  pending=b;b.setAttribute('aria-busy','true');
 };
 document.addEventListener('click',hold,true);document.addEventListener('pointerdown',hold,true);
 document.addEventListener('DOMContentLoaded',()=>{
  document.removeEventListener('click',hold,true);document.removeEventListener('pointerdown',hold,true);
  if(screen==='home'&&$('.lobby'))ringStage.warmDraft();
  if(!pending)return;
  pending.removeAttribute('aria-busy');
  if(pending.isConnected&&!pending.disabled&&(!modal.open||modal.contains(pending))&&!document.hidden){installArtwork();pending.click()}
 },{once:true});
}
// Let long imported questions scroll without treating a swipe as an answer.
const held=new Map();
window.addEventListener('blur',()=>held.clear());
document.addEventListener('pointercancel',e=>held.delete(e.pointerId));
document.addEventListener('pointerup',e=>{
 const h=held.get(e.pointerId);held.delete(e.pointerId);
 if(!h||!h.b.isConnected||h.b.disabled||modal.open||Math.hypot(e.clientX-h.x,e.clientY-h.y)>12)return;
 if(document.elementFromPoint(e.clientX,e.clientY)?.closest('.ans,.pairTile,.mixChoice')===h.b)act[h.b.dataset.do](h.b.dataset.v,h.b,e);
});
document.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;const b=getButton(e);if(!b||!instant.has(b.dataset.do))return;
 if(b.matches('.reading .ans,.reading .mixChoice,.pairTile.scrollText,.pairReading .pairTile,.scrollGrid .pairTile')){held.set(e.pointerId,{b,x:e.clientX,y:e.clientY});return}
 e.preventDefault();act[b.dataset.do]?.(b.dataset.v,b,e);
});
document.addEventListener('click',e=>{
 const b=getButton(e);if(!b)return;const a=b.dataset.do;
 if(instant.has(a)&&e.detail>0&&window.PointerEvent)return;
 if(!instant.has(a)&&!['sound','music','enterGame','coverCast','voice','resume','again','retry','mode','hype','pickStyle','switchFirst','rollSize','rollType','partySize','pairSize','partyStart','preset','choosePractice','previewCast','repeatCast'].includes(a))play('tap');
 act[a]?.(b.dataset.v,b,e);
});
if(typeof protectedLesson==='function'){
 startupGate.lesson=protectedLesson;
 startupGate.options=()=>({
  names:S.classes?.some(c=>c.people?.length),
  teams:S.teams.some((t,i)=>t.name!==defaults(i).name||t.members.some(m=>m.name)),
  heroes:selectedHeroes(party.map(p=>p.hero)).length>0
 });
}
startupGate.refresh=updatePasswordLock;
startupGate.audio=()=>{if(document.getElementById('lockedGate')){stopVoice();rally.stop()}syncMix()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVoice()});
if(desktopArena)initialClassDraw(S);
// Materialise only the three cover URLs on the critical path. Finishing the full
// set later also covers albums opened directly, saved lessons and draft uploads.
if(document.readyState==='loading'&&!startupGate.resumed){
 installArtwork(['sky',...coverPair().map(h=>h.id)]);
 // Let the browser finish reading the offline file before speculative work.
 window.addEventListener('load',()=>setTimeout(finishArtwork,350),{once:true});
 const firstAction=e=>{
  const b=e.target?.closest?.('button[data-do]');
  if(!b||['enterGame','cover','coverCast','sound','music','full','hype','help','close'].includes(b.dataset.do)&&!bundle)return;
  installArtwork();document.removeEventListener('click',firstAction,true);
 };
 document.addEventListener('click',firstAction,true);
}else installArtwork();
requestAnimationFrame(()=>{
 if(window.requestIdleCallback)requestIdleCallback(prepareMixer,{timeout:650});
 else setTimeout(prepareMixer,40);
});
syncMotion();starlight();rally.apply();
function enterClassroom(){
 if(sourceData)sourceData.start().finally(()=>{cover();sourceData.announce()});
 else if(startupGate.resumed)hall();
 else cover();
}
if(S.pictureRevision)restorePictureStore(enterClassroom);
else if(document.readyState!=='loading')enterClassroom();
else{
 let ready=false;
 const once=()=>{if(!ready){ready=true;enterClassroom()}};
 document.addEventListener('DOMContentLoaded',once,{once:true});
 setTimeout(once,16);
}
