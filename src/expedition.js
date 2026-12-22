// Campaign scores are isolated from the roll history. The classic raid remains chapter 0.
const raidKey=c=>!c?'manual':c.byId?`numbers:${c.first}:${c.last}`:'class:'+c.id;
function raidRecord(c){
 const key=raidKey(c),saved=Array.isArray(S.raidStars)&&S.raidStars.find(r=>r?.key===key);
 const stars=raidChapters.map((_,i)=>i&&[1,2,3].includes(saved?.stars?.[i])?saved.stars[i]:0);
 const unlocked=i=>Number.isInteger(i)&&i>=0&&i<raidChapters.length&&(i<=1||stars[i-1]>0);
 return {key,stars,unlocked,chapter:unlocked(saved?.chapter)?saved.chapter:0};
}
function raidSave(c,chapter,score=0){
 const {key,stars,unlocked}=raidRecord(c);if(!unlocked(chapter))return;
 stars[chapter]=Math.max(stars[chapter],score);
 const rest=Array.isArray(S.raidStars)?S.raidStars.filter(v=>v?.key&&v.key!==key):[];
 S.raidStars=[{key,stars,chapter},...rest];
}
function raidRating(g){
 const p=g.sides[0];if(g.boss.left!==0||!p.log.length)return 0;
 return p.hits===p.log.length?3:p.hits*5>=p.log.length*4?2:1;
}
const raidStars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const raidSeconds=goal=>Math.max(25,goal*15);
function raidMap(){
 if(mode!=='boss'||screen!=='party')return;
 const c=bossClass(),{chapter,stars,unlocked}=raidRecord(c);
 const cards=raidChapters.slice(1).map((ch,k)=>{
  const i=k+1,open=unlocked(i);
  return `<button type="button" class="raidCard ${ch.hero}" data-do="raidSelect" data-v="${i}" aria-pressed="${i===chapter}" ${open?'':'disabled'}><small>第 ${i} 关</small><b>${ch.title}</b><strong>${open?raidStars(stars[i]):'通过上一关解锁'}</strong><span>${ch.rule}</span></button>`;
 }).join('');
 panel(icon('flag')+'远征地图 2.0',`<p class="note">${esc(c?.label||'老师点名')} · 已收集 ${stars.reduce((a,v)=>a+v,0)} / 15 星。通关得一星，正确率达 80% 得两星，全部答对得三星，跳题算未答对。保留每关最好成绩。</p><div class="raidMap">${cards}</div>`,btn('raidSelect','经典 · 沧泷','','0')+'<i class="fill"></i>'+btn('close','返回'),{size:'wide raidWindow'});
}
act.raidMap=raidMap;
act.raidSelect=v=>{
 if(mode!=='boss'||screen!=='party')return;
 const c=bossClass(),i=Number(v);if(!raidRecord(c).unlocked(i))return;
 raidSave(c,i);saveSelection();bossLobby();
};
act.raidNext=()=>{
 if(screen!=='result'||lastReport?.mode!=='boss'||!lastReport.objective?.stars)return;
 const i=lastReport.objective.chapter+1,c=bossClass();
 if(!raidRecord(c).unlocked(i))return;
 raidSave(c,i);saveSelection();home();
};
function raidSetup(c,goal){
 const {chapter}=raidRecord(c),ch=raidChapters[chapter];
 const r={chapter,enemy:ch.hero,name:starterById.get(ch.hero).name,charge:Math.min(3,goal),frozen:false,mirror:'',armor:new Set(),nextGroup:0};
 if(chapter===4&&c){
  const groups=c.byId?(presentNumberGroups(storedGroups(''),numberRange())||[]):
   (storedGroups(c.id)||[]).map(presentGroup).filter(g=>g.members.length);
  const index=new Map(c.people.map((n,i)=>[n,i]));
  r.groups=groups.map(g=>g.name);r.members=new Map();
  groups.forEach((group,i)=>group.members.forEach(name=>{if(index.has(name))r.members.set(index.get(name),i)}));
 }
 return r;
}
// Preserve the filled meter during the strike, then start the next charge on the next question.
function raidMeter(p,cap,progress,phase){
 return progress%cap||(progress&&phase==='wait'&&p.log[p.log.length-1]?.right?cap:0);
}
function raidHint(b,p,charged){
 const r=b.raid;
 if(!b.left)return '已击败';
 switch(r.chapter){
  case 1:return r.frozen?`技能冰封 · 再连对 ${2-p.chain} 题解冻`:'寒气逼近 · 答错冰封';
  case 2:return r.mirror==='hit'?'已识破 · 命中 +8':r.mirror?'真身现形':'半血后辨认真身';
  case 3:return '答对 +5 秒 · 答错 −5 秒';
  case 4:return r.groups?.length?`已破甲 ${r.armor.size} / ${r.groups.length} 组`:'每两次命中破甲 +5';
  case 5:return `全班蓄能 ${charged} / ${r.charge} · ${charged===r.charge?'合击发动':'满能合击'}`;
 }
}
// Favor the next group's uncalled members. If all remaining names are ungrouped,
// keep the original attendance pool so no child is excluded from a full cycle.
function raidDeal(b,avoid=-1){
 const r=b.raid,n=r?.groups?.length;
 if(!n)return bossDeal(b.roll,avoid);
 const pool=bossPool(b.roll,avoid);let nearest=n,choices=[];
 for(const k of pool){
  const group=r.members.get(k);if(group==null)continue;
  const delta=(group+n-r.nextGroup)%n;
  if(delta<nearest){nearest=delta;choices=[]}
  if(delta===nearest)choices.push(k);
 }
 return shuffle(choices.length?choices:pool).slice(0,3);
}
function raidGroup(b,pick=b.pick){return b.raid?.groups?.[b.raid.members.get(pick)]||''}
function raidStrike(b,p,right){
 const hit=bossStrike(b,p.chain,right),r=b.raid;
 if(!r?.chapter)return hit;
 hit.chapter=r.chapter;
 if(!right)return hit;
 let bonus=0;
 if(r.chapter===1&&r.frozen&&p.chain<2&&b.left>b.max*.1){
  hit.damage=Math.min(6,b.left);hit.action=hit.damage===b.left?'finish':'normal';hit.effect='冰封';
 }
 if(r.chapter===1&&r.frozen&&p.chain===1)hit.effect='破冰';
 if(r.chapter===2&&r.mirror==='hit'){bonus=8;hit.effect='识破幻影'}
 if(r.chapter===4){
  const id=r.members?.get(b.pick);
  if(r.groups?.length?id!=null&&!r.armor.has(id):(p.hits+1)%2===0){bonus=5;hit.effect='破甲'}
 }
 if(r.chapter===5&&(p.hits+1)%r.charge===0){bonus=10;hit.action='assist';hit.effect='满能合击'}
 hit.damage=hit.gain=Math.min(b.left,hit.damage+bonus);
 if(hit.damage===b.left)hit.action='finish';
 hit.ultimate=hit.action!=='normal';return hit;
}
// One reversible delta per question, including the exact remaining time before its bonus.
function raidMove(g){
 const b=g.boss,r=b.raid,roll=b.roll;
 return {used:roll.used,length:roll.used.length,away:roll.away,last:roll.last,frozen:r.frozen,mirror:r.mirror,nextGroup:r.nextGroup,remaining:g.limit-g.elapsed};
}
function raidCommit(g,q,old){
 const b=g.boss,r=b.raid;
 if(r.chapter===1)r.frozen=!q.right||r.frozen&&g.sides[0].chain<2;
 if(r.chapter===2&&q.right&&r.mirror==='hit')r.mirror='spent';
 if(r.chapter===3)g.limit+=q.right?5000:-5000;
 if(r.chapter===4){
  const id=r.members?.get(b.pick);
  if(id!=null){
   r.nextGroup=(id+1)%r.groups.length;
   if(q.right&&!r.armor.has(id)){old.broken=id;r.armor.add(id)}
  }
 }
}
function raidMirror(g){
 const b=g.boss,r=b.raid;
 if(r.chapter!==2||r.mirror||!b.enraged||g.goal<2||g.state!=='play')return;
 const symbols=['月牙','星芒','太阳'],target=Math.floor(Math.random()*3);
 const cards=shuffle([0,1,2]).map((i,n)=>btn('raidMirror',bossCardArt(i)+'分身 '+(n+1),'mirrorChoice',i,`aria-label="${symbols[i]}印记"`)).join('');
 pauseForPanel(()=>{
  panel(icon('spark')+'幻影分身',`<div class="mirrorGame"><p>找出刻有 <b>${symbols[target]}</b> 印记的真身，下一击伤害 +8</p><div>${cards}</div></div>`,btn('close','跳过辨认'),{close:()=>act.raidMirror('-1'),block:true});
  $('.mirrorGame').target=target;
 });
}
act.raidMirror=v=>{
 const g=game,box=$('.mirrorGame');if(!box||g?.state!=='paused'||g.boss?.raid?.chapter!==2)return;
 const right=+v===box.target;g.boss.raid.mirror=right?'hit':'miss';
 bossHud(g);act.resume();say(right?'识破真身！下一击伤害 +8':'幻影消散，继续答题');
};
