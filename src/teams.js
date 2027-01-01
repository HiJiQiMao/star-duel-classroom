let rosters,quickTeams=false;
act.teams=v=>{quickTeams=false;rosters=copy(S.teams);teamScreen();if(v!=='')$('#team'+v).select()};
function teamScreen(keep=false){
 const form=rosters.map((t,i)=>`<section class="teamBox c${i}"><div class="teamHead">${icon('heart')}<input class="teamName" id="team${i}" data-roster="${i}" maxlength="8" aria-label="${sideLabel[i]}队名" value="${esc(t.name)}" placeholder="${sideLabel[i]}队名"><small>${t.members.length} 人</small></div>
 <div class="roster">${t.members.map((m,k)=>`<div class="member"><small>${k+1}</small><select aria-label="${sideLabel[i]} ${k+1} 号头像" data-icon="${i}:${k}">${faces.map((f,j)=>`<option value="${j}" ${m.face===j?'selected':''}>${f}</option>`).join('')}</select><input data-roster="${i}:${k}" aria-label="${sideLabel[i]} ${k+1} 号姓名" maxlength="12" value="${esc(m.name)}" placeholder="${k+1} 号选手">${t.members.length>1?ib('delPlayer','minus','移除该选手',i+':'+k,'sm subtle'):''}</div>`).join('')}</div>
 ${t.members.length<60?btn('addPlayer',icon('plus')+'添加队员','subtle sm',i):''}</section>`).join('');
 panel(icon('people')+'队伍与阵容',`<div class="spread rosterHeading"><p class="note">按名单顺序轮换，空白姓名会使用选手编号。</p>${rosterEntry('teams')}${btn('split','粘贴名单分队','sm')}</div><div class="teamColumns">${form}</div>`,btn('shuffleTeams','随机重分','subtle')+`<label class="turnCheck"><input type="checkbox" id="teamTurns" ${rosters.turns??S.rules.turns?'checked':''}>一人一题</label>`+'<i class="fill"></i>'+btn('close','取消')+btn('saveTeams','保存阵容','primary'),{size:'wide',keep,close:()=>{const fromQuick=quickTeams;quickTeams=false;if(fromQuick)renderLaunch();else dismiss()}});
 $('#teamTurns').onchange=e=>rosters.turns=e.target.checked;
 $$('[data-roster]').forEach(el=>el.oninput=()=>{const [i,k]=el.dataset.roster.split(':');if(k===undefined)rosters[i].name=el.value;else rosters[i].members[k].name=el.value});
 $$('[data-icon]').forEach(el=>el.onchange=()=>{const [i,k]=el.dataset.icon.split(':');rosters[i].members[k].face=+el.value});
}
act.addPlayer=v=>{
 const list=rosters[v].members;list.push({name:'',face:(list.length*2+Number(v))%faces.length});teamScreen(true);
 const el=$(`[data-roster="${v}:${list.length-1}"]`);el.focus();el.scrollIntoView({block:'nearest'});
};
act.delPlayer=v=>{const [i,j]=v.split(':');rosters[i].members.splice(+j,1);teamScreen(true)};
act.split=()=>{
 panel(icon('people')+'名单分队',`<p class="note">每行一个人名，也可用逗号、顿号或制表符分隔。随机分成两队后仍可编辑，保存阵容后生效。</p><textarea id="names" rows="8" placeholder="林晓雨&#10;陈星&#10;周一帆&#10;李乐">${esc(rosters.flatMap(t=>t.members).map(m=>m.name).filter(Boolean).join('\n'))}</textarea>`,btn('close','返回')+btn('distribute','随机分队','primary'),{close:()=>teamScreen(),size:'small'});
};
function spreadTeams(list,classId){
 for(const team of rosters)team.classId=classId;
 list=shuffle(list);rosters[0].members=list.slice(0,Math.ceil(list.length/2));rosters[1].members=list.slice(Math.ceil(list.length/2));teamScreen();say('已随机分队，点击保存阵容生效');
}
act.distribute=()=>{
 const arr=$('#names').value.split(/[\n,，、\t;；]+/).map(clean).filter(Boolean);
 if(arr.length<2||arr.length>120)return say('请输入 2 至 120 位选手');
 if(arr.some(a=>a.length>12))return say('每位姓名最多 12 个字符，请检查分隔符');
 spreadTeams(arr.map((name,i)=>({name,face:i%faces.length})));
};
act.shuffleTeams=()=>spreadTeams(rosters.flatMap(t=>t.members),rosters[0].classId);
act.saveTeams=()=>{
 const teams=rosters.map((t,i)=>({hero:t.hero,classId:t.classId,name:clean(t.name)||defaults(i).name,members:t.members.map(m=>({...m,name:clean(m.name)}))}));
 if(teams[0].name===teams[1].name)return say('请为两支队伍设置不同的名字');
 const previous={teams:S.teams,useGroups:S.useGroups,turns:S.rules.turns};
 S.useGroups=false;S.teams=teams;S.rules.turns=$('#teamTurns').checked;
 if(!save(true)){
  S.teams=previous.teams;S.rules.turns=previous.turns;
  if(previous.useGroups===undefined)delete S.useGroups;else S.useGroups=previous.useGroups;
  return say('阵容未保存，已保留编辑内容。请检查本机存储空间后重试。',4800);
 }
 duelPlayers=null;matchTeams=null;
 if(quickTeams){quickTeams=false;renderLaunch();say('已更新两队阵容');return}
 refreshSetup();
};

