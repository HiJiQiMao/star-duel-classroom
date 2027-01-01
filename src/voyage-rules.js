// Both journeys commit one full round at a time. Incoming choices are held
// separately from immutable answer logs until the shared reveal. No per-frame
// work and no UI, storage, randomness or wall-clock dependencies in this file.
const voyageRules=(()=>{
 const routes=[
  {name:'晴空港',place:'浮空灯塔',rate:10,level:'轻松',guide:'找到漂流的星灯，把它们送回港口。'},
  {name:'极光海',place:'冰海电车',rate:16,level:'标准',guide:'穿过浮冰，唤醒海底最后一班电车。'},
  {name:'赤星环',place:'日冕观测站',rate:23,level:'挑战',guide:'赶在星潮前，重启三座日冕观测站。'}
 ];
 const maximum=200;
 const target=(n,route)=>Math.ceil(n*(routes[route]||routes[1]).rate/10);
 const pair=()=>[null,null];
 function create(g,config){
  const together=g.mode==='duo';
  if((!together&&g.mode!=='flags')||!Number.isSafeInteger(g.goal)||g.goal<1||g.goal>5000||
    g.sides?.length!==(together?2:1)||g.sides.some(p=>p.questions?.length!==g.goal||p.log?.length))return false;
  if(!Array.isArray(config?.names)||config.names.length<2||config.names.length>maximum)return false;
  const route=Number.isInteger(config.route)&&routes[config.route]?config.route:1;
  const teamNames=config.names.map(String);
  if((together&&teamNames.length!==2)||teamNames.some(s=>!s.trim())||
    new Set(teamNames.map(s=>s.trim().normalize('NFKC').toLowerCase())).size!==teamNames.length)return false;
  const ships=together?[]:teamNames.map((name,i)=>({i,name,flags:0,hits:0,answered:0,used:false}));
  const v=g.voyage={together,route,names:teamNames,ships,labels:config.heroes?.slice()||[],classLabel:config.classLabel||'',
   tally:{stars:0,sync:0,rescues:0,available:1,saved:0,skipped:0,attempts:0,hits:0},
   seconds:[0,10,15,20,30,45,60,90,120].includes(config.seconds)?config.seconds:0,
   pending:pair(),helper:-1,previous:null,token:0,step:0,marks:[],raised:new Set()};
  reset(g);return v;
 }
 function reset(g){
  const v=g.voyage;
  v.pending=pair();v.helper=-1;v.raised.clear();v.marks=Array(v.ships.length).fill(0);
  g.phase='answer';v.token++;
 }
 function objective(g){
  const {tally,route,step,together}=g.voyage;
  const n=g.goal-tally.skipped,done=step>=g.goal,played=step-tally.skipped;
  if(together){
   const need=target(n,route);
   return {...tally,route,need,played,done,won:done&&played>0&&tally.attempts===played*2&&tally.stars>=need};
  }
  const order=standings(g.voyage.ships);
  return {played,done,skipped:tally.skipped,hits:tally.hits,attempts:tally.attempts,order};
 }
 function standings(ships){
  const ranked=ships.map(t=>({...t,rank:null})).sort((a,b)=>b.flags-a.flags||Number(!a.answered)-Number(!b.answered)||a.i-b.i);
  if(!ranked[0]?.flags)return ranked;
  ranked.forEach((team,n)=>{
   if(team.answered)team.rank=n&&team.flags===ranked[n-1].flags?ranked[n-1].rank:n+1;
  });
  return ranked;
 }
 function accepts(g,i){
  const v=g.voyage;
  return !!(v?.together&&g.phase==='answer'&&v.step<g.goal&&(i===0||i===1)&&
   (v.helper===-1?!v.pending[i]:v.helper===i));
 }
 function snapshot(g){
  const v=g.voyage;
  v.previous={phase:g.phase,tally:{...v.tally},ships:v.ships.map(t=>({...t})),marks:v.marks.slice(),raised:[...v.raised],
   players:g.sides.map(({hits,score,chain,best,unclaimed})=>({hits,score,chain,best,unclaimed}))};
 }
 function append(p,item){
  p.log.push(item);
  if(item.missed){p.unclaimed++;return}
  if(item.right){p.hits++;p.chain++;p.best=Math.max(p.best,p.chain)}else p.chain=0;
  p.score+=item.gain;
 }
 function finishStep(g){
  const v=g.voyage;
  v.step++;g.phase='feedback';v.token++;return true;
 }
 function next(g){
  const v=g.voyage;if(g.phase!=='feedback'||v.step>=g.goal)return false;
  reset(g);return true;
 }
 function submit(g,i,answer){
  if(!accepts(g,i)||typeof answer?.right!=='boolean'||typeof answer.chosen!=='string')return false;
  const v=g.voyage;
  if(v.helper===i){v.pending[i].retry={...answer};return resolveDuo(g)}
  v.pending[i]={...answer};
  if(v.pending.every(Boolean)){
   if(v.tally.available&&v.pending[0].right!==v.pending[1].right){g.phase='offer';v.token++;return true}
   return resolveDuo(g);
  }
  return true;
 }
 function offer(g,accept){
  const v=g.voyage;
  if(!v.together||g.phase!=='offer'||v.tally.available<=0)return false;
  if(!accept)return resolveDuo(g);
  v.helper=v.pending[0].right?1:0;g.phase='answer';v.token++;return true;
 }
 function withdraw(g,i){
  const v=g.voyage;
  if(!v.together||g.phase!=='answer'||v.helper!==-1||!v.pending[i]||v.pending[1-i]||v.pending[i].timeout)return false;
  v.pending[i]=null;v.token++;return true;
 }
 function expire(g){
  const v=g.voyage;if(g.phase!=='answer')return false;
  if(!v.together)return reveal(g);
  const elapsed={right:false,chosen:'',timeout:true};
  if(v.helper!==-1)return submit(g,v.helper,elapsed);
  for(let i=0;i<2;i++)if(accepts(g,i))submit(g,i,elapsed);
  return true;
 }
 function resolveDuo(g){
  const v=g.voyage,{tally,pending}=v;
  // A teacher settling early may have only one submitted answer. Preserve
  // that answer, but never give an absent student a fabricated mistake.
  if(!v.together||!pending.some(Boolean)||!['offer','answer'].includes(g.phase))return false;
  snapshot(g);
  const sync=pending.every(a=>a?.right),rescue=pending.find(a=>a?.retry)?.retry;
  if(sync){tally.sync++;tally.stars++;if(tally.sync%2===0)tally.available=Math.min(2,tally.available+1)}
  if(rescue){tally.available--;tally.rescues++;if(rescue.right){tally.stars++;tally.saved++}}
  for(const p of g.sides){
   const pick=pending[p.i],q=p.questions[v.step];
   if(!pick){append(p,{missed:true,gain:0});continue}
   const {right,chosen,timeout,retry}=pick;
   tally.attempts++;if(right){tally.stars++;tally.hits++}
   append(p,{...q,...(pick.chemErrors?{chemErrors:pick.chemErrors}:{}),player:v.names[p.i],right,chosen,gain:Number(right),sync,
    ...(timeout?{timeout:true}:{}),...(retry?{retry:retry.chosen,helpRight:retry.right,helpTimeout:!!retry.timeout}:{})});
  }
  return finishStep(g);
 }
 // A single sail belongs to the team, not to each individual at a shared board.
 // A team sitting out this question keeps its charge for a later round.
 function raise(g,i){
  const v=g.voyage,t=v.ships[i];
  if(v.together||g.phase!=='answer'||!Number.isInteger(i)||!t||t.used)return false;
  if(v.raised.has(i))v.raised.delete(i);else v.raised.add(i);
  return true;
 }
 function reveal(g){
  const v=g.voyage;
  if(v.together||g.phase!=='answer'||v.step>=g.goal)return false;
  g.phase='mark';v.token++;return true;
 }
 function mark(g,i,state){
  const v=g.voyage;
  if(v.together||g.phase!=='mark'||!Number.isInteger(i)||!v.ships[i]||![-1,0,1].includes(state))return false;
  v.marks[i]=state;return true;
 }
 function bulk(g,action){
  const v=g.voyage;
  if(v.together||g.phase!=='mark'||!['all','none','invert'].includes(action))return false;
  for(let i=0;i<v.marks.length;i++)if(v.marks[i]!==-1)v.marks[i]=action==='invert'?1-v.marks[i]:Number(action==='all');
  return true;
 }
 function grade(g){
  const v=g.voyage;
  if(v.together||g.phase!=='mark'||v.marks.every(m=>m===-1))return false;
  snapshot(g);
  let groupHits=0,groupCount=0,gain=0,signal='';
  for(const ship of v.ships){
   const mark=v.marks[ship.i];
   if(mark===-1){signal+='-';continue}
   const sail=v.raised.has(ship.i)&&!ship.used;
   const flags=mark*(sail?2:1);
   ship.answered++;ship.hits+=mark;ship.flags+=flags;if(sail)ship.used=true;
   groupHits+=mark;groupCount++;gain+=flags;
   // One ASCII character per team, even in a 200-team, 5,000-row report.
   signal+=sail?(mark?'+':'!'):(mark?'Y':'N');
  }
  v.tally.attempts+=groupCount;v.tally.hits+=groupHits;
  const p=g.sides[0];
  append(p,{...p.questions[v.step],player:'',right:groupHits===groupCount,chosen:`${groupHits} / ${groupCount} 组答对`,gain,groupHits,groupCount,signal});
  return finishStep(g);
 }
 function skip(g){
  const v=g.voyage;
  if(g.phase==='feedback'||v.step>=g.goal)return false;
  snapshot(g);v.tally.skipped++;
  for(const p of g.sides)append(p,{missed:true,gain:0});
  return finishStep(g);
 }
 function undo(g){
  const v=g.voyage,last=v.previous;
  if(!last||g.phase!=='feedback'||v.step<1)return false;
  v.step--;v.previous=null;v.tally=last.tally;v.ships=last.ships;
  const missed=g.sides[0].log[v.step].missed;
  for(const p of g.sides){p.log.pop();Object.assign(p,last.players[p.i])}
  reset(g);
  if(!v.together){
   v.marks=last.marks;v.raised=new Set(last.raised);
   if(!missed||last.phase==='mark')g.phase='mark';
  }
  return true;
 }
 return {routes,maximum,target,create,objective,standings,accepts,submit,offer,withdraw,expire,resolveDuo,
  raise,reveal,mark,bulk,grade,skip,undo,next};
})();
