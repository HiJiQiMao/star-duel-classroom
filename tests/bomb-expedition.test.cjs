'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=['mode-info','boss-lobby','boss','expedition','bomb','rich'].map(file=>fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8')).join('\n');
function make(extra={}){
 const ctx={act:{},S:{classes:[]},document:{hidden:false},window:{},idxList:n=>Array.from({length:n},(_,i)=>i),
  shuffle:input=>[...input].reverse(),starterById:{get:id=>({name:id})},...extra};
 ctx.raidSeconds=vm.runInNewContext(source+'\nraidSeconds',ctx);return ctx;
}
test('Bomb random handoffs cover a full rotation and never repeat at the boundary',()=>{
 const a=make();
 for(const n of [2,3,9,40,200]){
  const b={pass:'random',list:Array(n),index:-1,pool:[]};
  for(let round=0;round<4;round++){
   const seen=new Set();
   for(let i=0;i<n;i++){
    const next=a.bombNext(b);assert.notEqual(next,b.index);seen.add(next);b.index=next;
   }
   assert.equal(seen.size,n);
  }
  b.pass='order';b.index=n-1;assert.equal(a.bombNext(b),0);
 }
});
test('Bomb applies a saved text choice after reorder and disables a removed preset',()=>{
 const a=make({ensureClassroomMeta(){},ensureRewards(){},numberRange:()=>({first:1,last:4,list:['1号','2号','4号']}),norm:s=>s});
 const s=a.S;s.bombSettings={source:'numbers',penalty:'讲笑话'};s.rewards={lose:['讲笑话','唱歌','唱歌']};
 s.rewards.lose.reverse();assert.equal(a.bombOptions().penalty,'讲笑话');s.rewards.lose.pop();assert.equal(a.bombOptions().penalty,false);
 s.bombSettings.penalty=null;assert.equal(a.bombOptions().penalty,null);
 assert.equal(a.bombReady(a.bombOptions(),true),true);assert.equal(a.bombReady({source:{},list:['1号']},true),false);
});
test('Bomb clock excludes feedback, selection and pauses. Objective excludes private draws',()=>{
 const a=make(),g={phase:'answer',goal:5,elapsed:8500,limit:30000,sides:[{hits:3}],bomb:{seconds:30,passes:3,remaining:21500,list:['乙'],index:0,draw:'私有'}};
 assert.equal(a.bombDuration(g),8500);g.limit=Infinity;g.elapsed+=7200;
 for(const phase of ['wait','handoff']){g.phase=phase;assert.equal(a.bombDuration(g),8500)}
 const o=a.bombObjective(g);assert.equal(o.holder,'乙');assert.ok(!JSON.stringify(o).includes('私有'));assert.equal(o.defused,false);
 g.sides[0].hits=5;assert.equal(a.outcome({mode:'bomb',objective:a.bombObjective(g)}),'all');
});
test('Raid locks and best stars are scoped by class, manual roll and number range',()=>{
 const a=make(),c={id:'a'};a.raidSave(c,4,3);assert.equal(a.raidRecord(c).chapter,0);
 for(let i=1;i<=5;i++){a.raidSave(c,i,3);a.raidSave(c,i,1);assert.equal(a.raidRecord(c).stars[i],3)}
 const other={id:'b'},numbers={byId:true,first:1,last:40};
 for(const item of [other,null,numbers])assert.equal(a.raidRecord(item).unlocked(2),false);
 a.raidSave(numbers,1,1);assert.equal(a.raidRecord({...numbers,last:41}).unlocked(2),false);
 a.raidSave(c,0);assert.equal(a.raidRecord(c).chapter,0);assert.equal(a.raidRecord(c).stars[5],3);
});
test('All five encounters remain winnable with a perfect run even in a one-question bank',()=>{
 const a=make();
 for(let level=0;level<3;level++)for(const goal of [1,2,3,4,5,10,15,64,200])for(let chapter=1;chapter<=5;chapter++){
  a.raidSave(null,chapter,3);const max=a.bossMax(goal,level),raid=a.raidSetup(null,goal);
  const b={max,left:max,raid,hero:{id:'ally',name:'test'},roll:{used:[]}},p={hits:0,log:[],chain:0};
  const g={boss:b,sides:[p],limit:chapter===3?a.raidSeconds(goal)*1000:Infinity,elapsed:0};
  while(b.left&&p.hits<goal){
   const hit=a.raidStrike(b,p,true);assert.ok(hit.damage>0&&hit.damage<=b.left);assert.equal(hit.damage,hit.gain);
   b.left-=hit.damage;p.hits++;p.chain++;p.log.push(hit);a.raidCommit(g,{...hit,right:true},{});
  }
  assert.equal(b.left,0);assert.equal(a.raidRating(g),3);
 }
});
test('Raid stars count skips, preserve rating thresholds and require a victory',()=>{
 const a=make(),p={log:Array(5),hits:4},g={sides:[p],boss:{left:1}};
 assert.equal(a.raidRating(g),0);g.boss.left=0;assert.equal(a.raidRating(g),2);p.hits=3;assert.equal(a.raidRating(g),1);
});
test('Raid freeze, mirror, time penalty and accumulated team attack alter actual strikes',()=>{
 const a=make(),r={chapter:1,charge:3},b={raid:r,hero:{name:'甲'},max:80,left:80,roll:{used:[]}},p={chain:0,hits:0},g={sides:[p],boss:b,limit:30000,elapsed:4900};
 a.raidCommit(g,{right:false},{});assert.equal(a.raidStrike(b,p,true).damage,6);p.chain=2;a.raidCommit(g,{right:true},{});assert.equal(r.frozen,false);
 r.chapter=2;r.mirror='hit';p.chain=0;assert.equal(a.raidStrike(b,p,true).damage,18);a.raidCommit(g,{right:true},{});assert.equal(a.raidStrike(b,p,true).damage,10);
 r.chapter=3;const move=a.raidMove(g);a.raidCommit(g,{right:false},move);assert.equal(g.limit,25000);g.elapsed+=1000;a.raidUndo(g,move);assert.equal(g.limit,31000);
 r.chapter=5;p.hits=2;assert.equal(a.raidStrike(b,p,true).action,'assist');assert.equal(a.raidStrike(b,p,true).damage,20);
});
test('Raid group rotation supports 9+ groups, unassigned students and reversible armor',()=>{
 const a=make(),groups=Array.from({length:12},(_,i)=>'组'+i),members=new Map(groups.map((_,i)=>[i,i]));
 const b={raid:{chapter:4,groups,members,nextGroup:0,armor:new Set()},roll:{eligible:a.idxList(13),used:[],last:-1},pick:0};
 const g={boss:b,limit:Infinity,elapsed:0};
 for(let i=0;i<12;i++){
  b.pick=a.raidDeal(b)[0];assert.equal(b.pick,i);
  const old=a.raidMove(g);a.raidCommit(g,{right:true},old);b.roll.used.push(i);assert.equal(b.raid.armor.size,i+1);
  a.raidUndo(g,old);assert.equal(b.roll.used.length,i);assert.equal(b.raid.armor.size,i);
  a.raidCommit(g,{right:true},{});b.roll.used.push(i);
 }
 assert.equal(a.raidDeal(b)[0],12);
});
test('Warmup defers image reads, shares decoded pixels and invalidates abandoned jobs',()=>{
 let reads=0;const jobs=[],img={},images={get next(){reads++;return 'original'}};
 const a=make({Image:class{},deck:()=>({images}),window:{requestIdleCallback:f=>jobs.push(f)}});
 const p={i:0,questions:[{},{pic:'next'}],log:[]},other={...p,i:1};a.game={sides:[p,other],state:'play'};
 for(let i=0;i<100;i++)a.warmProblem(p,0);
 a.warmProblem(other,0);assert.equal(reads,0);assert.equal(jobs.length,2);jobs.forEach(f=>f());assert.equal(reads,1);
 a.showArt({querySelector:()=>({replaceWith:e=>{img.src=e.src}})},images,'next');assert.equal(img.src,'original');assert.equal(reads,1);
 a.warmProblem(p,0);a.cancelProblemWarmup(p);jobs[2]();assert.equal(reads,1);
});
test('Number groups in both modes skip absent groups without editing saved membership',()=>{
 const names=Array.from({length:12},(_,i)=>(i+1)+' 号');
 const groups=names.map((name,i)=>({name:`第${i+1}组`,classId:'',members:[name]}));
 const list=names.slice(3),range={first:1,last:12,list};
 const a=make({ensureClassroomMeta(){},ensureRewards(){},numberRange:()=>range,groupSource:()=>'',storedGroups:()=>groups});
 a.S.groups=groups;a.S.bombSettings={source:'g:'};
 const c={id:'@boss-numbers',byId:true,people:names,first:1,last:12};
 for(let i=1;i<=4;i++)a.raidSave(c,i,3);
 const r=a.raidSetup(c,12);
 assert.equal(r.groups.length,9);assert.deepEqual([...r.groups],groups.slice(3).map(g=>g.name));
 assert.deepEqual([...a.bombOptions().list],[...r.groups]);assert.equal(r.members.get(3),0);assert.equal(r.members.has(1),false);
 assert.equal(a.presentNumberGroups(groups,{list:[]}).length,0);
 assert.equal(a.presentNumberGroups([{members:['1 号']}],range),null);
 assert.equal(a.presentNumberGroups([{classId:'',members:['学生甲']}],range),null);
 assert.equal(a.presentNumberGroups([{classId:'a',members:['1 号']}],range),null);
 range.list=names;assert.equal(a.bombOptions().list.length,12);assert.equal(groups[0].members.length,1);
});
test('Saved number and manual roll choices take precedence over a previously selected class',()=>{
 const a=make({numberRange:()=>({first:1,last:2,absent:''}),drawNames:()=>({list:['1 号','2 号']})});
 const saved={classes:[{id:'a',people:['甲']}],lastClass:'a'};
 assert.equal(a.bossClass(saved).id,'a');
 assert.equal(a.bossClass({...saved,expeditionSource:'numbers'}).byId,true);
 assert.equal(a.bossClass({...saved,expeditionSource:'manual'}),null);
});
test('The final charge label agrees with the full meter only during a successful strike',()=>{
 const a=make(),p={hits:3,log:[{right:true}]},b={left:15,raid:{chapter:5,charge:3}};
 const status=phase=>a.raidHint(b,p,a.raidMeter(p,3,p.hits,phase));
 assert.match(status('wait'),/3 \/ 3/);assert.match(status('think'),/0 \/ 3/);
 p.log.push({right:false});assert.match(status('wait'),/0 \/ 3/);
});
test('A missing desktop picture does not break review, and reopening retries the original',()=>{
 let connected=false;
 const a=make({esc:s=>s,deckById:()=>({images:{get art(){if(!connected)throw Error('offline drive');return 'original.png'}}})});
 const read=()=>a.reportArt({pic:'art'},{deckId:'test'});
 assert.match(read(),/暂时无法读取/);connected=true;assert.match(read(),/src="original.png"/);
 assert.equal(a.reportArt({},{}),'');
});

test('Frozen ice reduces the first breaking hit and single-question mirrors stay closed',()=>{
 const a=make(),r={chapter:1,charge:3,frozen:true},b={raid:r,hero:{name:'甲'},max:80,left:80,roll:{used:[]}},p={chain:1,hits:1},g={sides:[p],boss:b,limit:Infinity,elapsed:0};
 assert.equal(a.raidStrike(b,p,true).damage,6);a.raidCommit(g,{right:true},{});assert.equal(r.frozen,true);p.chain=2;p.hits=2;assert.equal(a.raidStrike(b,p,true).damage,15);a.raidCommit(g,{right:true},{});assert.equal(r.frozen,false);
 const b2={left:20,raid:{chapter:2,mirror:''}},g2={boss:b2,goal:1,state:'play'};assert.doesNotThrow(()=>a.raidMirror(g2));
});


 test('The handoff mode is presented as 击鼓传花 everywhere teachers see it',()=>{
 const visible=['bomb.js','boss-lobby.js','fun.js','mode-info.js','classroom.js','draw.js','modes.js','report.js']
  .map(file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8')).join('\n');
 assert.match(visible,/击鼓传花/);
 assert.doesNotMatch(visible,/炸弹传递|限时炸弹|拆弹/);
});
