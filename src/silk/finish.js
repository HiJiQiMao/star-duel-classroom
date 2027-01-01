// Keep a single settlement path for automatic play, the deadline, a teacher
// ending early and the last student's confirmation. The classroom history
// never stores a fitting-room look or a guest's score.
function endPlay(g,reason){
 if(g!==match||g.phase!=='play')return;
 const elapsed=Math.min(currentTime(g,performance.now()),g.limit);
 clearTimeout(g.timer);g.timer=0;stopVoice();rally.stop();dismiss();
 for(const p of g.sides)p.pad=null;
 g.report=buildReport(g,reason,elapsed);
 if(!g.report.temporary)g.report.classLabel=desk.roster.label;
 const active=prepareLooks(g,g.report);
 if(!active.length)return settle(g);
 g.phase='diy';g.paused=false;g.elapsed=0;g.limit=g.r.diy*1000;
 const nav=action('Pause',icon('pause'),'','silkTool','aria-label="暂停搭配"')+action('Skip','全部完成','','silkTool silkSkip');
 const title=`<header class="silkTop silkGameTop"><div>${silkSymbol()}<b>自由搭配</b><small>到时自动完成</small></div>
  <strong id="silkClock" role="timer" aria-label="搭配剩余时间"></strong><div>${nav}</div></header>`;
 const slots=active.map(i=>{
  const p=g.sides[i];
  return `<section class="silkFitting tone${i}" data-wish="${safeWish(p.wish)}" id="silkFitting${i}">
   <header class="silkStatus"><span>${i+1}P</span>${studentLabel(p.classId?p.name:PEOPLE[p.base.person].name)}<strong>${p.score} 分</strong></header>
   <div class="silkStand">${avatar('fit-'+i,p.look,p.name)}</div>
   <div class="silkTray"><div class="silkRackHead">
    ${action('Slide',icon('right'),i+':-1','silkPageButton','hidden aria-label="上一组单品"')}<p role="status"></p>
    ${action('Slide',icon('right'),i+':1','silkPageButton','hidden aria-label="下一组单品"')}</div>
    <div class="silkCards">${p.prizes.map((card,j)=>{
    const item=catalog(card.k,p.look).find(x=>x.id===card.id);
    return action('Wear',itemIcon(item,card.k)+`<span>${esc(card.name)}</span><small>${labelFor(card.k,p.look)}</small>`,i+':'+j,'silkPiece');
   }).join('')}</div>${action('Done',icon('check')+'搭配完成',i,'silkPrimary')}</div></section>`;
 });
 screenFrame('Play',title+`<div class="silkFittings" data-count="${active.length}" style="--players:${active.length}">${slots.join('')}</div>`,g.scenes.diy,'silkDIY');
 fitCards();
 fillIcons($('.silkFittings'));
 for(const i of active)displayChoices(g.sides[i]);
 g.since=performance.now();schedule(g);
}
// A four-player projector often has space for exactly three cards. Only
// show paging controls when a tray actually overflows. Each scroll position
// belongs to one pupil, also after a window resize or entering fullscreen.
function showRackHint(text,full,compact,tiny){
 const room=+text.dataset.room;
 text.title=full;text.setAttribute('aria-label',full);
 text.textContent=room>=full.length?full:room>=compact.length?compact:tiny;
}
function fitCards(){
 const group=$('.silkFittings');if(!group)return;
 const trays=$$('.silkCards').map(row=>{
  const css=getComputedStyle(row),gap=parseFloat(css.columnGap)||0;
  const outer=row.clientWidth,width=outer-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
  const min=Math.max(64,parseFloat(css.fontSize)*4.35);
  const count=row.children.length,n=Math.max(1,Math.min(count,Math.floor((width+gap)/(min+gap))));
  const step=(width+gap)/n,at=clamp(+row.dataset.anchor||0,0,count-n);
  return {row,outer,width,count,gap,n,at,step};
 });
 group.style.removeProperty('--rack-height');
 group.classList.toggle('silkPaged',trays.some(t=>t.count>t.n));
 for(const {row,outer,width,count,gap,n,step} of trays){
  if(width<=0)continue;
  row.dataset.step=step;row.dataset.number=n;
  row.style.setProperty('--piece-size',(step-gap)+'px');
  const title=row.previousElementSibling,[prev,text,next]=title.children;
  const overflow=n<count;prev.hidden=next.hidden=!overflow;
  title.classList.toggle('hasPages',overflow);
  let last=-1;
  const sync=()=>{
   if(row.clientWidth!==outer)return;
   const first=clamp(Math.round(row.scrollLeft/step),0,count-n);
   if(first===last)return;
   last=first;
   const anchor=Number(row.dataset.anchor);
   if(!Number.isInteger(anchor)||anchor<first||anchor>=first+n)row.dataset.anchor=first;
   prev.disabled=first===0;next.disabled=first+n>=count;
   if(overflow){
    const current=n===1?first+1:`${first+1}–${first+n}`;
    const label=current+' / '+count;
    text.title=label;text.setAttribute('aria-label',label);
    text.textContent=+text.dataset.room>=7?label:current+'/'+count;
   }else showRackHint(text,'点单品试穿，再点一次取下','点选试穿，再点取下','点选或取下');
  };
  row.onscroll=sync;
 }
 // One layout pass for the whole group. Long names and paginated rows
 // should not move the podium for just one of the four pupils.
 const height=Math.max(0,...trays.map(({row})=>{
  const text=row.previousElementSibling.querySelector('p');
  text.dataset.room=Math.floor(text.clientWidth/(parseFloat(getComputedStyle(text).fontSize)*1.03));
  return row.parentElement.offsetHeight;
 }));
 group.style.setProperty('--rack-height',height+'px');
 for(const {row,at,step} of trays)if(row.onscroll){row.scrollLeft=at*step;row.onscroll()}
}
act.silkSlide=(raw,button)=>{
 const [i,d]=raw.split(':'),p=fittingSeat(i,button);if(!p)return;
 const row=$('#silkFitting'+p.i+' .silkCards');
 const n=+row.dataset.number,step=+row.dataset.step;
 const first=clamp(Math.round(row.scrollLeft/step)+Number(d)*n,0,row.children.length-n);
 row.scrollLeft=step*first;
};
function displayChoices(p,hint=''){
 const slot=$('#silkFitting'+p.i),tray=slot.querySelector('.silkTray');
 if(p.confirmed){
  tray.innerHTML=`<div class="silkReady">${icon('check')}<strong>已完成</strong><span>等其他同学搭配好</span></div>`;return;
 }
 if(hint)showRackHint(tray.querySelector('p'),hint.full,hint.brief,hint.tiny);
 tray.querySelectorAll('.silkPiece').forEach((node,j)=>{
  const card=p.prizes[j];node.setAttribute('aria-pressed',String(p.choices.get(card.k)===card));
 });
 renderModel($('#silk-fit-'+p.i),p.look,!!hint);
}
function fittingSeat(i,button){
 const g=match,p=g?.sides[i];
 if(!p?.diy||p.confirmed||g.phase!=='diy'||g.paused||document.hidden||modal.open)return;
 if(button&&!$('#silkFitting'+p.i)?.contains(button))return;
 if(currentTime(g,performance.now())>=g.limit){endDiy(g);return}
 return p;
}
act.silkWear=(raw,button)=>{
 const [i,j]=raw.split(':'),p=fittingSeat(i,button),card=p?.prizes[j];if(!card)return;
 if(button)button.parentElement.dataset.anchor=j;
 const hint=prizeChoice(p,card);
 displayChoices(p,hint);play('tap');
};
act.silkDone=(i,button)=>{
 const p=fittingSeat(i,button);if(!p)return;
 p.confirmed=true;
 if(match.sides.every(s=>s.confirmed))endDiy(match);else displayChoices(p);
};
act.silkSkip=()=>{if(match?.phase==='diy')endDiy(match)};
function endDiy(g){if(g===match&&g.phase==='diy')settle(g)}
function storeResult(g){
 const r=g.report,played=g.sides.filter(s=>attempts(s));
 if(!played.length)return '本局无人作答，未记录成绩';
 if(r.temporary)return '临时席位 · 不记入个人衣橱和总榜';
 if(!sameList(activeRoster())||!pictureStore.isCurrent())return '名单或本机资料已变化，本局未保存，请导出成绩';
 const updates=played.map(s=>[s.name,afterMatch(s)]);
 if(!writeClass(desk.book,updates))return '衣橱有其他修改或空间不足，本局未保存，请导出成绩';
 desk.selected.clear();g.stored=true;
 rememberReportPictures(r,g.bank);
 S.history.unshift(r);if(S.history.length>30)S.history.length=30;
 recordLeaderboard(r);
 if(!save(true))return '衣橱已保存，战报未写入，请导出本局成绩';
 const added=played.some(p=>p.prizes.some(newPiece));
 return esc(desk.roster.label)+' · '+(added?'新单品已入库，':'')+'成绩已记录';
}
function settle(g){
 if(g!==match||g.phase==='result')return;
 g.phase='result';stopMatch();dismiss();
 const r=g.report,status=storeResult(g),ranks=rankings(r),leaders=ranks.filter(x=>x.rank===1);
 lastReport=r;act.lecture=()=>openLecture(r,dismiss);
 const winner=leaders.length===1?leaders[0].i:-1;
 finishState={report:r,winner,scene:g.scenes.result,looks:g.sides.map(p=>({...p.look}))};
 const cards=g.sides.map(p=>{
  const count=attempts(p),rank=ranks.find(x=>x.i===p.i).rank;
  const place=g.sides.length===1?(p.prizes.length?`我的战利品 · ${p.prizes.length} 件`:'本局成绩'):rank?(rank===1&&leaders.length>1?'并列第一':'第 '+rank+' 名'):count?'已完成':'未作答';
  const fresh=p.prizes.filter(newPiece).length;
  const items=!g.stored?'试穿 '+p.prizes.length+' 件单品':fresh?'新入库 '+fresh+' 件单品':'已拥有这些单品';
  const gained=p.unlocks?.length||0,roles=castFor(p.record);
  const news=g.stored&&gained?(gained>2?`解锁 ${gained} 位新角色`:'新角色 · '+p.unlocks.map(i=>PEOPLE[i].name).join('、')):
   g.stored&&fresh&&roles.length<PEOPLE.length?nextRoleHint(roles,p.look.person,p.record.items.length+fresh):p.prizes.length?items:count?'最高 '+p.best+' 连对':'本局不计分';
  return `<section class="silkResultSeat tone${p.i}${rank===1?' silkWinner':''}" data-wish="${safeWish(p.wish)}">
   <h2>${rank===1?silkSymbol('shine'):''}${place}</h2>
   <div class="silkStand">${avatar('out-'+p.i,p.look,p.name)}</div>
   <div class="silkStat"><div>${studentLabel(p.name)}<strong>${p.score} 分</strong></div>
    ${g.sides.length===1&&p.prizes.length?`<div class="silkLoot" role="list" tabindex="0" aria-label="本局单品">${p.prizes.map(card=>{
      const c=g.stored&&card.collect||card;
      return `<span role="listitem">${itemIcon(selected(c.k,{person:c.person??p.look.person,[c.k]:c.id}),c.k)}${esc(c.name)}</span>`;
     }).join('')}</div>`:''}
    <p>${count?'答对 '+p.hits+' / '+count+' 题':'未作答'}${p.shows?' · '+showName(p)+' '+p.shows+' 次':''}</p><small>${esc(news)}</small></div>
   </section>`;
 }).join('');
 const again=action('Again',icon('play')+'再来一局','','silkPrimary');
 const change=action('Setup',icon('people')+'重新选人','','silkSoft');
 const draw=!r.temporary||g.sides.length===1&&presentNames(desk.roster).length?action('Next',icon('swap')+(g.sides.length===1?r.temporary?'随机抽人':'再抽一人':'随机换人'),'','silkSoft'):'';
 const defend=g.sides.length>1&&winner!==-1&&!r.temporary&&presentNames(desk.roster).length>g.sides.length?action('Defend','胜者守擂','','silkSoft'):'';
 const more=(r.temporary?'':action('Archive',icon('trophy')+'班级衣橱','','silkLink'))+action('Review',icon('book')+'逐题回顾','','silkLink')+(reportIndex(r).studentErrors?action('Teach','错题讲评','','silkLink'):'')+action('CSV',icon('download')+'导出成绩','','silkLink');
 const photograph=action('Photo',silkSymbol('camera')+'<span>'+(g.sides.length===1?'拍照':'合影')+'</span>','','silkTool silkTakePhoto','aria-label="拍照留念"');
 const heading=topLine(['Hall','模式大厅'],noScore(r)?'本局小结':leaders.length>1?'并列第一':'造型展示',photograph);
 screenFrame('Result',heading+`<div class="silkEndStage"><div class="silkWinners" data-count="${g.sides.length}" style="--players:${g.sides.length}">${cards}</div>
  <footer><div class="silkRecap"><span role="status">${status}</span><div>${more}</div></div><div class="silkContinue">${change}${draw}${defend}${again}</div></footer></div>`,g.scenes.result);
 if(g.sides.length===1)fillIcons($('.silkWinners'));
 for(const p of g.sides)renderModel($('#silk-out-'+p.i),p.look);
 play(winner===-1?'draw':'win');if(winner!==-1)rally.studio('bravo');
}
act.silkReview=()=>{if(finishState)review(false)};
act.silkTeach=()=>{if(finishState)openLecture(finishState.report,dismiss)};
act.silkCSV=()=>{if(finishState)act.exportCSV()};
act.silkAgain=()=>{
 if(screen!=='silkResult'||!finishState)return;
 if(!finishState.report.temporary&&!sameList(activeRoster()))return staleDesk();
 showSetup();launchMatch();
};
function rotateSilk(defend){
 if(screen!=='silkResult'||!finishState)return;
 if(!sameList(activeRoster()))return staleDesk();
 const c=desk.roster,n=currentKind().count,i=finishState.winner;
 let names;
 if(defend&&i!==-1){
  const champion=desk.names[i];names=randomNames(c,n,[champion]);
  names.splice(i,0,names.shift());
 }else names=randomNames(c,n);
 if(!useNames(c,names))return staleDesk();
 showSetup();if(n===1)launchMatch();
}
act.silkNext=()=>rotateSilk(false);
act.silkDefend=()=>rotateSilk(true);
