// The cover stays a free-play space. A class only starts from the separate
// mode in the hall. The large fitting-room closure is created on first use.
function silkPoster(){
 return `<img class="silkPoster" loading="lazy" decoding="async" draggable="false" alt="" src="${mediaData('@SILKPOSTER@')}">`;
}
function silkGate(){
 const m=silkMode;
 return `<button type="button" class="journeyGate silkGate" data-do="silkSetup" aria-label="${m.name}，${m.tag}，${m.short}">
 <span class="journeyScene" aria-hidden="true">${silkPoster()}<i class="journeyArc"></i></span>
 <span class="gateLabel"><small>${icon(m.icon)}${m.tag}</small><b>${m.name}</b><span>${m.short}</span></span>
 <span class="journeyHint">${icon('right')}</span></button>`;
}
act.experience=()=>{
 if(screen!=='cover')return;
 const h=coverPair()[0];
 panel(icon('spark')+'体验馆',`<div class="experienceDoors">
  <button type="button" data-do="dojo" data-v="experience"><span class="experienceArt ${h.id}"></span>
   <span><strong>${icon('flame')}演武场</strong><small>选英雄，试放招式</small></span>${icon('right')}</button>
  <button type="button" data-do="silkTrial">${silkPoster()}
   <span><strong>${icon('spark')}试衣间</strong><small>挑角色，自由搭配</small></span>${icon('right')}</button>
 </div>`, '', {size:'experienceBox'});
};
const silkHub=(()=>{
 let room,style;
 function load(){
  if(!room)room=createSilk();
  if(!style){style=document.createElement('style');style.textContent=@SILKCSS@}
  if(!style.isConnected)document.body.appendChild(style);
 }
 act.silkCharm=()=>{
  if(!$('.hkTabs'))return;
  load();room.archive('style',()=>{
   if(!screen.startsWith('silk')){room.release();style.remove()}
   renderLeaderboardModal();
  });
 };
 function open(trial=false,saved){
  stopGame();stopRolling();load();
  mode='silk';
  if(trial)room.trial();else room.setup(saved);
 }
 act.silkSetup=()=>open();
 act.silkTrial=()=>open(true);
 return {
  refresh:()=>open(),
  roster:numbered=>room?.roster(numbered),
  departure:section=>room?.departure(section)||section,
  arrive:saved=>open(false,saved),
  leave(view){room?.leave(view);style?.remove()},
  key(e){room?.key(e)},paused:()=>!!room?.paused(),
  quantity(d){return room?.quantity(d)||''},
 };
})();
function createSilk(){
 const {people:PEOPLE,fit:FIT}=@SILKMODELS@;
 @SILKSOURCE@
 if(typeof starBridge!=='undefined'&&starBridge)starBridge.unlock(inventoryKeys(),cleanRecord);
 return {setup:showSetup,roster:n=>{if(setupReady())desk.numbers=n},trial:startTrial,archive:act.silkArchive,release:releaseImages,leave:leaveSilk,key:silkKeydown,paused:()=>!!match?.paused,quantity,
  departure:section=>({section,from:'silk',id:desk?.roster?.id,names:desk?.names.slice()})};
}
