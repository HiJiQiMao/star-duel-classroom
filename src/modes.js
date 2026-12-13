// Each game has one task for the class. The deck, gestures and teacher controls stay shared.
const modes=[
 {id:'solo',name:'单人对战',tag:'挑战星核守卫',icon:'bolt',short:'一人选英雄，答题对战系统',rule:'一名同学独立选英雄，面对会自动作答的星核守卫。答对三题释放大招，双方答完或时间到时比总分，同分平局。'},
 {id:'classic',name:'经典对决',tag:'分屏对战',icon:'flame',short:'双人异题，比得分或速度',rule:'两队各答一套题，独立翻页。可以比总分，也可以比谁先答完。'},
 {id:'random',name:'随机 PK',tag:'抽人上场',icon:'people',short:'按名单或学号抽两人',rule:'先随机抽两位同学，再各自选英雄、独立答题，比总分或速度。战报可续抽下一组。'},
 {id:'rush',name:'闪电抢答',tag:'同题竞速',icon:'bolt',short:'同一道题，先答对得分',rule:'两边同时看到同一道题，每队只有一次机会。先答对就拿下本题，答错只能等对方作答。'},
 {id:'tug',name:'能量拔河',tag:'争夺旗帜',icon:'flag',short:'答对拉一格，大招拉两格',rule:'各答各的题，普通技能拉一格，大招拉两格。拉到己方终点即胜，未到终点看旗帜偏向哪边。'},
 {id:'multi',name:'多人 PK',tag:'独立答题',icon:'people',short:'3–12 人同屏，各答各的题',rule:'选择 3 至 12 人，每位选手都有自己的英雄、题目、分数和大招进度。各自答题，互不等待。可比总分，也可比谁先答完。'},
 {id:'grid',name:'星阵连线',tag:'轮流落子',icon:'gem',short:'答对落子，三格连线赢',rule:'轮流作答，答对就在空格落一子，答错换对方。横、竖或斜向连成三格立即获胜，否则比棋子数。'}
];
const modeInfo=id=>id==='raid'?{name:'合力挑战（旧版）'}:modes.find(m=>m.id===id)||modes[0];
let mode='classic',draftFirst=0;
const activeMode=()=>modeInfo(mode);
const distinctPick=()=>mode!=='multi'&&mode!=='solo'&&S.rules.draft==='turn';
const canRace=id=>['classic','random','multi'].includes(id);
const racing=(id=mode)=>canRace(id)&&S.rules.finish==='first';
const ruleName=first=>first?'先答完获胜':'比总分';
const SOLO_BOSS='nova23';
const sideData=i=>mode==='multi'?party[i]:mode==='solo'?(i===1?{...S.teams[1],name:'星核守卫',hero:SOLO_BOSS}:S.teams[0]):S.teams[i];
function refreshSetup(){if(screen==='modes')hall();else if(screen==='draw')drawRoom();else home()}
function matchLabel(i){return mode==='multi'?(party[i]?.name||`${i+1} 号选手`):mode==='solo'&&i===1?'星核守卫':mode==='random'&&pair?pair[i]:S.teams[i].name}
function dock(inHall=false){
 const r=S.rules;
 const count=inHall?`上限 ${r.goal} 题`:mode==='rush'?`共 ${questionCount()} 题`:`每${['random','multi','solo'].includes(mode)?'人':'队'} ${questionCount()} 题`;
 return `<div class="dock"><button data-do="library">${icon('book')}<span>题库<b>${esc(deck().name)}</b></span>${icon('down')}</button><button data-do="rules">${icon('gear')}<span>对局设置<b>${count} · ${r.timer?r.timer+' 秒':'不限时'}</b></span></button><button data-do="history">${icon('trophy')}<span>战报</span></button><button data-do="packQuick">${icon('download')}<span>打包课件</span></button></div>`;
}
function backBtn(what='hall',text='模式大厅'){return btn(what,icon('back')+`<span>${text}</span>`,'toolbar-btn backBtn','',`aria-label="${text}"`)}
function scene(id){
 const art=(hero,cls='')=>`<i class="poster art ${hero} ${cls}"></i>`;
 return `<span class="scene" aria-hidden="true"><i class="rays"></i><i class="scenery"></i>${({
 classic:art('nova00'),
 random:`<i class="cardBack"><i class="art nova10"></i></i><i class="cardFront"><b>?</b></i><i class="die">${[0,1,2,3,4].map(()=>'<i></i>').join('')}</i>`,
 rush:`<i class="zap"></i>`+art('nova05'),
 tug:art('nova17')+'<i class="braid"></i><i class="pennant"></i>',
     solo:art('nova23')+'<i class="partyBadge">1 人 · AI</i>',
     multi:art('nova23')+'<i class="partyBadge">3–12 人</i>',
 grid:`<i class="constellation">${idxList(9).map(n=>`<i class="${[0,4,8].includes(n)?'lit':[2,3].includes(n)?'rival':''}"></i>`).join('')}</i>`+art('nova18')
 })[id]}<i class="gleams"></i></span>`;
}
function hall(){
 stopGame();stopRolling();mode='classic';pair=null;locked=[false,false];
 setView('modes',`<div class="stage hall"><header class="topbar">${backBtn('cover','返回封面')}${ornament('选择模式')}${toolsBar()}</header><div class="portals">${modes.map((m,i)=>`<button class="portal ${m.id}" style="--n:${i}" data-do="mode" data-v="${m.id}" aria-label="${m.name}，${m.short}">${scene(m.id)}<span class="portalText"><small>${icon(m.icon)}${m.tag}</small><b>${m.name}</b><span>${m.short}</span></span><span class="portalArrow">${icon('right')}</span></button>`).join('')}</div>${dock(true)}</div>`);
}
act.hall=hall;
act.mode=id=>{
 if(screen!=='modes')return;
 mode=modeInfo(id).id;draftFirst=S.nextFirst===1?1:0;
 if(mode==='random')return drawRoom();home();
};
function scoreFor(hit){return hit%3===0?20:10}
function pullLimit(n){return Math.min(4,n+Math.floor(n/3))}
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function boardLine(cells){return lines.find(line=>cells[line[0]]!=null&&line.every(pos=>cells[pos]===cells[line[0]]))||null}
function objective(g){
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
 if(r.finish==='first'||r.mode==='multi'){
  const ranks=rankings(r);return ranks[1].rank===1?-1:ranks[0].i;
 }
 if(r.mode==='raid')return o.left===0?'all':'none';
 if(r.mode==='grid'&&o.line)return o.cells[o.line[0]];
 const points=r.mode==='grid'?o.count:r.sides.map(x=>x.score);
 return points[0]===points[1]?-1:points[0]>points[1]?0:1;
}
function modeHint(){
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
 panel(icon('help')+'课堂玩法',`<div class="prose guide"><h3>选好玩法，选择英雄</h3><p>双人对战时，左右两边各有三组英雄。点组名两边的箭头换组，点头像选人。点大图或技能名试放大招，也可以随机选人或上传图片。自由选将可选同一英雄。轮流选将由先手锁定后，另一方挑选不同的英雄。双方锁定后倒计时。多人 PK 可以改人数和姓名，点各自的立绘换英雄。全员锁定或老师点「开始对战」即可开局。</p>${list.map(m=>`<h3>${m.name}</h3><p>${m.rule}</p>`).join('')}<h3>比总分或抢先答完</h3><p>经典对决、随机 PK 和多人 PK 可以切换胜负规则。「比总分」在全部答完或时间到时结算，同分并列。「先答完获胜」由最先提交完所有题的人获胜，答错也计进度，不能跳题。整场时间可选「不限时」，从零计时。若提前结算或超时仍无人答完，先比已答题数，再比总分。</p><h3>技能与能量</h3><p>每答对一题加 10 分，每累计答对三题自动放大招，该题共 20 分。答错不扣分，保留能量。星阵连线按棋局判胜，每次答对只落一子。</p><h3>老师操作</h3><p>点「题库」选学科或导入题目。点队名设置名单，在「对局设置」开启一人一题。随机 PK 使用单独的抽签名单。多人 PK 可直接触屏或用鼠标点选。双人模式红方按 A S D F，蓝方按 J K L 分号键，棋盘按数字 1–9 落子。空格暂停，可撤回、跳过或结算。战报可重练错题和导出成绩。</p></div>`,btn('close','明白了','primary'));
}
