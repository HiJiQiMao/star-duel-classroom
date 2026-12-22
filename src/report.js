let lastReport=null,practice=null;
// The workbench also reads these snapshots. No scene or hero assets are required.
const expeditionLevels=['轻松','标准','困难'];
function expeditionAction(q){
 if(q.missed)return '跳过';
 if(q.effect)return q.effect;
 if(q.action==='counter'&&q.chapter)return '首领反击';
 return ({normal:'普通攻击',ultimate:'专属大招',assist:'英雄合击',finish:'终极合击',counter:'沧泷反击'})[q.action]||'';
}
function resultTitle(r){
 if(noScore(r))return r.unranked||'本局无人得分';
 const winner=outcome(r);
 if(r.mode==='bomb')return winner==='all'?'传花完成！':r.reason==='时间到'?'鼓声停了！':'传花小结';
 if(r.mode==='boss')return winner==='all'?(r.objective.chapter?'通关 · '+raidChapters[r.objective.chapter].title:'全班击败沧泷'):r.reason==='时间到'?'远征超时':r.reason==='老师结算'?'远征小结':'远征未通关';
 if(r.mode==='randomOne')return winner==='all'?'全部答对！':attempts(r.sides[0])===r.goal?'答题完成':'本次成绩';
 if(r.mode==='pairs'&&r.sides.length===1)return winner==='all'?'全部消除！':'挑战未完成';
 if(usesSeats(r.mode))return winner===-1?'并列第一':r.sides[winner].name+' · 第一名';
 if(winner==='all')return '合力通关';if(winner==='none')return '挑战未完成';
 return winner===-1?'平局':r.sides[winner].name+'胜利';
}
function resultDetail(r){
 return (r.tempSeries?'临时队 #'+r.tempSeries+' · ':r.temporary?'临时队 · 不入榜 · ':'')+matchDetail(r);
}
function matchDetail(r){
 const o=r.objective||{};
 if(noScore(r))return '不排名 · 不计入总榜';
 if(r.mode==='bomb')return `传递 ${Number(o.passes)||0} 次 · 答对 ${r.sides[0].hits} / ${r.goal} 题`;
 if(r.mode==='boss')return (o.chapter?`第 ${Number(o.chapter)} 关 · ${Number(o.stars)} 星 · `:'')+`${expeditionLevels[o.level]||'标准'} · 造成 ${o.max-o.left} / ${Number(o.max)} 伤害 · 合击 ${Number(o.combos)||0} 次`;
 if(r.mode==='randomOne')return `已答 ${attempts(r.sides[0])} / ${r.goal} 题 · ${r.sides[0].score} 分`;
 if(r.mode==='pairs')return `已消除 ${Math.max(...r.sides.map(s=>s.hits))} / ${r.goal} 对${r.sides.length===1?'':r.first!=null?' · 先消完获胜':' · 同进度比配错次数'}`;
 if(r.perfectWin&&r.first!=null)return `答对 ${r.goal} / ${r.goal} 题 · 率先满分`;
 if(r.finish==='first')return r.first!=null?`先答完获胜 · 完成 ${r.goal} 题`:`按进度排名 · 最多答了 ${Math.max(...r.sides.map(attempts))} 题`;
 if(r.mode==='multi')return r.sides.length+' 人 · 比总分 · 最高 '+Math.max(...r.sides.map(s=>s.score))+' 分';
 if(r.mode==='raid')return `合力消耗 ${o.max-o.left} / ${o.max} 点体力 · 合击 ${o.combos||0} 次`;
 if(r.mode==='tug')return !o.pull?'旗帜居中':`${sideLabel[o.pull>0?0:1]}领先 ${Math.abs(o.pull)} 格`;
 if(r.mode==='relay'&&o.leftAlive)return `在场及候补 ${o.leftAlive[0]} ∶ ${o.leftAlive[1]} · 得分 ${r.sides[0].score} ∶ ${r.sides[1].score}`;
 if(r.mode==='grid'||r.mode==='gomoku')return `棋子 ${o.count[0]} ∶ ${o.count[1]}${o.line?' · 连线 '+o.line.map(n=>n+1).join('–'):''}`;
 return `${r.sides[0].score} ∶ ${r.sides[1].score}`;
}
let reportDate;
const fmtDate=n=>(reportDate||(reportDate=new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}))).format(new Date(n));
// Reports are immutable snapshots. Store references, not expanded copies of every answer.
// Full reviews keep both sides. Only student mistakes belong in practice and teaching.
const reportIndexes=new WeakMap();
function reportIndex(r){
 let cached=reportIndexes.get(r);if(cached)return cached;
 const all=[],wrong=[];
 r.sides.forEach((s,i)=>{
  for(let n=0;n<s.log.length;n++){
   const q=s.log[n];if(q.missed)continue;
   const ref={i,n};all.push(ref);
   if(!q.right&&(r.mode!=='solo'||i===0))wrong.push(ref);
  }
 });
 cached={all,wrong,studentErrors:wrong.length};reportIndexes.set(r,cached);return cached;
}
function answerRecord(r,{i,n}){const side=r.sides[i];return {...side.log[n],team:side.name,i,n}}
const misses=r=>reportIndex(r).wrong.map(({i,n})=>r.sides[i].log[n]);
const soloPractice=r=>r.mode==='randomOne'||r.mode==='solo';
act.review=()=>review(false);
function review(only,page=0){
 const r=lastReport,{all,wrong}=reportIndex(r),refs=only?wrong:all;
 const pages=Math.ceil(refs.length/pageSize);
 page=clamp(page,0,Math.max(0,pages-1));
 const list=refs.slice(page*pageSize,(page+1)*pageSize).map(ref=>answerRecord(r,ref));
 const pageNav=pages>1?`<div class="reviewPages">${btn('flipReview','上一页','sm',-1,page?'':'disabled')}<b>${page+1} / ${pages}</b>${btn('flipReview','下一页','sm',1,page+1<pages?'':'disabled')}</div>`:'';
 act.flipReview=v=>review(only,page+Number(v));
 act.lecture=()=>openLecture(r,()=>review(only,page));
 panel(icon('book')+'逐题回顾',`<div class="spread"><b>${modeInfo(r.mode).name} · ${esc(resultTitle(r))} · ${resultDetail(r)}</b><div class="row">${btn('review','全部','sm '+(!only?'primary':''))}${btn('wrongOnly','错题 '+wrong.length,'sm '+(only?'primary':''))}</div></div>
 ${usesSeats(r.mode)&&r.sides.length>1?smallRanking(r):''}${pageNav}<div class="reviewList">${list.map(q=>`<section class="reviewItem c${q.i}"><small>${esc(q.team)} ${q.team===q.player?'':esc(q.player)} · 第 ${q.n+1} ${r.mode==='pairs'?'次配对':'题'} · ${esc(q.tag)}${r.mode==='boss'&&q.action?` · ${esc(q.heroName)} ${esc(expeditionAction(q))}`:''}${q.cell==null?'':` · 落子 ${q.cell+1}`}</small><b>${typeset(q.prompt)}</b>${reportArt(q,r)}<p class="${q.right?'good':'oops'}">${q.right?`✓ ${typeset(q.answer)}　+${q.gain}`:`${q.chosen?'作答　'+typeset(q.chosen):'已跳过'}　<span>正确答案　${typeset(q.answer)}</span>`}</p>${q.note?`<p class="note">${typeset(q.note)}</p>`:''}</section>`).join('')||'<div class="empty">没有可显示的题目</div>'}</div>`,btn('close','返回')+lectureButton(r)+btn('exportCSV',icon('download')+'成绩表')+(wrong.length?btn('retry',soloPractice(r)?'错题重练':'全班重练','primary'):''),{size:'wide',close:()=>{if(screen==='result'){dismiss();act.lecture=()=>openLecture(r,dismiss)}else act.history()}});
}
act.wrongOnly=()=>review(true);
// Export directly from the original logs. Avoid cloning answers, hero data and
// options into a second full-sized table. CSV always includes all pages.
function* reportRows(r){
 const pairs=r.mode==='pairs',single=r.mode==='randomOne',race=canRace(r.mode);
 const order=race||pairs?rankings(r):[],ranks=[];
 for(const row of order)ranks[row.i]=row.rank;
 const title=resultTitle(r),detail=resultDetail(r),date=new Date(r.date).toLocaleString('zh-CN');
 if(r.mode==='bomb'){
  yield ['日期','题库','班级','玩法','结果','答对','已答','传递次数','限时（秒）','用时（秒）'];
  const s=r.sides[0];
  yield [date,r.name,s.name,modeInfo(r.mode).name,title,s.hits,attempts(s),r.objective.passes,r.objective.seconds,r.seconds];
  yield [];yield ['持有者','题号','题目','所选答案','正确答案','是否答对'];
  for(const [i,q] of s.log.entries())yield [q.player,i+1,q.prompt,q.chosen,q.answer,q.right?'是':'否'];
  return;
 }
 if(r.mode==='boss'){
  const s=r.sides[0],o=r.objective;
  yield ['日期','题库','班级','玩法','难度','结果','已答','答对','最长连对','出战人数','大招次数','合击次数','造成伤害','BOSS 总血量','总分','用时（秒）',...(o.chapter?['关卡','星级']:[])];
  yield [date,r.name,s.name,modeInfo(r.mode).name,expeditionLevels[o.level],title,attempts(s),s.hits,s.best,o.participants||'',o.ults,o.combos,o.max-o.left,o.max,s.score,r.seconds,...(o.chapter?[raidChapters[o.chapter].title,o.stars]:[])];
  yield [];
  yield ['答题人','题号','学科','题目','所选答案','正确答案','得分','解析','出战英雄','战斗动作','造成伤害'];
  for(const [n,q] of s.log.entries()){
   if(!q.missed)yield [q.player,n+1,q.tag,q.prompt,q.chosen||'跳过',q.answer,q.gain,q.note,q.heroName,expeditionAction(q),q.damage||0];
  }
  return;
 }
 const rule=pairs?(r.sides.length===1?'单人清空':'先消完获胜'):race?reportRuleName(r):'';
 const header=['日期','题库',individualReport(r)?'姓名或学号':'队名','总分',pairs?'消除对数':'答对',pairs?'配对次数':'已答','最长连对','大招次数','用时（秒）','玩法','结果',single?'答题进度':'判胜进度'];
 if(!single)header.push('名次','胜负规则');
 if(pairs)header.push('配错次数');
 yield header;
 for(const [i,s] of r.sides.entries()){
  const count=attempts(s);
  const row=[date,r.name,s.name,s.score,s.hits,count,s.best,Math.floor(s.hits/3),r.seconds,modeInfo(r.mode).name,title,s.inactive?'未作答':detail];
  if(!single)row.push(pairs&&r.sides.length===1?'':ranks[i]??'',rule);
  if(pairs)row.push(count-s.hits);
  yield row;
 }
 yield [];
 const fields=['选手','题号','学科','题目','所选答案','正确答案','得分','解析','落子格'];
 yield single?fields:[individualReport(r)?'参赛人':'队名',...fields];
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
 if(p.chosen<0){
  p.options=q.kind==='整题截图'||q.kind==='判断题'?[...q.options]:shuffledOptions(q.kind,q.answer,q.options);
  p.picks=[];p.pad=null;p.i=0;p.stamp=p.n;
 }
 const done=p.chosen>=0;
 panel(icon('bolt')+`${soloPractice(lastReport)?'错题重练':'全班重练'}　${p.n+1} / ${p.list.length}`,`<div class="practice"><h2>${typeset(q.prompt)}</h2>${reportArt(q,lastReport)}${compound(q)?done?`<p>你的答案　${typeset(p.value)}</p>`:inputPanel({...q,options:p.options},p,true):`<div class="practiceGrid">${p.options.map((o,j)=>btn('choosePractice',`${q.kind==='整题截图'?'':`<kbd>${'ABCD'[j]}</kbd>`}${typeset(o)}`,'practiceOption '+(done?o===q.answer?'goodAnswer':p.chosen===j?'badAnswer':'':''),j,done?'disabled':'')).join('')}</div>`}<p>${done?`正确答案　<b>${typeset(q.answer)}</b>`:soloPractice(lastReport)?'选出正确答案':'全班一起选出正确答案'}</p>${done&&q.note?`<p class="note">${typeset(q.note)}</p>`:''}</div>`,btn('close','结束重练')+btn('nextPractice',p.n+1===p.list.length?'查看成绩':'下一题','primary','',done?'':'disabled'),{close:exitPractice,block:true});
}
act.practiceInput=v=>{
 const p=practice;if(!p||p.chosen!==-1)return;
 const [,key,stamp]=v.split(':'),q=p.list[p.n];
 if(+stamp!==p.n||!q||!compound(q))return;
 const value=pickInput({...q,options:p.options},p,key,modal);
 if(value==null)return;
 p.value=chosenText(value);p.chosen=0;
 if(isRight(q,value)){p.hits++;play('right')}else play('wrong');
 practiceCard();
};
act.choosePractice=v=>{const p=practice;if(!p||p.chosen!==-1)return;p.chosen=+v;const q=p.list[p.n];if(p.options[p.chosen]===q.answer){p.hits++;play('right')}else play('wrong');practiceCard()};
act.nextPractice=()=>{if(!practice||practice.chosen<0)return;practice.n++;practice.chosen=-1;practiceCard()};
