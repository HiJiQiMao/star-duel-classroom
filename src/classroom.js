// Launchers store only rules and a bank reference. The bank may have changed since the previous class.
const starts=[
 {id:'randomOne',title:'随堂点名',note:'抽一人 · 1 题',hero:'nova05',size:1,n:1,time:0},
 {id:'multi',title:'三人对战',note:'每人 4 题',hero:'nova00',size:3,n:4,time:0},
 {id:'pairs',title:'配对热身',note:'双人 · 4 对',hero:'nova21',size:2,n:4,time:60},
 {id:'rush',title:'闪电抢答',note:'双人 · 6 题',hero:'nova13',size:2,n:6,time:90}
];
const launchModes=['randomOne','multi','pairs','rush','relay','classic','solo','tug','grid','gomoku','chaos','random','bomb'];
const launchName=id=>id==='random'?'随机双人 PK':id==='randomOne'?'单人抽答 / 指定':modeInfo(id).name;
let setup;
function planFor(s){
 const random=['random','randomOne'].includes(s.id),matching=s.id==='pairs';
 const bank=deckById(s.bank);
 const n=parseGoal(s.n,s.id);
 const rules={...S.rules,[goalKey(s.id)]:n};
 if(s.id!=='bomb')rules.timer=s.time;
 if(matching)rules.pairSize=s.size;
 if(s.id==='multi')rules.partySize=s.size;
 // Presets and old shortcuts must respect the teacher's current scoring rule.
 const actual=bank&&n?questionCount(bank,rules,s.id):0;
 const unit=matching?'对':'题';
 const subject=s.id==='bomb'?'全班':s.id==='randomOne'||s.id==='rush'?'共':matching||s.id==='multi'||s.id==='random'||s.line?'每人':s.id==='solo'?'双方各':'每队';
 const count=subject+' '+actual+' '+unit;
 const condition=lifeEnabled(s.id,rules)?'血量归零结束，未清零比剩余血量':matching?s.size===1?'清空通关':'先消完获胜':canRace(s.id)?scoreHint(perfectWinEnabled(s.id)):({bomb:'答对传花，答错继续答',rush:'同题抢答 · 比总分',relay:rules.relayRule==='hp'?'个人选将 · 比全队剩余血量':'共用英雄 · 先比人数再比分',solo:'挑战星核守卫 · 比总分',randomOne:'可随机抽取或指定一人',tug:'答对拉动旗帜',grid:'答对落子，三格连线',gomoku:'答对落子，五子连珠',chaos:'可选开局抽卡和定时补给'}[s.id]);
 const reason=!bank?'请先选择题库':!n?'请输入 '+goalMinimum(s.id)+' 至 '+maxGoal+' 的整数':!actual?matching?pairIssue(bank):'题目不够，请切换题库或减少人数':actual<n?'题库不足，已调整为'+count:count;
 return {bank,n,rules,random,actual,reason,condition,unit};
}
function launchButton(){return '<button class="quickEntry" data-do="launch">'+icon('bolt')+'<span>教师快开</span></button>'}
act.launch=()=>{
 if(!deck().id)return act.library();
 const s=S.shortcut;
 const last=s&&launchModes.includes(s.id)&&deckById(s.bank);
 setup=last?{...s,bank:deck().id}:{...starts[0],preset:0,bank:deck().id};
 if(setup.id==='bomb')setup.n=requestedGoal(S.rules,setup.id);
 renderLaunch();
};
function renderLaunch(){
 const s=setup,plan=planFor(s),multi=s.id==='multi',matching=s.id==='pairs',hasSeats=multi||matching;
 // Old shortcuts stored the duel timer here, including 0 for unlimited play.
 const flower=s.id==='bomb'?bombOptions():null;
 if(flower)s.time=flower.time;
 const opts=(values,current,text)=>values.map(v=>`<option value="${esc(v)}" ${current===v?'selected':''}>${esc(text(v))}</option>`).join('');
 const cards=starts.map((c,i)=>`<button class="fastCard" data-do="preset" data-v="${i}" aria-pressed="${s.preset===i}">
 <i class="art ${c.hero}"></i><b>${c.title}</b><small>${c.note}</small></button>`).join('');
 const menu=decks().map(d=>`<option value="${esc(d.id)}" ${s.bank===d.id?'selected':''}>${esc(d.name)}　·　${d.list.length} 题</option>`);
 const field=(title,html,cls='')=>`<label class="${cls}"><span>${title}</span>${html}</label>`;
 const players=multi?idxList(10).map(x=>x+3):[1,2,3,4];
 const start=plan.random?'进入点名':'直接开局';
 const times=flower?opts(bombTimes,s.time,bombTimeLabel):opts([0,60,90,120,180],s.time,t=>t===0?'不限时':t>=120?t/60+' 分钟':t+' 秒');
 const lineup=flower?'':s.id==='relay'?btn('manageGroups',icon('people')+'车轮战分组','sm','quick')+btn('quickTeams','选择队伍','sm'):
  supportsLineup(s.id)?btn('quickLine','个人对战','sm')+btn('quickTeams','团队对战','sm'):
  s.id==='solo'?btn('quickLine','指定选手','sm'):rosterEntry('quick');
 const configure=plan.random?'':btn('useLaunch',flower?'传花设置':'先选英雄','','pick');
 const tip=flower?`击鼓传花 · ${esc(flower.source.label)} · ${bombPasses[flower.pass]}。点「传花设置」可更换参与者或调整趣味惩罚。`:
  (s.id==='relay'||supportsLineup(s.id)?esc(contestLabel(s.id,0,s.line||null,s.temp||null))+' 对 '+esc(contestLabel(s.id,1,s.line||null,s.temp||null))+'　':s.id==='solo'?'本局选手 · '+esc(s.student||'1 号选手')+'　':plan.random&&S.roll?.classTitle?'当前班级 · '+esc(S.roll.classTitle)+'　':'')+
  (plan.random?'点名后再开始，本轮上场进度与随机 PK 共用。':'直接开局沿用当前阵容，倒计时结束后开始答题。')+(s.temp?tempHint(s.temp)+'。':'快开记住规则，不保存临时选手。');
 panel(icon('bolt')+'教师快开',`<div class="fastCards">${cards}</div>
 <div class="fastForm">
 ${field('本局题库','<select id="fastBank">'+menu.join('')+'</select>','fastBank')}
 ${field('玩法','<select id="fastMode">'+opts(launchModes,s.id,launchName)+'<option value="silk">星穹衣橱 · 进入选人</option></select>','fastMode')}
 ${field(flower?'全班答对':matching?'每人目标':s.id==='rush'?'抢答题数':s.id==='randomOne'?'单人题数':!s.line&&['classic','grid','tug','relay','gomoku','chaos'].includes(s.id)?'每队题数':'每人题数',`<div class="fastN"><input id="fastN" inputmode="numeric" maxlength="5" value="${esc(s.n)}" autocomplete="off"><span>${plan.unit}</span></div>`)}
 ${field(flower?'传花限时':'整场时间','<select id="fastTime">'+times+'</select>')}
 ${hasSeats?field('上场人数','<select id="fastSeats">'+opts(players,s.size,n=>n+' 人')+'</select>'):''}
 </div>
 <div class="fastReadout" aria-live="polite"></div>
 <div class="fastTip">${tip}</div>`,
 btn('close','取消','subtle')+lineup+'<i class="fill"></i>'+configure+(multi?btn('useLaunch','分批上场','launchBatches','batches'):'')+btn('useLaunch',icon('play')+start,'primary','start'),{size:'fastWindow'});
 function refresh(){
  const next=planFor(s),el=$('.fastReadout');
  el.classList.toggle('warn',next.actual!==next.n||!next.actual);
  el.innerHTML=icon('book')+'<b>'+next.reason+'</b><span>'+next.condition+'</span>';
  if(multi){
   const batch=$('.launchBatches');batch.hidden=s.size<5;
   if(!batch.hidden)el.querySelector('span').textContent='同屏可直接开局 · 分批每场最多 4 人，统一比总分';
  }
  $$('[data-do=useLaunch]').forEach(b=>b.disabled=!next.actual);
 }
 function resetCard(){
  delete s.preset;$$('.fastCard').forEach(b=>b.setAttribute('aria-pressed','false'));refresh();
 }
 $('#fastN').oninput=e=>{s.n=e.target.value;resetCard()};
 $('#fastBank').onchange=e=>{s.bank=e.target.value;refresh()};
 $('#fastTime').onchange=e=>{s.time=+e.target.value;resetCard()};
 if(hasSeats)$('#fastSeats').onchange=e=>{s.size=+e.target.value;resetCard()};
 $('#fastMode').onchange=e=>{
  const id=e.target.value;
  // The wardrobe owns its rules. Carry the selected teaching material over
  // without replacing the last classic shortcut, teams or hero positions.
  if(id==='silk'){
   if(deckById(s.bank)&&S.current!==s.bank){S.current=s.bank;save()}
   setup=null;dismiss();return act.silkSetup();
  }
  playCue('mode',launchModes.indexOf(id));
  setup={id,bank:s.bank,n:requestedGoal(S.rules,id),size:seatCount(S.rules,id),time:S.rules.timer};
  if(id==='randomOne'||id==='random')setup.size=id==='randomOne'?1:2;
  renderLaunch();
 };
 refresh();
}
act.preset=i=>{playCue('mode',+i);setup={...starts[i],preset:+i,bank:setup.bank};renderLaunch()};
act.useLaunch=how=>{
 if(!setup||!$('#fastN')||!modal.open)return;
 const s=setup,{bank,rules,random,actual,n}=planFor(s);if(!actual)return;
 if(random){
  try{drawNames({...rollData(),single:s.id==='randomOne'})}catch(err){return say(err.message)}
 }
 if(s.id==='bomb'){
  if(how!=='pick'&&!bombReady())return;
  S.bombSettings={...S.bombSettings,time:s.time};
 }
 S.current=bank.id;S.rules=rules;S.shortcut={id:s.id,bank:s.bank,n,time:s.time,size:s.size,preset:s.preset};
 draftFirst=S.nextFirst===1?1:0;mode=s.id;duelPlayers=s.line||null;matchTeams=s.temp||null;soloName=s.id==='solo'?s.student||'':'';soloClass=soloName?s.studentClass:null;pair=null;pairCounted=false;
 if(random)rollData().single=mode==='randomOne';
 save();setup=null;dismiss();
 if(random)return drawRoom();
 if(how==='batches'&&s.id==='multi'&&s.size>=5)return batches.open();
 if(how==='pick'||(distinctPick()&&!personalRelay()&&S.teams[0].hero===S.teams[1].hero))return home();
 begin();
};
