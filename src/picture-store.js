// The device profile stays backward compatible for ordinary lessons. Move
// original images, long question lists and large immutable report snapshots
// out of the synchronous settings key only after their IDB transaction commits.
function createPictureStore({open,storage,key,uid,encode,changed,snapshot=null,serialize=JSON.stringify,folder=false}){
 const ceiling=1792*1024,textCeiling=1024*1024,inlineFallback=4*1024*1024;
 const sizes=new WeakMap(),table='originals';
 let saved=new Map(),revision='',pending=false,queued=null,failed=false,blocked=false,restoring=false,conflict=false;
 const prefix=key+'::';
 let committed=null,activeWrite=null,recovery=null;
 const banks=state=>[...state.decks,...Object.values(state.unitChanges)].filter(Boolean);
 function bytesOf(bank){
  if(!bank.images)return 0;
  let n=sizes.get(bank.images);
  if(n==null){n=Object.values(bank.images).reduce((n,data)=>n+data.length,0);sizes.set(bank.images,n)}
  return n;
 }
 function database(){
  return new Promise((resolve,reject)=>{
   const req=open('starDuel.classroom.images',1);
   let done=false;
   const finish=value=>{
    if(done){value?.close();return}
    done=true;clearTimeout(timer);
    if(value)resolve(value);else reject(Error('无法打开浏览器图库'));
   };
   const timer=setTimeout(()=>finish(),12000);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(table))req.result.createObjectStore(table)};
   req.onerror=req.onblocked=()=>finish();req.onsuccess=()=>finish(req.result);
  });
 }
 async function transact(mode,action){
  const db=await database();
  try{
   await new Promise((resolve,reject)=>{
    const tx=db.transaction(table,mode);
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||Error('未完成图库事务'));
    try{action(tx.objectStore(table),tx)}catch(e){tx.abort();reject(e)}
   });
  }finally{db.close()}
 }
 function discard(ids){
  if(ids.length)transact('readwrite',store=>{for(const id of ids)store.delete(id)}).catch(()=>{});
 }
 // Only immutable arrays and completed reports can share an ID. The match
 // itself, filter results and the class roster are never used as storage keys.
 const measured=new WeakMap();
 function textSize(item){
  if(!item)return 0;
  let n=measured.get(item);
  if(n==null){n=serialize(item).length;measured.set(item,n)}
  return n;
 }
 function prepare(profile){
  const originals=new Map(),added=[];
  function record(value,type=''){
   let id=originals.get(value)||saved.get(value);
   if(!id){id=prefix+type+uid();added.push([id,type?serialize(value):value])}
   originals.set(value,id);return id;
  }
  function textRef(value,type){return [record(value,type),textSize(value)]}
  function packBanks(){
   const all=banks(profile),bytes=all.reduce((n,d)=>n+bytesOf(d),0),text=all.reduce((n,d)=>n+textSize(d.list),0);
   const pictures=bytes>=ceiling,lists=text>=textCeiling;
   const pack=d=>{
    if(!d||!(pictures&&d.images||lists&&d.list))return d;
    const item={...d};
    if(pictures&&d.images){
     delete item.images;
     item.pictureRefs=Object.entries(d.images).map(([name,src])=>[name,record(src),src.length]);
    }
    if(lists&&d.list){item.listRef=textRef(d.list,'rows/');item.list=[]}
    return item;
   };
   const decks=pictures||lists?profile.decks.map(pack):profile.decks;
   const unitChanges=pictures||lists?Object.fromEntries(Object.entries(profile.unitChanges).map(([id,d])=>[id,pack(d)])):profile.unitChanges;
   return {source:profile.decks,changes:profile.unitChanges,decks,unitChanges,bytes:bytes+text,records:new Map(originals)};
  }
  // Desktop and source editions keep the actual teaching material in their
  // own folder. Local reports use the same store on both desktop pages.
  let cache;
  if(!folder){
   if(committed&&profile.decks===committed.source&&profile.unitChanges===committed.changes){
    cache=committed;
    for(const [value,id] of cache.records)originals.set(value,id);
   }else cache=packBanks();
  }
  const history=profile.history||[],reports=history.reduce((n,item)=>n+textSize(item),0);
  const compact={...profile};
  if(cache){compact.decks=cache.decks;compact.unitChanges=cache.unitChanges}
  if(reports>=textCeiling){
   compact.reportRefs=history.map(report=>textRef(report,'report/'));compact.history=[];
  }
  if(originals.size)compact.pictureRevision=added.length||originals.size!==saved.size?uid():revision;
  return {compact,originals,added,bytes:(cache?.bytes||0)+reports,cache};
 }
 // A queued storage event may arrive after a tap. Compare the current value
 // too, including edits that reuse the same picture IDs or have no pictures.
 function setCurrent(profile){
  const text=encode(profile);
  if(conflict||storage.getItem(key)!==snapshot){conflict=true;throw Error('其他窗口更新了本机资料')}
  storage.setItem(key,text);snapshot=text;
 }
 function publish(plan){
  setCurrent(plan.compact);committed=plan.cache||null;
  const obsolete=[];
  for(const [src,id] of saved)if(!plan.originals.has(src))obsolete.push(id);
  saved=plan.originals;revision=plan.compact.pictureRevision||'';failed=false;
  discard(obsolete);
 }
 async function write(profile,plan){
  let wrote=false;
  try{
   if(plan.added.length){
    await transact('readwrite',store=>{for(const [id,src] of plan.added)store.add(src,id)});
    wrote=true;
   }
   // Switching a hero, sound, or class during a large write needs only the
   // new settings. A replacement bank, undo or fresh report needs a new plan.
   if(queued&&profile.decks===queued.decks&&profile.unitChanges===queued.unitChanges&&
     profile.history.length===queued.history.length&&profile.history.every((item,i)=>item===queued.history[i])){
    const {decks,unitChanges,history,pictureRevision,reportRefs}=plan.compact;
    plan.compact={...queued,decks,unitChanges,history,pictureRevision,reportRefs};
    profile=queued;queued=null;
   }
   if(queued){if(wrote)discard(plan.added.map(([id])=>id))}
   else publish(plan);
  }catch{
   if(wrote)discard(plan.added.map(([id])=>id));
   failed=true;
   if(!queued&&plan.bytes<=inlineFallback){
    try{publish({compact:profile,originals:new Map()})}catch{}
   }
  }
  if(queued){
   const next=queued;queued=null;
   return write(next,prepare(next));
  }
  pending=false;changed(!failed);
 }
 // Calls that require synchronous confirmation (rosters, draws, rewards) must
 // succeed on disk first. While pictures are pending, retain the previous banks.
 function save(profile,requireNow){
  try{return saveProfile(profile,requireNow)}
  catch(error){failed=true;throw error}
 }
 function saveProfile(profile,requireNow){
  if(blocked||restoring||conflict)throw Error('本机资料未就绪');
  // The history array is updated in place, its completed reports are immutable.
  profile={...profile,history:(profile.history||[]).slice()};
  if(pending){
   if(requireNow){
    const old=JSON.parse(snapshot||'null');
    const prior={...profile,decks:old?.decks||[],unitChanges:old?.unitChanges||{},current:old?.current||''};
    if(old?.pictureRevision)prior.pictureRevision=old.pictureRevision;
    // A roster, reward, or point change needs synchronous confirmation.
    // Keep the previous report index until the new records have committed.
    if(old?.reportRefs||profile.history.reduce((n,item)=>n+textSize(item),0)>=textCeiling){
     prior.history=old?.history||[];
     if(old?.reportRefs)prior.reportRefs=old.reportRefs;
    }
    setCurrent(prior);
   }
   queued=profile;return true;
  }
  const plan=prepare(profile);
  if(!plan.added.length){publish(plan);return true}
  if(requireNow){publish({compact:profile,originals:new Map()});return true}
  pending=true;failed=false;activeWrite=write(profile,plan);return true;
 }
 function hydrate(resolved){
  for(const [bank,images,list] of resolved){
   if(bank.pictureRefs){bank.images=images;delete bank.pictureRefs}
   if(list){bank.list=list;delete bank.listRef}
  }
 }
 async function restore(state){
  if(!state.pictureRevision)return true;
  restoring=true;recovery=null;
  const data=new Map(),resolved=[];
  try{
   const todo=folder?[]:banks(state).filter(d=>d.pictureRefs||d.listRef);
   const reports=state.reportRefs;
   if(reports&&(!Array.isArray(reports)||reports.length>30))throw Error('战报索引无效');
   await transact('readonly',store=>{
    function read(id,type=''){
     if(typeof id!=='string'||!id.startsWith(prefix+type))throw Error('本机资料索引不匹配');
     if(data.has(id))return;
     const req=store.get(id);data.set(id,null);req.onsuccess=()=>data.set(id,req.result);
    }
    for(const d of todo){
     for(const [,id] of d.pictureRefs||[])read(id);
     if(d.listRef)read(d.listRef[0],'rows/');
    }
    for(const [id] of reports||[])read(id,'report/');
   });
   const originals=new Map(),parsed=new Map();
   function unpack([id,n],list=false){
    const text=data.get(id);
    if(typeof text!=='string'||text.length!==n)throw Error('本机记录不完整');
    if(!parsed.has(id))parsed.set(id,JSON.parse(text));
    const value=parsed.get(id);
    if(list?!Array.isArray(value)||!value.every(Array.isArray):!Array.isArray(value?.sides)||!value.sides.every(s=>Array.isArray(s?.log)))throw Error('记录格式不正确');
    measured.set(value,n);originals.set(value,id);return value;
   }
   const history=[];
   for(const bank of todo){
    try{
     const images=Object.create(null);
     for(const [name,id,n] of bank.pictureRefs||[]){
      const src=data.get(id);
      if(typeof src!=='string'||src.length!==n||!/^data:image\/(png|jpeg|webp);base64,/.test(src))throw Error('无法还原原图');
      images[name]=src;originals.set(src,id);
     }
     resolved.push([bank,images,bank.listRef?unpack(bank.listRef,true):null]);
    }catch{/* Never expose a bank that is missing its rows or any picture. */}
   }
   for(const ref of reports||[]){try{history.push(unpack(ref))}catch{/* Keep other complete matches available for export. */}}
   if(resolved.length!==todo.length||history.length!==(reports?.length||0)){
    recovery={state,resolved,history};throw Error('本机记录不完整');
   }
   // Do not mutate the live profile until the entire load succeeds or the
   // teacher explicitly chooses a temporary lesson with writes disabled.
   hydrate(resolved);
   if(reports){state.history=history;delete state.reportRefs}
   saved=originals;revision=state.pictureRevision;delete state.pictureRevision;
   blocked=failed=false;return true;
  }catch{blocked=failed=true;return false}
  finally{restoring=false}
 }
 function temporary(state,backup={}){
  if(!blocked||restoring)return false;
  const complete=recovery?.state===state?recovery:null;
  if(complete)hydrate(complete.resolved);
  if(!folder){
   const missing=d=>d?.pictureRefs||d?.listRef;
   const previous=new Map((backup.decks||[]).map(d=>[d.id,d]));
   state.decks=state.decks.map(d=>missing(d)?previous.get(d.id):d).filter(Boolean);
   const changes={...state.unitChanges};
   for(const id in changes)if(missing(changes[id])){
    if(backup.unitChanges?.[id])changes[id]=backup.unitChanges[id];else delete changes[id];
   }
   state.unitChanges=changes;
  }
  if(state.reportRefs)state.history=complete?.history||[];
  delete state.reportRefs;delete state.pictureRevision;recovery=null;
  // blocked stays set: neither a settings change nor a finished match may
  // replace the original index or trigger cleanup of the unavailable data.
  return true;
 }
 function externalChange(text){
  if(text!==snapshot)conflict=true;
 }
 // The wardrobe is stored separately. Reject an obsolete roster before
 // writing that second key, even if the storage event is still queued.
 function isCurrent(){
  if(blocked||conflict||restoring)return false;
  try{externalChange(storage.getItem(key));return !conflict}catch{return false}
 }
 return {restore,temporary,save,externalChange,isCurrent,settled:()=>activeWrite,get conflict(){return conflict},get pending(){return pending},get failed(){return failed},get blocked(){return blocked||conflict}};
}
const pictureStore=createPictureStore({
 open:(...args)=>window.indexedDB.open(...args),storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},
 key:storeKey,uid,encode:classroomJSON,snapshot:profileAtOpen,serialize:blockJSON,folder:!!(sourceID||!bundle&&(window.starDuelBanks||window.starDuelClasses)),
 changed:ok=>{
  if(portableBanks||portableClasses||sourceData){
   sourceData?.cached(ok);
   if(!ok)say('本机记录未保存，请先导出本场成绩并检查存储空间。',7000);
   return;
  }
  webSave.localFull=!ok;
  for(const el of $$('[data-image-write]'))el.textContent=pictureSaveHint(ok);
  if(!ok&&!webSave.handle&&!$('.htmlReminder'))say(pictureSaveHint(false),7000);
  showWebStatus();
 }
});
profileAtOpen=null;
window.addEventListener('storage',e=>{
 if(e.key!==storeKey&&e.key!==null)return;
 if(e.storageArea===localStorage)pictureStore.externalChange(e.newValue);
});
function pictureSaveHint(ok){
 if(pictureStore.conflict)return '其他窗口已更新本机资料。这里的修改未写入，请先导出新 HTML，再重新打开。';
 if(pictureStore.blocked)return '本机资料暂时无法读取。本次修改未覆盖旧资料，请先导出课件和成绩。';
 if(pictureStore.pending)return '正在保存本机题库、原图或战报，请先不要关闭页面。';
 return ok?'这次导入的资料只保存在本机浏览器里，原 HTML 文件还没更新。':'本机保存失败，新资料仅在当前页面。请先导出课件和本场成绩。';
}
async function restorePictureStore(start){
 app.innerHTML='<main class="imageRecovery" role="status">正在读取本机课堂资料…</main>';
 if(await pictureStore.restore(S))return start();
 const text=!!S.reportRefs||[...S.decks,...Object.values(S.unitChanges)].some(d=>d?.listRef);
 const folder=!!(portableBanks||portableClasses||sourceData);
 const retry=btn('reloadImages','重试读取','primary');
 const proceed=btn('temporaryLesson','临时上课');
 const detail=folder?'题库和名单仍由课堂数据文件夹管理。临时上课时，战报、积分和设置不会保存到本机。':'临时上课只使用能完整读取的资料，本次修改不会覆盖本机记录。';
 app.innerHTML=`<main class="imageRecovery"><h2>暂时没能读取本机${text?'课堂资料':'原图'}</h2><p>原来的记录已保留。请检查存储空间，再重试读取。</p><p>${detail}离开前请导出成绩。</p><div>${retry}${proceed}</div></main>`;
 act.reloadImages=()=>restorePictureStore(start);
 act.temporaryLesson=()=>{
  if(!pictureStore.temporary(S,bundle?.library||{decks:bundle?.deck?[bundle.deck]:[]}))return;
  if(!folder)webSave.localFull=true;
  start();say('临时上课 · '+detail+'离开前请导出成绩。',7500);
 };
}
