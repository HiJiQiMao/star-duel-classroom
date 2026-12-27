// The same renderer runs from an offline HTML, a site, and the split desktop
// workbench. Only an explicit HTML export needs a copy of every hosted image.
function silkMediaNode(){
 return document.getElementById('battleMedia')?.content?.getElementById('silkMedia');
}
let silkIndex;
function silkManifest(node){
 const list=node?.dataset.files;
 if(!list&&node?.dataset.count==null)return null;
 const count=Number(node.dataset.count);
 if(!list||!Number.isSafeInteger(count)||count<=0)throw Error('试衣间资源目录缺失，请刷新重试');
 if(silkIndex?.list===list&&silkIndex.files.size===count)return silkIndex.files;
 const files=new Map();
 for(const file of list.split(' ')){
  const match=/^silk-([a-zA-Z0-9]+)-[a-f0-9]{16}\.webp$/.exec(file);
  if(!match||files.has(match[1]))throw Error('试衣间资源目录错误，请刷新重试');
  files.set(match[1],file);
 }
 if(files.size!==count)throw Error('试衣间资源目录不完整，请刷新重试');
 silkIndex={list,files};return files;
}
const stageFile=/^scene-([a-z0-9-]+)-([a-f0-9]{16})\.(webp|png)$/;
const soundFile=/^(sound-(music-ignite|music-skyward|music-waltz|music-round|calls|mandarin|words)-[a-f0-9]{16}\.(?:bin|mp3))#(\d{1,8}):(\d{1,8})$/;
const soundJobs=new Map(),retryFiles=new Set();
async function readMedia(file,signal){
 // Limit each transfer independently. A slow-but-working classroom connection
 // can take several minutes for the whole export without hitting this timer.
 const task=new AbortController(),abort=()=>task.abort();
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,30000);
 try{
  const response=await fetch(file,{mode:'same-origin',credentials:'same-origin',redirect:'error',signal:task.signal,
   cache:retryFiles.has(file)?'reload':'default'});
  if(!response.ok)throw Error('素材未找到');
  const blob=await response.blob();
  if(!blob.size||blob.size>4*1024*1024)throw Error('素材大小异常');
  if(window.crypto?.subtle){
   const digest=new Uint8Array(await window.crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
   const id=Array.from(digest.slice(0,8),v=>v.toString(16).padStart(2,'0')).join('');
   if(!file.slice(0,file.lastIndexOf('.')).endsWith('-'+id))throw Error('素材版本不符');
  }
  retryFiles.delete(file);return blob;
 }catch(error){
  // An interrupted transfer can leave behind a bad response with a long cache
  // lifetime. A deliberate retry must be able to fetch corrected bytes.
  if(!signal?.aborted)retryFiles.add(file);
  throw error;
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
function soundSlice(data,jobs=soundJobs,signal){
 const parts=soundFile.exec(data);if(!parts)throw Error('音频目录不完整');
 const [,file,,offset,length]=parts;
 let job=jobs.get(file);
 if(!job){
  job=readMedia(file,signal).catch(e=>{jobs.delete(file);throw e});
  jobs.set(file,job);
 }
 return job.then(blob=>{
  const end=+offset+Number(length);
  if(!Number(length)||end>blob.size)throw Error('音频长度不符');
  return blob.slice(+offset,end,'audio/mpeg');
 });
}
async function offlineImage(file,signal){
 const blob=await readMedia(file,signal);
 try{
  const header=new Uint8Array(await blob.slice(0,12).arrayBuffer());
  if(file.endsWith('.webp')){
   if(String.fromCharCode(...header.slice(0,4))!=='RIFF'||String.fromCharCode(...header.slice(8))!=='WEBP'||new DataView(header.buffer).getUint32(4,true)+8!==blob.size)throw Error('图片损坏');
  }else if(header.length<12||[137,80,78,71,13,10,26,10].some((v,i)=>v!==header[i]))throw Error('图片损坏');
  if(!window.crypto?.subtle){
   // Unsecured school LANs can verify decoding instead of a digest.
   const bitmap=await createImageBitmap(blob);bitmap.close();
  }
 }catch(error){retryFiles.add(file);throw error}
 return mediaBase64(blob);
}
function mediaBase64(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);
 });
}
async function buildCourseMedia(files,{controller,readers}){
 // Export and game audio own separate lifetimes. Closing the download dialog
 // must never stop speech or a song already requested by the current game.
 const sounds=new Map(),queue=[];
 function section(name){
  const parts=[`<template id="${name}">`];
  for(const node of document.getElementById(name).content.children){
   if(node.id==='silkMedia'){
    parts.push('<template id="silkMedia">');
    for(const [key,file] of files)queue.push({parts,position:parts.push(null)-1,id:'silk-'+key,file,prefix:''});
    parts.push('</template>');continue;
   }
   const file=node.textContent,match=stageFile.exec(file);
   if(file.startsWith('sound-')){
    const group=soundFile.exec(file)?.[2];
    if(!group||!(node.id==='art-'+group||node.id.startsWith('art-'+group+'-')))throw Error('音频名称不符');
    queue.push({parts,position:parts.push(null)-1,id:node.id,file,sound:true,prefix:''});continue;
   }
   if(!match){parts.push(node.outerHTML);continue}
   if(node.id!=='art-'+match[1])throw Error('素材名称不符');
   queue.push({parts,position:parts.push(null)-1,id:node.id,file,prefix:'data:image/'+match[3]+';base64,'});
  }
  parts.push('</template>');return parts;
 }
 const lobby=section('lobbyMedia'),battle=section('battleMedia');let next=0,done=0,last=-1;
 async function load(){
  while(!controller.signal.aborted&&next<queue.length){
   const {file,id,parts,position,prefix,sound}=queue[next++];
   const text=sound?await mediaBase64(await soundSlice(file,sounds,controller.signal)):await offlineImage(file,controller.signal);
   // Immutable blob parts are streamed into the download. Do not mutate the
   // live templates or permanently retain another 70 MB of base64 strings.
   parts[position]=new Blob([`<i id="${id}">`,prefix,text,'</i>']);
   const percent=Math.floor(++done*100/queue.length);
   if(percent!==last){last=percent;for(const reader of readers)reader.progress?.(percent)}
  }
 }
 try{
  await Promise.all(Array.from({length:5},load));
  if(controller.signal.aborted||done!==queue.length)throw Error('素材不完整');
  return {lobby:new Blob(lobby),battle:new Blob(battle)};
 }catch{
  controller.abort();throw Error('课堂素材未完整读取，请检查网络后重新导出。也可以先导出 JSON 课件。');
 }
}
let courseMediaJob;
async function prepareCourseMedia(signal,progress){
 if(window.starDuelPages)return;
 const node=silkMediaNode();
 if(!node)throw Error('页面尚未载入完整，请稍后再试');
 const files=silkManifest(node);if(!files)return;
 if(signal?.aborted)throw Error('已取消导出');
 if(!courseMediaJob||courseMediaJob.controller.signal.aborted){
  const job={controller:new AbortController(),readers:new Set()};
  courseMediaJob=job;
  job.promise=buildCourseMedia(files,job).finally(()=>{if(courseMediaJob===job)courseMediaJob=null});
 }
 const job=courseMediaJob,reader={progress};
 job.readers.add(reader);
 // A linked document or password export can still be using the same bytes.
 const cancel=()=>{job.readers.delete(reader);if(!job.readers.size)job.controller.abort()};
 signal?.addEventListener('abort',cancel,{once:true});
 try{return await job.promise}
 finally{signal?.removeEventListener('abort',cancel);job.readers.delete(reader)}
}