// The hero slots, the selected groups and the two temporary players are independent.
// No student names are stored in the rules or quick-start presets.
const supportsLineup = id => ['classic','rush','tug','grid','gomoku','chaos'].includes(id);
let duelPlayers=null,matchTeams=null;
function useIndividuals(id=mode){return supportsLineup(id)&&!!duelPlayers}
function teamForSide(i,temp=matchTeams){
 return temp?.[i] ? presentGroup(temp[i]) : S.useGroups ? presentGroup(relayGroup(i)) : S.teams[i];
}
function sideMember(i,n){
 const t=teamForSide(i),k=n%t.members.length;
 return S.useGroups||matchTeams?{name:t.members[k],face:(2*k+i)%faces.length}:t.members[k];
}
function contestLabel(id,i,players=duelPlayers,temp=matchTeams){
 if(id==='solo')return i?'星核守卫':players?.[0]?.name||'1 号选手';
 if(id==='relay')return (temp?.[i]||relayGroup(i)).name;
 return players?.[i]?.name || teamForSide(i,temp).name;
}
function lineupBar(){
 if(mode!=='solo'&&!supportsLineup(mode))return '';
 const solo=mode==='solo',people=solo||useIndividuals();
 const tabs=solo?'<strong>单人对战</strong>':`<div class="lineTabs">
  ${btn('linePeople','个人对战','sm','','aria-pressed="'+people+'"')}
  ${btn('lineTeams','团队对战','sm','','aria-pressed="'+!people+'"')}</div>`;
 const active=people?(solo?soloClass:duelPlayers[0].classId):teamForSide(0).classId;
 const className=S.classes?.find(c=>c.id===active)?.label;
 const hint=(className?esc(className)+' · ':'')+(people?'计入个人榜':matchTeams?tempHint(matchTeams):'计入团队榜');
 const actions=people?btn('linePeople',icon('people')+'指定选手','sm')+btn('randomPlayers',icon('swap')+(solo?'随机一人':'随机两人'),'sm accent'):
  btn('lineTeams',icon('people')+'选固定队','sm')+btn('tempTeams',matchTeams?'调整临时队':'临时组队','sm accent');
 return `<div class="relaySetupBar lineBar">${tabs}<span>${hint}</span><div class="relayToggles">${actions}</div></div>`;
}
function refreshLineup(){
 if(screen!=='home'||(!supportsLineup(mode)&&mode!=='solo'))return;
 const bar=$('.lineBar');
 if(bar)bar.outerHTML=lineupBar();
 for(let i=0;i<2;i++){
  const b=$('.camp.c'+i+' .teamSign b');
  if(b)b.textContent=matchLabel(i);
 }
 const dockEl=$('.draft .dock');
 if(dockEl)dockEl.outerHTML=dock();
 const hint=$('.draftBar>span');if(hint)hint.textContent=modeHint();
}
function useLineup(id,people,quick,temp=null){
 if(quick){
  setup.temp=temp;
  if(id==='solo'){
   setup.student=people[0].name;setup.studentClass=people[0].classId;
  }else setup.line=people;
  return renderLaunch();
 }
 matchTeams=temp;
 if(id==='solo'){soloName=people[0].name;soloClass=people[0].classId}
 else duelPlayers=people;
 if(typeof starBridge!=='undefined'&&starBridge&&!temp){starBridge.lineup(people);dismiss();return home()}
 dismiss();if(id==='relay')refreshRelaySetup();else refreshLineup();
}
function eligiblePeople(c){
 if(!c)return defaultRollList();
 return presentNames(c);
}
function defaultRollList(){
 return numberRange().list;
}
function playerPicker(quick=false,index=0,random=false){
 const id=quick?setup.id:mode,solo=id==='solo',count=solo?1:2;
 const prev=solo?[{name:quick?setup.student:soloName,classId:quick?setup.studentClass:soloClass}]:(quick?setup.line:duelPlayers);
 const classes=S.classes||[];
 let c=prev?.[0]?.name?classes.find(x=>x.id===prev[0].classId):classes.find(x=>x.id===S.lastClass)||classes[0];
 let names=Array.from({length:count},(_,i)=>prev?.[i]?.name||''),slot=solo?0:index;
 const cancel=quick?renderLaunch:dismiss;
 function apply(){
  names=names.map(clean);
  if(names.some(n=>!n||n.length>12))return say('请为每位选手填写 1 至 12 个字符的姓名或学号');
  if(new Set(names.map(norm)).size<count)return say('两位选手不能相同，重名请加学号区分');
  const pool=new Set(eligiblePeople(c));
  if(c&&names.some(n=>!pool.has(n)))return say('请从本班在场名单中选择，或切换到手动输入');
  if(c){S.lastClass=c.id;save()}
  useLineup(id,names.map(name=>({name,classId:c?.id})),quick);
 }
 function draw(){
  const pool=eligiblePeople(c);
  if(pool.length<count)return false;
  names=sampleNames(pool,count);
  return true;
 }
 function show(){
  const list=eligiblePeople(c);
  const choices=classes.map((x,i)=>`<option value="${i}" ${x===c?'selected':''}>${esc(x.label)}</option>`).join('');
  const fields=names.map((name,i)=>`<label class="lineSeat c${i}"><b>${i+1}P</b><input data-seat-name="${i}" aria-label="${i+1}P 选手" maxlength="12" ${c?'readonly':''} placeholder="${c?'点选下方姓名':'输入姓名或选学号'}" value="${esc(name)}"></label>`).join('');
  panel(icon('people')+(solo?'指定一名选手':'选择两位选手'),`<div class="lineSource">
   <select id="lineClass" aria-label="选手来源">${choices}<option value="-1" ${c?'':'selected'}>手动输入 / 学号</option></select>
   <input type="search" aria-label="搜索名单" id="lineFind" placeholder="${c?'搜索姓名':'搜索学号'}">
   ${btn('lineShuffle',icon('swap')+'随机选取','sm','',list.length<count?'disabled':'')}</div>
   <div class="lineSeats">${fields}</div>
   <p id="lineNote" class="note"></p><div class="studentGrid lineGrid"></div>`,
   btn('close','取消')+btn('lineApply','确认选手','primary'),{size:'wide lineupWindow',close:cancel});
  const seats=$$('[data-seat-name]'),grid=$('.lineGrid'),find=$('#lineFind');
  function update(){
   seats.forEach((el,i)=>{if(el.value!==names[i])el.value=names[i];el.parentElement.classList.toggle('active',i===slot)});
   const term=norm(find.value).replace(/\s/g,'');
   grid.innerHTML=list.map((name,i)=>{
    if(!norm(name).replace(/\s/g,'').includes(term))return '';
    const at=names.indexOf(name);
    return btn('lineTake',(at>=0?(at+1)+'P · ':'')+esc(name),'studentChoice',i,'aria-pressed="'+(at>=0)+'"');
   }).join('')||'<p class="note">没有匹配的选手</p>';
   $('#lineNote').textContent=c&&list.length<count?'可上场人数不足，请切换班级或手动输入。':
    (c?'已排除缺席学生。':'可直接输入姓名，也可点选学号。')+'正在选择 '+(slot+1)+'P，成绩计入个人榜。';
  }
  $('#lineClass').onchange=e=>{c=classes[+e.target.value];names.fill('');slot=0;show()};
  find.oninput=update;
  seats.forEach((el,i)=>{
   el.onfocus=()=>{slot=i;update()};
   el.oninput=()=>{names[i]=el.value;update()};
  });
  act.lineTake=v=>{
   const name=list[+v];if(!name)return;
   const other=names.indexOf(name);
   if(other>=0&&other!==slot)names[other]=names[slot];
   names[slot]=name;slot=(slot+1)%count;
   find.value='';update();
  };
  act.lineShuffle=()=>{if(draw()){slot=0;update()}};
  act.lineApply=apply;
  update();
 }
 if(random&&draw())apply();else show();
}
function teamPicker(quick=false){
 ensureClassroomMeta();
 const id=quick?setup.id:mode,relay=id==='relay';
 const ids=[relayGroup(0).id,relayGroup(1).id],list=S.groups.map(presentGroup);
 const who=S.classes?.find(c=>c.id===list[0].classId)?.label;
 const side=i=>`<label class="lineSeat c${i}"><b>${i+1}P</b><select aria-label="${i+1}P 队伍" id="lineTeam${i}">${list.map(t=>`<option value="${esc(t.id)}" ${t.id===ids[i]?'selected':''}>${esc(t.name)} · ${t.members.length} 人</option>`).join('')}</select></label>`;
 const use=()=>useLineup(id,null,quick);
 panel(icon('people')+'选择固定队',`<div class="spread"><b>${esc(who||'已保存分组')}</b>${btn('lineManage','管理分组','sm')}${btn('lineTemp','临时组队','sm')}</div>
  <div class="lineSeats">${side(0)+side(1)}</div><div id="lineMembers"></div>
  <p class="note">${relay?`团队计入团队榜，实际${S.rules.relayRule==='hp'?'答题':'上场'}的学生另计个人表现分。`:'仅计入团队榜。「一人一题」会在战报记录答题人。'}切换班级或调整队员请点「管理分组」。</p>`,
  (relay?'':btn('lineLegacy','用原两队阵容','subtle'))+'<i class="fill"></i>'+btn('lineRandom','随机两队')+btn('close','取消')+btn('lineConfirm','确认队伍','primary'),
  {size:'wide lineupWindow',close:quick?renderLaunch:dismiss});
 function refresh(){
  $('#lineMembers').innerHTML=ids.map((key,i)=>{
   const group=list.find(g=>g.id===key);
   $('#lineTeam'+i).value=key;
   return '<div>'+group.members.map(n=>'<span>'+esc(n)+'</span>').join('')+'</div>';
  }).join('');
 }
 for(const i of [0,1])$('#lineTeam'+i).onchange=e=>{
  if(ids[1-i]===e.target.value)ids[1-i]=ids[i];
  ids[i]=e.target.value;refresh();
 };
 act.lineRandom=()=>{
  const pool=list.filter(g=>g.members.length);
  if(pool.length<2)return say('在场队伍不足两队，请调整分组');
  const selected=sampleNames(pool,2);ids[0]=selected[0].id;ids[1]=selected[1].id;refresh();
 };
 act.lineManage=()=>act.manageGroups(quick?'pickQuick':'pick');
 act.lineTemp=()=>tempPicker(quick,()=>teamPicker(quick));
 function choose(groups){
  if(groups&&ids.some(key=>!list.find(g=>g.id===key)?.members.length))return say('有队伍没有在场成员，请换队或更新分组');
  const old=S.useGroups,{relayLeft,relayRight}=S.rules;
  if(groups){S.rules.relayLeft=ids[0];S.rules.relayRight=ids[1]}
  S.useGroups=groups;
  if(!save(true)){
   S.useGroups=old;Object.assign(S.rules,{relayLeft,relayRight});
   return say('队伍选择未保存，请检查本机存储空间');
  }
  use();
 }
 act.lineLegacy=()=>choose(false);
 act.lineConfirm=()=>choose(true);
 refresh();
}
act.linePeople=v=>playerPicker(false,+v||0);
act.randomPlayers=()=>playerPicker(false,0,true);
act.lineTeams=()=>teamPicker();
act.lineSeat=v=>{
 if(mode==='solo'||useIndividuals())return playerPicker(false,+v);
 if(matchTeams)return tempPicker(false,dismiss,+v);
 if(S.useGroups)return teamPicker();
 act.teams(v);
};
act.quickLine=()=>playerPicker(true);
act.quickTeams=()=>teamPicker(true);

