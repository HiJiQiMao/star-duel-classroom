'use strict';
const {contextBridge,ipcRenderer}=require('electron');
if(process.isMainFrame){
 if(process.argv.includes('--nova-pages')){
  const request=(name,value)=>ipcRenderer.sendSync('pages:request',name,value);
  contextBridge.exposeInMainWorld('starDuelPages',{
   arrive:()=>request('arrive'),entered:()=>request('entered'),
   section:()=>request('section'),scratch:()=>request('scratch'),picture:key=>request('picture',key),
   template:()=>request('template'),writer:()=>request('writer'),switchPage:stash=>ipcRenderer.invoke('pages:switch',stash)
  });
 }
 contextBridge.exposeInMainWorld('starDuelLock',{
  read:()=>ipcRenderer.sendSync('startupLock:read'),
  save:change=>ipcRenderer.sendSync('startupLock:save',change)
 });
 contextBridge.exposeInMainWorld('starDuelBanks',{
  load:()=>ipcRenderer.sendSync('banks:load'),
  save:json=>ipcRenderer.sendSync('banks:save',json)
 });
 contextBridge.exposeInMainWorld('starDuelClasses',{
  load:()=>ipcRenderer.sendSync('classes:load'),
  save:json=>ipcRenderer.sendSync('classes:save',json)
 });
}
