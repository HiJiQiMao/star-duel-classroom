'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
const noop=()=>{};
function fixture(config={}){
  const q={options:['A','B','C','D'],answer:'C'};
  const game={mode:'chaos',state:'play',phase:'answer',start:0,elapsed:0,limit:Infinity,
    sides:[0,1].map(i=>({i,stamp:1,until:null,log:[],questions:[q,q],score:0,hits:0}))};
  const nodes={},act={},modal={open:false};
  const run=vm.runInNewContext(src('fun.js')+'\n({initChaos,startChaosOpening,chaosOpeningTick,chaosTick,nextChaosWake,chaosCanAnswer,chaosChoiceBlocked,canTradeTasks,tradeTasks,restoreChaosChoices,chaosScoreGain,resolveChaosAnswer,CHAOS_SKILLS,parseCustomChaosSkills,gomokuLine,gomokuObjective})',{
    game,act,modal,S:{chaosCfg:config,rules:{pace:1}},window:{addEventListener:noop},
    $:selector=>nodes[selector],esc:String,clean:v=>String(v).trim(),keys:[['A','S','D'],['J','K','L']],
    performance:{now:()=>game.now??0},shuffle:a=>[...a],sideLabel:['红方','蓝方'],
    play:noop,say:noop,scoreView:noop,wakeClock:noop,lowFX:()=>true,compound:q=>!!q.kind,
    stopVoice:noop,showBatch:players=>players.forEach(p=>p.stamp++),speakingSide:'',player:()=>'',highlights:{score:noop},reward:noop,
    theatre:{strikeAt:(i,ultimate)=>{game.strike=[i,ultimate]}},
    recordAnswer:(p,q)=>{p.log.push(q);p.score+=q.gain;p.hits++},
    afterAnswer:(g,p,right,delay)=>{p.until=g.elapsed+delay},
    clearRoundReview:g=>{g.roundReview=null},closeRound:reason=>{game.state='closing';game.reason=reason}
  });
  run.initChaos(game);
  const [left,right]=game.chaos.sides;
  const give=(side,...ids)=>{game.chaos.sides[side].hand=ids.map(id=>run.CHAOS_SKILLS.find(sk=>sk.id===id))};
  return {...run,game,left,right,give,act,modal,nodes};
}
test('Opening choices lock both teams and exclude the draft and pauses from the match clock',()=>{
  const f=fixture(),{game:g,act,left,right}=f;
  f.startChaosOpening(g);
  assert.equal(f.nextChaosWake(g),1000);
  g.now=1750;act.pickChaosSkill('0:1');
  assert.equal(left.hand[0].id,'flip');
  assert.equal(f.chaosCanAnswer(g,g.sides[0]),false);
  assert.equal(f.nextChaosWake(g),250);
  g.state='paused';g.now=12000;act.pickChaosSkill('1:2');
  assert.equal(right.hand.length,0);
  g.state='play';g.chaos.openingLastNow=g.now;
  f.chaosOpeningTick(g,16250);
  assert.equal(g.chaos.openingActive,false);
  assert.equal(right.hand[0].id,'freeze');
  assert.equal(g.start,16250);assert.equal(g.elapsed,0);
  assert.equal(f.nextChaosWake(g),25000);
  assert.ok(f.chaosCanAnswer(g,g.sides[0]));
});
test('Opening-only, one-card pools grant without a modal or a recurring timer',()=>{
  const disabled=fixture().CHAOS_SKILLS.slice(1).map(s=>s.id);
  const f=fixture({disabled,opening:false,intervalSec:0,maxHand:-1});
  f.startChaosOpening(f.game);
  assert.equal(f.left.hand.length,1);assert.equal(f.right.hand.length,1);
  assert.equal(f.game.chaos.openingActive,false);
  assert.equal(f.nextChaosWake(f.game),Infinity);
});
test('Untimed rounds wake exactly at redraft, expiry and the next per-side cooldown',()=>{
  const f=fixture({opening:false,intervalSec:15,maxHand:1}),{game:g,left,act}=f;
  f.give(0,'guide');
  assert.equal(f.nextChaosWake(g),15000);
  g.elapsed=15000;f.chaosTick(g);assert.ok(left.redraftReady);
  g.roundReview={};g.now=15325;act.openChaosRedraft('0');
  assert.equal(g.roundReview,null);
  assert.equal(f.nextChaosWake(g),16325);
  assert.equal(f.chaosCanAnswer(g,g.sides[0]),false);
  act.castChaos('0:0');assert.equal(left.hand[0].id,'guide');
  g.elapsed=20325;f.chaosTick(g);
  assert.equal(left.hand.length,1);assert.equal(left.hand[0].id,'freeze');
  assert.equal(f.nextChaosWake(g),30325);
  assert.ok(f.chaosCanAnswer(g,g.sides[0]));
});
test('Card input uses actual elapsed time and respects a paused, frozen or expired board',()=>{
  const f=fixture({intervalSec:0}),{game:g,act,left,right}=f;
  f.give(0,'freeze');f.give(1,'shield','bless');
  g.now=395;act.castChaos('1:0');g.now=620;g.roundReview={};act.castChaos('0:0');
  assert.equal(g.roundReview,null);assert.equal(right.shield,0);assert.equal(left.frozenUntil,3620);
  assert.equal(f.nextChaosWake(g),1620);
  f.give(0,'bless');g.now=3619;act.castChaos('0:0');assert.equal(left.hand.length,1);
  f.modal.open=true;g.now=3620;act.castChaos('0:0');assert.equal(left.hand.length,1);
  f.modal.open=false;act.castChaos('0:0');assert.equal(g.sides[0].score,15);
  g.limit=g.now;act.castChaos('1:0');assert.equal(g.reason,'时间到');assert.equal(right.hand.length,1);
});
test('No-effect score cards stay in hand, except when breaking a shield',()=>{
  const f=fixture();
  f.give(0,'steal','thunder','swap');
  for(let i=0;i<3;i++)f.act.castChaos('0:'+i);
  assert.equal(f.left.hand.length,3);
  f.right.shield=1;
  f.act.castChaos('0:1');
  assert.equal(f.left.hand.length,2);
  assert.equal(f.right.shield,0);
});
test('Invalid card targets retain the card and score effects clamp or expire correctly',()=>{
  const f=fixture(),{game:g,act,left}=f;
  f.give(0,'shuffle','steal','charge','double');
  g.sides[1].until=500;act.castChaos('0:0');assert.equal(left.hand.length,4);
  g.sides[1].score=7;act.castChaos('0:1');
  assert.equal(g.sides[1].score,0);assert.equal(g.sides[0].score,7);
  act.castChaos('0:1');act.castChaos('0:1');
  assert.equal(f.chaosScoreGain(g,0,0),0);assert.ok(left.chargeNext);
  assert.equal(f.chaosScoreGain(g,0,20),50);assert.equal(f.chaosScoreGain(g,0,10),20);
  f.give(1,'magnet');g.sides[1].until=null;act.castChaos('1:0');
  f.resolveChaosAnswer(g,g.sides[0],true);assert.equal(g.sides[1].score,5);
  g.elapsed=8000;assert.equal(f.chaosScoreGain(g,0,10),10);
  f.resolveChaosAnswer(g,g.sides[0],true);assert.equal(g.sides[1].score,5);
});
test('Instant pass is worth exactly 10, triggers a third-hit ultimate and activates the opposing magnet once',()=>{
  const f=fixture(),{game:g,act,nodes,left,right}=f;
  g.sides[0].hits=2;
  left.chargeNext=true;left.doubleUntil=right.magnetUntil=8000;
  const status={};
  nodes['#board0']={classList:{add:noop,toggle:noop,contains:()=>false},
    querySelector:s=>s==='.status'?status:null,querySelectorAll:()=>[]};
  f.give(0,'skipWin','skipWin');
  act.castChaos('0:0');act.castChaos('0:0');
  assert.equal(g.sides[0].score,10);assert.equal(g.sides[1].score,5);
  assert.equal(g.sides[0].log.length,1);assert.equal(left.hand.length,1);
  assert.deepEqual(g.strike,[0,true]);assert.equal(left.chargeNext,true);
});
test('Shuffling and eliminating choices preserve their original answer and keyboard identities',()=>{
  const f=fixture(),{game:g,act,nodes}=f;
  const row={children:[0,1,2,3].map(i=>({dataset:{v:'0:'+i+':1'},classList:{add:noop,contains:()=>false}})),
    append(...buttons){this.children=buttons}};
  nodes['#board0']={classList:{toggle:noop,contains:()=>false},
    querySelector:s=>s==='.answers'?row:null,querySelectorAll:s=>s==='.ans'?row.children:[]};
  f.give(1,'shuffle');f.give(0,'eye');
  act.castChaos('1:0');assert.equal(row.children[0].dataset.v,'0:1:1');
  act.castChaos('0:0');
  const removed=row.children.filter(b=>b.disabled);
  assert.equal(removed.length,2);
  for(const b of removed)assert.ok(f.chaosChoiceBlocked(g,g.sides[0],Number(b.dataset.v.split(':')[1])));
  assert.equal(f.chaosChoiceBlocked(g,g.sides[0],2),false);
  g.sides[0].stamp++;assert.equal(f.chaosChoiceBlocked(g,g.sides[0],1),false);
});
test('Undo restores guidance, disabled shortcuts and shuffled buttons without returning used cards',()=>{
  const f=fixture(),{game:g,act,nodes}=f,p=g.sides[0];
  const build=()=>Array.from({length:4},(_,j)=>({
    dataset:{v:'0:'+j+':'+p.stamp},classList:new Set(),disabled:false
  })).map(b=>{b.classList.contains=b.classList.has;return b});
  const row={children:build(),append(...buttons){this.children=buttons}};
  nodes['#board0']={classList:{toggle:noop,contains:()=>false},
    querySelector:s=>s==='.answers'?row:null,querySelectorAll:s=>s==='.ans'?row.children:[]};
  f.give(0,'eye','guide');f.give(1,'shuffle');
  act.castChaos('0:0');act.castChaos('1:0');act.castChaos('0:0');
  const before=f.left.choices;
  const appearance=()=>row.children.map(b=>[b.dataset.v.split(':')[1],b.disabled,b.classList.has('chaosGuided')]);
  const initial=appearance();
  assert.deepEqual(initial.filter(b=>b[2]).map(b=>b[0]),['2']);
  assert.equal(initial.filter(b=>b[1]).length,2);
  p.stamp++;row.children=build();f.left.choices=null;
  f.restoreChaosChoices(g,p,before);
  assert.deepEqual(appearance(),initial);
  assert.equal(f.left.hand.length+f.right.hand.length,0);
  for(const [index,disabled] of initial)assert.equal(f.chaosChoiceBlocked(g,p,+index),disabled);
  p.stamp++;
  for(let j=0;j<4;j++)assert.equal(f.chaosChoiceBlocked(g,p,j),false);
});
test('A custom-only pool supports points, effects and classroom announcements',()=>{
  const f=fixture(),cards=f.parseCustomChaosSkills('加油 | 加分 | 20\n停一停 | 冰冻 | 2\n鼓励 | 公告 | 加油！');
  assert.equal(cards.length,3);assert.equal(cards[2].customMsg,'加油！');
  f.left.hand=cards;
  f.act.castChaos('0:0');f.act.castChaos('0:0');
  assert.equal(f.game.sides[0].score,20);assert.equal(f.right.frozenUntil,2000);
});
test('Precise guidance keeps its green highlight above the desktop ring theme',()=>{
  const css=src('fun.css');
  assert.match(css,/\.arena\.ringMatch\.arena-chaos \.quizArea \.board \.ans\.chaosGuided:not\(\.correct\):not\(\.incorrect\)/);
  assert.match(css,/@keyframes chaosGuidePulse/);
  assert.doesNotMatch(css.match(/@keyframes chaosGuidePulse.*/)[0],/transform|translate/);
});
test('Gomoku detects all four directions, excludes row wrap and updates after a double move or undo',()=>{
  const f=fixture();
  for(const line of [[0,1,2,3,4],[36,45,54,63,72],[40,50,60,70,80],[8,16,24,32,40]]){
    const cells=Array(81).fill(null);for(const j of line)cells[j]=0;
    assert.deepEqual([...f.gomokuLine(cells)],line);
  }
  const a={i:0,log:[{cells:[6,7]},{cells:[8,9]},{cells:[10]}]};
  const g={sides:[a,{i:1,log:[]}]};
  assert.equal(f.gomokuObjective(g).line,null);
  a.log=[{cells:[0]},{cells:[1]},{cells:[2,3]},{cells:[4]}];
  assert.equal(f.gomokuObjective(g).finish,'五子连珠');
  a.log.pop();assert.equal(f.gomokuObjective(g).count[0],4);
  a.log[2].cells.pop();assert.equal(f.gomokuObjective(g).count[0],3);
});

