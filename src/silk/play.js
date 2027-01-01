// Stamps prevent a release on an old question or rapid taps from crossing the
// feedback boundary. One timer wakes only for a displayed second or transition.
function stopMatch(){
 const g=match;match=null;
 if(g){clearTimeout(g.timer);g.timer=0;stopVoice();for(const p of g.sides)p.pad=null}
}
function leaveSilk(view){
 stopMatch();releaseImages();fitting=null;finishState=null;
 if(view!=='prep'){desk=null;recentBook=null}
}
let beforeSilence=null;
function toggleSilence(){
 const on=S.music||S.sound;
 if(on){
  beforeSilence={music:!!S.music,sound:!!S.sound};S.music=S.sound=false;
  rally.stop();stopVoice();playCue.stop();
 }else{
  Object.assign(S,beforeSilence||{music:true,sound:true});beforeSilence=null;beginAudio();
 }
 syncMix();paintAudioButtons();saveSelection();say(on?'已静音':'声音已恢复');
}
// Main number row on the left, numeric keypad on the right. Use physical
// codes so both pupils can type simultaneously, including a negative decimal.
const numberKeys={Minus:'-',Period:'.',Backspace:'clear',NumpadSubtract:'-',NumpadDecimal:'.',Delete:'clear'};
function silkKeydown(e){
 if(e.code==='KeyM'){e.preventDefault();toggleSilence();return}
 if(modal.open){
  if(e.code==='Space'&&match?.paused&&$('[data-do=silkResume]')){e.preventDefault();resumeMatch()}
  return;
 }
 if(e.code==='Escape'){
  e.preventDefault();
  if(screen==='silkRoom')act.silkCloseMirror();else if(match)pauseMatch();else if(screen==='silkResult')showSetup();else hall();return;
 }
 const g=match;if(!g||g.paused)return;
 if(e.code==='Space'){e.preventDefault();pauseMatch();return}
 if(g.phase!=='play'||g.sides.length>2)return;
 const code=e.code,at=shortcuts.indexOf(code),enter=code==='Enter'||code==='NumpadEnter',group=code==='KeyQ'||code==='KeyU';
 const digit=/^(Digit|Numpad)[0-9]$/.test(code)?code.slice(-1):numberKeys[code];
 if(at<0&&!enter&&!group&&!digit)return;
 const i=g.sides.length===1?0:at<0?Number(code.startsWith('Numpad')||code==='Delete'||code==='KeyU'):at>>2,p=g.sides[i],q=p.questions[p.index];
 if(!q||p.phase!=='answer')return;
 if(q.chem){
  const key=chemInput.shortcut(q,p,code);
  if(key){e.preventDefault();act.silkKey(`${i}:${key}:${p.stamp}`);return}
 }
 if(isDigitKind(q.kind,q.answer)){
  if(!digit&&!enter)return;
  e.preventDefault();
  if(!p.pad?.writing||digit==='clear'||enter)act.silkKey(`${i}:${enter?'ok':digit}:${p.stamp}`);
  return;
 }
 if(digit)return;
 if((enter&&!compound(q))||(group&&(!isSequence(q.kind,q.answer)||q.options.length<=4)))return;
 e.preventDefault();
 if(compound(q))act.silkKey(`${i}:${enter?'ok':group?'group':p.tilePage*4+at%4}:${p.stamp}`);
 else act.silkAnswer(`${i}:${at%4}:${p.stamp}`);
}
function laneAt(p){return $('#silkLane'+p.i)}
function showName(p){return p.wish==='flight'?'起飞':'走秀'}
// No texture, particle loop, global overlay or animation timer. The two
// halves of one vector drawing stay behind the model in the child's lane.
function celebration(p){
 const flight=p.wish==='flight',garden=p.wish==='garden';
 const track=flight?
  '<path d="M8 273 119 166H184L312 53M54 287 156 190H218L286 133M51 76H114L151 111H219"/><path d="M96 265 141 220H188M130 43H185L223 81" stroke-width="4"/>':
  garden?'<path d="M23 275Q218 327 230 160T353 38M35 178Q95 51 193 131T285 101"/><path d="M77 241Q157 273 200 200" stroke-width="5"/>':
  '<path d="M24 168Q147 290 353 260M117 48Q63 168 324 206M112 232Q144 166 305 152"/>';
 const motif=flight?'M0 -21 5 -4 17 8 17 12 4 6 2 16 7 21 -7 21 -2 16 -4 6 -17 12 -17 8 -5 -4Z':
  garden?'M0 0C-28-48-35-3-12 1-32 21-5 23 0 4 5 23 32 21 12 1 35-3 28-48 0 0Z':
  'M0-24Q1-3 20 0 1 3 0 24-1 3-20 0-1-3 0-24Z';
 const side=`<g class="silkTrail" stroke="currentColor" fill="none" stroke-width="2.5" stroke-linecap="round">${track}</g>
  <g class="silkMotifs" fill="currentColor" stroke="#fffcef" stroke-width="2.4"><path transform="translate(135 195) rotate(-26) scale(1.08)" d="${motif}"/><path transform="translate(201 63) rotate(-18) scale(.6)" d="${motif}"/>
   <path fill="#ffde71" stroke-width="1.5" d="m85 135 4 11 11 4-11 4-4 12-4-12-11-4 11-4ZM185 227l4 14 12 4-12 4-4 15-4-15-12-4 12-4Z"/><circle cx="168" cy="103" r="3"/><circle cx="63" cy="218" r="4"/></g>`;
 return `<div class="silkFlourish"><svg viewBox="0 0 720 306" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${side}<g transform="translate(720 0) scale(-1 1)">${side}</g></svg>
  ${action('SkipShow','<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5v14l9-7zM12 5v14l9-7z"/></svg>',p.i,'silkSkipShow','title="跳过本次特写" aria-label="跳过本次特写"')}</div>`;
}
act.silkSkipShow=(i,button)=>{
 const g=match,p=g?.sides[i],lane=p&&laneAt(p);
 if(!lane?.contains(button)||g.paused||!p.feedback?.show)return;
 lane.classList.remove('silkShowtime');lane.querySelector('.silkFlourish')?.remove();
};
function laneShell(p,g){
 const id=p.i,wish=safeWish(p.wish);
 return `<section id="silkLane${id}" class="silkLane tone${id}" data-wish="${wish}" aria-label="${esc(p.name)}的答题区">
  <header class="silkStatus"><span>${id+1}P</span>${studentLabel(p.classId?p.name:PEOPLE[p.base.person].name)}<span class="silkStars" aria-hidden="true">${silkSymbol(wish==='auto'?'shine':wish).repeat(3)}</span><strong>0 分</strong></header>
  <div class="silkRunway"><div class="silkStand">${avatar('seat-'+id,p.base,p.name)}</div><span class="silkDrop" role="status"></span></div>
  <div class="silkTask"></div></section>`;
}
function launchMatch(){
 if(!setupReady()||modal.open||document.hidden)return;
 const bank=deck(),r=desk.rules,n=currentKind().count;
 if(!bank.list.length)return act.library();
 if(desk.names.length){
  if(!pictureStore.isCurrent())return say('本机资料已变化或无法读取。请重新打开游戏，或取消选人以临时席位开局。',5500);
  if(!sameList(activeRoster())||desk.names.length!==n||new Set(desk.names).size!==n)return staleDesk();
  const book=readClass(desk.roster.id);
  if(book.blocked||book.raw!==desk.book.raw){showSetup();return say('其他窗口的衣橱有更新，请核对造型再开局')}
 }
 const players=seatsNow(),hands=drawSilk(bank,r,r.order?desk.offset:0);
 if(!hands.length||hands.some(q=>!q.length))return say('当前题库暂时没有可用题目');
 const g=match=makeMatch(bank,r,players,hands,performance.now());
 const nav=action('Pause',icon('pause')+'<span>暂停</span>','','silkTool silkPause','aria-label="暂停与讲题"');
 const title=`<header class="silkTop silkGameTop"><div>${silkSymbol()}<b>星穹衣橱</b><small>${currentKind().title}</small></div>
  <strong id="silkClock" role="timer" aria-label="整局剩余时间"></strong><div>${toolsBar(false)}${nav}</div></header>`;
 g.header=title;openStage(g);
}
act.silkStart=launchMatch;
function questionLabel(q){return q.kind||'单选题'}
function questionPicture(q,p){
 if(!q.pic)return '';
 return action('Zoom','<img decoding="async" alt="题图">',p.i,'silkPicture','aria-label="放大题图并暂停"');
}
function paintQuestion(g,p){
 const lane=laneAt(p),area=lane.querySelector('.silkTask');
 lane.dataset.phase=p.phase;lane.classList.remove('silkShowtime','silkExpanded');showPower(p);
 lane.querySelector('.silkFlourish')?.remove();
 lane.querySelector('.silkDrop').textContent='';
 if(p.phase==='done'){
  area.innerHTML=`<div class="silkFinished">${silkSymbol('shine')}<h2>答题完成</h2><strong>答对 ${p.hits} / ${g.goal} 题</strong><p>其他同学还在答题</p></div>`;
  return;
 }
 const q=p.questions[p.index],longPrompt=q.prompt.length>(g.sides.length>2?36:58),longOptions=q.options.some(v=>v.length>21);
 const long=longPrompt||longOptions||q.options.length>9;
 lane.classList.toggle('hasChem',!!q.chem);lane.classList.toggle('hasMix',compound(q));lane.classList.toggle('hasImage',!!q.pic);
 lane.classList.toggle('hasReading',longPrompt);lane.classList.toggle('hasWideChoices',longOptions&&!compound(q));
 const sort=q.kind==='排序题',phrases=sort&&q.options.some(v=>v.length>4&&!/^[a-z0-9-]{1,7}$/i.test(v));
 lane.classList.toggle('hasPhrases',phrases);
 lane.classList.toggle('hasShortSort',sort&&!q.pic&&!longPrompt&&q.options.length>4&&
  (phrases?q.options.length<=6&&q.options.every(v=>v.length<=9):q.options.length<=8));
 const shot=q.kind==='整题截图';
 const number=questionLabel(q),buttons=compound(q)?inputPanel(q,p,false,'silkKey').replaceAll('data-do="mixInput"','data-do="silkKey"'):
  `<div class="silkAnswers" data-size="${q.options.length}">${q.options.map((v,index)=>
   action('Answer',(shot?'':`<em>${'ABCD'[index]||index+1}</em>`)+`<span>${typeset(v)}</span>`,`${p.i}:${index}:${p.stamp}`,shot?'silkOption silkLetter':'silkOption')).join('')}</div>`;
 const voice=q.english?action('Speak',icon('sound'),p.i,'silkRead','aria-label="朗读单词"'):'';
 const progress=`<span class="silkProgress"><b>第 </b>${p.index+1} / ${g.goal}<b> 题</b></span>`;
 area.className='silkTask'+(long?' silkLong':'')+(q.pic?' silkWithPhoto':'')+(compound(q)?' silkMix':'');
 const zoomText=long||q.pic;
 const text=shot&&q.pic&&q.prompt==='看图作答'?'':`<h2>${typeset(q.prompt)}</h2>`;
 const zoom=action('Zoom',icon('expand')+(zoomText?'<span>放大</span>':''),p.i,'silkRead'+(zoomText?' silkReadMore':''),'title="放大题目并停表" aria-label="放大题目并停表"');
 const pull=long||q.pic?action('Pull','<i></i><span>上拉展开</span>',p.i,'silkPull','aria-expanded="false" aria-label="上拉或点按展开题目"'):'';
 const paper=`<div class="silkPaper"><div class="silkQuestionMeta">${progress}<span>${number}</span>${pull}${voice}${zoom}</div>
  <div class="silkQuestion">${text}${questionPicture(q,p)}</div></div>`;
 const target=g.rush?$('.silkShared'):area;
 if(g.rush&&!p.i){target.parentElement.classList.remove('silkReading');target.className='silkShared tone0'+(long?' silkLong':'')+(q.pic?' silkWithPhoto':'');target.innerHTML=paper}
 area.innerHTML=(g.rush?'':paper)+`<div class="silkResponse">${buttons}</div>`;
 if(!g.rush||!p.i)wirePull(target);
 if(q.pic&&(!g.rush||!p.i)){
  const img=target.querySelector('.silkPicture img');
  try{const source=g.bank.images?.[q.pic];if(source)img.src=source;else img.alt='题图暂时无法读取'}catch{img.alt='题图暂时无法读取'}
 }
 if(q.kind==='多选题')area.querySelectorAll('kbd').forEach((b,j)=>{b.dataset.hint=b.textContent=String.fromCharCode(65+j)});
 if(g.sides.length>2&&isSequence(q.kind,q.answer)){
  area.querySelector('.keyGroup')?.remove();area.querySelector('.mixBar')?.classList.remove('withGroup');
  for(const badge of area.querySelectorAll('kbd')){badge.dataset.hint='';badge.textContent=''}
 }
}
// A dedicated grip owns the gesture. Dragging question text keeps native
// scrolling, and expanding one board never pauses or hides the other side.
function expandPaper(button,open){
 const scope=button.closest('.silkLane,.silkShared');if(!scope)return;
 scope.classList.toggle('silkExpanded',open);
 if(scope.classList.contains('silkShared'))scope.parentElement.classList.toggle('silkReading',open);
 // Move the existing card with the reader. Keeping just one button also
 // keeps the same question stamp and the one-use lock across a resize.
 const power=scope.querySelector('.silkPower');
 if(power){
  if(open)button.before(power);else scope.querySelector('.silkRunway').append(power);
 }
 button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'收起题目':'上拉或点按展开题目');
 button.querySelector('span').textContent=open?'收起':'上拉展开';
}
function wirePull(target){
 const handle=target.querySelector('.silkPull');if(!handle)return;
 let start;
 function end(y){
  const dy=y-start.y;start=null;
  if(Math.abs(dy)>10){handle.dragAt=performance.now();expandPaper(handle,dy<0)}
 }
 // Some classroom drivers and Firefox only deliver the compatibility mouse
 // events. Release anywhere on the board without treating the drag as a click.
 handle.onmousedown=e=>{
  if(start||e.button!==0)return;
  start={y:e.clientY};
  const done=ev=>{
   window.removeEventListener('mouseup',done,true);window.removeEventListener('blur',done);
   if(!start||start.id!=null)return;
   if(ev.type==='mouseup'&&handle.isConnected&&!modal.open&&!match?.paused)end(ev.clientY);else start=null;
  };
  window.addEventListener('mouseup',done,true);window.addEventListener('blur',done);
 };
 handle.onpointerdown=e=>{start={id:e.pointerId,y:e.clientY};handle.setPointerCapture?.(e.pointerId)};
 handle.onpointercancel=()=>{start=null};
 handle.onpointerup=e=>{
  if(e.pointerId!==start?.id)return;
  if(!match?.paused&&!modal.open)end(e.clientY);else start=null;
 };
}
act.silkPull=(_,button,e)=>{
 if(!button.isConnected||match?.paused||e?.detail&&performance.now()-button.dragAt<400)return;
 expandPaper(button,button.getAttribute('aria-expanded')!=='true');
};
function rewardCaption(p,card){
 const prize=card.collect||card;
 const look=card.collect?{person:prize.person,[prize.k]:prize.id}:p.look;
 const label=card.collect?'收集 · '+PEOPLE[prize.person].name:card.owned?'换上':'已穿上';
 return `<div class="silkWinPiece">${itemIcon(selected(prize.k,look),prize.k)}<span>${esc(label)} <b>${esc(prize.name)}</b></span></div>`;
}
function paintFeedback(g,p){
 const lane=laneAt(p),area=lane.querySelector('.silkTask'),feedback=p.feedback;
 lane.dataset.phase=p.phase;lane.classList.remove('silkExpanded');showPower(p);
 if(p.phase==='waiting'){
  // Conceal the answer and note while the opponent can still score.
  area.innerHTML='<div class="silkFinished"><strong>本次未答对</strong><p>另一边还有一次机会</p></div>';return;
 }
 const q=p.questions[p.index],ok=feedback.right,miss=feedback.missed;
 const label=ok?(feedback.show?p.combo+' 连对 · '+showName(p)+'！':'答对了！'):miss?'对方先答对':'再想一想';
 const correct=q.chem?ok?chemInput.equation(q.chem):chemInput.feedback(q,p.log[p.log.length-1]?.chemErrors):`<div class="silkCorrection"><small>正确答案</small><strong>${typeset(q.answer)}</strong></div>`;
 const note=!ok&&!miss&&g.r.slow&&q.note?`<p>${typeset(q.note)}</p>`:'';
 const teach=!ok&&!miss?action('Discuss',icon('book')+'讲解',`${p.i}:${p.stamp}`,'silkDiscuss','aria-label="暂停并讲解本题"'):'';
 area.innerHTML=`<div class="silkFeedback ${ok?'silkRight':'silkReview'}${feedback.extra?' silkDouble':''}" role="status"><h2>${label}${ok?' <em>+10</em>':teach}</h2>${(ok&&!q.chem)||miss?'':correct}${note}
  ${ok&&feedback.card?rewardCaption(p,feedback.card):''}${feedback.extra?rewardCaption(p,feedback.extra):''}
 </div>`;
 if(ok){
  fillIcons(area);renderModel(lane.querySelector('canvas.silkModel'),p.look,true);
  if(feedback.show){
   lane.classList.add('silkShowtime');
   if(!gentle())lane.querySelector('.silkRunway').insertAdjacentHTML('afterbegin',celebration(p));
  }
  lane.querySelector('.silkDrop').textContent=feedback.show?'✦ '+p.combo+' 连对 ✦':p.combo+' 连对';
 }
 lane.querySelector('.silkStatus strong').textContent=p.score+' 分';
 lane.querySelectorAll('.silkStars svg').forEach((node,i)=>node.classList.toggle('lit',i<(p.combo?1+(p.combo-1)%3:0)));
}
function seenQuestion(raw,button){
 const [i,key,stamp]=raw.split(':'),g=match,p=g?.sides[i];
 if(!g||g.paused||g.phase!=='play'||modal.open||document.hidden||p?.phase!=='answer'||p.stamp!==+stamp||p.locked)return;
 if(button&&!laneAt(p)?.contains(button))return;
 const time=currentTime(g,performance.now());
 if(time>=g.limit){endPlay(g,'时间到');return}
 return {g,p,q:p.questions[p.index],key,time};
}
function commitChoice({g,p,time},value){
 if(!acceptChoice(g,p.i,p.stamp,value,time))return;
 if(String(p.i)===speakingSide||g.rush&&p.phase==='feedback')stopVoice();
 if(g.rush&&p.phase==='feedback')g.sides.forEach(s=>paintFeedback(g,s));else paintFeedback(g,p);
 const feedback=p.feedback;
 play(feedback.right?feedback.show?'wave':'right':'wrong');
 // A streak uses the short, positive "Perfect" cue in the classroom's
 // chosen language. Never call combat or elimination lines in the studio.
 if(feedback.show)rally.studio('perfect');
 schedule(g);
}
act.silkAnswer=(v,b)=>{
 const a=seenQuestion(v,b);if(!a||compound(a.q)||a.q.options[a.key]==null)return;
 if(a.p.excluded?.has(+a.key))return;
 if(sealAlive(a.p.seal,a.p,a.time)&&a.p.seal.index===+a.key){
  a.p.seal=null;drawSeal(laneAt(a.p),null,a.p,a.time);play('tap');say('已破冰，再点一下即可作答');return;
 }
 commitChoice(a,a.q.options[a.key]);
};
act.silkKey=(v,b)=>{
 const a=seenQuestion(v,b);if(!a||!compound(a.q))return;
 const value=pickInput(a.q,a.p,a.key,laneAt(a.p));
 if(value!=null)commitChoice(a,value);
};
act.silkSpeak=i=>{
 const g=match,p=g?.sides[i];if(!g||g.paused||g.rush&&g.sides.every(s=>s.locked)||!g.rush&&p?.phase!=='answer')return;
 if(!S.sound)return say('当前已静音，点右上角的音效按钮开启朗读');
 const q=p.questions[p.index];if(q.english){speakingSide=String(p.i);speak(q.prompt)}
};
function schedule(g){
 clearTimeout(g.timer);g.timer=0;
 if(g!==match||g.paused)return;
 const time=currentTime(g,performance.now());
 if(document.hidden)return pauseMatch();
 if(g.phase==='count')return introTick(g,time);
 if(time>=g.limit)return g.phase==='draft'?autoCards(g):g.phase==='diy'?endDiy(g):endPlay(g,'时间到');
 let next=g.limit-time;
 if(g.phase==='play'){
  for(const p of advanceSeats(g,time))paintQuestion(g,p);
  if(g.sides.every(p=>p.phase==='done'))return endPlay(g,'答题结束');
  for(const p of g.sides)next=Math.min(next,p.ready-time,refreshSeal(p,time));
 }
 const clock=$('#silkClock'),left=g.limit-time;
 if(clock){
  const value=left===Infinity?'不限时':fmtTime(Math.ceil(left/1000));
  if(clock.textContent!==value)clock.textContent=value;
  clock.classList.toggle('urgent',left<=10000);
 }
 if(left<Infinity)next=Math.min(next,left%1000||1000);
 if(next<Infinity)g.timer=setTimeout(()=>schedule(g),Math.max(1,Math.ceil(next)));
}
function resumeMatch(){
 const g=match;if(!g?.paused||document.hidden)return;
 dismiss();holdStage(false);restartClock(g,performance.now());syncMix();schedule(g);
}
function holdStage(paused){
 const page=$('.silkPage');if(!page)return;
 page.classList.toggle('silkHeld',paused);
 // The opening digits and costume reveal use the Web Animations API.
 for(const element of page.querySelectorAll('.silkModel,#silkBeat')){
  for(const anim of element.getAnimations?.()||[]){
   if(!['silkReveal','silkCount'].includes(anim.id)||anim.playState==='finished')continue;
   if(paused)anim.pause();else if(anim.playState==='paused')anim.play();
  }
 }
}
function freeze(){
 const g=match;if(!g)return false;
 if(g.paused)return true;
 const now=performance.now();
 if(!document.hidden&&currentTime(g,now)>=g.limit){schedule(g);return false}
 held.clear();holdClock(g,now);holdStage(true);stopVoice();rally.stop();syncMix();return true;
}
function pauseMatch(){
 if(!freeze())return;
 const g=match;
 if(['count','draft'].includes(g.phase))return panel('准备已暂停','<p>开场和选卡时间都不占用答题时间。</p>',btn('silkQuit','退出本局')+btn('silkResume','继续','primary'),{size:'small silkTeacher',close:resumeMatch,block:true});
 if(g.phase==='diy')return panel('搭配已暂停','<p>每人已选的单品都保留。继续搭配，或直接完成。</p>',btn('silkSkip','全部完成')+btn('silkResume','继续搭配','primary'),{size:'small silkTeacher',close:resumeMatch,block:true});
 const rows=g.sides.map(p=>{
  const q=p.questions[p.index],done=p.phase==='done';
  return `<section><strong>${esc(p.name)} · ${p.score} 分</strong><p>${done?'答题完成':typeset(q.prompt)}</p>${done?'':btn('silkExplain','查看解析','sm',p.i)}</section>`;
 }).join('');
 panel('课堂暂停',`<div class="silkPauseCards">${rows}</div><p class="note">答题进度和倒计时都已暂停。</p>`,
  btn('silkQuit','退出本局','bad')+btn('silkEnd','提前结算')+btn('silkLow',g.r.low?'标准高度':'白板低位')+btn('silkResume','继续答题','primary'),{size:'silkTeacher',block:true,close:resumeMatch});
}
function zoomTask(i,explain){
 const g=match,p=g?.sides[i],q=p?.questions[p.index];if(!q||!freeze())return;
 const opts=q.kind==='整题截图'?'':q.options.map((v,j)=>`<p><b>${String.fromCharCode(65+j)}.</b> ${typeset(v)}</p>`).join('');
 const note=explain?`<strong>正确答案　${typeset(q.answer)}</strong><p>${typeset(q.note||'')}</p>`:'';
 panel(explain?'老师讲解 · 已停表':'放大查看 · 已停表',`<div class="silkReadTask"><h2>${typeset(q.prompt)}</h2>${q.pic?'<img alt="题图">':''}${opts}${note}</div>`,
  explain?btn('silkPause','返回暂停')+btn('silkResume','继续答题','primary'):btn('silkResume','返回答题','primary'),{size:'wide silkZoom',block:true,close:explain?pauseMatch:resumeMatch});
 if(q.pic)try{const src=g.bank.images?.[q.pic];if(src)$('.silkReadTask img').src=src}catch{}
}
act.silkZoom=i=>zoomTask(i,false);
act.silkExplain=i=>zoomTask(i,true);
act.silkDiscuss=(v,b)=>{
 const [i,stamp]=v.split(':'),p=match?.sides[i];
 if(!p||p.stamp!==+stamp||p.phase!=='feedback'||p.feedback?.right!==false||!laneAt(p)?.contains(b))return;
 zoomTask(i,true);
};
act.silkPause=pauseMatch;act.silkResume=resumeMatch;
act.silkLow=()=>{
 const g=match;if(!g?.paused)return;
 g.r.low=!g.r.low;desk.rules.low=g.r.low;S.silkRules={...desk.rules};saveSelection();
 $('.silkPlay').classList.toggle('silkLow',g.r.low);pauseMatch();
};
act.silkEnd=()=>{if(match?.paused)endPlay(match,'老师结算')};
act.silkQuit=()=>confirmBox('退出本局？','<p>本局成绩和单品不会写入学生衣橱。</p>','退出本局',showSetup,pauseMatch,'bad','继续上课');
document.addEventListener('visibilitychange',()=>{if(document.hidden&&match&&!match.paused)pauseMatch()});
window.addEventListener('blur',()=>{if(match&&!match.paused)pauseMatch()});
