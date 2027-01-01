'use strict';
// The desktop shell and source edition share this self-contained format.
function classroomFormat(){
 const limit=64*1024*1024;
 const idOK=id=>typeof id==='string'&&/^[a-z0-9_-]{1,80}$/i.test(id)&&!Object.prototype.hasOwnProperty.call(Object.prototype,id);
 const text=(v,n)=>typeof v==='string'&&v.length<=n;
 function verifyBank(d){
  if(!d||!idOK(d.id)||!text(d.name,100)||!d.name.trim()||!text(d.tag??'自选',40)
     ||!Array.isArray(d.list)||d.list.length<2||d.list.length>5000)throw Error('bank');
  const limits=[2000,500,500,500,500,3000,400,400];
  for(const row of d.list){
   if(!Array.isArray(row)||row.length<2||row.length>8)throw Error('question');
   const combined=row[6]==='多选题'||row[6]==='排序题';
   if(!row.every((s,i)=>text(s,combined&&i===1?(row[6]==='排序题'?16:4)*(limits[1]+1)-1:limits[i]))
      ||!row[0].trim()||!row[1].trim())throw Error('question');
   if(combined&&row[1].split(/[、|｜]/).some(s=>s.length>limits[1]))throw Error('option');
   if(row[6]==='填空题'){
    const answer=row[1],extra=row.slice(2,5).filter(Boolean);
    const number=answer.length<=14&&/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(answer);
    const tile=/^[a-zA-Z]/.test(answer)?/^[a-zA-Z]$/:/^\p{Script=Han}$/u;
    const chars=[...answer,...extra];
    if(number?extra.length:chars.length>16||chars.some(ch=>!tile.test(ch)))throw Error('option');
   }
   if(row[6]==='排序题'||row[6]==='单词拼写'){
    const spell=row[6]==='单词拼写',parts=spell?[...row[1]]:row[1].split(/[、|｜]/),extra=row.slice(2,5).filter(Boolean);
    if(parts.length<2||parts.length+extra.length>16||parts.some(s=>!s.trim())||spell&&parts.concat(extra).some(s=>!/^[a-zA-Z]$/.test(s)))throw Error('option');
   }
  }
  if(d.subjects!==undefined&&(!Array.isArray(d.subjects)||d.subjects.length!==d.list.length
     ||!d.subjects.every(s=>text(s,40))))throw Error('subjects');
  const images=Object.create(null);
  for(const row of d.list){
   if(row[6]&&!['判断题','数字填空','填空题','多选题','排序题','整题截图','单词拼写','化学方程式'].includes(row[6]))throw Error('type');
   const name=row[7];if(!name||images[name])continue;
   const url=d.images?.[name];
   if(name.length>120||/[\\/:*?"<>|]/.test(name)||!/\.(png|webp|jpe?g)$/i.test(name)
      ||!text(url,4*Math.ceil(16*1024*1024/3)+23)||!/^data:image\/(?:jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(url))throw Error('image');
   images[name]=url;
  }
  return {...(Object.keys(images).length?{images}:{}),id:d.id,name:d.name,tag:d.tag??'自选',list:d.list,...(d.subjects?{subjects:d.subjects}:{})};
 }
 function banksOnly(value){
  if(!value||!Array.isArray(value.decks)||!value.unitChanges||typeof value.unitChanges!=='object'
     ||Array.isArray(value.unitChanges)||!(value.current===''||idOK(value.current)))throw Error('format');
  const decks=value.decks.map(verifyBank),ids=new Set(decks.map(d=>d.id));
  if(ids.size!==decks.length)throw Error('duplicate');
  const unitChanges={};
  for(const [key,d] of Object.entries(value.unitChanges)){
   if(!idOK(key)||ids.has(key)||(d!==null&&d.id!==key))throw Error('unit');
   unitChanges[key]=d===null?null:verifyBank(d);
  }
  return {decks,unitChanges,current:value.current};
 }
 // This function is also embedded in the offline game. A grouping belongs to
 // one roster. Never import a team from another class, scores or draw history.
 function checkedFixedGroups(raw,people){
  if(raw===undefined)return undefined;
  if(!Array.isArray(raw)||raw.length<2||raw.length>200)throw Error('groups');
  const available=new Set(people),labels=new Set();
  return raw.map(g=>{
   if(!g||typeof g.name!=='string'||!g.name.trim()||g.name!==g.name.trim()||g.name.length>10||
      /[\r\n\t]/.test(g.name)||labels.has(g.name)||!Array.isArray(g.members)||!g.members.length||
      g.members.some(n=>!available.delete(n)))throw Error('groups');
   labels.add(g.name);
   return {name:g.name,members:g.members.slice()};
  });
 }
 // Also embedded in both renderers. Keep duplicates: each occurrence is a wheel sector.
 function checkedRewards(value){
  if(value?.rewards===undefined)return {};
  if(!value.rewards||typeof value.rewards!=='object'||Array.isArray(value.rewards)||
     (value.rewardPublic!==undefined&&typeof value.rewardPublic!=='boolean'))throw Error('rewards');
  function list(items){
   if(!Array.isArray(items)||!items.length||items.length>1000)throw Error('rewards');
   return items.map(item=>{
    if(typeof item!=='string'||!item.trim()||item.length>2000||/[\u0000-\u001f\u007f]/.test(item))throw Error('rewards');
    return item.trim();
   });
  }
  return {rewards:{win:list(value.rewards.win),lose:list(value.rewards.lose)},rewardPublic:value.rewardPublic!==false};
 }
 function classesOnly(value){
  if(!value||!Array.isArray(value.classes))throw Error('classes');
  const ids=new Set(),labels=new Set();
  const classes=value.classes.map(c=>{
   if(!c||!idOK(c.id)||ids.has(c.id)||!text(c.label,80)||!c.label.trim()||labels.has(c.label)
     ||!Array.isArray(c.people)||c.people.length<1||c.people.length>200
     ||!c.people.every(n=>text(n,12)&&n.trim()&&!/[\r\n\t,，、;；]/.test(n))||new Set(c.people).size!==c.people.length)throw Error('class');
   ids.add(c.id);labels.add(c.label);
   const groups=checkedFixedGroups(c.fixedGroups,c.people);
   return {id:c.id,label:c.label,people:c.people,...(groups?{fixedGroups:groups}:{})};
  });
  return {classes,lastClass:ids.has(value.lastClass)?value.lastClass:classes[0]?.id||'',...checkedRewards(value)};
 }
 return {limit,idOK,banksOnly,classesOnly,checkedFixedGroups,checkedRewards};
}
module.exports=classroomFormat;
