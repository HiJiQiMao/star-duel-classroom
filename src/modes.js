const distinctPick=()=>!usesSeats()&&mode!=='boss'&&mode!=='solo'&&S.rules.draft==='turn';
const racing=(id=mode)=>canRace(id)&&S.rules.finish==='first';
const SOLO_BOSS='nova23';
const sideData=i=>mode==='boss'?bossSide(i):usesSeats()?party[i]:mode==='solo'?(i===1?{...S.teams[1],name:'星核守卫',hero:SOLO_BOSS}:S.teams[0]):S.teams[i];
function refreshSetup(){if(screen==='modes')hall();else if(screen==='draw')drawRoom();else home()}
let soloName='';
function matchLabel(i){if(mode==='boss')return bossSide(i).name;if(mode==='solo'&&!i&&soloName)return soloName;if(mode==='randomOne')return pair?.[0]||'答题同学';return usesSeats()?(party[i]?.name||`${i+1} 号选手`):mode==='solo'&&i===1?'星核守卫':mode==='random'&&pair?pair[i]:S.teams[i].name}
function dock(inHall=false,inSeats=false){
 const r=S.rules;
 const count=inHall?`上限 ${r.goal} 题`:mode==='pairs'?`每人 ${questionCount()} 对`:mode==='rush'||mode==='randomOne'?`共 ${questionCount()} 题`:`每${['random','multi','solo'].includes(mode)?'人':'队'} ${questionCount()} 题`;
 return `<div class="dock${inHall?' hallDock':''}">${inHall?launchButton()+rosterEntry('hall'):inSeats&&mode!=='randomOne'?rosterEntry('seats'):''}<button data-do="library">${icon('book')}<span>题库<b>${esc(deck().name)}</b></span>${icon('down')}</button><button data-do="rules">${icon('gear')}<span>对局设置<b>${count} · ${r.timer?r.timer+' 秒':'不限时'}</b></span></button>${desktopArena?'':`<button data-do="history">${icon('trophy')}<span>战报</span></button><button data-do="packQuick">${icon('download')}<span>导出课件</span></button>`}</div>`;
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
 const prepLabel='备课室';
 stopGame();stopRolling();soloName='';mode='classic';pair=null;locked=[false,false];
 warmArtwork(S.teams.flatMap((t,i)=>realmHeroes[heroOf(t,i).group??0].map(h=>h.id)));
 cinema.warm();
 setView('modes',`<div class="stage hall"><header class="topbar"><div class="hallActions">${backBtn('cover','返回封面')}${desktopArena?teacherEntry():btn('prepare',icon('book')+'<span>'+prepLabel+'</span>','toolbar-btn prepEntry','','aria-label="'+prepLabel+'" title="'+prepLabel+'"')}</div>${ornament('选择模式')}${toolsBar()}</header><div class="portals">${modes.map((m,i)=>`<button class="portal ${m.id}" style="--n:${i}" data-do="mode" data-v="${m.id}" aria-label="${m.name}，${m.short}">${scene(m.id)}<span class="portalText"><small>${icon(m.icon)}${m.tag}</small><b>${m.name}</b><span>${m.short}</span></span><span class="portalArrow">${icon('right')}</span></button>`).join('')}</div>${dock(true)}</div>`);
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
 if(g.mode==='boss')return bossObjective(g);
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
function modeHint(){
 if(mode==='boss')return `全班一队 · 共 ${questionCount()} 题 · 每题思考 8 秒后点名`;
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
 panel(icon('help')+'课堂玩法',`<div class="prose guide"><h3>选好玩法，选择英雄</h3><p>双人对战时，左右两边各有三组英雄。点组名两边的箭头换组，点头像选人。点大图或技能名试放大招，也可以随机选人或上传图片。自由选将可选同一英雄。轮流选将由先手锁定后，另一方挑选不同的英雄。双方锁定后倒计时。多人 PK 中的同屏竞赛和知识消消乐可以改人数和姓名，点各自的立绘换英雄。全员锁定或老师点「开始对战」即可开局。</p>${list.map(m=>`<h3>${m.name}</h3><p>${m.rule}</p>`).join('')}<h3>比总分或抢先答完</h3><p>经典对决、随机 PK 的双人玩法和多人 PK 可以切换胜负规则。「比总分」在全部答完或时间到时结算，同分并列。「先答完获胜」由最先提交完所有题的人获胜，答错也计进度，不能跳题。整场时间可选「不限时」，从零计时。若提前结算或超时仍无人答完，先比已答题数，再比总分。</p><h3>技能与能量</h3><p>全班远征按连对次数出招，答错会断连。其他答题对战每答对一题加 10 分，每累计答对三题自动放大招，该题共 20 分。答错不扣分，保留能量。星阵连线按棋局判胜，每次答对只落一子。</p><h3>老师操作</h3><p>${desktopArena?'在大厅点「题库」或「班级」切换。导入、编辑、历史战报与导出课件请到「教师工作台」。':'点「题库」选学科、导入或编辑题目。每题都能单独修改或删除，批量删除时可以跨页勾选。'}点队名设置名单，在「对局设置」开启一人一题。随机 PK 使用单独的抽签名单。多人 PK 可直接触屏或用鼠标点选。双人模式红方按 A S D F，蓝方按 J K L 分号键，棋盘按数字 1–9 落子。空格暂停。知识消消乐可以提前结算，其他模式还支持撤回或跳题。战报可重练错题和导出成绩。</p></div>`,btn('close','明白了','primary'));
}
