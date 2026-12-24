'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const roster=JSON.parse(read('nova.json'));
const {r,techniques,dance,arcade}=Function([
 read('rigs-real/workshop-rig.js'),read('rigs-real/techniques.js'),
 read('choreography.js').replace('@SKILLS@',read('skills.json')),read('arcade.js'),
 'return {r:workshopRig,techniques,dance,arcade};'
].join('\n'))();
const names=[...r.specs.keys(),6,7].sort((a,b)=>a-b);
const move=(h,skill,demo=true)=>{
 const m={skill,ult:skill===4};dance.plan({demo},{hero:roster[h],d:{id:h}},m);return m;
};
const near=(a,b,unit=1e-6)=>assert.ok(Math.abs(a-b)<unit,`${a} ≠ ${b}`);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const transform=([a,b,c,d,x,y],[u,v])=>[a*u+c*v+x,b*u+d*v+y];
const pose=(h,z,t=2.1)=>r.specs.has(h)?r.animateRig(r.specs.get(h),t,1,z):r.motion(h-6,t,z);

test('Every primary technique has a distinct load and contact, with matching class and dojo hits',()=>{
 assert.equal(names.length,27);
 for(const h of names){
  const load=new Set(),impact=new Set();
  for(let slot=0;slot<4;slot++){
   const demo=move(h,slot),lesson=move(h,slot,false);
   for(const [phase,poses] of [[.4,load],[1,impact]]){
    const z=techniques.basic(h,demo,demo.impact*phase);
    const other=techniques.basic(h,lesson,lesson.impact*phase);
    for(const key of ['x','y','lean','head','roll','yaw','wind','alt','fanOut','sendDrone'])near(z[key],other[key]);
    for(const key of ['A','B'])z[key].forEach((v,i)=>near(v,other[key][i]));
    poses.add(JSON.stringify(pose(h,z).chains));
   }
  }
  assert.equal(load.size,4,roster[h].name+' preparation');
  assert.equal(impact.size,4,roster[h].name+' release');
  assert.equal(techniques.basic(h,move(h,4),.5),null);
  assert.equal(techniques.basic(h,null,0),null);
 }
});

test('All 108 joint-driven primary attacks return to rest and preserve arm and leg lengths throughout',()=>{
 for(const h of names){
  const g=r.specs.get(h)||r.guards[h-6];
  const idle=pose(h,r.emptyPose());
  for(let slot=0;slot<4;slot++){
   const m=move(h,slot);
   for(let frame=0;frame<=40;frame++){
    const phase=frame/40,z=techniques.basic(h,m,phase),model=pose(h,z);
    for(const [key,actual] of Object.entries(model.chains)){
     const rest=g[key];
     for(let i=0;i<2;i++)near(distance(rest[i],rest[i+1]),distance(actual[i],actual[i+1]));
     if(frame===0||frame===40){
      for(let i=0;i<3;i++)near(distance(actual[i],idle.chains[key][i]),0);
     }
    }
    if(model.bonesMap)for(const [id,matrix] of Object.entries(model.bonesMap)){
     assert.ok(matrix.every(Number.isFinite));
     if(frame===0||frame===40)matrix.forEach((v,n)=>near(v,idle.bonesMap[id][n]));
    }
   }
  }
 }
});

test('Hammer, anchor, shield and standard stay pinned to the solved wrist even on the 2D renderer',()=>{
 for(const [h,prop] of [[4,'furnace'],[14,'anchor'],[22,'shield'],[25,'pole']]){
  const g=r.specs.get(h),suffix=g.extra.findIndex(o=>o.kind===prop),key=g.fixed;
  for(const weight of [1,.58])for(let slot=0;slot<4;slot++)for(let i=0;i<=20;i++){
   const z=techniques.basic(h,move(h,slot),i/20);z.weight=weight;
   const {bonesMap:b,chains}=r.animateRig(g,.1+i*.21,i%2,z);
   const matrix=b['extra'+suffix];
   transform(matrix,g[key][2]).forEach((n,j)=>near(n,chains[key][2][j]));
   if(h===25){
    const pivot=[g.extra[0].x,g.extra[0].y];
    transform(b.extra0,pivot).forEach((value,index)=>near(value,transform(matrix,pivot)[index]));
   }
  }
 }
});

test('An incoming strike causes a bounded defensive gesture, without changing the move or issuing a hit',()=>{
 for(const h of names){
  const rest=r.emptyPose();assert.deepEqual(techniques.brace(h,rest,0),r.emptyPose());
  const guard=techniques.brace(h,r.emptyPose(),1);assert.ok(guard.y>0);
  const result=pose(h,guard);
  assert.ok(Object.values(result.chains).flat(2).every(Number.isFinite));
  assert.equal(guard.alt,0);assert.equal(guard.sendDrone,0);
 }
});

test('An explicit trial slot determines the cartoon action regardless of attack parity and impact time',()=>{
 for(const [h,hero] of roster.entries()){
  const sequences=new Set();
  for(let slot=0;slot<4;slot++){
   const demo=move(h,slot),lesson=move(h,slot,false);
   const frame=(m,p,attacks=1)=>arcade.frame({d:{id:h},hero,move:m,p,attacks});
   const seq=[.19,.52,.86,1].map(phase=>frame(demo,demo.impact*phase));
   for(const m of [lesson,demo]){
    assert.equal(frame(m,m.impact,2),seq.at(-1));
    assert.equal(frame(m,0),frame(m,1));
    for(let n=0;n<=35;n++){
     const id=frame(m,n/35);assert.ok(Number.isInteger(id)&&id>=0&&id<=12,hero.name+' / '+m.motion);
    }
   }
   sequences.add(seq.concat(frame(lesson,.72)).join('-'));
  }
  assert.equal(sequences.size,4,hero.name);
 }
});
