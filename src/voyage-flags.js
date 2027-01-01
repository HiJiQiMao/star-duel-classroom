// One shared question on the projector. Students answer off screen; the
// teacher records which groups were correct. Never manufacture typed answers.
const voyageFlags=(()=>{
 const rules=voyageRules,art=voyageArt;
 function pageSize(){
  if(innerHeight<372||innerWidth<520&&innerHeight<710)return 6;
  if(innerHeight<455||innerWidth<390)return 9;
  return 12;
 }
 function resize(g){
  const v=g.voyage,was=v.perPage,perPage=pageSize();
  if(!was||was===perPage)return;
  v.page=Math.floor(v.page*was/perPage);renderFleet(g);
 }
 function arena(){
  return `<div class="vFlagStage">
   <section class="vProblem" aria-label="全班共用题目"></section>
   <section class="vFleet" aria-label="小组夺旗进度"><div class="vFleetHead"></div><div class="vShips"></div><div class="vFleetPages"></div><div class="vFleetTools"></div></section>
   </div><footer class="vFlagFoot" aria-live="polite"></footer>`;
 }
 const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
 function choices(q){
  const ordered=isSequence(q.kind,q.answer),multi=q.kind==='多选题';
  const cells=q.options.map((text,i)=>{
   const label=ordered?String(i+1):letters[i]||String(i+1);
   return `<div class="vOption"><kbd>${label}</kbd><span>${typeset(text)}</span></div>`;
  });
  const hint=q.chem?(q.chem.level==='basic'?'写下所有生成物':q.chem.level==='challenge'?'写出配平的化学方程式和反应条件':'写下全部生成物和反应条件'):q.kind==='填空题'&&ordered?'从下列候选中写出完整答案':ordered?(q.kind==='单词拼写'?'用下列字母拼出 '+answerParts(q.kind,q.answer).length+' 个字母的单词':'选出 '+answerParts(q.kind,q.answer).length+' 项，按顺序写下序号'):multi?'多选题 · 写下所有正确选项':isDigitKind(q.kind,q.answer)?'写下你的计算结果':q.kind==='整题截图'?'写下图片中的正确选项':'请写下选项字母';
  const className=q.chem?' vOrdered':ordered&&characterTiles(q.kind)?' vLetters':ordered?' vOrdered':q.options.some(x=>x.length>28)?' vLongChoices':'';
  return `<div class="vTaskHint">${icon('edit')} ${hint}</div>${q.kind==='整题截图'?'':`<div class="vOptions${className}">${cells.join('')}</div>`}`;
 }
 function answerText(q){
  if(q.chem)return q.answer;
  if(isDigitKind(q.kind,q.answer)||q.kind==='整题截图'||characterTiles(q.kind))return q.answer;
  if(q.kind==='排序题'){
   // Equal tiles are interchangeable; show values rather than a misleading
   // unique key when a repeated label has multiple valid index sequences.
   if(new Set(q.options).size!==q.options.length)return sequenceText(q.kind,answerParts(q.kind,q.answer));
   const order=answerParts(q.kind,q.answer).map(s=>q.options.indexOf(s)+1);
   return order.join(' → ')+'　'+sequenceText(q.kind,answerParts(q.kind,q.answer));
  }
  const expected=q.kind==='多选题'?splitAnswer(q.answer):[q.answer];
  const labels=q.options.flatMap((s,i)=>expected.includes(s)?[letters[i]||String(i+1)]:[]);
  return labels.join('、')+'　'+q.answer;
 }
 function question(g){
  const {step,seconds,ships}=g.voyage,p=g.sides[0],q=p.questions[step];p.stamp++;
  const root=$('.vProblem');root.scrollTop=0;
  root.className='vProblem'+(q.pic?' vFlagPic':'')+(q.kind==='整题截图'?' vScreen':'');
  root.innerHTML=`<div class="vSubject"><span>${esc(q.kind||q.tag)}</span><small>${ships.length} 组同题</small>${q.english?ib('vListen','sound','朗读单词','','read'):''}${btn('vZoom','放大题目','sm subtle')}</div>
   <div class="vKeyBox" hidden></div>
   <article class="vQuestionSheet">${pictureSlot(q.pic)}<h2>${typeset(q.prompt)}</h2>${choices(q)}</article>`;
  if(q.pic)showArt(root,deck().images,q.pic);
  if(p.questions[step+1]?.pic||p.nextArt||p.warmJob)warmProblem(p,step);
  renderFleet(g);
  $('.vFlagFoot').innerHTML=`<span>${icon('people')} 各组写下答案，${seconds?'倒计时结束时':'听老师口令'}一起亮牌。</span>${btn('vReveal',icon('check')+'揭晓答案','primary',g.voyage.token)}`;
 }
 function revealKey(g,skipped=false){
  const p=g.sides[0],v=g.voyage,n=g.phase==='mark'?v.step:v.step-1,q=p.questions[n],root=$('.vProblem');
  const key=root.querySelector('.vKeyBox');
  if(skipped){key.hidden=true;key.textContent='';root.querySelector('.vTaskHint').hidden=false;root.querySelectorAll('.vOption.good').forEach(el=>el.classList.remove('good'));return}
  key.hidden=false;
  key.innerHTML=`<strong>${icon('check')}正确答案</strong><div>${typeset(answerText(q))}</div>${q.note?`<p>${typeset(q.note)}</p>`:''}`;
  key.scrollTop=0;root.querySelector('.vQuestionSheet').scrollTop=0;
  root.querySelector('.vTaskHint').hidden=true;
  if(q.chem||!compound(q)||q.kind==='多选题'){
   const expected=q.chem?q.chem.right.map(x=>q.chem.level==='basic'?x.label.replace(/[↑↓]$/,''):x.label):q.kind==='多选题'?splitAnswer(q.answer):[q.answer];
   root.querySelectorAll('.vOption').forEach((el,i)=>el.classList.toggle('good',expected.includes(q.options[i])));
  }
 }
 function details(v){
  let hits=0,out=0;
  for(const m of v.marks){if(m===1)hits++;else if(m===-1)out++}
  return {hits,out,playing:v.marks.length-out};
 }
 function shipStatus(g,t){
  const v=g.voyage,answer=g.phase==='answer',mark=g.phase==='mark',graded=g.phase==='feedback';
  const last=graded&&g.sides[0].log[v.step-1];
  const i=t.i,signal=last?.signal?.[i];
  const correct=mark?v.marks[i]===1:graded&&(signal==='+'||signal==='Y');
  const absent=mark?v.marks[i]===-1:graded&&(signal==='-'||last.missed);
  const flying=v.raised.has(i)&&!absent;
  const info=last?.missed?'已跳过':absent?'不参加':answer?flying?'已扬帆':t.used?'已使用':'可扬帆':mark?correct?flying?'答对 +2':'答对 +1':flying?'扬帆中':'未选':correct?(signal==='+'?'+2 旗':'+1 旗'):signal==='!'?'扬帆 +0':'未得旗';
  return {info,correct,absent,flying,on:answer?flying:mark&&v.excludeMode?absent:correct,
   disabled:graded||answer&&t.used||mark&&!v.excludeMode&&absent};
 }
 function setShip(el,g,t){
  const {info,correct,absent,flying,on,disabled}=shipStatus(g,t);
  el.className='vShipTeam'+(flying?' vBoost':'')+(correct?' vCorrect':'')+(absent?' vAbsent':'');
  el.setAttribute('aria-pressed',String(!!on));el.disabled=!!disabled;
  el.setAttribute('aria-label',`${t.name}，${t.flags} 旗，${info}`);el.title=t.name+' · '+info;
  el.querySelector('small').innerHTML=(flying&&g.phase==='answer'?icon('bolt'):correct?icon('check'):'')+info;
 }
 function tally(g){
  const v=g.voyage,{hits,playing,out}=details(v),status=$('.vFleetHead small');
  if(g.phase==='answer'){
   status.textContent='每组限 1 次，答对得 2 旗';
   $('.vFleetTools p').textContent=v.raised.size?'本轮 '+v.raised.size+' 组扬帆 · 再点可取消':'扬帆答错不扣旗，机会用掉。';
  }else if(g.phase==='mark'){
   status.textContent=`${hits} / ${playing} 组答对`+(out?' · '+out+' 组不参加':'');
   const confirm=$('.vFlagFoot [data-do=vGrade]');
   confirm.disabled=!playing||v.excludeMode;
   confirm.textContent=v.excludeMode?'请先返回判题':!playing?'本题无参赛组':hits?'确认本题':'本题无人答对';
  }else{
   const last=g.sides[0].log[v.step-1];
   status.textContent=last.missed?'已跳过本题':`${last.groupHits} 组答对 · 新增 ${last.gain} 旗`;
  }
 }
 function renderFleet(g){
  const v=g.voyage,answer=g.phase==='answer',mark=g.phase==='mark';
  const perPage=v.perPage=pageSize();
  const first=v.page*perPage,pages=Math.ceil(v.ships.length/perPage),token=v.token;
  const lead=$('.vFleetHead'),sheet=$('.vShips'),actions=$('.vFleetTools');
  const title=answer?'点组名扬帆':mark?v.excludeMode?'点选不参加的组':'点选答对的小组':'本轮战况';
  lead.innerHTML=`<div><b>${title}</b><small aria-live="polite"></small></div>${art.pennant()}`;
  const sorted=g.phase==='feedback'&&v.order==='rank';
  const list=(sorted?rules.standings(v.ships):v.ships).slice(first,first+perPage);
  sheet.className='vShips '+(list.length<=4?'vFew':list.length>9?'vMany':'');
  sheet.innerHTML=list.map(t=>`<button type="button" data-do="vMark" data-v="${token}:${t.i}">
    <b>${sorted&&t.rank?`<em>${t.rank}</em>`:''}${esc(t.name)}</b><span>${art.pennant()} ${t.flags}</span><small></small>
   </button>`).join('');
  list.forEach((t,j)=>setShip(sheet.children[j],g,t));
  $('.vFleetPages').innerHTML=pages===1?'':`${btn('vPage',icon('back')+'上一页','sm',-1,v.page?'':'disabled')}<b>${v.page+1} / ${pages}</b>${btn('vPage','下一页'+icon('right'),'sm',1,v.page+1<pages?'':'disabled')}`;
  actions.innerHTML=answer?'<p></p>':mark?`<div class="vMarkTools">${['all','none','invert'].map((key,i)=>btn('vBulk',['全对','清空','反选'][i],'sm',token+':'+key,v.excludeMode?'disabled':'')).join('')}${btn('vOut',v.excludeMode?'返回判题':'不参加','sm',token,`aria-pressed="${v.excludeMode}"`)}</div>`:
   btn('vOrder',sorted?'按原组序':'按旗数排序','sm subtle');
  if(mark)updateMarkHint(v);
  tally(g);
 }
 function updateMarkHint(v){
  const note=v.excludeMode?'点组名标记本题不参加，再点可恢复。':v.ships.length>v.perPage?'全对、清空、反选适用所有页。':'未选的小组记为答错，缺席请标记“不参加”。';
  $('.vFlagFoot>span').innerHTML=icon('edit')+note;
 }
 function phase(g){
  const v=g.voyage,mark=g.phase==='mark',last=mark?null:g.sides[0].log[v.step-1];
  v.excludeMode=false;v.order='source';v.page=0;
  revealKey(g,last?.missed);
  const t=v.token,final=v.step===g.goal;
  $('.vFlagFoot').innerHTML=mark?`<span></span>${btn('vGrade','确认本题','primary',t)}`:
   `<span>${icon('flag')} ${last.missed?'本题不计分':`答对 ${last.groupHits} / ${last.groupCount} 组`}</span><div>${btn('vEditMark',last.missed?'撤回跳过':'修改判题','sm',t)}${btn('vNext',(final?'查看战报':'下一题')+icon('right'),'primary',t)}</div>`;
  renderFleet(g);
 }
 act.vListen=()=>{
  const g=game;if(g?.mode!=='flags'||g.state!=='play'||modal.open)return;
  const q=g.sides[0].questions[g.voyage.step-(g.phase==='feedback'?1:0)];if(!q?.english)return;
  speakingSide='';speak(q.prompt);
 };
 act.vZoom=()=>{
  const g=game;if(g?.mode!=='flags'||g.state!=='play')return;
  voyage.pause(g);if(g.state!=='paused')return;
  const enlarged=$('.vQuestionSheet').cloneNode(true),key=$('.vKeyBox');
  panel(icon('book')+'查看题目 · 已暂停','<div class="vBigProblem"></div>',btn('resume','返回课堂','primary'),{size:'vZoom',block:true,close:act.resume});
  const host=$('.vBigProblem');if(!key.hidden)host.append(key.cloneNode(true));
  const button=enlarged.querySelector('.problemArt');if(button)button.replaceWith(button.querySelector('img'));
  host.append(enlarged);
 };
 act.vReveal=t=>{
  if(!voyage.valid(t,'answer')||voyage.timedOut(game)||!rules.reveal(game))return;
  voyage.paintPhase(game);play('join');
 };
 act.vMark=(value,button)=>{
  const [t,i]=value.split(':').map(Number);
  if(!button?.isConnected||!voyage.valid(t)||game.mode!=='flags')return;
  const g=game,v=g.voyage;
  if(g.phase==='answer'){
   if(voyage.timedOut(g)||!rules.raise(g,i))return;
   if(v.raised.has(i))play('select');
  }else if(g.phase==='mark'){
   const state=v.marks[i];if(state===-1&&!v.excludeMode)return;
   if(!rules.mark(g,i,v.excludeMode?(state===-1?0:-1):1-state))return;
  }else return;
  // Update only this tile. Sibling touch points and keyboard focus stay valid.
  setShip(button,g,v.ships[i]);tally(g);
 };
 act.vPage=step=>{
  const g=game;if(g?.mode!=='flags'||g.state!=='play')return;
  const v=g.voyage;v.page=clamp(v.page+Number(step),0,Math.ceil(v.ships.length/v.perPage)-1);renderFleet(g);
 };
 act.vOrder=()=>{
  const g=game;if(g?.mode!=='flags'||g.phase!=='feedback')return;
  const v=g.voyage;v.order=v.order==='rank'?'source':'rank';v.page=0;renderFleet(g);
 };
 act.vOut=t=>{
  if(!voyage.valid(t,'mark'))return;
  const v=game.voyage;v.excludeMode=!v.excludeMode;
  renderFleet(game);
 };
 act.vBulk=value=>{
  const [t,action]=value.split(':');if(!voyage.valid(t,'mark')||game.voyage.excludeMode)return;
  if(rules.bulk(game,action))renderFleet(game);
 };
 act.vGrade=t=>{
  if(!voyage.valid(t,'mark')||game.voyage.excludeMode)return;
  const g=game,v=g.voyage,{hits,playing}=details(v);
  if(!playing)return say('没有参赛小组，可暂停后跳过本题');
  const commit=()=>{
   if(g!==game||!voyage.valid(t,'mark')||!rules.grade(g))return;
   voyage.paintPhase(g);play(hits?'match':'next',hits===playing?4:2);
  };
  if(!hits||v.ships.length>v.perPage){
   confirmBox('确认本题结果',`<p>${hits?'共 '+hits+' 组答对，'+(playing-hits)+' 组答错。':'确定参加本题的 '+playing+' 组都没有答对吗？'}</p>`,'确认计分',()=>{dismiss();commit()},dismiss);
  }else commit();
 };
 return {arena,question,phase,answerText,resize};
})();
