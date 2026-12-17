let navigating=false;
async function switchDesktopPage(scratch){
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
  if(await window.starDuelPages.switchPage(scratch))return;
 }catch{}
 navigating=false;
 message.remove();app.inert=false;
 say('切换未完成，请确认游戏文件已完整解压。',5000);
}
