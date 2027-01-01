'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8');
const code = require('../desktop/classroom-format.cjs')().checkedRewards.toString()+'\n'+['reward-settings', 'mode-info', 'leaderboard', 'draw', 'boss-lobby', 'reward'].map(read).join('\n');
const idle = () => {};

function setup(lastReport = null) {
  const S = {
    classes: [{id:'a',label:'一班',people:['甲']}, {id:'b',label:'二班',people:['乙','丙']}],
    lastClass: 'b', groups: [
      {id:'r',name:'红队',members:['小红','小明'],played:[]},
      {id:'b',name:'蓝队',members:['小蓝','小白'],played:[]}
    ]
  };
  const act = {}, timers = new Map(), modal = {querySelectorAll:() => [$('#rwSrcSel'), $('#rwTargetSel')]};
  let nodes, seq = 0;
  function $(selector) {
    return nodes[selector] ??= {value:'',style:{},classList:{add:idle,remove:idle}};
  }
  function panel(title, body, footer, options) {
    nodes = {};
    Object.assign(modal, {open:true, body, close:options.close});
  }
  const env = {
    $$:()=>[],
    S, act, lastReport, modal, $, panel, portableClasses:null,sourceData:null,webSave:{},screen:'modes',
    clean:v=>String(v??'').trim(), norm:v=>String(v??'').trim().normalize('NFKC').toLowerCase(), esc:v=>String(v).replaceAll('<','&lt;'),
    idxList:n=>Array.from({length:n},(_,i)=>i),
    btn:()=>'', ib:()=>'', icon:()=>'', say:idle, play:idle, victoryShower:idle, lowFX:()=>false,
    save:()=>!modal.full, dismiss:()=>{modal.open=false},
    setTimeout:fn=>{timers.set(++seq, fn);return seq}, clearTimeout:id=>timers.delete(id),
    Math:Object.assign(Object.create(Math),{random:()=>.9999})
  };
  const api = vm.runInNewContext(code + '\n({state:luckyState,luckyCandidates,numberRange,saveNumberRange,rollData})', env);
  const choose = (selector,value) => $(selector).onchange({target:{value}});
  return {...env,...api,choose,finish:()=>timers.get(api.state.timer)(),timers};
}

test('Result draws use the actual winner, including relay snapshots and speed rules',()=>{
  const sides = [{name:'左',score:50,log:[],hits:0},{name:'右',score:20,log:[],hits:0}];
  const a = setup({mode:'random',finish:'first',first:1,sides});
  a.act.drawReward();
  assert.equal(a.state.target,'右');
  a.act.drawRewardSwitch('lose');
  assert.equal(a.state.target,'左');
  const b = setup({mode:'relay',sides,objective:{winner:1,relaySummary:{teams:[{name:'北队'},{name:'南队'}]}}});
  b.act.drawPenalty();
  assert.equal(b.state.target,'北队');
  b.act.drawReward();
  assert.equal(b.state.target,'南队');
  b.act.luckyHub();
  assert.equal(b.state.target,'乙');
  assert.doesNotMatch(b.modal.body,/本局胜方|本局败方/);
});

test('A draw defaults to the contestants, excludes the AI and keeps ties separate from other finishers',()=>{
  const side=(name,score,classId)=>({name,score,classId,hits:1,log:[{right:true}]});
  const sides=[side('甲',10,'a'),side('甲',10,'b'),side('乙',0,'b')];
  const a=setup({mode:'multi',sides});
  a.act.drawReward();
  assert.deepEqual([...a.luckyCandidates()],['甲 · 一班','甲 · 二班']);
  a.act.drawRewardSwitch('lose');
  assert.deepEqual([...a.luckyCandidates()],['乙']);
  for(const mode of ['classic','solo']){
    const b=setup({mode,sides:[side('红',10),side('蓝',10)]});
    b.act.drawReward();
    assert.deepEqual([...b.luckyCandidates()],mode==='solo'?['红']:['红','蓝']);
  }
});

