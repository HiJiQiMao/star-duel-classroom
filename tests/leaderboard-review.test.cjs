'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = ['mode-info','report','leaderboard','draw','boss-lobby','relay'].map(name =>
  fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8')).join('\n');
const json = value => JSON.parse(JSON.stringify(value));
const side = (name,score) => ({name,score,log:[{right:score>0}],hits:Number(score>0)});
const match = id => ({id,mode:'classic',sides:[side('红组',20),side('蓝组',10)]});

function setup(points) {
  const S = {points,rules:{relayLeft:'g1',relayRight:'g2'},history:[{id:'old'}],groups:[
    {id:'g1',name:'红组',members:['甲','乙'],played:['甲']},
    {id:'g2',name:'蓝组',members:['丙','丁'],played:[]}
  ]};
  const act = {}, ui = {saves:0,nodes:{}};
  const $ = key => {
    if(key==='#lbJump'&&!ui.body?.includes('id="lbJump"'))return null;
    return ui.nodes[key] ??= {options:Array.from({length: key==='#lbJump'?201:0},()=>({})),
      closest:()=>({scrollIntoView(){}}),focus:()=>{ui.focus=key}};
  };
  function panel(title,body,foot,opts) {
    ui.body=body;
    ui.nodes={};
    ui.close=opts.close || (()=>{ui.body=''});
  }
  function $$(selector) {
    const key = selector.slice(6,-1);
    const inputs = Array.from(ui.body.matchAll(new RegExp('data-'+key+'="(\\d+)"','g')),m =>
      ({dataset:{[key]:m[1]},closest:()=>({querySelector:()=>({})})}));
    ui[key]=inputs;
    return inputs;
  }
  function input(field,index,value) {
    const el=ui[field][index];
    el.value=value;
    el.oninput();
  }
  // dismiss removes a dialog. Only a user closing it invokes the close callback.
  const env = {S,act,panel,$,$$,home:()=>{},idxList:n=>Array.from({length:n},(_,i)=>i),screen:'modes',dismiss:()=>{ui.body='';ui.close=null},
    btn:()=>'',icon:()=>'',esc:String,clean:v=>String(v??'').trim(),norm:v=>String(v??'').trim().normalize('NFKC').toLowerCase(),shuffle:a=>[...a],
    save:()=>{ui.saves++;return !ui.full},say:text=>{ui.message=text},
    confirmBox:(title,body,label,yes,no)=>{ui.yes=yes;ui.no=no}
  };
  const api = vm.runInNewContext(code + '\nensureClassroomMeta();' +
    '({prepareStandings,recordLeaderboard,sortedEntries,winRateText,addStudentPoint,initRelay,relayObjective,openClassGroups})',env);
  return {...api,S,act,ui,input,$};
}

test('Relay uses the current class roster and lets returning students rejoin the saved rotation',()=>{
  const a=setup(),g={};
  a.S.classes=[{id:'c',label:'一班',people:['甲','乙','丙','丁'],progress:{absent:'乙'}}];
  a.S.groups.forEach(t=>t.classId='c');
  a.initRelay(g);
  assert.deepEqual(json(g.relay.teams.map(t=>t.runners.map(n=>n.name))),[['甲'],['丙']]);
  a.S.roll={type:'names',classId:'c',absent:''};a.initRelay(g);
  assert.deepEqual(json(g.relay.teams[0].runners.map(n=>n.name)),['乙','甲']);
  a.S.classes[0].people=['乙','丙','丁'];a.initRelay(g);
  assert.deepEqual(json(g.relay.teams[0].runners.map(n=>n.name)),['乙']);
});
test('Relay help respects the deadline even if the browser has delayed the clock callback',()=>{
  const g={mode:'relay',state:'play',start:200,limit:1000,relay:{teams:[{helpLeft:1}]},
    sides:[{until:null,log:[],questions:[{}]}]},act={};
  vm.runInNewContext(code,{game:g,act,performance:{now:()=>1200},closeRound:r=>g.reason=r});
  act.relayHelp('0');
  assert.equal(g.reason,'时间到');assert.equal(g.relay.teams[0].helpLeft,1);
});
test('HP relay credit and rotation distinguish answering, defending and waiting on the bench',()=>{
  const a=setup(),g={};
  a.initRelay(g);
  g.relay.byHealth=true;
  const [red,blue]=g.relay.teams;
  Object.assign(red.runners[0],{played:true,answered:true,wins:1});
  Object.assign(blue.runners[0],{played:true,out:true});
  blue.idx=1;
  const report={mode:'relay',id:'hp-relay',sides:[side('红组',40),side('蓝组',0)],objective:a.relayObjective(g)};
  a.prepareStandings(report);
  a.recordLeaderboard(report);
  assert.deepEqual(json(report.objective.left),[6,3]);
  assert.deepEqual(json(a.S.groups.map(t=>t.played)),[['甲','乙'],['丙']]);
  assert.deepEqual(Object.keys(a.S.points.students),['乙']);
  assert.equal(a.S.points.students.乙.score,25);
  assert.equal(a.S.points.groups.红组.wins,1);
  assert.equal(a.S.points.groups.蓝组.losses,1);
  a.recordLeaderboard(json(report));
  assert.equal(a.S.points.matches,1);
  a.initRelay(g);
  assert.deepEqual(json(g.relay.teams.map(t=>t.runners[0].name)),['甲','丁']);
});

