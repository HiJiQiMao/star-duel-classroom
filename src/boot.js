const instant=new Set(['silkSelectCard','silkPower','silkAnswer','silkKey','silkWear','silkSlide','silkDone','silkPause','coverCast','trial','pause','readPassage','jumpAnswer','zoomProblem','stationArt','vMark','mixInput','respond','pickPair','pairRead','pairSide','lock','pick','relaySeat','trySkill','startNow','place','placeGomoku','realm','surprise','partyPick','partyPage','partyLock','partyArrow','partyList','partyTry','partyRandom']);
document.addEventListener('contextmenu',e=>{if(e.target.closest('.stage button,.silkPage button,#crop'))e.preventDefault()});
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
  if(e.type==='click'&&instant.has(id)&&pending===b&&e.detail>0){e.preventDefault();e.stopImmediatePropagation();return}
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
// A touchscreen may synthesize a click on the *new* screen after an instant
// control has removed itself (e.g. Done -> Play again). Bind a real click to
// the button the same finger started on. Keyboard clicks have detail zero.
let pressOrigin=null;
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary)return;
 held.delete('mouse');
 const button=getButton(e);
 pressOrigin=screen==='silkPlay'||instant.has(button?.dataset.do)?{button,id:e.pointerId}:null;
},true);
document.addEventListener('pointerup',e=>{
 if(pressOrigin?.id===e.pointerId)Object.assign(pressOrigin,{up:performance.now(),x:e.clientX,y:e.clientY});
},true);
// Some hybrid displays expose PointerEvent but send only mouse events for
// the teacher's mouse. Real pointer presses already own their compatibility
// mouse events, including a synthetic click on the next screen. A touch
// with no click must not eat the next real press across the board.
document.addEventListener('mousedown',e=>{
 if(!window.PointerEvent||e.button!==0||e.sourceCapabilities?.firesTouchEvents)return;
 const prior=pressOrigin;
 if(prior&&!prior.mouse&&(prior.up==null||performance.now()-prior.up<650&&Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<=12))return;
 const button=getButton(e);
 pressOrigin=button&&instant.has(button.dataset.do)&&document.readyState!=='loading'?{button,mouse:true}:null;
 if(pressOrigin)held.set('mouse',{b:button,x:e.clientX,y:e.clientY});else held.delete('mouse');
},true);
function isPointerClick(e){return e.detail>0||(typeof e.pointerType==='string'&&e.pointerType!=='')||!!e.sourceCapabilities?.firesTouchEvents}
document.addEventListener('click',e=>{
 const origin=pressOrigin;
 if(!origin||!isPointerClick(e))return;
 pressOrigin=null;
 if(origin.button!==getButton(e)){e.preventDefault();e.stopImmediatePropagation()}
},true);
window.addEventListener('blur',()=>{held.clear();pressOrigin=null});
document.addEventListener('pointercancel',e=>{held.delete(e.pointerId);if(pressOrigin?.id===e.pointerId)pressOrigin=null});
function movePress(e){
 if(!held.size)return;
 const id=e.pointerId??'mouse',h=held.get(id);
 // A drag can return to its origin, particularly on a tall question.
 if(h&&Math.hypot(e.clientX-h.x,e.clientY-h.y)>12)held.delete(id);
}
function releasePress(e){
 const id=e.pointerId??'mouse',h=held.get(id);held.delete(id);
 if(!h||!h.b.isConnected||h.b.disabled||(modal.open&&!modal.contains(h.b))||Math.hypot(e.clientX-h.x,e.clientY-h.y)>12)return;
 if(document.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-do]')===h.b)act[h.b.dataset.do]?.(h.b.dataset.v,h.b,e);
}
document.addEventListener('pointermove',movePress,{passive:true});
document.addEventListener('pointerup',releasePress);
document.addEventListener('mousemove',movePress,{passive:true});
document.addEventListener('mouseup',releasePress);
document.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;const b=getButton(e);if(!b||!instant.has(b.dataset.do))return;
 if(b.matches('.silkMagic,.silkPower,.silkOption,.silkPiece,.silkPageButton,[data-do=silkDone],[data-do=silkKey],.reading .ans,.reading .mixChoice,.pairTile.scrollText,.pairReading .pairTile,.scrollGrid .pairTile')){held.set(e.pointerId,{b,x:e.clientX,y:e.clientY});return}
 e.preventDefault();act[b.dataset.do]?.(b.dataset.v,b,e);
});
document.addEventListener('click',e=>{
 const b=getButton(e);if(!b)return;const a=b.dataset.do;
 if(instant.has(a)&&isPointerClick(e)&&window.PointerEvent)return;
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
async function restoreMobileGroups(){
 const backup=await window.starDuelAndroid.watchGroups(()=>{
  const roster=rosterFields(S),text=JSON.stringify(roster.classes);
  return {roster,stamp:text.length+'-'+rosterStamp([text])};
 });
 if(!backup||!pictureStore.isCurrent())return;
 const sets=[],added=[],local=classGroupMap(S);
 for(const {id,label,people,fixedGroups} of backup.classes){
  if(!fixedGroups)continue;
  const c=S.classes.find(item=>item.id===id);
  if(c&&(c.label!==label||JSON.stringify(c.people)!==JSON.stringify(people)))continue;
  if(!c&&S.classes.some(item=>norm(item.label)===norm(label)))continue;
  const fields=checkedFixedGroups(fixedGroups,people);
  if(!c)added.push({id,label,people});
  sets.push(rosterGroupSet(id,fields,local.get(id)));
 }
 if(!sets.length)return;
 if(added.length)S.classes=S.classes.concat(added);
 activateClassGroups(S,sets,backup.lastClass);
 S.lastClass=S.groups[0].classId;
 const ok=save(true);
 setTimeout(()=>say(ok?'已恢复上次退出前保存的班级分组。':'分组已找回，请立即导出含班级名单的课件。',5000),120);
}
function enterClassroom(){
 if(sourceData)sourceData.start().finally(()=>{cover();sourceData.announce()});
 else if(!bundle&&window.starDuelAndroid?.watchGroups)restoreMobileGroups().catch(()=>{}).finally(cover);
 else if(startupGate.resumed){
  const saved=desktopArena&&window.starDuelPages.section?.();
  if(saved?.from!=='silk')return hall();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>silkHub.arrive(saved),{once:true});
  else silkHub.arrive(saved);
 }
 else cover();
}
if(typeof starBridge!=='undefined'&&starBridge){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',starBridge.start,{once:true});else starBridge.start();
}else if(S.pictureRevision)restorePictureStore(enterClassroom);
else if(document.readyState!=='loading')enterClassroom();
else{
 let ready=false;
 const once=()=>{if(!ready){ready=true;enterClassroom()}};
 document.addEventListener('DOMContentLoaded',once,{once:true});
 setTimeout(once,16);
}