test('The result wheel skips idle seats and never assigns the winning player a missing penalty pool',()=>{
  const winner={name:'甲',hits:1,score:10,log:[{right:true}]};
  const empty=name=>({name,hits:0,score:0,log:[],inactive:true});
  const a=setup({mode:'multi',finish:'score',sides:[empty('乙'),winner,empty('丙')]});
  a.act.drawReward();
  assert.deepEqual([...a.luckyCandidates()],['甲']);
  assert.ok(!a.state.sources.some(s=>s.id==='result:lose'));
  assert.deepEqual([...a.state.sources.find(s=>s.id==='result:all').candidates],['甲']);
  a.act.drawRewardSwitch('lose');
  assert.equal(a.state.kind,'win');
});
test('One explicit credit, retry after storage failure and no change to matches, streaks or wins',()=>{
  const a=setup();
  a.S.rewards={win:['星穹积分 +10 分'],lose:['星穹积分 +11 分']};
  a.act.luckyHub();a.act.spinLuckyWheel();a.finish();
  const key='@class:["b","乙"]',students=a.S.points.students;
  assert.equal(students[key],undefined);
  a.modal.full=true;a.act.luckyCredit();
  assert.equal(students[key],undefined);
  a.modal.full=false;a.act.luckyCredit();a.act.luckyCredit();
  assert.equal(students[key].score,10);assert.equal(students[key].wins,0);
  assert.equal(a.S.points.matches,0);
  a.act.drawRewardSwitch('lose');a.act.spinLuckyWheel();a.finish();a.act.luckyCredit();
  assert.equal(students[key].score,10);
  a.act.drawRewardSwitch('win');a.act.spinLuckyWheel();a.finish();
  a.choose('#rwTargetSel','丙');a.act.luckyCredit();
  assert.equal(students[key].score,10);
  assert.equal(Object.keys(students).length,1);
});

test('An unranked team can still draw a prize without crediting the fixed team',()=>{
  const sides=[{name:'红队',score:10},{name:'蓝队',score:0}];
  const a=setup({mode:'classic',temporary:true,sides});
  a.S.rewards={win:['星穹积分 +10 分']};
  a.act.drawReward();a.act.spinLuckyWheel();a.finish();
  assert.equal(a.state.target,'红队');
  assert.equal(a.$('#rwCredit').hidden,true);
  a.act.luckyCredit();
  assert.equal(a.S.points.groups.红队.score,0);
});

test('Ranked temporary team prizes cannot credit a fixed team with the same name',()=>{
  const sides=[{name:'红队',score:10,classId:'a'},{name:'蓝队',score:0,classId:'a'}];
  const a=setup({mode:'classic',temporary:true,tempSeries:4,sides});
  a.S.rewards={win:['星穹积分 +10 分']};
  a.act.drawReward();a.act.spinLuckyWheel();a.finish();a.act.luckyCredit();a.act.luckyCredit();
  assert.equal(a.S.points.groups['@class:["a","红队",4]'].score,10);
  assert.equal(a.S.points.groups.红队.score,0);
  assert.equal(a.S.points.groups['@class:["a","红队"]'],undefined);
});

test('A personal prize in classic mode credits the winning student only once',()=>{
  const sides=[{name:'小红',score:10,classId:'a'},{name:'小蓝',score:0,classId:'a'}];
  const a=setup({mode:'classic',individual:true,sides});
  a.S.rewards={win:['星穹积分 +10 分']};
  a.act.drawReward();a.act.spinLuckyWheel();a.finish();
  a.act.luckyCredit();a.act.luckyCredit();
  const key='@class:["a","小红"]';
  assert.equal(a.S.points.students[key].score,10);
  assert.equal(a.S.points.groups[key],undefined);
});

