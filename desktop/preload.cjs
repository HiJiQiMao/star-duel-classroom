'use strict';
const {contextBridge,ipcRenderer}=require('electron');
if(process.isMainFrame){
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