test('All-wrong rounds under both score settings leave leaderboard points and streaks alone',()=>{
  const a=setup();
  a.recordLeaderboard(match('first'));
  const before=json(a.S.points);
  for(const perfectWin of [true,false]){
    a.recordLeaderboard({id:'empty-'+perfectWin,mode:'classic',finish:'score',perfectWin,
      sides:[side('红组',0),side('蓝组',0)]});
  }
  assert.deepEqual(json(a.S.points),before);
});

test('Empty seats and teacher skips do not create losses or participation points',()=>{
  const a=setup();
  const skipped={name:'丁',hits:0,score:0,log:[{right:false,chosen:''}]};
  const r={mode:'multi',id:'idle',sides:[{name:'甲',hits:0,score:0,log:[]},side('乙',10),side('丙',0),skipped]};
  a.prepareStandings(r);a.recordLeaderboard(r);
  const table=a.S.points.students;
  assert.equal(table.甲,undefined);assert.equal(table.丁,undefined);
  assert.equal(table.乙.wins,1);assert.equal(table.丙.losses,1);
});
test('A scoreless round preserves the leaderboard but still rotates relay students who played',()=>{
  const a=setup(),g={};a.initRelay(g);
  const before=json(a.S.points);
  for(const t of g.relay.teams)t.runners[0].played=true;
  for(const mode of ['rush','tug','grid','gomoku','chaos','solo','relay']){
    const r={mode,id:mode,sides:[side('红组',0),side('蓝组',0)],objective:mode==='relay'?a.relayObjective(g):{count:[0,0]}};
    a.prepareStandings(r);a.recordLeaderboard(r);
    assert.deepEqual(json(a.S.points),before);
  }
  assert.deepEqual(json(a.S.groups.map(t=>t.played)),[['甲','乙'],['丙']]);
});
test('Draws reset the streak, preserve its best and count toward win rate',()=>{
  const a=setup();
  a.recordLeaderboard(match('first'));
  a.recordLeaderboard({id:'tie',mode:'classic',sides:[side('红组',10),side('蓝组',10)]});
  const {groups}=a.S.points;
  assert.deepEqual(json(groups.红组),{score:28,wins:1,losses:0,draws:1,streak:0,best:1});
  assert.equal(a.winRateText(groups.红组),'1胜 1平 0负 · 50%');
  assert.equal(groups.蓝组.losses,1);
  assert.equal(groups.蓝组.draws,1);
});

test('Relay only credits actual runners and records team draws without losses',()=>{
  const a=setup();
  const game={};
  a.initRelay(game);
  for (const team of game.relay.teams) {
    team.bounty=1;
    Object.assign(team.runners[0],{played:true,wins:1,bounty:2});
  }
  assert.deepEqual(json(a.S.groups.map(g=>g.played)),[['甲'],[]]);
  a.recordLeaderboard({mode:'relay',id:'turn',sides:[side('红组',5),side('蓝组',5)],
    objective:a.relayObjective(game)});
  const {students,groups}=a.S.points;
  assert.deepEqual(Object.keys(students),['乙','丙']);
  assert.equal(students.乙.score,25);
  assert.equal(students.丙.draws,1);
  assert.equal(students.丙.losses,0);
  assert.equal(groups.红组.score,15);
  assert.equal(groups.蓝组.draws,1);
  assert.deepEqual(json(a.S.groups.map(g=>g.played)),[['甲','乙'],['丙']]);
});

