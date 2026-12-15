// Each game has one task for the class. The deck, gestures and teacher controls stay shared.
const modes=[
 {id:'solo',name:'单人对战',tag:'单人挑战',icon:'bolt',short:'选英雄，挑战星核守卫',rule:'一名同学独立选英雄，面对会自动作答的星核守卫。答对三题释放大招，双方答完或时间到时比总分，同分平局。'},
 {id:'classic',name:'经典对决',tag:'双人对战',icon:'flame',short:'独立答题，比得分或速度',rule:'两队各答一套题，独立翻页。可以比总分，也可以比谁先答完。'},
 {id:'random',name:'随机 PK',tag:'1–2 人',icon:'people',short:'按姓名或学号随机抽人',rule:'单人随机只抽一人，自己答题，战报可再抽一人。双人 PK 抽两人，独立答题，比总分或速度。两种抽法共用本轮上场进度。'},
 {id:'rush',name:'闪电抢答',tag:'双人抢答',icon:'bolt',short:'同一道题，先答对得分',rule:'两边同时看到同一道题，每队只有一次机会。先答对就拿下本题，答错只能等对方作答。'},
 {id:'tug',name:'能量拔河',tag:'双队对抗',icon:'flag',short:'答对拉一格，大招拉两格',rule:'各答各的题，普通技能拉一格，大招拉两格。拉到己方终点即胜，未到终点看旗帜偏向哪边。'},
 {id:'multi',name:'多人 PK',tag:'3–12 人',icon:'people',short:'各自答题，同屏竞赛',rule:'选择 3 至 12 人，每位选手都有自己的英雄、题目、分数和大招进度。各自答题，互不等待。可比总分，也可比谁先答完。'},
 {id:'grid',name:'星阵连线',tag:'双人轮流',icon:'gem',short:'答对落子，三格连线获胜',rule:'轮流作答，答对就在空格落一子，答错换对方。横、竖或斜向连成三格立即获胜，否则比棋子数。'},
 {id:'pairs',name:'知识消消乐',tag:'1–4 人',icon:'gem',short:'题目配答案，先消完获胜',rule:'先选人数和英雄。每人一块独立牌面，左边是题目，右边是打乱的答案。两边各点一张，顺序不限。点同一张取消，点同侧另一张改选。配对正确就消除，每消除三对放一次大招，配错可以重试。清空一屏自动发下一组，最先消完全部目标的选手立即获胜。时间到或老师提前结算时，先比消除数，再比谁配错得少，仍相同则并列。单人以清空全部为目标。'}
];
const singleDraw={id:'randomOne',name:'单人随机',icon:'people',rule:'按姓名或学号随机抽一人，也可点「指定一人」选择同学。可直接答题或先选英雄。每次默认 1 题，点「对局设置」可以修改。独立作答，只记录个人成绩。开答才算上场，本轮随机抽取不重复。'};
const modeInfo=id=>id==='randomOne'?singleDraw:id==='raid'?{name:'合力挑战（旧版）'}:modes.find(m=>m.id===id)||modes[0];
let mode='classic',draftFirst=0;
const activeMode=()=>modeInfo(mode);
const usesSeats=(id=mode)=>id==='multi'||id==='pairs'||id==='randomOne';
const distinctPick=()=>!usesSeats()&&mode!=='solo'&&S.rules.draft==='turn';
const canRace=id=>['classic','random','multi'].includes(id);
const racing=(id=mode)=>canRace(id)&&S.rules.finish==='first';
const ruleName=first=>first?'先答完获胜':'比总分';
const SOLO_BOSS='nova23';
const sideData=i=>usesSeats()?party[i]:mode==='solo'?(i===1?{...S.teams[1],name:'星核守卫',hero:SOLO_BOSS}:S.teams[0]):S.teams[i];
function refreshSetup(){if(screen==='modes')hall();else if(screen==='draw')drawRoom();else home()}
let soloName='';
function matchLabel(i){if(mode==='solo'&&!i&&soloName)return soloName;if(mode==='randomOne')return pair?.[0]||'答题同学';return usesSeats()?(party[i]?.name||`${i+1} 号选手`):mode==='solo'&&i===1?'星核守卫':mode==='random'&&pair?pair[i]:S.teams[i].name}
function dock(inHall=false,inSeats=false){
 const r=S.rules;
 const count=inHall?`上限 ${r.goal} 题`:mode==='pairs'?`每人 ${questionCount()} 对`:mode==='rush'||mode==='randomOne'?`共 ${questionCount()} 题`:`每${['random','multi','solo'].includes(mode)?'人':'队'} ${questionCount()} 题`;
 return `<div class="dock${inHall?' hallDock':''}">${inHall?launchButton()+rosterEntry('hall'):inSeats&&mode!=='randomOne'?rosterEntry('seats'):''}<button data-do="library">${icon('book')}<span>题库<b>${esc(deck().name)}</b></span>${icon('down')}</button><button data-do="rules">${icon('gear')}<span>对局设置<b>${count} · ${r.timer?r.timer+' 秒':'不限时'}</b></span></button><button data-do="history">${icon('trophy')}<span>战报</span></button><button data-do="packQuick">${icon('download')}<span>导出课件</span></button></div>`;
}
function backBtn(what='hall',text='模式大厅'){return btn(what,icon('back')+`<span>${text}</span>`,'toolbar-btn backBtn','',`aria-label="${text}"`)}
const hallArt={classic:'nova00',random:'nova10',rush:'nova05',tug:'nova17',solo:SOLO_BOSS,multi:['nova06','nova16','nova08'],pairs:'nova21',grid:'nova18'};
const scene=(()=>{
 const art=(hero,cls='')=>`<i class="poster art ${hero} ${cls}"></i>`;
 const artwork={
 classic:art(hallArt.classic),
 random:`<i class="cardBack"><i class="art ${hallArt.random}"></i></i><i class="cardFront"><b>?</b></i><i class="die">${[0,1,2,3,4].map(()=>'<i></i>').join('')}</i>`,
 rush:`<i class="zap"></i>`+art(hallArt.rush),
 tug:art(hallArt.tug)+'<i class="braid"></i><i class="pennant"></i>',
 solo:art(hallArt.solo)+'<i class="partyBadge">1 人 · AI</i>',
 multi:hallArt.multi.map(hero=>`<i class="teamSlice ${hero}"><span></span></i>`).join(''),
 pairs:art(hallArt.pairs)+`<i class="matchGem">${icon('star')}</i><i class="matchGem twin">${icon('star')}</i>`,
 grid:`<i class="constellation">${idxList(9).map(n=>`<i class="${[0,4,8].includes(n)?'lit':[2,3].includes(n)?'rival':''}"></i>`).join('')}</i>`+art(hallArt.grid)
 };
 return id=>`<span class="scene" aria-hidden="true"><i class="rays"></i><i class="scenery"></i>${artwork[id]}<i class="gleams"></i></span>`;
})();
function hall(){
 stopGame();stopRolling();soloName='';mode='classic';pair=null;locked=[false,false];
 warmArtwork(S.teams.flatMap((t,i)=>realmHeroes[heroOf(t,i).group??0].map(h=>h.id)));
 cinema.warm();
 setView('modes',`<div class="stage hall"><header class="topbar">${backBtn('cover','返回封面')}${ornament('选择模式')}${toolsBar()}</header><div class="portals">${modes.map((m,i)=>`<button class="portal ${m.id}" style="--n:${i}" data-do="mode" data-v="${m.id}" aria-label="${m.name}，${m.short}">${scene(m.id)}<span class="portalText"><small>${icon(m.icon)}${m.tag}</small><b>${m.name}</b><span>${m.short}</span></span><span class="portalArrow">${icon('right')}</span></button>`).join('')}</div>${dock(true)}</div>`);
}
act.hall=hall;
act.mode=id=>{
 if(screen!=='modes')return;
 if(!deck().id)return act.library();
 mode=modeInfo(id).id;playCue('mode',modes.findIndex(m=>m.id===mode));draftFirst=S.nextFirst===1?1:0;
 if(mode==='random')return drawRoom();home();
};
function scoreFor(hit){return hit%3===0?20:10}
function pullLimit(n){return Math.min(4,n+Math.floor(n/3))}
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function boardLine(cells){return lines.find(line=>cells[line[0]]!=null&&line.every(pos=>cells[pos]===cells[line[0]]))||null}
function objective(g){
 if(g.mode==='pairs'||g.mode==='randomOne')return {};
 const [a,b]=g.sides,delta=(a.score-b.score)/10,details={};
 if(g.mode==='tug'){
  details.limit=pullLimit(g.goal);details.pull=clamp(delta,-details.limit,details.limit);
  if(Math.abs(delta)>=details.limit)details.finish='旗帜到达终点';
 }else if(g.mode==='grid'){
  details.cells=Array(9).fill(null);
  for(const p of g.sides)for(const q of p.log)if(q.cell!=null)details.cells[q.cell]=p.i;
  details.line=boardLine(details.cells);details.count=[0,1].map(i=>details.cells.filter(x=>x===i).length);
  if(details.line)details.finish='三格连线';else if(!details.cells.includes(null))details.finish='棋盘已满';
 }
 return details;
}
function outcome(r){
 const o=r.objective||{};
 if(r.mode==='randomOne')return r.sides[0].hits===r.goal?'all':'none';
 if(r.mode==='pairs'&&r.sides.length===1)return r.first===0?'all':'none';
 if(r.finish==='first'||usesSeats(r.mode)){
  const ranks=rankings(r);return ranks[1].rank===1?-1:ranks[0].i;
 }
 if(r.mode==='raid')return o.left===0?'all':'none';
 if(r.mode==='grid'&&o.line)return o.cells[o.line[0]];
 const points=r.mode==='grid'?o.count:r.sides.map(x=>x.score);
 return points[0]===points[1]?-1:points[0]>points[1]?0:1;
}
function modeHint(){
 if(mode==='randomOne')return `独立答题 · 共 ${questionCount()} 题${questionCount()>=3?' · 答对 3 题放大招':''}`;
 if(mode==='pairs')return `左右各选一张 · ${pairTarget(seatCount(),questionCount())} · 消除 3 对放大招`;
 if(mode==='multi')return `${partyCount()} 人独立答题 · 每人 ${questionCount()} 题 · ${ruleName(racing())}`;
 if(mode==='solo')return '你 vs 星核守卫 · 答对三题放大招 · 结算比总分';
 if(racing())return '独立答题 · 先答完立即获胜，答错也算完成';
 if(mode==='tug')return `领先 ${pullLimit(questionCount())} 格就赢 · 普通技能拉一格，大招拉两格`;
 if(mode==='grid')return `轮流答题，答对落子，三格连线即胜 · ${sideLabel[draftFirst]}先答`;
 if(mode==='rush')return '同题各有一次机会，先答对的队伍得分';
 return '左右独立答题 · 答对三题放大招，分高者胜';
}
function explain(){
 const list=['cover','modes'].includes(screen)?modes:[activeMode()];
 panel(icon('help')+'课堂玩法',`<div class="prose guide"><h3>选好玩法，选择英雄</h3><p>双人对战时，左右两边各有三组英雄。点组名两边的箭头换组，点头像选人。点大图或技能名试放大招，也可以随机选人或上传图片。自由选将可选同一英雄。轮流选将由先手锁定后，另一方挑选不同的英雄。双方锁定后倒计时。多人 PK 和知识消消乐可以改人数和姓名，点各自的立绘换英雄。全员锁定或老师点「开始对战」即可开局。</p>${list.map(m=>`<h3>${m.name}</h3><p>${m.rule}</p>`).join('')}<h3>比总分或抢先答完</h3><p>经典对决、随机 PK 的双人玩法和多人 PK 可以切换胜负规则。「比总分」在全部答完或时间到时结算，同分并列。「先答完获胜」由最先提交完所有题的人获胜，答错也计进度，不能跳题。整场时间可选「不限时」，从零计时。若提前结算或超时仍无人答完，先比已答题数，再比总分。</p><h3>技能与能量</h3><p>每答对一题加 10 分，每累计答对三题自动放大招，该题共 20 分。答错不扣分，保留能量。星阵连线按棋局判胜，每次答对只落一子。</p><h3>老师操作</h3><p>点「题库」选学科、导入或编辑题目。每题都能单独修改或删除，批量删除时可以跨页勾选。点队名设置名单，在「对局设置」开启一人一题。随机 PK 使用单独的抽签名单。多人 PK 可直接触屏或用鼠标点选。双人模式红方按 A S D F，蓝方按 J K L 分号键，棋盘按数字 1–9 落子。空格暂停。知识消消乐可以提前结算，其他模式还支持撤回或跳题。战报可重练错题和导出成绩。</p></div>`,btn('close','明白了','primary'));
}
