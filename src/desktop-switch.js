let navigating=false;
async function switchDesktopPage(scratch,leaveUnsaved=false){
 if(navigating)return;
 // An unreadable file alone must not trap the teacher on the game page or
 // silently promote an unchecked backup. Protect actual edits on the way out.
 if(portableBanks?.status().unsaved&&portableBanks.status().retry)portableBanks.write(true);
 if(portableClasses?.status().unsaved&&portableClasses.status().ready)portableClasses.write(true);
 const pending=[portableBanks,portableClasses].map(s=>s?.status()).find(s=>s?.unsaved);
 if(pending&&!desktopArena)return say(pending.warning+' 请先导出课件备份，再检查课堂数据文件夹。',6500);
 navigating=true;
 const message=document.createElement('div');
 message.className='pageSwitch';
 message.setAttribute('role','status');
 message.textContent=document.body.hasAttribute('data-teacher')?'正在返回游戏…':'正在打开教师工作台…';
 document.body.appendChild(message);
 app.inert=true;
 // Give Chromium a paint before starting the navigation.
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 try{
  if(pictureStore.pending)await pictureStore.settled();
  if((leaveUnsaved||!pictureStore.failed)&&await window.starDuelPages.switchPage(scratch))return;
 }catch{}
 navigating=false;
 message.remove();app.inert=false;
 if(!leaveUnsaved&&pictureStore.failed){
  return confirmBox('本机记录未保存','<p>切换页面会丢失本页未保存的战报、积分和设置。请先导出需要的成绩。</p>','仍然切换',()=>{
   dismiss();switchDesktopPage(scratch,true);
  },dismiss,'bad','留在本页');
 }
 say('切换未完成，请确认游戏文件已完整解压。',5000);
}

// The split arena does not load websave.js. Protect a class in progress here too.
if(desktopArena)window.addEventListener('beforeunload',event=>{
 if(pictureStore.pending||batches.unfinished()){event.preventDefault();event.returnValue=''}
});
