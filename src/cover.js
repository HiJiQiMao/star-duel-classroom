function celestialDial(){
 const marks=idxList(72).map(n=>`<path transform="rotate(${n*5})" d="M0 -236v${n%6?4:12}"/>`).join('');
 const gems=idxList(8).map(n=>`<path transform="rotate(${n*45})" d="M0 -265 5 -243 0 -218 -5 -243Z"/>`).join('');
 return `<svg viewBox="-270 -270 540 540" class="dial" fill="none" stroke="currentColor" stroke-width=".86" aria-hidden="true"><circle r="243"/><circle r="224" stroke-opacity=".54"/><circle r="197" stroke-dasharray="2 6"/><g opacity=".8">${marks}</g><g fill="currentColor">${gems}</g><g opacity=".46"><path d="M0 -243 172 172 -243 0 172 -172 0 243 -172 -172 243 0 -172 172Z"/><path d="M-224 0 0 -224 224 0 0 224Z"/></g></svg>`;
}
function cover(){
 stopGame();stopRolling();mode='classic';pair=null;duelPlayers=null;matchTeams=null;locked=[false,false];
 const faces=coverPair(),direct=usesSeats(bundle?.startMode||'classic'),matching=bundle?.startMode==='pairs';
 const race=racing('multi'),n=questionCount(deck(),S.rules,'multi');
 const drawing=bundle?.startMode==='randomOne';
 const lesson=drawing?`<b>单人随机<span>·</span>每人 ${questionCount(deck(),S.rules,'randomOne')} 题</b><p>${esc(deck().name)} · 按姓名或学号抽一人独立答题</p>`:matching?`<b>知识消消乐<span>·</span>${seatCount(S.rules,'pairs')} 人<span>·</span>${S.rules.timer?S.rules.timer+' 秒':'不限时'}</b><p>${esc(deck().name)} · 点题目配答案，消除三对放大招！</p>`:`<b>${partyCount()} 人${race?'竞速':'同屏'}<span>·</span>${n?'每人 '+n+' 题':'需补充题目'}<span>·</span>${S.rules.timer?S.rules.timer+' 秒':'不限时'}</b><p>${race?'各答各的题，先答完就赢。答错也计进度。':'各答各的题，比总分。累计答对 3 题释放大招！'}</p>`;
 const tint=h=>`--ink:${h.color};--shine:${h.light}`;
 const side=(h,i)=>`<div aria-hidden="true" class="coverSide side${i} ${h.id} ${h.group===2?'distant':''}" style="${tint(h)}"><i></i><span class="heroRim"></span>${atmosphere(h,12)}</div>`;
 const preview=(h,i)=>`<button type="button" class="coverHero side${i}" data-do="coverCast" data-v="${i}" style="${tint(h)}" aria-label="${h.name}，试放大招${h.spell}">
  <span aria-hidden="true" class="pointerGlow"></span>
  <span class="spellPreview" aria-hidden="true"><span class="skillEmblem">${icon(spellOf(h).ico)}</span><span class="spellWords"><b>${h.spell}</b><small>点击试招</small></span></span>
 </button>`;
 const tag=(h,i)=>`<button class="coverName side${i}" style="${tint(h)}" aria-label="查看${h.name}的英雄档案" data-do="album" data-v="${h.id}"><i></i><b>${h.name}</b><small>${h.alias||h.spell}</small>${icon('right')}</button>`;
 setView('cover',`<div class="stage cover" style="--leftBeam:${faces[0].light};--rightBeam:${faces[1].light}">${faces.map(side).join('')}<div class="coverFade"></div>${celestialDial()}<div class="twinSeal" aria-hidden="true"></div>${coverLights()}
 <header class="topbar"><div class="novaLogo">${mark}<strong>NOVA @VERSION@</strong><i></i><span>群星演武</span></div><div class="coverCommands">${desktopArena?teacherEntry():''}${rally.button()}${toolsBar(false)}</div></header>
 ${faces.map(preview).join('')}
 <div class="opening"><div class="openerMedal" aria-hidden="true"><i></i>${mark}<i></i></div>
 <h1>星穹对决</h1><div class="latin" aria-hidden="true"><i></i>STAR DUEL<i></i></div>
 <div class="coverIntro">${direct?lesson:'<b>八种玩法<span>·</span>三十位英雄<span>·</span>1–12 人同屏</b><p>答对就出招，累计 <strong>3</strong> 次释放大招</p>'}</div>
 <button class="enterGame" data-do="enterGame"><span class="gateWings" aria-hidden="true"><em></em><em></em></span><i></i><b>${drawing?'进入抽签':direct?'选择英雄':'进入游戏'}</b><i></i></button>
 <div class="coverLinks">${launchButton()}<i></i><button data-do="dojo" data-v="cover" class="dojoGate">${icon('flame')}演武场</button><i></i>${direct?`<button data-do="hall">${icon('home')}模式大厅</button>`:`<button data-do="album">${icon('hero')}英雄图鉴</button>`}<i></i><button data-do="help">${icon('help')}玩法说明</button></div></div>
 ${faces.map(tag).join('')}<div class="coverTrim" aria-hidden="true"></div></div>`);
 const root=$('.cover');bindCover(root);
 // Give the visible portraits priority before decoding the next screen.
 if(window.requestIdleCallback){
  if(!direct&&!drawing)setTimeout(()=>{
   if(root.isConnected&&!modal.open)warmArtwork(Object.values(hallArt).flat());
  },190);
  setTimeout(()=>{
   if(root.isConnected&&!modal.open)requestIdleCallback(ringStage.warm);
  },980);
 }
}
act.cover=cover;
act.enterGame=()=>{
 if(screen!=='cover')return;
 if(bundle?.startMode==='randomOne')openSingleDraw();else if(bundle&&usesSeats(bundle.startMode||'classic')){mode=bundle.startMode;home()}else hall();
 play('enter');
};
// This album edits only the opening artwork. It never locks a player's choice.
function album(id){
 const h=starterById.get(id)||coverPair()[0],k=spellOf(h),page=h.group,idx=starters.indexOf(h),shown=coverPair();
 const navigation=realms.map((name,i)=>btn('album',name,i===page?'selected':'',realmHeroes[i][0].id,`aria-pressed="${i===page}"`)).join('');
 const cards=realmHeroes[page].map(x=>`<button class="albumSlot ${h===x?'selected':''}" aria-pressed="${h===x}" data-do="album" data-v="${x.id}"><span>${portrait(x)}</span>${x.name}</button>`).join('');
 panel(icon('hero')+'英雄图鉴',`<div class="atlas" style="--light:${k.light};--aura:${k.color}">
 <div class="fullPrint ${h.id}" role="group" aria-label="${h.name}的完整立绘">${atmosphere(h)}<button data-do="showSpell" data-v="${h.id}" class="artTry">${icon('play')}试放大招</button></div>
 <div class="atlasInfo"><div class="albumTabs">${navigation}</div>
 <div class="atlasCounter"><span>NOVA　/　${String(idx+1).padStart(2,'0')}　·　30</span>${h.role}</div>
 <div class="atlasName"><b>${h.name}</b><span>${icon(k.ico)}${h.spell}</span></div>
 <p>${h.bio}</p><div class="albumSlots">${cards}</div>
 <div class="albumSet">${[0,1].map(i=>btn('useCover',shown[i]===h?'已在封面'+(i?'右侧':'左侧'):'设为封面'+(i?'右侧':'左侧'),'sm',i+':'+h.id,shown[i]===h?'disabled':'')).join('')}</div></div></div>`, '',{size:'artBook'});
}
act.album=album;
act.useCover=v=>{
 const [side,id]=v.split(':'),i=+side,shown=coverPair().map(h=>h.id);
 if(shown[1-i]===id)shown[1-i]=shown[i];shown[i]=id;
 S.coverArt=shown;const saved=save();cover();say(saved?'封面已更新':'已更换本次封面，本机空间不足，无法保存');
};

