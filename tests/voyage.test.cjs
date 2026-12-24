'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=name=>fs.readFileSync(path.join(__dirname,'..','src',name+'.js'),'utf8');
const api=vm.runInNewContext(src('voyage-rules')+'\nvoyageRules');
const plain=v=>JSON.parse(JSON.stringify(v));
const names=n=>Array.from({length:n},(_,i)=>`第${i+1}组`);
const right={chosen:'1',right:true},wrong={chosen:'2',right:false};
function fixture(mode='duo',n=4,teams=2,config={}){
 const testQ={prompt:'2 − 1',answer:'1',options:['1','2'],tag:'数学'};
 const sides=Array.from({length:mode==='duo'?2:1},(_,i)=>({i,questions:Array(n).fill(testQ),log:[],hits:0,score:0,chain:0,best:0,unclaimed:0}));
 const g={mode,goal:n,sides};api.create(g,{names:names(teams),...config});return g;
}
function duo(g,a=right,b=right){assert.ok(api.submit(g,0,a));assert.ok(api.submit(g,1,b))}
function grade(g,marks){
 assert.ok(api.reveal(g));marks.forEach((m,i)=>assert.ok(api.mark(g,i,m)));
 return api.grade(g);
}
test('Journey setup rejects wrong question counts, unknown modes and duplicate team labels',()=>{
 const g=fixture();g.sides[0].questions.pop();assert.equal(api.create(g,{names:names(2)}),false);
 for(const [mode,n,teams,config] of [['unknown',4,2],['duo',1,3],['duo',0,2],['flags',3,1],['flags',1,201],['flags',3,2,{names:['1','1']}],['flags',2,2,{names:['好','  ']}]]){
  assert.equal(fixture(mode,n,teams,config).voyage,undefined);
 }
 assert.equal(fixture('duo',1,2,{seconds:-8,route:33}).voyage.route,1);
});
test('One submitted student remains unscored until the second commits. Withdrawal has no side effects',()=>{
 const g=fixture('duo',1);
 assert.ok(api.submit(g,1,wrong));assert.equal(g.phase,'answer');assert.equal(api.accepts(g,1),false);
 assert.equal(api.submit(g,1,right),false);assert.equal(api.objective(g).stars,0);
 assert.equal(g.sides[1].log.length,0);assert.equal(api.withdraw(g,0),false);assert.ok(api.withdraw(g,1));
 duo(g);assert.equal(g.phase,'feedback');assert.equal(api.submit(g,1,right),false);assert.equal(api.expire(g),false);
 assert.equal(api.objective(g).stars,3);assert.equal(api.objective(g).sync,1);assert.equal(api.objective(g).won,true);
 assert.equal(g.sides[1].best,1);assert.equal(api.next(g),false);
});
test('A rescued star is cooperative credit. First-pass mistakes and the retry stay separate',()=>{
 const g=fixture('duo',2);duo(g,wrong);assert.equal(g.phase,'offer');assert.equal(api.accepts(g,0),false);
 assert.equal(api.withdraw(g,0),false);assert.ok(api.offer(g,true));assert.equal(api.offer(g,true),false);
 assert.equal(api.accepts(g,1),false);assert.equal(api.submit(g,1,wrong),false);assert.equal(api.submit(g,0,right),true);
 const p=g.sides[0],q=p.log[0],o=api.objective(g);assert.equal(q.chosen,'2');assert.equal(q.right,false);
 assert.equal(q.retry,'1');assert.equal(q.helpRight,true);assert.equal(o.hits,1);assert.equal(o.stars,2);
 assert.equal(o.saved,1);assert.equal(o.attempts,2);assert.equal(o.sync,0);assert.equal(p.score,0);
 assert.ok(api.next(g));duo(g,right,wrong);assert.equal(g.phase,'feedback');assert.equal(api.objective(g).available,0);
});
test('Declining a rescue preserves it, a timeout during a rescue spends it, and undo restores it',()=>{
 const g=fixture();duo(g,wrong);assert.ok(api.offer(g,false));assert.equal(g.voyage.tally.available,1);
 assert.ok(api.next(g));assert.ok(api.submit(g,0,right));assert.ok(api.expire(g));assert.equal(g.phase,'offer');
 assert.ok(api.offer(g,true));assert.ok(api.expire(g));assert.equal(g.voyage.tally.available,0);
 const q=g.sides[1].log[1];assert.equal(q.helpTimeout,true);assert.equal(q.timeout,true);assert.equal(q.helpRight,false);
 assert.ok(api.undo(g));assert.equal(api.undo(g),false);assert.equal(g.phase,'answer');assert.equal(g.voyage.step,1);
 assert.equal(g.voyage.tally.available,1);assert.equal(g.sides[0].hits,0);assert.equal(g.sides[1].best,1);
 assert.equal(g.sides[1].log.length,1);assert.ok(api.expire(g));assert.equal(g.sides[1].log[1].timeout,true);
});
test('Two joint hits earn one lantern, two is the cap and skipping a round never awards one',()=>{
 const g=fixture('duo',6);for(let n=0;n<4;n++){
  duo(g);assert.equal(g.voyage.tally.available,n===0?1:2);assert.ok(api.next(g));
 }
 assert.ok(api.skip(g));assert.equal(api.objective(g).need,8);assert.equal(api.objective(g).sync,4);
 assert.ok(api.next(g));duo(g,wrong,wrong);assert.equal(g.voyage.tally.available,2);
 assert.equal(api.objective(g).won,true);assert.equal(api.objective(g).played,5);
});
test('Early finish can keep one submitted answer without inventing a mistake for its partner',()=>{
 const g=fixture('duo',1,2,{route:0});assert.equal(api.resolveDuo(g),false);api.submit(g,0,right);assert.ok(api.resolveDuo(g));
 assert.equal(g.sides[1].unclaimed,1);assert.equal(g.sides[1].log[0].missed,true);assert.equal(g.sides[0].hits,1);
 assert.equal(api.objective(g).attempts,1);assert.equal(api.objective(g).won,false);assert.equal(api.resolveDuo(g),false);
 const none=fixture('duo',1);api.skip(none);assert.equal(api.objective(none).won,false);assert.equal(api.objective(none).played,0);
});
test('Each route is reachable and its threshold is monotone for every supported question count',()=>{
 for(let n=1;n<=5000;n++){
  const [a,b,c]=api.routes.map((_,i)=>api.target(n,i));assert.ok(a===n&&a<=b&&b<=c&&c<=3*n);
  for(let j=0;j<3;j++)assert.ok(api.target(n,j)>api.target(n-1,j));
 }
});
test('Nine teams share one answer log. Simultaneous winners share first, all inactive teams are unranked',()=>{
 const g=fixture('flags',1,9);assert.ok(api.raise(g,0));assert.ok(api.raise(g,4));
 assert.ok(grade(g,[1,0,1,-1,1,1,1,0,1]));const {order,attempts,hits}=api.objective(g);
 assert.equal(attempts,8);assert.equal(hits,6);assert.equal(g.sides.length,1);
 assert.equal(g.sides[0].log[0].signal,'+NY-+YYNY');assert.equal(g.sides[0].log[0].right,false);
 assert.deepEqual(plain(order.map(t=>t.rank)),[1,1,3,3,3,3,7,7,null]);assert.equal(order[0].i,0);assert.equal(order[1].i,4);
 assert.equal(order.at(-1).i,3);assert.equal(api.grade(g),false);assert.equal(api.raise(g,1),false);
});
test('Raises lock at reveal. Sitting out saves the sail, a failed attempt consumes it. Corrections never double charge',()=>{
 const g=fixture('flags',2,3);api.raise(g,0);api.raise(g,1);assert.equal(api.raise(g,3),false);
 assert.ok(grade(g,[-1,0,1]));assert.equal(g.sides[0].log[0].signal,'-!Y');
 assert.equal(g.voyage.ships[0].used,false);assert.equal(g.voyage.ships[1].used,true);
 assert.ok(api.undo(g));assert.equal(g.phase,'mark');assert.equal(api.raise(g,2),false);assert.equal(g.voyage.ships[1].used,false);
 assert.ok(api.bulk(g,'all'));assert.ok(api.grade(g));assert.equal(g.sides[0].log[0].signal,'-+Y');
 assert.equal(g.voyage.ships[1].flags,2);assert.equal(g.voyage.ships[0].answered,0);
 assert.ok(api.next(g));assert.ok(api.raise(g,0));assert.equal(api.raise(g,1),false);
 assert.ok(grade(g,[1,1,0]));assert.equal(g.voyage.ships[1].flags,3);assert.equal(g.sides[0].score,6);
});
test('Bulk selection preserves excluded teams. All wrong has no winner. No participants cannot be graded',()=>{
 const g=fixture('flags',2,24);assert.equal(api.bulk(g,'all'),false);assert.ok(api.expire(g));assert.equal(g.phase,'mark');
 assert.equal(api.mark(g,2,7),false);assert.equal(api.mark(g,-1,1),false);assert.equal(api.mark(g,1.5,1),false);
 for(let i=0;i<24;i++)api.mark(g,i,-1);
 api.bulk(g,'all');assert.equal(api.grade(g),false);api.mark(g,0,0);api.bulk(g,'invert');assert.equal(g.voyage.marks[0],1);
 api.bulk(g,'none');assert.ok(api.grade(g));assert.equal(api.objective(g).attempts,1);
 assert.ok(api.objective(g).order.every(t=>t.rank===null));assert.ok(api.next(g));assert.ok(api.skip(g));
 assert.equal(api.objective(g).played,1);assert.equal(api.objective(g).skipped,1);
});
test('A full 200-group session keeps exactly one character per group and question. The source deck stays immutable',()=>{
 const n=5000,count=200,g=fixture('flags',n,count);const row=g.sides[0].questions[0];Object.freeze(row.options);Object.freeze(row);
 for(let j=0;j<n;j++){
  if(!j)for(let i=1;i<count;i+=2)api.raise(g,i);
  api.reveal(g);api.bulk(g,'all');assert.ok(api.grade(g));if(j<n-1)assert.ok(api.next(g));
 }
 const o=api.objective(g);assert.equal(o.attempts,count*n);assert.equal(o.hits,o.attempts);
 assert.equal(o.order[0].flags,n+1);assert.equal(o.order.at(-1).flags,n);assert.equal(g.sides[0].score,count*n+count/2);
 assert.equal(g.sides[0].log.reduce((n,q)=>n+q.signal.length,0),count*n);
 assert.equal(row.chosen,undefined);
});

