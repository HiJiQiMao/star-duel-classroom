'use strict';
const {app,BrowserWindow,session,ipcMain}=require('electron');
const path=require('node:path'), fs=require('node:fs');
const title='星穹对决 '+require('./package.json').version.split('.').slice(0,2).join('.')+' · 星装觉醒';
const selfTest=process.argv.includes('--star-duel-check');
const testing=!app.isPackaged&&process.env.STAR_TEST==='1';
app.setName('星穹对决');
// The legacy Chromium runtime must not open a newer version's local profile.
// Question banks and rosters are still portable in the same folder format.
const win7Build=process.platform==='win32'&&process.versions.electron.startsWith('22.');
const split=app.isPackaged&&fs.existsSync(path.join(__dirname,'workbench.html'));
const profileName=split?'StarDuel-Workbench-Preview-'+require('node:crypto').createHash('sha256').update(__dirname).digest('hex').slice(0,16):win7Build?'StarDuel-Win7':'StarDuel';
const temp=selfTest?path.join(app.getPath('temp'),profileName+'-StartupCheck'):null;
app.setPath('userData',temp||testing&&process.env.STAR_PROFILE||path.join(app.getPath('appData'),profileName));
if(selfTest){
  setTimeout(()=>{console.error('Startup check timed out');app.exit(2)},25000).unref();
  app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
}
if(process.platform==='win32')app.setAppUserModelId('StarDuel.Classroom');
const base=fs.existsSync(path.join(__dirname,'index.html'))?__dirname:path.join(__dirname,'..');
const portable=['win32','darwin'].includes(process.platform)&&app.isPackaged&&(!selfTest||split);
const preview=path.join(base,'dist','index.html');
const index=!app.isPackaged&&fs.existsSync(preview)?preview:path.join(base,'index.html');
const localURL=require('node:url').pathToFileURL(index).href;
let main,pages;
const primary=selfTest||!split||app.requestSingleInstanceLock();
if(!primary)app.quit();
if(split&&primary&&!selfTest){
 app.on('second-instance',()=>{
  if(!main)return;
  if(main.isMinimized())main.restore();
  main.focus();
 });
}
if(portable){
 const {openBanks,openClasses,portableFolder,openStartupLock}=require('./portable.cjs');
 // Never point an automated check at the teacher's portable data.
 const folder=selfTest?fs.mkdtempSync(path.join(app.getPath('temp'),'nova-check-')):portableFolder(process.execPath,process.platform);
 if(selfTest)app.once('will-quit',()=>{
  for(const name of ['随身题库.json','随身题库.json.bak','随身班级.json']){
   try{fs.unlinkSync(path.join(folder,name))}catch{}
  }
  try{fs.rmdirSync(folder)}catch{}
 });
 const stores={banks:openBanks(folder),classes:openClasses(folder),startupLock:openStartupLock(folder)};
 if(split)pages=require('./workspace.cjs').workspace(base,stores.startupLock,()=>main,ipcMain);
 for(const [key,store] of Object.entries(stores))for(const action of Object.keys(store)){
  ipcMain.on(key+':'+action,(event,input)=>{
   if(pages){event.returnValue=pages.dispatch(event,key,action,store,input);return}
   const frame=event.senderFrame;
   event.returnValue=main&&event.sender===main.webContents&&frame===main.webContents.mainFrame&&frame.url===localURL
    ?store[action](input):{status:'unavailable'};
  });
 }
}
function openGame(){
  main=new BrowserWindow({title,show:!testing&&!selfTest,width:1366,height:768,useContentSize:true,minWidth:820,minHeight:540,backgroundColor:'#101a39',autoHideMenuBar:true,icon:path.join(__dirname,'icon.png'),webPreferences:{additionalArguments:split?['--nova-pages']:[],...(portable?{preload:path.join(__dirname,'preload.cjs')}:{}),session:selfTest?session.fromPartition('check'):session.defaultSession,nodeIntegration:false,sandbox:true,contextIsolation:true,webviewTag:false,backgroundThrottling:!testing&&!selfTest,devTools:testing}});
  main.removeMenu();
  const page=main.webContents;
  page.setWindowOpenHandler(()=>({action:'deny'}));page.on('will-navigate',event=>event.preventDefault());
  page.on('before-input-event',(event,input)=>{if(input.type==='keyDown'&&input.key==='F11'&&!input.isAutoRepeat){event.preventDefault();main.setFullScreen(!main.isFullScreen())}});
  if(pages)page.on('did-start-navigation',(_event,_url,inPlace,top)=>{
   if(top&&!inPlace)pages.reset();
  });
  main.loadFile(index).then(async()=>{
    if(selfTest){await require('./check.cjs')(main,split);app.exit(0)}
  }).catch(error=>{console.error(error);if(selfTest)app.exit(1)});
  main.on('closed',()=>{main=null});
}
if(primary)app.whenReady().then(()=>{
 const ses=selfTest?session.fromPartition('check'):session.defaultSession;
 ses.setPermissionRequestHandler((wc,permission,respond)=>respond(permission==='fullscreen'));
 ses.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_,respond)=>respond({cancel:true}));
 ses.on('will-download',(_,item)=>{if(testing&&process.env.STAR_DOWNLOADS)item.setSavePath(path.join(process.env.STAR_DOWNLOADS,path.basename(item.getFilename())));else item.setSaveDialogOptions({title:'保存到本机',defaultPath:path.join(app.getPath('downloads'),item.getFilename())})});
 // This single-window game quits with its window. A late macOS activation during
 // shutdown must never start a second page load, especially in the hidden check.
 openGame();
});
if(!selfTest)app.on('window-all-closed',()=>app.quit());
