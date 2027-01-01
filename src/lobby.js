let rosterPage=[0,0],locked=[false,false],previewStamp=[-1000,-1000];
const mark=`<svg class="crest" viewBox="0 0 72 64" aria-hidden="true"><g fill="currentColor"><path d="m35 4 11 20-10 22-11-22zM4 14l16 6 10 24L13 33l7-1zm64 0-16 6-10 24 17-11-7-1zM16 40l14 8 6 12 6-12 14-8-20 9z"/></g><path d="m36 15 4 10-4 10-4-10z" fill="#713939"/></svg>`;
function mast(){return `<div class="wordmark">${mark}<b>星穹对决</b></div>`}
function ornament(s){
 const title=s==='选择英雄'&&typeof starBridge!=='undefined'&&starBridge?.title;
 return `<div class="ornament"><i></i><h1${title?' style="max-width:35vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(title)+'"':''}>${title?esc(title):s}</h1><i></i></div>`;
}
function podium(){return `<span class="summon" aria-hidden="true"><i class="aura"></i><i class="disc"><b></b><em></em></i><i class="radius"></i></span>`}
function displayHero(i,t){
 const h=heroOf(mode==='solo'?sideData(i):t,i),k=spellOf(h);
 return `<div class="heroArea" style="--pick-light:${k.light};--pick-hue:${k.color}"><button aria-label="${esc(h.name)}，点击预览${k.name}" class="stand ${h.img?'':'hasArt'}" data-do="trySkill" data-v="${i}">${h.img?podium():''}<span class="rig enter">${puppet(h)}</span></button>
 <div class="legend"><span class="heroTitle ${h.img?'user':''}">${esc(h.name)}</span><button class="skillChip" style="--kit:${k.light};--deep:${k.color}" data-do="trySkill" data-v="${i}" title="点击预览大招"><i>${icon(k.ico)}</i>${k.name}${icon('play')}</button></div></div>`;
}
function waitingPick(i){return distinctPick()&&i!==draftFirst&&!locked[draftFirst]}
function taken(i,id){
 if(!distinctPick()||!locked[1-i])return false;
 if(personalRelay())return relayDraft[1-i].runners.some(r=>r.hero===id);
 return heroOf(S.teams[1-i],1-i).id===id;
}
function draftPlayer(i){return personalRelay()?relaySelection(i):S.teams[i]}
function barMarkup(i){
 const selected=heroOf(draftPlayer(i),i),page=rosterPage[i],disabled=locked[i]||waitingPick(i)?'disabled':'';
 const arrow=dir=>`<button data-do="realm" data-v="${i}:${dir}" aria-label="${sideLabel[i]}${dir<0?'上一组':'下一组'}英雄" ${disabled}>${icon('right')}</button>`;
 const cells=realmHeroes[page].map(h=>{
  const unavailable=taken(i,h.id),on=h===selected;
  return `<button class="slot ${on?'on':''} ${unavailable?'taken':''}" aria-pressed="${on}" style="--slot:${h.color}" title="${h.name} · ${h.spell}" aria-label="${sideLabel[i]}选择${h.name}" data-do="pick" data-v="${i}:${h.id}" ${unavailable?'disabled':disabled}>${portrait(h)}<small>${unavailable?'已选':h.name}</small>${on?`<span>${icon('check')}</span>`:''}</button>`;
 }).join('');
 return `<div class="realmNav">${arrow(-1)}<b aria-live="polite">${realms[page]}</b>${arrow(1)}</div>
 <div class="realmDots" aria-hidden="true">${realms.map((_,n)=>`<i class="${n===page?'active':''}"></i>`).join('')}</div>
 <div class="portraits">${cells}</div>
 <div class="rosterTools"><button aria-label="${sideLabel[i]}随机选择英雄" data-do="surprise" data-v="${i}" ${disabled}>${icon('swap')}随机</button><button class="${selected.img?'pickedCustom':''}" aria-label="${sideLabel[i]}上传或管理英雄" data-do="moreHeroes" data-v="${i}" ${disabled}>${icon('upload')}上传</button></div>`;
}
act.realm=v=>{
 const [i,d]=v.split(':').map(Number);if(screen!=='home'||locked[i]||waitingPick(i))return;
 rosterPage[i]=(rosterPage[i]+d+realms.length)%realms.length;
 $(`.camp.c${i} .rosterBar`).innerHTML=barMarkup(i);playCue('page',d);
};
act.surprise=v=>{
 const i=+v;if(screen!=='home'||locked[i]||waitingPick(i))return;
 const candidates=starters.filter(h=>h.id!==draftPlayer(i).hero&&!taken(i,h.id));
 if(!candidates.length)return say('已选中当前可用的英雄');
 choose(i,candidates[Math.floor(Math.random()*candidates.length)].id,'random');
};
function teamMarkup(t,i){
 if(mode==='solo'&&i===1)return `<section class="camp c${i} soloBoss" data-side="${i}"><div class="teamSign"><i>AI</i><b>星核守卫</b><span class="soloBossTag">自动作答</span></div><div class="onstage">${displayHero(i,sideData(i))}</div><div class="rosterBar soloBossBar" data-rule="${lifeEnabled()?'血量归零结束':'最终比总分'}"><span>${icon('bolt')}系统对手 · 会自动答题</span></div><button data-do="lock" data-v="${i}" class="lock" disabled>${icon('check')}已准备</button></section>`;
 const tag=mode==='random'?'div':'button';
 return `<section class="camp c${i}" data-side="${i}"><${tag} class="teamSign" ${tag==='button'?`data-do="${mode==='relay'?'lineTeams':'lineSeat'}" data-v="${i}"`:''}><i>${i+1}P</i><b>${esc(matchLabel(i))}</b>${tag==='button'?icon('edit'):''}</${tag}>${personalRelay()?relaySeats(i):''}<div class="onstage">${displayHero(i,draftPlayer(i))}</div><div class="rosterBar">${barMarkup(i)}</div><button data-do="lock" data-v="${i}" class="lock" aria-pressed="false">${lockLabel(i)}</button></section>`;
}
function lockLabel(i){return waitingPick(i)?`${icon('clock')}等${sideLabel[draftFirst]}先选`:locked[i]?`${icon('check')}已锁定 <small>点击取消</small>`:`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/></svg>锁定${personalRelay()?'阵容':'英雄'}`}
function home(){
 stopGame();if(mode==='bomb')return bombLobby();if(mode==='boss')return bossLobby();if(mode==='randomOne'&&!pair)return drawRoom();if(usesSeats())return partyLobby();stopRolling();previewStamp=[-1000,-1000];locked=mode==='solo'?[false,true]:[false,false];if(mode==='random'&&!pair)return drawRoom();
 if(personalRelay())useRelayDraft(relayTeams());
 rosterPage=S.teams.map((t,i)=>heroOf(draftPlayer(i),i).group??0);
 cinema.warm();
 const m=activeMode();
 setView('home',`<div class="stage lobby draft${personalRelay()?' personalRelay':''}${mode==='relay'||supportsLineup(mode)||mode==='solo'?' relayDraft':''}"><header class="topbar">${mode==='random'?backBtn('rollBack','返回抽人'):backBtn()}${ornament('选择英雄')}${toolsBar()}</header>
 <div class="draftBar${mode==='relay'?' relayBar':''}">${mode==='relay'?relayRuleButtons():`<b>${icon(m.icon)}${m.name}</b>`}<span>${modeHint()}</span>${teamModeSwitcherMarkup()}${funModeSwitcherMarkup()}<div class="draftOptions">${mode==='solo'?'<span class="soloPickLabel">单人自由选将</span>':['自由选将','轮流选将'].map((name,i)=>btn('pickStyle',name,+distinctPick()===i?'selected':'',i,`aria-pressed="${+distinctPick()===i}"`)).join('')}${distinctPick()||mode==='grid'||mode==='gomoku'?btn('switchFirst',icon('swap')+sideLabel[draftFirst]+'先手','firstSide'):''}</div></div>
 ${relayConfigBarMarkup()}${lineupBar()}
 <div class="lineUp">${S.teams.map(teamMarkup).join('')}<div class="cross" aria-hidden="true"><i></i><b>VS</b></div></div>${dock()}</div>`);
 bindRelaySetupBar();
 syncPick(0,false);
 if(mode!=='solo')syncPick(1,false);
 ringStage.warmDraft();
}
act.home=home;
act.pickStyle=v=>{if(+v===+distinctPick())return;S.rules.draft=+v?'turn':'free';playCue('switch',+v);save();refreshSetup()};
act.switchFirst=()=>{draftFirst=1-draftFirst;playCue('switch',draftFirst);home()};
function choose(i,id,cue='hero'){
 if(usesSeats())return partyChoose(i,id);
 if(screen!=='home'||locked[i]||waitingPick(i))return;
 if(personalRelay()&&!relayDraft[i].runners.length)return say('请选择有在场成员的队伍');
 if(taken(i,id))return say('这位英雄已被对方锁定，请换一位');
 const t=draftPlayer(i);if(t.hero===id)return preview(i);
 const oldPage=rosterPage[i];clearCaster(i);t.hero=id;rosterPage[i]=heroOf(t,i).group??rosterPage[i];
 if(personalRelay())relayPicks.set(t.key,id);
 else saveSelection();
 previewStamp[i]=-1000;const parent=$(`.camp.c${i}`);
 if(personalRelay())parent.querySelector('.relaySeats').outerHTML=relaySeats(i);
 parent.querySelector('.onstage').innerHTML=displayHero(i,t);
 const changedPage=oldPage!==rosterPage[i];
 if(changedPage)parent.querySelector('.rosterBar').innerHTML=barMarkup(i);
 else{
  const bar=parent.querySelector('.rosterBar');
  for(const slot of bar.querySelectorAll('.slot[data-do="pick"]')){
   const selected=slot.dataset.v===i+':'+id;
   if(slot.classList.contains('on')===selected)continue;
   slot.classList.toggle('on',selected);slot.setAttribute('aria-pressed',selected);
   if(selected)slot.insertAdjacentHTML('beforeend','<span>'+icon('check')+'</span>');
   else slot.lastElementChild?.matches('span')&&slot.lastElementChild.remove();
  }
  bar.querySelector('[data-do="moreHeroes"]')?.classList.toggle('pickedCustom',!!heroOf(t,i).img);
 }
 if(cue)playCue(cue,heroOf(t,i).kit);sparkAt(parent.querySelector('.rig'),i,heroOf(t,i).kit);
 ringStage.warmDraft();
}
act.pick=v=>{const [s,id]=v.split(':');choose(+s,id)};
function syncPick(i,redraw=true){
 const p=$(`.camp.c${i}`),b=p.querySelector('.lock');
 p.classList.toggle('locked',locked[i]);p.classList.toggle('waiting',waitingPick(i));b.disabled=waitingPick(i);b.setAttribute('aria-pressed',locked[i]);b.innerHTML=lockLabel(i);
 if(personalRelay()&&redraw)p.querySelector('.relaySeats').outerHTML=relaySeats(i);
 if(redraw)p.querySelector('.rosterBar').innerHTML=barMarkup(i);
}
act.lock=v=>{
 const i=+v;if(screen!=='home'||mode==='solo'&&i===1||waitingPick(i)||taken(i,heroOf(draftPlayer(i),i).id))return;
 if(personalRelay()){
  if(!relayDraft[i].runners.length)return say('有队伍没有在场成员，请换队或更新分组');
  if(distinctPick()&&i===draftFirst&&!locked[i]){
   if(!separateRelayHeroes(relayDraft,i))return say('请给对方留一位英雄，或切换自由选将');
   rememberRelayPicks(relayDraft[1-i]);
  }
 }
 locked[i]=!locked[i];
 // The last lock replaces this whole view synchronously. Avoid rendering and
 // measuring another portrait rail and a glow that would never reach the screen.
 if(locked.every(Boolean)&&deck().id)return begin();
 syncPick(i,false);
 if(personalRelay())$(`.camp.c${i} .relaySeats`).outerHTML=relaySeats(i);
 // Locking changes availability only. Reuse the decoded portraits and focus.
 for(const button of $$('.camp.c'+i+' .rosterBar button'))button.disabled=locked[i]||button.classList.contains('taken');
 if(locked[i]){heroSeal($(`.camp.c${i}`));playCue('lock');sparkAt($(`.camp.c${i} .rig`),i,heroOf(draftPlayer(i),i).kit)}else playCue('release');
 if(locked.every(Boolean))return begin();
 if(distinctPick()){
  const other=1-i;
  if(personalRelay()){
   if(!locked[i])locked[other]=false;
   syncPick(other,false);refreshRelaySeat(other);return;
  }
  if(taken(other,heroOf(S.teams[other],other).id))choose(other,(realmHeroes[rosterPage[other]].find(h=>!taken(other,h.id))||starters.find(h=>!taken(other,h.id))).id,null);
  syncPick(other);
 }
};
function preview(i){
 if(screen!=='home'||performance.now()-previewStamp[i]<920)return;previewStamp[i]=performance.now();
 openSkillTrial([0,1].map(n=>heroOf(sideData(n),n)),i);
}
act.trySkill=v=>preview(+v);
act.help=explain;
let options;
act.rules=()=>{options={...S.rules,motion:S.motion,announcer:rally.lang(),lowReach:S.lowReach===true};goalTouched=false;goalDraft=String(requestedGoal(options,mode));rulesForm()};
function whiteboardRow(row){
 return row('lowReach','白板操作高度','多人 PK 和消消乐并排站立时可调低按钮，方便小朋友够到。小窗口自动适配。',[[false,'标准'],[true,'低位']]);
}
function motionRow(row){
 const hint=options.motion==='lite'?'减少人物动作和特效，适合运行较慢的设备。':'播放完整的人物动作和技能特效。';
 return row('heroStyle','人物画风','记住本机选择，所有对局共用。',HERO_STYLES)+
  row('motion','动画特效',hint,[['full','完整'],['lite','轻量']]);
}
function settingsFooter(){
 return btn('practiceSettings',icon('flame')+'保存并进入演武场','subtle')+'<i class="fill"></i>'+btn('close','取消')+btn('saveRules','确定','primary');
}
function chemistrySettings(row){
 const d=deck(),data=chemistry.info(d);
 if(!data.count)return '';
 const names=data.names,selected=chemistry.selections(d,options).filter(v=>names.includes(v));
 const count=chemistry.filtered(d,options).list.length;
 const unit=(v,i,on)=>btn('chemScope',esc(v),'pick '+(on?'active':''),i,'aria-pressed="'+on+'"');
 const groups=names.length?`<div class="fieldrow"><div><b>化学单元</b><p>${selected.length?'仅抽所选单元':'全部题型'} · ${count} 题</p></div><div class="chemUnitList">${unit('全部',-1,!selected.length)}${names.map((v,i)=>unit(v,i,selected.includes(v))).join('')}</div></div>`:'';
 return row('chemLevel','化学方程式','基础给出条件，标准需选条件和符号，挑战再填配平系数。',Object.entries(chemistry.labels))+
  row('chemBoard','生成物面板','分组时每组最多 3 题，固定 8 个选项。完整面板可翻页。',[['group','分组 8 项'],['full','完整面板']])+groups;
}
act.chemScope=v=>{
 const d=deck(),name=chemistry.info(d).names[+v],chosen=new Set(chemistry.selections(d,options));
 if(!name)chosen.clear();else if(chosen.has(name))chosen.delete(name);else chosen.add(name);
 if(chosen.size)options.chemScope={id:d.id,units:[...chosen]};else delete options.chemScope;
 rulesForm();
};
function rulesForm(){
 const row=(key,title,hint,values)=>`<div class="fieldrow"><div><b>${title}</b><p>${hint}</p></div><div class="choices">${values.map(([v,t])=>btn('setRule',t,'pick '+(v===options[key]?'active':''),key+':'+JSON.stringify(v),`aria-pressed="${v===options[key]}"`)).join('')}</div></div>`;
 if(mode==='pairs'){pairRules(row);bindGoal();return}
 const single=mode==='randomOne',peopleMode=single||useIndividuals()||['random','multi','solo'].includes(mode);
 const goalTitle=single?'单人题数':screen==='modes'?'题数上限':mode==='rush'?'抢答题数':peopleMode?'每人题数':'每队题数';
 const rule=duelKey(screen==='modes'?'classic':mode),classic=rule==='duelFinish';
 const hint=options[rule]==='hp'?lifeHint+'。清零即胜，否则比剩余血量。':options[rule]==='first'?'首位全对者立即获胜。无人全对时比总分。':'答完或到时比总分，同分平局。';
 panel(icon('gear')+'对局设置',[
  goalControl(goalTitle),chemistrySettings(row),
  row('timer','整场时间','开场倒计时结束后开始。',[[60,'60 秒'],[90,'90 秒'],[120,'2 分钟'],[180,'3 分钟'],[0,'不限时']]),
  rule?row(rule,classic?'经典与随机双人':mode==='rush'?'抢答胜负':'单人对战胜负',hint,[['hp','血量对战'],['score','比总分'],...(classic?[['first','满分即胜']]:[])]):'',
  screen==='modes'||mode==='multi'?row('finish','多人 PK','分批上场统一比总分。',[['score','比总分'],['first','满分即胜']]):'',
  screen==='modes'||mode==='relay'?row('relayRule','团队车轮战',options.relayRule==='hp'?'每人选择英雄。全队血量清零即负，题尽或到时比全队剩余血量，同血平局。':'每队共用英雄。先比剩余人数，人数相同再比得分。',[['hp','个人选将 · 比血量'],['classic','原玩法']]):'',
  screen==='modes'||mode==='multi'?whiteboardRow(row):'',
  row('pace','答案停留','调慢可留出讲解时间。',[[.75,'快速'],[1,'标准'],[2,'慢速']]),
  peopleMode||mode==='relay'?'':row('turns','队员轮换','按照名单顺序轮换答题，随机 PK 由抽中的同学作答。',[[false,'自由答题'],[true,'一人一题']]),
  row('announcer','语音播报','战斗播报需要同时开启劲爆模式和音效。招式名始终显示中文。',[['zh','中文'],['en','英文'],['off','关闭']]),
  motionRow(row)
 ].join(''),settingsFooter(),{keep:true,size:'settingsDialog',tools:passwordButton()});
 bindGoal();
}
act.setRule=v=>{
 const [k,n]=v.split(':');
 if(k===goalKey(mode))return setGoalDraft(n);
 options[k]=JSON.parse(n);rulesForm();
};
act.practiceSettings=()=>act.saveRules('dojo');
act.saveRules=where=>{
 const value=parseGoal($('#customGoal').value,mode);if(value===null)return;
 // Opening matching with a one-question quiz should not silently change the quiz.
 if(mode!=='pairs'||value!==2||options.goal!==1||goalTouched)options[goalKey(mode)]=value;
 const {motion,announcer,lowReach,...rules}=options;
 S.lowReach=lowReach;
 S.announcer=announcer;rally.stop();
 S.rules=rules;syncMotion(motion);save();
 if(where==='dojo')return act.dojo(screen);
 refreshSetup()};