test('A skipped reveal restores judgment and sails on undo. An unrevealed skip allows sailing again',()=>{
 const g=fixture('flags',2,4);
 assert.ok(api.raise(g,0));assert.ok(api.raise(g,1));assert.ok(api.skip(g));
 assert.ok(api.undo(g));assert.equal(g.phase,'answer');assert.deepEqual([...g.voyage.raised],[0,1]);
 assert.ok(api.reveal(g));assert.ok(api.mark(g,0,1));assert.ok(api.mark(g,3,-1));
 assert.ok(api.skip(g));assert.ok(api.undo(g));assert.equal(g.phase,'mark');
 assert.deepEqual([...g.voyage.raised],[0,1]);assert.deepEqual([...g.voyage.marks],[1,0,0,-1]);
 assert.equal(api.raise(g,0),false);assert.ok(api.grade(g));assert.equal(g.sides[0].log[0].signal,'+!N-');
 assert.equal(api.objective(g).skipped,0);assert.equal(api.objective(g).attempts,3);
});
// The standalone teacher workbench has report data but no arena or rig assets.
const reports=vm.runInNewContext([src('mode-info'),src('report'),src('history'),
 '({reportRows,reportIndex,resultTitle,resultDetail,duoMissing,attempts})'].join('\n'),{act:{}});
