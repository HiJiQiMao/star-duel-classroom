// Editor-only entry. There is no arena, mixer, animation clock or hero
// texture bank in this document. Only the active question and visible tiles
// request a decoded image from the browser.
function refreshSetup(){
 dismiss();
 app.innerHTML='<div id="prepHost"></div>';
 openPreparation();
}
function play(){}
const game=null;
const artURLs=new Map([['nova05',@TEACHERART@]]);
function clearShow(){}
function stopVoice(){}
function hall(){
 const drafts=[...prepSession.drafts.values()].map(b=>({...b,pics:[...b.pics]}));
 return switchDesktopPage(drafts.length||prepSession.loose.size?{drafts,loose:[...prepSession.loose]}:null);
}
function restorePreparation(){
 const saved=window.starDuelPages.scratch();
 if(!saved)return;
 prepSession.loose=new Map(saved.loose);
 for(const b of saved.drafts){
  const current=deckById(b.id);
  if(current&&JSON.stringify(current)===JSON.stringify(b.original))b.original=current;
  b.pics=new Map(b.pics);
  prepSession.drafts.set(b.id,b);
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-do]');
 if(!button||button.disabled||modal.open&&!modal.contains(button))return;
 act[button.dataset.do]?.(button.dataset.v,button,e);
});
function enterWorkbench(){
 restorePreparation();
 screen=document.body.dataset.view='prep';
 refreshSetup();
 const section=window.starDuelPages.section();
 if(section==='people')act.classroomList('prep');
 if(section==='banks')act.library();
}
if(S.pictureRevision)restorePictureStore(enterWorkbench);else enterWorkbench();
