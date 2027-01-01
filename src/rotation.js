// A class may be much larger than the whiteboard. Keep each pupil's question
// index separate from their physical place (1P through 4P) in this heat.
function planRotation(total,limit,bankSize,wanted){
 const plan=batchSeats(total,limit,true);
 if(!plan.length||!Number.isInteger(bankSize)||bankSize<0||!validGoal(wanted))return null;
 const largest=plan[0].length;
 const capacity=Math.min(maxGoal,Math.floor(bankSize/largest));
 const goal=Math.min(wanted,capacity);
 return {plan,capacity,goal,shared:total*goal>bankSize,uniqueLimit:Math.min(maxGoal,Math.floor(bankSize/total))};
}
const classRotation=(()=>{
 function offer(c,back=dismiss,leave=()=>{},previous){
  if(!c||game||mode!=='multi')return;
  const eligible=presentNames(c),bank=S.rules.chemScope?chemistry.filtered(deck(),S.rules):deck(),old=previous?.roster;
  const bench=new Set(old?.bench||[]);
  let names=old?.order?.slice()||eligible.slice();
  let limit=previous?.limit||(partyCount()===3?3:4),random=old?.random||false;
  if(eligible.length<5)return say('全班轮换至少需要 5 人。人数较少时请直接按顺序入座。');
  const choice=(id,text)=>btn('rotateOption',text,'sm',id,'aria-pressed="false"');
  const time=S.rules.timer?`每批 ${S.rules.timer} 秒`:'每批不限时';
  panel(icon('people')+'全班轮换',`<section class="rotationPlan">
   <header><b>${esc(c.label)}</b><span>${eligible.length} 人在场${eligible.length<c.people.length?` · 已排除 ${c.people.length-eligible.length} 人`:''}</span><span>${time}</span></header>
   <div class="rotateOptions">
    <div><strong>每批最多</strong><div>${choice('3','3 人')}${choice('4','4 人')}</div></div>
    <div><strong>上场顺序</strong><div>${choice('inOrder','按名单')}${choice('shuffle','随机排')}</div></div>
    <label>每人题数<input id="rotateGoal" inputmode="numeric" autocomplete="off" aria-label="轮换每人题数" value="${previous?.goal||requestedGoal(S.rules,'multi')}"></label>
   </div>
   <div class="rotateStatus"><strong id="rotationCount" role="status"></strong><span id="rotationHint"></span></div>
   <div class="rotatePreview"><strong>上场预览</strong><span>点姓名可临时休息，再点恢复</span>${btn('rotateOption','全部恢复','sm subtle','reset','hidden')}</div>
   <div class="rotationGrid"></div><p class="note">${esc(bank.name)} · ${bank.list.length} 题。换人时停表，全班比总分，同分并列。名单和点名进度保持原样。</p>
  </section>`,btn('close','返回','subtle')+'<i class="fill"></i>'+btn('rotateOption',icon('play')+'第一批选英雄','primary','start'),{size:'wide rotationSheet',close:back});
  const box=$('.rotationPlan'),grid=box.querySelector('.rotationGrid'),input=$('#rotateGoal');
  const action=v=>modal.querySelector(`[data-do="rotateOption"][data-v="${v}"]`);
  const playingNames=()=>names.filter(name=>!bench.has(name));
  const measure=()=>planRotation(names.length-bench.size,limit,bank.list.length,parseGoal(input.value,'multi'));
  function update(){
   const total=names.length-bench.size,info=measure();
   const title=$('#rotationCount'),hint=$('#rotationHint');
   action('start').disabled=!info?.goal;
   title.textContent=info?.goal?`${total} 人 · ${info.plan.length} 批 · 每人 ${info.goal} 题`:`${total} 人参加`;
   const more=info&&info.goal<parseGoal(input.value,'multi')?`按现有题量每人最多 ${info.goal} 题。`:'';
   hint.textContent=total<5?'至少要有 5 名同学参加。':!info?`请输入 1 至 ${maxGoal} 的整数。`:!info.goal?
    `每批需要至少 ${info.plan[0].length} 道题，请调整人数或更换题库。`:
    more+(info.shared?'同批题目不重复，换批会重新抽题。'+(info.uniqueLimit?`每人选 ${info.uniqueLimit} 题以内可全场不重复。`:''):'全场题目不重复。');
   hint.classList.toggle('caution',!info?.goal||info.shared||!!more);
  }
  function list(){
   const active=playingNames(),plan=batchSeats(active.length,limit,true);
   const positions=new Map(names.map((name,i)=>[name,i]));
   const pupil=(n,off=false)=>btn('rotateOption',esc(n),'sm',`person-${positions.get(n)}`,`aria-pressed="${!off}"`);
   const row=(label,students,rest=false)=>`<div class="rotateSet${rest?' rotateBench':''}"><b>${label}</b><div>${students.map(n=>pupil(n,rest)).join('')}</div></div>`;
   const top=grid.scrollTop;
   grid.innerHTML=(plan.length?plan.map((seats,j)=>row(`第 ${j+1} 批`,seats.map(i=>active[i]))).join(''):row('参加',active))+
    (bench.size?row('休息',names.filter(n=>bench.has(n)),true):'');
   grid.scrollTop=top;
   for(const v of ['3','4','inOrder','shuffle'])action(v).setAttribute('aria-pressed',String(v===String(limit)||v===(random?'shuffle':'inOrder')));
   action('reset').hidden=!bench.size;
   update();
  }
  input.oninput=update;
  box.applyOption=what=>{
   if(what==='start'){
    const selected=playingNames(),info=measure();if(!info?.goal||game||mode!=='multi')return;
    const roster={id:c.id,label:c.label,names:selected,order:names.slice(),bench:[...bench],random,shared:info.shared};
    const hands=info.shared?new Array(selected.length):drawQuestions(bank,info.goal,'multi',selected.length);
    leave();dismiss();S.lastClass=c.id;save();
    return batches.stage({roster,plan:info.plan,goal:info.goal,hands,limit,completed:[],timer:S.rules.timer});
   }
   if(what==='3'||what==='4')limit=+what;
   else if(what==='shuffle'||what==='inOrder'){
    random=what==='shuffle';names=random?shuffle(eligible):eligible.slice();grid.scrollTop=0;
   }else if(what==='reset')bench.clear();
   else if(what.startsWith('person-')){
    const n=names[Number(what.slice(7))];if(!n)return;
    if(bench.has(n))bench.delete(n);else bench.add(n);
   }else return;
   list();
  };
  list();
 }
 act.rotateOption=(what,b)=>{if(modal.open&&modal.contains(b))modal.querySelector('.rotationPlan')?.applyOption(what)};
 function adjust(series){
  const c=S.classes?.find(c=>c.id===series.roster.id);
  if(c)offer(c,dismiss,()=>{},series);else home();
 }
 function again(report){
  const o=report.objective;
  const c=S.classes?.find(c=>c.id===o.rotation.id);
  if(!c||presentNames(c).length<5){home();return say('请重新选择至少 5 名在场同学的班级')}
  offer(c,dismiss,()=>{},{limit:o.limit,goal:report.goal});
 }
 function prepare(series){
  const at=series.completed.length;if(series.currentHeat===at)return;
  const indices=series.plan[at];
  if(series.roster.shared){
   const next=drawQuestions(deck(),series.goal,'multi',indices.length);
   indices.forEach((i,j)=>{series.hands[i]=next[j]});
  }
  series.lineup=indices.map((i,j)=>({...party[j],name:series.roster.names[i],classId:series.roster.id,rotation:true}));
  if(typeof starBridge!=='undefined'&&starBridge)series.lineup.forEach((seat,j)=>{seat.hero=starBridge.heroFor(seat.name,starters[j%starters.length].id)});
  series.currentHeat=at;
 }
 return {offer,adjust,again,prepare};
})();

