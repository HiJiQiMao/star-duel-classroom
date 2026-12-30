// The Android build places this script outside #engine. A lesson exported from
// the app has no channel, device state or dependency on the Android runtime.
(() => {
 'use strict';
 // Leave all subsequent choices to the game's normal per-device settings.
 const lightStart=navigator.deviceMemory<=2||navigator.hardwareConcurrency<=4;
 const maxLesson=Number(document.currentScript.dataset.lessonLimit);
 const style=document.createElement('style');
 style.textContent=`body.lite #modal::backdrop,body.lite dialog::backdrop{backdrop-filter:none;background:#050a1bd9}
 body.lite :is(.cover,.hall,.silkPage) *{backdrop-filter:none!important}`;
 document.head.appendChild(style);
 const lockKey='star-duel.android.lock.v1';
 window.starDuelLock={
  read:()=>({ok:true,raw:localStorage.getItem(lockKey)}),
  save({expected,next}){
   if(localStorage.getItem(lockKey)!==expected)return {ok:false,changed:true};
   if(next===null)localStorage.removeItem(lockKey);else localStorage.setItem(lockKey,next);
   return {ok:true,raw:localStorage.getItem(lockKey)};
  }
 };
 const notice=text=>{
  const node=document.getElementById('toast');
  if(!node)return;
  (document.querySelector('dialog[open]')||document.body).appendChild(node);
  node.textContent=text;node.classList.add('show');
  setTimeout(()=>{if(node.textContent===text)node.classList.remove('show')},4200);
  return false;
 };
 let port,transfer;
 function save(name,blob,lesson=false){
  if(!port)return notice('文件服务尚未就绪，请稍后重试');
  if(transfer)return notice('请先完成上一份文件的保存');
  if(!blob.size||blob.size>256*1024*1024)return notice('文件为空或超过 256 MB，请分批导出');
  if(lesson&&blob.size>maxLesson)return notice('完整网页过大，请改用 JSON 或分批导出');
  const ext=name.match(/\.[a-z0-9]+$/i)?.[0]||'';
  const stem=name.slice(0,name.length-ext.length).replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g,'_');
  // 60 Unicode characters fit Android's 255-byte limit even for emoji.
  name=Array.from(stem).slice(0,60).join('').slice(0,88).replace(/[\ud800-\udbff]$/,'')+ext;
  transfer={blob,offset:0};
  try{port.postMessage(JSON.stringify({name,size:blob.size,lesson}));return true}
  catch{transfer=null;return notice('保存服务已中断，请重新打开游戏后再试')}
 }
 // One outstanding 192 KiB chunk keeps a full-size HTML lesson off the Java heap.
 function sendNext(){
  const job=transfer;
  if(!job||job.reading)return;
  const end=Math.min(job.offset+192*1024,job.blob.size);
  if(end===job.offset)return;
  job.reading=true;
  const reader=new FileReader();
  reader.onload=()=>{
   if(job!==transfer)return;
   job.offset=end;job.reading=false;
   port.postMessage(':'+reader.result.slice(reader.result.indexOf(',')+1));
  };
  reader.onerror=reader.onabort=()=>{if(job===transfer)port.postMessage('abort')};
  reader.readAsDataURL(job.blob.slice(job.offset,end));
 }
 window.addEventListener('message',event=>{
  if(port||event.data!=='star-duel-files-v1'||event.ports.length!==1||event.source!==null)return;
  port=event.ports[0];
  port.onmessage=({data})=>{
   if(data==='next')sendNext();else if(['done','cancel','error'].includes(data))transfer=null;
  };
  port.postMessage('ready');
 });
 function back(){
  const prep=document.getElementById('prepHost')?.shadowRoot;
  const dialog=document.getElementById('lockedGate')||document.getElementById('startupSettings')||
   document.querySelector('dialog[open]')||prep?.querySelector('#zoom[open]')||prep?.querySelector('#picker[open]')||prep?.querySelector('dialog[open]');
  if(dialog?.open){
   if(dialog.id==='lockedGate')return false;
   if(dialog.dispatchEvent(new Event('cancel',{cancelable:true}))&&dialog.open)dialog.close();
   return true;
  }
  const focus=prep?.activeElement||document.activeElement;
  if(focus?.matches('input,textarea,[contenteditable=true]')){focus.blur();return true}
  const view=document.body.dataset.view;
  if(!view||view==='cover'||view==='locked')return false;
  const escape=node=>node.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'Escape',code:'Escape'}));
  if(prep){
   if(prep.querySelector('#stage:not([hidden]),#desk.showRail,#desk[hidden]'))escape(prep.querySelector('#room'));
   else prep.querySelector('[data-a="game"]').click();
   return true;
  }
  const viewer=document.querySelector('.stationViewer');
  escape(viewer||document.body);
  return true;
 }
 // WebView may defer a localStorage disk write for several seconds. Keep one
 // short-lived, transactional copy of a confirmed grouping change. Replaying
 // it requires a matching roster stamp and verified class membership.
 let database,previous,readRoster,cleanup;
 const prior=[];
 function groupStore(){
  return database.transaction('pending','readwrite').objectStore('pending');
 }
 function clearLater(){
  clearTimeout(cleanup);
  cleanup=setTimeout(()=>{
   try{groupStore().delete('groups');prior.length=0}catch{}
  },15000);
 }
 function rememberGroups(){
  if(!database||!readRoster)return;
  try{
   const next=readRoster();
   if(next.stamp===previous)return;
   prior.push(previous);if(prior.length>16)prior.shift();
   previous=next.stamp;
   if(!next.roster.classes.some(c=>c.fixedGroups)){groupStore().delete('groups');return}
   groupStore().put({prior,stamp:next.stamp,roster:next.roster},'groups');
   clearLater();
  }catch{} // localStorage remains authoritative if IndexedDB is unavailable.
 }
 function watchGroups(read){
  if(!window.indexedDB)return Promise.resolve();
  return new Promise(resolve=>{
   let done=false;
   const finish=value=>{if(!done){done=true;clearTimeout(timer);resolve(value)}};
   const timer=setTimeout(()=>finish(),1200);
   try{
    const request=window.indexedDB.open('starDuel.android.groups',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('pending');
    request.onblocked=request.onerror=()=>finish();
    request.onsuccess=()=>{
     if(done){request.result.close();return}
     database=request.result;database.onversionchange=()=>{database.close();database=null};
     try{
      const saved=database.transaction('pending').objectStore('pending').get('groups');
      saved.onerror=()=>finish();
      saved.onsuccess=()=>{
       if(done)return;
       readRoster=read;previous=read().stamp;
       const entry=saved.result;
       if(entry)clearLater();
       finish(entry&&entry.stamp!==previous&&entry.prior?.includes(previous)?entry.roster:undefined);
      };
     }catch{finish()}
    };
   }catch{finish()}
  });
 }
 const saveLesson=(name,json)=>save(name,new Blob([json],{type:'application/json'}),true);
 Object.defineProperty(window,'starDuelAndroid',{value:Object.freeze({save,saveLesson,back,lightStart,watchGroups,rememberGroups})});
})();
