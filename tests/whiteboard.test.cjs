'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'..','src',name+'.js'),'utf8');
const api=vm.runInNewContext(['mode-info','whiteboard','batches','rotation'].map(source).join('\n')+'\n;({seatPlan,stationImageBox,batchSeats,batchReport,planRotation,prepareStandings,rankings,stationResults})',{act:{},maxGoal:5000,validGoal:x=>Number.isInteger(x)&&x>0&&x<=5000,esc:s=>s,heroOf:p=>p,portrait:()=>'',icon:()=>''});
const clean=v=>JSON.parse(JSON.stringify(v));
test('Standing players keep a full-height column even on 4:3 projectors, portrait tablets and resized whiteboards',()=>{
 for(const n of [2,3,4])for(const width of [320,375,540,720,768,800,960,1024,1280,1366,1440,1920,2560,3840])for(const height of [320,600,768,1024,1440,2160]){
  const layout=api.seatPlan(n,width,height,'multi');
  assert.equal(layout.cols,n);assert.equal(layout.rows,1);assert.equal(layout.paged,width<n*180);
 }
 for(const n of [3,4])for(const [w,h] of [[720,405],[768,1024],[800,600],[1024,768],[1366,768],[3840,2160]]){
  const pair=api.seatPlan(n,w,h,'pairs');assert.equal(pair.rows,1);assert.equal(pair.cols,n);assert(!pair.paged);
 }
 assert.equal(api.seatPlan(4,390,844,'pairs').paged,true);
 for(let n=5;n<=12;n++){
  const {rows,cols,standing}=api.seatPlan(n,1366,768,'multi');
  assert.ok(!standing&&cols*rows>=n);
 }
});
test('The result cards are in seat order even when the last seat wins or two players tie',()=>{
 const r={mode:'multi',goal:2,perfectWin:false,sides:[0,20,10,20].map((score,i)=>({score,hits:score/10,log:[{chosen:'A'},{chosen:'B'}],name:`Seat ${i}`}))};
 api.prepareStandings(r);const order=api.rankings(r);
 const html=api.stationResults(r,order);assert.deepEqual([...html.matchAll(/data-seat="(\d+)"/g)].map(m=>m[1]),['0','1','2','3']);
 assert.equal((html.match(/并列第 1 名/g)||[]).length,2);assert.deepEqual(clean(order.map(o=>o.i)),[1,3,2,0]);
});
test('All 5–12 person heats are balanced and every player has exactly one place in roster order',()=>{
 const expected=[[3,2],[3,3],[4,3],[4,4],[3,3,3],[4,3,3],[4,4,3],[4,4,4]];
 for(let total=5;total<=12;total++)for(const cap of [3,4]){
  const plan=clean(api.batchSeats(total,cap));assert.deepEqual(plan.flat(),Array.from({length:total},(_,i)=>i));
  const sizes=plan.map(s=>s.length);assert.ok(sizes.every(n=>n>=2&&n<=cap));assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1);
  if(cap===4)assert.deepEqual(sizes,expected[total-5]);
 }
 for(const n of [NaN,1,4,5.4,13,100])assert.equal(api.batchSeats(n).length,0);
});
test('A single series ranks all played heats once, excluding missing contestants and intermissions',()=>{
 const plan=api.batchSeats(10),series={hands:Array(10),plan,completed:[]};
 const step=j=>({id:'heat'+j,seconds:13.6+j,reason:j===1?'时间到':'全员完成',mode:'multi',goal:1,
  sides:plan[j].map(i=>({name:'P'+i,score:i%3?10:0,hits:i%3?1:0,log:i===6?[]:[{chosen:'A'}]}))});
 assert.equal(api.batchReport(series),null);series.completed.push(step(0),step(1));
 const early=api.batchReport(series);api.prepareStandings(early);assert.equal(early.seconds,28.2);assert.equal(early.sides.length,7);
 assert.equal(early.objective.planned,10);assert.equal(early.sides[6].inactive,true);assert.equal(api.rankings(early)[6].rank,null);
 assert.ok(!series.completed[1].sides[2].inactive);series.completed.push(step(2));
 const r=api.batchReport(series);api.prepareStandings(r);assert.equal(r.seconds,43.8);assert.equal(r.sides.length,10);
 assert.equal(r.id,'heat0');assert.equal(r.perfectWin,false);assert.deepEqual(clean(r.sides.map(s=>s.batch)),[1,1,1,1,2,2,2,3,3,3]);
 assert.deepEqual(clean(api.rankings(r).filter(s=>s.rank===1).map(s=>s.i)),[1,2,4,5,7,8]);
});

