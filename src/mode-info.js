// Each game has one task for the class. The deck, gestures and teacher controls stay shared.
const modes=[
 {id:'solo',name:'单人对战',tag:'单人挑战',icon:'bolt',short:'选英雄，挑战星核守卫',rule:'一名同学独立选英雄，面对会自动作答的星核守卫。答对三题释放大招，双方答完或时间到时比总分，同分平局。'},
 {id:'classic',name:'经典对决',tag:'双人对战',icon:'flame',short:'独立答题，比得分或速度',rule:'两队各答一套题，独立翻页。可以比总分，也可以比谁先答完。'},
 {id:'random',name:'随机 PK',tag:'1–2 人',icon:'people',short:'按姓名或学号随机抽人',rule:'单人随机只抽一人，自己答题，战报可再抽一人。双人 PK 抽两人，独立答题，比总分或速度。两种抽法共用本轮上场进度。'},
 {id:'rush',name:'闪电抢答',tag:'双人抢答',icon:'bolt',short:'同一道题，先答对得分',rule:'两边同时看到同一道题，每队只有一次机会。先答对就拿下本题，答错只能等对方作答。'},
 {id:'tug',name:'能量拔河',tag:'双队对抗',icon:'flag',short:'答对拉一格，大招拉两格',rule:'各答各的题，普通技能拉一格，大招拉两格。拉到己方终点即胜，未到终点看旗帜偏向哪边。'},
 {id:'multi',name:'多人 PK',tag:'多人 · 全班',icon:'people',short:'同屏竞赛或全班打 BOSS',rule:'同屏竞赛支持 3 至 12 人，每人独立答题，可比总分或比速度。切换到「全班远征」可全班合作，每题先独立思考 8 秒，再抽一位同学作答。'},
 {id:'grid',name:'星阵连线',tag:'双人轮流',icon:'gem',short:'答对落子，三格连线获胜',rule:'轮流作答，答对就在空格落一子，答错换对方。横、竖或斜向连成三格立即获胜，否则比棋子数。'},
 {id:'pairs',name:'知识消消乐',tag:'1–4 人',icon:'gem',short:'题目配答案，先消完获胜',rule:'先选人数和英雄。每人一块独立牌面，左边是题目，右边是打乱的答案。两边各点一张，顺序不限。点同一张取消，点同侧另一张改选。配对正确就消除，每消除三对放一次大招，配错可以重试。清空一屏自动发下一组，最先消完全部目标的选手立即获胜。时间到或老师提前结算时，先比消除数，再比谁配错得少，仍相同则并列。单人以清空全部为目标。'}
];
const singleDraw={id:'randomOne',name:'单人随机',icon:'people',rule:'按姓名或学号随机抽一人，也可点「指定一人」选择同学。可直接答题或先选英雄。每次默认 1 题，点「对局设置」可以修改。独立作答，只记录个人成绩。开答才算上场，本轮随机抽取不重复。'};
const expeditionMode={id:'boss',name:'全班远征',icon:'people',rule:'没导入班级时默认用 1 至 40 号，点「设置学号」可改范围、排除缺席学号。也可选择班级姓名抽签或老师口头点名。全班思考 8 秒后，学号或姓名滚动约 2 秒，优先抽未上场的同学。老师可提前抽签或直接指定学号、姓名。提交前可换人，提交后才算上场。答对攻击，连续答对 3 题释放大招，5 题召唤队友合击。答错时沧泷反击，连对中断。沧泷剩一半血量时变身，剩 10% 时答对即可发动终极合击。在本局题数内击败沧泷，全班一起获胜。'};
const modeInfo=id=>id==='randomOne'?singleDraw:id==='boss'?expeditionMode:id==='raid'?{name:'合力挑战（旧版）'}:modes.find(m=>m.id===id)||modes[0];
let mode='classic',draftFirst=0;
const activeMode=()=>modeInfo(mode);
const usesSeats=(id=mode)=>id==='multi'||id==='pairs'||id==='randomOne';
const canRace=id=>['classic','random','multi'].includes(id);
const ruleName=first=>first?'先答完获胜':'比总分';
function attempts(p){
 // Old reports did not store the number of questions lost to a faster opponent.
 if(Number.isInteger(p.unclaimed))return p.log.length-p.unclaimed;
 let n=0;for(const q of p.log)if(!q.missed)n++;return n;
}
function rankings(r){
 const pairs=r.mode==='pairs',race=r.finish==='first';
 const rows=r.sides.map((s,i)=>{
  const count=attempts(s);
  return {i,done:pairs?s.hits:count,errors:count-s.hits,score:s.score,first:race&&r.first===i};
 });
 const compare=(a,b)=>pairs?(b.done-a.done||a.errors-b.errors):(race&&(Number(b.first)-Number(a.first)||b.done-a.done))||b.score-a.score;
 rows.sort(compare);rows.forEach((x,j)=>{x.rank=j&&compare(x,rows[j-1])===0?rows[j-1].rank:j+1});return rows;
}
function smallRanking(r){return `<div class="shortRanks">${rankings(r).map(t=>`<span class="c${t.i}"><strong>${t.rank}</strong> ${esc(r.sides[t.i].name)} · ${t.done} ${r.mode==='pairs'?'对':'题'} · ${t.score} 分</span>`).join('')}</div>`}
function outcome(r){
 const o=r.objective||{};
 if(r.mode==='randomOne')return r.sides[0].hits===r.goal?'all':'none';
 if(r.mode==='pairs'&&r.sides.length===1)return r.first===0?'all':'none';
 if(r.finish==='first'||usesSeats(r.mode)){
  const ranks=rankings(r);return ranks[1].rank===1?-1:ranks[0].i;
 }
 if(r.mode==='raid'||r.mode==='boss')return o.left===0?'all':'none';
 if(r.mode==='grid'&&o.line)return o.cells[o.line[0]];
 const points=r.mode==='grid'?o.count:r.sides.map(x=>x.score);
 return points[0]===points[1]?-1:points[0]>points[1]?0:1;
}
