// A session draft for the two journeys. Opening the room, switching routes,
// matching a pair or trying a temporary team count never edits class records.
const voyageSetup=(()=>{
 const quick='@quick',free='@custom',rules=voyageRules,art=voyageArt;
 let cfg,shownGroups=[];
 function activeClass(){return S.classes?.find(c=>c.id===S.roll?.classId)||S.classes?.find(c=>c.id===S.lastClass)}
 function byId(id){return starterById.get(id)||gallery.find(x=>x.id===id)}
 function choice(id,label,active){return `<option value="${esc(id)}" ${active?'selected':''}>${esc(label)}</option>`}
 function initial(id,heroes){
  const duo=id==='duo',c=activeClass();
  const chosen=(heroes||coverPair()).map(h=>h.id);
  const source=c?(storedGroups(c.id)?.length?c.id:quick):S.useGroups&&S.groups?.length&&!sampleGroups(S.groups)&&!groupSource(S.groups)?free:quick;
  return {id,duo,source,roster:c?.id||'',heroes:chosen,names:['1 号选手','2 号选手'],
   number:9,excluded:new Set(),goal:Math.max(1,Math.min(duo?6:8,capacity(deck(),S.rules,id))),route:1,seconds:0,...(typeof starBridge!=='undefined'&&starBridge&&!heroes?starBridge.voyage(id):{})};
 }
 function start(id,heroes){cfg=initial(id,heroes);refresh()}
 function readTeams(){
  if(cfg.source===quick)return idxList(cfg.number).map(i=>({id:i,name:`${i+1} 组`}));
  const stored=storedGroups(cfg.source===free?'':cfg.source)||[];
  // The active number sheet may belong to a different class. Resolve this
  // particular saved set against the live number range, without replacing it.
  if(cfg.source===free){
   const numbers=presentNumberGroups(stored,numberRange());
   if(!numbers)return stored;
   const present=new Map(numbers.map(t=>[t.id,t]));
   return stored.map(t=>present.get(t.id)||{...t,members:[]});
  }
  if(!S.classes?.some(c=>c.id===cfg.source))return [];
  return stored.map(presentGroup);
 }
 function sourceList(){
  const active=cfg.source,groups=storedGroups('');
  return choice(quick,'临时组数 · 无需名单',active===quick)+
   (groups?.length&&!sampleGroups(groups)?choice(free,presentNumberGroups(groups,numberRange())?'按学号分组':'自定义分组',active===free):'')+
   (S.classes||[]).map((c,i)=>choice(c.id,(c.label||`班级 ${i+1}`)+(storedGroups(c.id)?.length?'':' · 未分组'),active===c.id)).join('');
 }
 function opted(g){return g&&(!g.members||g.members.length>0)&&!cfg.excluded.has(g.id)}
 function selectedTeams(){return shownGroups.filter(opted)}
 function countInfo(){
  const left=shownGroups.filter(g=>g.members&&!g.members.length).length,playing=selectedTeams().length;
  return `本局 ${playing} 组${left?` · ${left} 组全员缺席`:''}${cfg.excluded.size?` · ${cfg.excluded.size} 组未选`:''}`;
 }
 function setTeams(){
  const temp=cfg.source===quick;
  const label=temp?'临时分组':cfg.source===free?'已保存分组':S.classes.find(c=>c.id===cfg.source)?.label||'班级分组';
  const list=shownGroups.map((g,i)=>{
   const active=opted(g),absent=g.members&&!g.members.length;
   return `<button type="button" class="vTeam" data-do="vTeam" data-v="${i}" aria-pressed="${active}" ${absent?'disabled':''} title="${esc(g.name)}">
    ${art.pennant()}<span><b>${esc(g.name)}</b>${g.members?`<small>${absent?'全员缺席':g.members.length+' 人在场'}</small>`:''}</span>${icon(active?'check':'plus')}</button>`;
  }).join('');
  return `<div class="vSetupTeams">
   <div class="vSource"><label for="vSource">${icon('people')} 参赛小组</label><select id="vSource" aria-label="分组来源">${sourceList()}</select>${btn('vManage',icon('edit')+'管理分组','sm')}</div>
   <div class="vTeamControls">${temp?`<span class="vCounts">${[4,6,9,12].map(n=>`<button data-do="vCount" data-v="${n}" aria-pressed="${cfg.number===n}">${n} 组</button>`).join('')}</span>`:`<b>${esc(label)}</b>`}
    ${temp?btn('vCountDialog',icon('edit')+'自定义组数','subtle sm'):btn('vRosterPeek',icon('book')+'查看成员','subtle sm','',list?'':'disabled')}
   </div>
   <div class="vTeamsList ${temp?'numbered':''}" aria-label="小组名单">${list||`<div class="vNoGroups"><b>这个班还没有分组</b><span>可以建立正式分组，也可以临时按组号玩。</span>${btn('vTemp','改用临时组数','sm')}</div>`}</div>
   <div class="vTeamsSummary"><span id="vCountInfo">${countInfo()}</span>${btn('vAllTeams','全部参加','subtle sm')}</div>
   <small class="vSecondary">点组名可取消本局参赛。${temp?'临时组不修改班级名单。':'全员缺席的小组自动跳过。'}</small>
  </div>`;
 }
 function onTeamSource(source){
  cfg.source=source;cfg.excluded.clear();refresh();
 }
 act.vManage=()=>{
  if(screen!=='voyage'||cfg.duo)return;
  const current=cfg.source===quick?activeClass():S.classes.find(c=>c.id===cfg.source);
  const back=saved=>{
   if(screen!=='voyage')return;
   if(typeof saved==='string')onTeamSource(saved||free);else dismiss();
  };
  openClassGroups(current,back);
 };
 act.vRosterPeek=()=>{
  panel(icon('people')+'本局在场成员',`<div class="vRosterPeek">${shownGroups.map(t=>`<section><b>${esc(t.name)}</b><p>${esc(t.members?.join('、')||'全员缺席')}</p></section>`).join('')}</div>`,btn('close','返回','primary'));
 };
 act.vTeam=(i,b)=>{
  const g=shownGroups[i];if(!g||g.members&&!g.members.length)return;
  if(cfg.excluded.has(g.id))cfg.excluded.delete(g.id);else cfg.excluded.add(g.id);
  b.setAttribute('aria-pressed',String(opted(g)));b.lastElementChild.outerHTML=icon(opted(g)?'check':'plus');
  $('#vCountInfo').textContent=countInfo();updateGoal();
 };
 act.vAllTeams=()=>{cfg.excluded.clear();refresh()};
 act.vTemp=()=>onTeamSource(quick);
 act.vCount=n=>{if(readGroupCount(n)){cfg.number=Number(n.normalize('NFKC').trim());onTeamSource(quick)}};
 act.vCountDialog=()=>{
  panel(icon('people')+'自定义组数',`<label class="vField">本局组数（2 至 ${rules.maximum}）<input type="text" inputmode="numeric" maxlength="4" autocomplete="off" id="vTeamCount" value="${cfg.number}"></label><p class="note">按组号开局，老师统一判题。班级分组保持原样。</p>`,btn('close','取消')+btn('vApplyCount','确认','primary'),{size:'small'});
  const field=$('#vTeamCount');field.select();field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();act.vApplyCount()}};
 };
 act.vApplyCount=()=>{
  const n=readGroupCount($('#vTeamCount').value);
  if(!n)return say('请输入 2 至 '+rules.maximum+' 的整数');
  cfg.number=n;onTeamSource(quick);
 };
 function heroScene(){
  const duo=cfg.heroes.map((id,i)=>byId(id)||starters[i?3:0]),linked=chronicle.linked(...duo),route=rules.routes[cfg.route];
  const hero=duo.map((h,i)=>{
   const k=spellOf(h),entry=chronicle.get(h);
   return `<div class="vCompanion vSide${i}" style="--tint:${k.color};--light:${k.light}">
    <button class="vHeroSelect" type="button" data-do="vHero" data-v="${i}" aria-label="${i+1}P 换英雄，当前${esc(h.name)}">
     <span class="vHeroArt ${h.img?'custom':h.id}">${h.img?portrait(h):''}</span>
     <span class="vCastName">${chronicle.emblem(h)}<b>${esc(h.name)}</b><small>换将 ${icon('swap')}</small></span>
     <span class="vLine">${esc(entry?.line||skillTitle(h,4))}</span>
    </button>
    <button class="vPlayerName" data-do="vPlayers" data-v="${i}" aria-label="设置${i+1}P选手，当前${esc(cfg.names[i])}"><i>${i+1}P</i><span>${esc(cfg.names[i])}</span>${icon('edit')}</button>
   </div>`;
  }).join('');
  return `<div class="vHeroScene vSky${cfg.route}">${art.orbit()}${art.globe(cfg.route)}${hero}
   <div class="vLinkLabel"><small>${linked?'搭档故事':'自由搭档'}</small><b>${linked?chronicle.get(duo[0]).title:'并肩同行'}</b></div>
   <button class="vShuffle" data-do="vShuffle" aria-label="换一对故事搭档">${icon('swap')}换一对搭档</button>
   <div class="vLandingTitle"><b>${route.name}</b><span>${route.guide}</span></div>
  </div>`;
 }
 act.vShuffle=()=>{
  const pick=shuffle(starters.filter(h=>!cfg.heroes.includes(h.id)))[0]||starters[1];
  cfg.heroes=[pick.id,starters[chronicle.get(pick).partner].id];updateScene();play('join');
 };
 act.vHero=i=>{
  if(screen!=='voyage'||!cfg.duo)return;
  const other=byId(cfg.heroes[1-i]),partner=chronicle.get(other)?.partner;
  const cards=starters.concat(gallery).map((h,j)=>`<button data-do="vPickHero" data-v="${i}:${j}" style="--accent:${spellOf(h).light};--aura:${spellOf(h).color}" aria-pressed="${cfg.heroes[i]===h.id}" ${h===other?'disabled':''}><span class="illustratedPick">${portrait(h)}</span><b>${esc(h.name)}</b></button>`).join('');
  const tip=partner!=null?`<button type="button" class="vMatchTip" data-do="vPickHero" data-v="${i}:${partner}">${icon('spark')} ${esc(other.name)}的故事搭档 · ${starters[partner].name}${icon('right')}</button>`:'';
  panel(icon('hero')+(+i?'右':'左')+'侧选英雄',tip+`<div class="actorShelf">${cards}</div>`,'',{size:'actorChooser'});
 };
 act.vPickHero=v=>{
  const [i,j]=v.split(':').map(Number),h=starters.concat(gallery)[j];
  if(!h||h.id===cfg.heroes[1-i])return;
  cfg.heroes[i]=h.id;dismiss();updateScene();play('join');
 };
 act.vPlayers=i=>{
  const options=choice('','按学号',!cfg.roster)+S.classes.map((c,k)=>choice(c.id,c.label||'班级 '+(k+1),cfg.roster===c.id)).join('');
  const fields=cfg.names.map((n,j)=>`<label class="vField">${j+1}P<input type="text" autocomplete="off" value="${esc(n)}" id="vName${j}" maxlength="48"></label>`).join('');
  panel(icon('people')+'设置两位选手',`<div class="vNaming"><div class="vDuoNames">${fields}</div>
   <div class="vClassPick"><select id="vRoster" aria-label="选择姓名或学号来源">${options}</select>${btn('vDrawTwo',icon('swap')+'随机两人','sm')}</div>
   <div id="vRosterList"></div><small class="note">点姓名填入当前选手，自动跳到另一位。只记本局战报。</small></div>`,btn('close','取消')+btn('vSaveNames','确定','primary'),{size:'vNamePanel'});
  const inputs=[$('#vName0'),$('#vName1')],menu=$('#vRoster');let focus=+i||0,people=[];
  function point(j,move=true){focus=j;inputs.forEach((el,k)=>el.parentElement.classList.toggle('editing',j===k));if(move){inputs[j].focus();inputs[j].select()}}
  inputs.forEach((input,j)=>{input.onfocus=()=>point(j,false);input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(j===0)point(1);else act.vSaveNames()}}});
  function render(){
   people=eligiblePeople(S.classes.find(c=>c.id===menu.value));
   $('#vRosterList').innerHTML=people.map((s,k)=>btn('vSelectName',esc(s),'sm',k)).join('')||'<p>没有在场学生</p>';
   $('[data-do=vDrawTwo]').disabled=people.length<2;
  }
  menu.onchange=render;render();point(focus);
  act.vSelectName=n=>{inputs[focus].value=people[n];point(1-focus,false)};
  act.vDrawTwo=()=>{if(people.length>=2)shuffle(people).slice(0,2).forEach((n,j)=>inputs[j].value=n)};
  act.vSaveNames=()=>{
   const names=inputs.map(el=>clean(el.value));
   if(names.some(n=>!n)||norm(names[0])===norm(names[1]))return say('请填写两个不同的姓名或学号');
   cfg.names=names;cfg.roster=menu.value;dismiss();updateScene();
  };
 };
 function updateScene(){
  if(cfg.duo)$('#vCast').innerHTML=heroScene();
 }
 function available(){return Math.min(maxGoal,capacity(deck(),S.rules,cfg.id))}
 function selectedValue(){
  const n=parseGoal($('#vGoal').value,cfg.id);
  if(n&&n<=available())cfg.goal=n;
  return n;
 }
 function updateGoal(){
  const input=$('#vGoal'),n=selectedValue(),limit=available(),teams=cfg.duo?2:selectedTeams().length;
  const tip=$('#vGoalHint');let reason='';
  if(!limit)reason=cfg.duo?'双人至少需要 2 题，请换题库':'请先选择有题目的题库';
  else if(!n||n>limit)reason=`请输入 1 至 ${limit} 的整数`;
  else if(teams<2)reason='至少两组参加才能出发';
  else if(teams>rules.maximum)reason='本局最多 '+rules.maximum+' 组';
  input.setAttribute('aria-invalid',String(!n||n>limit));
  tip.classList.toggle('attention',!!reason);tip.textContent=reason||(cfg.duo?`共 ${n} 轮 · 点亮 ${rules.target(n,cfg.route)} 颗星通关`:`共 ${n} 题 · ${teams} 组同时举牌`);
  $('[data-do=vStart]').disabled=!!reason;
  $('[data-do=vGoalStep][data-v="-1"]').disabled=n===1||!limit;
  $('[data-do=vGoalStep][data-v="1"]').disabled=n===limit||!limit;
  return !reason;
 }
 act.vGoalStep=step=>{
  const input=$('#vGoal'),n=selectedValue();input.value=step==='max'?available():clamp(n?n+(+step):cfg.goal,1,available());updateGoal();
 };
 act.vRoute=i=>{
  cfg.route=+i;updateScene();updateGoal();
  $$('.vRoutes button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.v===cfg.route)));
 };
 function settings(){
  const duo=cfg.duo,d=S.rules.chemScope?chemistry.filtered(deck(),S.rules):deck(),count=available();
  const routes=rules.routes.map((r,i)=>`<button data-do="vRoute" data-v="${i}" class="vSky${i}" aria-pressed="${cfg.route===i}"><i></i><b>${r.name}</b><small>${r.level}</small></button>`).join('');
  const time=[0,10,15,20,30,45,60,90,120].map(sec=>choice(sec,sec?sec+' 秒':'不限时',cfg.seconds===sec)).join('');
  return `<div class="vRules">
   <button class="vBank" data-do="library" aria-haspopup="dialog">${icon('book')}<span><small>当前题库 · ${d.list.length} 题</small><b>${esc(d.name||'选择题库')}</b></span><em>更换 ${icon('right')}</em></button>
   ${duo?`<div class="vRoutes" role="group" aria-label="选择航线难度">${routes}</div>`:
    `<div class="vFlagBrief"><b>${art.pennant()} 夺旗规则</b><p>各组把答案写在纸上，同时亮出。老师揭晓后，点选答对的小组。</p><p>答对得 <strong>1</strong> 面旗。每组可在揭晓前扬帆一次，本题答对得 <strong>2</strong> 面旗。</p></div>`}
   <div class="vRoundLine"><label for="vGoal">${duo?'每人题数':'本局题数'}</label><div class="vNumber">${ib('vGoalStep','minus','减少一题','-1')}<input id="vGoal" type="text" value="${count?cfg.goal:0}" maxlength="5" inputmode="numeric" autocomplete="off" aria-describedby="vGoalHint">${ib('vGoalStep','plus','增加一题','1')}</div><button data-do="vGoalStep" data-v="max" class="vAllQ" ${count?'':'disabled'}>${count<d.list.length/(duo?2:1)&&count===5000?'上限':'全部'} ${count}</button></div>
   <div class="vRoundLine"><label for="vTimer">${duo?'每轮限时':'思考时间'}</label><select id="vTimer">${time}</select></div>
   <div class="vSetupHint">${duo?'每人答对得 1 星，两人都对再加 1 星。':'按旗数排名，同分并列。'}<br>${duo?'一人答错，可用星灯和搭档一起重试。':'老师判题、讲解和暂停时不计时。'}</div>
   <div class="vLaunch"><p id="vGoalHint" aria-live="polite"></p><button type="button" class="vStart" data-do="vStart">${duo?art.ship():art.pennant()}${duo?'一起出发':'开始夺旗'}</button></div>
  </div>`;
 }
 function refresh(){
  if(!cfg)return hall();
  mode=cfg.id;const duo=cfg.duo;
  if(!duo){shownGroups=readTeams();const allowed=new Set(shownGroups.map(t=>t.id));for(const id of cfg.excluded)if(!allowed.has(id))cfg.excluded.delete(id)}
  const n=available();if(n&&cfg.goal>n)cfg.goal=n;
  setView('voyage',`<main class="stage vSetup ${duo?'vSetupDuo':'vSetupFlags'}">
   <header class="topbar"><div class="vBack">${backBtn()}${btn('vHow',icon('help')+'<span>玩法说明</span>','toolbar-btn','','aria-label="玩法说明"')}</div>${ornament(activeMode().name)}${toolsBar(false)}</header>
   <div class="vSetupBody"><section id="vCast" class="vCast">${duo?heroScene():setTeams()}</section>${settings()}</div>
  </main>`);
  updateGoal();$('#vGoal').oninput=updateGoal;$('#vTimer').onchange=e=>{cfg.seconds=+e.target.value};
  if(!duo)$('#vSource').onchange=e=>onTeamSource(e.target.value);
 }
 function read(){
  if(screen!=='voyage'||!cfg||!updateGoal())return null;
  const names=cfg.duo?cfg.names.slice():selectedTeams().map(g=>g.name);
  if(new Set(names.map(norm)).size!==names.length||names.some(n=>!clean(n))){say('名字相同，请先修改');return null}
  const classLabel=cfg.source===quick?'临时分组':cfg.source===free?'自定义分组':S.classes.find(c=>c.id===cfg.source)?.label||'全班';
  return {names,classLabel,route:cfg.route,goal:cfg.goal,seconds:cfg.seconds,heroes:cfg.duo?cfg.heroes.slice():[]};
 }
 act.vHow=()=>{
  const intro=cfg.duo?`<h3>两人一起点亮星图</h3><p>每轮各做一道不同的题，都交卷后才揭晓。每人首次答对得 1 星，两人首次都对会合击，再得 1 星。每条航线的目标不同，答完所有轮次达到目标就能通关。</p>
  <h3>答错也能一起补救</h3><p>开局有 1 盏星灯，每累计合击 2 次补 1 盏，最多保留 2 盏。只有一人答对时，可以花 1 盏灯一起重试另一个人的题。援助答对补 1 星，首次错题仍会保留在战报中。援助单独计时。</p>
  <h3>同屏操作</h3><p>点英雄换将，点 1P、2P 设置选手。任意搭档都能合击。答题可用触屏、鼠标，或左侧 A S D F、右侧 J K L 分号键。排序与拼写按 Q 或 U 换键。老师点下一轮继续，按空格暂停。</p>`:
  `<h3>一块屏幕，全班参与</h3><p>按临时组号开局，或选择保存的分组。全员缺席的小组不参加。各组准备纸或小白板，看到大屏上的题后写下答案，老师统一喊亮牌。</p>
   <h3>举旗与扬帆</h3><p>每题答对得 1 面旗。每组有 1 次扬帆机会，揭晓前由老师点对应组名确认，点第二次可取消。扬帆答对得 2 面旗，答错用掉机会，不扣已得的旗。</p>
   <h3>老师判题</h3><p>点击揭晓或等倒计时结束，再点答对的组。可以先选全对，取消个别组。缺席设为本题不参加。确认后才能结算，记错可以修改。按旗数排名，同分并列，无人得旗时不排名。</p>`;
  panel(icon('help')+activeMode().name,`<div class="prose">${intro}<p>两种玩法只留课堂战报，不计入个人或团队总榜。</p></div>`,btn('close','明白了','primary'));
 };
 return {start,refresh,read,byId};
})();
