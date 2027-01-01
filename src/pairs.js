// Pair cards come from the active deck. Keep the teacher's wording and explanation.
const pairWarning='请换用至少有两个不同答案的题库';
const pairTarget=(size,goal)=>size===1?`单人挑战 · 清空 ${goal} 对`:`每人 ${goal} 对 · 先消完赢`;
// Some multiple-choice clues depend on their original distractors. Adapt only the built-in rows.
const pairClues=new Map([
 ['哪个词语写法正确？','形容继续努力、毫不松懈的成语是？'],
 ['以下哪个字是多音字？','哪个字既读 xíng 又读 háng？'],
 ['以下哪种动物属于哺乳动物？','用肺呼吸、常跃出海面的一种海生哺乳动物是？'],
 ['下列哪种材料通常最容易导电？','常用作电线内芯的紫红色金属是？'],
 ['下列哪一种是透明的？','窗户上常用的透明材料是？'],
 ['哪位人物与三顾茅庐的故事有关？','刘备三顾茅庐请谁出山？'],
 ['哪位诗人生活在唐朝？','被称为「诗圣」的唐代诗人是？'],
 ['按先后顺序排列，哪一组正确？','唐、明、宋、元按时间从早到晚怎么排？']
]);
function pairedDeck(d){
 if(!isBuilt(d)&&!S.unitChanges[d.id])return d;
 const original=isBuilt(d)?d:baseDeck(d.id);
 return {...d,list:d.list.map(row=>pairClues.has(row[0])&&original.list.some(r=>r[0]===row[0]&&r[1]===row[1])?[pairClues.get(row[0]),...row.slice(1)]:row)};
}
function pairPool(d){
 const cache=indexOfDeck(d);
 if(cache.pairs)return cache.pairs;
 const seen=new Set(),groups=new Map();
 const stats=cache.pairStats={pictures:0,eligible:0,unique:0};
 pairedDeck(d).list.forEach(([prompt,answer,,,,note,kind,pic],i)=>{
  if(pic){stats.pictures++;return}
  // A spelling clue can be matched with the complete word. Never turn the
  // letter tiles or distractors into cards, or change the source row.
  if(kind&&kind!=='判断题'&&!characterTiles(kind))return;
  const key=optionKey(clean(prompt)),answerKey=optionKey(clean(answer));
  if(!key||!answerKey)return;
  stats.eligible++;
  if(seen.has(key))return;
  seen.add(key);stats.unique++;
  if(!groups.has(answerKey))groups.set(answerKey,[]);
  groups.get(answerKey).push({prompt,answer,note:note||'',tag:d.subjects?.[i]||d.tag||'自选'});
 });
 return cache.pairs=Array.from(groups.values());
}
function pairIssue(d){
 if(!d?.list?.length)return '请先选择题库';
 if(pairPool(d).length>=2)return '';
 const {pictures,eligible,unique}=indexOfDeck(d).pairStats;
 if(pictures===d.list.length)return '全是配图题，请改用无图题';
 if(!eligible)return '请用无图单选、判断、填空或单词拼写题';
 if(eligible===1)return '只有 1 道可配对题，至少要 2 道';
 if(unique===1)return '题目内容重复，请补充不同的题目';
 return '正确答案只有 1 种，至少要 2 种';
}
function drawPairs(d,goal,count){
 // Shuffle a private working array. Dealing 4 pairs must not copy or shuffle
 // a 5000-answer bank on every rematch. The public pool always keeps its order.
 const cache=indexOfDeck(d),bank=cache.deal||(cache.deal=pairPool(d).slice());
 if(goal<2||goal>bank.length)throw Error(pairWarning);
 const picks=new Map(),required=goal*count,limit=Math.min(required,bank.length);
 for(let j=0;j<limit;j++)drawAt(bank,j);
 // Disjoint hands whenever possible. For small decks space the seats evenly on a ring.
 return idxList(count).map(i=>{
  const start=required<=bank.length?i*goal:Math.floor(i*bank.length/count);
  return idxList(goal).map(j=>{
   const group=bank[(start+j)%bank.length];
   if(group.length===1)return group[0];
   if(!picks.has(group))picks.set(group,shuffle(group));
   const choices=picks.get(group);
   return choices[i%choices.length];
  });
 });
}
// Balance the waves so that the last matching task always offers a real choice.
function waveSize(left){return Math.ceil(left/Math.ceil(left/4))}
function pairBar(bar,grid){
 const n=seatCount(),q=questionCount();
 const note=!q?pairIssue(deck()):q<S.rules.goal?`不同答案共 ${q} 个 · ${pairTarget(n,q)}`:pairTarget(n,q);
 bar.innerHTML=`<div class="partyControls"><div class="sizeSelect" aria-label="消消乐人数">${[1,2,3,4].map(v=>btn('pairSize',v===1?'单人':v+' 人',n===v?'active':'',v,`aria-pressed="${n===v}"`)).join('')}</div>${q?btn('partyStart',icon('play')+(n===1?'开始挑战':'开始对战'),'primary'):btn('pickPairDeck',icon('book')+'换题库','primary')}</div>
 <div class="partyNotes"><b class="${q?'':'alert'}">${note}</b>${q?'<i></i><span>左右各点一张，配对就能消除</span>':''}</div>`;
 positionParty();
 if(q&&grid.classList.contains('stationPages'))bar.querySelector('.partyNotes span').textContent='点座位切换 · 大屏可并排对战';
 else if(q&&grid.classList.contains('scrollGrid'))bar.querySelector('.partyNotes span').textContent='当前需滚动，建议横屏或减少人数';
 else if(q&&n>=3)bar.querySelector('.partyNotes span').textContent='并排站好，在自己这列左右各选一张';
}
act.pickPairDeck=()=>act.library();
act.pairSize=v=>{
 if(screen!=='party'||mode!=='pairs'||![1,2,3,4].includes(+v)||+v===seatCount())return;
 S.rules.pairSize=+v;playCue('switch',+v%2);save();partyLobby();
};
function pairRules(row){
 panel(icon('gear')+'消消乐设置',[
  goalControl('每人目标'),
  row('timer','整场时间','不限时从零计时。先消完立即获胜，超时比消除数，相同则配错少的赢。',[[60,'60 秒'],[90,'90 秒'],[120,'2 分钟'],[180,'3 分钟'],[0,'不限时']]),
  whiteboardRow(row),motionRow(row)
 ].join('')+'<p class="note">使用无图单选、判断、填空和单词拼写题。每道题配一个完整答案，至少要有两种不同的正确答案。选错可重试。每消除 3 对释放一次大招。目标、时间和特效设置与其他模式共用。</p>',
 settingsFooter(),{keep:true,size:'settingsDialog',tools:passwordButton()});
}
function dealPairs(p){
 const root=$('#board'+p.i),total=p.questions.length,size=waveSize(total-p.hits);
 const wave=shuffle(p.questions.slice(p.hits,p.hits+size)),serial=++p.stamp;
 root.classList.remove('pairReading','pairHasText','pairReadAnswers');
 const answers=shuffle(wave);
 if(size>=3&&answers.every((q,j)=>q===wave[j]))answers.push(answers.shift());
 p.hand=[wave,answers];p.waveOptions=answers.map(q=>q.answer);p.selected=null;p.retryAt=0;p.removed=new Set();
 function column(side){
  const key=side?'answer':'prompt';
  return `<div class="pairStack ${key}Stack"><div class="stackTitle">${icon(side?'gem':'book')}${side?'答案':'题目'}</div>${p.hand[side].map((q,j)=>`<div class="pairSocket" style="--row:${j}"><button class="pairTile${/^[a-zA-Z-]{2,32}$/.test(q[key])?' pairWord':''}" data-do="pickPair" data-v="${p.i}:${side}:${j}:${serial}" aria-pressed="false"><span>${esc(q[key])}</span></button></div>`).join('')}</div>`;
 }
 const id=`${p.i}:${serial}`;
 root.innerHTML=`<div class="pairReadout"><span>第 ${serial} / ${Math.ceil(total/4)} 组</span>${btn('pairRead','展开阅读','pairExpand',id,'aria-expanded="false"')}<strong class="pairHint" role="status">左右各选一张</strong><b>已消 <em>${p.hits}</em> / ${total}</b></div>
 <div class="pairTrack" aria-hidden="true">${total>24?`<i class="done pairFill" style="width:${100*p.hits/total}%"></i>`:p.questions.map((q,j)=>`<i class="${j<p.hits?'done':''}"></i>`).join('')}</div>
 <div class="pairReadTabs" aria-label="阅读栏">${btn('pairSide','题目','',id+':0')}${btn('pairSide','答案','',id+':1')}</div>
 <div class="pairArea" style="--cards:${size}">${column(0)}${column(1)}</div>`;
 return root;
}
// Reuse the actual cards, selection and locks in reading mode. A pupil can
// match even a long passage without pausing the class or leaving their lane.
function pairColumn(board,side){
 board.classList.toggle('pairReadAnswers',!!side);
 board.querySelectorAll('.pairReadTabs button').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===side)));
}
function pairReadAction(v,button){
 const [id,stamp,side]=v.split(':').map(Number),g=game,p=g?.sides[id],board=button.closest('.board');
 if(!board?.isConnected||g?.mode!=='pairs'||g.state!=='play'||modal.open||p?.stamp!==stamp||p.until!==null)return;
 if(side!=null){if(board.classList.contains('pairReading'))pairColumn(board,side);return}
 const reading=board.classList.toggle('pairReading');
 button.textContent=reading?'收起':'展开阅读';button.setAttribute('aria-expanded',String(reading));
 if(reading){
  for(const tile of board.querySelectorAll('.pairTile'))tile.style.fontSize='';
  pairColumn(board,p.selected?1-p.selected.side:0);
 }else{
  for(const stack of board.querySelectorAll('.pairStack'))stack.scrollTop=0;
  fitPairText([board]);
 }
 if(!p.selected)pairMessage(board,reading?'题目、答案各选一张':'左右各选一张');
}
act.pairSide=act.pairRead=pairReadAction;
function pairMessage(board,text,type=''){
 const hint=board.querySelector('.pairHint');hint.textContent=text;hint.className='pairHint '+type;
}
function pairBurst(board,a,b,ult,p){
 if(lowFX())return;
 if(board.classList.contains('pairReading')){
  // Trace the match to the hidden column's tab, not the origin of the screen.
  const tabs=board.querySelectorAll('.pairReadTabs button');
  if(board.classList.contains('pairReadAnswers'))a=tabs[0];else b=tabs[1];
 }
 const l=xy(a),r=xy(b),root=board.getBoundingClientRect();
 const field=board.parentElement;
 const box=field.getBoundingClientRect(),aim=xy(field.querySelector('.rig'));
 const line=document.createElement('i');
 line.className='pairRay lightFX'+(ult?' powerRay':'');
 line.style.cssText=`left:${l.x-root.left}px;top:${l.y-root.top}px;width:${Math.hypot(r.x-l.x,r.y-l.y)}px;--angle:${Math.atan2(r.y-l.y,r.x-l.x)}rad`;
 board.append(line);chargeTrail(field,p,l,r,ult,box,aim);
 setTimeout(()=>line.remove(),550);
 burst(a,2,ult?14:7,false,l);burst(b,2,ult?14:7,false,r);
}
act.pickPair=(v,tile)=>{
 const [i,side,pos,stamp]=v.split(':').map(Number),g=game;
 if(!g||g.mode!=='pairs'||g.state!=='play'||modal.open||!tile?.isConnected||tile.disabled)return;
 const p=g.sides[i],item=p?.hand?.[side]?.[pos];
 if(!item||p.stamp!==stamp||p.until!==null||p.removed.has(item))return;
 g.elapsed=performance.now()-g.start;
 if(g.elapsed>=g.limit)return closeRound('时间到');
 if(g.elapsed<p.retryAt)return;
 const board=$('#board'+i),prev=p.selected,reading=board.classList.contains('pairReading');
 if(reading&&!!side!==board.classList.contains('pairReadAnswers'))return;
 board.querySelectorAll('.pairMiss').forEach(t=>t.classList.remove('pairMiss'));
 if(prev)prev.tile.setAttribute('aria-pressed','false');
 p.selected=null;
 if(prev?.tile===tile){pairMessage(board,reading?'题目、答案各选一张':'左右各选一张');play('tap');return}
 if(!prev||prev.side===side){
  p.selected={item,side,tile};tile.setAttribute('aria-pressed','true');
  pairMessage(board,side?'请选择题目':'请选择答案','picking');
  if(reading)pairColumn(board,1-side);else selectRipple(tile);
  play('select');return;
 }
 const left=side?prev:{item,tile},right=side?{item,tile}:prev;
 const q=left.item,correct=q===right.item,gain=correct?scoreFor(p.hits+1):0,ultimate=gain===20;
 recordAnswer(p,{...q,options:p.waveOptions,chosen:right.item.answer,right:correct,gain,player:matchLabel(i)});
 scoreView(p,gain,ultimate);
 if(!correct){
  p.retryAt=g.elapsed+310;prev.tile.classList.add('pairMiss');tile.classList.add('pairMiss');
  pairMessage(board,'配错了，再试试','oops');play('wrong');return;
 }
 p.removed.add(q);
 pairBurst(board,left.tile,right.tile,ultimate,p);
 for(const button of [tile,prev.tile]){
  button.disabled=true;button.parentElement.classList.add('cleared');
 }
 board.querySelector('.pairReadout em').textContent=p.hits;
 const fill=board.querySelector('.pairFill');
 if(fill)fill.style.width=100*p.hits/g.goal+'%';
 else board.querySelector('.pairTrack i:not(.done)').classList.add('done');
 pairMessage(board,ultimate?'大招爆发 +20':p.chain>1?`${p.chain} 连消 +10`:'配对成功 +10','good');
 partySpell(i,ultimate);if(!ultimate)play('match',p.chain);
 if(p.hits===g.goal){g.first=i;return closeRound('全部消除')}
 if(p.removed.size===p.hand[0].length){
  p.until=g.elapsed+440;wakeClock(g);play('wave');
  if(!ultimate)pairMessage(board,'清空！下一组','good');
 }
};
function lockPairs(g){
 $$('.pairTile').forEach(t=>t.disabled=true);
 if(g.first!=null){
  const board=$('#board'+g.first);board.classList.add('firstFinish');
  pairMessage(board,g.sides.length===1?'全部消除！':'率先清空！','good');play('join');
 }
}
function pausePairs(g){
 panel(icon('pause')+'消消乐暂停',`<div class="pauseCards partyPause">${g.sides.map(p=>`<section class="c${p.seat??p.i}"><strong>${esc(matchLabel(p.i))}</strong><p>已消 ${p.hits} / ${g.goal} 对 · 配错 ${attempts(p)-p.hits} 次</p></section>`).join('')}</div>${reachControl(g)}<p class="note">配对进度已保留。${g.sides.length===1?'清空全部卡片即可通关。':'先消完获胜。无人消除不排名。提前结算按消除数排名，消除数相同则比谁配错得少。'}</p>`,
 btn('quit','退出')+btn('end','提前结算')+'<i class="fill"></i>'+btn('resume',icon('play')+'继续游戏','primary'),{block:true,close:act.resume});
}
