// Each game has one task for the class. The deck, gestures and teacher controls stay shared.
const modes=[
 {id:'solo',name:'单人对战',tag:'单人挑战',icon:'bolt',short:'选英雄，挑战星核守卫',rule:'一名同学独立选英雄，面对会自动作答的星核守卫。答对三题释放大招，双方答完或时间到时比总分，同分平局。'},
 {id:'classic',name:'经典对决',tag:'双人对战',icon:'flame',short:'独立答题，比得分或速度',rule:'两位同学或两支队伍各答一套题，独立翻页。可以比总分，也可以比谁先答完。'},
 {id:'random',name:'随机 PK',tag:'1–2 人',icon:'people',short:'按姓名或学号随机抽人',rule:'单人随机只抽一人，自己答题，战报可再抽一人。双人 PK 抽两人，独立答题，比总分或速度。两种抽法共用本轮上场进度。'},
 {id:'rush',name:'闪电抢答',tag:'双人抢答',icon:'bolt',short:'同一道题，先答对得分',rule:'两边同时看到同一道题，每方只有一次机会。先答对就拿下本题，答错只能等对方作答。'},
 {id:'tug',name:'团队争霸',tag:'团队 · 全班',icon:'flag',short:'车轮战、能量拔河或全班远征',rule:'进入后可自由切换「团队车轮战」「能量拔河」与「全班远征」。能量拔河为各答各的题，普通技能拉一格，大招拉两格，拉到己方终点即胜。'},
 {id:'multi',name:'多人 PK',tag:'3–12 人',icon:'people',short:'3 至 12 人同屏独立竞赛',rule:'同屏竞赛支持 3 至 12 人，每人独立答题，可比总分或比速度。'},
 {id:'grid',name:'娱乐模式',tag:'益智 · 棋盘',icon:'gem',short:'三子棋、五子棋与消消乐',rule:'进入后可自由切换「三子连线」「五子棋」与「知识消消乐」。三子连线与五子棋轮流答题落子，知识消消乐题目配答案先消完获胜。'},
 {id:'pairs',name:'知识消消乐',tag:'1–4 人',icon:'gem',short:'题目配答案，先消完获胜',rule:'先选人数和英雄。每人一块独立牌面，左边是题目，右边是打乱的答案。两边各点一张，顺序不限。点同一张取消，点同侧另一张改选。配对正确就消除，每消除三对放一次大招，配错可以重试。清空一屏自动发下一组，最先消完全部目标的选手立即获胜。时间到或老师提前结算时，先比消除数，再比谁配错得少，仍相同则并列。单人以清空全部为目标。'}
];
const singleDraw={id:'randomOne',name:'单人随机',icon:'people',rule:'按姓名或学号随机抽一人，也可点「指定一人」选择同学。可直接答题或先选英雄。每次默认 1 题，点「对局设置」可以修改。独立作答，只记录个人成绩。开答才算上场，本轮随机抽取不重复。'};
const expeditionMode={id:'boss',name:'全班远征',icon:'people',rule:'没导入班级时默认用 1 至 40 号，点「设置学号」可改范围、排除缺席学号。也可选择班级姓名抽签或老师口头点名。全班思考 8 秒后，自动翻开一张星牌，约 2 秒揭晓姓名或学号，优先抽未上场的同学。老师可提前点牌或直接指定学号、姓名。提交前可换人，提交后才算上场。答对攻击，连续答对 3 题释放大招，5 题召唤队友合击。答错时沧泷反击，连对中断。沧泷剩一半血量时变身，剩 10% 时答对即可发动终极合击。在本局题数内击败沧泷，全班一起获胜。'};
const relayMode={id:'relay',name:'团队车轮战',tag:'分班 · 分组',icon:'flame',short:'分组接力，残血守擂与连胜',rule:'支持全班分 2–8 组两两对决。双方人数按较小组对齐，未上场者下局优先。小组局每棒 3 血（答对扣 1 血，大招扣 2 血，胜者留场回 1 血）；超过 5 人的大班局自动切为 1 血极速接力。支持开启摇人求助与随机星穹宝箱。'};
const gomokuMode={id:'gomoku',name:'五子棋',tag:'9×9 棋盘',icon:'gem',short:'答对落子，五子连珠获胜',rule:'双方轮流答题，答对在 9×9 棋盘落 1 子，每答对 3 题放大招可连落 2 子。横、竖或斜向连成五子立即获胜，时间到比棋子数。'};
const chaosMode={id:'chaos',name:'觉醒乱斗',tag:'自选异能 · 可配置',icon:'bolt',short:'自由选技能，定时补给',rule:'双方独立选取技能，能干扰对手、保护自己或加分。老师可设置技能池、开局选卡与补给间隔。'};
const modeInfo=id=>id==='randomOne'?singleDraw:id==='boss'?expeditionMode:id==='relay'?relayMode:id==='gomoku'?gomokuMode:id==='chaos'?chaosMode:id==='raid'?{name:'合力挑战（旧版）'}:modes.find(m=>m.id===id)||modes[0];
let mode='classic',draftFirst=0;
const activeMode=()=>modeInfo(mode);
const usesSeats=(id=mode)=>id==='multi'||id==='pairs'||id==='randomOne';
const canRace=id=>['classic','random','multi'].includes(id);
const ruleName=first=>first?'先答完获胜':'比总分';
function individualReport(r){
 return !!r.individual||r.mode==='solo'||r.mode==='random'||usesSeats(r.mode);
}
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
 if(r.mode==='relay'){
  if(o.winner!=null&&o.winner>=0)return o.winner;
  if(Array.isArray(o.leftAlive)&&o.leftAlive[0]!==o.leftAlive[1])return o.leftAlive[0]>o.leftAlive[1]?0:1;
 }
 if((r.mode==='grid'||r.mode==='gomoku')&&o.line)return o.cells[o.line[0]];
 const points=(r.mode==='grid'||r.mode==='gomoku')?o.count:r.sides.map(x=>x.score);
 return points[0]===points[1]?-1:points[0]>points[1]?0:1;
}