test('Question swap trades complete records and stamps once, preserving cards on unsuitable targets',()=>{
 const f=fixture(),[a,b]=f.game.sides;
 const x={prompt:'x',pic:'a.png',answer:'A',note:'X'},y={prompt:'y',pic:'b.png',answer:'B',note:'Y'};
 a.questions=[x,{prompt:'later'}];b.questions=[y,{prompt:'other'}];
 f.give(0,'trade');a.picks=[1];f.act.castChaos('0:0');assert.equal(f.left.hand.length,1);
 a.picks=[];b.pad={};f.act.castChaos('0:0');assert.equal(f.left.hand.length,1);
 b.pad=null;b.questions.unshift(x);b.log.push(x);f.act.castChaos('0:0');assert.equal(f.left.hand.length,1);b.log.pop();b.questions.shift();
 f.act.castChaos('0:0');assert.equal(f.left.hand.length,0);assert.equal(a.questions[0],y);assert.equal(b.questions[0],x);
 assert.equal(a.stamp,2);assert.equal(b.stamp,2);assert.equal(a.log.length,0);
 f.right.shield=1;f.give(0,'trade');f.act.castChaos('0:0');assert.equal(f.right.shield,0);assert.equal(a.questions[0],y);
});
test('An option seal neither gives away correctness nor submits the tap used to break it',()=>{
 const f=fixture(),p=f.game.sides[1];f.give(0,'frost','frost');f.act.castChaos('0:0');
 const j=f.right.seal.index;assert.ok(j>=0&&j<4);assert.equal(f.nextChaosWake(f.game),1000);
 f.act.castChaos('0:0');assert.equal(f.left.hand.length,1);
 assert.equal(f.chaosChoiceBlocked(f.game,p,(j+1)%4),false);
 assert.equal(f.chaosChoiceBlocked(f.game,p,j),true);assert.equal(f.chaosChoiceBlocked(f.game,p,j),false);assert.equal(p.log.length,0);
 f.act.castChaos('0:0');f.game.elapsed=3000;assert.equal(f.chaosChoiceBlocked(f.game,p,f.right.seal.index),false);
 f.give(0,'frost');p.questions=[{kind:'数字填空',options:[]}];f.game.now=3500;f.act.castChaos('0:0');assert.equal(f.left.hand.length,1);
});

