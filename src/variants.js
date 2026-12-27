const queuesDone=g=>g.sides.every(p=>p.log.length===p.questions.length);
const completedLabel=g=>g.mode==='randomOne'?'答题结束':g.mode==='multi'?'全员完成':'双方完成';
function canAnswer(g,p){
 if(g.voyage)return voyageRules.accepts(g,p.i);
 if(p.until!==null||g.phase!=='answer')return false;
 if(g.mode==='chaos'&&typeof chaosCanAnswer==='function'&&!chaosCanAnswer(g,p))return false;
 if(g.mode==='rush')return g.rushPending!==p.i;
 return (g.mode!=='grid'&&g.mode!=='gomoku')||g.turn===p.i;
}
function missionMarkup(g){
 if(g.mode==='tug')return `<div class="tugMeter"><b></b><div class="tugLine">${idxList(pullLimit(g.goal)*2+1).map(()=>'<i></i>').join('')}<em>${icon('flag')}</em></div></div>`;
 if(g.mode==='relay')return relayMissionMarkup(g);
 if(g.mode==='grid'||g.mode==='gomoku'||g.mode==='rush')return '<div class="missionText"></div>';
 return '';
}
function updateMission(g){
 if(g.mode==='relay')return updateRelayMission(g);
 if(g.mode!=='tug'&&g.mode!=='rush'&&g.mode!=='grid'&&g.mode!=='gomoku')return;
 const o=g.mode==='rush'?null:objective(g);
 if(g.mode==='tug'){
  const meter=$('.tugMeter');meter.querySelector('b').textContent=o.finish||(!o.pull?`领先 ${o.limit} 格获胜`:`${sideLabel[o.pull>0?0:1]}领先 ${Math.abs(o.pull)} 格`);
  meter.querySelector('em').style.left=(50-o.pull/o.limit*50)+'%';
 }else if(g.mode==='rush'){
  $('.missionText').textContent=g.phase==='wait'?'本题揭晓':g.rushPending===null?(g.finish==='hp'?'先答对出招':'先答对得分'):`等待${sideLabel[1-g.rushPending]}作答`;
 }else if(g.mode==='grid'||g.mode==='gomoku'){
  $('.missionText').textContent=o.finish||`${sideLabel[g.turn]}${g.phase==='place'?'落子':g.phase==='wait'?'回合结束':'作答'}`;
 }
 return o;
}
function advanceBoards(g){
 if(g.bomb)return advanceBomb(g);
 if(g.mode==='boss')return advanceBoss(g);
 if(g.mode==='rush'||g.mode==='grid'||g.mode==='gomoku'){
  if(g.advanceAt===null||g.elapsed<g.advanceAt)return;
  g.advanceAt=null;g.phase='answer';stopVoice();
  if(g.mode==='grid'){g.turn=1-g.turn;gridTurn(g)}else if(g.mode==='gomoku'){g.turn=1-g.turn;gomokuTurn(g)}else showBatch(g.sides);
  updateMission(g);return;
 }
 let ready;
 for(const p of g.sides)if(p.until!==null&&g.elapsed>=p.until){
  p.until=null;(ready||(ready=[])).push(p);
 }
 if(ready)showBatch(ready,g.mode==='pairs');
}
function afterAnswer(g,p,right,delay){
 if(g.mode==='rush')return resolveRush(g,p,right,delay);
 if(g.mode==='grid'||g.mode==='gomoku'){
  g.moves.push(p.i);g.phase=right?'place':'wait';
  if(g.mode==='gomoku')g.extraPlace=right&&p.hits>0&&p.hits%3===0?1:0;
  if(right)$('#board'+p.i+' .status').textContent=g.extraPlace?'大招爆发！请连落 2 子':'答对了，请落子';
  else g.advanceAt=g.elapsed+delay;
  if(g.mode==='gomoku')drawGomoku(g);else drawGrid(g);
  updateMission(g);if(!right&&queuesDone(g))closeRound('双方完成');return;
 }
 p.until=g.elapsed+delay;
 if(g.finish==='hp'&&p.dealt>=g.hpMax)return closeRound('血量清零');
 // Finishing early requires every answer to be correct. All other results use points.
 if(g.perfectWin&&right&&p.hits===g.goal){g.first=p.i;return closeRound('率先满分')}
 const o=updateMission(g);
 if(o?.finish)closeRound(o.finish);else if(queuesDone(g))closeRound(completedLabel(g));
}
function appendSkip(p,missed=false){
 const n=p.log.length,q=p.questions[n];
 recordAnswer(p,{...q,chosen:'',right:false,gain:0,missed,player:player(p.i,n)});scoreView(p);
}
// A wrong first tap locks only that side. Reveal the key when the race has ended.
function resolveRush(g,p,right,delay){
 if(!right&&g.rushPending===null){g.rushPending=p.i;updateMission(g);return}
 const other=g.sides[1-p.i],panel=$('#board'+other.i),unclaimed=g.rushPending===null;
 if(unclaimed){appendSkip(other,true);panel.classList.add('lostRace');panel.querySelector('.track .now').className='lost'}
 const item=other.log[other.log.length-1];
 panel.querySelector('.status').textContent=unclaimed?'对方抢先答对':'再接再厉';
 if(compound(item))lockInput(panel,item,false);
 else panel.querySelectorAll('.ans').forEach((b,j)=>{b.disabled=true;if(item.options[j]===item.answer){b.classList.add('correct');b.querySelector('i').innerHTML=icon('check')}});
 g.phase='wait';g.rushPending=null;g.advanceAt=g.elapsed+Math.max(delay,1050*S.rules.pace);updateMission(g);
 if(g.finish==='hp'&&p.dealt>=g.hpMax)closeRound('血量清零');
 else if(queuesDone(g))closeRound('抢答结束');
}
function gridTurn(g){
 g.phase='answer';showQuestion(g.sides[g.turn]);drawGrid(g);
}
function drawGrid(g){
 const o=objective(g),panel=$('#board'+(1-g.turn)),place=g.phase==='place',label=sideLabel[g.turn];
 panel.className=`board c${1-g.turn} chessSide`;panel.setAttribute('aria-label','星阵棋盘');
 panel.innerHTML=`<div class="gridTitle"><strong class="c${g.turn}">${o.finish||(place?`${label}点空格落子`:g.phase==='wait'?'回合结束':`等待${label}答题`)}</strong><span>红 ${o.count[0]}　蓝 ${o.count[1]}</span></div>
 <div class="chessBox"><div class="chessGrid ${place?'selecting':''}">${o.cells.map((side,j)=>`<button data-do="place" data-v="${j}" aria-label="第 ${j+1} 格，${side==null?'空位':sideLabel[side]}" class="squareCell ${side==null?'vacant':'c'+side} ${o.line?.includes(j)?'aligned':''}" ${place&&side==null?'':'disabled'}>${side==null?j+1:`<b>${portrait(heroOf(S.teams[side],side))}</b>`}</button>`).join('')}</div></div>
 <div class="chessHint">${place?'点空格或按数字键 1 – 9':'横、竖、斜连成三格获胜'}</div>`;
 $('#board'+g.turn).setAttribute('aria-label',label+'答题区');
}
act.place=v=>{
 const g=game,j=Number(v);if(!g||g.state!=='play'||modal.open||g.mode!=='grid'||g.phase!=='place'||!Number.isInteger(j)||j<0||j>8||objective(g).cells[j]!=null)return;
 g.elapsed=performance.now()-g.start;if(g.elapsed>=g.limit)return closeRound('时间到');
 const log=g.sides[g.turn].log;log[log.length-1].cell=j;g.phase='wait';g.advanceAt=g.elapsed+560*S.rules.pace;wakeClock(g);play('join');
 $('#board'+g.turn+' .status').textContent='已落子';drawGrid(g);const o=updateMission(g);bump($$('.squareCell')[j],1.22);
 if(o.line&&!lowFX())burst($$('.squareCell')[o.line[1]],g.turn,24);
 if(o.finish)closeRound(o.finish);else if(queuesDone(g))closeRound(completedLabel(g));
};
function undoShared(g){
 if(!g.sides.some(p=>p.log.length))return;
 g.advanceAt=null;g.phase='answer';
 if(g.mode==='grid'||g.mode==='gomoku'){
  if(!g.moves.length)return;
  g.turn=g.moves.pop();const p=g.sides[g.turn];undoAnswer(p);scoreView(p);
  if(g.mode==='gomoku')gomokuTurn(g);else gridTurn(g);
 }else{
  for(const p of g.sides){if(g.rushPending===null||g.rushPending===p.i)undoAnswer(p);scoreView(p);showQuestion(p)}
  g.rushPending=null;
 }
 updateMission(g);pausePanel();
}
function skipShared(g){
 if(g.phase!=='answer')return;
 if(g.mode==='grid'||g.mode==='gomoku'){
  appendSkip(g.sides[g.turn]);g.moves.push(g.turn);g.turn=1-g.turn;
  if(!queuesDone(g)){if(g.mode==='gomoku')gomokuTurn(g);else gridTurn(g)}
 }else{
  for(const p of g.sides)if(g.rushPending!==p.i)appendSkip(p);
  g.rushPending=null;if(!queuesDone(g))showBatch(g.sides);
 }
 if(queuesDone(g))return finishEarly('双方完成');updateMission(g);pausePanel();
}
