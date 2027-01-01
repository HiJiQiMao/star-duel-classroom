// StarBridge v1. Nothing starts, reads an envelope or contacts another window on
// a normal launch. A linked lesson has an in-memory game profile of its own.
const starBridge=(()=>{
 const loc=window.location;
 if(!loc?.search||!['file:','http:','https:'].includes(loc.protocol))return null;
 const sessionId=new URLSearchParams(loc.search).get('starSession');
 if(!sessionId||!/^[\w-]{1,128}$/.test(sessionId))return null;
 const peer=window.parent!==window?window.parent:window.opener;
 const appId='star-duel',protocol='star-bridge/v1',file=loc.protocol==='file:';
 const queueKey='star_bridge_report_queue',wardrobeKey='star_bridge_wardrobe_'+sessionId;
 const store=new Map(),students=new Map(),groupsByName=new Map(),originals=new Map(),bindings=new Map();
 const reported=new WeakSet(),waiting=new Set(),before=new Map();
 let payload,lesson,people,wardrobe,locker,round=0,wardrobeAt=0,lastVersion=0,master,volume=1,failed=false;
 const storage={
  getItem:key=>store.get(key)??null,removeItem:key=>store.delete(key),
  setItem(key,value){store.set(key,value);if(key===locker)sendWardrobe(JSON.parse(value).people)}
 };
 function post(packet){
  try{if(peer&&!peer.closed)peer.postMessage(packet,file?'*':loc.origin)}catch{/* Fallback is local storage. */}
 }
 function read(key){try{return JSON.parse(window.localStorage.getItem(key))}catch{return null}}
 function write(key,data){try{window.localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}
 // A reload may outrun the host's queue drain. Respect both committed rounds
 // and those still waiting for delivery, scoped to this single opening.
 function resume(){
  const queue=read(queueKey),cached=read(wardrobeKey);
  if(cached?.sessionId===sessionId&&cached.appId===appId&&Number.isSafeInteger(cached.wardrobeAt))lastVersion=cached.wardrobeAt;
  if(!Array.isArray(queue))return;
  for(const entry of queue){
   if(entry?.appId!==appId||entry.protocol!==protocol||entry.openingId&&entry.openingId!==sessionId)continue;
   const id=entry.sessionId;
   if(typeof id!=='string'||id!==sessionId&&!id.startsWith(sessionId+'.'))continue;
   const suffix=id.slice(sessionId.length+1);
   if(id!==sessionId&&!/^(?:[2-9]|[1-9]\d{1,4})$/.test(suffix))continue;
   round=Math.max(round,id===sessionId?1:Number(suffix));
   if(Number.isSafeInteger(entry.wardrobeAt))lastVersion=Math.max(lastVersion,entry.wardrobeAt);
  }
 }
 function start(){
  app.textContent='正在接入教师工作台…';
  window.addEventListener('message',e=>{
   if(!peer||e.source!==peer||(e.origin!==loc.origin&&!(file&&e.origin==='null')))return;
   const data=e.data;
   if(data?.type==='STAR_LAUNCH')return launch(data.payload);
   if(data?.type==='STAR_REPORT_ACK')return waiting.delete(data.sessionId);
   if(data?.sessionId!==sessionId)return;
   if(data.type==='STAR_WARDROBE_ACK'&&Number.isSafeInteger(data.wardrobeAt)){
    const pending=read(wardrobeKey);
    if(pending?.sessionId===sessionId&&pending.appId===appId&&pending.wardrobeAt===data.wardrobeAt){
     try{window.localStorage.removeItem(wardrobeKey)}catch{}
    }
   }
  });
  const ready=()=>post({type:'STAR_READY',appId,sessionId});
  ready();
  setTimeout(()=>{if(!payload){ready();launch(read('star_bridge_launch_'+appId))}},900);
  setTimeout(()=>{if(!payload)app.textContent='未收到本次开课数据，请回到教师工作台重新启动。'},9000);
 }
 function launch(p){
  if(failed||!p||p.sessionId!==sessionId||p.protocol!==protocol||p.appId!==appId||!p.appConfig||
    !p.classContext?.students?.length||!p.questionBank?.items?.length)return;
  if(Number.isSafeInteger(p.roundOffset)&&p.roundOffset>=0&&p.roundOffset<=99999)round=Math.max(round,p.roundOffset);
  if(!payload){
   resume();payload=p;
   try{configure(p)}catch(error){
    failed=true;app.textContent='开课数据无法载入，请回工作台检查当前班级、角色和题库。';
    post({type:'STAR_ERROR',sessionId,appId,message:app.textContent});console.error(error);return;
   }
  }
  post({type:'STAR_STARTED',sessionId,appId});
 }
 // Fields used in hero templates include class/title and style attributes.
 const image=s=>typeof s==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[\da-z+/=]+$/i.test(s);
 const label=s=>clean(s).replace(/[<>"'&]/g,x=>String.fromCharCode(x.charCodeAt(0)+65248));
 function heroes(data={}){
  const disabled=new Set(data.disabledStarterIds||[]);
  const selectable=starters.filter(h=>!disabled.has(h.id));
  if(selectable.length>=2){
   starters.splice(0,starters.length,...selectable);
   for(let n=realms.length-1;n>=0;n--){
    realmHeroes[n]=starters.filter(h=>h.group===n);
    if(!realmHeroes[n].length){realms.splice(n,1);realmHeroes.splice(n,1)}
   }
   realmHeroes.forEach((list,n)=>list.forEach(h=>{h.group=n}));
   S.coverArt=starters.slice(0,2).map(h=>h.id);
  }
  function apply(h,row){
   if(!row)return;
   const kit=Number.isInteger(row.kit)&&kits[row.kit]?row.kit:h.kit;
   h.kit=kit;
   if(image(row.img)){h.img=row.img;h.photo=!!row.photo}
   for(const key of ['name','alias','role','bio'])if(row[key])h[key]=label(row[key]);
   for(const key of ['color','light'])if(/^#[0-9a-f]{6}$/i.test(row[key]))h[key]=row[key];
   if(Array.isArray(row.skillNames))h.skillNames=row.skillNames.slice(0,5).map(label);
   if(h.skillNames&&repertoire[h.id])h.skillNames.forEach((name,j)=>{if(name&&repertoire[h.id].skills[j])repertoire[h.id].skills[j].name=name});
   h.spell=label(h.skillNames?.[4]||row.customSpellName||row.spell||h.spell||kits[kit].name);
   h.bridgeSpell={...kits[kit],color:h.color||kits[kit].color,light:h.light||kits[kit].light,name:h.spell};
   if(row.boundClassId!=null&&String(row.boundClassId)!==lesson.id)return;
   if(row.boundStudentId)bindings.set('s'+row.boundStudentId,h.id);
   if(row.boundGroupId)bindings.set('g'+row.boundGroupId,h.id);
  }
  for(const h of starters)apply(h,data.starterOverrides?.[h.id]);
  for(const row of data.customHeroes||[]){
   if(!/^custom[a-z0-9]+$/.test(row.id)||row.enabled===false||!image(row.img)||!row.name)continue;
   const h={id:row.id,kit:0};apply(h,row);gallery.push(h);
  }
 }
 function heroFor(name,fallback){
  const person=students.get(name);
  return bindings.get('s'+person?.id)||bindings.get('g'+person?.groupId)||fallback;
 }
 function roster(c,config){
  const id=String(c.classId),clash=new Set(),seen=new Set(),names=new Set();
  const normalize=value=>clean(value).replace(/[,，、;；]/g,'·');
  for(const s of c.students){const key=norm(normalize(s.name));if(seen.has(key))clash.add(key);seen.add(key)}
  for(const [index,s] of c.students.entries()){
   const base=normalize(s.name)||'同学',extra=clash.has(norm(base))?'·'+(normalize(s.no)||String(index+1)):'';
   let name=base+extra,n=1;while(names.has(norm(name)))name=base+extra+'·'+(++n);
   students.set(name,s);names.add(norm(name));
  }
  const all=[...students.keys()];people=all.filter(name=>!students.get(name).absent);
  const progress={absent:all.filter(name=>students.get(name).absent).join('、'),round:1,used:[]};
  lesson={id,label:clean(c.className),people:all,progress};S.classes=[lesson];S.lastClass=id;
  S.roll={...defaultRoll(),...progress,type:'names',single:config.mode==='randomOne',names:all.join('\n'),classId:id,classTitle:lesson.label};
  S.expeditionSource='auto';
  S.bombSettings={time:bombTimes.includes(config.bombTimer)?config.bombTimer:0,
   pass:Object.hasOwn(bombPasses,config.bombPass)?config.bombPass:'random',source:(config.groupIds?.length>=2?'g:':'c:')+id};
  S.groups=[];
  for(const row of c.groups||[]){
   const members=all.filter(name=>students.get(name).groupId===row.id);
   if(!members.length)continue;
   let name=clean(row.name)||'小组';while(groupsByName.has(name))name+='·'+(S.groups.length+1);
   groupsByName.set(name,row);S.groups.push({id:row.id,name,classId:id,members,played:[]});
  }
  S.groups.sort((a,b)=>Number(!a.members.some(n=>people.includes(n)))-Number(!b.members.some(n=>people.includes(n))));
  const ready=S.groups.filter(g=>g.members.some(n=>people.includes(n))).length;
  if(ready<2){
   // Local teams have no workbench ID. Keep their score keys distinct even
   // when a single real group called 红方 or 蓝方 is already in the roster.
   const split=[0,1].map(i=>{
    let name=sideLabel[i],n=1;
    while(groupsByName.has(name))name=sideLabel[i]+'·临时'+n++;
    return {id:'star-side-'+i,name,classId:id,played:[],members:people.filter((_,j)=>j%2===i)};
   });
   if(!split[1].members.length)split[1].members=['未上场'];
   S.groups.unshift(...split);
  }
  S.useGroups=(config.groupIds?.length>=2||['relay','tug'].includes(config.mode))&&people.length>=2;
  S.rules.relayLeft=S.groups[0].id;S.rules.relayRight=S.groups[1].id;
  ensureClassroomMeta();
  for(const [bucket,map] of [['students',students],['groups',groupsByName]]){
   for(const [name,row] of map)S.points[bucket][honorKey(name,id)]=normRecord(row.points);
  }
 }
 function questionKeyForReport(q,pic){
  if(q.chem)return JSON.stringify(['chem',q.chem.formula,q.chem.condition,pic]);
  return JSON.stringify([q.prompt,q.answer,pic]);
 }
 function configure(p){
  const c=p.appConfig,bank=p.questionBank,w=p.wardrobePayload||{};
  const integer=(val,min,max,def)=>Number.isInteger(val)?clamp(val,min,max):def;
  const count=integer(c.count,1,5000,8),finish=['score','first','hp'].includes(c.duelFinish)?c.duelFinish:'hp';
  Object.assign(S.rules,{timer:integer(c.timer,0,3600,90),goal:count,singleGoal:count,bombGoal:count,bossGoal:count,
   partySize:integer(c.partySize,3,12,3),pairSize:integer(c.pairSize,1,4,2),effects:c.effects!==false,
   duelFinish:finish,rushFinish:finish==='first'?'score':finish,soloFinish:finish==='first'?'score':finish,
   finish:finish==='first'?'first':'score',relayRule:c.relayRule==='classic'?'classic':'hp'});
  volume=integer(c.volume,0,100,100)/100;if(master)master.gain.value=volume;
  S.music=c.bgm!==false;S.sound=c.sound!==false;S.announcer=['zh','en','off'].includes(c.lang)?c.lang:'zh';
  S.hype=S.announcer!=='off';S.silkRules=silkPreferences({...w,kind:w.silkKind});
  const images=Object.create(null),list=bank.items.map((q,i)=>{
   const pic=image(q.image)?'题图'+(i+1)+'.'+q.image.split(';')[0].slice(11):'';
   if(pic)images[pic]=q.image;
   const chem=q.type==='化学方程式'?chemFormula.parse(q.prompt,q.answer):null;
   originals.set(questionKeyForReport(chem?{chem}:q,pic),q);
   const options=q.distractors||[];
   return [q.prompt,q.answer,options[0]||'',options[1]||'',options[2]||'',q.explain||'',q.type==='单选题'?'':q.type||'',pic];
  });
  S.decks=[{id:bank.bankId,name:bank.bankName,list,images,tag:bank.subject||'自选'}];S.current=bank.bankId;
  roster(p.classContext,c);heroes(p.heroPayload);installArtwork();syncMotion();rally.apply();
  if(c.title)document.title=clean(c.title).slice(0,48);
  hall();
  for(const [i,team] of S.teams.entries()){
   const grp=S.groups[i],fallback=starters[i].id;
   team.hero=S.useGroups?bindings.get('g'+grp.id)||fallback:heroFor(people[i],fallback);
   if(S.useGroups)for(const name of grp.members)relayPicks.set(JSON.stringify([lesson.id,grp.id,name]),heroFor(name,team.hero));
  }
  for(const [i,seat] of party.entries()){
   seat.name=people[i]||'';seat.classId=seat.name?lesson.id:null;seat.hero=heroFor(seat.name,starters[i%starters.length].id);
  }
  if(!S.useGroups)duelPlayers=[0,1].map(i=>({name:people[i]||'2 号选手',classId:people[i]?lesson.id:null}));
  soloName=people[0];soloClass=lesson.id;
  if(w.allowTrialRoom===false){
   const style=document.createElement('style');style.textContent='[data-do=silkTrial],[data-do=silkTrialFromSetup],.silkOpenTrial{display:none!important}';
   document.head.appendChild(style);
  }
  if(c.mode==='silk')silkHub.arrive({id:lesson.id,names:people.slice(0,silkKinds[S.silkRules.kind].count)});
  else act.mode(c.mode);
  if(c.questionTimer>0&&!['duo','flags','silk','pairs'].includes(c.mode))startClock(integer(c.questionTimer,1,300,30));
 }
 function startClock(seconds){
  const clocks=new WeakMap();
  setInterval(()=>{
   const g=game;
   if(!g||g.state!=='play'||modal.open||document.hidden||g.voyage||g.mode==='pairs'||g.chaos?.openingActive)return;
   for(const p of g.sides){
    if(g!==game||!p.questions[p.log.length]||!canAnswer(g,p)||p.i&&['solo','boss'].includes(g.mode))continue;
    const now=performance.now()-g.start;
    if(clocks.get(p)?.stamp!==p.stamp)clocks.set(p,{stamp:p.stamp,start:now});
    const left=Math.ceil(seconds-(now-clocks.get(p).start)/1000),status=$('#board'+p.i+' .status');
    if(status){
     let meter=status.querySelector('.starSeconds');
     if(!meter){meter=document.createElement('span');meter.className='starSeconds';status.appendChild(meter)}
     const text=' · '+Math.max(0,left)+' 秒';if(meter.textContent!==text)meter.textContent=text;
    }
    if(left<=0)submitChoice(p.i,-1,p.stamp,'超时未答');
   }
  },120);
 }
 // Model IDs are stable keys in student records. Never filter or renumber the source array.
 function configureCast(models){
  const w=payload?.wardrobePayload||{},disabled=new Set(w.disabledPersonIndices||[]);
  const available=[];
  for(const [i,model] of models.entries()){
   if(!disabled.has(i))available.push(i);
   const row=w.peopleOverrides?.[i];if(!row)continue;
   for(const k of ['name','role'])if(typeof row[k]==='string'&&row[k].trim())model[k]=row[k].trim().slice(0,k==='name'?12:24);
   if(/^#[a-f0-9]{6}$/i.test(row.accent))model.accent=row.accent;
  }
  if(!available.length)available.push(0);
  const pick=available.includes(w.recommendedPersonIndex)?w.recommendedPersonIndex:undefined;
  const visible=id=>available.includes(id);
  const pool=ids=>{
   const out=ids.filter(visible);
   if(pick!=null&&!out.includes(pick))out.unshift(pick);
   return out.length?out:[available[0]];
  };
  return {visible,pick,pool};
 }
 function unlock(inventory,cleanRecord){
  if(!lesson||locker)return;
  const w=payload.wardrobePayload||{};locker=lockerKey(lesson.id);wardrobe=Object.create(null);
  const entries=[];let changed=false;
  for(const [name,s] of students){
   const old=w.records?.[s.id],record=cleanRecord(old),spent=Number.isSafeInteger(old?.redeemed)?old.redeemed:0;
   let redeemed=spent,available=Math.floor((w.studentStarlight?.[s.id]||0)-spent);
   if(!s.absent&&available>=10){
    const owned=new Set(record.items);
    for(const code of inventory){
     if(available<10)break;
     if(owned.has(code))continue;
     record.items.push(code);available-=10;redeemed+=10;changed=true;
    }
   }
   if(!old&&!redeemed)continue;
   wardrobe[s.id]={...record,redeemed};entries.push([name,record]);
  }
  store.set(locker,JSON.stringify({version:1,people:entries}));
  if(changed)sendWardrobe(entries);
 }
 function sendWardrobe(entries){
  for(const [name,rec] of entries){
   const s=students.get(name);if(!s)continue;
   wardrobe[s.id]={...rec,redeemed:wardrobe[s.id]?.redeemed||0};
  }
  wardrobeAt=Math.max(Date.now(),lastVersion+1);lastVersion=wardrobeAt;
  const packet={type:'STAR_WARDROBE',appId,sessionId,classId:lesson.id,wardrobeAt,records:wardrobe};
  write(wardrobeKey,packet);post(packet);
 }
 // Snapshot the native score immediately before each real leaderboard update.
 // Manual changes, previous rounds and unranked activities never earn points twice.
 function beforeScoring(){
  before.clear();
  for(const [bucket,map] of [['students',students],['groups',groupsByName]]){
   for(const [name,row] of map)before.set(row,S.points[bucket]?.[honorKey(name,lesson.id)]?.score||0);
  }
 }
 function makeReport(r){
  const errors=new Map(),pointAwards=[];let total=0,right=0;
  const individual=individualReport(r)||r.mode==='duo';
  for(const [i,side] of r.sides.entries()){
   if(i&&['solo','boss'].includes(r.mode))continue;
   for(const q of side.log){
    if(q.missed||(!q.chosen&&!q.timeout&&!q.signal))continue;
    const attempts=q.groupCount??1,hits=q.groupHits??Number(!!q.right);
    total+=attempts;right+=hits;if(hits>=attempts)continue;
    const key=questionKeyForReport(q,q.pic||'');
    if(!errors.has(key)){
     // The host checks the original prompt and answer as well as the ID
     // before it can reattach a picture or offer the question for practice.
     const source=r.deckId===payload.questionBank.bankId?originals.get(key):null;
     errors.set(key,{questionId:source?.id,prompt:String(source?.prompt??q.prompt??'').slice(0,4096),
      correctAnswer:String(source?.answer??q.answer??'').slice(0,4096),wrongCount:0,studentNames:[]});
    }
    const item=errors.get(key),who=q.player||(individual?side.name:null);item.wrongCount+=attempts-hits;
    if(students.has(who)&&!item.studentNames.includes(who))item.studentNames.push(who);
   }
  }
  for(const [bucket,map,targetType] of [['students',students,'student'],['groups',groupsByName,'group']]){
   for(const [name,row] of map){
    const rec=S.points[bucket]?.[honorKey(name,lesson.id)];
    const delta=rec&&before.has(row)?rec.score-before.get(row):0;
    if(delta)pointAwards.push({targetType,targetId:row.id,targetName:row.name,delta,reason:'星穹对决 · '+modeInfo(r.mode).name});
   }
  }
  const winner=outcome(r),winnerLabel=r.mode==='flags'?r.objective.order.filter(t=>t.rank===1).map(t=>t.name).join('、'):
   winner==='all'?'全员获胜':winner==='none'?'挑战结束':winner===-1?'平局':r.sides[winner]?.name;
  // A lesson plan can opt into a fixed award for the winning side instead of leaderboard deltas.
  const bonus=payload.appConfig.winReward;
  if(Number.isInteger(bonus)&&bonus>0&&bonus<=100){
   pointAwards.length=0;
   const targetType=individual?'student':'group';
   for(const [i,side] of r.sides.entries()){
    if(winner!==i&&winner!=='all')continue;
    if(r.temporary||side.inactive||!participated(side)||r.mode==='solo'&&i>0)continue;
    // Duo reports carry the two names only. Other seats must belong to this
    // lesson. Never turn an unmapped team into a student of the same name.
    if(r.mode!=='duo'&&side.classId!==lesson.id)continue;
    if(!individual&&r.mode!=='relay'&&!(supportsLineup(r.mode)&&S.useGroups))continue;
    const row=(individual?students:groupsByName).get(side.name);
    if(row&&!row.absent)pointAwards.push({targetType,targetId:row.id,targetName:row.name,delta:bonus,reason:'串讲对决 · 胜方奖励'});
   }
  }
  return {protocol,openingId:sessionId,sessionId:++round===1?sessionId:sessionId+'.'+round,appId,finishedAt:r.date,summary:{mode:r.mode,durationSec:r.seconds,totalQuestions:total,
   accuracyRate:total?right/total:0,winnerLabel},pointAwards,mistakes:[...errors.values()],
   ...(wardrobeAt?{wardrobeAt,wardrobeRecords:{...wardrobe}}:{})};
 }
 function saved(){
  const item=S.history[0];if(!payload||!item||reported.has(item))return;
  const report=makeReport(item),id=report.sessionId;
  reported.add(item);before.clear();waiting.add(id);
  const old=read(queueKey),queue=Array.isArray(old)?old:[];
  if(!queue.some(r=>r?.sessionId===id)){queue.push(report);write(queueKey,queue)}
  post({type:'STAR_REPORT',report});
  setTimeout(()=>{if(waiting.delete(id))post({type:'STAR_REPORT',report})},1500);
 }
 function voyage(id){
  const names=people.slice(0,2);if(names.length<2)names.push('2 号选手');
  return {names,heroes:S.teams.map(t=>t.hero),goal:Math.max(1,questionCount(deck(),S.rules,id)),seconds:payload.appConfig.questionTimer||0};
 }
 function lineup(players){
  S.teams.forEach((team,i)=>{
   const fallback=starters[i].id;
   team.hero=players?heroFor(players[i]?.name,fallback):bindings.get('g'+relayGroup(i).id)||fallback;
  });
 }
 return {storage,start,saved,unlock,configureCast,voyage,heroFor,lineup,beforeScoring,get volume(){return volume},connect(gain){master=gain;master.gain.value=volume},
  get title(){return clean(payload?.appConfig.title).slice(0,48)},get trial(){return payload?.wardrobePayload?.allowTrialRoom!==false}};
})();
// Retain the native Storage object, including its identity for multi-tab change
// notifications. Access to it can be denied on a local file in private mode.
const localStorage=starBridge?.storage||(()=>{try{return globalThis.localStorage}catch{return null}})();