test('Inactive matches, duplicate objects and replayed report IDs never inflate standings',()=>{
  const a=setup();
  a.recordLeaderboard({mode:'classic',id:'zero',sides:[{score:0,log:[]},{score:0,log:[]}]});
  assert.equal(a.S.points.matches,0);
  const report=match('once');
  a.recordLeaderboard(report);
  a.recordLeaderboard(report);
  a.recordLeaderboard(json(report));
  const b=setup(json(a.S.points));
  b.recordLeaderboard(json(report));
  assert.equal(b.S.points.matches,1);
  assert.equal(b.S.points.recent.length,1);
  assert.equal(b.S.points.groups.红组.wins,1);
  const anonymous=match(undefined);
  b.recordLeaderboard(anonymous);
  b.recordLeaderboard(anonymous);
  assert.equal(b.S.points.matches,2);
});

test('Skipping every question and watching the AI answer alone do not award points',()=>{
  const a=setup();
  const skipped={name:'甲',score:0,hits:0,log:[{chosen:'',right:false}]};
  a.recordLeaderboard({id:'skipped',mode:'classic',sides:[skipped,skipped]});
  a.recordLeaderboard({id:'only-ai',mode:'solo',sides:[skipped,side('电脑',20)]});
  assert.equal(a.S.points.matches,0);
  a.recordLeaderboard({id:'wrong',mode:'classic',sides:[{...skipped,log:[{chosen:'B',right:false}]},skipped]});
  assert.equal(a.S.points.matches,1);
});

test('Storage failure rolls back a manual adjustment, group rename and season reset',()=>{
  const a=setup({groups:{红组:12}});
  const before=json(a.S);
  a.ui.full=true;
  a.act.lbAdjG('红组:5');assert.deepEqual(json(a.S),before);
  a.act.manageGroups();a.input('gname',0,'新组');a.act.lbSaveGroups();
  assert.deepEqual(json(a.S),before);
  a.act.lbClear();a.ui.yes();assert.deepEqual(json(a.S),before);
});

test('Season confirmation clears scores only, preserves roster and history, and keeps duplicate protection',()=>{
  const a=setup();
  const roster=json(a.S.groups),history=json(a.S.history);
  a.recordLeaderboard(match('old'));
  a.addStudentPoint('甲',5);
  a.act.lbClear();a.ui.no();
  assert.equal(a.S.points.season,1);
  assert.equal(a.S.points.matches,1);
  assert.equal(a.ui.saves,0);
  a.act.lbClear();a.ui.yes();
  assert.equal(a.ui.saves,1);
  assert.equal(a.S.points.season,2);
  assert.equal(a.S.points.groups.红组.score,0);
  assert.equal(a.S.points.recent.length,0);
  assert.deepEqual(Object.keys(a.S.points.students),[]);
  assert.deepEqual(json(a.S.groups),roster);
  assert.deepEqual(json(a.S.history),history);
  a.recordLeaderboard(match('old'));
  assert.equal(a.S.points.matches,0);
  a.recordLeaderboard(match('new'));
  assert.equal(a.S.points.matches,1);
});

