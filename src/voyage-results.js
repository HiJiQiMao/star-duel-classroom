// Two collaborators share one destination. The group game instead ranks the flags
// on the board. Neither result awards personal points in the ordinary leaderboard.
const voyageResults=(()=>{
 const art=voyageArt;
 function crew(r){
  const o=r.objective,route=voyageRules.routes[o.route],heroes=r.sides.map(heroOf);
  const linked=chronicle.linked(...heroes),pair=linked?chronicle.get(heroes[0]):null;
  const crew=r.sides.map((p,i)=>{
   const h=heroes[i],k=spellOf(h),scene=chronicle.get(h),n=attempts(p);
   return `<article class="vMate" style="--light:${k.light};--tint:${k.color}">
    <div class="vMateFace">${portrait(h)}</div>
    <div><b>${esc(p.name)}</b><small>${chronicle.emblem(h)}${esc(h.name)}</small></div>
    <span>${n?`首次答对 <strong>${p.hits} / ${n}</strong>`:'未交卷'}</span>
    ${!linked?`<p>${esc(scene?.reply||'我们是搭档！')}</p>`:''}</article>`;
  }).join('');
  const progress=art.voyagePath(o.stars/(o.need||1));
  const message=o.won?`成功抵达${route.place}`:duoMissing(o)?'最后一轮有搭档未交卷':!o.done?'本次航程提前结束':`还差 ${o.need-o.stars} 星到达${route.place}`;
  return `<div class="vArrival vSky${o.route}">
   <section class="vPostcard">${art.orbit()}${art.globe(o.route)}<div class="vDestination"><small>${route.name} · ${route.level}</small><h2>${message}</h2></div>
    <div class="vCollected">${icon('star')}<strong>${o.stars}</strong><b>/ ${o.need} 星</b></div>${progress}
    <div class="vMilestones"><span>合击 <b>${o.sync}</b> 次</span><span>援助成功 <b>${o.saved}</b> 次</span></div>
   </section>
   <section class="vCrewSummary"><div class="vCrewRows">${crew}</div>
    ${linked?`<article class="vFinalStory"><h3>${icon('book')} 搭档故事 · ${esc(pair.title)}</h3><p>${esc(pair.story)}</p></article>`:''}
    <p class="vTeamNote">${o.played} 轮有效${o.skipped?' · 跳过 '+o.skipped+' 轮':''} · 首次答对 ${o.hits} 星，合击 ${o.sync} 星，援助 ${o.saved} 星</p>
   </section></div>`;
 }
 function fleet(r){
  const o=r.objective,order=o.order,leaders=order.filter(t=>t.rank===1);
  const summary=leaders.length===1?leaders[0].name:leaders.length?`${leaders.length} 组并列第一`:'本局未排名';
  const ranked=order.map(t=>`<div role="row" class="vStanding${t.rank===1?' topShip':''}">
   <em role="cell">${t.rank??'–'}</em><b role="cell">${esc(t.name)}</b><span role="cell">${t.answered?t.hits+' / '+t.answered:'未参与'}</span><span role="cell">${t.used?'已用':'–'}</span><strong role="cell">${t.flags}</strong></div>`).join('');
  return `<div class="vRegatta"><section class="vChampion">
    <div class="vFlagAward">${art.pennant()}<i></i></div>
    <div><small>${leaders.length===1?'夺旗冠军':leaders.length?'共同领先':'还没有小组得旗'}</small><h2>${esc(summary)}</h2><p>${leaders.length?`<b>${leaders[0].flags}</b> 面旗`:''}</p></div>
    <div class="vGroupNote"><span>共 ${order.length} 组 · ${o.played} 题有效</span><span>各组累计答对 ${o.hits} / ${o.attempts} 次</span>${o.skipped?`<span>已跳过 ${o.skipped} 题</span>`:''}</div>
   </section>
   <section class="vStandings" role="table" aria-label="夺旗排名" tabindex="0">
    <div class="vStanding vScoreHead" role="row">${['名次','小组','答对 / 参与','扬帆','旗数'].map(h=>`<span role="columnheader">${h}</span>`).join('')}</div>${ranked}
   </section></div>`;
 }
 function show(r){
  const together=r.mode==='duo',o=r.objective,bad=reportIndex(r).wrong.length;
  const success=together?o.won:!!o.order[0]?.rank;
  const title=together?o.won?'双星同行 · 通关':'双星同行 · 航程小结':'星海夺旗 · 课堂战报';
  act.lecture=()=>openLecture(r,dismiss);
  const practice=bad?btn('retry',icon('bolt')+`一起重练 · ${bad}`):'';
  setView('result',`<main class="stage vResult ${together?'vDuoReport':'vFlagReport'}">
    <header class="topbar">${backBtn()}${ornament(title)}${toolsBar(false)}</header>
    <div class="vReportCaption"><b>${esc(r.name)}</b><span>${esc(r.reason)} · 作答用时 ${r.seconds} 秒</span></div>
    ${together?crew(r):fleet(r)}
    <footer class="vReportFoot"><div>${btn('review',icon('book')+'逐题回顾')}${lectureButton(r)}${practice}${btn('exportCSV',icon('download')+'导出成绩')}</div>
    <div>${btn('vAdjust',icon('gear')+'调整设置')}${btn('vAgain',icon('play')+'再来一局','primary')}</div></footer>
   </main>`);
  play(success?'win':'draw');if(success&&!lowFX())victoryShower(38);
 }
 return {show};
})();
