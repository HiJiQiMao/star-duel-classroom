let lastReport=null,practice=null;
// The workbench also reads these snapshots. No scene or hero assets are required.
const expeditionLevels=['轻松','标准','困难'];
function expeditionAction(q){
 if(q.missed)return '跳过';
 if(q.effect)return q.effect;
 if(q.action==='counter'&&q.chapter)return '首领反击';
 return ({normal:'普通攻击',ultimate:'专属大招',assist:'英雄合击',finish:'终极合击',counter:'沧泷反击'})[q.action]||'';
}
function duoMissing(o){return o.attempts<o.played*2}
function lifeMove(q){return q.power===20?'大招':q.power===15?'连击':'命中'}
function lifeFeedback(q){return q.right?`${lifeMove(q)} · 对方 −${q.damage} 血`:q.chosen?'答错，连对中断':'已跳过'}
function resultTitle(r){
 if(noScore(r))return r.unranked||'本局无人得分';
 if(r.mode==='duo')return r.objective.won?'双星同行 · 通关':duoMissing(r.objective)?'最后一轮有搭档未交卷':!r.objective.done||r.reason==='老师结算'?'航程小结':'双星同行 · 再接再厉';
 if(r.mode==='flags'){
  const top=r.objective.order.filter(t=>t.rank===1);
  return !top.length?'本局无人得旗':top.length>1?`${top.length} 组并列第一`:top[0].name+' · 夺旗冠军';
 }
 const winner=outcome(r);
 if(r.mode==='bomb')return winner==='all'?'传花完成！':r.reason==='时间到'?'鼓声停了！':'传花小结';
 if(r.mode==='boss')return winner==='all'?(r.objective.chapter?'通关 · '+raidChapters[r.objective.chapter].title:'全班击败沧泷'):r.reason==='时间到'?'远征超时':r.reason==='老师结算'?'远征小结':'远征未通关';
 if(r.mode==='randomOne'||r.mode==='silk'&&r.sides.length===1)return winner==='all'?'全部答对！':attempts(r.sides[0])===r.goal?'答题完成':'本次成绩';
 if(r.mode==='pairs'&&r.sides.length===1)return winner==='all'?'全部消除！':'挑战未完成';
 if(r.mode==='silk'||usesSeats(r.mode))return winner===-1?'并列第一':r.sides[winner].name+' · 第一名';
 if(winner==='all')return '合力通关';if(winner==='none')return '挑战未完成';
 return winner===-1?'平局':r.sides[winner].name+'胜利';
}
function resultDetail(r){
 return (r.tempSeries?'临时队 #'+r.tempSeries+' · ':r.temporary?'临时队 · 不入榜 · ':'')+matchDetail(r);
}
function matchDetail(r){
 const o=r.objective||{};
 if(r.mode==='duo')return `${o.stars} / ${o.need} 星 · 合击 ${o.sync} 次 · 援助成功 ${o.saved} 次`;
 if(r.mode==='flags')return `${o.order.length} 组 · ${o.played} 题 · 各组答对 ${o.hits} / ${o.attempts} 次`;
 if(noScore(r))return '不排名 · 不计入总榜';
 if(o.relayRule==='hp')return `全队剩余血量 ${o.left[0]} ∶ ${o.left[1]} · 初始各 ${o.max} 血`;
 if(r.finish==='hp')return `剩余血量 ${o.left[0]} ∶ ${o.left[1]} · 初始 ${o.max}`;
 if(r.mode==='bomb')return `传递 ${Number(o.passes)||0} 次 · 答对 ${r.sides[0].hits} / ${r.goal} 题`;
 if(r.mode==='boss')return (o.chapter?`第 ${Number(o.chapter)} 关 · ${Number(o.stars)} 星 · `:'')+`${expeditionLevels[o.level]||'标准'} · 造成 ${o.max-o.left} / ${Number(o.max)} 伤害 · 合击 ${Number(o.combos)||0} 次`;
 if(r.mode==='randomOne')return `已答 ${attempts(r.sides[0])} / ${r.goal} 题 · ${r.sides[0].score} 分`;
 if(r.mode==='pairs')return `已消除 ${Math.max(...r.sides.map(s=>s.hits))} / ${r.goal} 对${r.sides.length===1?'':r.first!=null?' · 先消完获胜':' · 同进度比配错次数'}`;
 if(r.perfectWin&&r.first!=null)return `答对 ${r.goal} / ${r.goal} 题 · 率先满分`;
 if(r.finish==='first')return r.first!=null?`先答完获胜 · 完成 ${r.goal} 题`:`按进度排名 · 最多答了 ${Math.max(...r.sides.map(attempts))} 题`;
 if(r.mode==='silk')return r.sides.length===1?'个人答题 · 答对 '+r.sides[0].hits+' / '+r.goal+' 题':(o.rush?'闪电抢答':o.kind==='awaken'?'换装觉醒':r.sides.length+' 人独立答题')+' · 最高 '+Math.max(...r.sides.map(s=>s.score))+' 分';
 if(r.mode==='multi'&&o.batches)return `${r.sides.length} 人 · ${o.batches.length} 批 · 最高 ${Math.max(...r.sides.map(s=>s.score))} 分`;
 if(r.mode==='multi')return r.sides.length+' 人 · 比总分 · 最高 '+Math.max(...r.sides.map(s=>s.score))+' 分';
 if(r.mode==='raid')return `合力消耗 ${o.max-o.left} / ${o.max} 点体力 · 合击 ${o.combos||0} 次`;
 if(r.mode==='tug')return !o.pull?'旗帜居中':`${sideLabel[o.pull>0?0:1]}领先 ${Math.abs(o.pull)} 格`;
 if(r.mode==='relay'&&o.leftAlive)return `先比人数 ${o.leftAlive[0]} ∶ ${o.leftAlive[1]} · 再比得分 ${r.sides[0].score} ∶ ${r.sides[1].score}`;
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
// The desktop teacher workbench loads this module without any game scenes.
// A shared answer only contains group judgments. Never imply a child typed it.
const flagSigns={Y:'答对',N:'答错','+':'扬帆答对','!':'扬帆答错','-':'不参加'};
function flagReviewSummary(r){
 return `<details class="reviewFleet"><summary>查看各组排名 · ${r.objective.order.length} 组</summary><div class="shortRanks">${r.objective.order.map(t=>`<span class="c${t.i%12}"><strong>${t.rank==null?'未排名':'第 '+t.rank+' 名'}</strong>${esc(t.name)} · ${t.flags} 旗 · ${t.answered?t.hits+' / '+t.answered:'未参与'}</span>`).join('')}</div></details>`;
}
function answerReview(r,q){
 if(r.mode==='flags'){
  const order=r.objective.order,parts=[];
  for(const [sign,label] of Object.entries(flagSigns)){
   const teams=order.filter(t=>q.signal[t.i]===sign);
   if(teams.length)parts.push(`<p>${label}　${teams.map(t=>esc(t.name)).join('、')}</p>`);
  }
  return `<p class="${q.right?'good':'oops'}">${q.groupHits} / ${q.groupCount} 组答对　+${q.gain} 旗</p><p>正确答案　${typeset(q.answer)}</p><details class="reviewFleet"><summary>各组判题明细</summary>${parts.join('')}</details>`;
 }
 if(r.mode==='duo'){
  const first=q.timeout?'超时未交卷':typeset(q.chosen);
  const help=q.helpRight==null?'':`<p class="${q.helpRight?'good':'oops'}">搭档援助　${q.helpTimeout?'超时未交卷':typeset(q.retry)}　${q.helpRight?'补 1 星':'未补星'}</p>`;
  return `<p class="${q.right?'good':'oops'}">首次作答　${first}　${q.sync?'答对并合击':q.right?'答对':'未答对'}</p>${help}${q.right?'':`<p>正确答案　${typeset(q.answer)}</p>`}`;
 }
 let hp=r.finish==='hp'?`　${lifeFeedback(q)}`:'';
 if(r.objective?.relayRule==='hp'&&q.chosen){
  const effect=q.damage?`${q.right?'对方':'己方'} −${q.damage} 血`:'护盾抵挡';
  hp=`　${esc(q.heroName)} · ${effect}`;
 }
 return `<p class="${q.right?'good':'oops'}">${q.right?`✓ ${typeset(q.answer)}　+${q.gain} 分${hp}`:`${q.chosen?'作答　'+typeset(q.chosen)+hp:'已跳过'}　<span>正确答案　${typeset(q.answer)}</span>`}</p>`;
}
function* journeyRows(r,date,title){
 const o=r.objective;
 if(r.mode==='flags'){
  yield ['日期','题库','玩法','班级','结果','有效题数','跳过题数','各组答对次数','各组作答次数','思考用时（秒）'];
  yield [date,r.name,modeInfo(r.mode).name,r.sides[0].name,title,o.played,o.skipped,o.hits,o.attempts,r.seconds];
  yield [];yield ['名次','小组','旗数','答对次数','参与题数','已用扬帆'];
  for(const t of o.order)yield [t.rank??'',t.name,t.flags,t.hits,t.answered,t.used?'是':'否'];
  const source=Array.from(o.order).sort((a,b)=>a.i-b.i);
  yield [];yield ['题号','题目','正确答案','解析','答对组数','参与组数','新增旗数',...source.map(t=>t.name)];
  for(const [n,q] of r.sides[0].log.entries())if(!q.missed)yield [n+1,q.prompt,q.answer,q.note,q.groupHits,q.groupCount,q.gain,...Array.from(q.signal,x=>flagSigns[x])];
  return;
 }
 yield ['日期','题库','玩法','结果','有效轮数','跳过轮数','团队星数','目标星数','合击次数','星灯援助次数','援助成功次数','答题用时（秒）'];
 yield [date,r.name,modeInfo(r.mode).name,title,o.played,o.skipped,o.stars,o.need,o.sync,o.rescues,o.saved,r.seconds];
 yield [];yield ['搭档','首次答对','首次作答','最长连对'];
 for(const p of r.sides)yield [p.name,p.hits,attempts(p),p.best];
 yield [];yield ['轮次','搭档','题目','首次作答','首次答对','合击','援助作答','援助答对','正确答案','解析'];
 for(let n=0;n<r.sides[0].log.length;n++)for(const p of r.sides){
  const q=p.log[n];if(!q||q.missed)continue;
  yield [n+1,p.name,q.prompt,q.timeout?'超时未交卷':q.chosen,q.right?'是':'否',q.sync?'是':'否',q.helpTimeout?'超时未交卷':q.retry,q.helpRight==null?'':q.helpRight?'是':'否',q.answer,q.note];
 }
}
function studentReview(r,student){
 if(r.mode==='silk'){
  const choices=r.sides.map((s,i)=>`<option value="${i}"${i===student?' selected':''}>${i+1}P · ${esc(s.name)} · ${s.inactive?'未作答':s.score+' 分'}</option>`).join('');
  const hint=student>=0?'<span>重练只看这位同学，讲评和成绩表包含本局所有人</span>':'';
  return `<div class="rotationReview"><label>查看答题记录 <select id="reviewStudent"><option value="-1">全部选手</option>${choices}</select></label>${hint}</div>`;
 }
 const choices=r.sides.map((s,i)=>`<option value="${i}"${i===student?' selected':''}>第 ${s.batch} 批 · ${esc(s.name)} · ${s.inactive?'未作答':s.score+' 分'}</option>`).join('');
 const ranks=`<details class="reviewFleet"><summary>全班排名 · ${r.sides.length} 人</summary>${smallRanking(r)}</details>`;
 return `<div class="rotationReview"><label>查看答题记录 <select id="reviewStudent"><option value="-1">全部同学</option>${choices}</select></label>
  ${student>=0?'<span>讲评、重练和成绩表包含全班</span>':''}</div>${ranks}`;
}
act.review=v=>review(false,0,v==null||v===''?-1:Number(v));
function review(only,page=0,student=-1){
 const r=lastReport,{all,wrong}=reportIndex(r),byStudent=!!r.objective?.rotation||r.mode==='silk';
 if(!byStudent||!Number.isInteger(student)||!r.sides[student])student=-1;
 const studentErrors=student<0?wrong:wrong.filter(ref=>ref.i===student);
 const refs=only?studentErrors:student<0?all:all.filter(ref=>ref.i===student);
 const pages=Math.ceil(refs.length/pageSize);
 page=clamp(page,0,Math.max(0,pages-1));
 const list=refs.slice(page*pageSize,(page+1)*pageSize).map(ref=>answerRecord(r,ref));
 const pageNav=pages>1?`<div class="reviewPages">${btn('flipReview','上一页','sm',-1,page?'':'disabled')}<b>${page+1} / ${pages}</b>${btn('flipReview','下一页','sm',1,page+1<pages?'':'disabled')}</div>`:'';
 act.flipReview=v=>review(only,page+Number(v),student);
 act.lecture=()=>openLecture(r,()=>review(only,page,student));
 const target=r.mode==='silk'?student:-1;
 const retry=(target<0?wrong:studentErrors).length?btn('retry',target>=0?'个人重练':soloPractice(r)?'错题重练':'全班重练','primary',target):'';
 const overview=byStudent?studentReview(r,student):r.mode==='flags'?flagReviewSummary(r):usesSeats(r.mode)&&r.sides.length>1?smallRanking(r):'';
 panel(icon('book')+'逐题回顾',`<div class="spread"><b>${modeInfo(r.mode).name} · ${esc(resultTitle(r))} · ${resultDetail(r)}</b><div class="row">${btn('review','全部','sm '+(!only?'primary':''),student)}${btn('wrongOnly','错题 '+studentErrors.length,'sm '+(only?'primary':''),student)}</div></div>
 ${overview}${chemReviewBar(r,studentErrors,student)}${pageNav}<div class="reviewList">${list.map(q=>`<section class="reviewItem c${q.i%12}"><small>${esc(q.team)} ${q.team===q.player?'':esc(q.player)} · 第 ${q.n+1} ${r.mode==='pairs'?'次配对':'题'} · ${esc(q.tag)}${r.mode==='boss'&&q.action?` · ${esc(q.heroName)} ${esc(expeditionAction(q))}`:''}${moveCells(q)?` · 落子 ${esc(moveCells(q))}`:''}</small><b>${typeset(q.prompt)}</b>${reportArt(q,r)}${answerReview(r,q)}${q.chemErrors?.length?'<p class="chemFieldHint">请核对 · '+esc(chemistry.diagnose(q.chemErrors))+'</p>':''}${q.note?`<p class="note">${typeset(q.note)}</p>`:''}</section>`).join('')||'<div class="empty">没有可显示的题目</div>'}</div>`,btn('close','返回')+lectureButton(r)+btn('exportCSV',icon('download')+'成绩表')+retry,{size:'wide',close:()=>{if((screen==='result'||screen==='silkResult')){dismiss();act.lecture=()=>openLecture(r,dismiss)}else act.history()}});
 if(byStudent)$('#reviewStudent').onchange=e=>review(only,0,Number(e.target.value));
}
act.wrongOnly=v=>review(true,0,v==null||v===''?-1:Number(v));
function moveCells(q){
 return q.cells?.length?q.cells.map(j=>j+1).join('、'):q.cell==null?'':q.cell+1;
}
// Export directly from the original logs. Avoid cloning answers, hero data and
// options into a second full-sized table. CSV always includes all pages.
function* reportRows(r){
 const pairs=r.mode==='pairs',single=r.mode==='randomOne',race=canRace(r.mode);
 const relay=r.mode==='relay',personal=r.objective?.relayRule==='hp';
 const hp=r.finish==='hp',order=race||pairs||hp||relay||r.mode==='silk'||r.mode==='rush'?rankings(r):[],ranks=[];
 for(const row of order)ranks[row.i]=row.rank;
 const title=resultTitle(r),detail=resultDetail(r),date=new Date(r.date).toLocaleString('zh-CN');
 if(r.mode==='duo'||r.mode==='flags'){yield* journeyRows(r,date,title);return}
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
 const rule=r.mode==='silk'?(r.objective?.rush?'抢答计分':r.sides.length===1?'个人答题':r.objective?.kind==='awaken'?'换装觉醒':'独立答题 · 比总分'):pairs?(r.sides.length===1?'单人清空':'先消完获胜'):race||hp||relay||['solo','rush'].includes(r.mode)?reportRuleName(r):'';
 const header=['日期','题库',individualReport(r)?'姓名或学号':'队名','总分',pairs?'消除对数':'答对',pairs?'配对次数':'已答','最长连对',r.mode==='silk'?'连对特写次数':'大招次数','用时（秒）','玩法','结果',single?'答题进度':'判胜进度'];
 if(!single)header.push('名次','胜负规则');
 if(hp)header.push('初始血量','剩余血量','造成伤害','结束原因');
 if(relay)header.push('剩余人数','初始血量','剩余血量','结束原因');
 if(pairs)header.push('配错次数');
 if(r.objective?.batches)header.push('上场批次','本批用时（秒）','本批结束原因');
 if(r.objective?.rotation)header.push('轮换班级');
 if(r.mode==='silk')header.push('班级','席位');
 yield header;
 for(const [i,s] of r.sides.entries()){
  const count=attempts(s);
  const row=[date,r.name,s.name,s.score,s.hits,count,s.best,r.mode==='silk'?s.shows:Math.floor(s.hits/3),r.seconds,modeInfo(r.mode).name,title,s.inactive?'未作答':detail];
  if(!single)row.push(pairs&&r.sides.length===1?'':ranks[i]??'',rule);
  if(hp)row.push(r.objective.max,r.objective.left[i],r.objective.max-r.objective.left[1-i],r.reason);
  if(relay)row.push(r.objective?.leftAlive?.[i]??'',r.objective?.max??'',r.objective?.left?.[i]??'',r.reason);
  if(pairs)row.push(count-s.hits);
  if(r.objective?.batches){const batch=r.objective.batches[s.batch-1];row.push(s.batch,batch.seconds,batch.reason)}
  if(r.objective?.rotation)row.push(r.objective.rotation.label);
  if(r.mode==='silk')row.push(r.temporary?'临时席位':r.classLabel||'',(i+1)+'P');
  yield row;
 }
 yield [];
 const fields=['选手','题号','学科','题目','所选答案','正确答案','得分','解析','落子格'];
 if(hp)fields.push('出招','实际扣血');
 if(personal)fields.push('出战英雄','对方扣血','己方扣血');
 yield single?fields:[individualReport(r)?'参赛人':'队名',...fields];
 for(const side of r.sides){
  for(let n=0;n<side.log.length;n++){
   const q=side.log[n];if(q.missed)continue;
   const row=[q.player,n+1,q.tag,q.prompt,q.chosen||'跳过',q.answer,q.gain,q.note,moveCells(q)];
   if(hp)row.push(q.right?lifeMove(q):q.chosen?'答错':'跳过',q.damage||0);
   if(personal)row.push(q.heroName||'',q.right?q.damage:0,q.right?0:q.damage||0);
   yield single?row:[side.name,...row];
  }
 }
}
act.exportCSV=()=>{
 const r=lastReport;
 csv('对战成绩-'+safeName(r.name)+'-'+r.date,reportRows(r));
};
function chemReviewBar(r,refs,student){
 const byType=new Map();
 for(const {i,n} of refs){
  const q=r.sides[i].log[n];
  for(const code of q.chemErrors||[])if(Object.hasOwn(chemistry.reasons,code))byType.set(code,(byType.get(code)||0)+1);
 }
 return byType.size?' <div class="chemReview"><strong>化学专项重练</strong>'+[...byType].map(([k,n])=>btn('chemRetry',chemistry.reasons[k]+' · '+n,'sm',student+':'+k)).join('')+'</div>':'';
}
function practiceQuestions(list,r){
 const usable=list.filter(q=>q.kind!=='整题截图'||reportPicture(q,r));
 if(usable.length!==list.length)say('原题图已变更或暂时无法读取，已跳过 '+(list.length-usable.length)+' 道截图题。恢复原图后可重练。',5200);
 return usable;
}
act.chemRetry=v=>{
 const [who,code]=v.split(':'),student=+who,r=lastReport;
 if(!Object.hasOwn(chemistry.reasons,code))return;
 const list=practiceQuestions(reportIndex(r).wrong.filter(ref=>student<0||ref.i===student).map(({i,n})=>r.sides[i].log[n]).filter(q=>q.chemErrors?.includes(code)),r);
 if(!list.length)return;
 practice={list:shuffle(list),student,n:0,hits:0,chosen:-1,code};practiceCard();
};
act.retry=v=>{
 const r=lastReport,student=r.mode==='silk'&&v!==''&&Number.isInteger(+v)&&r.sides[+v]?+v:-1;
 const list=practiceQuestions(student<0?misses(r):r.sides[student].log.filter(q=>!q.missed&&!q.right),r);
 if(!list.length)return;
 practice={list:shuffle(list),student,n:0,hits:0,chosen:-1};practiceCard();
};
function exitPractice(){
 const student=practice?.student??-1;practice=null;
 if(student<0&&(screen==='result'||screen==='silkResult'))dismiss();else review(true,0,student);
}
function practiceCard(){
 const p=practice,q=p.list[p.n];if(!q){play('win');panel(icon('trophy')+'重练完成',`<div class="practiceDone"><h2>本次答对 ${p.hits} / ${p.list.length} 题</h2><p class="note">重练不影响原来的对局成绩。</p></div>`,btn('close','返回')+(p.code?btn('chemRetry','再练一遍','primary',p.student+':'+p.code):btn('retry','再练一遍','primary',p.student)),{size:'small',close:exitPractice});return}
 // Shuffle only the current card. The answer shown after a tap keeps the same order.
 if(p.chosen<0){
  p.options=q.chem||q.kind==='整题截图'||q.kind==='判断题'?[...q.options]:shuffledOptions(q.kind,q.answer,q.options);
  p.picks=[];p.tilePage=0;p.pad=null;p.i=0;p.stamp=p.n;p.codes=null;
 }
 const done=p.chosen>=0;
 panel(icon('bolt')+`${p.code?chemistry.reasons[p.code]+' · 专项重练':p.student>=0?esc(lastReport.sides[p.student].name)+' · 个人重练':soloPractice(lastReport)?'错题重练':'全班重练'}　${p.n+1} / ${p.list.length}`,`<div class="practice"><h2>${typeset(q.prompt)}</h2>${reportArt(q,lastReport)}${compound(q)?done?`<p>你的答案　${typeset(p.value)}</p>${q.chem?chemInput.feedback(q,p.codes):''}`:inputPanel({...q,options:p.options},p,true):`<div class="practiceGrid">${p.options.map((o,j)=>btn('choosePractice',`${q.kind==='整题截图'?'':`<kbd>${'ABCD'[j]}</kbd>`}${typeset(o)}`,'practiceOption '+(done?o===q.answer?'goodAnswer':p.chosen===j?'badAnswer':'':''),j,done?'disabled':'')).join('')}</div>`}<p>${done?q.chem?'':`正确答案　<b>${typeset(q.answer)}</b>`:p.student>=0||soloPractice(lastReport)?'选出正确答案':'全班一起选出正确答案'}</p>${done&&q.note?`<p class="note">${typeset(q.note)}</p>`:''}</div>`,btn('close','结束重练')+btn('nextPractice',p.n+1===p.list.length?'查看成绩':'下一题','primary','',done?'':'disabled'),{close:exitPractice,block:true});
}
act.practiceInput=v=>{
 const p=practice;if(!p||p.chosen!==-1)return;
 const [,key,stamp]=v.split(':'),q=p.list[p.n];
 if(+stamp!==p.n||!q||!compound(q))return;
 const value=pickInput({...q,options:p.options},p,key,modal);
 if(value==null)return;
 p.value=chosenText(value);p.chosen=0;
 if(q.chem)p.codes=chemistry.errors(q,value);
 if(isRight(q,value)){p.hits++;play('right')}else play('wrong');
 practiceCard();
};
act.choosePractice=v=>{const p=practice;if(!p||p.chosen!==-1)return;p.chosen=+v;const q=p.list[p.n];if(p.options[p.chosen]===q.answer){p.hits++;play('right')}else play('wrong');practiceCard()};
act.nextPractice=()=>{if(!practice||practice.chosen<0)return;practice.n++;practice.chosen=-1;practiceCard()};
