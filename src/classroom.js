// Launchers store only rules and a bank reference. The bank may have changed since the previous class.
const starts=[
 {id:'randomOne',title:'随堂点名',note:'抽一人 · 1 题',hero:'nova05',size:1,n:1,time:0},
 {id:'multi',title:'三人竞速',note:'每人 4 题',hero:'nova00',size:3,n:4,time:0,first:true},
 {id:'pairs',title:'配对热身',note:'双人 · 4 对',hero:'nova21',size:2,n:4,time:60},
 {id:'rush',title:'闪电抢答',note:'双人 · 6 题',hero:'nova13',size:2,n:6,time:90}
];
const launchModes=['randomOne','multi','pairs','rush','classic','solo','tug','grid','random'];
const launchName=id=>id==='random'?'随机双人 PK':id==='randomOne'?'单人抽答 / 指定':modeInfo(id).name;
let setup;
function planFor(s){
 const random=['random','randomOne'].includes(s.id),matching=s.id==='pairs';
 const bank=deckById(s.bank);
 const n=parseGoal(s.n,s.id);
 const rules={...S.rules,timer:s.time,[goalKey(s.id)]:n};
 if(matching)rules.pairSize=s.size;
 if(s.id==='multi')rules.partySize=s.size;
 if(canRace(s.id))rules.finish=s.first?'first':'score';
 const actual=bank&&n?questionCount(bank,rules,s.id):0;
 const unit=matching?'对':'题';
 const subject=matching||s.id==='multi'||s.id==='random'?'每人':s.id==='randomOne'||s.id==='rush'?'共':s.id==='solo'?'双方各':'每队';
 const count=subject+' '+actual+' '+unit;
 const condition=matching?s.size===1?'清空通关':'先消完获胜':canRace(s.id)?s.first?'先答完获胜，答错也计进度':'比总分':({rush:'同题抢答',solo:'挑战星核守卫',randomOne:'可随机抽取或指定一人',tug:'答对拉动旗帜',grid:'答对落子，三格连线'}[s.id]);
 const reason=!bank?'请先选择题库':!n?'请输入 '+goalMinimum(s.id)+' 至 '+maxGoal+' 的整数':!actual?matching?pairWarning:'题目不够，请切换题库或减少人数':actual<n?'题库不足，已调整为'+count:count;
 return {bank,n,rules,random,actual,reason,condition,unit};
}
function launchButton(){return '<button class="quickEntry" data-do="launch">'+icon('bolt')+'<span>教师快开</span></button>'}
act.launch=()=>{
 if(!deck().id)return act.library();
 const s=S.shortcut;
 const last=s&&launchModes.includes(s.id)&&deckById(s.bank);
 setup=last?{...s,bank:deck().id}:{...starts[0],preset:0,bank:deck().id};
 renderLaunch();
};
function renderLaunch(){
 const s=setup,plan=planFor(s),multi=s.id==='multi',matching=s.id==='pairs',hasSeats=multi||matching;
 const opts=(values,current,text)=>values.map(v=>`<option value="${esc(v)}" ${current===v?'selected':''}>${esc(text(v))}</option>`).join('');
 const cards=starts.map((c,i)=>`<button class="fastCard" data-do="preset" data-v="${i}" aria-pressed="${s.preset===i}">
 <i class="art ${c.hero}"></i><b>${c.title}</b><small>${c.note}</small></button>`).join('');
 const menu=decks().map(d=>`<option value="${esc(d.id)}" ${s.bank===d.id?'selected':''}>${esc(d.name)}　·　${d.list.length} 题</option>`);
 const field=(title,html,cls='')=>`<label class="${cls}"><span>${title}</span>${html}</label>`;
 const players=multi?idxList(10).map(x=>x+3):[1,2,3,4];
 const start=plan.random?'进入点名':'直接开局';
 panel(icon('bolt')+'教师快开',`<div class="fastCards">${cards}</div>
 <div class="fastForm">
 ${field('本局题库','<select id="fastBank">'+menu.join('')+'</select>','fastBank')}
 ${field('玩法','<select id="fastMode">'+opts(launchModes,s.id,launchName)+'</select>','fastMode')}
 ${field(matching?'每人目标':s.id==='rush'?'抢答题数':s.id==='randomOne'?'单人题数':s.id==='classic'||s.id==='grid'||s.id==='tug'?'每队题数':'每人题数',`<div class="fastN"><input id="fastN" inputmode="numeric" maxlength="5" value="${esc(s.n)}" autocomplete="off"><span>${plan.unit}</span></div>`)}
 ${field('整场时间','<select id="fastTime">'+opts([0,60,90,120,180],s.time,t=>t===0?'不限时':t>=120?t/60+' 分钟':t+' 秒')+'</select>')}
 ${hasSeats?field('上场人数','<select id="fastSeats">'+opts(players,s.size,n=>n+' 人')+'</select>'):''}
 ${canRace(s.id)?field('胜负规则','<select id="fastWin">'+opts(['score','first'],s.first?'first':'score',v=>ruleName(v==='first'))+'</select>'):''}
 </div>
 <div class="fastReadout" aria-live="polite"></div>
 <div class="fastTip">${s.id==='solo'&&s.student?'本局选手 · '+esc(s.student)+'　':plan.random&&S.roll?.classTitle?'当前班级 · '+esc(S.roll.classTitle)+'　':''}${plan.random?'点名后再开始，本轮上场进度与随机 PK 共用。':'直接开局沿用当前阵容，倒计时结束后开始答题。'}下次快开会记住本次设置。</div>`,
 btn('close','取消','subtle')+rosterEntry('quick')+'<i class="fill"></i>'+(plan.random?'':btn('useLaunch','先选英雄','','pick'))+btn('useLaunch',icon('play')+start,'primary','start'),{size:'fastWindow'});
 function refresh(){
  const next=planFor(s),el=$('.fastReadout');
  el.classList.toggle('warn',next.actual!==next.n||!next.actual);
  el.innerHTML=icon('book')+'<b>'+next.reason+'</b><span>'+next.condition+'</span>';
  $$('[data-do=useLaunch]').forEach(b=>b.disabled=!next.actual);
 }
 function resetCard(){
  delete s.preset;$$('.fastCard').forEach(b=>b.setAttribute('aria-pressed','false'));refresh();
 }
 $('#fastN').oninput=e=>{s.n=e.target.value;resetCard()};
 $('#fastBank').onchange=e=>{s.bank=e.target.value;refresh()};
 $('#fastTime').onchange=e=>{s.time=+e.target.value;resetCard()};
 if(hasSeats)$('#fastSeats').onchange=e=>{s.size=+e.target.value;resetCard()};
 if(canRace(s.id))$('#fastWin').onchange=e=>{s.first=e.target.value==='first';resetCard()};
 $('#fastMode').onchange=e=>{
  const id=e.target.value;playCue('mode',launchModes.indexOf(id));
  setup={id,bank:s.bank,n:requestedGoal(S.rules,id),size:seatCount(S.rules,id),time:S.rules.timer,first:racing(id)};
  if(id==='randomOne'||id==='random')setup.size=id==='randomOne'?1:2;
  renderLaunch();
 };
 refresh();
}
act.preset=i=>{playCue('mode',+i);setup={...starts[i],preset:+i,bank:setup.bank};renderLaunch()};
act.useLaunch=how=>{
 if(!setup||!$('#fastN')||!modal.open)return;
 const s=setup,{bank,rules,random,actual,n}=planFor(s);if(!actual)return;
 if(s.id==='random'&&drawNames(rollData()).list.length<2)return say('名单只有一人，请先在「随机 PK」中添加同学');
 S.current=bank.id;S.rules=rules;S.shortcut={id:s.id,bank:s.bank,n,first:!!s.first,time:s.time,size:s.size,preset:s.preset};
 draftFirst=S.nextFirst===1?1:0;mode=s.id;soloName=s.id==='solo'?s.student||'':'';pair=null;pairCounted=false;
 if(random)rollData().single=mode==='randomOne';
 save();setup=null;dismiss();
 if(random)return drawRoom();
 if(how==='pick'||(distinctPick()&&S.teams[0].hero===S.teams[1].hero))return home();
 begin();
};

