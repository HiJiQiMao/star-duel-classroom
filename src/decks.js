function makeUnits(examples){
 const rows=[];
 const addMath=(s,n,d=1)=>{
  const o=[n,n+d,n-d,n+2*d];rows.push([s+' = ?',...o.map(String),'']);
 };
 for(let i=0;i<16;i++){
  const a=14+(i*11)%37,b=6+(i*17)%21,x=3+i%7,y=4+Math.floor(i/3);
  addMath(`${a} + ${b}`,a+b,2);addMath(`${a+b+7} − ${a}`,b+7,3);
  addMath(`${x} × ${y}`,x*y,x);addMath(`${(x+2)*y} ÷ ${y}`,x+2);
 }
 const fresh=(name,list,id,tag)=>({name,list,id,tag:tag||name.split(' ')[0]});
 const subs=groups.map(([name,list],i)=>fresh(name,list,`sub${i}`));
 subs.splice(1,0,fresh('数学 · 口算训练',rows,'math'));
 const english=builtins.map(([name,list],i)=>fresh('英语 · '+name.split(' · ')[1],list,'en'+i,'英语'));
 const mixed=[subs[0],subs[1],english[1],...subs.slice(2)];
 const mix=fresh('全科挑战',mixed.flatMap(d=>d.list),'mix','综合');
 // Keep the subject tag in course copies, including offline lessons.
 mix.subjects=mixed.flatMap(d=>d.list.map(()=>d.tag));
 return [mix,examples,...subs.slice(0,2),english[1],...subs.slice(2),english[2],english[0],english[3]];
}
const partyCount=(r=S.rules)=>Number.isInteger(r.partySize)?clamp(r.partySize,3,12):3;
const seatCount=(r=S.rules,id=mode)=>id==='randomOne'?1:id==='pairs'?(Number.isInteger(r.pairSize)?clamp(r.pairSize,1,4):2):partyCount(r);
const maxGoal=5000;
const validGoal=n=>Number.isInteger(n)&&n>=1&&n<=maxGoal;
const goalKey=id=>id==='bomb'?'bombGoal':id==='boss'?'bossGoal':id==='randomOne'?'singleGoal':'goal';
const goalMinimum=id=>id==='pairs'?2:1;
function requestedGoal(r,id){
 const key=goalKey(id);
 return Math.max(goalMinimum(id),validGoal(r[key])?r[key]:defaultRules[key]);
}
function capacity(d,r,id){
 if(id==='pairs')return pairPool(d).length;
 if(r?.chemScope)d=chemistry.filtered(d,r);
 const seats=id==='rush'||id==='randomOne'||id==='boss'||id==='bomb'||id==='flags'?1:id==='multi'?seatCount(r,id):2;
 return Math.floor(d.list.length/seats);
}
function questionCount(d=deck(),r=S.rules,id=mode){
 const n=Math.min(requestedGoal(r,id),capacity(d,r,id));
 return n<goalMinimum(id)?0:n;
}
// Index once per immutable deck. A saved edit creates a different object, so old
// answer pools are never reused after an edit, undo, lesson import or deletion.
const deckCaches=new WeakMap();
function indexOfDeck(d){
 let cache=deckCaches.get(d);
 if(!cache||cache.list!==d.list||cache.size!==d.list.length||cache.subjects!==d.subjects||cache.tag!==d.tag){
  cache={list:d.list,size:d.list.length,subjects:d.subjects,tag:d.tag};
  deckCaches.set(d,cache);
 }
 return cache;
}
function groupRows(d){
 const cache=indexOfDeck(d);
 if(cache.groups)return cache.groups;
 const buckets=new Map();
 d.list.forEach((row,i)=>{
  const tag=d.subjects?.[i]||d.tag||'自选';
  if(!buckets.has(tag))buckets.set(tag,[]);
  buckets.get(tag).push(row);
 });
 return cache.groups=Array.from(buckets,([tag,list])=>({tag,list}));
}
// Partial Fisher-Yates. Short rounds don't shuffle thousands of unused questions.
// The index owns these arrays, and the original bank order is never changed.
function drawAt(list,i){
 const j=i+Math.floor(Math.random()*(list.length-i));
 const row=list[j];list[j]=list[i];list[i]=row;return row;
}
const answerPools=new WeakMap();
function otherAnswers(rows,answer){
 let pool=answerPools.get(rows);
 if(!pool){
  const distinct=new Map();
  for(const row of rows)if(!row[6])distinct.set(optionKey(row[1]),row[1]);
  pool=Array.from(distinct);answerPools.set(rows,pool);
 }
 const key=optionKey(answer),out=[];
 for(let i=0;i<pool.length&&out.length<3;i++){
  const [id,value]=drawAt(pool,i);
  if(id!==key)out.push(value);
 }
 return out;
}
function bankQuestion(d,row,tag,list){
 const [prompt,answer,b,c,e,note]=row;
 if(row[6]==='化学方程式')return chemistry.question(row,tag,S.rules);
 if(row[6])return mixedQuestion(row,tag);
 let wrong=[b,c,e].filter(Boolean);
 if(!wrong.length){
  wrong=otherAnswers(list,answer);if(!wrong.length)wrong=otherAnswers(d.list,answer);
}
 return {prompt,answer,...(row[7]?{pic:row[7]}:{}),note:note||'',tag,options:shuffle([answer,...wrong]),english:tag==='英语'||clipIndex.has(norm(prompt))};
}
function drawQuestions(d,goal,id='classic',size=seatCount(S.rules,id)){
 if(S.rules?.chemScope)d=chemistry.filtered(d,S.rules);
 const count=id==='randomOne'||id==='boss'||id==='bomb'||id==='flags'?1:id==='multi'?size:2,indices=idxList(count),q=indices.map(()=>[]);
 const packs=groupRows(d).map(({tag,list})=>({tag,list,used:0}));
 let hasChemistry=false;
 const make=(row,tag,list)=>{
  const item=bankQuestion(d,row,tag,list);
  if(item.chem)hasChemistry=true;
  return item;
 };
 const finish=()=>hasChemistry?chemistry.arrange(q,d,S.rules,id==='rush'):q;
 // Most teacher spreadsheets have one subject. No per-question bucket scans
 // or one-element shuffle allocations in full-bank sessions.
 if(packs.length===1){
  const {tag,list}=packs[0];
  const rounds=Math.min(goal,Math.floor(list.length/(id==='rush'?1:count)));
  let at=0;
  for(let round=0;round<rounds;round++){
   if(id==='rush'){
    const item=make(drawAt(list,at++),tag,list);
    q[0].push(item);q[1].push({...item,options:[...item.options]});
   }else{
    for(let side=0;side<count;side++)q[side].push(make(drawAt(list,at++),tag,list));
   }
  }
  return finish();
 }
 // Visit each eligible subject once per pass. Retire exhausted subjects and
 // stop shuffling as soon as this round has enough questions.
 const shared=id==='rush',step=shared?1:count;
 const eligible=p=>p.list.length-p.used>=step;
 const take=p=>make(drawAt(p.list,p.used++),p.tag,p.list);
 let usable=packs.filter(eligible);
 while(usable.length&&q[0].length<goal){
  for(let k=0;k<usable.length;k++){
   const p=drawAt(usable,k);
   if(shared){
    const item=take(p);q[0].push(item);q[1].push({...item,options:[...item.options]});
   }else for(const i of indices)q[i].push(take(p));
   if(q[0].length===goal)return finish();
  }
  usable=usable.filter(eligible);
 }
 if(shared||q[0].length>=goal)return finish();
 // One entry per remaining row weights each subject by its size. Draw only
 // the required prefix, without allocating a wrapper and a slice per row.
 const leftovers=[];
 for(const p of packs)for(let k=p.used;k<p.list.length;k++)leftovers.push(p);
 let at=0;
 while(q[0].length<goal&&leftovers.length-at>=count){
  for(const i of indices)q[i].push(take(drawAt(leftovers,at++)));
 }
 return finish();
}
