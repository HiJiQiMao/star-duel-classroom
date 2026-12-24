// A classroom rotation only borrows the visible positions. The usual names,
// including those on hidden seats, and saved hero preferences stay untouched.
function playingSeat(i){return ((game?game.series:batches.waiting())?.lineup||party)[i]}
function saveSeats(later=false){S.partyHeroes=party.map(p=>p.hero);if(later)saveSelection();else save()}
function partyLayout(n){return seatPlan(n,innerWidth,innerHeight,mode)}
function positionParty(){
 const grid=$('.partyGrid,.stationResults');if(!grid)return;
 const {cols,rows,gap,standing,paged}=partyLayout(grid.children.length);
 grid.style.setProperty('--cols',cols);grid.style.setProperty('--rows',rows);grid.style.gap=gap+'px';
 const opening=grid.parentElement.querySelector('.stationLaunch');
 if(opening)opening.style.setProperty('--lane-gap',gap+'px');
 grid.classList.toggle('lowReach',!!standing&&S.lowReach===true);
 grid.classList.toggle('stationGrid',!!standing);grid.classList.toggle('stationPages',!!paged);
 stationPages(grid,paged);
 for(const board of grid.querySelectorAll('.board'))board.stationViewer?.resize();
 grid.classList.toggle('scrollGrid',grid.scrollHeight>grid.clientHeight+4);
}
function refreshPartyBar(){
 const bar=$('.partyBar'),grid=$('.partyGrid');if(!bar||!grid)return;
 if(bar.closest('.batchLobby'))return positionParty();
 if(mode==='pairs')return pairBar(bar,grid);
 if(mode==='randomOne'){
  bar.innerHTML=`<div class="partyControls"><b>共 ${questionCount()} 题 · 独立作答</b>${btn('partyStart',icon('play')+'开始答题','primary')}</div>`;
  positionParty();return;
 }
 const n=seatCount(),q=questionCount(),layout=partyLayout(n);
 const note=!q?`题库至少要有 ${n} 题，请换题库或减少人数`:layout.standing?(layout.paged?'点座位切换 · 大屏可并排对战':'从左到右站成一排 · 每人一列'):`推荐分批 · ${batchSummary(batchSeats(n))} 人`;
 bar.innerHTML=`<div class="partyControls"><div class="sizeSelect">${[3,4,6].map(v=>btn('partySize',v+' 人',n===v?'active':'',v,`aria-pressed="${n===v}"`)).join('')}<label class="${[3,4,6].includes(n)?'':'customCount'}"><span>${[3,4,6].includes(n)?'更多':n+' 人'}</span><select aria-label="自定义人数">${idxList(10).map(j=>`<option value="${j+3}"${n===j+3?' selected':''}>${j+3} 人</option>`).join('')}</select>${icon('down')}</label></div>${n>4?btn('partyStart',n+' 人同屏','together','',q?'':'disabled')+btn('partyBatches',icon('play')+'分批上场','primary','',q?'':'disabled'):btn('partyStart',icon('play')+'开始对战','primary','',q?'':'disabled')}</div>
 <div class="partyNotes"><b class="${!q?'alert':''}">${note}</b><i></i><span>${q?`每人 ${q} 题 · `:''}${n>4?'分批统一比总分':scoreHint(perfectWinEnabled())}</span></div>`;
 bar.querySelector('select').onchange=e=>act.partySize(e.target.value);
 positionParty();
 if(q&&!layout.standing&&grid.classList.contains('scrollGrid'))bar.querySelector('.partyNotes b').textContent='同屏需滚动 · 推荐分批';
}
function partyLobby(){
 stopRolling();const n=seatCount();
 party.forEach((t,i)=>{t.locked=t.open=false;t.page=heroOf(t,i).group??0;t.preview=-Infinity});
 setView('party',`<div class="stage partyLobby${mode==='randomOne'?' singleRollLobby':mode==='pairs'?' pairsLobby count'+n:''}">${mode==='multi'||mode==='pairs'?partyVariantHeader():`<header class="topbar">${mode==='randomOne'?backBtn('rollBack','返回抽人'):backBtn()}${ornament(activeMode().name)}${toolsBar()}</header>`}<div class="partyBar"></div><div class="partyGrid">${idxList(n).map(i=>`<section class="partySlot c${i}" id="seat${i}">${partyTile(i)}</section>`).join('')}</div>${dock(false,true)}</div>`);
 refreshPartyBar();
}
act.partySize=v=>{
 if(screen!=='party'||!Number.isInteger(+v))return;
 if(mode!=='multi'||+v<3||+v>12||+v===seatCount())return;
 S.rules.partySize=+v;playCue('switch',+v%2);save();partyLobby()
};
// While replacing a rotation lobby the previous seats are still in the DOM.
// Use the incoming player for both the artwork and the label.
function partyTile(i,p=party[i]){
 const h=heroOf(p,i),k=spellOf(h),name=esc(mode==='randomOne'?matchLabel(i):p.name||`${i+1} 号选手`),disabled=p.locked?'disabled':'';
 const arrow=(d,action)=>`<button data-do="${action}" data-v="${i}:${d}" aria-label="${name}${d<0?'上一个':'下一个'}${action==='partyArrow'?'英雄':'分组'}" ${disabled}>${icon('right')}</button>`;
 const head=mode==='randomOne'||p.rotation?`<div class="seatName"><em>${i+1}P</em><b>${name}</b></div>`:`<button class="seatName" data-do="partyName" data-v="${i}"><em>${i+1}P</em><b>${name}</b>${icon('edit')}</button>`;
 if(p.open)return `<div class="seatCatalog"><div class="catalogNav">${arrow(-1,'partyPage')}<b>${realms[p.page]}</b>${arrow(1,'partyPage')}<button data-do="partyList" data-v="${i}" aria-label="返回">${icon('close')}</button></div><div class="seatFaces">${realmHeroes[p.page].map(x=>`<button data-do="partyPick" data-v="${i}:${x.id}" class="${x.id===h.id?'chosen':''}" aria-pressed="${x.id===h.id}"><span>${portrait(x)}</span><b>${x.name}</b></button>`).join('')}</div></div>`;
 return `<div class="seatArt ${h.img?'photoSeat':h.id}" style="--accent:${k.light};--pick-hue:${k.color}">${h.img?portrait(h):atmosphere(h,seatCount()<=4?8:4)}<button class="openSeat" data-do="partyList" data-v="${i}" aria-label="${name}选择英雄，当前${esc(h.name)}" ${disabled}></button>
 ${head}<div class="seatArrows">${arrow(-1,'partyArrow')}${arrow(1,'partyArrow')}</div>
 <div class="seatLegend"><button data-do="partyList" data-v="${i}" ${disabled}><strong class="${h.img?'uploaded':''}">${esc(h.name)}</strong>${p.locked?'':`<small>${icon('hero')}换英雄</small>`}</button><button class="partyTry" data-do="partyTry" data-v="${i}">${icon(k.ico)}${skillTitle(h,4)}${icon('play')}</button></div></div>
 <div class="seatActions"><button data-do="partyRandom" data-v="${i}" ${disabled}>${icon('swap')}随机</button><button data-do="moreHeroes" data-v="${i}" ${disabled}>${icon('upload')}上传</button><button class="seatLock" data-do="partyLock" data-v="${i}" aria-pressed="${p.locked}">${p.locked?icon('check')+'已锁定 · 取消':mode==='randomOne'?'选定并开答':'锁定英雄'}</button></div>`;
}
function redrawSeat(i){
 const seat=$('#seat'+i);if(!seat)return;
 const player=playingSeat(i);
 clearCaster(i);clearSeatFocus(seat);
 seat.innerHTML=partyTile(i,player);seat.classList.toggle('heldSeat',player.locked);
 if(player.locked)heroSeal(seat);
}
function availableSeat(i){
 if(screen!=='party'||!Number.isInteger(i)||i<0)return false;
 const series=batches.waiting();
 return (series?batches.current(series).includes(i):i<seatCount())&&!playingSeat(i).locked;
}
act.partyName=v=>{
 const i=+v;if(screen!=='party'||batches.waiting()?.roster)return;
 panel(icon('edit')+`${i+1}P · 选手姓名`,`<input id="seatInput" aria-label="选手姓名" maxlength="12" placeholder="${i+1} 号选手" value="${esc(party[i].name)}"><p class="note">留空使用座位号。姓名会显示在本场战报中。</p>`,(batches.waiting()?'':rosterEntry('seats'))+btn('close','取消')+btn('saveSeat','确定','primary',i),{size:'small'});
 const input=$('#seatInput');input.focus();input.select();input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();act.saveSeat(v)}};
};
act.saveSeat=v=>{if(batches.waiting()?.roster)return;const seat=party[+v],name=clean($('#seatInput').value).slice(0,12);if(batches.waiting()&&!batches.unique(seatCount(),+v,name))return say('有选手重名，请用姓名加学号区分');if(name!==seat.name)delete seat.classId;seat.name=name;dismiss();redrawSeat(+v)};
act.partyList=v=>{const i=+v;if(!availableSeat(i))return;const p=playingSeat(i);p.open=!p.open;p.page=heroOf(p,i).group??p.page;redrawSeat(i);play('tap')};
act.partyPage=v=>{const [i,d]=v.split(':').map(Number);if(!availableSeat(i))return;const p=playingSeat(i);p.page=(p.page+d+realms.length)%realms.length;redrawSeat(i);playCue('page',d)};
act.partyArrow=v=>{const [i,d]=v.split(':').map(Number);if(!availableSeat(i))return;const at=starters.findIndex(h=>h.id===playingSeat(i).hero);partyChoose(i,starters[(Math.max(0,at)+d+starters.length)%starters.length].id)};
act.partyRandom=v=>{const i=+v;if(!availableSeat(i))return;const p=playingSeat(i);partyChoose(i,shuffle(starters.filter(h=>h.id!==p.hero))[0].id,'random')};
act.partyPick=v=>{const [i,id]=v.split(':');partyChoose(+i,id)};
function partyChoose(i,id,cue='hero'){
 if(!availableSeat(i))return;
 const p=playingSeat(i);p.open=false;p.hero=id;p.page=heroOf(p,i).group??0;p.preview=-Infinity;redrawSeat(i);if(!p.rotation)saveSeats(true);playCue(cue,heroOf(p,i).kit);
 const art=$(`#seat${i} .seatArt`);move(art,[{opacity:.58,transform:'scale(1.06)'},{opacity:1,transform:'none'}],305);
}
act.partyTry=v=>{const i=+v;if(screen!=='party')return;const p=playingSeat(i);if(!p||performance.now()-p.preview<950)return;p.preview=performance.now();partySpell(i,true,true)};
act.partyLock=v=>{
 const i=+v;if(screen!=='party')return;
 if(!batches.waiting()&&!questionCount())return say(mode==='pairs'?pairIssue(deck()):`需要至少 ${seatCount()} 道题，请换题库或减少人数`);
 const p=playingSeat(i);if(!p)return;p.locked=!p.locked;redrawSeat(i);
 const series=batches.waiting();
 const seats=series?batches.current(series):idxList(seatCount());
 if(seats.every(j=>playingSeat(j).locked))begin(series);else playCue(p.locked?'lock':'release');
};
act.partyStart=()=>{
 if(screen!=='party'||!batches.waiting()&&!questionCount())return;
 if(mode==='boss'&&!bossReady())return say('当前班级无人可抽，请切换班级或选择老师点名');
 begin(batches.waiting());
};
function partyArena(g){
 const matching=g.mode==='pairs',n=g.sides.length;
 const headline=g.series?`${batches.title(g.series)} · 比总分`:g.mode==='randomOne'?`独立答题 · ${g.goal} 题`:matching?pairTarget(n,g.goal):`${n} 人 · ${ruleName(g.perfectWin)}`;
 const field=p=>{
  const i=p.i,seat=p.seat??i,h=heroOf(sideData(i),seat),name=esc(matchLabel(i));
  const label=!sideData(i).name&&name===`${seat+1} 号选手`?`<span class="defaultSeat">${seat+1} 号</span>选手`:name;
  return `<article class="partyLane c${seat}" data-seat="${seat}"><header class="laneTop" id="fighter${i}">${(g.mode==='multi'||matching&&n>=3)&&n<=4&&!h.img?chronicle.emblem(h,'stationCrest'):''}<span class="rig">${portrait(h)}</span><div class="laneInfo"><b title="${name}"><em>${seat+1}P</em> ${label}</b><small id="combo${i}">${matching?'消除 3 对放大招':g.goal<3?'答对一题得 10 分':'答对 3 题放大招'}</small></div><div class="laneScore"><div><strong id="pts${i}">0</strong> 分</div><div id="meter${i}" class="gems"><i></i><i></i><i></i></div></div><span id="gain${i}" class="hitNumber"></span></header><section class="board" id="board${i}" aria-label="${name}答题区"></section></article>`;
 };
 setView('arena',`<div class="stage arena arena-multi${g.series?' seriesArena':g.mode==='randomOne'?' arena-randomOne':matching?' arena-pairs count'+n:''}"><header class="partyTop"><b>${icon(activeMode().icon)}${activeMode().name} <span>${headline}</span></b>${clockMarkup(g)}<div class="tools">${btn('pause',icon('pause')+'暂停','toolbar-btn')}${toolsBar(false)}</div></header><div class="partyGrid">${g.sides.map(field).join('')}</div>${openingScene(game)}</div>`);
 positionParty();
 if(g.mode==='multi'&&!lowFX()&&realCast.enabled()&&window.requestIdleCallback){
  // Spread first-use decoding over the opening instead of doing it on a hit.
  // The regular cast path reuses these same cached rigs, even while loading.
  const heroes=[...new Set(g.sides.map(p=>heroOf(sideData(p.i),p.seat??p.i)))];
  function prepareNext(){
   if(game!==g||g.state==='done'||document.hidden||lowFX()||!realCast.enabled())return;
   const actor={hero:heroes.shift()};
   duelCast.load({units:[actor,{back:0}]},actor);
   if(heroes.length)requestIdleCallback(prepareNext);
  }
  requestIdleCallback(prepareNext);
 }
}
// Score every pointer immediately. Read the geometry of simultaneous hits together
// on the next paint, before any spell label or portrait animation changes layout.
const laneHits=[];
// Each player's animation expires independently. A later cast must not
// keep another seat enlarged, or move buttons under a second player's hand.
const seatFocus=new Map();
function clearSeatFocus(target){
 const entry=seatFocus.get(target);
 if(!entry)return;
 clearTimeout(entry.timer);seatFocus.delete(target);
 target.classList.remove('ultimateFocus');
 target.style.removeProperty('--ultimateAccent');
 if(entry.lobby&&!entry.lobby.querySelector('.partySlot.ultimateFocus'))entry.lobby.classList.remove('ultimateFocus');
}
function clearPartyFocus(){
 for(const target of seatFocus.keys())clearSeatFocus(target);
}
function partyUltimateFocus(box,k){
 if(lowFX())return;
 const target=box.closest('.partyLane,.partySlot');
 if(!target)return;
 const lobby=target.closest('.partyLobby');
 clearSeatFocus(target);
 lobby?.classList.add('ultimateFocus');
 target.style.setProperty('--ultimateAccent',k.light);
 target.classList.add('ultimateFocus');
 seatFocus.set(target,{lobby,timer:setTimeout(()=>clearSeatFocus(target),1120)});
}
function laneHit(board,i,ult){
 laneHits.push({board,i,ult});startFX();
}
function flushLaneHits(){
 for(const hit of laneHits){
  hit.position=spellPosition(hit.i,false);
  reward(hit.board,hit.i,hit.ult);
 }
 for(const hit of laneHits)partySpell(hit.i,hit.ult,false,hit.position);
 laneHits.length=0;
}
function spellPosition(i,demo){
 const box=$(demo?`#seat${i} .seatArt`:'#fighter'+i);if(!box)return null;
 const r=box.getBoundingClientRect(),face=box.querySelector('.rig');
 const a=demo?{x:r.x+r.width*.14,y:r.y+r.height*.56,r:Math.min(r.width*.49,r.height*.42)}:xy(face);
 return {box,r,face,a};
}
function partySpell(i,ult,demo=false,position=spellPosition(i,demo)){
 if(!position)return;
 const {box,r,face,a}=position,h=heroOf(demo?playingSeat(i):sideData(i),i),k=spellOf(h);
 if(ult){
  partyUltimateFocus(box,k);
  specialAudio(h.kit);const banner=document.createElement('span');banner.className=demo?'seatCast simpleFX':'skillLabel simpleFX';banner.textContent=skillTitle(h,4);
  banner.style.setProperty('--accent',k.light);banner.style.setProperty('--spell',k.color);const host=demo?box:box.querySelector('.laneInfo');host.querySelector('.simpleFX')?.remove();host.append(banner);
  setTimeout(()=>banner.remove(),1050);
 }
 if(lowFX())return;
 const life=ult?1230:710;
 const b=demo?{...a,x:r.x+r.width*.86}:{...a,x:r.right-r.width*.13,y:r.bottom-3};
 if(face)bump(face,ult?1.12:1.06);
 const hits=demo?0:game?.sides[i]?.hits||1;
 const slot=ult?4:(hits-Math.floor(hits/3)-1)%4;
 const mini=skillEffects.miniCast(h,slot,ult,life);
 queueFX({type:'spell',a,b,i,kit:h.kit,hero:h,mini,ult,demo,zone:[r.x,r.y,r.width,r.height],bounds:r.bottom,life});
}
// Rankings use the same comparator for the podium, classroom history and CSV export.
function partyResult(r){
 const order=rankings(r),bad=reportIndex(r).wrong.length,matching=r.mode==='pairs';
 let label;
 if(matching)label='知识消消乐 · '+resultDetail(r);
 else{
  const summary=noScore(r)||r.perfectWin&&r.first!=null?resultDetail(r):r.perfectWin?'按总分排名':reportRuleName(r);
  label=r.objective?.batches?`${r.objective.rotation?esc(r.objective.rotation.label)+' · ':''}${r.sides.length} 人 · ${r.objective.batches.length} 批 · ${summary}`:`${r.sides.length} 人 PK · ${summary}`;
 }
 const columns=(r.mode==='multi'||matching&&r.sides.length>=3)&&r.sides.length<=4&&!r.objective?.batches;
 const rotation=!!r.objective?.rotation;
 const rows=columns?'':order.map(({i,rank,done},pos)=>{
  const p=r.sides[i];return `<div data-seat="${i}" class="rankRow c${i%12} ${rank===1?'champ':''}" style="--order:${Math.min(12,pos)}"><em>${rank??'–'}</em><span class="rankFace">${portrait(heroOf(p,i))}</span><b>${rotation?btn('studentReview',esc(p.name)+icon('right'),'rotationName',i,'aria-label="查看'+esc(p.name)+'的答题记录"'):esc(p.name)}${p.batch?`<small class="batchOf">第 ${p.batch} 批</small>`:''}</b><span>${p.inactive?'未作答':done+' / '+r.goal}</span><span>${p.inactive?'–':matching?attempts(p)-p.hits:p.hits}</span><span>${Math.floor(p.hits/3)}</span><strong>${p.score}</strong></div>`;
 }).join('');
 setView('result',`<div class="stage result partyResults${rotation?' rotationResults':''}"><div class="topbar">${mast()}${ornament('对战战报')}${toolsBar(false)}</div><div class="winnerLine">${laurel()}<h1>${esc(resultTitle(r))}</h1>${laurel()}</div><div class="subtitle">${label}${(r.mode==='pairs'||r.perfectWin)&&r.first!=null?'':' · '+esc(r.reason)}${r.finish==='first'&&r.first==null?'，按进度排名':''} · ${r.seconds} 秒</div>${rotation?rotationLookup(r):''}${columns?stationResults(r,order):`<div class="ranking${r.objective?.batches?' batchRanking':''}" style="--size:${order.length}"><div class="rankHead"><span>名次</span><span></span><span>选手</span><span>${matching?'消除':'已答'}</span><span>${matching?'配错':'答对'}</span><span>大招</span><span>得分</span></div>${rows}</div>`}
 <div class="recap">${resultPrizes(r)}${btn('leaderboard',icon('star')+'总榜')}${btn('review',icon('book')+'逐题回顾')}${lectureButton(r)}${bad?btn('retry',icon('bolt')+'错题重练 · '+bad):''}${btn('exportCSV',icon('download')+'导出成绩')}</div><div class="recap mainActions">${btn('hall',icon('home')+'模式大厅')}${btn('home',icon('hero')+(rotation?'普通多人 PK':'重新选英雄'))}${btn('again',icon('play')+(rotation?'再来一轮全班赛':r.objective?.batches?'再来一轮分批赛':'再来一局'),'primary')}</div></div>`);
 if(columns)positionParty();
 if(rotation)bindRotationLookup(r);
 const tied=order[0].rank===order[1].rank;
 play(tied?'draw':'win');if(!tied&&!lowFX())victoryShower(56);
 if(hasCompetitionActivity(r)&&!tied)rally.call(12);
}
