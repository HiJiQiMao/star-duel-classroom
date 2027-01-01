// Ordinary rounds run two independent queues. Shared turns are coordinated in variants.js.
let game=null,clockTimer=0,wakeAt=Infinity,soloTimer=0;
const keys=[['A','S','D','F'],['J','K','L',';']];
const shortcuts=['KeyA','KeyS','KeyD','KeyF','KeyJ','KeyK','KeyL','Semicolon'];
const fmtTime=n=>n===Infinity?'∞':`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
// A race without a deadline has a stopwatch. Both clocks exclude pauses and the opening countdown.
const stopwatch=g=>(g.perfectWin||g.mode==='pairs'||g.mode==='randomOne')&&g.limit===Infinity;
const clockValue=g=>stopwatch(g)?Math.floor(g.elapsed/1000):Math.max(0,Math.ceil((g.limit-g.elapsed)/1000));
function clockMarkup(g){return `<div class="clock${stopwatch(g)?' elapsedClock':''}" id="clock" aria-label="${stopwatch(g)?'已用时间':g.limit===Infinity?'不限时':'剩余时间'}">${fmtTime(clockValue(g))}</div>`}
const player=(i,n)=>{if(game?.voyage)return game.voyage.names[i]||'';if(mode==='bomb')return bombHolder(game);if(mode==='boss')return game?.boss?.player||'';if(mode==='relay')return relayActiveRunner(i);if(['random','multi','solo','randomOne'].includes(mode))return matchLabel(i);if(useIndividuals())return matchLabel(i);if(!S.rules.turns)return '';const team=teamForSide(i),k=n%team.members.length;return S.useGroups||matchTeams?team.members[k]:nameOf(team,k)};
function stopGame(){if(game?.voyage)voyage.dispose(game);if(game?.bomb)flowerAudio.stop();if(game)for(const p of game.sides)if(p.warmJob)cancelProblemWarmup(p);if(game?.boss?.dirty&&game.state!=='done')save();highlights.clear();stopClock();clearTimeout(soloTimer);soloTimer=0;game=null;stopVoice();clearShow()}
function begin(series){
 const bomb=mode==='bomb'?bombOptions():null;
 if(bomb&&!bombReady(bomb))return;
 if((mode==='relay'||supportsLineup(mode)&&!useIndividuals()&&(S.useGroups||matchTeams))&&relayTeams().some(g=>!g.members.length)){
  home();return say('有队伍没有在场成员，请换队或更新分组');
 }
 if(!series&&(mode==='multi'||mode==='pairs')){
  const ids=new Set();
  for(let i=0;i<seatCount();i++){
   const key=JSON.stringify([party[i].classId||'',matchLabel(i)]);
   if(ids.has(key)){for(const seat of party)seat.locked=false;if(screen==='party')home();return say('有选手重名，请用姓名加学号区分')}
   ids.add(key);
  }
 }
 stopGame();const d=deck(),n=series?.goal??questionCount();if(!d.id)return act.library();if(!n){home();return say(mode==='pairs'?pairIssue(deck()):mode==='multi'?`当前题库不足 ${partyCount()} 题，请切换题库或减少人数`:'请先导入至少两道题')}
 const seats=series?batches.current(series):null;
 const hands=series?batches.questions(series):mode==='pairs'?drawPairs(d,n,seatCount()):drawQuestions(d,n,mode);
 game={mode,series,finish:mode==='pairs'?'pairs':'score',perfectWin:!series&&perfectWinEnabled(),first:null,turn:draftFirst,phase:'answer',moves:[],rushPending:null,advanceAt:null,name:d.name,id:uid(),goal:n,state:'count',start:performance.now(),last:-1,elapsed:0,limit:(series?.timer??S.rules.timer)*1000||Infinity,
 sides:hands.map((questions,i)=>({i,seat:seats?.[i],questions,log:[],unclaimed:0,hits:0,score:0,chain:0,best:0,until:null,stamp:0}))};
 if(!series&&lifeEnabled()){
  game.finish='hp';game.hpMax=lifeLimit(n);
  for(const p of game.sides)p.dealt=0;
 }
 if(mode==='bomb'){bombArena(game,bomb);tick();return}
 rally.countdown();
 if(mode==='boss'){bossArena(game);play('start');tick();return}
 if(mode==='relay')initRelay(game);
 if(mode==='chaos')initChaos(game);
 if(usesSeats()){partyArena(game);play('start');tick();prepareBoards(game);return}
 const duel=S.rules.stageStyle==='ring',hp=game.finish==='hp'||game.relay?.byHealth;
 const rule=hp?'血量对战 · 清零即胜':duelKey(mode)||canRace(mode)?ruleName(game.perfectWin):'星穹擂台';
 const roster=game.sides.map(({i})=>`<div class="duelist c${i}">${duel?ringStage.playerCard(i,heroOf(sideData(i),i),game):``}<div class="power"><b><em class="sideTag">${mode==='solo'&&i===1?'AI':(i+1)+'P'}</em>${esc(matchLabel(i))}</b><div class="points"><strong id="pts${i}">${hp?game.relay?.totalHp??game.hpMax:0}</strong><span>${hp?'血':'分'}</span></div><div class="gems" id="meter${i}"><i></i><i></i><i></i></div><small id="combo${i}">${game.relay?.byHealth?'答对攻击 · 答错扣血':hp?'答对扣对方 10 血':'答对 3 题放大招'}</small><span class="hitNumber" id="gain${i}"></span></div></div>`).join('');
 setView('arena',`<div class="stage arena kinetic ${duel?'ringMatch':''} ${hp?'lifeMatch':''} arena-${mode}"><div class="skyline">${theatre.markup()}<div class="arenaBar">${mode==='relay'?missionMarkup(game):duel?`<div class="ringTitle">${mark}<b>${activeMode().name}</b><i>${rule}</i></div>`:mast()}<div class="tools">${rally.button()}${btn('pause',icon('pause')+'<span>暂停</span>','toolbar-btn helpbtn','','aria-label="暂停对局"')}${toolsBar(false)}</div></div><div class="fighters">${roster}</div>
 <div class="centerMeter">${duel?'<em>VS</em>':''}${clockMarkup(game)}<span>${activeMode().name}${game.perfectWin?' · 满分即胜':''}</span></div>${mode==='relay'?'':missionMarkup(game)}</div>
 <div class="quizArea">${game.sides.map(p=>`<section class="board c${p.i}" id="board${p.i}" aria-label="${sideLabel[p.i]}答题区"></section>`).join('')}</div>
 ${openingScene(game)}</div>`);
 document.body.classList.toggle('riverActive',duel);
 theatre.planIntro(game.sides.map(({i})=>heroOf(sideData(i),i)));
 play('start');tick();prepareBoards(game);
}
// Measure the opening questions during the countdown, before the game clock
// starts. Stateful modes (shared questions, chess, pairs, drafts) deal on demand.
function prepareBoards(g){
 if(!window.requestIdleCallback||!['classic','solo','random','randomOne','multi','tug','raid','relay'].includes(g.mode))return;
 const current=()=>game===g&&g.state==='count'&&!document.hidden;
 requestAnimationFrame(()=>{
  if(!current())return;
  requestIdleCallback(()=>{
   if(!current())return;
   const boards=g.sides.map(p=>$('#board'+p.i));
   if(boards.some(b=>!b||!('inert' in b)))return;
   for(const board of boards){board.inert=true;board.setAttribute('aria-hidden','true');board.classList.add('waitingForStart')}
   g.openingBoards=boards;
   showBatch(g.sides);
  },{timeout:1000});
 });
}
function revealBoards(g){
 if(!g.openingBoards)return showBatch(g.sides);
 for(const board of g.openingBoards){board.classList.remove('waitingForStart');board.removeAttribute('aria-hidden');board.inert=false}
 delete g.openingBoards;
 for(const p of g.sides)if(p.questions[1]?.pic)warmProblem(p,0);
 if(g.mode==='solo')scheduleSoloAI(g,g.sides[1]);
}
function stepIn(){
 if(!game||game.state!=='count')return;
 if(!usesSeats()&&mode!=='bomb')theatre.prepareIntro();
 document.querySelector('.countdown')?.remove();game.state='play';game.start=performance.now();game.last=-1;
 game.elapsed=0;if(distinctPick()||mode==='grid'||mode==='gomoku'){S.nextFirst=1-draftFirst;save()}countPair();
 if(mode==='bomb'){flowerAudio.stop();bombQuestion(game);return}
 if(!game.fightCue)rally.call(0,game.chaos?.opening&&game.chaos.pool.length>1?'选取技能':undefined);
 if(mode==='boss'){bossQuestion(game);play('go');return}
 if(mode==='pairs'){showBatch(game.sides,true);play('go');return}
 if(mode==='grid')gridTurn(game);else if(mode==='gomoku')gomokuTurn(game);else{revealBoards(game);if(mode==='chaos')startChaosOpening(game)}updateMission(game);if(!game.chaos?.openingActive)play('go');
}
act.startNow=()=>{if(game?.state!=='count'||document.hidden)return;stopClock();stepIn();wakeClock(game)};
// Sleep between countdown beats, answer unlocks and timer boundaries. The input
// handler still checks the absolute deadline, even when the browser is throttled.
function stopClock(){clearTimeout(clockTimer);clockTimer=0;wakeAt=Infinity}
function wakeClock(g){
 if(g!==game||g.state==='done'||g.state==='paused')return;
 let next=Infinity;
 if(g.state==='count')next=Math.min(introLength,beatLength*(1+Math.floor(g.elapsed/beatLength)));
 else if(g.state==='closing')next=g.endAt;
 else{
  if(g.limit!==Infinity)next=g.limit-1000*(clockValue(g)-1);
  else if(stopwatch(g))next=1000*(1+Math.floor(g.elapsed/1000));
  if(g.bomb&&g.phase==='answer')next=Math.min(next,g.bomb.beatAt);
  if(g.advanceAt!=null)next=Math.min(next,g.advanceAt);
  if(g.mode==='chaos'&&g.chaos)next=Math.min(next,nextChaosWake(g));
  if(g.mode==='relay'&&g.relay)for(const t of g.relay.teams)if(!t.chestReady)next=Math.min(next,t.chestNextAt);
  if(g.mode==='boss'&&g.phase==='think')next=Math.min(next,g.advanceAt-1000*(Math.ceil((g.advanceAt-g.elapsed)/1000)-1));
  for(const p of g.sides)if(p.until!=null)next=Math.min(next,p.until);
 }
 const target=g.start+next;
 if(wakeAt<=target)return;
 stopClock();wakeAt=target;
 clockTimer=setTimeout(()=>{
  clockTimer=0;wakeAt=Infinity;
  if(g===game)tick();
 },Math.max(1,Math.ceil(target-performance.now())));
}
function tick(now=performance.now()){
 if(!game||game.state==='paused'||game.state==='done')return;
 const g=game;
 // The pause dialog needs live boards. Hold the intro clock until the tab is visible.
 if(g.state==='count'){
  if(document.hidden){if(g.countHeldAt==null)g.countHeldAt=now;stopClock();return}
  if(g.countHeldAt!=null){g.start+=now-g.countHeldAt;delete g.countHeldAt}
 }
 g.elapsed=Math.max(0,now-g.start);
 if(g.state==='count'){
  if(g.elapsed>=introLength)stepIn();
  else{
   const n=Math.max(0,3-Math.floor(g.elapsed/beatLength));
   if(n!==g.last){g.last=n;if(g.bomb)flowerIntroBeat(n);else introBeat(g,n)}
  }
 }else{
  if(g.state==='play'&&g.mode==='chaos'&&g.chaos?.openingActive){chaosOpeningTick(g,now);wakeClock(g);return}
  if(g.state==='play'&&g.elapsed>=g.limit)return closeRound('时间到');
  if(g.state==='play')advanceBoards(g);
  if(g.state==='paused')return;
  if(g.state==='play'&&g.mode==='relay')relayTick(g);
  if(g.state==='play'&&g.mode==='chaos')chaosTick(g);
  if(g.state==='closing'){
   if(g.elapsed>=g.endAt)return settle();
  }else{
   if(g.mode==='boss'){bossClock(g);wakeClock(g);return}
   if(g.bomb){if(g.phase!=='answer'){wakeClock(g);return}flowerBeat(g)}
   const value=clockValue(g);
   if(g.last!==value){
    g.last=value;const c=$('#clock');c.textContent=fmtTime(value);
    if(g.bomb)bombFuse(g,value);
    const hurry=g.limit!==Infinity&&value<=10;c.classList.toggle('hurry',hurry);
    if(!g.bomb&&hurry&&value>0&&value<=5)play('tick');
   }
  }
 }
 wakeClock(g);
}
function closeRound(reason){
 const g=game;if(!g||g.state==='done'||g.state==='closing')return;
 if(g.bomb&&reason==='时间到')bombBurst(g);
 if(g.boss&&reason==='时间到'){g.advanceAt=null;bossClock(g)}
 g.reason=reason;g.duration=g.boss?g.elapsed:Math.min(g.limit,Math.max(0,g.elapsed));g.state='closing';
 if(g.finish==='hp'||g.relay?.byHealth){
  clearTimeout(soloTimer);soloTimer=0;
  $$('.board button').forEach(b=>b.disabled=true);
  const {left:remaining,max}=objective(g);
  remaining.forEach((v,i)=>{
   const label=$('#combo'+i),other=remaining[1-i];
   label.classList.remove('ready');
   label.textContent=v===other?(v===max?'无人命中':'血量相同'):v>other?'胜利':v?'本局结束':'血量归零';
   const waiting=$('#board'+i+' .complete small');if(waiting)waiting.textContent=label.textContent;
  });
  if(reason==='血量清零'||g.relay?.finish){
   highlights.clear();$('.arena').classList.add('knockout');
   $('.centerMeter em').textContent='KO';
  }
 }
 g.endAt=g.elapsed+(g.first!=null?680:Math.max((g.mode==='grid'||g.mode==='gomoku')?1060:560,(g.advanceAt||0)-g.elapsed,...g.sides.map(p=>(p.until||0)-g.elapsed)));
 if(g.mode==='pairs')lockPairs(g);
 else if(g.first!=null){$$('.board .ans,.board .mixKey').forEach(b=>b.disabled=true);const board=$('#board'+g.first);board.classList.add('firstFinish');board.querySelector('.status').textContent='率先满分！';play('join')}
 $('#clock').classList.remove('elapsedClock','hurry');$('#clock').textContent=g.mode==='boss'?(g.boss.left?'终':'胜'):reason==='时间到'?'00:00':'完成';
 if(reason==='时间到'&&!g.bomb)play('time');
 wakeClock(g);
}
function questionProgress(total,log){
 const n=log.length;
 if(total>24)return `<div class="track longTrack" aria-hidden="true"><i class="covered" style="flex:${n}"></i><i class="now"></i><i style="flex:${Math.max(0,total-n-1)}"></i></div>`;
 return `<div class="track">${idxList(total).map(j=>`<i class="${j===n?'now':j<n?log[j].missed?'lost':log[j].right?'ok':'no':''}"></i>`).join('')}</div>`;
}
// Write all boards first. Measuring a lane after every write would force a separate layout for each player.
function showBatch(players,matching=false){
 if(!matching)for(const p of players){
  const board=$('#board'+p.i);if(board?.classList.contains('reading'))board.scrollTop=0;
 }
 const boards=players.map(matching?dealPairs:populateQuestion).filter(Boolean);
 if(!boards.length)return;
 if(matching)fitPairText(boards);
 else fitText(boards);
}
function showQuestion(p){showBatch([p])}
function populateQuestion(p){
 const {i,questions,log}=p,n=log.length,board=$(`#board${i}`),q=questions[n];
 if(p.nextFighter)enterRelayFighter(p);
 if(!board)return;board.stationViewer?.close();board.classList.remove('success','miss','reading','chessSide','gomokuSide','lostRace','readingOpen','passage');
 if(!q){board.innerHTML=`<div class="complete">${icon(canRace(mode)?'check':'trophy')}<h2>${['random','multi','solo'].includes(mode)?'全部答完啦':'本队答完啦'}</h2><p>答对 ${p.hits} / ${n} 题 · ${game.finish==='hp'?'造成 '+p.dealt+' 伤害':p.score+' 分'}</p><small>${game.relay?.byHealth?'等待对方 · 比全队剩余血量':game.finish==='hp'?'等待对方 · 比剩余血量':canRace(mode)?'等待其他选手 · 按总分结算':'为其他选手加油吧'}</small></div>`;return}
 const shared=mode==='rush'&&q.pic;
 const passage=q.prompt.length>160;
 board.classList.toggle('passage',passage&&!shared&&!q.pic);
 if(mode==='rush'&&i===0&&(shared||game.hasCenter)){drawCenter(q);game.hasCenter=!!shared}
 board.classList.toggle('hasArt',!!q.pic&&!shared);
 board.classList.toggle('isMixed',compound(q));
 board.classList.toggle('chemBoard',!!q.chem);
 p.picks=[];p.tilePage=0;p.pad=null;
 const ai=mode==='solo'&&i===1;board.classList.toggle('aiBoard',ai);
 const turn=player(i,n),serial=++p.stamp;
 const member=turn&&supportsLineup(mode)&&!useIndividuals()?sideMember(i,n):null,hints=mode==='multi'?['A','B','C','D']:keys[i];
 const position=game.bomb?`第 ${n+1} 次作答`:`第 ${n+1} <small>/ ${questions.length} 题</small>`;
 const topic=passage||isSequence(q.kind,q.answer)||q.options.some(v=>v.length>60)?btn('readPassage','展开答题','readPassage',i+':'+serial,'aria-expanded="false"'):'<b class="topic">'+esc(q.kind||q.tag)+'</b>';
 board.innerHTML=`<div class="qTop"><div>${topic}<strong>${position}</strong></div><span class="turn">${turn&&member&&mode!=='random'?faces[member.face]+' ':''}${esc(turn||matchLabel(i))}</span>${mode==='relay'&&typeof relayBoardToolsMarkup==='function'?relayBoardToolsMarkup(i):''}${mode==='chaos'&&typeof chaosBoardToolsMarkup==='function'?chaosBoardToolsMarkup(i):''}<div class="status" aria-live="polite"></div></div>
 ${game.bomb?`<div class="track bombTrack" aria-hidden="true"><i style="transform:scaleX(${p.hits/game.goal})"></i></div>`:questionProgress(questions.length,log)}
 <div class="question">${shared?'':pictureSlot(q.pic)}<div class="questionText">${typeset(q.prompt)}</div>${q.english?ib('voice','sound','朗读单词',i,'read'):''}</div>
 ${compound(q)?inputPanel(q,p):`<div class="answers count${q.options.length}">${q.options.map((text,j)=>`<button class="ans" data-do="respond" data-v="${i}:${j}:${serial}" aria-label="${hints[j]} ${esc(text)}" ${ai?'disabled':''}>${q.kind==='整题截图'?'':`<kbd>${hints[j]}</kbd>`}<span>${typeset(text)}</span><i></i></button>`).join('')}</div>`}`;
 if(q.pic&&!shared)showArt(board,deck().images,q.pic);
 if(game.state!=='count'&&(questions[n+1]?.pic||p.warmJob||p.nextArt))warmProblem(p,n);
 if(ai){board.querySelector('.status').textContent='星核守卫思考中…';scheduleSoloAI(game,p)}
 if(mode==='chaos'&&typeof syncChaosUI==='function')syncChaosUI(game);
 return board;
}
act.readPassage=(v,button)=>{
 // A rush miss advances the log, but this board stays visible until the other side answers.
 const [side,serial]=v.split(':'),p=game?.sides[side];
 if(!p||p.stamp!==+serial||!button.isConnected||modal.open||game.state!=='play')return;
 const board=button.closest('.board');
 const open=board.classList.toggle('readingOpen');
 button.textContent=open?'收起':'展开答题';
 button.setAttribute('aria-expanded',String(open));
 if(open){
  button.insertAdjacentHTML('afterend',btn('jumpAnswer',board.querySelector('.mixInput.digits')?'去填写 ↓':'看选项 ↓','readPassage jumpAnswer'));
  if(p.i===1&&board.closest('.ringMatch'))board.querySelector('.qTop').insertAdjacentHTML('beforeend',ib('pause','pause','暂停对局','','readPassage passagePause'));
 }else board.querySelectorAll('.jumpAnswer,.passagePause').forEach(el=>el.remove());
 toggleReading(board,open);board.scrollTop=0;
};
act.jumpAnswer=(_,button)=>{
 const board=button.closest('.board');
 const target=board.querySelector('.answers,.mixInput');
 if(!target)return;
 if(button.dataset.back){
  board.scrollTop=0;button.textContent=button.dataset.back;delete button.dataset.back;
 }else{
  board.scrollTop=target.offsetTop-board.querySelector('.qTop').offsetHeight;
  button.dataset.back=button.textContent;button.textContent='回题干 ↑';
 }
};
function soloCompoundAnswer(q,hit){
 if(q.chem)return chemistry.computer(q,hit);
 if(q.kind==='多选题')return hit?splitAnswer(q.answer):[q.options[0]];
 if(hit)return q.answer;
 if(isDigitKind(q.kind,q.answer))return Number(q.answer)===0?'1':'0';
 if(q.kind==='填空题'&&[...q.answer].length===1)return q.options.find(v=>v!==q.answer);
 // The shuffled prefix is a complete, playable attempt, including repeated tiles.
 const miss=sequenceText(q.kind,q.options.slice(0,answerParts(q.kind,q.answer).length));
 return isRight(q,miss)?'':miss;
}
function scheduleSoloAI(g,p){
 if(!g||g.mode!=='solo'||p?.i!==1||g.state!=='play'||p.until!==null||!p.questions[p.log.length])return;
 clearTimeout(soloTimer);
 const stamp=p.stamp,question=p.questions[p.log.length];
 // Give the pupil time for the extra picks, paging and coefficient entry.
 const c=question.chem;
 const extra=c?c.right.length*460+(c.level==='basic'?0:600)+(c.level==='challenge'?(c.left.length+c.right.length)*630:0)
   +Math.min(3000,440*(Math.ceil(question.options.length/8)-1)):0;
 const delay=(1250+(p.log.length%3)*340+extra)*S.rules.pace;
 soloTimer=setTimeout(()=>{
  soloTimer=0;if(game!==g||g.state!=='play'||p.stamp!==stamp||p.until!==null)return;
  const answer=question.options.findIndex(x=>x===question.answer),hit=Math.random()<.72;
  if(compound(question))return submitChoice(p.i,-1,stamp,soloCompoundAnswer(question,hit));
  let pick=answer;if(!hit){const wrong=question.options.map((_,i)=>i).filter(i=>i!==answer);pick=wrong[p.log.length%wrong.length]??answer}
  act.respond(`${p.i}:${pick}:${stamp}`);
 },delay);
}
let resizeID;window.addEventListener('resize',()=>{clearTimeout(resizeID);resizeID=setTimeout(()=>{if(usesSeats()){positionParty();if(screen==='party')refreshPartyBar()}if(screen==='arena'){if(game?.mode==='flags')voyageFlags.resize(game);else (mode==='pairs'?fitPairText:fitText)($$('.board'))}},85)});
act.voice=v=>{const p=game?.sides[+v],q=p?.questions[p.log.length];if(!q||game.state!=='play'||(!canAnswer(game,p)&&!(game.mode==='boss'&&game.phase==='think')))return;speakingSide=v;speak(q.prompt)};
// Score only the new event. Replay the retained history only after an undo.
function scoreEvent(p,item){
 if(item.missed){p.unclaimed=(p.unclaimed||0)+1;return}
 if(!item.right){p.chain=0;return}
 p.hits++;p.chain++;p.best=Math.max(p.best,p.chain);p.score+=item.gain;
 if(p.dealt!=null)p.dealt+=item.damage||0;
}
function recordAnswer(p,item){
 p.log.push(item);scoreEvent(p,item);
}
function getScores(p){
 p.unclaimed=p.hits=p.score=p.chain=p.best=0;
 if(p.dealt!=null)p.dealt=0;
 for(const item of p.log)scoreEvent(p,item);
}
// Rebuild the normal move sequence from this side's retained answers.
// Every third hit is an ultimate and does not advance the four regular skills.
function undoAnswer(p){
 p.log.pop();getScores(p);
 if(!usesSeats())theatre.restoreAttacks(p.i,p.hits-Math.floor(p.hits/3));
}
// The scoreboard survives question changes. Keep references on the live side,
// never in a saved report. A replay creates new sides and new references.
function scoreNodes(i){
 const fighter=usesSeats()?$('#fighter'+i):null;
 const meter=$('#meter'+i);
 return {fighter,meter,gems:Array.from(meter.children),score:$('#pts'+i),combo:$('#combo'+i),number:$('#gain'+i)};
}
function scoreView(p,gain=0,ultimate=false,answered=true){
 const {score,meter,gems,combo,fighter,number}=p.nodes||(p.nodes=scoreNodes(p.i));
 const charge=p.hits%3,ready=charge===2;
 const hp=game.finish==='hp'||game.relay?.byHealth;
 if(!hp&&score.textContent!==String(p.score))score.textContent=p.score;
 if(!ultimate)meter.classList.remove('charged');
 gems.forEach((e,j)=>e.classList.toggle('full',j<charge));
 meter.classList.toggle('ready',ready);
 if(fighter)fighter.classList.toggle('chargedHero',ready);
 else theatre.ready(p.i,ready);
 if(ultimate&&fighter&&!lowFX()){
  const layer=fighter.querySelector('.novaCard .paint,.novaFace');
  if(layer)move(layer,[{transform:'scale(1)'},{transform:'scale(1.15)',offset:.22},{transform:'scale(1.06)',offset:.55},{transform:'scale(1)'}],830,'cubic-bezier(.21,.57,.29,1)');
 }
 combo.classList.toggle('ready',ready);
 combo.textContent=(p.chain>1?`${p.chain} 连对 · `:'')+(ready?'再对 1 题放大招':`还差 ${3-charge} 题`);
 if((mode==='randomOne'||mode==='multi')&&game.goal<3)combo.textContent=`已答对 ${p.hits} 题`;
 if(mode==='pairs')combo.textContent=(p.chain>1?`${p.chain} 连消 · `:'')+(ready?'再消 1 对放大招':`还差 ${3-charge} 对`);
 if(game.finish==='hp')combo.textContent=p.log.length===game.goal?'已完成':ready?'下一击 · 大招 20':p.chain?'下一击 · 连对 15':'下一击 · 命中 10';
 if(!usesSeats()&&S.rules.stageStyle==='ring')ringStage.syncScore(game,p.i,gain>0,ultimate);
 if(gain){if(answered)rally.report(p.i,p.chain,ultimate,ultimate?skillVoiceTitle(heroOf(sideData(p.i),p.i),4):'');
  if(!hp){number.textContent='+'+gain;number.classList.toggle('super',ultimate);flash(number);bump(score,1.4)}
  if(ultimate&&!lowFX()){meter.classList.add('charged')}
 }
}
act.respond=v=>{
 const [i,j,serial]=v.split(':').map(Number),p=game?.sides[i],q=p?.questions[p.log.length];
 if(!q||compound(q)||!Number.isInteger(j)||j<0||j>=q.options.length)return;
 submitChoice(i,j,serial,q.options[j]);
};
function submitChoice(i,j,serial,value){
 const g=game;if(!g||g.state!=='play'||modal.open)return;
 if(g.voyage)return voyage.submit(g,i,serial,value);
 const p=g.sides[i],n=p.log.length,q=p.questions[n];if(!q||serial!==p.stamp||g.chaos?.openingActive)return;
 g.elapsed=performance.now()-g.start;if(g.elapsed>=g.limit)return closeRound('时间到');
 if(!canAnswer(g,p)||g.mode==='chaos'&&chaosChoiceBlocked(g,p,j))return;
 rememberRoundAnswer(g,p);
 if(String(i)===speakingSide||g.mode==='rush'||g.mode==='boss')stopVoice();
 if(g.mode==='boss')rally.stop();
 const right=isRight(q,value),strike=g.mode==='boss'?raidStrike(g.boss,p,right):null,hit=lifeStrike(g,p,right);
 const ultimate=strike?strike.ultimate:right&&(p.hits+1)%3===0,rawGain=strike?strike.gain:right?scoreFor(p.hits+1):0;
 const gain=g.mode==='chaos'&&typeof chaosScoreGain==='function'?chaosScoreGain(g,i,rawGain):rawGain;
 recordAnswer(p,{...q,...(q.chem?chemistry.record(q,value):{}),chosen:chosenText(value),right,gain,player:player(i,n),...strike,...hit});
 const conceal=g.mode==='rush'&&!right&&g.rushPending===null;
 const board=$('#board'+i),st=board.querySelector('.status');
 board.classList.add(right?'success':'miss');st.textContent=right?ultimate?`大招爆发 +${gain}`:p.chain>1?`${p.chain} 连对 +${gain}`:`答对了 +${gain}`:conceal?'答错了，等待对方':'再接再厉';
 if(hit)st.textContent=right?`${lifeMove(hit)} · 对方 −${hit.damage}`:conceal?'答错了，等待对方':'答错不扣血';
 if(compound(q))lockInput(board,q,conceal,value);
 else board.querySelectorAll('.ans').forEach(b=>{b.disabled=true;const k=Number(b.dataset.v.split(':')[1]),good=q.options[k]===q.answer;if((good&&!conceal)||k===j){b.classList.add(good?'correct':'incorrect');b.querySelector('i').innerHTML=icon(good?'check':'close')}});
 const marker=board.querySelector('.track .now');if(marker)marker.className=right?'ok':'no';
 if(g.bomb)return resolveBomb(g,p,board,st);
 if(strike)return resolveBoss(g,p,board,st);
 scoreView(p,gain,ultimate);
 if(right){
  highlights.score(g,p,gain,ultimate);
  if(g.mode==='multi'&&!lowFX())laneHit(board,i,ultimate);
  else{
   reward(board,i,ultimate);
   if(usesSeats(g.mode))partySpell(i,ultimate);else theatre.strikeAt(i,ultimate);
  }
  if(!ultimate)play(i?'blue':'red');
 }
 else{play('wrong');if(!usesSeats(g.mode))theatre.flinch(i);else move($(`#fighter${i} .rig`),[{transform:'rotate(0)'},{transform:'rotate(-7deg) translateX(-7%)'},{transform:'rotate(3deg) translateX(4%)'},{transform:'none'}],385)}
 if(g.relay)relayAnswer(g,p,right,ultimate,st);
 if(g.mode==='chaos'&&typeof resolveChaosAnswer==='function')resolveChaosAnswer(g,p,right);
 // A special attack must never slow a racer down. Misses still leave time to read the correction.
 afterAnswer(g,p,right,(right?(ultimate&&!g.perfectWin?1390:820):1920)*S.rules.pace);
 wakeClock(g);
};
// Only the latest answer can be undone in modes that affect both teams.
// Keep just the two active runners, even for a full-class match.
function clearRoundReview(g){g.roundReview=null}
function rememberRoundAnswer(g,p){
 if(!g.relay&&!g.chaos)return;
 g.roundReview={
  side:p.i, scores:g.sides.map(s=>s.score),
  hits:p.hits, chain:p.chain, best:p.best, unclaimed:p.unclaimed,
  relay:g.relay?.teams.map((t,i)=>({until:g.sides[i].until,idx:t.idx,hp:t.hp,streak:t.streak,bounty:t.bounty,
   lastStand:t.lastStand,boostNext:t.boostNext,shield:t.shield,runner:{...t.runners[t.idx]}})),
  charge:g.chaos?.sides[p.i].chargeNext,choices:g.chaos?.sides[p.i].choices
 };
}
function roundLocked(g,i){
 return !!(g.chaos?.openingActive||g.chaos?.sides[i].drafting);
}
function undoRoundAnswer(g,p){
 const a=g.roundReview;
 if(!a||a.side!==p.i||roundLocked(g,p.i))return;
 clearRoundReview(g);p.log.pop();p.until=null;
 for(const key of ['hits','chain','best','unclaimed'])p[key]=a[key];
 const redraw=[p];
 if(g.relay){
  g.relay.finish='';g.relay.winner=-1;
  g.relay.teams.forEach((t,i)=>{
   const {runner,until,...fields}=a.relay[i];
   const changed=t.idx!==fields.idx,outgoing=t.runners[t.idx];
   Object.assign(t,fields);
   t.runners[t.idx]=runner;t._hudSig=null;
   if(!changed)return;
   replaceRelayFighter(g,i,outgoing);
   const side=g.sides[i];
   if(side===p)return;
   side.until=until>g.elapsed?until:null;
   if(side.until===null)redraw.push(side);
  });
 }
 if(g.chaos)g.chaos.sides[p.i].chargeNext=a.charge;
 for(const s of g.sides){s.score=a.scores[s.i];scoreView(s)}
 theatre.restoreAttacks(p.i,p.hits-Math.floor(p.hits/3));
 showBatch(redraw);
 if(g.chaos)restoreChaosChoices(g,p,a.choices);
 updateMission(g);pausePanel();
}
function paused(){if(game?.voyage)return voyage.pause(game);pauseForPanel(pausePanel)}
function pauseForPanel(openPanel){
 if(!game||game.state!=='play')return;
 const g=game;
 if(g.chaos?.openingActive)chaosOpeningTick(g,performance.now());
 else g.elapsed=performance.now()-g.start;
 if(g.elapsed>=g.limit)return closeRound('时间到');
 g.state='paused';if(g.bomb)flowerFreeze(true);highlights.clear();rally.stop();theatre.freeze(true);syncMix();stopClock();clearTimeout(soloTimer);soloTimer=0;stopVoice();clearShow();openPanel();
}
// A teacher may undo both teams in one pause. Check the final scores before accepting any new input.
const pausedFinish=g=>g.mode==='tug'&&objective(g).finish;
function pausePanel(){
 if(game.bomb)return bombPause(game);
 if(game.mode==='boss')return bossPause(game);
 if(game.mode==='pairs')return pausePairs(game);
 const g=game,both=g.mode==='rush'||g.mode==='grid'||g.mode==='gomoku';
 const finish=pausedFinish(g);
 const controls=(v,undo,skip)=>`<div class="row">${btn('undo','撤回上题','sm',v,undo?'':'disabled')}${g.perfectWin?'':btn('skip','跳过本题','sm',v,skip?'':'disabled')}</div>`;
 const common=both?controls('both',g.sides.some(p=>p.log.length),g.phase==='answer'):'';
 const note=g.relay||g.chaos?'可撤回双方最近一次答题。使用技能、抽卡、求助或开宝箱后不能撤回。':g.perfectWin?'先拿满分立即获胜，否则比总分。可撤回，不能跳题。':(g.mode==='grid'||g.mode==='gomoku')?'撤回会移除最近一手。答对后请先落子。':g.mode==='rush'?'撤回和跳过按同一道题处理，没抢到的题不计为答错。':'撤回会还原分数和能量，跳题按未得分记录。';
 const tip=finish?'旗帜已到终点。可继续撤回，或按空格结算。':(g.finish==='hp'?lifeHint+'。撤回会恢复血量。'+(both?'双方一起撤回，没抢到不算错。':'')+'题尽或到时比剩余血量，同血平局。':note)+'按空格继续。';
 const actions=btn('quit',g.series?'退出整场':'退出')+(finish?'':btn('end',g.series?'结束本批':'提前结算'))+'<i class="fill"></i>'+btn('resume',finish?'确认结算':icon('play')+'继续游戏','primary');
 panel(icon('pause')+'课堂暂停',`<div class="pauseCards ${g.mode==='multi'?'partyPause':''}">${g.sides.map(p=>`<section class="c${p.seat??p.i}"><strong>${esc(matchLabel(p.i))}</strong><p>${g.relay?.byHealth?`全队 ${relayHealth(g.relay,g.relay.teams[p.i])} / ${g.relay.totalHp} 血 · `:g.finish==='hp'?`剩余 ${lifeLeft(g,p.i)} / ${g.hpMax} 血 · `:''}${p.score} 分 · 已答 ${attempts(p)} / ${p.questions.length} 题</p>${both?'':controls(p.i,g.relay||g.chaos?g.roundReview?.side===p.i&&!roundLocked(g,p.i):p.log.length,!finish&&!roundLocked(g,p.i)&&p.log.length<p.questions.length&&p.until===null)}</section>`).join('')}</div>${common}${g.mode==='multi'?reachControl(g):''}<p class="note">${tip}</p>`,actions,{block:true,close:act.resume,size:g.mode==='multi'?'wide':''});
}
act.pause=paused;
act.undo=v=>{
 const g=game;if(g?.state!=='paused')return;theatre.rewind();delete g.highlights;if(g.mode==='boss')return undoBoss(g);if(v==='both')return undoShared(g);
 const p=g.sides[+v];if(!p.log.length)return;if(g.relay||g.chaos)return undoRoundAnswer(g,p);undoAnswer(p);p.until=null;scoreView(p);showQuestion(p);updateMission(g);pausePanel();
};
act.skip=v=>{
 const g=game;if(g?.state!=='paused'||g.perfectWin||pausedFinish(g))return;if(g.mode==='boss')return skipBoss(g);if(v==='both')return skipShared(g);
 const p=g.sides[+v];if(!p.questions[p.log.length]||p.until!==null||roundLocked(g,p.i))return;rememberRoundAnswer(g,p);appendSkip(p);showQuestion(p);
 if(queuesDone(g))return finishEarly(completedLabel(g));pausePanel();
};
act.resume=()=>{
 const g=game;if(!g||g.state!=='paused')return;
 if(g.voyage)return voyage.resume(g);
 if(g.bomb&&g.phase==='handoff')return bombPick(g);
 const finish=pausedFinish(g);
 if(finish)return finishEarly(finish);
 dismiss();g.start=performance.now()-g.elapsed;if(g.chaos?.openingActive)g.chaos.openingLastNow=g.start;g.state='play';if(g.bomb)flowerFreeze(false);theatre.freeze(false);syncMix();
 if(g.relay)syncRelayBoardTools(g);
 if(g.mode==='solo')scheduleSoloAI(g,g.sides[1]);if(!g.bomb&&!g.chaos?.openingActive)play('go');tick();
};
function finishEarly(reason='老师结算'){game.duration=game.elapsed;game.reason=reason;settle()}
act.end=()=>game.series?confirmBox('结束本批','<p>记录本批已得分数。还有其他批次时，下一批会进入选人页。</p>','结束本批',()=>finishEarly(),pausePanel):confirmBox('提前结算',game.relay?.byHealth?'<p>按场上和候补的总剩余血量结算，同血平局。</p>':game.finish==='hp'?'<p>按剩余血量结算，同血平局。无人答对时不排名、不计入总榜。</p>':game.mode==='pairs'?'<p>按已消除的对数结算。多人进度相同时，配错少的选手排在前面。</p>':canRace(game.mode)?'<p>按当前总分结算，同分并列。全员零分时不排名，不计入总榜。</p>':'<p>按当前进度生成本场战报。</p>','确认结算',()=>finishEarly(),pausePanel);
act.quit=()=>confirmBox(game.series?'退出整个分批赛':'退出对战',game.series?'<p>退出会放弃所有批次成绩。要保留分数，请先结束本批。</p>':'<p>本局未完成，退出后不会记录成绩。</p>','退出',home,pausePanel,'bad');
window.addEventListener('keydown',e=>{
 if(document.getElementById('lockedGate'))return;
 if(e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
 if(screen.startsWith('silk'))return silkHub.key(e);
 if(modal.open){if(e.code==='Space'&&game?.state==='paused'&&$('[data-do="resume"]')){e.preventDefault();act.resume()}return}
 if(screen==='voyage'&&e.code==='Escape'){e.preventDefault();hall();return}
 if(game?.voyage&&voyage.keyboard(game,e))return;
 if(screen==='cover'&&['Enter','NumpadEnter','Space'].includes(e.code)&&!e.target.closest('button')){e.preventDefault();act.enterGame();return}
 if(screen==='dojo'&&e.code==='Escape'){e.preventDefault();act.leavePractice();return}
 if(screen==='modes'&&e.code==='Escape'){e.preventDefault();cover();return}
 if(e.code==='Escape'&&screen==='party'&&batches.waiting()){e.preventDefault();act.leaveBatches();return}
 if(e.code==='Escape'&&['draw','home','party','result'].includes(screen)){e.preventDefault();if((screen==='home'&&mode==='random')||(screen==='party'&&mode==='randomOne'))act.rollBack();else hall();return}
 if(e.code==='Escape'&&game?.state==='count'){e.preventDefault();if(game.series)batches.stage(game.series);else home();return}
 if(game?.state==='count'&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();act.startNow();return}
 if(game?.state!=='play')return;
 if(e.code==='Space'||e.code==='Escape'){e.preventDefault();paused();return}
 if(/^(?:Digit\d|Numpad\d|Delete|Backspace|KeyQ|KeyU)$/.test(e.code)){
  const i=Number(e.code.startsWith('Numpad')||e.code==='Delete'||e.code==='KeyU'),seat=game.sides[i],q=seat?.questions[seat.log.length];
  if(q?.chem&&canAnswer(game,seat)){
   const key=chemInput.shortcut(q,seat,e.code);
   if(key){e.preventDefault();act.mixInput(`${i}:${key}:${seat.stamp}`);return}
  }
 }
 if(game.mode==='grid'&&/^(Digit|Numpad)[1-9]$/.test(e.code)){e.preventDefault();act.place(String(Number(e.code.slice(-1))-1));return}
 if(usesSeats(game.mode)&&game.mode!=='randomOne')return;
 if(['Enter','NumpadEnter'].includes(e.code)){
  const side=game.sides[e.code==='Enter'?0:1];
  if(side&&side.questions[side.log.length]?.kind&&compound(side.questions[side.log.length])){e.preventDefault();act.mixInput(`${side.i}:ok:${side.stamp}`)}
  return;
 }
 if(e.code==='KeyQ'||e.code==='KeyU'){
  const i=e.code==='KeyQ'?0:1,p=game.sides[i],q=p?.questions[p.log.length];
  if(q&&isSequence(q.kind,q.answer)&&q.options.length>4){e.preventDefault();act.mixInput(`${i}:group:${p.stamp}`)}
  return;
 }
 const k=shortcuts.indexOf(e.code);if(k<0||(k>=4&&(game.mode==='solo'||game.sides.length<2)))return;e.preventDefault();const i=k>>2,p=game.sides[i],q=p.questions[p.log.length];
 if(q&&(q.chem||q.kind==='多选题'||isSequence(q.kind,q.answer)))return act.mixInput(`${i}:${4*(p.tilePage||0)+k%4}:${p.stamp}`);
 act.respond(`${i}:${k%4}:${game.sides[i].stamp}`);
});
document.addEventListener('visibilitychange',()=>{
 if(game?.state==='count')tick();
 else if(document.hidden)paused();
});
