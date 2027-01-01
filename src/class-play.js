function rosterEntry(place){
 const selected=desktopArena&&place==='hall'&&S.classes?.find(c=>c.id===S.roll?.classId);
 const label=place==='hall'?'班级管理':desktopArena&&place!=='seats'?'选择班级':place==='seats'?'名单选人':place==='quick'?'班级名单':'Excel 名单';
 return `<button class="rosterEntry ${place==='hall'||place==='seats'?'':'btn sm'}" data-do="classroomList" data-v="${place}">${icon('people')}<span>${label}${desktopArena&&selected?'<b>'+esc(selected.label)+'</b>':''}</span></button>`;
}
function bindClassPlay(where,classes,current,picked,cancel,dispose){
 const quick=where==='quick',draw=where==='draw'||where==='edit',teams=where==='teams';
 const seats=where==='seats'||quick&&['pairs','multi'].includes(setup.id);
 const take=seats?(quick?setup.size:seatCount()):0;
 function buttons(ready){
  let actions='';
  const use=(label,what,main=false)=>btn('classUse',label,main?'primary':'',what);
  if(ready&&where==='silk')return use('选用本班','silk',true);
  if(ready&&where!=='prep'){
   if(seats)actions=use('按顺序入座','seats',true);
   else if(teams)actions=use('随机分成两队','teams',true);
   else if(quick)actions=setup.id==='solo'?use('选择一名学生','solo',true):['random','randomOne'].includes(setup.id)?use('用于本局点名','quick',true):use('随机分成两队','teams',true);
   else if(draw)actions=use('用这份名单抽人','draw',true);
   else actions=use('随机分两队','teams')+use('单人点名','one')+use('双人 PK','two',!desktopArena)+(desktopArena?use('选用本班','select',true):'');
  }
  return actions;
 }
 // Both desktop pages and the standalone file must present the same seats.
 // A change of class or attendance removes stale rotation actions immediately.
 function seatTools(back){
  delete act.rotateClass;
  const c=current();
  if(!seats||!c)return {bar:'',hint:''};
  const rotate=where==='seats'&&mode==='multi'&&presentNames(c).length>=5;
  if(rotate)act.rotateClass=()=>classRotation.offer(c,back,dispose);
  const rotation=rotate?btn('rotateClass',icon('swap')+'全班轮换','sm rotateEntry','','aria-haspopup="dialog"'):'';
  const bar=`<div class="spread seatTargetRow"><b id="seatTarget"></b>${rotation}${btn('chooseSample','随机选人','sm')}${btn('resetPick','清空','sm subtle')}</div>`;
  return {bar,hint:rotate?'选本局选手请点姓名。整班参加可直接点「全班轮换」。':'点姓名决定入座顺序。'};
 }
 function seatInfo(){
  const chosen=current(),present=new Set(presentNames(chosen));
  $('#seatTarget').textContent=`按入座顺序点选 · ${picked.length} / ${take} 人`;
  $$('#classStudents button').forEach((b,i)=>{
   const n=picked.indexOf(i);
   b.disabled=!present.has(chosen.people[i]);
   b.setAttribute('aria-pressed',String(n>=0));b.textContent=(n>=0?(n+1)+'P · ':'')+chosen.people[i]+(b.disabled?' · 已排除':'');
  });
  $('[data-do=classUse]').disabled=picked.length!==take;
  $('[data-do=chooseSample]').disabled=take>present.size;
 }
 act.selectOne=v=>{
  const n=picked.indexOf(+v);
  if(n>=0)picked.splice(n,1);
  else if(picked.length>=take)return say('席位已满，请先取消一位');
  else picked.push(+v);
  seatInfo();
 };
 act.chooseSample=()=>{
  const c=current(),present=new Set(presentNames(c));
  picked.splice(0,picked.length,...shuffle(idxList(c.people.length).filter(i=>present.has(c.people[i]))).slice(0,take));seatInfo();
 };
 act.resetPick=()=>{picked.length=0;seatInfo()};
 act.classUse=what=>{
  const chosen=current();if(!chosen)return;
  const names=chosen.people;
  if(what==='silk'){S.lastClass=chosen.id;silkHub.roster(false);save();cancel();return}
  if(what==='solo'){
   const grid=$('#classStudents');
   const present=new Set(presentNames(chosen));
   grid.innerHTML=names.map((person,i)=>present.has(person)?btn('selectOne',esc(person),'sm',i):btn('selectOne',esc(person)+' · 已排除','sm',i,'disabled')).join('');
   $('#classHint').textContent='点一位同学作为本局选手，与星核守卫对战。';
   $('[data-do=classUse]').disabled=true;
   act.selectOne=v=>{
    setup.student=names[+v];setup.studentClass=chosen.id;
    S.lastClass=chosen.id;save();cancel();say('本局选手 · '+setup.student);
   };
   return;
  }
  if(what==='seats'){
   if(picked.length!==take)return;
   picked.forEach((i,j)=>{party[j].name=names[i];party[j].classId=chosen.id;if(typeof starBridge!=='undefined'&&starBridge)party[j].hero=starBridge.heroFor(names[i],starters[j%starters.length].id);if(!quick)redrawSeat(j)});
   S.lastClass=chosen.id;save();cancel();return say('已按选择顺序入座');
  }
  if(what==='teams'){
   const present=presentNames(chosen);
   if(present.length<2||present.length>120)return say('分队需要 2 至 120 位在场同学，请检查排除名单或选择其他班级');
   if(!teams){rosters=copy(S.teams);quickTeams=quick}
   S.lastClass=chosen.id;save();dispose();
   if(quick)dismiss();
   spreadTeams(present.map((name,i)=>({name,face:i%faces.length})),chosen.id);
   return;
  }
  const old=rollData(),single=what==='select'?(old.single||names.length===1):what==='one'||what==='quick'&&setup.id==='randomOne'||what==='draw'&&old.single;
  if(!single&&names.length<2)return say('双人 PK 需要至少两名同学');
  const prev=classes().find(c=>c.id===old.classId);
  if(prev)prev.progress={used:old.used,round:old.round,absent:old.absent};
  S.roll={...defaultRoll(),...chosen.progress,type:'names',names:names.join('\n'),classId:chosen.id,classTitle:chosen.label,single};
  try{rollStatus(S.roll)}catch{S.roll=old;return say('本班可参加人数不足，请先在单人点名中调整排除名单')}
  rememberNumbers(old);
  if(what==='select'){
   selectRosterGroups(S,chosen.id);
   if(typeof duelPlayers!=='undefined'){duelPlayers=null;matchTeams=null}
  }
  S.lastClass=chosen.id;pair=null;pairCounted=false;save();dispose();dismiss();
  if(what==='select'){hall();return say('已切换到「'+chosen.label+'」')}
  if(quick){renderLaunch();say(chosen.label+' · 已用于点名')}else drawRoom();
 };
 // Keep the current selection and undo history alive while editing a class's groups.
 function groupButton(back){
  if(where!=='hall'&&where!=='prep')return '';
  act.classGroups=()=>openClassGroups(current(),back);
  return btn('classGroups',icon('layers')+'分组管理','sm classGroupEntry','','aria-haspopup="dialog"');
 }
 function options(){
  const selected=current();
  return classes().map((c,i)=>{
   const count=c.id&&storedGroups(c.id)?.length;
   return `<option value="${i}" ${c===selected?'selected':''}>${esc(c.label)} · ${c.people.length} 人${count?' · 已分 '+count+' 组':''}</option>`;
  }).join('');
 }
 return {buttons,seatTools,seatInfo,groupButton,options};
}
