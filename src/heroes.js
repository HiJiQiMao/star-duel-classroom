const kits=[
 {name:'龙焰天陨',nameEn:'Dragonflame',small:'焰星',color:'#ff6e38',light:'#ffe17a',ico:'flame'},
 {name:'万晶冰封',nameEn:'Crystal Freeze',small:'冰晶',color:'#339bff',light:'#9effff',ico:'gem'},
 {name:'星月潮汐',nameEn:'Lunar Tide',small:'月光',color:'#df54ff',light:'#ffcaff',ico:'spark'},
 {name:'撼岳风暴',nameEn:'Mountainstorm',small:'旋风',color:'#0ad590',light:'#cfff72',ico:'swap'},
 {name:'天隼耀日',nameEn:'Sunhawk',small:'光弹',color:'#ff7825',light:'#ffed56',ico:'shield'},
 {name:'雷霆瞬闪',nameEn:'Thunderflash',small:'电弧',color:'#655eff',light:'#65f8ff',ico:'bolt'}
];
const realms=['异星十人组','霓虹岭南','云阙'];
const starters=@NOVA@;
const starterById=new Map(starters.map(h=>[h.id,h]));
const realmHeroes=realms.map((_,n)=>starters.filter(h=>h.group===n));
const spellOf=h=>h.bridgeSpell||(h.img?kits[h.kit]:{...kits[h.kit],color:h.color,light:h.light,name:h.spell,nameEn:h.spellEn});
const moveEn=['Opening Strike','Signature Arc','Tactical Summon','Finishing Burst','Ultimate'];
const englishMode=()=>typeof rally!=='undefined'&&rally.lang?.()==='en';
// Visual labels stay in Chinese so the compact cards remain readable. English is reserved for the announcer.
const skillTitle=(h,index=4)=>{
 if(h.skillNames?.[index])return h.skillNames[index];
 const book=typeof repertoire!=='undefined'?repertoire?.[h.id]:null;
 const skill=book?.skills?.[index];
 return skill?.name||((index===4?h.spell:((h.name||'英雄')+' '+['突击','弧斩','召唤','爆发'][index]))||kits[h.kit]?.name||'技能');
};
const skillVoiceTitle=(h,index=4)=>{
 const book=typeof repertoire!=='undefined'?repertoire?.[h.id]:null;
 const skill=book?.skills?.[index];
 if(englishMode())return skill?.nameEn||((index===4?h.spellEn:((h.alias||h.name)+' '+moveEn[index]))||kits[h.kit]?.nameEn||'Skill');
 return skillTitle(h,index);
};
let picking=0;
const galleryKey=storeKey+'.gallery';
function loadGallery(){let a=bundle?.heroes||[];try{a=JSON.parse(localStorage.getItem(galleryKey))||a}catch{}return Array.isArray(a)?a.filter(h=>h&&/^custom[a-z0-9]+$/.test(h.id)&&typeof h.img==='string'&&/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(h.img)&&kits[h.kit]&&typeof h.name==='string'):[]}
let gallery=loadGallery(),gallerySaved=true;
const heroOf=(t,i)=>starterById.get(t?.hero)||gallery.find(h=>h.id===t?.hero)||starterById.get(defaults(i).hero)||starters[i%starters.length];
// Retired art may still be selected in a saved classroom. Keep the class and its decks intact.
S.teams.forEach((t,i)=>{t.hero=heroOf(t,i).id});
function storeGallery(){
 try{localStorage.setItem(galleryKey,JSON.stringify(gallery));gallerySaved=true}catch{gallerySaved=false}return gallerySaved;
}
function loadHeroImage(e){
 const input=e.target,file=input.files[0];input.value='';if(!file)return;
 if(file.size>15*1024*1024)return say('请选择小于 15 MB 的图片');
 if(!/^image\/(png|webp|jpeg)$/i.test(file.type)&&!(!file.type&&/\.(png|jpe?g|webp)$/i.test(file.name)))return say('请选择 PNG、JPG 或 WebP 图片');
 // Only the most recent selection can open the cropper. A blob URL avoids
 // retaining a second, base64-encoded copy of the full-size source image.
 const img=new Image(),url=URL.createObjectURL(file);input.pendingImage=img;
 const finish=()=>{
  URL.revokeObjectURL(url);img.onload=img.onerror=null;
  if(input.pendingImage!==img)return false;
  delete input.pendingImage;return input.isConnected;
 };
 img.onerror=()=>{if(finish())say('图片无法读取，请换一张图片')};
 img.onload=()=>{
  if(!finish())return;
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>5e7)return say('图片尺寸过大或无法识别，请缩小后重试');
  try{avatarEditor(img,file.name.replace(/\.[^.]+$/,'').slice(0,7))}catch{say('这张图片无法处理，请更换图片')}
 };img.src=url;
}
function avatarEditor(img,name){
 const inDojo=screen==='dojo',side=Number($('#heroUpload')?.dataset.side||0);
 const probe=document.createElement('canvas');probe.width=probe.height=36;
 const sampler=probe.getContext('2d');sampler.drawImage(img,0,0,36,36);
 const pix=sampler.getImageData(0,0,36,36).data;
 let photo=!inDojo&&!pix.some((n,k)=>k%4===3&&n<190),kit=2,zoom=1,px=0,py=0;
 panel(icon('upload')+'创建新英雄',`<div class="maker"><div><div class="cropBox"><canvas id="crop" width="480" height="480" aria-label="拖动图片调整位置"></canvas></div><div class="row zoom">${icon('minus')}<input id="zoom" type="range" aria-label="缩放" min="0.6" max="3.5" value="1" step="0.01">${icon('plus')}</div></div><div><label class="fieldTitle" for="heroName">英雄名字</label><input id="heroName" value="${esc(name)}" maxlength="7" placeholder="为英雄取个名字"><b class="fieldTitle">出场造型</b><div class="choices">${btn('shape','完整立绘','pick',0)}${btn('shape','圆形头像','pick',1)}</div><b class="fieldTitle">专属大招</b><div class="choices">${kits.map((r,i)=>btn('kit',icon(r.ico)+r.name,'pick',i)).join('')}</div></div></div><p class="note heroNote">拖动图片调整位置，滑动下方横条缩放。透明底图片适合立绘，普通照片可选圆形头像。图片仅在本机处理。</p>`,btn('close','返回')+btn('addHero','加入并选用','primary'),{size:'mid',block:true,dispose,close:()=>inDojo?act.actorList(side):heroPicker(true)});
 const c=$('#crop'),ctx=c.getContext('2d'),z=$('#zoom');let drag,frame=0;
 function dispose(){
  cancelAnimationFrame(frame);frame=0;
  for(const key of ['shape','kit','addHero'])delete act[key];
  c.onpointerdown=c.onpointermove=c.onlostpointercapture=z.oninput=null;
  c.width=c.height=1;img.removeAttribute('src');
 }
 function preview(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})}
 function flush(){cancelAnimationFrame(frame);frame=0;paint()}
 function paint(target=ctx){
  const scale=480*zoom/(photo?Math.min:Math.max)(img.naturalWidth,img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;
  px=clamp(px,-(photo?Math.max(0,w/2-240):w/2+155),photo?Math.max(0,w/2-240):w/2+155);py=clamp(py,-(photo?Math.max(0,h/2-240):h/2+155),photo?Math.max(0,h/2-240):h/2+155);
  target.clearRect(0,0,480,480);target.imageSmoothingQuality='high';target.drawImage(img,240+px-w/2,240+py-h/2,w,h);
 }
 function sync(){
  c.classList.toggle('round',photo);z.min=photo?'1':'0.6';z.value=zoom;zoom=+z.value;
  for(const [action,n] of [['shape',+photo],['kit',kit]])$$(`[data-do="${action}"]`).forEach(b=>{b.classList.toggle('active',+b.dataset.v===n);b.setAttribute('aria-pressed',+b.dataset.v===n)});flush();
 }
 z.oninput=()=>{zoom=+z.value;preview()};
 c.onpointerdown=e=>{e.preventDefault();c.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,px,py,id:e.pointerId}};
 c.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;px=drag.px+(e.clientX-drag.x)*480/c.clientWidth;py=drag.py+(e.clientY-drag.y)*480/c.clientHeight;preview()};c.onlostpointercapture=()=>drag=null;
 act.shape=v=>{photo=!!+v;zoom=1;px=py=0;sync()};act.kit=v=>{kit=+v;sync()};sync();
 act.addHero=()=>{
  const name=clean($('#heroName').value);if(!name)return say('先给英雄起个名字');
  if(frame)flush();
  if(!ctx.getImageData(0,0,480,480).data.some((n,i)=>i%4===3&&n>30))return say('画面没有可见内容，请调整位置');
  // Re-render from the source for HD displays; the drag preview stays inexpensive.
  const art=document.createElement('canvas');
  art.width=art.height=Math.max(480,Math.min(1024,Math.max(img.naturalWidth,img.naturalHeight)));
  const out=art.getContext('2d');out.scale(art.width/480,art.height/480);paint(out);
  const h={name,id:'custom'+uid(),img:art.toDataURL('image/webp',.93),kit,photo};gallery.push(h);
  const ok=storeGallery();dismiss();
  if(inDojo){
   act.selectActor(side+':'+(starters.length+gallery.length-1));
   if(!ok)say('本次可用。存储空间不足，请导出课件',4800);
   return;
  }
  choose(picking,h.id);say(ok?'已加入英雄库，点击锁定即可出战':'本次可用。存储空间不足，请导出课件',ok?1900:4800);
 };
}
function portrait(h){return h.img?`<img class="${h.photo?'photo':''}" src="${h.img}" alt="" draggable="false">`:`<i class="art novaFace ${h.id}" aria-hidden="true"></i>`}
function puppet(h){return h.img?`<span class="puppet custom">${portrait(h)}</span>`:`<span class="puppet novaCard ${h.id}" style="--aura:${h.color};--glint:${h.light}" aria-hidden="true"><i class="paint"></i>${atmosphere(h)}<i class="foil"></i>${foilFrame(h)}<b>${esc(h.name)}</b></span>`}
function heroPicker(keep=false){
 const hList=gallery.map(h=>`<div class="heroCell"><button class="heroCard" ${taken(picking,h.id)?'disabled':''} data-do="takeCustom" data-v="${h.id}"><span class="headshot kit${h.kit}">${puppet(h)}</span><b>${esc(h.name)}</b><span>${icon(kits[h.kit].ico)}${kits[h.kit].name}</span></button>${ib('deleteHero','trash','移除英雄',h.id,'sm removeHero')}</div>`).join('');
 panel(icon('hero')+'自定义英雄',`<div class="heroGrid">${hList}<button class="uploadCard" data-do="newHero">${icon('upload')}上传英雄<small>PNG · JPG · WebP</small></button></div><input hidden type="file" id="heroUpload" accept="image/png,image/jpeg,image/webp"><p class="heroNote note">为${esc(matchLabel(picking))}挑选英雄。上传后可以裁剪、取名、搭配大招，图片只保存在这台设备。</p>`,btn('close','返回选角'),{keep});
 $('#heroUpload').onchange=loadHeroImage;
}
act.moreHeroes=v=>{picking=+v;heroPicker()};
act.newHero=()=>$('#heroUpload').click();
act.takeCustom=id=>{dismiss();choose(picking,id)};
act.deleteHero=id=>{confirmBox('移除英雄','<p>移除这张自定义图片后，需要重新上传才能使用。</p>','移除',()=>{
 gallery=gallery.filter(h=>h.id!==id);S.teams.forEach((t,i)=>{if(t.hero===id){t.hero=defaults(i).hero;locked[i]=false}});party.forEach((t,i)=>{if(t.hero===id)t.hero=seatDefaults[i]});storeGallery();saveSeats();
 const series=batches.waiting();if(series){
  series.lineup?.forEach((t,i)=>{if(t.hero===id)t.hero=seatDefaults[i]});
  for(const i of batches.current(series))redrawSeat(i);
 }else home();
 if(!waitingPick(picking))heroPicker(true);
 },()=>heroPicker(true),'bad')};
