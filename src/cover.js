function celestialDial(){
 const marks=idxList(72).map(n=>`<path transform="rotate(${n*5})" d="M0 -236v${n%6?4:12}"/>`).join('');
 const gems=idxList(8).map(n=>`<path transform="rotate(${n*45})" d="M0 -265 5 -243 0 -218 -5 -243Z"/>`).join('');
 return `<svg viewBox="-270 -270 540 540" class="dial" fill="none" stroke="currentColor" stroke-width=".86" aria-hidden="true"><circle r="243"/><circle r="224" stroke-opacity=".54"/><circle r="197" stroke-dasharray="2 6"/><g opacity=".8">${marks}</g><g fill="currentColor">${gems}</g><g opacity=".46"><path d="M0 -243 172 172 -243 0 172 -172 0 243 -172 -172 243 0 -172 172Z"/><path d="M-224 0 0 -224 224 0 0 224Z"/></g></svg>`;
}
// A pair of open orbits and thirty lights, one for each original hero.
// Only the small points of light move. The artwork and title never move a target.
function coverOrbit(){
 const stars=idxList(30).map(i=>{
  const t=(i*12-90)*Math.PI/180,r=238+[0,14,-7,4,10][i%5];
  const x=(r*Math.cos(t)).toFixed(1),y=(r*Math.sin(t)).toFixed(1);
  return i%5?`<circle cx="${x}" cy="${y}" r="${i%2?1.25:1.8}"/>`:`<path transform="translate(${x} ${y})" d="M0-8 1.8-1.8 8 0 1.8 1.8 0 8-1.8 1.8-8 0-1.8-1.8Z"/>`;
 }).join('');
 return `<svg class="skyMap" viewBox="-370 -280 740 560" aria-hidden="true" fill="none">
  <defs><linearGradient id="arcLight" x2="100%" y2="80%"><stop stop-color="var(--leftBeam)"/><stop offset=".48" stop-color="#fff3c5"/><stop offset="1" stop-color="var(--rightBeam)"/></linearGradient></defs>
  <g stroke="url(#arcLight)" stroke-width=".9"><circle r="238" opacity=".53"/><circle r="246" stroke-dasharray="1.1 5.5" opacity=".75"/>
  <path opacity=".74" d="M-272 121A300 300 0 0 1-157-218 M-246 93A258 258 0 0 1 101-234 M-77 257A270 270 0 0 0 230-131 M66-264A275 275 0 0 1 263 77"/>
  <ellipse rx="345" ry="103" transform="rotate(-27)" opacity=".48"/><ellipse rx="333" ry="117" transform="rotate(24)" opacity=".48"/>
  <path opacity=".86" d="M-338 96Q-300 288 149 1M-156 1Q246 242 301 155"/></g>
  <g fill="url(#arcLight)">${stars}</g></svg>`;
}
function resonanceSeal(){
 return `<svg class="resonanceSeal" viewBox="0 0 160 84" fill="none" aria-hidden="true">
 <path d="M10 38Q44 58 80 80 61 56 56 37 34 44 10 38ZM150 38Q116 58 80 80 99 56 104 37 126 44 150 38Z" fill="currentColor" opacity=".76"/>
 <path d="M2 16Q28 32 54 29L60 52Q31 46 2 16ZM158 16Q132 32 106 29L100 52Q129 46 158 16Z" fill="currentColor"/>
 <path d="M80 1 94 31 80 63 66 31 80 1ZM80 21 75 32 80 43 85 32Z" fill-rule="evenodd" fill="currentColor"/>
 <path d="M24 7 56 20 80 77 104 20 136 7M47 11 60 16 65 29M113 11 100 16 95 29" stroke="currentColor" stroke-width="1.6"/>
 </svg>`;
}
function cover(){
 stopGame();stopRolling();mode='classic';pair=null;duelPlayers=null;matchTeams=null;locked=[false,false];
 const silk=bundle?.startMode==='silk'?silkPreferences(S.silkRules):null;
 const faces=coverPair(),direct=!!silk||usesSeats(bundle?.startMode||'classic'),matching=bundle?.startMode==='pairs';
 const race=perfectWinEnabled('multi'),n=questionCount(deck(),S.rules,'multi');
 const drawing=bundle?.startMode==='randomOne';
 const lesson=silk?`<b>星穹衣橱<span>·</span>${silkKinds[silk.kind].title}<span>·</span>${silk.timer?silk.timer+' 秒':'不限时'}</b><p>${esc(deck().name)} · ${silk.kind==='rush'?'共':'每人'} ${Math.min(deck().list.length,silk.goal)} 题</p>`:drawing?`<b>单人随机<span>·</span>每人 ${questionCount(deck(),S.rules,'randomOne')} 题</b><p>${esc(deck().name)} · 按姓名或学号抽一人独立答题</p>`:matching?`<b>知识消消乐<span>·</span>${seatCount(S.rules,'pairs')} 人<span>·</span>${S.rules.timer?S.rules.timer+' 秒':'不限时'}</b><p>${esc(deck().name)} · 点题目配答案，消除三对放大招！</p>`:`<b>${partyCount()} 人${race?'竞速':'同屏'}<span>·</span>${n?'每人 '+n+' 题':'需补充题目'}<span>·</span>${S.rules.timer?S.rules.timer+' 秒':'不限时'}</b><p>${scoreHint(race)+'。累计答对 3 题释放大招！'}</p>`;
 const tint=h=>`--ink:${h.color};--shine:${h.light}`;
 const side=(h,i)=>`<div aria-hidden="true" class="coverSide side${i} ${h.id} ${h.group===2?'distant':''}" style="${tint(h)}"><i></i><span class="heroRim"></span>${atmosphere(h,12)}</div>`;
 const preview=(h,i)=>`<button type="button" class="coverHero side${i}" data-do="coverCast" data-v="${i}" style="${tint(h)}" aria-label="${skillTitle(h,4)} · ${h.name} · 点击试招">
  <span aria-hidden="true" class="pointerGlow"></span>
 </button>`;
 const tag=(h,i)=>`<button class="coverName side${i}" style="${tint(h)}" aria-label="${h.name} ${h.alias||skillTitle(h,4)}，查看英雄档案" data-do="album" data-v="${h.id}">${chronicle.emblem(h)}<span><b>${h.name}</b><small>${h.alias}</small><em>${chronicle.get(h).line}</em></span>${icon('right')}</button>`;
 setView('cover',`<div class="stage cover" style="--leftBeam:${faces[0].light};--rightBeam:${faces[1].light}">${faces.map(side).join('')}<div class="coverFade"></div><div class="dawn" aria-hidden="true"></div>${coverOrbit()}<div class="twinSeal" aria-hidden="true"></div>${coverLights()}
 <header class="topbar"><div class="novaLogo">${mark}<strong>NOVA @VERSION@</strong></div><div class="coverCommands">${desktopArena?teacherEntry():''}${rally.button()}${toolsBar(false)}</div></header>
 ${faces.map(preview).join('')}
 <div class="opening"><div class="openerMedal" aria-hidden="true"><i></i>${resonanceSeal()}<i></i></div>
 <h1>星穹对决</h1><div class="latin" aria-hidden="true"><i></i>STAR DUEL<i></i></div>
 <div class="coverIntro ${direct?'coverLesson':''}">${direct?lesson:'<b class="coverChapter"><i></i>星海共鸣<i></i></b><p>双人并肩闯关　·　全班分组夺旗</p>'}</div>
 <button class="enterGame" data-do="enterGame"><span class="gateWings" aria-hidden="true"><em></em><em></em></span><i></i><b>${silk?'进入衣橱':drawing?'进入抽签':direct?'选择英雄':'进入游戏'}</b><i></i></button>
 <div class="coverLinks">${launchButton()}<i></i><button data-do="experience" class="dojoGate" title="演武场与试衣间">${icon('spark')}体验馆</button><i></i>${direct?`<button data-do="hall">${icon('home')}模式大厅</button>`:`<button data-do="album">${icon('hero')}英雄图鉴</button>`}<i></i><button data-do="help">${icon('help')}玩法说明</button></div></div>
 ${faces.map(tag).join('')}<div class="coverTrim" aria-hidden="true"></div></div>`);
 const root=$('.cover');bindCover(root);
 // Give the visible portraits priority before decoding the next screen.
 if(window.requestIdleCallback&&!hostedScenes){
  if(!direct&&!drawing){
   const preloadHall=()=>requestIdleCallback(()=>{
    if(!root.isConnected||modal.open||document.hidden)return;
    const ids=Object.values(hallArt).flat();installArtwork(ids);warmArtwork(ids);
   },{timeout:250});
   if(document.readyState==='complete')preloadHall();
   else window.addEventListener('load',preloadHall,{once:true});
  }
  setTimeout(()=>{
   if(root.isConnected&&!modal.open)requestIdleCallback(ringStage.warm);
  },980);
 }
}
act.cover=cover;
act.enterGame=()=>{
 if(screen!=='cover')return;
 if(bundle?.startMode==='silk')act.silkSetup();
 else if(bundle?.startMode==='randomOne')openSingleDraw();else if(bundle&&usesSeats(bundle.startMode||'classic')){mode=bundle.startMode;home()}else hall();
 play('enter');
};
// Only the two explicit cover controls ever write a preference. A visit to
// the practice stage carries the current chapter and both heroes in memory.
function album(id,chapter=false,restoreFocus=''){
 const h=starterById.get(id)||coverPair()[0],entry=chronicle.get(h),mate=starters[entry.partner];
 const k=spellOf(h),shown=coverPair(),number=String(entry.i+1).padStart(2,'0');
 const navigation=realms.map((label,i)=>`<button type="button" data-do="album" data-v="${realmHeroes[i][0].id}" aria-pressed="${i===h.group}">${label}</button>`).join('');
 const cards=realmHeroes[h.group].map(x=>`<button type="button" class="albumSlot ${h===x?'selected':''}" aria-pressed="${h===x}" data-do="album" data-v="${x.id}"><span>${portrait(x)}</span><b>${x.name}</b></button>`).join('');
 const story=chapter===true;
 const change=(text,page)=>`<button type="button" aria-pressed="${story===page}" data-do="albumPage" data-v="${h.id}:${+page}">${text}</button>`;
 const tools=`<nav class="albumTabs" aria-label="英雄阵营">${navigation}</nav>`;
 const key=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();const next=(entry.i+(e.key==='ArrowLeft'?-1:1)+starters.length)%starters.length;
  album(starters[next].id,story,'.albumSlot.selected');
 };
 panel(icon('hero')+'英雄图鉴',`<div class="atlas" style="--light:${k.light};--aura:${k.color}">
  <div class="fullPrint ${h.id}" role="group" aria-label="${h.name}的完整立绘">${atmosphere(h)}<button data-do="showSpell" data-v="${h.id}" class="artTry">${icon('play')}试放大招</button></div>
  <div class="atlasIdentity">
   <div class="atlasName">${chronicle.emblem(h)}<h3>${h.name}</h3><span><small>№ ${number}${h.alias?'　'+h.alias:''}</small><b>${h.role}</b></span></div>
   <p class="atlasLine">「${entry.line}」</p>
   <div class="atlasAbility">${icon(k.ico)}${skillTitle(h,4)}</div>
  </div>
  <div class="atlasChapter" aria-live="polite">
   <div class="atlasPages">${change('英雄档案',false)}${change('搭档故事',true)}
   <button class="atlasMate" type="button" data-do="albumMate" data-v="${mate.id}" aria-label="翻到搭档${mate.name}的档案"><span>${portrait(mate)}</span>搭档 · ${mate.name}${icon('right')}</button></div>
   <p>${story?`<strong>${entry.title}</strong>${entry.story}`:h.bio}</p>
  </div>
  <nav class="albumSlots" aria-label="${realms[h.group]}英雄">${cards}</nav>
  <div class="albumSet">${[0,1].map(i=>btn('useCover',shown[i]===h?'已在封面'+(i?'右侧':'左侧'):'设为封面'+(i?'右侧':'左侧'),'sm',i+':'+h.id,shown[i]===h?'disabled':'')).join('')}
   ${btn('albumDojo',icon('flame')+'搭档试招','sm',h.id+':'+Number(story))}${btn('albumDuo',icon('spark')+'双星同行','sm primary',h.id)}</div>
 </div>`, '',{size:'artBook',tools,dispose:()=>modal.removeEventListener('keydown',key)});
 modal.addEventListener('keydown',key);
 if(restoreFocus)modal.querySelector(restoreFocus)?.focus({preventScroll:true});
}
act.album=(id,button,e)=>album(id,false,e?.detail===0?(button?.closest('.albumTabs')?'.albumTabs [aria-pressed=true]':'.albumSlot.selected'):'');
act.albumPage=(v,b,e)=>{const [id,page]=v.split(':');album(id,page==='1',e?.detail===0?'.atlasPages [aria-pressed=true]':'')};
act.albumMate=(id,b,e)=>album(id,false,e?.detail===0?'.atlasMate':'');
act.albumDuo=id=>{
 const h=starterById.get(id),entry=chronicle.get(h);
 if(!entry||!modal.open||!modal.classList.contains('artBook'))return;
 if(!deck().id)return act.library();
 voyage.setup('duo',[h,starters[entry.partner]]);
};
act.albumDojo=v=>{
 const [id,page]=v.split(':'),entry=chronicle.get(starterById.get(id));
 if(!entry||!modal.open||!modal.classList.contains('artBook'))return;
 openDojo('cover',{id,story:page==='1',pair:[entry.i,entry.partner]});
};
act.useCover=v=>{
 const [side,id]=v.split(':'),i=+side,shown=coverPair().map(h=>h.id);
 if(shown[1-i]===id)shown[1-i]=shown[i];shown[i]=id;
 S.coverArt=shown;const saved=save();cover();say(saved?'封面已更新':'已更换本次封面，本机空间不足，无法保存');
};

// The artwork is a preview surface. Keep the opening illustration, player picks and locks independent.
function bindCover(root){
 const gate=root.querySelector('.enterGame'),faces=coverPair();
 const buttons=[...root.querySelectorAll('.coverHero')];
 const names=[...root.querySelectorAll('.coverName')];
 const alive=()=>root.isConnected&&!modal.open;
 const active=[null,null],pressed=new Map();
 let hover=null,focus=null,orbitFrame=0;
 // Ease the playback rate while preserving the current angle. Changing CSS duration jumps in phase.
 function orbitSpeed(speed){
  if(lowFX())return;
  const animations=[...root.querySelectorAll('.orbital')].flatMap(el=>el.getAnimations?.()||[]);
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
   const h=faces[i],note=names[i].querySelector('em');
   const text=active[i]?(active[i].duo?chronicle.get(h).reply:skillTitle(h,4)):current?(inspecting===names[i]?'查看英雄档案和搭档故事':'点击试招 · '+skillTitle(h,4)):chronicle.get(h).line;
   if(note.textContent!==text)note.textContent=text;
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
