let rosterPage=[0,0],locked=[false,false],previewStamp=[-1000,-1000];
const mark=`<svg class="crest" viewBox="0 0 72 64" aria-hidden="true"><g fill="currentColor"><path d="m35 4 11 20-10 22-11-22zM4 14l16 6 10 24L13 33l7-1zm64 0-16 6-10 24 17-11-7-1zM16 40l14 8 6 12 6-12 14-8-20 9z"/></g><path d="m36 15 4 10-4 10-4-10z" fill="#713939"/></svg>`;
function mast(){return `<div class="wordmark">${mark}<b>星穹对决</b></div>`}
function ornament(s){return `<div class="ornament"><i></i><h1>${s}</h1><i></i></div>`}
function podium(){return `<span class="summon" aria-hidden="true"><i class="aura"></i><i class="disc"><b></b><em></em></i><i class="radius"></i></span>`}
function displayHero(i,t){
 const h=heroOf(mode==='solo'?sideData(i):t,i),k=spellOf(h);
 return `<div class="heroArea" style="--pick-light:${k.light};--pick-hue:${k.color}"><button aria-label="${esc(h.name)}，点击预览${k.name}" class="stand ${h.img?'':'hasArt'}" data-do="trySkill" data-v="${i}">${h.img?podium():''}<span class="rig enter">${puppet(h)}</span></button>
 <div class="legend"><span class="heroTitle ${h.img?'user':''}">${esc(h.name)}</span><button class="skillChip" style="--kit:${k.light};--deep:${k.color}" data-do="trySkill" data-v="${i}" title="点击预览大招"><i>${icon(k.ico)}</i>${k.name}${icon('play')}</button></div></div>`;
}
function waitingPick(i){return distinctPick()&&i!==draftFirst&&!locked[draftFirst]}
function taken(i,id){return distinctPick()&&locked[1-i]&&heroOf(S.teams[1-i],1-i).id===id}
function barMarkup(i){
 const selected=heroOf(S.teams[i],i),page=rosterPage[i],disabled=locked[i]||waitingPick(i)?'disabled':'';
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
 const candidates=starters.filter(h=>h.id!==S.teams[i].hero&&!taken(i,h.id));
 choose(i,candidates[Math.floor(Math.random()*candidates.length)].id,'random');
};
function teamMarkup(t,i){
 if(mode==='solo'&&i===1)return `<section class="camp c${i} soloBoss" data-side="${i}"><div class="teamSign"><i>AI</i><b>星核守卫</b><span class="soloBossTag">自动作答</span></div><div class="onstage">${displayHero(i,sideData(i))}</div><div class="rosterBar soloBossBar"><span>${icon('bolt')}系统对手 · 会自动答题</span></div><button data-do="lock" data-v="${i}" class="lock" disabled>${icon('check')}已准备</button></section>`;
 const tag=mode==='random'?'div':'button';
 return `<section class="camp c${i}" data-side="${i}"><${tag} class="teamSign" ${tag==='button'?`data-do="${mode==='relay'?'lineTeams':'lineSeat'}" data-v="${i}"`:''}><i>${i+1}P</i><b>${esc(matchLabel(i))}</b>${tag==='button'?icon('edit'):''}</${tag}><div class="onstage">${displayHero(i,t)}</div><div class="rosterBar">${barMarkup(i)}</div><button data-do="lock" data-v="${i}" class="lock" aria-pressed="false">${lockLabel(i)}</button></section>`;
}
function lockLabel(i){return waitingPick(i)?`${icon('clock')}等${sideLabel[draftFirst]}先选`:locked[i]?`${icon('check')}已锁定 <small>点击取消</small>`:`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/></svg>锁定英雄`}
function home(){
 stopGame();if(mode==='boss')return bossLobby();if(mode==='randomOne'&&!pair)return drawRoom();if(usesSeats())return partyLobby();stopRolling();previewStamp=[-1000,-1000];locked=mode==='solo'?[false,true]:[false,false];if(mode==='random'&&!pair)return drawRoom();
 rosterPage=S.teams.map((t,i)=>heroOf(t,i).group??0);
 cinema.warm();
 const m=activeMode();
 setView('home',`<div class="stage lobby draft${mode==='relay'||supportsLineup(mode)||mode==='solo'?' relayDraft':''}"><header class="topbar">${mode==='random'?backBtn('rollBack','返回抽人'):backBtn()}${ornament('选择英雄')}${toolsBar()}</header>
 <div class="draftBar"><b>${icon(m.icon)}${m.name}</b><span>${modeHint()}</span>${teamModeSwitcherMarkup()}${funModeSwitcherMarkup()}${canRace(mode)?finishTabs():''}<div class="draftOptions">${mode==='solo'?'<span class="soloPickLabel">单人自由选将</span>':['自由选将','轮流选将'].map((name,i)=>btn('pickStyle',name,+distinctPick()===i?'selected':'',i,`aria-pressed="${+distinctPick()===i}"`)).join('')}${distinctPick()||mode==='grid'||mode==='gomoku'?btn('switchFirst',icon('swap')+sideLabel[draftFirst]+'先手','firstSide'):''}</div></div>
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
 if(taken(i,id))return say('这位英雄已被对方锁定，请换一位');
 const t=S.teams[i];if(t.hero===id)return preview(i);
 const oldPage=rosterPage[i];clearCaster(i);t.hero=id;rosterPage[i]=heroOf(t,i).group??rosterPage[i];saveSelection();previewStamp[i]=-1000;const parent=$(`.camp.c${i}`);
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
 if(redraw)p.querySelector('.rosterBar').innerHTML=barMarkup(i);
}
act.lock=v=>{
 const i=+v;if(screen!=='home'||mode==='solo'&&i===1||waitingPick(i)||taken(i,heroOf(S.teams[i],i).id))return;
 locked[i]=!locked[i];
 // The last lock replaces this whole view synchronously. Avoid rendering and
 // measuring another portrait rail and a glow that would never reach the screen.
 if(locked.every(Boolean)&&deck().id)return begin();
 syncPick(i,false);
 // Locking changes availability only. Reuse the decoded portraits and focus.
 for(const button of $$('.camp.c'+i+' .rosterBar button'))button.disabled=locked[i]||button.classList.contains('taken');
 if(locked[i]){heroSeal($(`.camp.c${i}`));playCue('lock');sparkAt($(`.camp.c${i} .rig`),i,heroOf(S.teams[i],i).kit)}else playCue('release');
 if(locked.every(Boolean))return begin();
 if(distinctPick()){
  const other=1-i;
  if(taken(other,heroOf(S.teams[other],other).id))choose(other,realmHeroes[rosterPage[other]].find(h=>!taken(other,h.id)).id,null);
  syncPick(other);
 }
};
function preview(i){
 if(screen!=='home'||performance.now()-previewStamp[i]<920)return;previewStamp[i]=performance.now();
 openSkillTrial([0,1].map(n=>heroOf(sideData(n),n)),i);
}
act.trySkill=v=>preview(+v);
act.help=explain;
function finishTabs(){return `<div class="draftOptions finishTabs" aria-label="胜负规则">${['score','first'].map(v=>btn('finishMode',ruleName(v==='first'),v===S.rules.finish?'selected':'',v,`aria-pressed="${v===S.rules.finish}"`)).join('')}</div>`}
act.finishMode=v=>{if(!canRace(mode)||!['first','score'].includes(v)||S.rules.finish===v)return;S.rules.finish=v;playCue('switch',v==='first');save();if(mode==='multi'){refreshPartyBar();return}const tab=$('.draftBar .finishTabs');if(tab){tab.outerHTML=finishTabs();$('.draftBar>span').textContent=modeHint()}};
let options;
act.rules=()=>{options={...S.rules,motion:S.motion,announcer:rally.lang()};goalTouched=false;goalDraft=String(requestedGoal(options,mode));rulesForm()};
function motionRow(row){
 const hint=options.motion==='lite'?'减少人物动作和特效，适合运行较慢的电脑。':'播放完整的人物动作和技能特效。';
 return row('heroStyle','人物画风','记住本机选择，所有对局共用。',HERO_STYLES)+
  row('motion','动画特效',hint,[['full','完整'],['lite','轻量']]);
}
function settingsFooter(){
 return btn('practiceSettings',icon('flame')+'保存并进入演武场','subtle')+'<i class="fill"></i>'+btn('close','取消')+btn('saveRules','确定','primary');
}
function rulesForm(){
 const row=(key,title,hint,values)=>`<div class="fieldrow"><div><b>${title}</b><p>${hint}</p></div><div class="choices">${values.map(([v,t])=>btn('setRule',t,'pick '+(v===options[key]?'active':''),key+':'+JSON.stringify(v),`aria-pressed="${v===options[key]}"`)).join('')}</div></div>`;
 if(mode==='pairs'){pairRules(row);bindGoal();return}
 const single=mode==='randomOne',peopleMode=single||useIndividuals()||['random','multi','solo'].includes(mode);
 const goalTitle=single?'单人题数':screen==='modes'?'题数上限':mode==='rush'?'抢答题数':peopleMode?'每人题数':'每队题数';
 panel(icon('gear')+'对局设置',[
  screen==='modes'||canRace(mode)?row('finish','胜负规则','适用于经典对决、多人 PK 和随机双人 PK。先答完即结束，答错也计进度，不能跳题。',[['score','比总分'],['first','先答完获胜']]):'',
  goalControl(goalTitle),
  row('timer','整场时间',options.finish==='first'&&canRace(mode)?'不限时从零计时，首人答完即结束。限时内无人完成，先比进度，再比总分。':'开场倒计时结束后开始。',[[60,'60 秒'],[90,'90 秒'],[120,'2 分钟'],[180,'3 分钟'],[0,'不限时']]),
  row('pace','答案停留','调慢可留出讲解时间。',[[.75,'快速'],[1,'标准'],[2,'慢速']]),
  peopleMode||mode==='relay'?'':row('turns','队员轮换','按照名单顺序轮换答题，随机 PK 由抽中的同学作答。',[[false,'自由答题'],[true,'一人一题']]),
  row('announcer','语音播报','劲爆模式可选中英文战斗播报。换人、技能和抽奖使用中文。',[['zh','中文'],['en','英文'],['off','关闭']]),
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
 const {motion,announcer,...rules}=options;
 S.announcer=announcer;rally.stop();
 S.rules=rules;syncMotion(motion);save();
 if(where==='dojo')return act.dojo(screen);
 refreshSetup()};