// Filtering the view must not change the actual ranks, export or class points.
function rotationLookup(r){
 const options=r.objective.batches.map((_,i)=>`<option value="${i+1}">第 ${i+1} 批</option>`).join('');
 return `<div class="rotationLookup">
  <input type="search" id="findRotationStudent" placeholder="查找姓名" aria-label="查找姓名">
  <select aria-label="查看某一批" id="findRotationBatch"><option value="">全部批次</option>${options}</select>
  <small role="status" id="rotationMatches">点姓名看答题记录</small></div>`;
}
function bindRotationLookup(r){
 const search=$('#findRotationStudent'),batch=$('#findRotationBatch'),hint=$('#rotationMatches');
 const ranking=$('.batchRanking'),rows=Array.from(ranking.querySelectorAll('.rankRow'),node=>{
  const side=r.sides[+node.dataset.seat];return {node,key:norm(side.name),group:side.batch};
 });
 function update(){
  const text=norm(search.value),value=Number(batch.value);let n=0;
  for(const {node,key,group} of rows){
   const hit=(!value||value===group)&&key.includes(text);
   node.hidden=!hit;if(hit)n++;
  }
  ranking.scrollTop=0;
  hint.textContent=!n?'没有找到同学':n===rows.length?'点姓名看答题记录':`找到 ${n} 人 · 名次按全班`;
 }
 search.oninput=batch.onchange=update;
}
act.studentReview=v=>{
 if(screen!=='result'||!lastReport?.objective?.rotation||!lastReport.sides[+v])return;
 review(false,0,+v);
};
