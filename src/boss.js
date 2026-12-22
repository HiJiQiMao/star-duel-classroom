// All students see one question. A name is committed only on submission, so an
// interruption, a late replacement or an undo never consumes an extra turn.
const bossEnemy='nova17',bossThinkMs=8000;
function bossMax(goal,level){
 // Even the smallest quiz must be winnable. The 15th streak gets the team bonus once.
 const perfect=goal*10+5*(Math.floor(goal/3)-Math.floor(goal/15))+10*Math.floor(goal/5);
 return Math.min(perfect,goal*([8,10,12][level]||10));
}
function bossRoster(c,state=S){
 if(!c)return {id:'',eligible:[],used:[],last:-1,absent:0};
 const absent=state.roll?.classId===c.id?state.roll.absent:c.progress?.absent;
 const blocked=new Set(splitNames(absent||'').map(norm));
 const eligible=idxList(c.people.length).filter(i=>!blocked.has(norm(c.people[i])));
 // Named rosters must still match exactly. For a numeric range, shift the
 // previous indices by its start so that 9 号 never turns into another pupil.
 const stamp=rosterStamp(c.people);
 const saved=state.bossProgress?.find?.(x=>x.id===c.id&&(x.stamp===stamp||c.byId&&Number.isInteger(x.first)));
 const shift=c.byId&&Number.isInteger(saved?.first)?saved.first-c.first:0;
 const indices=Array.isArray(saved?.used)?[...new Set(saved.used.map(i=>i+shift).filter(i=>Number.isInteger(i)&&i>=0&&i<c.people.length))]:[];
 const valid=new Set(eligible);
 const used=indices.filter(i=>valid.has(i)),away=indices.filter(i=>!valid.has(i));
 const last=saved?.last>=0?saved.last+shift:-1;
 return {id:c.id,stamp,first:c.byId?c.first:undefined,eligible,used,away,last:valid.has(last)?last:-1,absent:c.people.length-eligible.length};
}
function bossAttendance(c){
 const r=bossRoster(c),total=r.eligible.length;
 return {total,remaining:total-r.used.length,absent:r.absent};
}
function bossPool(r,avoid=-1){
 const used=new Set(r.used),left=r.eligible.filter(i=>!used.has(i)),pool=left.length?left:r.eligible;
 let choices=pool.filter(i=>i!==avoid);
 // The only uncalled student may be absent. A replacement still leaves that turn open.
 if(!choices.length)choices=r.eligible.filter(i=>i!==avoid);
 if(!choices.length)return pool;
 if(choices.length>1&&!left.length)choices=choices.filter(i=>i!==r.last);
 return choices;
}
// Each card has its own hidden student. A partial shuffle gives every eligible
// student the same probability for each position, even in a large class.
const bossBeats=[240,280,330,380,460,490];
function bossDeal(r,avoid=-1){
 const pool=bossPool(r,avoid);
 const count=Math.min(3,pool.length);
 for(let i=0;i<count;i++){
  const j=i+Math.floor(Math.random()*(pool.length-i));
  [pool[i],pool[j]]=[pool[j],pool[i]];
 }
 return pool.slice(0,count);
}
const bossDraw=(r,avoid=-1)=>bossDeal(r,avoid)[0]??-1;
// Keep original class indices when filtering, searching and picking by name.
function bossCandidates(b){
 const r=b.roll,used=new Set(r.used.length===r.eligible.length?[]:r.used);
 return r.eligible.map(i=>({pick:i,name:b.c.people[i],tag:i===b.pick?'当前作答':used.has(i)?'已上场':''}));
}
function bossKeep(b){
 const {id,stamp,first,used,away=[],last}=b.roll;if(!id)return;
 const active=new Set(S.classes.map(c=>c.id));
 active.add(bossNumberId);
 S.bossProgress=[{id,stamp,first,used:away.length?[...used,...away]:used,last},...(S.bossProgress||[]).filter(x=>x.id!==id&&active.has(x.id))];
 b.dirty=true;
}
function bossCommit(b){
 const r=b.roll;if(b.pick<0)return;
 if(r.used.length>=r.eligible.length){r.used=[];r.away=[]}
 if(!r.used.includes(b.pick))r.used.push(b.pick);
 r.last=b.pick;bossKeep(b);
}
function bossSide(i){
 const b=game?.boss;
 return i?{name:raidChapters[b?.raid?.chapter||0].title,hero:b?.raid?.enemy||bossEnemy}:{name:b?.name||'全班',hero:b?.hero.id||'nova00'};
}
function bossObjective(g){
 const b=g.boss,log=g.sides[0].log;
 return {...(b.raid?.chapter?{chapter:b.raid.chapter,stars:raidRating(g)}:{}),max:b.max,left:b.left,level:b.level,combos:log.filter(q=>['assist','finish'].includes(q.action)).length,
  ults:log.filter(q=>q.action==='ultimate').length,participants:new Set(log.filter(q=>q.player&&!q.missed).map(q=>q.player)).size};
}
function bossStrike(b,chain,right){
 const streak=chain+1,assist=streak%5===0,special=streak%3===0;
 const hit=assist?20:special?15:10,finish=b.left<=b.max*.1||b.left<=hit;
 const action=!right?'counter':finish?'finish':assist?'assist':special?'ultimate':'normal';
 const damage=!right?0:finish?b.left:hit;
 return {hero:b.hero.id,heroName:b.hero.name,action,damage,gain:damage,ultimate:right&&action!=='normal'};
}
function bossArena(g){
 const c=bossClass(),level=bossLevel(),max=bossMax(g.goal,level),roll=bossRoster(c);
 const raid=raidSetup(c,g.goal),lineup=shuffle(starters.filter(h=>h.id!==raid.enemy));
 const b=g.boss={raid,name:c?.label||'全班',c,roll,level,max,left:max,player:'',pick:-1,lineup,hero:lineup[0],enraged:false,action:''};
 g.limit=raid.chapter===3?raidSeconds(g.goal)*1000:Infinity;g.finish='boss';g.phase='think';
 if(c&&!c.byId)S.lastClass=c.id;
 const dragon=starterById.get(raid.enemy);
 setView('arena',`<div class="stage arena kinetic ringMatch arena-boss"><div class="skyline">${theatre.markup()}
 <div class="raidHud">
  <section class="expTeam"><div id="expFace" class="expFace">${portrait(b.hero)}</div><div class="expVitals"><div><b>${esc(b.name)}</b><strong id="expScore">0 连对</strong></div><div id="expChain">${'<i></i>'.repeat(raid.chapter===5?raid.charge:5)}</div><small id="expSpell"></small></div></section>
  <div class="expDial"><b id="clock" role="timer">8</b><small id="expPhase">独立思考</small></div>
  <section class="expDragon"><div class="expFace">${portrait(dragon)}</div><div class="expVitals"><div><b><em>${raid.chapter?`关 ${raid.chapter}`:'BOSS'}</em> ${raid.name}</b><strong id="expHealth"></strong></div><div class="expLife"><i id="expBar"></i></div><small id="expForm"></small></div></section>
 </div><div id="expCall" aria-live="polite"></div>
 <div class="arenaBar"><div class="ringTitle">${mark}<b>${raid.chapter?raidChapters[raid.chapter].title:'全班远征'}</b>${raid.chapter===3?'<strong id="raidTime" role="timer"></strong>':''}<i id="expHint"></i></div><div class="tools">${rally.button()}${btn('pause',icon('pause')+'<span>暂停</span>','toolbar-btn helpbtn','','aria-label="暂停对局"')}${toolsBar(false)}</div></div></div>
 <div class="quizArea"><section class="board c0" id="board0" aria-label="全班答题区"></section></div>
 ${openingScene({...g,sides:[{i:0},{i:1}]})}</div>`);
 document.body.classList.add('riverActive');
 theatre.mount([b.hero,dragon],false,b);bossHud(g);
}
function bossHud(g){
 const b=g.boss,p=g.sides[0],chain=p.chain,ready=b.left>0&&b.left<=b.max*.1;
 b.enraged=b.left<=b.max*.5;
 const arena=$('.arena-boss');arena.classList.toggle('awakened',b.enraged);arena.classList.toggle('finishing',ready);
 $('#expHealth').textContent=`${b.left} / ${b.max}`;
 $('#expBar').style.transform=`scaleX(${b.left/b.max})`;
 const energy=b.raid.chapter===5,cap=energy?b.raid.charge:5;
 const charged=raidMeter(p,cap,energy?p.hits:chain,g.phase);
 $('#expForm').textContent=b.raid.chapter?raidHint(b,p,charged):!b.left?'已击败':ready?'破绽出现 · 终极合击就绪':b.enraged?'第二形态 · 怒潮':'第一形态 · 潜龙';
 $('#expScore').textContent=chain+' 连对';
 $$('#expChain i').forEach((v,i)=>v.classList.toggle('on',charged>i));
 $('#expSpell').textContent=b.hero.name+' · '+b.hero.spell;
 const next=[3-chain%3,5-chain%5],team=next[1]<=next[0];
 if(energy)next.push(cap-p.hits%cap);
 $('#expHint').textContent=!b.left?'挑战成功':ready?'答对一题，全班合击！':energy&&charged===cap?'全班合击！':energy?`再答对 ${next[2]} 题满能合击`:`再连对 ${Math.min(...next)} 题${team?'联合攻击':'放大招'}`;
 theatre.ready(0,!!b.left&&(ready||next.includes(1)));
}
function bossClock(g){
 if(g.boss.raid.chapter===3){
  const time=$('#raidTime'),n=clockValue(g);
  if(g.raidLast!==n){time.textContent=fmtTime(n);time.classList.toggle('danger',n<=10);g.raidLast=n}
 }
 if(g.phase!=='think')return;
 const n=Math.max(0,Math.ceil((g.advanceAt-g.elapsed)/1000));
 if(g.last===n)return;
 g.last=n;$('#clock').textContent=n;
 if(n>0&&n<=3)play('tick');
}
function bossQuestion(g){
 const b=g.boss,p=g.sides[0];
 b.spin=null;b.action='';b.player='';b.pick=-1;g.last=-1;g.phase='think';g.advanceAt=g.elapsed+bossThinkMs;
 const h=b.lineup[p.log.length%b.lineup.length];
 if(h!==b.hero){b.hero=h;theatre.replace(0,h);$('#expFace').innerHTML=portrait(h)}
 bossHud(g);theatre.prepareAssist(raidStrike(b,p,true).action);showQuestion(p);
 b.cards=raidDeal(b);
 bossLockBoard(b.cards.length?'点一张牌抽人，倒计时结束自动翻牌':'先想好答案，倒计时后请老师点名');
 $('#expCall').innerHTML=bossCallButtons(g);
 $('#expPhase').textContent='独立思考';bossClock(g);raidMirror(g);
}
function bossLockBoard(message){
 const board=$('#board0');board.classList.add('thinking');
 board.querySelectorAll('.ans,.mixKey').forEach(el=>el.disabled=true);
 board.querySelector('.turn').textContent=message;
}
const bossSigils=[
 '<path d="M43 44A19 19 0 1 0 67 70 21 21 0 0 1 43 44Z"/><path d="M57 45l2.3 8.5L67 56l-7.7 2.5L57 67l-2.3-8.5L47 56l7.7-2.5Z"/>',
 '<path d="M50 36l5 19 15-9-9 15 15 5-15 4 9 15-15-9-5 20-5-20-15 9 9-15-15-4 15-5-9-15 15 9Z"/><path fill="#512655" d="M50 51l5 14-5 15-5-15Z"/>',
 '<circle cx="50" cy="66" r="12"/><path d="M50 38l3 12h-6zm0 56-3-12h6zM22 66l12-3v6zm56 0-12 3v-6zM30 46l11 7-4 4zm40 40-11-7 4-4zm0-40-7 11-4-4zM30 86l7-11 4 4Z"/>'
];
function bossCardArt(i){
 return `<svg viewBox="0 0 100 136" fill="currentColor" aria-hidden="true">
 <g fill="none" stroke="currentColor">
 <path d="M10 16Q17 16 17 9H83Q83 16 90 16V120Q83 120 83 127H17Q17 120 10 120Z"/>
 <path opacity=".5" d="M5 5H95V131H5ZM50 17L91 66 50 119 9 66ZM5 25H95M5 111H95"/>
 <circle cx="50" cy="66" r="31"/><circle cx="50" cy="66" r="28" stroke-dasharray="1 4"/>
 <ellipse cx="50" cy="66" rx="43" ry="15" transform="rotate(-38 50 66)" opacity=".48"/></g>
 <path d="M50 12l4 7-4 7-4-7zm0 98 4 7-4 7-4-7zM19 28l1.7 6L26 36l-5.3 1.7L19 44l-1.7-6.3L12 36l5.3-2zm62 62 1.5 6L88 98l-5.5 1.5L81 106l-1.5-6.5L74 98l5.5-2Z"/>
 <circle cx="79" cy="32" r="1.8"/><circle cx="23" cy="101" r="1.8"/>${bossSigils[i]}</svg>`;
}
function bossCards(count,active=false){
 return '<div class="expDeck'+(active?' dealing':'')+'" style="--mid:'+((count-1)/2)+'">'+
  idxList(count).map(i=>{
   const symbol=count===1?1:i;
   const content='<span class="expFaceBack sigil'+symbol+'">'+bossCardArt(symbol)+'</span>';
   const attrs='class="expCard" style="--slot:'+i+'"';
   return active?'<div '+attrs+' aria-hidden="true">'+content+'</div>':
    '<button '+attrs+' data-do="bossCall" data-v="'+i+'" aria-label="翻开第'+(i+1)+'张星牌">'+content+'</button>';
  }).join('')+'</div>';
}
function bossCallButtons(g){
 const b=g.boss,count=b.roll.eligible.length,change=g.phase==='answer';
 if(change&&count<2)return '';
 if(!count)return btn('bossCall','开始作答','expPick');
 const random=change?btn('bossChange',icon('swap')+'重抽','expPick'):btn('bossCall',icon('spark')+'随机翻牌','expPick expRandom','auto');
 return (change?'':bossCards(b.cards?.length||Math.min(3,count)))+'<div class="expCallActions">'+random+btn('bossChoose',icon('people')+(b.c.byId?'指定学号':'指定同学'),'expPick')+'</div>';
}
function bossStartDraw(g,card='auto'){
 const b=g.boss,cards=g.phase==='answer'?raidDeal(b,b.pick):b.cards;
 if(!cards.length)return bossReveal(g,-1);
 const chosen=card==='auto'?Math.floor(Math.random()*cards.length):Number(card);
 if(!Number.isInteger(chosen)||chosen<0||chosen>=cards.length)return;
 // Drop the previous student's partial input and invalidate old touch events.
 if(g.phase==='answer')showQuestion(g.sides[0]);
 g.phase='drawing';b.player='';b.pick=-1;
 const label=b.c.byId?'正在抽取学号':'正在抽取姓名';
 bossLockBoard(label+'，请稍候…');
 $('#clock').textContent='抽';$('#expPhase').textContent='星牌揭晓';
 const call=$('#expCall');
 call.innerHTML=bossCards(cards.length,true)+'<span class="expDrawLabel" role="status">'+label+'…</span>';
 const deck=call.firstElementChild;
 deck.children[chosen].classList.add('chosen');
 b.spin={step:0,deck,pick:cards[chosen],chosen};
 b.cards=null;
 g.advanceAt=g.elapsed;bossSpinStep(g);
}
function bossSpinStep(g){
 const b=g.boss,spin=b.spin,{deck,chosen}=spin;
 // Use the existing game clock for pause, skip and quit. Skip overdue beats
 // instead of replaying a burst of sounds on a slow classroom computer.
 let i;
 do{
  i=spin.step++;
  if(i===bossBeats.length){b.spin=null;return bossReveal(g,spin.pick)}
  g.advanceAt+=bossBeats[i];
 }while(g.advanceAt<=g.elapsed);
 deck.dataset.beat=i;
 const lit=i<3?(chosen+i)%deck.children.length:chosen;
 for(let j=0;j<deck.children.length;j++)deck.children[j].classList.toggle('lit',j===lit);
 if(i>=4)deck.nextElementSibling.textContent='即将揭晓';
 play(i===4?'select':'tick');
}
function bossReveal(g,pick){
 const b=g.boss,p=g.sides[0],board=$('#board0'),r=b.roll;
 if(pick!==-1&&!r.eligible.includes(pick))return;
 if(pick===-1&&r.eligible.length)return;
 const change=g.phase==='answer';
 if(change&&pick===b.pick)return;
 b.pick=pick;b.player=pick<0?'':b.c.people[pick];
 g.advanceAt=null;g.phase='answer';
 board.classList.remove('thinking');board.querySelectorAll('.ans,.mixKey').forEach(el=>el.disabled=false);
 if(change){
  // Clear partial choices and invalidate every event still associated with the old student.
  showQuestion(p);
 }
 board.querySelector('.turn').textContent=b.player?'请 '+b.player+' 作答':'请老师指定一位同学作答';
 $('#clock').textContent='答';$('#expPhase').textContent='请作答';
 const call=$('#expCall'),name=b.player||'老师点名',group=raidGroup(b);
 call.innerHTML=`<div class="expWinner"><small>${group?esc(group)+' · ':''}本题出战</small><strong style="--letters:${Math.max(4,[...name].length)}">${esc(name)}</strong></div>${bossCallButtons(g)}`;
 play('join');
 rally.cue('请作答',7,S.announcer==='en'?'Answer now':b.player?'请'+b.player+'作答':'');
}
function bossCallNow(phase,card){
 const g=game;if(g?.mode!=='boss'||g.state!=='play'||g.phase!==phase||modal.open)return;
 if(phase==='answer'&&g.boss.roll.eligible.length<2)return;
 stopClock();g.elapsed=performance.now()-g.start;if(g.elapsed>=g.limit)return closeRound('时间到');bossStartDraw(g,card);wakeClock(g);
}
act.bossCall=card=>bossCallNow('think',card);
act.bossChange=()=>bossCallNow('answer');
act.bossChoose=()=>{
 const g=game;
 if(g?.mode!=='boss'||g.state!=='play'||modal.open||!['think','answer'].includes(g.phase))return;
 const b=g.boss,rows=bossCandidates(b);if(!rows.length)return;
 pauseForPanel(()=>studentPicker({
  title:(b.c.byId?'指定学号':'指定同学')+' · '+rows.length+' 人可选',byId:!!b.c.byId,list:rows.map(row=>row.name),tag:i=>rows[i].tag,
  note:'点选后即可作答。提交答案才算上场，已上场的同学也可再选。',
  close:act.resume,onPick:i=>{
   if(game!==g||g.state!=='paused')return;
   bossReveal(g,rows[i].pick);
   act.resume();
  }
 }));
};
function advanceBoss(g){
 if(g.advanceAt==null||g.advanceAt>g.elapsed)return;
 if(g.phase==='think')bossStartDraw(g);
 else if(g.phase==='drawing')bossSpinStep(g);
 else if(g.phase==='wait')bossQuestion(g);
}
function resolveBoss(g,p,board,st){
 const b=g.boss,q=p.log[p.log.length-1],{right,action,ultimate,damage}=q;
 const label=q.effect||{counter:b.raid.name+'反击',normal:'命中',ultimate:b.hero.spell,assist:'英雄合击',finish:'全班终极合击'}[action];
 g.phase='wait';b.action=action;
 const old=raidMove(g);old.counter=!right&&!b.enraged;g.moves.push(old);raidCommit(g,q,old);bossCommit(b);
 b.left=Math.max(0,b.left-damage);
 st.textContent=right?`${label}  −${damage}`:b.raid.name+'反击 · 连击中断';
 $('#expCall').textContent='';$('#clock').textContent=right?'✓':'×';$('#expPhase').textContent=right?'答对了':'再接再厉';
 bossHud(g);bossClock(g);
 if(right){
  reward(board,0,ultimate);rally.report(0,p.chain,ultimate,action==='ultimate'?repertoire[b.hero.id]?.skills[4]?.name:'');theatre.strikeAt(0,ultimate);
  if(!ultimate)play('red');
 }else{play('wrong');theatre.strikeAt(1,b.enraged)}
 const delay=right?ultimate?(action==='finish'?2010:1580):980:2050;
 g.advanceAt=g.elapsed+Math.max(840,delay*S.rules.pace);
 if(g.elapsed>=g.limit)return closeRound('时间到');
 if(!b.left||queuesDone(g))closeRound(b.left?'题目已答完':'击败'+b.raid.name);
 wakeClock(g);
}
function bossPause(g){
 const b=g.boss,p=g.sides[0],r=b.roll;
 panel(icon('pause')+'全班远征 · 已暂停',`<div class="pauseCards"><section class="c0"><strong>${esc(b.name)} · 已答 ${attempts(p)} / ${g.goal} 题</strong>
 <p>${b.raid.name}体力 ${b.left} / ${b.max}　当前 ${p.chain} 连对${r.eligible.length?`　待点名 ${r.eligible.length-r.used.length} 人`:''}</p>
 <div class="row">${btn('undo','撤回上题','sm','0',p.log.length?'':'disabled')}${btn('skip','跳过本题','sm','0',g.phase==='wait'?'disabled':'')}</div></section></div>
 <p class="note">撤回会恢复${b.raid.name}体力、连击和点名进度。跳题不消耗点名机会，也不计入错题。${b.raid.chapter?'跳题会影响星级。':''}</p>`,btn('quit','退出')+btn('end','提前结算')+'<i class="fill"></i>'+btn('resume',icon('play')+'继续游戏','primary'),{block:true,close:act.resume});
}
function raidUndo(g,old){
 const b=g.boss,r=b.raid;
 b.roll.used=old.used;if(old.length!=null)b.roll.used.length=old.length;b.roll.away=old.away;b.roll.last=old.last;
 if(!r)return;
 r.frozen=old.frozen;r.mirror=old.mirror;r.nextGroup=old.nextGroup;
 if(old.broken!=null)r.armor.delete(old.broken);
 if(r.chapter===3)g.limit=g.elapsed+old.remaining;
}
function undoBoss(g){
 const b=g.boss,p=g.sides[0];if(!p.log.length)return;
 const q=p.log.pop(),old=g.moves.pop();getScores(p);
 b.left=Math.min(b.max,b.left+(q.damage||0));raidUndo(g,old);bossKeep(b);
 // A new hero enters every question. Only ordinary dragon counters cycle.
 theatre.restoreAttacks(0,0);
 theatre.restoreAttacks(1,g.moves.reduce((n,m)=>m.counter?n+1:n,0));
 bossQuestion(g);bossPause(g);
}
function skipBoss(g){
 const b=g.boss,p=g.sides[0];if(g.phase==='wait'||queuesDone(g))return;
 g.moves.push(raidMove(g));
 recordAnswer(p,{...p.questions[p.log.length],chosen:'',player:'',right:false,missed:true,gain:0});
 if(queuesDone(g))return finishEarly('题目已答完');
 bossQuestion(g);bossPause(g);
}
