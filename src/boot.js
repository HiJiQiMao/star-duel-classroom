const instant=new Set(['coverCast','trial','zoomProblem','mixInput','respond','pickPair','lock','pick','trySkill','startNow','place','placeGomoku','realm','surprise','partyPick','partyPage','partyLock','partyArrow','partyList','partyTry','partyRandom']);
document.addEventListener('contextmenu',e=>{if(e.target.closest('.stage button,#crop'))e.preventDefault()});
function getButton(e){const b=e.target.closest('button[data-do]');return b&&!b.disabled&&(!modal.open||modal.contains(b))?b:null}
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
 if(b.matches('.reading .ans,.reading .mixChoice,.pairTile.scrollText,.scrollGrid .pairTile')){held.set(e.pointerId,{b,x:e.clientX,y:e.clientY});return}
 e.preventDefault();act[b.dataset.do]?.(b.dataset.v,b,e);
});
document.addEventListener('click',e=>{
 const b=getButton(e);if(!b)return;const a=b.dataset.do;
 if(instant.has(a)&&e.detail>0&&window.PointerEvent)return;
 if(!instant.has(a)&&!['sound','music','enterGame','coverCast','voice','resume','again','retry','mode','hype','pickStyle','switchFirst','finishMode','rollSize','rollType','partySize','pairSize','partyStart','preset','choosePractice','previewCast','repeatCast'].includes(a))play('tap');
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
installArtwork();
requestAnimationFrame(()=>{
 if(window.requestIdleCallback)requestIdleCallback(prepareMixer,{timeout:650});
 else setTimeout(prepareMixer,40);
});
syncMotion();starlight();rally.apply();
if(sourceData)sourceData.start().finally(()=>{cover();sourceData.announce()});
else if(startupGate.resumed)hall();
else cover();
