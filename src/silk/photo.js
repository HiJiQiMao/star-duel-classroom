// Dress-up snapshots contain only the numbered costume layers and stage.
// Never capture the page, the webcam, questions, class ids or student labels.
const albumKey=trialKey+'.album';
function readAlbum(){
 let data;try{data=JSON.parse(localStorage.getItem(albumKey))}catch{}
 return (Array.isArray(data)?data:[]).slice(0,12).filter(a=>Array.isArray(a?.looks)&&a.looks.length&&a.looks.length<=4&&scenes.some(([id])=>id===a.scene))
  .map(a=>({looks:a.looks.map(l=>cleanLook(l)),scene:a.scene}));
}
function savePhoto(looks,scene){
 const item={looks:looks.map(l=>cleanLook(l)),scene},key=JSON.stringify(item);
 const album=[item,...readAlbum().filter(a=>JSON.stringify(a)!==key)].slice(0,12);
 try{localStorage.setItem(albumKey,JSON.stringify(album));say('已存入试衣间相册 · 仅保留最近 12 张');return true}
 catch{say('相册空间不足，可直接下载照片')}
}
act.silkAlbum=()=>{
 if(!fitting?.trial)return;
 const album=readAlbum();
 if(!album.length)return say('点「拍照」保存第一张造型照');
 panel(silkSymbol('camera')+'我的相册',`<div class="silkAlbumGrid">${album.map((entry,j)=>action('ViewPrint',face(entry.looks[0].person)+`<span>${esc(PEOPLE[entry.looks[0].person].name)} · ${entry.looks.length===1?'单人':entry.looks.length+' 人合影'}</span>`,j)).join('')}</div><p class="note">保留最近 12 张。点开即可下载高清照片。</p>`,btn('close','返回试衣间','primary'),{size:'wide silkTeacher',dispose:releaseMenu('ViewPrint')});
 act.silkViewPrint=i=>{const a=album[i];if(a)photoPanel(a.looks,a.scene,'album')};
};
act.silkPhoto=()=>{
 if(screen==='silkRoom'&&fitting)return photoPanel([fitting.look],fitting.scene,fitting.trial?'trial':'student');
 if(screen==='silkResult'&&finishState)photoPanel(finishState.looks,finishState.scene,'result');
};
function photoPanel(initial,scene,source){
 const trial=source==='trial',saved=source==='album',group=initial.map(l=>cleanLook(l));
 let active=group.slice(),generation=0,working=false,valid=true;
 // The active mirror can be newer than its last saved look. Re-adding its
 // model to a group must preserve the exact outfit shown in the preview.
 const cards=trial?idxList(30).flatMap(i=>[i,30+i]).filter(inPool).map(i=>i===group[0].person?group[0]:
  fitting.changes.get(i)||fitting.looks.get(i)||defaults(i)):group;
 const canPick=trial||group.length>1&&!saved;
 const list=canPick?`<section><h3>${trial?'邀请合影 · 最多 4 人':'选人拍照'}</h3><div class="silkPhotoPicks">${cards.map((l,i)=>action('PhotoPick',face(l.person)+`<span>${trial?'':(i+1)+'P · '}${esc(PEOPLE[l.person].name)}</span>`,trial?l.person:i)).join('')}</div></section>`:'';
 panel(silkSymbol('camera')+'拍照留念',`<div class="silkPhoto ${canPick?'hasGuests':''}"><div class="silkPrint"><canvas width="1" height="1" role="img" aria-label="造型照片"></canvas><span role="status">照片正在生成…</span></div>${list}</div>`,
  btn('close',saved?'返回相册':'返回','subtle')+'<i class="fill"></i>'+(saved?'':btn('silkKeepPrint','存入相册','','','disabled'))+btn('silkDownloadPrint',icon('download')+'下载高清照片','primary','','disabled'),
  {size:'wide silkTeacher silkPhotographer',close:saved?act.silkAlbum:dismiss,dispose:()=>{valid=false;generation++;releaseMenu('PhotoPick','KeepPrint','DownloadPrint')()}});
 const print=$('.silkPrint canvas'),message=$('.silkPrint span'),downloadButton=$('[data-do=silkDownloadPrint]'),keepButton=$('[data-do=silkKeepPrint]');
 function refresh(){
  generation++;
  for(const b of $$('.silkPhotoPicks button')){
   const selected=trial?active.some(l=>l.person===+b.dataset.v):active.includes(group[b.dataset.v]);
   b.setAttribute('aria-pressed',String(selected));
  }
  message.hidden=false;message.textContent='照片正在生成…';downloadButton.disabled=true;if(keepButton)keepButton.disabled=true;
  if(!working)render();
 }
 async function render(){
  working=true;
  const ticket=generation,current=()=>valid&&generation===ticket&&print.isConnected;
  try{
   const result=await makePrint(active.slice(),scene,current);
   if(!result||!current())return;
   print.width=result.width;print.height=result.height;print.getContext('2d').drawImage(result,0,0);result.width=0;
   message.hidden=true;downloadButton.disabled=false;if(keepButton){keepButton.disabled=false;keepButton.textContent='存入相册'}
  }catch{if(current())message.textContent='照片未生成，请重新打开或检查离线素材'}
  finally{working=false;if(valid&&generation!==ticket)render()}
 }
 act.silkPhotoPick=value=>{
  const i=Number(value),who=trial?cards.find(l=>l.person===i):group[i];if(!who)return;
  const at=active.findIndex(l=>trial?l.person===i:l===who);
  if(at>=0){if(active.length===1)return say('至少保留一位角色');active.splice(at,1)}
  else if(active.length<4)active.push(who);else return say('最多 4 人，点选已选中的角色可以移出合影');
  refresh();
 };
 act.silkKeepPrint=()=>{if(keepButton&&!keepButton.disabled&&savePhoto(active,scene)){keepButton.disabled=true;keepButton.textContent='已存入相册'}};
 act.silkDownloadPrint=()=>{
  if(downloadButton.disabled)return;
  const key=generation,name='星穹衣橱-'+(active.length>1?active.length+'人合影':'造型照')+'.png';
  const fail=()=>{if(valid&&key===generation){downloadButton.disabled=false;say('照片无法导出，请使用完整离线版重试')}};
  downloadButton.disabled=true;
  try{print.toBlob(blob=>{
   if(!valid||key!==generation)return;
   if(!blob)return fail();
   downloadButton.disabled=false;download(name,blob,'image/png');
  },'image/png')}catch{fail()}
 };
 refresh();
}
async function makePrint(looks,scene,current){
 const bg=await pic('bg'+scene);if(!current())return;
 const count=looks.length,w=count===1?1440:2560,h=count===1?1920:count===2?1600:count===3?1300:1080;
 const card=canvasOf(w,h),ctx=card.getContext('2d'),size=Math.max(w/bg.width,h/bg.height);
 ctx.imageSmoothingQuality='high';ctx.drawImage(bg,(w-bg.width*size)/2,(h-bg.height*size)/2,bg.width*size,bg.height*size);
 const wash=ctx.createLinearGradient(0,0,0,h);
 wash.addColorStop(0,'#ffe0f44d');wash.addColorStop(.4,'#fff4fa12');wash.addColorStop(.78,'#fff5e014');wash.addColorStop(1,'#76406399');ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
 const spacing=w*.93/count,ground=h*.886;
 const temp=canvasOf(38,47);
 // Reuse one full-resolution surface and paint sequentially, so a four-person
 // photo cannot allocate four dye buffers or leave a partial frame on screen.
 try{
  for(let i=0;i<count;i++){
   const look=looks[i],x=w*.5+(i-(count-1)/2)*spacing;
   if(!current()||!await paint(temp,look,1292)||!current())return;
   const wide=look.wings||look.pet||male(look)&&look.gems;
   const width=Math.min(h*.85*38/47,spacing*(wide?1.03:male(look)?1.18:1.28)),height=width*47/38;
   ctx.save();ctx.translate(x,ground);ctx.scale(width*.44,height*.042);
   const glow=ctx.createRadialGradient(0,0,0,0,0,1);glow.addColorStop(0,'#fff4d9fa');glow.addColorStop(.55,'#fff4dfed');glow.addColorStop(.8,'#ffdae5af');glow.addColorStop(1,'#fffaf400');
   ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);ctx.restore();
   ctx.drawImage(temp,x-width/2,ground-height*.974,width,height);
  }
  ctx.strokeStyle='#fff7e5';ctx.lineWidth=4;ctx.strokeRect(22,22,w-44,h-44);ctx.lineWidth=1.8;ctx.strokeRect(32,32,w-64,h-64);
  ctx.fillStyle='#fff7f0';ctx.textAlign='center';ctx.shadowColor='#54203a';ctx.shadowBlur=9;ctx.font=`bold ${Math.round(h*.034)}px STKaiti,KaiTi,serif`;ctx.fillText('✦   星 穹 衣 橱   ✦',w/2,h*.955);
  return card;
 }finally{temp.width=0;if(!current())card.width=0}
}