// Temporary sides live only until the hall. Only their ranking number goes into reports.
function tempHint(teams){return teams[0].ranked?'临时队 · 计入团队榜':'临时队 · 只记战报'}
function tempSeries(teams){
 if(!teams[0].ranked)return;
 if(!teams[0].series){
  S.tempSerial=(Number.isSafeInteger(S.tempSerial)?S.tempSerial:0)+1;
  teams[0].series=S.tempSerial;
 }
 return teams[0].series;
}
act.tempTeams=()=>tempPicker(false);
function tempPicker(quick,back=quick?renderLaunch:dismiss,slot=0){
 const id=quick?setup.id:mode,prev=quick?setup.temp:matchTeams,classes=S.classes||[];
 let cls=prev?classes.find(c=>c.id===prev[0].classId):classes.find(c=>c.id===S.lastClass)||classes[0];
 const sides=[0,1],labels=sides.map(i=>prev?.[i].name||['红队','蓝队'][i]);
 const members=sides.map(i=>prev?.[i].members.slice()||[]);
 let ranked=prev?.[0].ranked!==false;
 function show(){
  const pool=eligiblePeople(cls),poolSet=new Set(pool);
  const options=classes.map((c,i)=>`<option value="${i}" ${cls===c?'selected':''}>${esc(c.label)}</option>`).join('');
  const cards=sides.map(i=>`<div class="tempCard c${i}">
   <div class="lineSeat c${i}"><b>${i+1}P</b><input id="tmpName${i}" maxlength="10" value="${esc(labels[i])}" aria-label="${i+1}P 队名">
   ${btn('tempSide','选入此队','sm',i)}</div><div class="tempChosen" id="tmpList${i}"></div></div>`).join('');
  panel(icon('people')+'临时组队',`<div class="lineSource">
   <select id="tmpClass" aria-label="临时队名单">${options}<option value="-1" ${cls?'':'selected'}>学号 / 手动输入</option></select>
   <input type="search" id="tmpFind" aria-label="搜索名单" placeholder="${cls?'搜索在场学生':'搜索学号'}">
   ${btn('tempShuffle','随机平分','sm','',pool.length<2?'disabled':'')}${btn('tempClear','清空','sm')}</div>
   <div class="tempCards">${cards}</div>
   ${cls?'':`<div class="lineSource tmpPaste"><input id="tmpNames" placeholder="输入或粘贴姓名，用逗号、空格分隔" aria-label="输入姓名">${btn('tempAdd','加入当前队','sm')}</div>`}
   <p class="note" id="tmpNote"></p><div class="studentGrid lineGrid"></div>`,
   '<label class="tempRank"><input type="checkbox" id="tmpRank" '+(ranked?'checked':'')+'>计入排行榜</label><span class="note" id="tmpRankNote"></span><i class="fill"></i>'+btn('close','取消')+btn('tempConfirm','使用临时队','primary'),
   {size:'wide lineupWindow tempWindow',close:back});
  const grid=$('.tempWindow .lineGrid'),find=$('#tmpFind'),tabs=$$('[data-do=tempSide]');
  const rankSwitch=$('#tmpRank');
  rankSwitch.onchange=()=>{
   ranked=rankSwitch.checked;
   $('#tmpRankNote').textContent=ranked?(id==='relay'?`独立计队分，${S.rules.relayRule==='hp'?'答题':'上场'}学生另计个人分`:'只计团队榜，与固定队分开'):'练习局只留战报';
  };
  rankSwitch.onchange();
  const owners=new Map();
  grid.innerHTML=pool.map((n,i)=>btn('tempTake',esc(n),'studentChoice',i)).join('');
  const choices=[...grid.children];
  const keys=pool.map(n=>norm(n).replace(/\s/g,''));
  find.oninput=()=>{
   const q=norm(find.value).replace(/\s/g,'');
   choices.forEach((el,i)=>el.hidden=!keys[i].includes(q));
  };
  function update(){
   owners.clear();
   for(const i of sides){
    members[i].forEach(n=>owners.set(norm(n),i));
    tabs[i].setAttribute('aria-pressed',String(i===slot));
    tabs[i].textContent=(i===slot?'选人中':'选入此队')+' · '+members[i].length;
    tabs[i].parentElement.classList.toggle('active',i===slot);
    $('#tmpList'+i).innerHTML=members[i].map((n,j)=>btn('tempDrop',esc(n)+' ×','sm',i+':'+j,'aria-label="移除 '+esc(n)+'"')).join('')||'<span>尚未选人</span>';
   }
   choices.forEach((el,i)=>{
    const side=owners.get(norm(pool[i]));
    el.dataset.team=side===undefined?'':String(side);
    el.setAttribute('aria-pressed',String(side!==undefined));
   });
   $('#tmpNote').textContent='点名字加入 '+(slot+1)+'P，再点移除。选另一队可直接调人。'+(cls?'已排除缺席学生。':'');
   $('[data-do=tempConfirm]').disabled=members.some(m=>!m.length);
  }
  for(const i of sides)$('#tmpName'+i).oninput=e=>labels[i]=e.target.value;
  $('#tmpClass').onchange=e=>{
   cls=classes[+e.target.value];slot=0;members[0]=[];members[1]=[];show();
  };
  act.tempSide=v=>{slot=+v;update()};
  act.tempTake=v=>{
   const n=pool[+v],from=owners.get(norm(n));
   if(from!==undefined)members[from]=members[from].filter(x=>norm(x)!==norm(n));
   if(from!==slot)members[slot].push(n);
   update();
  };
  act.tempDrop=v=>{const [i,j]=v.split(':').map(Number);members[i].splice(j,1);update()};
  act.tempClear=()=>{members[0]=[];members[1]=[];slot=0;update()};
  act.tempShuffle=()=>{
   const group=shuffle(pool.slice()),mid=Math.ceil(group.length/2);
   members[0]=group.slice(0,mid);members[1]=group.slice(mid);
   find.value='';find.oninput();update();
  };
  act.tempAdd=()=>{
   const el=$('#tmpNames'),names=el.value.split(/[\s,，、;；]+/).filter(Boolean);
   if(!names.length)return say('请输入学生姓名');
   if(names.some(n=>n.length>12))return say('每个姓名最多 12 个字符');
   const all=[...owners.keys(),...names.map(norm)];
   if(new Set(all).size!==all.length)return say('姓名重复，请加学号区分');
   members[slot].push(...names);el.value='';update();
  };
  act.tempConfirm=()=>{
   const names=labels.map(clean);
   if(names.some(n=>!n)||norm(names[0])===norm(names[1]))return say('请填写两个不同的队名');
   if(members.some(m=>!m.length))return say('每队至少选择一位学生');
   if(!cls&&clean($('#tmpNames').value))return say('请先把输入的姓名加入当前队');
   if(new Set(members.flat().map(norm)).size!==members.flat().length)return say('姓名重复，请加学号区分');
   if(cls&&members.flat().some(n=>!poolSet.has(n)))return say('请移除已缺席或离班的同学');
   const draft=sides.map(i=>({id:'temp'+i,classId:cls?.id,name:names[i],members:members[i].slice(),played:[],ranked}));
   if(prev&&draft.every((t,i)=>t.classId===prev[i].classId&&t.name===prev[i].name&&
    JSON.stringify([...t.members].sort())===JSON.stringify([...prev[i].members].sort()))){
    if(prev[0].series)draft[0].series=prev[0].series;
    for(const i of sides)draft[i].played=prev[i].played?.slice()||[];
   }
   useLineup(id,null,quick,draft);
  };
  update();
 }
 show();
}
