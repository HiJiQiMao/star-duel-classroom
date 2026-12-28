'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=['mode-info','relay'].map(name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8')).join('\n');
const json=value=>JSON.parse(JSON.stringify(value));
const noop=()=>{};

function match(count=2,rule='hp'){
 const groups=['红','蓝'].map((name,i)=>({
  name,id:'g'+i,played:[],members:Array.from({length:count},(_,n)=>name+(n+1))
 }));
 const starters=Array.from({length:6},(_,i)=>({id:'h'+i,name:'英雄'+i}));
 const S={teams:[{hero:'h0'},{hero:'h1'}],rules:{relaySize:0,relayRule:rule},groups};
 const sides=groups.map(({name},i)=>({i,name,log:[],score:0,hits:0,until:null,questions:[{}]}));
 const game={sides,mode:'relay',state:'play',start:0,limit:120000,elapsed:0};
 const act={},env={
  S,game,act,starters,matchTeams:groups,presentGroup:t=>t,distinctPick:()=>S.rules.draft==='turn',
  heroOf:t=>starters.find(h=>h.id===t.hero),say:noop,speakSkill:noop,play:noop,
  ensureClassroomMeta:noop,clearRoundReview:g=>g.roundReview=null,wakeClock:noop,
  performance:{now:()=>game.elapsed},$:()=>null,Math:Object.create(Math)
 };
 const api=vm.runInNewContext(source+`
  mode='relay';
  ({initRelay,resolveRelayHit,relayObjective,relayTick,prepareStandings,outcome,relayPicks,makeRelayDraft})`,env);
 api.initRelay(game);
 function answer(letter){
  const p=sides[letter.toLowerCase()==='a'?0:1];
  const right=letter===letter.toUpperCase();
  if(right)p.hits++;
  const ultimate=right&&p.hits%3===0;
  if(right)p.score+=ultimate?20:10;
  const t=game.relay.teams[p.i];
  p.log.push({chosen:letter,player:t.runners[t.idx].name,right});
  api.resolveRelayHit(game,p,right,ultimate);
 }
 function play(sequence){
  for(const letter of sequence){
   assert.equal(game.relay.finish,'');
   answer(letter);
  }
  const report={mode:'relay',finish:'score',sides,objective:api.relayObjective(game)};
  api.prepareStandings(report);
  return {...json(report.objective),winner:api.outcome(report)};
 }
 return {game,act,S,play,env,...api};
}

test('Relay KO swaps only the defeated runner, clips damage and counts the remaining bench',()=>{
 const a=match(),[red,blue]=a.game.relay.teams;
 assert.equal(a.play('AA').left[1],4);
 const previous=blue.runners[0];
 assert.deepEqual(a.play('A').left,[6,3]);
 assert.equal(previous.out,true);
 assert.equal(blue.idx,1);
 assert.equal(blue.lastStand,true);
 assert.notEqual(previous.hero,blue.runners[1].hero);
 assert.equal(red.runners[0].wins,1);
 assert.deepEqual(a.play('B').left,[4,3]);
 assert.equal(blue.lastStand,false);
 assert.deepEqual(a.play('A').left,[4,2]);
 assert.deepEqual(a.play('B').left,[3,3]);
 assert.equal(red.idx,1);
 assert.equal(blue.hp,3);
 assert.deepEqual(a.play('B').left,[1,3]);
});

test('Same answers produce opposite winners when switching relay rules',()=>{
 for(const rule of ['hp','classic']){
  const a=match(2,rule);
  const result=a.play('AAAbBABB');
  assert.deepEqual(result.left,[1,2]);
  assert.deepEqual(result.leftAlive,[1,1]);
  assert.deepEqual(a.game.sides.map(p=>p.score),[50,40]);
  assert.equal(result.winner,rule==='hp'?1:0);
  assert.equal(result.relayRule,rule);
  assert.equal(!!result.relaySummary.teams[0].runners[0].hero,rule==='hp');
  assert.deepEqual(a.game.sides[1].log.map(q=>q.player),['蓝2','蓝2','蓝2','蓝2']);
 }
});

test('A last wrong answer can eliminate the higher scoring team or end a zero-score relay',()=>{
 for(const rule of ['hp','classic']){
  for(const [size,sequence] of [[2,'AAAbBABbBa'],[1,'aaa']]){
   const result=match(size,rule).play(sequence);
   assert.equal(result.winner,1);
   assert.equal(result.left[0],0);
   assert.deepEqual(result.leftAlive,[0,1]);
   assert.ok(result.finish);
  }
 }
});

test('Fast relay relief costs one remaining runner and never benches the last survivor',()=>{
 const a=match(6);
 assert.deepEqual(a.play('AAA').left,[5,3]);
 const [red,blue]=a.game.relay.teams;
 assert.equal(red.runners[0].retired,true);
 assert.equal(red.bounty,2);
 assert.equal(blue.idx,3);
 assert.deepEqual(a.play('AAA').left,[5,0]);
 assert.equal(red.idx,1);
 const b=match(6);
 assert.deepEqual(b.play('aaaaaAAA').left,[1,3]);
 assert.equal(b.game.relay.teams[0].runners[5].retired,false);
});

test('Turn picks reserve at least one hero even for a class larger than the roster',()=>{
 const {S,relayPicks,makeRelayDraft}=match(30);
 S.rules.draft='turn';
 for(let i=0;i<30;i++)relayPicks.set(JSON.stringify([null,'g0','红'+(i+1)]),'h'+i%6);
 const [red,blue]=makeRelayDraft(S.groups);
 const used=new Set(red.runners.map(r=>r.hero));
 assert.equal(used.size,5);
 assert.ok(blue.runners.every(r=>r.hero&&!used.has(r.hero)));
 S.rules.relaySize=2;
 S.groups[0].played=['红1','红2'];
 assert.deepEqual(json(makeRelayDraft(S.groups)[0].runners.map(r=>r.hero)),['h2','h3']);
});

test('Chest timers, shield, boost, healing and swaps respect the current runner',()=>{
 for(const [roll,expected] of [[.1,[3,3]],[.5,[2,3]],[.8,[2,3]],[.99,[3,2]]]){
  const a=match(),g=a.game,[red,blue]=g.relay.teams;
  a.play('B');
  g.elapsed=19999;a.relayTick(g);assert.equal(red.chestReady,false);
  g.elapsed=20000;a.relayTick(g);assert.equal(red.chestReady,true);
  g.roundReview={};a.env.Math.random=()=>roll;
  a.act.openRelayChest('0');
  assert.equal(g.roundReview,null);
  assert.deepEqual([red.hp,blue.hp],expected);
  assert.equal(red.chestReady,false);
  assert.equal(red.chestNextAt,50000);
  assert.equal(red.boostNext,roll===.5);
  assert.equal(red.shield,Number(roll===.8));
  a.act.openRelayChest('0');
  if(roll===.8)assert.deepEqual(a.play('B').left,[5,6]);
  if(roll===.5)assert.deepEqual(a.play('A').left,[5,4]);
  assert.equal(red.shield,0);
  assert.equal(red.boostNext,false);
  g.elapsed=49999;a.relayTick(g);assert.equal(red.chestReady,false);
  g.elapsed=50000;a.relayTick(g);assert.equal(red.chestReady,true);
 }
});