test('Tied leaders share first place in a multiplayer match while lower places lose',()=>{
  const a=setup();
  a.recordLeaderboard({mode:'multi',id:'3',sides:[side('甲',20),side('乙',10),side('丙',20)]});
  const rows=a.sortedEntries('students');
  assert.deepEqual(json(rows.map(r=>[r.name,r.rank,r.draws,r.losses])),[
    ['甲',1,1,0],['丙',1,1,0],['乙',3,0,1]
  ]);
  a.act.hkSwitch('students');
  assert.equal((a.ui.body.match(/NO\.1/g)||[]).length,2);
});
test('Wardrobe uses the shared class points once, excluding guests, missed buzzers and scoreless rounds',()=>{
 const a=setup();a.S.classes=[{id:'a',label:'一班'},{id:'b',label:'二班'}];
 function settle(id,values,room='a',temporary=false){
  const sides=values.map((score,i)=>({name:['同学·01','同学·02','同学·03','同学·04'][i],classId:room,
   score:score??0,log:score===null?[{missed:true}]:[{right:score>0,chosen:'A'}],hits:Number(score>0)}));
  const report={id,mode:'silk',individual:true,sides,temporary,objective:{rush:values.length===2}};
  a.prepareStandings(report);a.recordLeaderboard(report);a.recordLeaderboard(json(report));
 }
 const records=a.S.points.students;
 settle('guests',[10,20],'',true);settle('empty',[0,0]);assert.equal(Object.keys(records).length,0);
 settle('tie',[20,20,10,null]);settle('race',[10,null],'b');
 const read=(c,n)=>records['@class:'+JSON.stringify([c,'同学·0'+n])];
 assert.equal(Object.keys(records).length,4);
 for(const i of [1,2]){assert.equal(read('a',i).draws,1);assert.equal(read('a',i).score,7)}
 assert.equal(read('a',3).losses,1);assert.equal(read('a',3).score,6);
 assert.equal(read('b',1).wins,1);assert.equal(read('b',1).score,21);
 assert.equal(read('a',4),undefined);assert.equal(read('b',2),undefined);
});

test('Score ties use wins then fewer losses, exact ties share a rank and unplayed entries have no rank',()=>{
  const a=setup({students:{
    one:{score:12,wins:2,losses:1},two:{score:12,wins:1,losses:2},
    three:{score:12,wins:1,losses:1},four:{score:12,wins:1,losses:1},zero:0
  }});
  assert.deepEqual(json(a.sortedEntries('students').map(r=>[r.name,r.rank])),[
    ['one',1],['three',2],['four',2],['two',4],['zero',0]
  ]);
});

test('Members with draws or losses still rank above unplayed entries after a score adjustment to zero',()=>{
  const a=setup({students:{未上场:0,平:{score:1,draws:1},负:{score:1,losses:1}}});
  a.act.lbAdjS('平:-1');a.act.lbAdjS('负:-1');
  assert.deepEqual(json(a.sortedEntries('students').map(r=>[r.name,r.rank])),[['平',1],['负',2],['未上场',0]]);
});

test('Manual adjustments preserve embedded colons, clamp to zero and reject unknown entries or unsupported amounts',()=>{
  const a=setup({students:{'甲:01':1},groups:{'A:B:组':3}});
  a.act.lbAdjS('甲:01:5');a.act.lbAdjG('A:B:组:1');
  a.act.lbAdjS('甲:01:7');a.act.lbAdjG('未知:5');
  assert.equal(a.ui.saves,2);
  assert.equal(a.S.points.students['甲:01'].score,6);
  assert.equal(a.S.points.groups['A:B:组'].score,4);
  assert.equal(a.S.points.groups.未知,undefined);
  assert.equal(a.S.points.matches,0);
  a.act.lbAdjG('红组:-1');
  assert.equal(a.S.points.groups.红组.score,0);
});

test('Editing or splitting groups and cancelling leaves scores, students and turns unmodified',()=>{
  const a=setup({groups:{红组:18,蓝组:3}});
  const before=json(a.S);
  a.act.manageGroups();
  a.input('gname',0,'新组');
  a.input('gmems',0,'甲\n新同学');
  a.act.lbResetPlayed();
  a.act.lbSplitN('8');
  a.ui.close();
  a.act.manageGroups();
  assert.match(a.ui.body,/value="红组"/);
  assert.doesNotMatch(a.ui.body,/新同学/);
  assert.deepEqual(json(a.S),before);
  assert.equal(a.ui.saves,0);
});

