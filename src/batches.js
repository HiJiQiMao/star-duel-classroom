// Allocate all seats and all questions once. Never leave a lone child in a final heat.
function batchSeats(total,limit=4,wholeClass=false){
 if(!Number.isInteger(total)||total<5||total>(wholeClass?200:12)||![3,4].includes(limit))return [];
 const count=Math.ceil(total/limit),base=Math.floor(total/count);
 let next=0;
 return Array.from({length:count},(_,i)=>Array.from({length:base+(i<total%count?1:0)},()=>next++));
}
function batchSummary(plan){return plan.map(seats=>seats.length).join(' + ')}
function batchReport(series){
 const rounds=series.completed,last=rounds[rounds.length-1];
 if(!last)return null;
 const batches=rounds.map(r=>({size:r.sides.length,seconds:r.seconds,reason:r.reason}));
 const sides=rounds.flatMap((r,i)=>r.sides.map(side=>({...side,batch:i+1})));
 return {...last,id:rounds[0].id,first:null,finish:'score',perfectWin:false,highlights:undefined,
  objective:{batches,planned:series.hands.length,limit:series.limit||4,...(series.roster?{rotation:{id:series.roster.id,label:series.roster.label,shared:series.roster.shared}}:{})},sides,
  reason:rounds.length<series.plan.length?'提前结束分批赛':'分批完成',
  seconds:Math.round(batches.reduce((t,r)=>t+r.seconds,0)*10)/10};
}
// The in-progress series lives on the active lobby or game only. It never changes
// the teacher's saved timer, preferred scoring rule, class, or selected party size.
const batches=(()=>{
 function waiting(){return $('.batchLobby')?.batchPlan}
 function unfinished(){
  const series=game?.series||waiting();
  return !!series&&(series.completed.length>0||game?.sides.some(p=>p.log.length>0));
 }
 function current(series){
  const indices=series.plan[series.completed.length];
  return series.roster?idxList(indices.length):indices;
 }
 function questions(series){return series.plan[series.completed.length].map(i=>series.hands[i])}
 function title(series){return `第 ${series.completed.length+1} / ${series.plan.length} 批`}
 function unique(n,edit=-1,value=''){
  const keys=new Set();
  for(let i=0;i<n;i++){
   const p=party[i],name=(edit===i?value:p.name)||`${i+1} 号选手`;
   const key=JSON.stringify([edit===i&&p.name!==value?'':p.classId||'',name]);
   if(keys.has(key))return false;
   keys.add(key);
  }
  return true;
 }
 function open(limit=4){
  if(mode!=='multi'||game||waiting())return;
  const total=partyCount(),goal=questionCount(),plan=batchSeats(total,limit);
  if(!goal||!plan.length)return;
  if(!unique(total)){
   if(screen!=='party')home();
   return say('有选手重名，请用姓名加学号区分');
  }
  const hands=drawQuestions(deck(),goal,'multi',total);
  stage({plan,limit,goal,hands,completed:[],timer:S.rules.timer});
 }
 function stage(series){
  stopGame();stopRolling();
  if(series.roster)classRotation.prepare(series);
  const seats=current(series),last=series.completed[series.completed.length-1];
  const next=series.plan[series.completed.length+1];
  seats.forEach(i=>{const p=(series.lineup||party)[i];p.locked=p.open=false;p.page=heroOf(p,i).group??0;p.preview=-Infinity});
  const time=series.timer?`每批 ${series.timer} 秒`:'不限时';
  const changes=!last&&!series.roster&&batchSeats(series.hands.length,3).length!==batchSeats(series.hands.length,4).length;
  const titleNote=series.roster?`${esc(series.roster.label)} · ${series.hands.length} 人`:`${series.hands.length} 人 · ${batchSummary(series.plan)}`;
  const nextNames=series.roster&&next?next.map(i=>esc(series.roster.names[i])).join('、'):'';
  const nextLine=nextNames?`<span class="batchNext classNext">下批准备　${nextNames}</span>`:
   !last&&next?`<span class="batchNext">下一批 ${next[0]+1}P 至 ${next[next.length-1]+1}P</span>`:'';
  const footer=last?`<span class="batchPast"><b>上批成绩</b>${last.sides.map(s=>`<span>${esc(s.name)} <strong>${s.score}</strong></span>`).join('')}</span>`:
   series.roster?btn('adjustRotation',icon('swap')+'调整轮换','sm'):
   changes?btn('changeBatches',icon('swap')+`每批最多 ${series.limit===3?4:3} 人`,'sm'):'';
  setView('party',`<div class="stage partyLobby batchLobby">
   <header class="topbar">${backBtn('leaveBatches',series.roster?'退出轮换':last?'退出分批':'调整人数')}${ornament(series.roster?'全班轮换':'分批上场')}${toolsBar(false)}</header>
   <div class="partyBar"><div class="partyControls"><b class="batchTitle">${title(series)} · ${seats.length} 人</b>${btn('partyStart',icon('play')+'本批开始','primary')}</div>
    <div class="partyNotes"><b>${titleNote}</b><i></i><span>每人 ${series.goal} 题 · ${time} · 统一比总分</span></div></div>
   <div class="partyGrid">${seats.map(i=>`<section class="partySlot c${i}" id="seat${i}">${partyTile(i,series.lineup?.[i])}</section>`).join('')}</div>
   <div class="batchFooter">${footer}${btn('batchNames',icon('people')+'上场顺序','sm')}
    ${last?btn('finishBatches','只结算已上场','sm'):''}
    ${nextLine}</div></div>`);
  $('.batchLobby').batchPlan=series;positionParty();
 }
 function collect(series,round){
  series.completed.push(round);
  if(series.completed.length===series.plan.length)return batchReport(series);
  stage(series);play('join');
 }
 act.partyBatches=()=>{if(screen==='party')open()};
 act.changeBatches=()=>{
  const series=waiting();if(!series||series.roster||series.completed.length)return;
  series.limit=series.limit===3?4:3;series.plan=batchSeats(series.hands.length,series.limit);stage(series);
 };
 act.batchNames=()=>{
  const series=waiting();if(!series)return;
  const lines=series.plan.map((seats,j)=>{
   const now=j===series.completed.length,done=series.completed[j];
   return `<section class="batchSet ${now?'active':''}"><b>第 ${j+1} 批 · ${done?'已完成':now?'请上场':'候场'}</b><div>${seats.map((i,k)=>`<span class="c${series.roster?k:i}"><em>${(series.roster?k:i)+1}P</em>${esc(series.roster?series.roster.names[i]:matchLabel(i))}${done?` <strong>${done.sides[k].score} 分</strong>`:''}</span>`).join('')}</div></section>`;
  }).join('');
  panel(icon('people')+'上场顺序',`<div class="batchSets">${lines}</div><p class="note">按以上顺序上场。每人题数相同，换人时停表。所有批次结束后按总分统一排名，同分并列。需要中途下课时，换批后可点「只结算已上场」保存战报。</p>`,btn('close','返回选人','primary'));
  if(series.roster)modal.querySelector('.batchSet.active')?.scrollIntoView({block:'center'});
 };
 act.finishBatches=()=>{
  const series=waiting();if(!series?.completed.length)return;
  const report=batchReport(series);
  confirmBox('只结算已上场的同学',`<p>已上场 ${report.sides.length} 人。未上场的 ${series.hands.length-report.sides.length} 人不计分、不排名。</p>`,'结算成绩',()=>{
   if(waiting()!==series)return;
   prepareStandings(report);saveFinishedReport(report);
  });
 };
 act.adjustRotation=()=>{
  const series=waiting();
  if(series?.roster&&!series.completed.length)classRotation.adjust(series);
 };
 act.leaveBatches=()=>{
  const series=waiting();if(!series)return;
  if(!series.completed.length)return home();
  confirmBox('退出分批赛','<p>之前各批的成绩也会放弃。想保留成绩，请返回点「只结算已上场」。</p>','放弃整场',home,dismiss,'bad','返回');
 };
 return {open,waiting,current,questions,collect,title,stage,unique,unfinished};
})();