test('Relay prize credits its original team and boss prize credits the class expedition',()=>{
  const sides=[{name:'红',score:10},{name:'蓝',score:0}];
  for(const [report,name] of [
    [{mode:'relay',sides,objective:{winner:1,relaySummary:{teams:[{name:'南队'},{name:'北队',classId:'b'}]}}},'北队'],
    [{mode:'boss',sides:[{name:'二班',classId:'b'}],objective:{left:0}},'全班远征']
  ]){
    const a=setup(report);
    a.S.rewards={win:['星穹积分 +5 分']};
    a.act.drawReward();a.act.spinLuckyWheel();a.finish();a.act.luckyCredit();
    assert.equal(a.S.points.groups['@class:["b","'+name+'"]'].score,5);
    assert.equal(Object.keys(a.S.points.students).length,0);
  }
});

test('Solo draws exclude the computer, single-player success and failure use the student',()=>{
  const solo = setup({mode:'solo',sides:[{name:'小李',score:2},{name:'星核守卫',score:9}]});
  solo.act.drawPenalty();
  assert.equal(solo.state.target,'小李');
  assert.doesNotMatch(solo.modal.body,/星核守卫/);
  for (const hits of [0,1]) {
    const a = setup({mode:'randomOne',goal:1,sides:[{name:'小王',hits}]});
    if (hits) a.act.drawReward(); else a.act.drawPenalty();
    assert.equal(a.state.target,'小王');
  }
});

test('Class and team draws exclude absent or removed students and restore attendance without erasing groups',()=>{
  const a=setup();
  const group=a.S.groups[1];
  Object.assign(group,{classId:'b',members:['乙','丙','已转学']});
  a.S.roll={type:'names',classId:'b',absent:'丙'};
  a.act.luckyHub();
  assert.deepEqual([...a.luckyCandidates()],['乙']);
  a.choose('#rwSrcSel','group:1');
  assert.deepEqual([...a.luckyCandidates()],['乙']);
  a.S.roll.absent='';
  a.act.luckyHub();a.choose('#rwSrcSel','group:1');
  assert.deepEqual([...a.luckyCandidates()],['乙','丙']);
  assert.deepEqual(group.members,['乙','丙','已转学']);
});
test('Standalone selects a class, a whole group or only members of one group',()=>{
  const a = setup();
  a.act.luckyHub();
  assert.deepEqual([...a.luckyCandidates()],['乙','丙']);
  a.choose('#rwSrcSel','group');
  assert.deepEqual([...a.luckyCandidates()],['红队','蓝队']);
  a.choose('#rwSrcSel','group:1');
  assert.deepEqual([...a.luckyCandidates()],['小蓝','小白']);
  a.choose('#rwTargetSel','小白');
  a.act.drawRewardSwitch('lose');
  assert.equal(a.state.target,'小白');
  a.act.luckyRandNext();
  a.finish();
  assert.equal(a.state.history[0].who,'小蓝');
});

test('Reward wheel exposes the saved numeric roster before a class is imported',()=>{
  const a = setup();
  a.S.classes = [];
  a.S.roll = {single:false,type:'id',first:1,last:4,names:'',absent:'2',used:[],round:1};
  a.act.luckyHub();
  assert.deepEqual([...a.luckyCandidates()], ['1 号','3 号','4 号']);
  assert.match(a.modal.body,/按学号 · 1–4 号/);
  assert.equal(a.state.source,'numbers');
  assert.doesNotMatch(a.modal.body,/可入榜/);
  a.choose('#rwSrcSel','numbers');
  assert.deepEqual([...a.luckyCandidates()], ['1 号','3 号','4 号']);
});
test('Reward sources follow numeric attendance edits without changing saved teams or match results',()=>{
  const a=setup({mode:'classic',sides:[{name:'胜队',score:10,hits:1,log:[{}]},{name:'负队',score:0,hits:0,log:[{}]}]});
  a.S.classes=[];
  a.S.numberRange={first:1,last:4,absent:''};
  a.S.groups=[{id:'a',name:'A组',classId:'',members:['1 号','2 号'],played:[]},
    {id:'b',name:'B组',classId:'',members:['3 号','4 号'],played:['3 号']}];
  const initial=JSON.stringify(a.S.groups);
  a.act.drawReward();
  a.choose('#rwSrcSel','numbers');
  a.act.luckyRange();
  a.$('#expFirst').value='1';a.$('#expLast').value='4';a.$('#expAbsent').value='1-3';
  a.act.numberRangeSave();
  assert.deepEqual([...a.luckyCandidates()],['4 号']);
  a.choose('#rwSrcSel','group');
  assert.deepEqual([...a.luckyCandidates()],['B组']);
  assert.ok(!a.state.sources.some(s=>s.label.includes('A组')));
  const b=a.state.sources.find(s=>s.label.includes('B组'));
  a.choose('#rwSrcSel',b.id);
  assert.deepEqual([...a.luckyCandidates()],['4 号']);
  a.choose('#rwSrcSel','result:win');
  assert.deepEqual([...a.luckyCandidates()],['胜队']);
  a.act.luckyHub();
  a.choose('#rwSrcSel','group');
  assert.deepEqual([...a.luckyCandidates()],['B组']);
  assert.equal(JSON.stringify(a.S.groups),initial);
  a.S.numberRange={...a.S.numberRange,absent:''};
  a.act.luckyHub();a.choose('#rwSrcSel','group');
  assert.deepEqual([...a.luckyCandidates()],['A组','B组']);
});

