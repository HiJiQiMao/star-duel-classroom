const distinctPick=()=>!usesSeats()&&mode!=='boss'&&mode!=='bomb'&&mode!=='solo'&&S.rules.draft==='turn';
// Classic and random pairs share one rule. Nothing here changes the finish
// condition of multiplayer races, relays, chess, raids or the wardrobe.
const duelKey=id=>id==='classic'||id==='random'?'duelFinish':id==='rush'?'rushFinish':id==='solo'?'soloFinish':null;
const lifeEnabled=(id=mode,rules=S.rules)=>!!duelKey(id)&&rules[duelKey(id)]==='hp';
const perfectWinEnabled=(id=mode)=>canRace(id)&&S.rules[duelKey(id)||'finish']==='first';
const lifeHint='答对扣对方 10 血，连对扣 15，大招扣 20';
// A typical 8-question queue gives 100 HP. The goal is the actual, possibly
// bank-limited, deal. No rounding drift on short or very long worksheets.
const lifeLimit=n=>10*(n+Math.floor(n/3));
const lifeLeft=(g,i)=>g.hpMax-g.sides[1-i].dealt;
function lifeStrike(g,p,right){
 if(g.finish!=='hp')return null;
 if(!right)return {damage:0};
 const power=(p.hits+1)%3===0?20:p.chain>0?15:10;
 return {power,damage:Math.min(power,g.hpMax-p.dealt)};
}
const SOLO_BOSS='nova23';
const sideData=i=>mode==='relay'?relayFighter(i):mode==='bomb'?{name:matchLabel(i),hero:'nova04',classId:game?.bomb?.classId}:mode==='boss'?bossSide(i):usesSeats()?playingSeat(game?.sides?.[i]?.seat??i):mode==='solo'?(i===1?{...S.teams[1],name:'星核守卫',hero:SOLO_BOSS}:S.teams[0]):S.teams[i];
function refreshSetup(){if(screen==='silkSetup')silkHub.refresh();else if(screen==='voyage')voyage.refresh();else if(screen==='modes')hall();else if(screen==='draw')drawRoom();else home()}
let soloName='',soloClass=null;
function matchLabel(i){if(game?.voyage)return game.voyage.names[i]||'全班';if(mode==='bomb')return game?.bomb?.label||'全班';if(mode==='boss')return bossSide(i).name;if(mode==='relay')return relayTeamName(i);if(mode==='solo')return i?'星核守卫':soloName||'1 号选手';if(supportsLineup(mode))return contestLabel(mode,i);if(mode==='randomOne')return pair?.[0]||'答题同学';const seat=game?.sides?.[i]?.seat??i;return usesSeats()?(playingSeat(seat)?.name||`${seat+1} 号选手`):mode==='solo'&&i===1?'星核守卫':mode==='random'&&pair?pair[i]:S.teams[i].name}
function dock(inHall=false,inSeats=false){
 const r=S.rules,bank=deck();
 const item=(id,glyph,label,extra='')=>'<button type="button" data-do="'+id+'" '+extra+'>'+icon(glyph)+'<span>'+label+'</span></button>';
 const library=item('library','book','题库','aria-haspopup="dialog" title="'+(bank.id?'当前题库 · '+esc(bank.name)+'（'+bank.list.length+' 题）':'请选择题库')+'"');
 const more=item('classTools','layers','课堂工具','aria-haspopup="dialog"');
 if(inHall)return '<div class="dock hallDock">'+launchButton()+library+item('rules','gear','对局设置')+
  rosterEntry('hall')+item('prepare','edit',desktopArena?'教师工作台':'备课室')+(desktopArena?'':more)+'</div>';
 const count=mode==='pairs'?`每人 ${questionCount()} 对`:mode==='rush'||mode==='randomOne'?`共 ${questionCount()} 题`:`每${['random','multi','solo'].includes(mode)||useIndividuals()?'人':'队'} ${questionCount()} 题`;
 return '<div class="dock">'+(inSeats&&mode!=='randomOne'?rosterEntry('seats'):'')+library+
  item('rules','gear','对局设置<b>'+count+' · '+(r.timer?r.timer+' 秒':'不限时')+'</b>')+
  item('luckyHub','gift','抽奖')+(desktopArena?item('leaderboard','trophy','排行榜'):more)+'</div>';
}
act.classTools=()=>{
 const tool=(id,glyph,title,note)=>btn(id,icon(glyph)+'<span><b>'+title+'</b><small>'+note+'</small></span>'+icon('right'),'classTool');
 const body=(screen==='modes'?'':tool('leaderboard','star','排行榜','查看个人和团队积分'))+
  (screen==='modes'||supportsLineup(mode)?tool('manageGroups','people','管理分组','分配队员和轮换顺序'):'')+
  tool('history','trophy','课堂战报','查看对局和错题')+tool('packQuick','download','导出课件','保存题库和班级名单');
 panel(icon('layers')+'课堂工具','<div class="classToolsGrid">'+body+'</div>','',{size:'classToolsPanel'});
};
function hallHeader(){
 const link=(id,glyph,title)=>btn(id,icon(glyph)+'<span>'+title+'</span>','hallShortcut','','aria-label="'+title+'" title="'+title+'"');
 return '<header class="topbar hallHeader"><div class="hallActions">'+backBtn('cover','返回封面')+
  btn('help',icon('help')+'<span>玩法说明</span>','toolbar-btn helpbtn','','aria-label="玩法说明" title="玩法说明"')+'</div>'+
  '<div class="hallCenter">'+link('leaderboard','trophy','排行榜')+ornament('选择模式')+link('luckyHub','gift','抽奖')+'</div>'+toolsBar(false)+'</header>';
}
function backBtn(what='hall',text='模式大厅'){return btn(what,icon('back')+`<span>${text}</span>`,'toolbar-btn backBtn','',`aria-label="${text}"`)}
const hallArt={duo:['nova03','nova00'],flags:'nova25',classic:'nova00',random:'nova10',rush:'nova05',tug:'nova17',solo:SOLO_BOSS,multi:['nova06','nova16','nova08'],pairs:'nova21',grid:'nova18',chaos:'nova20'};
const scene=(()=>{
 const art=(hero,cls='')=>`<i class="poster art ${hero} ${cls}"></i>`;
 const artwork={
 classic:art(hallArt.classic),
 random:`<i class="cardBack"><i class="art ${hallArt.random}"></i></i><i class="cardFront"><b>?</b></i><i class="die">${[0,1,2,3,4].map(()=>'<i></i>').join('')}</i>`,
 rush:`<i class="zap"></i>`+art(hallArt.rush),
 tug:art(hallArt.tug)+'<i class="braid"></i><i class="pennant"></i>',
 solo:art(hallArt.solo),
 multi:hallArt.multi.map(hero=>`<i class="teamSlice ${hero}"><span></span></i>`).join(''),
 pairs:art(hallArt.pairs)+`<i class="matchGem">${icon('star')}</i><i class="matchGem twin">${icon('star')}</i>`,
 grid:`<i class="constellation">${idxList(9).map(n=>`<i class="${[0,4,8].includes(n)?'lit':[2,3].includes(n)?'rival':''}"></i>`).join('')}</i>`+art(hallArt.grid),
 chaos:`<i class="zap"></i>`+art(hallArt.chaos)+`<i class="matchGem">${icon('bolt')}</i>`
 };
 return id=>`<span class="scene" aria-hidden="true"><i class="rays"></i><i class="scenery"></i>${artwork[id]}<i class="gleams"></i></span>`;
})();
// The two wide cards share the same full-size art URLs as the hero archive.
function newJourneys(){
 const duo=hallArt.duo.map((id,i)=>`<i class="twinArt twin${i} ${id}"></i>`).join('');
 const flag=`<i class="flagArt ${hallArt.flags}"></i><svg class="fleetFlag" aria-hidden="true" viewBox="0 0 116 123" fill="none">
 <path d="M25 116 42 14" stroke="#ffe6a4" stroke-width="2.1"/>
 <path fill="#ffe6a4" d="M37 14 44 0 47 15 41 22Z"/>
 <path d="M42 18C59 4 75 26 109 22L91 39 109 61C75 67 58 45 35 62Z" fill="#ad3445" stroke="#ffe5a2" stroke-width="2"/>
 <path d="M41 25Q56 15 74 23T97 27M36 55Q57 43 75 51L97 56" stroke="#ffd780" stroke-width="1.2"/>
 <path d="M54 27 75 29 64 36 72 37 51 50 57 40 48 39Z" fill="#ffedb4"/>
 <path d="M33 65Q47 55 62 61T99 69Q87 79 66 69T33 65" fill="#f1c674"/>
 </svg>`;
 return [duoMode,flagsMode].map((m,i)=>`<button type="button" class="journeyGate ${m.id}Gate" data-do="mode" data-v="${m.id}" aria-label="${m.name}，${m.tag}，${m.short}">
 <span class="journeyScene" aria-hidden="true">${i?flag:duo}<i class="journeyArc"></i></span>
 <span class="gateLabel"><small>${icon(m.icon)}${m.tag}</small><b>${m.name}</b><span>${m.short}</span></span>
 <span class="journeyHint">${icon('right')}</span></button>`).join('');
}
// In a double-clicked HTML file the portrait variables can each contain a
// megabyte of text. Re-substituting them whenever the hall is mounted was
// stalling an entire frame. Resolve each shared poster once in the temporary
// CSSOM sheet. Never serialize these rules or rely on blob: in file viewers.
let hallPostersReady=false;
function reuseHallPosters(){
 if(hallPostersReady||hostedScenes||!preferDataURL)return;
 const sheet=document.getElementById('portraitStyles')?.sheet;
 if(!sheet)return;
 const large='@media(min-width:760px) and (min-height:540px) and (min-aspect-ratio:6/5)';
 for(const id of new Set(['sky',...Object.values(hallArt).flat()])){
  if(id===hallArt.pairs)continue;
  const url=artURLs.get(id);if(!url?.startsWith('data:image/webp;base64,'))continue;
  const sky=id==='sky';
  const selector=sky?'.starHall .scene .scenery,.starHall .journeyScene:before':'.starHall .portals .'+id;
  let rule=`${selector}{--${sky?'sky':'pic'}:none;background-image:url("${url}")!important}`;
  // Below the projector breakpoint the three portraits live on nested
  // spans with different crops. Leave their original inherited data intact.
  if(hallArt.multi.includes(id))rule=`${large}{${rule}}`;
  try{sheet.insertRule(rule,sheet.cssRules.length)}catch{/* Original variable still works. */}
 }
 hallPostersReady=true;
}
function hall(){
 stopGame();stopRolling();relayDraft=null;relayPicks.clear();soloName='';soloClass=null;duelPlayers=null;matchTeams=null;mode='classic';pair=null;locked=[false,false];
 installArtwork(Object.values(hallArt).flat());
 reuseHallPosters();
 if(!hostedScenes){
  warmArtwork(S.teams.flatMap((t,i)=>realmHeroes[heroOf(t,i).group??0].map(h=>h.id)));
  cinema.warm();
 }
 const hallModes=['solo','classic','random','rush','tug','multi','grid','chaos'].map(id=>{
  const card=modeInfo(id);
  if(duelKey(id)&&!lifeEnabled(id))return {...card,short:id==='classic'?`独立答题，${ruleName(perfectWinEnabled(id))}`:id==='rush'?'同一道题，先答对得分':card.short};
  return card;
 });
 if(!hostedScenes&&window.requestIdleCallback)setTimeout(()=>{
  if(screen==='modes'||screen==='home')requestIdleCallback(ringStage.warm);
 },620);
 setView('modes',`<div class="stage hall starHall">${hallHeader()}<div class="portals">${newJourneys()}${silkGate()}${hallModes.map((m,i)=>`<button class="portal ${m.id}" style="--n:${i}" data-do="mode" data-v="${m.id}" aria-label="${m.name}，${m.short}">${scene(m.id)}<span class="portalText"><small>${icon(m.icon)}${m.tag}</small><b>${m.name}</b><span>${m.short}</span></span><span class="portalArrow">${icon('right')}</span></button>`).join('')}</div>${dock(true)}</div>`);
}
act.hall=hall;
act.mode=id=>{
 if(screen!=='modes')return;
 if(!deck().id)return act.library();
 mode=modeInfo(id).id;playCue('mode',modes.findIndex(m=>m.id===mode));draftFirst=S.nextFirst===1?1:0;
 if(mode==='duo'||mode==='flags')return voyage.setup(mode);
 if(mode==='random')return drawRoom();home();
};
function scoreFor(hit){return hit%3===0?20:10}
function pullLimit(n){return Math.min(4,n+Math.floor(n/3))}
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function boardLine(cells){return lines.find(line=>cells[line[0]]!=null&&line.every(pos=>cells[pos]===cells[line[0]]))||null}
function objective(g){
 if(g.finish==='hp')return {max:g.hpMax,left:[lifeLeft(g,0),lifeLeft(g,1)]};
 if(g.mode==='bomb')return bombObjective(g);
 if(g.mode==='boss')return bossObjective(g);
 if(g.mode==='relay')return relayObjective(g);
 if(g.mode==='gomoku')return gomokuObjective(g);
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
 if(mode==='bomb')return `答对传递 · 答错留在原位 · 累计答对 ${questionCount()} 题完成传花`;
 if(mode==='boss')return `全班一队 · 共 ${questionCount()} 题 · 每题思考 8 秒后点名`;
 if(mode==='randomOne')return `独立答题 · 共 ${questionCount()} 题${questionCount()>=3?' · 答对 3 题放大招':''}`;
 if(mode==='pairs')return `左右各选一张 · ${pairTarget(seatCount(),questionCount())} · 消除 3 对放大招`;
 if(game?.series)return `${batches.title(game.series)} · 每人 ${game.goal} 题 · 统一比总分`;
 if(mode==='multi')return `${partyCount()} 人独立答题 · 每人 ${questionCount()} 题 · ${ruleName(perfectWinEnabled())}`;
 if(lifeEnabled())return (mode==='rush'?'同题抢答':mode==='solo'?'挑战守卫':'独立答题')+' · '+lifeHint;
 if(mode==='solo')return '你 vs 星核守卫 · 答对三题放大招 · 结算比总分';
 if(canRace(mode))return scoreHint(perfectWinEnabled());
 if(mode==='tug')return `领先 ${pullLimit(questionCount())} 格就赢 · 普通技能拉一格，大招拉两格`;
 if(mode==='relay')return personalRelay()?'点队员选英雄 · '+(relayLimit(relayTeams())>5?'每人 1 血':'每人 3 血'):'共用英雄 · 先比人数再比分';
 if(mode==='grid')return `轮流答题，答对落子，三格连线即胜 · ${sideLabel[draftFirst]}先答`;
 if(mode==='gomoku')return `轮流答题，9×9 五子连珠即胜（大招连落 2 子） · ${sideLabel[draftFirst]}先答`;
 if(mode==='chaos'){const cfg=getChaosCfg();return (cfg.opening?'开局选卡':'定时选卡')+(cfg.intervalSec?` · 每 ${cfg.intervalSec} 秒补给`:' · 仅限一次')}
 if(mode==='rush')return '同题各有一次机会，先答对的一方得分';
 return '左右独立答题 · 答对三题放大招，分高者胜';
}
function explain(){
 const list=['cover','modes'].includes(screen)?[silkMode,duoMode,flagsMode,...modes,relayMode,expeditionMode,gomokuMode,chaosMode,bombMode]:[activeMode()];
 panel(icon('help')+'课堂玩法',`<div class="prose guide"><h3>选好玩法，选择英雄</h3><p>双人对战时，左右两边各有三组英雄。点组名两边的箭头换组，点头像选人。点大图或技能名试放大招，也可以随机选人或上传图片。自由选将可选同一英雄。轮流选将由先手锁定后，另一方挑选不同的英雄。双方锁定后倒计时。多人 PK 中的同屏竞赛和知识消消乐可以改人数和姓名，点各自的立绘换英雄。全员锁定或老师点「开始对战」即可开局。</p>${list.map(m=>`<h3>${m.name}</h3><p>${m.rule}</p>`).join('')}<h3>血量对战</h3><p>经典对决、随机双人、单人对战和闪电抢答默认使用血量。${lifeHint}。每累计答对 3 题放一次大招，伤害不叠加。答错不扣自己的血，连对从头算。每局按实际题数定初始血量，8 题为 100 血。先把对方血量打到 0 就赢，题尽、到时或老师提前结算时比剩余血量，同血平局。分数另记在战报里。</p><h3>比总分与满分即胜</h3><p>想让全员做完，选「比总分」和「不限时」。每题只答一次，答错不得分。全员答完、时间到或老师提前结算时按总分排名，同分并列。全员零分时只留战报，不排名、不计入总榜。独立答题和多人消消乐中，未作答的选手不排名、不算输赢、不参加本局奖惩抽取。</p><p>经典对决、随机双人 PK 和同屏多人 PK 也可选「满分即胜」，第一位全部答对的选手立即获胜。先交卷有错题，其他人继续答。分批赛统一比总分。</p><h3>技能与能量</h3><p>全班远征按连对次数出招，答错会断连。星穹衣橱每题固定 10 分。英雄对战每答对一题加 10 分，每累计答对三题自动放大招，该题共 20 分。答错不扣分，保留能量。三子连线每次答对落一子，五子棋大招可连落两子。劲爆模式增加连击特效和战斗播报。关闭音效可保留画面特效，背景音乐独立控制。在「对局设置」可切换播报语言或只关播报。</p><h3>老师操作</h3><p>${desktopArena?'在大厅点「题库」或「班级」切换。导入、编辑、历史战报与导出课件请到「教师工作台」。':'点「题库」选学科、导入或编辑题目。每题都能单独修改或删除，批量删除时可以跨页勾选。'}选英雄时，点「个人对战」指定同学或随机抽人，成绩计入个人榜。点「团队对战」选两组，成绩计入团队榜。固定队与车轮战共用「管理分组」，普通团队赛只计团队榜，车轮战另给上场学生计个人分。「临时组队」可点名或随机平分，默认独立计入团队榜，取消勾选可只留战报。回大厅解散。「对局设置」可换人物画风或进入演武场。随机 PK 可指定两人，也可按轮次抽人。多人 PK 可直接触屏或用鼠标点选。双人模式红方按 A S D F，蓝方按 J K L 分号键，棋盘按数字 1–9 落子。空格暂停。知识消消乐和击鼓传花可以提前结算，其他模式还支持撤回或跳题。战报可重练错题和导出成绩。</p></div>`,btn('close','明白了','primary'));
}
