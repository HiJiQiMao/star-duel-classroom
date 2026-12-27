// Rebuild from the clean shell. Never serialize the live dialog, PIN or recovery code.
function courseHTML(json,encoded=document.body.dataset.startup,media){
 const end='</scr'+'ipt>';
 if(window.starDuelPages){
  const html=window.starDuelPages.template();
  const marker='<script id="pack" type="application/json">null'+end;
  const pos=html?.indexOf(marker)??-1;
  if(pos<0)throw Error('课件模板缺失，请重新完整解压。');
  return [html.slice(0,pos),'<script id="pack" type="application/json">',json,end,html.slice(pos+marker.length)];
 }
 if(!media&&typeof silkMediaNode==='function'&&silkMediaNode()?.dataset.files)throw Error('请等衣橱素材加载完毕再导出。');
 const head=document.head.outerHTML.replace("connect-src 'self'","connect-src 'none'").replace("img-src 'self' data:",'img-src data:');
 const body=encoded?'<body data-startup="'+encoded+'">':'<body>';
 return ['<!doctype html>\n<html lang="zh-CN">\n',head,'\n',body,'\n',shell,
  '\n<script id="pack" type="application/json">',json,end,'\n',media?.lobby||document.getElementById('lobbyMedia').outerHTML,
  '\n',document.getElementById('engine').outerHTML,'\n',media?.battle||document.getElementById('battleMedia').outerHTML,
  '\n',document.getElementById('sheet').outerHTML,'\n</body></html>'];
}
// Render before registering game shortcuts, loading class data, or starting the mixer.
async function startWithPassword(startGame){
 const app=document.getElementById('app');
 const lockMark='<svg class="pinMark" viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M32 2 58 17v30L32 62 6 47V17Z" stroke="currentColor" stroke-opacity=".6"/><path d="M23 29v-6a9 9 0 0 1 18 0v6" stroke="currentColor" stroke-width="3.6"/><rect x="17" y="27" width="30" height="22" rx="5" fill="currentColor"/><path d="m32 32 4 5-4 7-4-7Z" fill="#162747"/></svg>';
 const button=(id,label,style='')=>'<button type="button" class="pinAction '+style+'" data-gate="'+id+'">'+label+'</button>';
 const field=(id,label,code=false)=>'<label class="pinField">'+label+'<input id="pin-'+id+'" type="password" autocomplete="off" spellcheck="false" '+
  (code?'maxlength="32" placeholder="16 位恢复码" autocapitalize="characters"':'inputmode="numeric" maxlength="4" placeholder="4 位数字"')+'></label>';
 const feedback='<div class="pinError" role="alert"></div>';
 let store,auth,heartbeat,started=false;
 const control={settings,lock,enabled:()=>auth.enabled()};
 function gate(host=app){
  if(host===app)document.body.dataset.view='locked';
  host.innerHTML='<section class="pinScreen"><div class="pinCard" aria-labelledby="pinTitle"><div class="pinBrand">星穹对决 · 星装觉醒</div>'+lockMark+'<div class="pinBody"></div></div></section>';
  return host.querySelector('.pinBody');
 }
 // At the initial recovery screen the game has not started. Only inspect the
 // embedded lesson after the recovery code has been verified.
 function recoveredLesson(){
  return JSON.parse(document.getElementById('pack').textContent);
 }
 async function saveHTML(text,withNames,withTeams,withHeroes){
  const media=await prepareCourseMedia();
  const encoded=text?btoa(text):'';
  let lesson;
  if(control.lesson)lesson=control.lesson(withNames,withTeams,withHeroes);
  else{
   const data=recoveredLesson();
   if(data){
    data.id=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    if(!withNames)delete data.roster;
    if(!withTeams)delete data.teams;
    if(!withHeroes)delete data.heroes;
   }
   lesson=JSON.stringify(data).replace(/</g,'\\u003c');
  }
  const file=new Blob(courseHTML(lesson,encoded,media),{type:'text/html;charset=utf-8'});
  const link=document.createElement('a');
  link.download='星穹对决-'+(text?'已设密码':'已关闭密码')+(withNames||withTeams?'-含名单':'')+(withHeroes?'-含自定义图':'')+'.html';
  link.href=URL.createObjectURL(file);
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),20000);
  if(text)document.body.dataset.startup=encoded;
  else delete document.body.dataset.startup;
 }
 function lock(){
  if(!auth.enabled()||document.querySelector('dialog[open]'))return;
  const dialog=document.createElement('dialog');
  dialog.id='lockedGate';dialog.setAttribute('aria-labelledby','pinTitle');
  dialog.addEventListener('cancel',e=>e.preventDefault());
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  document.body.appendChild(dialog);
  dialog.showModal();control.audio();
  show(gate(dialog),'unlock');
 }
 function fail(message){
  const box=gate();
  box.innerHTML='<h1 id="pinTitle">暂时无法启动</h1><p class="pinNote"></p>'+button('reload','重新读取','main');
  box.querySelector('p').textContent=message;
  box.querySelector('button').onclick=()=>location.reload();
 }
 function enter(){
  if(started){
   const dialog=document.getElementById('lockedGate');
   dialog.close();dialog.remove();control.audio();return;
  }
  if(window.starDuelPages&&!window.starDuelPages.entered())return fail('无法连接课堂数据，请重新打开。');
  started=true;
  clearInterval(heartbeat);
  app.textContent='';
  delete document.body.dataset.view;
  startGame(control);
 }
 function settings(){
  if(document.getElementById('startupSettings'))return;
  const dialog=document.createElement('dialog');
  dialog.id='startupSettings';
  dialog.setAttribute('aria-labelledby','pinTitle');
  document.body.appendChild(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.addEventListener('cancel',e=>{if(dialog.hasAttribute('aria-busy'))e.preventDefault()});
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.showModal();
  show(dialog,auth.enabled()?'manage':'create');
 }
 function show(box,step,pending=null){
  const locked=box.id!=='startupSettings',enabled=auth.enabled(),html=!store.portable;
  const title={unlock:'请输入启动密码',create:'设置启动密码',manage:'启动密码已开启',
   change:'修改启动密码',remove:'关闭启动密码',recover:'重设启动密码',code:'请保存恢复码',done:enabled?'启动密码已生效':'启动密码已关闭'}[step];
  const back=button('back',locked?'返回登录':step==='create'||step==='manage'?'取消':'返回','quiet');
  const forgot=button('recover','忘记密码？','link');
  const row=(...items)=>'<div class="pinRow">'+items.join('')+'</div>';
  const next=(caption,style='main')=>button('submit',caption,style);
  const note=text=>'<p class="pinNote">'+text+'</p>';
  const help=html?'密码随新下载的 HTML 保存，原文件不变。换电脑时请带上新文件。':window.starDuelAndroid?'启动密码仅对本机应用生效，导出的课件不带此密码。':'设置保存在「游戏文件 → 课堂数据」里，换电脑时复制整个游戏文件夹。';
  let privacy='';
  if(html&&(step==='code'||step==='remove')){
   const saved=control.options?null:recoveredLesson();
   const options=control.options?.()||{names:saved?.roster?.classes?.length,teams:saved?.teams?.length,heroes:saved?.heroes?.length};
   const choice=(key,label)=>options[key]?'<label class="pinNames"><input type="checkbox" id="pin-'+key+'">'+label+'</label>':'';
   privacy=choice('names','随新文件保存班级名单')+choice('teams','保存两队队名、成员姓名和头像')+choice('heroes','保存已选自定义英雄图片和名称');
   if(privacy)privacy+=note('只带走勾选的个人资料。含姓名或照片的文件请勿公开分享。');
  }
  const ahead=note('下一步会显示恢复码，请先避开投屏。');
  const credentials=field('new','新密码')+field('repeat','再次输入新密码');
  let body;
  switch(step){
   case 'unlock':
    body=field('current','启动密码')+feedback+next(document.body.dataset.teacher!==undefined?'进入工作台':'进入游戏')+forgot;break;
   case 'manage':
    body=note('每次打开游戏时验证一次。'+help)+button('change','修改密码','main')+
     button('remove','关闭启动密码')+button('back','返回游戏','quiet');break;
   case 'create':
    body=note('开启后每次启动需输入 4 位密码。'+help)+credentials+ahead+feedback+row(back,next('下一步'));break;
   case 'remove':
    body=note('关闭后，任何人都可以直接打开游戏。'+(html?help:''))+privacy+field('current','当前密码')+feedback+row(back,next(html?'下载无密码版':'确认关闭','danger'))+forgot;break;
   case 'recover':
    body=note('使用上次保存的恢复码重设密码。'+(html?'下一步可选择是否保留名单。':'题库和名单会保留。'))+field('current','恢复码',true)+credentials+ahead+feedback+row(back,next('下一步'));break;
   case 'change':
    body=field('current','当前密码')+credentials+ahead+feedback+row(back,next('下一步'))+forgot;break;
   case 'code':
    body=note('请避开投屏，拍照保存到老师手机。忘记密码时需要这组恢复码。')+
     '<output class="pinCode">'+pending.code+'</output>'+note(html?help:enabled?'确认后原密码和旧恢复码同时失效。':'确认后才会开启启动密码。')+privacy+
     feedback+row(button('back','取消','quiet'),next(html?'已保存，下载新版':enabled?'已保存，确认重设':'已保存，开启密码'));break;
   case 'done':
    body=note(html?'请在下载记录中确认新 HTML 已保存，以后打开这份新文件。旧文件仍保留原设置。':enabled?'下次打开游戏时，请使用新密码。'+help:'下次打开游戏将直接进入首页。')+next('完成');break;
  }
  box.innerHTML='<h1 id="pinTitle">'+title+'</h1>'+body;
  const inputs=[...box.querySelectorAll('input[type=password]')],error=box.querySelector('.pinError');
  const value=id=>box.querySelector('#pin-'+id)?.value;
  for(const input of inputs){
   if(input.inputMode==='numeric')input.oninput=()=>{input.value=input.value.replace(/\D/g,'')};
   input.onkeydown=e=>{
    if(e.key!=='Enter'||e.isComposing||e.repeat)return;
    e.preventDefault();
    const following=inputs[inputs.indexOf(input)+1];
    if(following)following.focus();else box.querySelector('[data-gate="submit"]').click();
   };
  }
  if(inputs.length&&matchMedia('(pointer:fine)').matches)inputs[0].focus({preventScroll:true});
  async function submit(){
   if(step==='done'){if(locked)show(box,'unlock');else box.close();return}
   if(step==='unlock'){await auth.verify(value('current'));enter();return}
   if(step==='remove'||step==='code'){
    const checked=key=>!!box.querySelector('#pin-'+key)?.checked;
    const copy=html?raw=>saveHTML(raw,checked('names'),checked('teams'),checked('heroes')):null;
    if(step==='remove')await auth.disable(value('current'),copy);
    else await pending.confirm(copy);
    control.refresh?.();
    if(locked&&!html)show(box,'unlock');else show(box,'done');
    return;
   }
   const ready=await auth.prepare(value('new'),value('repeat'),value('current'),step==='recover');
   show(box,'code',ready);
  }
  box.onclick=async event=>{
   const action=event.target.closest('[data-gate]')?.dataset.gate;
   if(!action||box.hasAttribute('aria-busy'))return;
   if(action==='back'){
    if(locked)show(box,'unlock');
    else if(step==='manage'||step==='create'||step==='code')box.close();
    else show(box,'manage');
    return;
   }
   if(action!=='submit'){show(box,action);return}
   const controls=[...box.querySelectorAll('button,input')];
   box.setAttribute('aria-busy','true');
   controls.forEach(el=>el.disabled=true);
   if(error)error.textContent='';
   try{await submit()}
   catch(err){
    if(!error)throw err;
    error.textContent=err.message||'未能完成操作，请重试。';
    if(inputs[0]?.id==='pin-current')inputs[0].value='';
   }finally{
    controls.forEach(el=>el.disabled=false);
    box.removeAttribute('aria-busy');
    if(error?.textContent)inputs[0]?.focus();
   }
  };
 }
 let enabled;
 try{
  store=startupStorage(window,document.body.dataset.classroom);
  auth=startupCredentials(store,window.crypto);
  enabled=await auth.load();
 }catch(err){fail(err.message);return}
 // Never restore an already unlocked classroom from the back-forward cache.
 window.addEventListener('pagehide',event=>{if(event.persisted&&auth.enabled())document.body.hidden=true});
 window.addEventListener('pageshow',event=>{if(event.persisted&&auth.enabled())location.reload()});
 control.resumed=window.starDuelPages?.arrive()===true;
 if(!enabled||control.resumed){enter();return}
 // Recovery can export a whole lesson. Wait for its remaining embedded media.
 if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
 if(store.ping)heartbeat=setInterval(store.ping,30000);
 show(gate(),'unlock');
}