test('Each picture viewer fits the whole original and clamps drags at the boundaries, including portrait rotation',()=>{
 const near=(a,b)=>assert(Math.abs(a-b)<.001,`${a} differs from ${b}`);
 for(const [w,h] of [[153,240],[232,612],[345,585],[960,1880],[625,306]]){
  for(const [iw,ih] of [[3840,2160],[320,2728],[2100,125],[119,119]]){
   const initial=api.stationImageBox(w,h,iw,ih,1,0,0);
   near(initial.cx,.5);near(initial.cy,.5);near(initial.width/initial.height,iw/ih);
   assert(initial.width<=w+.001&&initial.height<=h+.001);
   for(const zoom of [1.25,2,4.25,8])for(const x of [-20,0,.31,.5,.94,1,21]){
    const view=api.stationImageBox(w,h,iw,ih,zoom,x,1-x);
    near(view.width/initial.width,zoom);near(view.height/initial.height,zoom);
    for(const [length,offset,size] of [[view.width,view.x,w],[view.height,view.y,h]]){
     if(length>size)assert(offset<=0&&offset+length>=size-.001);
     else near(offset,(size-length)/2);
    }
    const same=api.stationImageBox(w,h,iw,ih,zoom,view.cx,view.cy);
    near(same.x,view.x);near(same.y,view.y);
   }
  }
 }
});

test('Matching columns show the actual number of cleared and incorrect pairs while keeping the teacher’s seat order',()=>{
 const r={mode:'pairs',goal:8,sides:[0,1,2,3].map(i=>({name:`${i+1}P`,hits:3,score:40,log:Array(6-i).fill({chosen:'word'})}))};
 api.prepareStandings(r);const order=api.rankings(r),html=api.stationResults(r,order);
 assert.deepEqual(clean(order.map(o=>o.i)),[3,2,1,0]);
 assert.deepEqual([...html.matchAll(/配错 <b>(\d+) 次/g)].map(m=>Number(m[1])),[3,2,1,0]);
 assert.equal((html.match(/已消 <strong>3<\/strong> \/ 8 对/g)||[]).length,4);
 assert(!html.includes('已答'));
});

test('A whole class uses two to four visible stations, including 200 people, with a common feasible goal',()=>{
 for(let n=5;n<=200;n++)for(const limit of [3,4]){
  const round=api.planRotation(n,limit,n*5,5);
  assert.equal(round.plan.length,Math.ceil(n/limit));assert.equal(round.goal,5);
  assert.equal(round.shared,false);assert.equal(round.uniqueLimit,5);
  assert.deepEqual(clean(round.plan.flat()),Array.from({length:n},(_,i)=>i));
  assert(round.plan.every(row=>row.length>=2&&row.length<=limit));
  const short=api.planRotation(n,limit,round.plan[0].length*2,7);
  assert.equal(short.goal,2);assert.equal(short.shared,true);
  for(const heat of short.plan)assert(heat.length*short.goal<=round.plan[0].length*2);
 }
 for(const n of [4,201,3.5,NaN])assert.equal(api.planRotation(n,4,100,1),null);
 assert.equal(api.planRotation(13,4,100,0),null);
 assert.equal(api.planRotation(13,4,100,5001),null);
 assert.equal(api.planRotation(10,4,3,1).goal,0);
 assert.equal(api.planRotation(10,3,3,1).goal,1);
});
test('Rotating seats do not expose absent, resting, or still waiting classmates in a partial report',()=>{
 const plan=api.batchSeats(15,4,true),roster={id:'lesson',label:'Class 1',names:Array.from({length:15},(_,i)=>`Name${i}`),bench:['Rest'],shared:true};
 const series={roster,limit:4,plan,hands:Array(15),completed:[{id:'first',mode:'multi',seconds:7,reason:'time',sides:roster.names.slice(0,4).map(name=>({name,classId:roster.id,score:10}))}]};
 const report=api.batchReport(series);
 assert.deepEqual(clean(report.objective.rotation),{id:'lesson',label:'Class 1',shared:true});
 assert.deepEqual(clean(report.sides.map(t=>t.name)),['Name0','Name1','Name2','Name3']);
 assert.equal(report.objective.planned,15);assert(!JSON.stringify(report).includes('Rest'));
});
