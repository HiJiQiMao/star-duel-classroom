// Remember hero choices, never put student names into lesson presets.
const seatDefaults=[0,3,21,10,13,28,19,7,23,2,14,25].map(n=>starters[n].id);
function partySetup(ids,custom=gallery){
 const allowed=new Set([...starters,...custom].map(h=>h.id));
 return seatDefaults.map((fallback,i)=>({hero:allowed.has(ids?.[i])?ids[i]:fallback,name:'',page:0,open:false,locked:false,preview:-Infinity}));
}
const party=partySetup(S.partyHeroes);
function saveSeats(later=false){S.partyHeroes=party.map(p=>p.hero);if(later)saveSelection();else save()}
function partyLayout(n){
 // Use the same seating plan before and after the countdown, even if the header changes height.
 const w=innerWidth*.94-6,h=innerHeight*.85,gap=Math.min(14,Math.max(7,innerWidth*.008));
 const limit=Math.max(1,Math.floor((w+gap)/(274+gap)));
 let best;
 for(let c=1;c<=Math.min(limit,n);c++){
  const rows=Math.ceil(n/c),cw=(w-(c-1)*gap)/c,ch=(h-(rows-1)*gap)/rows;
  const fit=Math.min(cw/340,ch/285),cost=(rows*c-n)/n;
  const value=fit-.55*cost-.045*Math.abs(Math.log(cw/Math.max(ch,1)));
  if(!best||value>best.value)best={cols:c,rows,gap,value};
 }
 return best;
}
function positionParty(){
 const grid=$('.partyGrid');if(!grid)return;
 const {cols,rows,gap}=partyLayout(seatCount());
 grid.style.cssText=`--cols:${cols};--rows:${rows};gap:${gap}px`;
 grid.classList.toggle('scrollGrid',grid.scrollHeight>grid.clientHeight+4);
}
function refreshPartyBar(){
 const bar=$('.partyBar'),grid=$('.partyGrid');if(!bar||!grid)return;
 if(mode==='pairs')return pairBar(bar,grid);
 if(mode==='randomOne'){
  bar.innerHTML=`<div class="partyControls"><b>共 ${questionCount()} 题 · 独立作答</b>${btn('partyStart',icon('play')+'开始答题','primary')}</div>`;
  positionParty();return;
 }
 const n=seatCount(),q=questionCount(),suggest=Math.min(12,Math.max(1,Math.floor(innerWidth*.955/320))*Math.max(1,Math.floor(innerHeight*.87/277)));
 const note=!q?`题库至少要有 ${n} 题，请换题库或减少人数`:suggest<3?'建议全屏或横屏显示':`此屏建议 ${Math.min(12,suggest)} 人以内`;
 bar.innerHTML=`<div class="partyControls"><div class="sizeSelect">${[3,4,6].map(v=>btn('partySize',v+' 人',n===v?'active':'',v,`aria-pressed="${n===v}"`)).join('')}<label class="${[3,4,6].includes(n)?'':'customCount'}"><span>${[3,4,6].includes(n)?'更多':n+' 人'}</span><select aria-label="自定义人数">${idxList(10).map(j=>`<option value="${j+3}"${n===j+3?' selected':''}>${j+3} 人</option>`).join('')}</select>${icon('down')}</label></div>${finishTabs()}${btn('partyStart',icon('play')+'开始对战','primary','',q?'':'disabled')}</div>
 <div class="partyNotes"><b class="${!q?'alert':''}">${note}</b><i></i><span>${q?`每人 ${q} 题 · `:''}${racing()?'先答完立即获胜，答错也计进度':'独立答题，分高者胜'}</span></div>`;
 bar.querySelector('select').onchange=e=>act.partySize(e.target.value);
 positionParty();
 if(q&&grid.classList.contains('scrollGrid'))bar.querySelector('.partyNotes b').textContent='需上下滚动 · 建议减少人数';
}
function partyLobby(){
 stopRolling();const n=seatCount();
 party.forEach((t,i)=>{t.locked=t.open=false;t.page=heroOf(t,i).group??0;t.preview=-Infinity});
 setView('party',`<div class="stage partyLobby${mode==='randomOne'?' singleRollLobby':mode==='pairs'?' pairsLobby count'+n:''}"><header class="topbar">${mode==='randomOne'?backBtn('rollBack','返回抽人'):backBtn()}${ornament(activeMode().name)}${toolsBar()}</header><div class="partyBar"></div><div class="partyGrid">${idxList(n).map(i=>`<section class="partySlot c${i}" id="seat${i}">${partyTile(i)}</section>`).join('')}</div>${dock(false,true)}</div>`);
 refreshPartyBar();
}
act.partySize=v=>{if(mode!=='multi'||screen!=='party'||!Number.isInteger(+v)||+v<3||+v>12||+v===seatCount())return;S.rules.partySize=+v;save();partyLobby()};
function partyTile(i){
 const p=party[i],h=heroOf(p,i),k=spellOf(h),name=esc(matchLabel(i)),disabled=p.locked?'disabled':'';
 const arrow=(d,action)=>`<button data-do="${action}" data-v="${i}:${d}" aria-label="${name}${d<0?'上一个':'下一个'}${action==='partyArrow'?'英雄':'分组'}" ${disabled}>${icon('right')}</button>`;
 const head=mode==='randomOne'?`<div class="seatName"><em>1P</em><b>${name}</b></div>`:`<button class="seatName" data-do="partyName" data-v="${i}"><em>${i+1}P</em><b>${name}</b>${icon('edit')}</button>`;
 if(p.open)return `<div class="seatCatalog"><div class="catalogNav">${arrow(-1,'partyPage')}<b>${realms[p.page]}</b>${arrow(1,'partyPage')}<button data-do="partyList" data-v="${i}" aria-label="返回">${icon('close')}</button></div><div class="seatFaces">${realmHeroes[p.page].map(x=>`<button data-do="partyPick" data-v="${i}:${x.id}" class="${x.id===h.id?'chosen':''}" aria-pressed="${x.id===h.id}"><span>${portrait(x)}</span><b>${x.name}</b></button>`).join('')}</div></div>`;
 return `<div class="seatArt ${h.img?'photoSeat':h.id}" style="--accent:${k.light};--pick-hue:${k.color}">${h.img?portrait(h):atmosphere(h,seatCount()<=4?8:4)}<button class="openSeat" data-do="partyList" data-v="${i}" aria-label="${name}选择英雄，当前${esc(h.name)}" ${disabled}></button>
 ${head}<div class="seatArrows">${arrow(-1,'partyArrow')}${arrow(1,'partyArrow')}</div>
 <div class="seatLegend"><button data-do="partyList" data-v="${i}" ${disabled}><strong class="${h.img?'uploaded':''}">${esc(h.name)}</strong>${p.locked?'':`<small>${icon('hero')}换英雄</small>`}</button><button class="partyTry" data-do="partyTry" data-v="${i}">${icon(k.ico)}${k.name}${icon('play')}</button></div></div>
 <div class="seatActions"><button data-do="partyRandom" data-v="${i}" ${disabled}>${icon('swap')}随机</button><button data-do="moreHeroes" data-v="${i}" ${disabled}>${icon('upload')}上传</button><button class="seatLock" data-do="partyLock" data-v="${i}" aria-pressed="${p.locked}">${p.locked?icon('check')+'已锁定 · 取消':mode==='randomOne'?'选定并开答':'锁定英雄'}</button></div>`;
}
function redrawSeat(i){
 const seat=$('#seat'+i);if(!seat)return;
 seat.innerHTML=partyTile(i);seat.classList.toggle('heldSeat',party[i].locked);
 if(party[i].locked)heroSeal(seat);
}
function availableSeat(i){return screen==='party'&&i>=0&&i<seatCount()&&!party[i].locked}
act.partyName=v=>{
 const i=+v;if(screen!=='party')return;
 panel(icon('edit')+`${i+1}P · 选手姓名`,`<input id="seatInput" aria-label="选手姓名" maxlength="12" placeholder="${i+1} 号选手" value="${esc(party[i].name)}"><p class="note">留空使用座位号。姓名会显示在本场战报中。</p>`,rosterEntry('seats')+btn('close','取消')+btn('saveSeat','确定','primary',i),{size:'small'});
 const input=$('#seatInput');input.focus();input.select();input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();act.saveSeat(v)}};
};
act.saveSeat=v=>{party[+v].name=clean($('#seatInput').value).slice(0,12);dismiss();redrawSeat(+v)};
act.partyList=v=>{const i=+v;if(!availableSeat(i))return;const p=party[i];p.open=!p.open;p.page=heroOf(p,i).group??p.page;redrawSeat(i);play('tap')};
act.partyPage=v=>{const [i,d]=v.split(':').map(Number);if(!availableSeat(i))return;party[i].page=(party[i].page+d+realms.length)%realms.length;redrawSeat(i);play('tap')};
act.partyArrow=v=>{const [i,d]=v.split(':').map(Number);if(!availableSeat(i))return;const at=starters.findIndex(h=>h.id===party[i].hero);partyChoose(i,starters[(Math.max(0,at)+d+starters.length)%starters.length].id)};
act.partyRandom=v=>{const i=+v;partyChoose(i,shuffle(starters.filter(h=>h.id!==party[i].hero))[0].id)};
act.partyPick=v=>{const [i,id]=v.split(':');partyChoose(+i,id)};
function partyChoose(i,id){
 if(!availableSeat(i))return;
 const p=party[i];p.open=false;p.hero=id;p.page=heroOf(p,i).group??0;p.preview=-Infinity;redrawSeat(i);saveSeats(true);play(i%2?'blue':'red');
 const art=$(`#seat${i} .seatArt`);move(art,[{opacity:.58,transform:'scale(1.06)'},{opacity:1,transform:'none'}],305);
}
act.partyTry=v=>{const i=+v;if(screen!=='party'||performance.now()-party[i].preview<950)return;party[i].preview=performance.now();partySpell(i,true,true)};
act.partyLock=v=>{
 const i=+v;if(screen!=='party')return;
 if(!questionCount())return say(mode==='pairs'?pairWarning:`需要至少 ${seatCount()} 道题，请换题库或减少人数`);
 const p=party[i];p.locked=!p.locked;redrawSeat(i);play(p.locked?'join':'tap');
 if(party.slice(0,seatCount()).every(t=>t.locked))begin();
};
act.partyStart=()=>{if(screen==='party'&&questionCount())begin()};
function partyArena(g){
 const matching=g.mode==='pairs',n=g.sides.length;
 const headline=g.mode==='randomOne'?`独立答题 · ${g.goal} 题`:matching?pairTarget(n,g.goal):`${n} 人 · ${ruleName(g.finish==='first')}`;
 const field=p=>{
  const i=p.i,h=heroOf(party[i],i),name=esc(matchLabel(i));
  return `<article class="partyLane c${i}"><header class="laneTop" id="fighter${i}"><span class="rig">${portrait(h)}</span><div class="laneInfo"><b><em>${i+1}P</em> ${name}</b><small id="combo${i}">${matching?'消除 3 对放大招':g.mode==='randomOne'&&g.goal<3?'答对一题得 10 分':'答对 3 题放大招'}</small></div><div class="laneScore"><div><strong id="pts${i}">0</strong> 分</div><div id="meter${i}" class="gems"><i></i><i></i><i></i></div></div><span id="gain${i}" class="hitNumber"></span></header><section class="board" id="board${i}" aria-label="${name}答题区"></section></article>`;
 };
 setView('arena',`<div class="stage arena arena-multi${g.mode==='randomOne'?' arena-randomOne':matching?' arena-pairs count'+n:''}"><header class="partyTop"><b>${icon(activeMode().icon)}${activeMode().name} <span>${headline}</span></b>${clockMarkup(g)}<div class="tools">${btn('pause',icon('pause')+'暂停','toolbar-btn')}${toolsBar(false)}</div></header><div class="partyGrid">${g.sides.map(field).join('')}</div>${openingScene(game)}</div>`);
 positionParty();
}
// Score every pointer immediately. Read the geometry of simultaneous hits together
// on the next paint, before any spell label or portrait animation changes layout.
const laneHits=[];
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
// In a shared classroom only occupy the caster's scoreboard. Never cover a neighbour's answers.
function lanePortrait(box,h,k){
 box.querySelector('.laneCinema')?.remove();
 const strip=document.createElement('div');strip.className='laneCinema simpleFX';
 strip.setAttribute('aria-hidden','true');
 strip.style.setProperty('--light',k.light);strip.style.setProperty('--tint',k.color);
 strip.innerHTML=`<div>${portrait(h)}</div><b>${esc(k.name)}</b>`;
 box.appendChild(strip);
 const play=move(strip,[{transform:'translateX(-45%)',opacity:0},{transform:'translateX(0)',opacity:1,offset:.16},{transform:'translateX(0)',opacity:1,offset:.75},{transform:'translateX(26%)',opacity:0}],820);
 if(play)play.onfinish=()=>strip.remove();else strip.remove();
}
function partySpell(i,ult,demo=false,position=spellPosition(i,demo)){
 if(!position)return;
 const {box,r,face,a}=position,h=heroOf(party[i],i),k=spellOf(h);
 if(ult){
  if(!demo&&!lowFX()&&S.rules.cutin)lanePortrait(box,h,k);
  specialAudio(h.kit);const banner=document.createElement('span');banner.className=demo?'seatCast simpleFX':'skillLabel simpleFX';banner.textContent=k.name;
  banner.style.setProperty('--accent',k.light);banner.style.setProperty('--spell',k.color);const host=demo?box:box.querySelector('.laneInfo');host.querySelector('.simpleFX')?.remove();host.append(banner);
  setTimeout(()=>banner.remove(),1050);
 }
 if(lowFX())return;
 const life=ult?1230:710;
 const b=demo?{...a,x:r.x+r.width*.86}:{...a,x:r.right-r.width*.13,y:r.bottom-3};
 if(face)bump(face,ult?1.12:1.06);
 queueFX({type:'spell',a,b,i,kit:h.kit,ult,demo,zone:[r.x,r.y,r.width,r.height],bounds:r.bottom,life});
}
// Rankings use the same comparator for the podium, classroom history and CSV export.
function rankings(r){
 const pairs=r.mode==='pairs',race=r.finish==='first';
 const rows=r.sides.map((s,i)=>{
  const count=attempts(s);
  return {i,done:pairs?s.hits:count,errors:count-s.hits,score:s.score,first:race&&r.first===i};
 });
 const compare=(a,b)=>pairs?(b.done-a.done||a.errors-b.errors):(race&&(Number(b.first)-Number(a.first)||b.done-a.done))||b.score-a.score;
 rows.sort(compare);rows.forEach((x,j)=>{x.rank=j&&compare(x,rows[j-1])===0?rows[j-1].rank:j+1});return rows;
}
function smallRanking(r){return `<div class="shortRanks">${rankings(r).map(t=>`<span class="c${t.i}"><strong>${t.rank}</strong> ${esc(r.sides[t.i].name)} · ${t.done} ${r.mode==='pairs'?'对':'题'} · ${t.score} 分</span>`).join('')}</div>`}
function partyResult(r){
 const order=rankings(r),bad=reportIndex(r).wrong.length,matching=r.mode==='pairs';
 const label=matching?`知识消消乐 · ${resultDetail(r)}`:`${r.sides.length} 人 PK · ${ruleName(r.finish==='first')}`;
 const rows=order.map(({i,rank,done},pos)=>{
  const p=r.sides[i];return `<div data-seat="${i}" class="rankRow c${i} ${rank===1?'champ':''}" style="--order:${pos}"><em>${rank}</em><span class="rankFace">${portrait(heroOf(p,i))}</span><b>${esc(p.name)}</b><span>${done} / ${r.goal}</span><span>${matching?attempts(p)-p.hits:p.hits}</span><span>${Math.floor(p.hits/3)}</span><strong>${p.score}</strong></div>`;
 }).join('');
 setView('result',`<div class="stage result partyResults"><div class="topbar">${mast()}${ornament('对战战报')}${toolsBar(false)}</div><div class="winnerLine">${laurel()}<h1>${esc(resultTitle(r))}</h1>${laurel()}</div><div class="subtitle">${label}${matching&&r.first!=null?'':' · '+esc(r.reason)}${r.finish==='first'&&r.first==null?'，按进度排名':''} · ${r.seconds} 秒</div><div class="ranking" style="--size:${order.length}"><div class="rankHead"><span>名次</span><span></span><span>选手</span><span>${matching?'消除':'已答'}</span><span>${matching?'配错':'答对'}</span><span>大招</span><span>得分</span></div>${rows}</div>
 <div class="recap">${btn('review',icon('book')+'逐题回顾')}${lectureButton(r)}${bad?btn('retry',icon('bolt')+'错题重练 · '+bad):''}${btn('exportCSV',icon('download')+'导出成绩')}</div><div class="recap mainActions">${btn('hall',icon('home')+'模式大厅')}${btn('home',icon('hero')+'重新选英雄')}${btn('again',icon('play')+'再来一局','primary')}</div></div>`);
 play(order[1].rank===1?'draw':'win');if(!lowFX())victoryShower(56);
}
