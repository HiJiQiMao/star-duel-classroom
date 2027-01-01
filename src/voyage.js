// UI adapter for the two journeys. A round has one shared, pausable clock.
// Only the answer phase consumes time. Grading, review and the assistance
// decision are always teacher-paced, even in timed sessions.
const voyage=(()=>{
 const rules=voyageRules,art=voyageArt;
 function setup(id,heroes){stopGame();stopRolling();mode=id;voyageSetup.start(id,heroes)}
 window.addEventListener('blur',()=>{if(game?.voyage&&game.state==='play')pause(game)});
 function dispose(g){clearTimeout(g.voyage.timer);g.voyage.timer=0;g.voyage.running=false}
 function live(g,phase){return game===g&&!!g?.voyage&&g.state==='play'&&!modal.open&&!document.hidden&&(!phase||g.phase===phase)}
 function valid(token,phase){return live(game,phase)&&Number(token)===game.voyage.token}
 function paintClock(g){
  const v=g.voyage,clock=$('#vClock');if(!clock)return;
  const value=g.phase!=='answer'?'已停表':!v.seconds?'不限时':fmtTime(Math.ceil(v.ms/1000));
  if(clock.textContent!==value)clock.textContent=value;
  clock.classList.toggle('vHurry',!!v.seconds&&g.phase==='answer'&&v.ms<=5000);
 }
 function stopTiming(g,now=performance.now()){
  const v=g.voyage;
  if(v.running){
   const dt=clamp(now-v.from,0,v.ms);g.elapsed+=dt;v.ms-=dt;
  }
  dispose(g);
 }
 function timedOut(g){
  const v=g.voyage;
  if(g.phase!=='answer'||!v.running||v.ms===Infinity)return false;
  if(performance.now()-v.from<v.ms)return false;
  stopTiming(g);stopVoice();rules.expire(g);play('time');paintPhase(g);return true;
 }
 function runClock(g,fresh=false){
  const v=g.voyage;
  if(fresh)v.ms=v.seconds?v.seconds*1000:Infinity;
  if(g.phase!=='answer'||g.state!=='play'){paintClock(g);return}
  v.from=performance.now();v.running=true;paintClock(g);
  if(v.ms===Infinity)return;
  const token=v.token;
  const beat=()=>{
   if(game!==g||v.token!==token||g.state!=='play'||!v.running)return;
   if(document.hidden)return pause(g);
   if(timedOut(g))return;
   const now=performance.now(),dt=clamp(now-v.from,0,v.ms);
   g.elapsed+=dt;v.ms-=dt;v.from=now;paintClock(g);
   v.timer=setTimeout(beat,Math.max(1,Math.ceil(v.ms%1000||1000)));
  };
  beat();
 }
 function launch(){
  if(screen!=='voyage'||game||modal.open)return;
  const config=voyageSetup.read();if(!config)return;
  const bank=deck(),goal=config.goal,hands=drawQuestions(bank,goal,mode);
  const g={mode,id:uid(),goal,name:bank.name,deckId:bank.id,state:'play',phase:'answer',elapsed:0,limit:Infinity,
   sides:hands.map((questions,i)=>({i,questions,log:[],hits:0,score:0,chain:0,best:0,unclaimed:0,until:null,stamp:0}))};
  const v=rules.create(g,config);if(!v)return say('无法开局，请核对参赛名单和题库数量');
  stopGame();game=g;
  v.heroes=v.labels.map(voyageSetup.byId);v.page=0;v.order='source';v.excludeMode=false;
  setView('arena',`<main class="stage arena vArena ${v.together?'vDuo vSky'+v.route:'vFlags'}">
   <header class="vHeader"><strong>${v.together?icon('spark'):art.pennant()}${activeMode().name}</strong>
    <div id="vRound" aria-live="polite"></div><div id="vClock" role="timer"></div>
    <div class="vNav">${btn('pause',icon('pause')+'<span>暂停</span>','toolbar-btn','','aria-label="暂停对局"')}${toolsBar(false)}</div>
   </header>
   ${v.together?voyageDuo.arena(g):voyageFlags.arena(g)}
  </main>`);
  play('start');rally.countdown();g.phase='opening';v.introLeft=introLength;
  $('.vArena').insertAdjacentHTML('beforeend',`<div class="vOpening"><strong>${activeMode().name}</strong><b role="timer"></b>${btn('vReady','跳过倒计时')}</div>`);
  startIntro(g);
 }
 act.vStart=launch;
 function startIntro(g){
  const v=g.voyage;v.openAt=performance.now();
  function beat(){
   if(!live(g,'opening')){if(game===g&&document.hidden)pause(g);return}
   const left=v.introLeft-(performance.now()-v.openAt);
   if(left<=0)return act.vReady();
   const n=Math.ceil(left/1000),digit=$('.vOpening b');
   if(digit.textContent!==String(n)){digit.textContent=n;rally.call(16-n);play('tick')}
   v.timer=setTimeout(beat,Math.ceil(left-(n-1)*1000));
  }
  beat();
 }
 act.vReady=()=>{
  const g=game;if(!g?.voyage||!live(g,'opening'))return;
  dispose(g);$('.vOpening')?.remove();g.phase='answer';rally.call(0);newRound(g);
 };
 function newRound(g){
  const v=g.voyage;stopVoice();
  v.page=0;v.excludeMode=false;
  const n=v.step+1;
  $('#vRound').textContent=`第 ${n} / ${g.goal} ${v.together?'轮':'题'}`;
  if(v.together)voyageDuo.question(g);else voyageFlags.question(g);
  runClock(g,true);if(document.hidden)pause(g);
 }
 function paintPhase(g){
  const v=g.voyage;
  if(g.phase!=='answer'){stopTiming(g);stopVoice()}
  paintClock(g);
  if(v.together)voyageDuo.phase(g);else voyageFlags.phase(g);
 }
 function submit(g,i,serial,value){
  if(!live(g,'answer')||!rules.accepts(g,i))return;
  const v=g.voyage,p=g.sides[i],q=p.questions[v.step];
  if(!q||serial!==p.stamp||timedOut(g))return;
  if(speakingSide===String(i))stopVoice();
  const answer={right:isRight(q,value),chosen:chosenText(value),...(q.chem?chemistry.record(q,value):{})};
  if(!rules.submit(g,i,answer))return;
  p.stamp++;
  if(g.phase==='answer'){play('select');voyageDuo.wait(g,i);return}
  paintPhase(g);
 }
 act.vWithdraw=value=>{
  const [token,i]=value.split(':').map(Number);
  if(!valid(token,'answer')||timedOut(game))return;
  const g=game;
  stopTiming(g);
  if(rules.withdraw(g,i)){voyageDuo.resetCard(i);showBatch([g.sides[i]]);voyageDuo.refresh(g)}
  runClock(g);
 };
 act.vRescue=value=>{
  const [token,accept]=value.split(':');if(!valid(token,'offer'))return;
  const g=game;if(!rules.offer(g,accept==='1'))return;
  if(g.phase!=='answer')return paintPhase(g);
  voyageDuo.retry(g);play('enter');runClock(g,true);
 };
 act.vNext=token=>{
  if(!valid(token,'feedback'))return;
  const g=game;
  if(g.voyage.step===g.goal)return settleJourney(g);
  if(rules.next(g))newRound(g);
 };
 function undo(g){
  if(g!==game||!rules.undo(g))return;
  dismiss();g.state='play';syncMix();
  if(g.phase==='mark'){voyageFlags.phase(g);paintClock(g);return}
  newRound(g);
 }
 act.vEditMark=token=>{
  if(valid(token,'feedback')&&!game.voyage.together)undo(game);
 };
 function menu(){
  const g=game;if(!g?.voyage||g.state!=='paused')return;
  if(g.phase==='opening')return panel('开场已暂停','<p>继续倒计时后开始答题。</p>',btn('vQuit','退出本局')+btn('resume','继续','primary'),{block:true,close:act.resume});
  const v=g.voyage,duo=v.together,graded=g.phase==='feedback';
  const details=duo?`已点亮 ${v.tally.stars} 星 · 合击 ${v.tally.sync} 次`:`${v.ships.length} 组 · 已确认 ${v.step-v.tally.skipped} 题`;
  const message=graded?'本轮已经记录，可撤回本轮。':g.phase==='mark'?'本题还没有确认。继续后可完成判题。':'已经保留本题进度，继续后接着作答。';
  panel(icon('pause')+'已暂停',`<div class="vPause"><h3>${activeMode().name}　${details}</h3><p>${message}</p>
   <div>${graded?btn('vUndo',icon('restore')+(duo||g.sides[0].log[v.step-1]?.missed?'撤回本轮':'修改判题'),'sm'):btn('vSkip',icon('next')+'跳过本轮','sm')}
   ${btn('vEnd',icon('trophy')+'提前结算','sm')}${btn('vQuit',icon('back')+'退出本局','sm')}</div></div>`,btn('resume',icon('play')+'继续游戏','primary'),{block:true,close:act.resume});
 }
 function pause(g){
  if(g!==game||g.state!=='play')return;
  if(g.phase==='opening')g.voyage.introLeft=Math.max(0,g.voyage.introLeft-(performance.now()-g.voyage.openAt));
  if(g.phase==='answer'&&!document.hidden)timedOut(g);
  stopTiming(g);g.state='paused';stopVoice();rally.stop();clearShow();syncMix();menu();
 }
 function resume(g){
  if(g!==game||g.state!=='paused'||document.hidden)return;
  dismiss();g.state='play';syncMix();if(g.phase==='opening')startIntro(g);else runClock(g);
 }
 act.vUndo=()=>{
  const g=game;if(!g?.voyage||g.state!=='paused'||g.phase!=='feedback')return;
  if(!g.voyage.together)return undo(g);
  confirmBox('撤回本轮','<p>本轮的星星、星灯和答题记录会恢复到作答前，两人重新回答这两道题。</p>','撤回本轮',()=>undo(g),menu);
 };
 act.vSkip=()=>{
  const g=game;if(!g?.voyage||g.state!=='paused'||g.phase==='feedback')return;
  confirmBox('跳过本轮',`<p>本轮的输入不会计分，也不会计为错题。${g.voyage.together?'通关目标按剩余有效轮次计算。':'已选择的扬帆机会仍会保留。'}</p>`,'确认跳过',()=>{
   if(game!==g||!rules.skip(g))return;
   dismiss();g.state='play';syncMix();paintPhase(g);
  },menu);
 };
 act.vQuit=()=>confirmBox('退出本局','<p>回到开局设置。本局不生成战报。</p>','退出',()=>{stopGame();voyageSetup.refresh()},menu,'bad');
 act.vEnd=()=>{
  const g=game;if(!g?.voyage||g.state!=='paused')return;
  const message=g.voyage.together?'只保留已经提交的答案，未交卷不计错。':'只保留老师已确认的判题结果，当前未确认的选择会丢弃。';
  confirmBox('提前结算','<p>'+message+' 整局没有有效作答时不会保存战报。</p>','确认结算',()=>{
   if(game!==g)return;
   if(g.voyage.together&&g.phase!=='feedback')rules.resolveDuo(g);
   settleJourney(g,true);
  },menu);
 };
 function keyboard(g,e){
  if(g.state!=='play')return true;
  if(['Space','Escape'].includes(e.code)){e.preventDefault();pause(g);return true}
  if(e.code==='Enter'&&!e.target.closest('button')){
   if(g.phase==='feedback'){e.preventDefault();act.vNext(g.voyage.token);return true}
   if(!g.voyage.together&&g.phase==='answer'){e.preventDefault();act.vReveal(g.voyage.token);return true}
  }
  return !g.voyage.together||g.phase!=='answer';
 }
 function settleJourney(g,early=false){
  if(game!==g||g.state==='done')return;
  stopTiming(g);g.state='done';dismiss();
  const v=g.voyage,o=rules.objective(g);
  if(!o.attempts){stopGame();voyageSetup.refresh();say('本局没有确认的作答，未保存战报');return}
  const report={id:g.id,name:g.name,deckId:g.deckId,date:Date.now(),mode:g.mode,goal:g.goal,
   seconds:Math.round(g.elapsed/100)/10,reason:early?'老师结算':'答题结束',objective:{...o,seconds:v.seconds},
   sides:g.sides.map((p,i)=>({name:v.together?v.names[i]:v.classLabel,hero:v.labels[i]||'',score:p.score,hits:p.hits,best:p.best,unclaimed:p.unclaimed,log:p.log}))};
  rememberReportPictures(report);
  stopGame();S.history.unshift(report);S.history.length=Math.min(S.history.length,30);
  lastReport=report;voyageResults.show(report);save();
 }
 act.vAgain=()=>{if(screen!=='result'||game)return;voyageSetup.refresh();launch()};
 act.vAdjust=()=>voyageSetup.refresh();
 return {setup,refresh:voyageSetup.refresh,submit,pause,resume,keyboard,dispose,valid,timedOut,paintPhase};
})();
