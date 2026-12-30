// Optional classroom records. A general lesson export never calls these
// functions. A private backup has to be chosen explicitly and imported as a
// separate class, so that a projection copy cannot overwrite existing work.
const privateFormat='star-duel-silk-1';
const stylePairs=[['浪漫','甜美'],['星辉','优雅'],['清新','甜美'],['华丽','浪漫'],['优雅','清新'],['星辉','华丽']];
function stylePoints(look){
 const pieces=partsFor(look).filter(k=>isWorn(look,k,look[k])&&
  (k==='suit'||schoolTabs.includes(k)||k==='footwear'||look[k]!==0)).map(k=>selected(k,look).tags);
 const bonus=Math.min(4,Math.max(0,pieces.length-1))*5;
 const points=tag=>Math.min(3,pieces.filter(tags=>tags.includes(tag)).length)*10;
 return 20+bonus+Math.max(...stylePairs.map(([a,b])=>points(a)+points(b)));
}
function classBoard(c,book,beauty=false){
 const results=[];
 c.people.forEach((name,index)=>{
  const r=book.students.get(name);if(!r||(!r.attempts&&(!beauty||!r.items.length)))return;
  const look=r.looks[r.last]||savedLook(r,r.last),count=r.items.length,style=stylePoints(look);
  const score=beauty?count*5+style:r.hits*10;
  results.push({name,index,score,count,style,look,hits:r.hits,attempts:r.attempts,
   rate:r.attempts?Math.round(r.hits/r.attempts*100)+'%':'—'});
 });
 results.sort((a,b)=>b.score-a.score||a.index-b.index);
 results.forEach((row,i)=>{row.rank=i&&row.score===results[i-1].score?results[i-1].rank:i+1});
 return results;
}
function scoreRows(rows,beauty,privateNames){
 // Anonymous exports are self-contained. A roster position can itself be
 // a pupil's student number, even after removing the child's display name.
 return [['名次',privateNames?'姓名':'匿名编号',...(beauty?['魅力值','单品数','风格分']:['得分','答对','作答','正确率'])],
  ...rows.map((r,i)=>[r.rank,privateNames?r.name:'选手 '+(i+1),r.score,...(beauty?[r.count,r.style]:[r.hits,r.attempts,r.rate])])];
}
function privateClass(c,book){
 const present=new Set(presentNames(c));
 const groups=typeof rosterFields==='function'&&c.id?rosterFields(S).classes.find(row=>row.id===c.id)?.fixedGroups:null;
 return {format:privateFormat,label:c.label,...(groups?{fixedGroups:groups}:{}),roster:c.people.map(name=>({name,away:!present.has(name),record:book.students.get(name)}))};
}
function invalidPrivate(){throw Error('档案内容不完整或无法识别，未导入。请使用衣橱的私人备份。')}
function previousRecord(raw){
 // Legacy star-silk-students-2 backups used owned, look and savedLooks. Only
 // actual saved outfits can supply an inventory to a pre-whitelist record.
 if(!raw||typeof raw!=='object'||Array.isArray(raw))invalidPrivate();
 const r=newRecord(),hasList=Object.hasOwn(raw,'owned');
 if(hasList&&(!Array.isArray(raw.owned)||raw.owned.length>2400))invalidPrivate();
 if(!Number.isSafeInteger(raw.correct)||raw.correct<0||!Number.isSafeInteger(raw.attempts)||raw.attempts<raw.correct)invalidPrivate();
 r.hits=raw.correct;r.attempts=raw.attempts;
 const roles=new Set(starts),owned=new Set(),known=inventoryKeys();
 if(hasList)for(const k of raw.owned){
  if(typeof k!=='string')invalidPrivate();
  if(known.has(k))owned.add(k);
  const m=/^person:(\d{1,2})$/.exec(k);
  if(m&&PEOPLE[+m[1]])roles.add(+m[1]);
 }
 const inherit=look=>{
  if(!Number.isInteger(look?.person)||!PEOPLE[look.person])invalidPrivate();
  const model=cleanLook(look);
  if(!hasList){
   roles.add(model.person);
   for(const k of allParts){
    const code=codeFor(k,model[k],model.person);
    if(usable(k,model)&&!isBase(k,model[k],model.person)&&known.has(code))owned.add(code);
   }
  }
  if(roles.has(model.person))r.looks[model.person]=model;
 };
 for(let id=0;id<PEOPLE.length;id++)if(raw.savedLooks?.[id]?.person===id)inherit(raw.savedLooks[id]);
 if(raw.look){inherit(raw.look);if(roles.has(raw.look.person))r.last=raw.look.person}
 for(const id of roles)if(raw.pinned?.[id]?.person===id)r.pinned[id]=raw.pinned[id];
 r.items=[...owned];r.inherited=[...roles];r.priorSets=Math.floor(owned.size/3);
 return cleanRecord(r);
}
function legacyNumber(row){
 const id=typeof row.id==='string'?clean(row.id):'';
 if(!id)return '';
 // The original unregistered seat backups already use labels such as 01 号.
 const label=clean(row.name),seat=/^(\d+)\s*号$/.exec(label);
 if(seat&&/^\d+$/.test(id)&&seat[1].replace(/^0+/,'')===id.replace(/^0+/,''))return '';
 return label===id||label.endsWith('·'+id)?'':id;
}
function parsePrivate(data,showNumbers=false){
 const legacy=data?.format==='star-silk-students-2';
 if(!legacy&&data?.format!==privateFormat)invalidPrivate();
 if(!Array.isArray(data.roster)||data.roster.length<1||data.roster.length>200||typeof data.label!=='string'||data.label.length>80)invalidPrivate();
 const counts=new Map();
 for(const row of data.roster){
  if(typeof row?.name!=='string')invalidPrivate();
  const key=norm(row.name);counts.set(key,(counts.get(key)||0)+1);
 }
 const used=new Set(),students=new Map(),people=[],absent=[];
 for(const row of data.roster){
  const repeated=counts.get(norm(row.name))>1;
  const id=!legacy?'':repeated&&typeof row.id==='string'?clean(row.id):legacyNumber(row);
  if(repeated&&!id)invalidPrivate();
  const raw=row.name+(id&&(repeated||showNumbers)?'·'+id:''),name=clean(raw),key=norm(name);
  if(!name||!clean(row.name)||used.has(key)||name.length>12||/^[=+@]/.test(name)||/[\r\n\t,，、;；]/.test(raw))invalidPrivate();
  used.add(key);people.push(name);if(row.away===true)absent.push(name);
  if(!Object.hasOwn(row,'record')||row.record==null)continue;
  const rec=row.record;
  if(!legacy&&(!validRecord(rec)||!Object.hasOwn(rec,'hits')||!Object.hasOwn(rec,'attempts')))invalidPrivate();
  students.set(name,legacy?previousRecord(rec):cleanRecord(rec));
 }
 let fixedGroups;
 if(!legacy&&data.fixedGroups!==undefined){
  try{fixedGroups=checkedFixedGroups(data.fixedGroups,people)}catch{invalidPrivate()}
 }
 return {label:clean(data.label)||'恢复的班级',people,absent,students,legacy,fixedGroups};
}
function classForRestore(data,classes){
 // Use the same maximum length as the roster editor and the portable file.
 // A second export must not truncate two distinct recovered names to one.
 const labels=new Set(classes.map(c=>norm(c.label)));
 const short=(value,max)=>value.slice(0,max).replace(/[\uD800-\uDBFF]$/,'').trimEnd();
 const name=short(data.label,24);
 let label=name,n=1;
 while(labels.has(norm(label))){const suffix='（恢复 '+n+++'）';label=short(name,24-suffix.length)+suffix}
 return {id:uid(),label,people:data.people,progress:{absent:data.absent.join('、'),round:1,used:[]}};
}
