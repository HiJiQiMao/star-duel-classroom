function competitionClass(g,i){
 if(g.mode==='random'||g.mode==='randomOne')return S.roll?.classId;
 if(g.mode==='solo')return soloClass;
 if(g.mode==='boss')return g.boss.c?.byId?null:g.boss.c?.id;
 if(g.mode==='relay')return g.relay.teams[i].classId;
 if(supportsLineup(g.mode))return useIndividuals(g.mode)?duelPlayers[i].classId:teamForSide(i).classId;
 return sideData(i).classId;
}
function settle(){
 const g=game;if(!g||g.state==='done')return;g.state='done';
 if(g.bomb)g.duration=bombDuration(g);
 let report={deckId:deck().id,id:g.id,mode:g.mode,individual:useIndividuals(g.mode),temporary:!!matchTeams&&(supportsLineup(g.mode)||g.mode==='relay'),highlights:g.highlights,finish:g.finish,first:g.first,objective:objective(g),name:g.name,date:Date.now(),goal:g.goal,reason:g.reason,seconds:g.series||g.perfectWin||g.mode==='pairs'||g.mode==='bomb'?Math.round(g.duration/100)/10:Math.round(g.duration/1000),sides:g.sides.map((p,i)=>({name:matchLabel(i),classId:competitionClass(g,i),hero:sideData(i).hero,score:p.score,hits:p.hits,best:p.best,unclaimed:p.unclaimed,log:p.log}))};
 if(canRace(g.mode))report.perfectWin=g.perfectWin;
 if(g.boss?.raid.chapter&&report.objective.stars)raidSave(g.boss.c,g.boss.raid.chapter,report.objective.stars);
 if(g.series){report=batches.collect(g.series,report);if(!report)return}
 prepareStandings(report);
 if(report.temporary&&hasCompetitionActivity(report))report.tempSeries=tempSeries(matchTeams);
 if(report.temporary&&g.relay){
  g.relay.teams.forEach((t,i)=>finishRelayRotation(matchTeams[i],t.runners.filter(r=>r.played)));
 }
 stopGame();if(distinctPick()||g.mode==='grid'||g.mode==='gomoku')draftFirst=S.nextFirst;saveFinishedReport(report,g.bomb?.draw);
}
function saveFinishedReport(report,draw){
 rememberReportPictures(report);
 S.history.unshift(report);S.history.length=Math.min(S.history.length,30);recordLeaderboard(report);save();showResult(report,draw);
}
function resultPrizes(r,winner=outcome(r)){
 if(!hasCompetitionActivity(r))return '';
 if(winner===-1||r.sides.length>2)return btn('drawReward','本局抽奖');
 const reward=btn('drawReward','抽奖励','primary'),penalty=btn('drawPenalty','抽惩罚');
 if(winner==='all'||winner==='none')return winner==='all'?reward:penalty;
 if(r.mode==='solo')return winner===0?reward:penalty;
 if(r.sides.some(s=>s.inactive))return btn('drawReward','胜方抽奖励','primary');
 return btn('drawReward','胜方抽奖励','primary')+btn('drawPenalty','败方抽惩罚');
}
function showResult(r,draw){
 lastReport=r;act.lecture=()=>openLecture(r,dismiss);if(r.mode==='bomb')return bombResult(r,draw);if(r.mode==='boss')return bossResult(r);if(usesSeats(r.mode)&&r.sides.length>1)return partyResult(r);const winner=outcome(r),bad=reportIndex(r).wrong.length;
 const hp=r.finish==='hp'||r.objective?.relayRule==='hp';
 setView('result',`<div class="stage result${hp?' lifeResult':''}"><div class="topbar">${mast()}${ornament(r.mode==='randomOne'?'个人战报':'对战战报')}${toolsBar(false)}</div><div class="winnerLine">${laurel()}<h1>${esc(resultTitle(r))}</h1>${laurel()}</div><div class="subtitle">${modeInfo(r.mode).name} · ${resultDetail(r)}${(r.mode==='pairs'||r.perfectWin)&&r.first!=null?'':' · '+esc(r.reason)} · ${r.seconds} 秒</div>
 <div class="results${r.sides.length===1?' soloPairResult':''}">${r.sides.map((p,i)=>`<section class="c${i} ${winner===i||winner==='all'?'first':''}"><div class="avatar">${podium()}<span class="rig enter">${puppet(heroOf(p,i))}</span></div><div class="cardStats"><h3>${esc(p.name)}</h3><div class="points">${hp?`<strong>${r.objective.left[i]}</strong> 血`:`<strong>${p.score}</strong>分`}</div><div class="statLine"><b>${p.inactive?'未作答':r.mode==='pairs'?`消除 ${p.hits} 对 · 配错 ${attempts(p)-p.hits} 次`:`答对 ${p.hits} / ${attempts(p)}`}</b><b>最高 ${p.best} ${r.mode==='pairs'?'连消':'连对'}</b><b>${hp?p.score+' 分':Math.floor(p.hits/3)+' 次大招'}</b></div></div></section>`).join('')}</div>
 <div class="recap">${resultPrizes(r,winner)}${btn('leaderboard',icon('star')+'总榜')}${btn('review',icon('book')+'逐题回顾')}${lectureButton(r)}${bad?btn('retry',icon('bolt')+'错题重练 · '+bad):''}${btn('exportCSV',icon('download')+'导出成绩')}${r.mode==='randomOne'?btn('designate',icon('people')+'指定一人'):''}</div><div class="recap mainActions">${btn('hall',icon('home')+'模式大厅')}${btn('home',icon('hero')+'重新选英雄')}${r.mode==='randomOne'?btn('again','再练一次')+btn('nextPair',icon('people')+'再抽一人','primary'):r.mode==='random'?btn('again','原班再战')+btn('nextPair',icon('people')+'再抽两人','primary'):btn('again',icon('play')+'再来一局','primary')}</div></div>`);
 decorateResult(r,winner);
 const success=winner!==-1&&winner!=='none'&&!(r.mode==='solo'&&winner===1);
 play(success?'win':'draw');if(success&&!lowFX())victoryShower(56);
 if(!hasCompetitionActivity(r))return;
 if(winner===-1||winner==='none'||(r.mode==='solo'&&winner===1)){
  if(S.hype&&rally.lang()==='zh')rally.cue(winner===-1?'平局':'再接再厉',8);
 }else{
  const sweep=r.sides.length===2&&['hp','score'].includes(r.finish)&&r.sides[winner]?.score>0&&r.sides[1-winner]?.score===0;
  rally.call(sweep?11:12,winner==='all'?'挑战成功':r.mode==='solo'?'胜利':winner?'蓝方获胜':'红方获胜');
 }
}
act.again=()=>{if(screen!=='result')return;if(lastReport?.objective?.rotation)return classRotation.again(lastReport);if(lastReport?.objective?.batches)return batches.open(lastReport.objective.limit||4);begin()};