test('Reject duplicate group or student names and score collisions, then save a valid two-way rename atomically',()=>{
  const a=setup({groups:{红组:18,蓝组:3,历史队:9}});
  const before=json(a.S);
  a.act.manageGroups();
  a.input('gname',0,'蓝组');
  a.act.lbSaveGroups();
  assert.match(a.ui.message,/重复/);
  a.input('gname',0,'历史队');
  a.act.lbSaveGroups();
  assert.match(a.ui.message,/成绩/);
  a.input('gname',0,'蓝组');a.input('gname',1,'红组');
  a.input('gmems',0,'甲\n丙');
  a.act.lbSaveGroups();
  assert.match(a.ui.message,/丙.*重复/);
  assert.deepEqual(json(a.S),before);
  assert.equal(a.ui.saves,0);
  a.input('gmems',0,'乙\n戊');
  a.act.lbSaveGroups();
  assert.equal(a.ui.saves,1);
  assert.equal(a.S.points.groups.蓝组.score,18);
  assert.equal(a.S.points.groups.红组.score,3);
  assert.equal(a.S.points.groups.历史队.score,9);
  assert.deepEqual(json(a.S.groups[0].played),[]);
  assert.deepEqual(json(a.S.groups[0].members),['乙','戊']);
});

test('Class identities separate identical names and survive reload and manual adjustment',()=>{
  const a=setup();
  a.S.classes=[{id:'A',label:'一班'},{id:'B',label:'二班'}];
  for(const classId of ['A','B']){
    const sides=[{...side('同学',10),classId},{...side('另一人',0),classId}];
    a.recordLeaderboard({id:classId,mode:'random',sides});
    a.recordLeaderboard({id:'team'+classId,mode:'classic',sides});
  }
  const b=setup(json(a.S.points));
  const first=b.sortedEntries('students').find(r=>r.name==='同学 · 一班');
  b.act.lbAdjS(first.key+':5');
  assert.equal(b.sortedEntries('students').find(r=>r.name==='同学 · 一班').score,26);
  assert.equal(b.sortedEntries('students').find(r=>r.name==='同学 · 二班').score,21);
  assert.equal(b.sortedEntries('groups').filter(r=>r.name.startsWith('同学 · ')).length,2);
});

test('A 3 vs 1 roster starts 1 vs 1 without consuming absent runners',()=>{
  const a=setup(),game={};
  a.S.groups[0].members=['甲','乙','戊'];
  a.S.groups[1].members=['丙'];
  a.initRelay(game);
  assert.deepEqual(json(game.relay.teams.map(t=>t.runners.map(r=>r.name))),[['乙'],['丙']]);
  assert.deepEqual(json(a.S.groups.map(g=>g.played)),[['甲'],[]]);
});

test('Season match counter is independent from the capped list of recent results',()=>{
  const a=setup();
  for(let n=0;n<52;n++)a.recordLeaderboard(match('r'+n));
  assert.equal(a.S.points.matches,52);
  assert.equal(a.S.points.recent.length,10);
  assert.equal(setup(json(a.S.points)).S.points.matches,52);
});

test('Switch classes, sync the roster and cancel without losing team names or rotations',()=>{
  const a=setup();
  a.S.classes=[{id:'a',label:'一班',people:['甲','乙','丙','丁']},
    {id:'b',label:'二班',people:['甲','小林']},{id:'c',label:'空班',people:[]}];
  const pick=i=>{
    const el=a.$('#lbClassPick');
    el.value=String(i);el.onchange();
  };
  a.act.manageGroups();pick(0);
  a.input('gname',0,'追风');a.act.lbSaveGroups();
  a.S.groups[0].played=['甲'];
  a.act.manageGroups();pick(1);a.act.lbSaveGroups();
  assert.equal(a.S.lastClass,'b');
  assert.equal(a.S.useGroups,true);
  a.S.classes[0].people=['甲','乙','丁','新生'];
  a.act.manageGroups();pick(0);a.act.lbSyncClass();a.ui.close();
  assert.equal(a.S.groups[0].classId,'b');
  a.act.manageGroups();pick(0);pick(2);
  assert.equal(a.$('#lbClassPick').value,'0');
  a.act.lbSaveGroups();
  assert.equal(a.S.groups[0].name,'追风');
  assert.deepEqual(json(a.S.groups[0].members),['甲','丙']);
  a.act.manageGroups();a.act.lbSyncClass();a.act.lbSaveGroups();
  assert.deepEqual(json(a.S.groups[0].members),['甲','新生']);
  assert.deepEqual(json(a.S.groups[0].played),['甲']);
  a.act.manageGroups();pick(1);a.ui.full=true;a.act.lbSaveGroups();
  assert.equal(a.S.lastClass,'a');
  assert.equal(a.S.groups[0].classId,'a');
  a.ui.full=false;a.act.lbSaveGroups();
  assert.equal(a.S.groups[0].classId,'b');
});

