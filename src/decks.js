function makeUnits(){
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
 return [mix,...subs.slice(0,2),english[1],...subs.slice(2),english[2],english[0],english[3]];
}
const partyCount=(r=S.rules)=>Number.isInteger(r.partySize)?clamp(r.partySize,3,12):3;
function questionCount(d=deck(),r=S.rules,id=mode){return Math.min(r.goal,Math.floor(d.list.length/(id==='rush'?1:id==='multi'?partyCount(r):2)))}
function drawQuestions(d,goal,id='classic',size=partyCount()){
 const count=id==='multi'?size:2,indices=idxList(count),buckets=new Map(),q=indices.map(()=>[]);
 d.list.forEach((row,i)=>{
  const tag=d.subjects?.[i]||d.tag||'自选';if(!buckets.has(tag))buckets.set(tag,[]);
  buckets.get(tag).push(row);
 });
 const packs=[...buckets].map(([tag,list])=>({tag,list,bag:shuffle(list)}));
 function make(row,tag,list){
  const [prompt,answer,b,c,e,note]=row;
  let wrong=[b,c,e].filter(Boolean);
  if(!wrong.length){
   const otherAnswers=rows=>{
    const m=new Map(rows.map(r=>[norm(r[1]),r[1]]));m.delete(norm(answer));return shuffle([...m.values()]).slice(0,3);
   };
   wrong=otherAnswers(list);if(!wrong.length)wrong=otherAnswers(d.list);
  }
  return {prompt,answer,note:note||'',tag,options:shuffle([answer,...wrong]),english:tag==='英语'||clipIndex.has(norm(prompt))};
 }
 if(id==='rush'){
  while(q[0].length<goal){
   const candidates=shuffle(packs.filter(p=>p.bag.length));if(!candidates.length)break;
   for(const p of candidates){
    const item=make(p.bag.pop(),p.tag,p.list);q[0].push(item);q[1].push({...item,options:[...item.options]});
    if(q[0].length===goal)break;
   }
  }
  return q;
 }
 while(q[0].length<goal){
  const usable=shuffle(packs.filter(p=>p.bag.length>=count));if(!usable.length)break;
  for(const p of usable){for(const side of shuffle(indices))q[side].push(make(p.bag.pop(),p.tag,p.list));if(q[0].length===goal)break}
 }
 // Never generate thousands of unused distractor sets once every seat has a full deck.
 if(q[0].length===goal)return q;
 const leftovers=shuffle(packs.flatMap(p=>p.bag.map(row=>({row,p}))));
 while(q[0].length<goal&&leftovers.length>=count){
  for(const i of shuffle(indices)){const {row,p}=leftovers.pop();q[i].push(make(row,p.tag,p.list))}
 }
 return q;
}