test('Short banks can trade upcoming questions without repeating earlier work or sharing mutable choices',()=>{
 const {canTradeTasks,tradeTasks}=fixture();
 const q=prompt=>({prompt,pic:prompt+'.webp',options:['A','B'],answer:'B',note:'for '+prompt});
 for(const [left,right] of [['abc','bac'],['ab','bc'],['acd','bca'],['ab','ba']]){
  const a={index:0,questions:[...left].map(q)},b={log:[],questions:[...right].map(q)};
  assert.ok(canTradeTasks(a,b));tradeTasks(a,b);
  for(const [p,letter] of [[a,'b'],[b,'a']]){
   assert.deepEqual(plainQuestion(p.questions[0]),q(letter));
   assert.equal(new Set(p.questions.map(o=>o.prompt)).size,p.questions.length);
   for(const other of (p===a?b:a).questions)assert.notEqual(other.options,p.questions[0].options);
  }
 }
 function plainQuestion(task){return JSON.parse(JSON.stringify(task))}
 const a={index:1,questions:['a','b','c'].map(q)},b={log:[],questions:[q('a'),q('c')]};
 assert.ok(!canTradeTasks(a,b));b.questions[0]=q('b');assert.ok(!canTradeTasks(a,b));
 b.questions[0].pic='independent.webp';assert.ok(canTradeTasks(a,b));
});
