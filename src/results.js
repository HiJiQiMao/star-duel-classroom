function settle(){
 const g=game;if(!g||g.state==='done')return;g.state='done';
 const report={deckId:deck().id,id:g.id,mode:g.mode,highlights:g.highlights,finish:g.finish,first:g.first,objective:objective(g),name:g.name,date:Date.now(),goal:g.goal,reason:g.reason,seconds:g.finish==='first'||g.mode==='pairs'?Math.round(g.duration/100)/10:Math.round(g.duration/1000),sides:g.sides.map((p,i)=>({name:matchLabel(i),hero:sideData(i).hero,score:p.score,hits:p.hits,best:p.best,unclaimed:p.unclaimed,log:p.log}))};
 stopGame();if(distinctPick()||g.mode==='grid')draftFirst=S.nextFirst;S.history.unshift(report);S.history.length=Math.min(S.history.length,30);save();showResult(report);
}
function showResult(r){
 lastReport=r;act.lecture=()=>openLecture(r,dismiss);if(r.mode==='boss')return bossResult(r);if(usesSeats(r.mode)&&r.sides.length>1)return partyResult(r);const winner=outcome(r),bad=reportIndex(r).wrong.length;
 setView('result',`<div class="stage result"><div class="topbar">${mast()}${ornament(r.mode==='randomOne'?'个人战报':'对战战报')}${toolsBar(false)}</div><div class="winnerLine">${laurel()}<h1>${esc(resultTitle(r))}</h1>${laurel()}</div><div class="subtitle">${modeInfo(r.mode).name} · ${resultDetail(r)}${r.mode==='pairs'&&r.first!=null?'':' · '+esc(r.reason)} · ${r.seconds} 秒</div>
 <div class="results${r.sides.length===1?' soloPairResult':''}">${r.sides.map((p,i)=>`<section class="c${i} ${winner===i||winner==='all'?'first':''}"><div class="avatar">${podium()}<span class="rig enter">${puppet(heroOf(p,i))}</span></div><div class="cardStats"><h3>${esc(p.name)}</h3><div class="points"><strong>${p.score}</strong>分</div><div class="statLine"><b>${r.mode==='pairs'?`消除 ${p.hits} 对 · 配错 ${attempts(p)-p.hits} 次`:`答对 ${p.hits} / ${attempts(p)}`}</b><b>最高 ${p.best} ${r.mode==='pairs'?'连消':'连对'}</b><b>${Math.floor(p.hits/3)} 次大招</b></div></div></section>`).join('')}</div>
 <div class="recap">${btn('review',icon('book')+'逐题回顾')}${lectureButton(r)}${bad?btn('retry',icon('bolt')+'错题重练 · '+bad):''}${btn('exportCSV',icon('download')+'导出成绩')}${r.mode==='randomOne'?btn('designate',icon('people')+'指定一人'):''}</div><div class="recap mainActions">${btn('hall',icon('home')+'模式大厅')}${btn('home',icon('hero')+'重新选英雄')}${r.mode==='randomOne'?btn('again','再练一次')+btn('nextPair',icon('people')+'再抽一人','primary'):r.mode==='random'?btn('again','原班再战')+btn('nextPair',icon('people')+'再抽两人','primary'):btn('again',icon('play')+'再来一局','primary')}</div></div>`);
 decorateResult(r,winner);
 play(winner===-1||winner==='none'?'draw':'win');if(winner!=='none'&&!lowFX())victoryShower(56);if(winner!==-1&&winner!=='none'){
  const sweep=r.sides.length===2&&r.finish==='score'&&r.sides[winner]?.score>0&&r.sides[1-winner]?.score===0;
  rally.call(sweep?11:12);
 }
}
act.again=()=>begin();
