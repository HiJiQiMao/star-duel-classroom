// The browser can update a chosen file only after a teacher grants access.
// The handle is deliberately kept in memory for this tab, never in an export.
const webSave={handle:null,startMode:undefined,revision:0,written:0,writing:false,failed:false,localFull:false};
function classroomRefs(){return [S.decks,S.unitChanges,S.current,S.classes,S.lastClass,S.groups?.[0]?.classId?S.groups:null,S.groupSets]}
// A linked file keeps the entry point chosen at authorization, even after
// returning to the hall. Only compare the public settings, never the players
// or the object identity of a freshly saved but unchanged rules form.
function classroomEntry(){
 return (typeof screen!=='undefined'&&screen==='silkSetup'||bundle?.startMode==='silk')?'silk':undefined;
}
function webClassroomRefs(){
 const refs=classroomRefs();
 if(webSave.handle)refs.push(JSON.stringify(silkPreferences(S.silkRules)),S.rewards,S.rewardPublic!==false);
 return refs;
}
function followClassroom(handle,entry){
 webSave.handle=handle;webSave.startMode=entry;
 lastWebRefs=webClassroomRefs();webSave.revision++;
}
let lastWebRefs=webClassroomRefs();
const sourceData=typeof sourceID==='string'&&sourceID?openSourceData(sourceID):null;
function canLinkHTML(){return !window.starDuelAndroid&&!portableBanks&&!sourceData&&typeof window.showSaveFilePicker==='function'}
function standaloneHTML(){
 return !window.starDuelAndroid&&!portableBanks&&!portableClasses&&!sourceData&&!(typeof sourceMarker!=='undefined'&&sourceMarker)
  &&!/Electron\//i.test(window.navigator?.userAgent||'');
}
function classroomHTML(media,startMode){
 const data={id:uid(),startMode,...rewardFields(S),library:bankFields(S),roster:rosterFields(S),rules:S.rules,silkRules:S.silkRules?silkPreferences(S.silkRules):undefined,coverArt:coverPair().map(h=>h.id)};
 return courseHTML(courseText(data),undefined,media);
}
function chooseHTMLFile(){
 return window.showSaveFilePicker({suggestedName:'星穹对决-随身课堂.html',types:[{description:'离线课堂网页',accept:{'text/html':['.html']}}]});
}
// Called only after committing an import, never from save() or a file preview.
function writingOriginals(){return typeof pictureStore!=='undefined'&&pictureStore.pending}
function offerHTMLSave(summary,back,localOK){
 if(!standaloneHTML()||webSave.handle||webSave.writing)return false;
 const entry=classroomEntry(),groups=S.classes||[],count=groups.reduce((n,c)=>n+c.people.length,0);
 const includeNames=count>0;
 const auto=canLinkHTML()?'<label class="saveFollow"><input type="checkbox" id="followHTML">本次打开期间，自动保存到所选 HTML</label>':'';
 const name='星穹对决-随身课堂'+(includeNames?'-含名单':'')+'.html';
 const grouped=includeNames&&classGroupMap(S).size?rosterFields(S).classes.filter(c=>c.fixedGroups).length:0;
 const banks=decks().length,scope=banks+' 份题库 · 抽奖奖惩'+(includeNames?' · '+groups.length+' 个班 · '+count+' 名学生':'')+(grouped?' · '+grouped+' 个班含分组':'');
 const contents=includeNames?(banks?'题库和班级名单':'班级名单'):'题库';
 const copyHint='换电脑上课时，请复制<strong>新下载的 HTML 文件</strong>。<br>双击就能使用当前'+contents+'，无需重新导入。';
 const linkHint='要更新原文件，请在下一步选中它并确认覆盖。<br>换电脑时，复制<strong>保存后的文件</strong>，双击打开即可使用。';
 const buttonLabel=linked=>icon('download')+(linked?'选择文件并保存':'下载新 HTML');
 const body='<div class="saveSummary">'+icon('check')+'<b>'+esc(summary)+'</b></div>'+
  '<p data-image-write>'+(typeof pictureSaveHint==='function'?pictureSaveHint(localOK):localOK?'这次导入的资料只保存在本机浏览器里，原 HTML 文件还没更新。':'浏览器空间不足，资料仅在当前页面。请在关闭前保存到 HTML 文件。')+'</p>'+
  '<p class="saveHint" aria-live="polite">'+copyHint+'</p>'+
  '<div class="saveScope">'+icon('book')+'<span>保存内容</span><strong>'+scope+'</strong></div>'+
  (includeNames?'<p class="savePrivacy">文件含有学生姓名，请勿公开分享。</p>':'')+auto+
  '<p class="saveProblem" role="alert" hidden></p>';
 let saving=false;
 function finish(){
  if(saving)return;
  delete act.saveImportHTML;back();
 }
 function skip(){
  if(saving)return;
  finish();
  if(writingOriginals())return say(pictureSaveHint(false),3900);
  const ok=localOK&&!(typeof pictureStore!=='undefined'&&pictureStore.failed);
  say(ok?'已留在本机，稍后可从「导出课件」保存':'资料仅在当前页面，请在关闭前导出课件',4200);
 }
 panel(icon('download')+'要把资料存进 HTML 吗？',body,
  btn('close','暂不保存','subtle')+btn('saveImportHTML',buttonLabel(false),'primary'),
  {size:'small htmlReminder',block:true,close:skip});
 const toggle=$('#followHTML'),problem=$('.saveProblem');
 if(toggle)toggle.onchange=()=>{
  $('.saveHint').innerHTML=toggle.checked?linkHint:copyHint;
  $('[data-do="saveImportHTML"]').innerHTML=buttonLabel(toggle.checked);
  problem.hidden=true;
 };
 function report(message){problem.hidden=false;problem.textContent=message}
 act.saveImportHTML=async(_,button)=>{
  if(saving)return;
  if(!toggle?.checked){
   saving=true;button.disabled=true;button.textContent='正在准备离线课件…';
   try{const media=typeof prepareCourseMedia==='function'?await prepareCourseMedia():null;download(name,classroomHTML(media,entry),'text/html;charset=utf-8')}
   catch(err){return report(err.message||'无法生成 HTML，请检查浏览器可用空间，再试一次。')}
   finally{saving=false;button.disabled=false;button.innerHTML=buttonLabel(false)}
   webSave.failed=false;
   finish();say('请在浏览器下载记录中找到「'+name+'」，换电脑时复制这份文件。',5000);return;
  }
  saving=true;button.disabled=toggle.disabled=true;problem.hidden=true;
  try{
   followClassroom(await chooseHTMLFile(),entry);
   button.textContent='正在保存…';
   await writeLinkedHTML(false);
   if(webSave.failed)throw Error('write');
  }catch(err){
   if(err.name!=='AbortError'){
    toggle.checked=false;toggle.onchange();
    report('无法自动写入。请点「下载新 HTML」保存一份新文件。');
   }
   return;
  }finally{
   saving=false;button.disabled=toggle.disabled=false;
   button.innerHTML=buttonLabel(toggle.checked);
  }
  finish();say(htmlStatus(),4500);
 };
 return true;
}
function htmlStatus(){
 if(sourceData)return sourceData.status();
 if(writingOriginals()&&!webSave.handle)return pictureSaveHint(false);
 if(webSave.failed)return '写入失败。请检查存储空间并重新导出，原网页未更新。';
 if(webSave.writing)return '正在保存题库、班级名单和抽奖奖惩，请等到保存完成再关窗口。';
 if(webSave.handle)return '课堂资料已写入「'+webSave.handle.name+'」。'+(webSave.localFull?'浏览器空间不足，下次请打开这份文件。':'换电脑时请复制这份文件。')+(S.classes?.length?'文件含学生姓名，请勿公开分享。':'');
 if(webSave.localFull)return typeof pictureSaveHint==='function'?pictureSaveHint(false):'浏览器空间不足，请导出课件。';
 return '修改已保存在本机';
}
function htmlStorageBanner(inClass=false,where='library'){
 if(sourceData)return '<div data-source-slot="'+esc(where)+'" data-class-list="'+(inClass?'yes':'no')+'" style="display:contents">'+sourceData.banner(inClass,where)+'</div>';
 if(!webSave.handle&&!webSave.failed&&!writingOriginals()&&!webSave.localFull)return '';
 const inner='<span data-web-status role="status">'+esc(htmlStatus())+'</span>'+
  (webSave.handle?btn('unlinkHTML','停止自动保存','sm','','data-stop-web'):'');
 return '<div class="'+(inClass?'classStorage':'bankStorage')+(webSave.failed?' warning':'')+'">'+inner+'</div>';
}
function showWebStatus(){
 for(const el of $$('[data-web-status]')){
  if(!webSave.handle&&!webSave.failed&&!writingOriginals()&&!webSave.localFull){el.parentElement.remove();continue}
  el.textContent=htmlStatus();el.parentElement.classList.toggle('warning',webSave.failed);
 }
 for(const el of $$('[data-stop-web]')){el.hidden=!webSave.handle;el.disabled=webSave.writing}
 for(const host of $$('#prepHost'))host.dispatchEvent(new Event('websave'));
}
act.unlinkHTML=()=>{
 if(webSave.writing)return;
 webSave.handle=null;webSave.failed=false;showWebStatus();say('已停止自动保存，已写入的文件保留');
};
function trackHTMLChanges(localOK=true){
 webSave.localFull=!localOK;
 const refs=webClassroomRefs();
 if(refs.every((x,i)=>x===lastWebRefs[i]))return false;
 if(!localOK&&!webSave.handle)return false;
 if(localOK&&window.starDuelAndroid?.rememberGroups&&refs.slice(3).some((v,i)=>v!==lastWebRefs[i+3]))
  window.starDuelAndroid.rememberGroups();
 lastWebRefs=refs;webSave.revision++;
 if(!webSave.handle)return false;
 writeLinkedHTML();
 return !!webSave.handle;
}
async function writeLinkedHTML(announce=true){
 if(webSave.writing||!webSave.handle)return;
 webSave.writing=true;webSave.failed=false;showWebStatus();
 try{
  while(webSave.written!==webSave.revision){
   const revision=webSave.revision;
   const media=typeof prepareCourseMedia==='function'?await prepareCourseMedia():null;
   const contents=new Blob(classroomHTML(media,webSave.startMode),{type:'text/html;charset=utf-8'});
   const target=await webSave.handle.createWritable();
   try{await target.write(contents);await target.close()}
   catch(err){try{await target.abort()}catch{}throw err}
   webSave.written=revision;
  }
 }catch{
  webSave.handle=null;webSave.failed=true;
 }finally{
  webSave.writing=false;showWebStatus();if(announce)say(htmlStatus(),webSave.failed?7500:3300);
 }
}
async function linkHTML(back){
 if(webSave.writing)return say('请先等本次文件写入完成');
 try{
  const entry=classroomEntry(),handle=await chooseHTMLFile();
  followClassroom(handle,entry);back();await writeLinkedHTML();
 }catch(err){if(err.name!=='AbortError')say('无法选择写入位置，请取消自动保存并直接导出 HTML。',4800)}
}
window.addEventListener('beforeunload',event=>{
 if(webSave.writing||sourceData?.busy()||writingOriginals()||typeof batches!=='undefined'&&batches.unfinished()){event.preventDefault();event.returnValue=''}
});
