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
 // Keep only indices in the local profile. Reordered or edited rosters restart fairly.
 let stamp=2166136261;
 for(const name of c.people)for(let j=0;j<=name.length;j++)stamp=Math.imul(stamp^(name.charCodeAt(j)||0),16777619)>>>0;
 const saved=state.bossProgress?.find?.(x=>x.id===c.id&&x.stamp===stamp);
 const used=Array.isArray(saved?.used)?saved.used.filter(i=>eligible.includes(i)):[];
 return {id:c.id,stamp,eligible,used,last:saved?.last??-1,absent:c.people.length-eligible.length};
}
function bossAttendance(c){
 const r=bossRoster(c),total=r.eligible.length;
 return {total,remaining:total-r.used.length,absent:r.absent};
}
function bossPool(r,avoid=-1){
 const left=r.eligible.filter(i=>!r.used.includes(i)),pool=left.length?left:r.eligible;
 let choices=pool.filter(i=>i!==avoid);
 // The only uncalled student may be absent. A replacement still leaves that turn open.
 if(!choices.length)choices=r.eligible.filter(i=>i!==avoid);
 if(!choices.length)return pool;
 if(choices.length>1&&!left.length)choices=choices.filter(i=>i!==r.last);
 return choices;
}
function bossDraw(r,avoid=-1,pool=bossPool(r,avoid)){return anyName(pool)??-1}
// The last visible row holds the actual draw. The other rows never consume turns.
const bossBeats=[75,75,75,75,75,75,75,75,80,90,100,115,135,165,200,250,330,360];
function bossReel(r,avoid){
 const pool=bossPool(r,avoid);
 if(pool.length<2)return pool;
 const rows=[bossDraw(r,avoid,pool)];
 // Build backwards from the winner so a repeated name cannot fake a stop.
 while(rows.length<bossBeats.length)rows.push(anyName(pool.filter(i=>i!==rows[rows.length-1])));
 return rows.reverse();
}
// Keep original class indices when filtering, searching and picking by name.
function bossCandidates(b){
 const r=b.roll,used=new Set(r.used.length===r.eligible.length?[]:r.used);
 return r.eligible.map(i=>({pick:i,name:b.c.people[i],tag:i===b.pick?'当前作答':used.has(i)?'已上场':''}));
}
function bossKeep(b){
 const {id,stamp,used,last}=b.roll;if(!id)return;
 const active=new Set(S.classes.map(c=>c.id));
 active.add(bossNumberId);
 S.bossProgress=[{id,stamp,used:[...used],last},...(S.bossProgress||[]).filter(x=>x.id!==id&&active.has(x.id))];
 b.dirty=true;
}
function bossCommit(b){
 const r=b.roll;if(b.pick<0)return;
 if(r.used.length>=r.eligible.length)r.used=[];
 if(!r.used.includes(b.pick))r.used.push(b.pick);
 r.last=b.pick;bossKeep(b);
}
function bossSide(i){
 const b=game?.boss;
 return i?{name:'水巷龙灵',hero:bossEnemy}:{name:b?.name||'全班',hero:b?.hero.id||'nova00'};
}
function bossObjective(g){
 const b=g.boss,log=g.sides[0].log;
 return {max:b.max,left:b.left,level:b.level,combos:log.filter(q=>['assist','finish'].includes(q.action)).length,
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
 const lineup=shuffle(starters.filter(h=>h.id!==bossEnemy));
 const b=g.boss={name:c?.label||'全班',c,roll,level,max,left:max,player:'',pick:-1,lineup,hero:lineup[0],enraged:false,action:''};
 g.limit=Infinity;g.finish='boss';g.phase='think';
 if(c&&!c.byId)S.lastClass=c.id;
 const dragon=starterById.get(bossEnemy);
 setView('arena',`<div class="stage arena kinetic ringMatch arena-boss"><div class="skyline">${theatre.markup()}
 <div class="raidHud">
  <section class="expTeam"><div id="expFace" class="expFace">${portrait(b.hero)}</div><div class="expVitals"><div><b>${esc(b.name)}</b><strong id="expScore">0 连对</strong></div><div id="expChain">${'<i></i>'.repeat(5)}</div><small id="expSpell"></small></div></section>
  <div class="expDial"><b id="clock" role="timer">8</b><small id="expPhase">独立思考</small></div>
  <section class="expDragon"><div class="expFace">${portrait(dragon)}</div><div class="expVitals"><div><b><em>BOSS</em> 沧泷</b><strong id="expHealth"></strong></div><div class="expLife"><i id="expBar"></i></div><small id="expForm"></small></div></section>
 </div><div id="expCall" aria-live="polite"></div>
 <div class="arenaBar"><div class="ringTitle">${mark}<b>全班远征</b><i id="expHint"></i></div><div class="tools">${rally.button()}${btn('pause',icon('pause')+'<span>暂停</span>','toolbar-btn helpbtn','','aria-label="暂停对局"')}${toolsBar(false)}</div></div></div>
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
 $('#expForm').textContent=!b.left?'已击败':ready?'破绽出现 · 终极合击就绪':b.enraged?'第二形态 · 怒潮':'第一形态 · 潜龙';
 $('#expScore').textContent=chain+' 连对';
 const charged=chain>0&&chain%5===0&&g.phase==='wait'?5:chain%5;
 $$('#expChain i').forEach((v,i)=>v.classList.toggle('on',charged>i));
 $('#expSpell').textContent=b.hero.name+' · '+b.hero.spell;
 const next=[3-chain%3,5-chain%5],team=next[1]<=next[0];
 $('#expHint').textContent=!b.left?'挑战成功':ready?'答对一题，全班合击！':`再连对 ${Math.min(...next)} 题${team?'联合攻击':'放大招'}`;
 theatre.ready(0,!!b.left&&(ready||next.includes(1)));
}
function bossClock(g){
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
 bossHud(g);theatre.prepareAssist(bossStrike(b,p.chain,true).action);showQuestion(p);
 bossLockBoard(b.roll.eligible.length?'先想好答案，倒计时结束自动抽签':'先想好答案，倒计时后请老师点名');
 $('#expCall').innerHTML=bossCallButtons(b);
 $('#expPhase').textContent='独立思考';bossClock(g);
}
function bossLockBoard(message){
 const board=$('#board0');board.classList.add('thinking');
 board.querySelectorAll('.ans,.mixKey').forEach(el=>el.disabled=true);
 board.querySelector('.turn').textContent=message;
}
function bossCallButtons(b){
 const count=b.roll.eligible.length,change=b.pick>=0;
 if(!count)return btn('bossCall','开始作答','expPick');
 if(change&&count===1)return '';
 const random=change?btn('bossChange',icon('swap')+'重新抽签','expPick'):btn('bossCall',icon('spark')+'随机抽签','expPick expRandom');
 return '<div class="expCallActions">'+random+btn('bossChoose',icon('people')+(b.c.byId?'指定学号':'指定同学'),'expPick')+'</div>';
}
function bossStartDraw(g){
 const b=g.boss,rows=bossReel(b.roll,b.pick);
 if(rows.length<2)return bossReveal(g,rows[0]??-1);
 // Drop the previous student's partial input and invalidate old touch events.
 if(g.phase==='answer')showQuestion(g.sides[0]);
 g.phase='drawing';b.player='';b.pick=-1;
 const label=b.c.byId?'正在抽取学号':'正在抽取姓名';
 bossLockBoard(label+'，请稍候…');
 $('#clock').textContent='抽';$('#expPhase').textContent='随机抽签';
 $('#expCall').innerHTML=`<div class="expReel" role="status" aria-label="${label}">
  <div class="expWindow" aria-hidden="true"><div class="expStrip"><span></span><b></b><span></span><span></span></div></div>
 </div>`;
 b.spin={rows,step:0,strip:$('#expCall .expStrip')};
 g.advanceAt=g.elapsed;bossSpinStep(g);
}
function bossSpinStep(g){
 const b=g.boss,spin=b.spin,{rows,strip}=spin;
 // Use the existing game clock for pause, skip and quit. Skip overdue beats
 // instead of replaying a burst of sounds on a slow classroom computer.
 let i;
 do{
  i=spin.step++;
  if(i===rows.length){b.spin=null;return bossReveal(g,rows[rows.length-1])}
  g.advanceAt+=bossBeats[i];
 }while(g.advanceAt<=g.elapsed);
 // Keep a fourth row just below the window while the strip slides up.
 for(let j=0;j<strip.children.length;j++){
  const index=i+j-1;
  const pick=rows[index]??rows[index<0?1:2*(rows.length-1)-index];
  const name=b.c.people[pick],el=strip.children[j];
  el.textContent=name;
  el.style.fontSize=Math.min(1,5/name.length)+'em';
 }
 spin.motion?.cancel();
 if(i)spin.motion=move(strip,[{transform:'translateY(100%)'},{transform:'translateY(0)'}],Math.min(185,bossBeats[i]*.85));
 if(i%3===0||bossBeats[i]>=165)play('tick');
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
 const call=$('#expCall');call.innerHTML=`<strong>${esc(b.player||'老师点名')}</strong>${bossCallButtons(b)}`;
 play('join');bump(call.querySelector('strong'),1.15);
}
function bossCallNow(phase){
 const g=game;if(g?.mode!=='boss'||g.state!=='play'||g.phase!==phase||modal.open)return;
 if(phase==='answer'&&g.boss.roll.eligible.length<2)return;
 stopClock();g.elapsed=performance.now()-g.start;bossStartDraw(g);wakeClock(g);
}
act.bossCall=()=>bossCallNow('think');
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
 const label={counter:'沧泷反击',normal:'命中',ultimate:b.hero.spell,assist:'英雄合击',finish:'全班终极合击'}[action];
 g.phase='wait';b.action=action;
 g.moves.push({used:b.roll.used.slice(),last:b.roll.last});bossCommit(b);
 b.left=Math.max(0,b.left-damage);
 st.textContent=right?`${label}  −${damage}`:'沧泷反击 · 连击中断';
 $('#expCall').textContent='';$('#clock').textContent=right?'✓':'×';$('#expPhase').textContent=right?'答对了':'再接再厉';
 bossHud(g);
 if(right){
  reward(board,0,ultimate);rally.report(0,p.chain,ultimate);theatre.strikeAt(0,ultimate);
  if(!ultimate)play('red');
 }else{play('wrong');theatre.strikeAt(1,b.enraged)}
 const delay=right?ultimate?(action==='finish'?2010:1580):980:2050;
 g.advanceAt=g.elapsed+Math.max(840,delay*S.rules.pace);
 if(!b.left||queuesDone(g))closeRound(b.left?'题目已答完':'击败沧泷');
 wakeClock(g);
}
function bossPause(g){
 const b=g.boss,p=g.sides[0],r=b.roll;
 b.spin?.motion?.finish();
 panel(icon('pause')+'全班远征 · 已暂停',`<div class="pauseCards"><section class="c0"><strong>${esc(b.name)} · 已答 ${attempts(p)} / ${g.goal} 题</strong>
 <p>沧泷体力 ${b.left} / ${b.max}　当前 ${p.chain} 连对${r.eligible.length?`　待点名 ${r.eligible.length-r.used.length} 人`:''}</p>
 <div class="row">${btn('undo','撤回上题','sm','0',p.log.length?'':'disabled')}${btn('skip','跳过本题','sm','0',g.phase==='wait'?'disabled':'')}</div></section></div>
 <p class="note">撤回会恢复沧泷体力、连击和点名进度。跳题不消耗点名机会，也不计入错题。</p>`,btn('quit','退出')+btn('end','提前结算')+'<i class="fill"></i>'+btn('resume',icon('play')+'继续游戏','primary'),{block:true,close:act.resume});
}
function undoBoss(g){
 const b=g.boss,p=g.sides[0];if(!p.log.length)return;
 const q=p.log.pop(),old=g.moves.pop();getScores(p);
 b.left=Math.min(b.max,b.left+(q.damage||0));b.roll.used=old.used;b.roll.last=old.last;bossKeep(b);
 bossQuestion(g);bossPause(g);
}
function skipBoss(g){
 const b=g.boss,p=g.sides[0];if(g.phase==='wait'||queuesDone(g))return;
 g.moves.push({used:b.roll.used.slice(),last:b.roll.last});
 recordAnswer(p,{...p.questions[p.log.length],chosen:'',player:'',right:false,missed:true,gain:0});
 if(queuesDone(g))return finishEarly('题目已答完');
 bossQuestion(g);bossPause(g);
}
