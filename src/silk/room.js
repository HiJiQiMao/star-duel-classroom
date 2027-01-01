// One set of mirrors, two entry paths. A studio launched from the cover has
// no class, student key, or award action, even after a class has just played.
const scenes=[[0,'云端衣帽间'],[2,'蔷薇宫殿'],[8,'晨光花房'],[10,'海风露台'],[6,'玫瑰剧场'],[9,'灯火长街'],[1,'月色花园'],[7,'星轨长廊'],[11,'午夜车站']];
const action=(id,label,v='',cls='',attrs='')=>`<button type="button" class="${cls}" data-do="silk${id}" data-v="${esc(v)}" ${attrs}>${label}</button>`;
const pressed=on=>`aria-pressed="${!!on}"`;
const disabled=on=>on?'disabled':'';
// These actions close over one roster, file input or draft. A different
// teacher panel or the next class must not retain them after dismissal.
const releaseMenu=(...keys)=>()=>{for(const key of keys)delete act['silk'+key]};
const silkSymbol=(shape='hanger')=>{
 const head=(x,y)=>`<circle cx="${x}" cy="${y}" r="3.15"/><path d="M${x-5} ${y+9}q.5-5 5-5t5 5"/>`;
 const group=n=>n===2?head(10,12)+head(22,12):n===3?head(16,6)+head(9,18)+head(23,18):head(9,5)+head(23,5)+head(9,18)+head(23,18);
 const path={
  camera:'<path d="M4 9h6l2-4h8l2 4h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Z"/><circle cx="16" cy="17" r="6"/><path d="M25 13h1"/>',
  lens:'<circle cx="14" cy="14" r="10"/><path d="m21 21 8 8M9 14h10m-5-5v10"/>',
  gown:'<path d="M11 3h2l3 4 3-4h2l2 7-4 3c0 5 5 9 8 13-6 4-16 4-22 0 3-4 8-8 8-13l-4-3zM13 13h6"/>',
  tiara:'<path d="M5 22 3 8l8 6 5-10 5 10 8-6-2 14ZM6 26h20"/>',
  ribbon:'<path d="M14 14C1-2 0 18 6 19l8-2-5 10 5-3 2-7 3 7 5 3-6-10 8 2c6-1 5-21-8-5Z"/><circle cx="16" cy="15" r="2"/>',
  skirt:'<path d="M10 6h12l1 5 5 14c-8 3-16 3-24 0l5-14ZM9 11h14m-10 1-2 14m8-14 2 14"/>',
  gem:'<path d="M2 12l7-7h14l7 7-14 16zM2 12h28M9 12l7 16 7-16-7-7z"/>',
  paw:'<ellipse cx="6" cy="14" rx="2.6" ry="3.4"/><ellipse cx="12" cy="8" rx="2.6" ry="3.7"/><ellipse cx="20" cy="8" rx="2.6" ry="3.7"/><ellipse cx="26" cy="14" rx="2.6" ry="3.4"/><path d="M16 14C11 14 6 22 8 25s6 0 8 0 6 3 8 0-3-11-8-11Z"/>',
  drop:'<path d="M16 3C10 11 6 14 6 19a10 10 0 0 0 20 0c0-5-4-8-10-16Zm-5 17a5 5 0 0 0 5 5"/>',
  closet:'<path d="M4 8h24v18H4zM6 8l6-5h8l6 5M16 8v18m-4-11v4m8-4v4"/>',
  shoe:'<path d="M5 9c4 3 7 5 10 5l3-6 4 7 6 3v5H4zM4 20h24"/>',
  person:head(16,9)+'<path d="M6 27c2-10 18-10 20 0Z"/>',
  jacket:'<path d="m12 5-9 6 4 6 3-2v12h12V15l3 2 4-6-9-6-4 6zM16 11v16"/>',
  hanger:'<path d="M12 9a4 4 0 1 1 6 3.46L16 14v2L2 24v2h28v-2L16 16"/><path d="M5 6v7m-3.5-3.5h7M25 14v4m-2-2h4"/>',
  shine:'<path d="M15 3C16 12 19 15 28 16 19 17 16 20 15 29 14 20 11 17 2 16 11 15 14 12 15 3Z"/><path d="M25 2v8m-4-4h8"/>',
  solo:head(16,12)+'<path d="M8 24h16M24 4v8m-4-4h8"/>',
  awaken:'<path d="M11 3h17v24H11zM9 7 2 9l6 21 10-2M20 8l2 5 4 2-4 2-2 5-2-5-4-2 4-2z"/>',
  rush:'<path d="M19 2 6 18h9l-3 12 14-18h-9Z"/>',
  settings:'<path d="M4 9h10m6 0h8M4 23h5m6 0h13"/><circle cx="17" cy="9" r="3"/><circle cx="12" cy="23" r="3"/>',
  eye:'<path d="M2 16q14-21 28 0-14 21-28 0Z"/><circle cx="16" cy="16" r="4.5"/>',
  flight:'<path d="M16 2q3 2 3 11l10 7v3l-10-3-1 5 4 3v2l-6-1-6 1v-2l4-3-1-5-10 3v-3l10-7q0-9 3-11Z"/>',
  garden:'<path d="M16 16C1-7-3 17 10 18-1 26 15 32 16 18 17 32 33 26 22 18 35 17 31-7 16 16ZM16 16Q16 9 13 6M16 16Q16 9 19 6"/>',
 };
 return `<svg class="ico" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${path[shape]||group(silkKinds[shape]?.count||2)}</svg>`;
};
function topLine(back,title,links=''){
 return `<header class="silkTop"><div>${action(back[0],icon('back')+'<span>'+back[1]+'</span>','','silkBack','aria-label="'+back[1]+'"')}</div><h1>${silkSymbol()}${title}</h1><div>${links}${toolsBar(false)}</div></header>`;
}
function screenFrame(name,content,scene=0,extra=''){
 const sceneImage=$('.silkBackdrop');
 clearSurfaces();
 setView('silk'+name,`<section class="silkPage silk${name} ${extra} ${gentle()?'silkStill':''}"><img class="silkBackdrop" alt="" decoding="async" draggable="false"><div class="silkWash"></div>${content}</section>`);
 // Keep the previous decoded image until the browser has its replacement.
 if(sceneImage?.naturalWidth)$('.silkBackdrop').replaceWith(sceneImage);
 changeBackdrop(scene);
}
function readTrial(){
 let store;
 try{store=JSON.parse(localStorage.getItem(trialKey))}catch{}
 const looks=new Map();
 for(const l of Array.isArray(store?.looks)?store.looks:[])if(Number.isInteger(l?.person)&&PEOPLE[l.person])looks.set(l.person,cleanLook(l));
 const id=workbenchCast?.pick??(looks.has(store?.last)&&inPool(store.last)?store.last:defaultGuests[0]);
 return {look:looks.get(id)||(id===0?putOn(defaults(0),'suit',40):defaults(id)),looks,scene:scenes.some(row=>row[0]===store?.scene)?store.scene:1};
}
let fitting=null;
function startTrial(fromSetup=false){
 if(typeof starBridge!=='undefined'&&starBridge&&!starBridge.trial)return;
 const state=readTrial();
 fitting={...state,record:null,trial:true,fromSetup,part:'suit',history:[],changes:new Map(),seat:-1};
 drawRoomView();
}
function openMirror(i){
 const seat=seatsNow()[i];if(!seat)return;
 fitting={seat:i,record:seat.classId?seat.record:null,trial:false,name:seat.name,look:{...seat.base},part:'roles',wish:seat.wish,
  history:[],scene:0,looks:new Map(),changes:new Map()};
 drawRoomView();
}
function drawRoomView(){
 const v=fitting;
 const starter=v.record&&!v.record.items.length&&visibleCast(v.record).length===2;
 const header=topLine(['CloseMirror',v.trial&&!v.fromSetup?'体验馆':'返回开局'],v.trial?'试衣间':esc(v.name)+'的衣橱');
 const caption=starter?'每 3 件不同单品解锁新角色':v.trial?'自由试穿 · 仅保存在本机':v.record?'只显示已拥有的单品':'本局试穿 · 不保存到学生衣橱';
 const actions=action('ShuffleLook',icon('swap')+'随机搭配','','silkSoft')+action('ResetLook','还原','','silkSoft')+action('UndoLook','撤回','','silkSoft');
 const keys=action('Closer',silkSymbol('lens')+'<span>近看</span>','','silkSoft silkNear','aria-pressed="false" aria-label="近看造型"')+
  action('Photo',silkSymbol('camera')+'<span>拍照</span>','','silkSoft silkTakePhoto','aria-label="拍照留念"')+
  (v.trial?action('Album',icon('book')+'<span>相册</span>','','silkSoft','aria-label="本机相册"'):'');
 screenFrame('Room',`${header}<div class="silkStudio">
  <section class="silkMirror"><div class="silkCameraTools">${keys}</div><div class="silkNameTag"></div><div class="silkStand">${avatar('mirror',v.look)}</div>
   ${starter?'':`<div class="silkLookBar">${actions}</div>`}</section>
  <section class="silkCase">
   <div class="silkCaseHead"><b>${starter?'选个角色':'我的搭配'}</b><small>${caption}</small></div>
   <nav class="silkTabs" aria-label="衣橱分类"></nav><div class="silkShelf"></div>
   <footer class="silkCaseFoot">${v.trial?action('Scenes',icon('layers')+'换背景','','silkSoft'):v.record&&!starter?action('Pin','保存定妆','','silkSoft'):''}
   ${action('SaveLook',icon('check')+(v.trial?'保存造型':'穿这套出战'),'','silkPrimary')}</footer>
  </section></div>`,v.scene,starter?'silkStarter':v.trial?'silkTrialRoom':'');
 drawShelf();
}
// The thumbnails are examples only. A preference is just one string and
// never goes through the item handler, even on an empty first-day wardrobe.
function wishStrip(v){
 if(v.trial)return '';
 const samples={auto:['air-pet-2','air-wings-3'],flight:['air-pet-3','air-wings-0'],garden:['bunny','wing']};
 const cards=Object.entries(wishes).map(([key,name])=>{
  const [pet,wings]=samples[key];
  const art=`<span class="silkWishArt" aria-hidden="true"><img alt="" draggable="false" decoding="async" data-asset="${wings}"><img alt="" draggable="false" decoding="async" data-asset="${pet}"></span>`;
  return action('Wish',art+`<span>${silkSymbol(key==='auto'?'shine':key)}${name}</span>`,key,'',pressed(key===v.wish));
 });
 return `<div class="silkWishes" role="group" aria-label="答对优先获得"><span>答对后，想先收集什么？</span>${cards.join('')}</div>`;
}
function drawShelf(reuse=false,animated=false){
 const v=fitting,l=v.look,person=l.person;
 let sets=partsFor(l).map(k=>[k,labelFor(k,l),catalog(k,l).filter(item=>allowed(v.record,k,item.id,person))]);
 sets=sets.filter(([k,,items])=>items.length>1||(k==='suit'&&l.school));
 const info=PEOPLE[person];
 if(!sets.some(([k])=>k===v.part))v.part='roles';
 const tabs=$('.silkTabs'),shelf=$('.silkShelf'),left=tabs.scrollLeft,rail=tabs.scrollTop,top=shelf.scrollTop;
 const tabIcon={roles:'person',suit:'gown',skirt:'skirt',cape:'jacket',head:'tiara',wings:'garden',pet:'paw',gems:'gem',dye:'drop',hair:'ribbon',face:'eye',shirt:'jacket',bottom:'skirt',shoes:'shoe',stock:'shoe',footwear:'shoe'};
 const tab=(k,name)=>action('Tab',silkSymbol(tabIcon[k]||'shine')+`<span>${name}</span>`,k,'',pressed(k===v.part));
 tabs.innerHTML=tab('roles','角色')+sets.map(([k,name])=>tab(k,name)).join('');
 // Keep all categories visible on the projector, including school uniforms.
 tabs.classList.toggle('silkTwinRail',tabs.children.length>10);
 tabs.scrollLeft=left;tabs.scrollTop=rail;
 if(v.trial)$('.silkCaseHead b').textContent=v.part==='roles'?'角色 · '+visibleCast(null).length:labelFor(v.part,l)+' · '+sets.find(row=>row[0]===v.part)[2].length;
 shelf.dataset.category=v.part;
 $('.silkNameTag').innerHTML=`<strong>${esc(info.name)}</strong><span>${esc(info.role)}</span>`;
 const undo=$('[data-do=silkUndoLook]');if(undo)undo.disabled=!v.history.length;
 const pin=$('[data-do=silkPin]');
 if(pin)pin.textContent=v.record.pinned[person]?'更新定妆':'保存定妆';
 const set=sets.find(row=>row[0]===v.part);
 const roles=visibleCast(v.record);
 if(!set){
  const ordered=roles.length===PEOPLE.length?idxList(30).flatMap(i=>[i,30+i]):roles;
  const hint=v.record?nextRoleHint(roles,person,v.record.items.length):'';
  const progress=v.record?`已解锁 ${roles.length} / ${visibleCast(null).length} 位 · ${v.record.items.length} 件单品 · ${hint}`:'';
  const tip=v.record?`<p class="silkHint">${esc(progress)}</p>`:'';
  if(v.record&&$('.silkStarter'))$('.silkCaseHead small').textContent=hint;
  // A role change within this mirror never unlocks another character.
  // Retain the grid, scroll position and keyboard focus during fast taps.
  const grid=reuse&&shelf.querySelector('.silkRoles');
  if(grid){
   if(v.record)shelf.querySelector('.silkHint').textContent=progress;
   grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
   grid.querySelector(`[data-v="${person}"]`)?.setAttribute('aria-pressed','true');
   shelf.querySelector('.silkPin')?.remove();
  }else{
   shelf.innerHTML=wishStrip(v)+tip+`<div class="silkRoles">${ordered.map(i=>action('Role',face(i)+`<span>${esc(PEOPLE[i].name)}</span>`,i,'',pressed(i===person))).join('')}</div>`;
   if(!v.trial)fillIcons(shelf);
  }
 }else{
  const [k,,items]=set;
  shelf.innerHTML=`<div class="silkItems">${items.map(item=>{
   const chosen=isWorn(l,k,item.id);
   return action('Item',itemIcon(item,k)+`<span>${esc(item.name)}</span>`,k+':'+item.id,'',pressed(chosen));
  }).join('')}</div>`;
  fillIcons(shelf);
 }
 if(canRestoreLook(l,v.record?.pinned[person]))shelf.insertAdjacentHTML('afterbegin',action('RestorePin',silkSymbol('shine')+'换回我的定妆','','silkSoft silkPin'));
 shelf.scrollTop=reuse?top:0;
 if(!reuse||!tabs.querySelector('[aria-pressed=true]')?.offsetParent)tabs.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 renderModel($('#silk-mirror'),l,animated);
}
function changeMirror(look,remember=true){
 const v=fitting;
 if(remember){v.history.push(v.look);if(v.history.length>30)v.history.shift()}
 v.changes.set(v.look.person,v.look);v.look=cleanLook(look,v.record);drawShelf(true,true);
}
act.silkCloser=(_,button)=>{
 const mirror=$('.silkMirror');if(!fitting||!mirror)return;
 const close=mirror.classList.toggle('silkCloseup');
 button.setAttribute('aria-pressed',String(close));button.setAttribute('aria-label',close?'查看全身':'近看造型');button.querySelector('span').textContent=close?'全身':'近看';
 renderModel($('#silk-mirror'),fitting.look);
};
act.silkTab=k=>{if(!fitting)return;fitting.part=k;drawShelf()};
act.silkWish=value=>{
 const v=fitting;if(!v||v.trial||safeWish(value)!==value)return;
 v.wish=value;
 for(const b of $$('.silkWishes button'))b.setAttribute('aria-pressed',String(b.dataset.v===value));
};
act.silkRole=raw=>{
 const v=fitting,i=+raw;if(!v||!visibleCast(v.record).includes(i)||v.look.person===i)return;
 changeMirror(v.changes.get(i)||v.looks.get(i)||(v.record?savedLook(v.record,i):defaults(i)));
};
act.silkItem=value=>{
 const v=fitting,[k,id]=value.split(':');
 if(v&&k===v.part&&allowed(v.record,k,+id,v.look.person))changeMirror(putOn(v.look,k,+id));
};
act.silkResetLook=()=>changeMirror(defaults(fitting.look.person));
act.silkUndoLook=()=>{if(fitting?.history.length)changeMirror(fitting.history.pop(),false)};
act.silkShuffleLook=()=>{
 const v=fitting;let l=defaults(v.look.person);
 for(const k of ['suit','skirt','head','gems','cape','wings','pet','dye']){
  if(!usable(k,l)||Math.random()<.34)continue;
  const items=catalog(k,l).filter(it=>allowed(v.record,k,it.id,l.person)&&it.id!==l[k]);
  if(items.length)l=putOn(l,k,items[Math.floor(Math.random()*items.length)].id);
 }
 if(v.record&&!v.record.items.length)return say('先答对几题，就能搭配新单品了');
 changeMirror(l);
};
act.silkScenes=()=>{
 if(!fitting?.trial)return;
 panel('切换背景',`<div class="silkSceneList">${scenes.map(([id,label])=>action('Scene',label,id,'',pressed(id===fitting.scene))).join('')}</div>`);
};
act.silkScene=value=>{
 if(!fitting?.trial||!scenes.some(row=>row[0]===+value))return;
 fitting.scene=+value;changeBackdrop(fitting.scene);dismiss();
};
function saveMirror(pin){
 const v=fitting;if(!v)return;
 if(v.trial){
  const looks=new Map(v.looks);looks.set(v.look.person,v.look);
  try{localStorage.setItem(trialKey,JSON.stringify({last:v.look.person,looks:[...looks.values()],scene:v.scene}));v.looks=looks;say('已保存 '+PEOPLE[v.look.person].name+' 的试穿造型')}
  catch{say('本机存储空间不足，这次造型未保存')}
  return;
 }
 const i=v.seat,person=v.look.person;
 if(v.record){
  if(!pictureStore.isCurrent())return say('本机资料已变化或无法读取，造型未保存。请重新打开游戏后再试。',5000);
  if(!isFreshSeat(i,v.name))return staleDesk();
  const r=cleanRecord(v.record),look=cleanLook(v.look,r);
  if(pin)r.pinned[person]=look;
  r.last=person;r.looks[person]=look;r.wish=safeWish(v.wish);
  if(!writeClass(desk.book,[[v.name,r]]))return say('其他窗口有改动或本机空间不足，造型未保存，请返回开局重新选择。',5500);
  v.record=r;desk.selected.set(v.name,look);
  if(pin){drawShelf(true);return say('已为这个角色保存定妆，随时可以换回')}
 }else{desk.guests[i]=v.look;desk.guestWishes[i]=safeWish(v.wish)}
 fitting=null;showSetup();
}
act.silkSaveLook=()=>saveMirror(false);
act.silkPin=()=>saveMirror(true);
act.silkRestorePin=()=>{const pin=fitting?.record?.pinned[fitting.look.person];if(pin)changeMirror(pin)};
act.silkCloseMirror=()=>{
 const trial=fitting?.trial&&!fitting.fromSetup;fitting=null;
 if(trial){cover();act.experience()}else showSetup();
};
