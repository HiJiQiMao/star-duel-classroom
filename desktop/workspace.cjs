'use strict';
// Desktop preview only. Nothing here is needed to start a standalone HTML lesson.
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');

// Preserve the portable format and backup checks. The arena gets only image
// keys. A picture crosses IPC when a question, editor or export asks for it.
function pictureCache(){
 const pictures=new Map();
 function project(snapshot){
  pictures.clear();
  if(!snapshot.data)return snapshot;
  const data=JSON.parse(snapshot.data);
  for(const bank of [...data.decks,...Object.values(data.unitChanges)]){
   if(!bank?.images)continue;
   for(const [name,src] of Object.entries(bank.images)){
    const id=createHash('sha256').update(src).digest('hex');
    pictures.set(id,src);
    bank.images[name]=id;
   }
  }
  return {...snapshot,data:JSON.stringify(data),lazyPictures:true};
 }
 function expand(input){
  if(!pictures.size)return input;
  const data=JSON.parse(input);
  for(const d of [...data.decks,...Object.values(data.unitChanges)]){
   for(const [name,key] of Object.entries(d?.images||{})){
    if(pictures.has(key))d.images[name]=pictures.get(key);
   }
  }
  return JSON.stringify(data);
 }
 return {project,expand,get:key=>pictures.get(key),clear:()=>pictures.clear()};
}

function workspace(base,lock,mainWindow,ipc){
 const pages={game:'index.html',teacher:'workbench.html'};
 const url=key=>pathToFileURL(path.join(base,pages[key])).href;
 const cache=pictureCache();
 let section='desk',returnDesk=null,pending,authenticated=false,activeLock,readLock,stash=null,busy=false;
 function source(event){
  const page=mainWindow()?.webContents,frame=event.senderFrame;
  if(!page||event.sender!==page||!frame||frame!==page.mainFrame)return;
  return Object.keys(pages).find(key=>frame.url===url(key));
 }
 function reset(){
  authenticated=false;readLock=activeLock=undefined;
  cache.clear();
 }
 function dispatch(event,key,action,store,input){
  const current=source(event);
  if(!current||(key!=='startupLock'&&!authenticated))return {status:'unavailable'};
  if(current==='game'&&key==='banks'&&action==='save'){
   try{input=cache.expand(input)}catch{return {status:'invalid'}}
  }
  const result=store[action](input);
  if(key==='startupLock'&&result.ok){
   readLock=result.raw;
   if(authenticated&&action==='save')activeLock=result.raw;
  }
  return current==='game'&&key==='banks'&&action==='load'?cache.project(result):result;
 }
 ipc.on('pages:request',(event,action,input)=>{
  event.returnValue=request(event,action,input)??null;
 });
 function request(event,action,input){
  const current=source(event);
  if(!current)return;
  if(action==='arrive'){
   const pass=pending;pending=undefined;busy=false;
   if(pass?.to===current&&readLock!==undefined&&pass.raw===readLock){
    return true;
   }
   returnDesk=null;
   return;
  }
  if(action==='entered'){
   if(readLock===undefined)return;
   authenticated=true;activeLock=readLock;
   return true;
  }
  if(!authenticated)return;
  if(action==='section'&&current==='teacher')return section;
  if(action==='section'&&current==='game'){
   const once=returnDesk;returnDesk=null;return once;
  }
  if(action==='scratch'&&current==='teacher')return stash;
  if(action==='picture'&&current==='game')return cache.get(input)||null;
  // Only an explicit illustrated export in the authenticated game needs
  // the local spreadsheet writer. Avoid loading the entire lesson template.
  if(action==='writer'&&current==='game'){
   try{
    const html=fs.readFileSync(path.join(base,pages.teacher),'utf8');
    const marker='<script id="sheet" type="text/plain">',start=html.indexOf(marker);
    if(start<0)return null;
    const end=html.indexOf('</script>',start+marker.length);
    return end<0?null:html.slice(start+marker.length,end);
   }catch{return null}
  }
  if(action==='template'){
   try{return require('node:zlib').gunzipSync(fs.readFileSync(path.join(base,'course.html.gz'))).toString('utf8')}
   catch{return null}
  }
 }
 ipc.handle('pages:switch',async(event,scratch)=>{
  const from=source(event);
  if(!from||busy||!authenticated)return false;
  const to=from==='game'?'teacher':'game';
  if(!fs.existsSync(path.join(base,pages[to])))return false;
  const check=lock.read();
  if(!check.ok)return false;
  if(from==='teacher')stash=scratch;
  else{
   // Only an authenticated round-trip can request the previous classroom.
   // A fresh launch never writes or restores this temporary seat list.
   const silk=scratch?.from==='silk',part=silk?scratch.section:scratch;
   section=['people','banks'].includes(part)?part:'desk';
   returnDesk=silk?{from:'silk',id:scratch.id,names:scratch.names}:null;
  }
  pending=check.raw===activeLock?{to,raw:activeLock}:undefined;
  if(!pending)returnDesk=null;
  busy=true;
  const main=mainWindow();
  try{
   await main.loadFile(path.join(base,pages[to]));
   main.webContents.navigationHistory?.clear();
   return true;
  }catch{pending=undefined;busy=false;return false}
 });
 return {dispatch,reset};
}
module.exports={workspace,pictureCache};
