// The Windows and Mac shells provide this bridge. HTML lessons keep their own storage.
function bankFields({decks,unitChanges,current}){return {decks,unitChanges,current}}
function openPortableBanks(bridge,state){
 if(!bridge)return null;
 const local=bankFields(state);
 let disk;
 try{disk=bridge.load()}catch{disk={status:'unavailable'}}
 const recoveryKey=disk.id?'starDuel.pending.'+disk.id:null;
 let last=null,warning='',pending=false,retry=false,unsaved=false;
 const notify=()=>queueMicrotask(()=>say(warning,7000));
 function remember(){
  last=bankFields(state);
 }
 function write(force=false){
  if(!force&&last&&last.decks===state.decks&&last.unitChanges===state.unitChanges&&last.current===state.current)return;
  if(last&&(last.decks!==state.decks||last.unitChanges!==state.unitChanges))unsaved=true;
  remember();
  if(!disk.token)return; // Unreadable files must not be replaced with a fresh local library.
  const json=JSON.stringify(last,typeof pictureReplacer==='function'?pictureReplacer:undefined);
  let result;
  try{result=bridge.save(json)}catch{result={status:'unavailable'}}
  retry=result.status==='unavailable';
  if(result.status==='ok'){
   disk=result;
   if(pending)try{localStorage.removeItem(recoveryKey)}catch{}
   pending=unsaved=false;warning='';
   return;
  }
  const reason=result.status==='changed'?'其他窗口已更改题库，请先导出课件再重开游戏。':
   result.status==='invalid'?'题库格式或大小超出限制，请导出课件。':'无法写入游戏文件夹，请检查 U 盘和写入权限。';
  warning=reason+'本次修改未随文件夹保存。';
  if(recoveryKey&&retry&&disk.status!=='new'){
   try{
    localStorage.setItem(recoveryKey,JSON.stringify({token:disk.token,banks:last}));
    pending=true;warning=reason+'修改暂存在本机，请重试保存。';
   }catch{warning=reason+'修改仅在当前窗口，请立即导出课件。'}
  }
  notify();
 }
 if(disk.data){
  const incoming=JSON.parse(disk.data);
  if(disk.lazyPictures)hydratePictureLinks(incoming);
  Object.assign(state,bankFields(incoming));
  if(disk.status==='backup'){
   warning='随身题库异常，已读取上一份备份。请核对题目后重新保存。';retry=true;
  }
  try{
   const draft=JSON.parse(localStorage.getItem(recoveryKey));
   if(draft&&draft.token===disk.token&&Array.isArray(draft.banks?.decks)&&draft.banks.unitChanges){
    Object.assign(state,bankFields(draft.banks));pending=unsaved=true;retry=true;
    warning='已恢复本机暂存的修改，尚未写入游戏文件夹。请在题库中重试保存。';
   }
  }catch{}
  remember();
 }else if(disk.status!=='new'){
  remember();
  warning='随身题库无法读取，已保留原文件。当前仅使用本机题库，请先备份再检查文件。';
 }
 if(warning)notify();
 if(disk.status==='new')write();
 return {
  write,
  // Keep the PC's previous banks untouched when opening a USB copy. Other settings remain local.
  profile:()=>disk.data||disk.status==='ok'?{...state,...local}:state,
  status:()=>({warning,retry,unsaved})
 };
}
const portableBanks=openPortableBanks(!bundle&&window.starDuelBanks,S);
function bankStorageBanner(){
 if(!portableBanks)return htmlStorageBanner();
 const {warning,retry}=portableBanks.status();
 if(!warning)return '';
 return '<div class="bankStorage warning" role="status"><span>'+esc(warning)+'</span>'+
  (retry?btn('retryBanks','重试保存','sm'):'')+'</div>';
}
act.retryBanks=()=>{
 portableBanks.write(true);
 library();
 if(!portableBanks.status().warning)say('题库已写入游戏文件夹');
};
// Roster files are separate, so a teacher can carry questions without any student names.
function rosterFields(s){
 const classes=(s.classes||[]).map(({id,label,people})=>({id,label,people}));
 return {classes,lastClass:classes.some(c=>c.id===s.lastClass)?s.lastClass:classes[0]?.id||''};
}
// Keep draw progress local. Indices let a folder reopen without caching a second list of names.
function restoreClassProgress(state,id){
 if(state.roll?.classId)state.roll=undefined;
 const memory=state.portableProgress;
 if(memory?.id!==id)return;
 for(const c of state.classes){
  const p=memory.records?.[c.id];if(!p||p.count!==c.people.length)continue;
  const names=indices=>indices.map(i=>c.people[i]).filter(Boolean);
  c.progress={round:p.round,used:names(p.used),absent:names(p.absent).join('、')};
  if(p.playing)state.roll={...c.progress,single:p.single,type:'names',first:1,last:40,names:c.people.join('\n'),classId:c.id,classTitle:c.label};
 }
}
function classProfile(s,id,host){
 const records={};
 for(const c of s.classes||[]){
  const playing=s.roll?.classId===c.id,p=playing?s.roll:c.progress;
  if(!p)continue;
  const ids=names=>names.map(n=>c.people.indexOf(n)).filter(i=>i>=0);
  records[c.id]={count:c.people.length,round:p.round,used:ids(p.used),absent:ids(splitNames(p.absent)),playing,single:!!p.single};
 }
 return {...s,classes:host.classes,lastClass:host.lastClass,roll:s.roll?.classId?host.roll:s.roll,
  portableProgress:{id,records}};
}
function openPortableClasses(bridge,state){
 if(!bridge)return null;
 let disk;
 try{disk=bridge.load()}catch{disk={status:'unavailable'}}
 const host={classes:state.classes||[],lastClass:state.lastClass,roll:state.roll};
 const localDraft='starDuel.pendingClasses.'+disk.id;
 let active=!!disk.data,previous=state.classes,selected=state.lastClass,warning='',draft=false,unsaved=false;
 if(!disk.token)warning='随身班级文件无法读取，原文件已保留。当前仅使用本机名单。';
 if(active){
  let incoming=JSON.parse(disk.data);
  try{
   const cached=JSON.parse(localStorage.getItem(localDraft));
   if(cached?.token===disk.token&&Array.isArray(cached.roster?.classes)){
    incoming=cached.roster;draft=unsaved=true;warning='已恢复暂存的名单，请重试保存，确认成功后再复制。';
   }
  }catch{}
  Object.assign(state,rosterFields(incoming));previous=state.classes;selected=state.lastClass;
  restoreClassProgress(state,disk.id);
 }
 function profile(s){
  return active?classProfile(s,disk.id,host):s;
 }
 function write(force=false){
  if(previous!==state.classes)unsaved=true;
  if(!disk.token||(!force&&previous===state.classes&&selected===state.lastClass))return;
  const roster=rosterFields(state);let res;
  try{res=bridge.save(JSON.stringify(roster))}catch{res={status:'unavailable'}}
  previous=state.classes;selected=state.lastClass;
  if(res.status==='ok'){
   if(draft)try{localStorage.removeItem(localDraft)}catch{}
   disk=res;active=true;draft=unsaved=false;warning='';return true;
  }
  warning=res.status==='changed'?'名单已在其他窗口更改，请先导出课件并勾选班级名单。':'名单未写入游戏文件夹，请检查可用空间和写入权限。';
  if(res.status==='unavailable'&&disk.status!=='new'){
   try{localStorage.setItem(localDraft,JSON.stringify({token:disk.token,roster}));draft=true;warning+='修改已暂存本机。'}catch{}
  }
  if(disk.status==='new')active=false;
  queueMicrotask(()=>say(warning+' 请勿直接复制。',6500));
 }
 // Seed even an empty roster so a copied folder cannot silently pick up a classroom PC's names.
 if(disk.status==='new')write(true);
 return {profile,write,status:()=>({active,warning,ready:!!disk.token,unsaved})};
}
const portableClasses=openPortableClasses(!bundle&&window.starDuelClasses,S);