test('Temporary teams cannot claim matching fixed names or consume relay places',()=>{
  const a=setup(),g={};
  a.initRelay(g);
  const before=json(a.S);
  for(const t of g.relay.teams)t.runners[0].played=true;
  a.recordLeaderboard({...match('friendly'),temporary:true});
  a.recordLeaderboard({...match('friendly-relay'),mode:'relay',temporary:true,objective:a.relayObjective(g)});
  assert.deepEqual(json(a.S),before);
});

test('Ranked temporary rosters are distinct, persist after reload, and leave fixed rotations alone',()=>{
  const a=setup(),g={};
  const groups=json(a.S.groups);
  const trial={...match('temp-one'),temporary:true,tempSeries:1};
  a.recordLeaderboard(trial);a.recordLeaderboard(json(trial));
  a.recordLeaderboard({...trial,id:'rematch'});
  a.recordLeaderboard({...trial,id:'new-red',tempSeries:2});
  assert.equal(a.S.points.matches,3);
  assert.equal(a.S.points.groups.红组.score,0);
  assert.equal(a.S.points.groups['@class:["","红组",1]'].score,44);
  assert.equal(a.S.points.groups['@class:["","红组",2]'].score,22);
  assert.equal(Object.keys(a.S.points.students).length,0);
  a.initRelay(g);
  for(const t of g.relay.teams)t.runners[0].played=true;
  a.recordLeaderboard({...trial,id:'temp-relay',mode:'relay',objective:a.relayObjective(g)});
  assert.deepEqual(json(a.S.groups),groups);
  assert.equal(Object.keys(a.S.points.students).length,2);
  const b=setup(json(a.S.points));
  const row=b.sortedEntries('groups').find(t=>t.name==='红组 · 临时 #1');
  assert.ok(row.score>44);
  b.act.lbAdjG(row.key+':5');
  assert.equal(b.S.points.groups[row.key].score,row.score+5);
  assert.equal(b.S.points.groups.红组.score,0);
});

test('Individual results in dual modes only affect the student leaderboard',()=>{
  const a=setup();
  for(const mode of ['classic','rush','tug','grid','gomoku','chaos']){
    const sides=[{...side('小红',10),classId:'a'},side('小李',0)];
    a.recordLeaderboard({mode,id:mode,individual:true,sides,objective:{winner:0,count:[1,0]}});
  }
  const key='@class:["a","小红"]';
  assert.equal(a.S.points.students[key].wins,6);
  assert.equal(a.S.points.groups[key],undefined);
  assert.equal(a.S.points.groups.小李,undefined);
});

function sampleClass(a,n,id='a'){
  const cls={id,label:'测试班'+id,people:Array.from({length:n},(_,i)=>'同学'+(i+1))};
  a.S.classes=[...(a.S.classes||[]),cls];
  return cls;
}
function enterCount(a,n){
  const input=a.$('#lbCount');
  input.value=String(n);input.oninput();
}
test('Class management keeps its own return target on cancel, save and retry',()=>{
  const a=setup(),first=sampleClass(a,45),second=sampleClass(a,49,'b');
  const returned=[],back=id=>returned.push(id),original=json(a.S.groups);
  a.openClassGroups(first,back);
  a.act.lbSplitN('9');a.ui.close();
  assert.deepEqual(returned,[undefined]);
  assert.deepEqual(json(a.S.groups),original);
  a.openClassGroups(first,back);
  a.$('#lbClassPick').value='1';a.act.lbImportClass();
  a.ui.full=true;a.act.lbSaveGroups();
  assert.equal(returned.length,1);
  assert.deepEqual(json(a.S.groups),original);
  a.ui.full=false;a.act.lbSaveGroups();
  assert.deepEqual(returned,[undefined,second.id]);
  assert.equal(a.S.groups[0].classId,second.id);
  a.act.manageGroups();a.ui.close();
  assert.equal(returned.length,2);
});

