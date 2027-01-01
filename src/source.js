// The source launcher owns 游戏文件/课堂数据 and exposes it only to this
// loopback page. Normal edits save there without asking the teacher for a path.
function openSourceData(id){
 const token=new URLSearchParams(location.search).get('token')||'';
 let files=null,ready=false,starting=false,writing=false,heartbeat=0,misses=0;
 let warning='',notice='',pending=null,unsaved=false;
 let dirty=S.folderDraft&&typeof S.folderDraft==='object'?{...S.folderDraft}:{};
 const folderRefs=()=>[...classroomRefs(),S.rewards,S.rewardPublic!==false];
 let refs=folderRefs();
 try{
  if(location.protocol==='http:'&&location.hostname==='127.0.0.1')files=openSourceServer(classroomFormat(),token);
  else warning='请双击外层「启动星穹对决.exe」。直接打开 index.html 时，题库和名单无法写入当前文件夹。';
 }catch(err){warning=err.message}
 const keys=['banks','roster'];
 const value=key=>key==='banks'?bankFields(S):classroomFields(S);
 const initial={banks:{decks:[],unitChanges:{},current:units[0].id},roster:{classes:[],lastClass:''}};
 const changed=(fields=dirty)=>keys.some(key=>fields[key]);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function pendingChanges(next){
  const fields={...dirty};
  if(next.slice(0,3).some((v,i)=>v!==refs[i]))fields.banks=true;
  if(next.slice(3).some((v,i)=>v!==refs[i+3]))fields.roster=true;
  return fields;
 }
 function profile(strict=false){
  // A disconnected strict edit needs its recovery marker in the same local
  // write. Only track() may accept it after that write succeeds.
  const fields=!ready&&strict?pendingChanges(folderRefs()):dirty;
  const local={...S,folderDraft:!ready&&changed(fields)?fields:undefined};
  if(ready||!fields.banks)Object.assign(local,initial.banks);
  if(!ready&&fields.roster)return local;
  if(!ready&&!S.classes.length)return local;
  return classProfile(local,id,initial.roster);
 }
 function persistDraft(){
  try{
   if(typeof pictureStore!=='undefined')pictureStore.save(profile());
   else localStorage.setItem(storeKey,classroomJSON(profile()));
   unsaved=false;
  }
  catch{unsaved=changed()}
 }
 function apply(key,next){
  if(key==='banks')Object.assign(S,next);
  else{
   if(next.rewards)Object.assign(S,rewardFields(next));
   const migrated=installRoster(S,next,id);notice+=restoreClassProgress(S,id);
   pair=null;pairCounted=false;rollForm=undefined;
   return migrated;
  }
 }
 function status(){
  if(unsaved)return '未能写入文件夹或浏览器，请立即导出含名单的课件。';
  if(warning)return warning+(!ready&&changed()?' 修改暂存在本机，尚未写入文件夹。':'');
  if(starting)return '正在读取当前文件夹的课堂数据…';
  if(writing)return '正在保存题库、名单和奖惩，请稍候…';
  return ready?'题库、名单和奖惩已自动保存到「游戏文件 → 课堂数据」':'课堂数据尚未连接';
 }
 function banner(inClass=false,where='library'){
  if(ready&&!warning&&!starting)return '';
  let actions='';
  if(pending&&!starting){
   actions=btn('sourceChoice','使用文件夹资料','sm',where+':folder')+btn('sourceChoice','保存本机暂存','sm bad',where+':local');
  }else if(files&&!starting)actions=btn('retrySource','重试保存','sm',where);
  return '<div data-source-status="'+esc(where)+'" class="'+(inClass?'classStorage':'bankStorage')+' sourceStorage'+(warning?' warning':'')+'"><span role="status">'+esc(status())+'</span>'+actions+'</div>';
 }
 function refreshStatus(){
  for(const el of $$('[data-source-slot]'))el.innerHTML=banner(el.dataset.classList==='yes',el.dataset.sourceSlot);
 }
 function refreshView(where){
  if(screen==='modes')hall();else if(screen==='draw')drawRoom();else if(screen==='home'||screen==='party')home();
  else if(screen==='cover')cover();
  if(where==='library')return act.library();
  if(where){
   if(where==='edit')rollForm={...rollData()};
   if(where==='quick'&&setup){setup.bank=deck().id;delete setup.student}
   return act.classroomList(where);
  }
 }
 function stopHeartbeat(){clearInterval(heartbeat);heartbeat=0}
 function keepAlive(){
  stopHeartbeat();
  heartbeat=setInterval(async()=>{
   if(!files||writing||starting)return;
   if(await files.ping()){misses=0;return}
   if(++misses<2||writing||starting)return;
   stopHeartbeat();ready=false;warning='源码版启动服务已停止，请先导出课件，再从外层启动程序打开。';
   refreshStatus();say(status(),7000);
  },30000);
 }
 async function finishLoad(disk,choice=''){
  const local={banks:value('banks'),roster:value('roster')};
  // Source profiles already have a unique per-folder ID. Promote an older
  // local prize list without carrying any of the draw records.
  const upgradeRewards=!dirty.roster&&!disk.roster?.rewards&&customRewards(S);
  const conflicts=keys.filter(key=>dirty[key]&&disk[key]&&!same(local[key],disk[key]));
  if(conflicts.length&&!choice){
   pending=disk;ready=false;
   warning='上次有未写入的修改，与当前文件夹不同。请先导出课件备份，再选择保留哪一份。';
   persistDraft();return false;
  }
  const writes={},incoming={};
  for(const key of keys){
   if(conflicts.includes(key)){
    if(choice==='local')writes[key]=local[key];
    else if(key==='roster'&&!disk.roster.rewards){
     // A legacy roster has no prize settings. Clear the rejected draft before
     // caching this choice, or the next startup will migrate it into the folder.
     incoming.roster={...disk.roster,rewards:DEFAULT_REWARDS(),rewardPublic:true};
    }else incoming[key]=disk[key];
   }else if(dirty[key]){
    if(disk[key])incoming[key]=disk[key];else writes[key]=local[key];
   }else if(disk[key])incoming[key]=disk[key];
   else incoming[key]=writes[key]=initial[key];
  }
  if(upgradeRewards)writes.roster=incoming.roster={...incoming.roster,...rewardFields(S)};
  if(disk.backup&&!writes.banks)writes.banks=disk.banks;
  if(Object.keys(writes).length)await files.save(writes);
  notice=disk.backup?'题库主文件异常，已修复。请核对题目。':'';
  for(const key of keys)if(incoming[key]&&apply(key,incoming[key])){
   dirty.roster=true;await files.save({roster:value('roster')});
  }
  ready=true;pending=null;warning='';dirty={};refs=folderRefs();misses=0;
  persistDraft();return true;
 }
 async function start(){
  if(starting||writing)return false;
  if(!files){refreshStatus();return false}
  starting=true;warning='';pending=null;refreshStatus();keepAlive();
  try{return await finishLoad(await files.load())}
  catch(err){ready=false;warning=err.message;persistDraft();return false}
  finally{starting=false;refreshStatus()}
 }
 async function choosePending(choice){
  if(!pending||starting||writing)return false;
  starting=true;warning='';refreshStatus();
  try{return await finishLoad(pending,choice)}
  catch(err){ready=false;pending=null;warning=err.message;persistDraft();return false}
  finally{starting=false;refreshStatus()}
 }
 async function flush(){
  if(writing||!ready||!changed())return;
  writing=true;
  try{
   while(ready&&changed()){
    const batch=dirty;dirty={};
    const changes=Object.fromEntries(keys.filter(key=>batch[key]).map(key=>[key,value(key)]));
    try{await files.save(changes)}
    catch(err){dirty={...batch,...dirty};throw err}
   }
  }catch(err){
   ready=false;warning=err.message;persistDraft();
  }finally{
   writing=false;refreshStatus();
   if(!ready||toast.textContent.startsWith('正在保存题库'))say(status(),ready?2400:7500);
  }
 }
 function track(){
  const next=folderRefs();
  dirty=pendingChanges(next);
  refs=next;
  if(!changed())return false;
  if(!ready){queueMicrotask(()=>say(status(),7000));return false}
  flush();return true;
 }
 function waitForData(){
  panel('课堂数据','<p>正在核对题库和班级名单…</p>','',{size:'small',block:true,nox:true,close:()=>{}});
 }
 act.retrySource=async where=>{waitForData();const ok=await start();refreshView(where);say(ok&&notice||status(),ok&&!notice?3000:6500)};
 act.sourceChoice=async input=>{
  const split=input.lastIndexOf(':'),where=input.slice(0,split),choice=input.slice(split+1);
  waitForData();const ok=await choosePending(choice);refreshView(where);say(ok&&notice||status(),ok&&!notice?3500:6500);
 };
 function announce(){if(warning||notice)setTimeout(()=>say(warning?status():notice,warning?7500:5000),80)}
 function cached(ok){unsaved=!ok&&!ready&&changed()}
 return {start,track,profile,banner,status,cached,connected:()=>ready,busy:()=>starting||writing||unsaved,announce};
}