// The artwork is a preview surface. Keep the opening illustration, player picks and locks independent.
function bindCover(root){
 const gate=root.querySelector('.enterGame');
 const buttons=[...root.querySelectorAll('.coverHero')];
 const names=[...root.querySelectorAll('.coverName')];
 const alive=()=>root.isConnected&&!modal.open;
 const active=[null,null],pressed=new Map();
 let hover=null,focus=null,orbitFrame=0;
 // Ease the playback rate while preserving the current angle. Changing CSS duration jumps in phase.
 function orbitSpeed(speed){
  if(lowFX())return;
  const animations=[...root.querySelectorAll(':scope > .dial,.orbital')].flatMap(el=>el.getAnimations?.()||[]);
  if(!animations.length)return;
  cancelAnimationFrame(orbitFrame);
  const from=animations[0].playbackRate,begin=performance.now();
  function tween(t){
   if(!root.isConnected)return;
   const u=clamp((t-begin)/350,0,1),rate=from+(speed-from)*u*u*(3-2*u);
   for(const a of animations)a.updatePlaybackRate?.(rate);
   if(u<1)orbitFrame=requestAnimationFrame(tween);
  }
  orbitFrame=requestAnimationFrame(tween);
 }
 function update(){
  const inspecting=hover||focus;
  const highlighted=buttons.map((button,i)=>active[i]||pressed.has(button)||pressed.has(names[i])||inspecting===button||inspecting===names[i]);
  const launch=pressed.has(gate)||inspecting===gate;
  if(root.classList.contains('gateReady')!==launch)orbitSpeed(launch?3.7:1);
  root.classList.toggle('gateReady',launch);
  root.classList.toggle('inspecting',highlighted.some(Boolean)&&!launch);
  buttons.forEach((button,i)=>{
   const current=!!highlighted[i];
   for(const part of [button,names[i],root.querySelector('.coverSide.side'+i)]){
    part.classList.toggle('previewing',current);
    part.classList.toggle('casting',!!active[i]);
   }
   button.querySelector('small').textContent=active[i]?(active[i].duo?'双星合击':'大招释放'):current?'点击试放大招':'点击试招';
  });
 }
 for(const key of [...buttons,...names,gate]){
  key.addEventListener('pointerenter',e=>{
   if(!alive()||e.pointerType==='touch')return;
   hover=key;update();
  });
  key.addEventListener('pointerleave',()=>{if(hover===key)hover=null;pressed.delete(key);update()});
  key.addEventListener('focus',()=>{if(key.matches(':focus-visible')){focus=key;update()}});
  key.addEventListener('blur',()=>{if(focus===key)focus=null;update()});
  key.addEventListener('pointerdown',e=>{
   if(e.button!==0||!alive())return;
   if(e.pointerType==='touch')hover=null;
   pressed.set(key,e.pointerId);update();
  });
  const release=e=>{if(pressed.get(key)===e.pointerId){pressed.delete(key);update()}};
  key.addEventListener('pointercancel',release);
  key.addEventListener('pointerup',release);
 }
 buttons.forEach((button,i)=>{
  const glow=button.querySelector('.pointerGlow');
  let frame,x,y;
  button.addEventListener('pointermove',e=>{
   if(e.pointerType==='touch'||!alive()||lowFX())return;
   x=e.clientX;y=e.clientY;
   if(frame)return;
   frame=requestAnimationFrame(()=>{
    frame=0;if(!alive()||hover!==button)return;
    const rect=button.getBoundingClientRect();
    glow.style.transform=`translate3d(${x-rect.left}px,${y-rect.top}px,0) translate(-50%,-50%)`;
    glow.classList.add('tracking');
   });
  });
  button.addEventListener('pointerleave',()=>glow.classList.remove('tracking'));
  button.preview=()=>{
   if(!alive()||active[i])return;
   const h=coverPair()[i],r=button.getBoundingClientRect(),life=1520;
   const now=performance.now(),other=active[1-i],duo=!!other&&now-other.at<=480;
   active[i]={at:now,duo};
   if(duo)other.duo=true;
   setTimeout(()=>{active[i]=null;if(root.isConnected)update()},life);
   update();rally.cast();specialAudio(h.kit);
   if(lowFX())return;
   if(duo){
    const seal=root.querySelector('.twinSeal');
    // Only the two-colour seal lights up. The title and buttons stay still.
    move(seal,[{opacity:0,transform:'scale(.74) rotate(-34deg)'},
     {opacity:1,transform:'scale(1.045) rotate(3deg)',offset:.33},
     {opacity:.93,transform:'scale(1) rotate(10deg)',offset:.52},
     {opacity:0,transform:'scale(1.25) rotate(45deg)'}],1190,'cubic-bezier(.16,.62,.48,1)');
    move(root.querySelector('.openerMedal'),[{scale:'1'},{scale:'1.44',offset:.38},{scale:'1'}],890);
   }
   const portrait=r.width>innerWidth*.44;
   const radius=portrait?Math.min(r.width*.45,r.height*.305):Math.min(r.width*.57,r.height*.46);
   const point=(x,y)=>({x:r.left+(i?1-x:x)*r.width,y:r.top+r.height*y,r:radius});
   // Run the same skill as the arena with this cover hero's own palette and glyph.
   queueFX({type:'spell',hero:h,kit:h.kit,i,cover:true,demo:true,ult:true,album:true,life,
    a:point(.22,portrait?.49:.68),b:point(.61,portrait?.466:.565),duo,zone:[r.left,r.top,r.width,r.height]});
   move(root.querySelector('.coverSide.side'+i+' > i'),[
    {translate:'0%'},{translate:'-1.4%',offset:.17},
    {translate:'2.8%',offset:.32},{translate:'1.1%',offset:.56},{translate:'0%'}],1080);
  };
 });
}
act.coverCast=(i,button)=>button?.preview?.();