// Project anonymised questions. Repeated errors on the same answer share one teaching card.
function teachingList(r){
 const index=reportIndex(r);
 if(index.lessons)return index.lessons;
 const groups=new Map();
 for(const {i,n} of index.wrong){
  if(r.mode==='solo'&&i===1)continue;
  const q=r.sides[i].log[n],key=JSON.stringify([q.prompt,q.answer]);
  let row=groups.get(key);
  if(!row){
   row={prompt:q.prompt,answer:q.answer,tag:q.tag,note:q.note||'',choices:new Set(),count:0,
     options:(q.options||[]).filter(a=>a!==q.answer).slice(0,3)};
   groups.set(key,row);
  }
  row.count++;
  if(q.chosen)row.choices.add(q.chosen);
 }
 return index.lessons=Array.from(groups.values()).sort((a,b)=>b.count-a.count);
}
function lectureButton(r){return reportIndex(r).studentErrors?btn('lecture',icon('book')+'错题讲评','lectureBtn'):''}
function openLecture(r,back){
 const rows=teachingList(r);if(!rows.length)return;
 let n=0,shown=false;
 function present(){
  const row=rows[n],wrong=Array.from(row.choices).map(esc).join('、');
  panel(icon('book')+'错题讲评',`<div class="lessonBoard">
   <div class="lessonMeta"><span>${esc(row.tag||'课堂复习')}</span>第 ${n+1} / ${rows.length} 题<b>答错或跳过 ${row.count} 次</b></div>
   <div class="lessonQuestion">${esc(row.prompt)}</div>
   <div class="lessonAnswer">${shown?`<small>正确答案</small><b>${esc(row.answer)}</b>${row.note?'<p>'+esc(row.note)+'</p>':''}${wrong?'<p class="lessonErrors">易错回答　'+wrong+'</p>':''}`:btn('reveal',icon('spark')+'揭晓答案','primary')}</div>
  </div>`,btn('saveMistakes',icon('download')+'导出错题','subtle')+'<i class="fill"></i>'+btn('lectureStep','上一题','',-1,n?'':'disabled')+(shown?btn('reveal','隐藏答案'):'')+(n+1<rows.length?btn('lectureStep','下一题','primary',1):btn('close','结束讲评','primary')),{size:'lessonWindow',close:back});
 }
 act.reveal=()=>{shown=!shown;present()};
 act.lectureStep=d=>{
  const next=n+Number(d);if(next<0||next>=rows.length)return;
  n=next;shown=false;present();
 };
 act.saveMistakes=()=>{
  const data=[columns,...rows.map(({prompt,answer,options,note})=>[prompt,answer,options[0]||'',options[1]||'',options[2]||'',note])];
  exportWorkbook('星穹对决-课堂错题',data);
 };
 present();
}
document.addEventListener('keydown',e=>{
 if(!modal.open||!modal.classList.contains('lessonWindow')||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
 const key=e.code;
 if(!['ArrowLeft','ArrowRight','Space'].includes(key))return;
 e.preventDefault();if(e.repeat)return;
 if(key==='Space')act.reveal();
 else if(modal.querySelector(`[data-do="lectureStep"][data-v="${key==='ArrowLeft'?-1:1}"]:enabled`))act.lectureStep(key==='ArrowLeft'?-1:1);
});