test('Prize visibility can stay public or reveal only after the draw',()=>{
  const a=setup();
  a.act.luckyHub();
  assert.match(a.modal.body,/星穹积分 \+10 分/);
  a.act.rewardVisibility('secret');
  assert.equal(a.S.rewardPublic,false);
  assert.match(a.modal.body,/神秘奖品/);
  assert.match(a.modal.body,/抽中后揭晓/);
  assert.doesNotMatch(a.modal.body,/星穹积分 \+10 分/);
  a.act.spinLuckyWheel();a.finish();
  assert.ok(a.S.rewards.win.includes(a.$('#rwPopText').textContent));
  a.act.rewardVisibility('public');
  assert.equal(a.S.rewardPublic,true);
  assert.match(a.modal.body,/星穹积分 \+10 分/);
});

test('Number range is shared, saved transactionally and never replaces a selected name or a saved group',()=>{
  const a=setup(), groups=JSON.stringify(a.S.groups);
  assert.equal(a.numberRange().list.length,40);
  a.S.bossNumbers={first:6,last:11,absent:'７、９ — １０'};
  assert.deepEqual([...a.numberRange().list],['6 号','8 号','11 号']);
  const roll=a.rollData();roll.used=['8 号','11 号'];
  const one={first:8,last:10,absent:'8-9'};
  a.modal.full=true;
  assert.equal(a.saveNumberRange(one),false);
  assert.equal(a.S.roll,roll);
  assert.equal(a.S.numberRange.first,6);
  a.modal.full=false;
  assert.equal(a.saveNumberRange(one),true);
  assert.equal(a.S.roll.single,true);
  assert.deepEqual([...a.S.roll.used],['8 号']);
  assert.equal(a.saveNumberRange({...one,absent:''}),true);
  assert.equal(a.S.roll.single,false);
  assert.deepEqual([...a.S.roll.used],['8 号']);
  a.S.roll.single=true;
  assert.equal(a.saveNumberRange(one),true);
  assert.equal(a.saveNumberRange({...one,absent:''}),true);
  assert.equal(a.S.roll.single,true);
  const named=a.S.roll={type:'names',names:'乙、丙',classId:'b',absent:'乙',used:['丙']};
  assert.equal(a.saveNumberRange({first:3,last:202,absent:''}),true);
  assert.equal(a.S.roll,named);
  assert.equal(JSON.stringify(a.S.groups),groups);
  a.act.luckyHub();
  assert.deepEqual([...a.luckyCandidates()],['丙']);
  a.choose('#rwSrcSel','numbers');
  assert.equal(a.luckyCandidates().length,200);
  assert.throws(()=>a.saveNumberRange({first:3,last:203,absent:''}));
});
test('Number draws commit on completion only and never award leaderboard points or use PK turns',()=>{
  const a=setup();a.S.classes=[];
  a.S.roll={type:'id',first:5,last:7,absent:'6',used:['5 号'],round:2};
  a.act.luckyHub();
  a.S.rewards.win=['星穹积分 +10 分'];
  a.act.spinLuckyWheel();a.modal.close();
  assert.equal(a.state.used.size,0);
  a.act.luckyHub();a.act.spinLuckyWheel();a.finish();
  const first=a.state.award.who;
  assert.equal(a.state.award.bonus,0);
  assert.equal(a.$('#rwCredit').hidden,true);
  a.act.luckyRandNext();a.finish();
  const second=a.state.award.who;
  assert.notEqual(first,second);
  a.act.spinLuckyAgain();a.finish();
  assert.equal(a.state.award.who,second);
  assert.equal(a.state.used.size,2);
  a.act.luckyRandNext();a.finish();
  assert.equal(a.state.award.who,first);
  assert.deepEqual(a.S.roll.used,['5 号']);
  assert.equal(a.S.roll.round,2);
  assert.deepEqual(a.S.classes,[]);
});
test('Closing a spin cancels it and a stale timer cannot affect a later draw',()=>{
  const a = setup();
  a.act.luckyHub();
  a.act.spinLuckyWheel();
  const stale = a.timers.get(a.state.timer);
  assert.equal(a.$('#rwTargetSel').disabled,true);
  a.choose('#rwTargetSel','丙');
  a.act.drawRewardSwitch('lose');
  a.act.editRewards();
  a.act.spinLuckyWheel();
  assert.equal(a.state.kind,'win');
  assert.equal(a.state.target,'乙');
  assert.equal(a.timers.size,1);
  a.modal.close();
  assert.equal(a.timers.size,0);
  assert.equal(a.state.spinning,false);
  a.act.luckyHub();
  a.act.spinLuckyWheel();
  stale();
  assert.equal(a.state.spinning,true);
  assert.equal(a.state.history.length,0);
  a.finish();
  assert.equal(a.$('#rwTargetSel').disabled,false);
  assert.equal(a.state.history.length,1);
  assert.match(a.$('#rwHist').innerHTML,/乙/);
});