function restored(g,reason='答题结束'){
 return plain({mode:g.mode,name:'课堂测试',date:1800000000000,seconds:35.4,goal:g.goal,reason,
  objective:api.objective(g),sides:g.sides.map((p,i)=>({...p,questions:undefined,name:names(2)[i]}))});
}
test('Sufficient stars cannot award passage on one submission. The teacher and CSV distinguish an unclaimed seat',()=>{
 const g=fixture('duo',1,2,{route:0});assert.ok(api.submit(g,0,right));assert.ok(api.resolveDuo(g));
 const r=restored(g,'老师结算'),o=r.objective;assert.equal(o.stars,o.need);assert.equal(o.won,false);
 assert.ok(reports.duoMissing(o));assert.equal(reports.attempts(r.sides[1]),0);
 assert.match(reports.resultTitle(r),/未交卷/);assert.equal(reports.reportIndex(r).wrong.length,0);
 const rows=[...reports.reportRows(r)];assert.match(rows[1][3],/未交卷/);assert.equal(rows.length,9);
 assert.equal(rows[5][2],0);assert.equal(rows[8][1],'第1组');
});
test('History retains first-pass feedback and the extra star, excluding skipped and unsubmitted answers',()=>{
 const g=fixture('duo',3,2,{route:0});duo(g,right,wrong);assert.ok(api.offer(g,true));assert.ok(api.submit(g,1,right));
 assert.ok(api.next(g));assert.ok(api.skip(g));assert.ok(api.next(g));duo(g);
 const r=restored(g),index=reports.reportIndex(r);assert.equal(index.all.length,4);assert.equal(index.wrong.length,1);
 assert.equal(r.objective.won,true);assert.ok(!reports.duoMissing(r.objective));assert.match(reports.resultTitle(r),/通关/);
 const rows=[...reports.reportRows(r)];assert.deepEqual(plain(rows[1].slice(4,11)),[2,1,5,2,1,1,1]);
 assert.deepEqual(plain(rows[9].slice(3,9)),['2','否','否','1','是','1']);assert.equal(rows.length,12);
});
test('Ranked flags export in score order and per-question signals always retain the original group order',()=>{
 const g=fixture('flags',3,5);assert.ok(api.raise(g,2));assert.ok(api.raise(g,4));assert.ok(grade(g,[0,1,1,-1,0]));
 assert.ok(api.next(g));assert.ok(api.skip(g));assert.ok(api.next(g));assert.ok(grade(g,[1,1,1,-1,1]));
 const r=restored(g),rows=[...reports.reportRows(r)];
 assert.equal(reports.reportIndex(r).wrong.length,1);assert.equal(reports.resultTitle(r),'第3组 · 夺旗冠军');
 assert.match(reports.resultDetail(r),/各组答对 6 \/ 8/);assert.deepEqual(plain(rows[4]),[1,'第3组',3,2,2,'是']);
 assert.deepEqual(plain(rows[8]),['','第4组',0,0,0,'否']);assert.deepEqual(plain(rows[10].slice(7)),names(5));
 assert.deepEqual(plain(rows[11].slice(7)),['答错','答对','扬帆答对','不参加','扬帆答错']);
 assert.equal(rows.length,13);assert.equal(rows[12][0],3);
});
