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
function classGroupMap(s){
 const byClass=new Map();
 for(const set of [s.groups,...(Array.isArray(s.groupSets)?s.groupSets:[])]){
  const id=set?.[0]?.classId;
  if(id&&Array.isArray(set)&&!byClass.has(id))byClass.set(id,set);
 }
 return byClass;
}
// Export only the saved class teams. A roster can shrink before the teacher
// next opens the group editor. Never carry a deleted pupil or a custom team.
function rosterFields(s){
 const saved=classGroupMap(s);
 const classes=(s.classes||[]).map(({id,label,people})=>{
  const c={id,label,people},set=saved.get(id);
  if(set){
   const available=new Set(people),groups=[];
   for(const g of set){
    if(g?.classId!==id||!Array.isArray(g.members))continue;
    const members=g.members.filter(n=>available.delete(n));
    if(members.length)groups.push({name:g.name,members});
   }
   if(groups.length>=2)c.fixedGroups=groups;
  }
  return c;
 });
 return {classes,lastClass:classes.some(c=>c.id===s.lastClass)?s.lastClass:classes[0]?.id||''};
}
// An imported course gets new class IDs. Rebind by the enclosing class,
// not by its display label, a group name or a student's name alone.
function activateClassGroups(state,sets,selected,replace=false){
 const ids=new Set(sets.map(set=>set[0].classId));
 const keep=[state.groups,...(Array.isArray(state.groupSets)?state.groupSets:[])].filter(set=>Array.isArray(set)&&set.length&&
  !ids.has(set[0]?.classId)&&(!replace||!set[0]?.classId));
 const first=sets.find(set=>set[0].classId===selected)||(!replace||!selected?sets[0]:null);
 if(first){
  state.groups=first;
  state.groupSets=sets.filter(set=>set!==first).concat(keep);
  state.useGroups=true;
 }else if(replace){
  state.groups=keep.shift();state.groupSets=sets.concat(keep);state.useGroups=false;
 }
}
// Selecting an ungrouped class must park the previous class's teams too.
// Leave custom (non-class) teams available, but don't enable them on a switch.
function selectRosterGroups(state,id){
 const groups=classGroupMap(state).get(id);
 if(groups){
  if(groups!==state.groups)activateClassGroups(state,[groups],id);
  return;
 }
 if(state.groups?.[0]?.classId){
  const sets=[state.groups,...(state.groupSets||[])];
  const custom=sets.find(set=>set?.length&&!set[0]?.classId);
  state.groups=custom||DEFAULT_GROUPS();
  state.groupSets=sets.filter(set=>set!==custom);
  state.useGroups=false;
 }
}
function rosterGroupSet(id,groups,previous){
 return groups.map(({name,members},i)=>{
  const old=previous?.find(g=>g?.name===name);
  const same=Array.isArray(old?.members)&&old.members.length===members.length&&old.members.every((n,k)=>n===members[k]);
  return {id:'g'+(i+1),classId:id,name,members:members.slice(),played:same&&Array.isArray(old.played)?old.played.filter(n=>members.includes(n)):[]};
 });
}
function installRoster(state,roster,diskId){
 const local=diskId&&state.portableProgress?.id===diskId?classGroupMap(state):new Map();
 const sets=[];
 let migrated=false;
 state.classes=roster.classes.map(c=>{
  let {id,label,people,fixedGroups}=c;
  const prior=local.get(id);
  // A 7.0.0 folder did not store groups. Recover only on the original PC
  // with the same folder identity and matching, ordered class roster.
  if(!fixedGroups&&prior&&!state.portableProgress?.fixed){
   const record=state.portableProgress.records?.[id];
   const exact=(!record||record.count===people.length&&record.stamp===rosterStamp(people))&&
    prior.every(g=>g?.classId===id&&Array.isArray(g.members));
   if(exact){
    try{
     const fields=prior.map(({name,members})=>({name,members}));
     fixedGroups=checkedFixedGroups(fields,people);migrated=true;
    }catch{} // A stale or malformed local draft cannot overwrite the folder.
   }
  }
  if(fixedGroups)sets.push(rosterGroupSet(id,fixedGroups,prior));
  return c.fixedGroups?{id,label,people}:c;
 });
 state.lastClass=roster.lastClass;
 const previous=state.groups?.[0]?.classId,wasFixed=state.useGroups;
 activateClassGroups(state,sets,state.lastClass,true);
 if(local.has(previous)&&state.groups?.[0]?.classId===previous&&wasFixed===false)state.useGroups=false;
 return migrated;
}
// Only hydrate the embedded roster on first use. Later openings must keep
// changes saved under this lesson's local profile.
if(bundle?.roster&&S.classes===bundle.roster.classes)installRoster(S,bundle.roster);
// Share the existing BOSS stamp. One marker covers the ordered class, not individual names.
function rosterStamp(people){
 let stamp=2166136261;
 for(const name of people)for(let j=0;j<=name.length;j++)stamp=Math.imul(stamp^(name.charCodeAt(j)||0),16777619)>>>0;
 return stamp;
}
// A second PC can edit a folder without changing class IDs or head counts.
// Only use local indices when the entire ordered roster still matches.
function restoreClassProgress(state,id){
 if(state.roll?.classId)state.roll=undefined;
 const memory=state.portableProgress;
 if(memory?.id!==id)return '';
 let reset=false;
 for(const c of state.classes){
  const p=memory.records?.[c.id];if(!p)continue;
  if(p.count===c.people.length&&p.stamp===rosterStamp(c.people)&&Array.isArray(p.used)&&Array.isArray(p.absent)){
   const names=indices=>indices.filter(i=>Number.isInteger(i)&&i>=0&&i<c.people.length).map(i=>c.people[i]);
   c.progress={round:p.round,used:names(p.used),absent:names(p.absent).join('、')};
  }else{
   delete c.progress;
   if(p.used?.length||p.absent?.length||p.round>1)reset=true;
  }
  if(p.playing)state.roll={round:1,used:[],absent:'',...c.progress,single:!!p.single||c.people.length===1,
   type:'names',first:1,last:40,names:c.people.join('\n'),classId:c.id,classTitle:c.label};
 }
 return reset?'名单有变动或来自旧版，相关班级已重新开始抽签，请核对排除名单。':'';
}
function classProfile(s,id,host){
 const records={};
 for(const c of s.classes||[]){
  const playing=s.roll?.classId===c.id,p=playing?s.roll:c.progress;
  if(!p)continue;
  const positions=new Map(c.people.map((name,i)=>[name,i]));
  const ids=names=>(Array.isArray(names)?names:[]).map(n=>{
   const i=positions.get(n);
   if(i!==undefined)return i;
   const key=norm(n);
   return c.people.findIndex(name=>norm(name)===key);
  }).filter(i=>i>=0);
  records[c.id]={count:c.people.length,stamp:rosterStamp(c.people),round:p.round,used:ids(p.used),absent:ids(splitNames(p.absent)),playing,single:!!p.single};
 }
 return {...s,classes:host.classes,lastClass:host.lastClass,roll:s.roll?.classId?host.roll:s.roll,
  portableProgress:{id,records,fixed:true}};
}
// Wheel settings share the small classroom file, even when there are no pupils.
// Keep rosterFields itself strictly roster-only for anonymous exports and mobile backups.
function classroomFields(state,includeRewards=true){
 return {...rosterFields(state),...(includeRewards?rewardFields(state):{})};
}
function openPortableClasses(bridge,state){
 if(!bridge)return null;
 let disk;
 try{disk=bridge.load()}catch{disk={status:'unavailable'}}
 const host={classes:state.classes||[],lastClass:state.lastClass,roll:state.roll};
 const localRewards={rewards:state.rewards,rewardPublic:state.rewardPublic};
 let carryRewards=disk.status==='new'&&!state.portableProgress;
 const localDraft='starDuel.pendingClasses.'+disk.id;
 let active=!!disk.data,previous=state.classes,selected=state.lastClass,warning='',draft=false,unsaved=false,migrated=false;
 if(!disk.token)warning='随身班级文件无法读取，原文件已保留。当前仅使用本机名单和奖惩。';
 if(active){
  let incoming=JSON.parse(disk.data);
  try{
   const cached=JSON.parse(localStorage.getItem(localDraft));
   if(cached?.token===disk.token&&Array.isArray(cached.roster?.classes)){
    // Drafts written by an older build have no prize fields.
    if(cached.roster.rewards)checkedRewards(cached.roster);
    incoming={...incoming,...cached.roster};draft=unsaved=true;warning='已恢复暂存的课堂设置，请重试保存，确认成功后再复制。';
   }
  }catch{}
  // Upgrade a legacy folder only from its matching profile. A visiting USB
  // folder must neither overwrite this PC's own pool nor collect it on a roster edit.
  if(incoming.rewards){
   Object.assign(state,rewardFields(incoming));carryRewards=true;
  }else if(state.portableProgress?.id===disk.id&&!state.portableProgress.rewardChecked&&customRewards(state)){
   carryRewards=migrated=true;
  }
  migrated=installRoster(state,incoming,disk.id)||migrated;previous=state.classes;selected=state.lastClass;
  const notice=restoreClassProgress(state,disk.id);
  if(notice&&!warning&&!portableBanks?.status().warning)queueMicrotask(()=>say(notice,6500));
 }
 const activeGroups=()=>state.groups?.[0]?.classId?state.groups:null;
 let previousGroups=activeGroups(),previousSets=state.groupSets;
 let lastRewards=state.rewards,lastPublic=state.rewardPublic;
 function profile(s){
  if(!active)return {...s,...localRewards};
  const local=classProfile(s,disk.id,host);
  local.portableProgress.rewardChecked=true;
  return Object.assign(local,localRewards);
 }
 function write(force=false,strict=false){
  const prizes=lastRewards!==state.rewards||lastPublic!==state.rewardPublic;
  const changed=previousGroups!==activeGroups()||previousSets!==state.groupSets;
  if(previous!==state.classes||changed)unsaved=true;
  if(!disk.token){
   if(prizes&&strict){
    warning='随身班级文件无法读取，奖惩未保存。请复制清单后检查文件。';
    return false;
   }
   if(prizes)unsaved=true;
   return;
  }
  if(!force&&!changed&&!prizes&&previous===state.classes&&selected===state.lastClass)return;
  const roster=classroomFields(state,carryRewards||prizes);let res;
  try{res=bridge.save(JSON.stringify(roster))}catch{res={status:'unavailable'}}
  if(res.status!=='ok'&&strict&&prizes){
   // The editor still owns the unsaved text. Never replay a rejected edit as a draft.
   warning=res.status==='changed'?'其他窗口已更新随身班级，请复制奖惩内容后重新打开游戏。':'奖惩未写入随身班级，请检查文件夹写入权限后重试。';
   return false;
  }
  previous=state.classes;selected=state.lastClass;previousGroups=activeGroups();previousSets=state.groupSets;
  lastRewards=state.rewards;lastPublic=state.rewardPublic;
  if(prizes){carryRewards=true;unsaved=true}
  if(res.status==='ok'){
   if(draft)try{localStorage.removeItem(localDraft)}catch{}
   disk=res;active=true;draft=unsaved=false;warning='';return true;
  }
  warning=res.status==='changed'?'随身班级已在其他窗口更改，请先导出含名单和奖惩的课件。':'名单和奖惩未写入游戏文件夹，请检查可用空间和写入权限。';
  if(res.status==='unavailable'&&disk.status!=='new'){
   try{localStorage.setItem(localDraft,JSON.stringify({token:disk.token,roster}));draft=true;warning+='修改已暂存本机。'}catch{}
  }
  if(disk.status==='new')active=false;
  queueMicrotask(()=>say(warning+' 请勿直接复制。',6500));
 }
 // Seed even an empty roster so a copied folder cannot silently pick up a classroom PC's names.
 if(disk.status==='new'||migrated)write(true);
 return {profile,write,status:()=>({active,warning,ready:!!disk.token,unsaved})};
}
const portableClasses=openPortableClasses(!bundle&&window.starDuelClasses,S);