test('Without an imported class, preview present numbers and keep the last custom teams',()=>{
  const a=setup();a.S.groups=undefined;
  a.S.numberRange={first:1,last:11,absent:'1-2'};
  a.openClassGroups();a.act.lbSplitN('3');a.act.lbSaveGroups();
  assert.deepEqual(json(a.S.groups.map(g=>g.members.length)),[3,3,3]);
  assert.ok(!a.S.groups.flatMap(g=>g.members).includes('2 号'));
  const saved=json(a.S.groups);
  a.S.numberRange={first:1,last:40,absent:''};
  a.openClassGroups();a.act.lbSaveGroups();
  assert.deepEqual(json(a.S.groups),saved);
});

test('A single-person class gets a roster message and leaves existing teams alone',()=>{
  const a=setup(),only=sampleClass(a,1),before=json(a.S.groups);
  assert.equal(a.openClassGroups(only),false);
  assert.match(a.ui.message,/至少需要 2 人/);
  assert.deepEqual(json(a.S.groups),before);
});

test('Nine groups from 45 students and 12 from 49 stay separate across classes',()=>{
  const a=setup(),one=sampleClass(a,45),two=sampleClass(a,49,'b');
  a.openClassGroups(one);a.act.lbSplitN('9');
  assert.match(a.$('#lbCountHint').textContent,/45 人分 9 组 · 每组 5 人/);
  a.input('gname',8,'九班先锋');a.act.lbSaveGroups();
  assert.deepEqual(json(a.S.groups.map(g=>g.members.length)),Array(9).fill(5));
  const before=json(a.S.groups);
  a.openClassGroups(two);enterCount(a,'１２');
  assert.match(a.$('#lbCountHint').textContent,/1 组 5 人，11 组各 4 人/);
  a.act.lbSaveGroups();assert.match(a.ui.message,/尚未应用/);
  assert.deepEqual(json(a.S.groups),before);
  a.act.lbSplitN();a.act.lbSaveGroups();
  assert.equal(a.S.groups.length,12);
  assert.deepEqual(json(a.S.groups.flatMap(g=>g.members)).sort(),two.people.slice().sort());
  a.openClassGroups(one);a.act.lbSaveGroups();
  assert.deepEqual(json(a.S.groups),before);
});

test('Invalid counts and small rosters cannot silently change an existing grouping',()=>{
  const a=setup();a.act.manageGroups();const before=json(a.S);
  for(const bad of ['','1','0','-4','2.5','1e2','201','99'.repeat(100)]){
    enterCount(a,bad);a.act.lbSplitN();a.act.lbSaveGroups();
    assert.match(a.ui.message,/整数/);assert.equal(a.ui.gmems.length,2);
  }
  enterCount(a,9);a.act.lbSplitN();assert.match(a.ui.message,/最多分 4 组/);
  assert.deepEqual(json(a.S),before);assert.equal(a.ui.saves,0);
  a.ui.close();a.openClassGroups(sampleClass(a,3));
  assert.equal(a.ui.gmems.length,3);enterCount(a,4);a.act.lbExpand();
  assert.equal(a.ui.gmems.length,3);assert.match(a.ui.message,/最多分 3 组/);
  for(let i=0;i<3;i++)a.input('gmems',i,'');
  a.act.lbSplitN('2');assert.match(a.ui.message,/至少输入/);
});

test('Expand a saved lineup without erasing existing turns, and focus bad entries before saving',()=>{
  const a=setup();a.act.manageGroups();enterCount(a,3);a.act.lbExpand();
  a.act.lbSaveGroups();assert.match(a.ui.message,/还没有成员/);assert.equal(a.ui.focus,'[data-gmems="2"]');
  a.input('gmems',2,'乙');a.act.lbSaveGroups();assert.match(a.ui.message,/重复出现/);
  a.input('gmems',0,'甲');a.ui.full=true;a.act.lbSaveGroups();
  assert.equal(a.S.groups.length,2);assert.match(a.ui.message,/未保存/);
  a.ui.full=false;a.act.lbSaveGroups();
  assert.deepEqual(json(a.S.groups.map(g=>g.members)),[['甲'],['丙','丁'],['乙']]);
  assert.deepEqual(json(a.S.groups[0].played),['甲']);
  a.openClassGroups(sampleClass(a,20));a.input('gmems',0,'名单外同学');a.act.lbSaveGroups();
  assert.match(a.ui.message,/不在本班/);assert.equal(a.S.groups.length,3);
});

