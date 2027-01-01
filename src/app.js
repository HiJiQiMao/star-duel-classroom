
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const app=$('#app'), modal=$('#modal'), toast=$('#toast');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy=obj=>JSON.parse(JSON.stringify(obj)), uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function shuffle(arr){
 const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;
}
const idxList=n=>Array.from({length:n},(_,i)=>i), clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim();
const norm=v=>clean(v).normalize('NFKC').toLowerCase();
const builtins=@DECKS@;
const groups=@QUESTIONS@;
// Each row is [prompt, correct, ...distractors, note]. Built-in English distractors are sampled from the same level.
const units=makeUnits(@EXAMPLEBANK@);
const faces=['🦊','🐺','🐯','🐼','🦁','🐨','🐻','🐰','🐶','🐱','🐸','🐵','🦉','🐧','🐲','🐹','🦄','🐥','🐙','🐬'];
const sideLabel=['红方','蓝方'];
const defaults=i=>({name:['赤焰队','冰霜队'][i],hero:['nova00','nova03'][i],members:idxList(5).map(k=>({name:'',face:k*2+i}))});
// Keep a teacher's existing full-marks choice. Old portable lessons must also
// replay their original points game, even on a device set up for HP battles.
function duelPreferences(raw,legacyCourse=false){
 const r=raw||{},fallback=legacyCourse?'score':'hp';
 const pick=key=>['hp','score'].includes(r[key])?r[key]:fallback;
 return {duelFinish:r.duelFinish==='first'||(r.duelFinish==null&&r.finish==='first')?'first':pick('duelFinish'),
  rushFinish:pick('rushFinish'),soloFinish:pick('soloFinish')};
}
function relayPreference(r,legacyCourse=false){
 return ['hp','classic'].includes(r?.relayRule)?r.relayRule:legacyCourse?'classic':'hp';
}
const defaultRules={...duelPreferences(),chemLevel:'standard',chemBoard:'group',relayRule:'hp',finish:'score',partySize:3,pairSize:2,draft:'free',timer:90,goal:8,bombGoal:5,bossGoal:10,bossLevel:1,singleGoal:1,effects:true,stageStyle:"ring",illustrated:true,turns:false,pace:1,relaySize:3,relayHelp:true,relayChest:true,heroStyle:'real'};
const bundle=JSON.parse($('#pack').textContent);
// Source distributions reach the game only through their own launcher.
const sourceMarker=!bundle&&!window.starDuelBanks&&document.body?.dataset?.classroom;
const sourceID=sourceMarker;
const storeKey='starDuel.constellation.v1.'+(sourceID?'source.'+sourceID:bundle?.id||'local');
let profileAtOpen=null;
function initData(){
 const full=bundle?.library;
 const start={silkRules:bundle?.silkRules,unitChanges:full?.unitChanges||{},coverArt:bundle?.coverArt,partyHeroes:bundle?.partyHeroes,rewardPublic:bundle?.rewardPublic!==false,announcer:bundle?.announcer||'en',rules:{...defaultRules,...bundle?.rules,...duelPreferences(bundle?.rules,!!bundle),relayRule:relayPreference(bundle?.rules,!!bundle),effects:defaultRules.effects},sound:true,music:true,teams:bundle?.teams||[defaults(0),defaults(1)],decks:full?.decks||(bundle?.deck?[bundle.deck]:[]),current:full?.current??bundle?.deck?.id??units[0].id,history:[],classes:bundle?.roster?.classes||[],lastClass:bundle?.roster?.lastClass};
 if(bundle?.rewards!==undefined){
  try{Object.assign(start,checkedRewards(bundle))}
  catch{queueMicrotask(()=>say('课件中的奖惩清单无法读取，请核对抽奖设置。',6500))}
 }
 try{
  profileAtOpen=localStorage.getItem(storeKey);
  const s=JSON.parse(profileAtOpen);if(s&&Array.isArray(s.teams)&&s.teams.length===2&&Array.isArray(s.decks)){
   if(!Array.isArray(s.history))s.history=[];
   if(!Array.isArray(s.classes))s.classes=start.classes;
   if(!s.unitChanges||typeof s.unitChanges!=='object')s.unitChanges=start.unitChanges;
   // A saved course already owns its embedded material. References are local to this unique course ID.
   if(s.embeddedBanks===bundle?.id&&s.embeddedBanks){
    for(let i=0;i<s.decks.length;i++)if(s.decks[i]?.embedded===true){
     const d=start.decks.find(x=>x.id===s.decks[i].id);if(!d)return start;
     s.decks[i]=d;
    }
    for(const [id,d] of Object.entries(s.unitChanges||{}))if(d?.embedded===true)s.unitChanges[id]=start.unitChanges[id];
    delete s.embeddedBanks;
   }
   return {...start,...s,music:s.music??(s.sound!==false),rules:{...defaultRules,...s.rules,...duelPreferences(s.rules,!!bundle),relayRule:relayPreference(s.rules,!!bundle)}};
  }
 }catch{}
 // First use only. A saved motion preference (including legacy effects) wins.
 if(window.starDuelAndroid?.lightStart)start.motion='lite';
 return start;
}
let S=initData(),screen='',msgTimer,exitModal=()=>{},ignoreClose=false;
ensureRewards();
if(!['zh','en','off'].includes(S.announcer))S.announcer='en';
// Older lessons and profiles can request retired or legacy stages. Always use the ring arena.
if(S.rules.stageStyle!=='ring')S.rules.stageStyle='ring';
delete S.rules.cutin;
// Original units remain immutable. A local override replaces a unit by id, null removes it.
const emptyDeck={id:'',name:'请选择题库',tag:'',list:[]};
const baseDeck=id=>units.find(d=>d.id===id);
function availableDecks(state){
 const changes=state.unitChanges||{};
 return [...state.decks,...units.map(d=>Object.prototype.hasOwnProperty.call(changes,d.id)?changes[d.id]:d).filter(Boolean)];
}
// Edits and undo replace the affected collection. Selection changes need
// only an ID lookup and never invalidate the bank catalogue.
let catalogue;
function decks(){
 if(catalogue?.custom!==S.decks||catalogue?.changes!==S.unitChanges){
  const list=availableDecks(S);
  catalogue={custom:S.decks,changes:S.unitChanges,list,byID:new Map(list.map(d=>[d.id,d]))};
   if(!catalogue.byID.has(S.current))S.current=list[0]?.id||'';
 }
 return catalogue.list;
}
function deckById(id){decks();return catalogue.byID.get(id)}
function deck(){return deckById(S.current)||catalogue.list[0]||emptyDeck}
const nameOf=(team,i)=>team.members[i].name||((i+1)+' 号选手');
const act=Object.create(null);
const desktopArena=!!window.starDuelPages&&document.body?.dataset?.teacher===undefined;
const pageSize=32;
const isBuilt=d=>units.includes(d);
// Coalesce successive avatar changes, especially with large lesson banks. Other settings still save immediately.
let selectionSave=0;
function saveSelection(){
 clearTimeout(selectionSave);selectionSave=setTimeout(save,180);
}
function flushSelection(){if(selectionSave)save()}
window.addEventListener('pagehide',flushSelection);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSelection()});
// Keep the legacy single-key JSON format and its atomic write. Only immutable
// deck and report snapshots can reuse their serialized text across saves.
const savedBlocks=new WeakMap();
function blockJSON(value){
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 let text=savedBlocks.get(value);
 if(text===undefined){text=JSON.stringify(value);savedBlocks.set(value,text)}
 return text;
}
function classroomJSON(state){
 const {decks,unitChanges,history,...settings}=state;
 const head=JSON.stringify(settings);
 const rows=list=>list.map(blockJSON).join(',');
 return head.slice(0,-1)+(head.length>2?',':'')+'"decks":['+rows(decks)+'],"unitChanges":'+blockJSON(unitChanges)+',"history":['+rows(history)+']}';
}
// Keep browser settings and history writable even when an embedded picture set exceeds localStorage.
const embeddedDecks=new Set(bundle?.library?.decks||(bundle?.deck?[bundle.deck]:[]));
const embeddedUnits=bundle?.library?.unitChanges||{};
function browserProfile(){
 if(!bundle?.id||!embeddedDecks.size&&!Object.keys(embeddedUnits).length)return S;
 const decks=S.decks.map(d=>embeddedDecks.has(d)?{id:d.id,embedded:true}:d);
 const unitChanges={...S.unitChanges};
 for(const id in unitChanges)if(unitChanges[id]&&unitChanges[id]===embeddedUnits[id])unitChanges[id]={id,embedded:true};
 return {...S,embeddedBanks:bundle.id,decks,unitChanges};
}
function save(requireProfile=false){
 clearTimeout(selectionSave);selectionSave=0;
 if(typeof starBridge!=='undefined'&&starBridge){starBridge.saved();return true}
 portableBanks?.write();
 // Strict edits (especially team changes) can roll back on profile failure.
 // Do not publish the draft to the portable folder before that point.
 const rosterSaved=!requireProfile&&portableClasses?.write();
 const queued=!requireProfile&&sourceData?.track();
 const profile=portableBanks?portableBanks.profile():sourceData?sourceData.profile(requireProfile):browserProfile();
 try{
  const local=portableClasses?portableClasses.profile(profile):profile;
  if(typeof pictureStore!=='undefined')pictureStore.save(local,requireProfile===true);
  else localStorage.setItem(storeKey,classroomJSON(local));
  sourceData?.cached(true);
 }
 catch{
  if(!requireProfile)sourceData?.cached(false);
  // A successful roster or deck write cannot persist scores or prize settings.
  if(requireProfile===true){
   if(typeof pictureStore!=='undefined'&&pictureStore.blocked)queueMicrotask(()=>say(pictureSaveHint(false),7000));
   return false;
  }
  // A linked file is a separate save destination. Keep exactly the snapshot
  // queued for it, including deletes, undo, imports and edits.
  if(!portableBanks&&!sourceData&&typeof trackHTMLChanges==='function'&&trackHTMLChanges(false))return true;
  queueMicrotask(()=>{
   if(typeof pictureStore!=='undefined'&&pictureStore.blocked)return say(pictureSaveHint(false),7000);
   if(!modal.open||!modal.classList.contains('htmlReminder'))say(portableBanks||queued?'本机设置未保存，请检查可用空间。':'本机存储空间不足，请先导出课件和本场成绩。',5500);
  });
  return !!(rosterSaved||queued);
 }
 if(requireProfile){
  if(portableClasses?.write(false,true)===false)return false;
  sourceData?.track();
 }
 if(!portableBanks&&!sourceData&&typeof trackHTMLChanges==='function')trackHTMLChanges();
 return true;
}
function say(text,ms=2600){
 clearTimeout(msgTimer);
 (modal.open?modal:document.body).appendChild(toast);
 toast.textContent=text;toast.classList.add('show');
 msgTimer=setTimeout(()=>toast.classList.remove('show'),ms);
}
function setView(view,html){
 if(screen.startsWith('silk')&&!view.startsWith('silk'))silkHub.leave(view);
 const scrolled=window.scrollX||window.scrollY;
 if(view!=='modes')warmArtwork([]);
 if(view!=='arena')document.body.classList.remove('riverActive');
 rally.stop();
 theatre.clear();
 $$('.celebration').forEach(node=>node.remove());
 const previous=screen;clearShow();dismiss();screen=view;document.body.dataset.view=view;app.innerHTML=html;
 if(scrolled)window.scrollTo(0,0);
 if(view==='cover'||view==='modes')updatePasswordLock();
 syncMix();sceneMotion(view,previous);
}
// Release panel-owned resources on both close and replacement.
let disposePanel;
function dismiss(){
 disposePanel?.();disposePanel=null;
 if(modal.open)clearShow();
 clearTimeout(msgTimer);toast.classList.remove('show');document.body.appendChild(toast);
 if(modal.open){modal.close();if(screen==='dojo')theatre.resumeDemo()}
 modal.innerHTML='';exitModal=()=>{};ignoreClose=false;
}
function panel(title,body,foot='',opts={}){
 disposePanel?.();disposePanel=opts.dispose;
 const oldTop=modal.open&&opts.keep?modal.querySelector('.body')?.scrollTop:0;
 document.body.appendChild(toast);
 modal.className=opts.size||'';exitModal=opts.close||dismiss;ignoreClose=!!opts.block;
 modal.innerHTML=`<header class="dialogTop"><h2 id="modalTitle">${title}</h2>${opts.tools||''}${opts.nox?'':ib('close','close','关闭')}</header><div class="body">${body}</div>${foot?`<footer class="dialogFoot">${foot}</footer>`:''}`;
 if(!modal.open)modal.showModal();
 if(oldTop)modal.querySelector('.body').scrollTop=oldTop;
}
function confirmBox(title,content,yes,onYes,onNo,kind='primary',no='取消'){
 panel(esc(title),content,btn('close',no)+btn('yes',yes,kind),{size:'small',close:onNo||dismiss,block:true,
  dispose:()=>{if(act.yes===onYes)delete act.yes}});
 act.yes=onYes;
}
modal.addEventListener('cancel',e=>{e.preventDefault();exitModal()});
let outside=false;
modal.addEventListener('pointerdown',e=>{outside=e.target===modal});
modal.addEventListener('click',e=>{if(outside&&e.target===modal&&!ignoreClose)exitModal()});
act.close=()=>exitModal();
act.startupSettings=()=>startupGate.settings();
act.lockPage=()=>{stopVoice();rally.stop();startupGate.lock()};
function updatePasswordLock(){
 const tools=$('.cover .topbar .tools,.hall .topbar .tools');
 if(!tools)return;
 const current=tools.querySelector('[data-do="lockPage"]');
 if(!startupGate.enabled())current?.remove();
 else if(!current)tools.insertAdjacentHTML('afterbegin',ib('lockPage','padlock','立即锁定','','toolbar-btn pageLock'));
}
function passwordButton(){
 return btn('startupSettings',icon('padlock')+'<span>启动密码</span>','toolbar-btn passwordEntry','','title="启动密码" aria-label="启动密码"');
}
function btn(doWhat,label,cls='',val='',attr=''){
 return `<button type="button" class="btn ${cls}" data-do="${doWhat}" data-v="${esc(val)}" ${attr}>${label}</button>`;
}
function ib(what,ico,title,v='',cls=''){
 return btn(what,icon(ico),'square '+cls,v,`title="${esc(title)}" aria-label="${esc(title)}"`);
}
function toolsBar(help=true){
 return `<div class="tools">${help?btn('help',icon('help')+'<span>玩法说明</span>','toolbar-btn helpbtn','','aria-label="玩法说明"'):''}${audioButtons()}${document.fullscreenEnabled||document.webkitFullscreenEnabled?ib('full',fullscreen()?'shrink':'expand',fullscreen()?'退出全屏':'全屏显示','','toolbar-btn'):''}</div>`;
}
function fullscreen(){return document.fullscreenElement||document.webkitFullscreenElement}
function syncFull(){
 const el=$('[data-do="full"]');if(!el)return;
 el.innerHTML=icon(fullscreen()?'shrink':'expand');el.title=fullscreen()?'退出全屏':'全屏显示';el.setAttribute('aria-label',el.title);
}
document.addEventListener('fullscreenchange',syncFull);document.addEventListener('webkitfullscreenchange',syncFull);
act.full=async()=>{
 const root=document.documentElement;
 try{if(fullscreen()){await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)}
 catch{say('请尝试使用 F11 或系统全屏按钮')}
};
