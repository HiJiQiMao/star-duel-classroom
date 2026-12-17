'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {limit,idOK,banksOnly,classesOnly}=require('./classroom-format.cjs')();

// A folder owns its question banks. Never write a whole classroom profile to a USB drive.
function read(file,validate){
 try{
  if(fs.statSync(file).size>limit)return {status:'invalid'};
  const raw=fs.readFileSync(file,'utf8');
  const token=createHash('sha256').update(raw).digest('hex');
  try{
   const value=JSON.parse(raw);
   if(value.format!==1||!idOK(value.id))throw Error('format');
   return {status:'ok',token,id:value.id,data:validate(value),raw};
  }catch{return {status:'invalid',token}}
 }catch(e){return {status:e.code==='ENOENT'?'missing':'unavailable'}}
}
function replace(file,raw){
 const tmp=file+'.'+randomUUID()+'.tmp';
 try{
  // Electron 22 on Windows 7 uses Node 16, which ignores writeFileSync's
  // flush option. Flush the temporary file before replacing the USB copy.
  const fd=fs.openSync(tmp,'wx');
  try{fs.writeFileSync(fd,raw,'utf8');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  fs.renameSync(tmp,file);
 }finally{try{fs.unlinkSync(tmp)}catch{}}
}
function openFile(folder,name,validate,keepBackup){
 const file=path.join(folder,name),backup=file+'.bak';
 let opened;
 function snapshot(){
  const primary=read(file,validate);
  if(primary.status==='ok'||primary.status==='unavailable')return primary;
  const prev=keepBackup?read(backup,validate):{status:'missing'};
  if(prev.status==='ok')return {...prev,status:'backup',token:primary.token||primary.status};
  if(primary.status==='missing'&&prev.status==='missing')return {status:'new',token:'new'};
  return {status:'invalid'};
 }
 function load(){
  const snap=snapshot();
  opened={id:snap.id||randomUUID(),token:snap.token,status:snap.status};
  return {...opened,data:snap.data?JSON.stringify(snap.data):null};
 }
 function save(input){
  if(!opened||!opened.token)return {status:'invalid'};
  try{
   if(typeof input!=='string'||Buffer.byteLength(input)>limit)return {status:'invalid'};
   let data;
   try{data=validate(JSON.parse(input))}catch{return {status:'invalid'}}
   const raw=JSON.stringify({format:1,id:opened.id,...data});
   if(Buffer.byteLength(raw)>limit)return {status:'invalid'};
   const disk=snapshot();
   if(disk.status==='unavailable')return {status:'unavailable'};
   if(disk.token!==opened.token||disk.status!==opened.status||(disk.id&&disk.id!==opened.id))return {status:'changed'};
   if(disk.raw!==raw||disk.status!=='ok'){
    if(disk.status==='new')fs.mkdirSync(folder,{recursive:true});
    if(keepBackup&&disk.status==='ok')replace(backup,disk.raw);
    replace(file,raw);
   }
   opened={id:opened.id,status:'ok',token:createHash('sha256').update(raw).digest('hex')};
   return {...opened};
  }catch{return {status:'unavailable'}}
 }
 return {load,save};
}
const openBanks=folder=>openFile(folder,'随身题库.json',banksOnly,true);
// A deleted class must not remain in a second file on a shared drive.
const openClasses=folder=>openFile(folder,'随身班级.json',classesOnly,false);
// Password settings have their own small, versioned file. Never reuse the
// roster/bank recovery paths, which can legitimately fall back to local data.
function openStartupLock(folder){
 const file=path.join(folder,'启动密码.json');
 function read(){
  try{
   if(fs.statSync(file).size>1024)return {ok:false};
   return {ok:true,raw:fs.readFileSync(file,'utf8')};
  }catch(e){return e.code==='ENOENT'?{ok:true,raw:null}:{ok:false}}
 }
 function save(input){
  const current=read();
  if(!current.ok||!input)return {ok:false};
  if(input.expected!==current.raw)return {ok:false,changed:true};
  const raw=input.next;
  try{
   if(raw===null){
    if(current.raw!==null)fs.unlinkSync(file);
   }else{
    if(typeof raw!=='string'||Buffer.byteLength(raw)>1024||JSON.parse(raw)?.version!==1)return {ok:false};
    fs.mkdirSync(folder,{recursive:true});
    replace(file,raw);
   }
   return {ok:true,raw};
  }catch{return {ok:false}}
 }
 return {read,save};
}
function portableFolder(exe,platform){
 const binary=path.dirname(exe);
 if(platform==='win32'&&path.basename(binary)==='程序'&&path.basename(path.dirname(binary))==='游戏文件')
  return path.join(path.dirname(binary),'课堂数据');
 const root=platform==='darwin'?path.resolve(binary,'../../..'):binary;
 const folder=path.join(root,'游戏文件','课堂数据');
 // Continue reading the original flat installation if it still has live data.
 const populated=dir=>['随身题库.json','随身题库.json.bak','随身班级.json'].some(file=>fs.existsSync(path.join(dir,file)));
 return !populated(folder)&&populated(root)?root:folder;
}
module.exports={openBanks,banksOnly,openClasses,classesOnly,portableFolder,openStartupLock};