test('A large split can select the last group, then shrink with two distinct valid relay sides',()=>{
  const a=setup(),cls=sampleClass(a,200);
  a.openClassGroups(cls);enterCount(a,200);a.act.lbSplitN();a.act.lbSaveGroups();
  assert.equal(a.S.groups.length,200);
  assert.deepEqual(json(a.S.groups.flatMap(g=>g.members)).sort(),cls.people.slice().sort());
  a.S.rules.relayLeft='g200';a.S.rules.relayRight='g199';
  const game={};a.initRelay(game);
  assert.deepEqual(json(game.relay.teams.map(t=>t.runners[0].name)),[a.S.groups[199].members[0],a.S.groups[198].members[0]]);
  a.act.manageGroups();a.act.lbSplitN('7');a.act.lbSaveGroups();
  assert.deepEqual([a.S.rules.relayLeft,a.S.rules.relayRight],['g1','g2']);
  assert.deepEqual(json(a.S.groups.map(g=>g.members.length)),[29,29,29,29,28,28,28]);
});

test('Pasted names and non-absent numbers use the requested count and reject duplicates',()=>{
  const a=setup();a.act.manageGroups();enterCount(a,9);a.act.lbPasteSplit();
  assert.equal(a.$('#lbCount').value,'9');
  a.$('#lbPasteArea').value='甲、乙、甲';enterCount(a,2);a.act.lbDoPaste();assert.match(a.ui.message,/重名/);
  a.$('#lbPasteArea').value=Array.from({length:25},(_,i)=>'学生'+i).join('、');
  enterCount(a,5);a.act.lbDoPaste();a.act.lbSaveGroups();
  assert.deepEqual(json(a.S.groups.map(g=>g.members.length)),[5,5,5,5,5]);
  a.S.numberRange={first:1,last:40,absent:'1-4'};
  a.act.manageGroups();enterCount(a,9);a.act.lbNumbers();a.act.lbSaveGroups();
  assert.deepEqual(json(a.S.groups.map(g=>g.members.length)),Array(9).fill(4));
  assert.ok(!a.S.groups.flatMap(g=>g.members).includes('1 号'));
});

test('Relay random draw excludes fully absent teams, and keeps selections with fewer than two eligible teams',()=>{
  const a=setup(),cls=sampleClass(a,12);a.openClassGroups(cls);a.act.lbSplitN('12');a.act.lbSaveGroups();
  cls.progress={absent:a.S.groups.slice(0,10).flatMap(g=>g.members).join('、')};
  a.act.randomRelayPair();assert.deepEqual([a.S.rules.relayLeft,a.S.rules.relayRight],['g11','g12']);
  const saves=a.ui.saves;
  cls.progress.absent+='、'+a.S.groups[10].members[0];a.act.randomRelayPair();
  assert.match(a.ui.message,/不足两队/);assert.equal(a.ui.saves,saves);
  assert.equal(a.S.groups.length,12);
});

test('Fixed teams and relay honor changed number attendance, keeping the original team and turn order',()=>{
  const a=setup();
  a.S.numberRange={first:1,last:6,absent:''};
  a.act.manageGroups();enterCount(a,2);a.act.lbNumbers();a.act.lbSaveGroups();
  const [left,right]=a.S.groups;
  const saved=json(a.S.groups);
  a.S.numberRange={first:1,last:6,absent:'1,2'};
  const game={};a.initRelay(game);
  assert.deepEqual(json(game.relay.teams.map(t=>t.runners.map(x=>x.name))),[['3 号','5 号'],['4 号','6 号']]);
  a.S.numberRange={first:1,last:6,absent:'1,3,5'};
  a.act.randomRelayPair();
  assert.match(a.ui.message,/两队|队伍|两组|足够/);
  a.S.numberRange={first:1,last:6,absent:''};
  const next={};a.initRelay(next);
  assert.deepEqual(json(next.relay.teams.map(t=>t.runners.map(x=>x.name))),[json(left.members),json(right.members)]);
  assert.deepEqual(json(a.S.groups),saved);
});
