let lastReport=null,practice=null;
function settle(){
 const g=game;if(!g||g.state==='done')return;g.state='done';
 const report={id:g.id,mode:g.mode,highlights:g.highlights,finish:g.finish,first:g.first,objective:objective(g),name:g.name,date:Date.now(),goal:g.goal,reason:g.reason,seconds:g.finish==='first'||g.mode==='pairs'?Math.round(g.duration/100)/10:Math.round(g.duration/1000),sides:g.sides.map((p,i)=>({name:matchLabel(i),hero:sideData(i).hero,score:p.score,hits:p.hits,best:p.best,unclaimed:p.unclaimed,log:p.log}))};
 stopGame();if(distinctPick()||g.mode==='grid')draftFirst=S.nextFirst;S.history.unshift(report);S.history.length=Math.min(S.history.length,30);save();showResult(report);
}
function resultTitle(r){
 const winner=outcome(r);
 if(r.mode==='randomOne')return winner==='all'?'全部答对！':attempts(r.sides[0])===r.goal?'答题完成':'本次成绩';
 if(r.mode==='pairs'&&r.sides.length===1)return winner==='all'?'全部消除！':'挑战未完成';
 if(usesSeats(r.mode))return winner===-1?'并列第一':r.sides[winner].name+' · 第一名';
 if(winner==='all')return '合力通关';if(winner==='none')return '挑战未完成';
 return winner===-1?'平局':r.sides[winner].name+'胜利';
}
function resultDetail(r){
 const o=r.objective||{};
 if(r.mode==='randomOne')return `已答 ${attempts(r.sides[0])} / ${r.goal} 题 · ${r.sides[0].score} 分`;
 if(r.mode==='pairs')return `已消除 ${Math.max(...r.sides.map(s=>s.hits))} / ${r.goal} 对${r.sides.length===1?'':r.first!=null?' · 先消完获胜':' · 同进度比配错次数'}`;
 if(r.finish==='first')return r.first!=null?`先答完获胜 · 完成 ${r.goal} 题`:`按进度排名 · 最多答了 ${Math.max(...r.sides.map(attempts))} 题`;
 if(r.mode==='multi')return r.sides.length+' 人 · 比总分 · 最高 '+Math.max(...r.sides.map(s=>s.score))+' 分';
 if(r.mode==='raid')return `合力消耗 ${o.max-o.left} / ${o.max} 点体力 · 合击 ${o.combos||0} 次`;
 if(r.mode==='tug')return !o.pull?'旗帜居中':`${sideLabel[o.pull>0?0:1]}领先 ${Math.abs(o.pull)} 格`;
 if(r.mode==='grid')return `棋子 ${o.count[0]} ∶ ${o.count[1]}${o.line?' · 连线 '+o.line.map(n=>n+1).join('–'):''}`;
 return `${r.sides[0].score} ∶ ${r.sides[1].score}`;
}
let reportDate;
const fmtDate=n=>(reportDate??=new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})).format(new Date(n));
// Reports are immutable snapshots. Store references, not expanded copies of every answer.
// A review window needs only one page. Export and practice still use every record.
const reportIndexes=new WeakMap();
function reportIndex(r){
 let cached=reportIndexes.get(r);if(cached)return cached;
 const all=[],wrong=[];let studentErrors=0;
 r.sides.forEach((s,i)=>{
  for(let n=0;n<s.log.length;n++){
   const q=s.log[n];if(q.missed)continue;
   const ref={i,n};all.push(ref);
   if(!q.right){wrong.push(ref);if(r.mode!=='solo'||i===0)studentErrors++}
  }
 });
 cached={all,wrong,studentErrors};reportIndexes.set(r,cached);return cached;
}
function answerRecord(r,{i,n}){const side=r.sides[i];return {...side.log[n],team:side.name,i,n}}
const misses=r=>reportIndex(r).wrong.map(({i,n})=>r.sides[i].log[n]);
function showResult(r){
 lastReport=r;act.lecture=()=>openLecture(r,dismiss);if(usesSeats(r.mode)&&r.sides.length>1)return partyResult(r);const winner=outcome(r),bad=reportIndex(r).wrong.length;
 setView('result',`<div class="stage result"><div class="topbar">${mast()}${ornament(r.mode==='randomOne'?'个人战报':'对战战报')}${toolsBar(false)}</div><div class="winnerLine">${laurel()}<h1>${esc(resultTitle(r))}</h1>${laurel()}</div><div class="subtitle">${modeInfo(r.mode).name} · ${resultDetail(r)}${r.mode==='pairs'&&r.first!=null?'':' · '+esc(r.reason)} · ${r.seconds} 秒</div>
 <div class="results${r.sides.length===1?' soloPairResult':''}">${r.sides.map((p,i)=>`<section class="c${i} ${winner===i||winner==='all'?'first':''}"><div class="avatar">${podium()}<span class="rig enter">${puppet(heroOf(p,i))}</span></div><div class="cardStats"><h3>${esc(p.name)}</h3><div class="points"><strong>${p.score}</strong>分</div><div class="statLine"><b>${r.mode==='pairs'?`消除 ${p.hits} 对 · 配错 ${attempts(p)-p.hits} 次`:`答对 ${p.hits} / ${attempts(p)}`}</b><b>最高 ${p.best} ${r.mode==='pairs'?'连消':'连对'}</b><b>${Math.floor(p.hits/3)} 次大招</b></div></div></section>`).join('')}</div>
 <div class="recap">${btn('review',icon('book')+'逐题回顾')}${lectureButton(r)}${bad?btn('retry',icon('bolt')+'错题重练 · '+bad):''}${btn('exportCSV',icon('download')+'导出成绩')}${r.mode==='randomOne'?btn('designate',icon('people')+'指定一人'):''}</div><div class="recap mainActions">${btn('hall',icon('home')+'模式大厅')}${btn('home',icon('hero')+'重新选英雄')}${r.mode==='randomOne'?btn('again','再练一次')+btn('nextPair',icon('people')+'再抽一人','primary'):r.mode==='random'?btn('again','原班再战')+btn('nextPair',icon('people')+'再抽两人','primary'):btn('again',icon('play')+'再来一局','primary')}</div></div>`);
 decorateResult(r,winner);
 play(winner===-1||winner==='none'?'draw':'win');if(winner!=='none'&&!lowFX())victoryShower(56);if(winner!==-1&&winner!=='none'){
  const sweep=r.sides.length===2&&r.finish==='score'&&r.sides[winner]?.score>0&&r.sides[1-winner]?.score===0;
  rally.call(sweep?11:12);
 }
}
act.again=()=>begin();
act.history=()=>{
 panel(icon('trophy')+'课堂战报',`${S.history.length?'<p class="note">本机保留最近 30 场记录，点击一场比赛查看答题细节。</p>':''}<div class="records">${S.history.map((r,i)=>`<button data-do="past" data-v="${i}" class="record"><div>${r.mode==='randomOne'?esc(r.sides[0].name):usesSeats(r.mode)?r.sides.length+' 人同屏 · '+esc(r.name):esc(r.sides[0].name)+' · '+esc(r.sides[1].name)}<small>${modeInfo(r.mode).name} · ${fmtDate(r.date)}　${esc(r.name)} · ${r.seconds} 秒</small></div><div><b>${esc(resultTitle(r))}</b><small>${resultDetail(r)}</small></div>${icon('right')}</button>`).join('')||`<div class="empty">${icon('trophy')}<h3>还没有对局记录</h3><p>完成一局后，可在这里查看成绩、回顾答题和重练错题。</p><small>本机保留最近 30 场战报</small></div>`}</div>`,(S.history.length?btn('clearReports','清空记录','subtle'):'')+'<i class="fill"></i>'+btn('close','返回','primary'));
};
act.clearReports=()=>confirmBox('清空战报','<p>删除本机的全部比赛记录？已导出的文件仍然保留。</p>','清空',()=>{S.history=[];save();act.history()},act.history,'bad');
act.past=v=>{lastReport=S.history[+v];review(false)};act.review=()=>review(false);
function review(only,page=0){
 const r=lastReport,{all,wrong}=reportIndex(r),refs=only?wrong:all;
 const pages=Math.ceil(refs.length/pageSize);
 page=clamp(page,0,Math.max(0,pages-1));
 const list=refs.slice(page*pageSize,(page+1)*pageSize).map(ref=>answerRecord(r,ref));
 const pageNav=pages>1?`<div class="reviewPages">${btn('flipReview','上一页','sm',-1,page?'':'disabled')}<b>${page+1} / ${pages}</b>${btn('flipReview','下一页','sm',1,page+1<pages?'':'disabled')}</div>`:'';
 act.flipReview=v=>review(only,page+Number(v));
 act.lecture=()=>openLecture(r,()=>review(only,page));
 panel(icon('book')+'逐题回顾',`<div class="spread"><b>${modeInfo(r.mode).name} · ${esc(resultTitle(r))} · ${resultDetail(r)}</b><div class="row">${btn('review','全部','sm '+(!only?'primary':''))}${btn('wrongOnly','错题 '+wrong.length,'sm '+(only?'primary':''))}</div></div>
 ${usesSeats(r.mode)&&r.sides.length>1?smallRanking(r):''}${pageNav}<div class="reviewList">${list.map(q=>`<section class="reviewItem c${q.i}"><small>${esc(q.team)} ${q.team===q.player?'':esc(q.player)} · 第 ${q.n+1} ${r.mode==='pairs'?'次配对':'题'} · ${esc(q.tag)}${q.cell==null?'':` · 落子 ${q.cell+1}`}</small><b>${esc(q.prompt)}</b><p class="${q.right?'good':'oops'}">${q.right?`✓ ${esc(q.answer)}　+${q.gain}`:`${q.chosen?'作答　'+esc(q.chosen):'已跳过'}　<span>正确答案　${esc(q.answer)}</span>`}</p>${q.note?`<p class="note">${esc(q.note)}</p>`:''}</section>`).join('')||'<div class="empty">没有可显示的题目</div>'}</div>`,btn('close','返回')+lectureButton(r)+btn('exportCSV',icon('download')+'成绩表')+(wrong.length?btn('retry',r.mode==='randomOne'?'错题重练':'全班重练','primary'):''),{size:'wide',close:()=>{if(screen==='result'){dismiss();act.lecture=()=>openLecture(r,dismiss)}else act.history()}});
}
act.wrongOnly=()=>review(true);
// Export directly from the original logs. Avoid cloning answers, hero data and
// options into a second full-sized table. CSV always includes all pages.
function* reportRows(r){
 const pairs=r.mode==='pairs',single=r.mode==='randomOne',race=canRace(r.mode);
 const order=race||pairs?rankings(r):[],ranks=[];
 for(const row of order)ranks[row.i]=row.rank;
 const title=resultTitle(r),detail=resultDetail(r),date=new Date(r.date).toLocaleString('zh-CN');
 const rule=pairs?(r.sides.length===1?'单人清空':'先消完获胜'):race?ruleName(r.finish==='first'):'';
 const header=['日期','题库',single?'姓名或学号':'队名','总分',pairs?'消除对数':'答对',pairs?'配对次数':'已答','最长连对','大招次数','用时（秒）','玩法','结果',single?'答题进度':'判胜进度'];
 if(!single)header.push('名次','胜负规则');
 if(pairs)header.push('配错次数');
 yield header;
 for(const [i,s] of r.sides.entries()){
  const count=attempts(s);
  const row=[date,r.name,s.name,s.score,s.hits,count,s.best,Math.floor(s.hits/3),r.seconds,modeInfo(r.mode).name,title,detail];
  if(!single)row.push(pairs&&r.sides.length===1?'':ranks[i]??'',rule);
  if(pairs)row.push(count-s.hits);
  yield row;
 }
 yield [];
 const fields=['选手','题号','学科','题目','所选答案','正确答案','得分','解析','落子格'];
 yield single?fields:['队名',...fields];
 for(const side of r.sides){
  for(let n=0;n<side.log.length;n++){
   const q=side.log[n];if(q.missed)continue;
   const row=[q.player,n+1,q.tag,q.prompt,q.chosen||'跳过',q.answer,q.gain,q.note,q.cell==null?'':q.cell+1];
   yield single?row:[side.name,...row];
  }
 }
}
act.exportCSV=()=>{
 const r=lastReport;
 csv('对战成绩-'+safeName(r.name)+'-'+r.date,reportRows(r));
};
act.retry=()=>{practice={list:shuffle(misses(lastReport)),n:0,hits:0,chosen:-1};practiceCard()};
function exitPractice(){practice=null;if(screen==='result')dismiss();else review(true)}
function practiceCard(){
 const p=practice,q=p.list[p.n];if(!q){play('win');panel(icon('trophy')+'重练完成',`<div class="practiceDone"><h2>本次答对 ${p.hits} / ${p.list.length} 题</h2><p class="note">重练不影响原来的对局成绩。</p></div>`,btn('close','返回')+btn('retry','再练一遍','primary'),{size:'small',close:exitPractice});return}
 // Shuffle only the current card. The answer shown after a tap keeps the same order.
 if(p.chosen<0)p.options=shuffle(q.options);
 const done=p.chosen>=0;
 panel(icon('bolt')+`${lastReport.mode==='randomOne'?'错题重练':'全班重练'}　${p.n+1} / ${p.list.length}`,`<div class="practice"><h2>${esc(q.prompt)}</h2><div class="practiceGrid">${p.options.map((o,j)=>btn('choosePractice',`<kbd>${'ABCD'[j]}</kbd>${esc(o)}`,'practiceOption '+(done?o===q.answer?'goodAnswer':p.chosen===j?'badAnswer':'':''),j,done?'disabled':'')).join('')}</div><p>${done?`正确答案　<b>${esc(q.answer)}</b>`:lastReport.mode==='randomOne'?'选出正确答案':'全班一起选出正确答案'}</p>${done&&q.note?`<p class="note">${esc(q.note)}</p>`:''}</div>`,btn('close','结束重练')+btn('nextPractice',p.n+1===p.list.length?'查看成绩':'下一题','primary','',done?'':'disabled'),{close:exitPractice,block:true});
}
act.choosePractice=v=>{const p=practice;if(!p||p.chosen!==-1)return;p.chosen=+v;const q=p.list[p.n];if(p.options[p.chosen]===q.answer){p.hits++;play('right')}else play('wrong');practiceCard()};
act.nextPractice=()=>{if(!practice||practice.chosen<0)return;practice.n++;practice.chosen=-1;practiceCard()};