test('Every saved entry can win, one-item wheels are valid, cancelling reset leaves prizes intact',()=>{
  const a = setup();
  a.act.luckyHub();
  a.choose('#rwTargetSel','丙');
  a.act.editRewards();
  a.$('#rwWinText').value=Array.from({length:30},(_,i)=>'礼物'+(i+1)).join('\n');
  a.$('#rwLoseText').value=' <拍手> ';
  a.act.saveRewards();
  assert.equal(a.state.target,'丙');
  assert.equal((a.modal.body.match(/id="rwPrize/g)||[]).length,30);
  a.act.spinLuckyWheel();
  a.finish();
  assert.equal(a.$('#rwPopText').textContent,'礼物30');
  assert.equal(a.state.angle%360,12);
  a.act.drawRewardSwitch('lose');
  assert.match(a.modal.body,/&lt;拍手>/);
  assert.doesNotMatch(a.modal.body,/conic-gradient/);
  a.act.spinLuckyWheel();
  a.finish();
  assert.equal(a.$('#rwPopText').textContent,'<拍手>');
  a.act.editRewards();
  a.act.resetRewards();
  a.modal.close();
  assert.equal(a.S.rewards.win.length,30);
  assert.equal(a.S.rewards.lose[0],'<拍手>');
});

test('Save failure preserves both wheel lists, secret mode and the editor for a retry',()=>{
 const a=setup();a.act.luckyHub();
 const old=structuredClone(a.S.rewards);a.modal.full=true;
 a.act.rewardVisibility('secret');assert.equal(a.S.rewardPublic,undefined);
 a.act.editRewards();a.$('#rwWinText').value='新奖品\n新奖品';a.$('#rwLoseText').value='绕口令';
 a.act.saveRewards();assert.deepEqual(structuredClone(a.S.rewards),old);
 assert.equal(a.$('#rwWinText').value,'新奖品\n新奖品');
 a.modal.full=false;a.act.saveRewards();
 assert.deepEqual(structuredClone(a.S.rewards),{win:['新奖品','新奖品'],lose:['绕口令']});
});
