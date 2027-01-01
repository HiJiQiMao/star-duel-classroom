// Each game has one task for the class. The deck, gestures and teacher controls stay shared.
const modes=[
 {id:'solo',name:'单人对战',tag:'单人挑战',icon:'bolt',short:'选英雄，挑战星核守卫',rule:'选择英雄，挑战自动答题的星核守卫。双方的扣血规则完全相同，也可以在对局设置改为比总分。'},
 {id:'classic',name:'经典对决',tag:'双人对战',icon:'flame',short:'独立答题，连对加伤',rule:'两位同学或两支队伍各答一套题，独立翻页。默认比血量，也可以选「比总分」或「满分即胜」。'},
 {id:'random',name:'随机 PK',tag:'1–2 人',icon:'people',short:'按姓名或学号随机抽人',rule:'单人随机只抽一人，自己答题，战报可再抽一人。双人 PK 抽两人，独立作答，沿用经典对决的胜负规则。两种抽法共用本轮上场进度。'},
 {id:'rush',name:'闪电抢答',tag:'双人抢答',icon:'bolt',short:'同一道题，先答对出招',rule:'双方同时看到同一道题，每方只有一次机会。先答对就拿下本题。先答错，另一方还能答。没抢到不扣自己的连对次数。可单独改为比总分。'},
 {id:'tug',name:'团队争霸',tag:'团队 · 全班',icon:'flag',short:'车轮战、能量拔河或全班远征',rule:'进入后可自由切换「团队车轮战」「能量拔河」与「全班远征」。能量拔河为各答各的题，普通技能拉一格，大招拉两格，拉到己方终点即胜。'},
 {id:'multi',name:'多人 PK',tag:'3–12 人',icon:'people',short:'3–4 人并排站，独立答题',rule:'同屏支持 3 至 12 人。3、4 位同学从左到右各用一列。白板较高时，点对局设置或暂停，选择「低位」。5 人起可分批上场，每批最多 3 或 4 人，统一比总分，同分并列。整班参加时，点「名单选人 → 全班轮换」，按名单或随机排批，最多 200 人。同屏可开启「满分即胜」。'},
 {id:'grid',name:'娱乐模式',tag:'益智 · 棋盘',icon:'gem',short:'棋类、消消乐与击鼓传花',rule:'进入后可自由切换「三子连线」「五子棋」「知识消消乐」与「击鼓传花」。三子连线与五子棋轮流答题落子，知识消消乐题目配答案先消完获胜。'},
 {id:'pairs',name:'知识消消乐',tag:'1–4 人',icon:'gem',short:'题目配答案，先消完获胜',rule:'先选人数和英雄。三、四人并排站，白板较高可切到「低位」。长题点「展开阅读」可在自己这列切换题目和答案。每人一块独立牌面，左边是题目，右边是打乱的答案。两边各点一张，顺序不限。点同一张取消，点同侧另一张改选。配对正确就消除，每消除三对放一次大招，配错可以重试。清空一屏自动发下一组，最先消完全部目标的选手立即获胜。时间到或老师提前结算时，先比消除数，再比谁配错得少，仍相同则并列。多人局无人消除时不排名。单人以清空全部为目标。'}
];
// The classroom editor only needs this address, not the fitting room or its art.
const lockerKey=id=>storeKey+'.silk.class.'+encodeURIComponent(id);
const silkKinds={
 solo:{title:'个人答题',count:1,note:'点名挑战，收集战利品'},
 awaken:{title:'换装觉醒',count:2,note:'开局抽卡，各答各的'},
 duel:{title:'双人 PK',count:2,note:'各答各的，不用等'},
 rush:{title:'闪电抢答',count:2,note:'同一道题，先答对得分'},
 trio:{title:'三人 PK',count:3,note:'三人并排，独立答题'},
 quartet:{title:'四人 PK',count:4,note:'四人并排，独立答题'},
};
const silkMode={id:'silk',name:'星穹衣橱',tag:'1–4 人换装',icon:'spark',short:'答对换装，起飞或走秀',rule:'「多人 PK」选 2、3 或 4 人，各答各的。个人答题可点名或随机抽人，换装觉醒开局每人抽一张技能卡。闪电抢答比谁先答对。每答对一题得 10 分，自动穿上新单品，连对三题会起飞或走秀。全部答完或整局时间到自动结算，同分并列。用名单或通用学号选人可保留个人衣橱。想自由试穿，请到封面「体验馆 → 试衣间」。'};
const duoMode={id:'duo',name:'双星同行',tag:'双人合作',icon:'spark',short:'两人各答一题，合击点亮星图',rule:'两位同学并肩闯关，各用一侧独立答题。两人都提交后一起揭晓，同一轮都答对就能合击。团队共享进度，不分输赢。'};
const flagsMode={id:'flags',name:'星海夺旗',tag:'全班分组',icon:'flag',short:'各组同时作答，亮出答案夺旗',rule:'全班共用一道题。各组先讨论并写下答案，再同时举牌。老师揭晓后点选答对的小组，确认本轮结果。支持九组及以上。'};
const singleDraw={id:'randomOne',name:'单人随机',icon:'people',rule:'按姓名或学号随机抽一人，也可点「指定一人」选择同学。可直接答题或先选英雄。每次默认 1 题，点「对局设置」可以修改。独立作答，只记录个人成绩。开答才算上场，本轮随机抽取不重复。'};
const raidChapters=[
 {hero:'nova17',title:'水巷龙灵',rule:'连对 3 题放大招，5 题合击。'},
 {hero:'nova08',title:'冰霜巨兽',rule:'答错冻结技能，冰封时伤害降为 6。连对两题破冰。'},
 {hero:'nova23',title:'幻影魔王',rule:'半血时辨认真身。选对印记，下一次命中额外造成 8 点伤害。'},
 {hero:'nova19',title:'时间领主',rule:'全班共用倒计时，答对加 5 秒，答错减 5 秒。'},
 {hero:'nova04',title:'机械巨龙',rule:'各组轮流破甲，每组首次答对伤害 +5。未分组时每两次命中破甲。'},
 {hero:'nova17',title:'终局 · 苍龙觉醒',rule:'全班共同蓄能，答错不清空。蓄满自动发动合击，额外造成 10 点伤害。'}
];
const expeditionMode={id:'boss',name:'全班远征',icon:'people',rule:'「远征地图 2.0」含五关，通关解锁下一关，分班记星。可随时回到经典沧泷。没导入班级时默认用 1 至 40 号，点「设置学号」可改范围、排除缺席学号。也可选择班级姓名抽签或老师口头点名。全班思考 8 秒后，自动翻开一张星牌，约 2 秒揭晓姓名或学号，优先抽未上场的同学。老师可提前点牌或直接指定学号、姓名。提交前可换人，提交后才算上场。答对攻击，连续答对 3 题释放大招，5 题召唤队友合击。答错时首领反击，连对中断。沧泷剩一半血量时变身，剩 10% 时答对即可发动终极合击。在本局题数内击败沧泷，全班一起获胜。'};
const relayMode={id:'relay',name:'团队车轮战',tag:'分班 · 分组',icon:'flame',short:'个人选将，接棒守擂',rule:'两队按较小队人数对齐，未上场者下局优先。点队员名字分别选英雄，锁定阵容后开战。每人 3 血，答对扣对手 1 血，大招或背水一战扣 2 血，答错自扣 1 血。击倒对手留场回 1 血，出局后下一位带自己的英雄接棒。每队超过 5 人时每人 1 血，三连胜有候补就轮休。每队共用题数，清空对方全队血量即胜。双方答完、到时或提前结算，比场上和候补的总血量，同血平局。「原玩法」共用英雄，先比剩余人数，再比得分。'};
const gomokuMode={id:'gomoku',name:'五子棋',tag:'9×9 棋盘',icon:'gem',short:'答对落子，五子连珠获胜',rule:'双方轮流答题，答对在 9×9 棋盘落 1 子，每答对 3 题放大招可连落 2 子。横、竖或斜向连成五子立即获胜，时间到比棋子数。'};
const chaosMode={id:'chaos',name:'觉醒乱斗',tag:'自选异能 · 可配置',icon:'bolt',short:'自由选技能，定时补给',rule:'双方独立选取技能，能干扰对手、保护自己或加分。老师可设置技能池、开局选卡与补给间隔。至少有一方答对过题，才按含技能加成的总分判胜。'};
const bombMode={id:'bomb',name:'击鼓传花',icon:'drum',rule:'可按姓名、学号或小组传花。拿到花的人答题，答对就把花传给下一位，答错继续答，错题排到最后。鼓停前全班答对指定题数就过关。反馈和选人时停表，最后 10 秒鼓点加快。鼓停时老师可揭晓趣味惩罚或跳过。本局不计入总榜。'};
const modeInfo=id=>id==='silk'?silkMode:id==='duo'?duoMode:id==='flags'?flagsMode:id==='bomb'?bombMode:id==='randomOne'?singleDraw:id==='boss'?expeditionMode:id==='relay'?relayMode:id==='gomoku'?gomokuMode:id==='chaos'?chaosMode:id==='raid'?{name:'合力挑战（旧版）'}:modes.find(m=>m.id===id)||modes[0];
let mode='classic',draftFirst=0;
const activeMode=()=>modeInfo(mode);
const usesSeats=(id=mode)=>id==='multi'||id==='pairs'||id==='randomOne';
const canRace=id=>['classic','random','multi'].includes(id);
const ruleName=perfect=>perfect?'满分即胜':'比总分';
const scoreHint=perfect=>perfect?'先拿满分立即获胜，否则比总分':'全员答完或时间到，比总分';
// Older races ranked submission count ahead of points. Keep their saved results intact.
const reportRuleName=r=>r.mode==='relay'?(r.objective?.relayRule==='hp'?'全队剩余血量':'先比剩余人数，再比得分'):r.finish==='hp'?'血量对战':r.finish==='first'?'先答完获胜':r.perfectWin?'比总分 · 满分即胜':'比总分';
// Keep the decision in the report, including after a teacher switches rules.
function relayWinner(r){
 const o=r.objective||{};
 if(o.winner!=null&&o.winner>=0)return o.winner;
 if(o.relayRule==='hp')return o.left[0]===o.left[1]?-1:o.left[0]>o.left[1]?0:1;
 if(o.leftAlive&&o.leftAlive[0]!==o.leftAlive[1])return o.leftAlive[0]>o.leftAlive[1]?0:1;
 const [a,b]=r.sides;
 return a.score===b.score?-1:a.score>b.score?0:1;
}
// Decide once at settlement. Older saved matches keep the rules they used.
function unrankedReason(r){
 const o=r.objective||{};
 if(r.mode==='pairs')return r.sides.length>1&&!r.sides.some(s=>s.hits>0)?'本局无人消除':'';
 if(r.mode==='grid'||r.mode==='gomoku')return o.count?.some(n=>n>0)?'':'本局无人落子';
 if(r.mode==='chaos')return r.sides.some(s=>s.hits>0)?'':'本局无人答对';
 if(r.mode==='relay'){
  if(o.relayRule==='hp')return relayWinner(r)>=0||r.sides.some(participated)?'':'本局无人作答';
  // Knockouts and remaining runners can decide a relay even at zero points.
  if((o.winner!=null&&o.winner>=0)||o.leftAlive?.[0]!==o.leftAlive?.[1])return '';
 }else if(!canRace(r.mode)&&!['rush','tug','solo','silk'].includes(r.mode))return '';
 return r.sides.some(s=>s.score>0)?'':'本局无人得分';
}
function participated(s){
 return s.hits>0||s.log?.some(q=>!q.missed&&q.chosen!=='')||(!s.log?.length&&s.score>0);
}
function prepareStandings(r){
 const reason=unrankedReason(r);
 if(reason)r.unranked=reason;
 // Early settlement can leave the other player without even one attempt.
 if(r.finish==='hp'||['silk','rush','tug','chaos','grid','gomoku'].includes(r.mode)||canRace(r.mode)||(r.mode==='pairs'&&r.sides.length>1)){
  for(const s of r.sides)if(!participated(s))s.inactive=true;
 }
}
const noScore=r=>!!r.unranked||((r.finish==='hp'||r.perfectWin!=null&&canRace(r.mode))&&!r.sides.some(s=>s.score>0));
function individualReport(r){
 return !!r.individual||r.mode==='solo'||r.mode==='random'||usesSeats(r.mode);
}
function attempts(p){
 // Old reports did not store the number of questions lost to a faster opponent.
 if(Number.isInteger(p.unclaimed))return p.log.length-p.unclaimed;
 let n=0;for(const q of p.log)if(!q.missed)n++;return n;
}
function rankings(r){
 const pairs=r.mode==='pairs',legacyRace=r.finish==='first';
 const relay=r.mode==='relay'?relayWinner(r):null;
 const rows=r.sides.map((s,i)=>{
  const count=attempts(s);
  return {i,done:pairs?s.hits:count,errors:count-s.hits,score:s.score,first:legacyRace&&r.first===i};
 });
 function compare(a,b){
  if(relay!==null)return Number(b.i===relay)-Number(a.i===relay);
  if(r.sides[a.i].inactive||r.sides[b.i].inactive)return Number(!!r.sides[a.i].inactive)-Number(!!r.sides[b.i].inactive);
  if(r.finish==='hp')return r.objective.left[b.i]-r.objective.left[a.i];
  if(pairs)return b.done-a.done||a.errors-b.errors;
  if(legacyRace)return Number(b.first)-Number(a.first)||b.done-a.done||b.score-a.score;
  return b.score-a.score;
 }
 const unranked=noScore(r);
 if(!unranked)rows.sort(compare);
 rows.forEach((x,j)=>{
  if(unranked||r.sides[x.i].inactive)x.rank=null;
  else x.rank=j&&compare(x,rows[j-1])===0?rows[j-1].rank:j+1;
 });
 return rows;
}
function smallRanking(r){return `<div class="shortRanks">${rankings(r).map(t=>`<span class="c${t.i%12}"><strong>${t.rank??'–'}</strong> ${esc(r.sides[t.i].name)} · ${r.sides[t.i].inactive?'未作答':t.done+(r.mode==='pairs'?' 对':' 题')+' · '+t.score+' 分'}</span>`).join('')}</div>`}
function outcome(r){
 if(noScore(r))return -1;
 const o=r.objective||{};
 if(r.finish==='hp')return o.left[0]===o.left[1]?-1:o.left[0]>o.left[1]?0:1;
 if(r.mode==='duo')return o.won?'all':'none';
 if(r.mode==='flags')return -1; // The class is one reporting side. Team places belong to objective.order.
 if(r.mode==='bomb')return o.defused?'all':'none';
 if(r.mode==='randomOne'||r.mode==='silk'&&r.sides.length===1)return r.sides[0].hits===r.goal?'all':'none';
 if(r.mode==='pairs'&&r.sides.length===1)return r.first===0?'all':'none';
 if(r.mode==='silk'||r.finish==='first'||usesSeats(r.mode)){
  const ranks=rankings(r);return ranks[0].rank===ranks[1].rank?-1:ranks[0].i;
 }
 if(r.mode==='raid'||r.mode==='boss')return o.left===0?'all':'none';
 if(r.mode==='relay')return relayWinner(r);
 if((r.mode==='grid'||r.mode==='gomoku')&&o.line)return o.cells[o.line[0]];
 const points=(r.mode==='grid'||r.mode==='gomoku')?o.count:r.sides.map(x=>x.score);
 return points[0]===points[1]?-1:points[0]>points[1]?0:1;
}
// Keep the wardrobe's settings out of classic, team and voyage rule objects.
// Only this allowlist can travel in a classroom export. Never include players.
function silkPreferences(source){
 const r=source&&typeof source==='object'?source:{};
 const integer=(v,min,max,otherwise)=>Number.isInteger(v)&&v>=min&&v<=max?v:otherwise;
 return {kind:typeof r.kind==='string'&&Object.hasOwn(silkKinds,r.kind)?r.kind:'duel',
  goal:integer(r.goal,1,50,5),timer:integer(r.timer,0,3600,90),
  reward:['auto','winner','everyone'].includes(r.reward)?r.reward:'auto',diy:integer(r.diy,10,60,30),
  slow:r.slow===true,low:r.low===true,order:r.order===true};
}
