// A single clock drives the lesson, with a per-seat ready time. The rendering
// layer only listens for transitions and never advances a round on its own.
const prizeModes={auto:'自动换装',winner:'胜者搭配',everyone:'答对都能搭配'};
const taskCount=(d,r)=>Math.min((S.rules?.chemScope?chemistry.filtered(d,S.rules):d).list.length,r.goal);
function quantity(d,r=desk.rules){return (r.kind==='rush'?'共 ':'每人 ')+taskCount(d,r)+' 题'}
function timerLabel(n){return n?n+' 秒':'不限时'}
// When a class of 23 plays in fours the last group needs one repeat. A
// per-person count carries that extra turn into the next draw. Clearing a
// round-wide set would give the repeated pupil another chance too early.
function drawRoster(present,n,turns,prior=[],keep=[]){
 const candidates=shuffle(present.filter(name=>!keep.includes(name)));
 const recent=new Set(prior);
 candidates.sort((a,b)=>((turns?.get(a)||0)-(turns?.get(b)||0))||Number(recent.has(a))-Number(recent.has(b)));
 return keep.concat(candidates.slice(0,Math.max(0,n-keep.length)));
}
function markRoster(turns,names){
 for(const name of names)turns.set(name,(turns.get(name)||0)+1);
}
function drawSilk(d,r,offset=0){
 if(S.rules?.chemScope)d=chemistry.filtered(d,S.rules);
 const n=silkKinds[r.kind].count,goal=taskCount(d,r),rush=r.kind==='rush';
 if(!goal)return [];
 const max=rush?goal:n*goal;
 if(!r.order&&d.list.length>=max)return drawQuestions(d,goal,rush?'rush':'multi',n);
 // Small teacher sets are still playable with four seats. Re-use a question
 // across players only, rotating the start so adjacent desks get different ones.
 const bag=r.order?idxList(d.list.length):shuffle(idxList(d.list.length));
 const stride=rush?0:Math.min(goal,Math.max(1,Math.floor(bag.length/n)));
 const tagged=new Map(groupRows(d).map(group=>[group.tag,group.list]));
 const hands=idxList(rush?1:n).map(i=>idxList(goal).map(j=>{
  const row=bag[(offset+i*stride+j)%bag.length],tag=d.subjects?.[row]||d.tag||'自选';
  return bankQuestion(d,d.list[row],tag,tagged.get(tag)||d.list);
 }));
 if(rush)hands.push(hands[0].map(q=>({...q,options:[...q.options]})));
 return hands.some(h=>h.some(q=>q.chem))?chemistry.arrange(hands,d,S.rules,rush):hands;
}
// One backdrop per screen, even with four different tastes. Mixed groups get
// a shared open sky and each player keeps their own runway and combo effect.
function stageScenes(kind,players){
 const flight=players.some(p=>p.wish==='flight'),garden=players.some(p=>p.wish==='garden');
 const play=flight?10:garden?8:kind==='rush'?6:kind==='quartet'?7:kind==='trio'?6:kind==='solo'?2:1;
 return {play,diy:flight?0:2,result:flight?(garden?1:7):garden?6:8};
}
function makeMatch(bank,rules,players,hands,now){
 const r=silkPreferences(rules),rush=r.kind==='rush';
 const sides=players.map((seat,i)=>({
  ...seat,i,look:{...seat.base},prizes:[],questions:hands[i],index:0,phase:'answer',ready:Infinity,
  log:[],score:0,hits:0,best:0,combo:0,shows:0,picks:[],stamp:1,tilePage:0,locked:false,
 }));
 return {id:uid(),bank,r,rush,sides,scenes:stageScenes(r.kind,players),goal:hands[0].length,phase:'play',paused:false,
  elapsed:0,since:now,limit:r.timer?r.timer*1000:Infinity,timer:0,reason:'答题结束'};
}
function currentTime(g,now){return g.paused?g.elapsed:g.elapsed+Math.max(0,now-g.since)}
function holdClock(g,now){g.elapsed=currentTime(g,now);g.paused=true;clearTimeout(g.timer);g.timer=0}
function restartClock(g,now){g.since=now;g.paused=false}
function answered(p,value){
 const q=p.questions[p.index],right=isRight(q,value),gain=right?10:0;
 let card=null,extra=null,show=false;
 if(right){
  p.score+=gain;p.hits++;p.combo++;p.best=Math.max(p.best,p.combo);
  show=p.combo%3===0;if(show)p.shows++;
  const wish=p.wish;
  if(['garden','flight'].includes(p.power))p.wish=p.power;
  card=earnCard(p);p.wish=wish;
  if(p.power==='gift')extra=earnCard(p);
  if(['gift','garden','flight'].includes(p.power))p.power=null;
 }else if(p.power==='star'&&p.combo>0)p.power=null;
 else p.combo=0;
 p.log.push({...q,...(q.chem?chemistry.record(q,value):{}),right,chosen:chosenText(value),gain,player:p.name});
 p.feedback={right,card,extra,show};p.locked=true;return right;
}
function feedbackDuration(g,right){return right?1050:g.r.slow?4700:1400}
function acceptChoice(g,i,stamp,value,time){
 const p=g.sides[i];
 if(g.paused||g.phase!=='play'||time>=g.limit||!p||p.phase!=='answer'||p.locked||p.stamp!==stamp)return false;
 const right=answered(p,value);
 if(!g.rush){p.phase='feedback';p.ready=time+feedbackDuration(g,right);return true}
 const rival=g.sides[1-i];
 if(!right&&!rival.locked){p.phase='waiting';return true}
 // Both see the explanation at the same instant. A successful second
 // attempt must not cut short the first student's review time.
 const until=time+feedbackDuration(g,right&&!rival.locked);
 if(!rival.locked){
  // A faster correct answer removes the other side's chance. No wrong
  // answer, award, or attempt is fabricated for that child.
  rival.feedback={missed:true};rival.log.push({missed:true});rival.locked=true;
 }
 for(const s of g.sides){s.phase='feedback';s.ready=until}
 return true;
}
function advanceSeats(g,time){
 const changed=[];
 if(g.paused||g.phase!=='play')return changed;
 for(const p of g.sides){
  if(p.phase!=='feedback'||time<p.ready)continue;
  p.index++;p.stamp++;p.ready=Infinity;p.locked=false;p.feedback=null;
  p.picks=[];p.pad=null;p.tilePage=0;p.excluded=null;p.seal=null;
  p.phase=p.index>=g.goal?'done':'answer';changed.push(p);
 }
 return changed;
}
function buildReport(g,reason,elapsed){
 const r={deckId:g.bank.id,id:g.id,mode:'silk',individual:true,temporary:!g.sides[0].classId,
  objective:{rush:g.rush,kind:g.r.kind},date:Date.now(),name:g.bank.name,goal:g.goal,reason,seconds:Math.round(elapsed/100)/10,
  sides:g.sides.map(p=>({name:p.name,classId:p.classId,hero:PEOPLE[p.look.person].name,
   score:p.score,hits:p.hits,best:p.best,shows:p.shows,log:p.log}))};
 prepareStandings(r);return r;
}
function prepareLooks(g,r){
 const top=new Set(rankings(r).filter(t=>t.rank===1).map(t=>t.i));
 const participants=[];
 for(const p of g.sides){
  p.winner=top.has(p.i);
  p.diy=p.prizes.length>0&&(g.r.reward==='everyone'||g.r.reward==='winner'&&p.winner);
  p.confirmed=!p.diy;
  p.choices=new Map();
  tuneChoices(p);
  if(p.diy)participants.push(p.i);
 }
 return participants;
}
function tuneChoices(p){
 // Map order is the wear order. Rebuilding it in draw order would put a
 // later-drawn suit over a newly chosen skirt on the next unrelated tap.
 for(const [k,c] of p.choices)if(!isWorn(p.look,k,c.id))p.choices.delete(k);
 for(const c of p.prizes)if(!p.choices.has(c.k)&&isWorn(p.look,c.k,c.id))p.choices.set(c.k,c);
 // An outfit that just lost its last active part must relinquish its side
 // effects (e.g. a suit hiding the student's own hair) on this tap.
 if(p.diy)p.look=combineLook(p);
}
function combineLook(p){
 let look={...p.base};
 for(const c of p.choices.values())look=putOn(look,c.k,c.id);
 return look;
}
function prizeChoice(p,card){
 if(!p.diy||p.confirmed||!card||!p.prizes.includes(card))return '';
 const old=p.choices.get(card.k),previous=[...p.choices.values()];
 if(card.k==='footwear'&&!p.look.skirt){
  const skirt=p.prizes.find(x=>x.k==='skirt');
  if(!skirt&&!p.base.skirt)return {full:'先选一条裙装，再搭配鞋子',brief:'先选裙装',tiny:'选裙'};
  p.choices.delete('suit');for(const k of schoolTabs)p.choices.delete(k);
  if(skirt)p.choices.set(skirt.k,skirt);
 }
 // The most recent tap wins a layer conflict. Rebuild from the initial
 // outfit so that taking a card off really recovers the original piece.
 p.choices.delete(card.k);
 if(old!==card)p.choices.set(card.k,card);
 p.look=combineLook(p);tuneChoices(p);
 if(old===card)return {full:'已取下 '+card.name,brief:'已取下',tiny:'取下'};
 const replaced=previous.find(c=>!p.choices.has(c.k)||p.choices.get(c.k)!==c);
 return replaced?{full:'已替换 '+replaced.name+'，单品都保留',brief:'已替换，单品保留',tiny:'已换'}:
  {full:'已穿上 '+card.name,brief:'已穿上',tiny:'穿上'};
}
// Choosing the display outfit and awarding ownership are separate. Timeouts
// and the skip button keep every earned piece, including replaced ones.
function afterMatch(p){
 const rec=cleanRecord(p.record);
 const earned=castFor(rec),before=Math.floor(rec.items.length/3);
 rec.hits+=p.hits;rec.attempts+=attempts(p);rec.rounds++;
 for(const prize of p.prizes){
  const code=collectedCode(prize);
  if(!rec.items.includes(code))rec.items.push(code);
 }
 const sets=Math.floor(rec.items.length/3);
 p.unlocks=sets>before?nextRoles(earned,p.base.person,sets-before):[];
 if(p.unlocks.length){
  // Pin the actual IDs at the milestone. Changing collections next time
  // cannot relock an existing role, including a migrated original outfit.
  rec.inherited=earned.concat(p.unlocks);rec.priorSets=sets;
 }
 const model=cleanLook(p.look,rec);
 rec.looks[model.person]=model;rec.last=model.person;
 return rec;
}
