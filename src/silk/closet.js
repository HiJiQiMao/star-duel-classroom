// A class record only contains validated item codes and small numeric looks.
// Free play has a different storage key and never provides a competition look.
const allParts=Object.keys(TABS),starts=[0,30];
const workbenchCast=typeof starBridge!=='undefined'&&starBridge?starBridge.configureCast(PEOPLE):null;
const inPool=id=>!workbenchCast||workbenchCast.visible(id);
const visibleCast=record=>workbenchCast?workbenchCast.pool(castFor(record)):castFor(record);
const appearanceNames={head:'星环',cape:'披风',gems:'星饰'};
const labelFor=(k,l)=>male(l)&&appearanceNames[k]||TABS[k][0];
const usable=(k,l)=>!(l.person!==0&&(['hair','face',...schoolTabs].includes(k)))&&(!male(l)||maleTabs().includes(k));
const codeFor=(k,id,person)=>(male(person)&&postParts[k]?'post':'')+k+':'+id;
const isBase=(k,id,person)=>defaults(person)[k]===id;
const allowed=(rec,part,id,person)=>!rec||isBase(part,id,person)||rec.items.includes(codeFor(part,id,person));
// Keep both collections reachable. Within each pair, the character actually
// on stage gets the first turn. This never depends on a child's name or seat.
const routes=[0,30].map(first=>idxList(29).flatMap(i=>[first+i+1,30-first+i+1]));
function nextRoles(earned,person,count=1){
 return routes[Number(male(person))].filter(id=>!earned.includes(id)).slice(0,count);
}
function nextRoleHint(roles,person,count){
 const next=nextRoles(roles,person,PEOPLE.length).find(inPool);
 return next==null?'角色已全部解锁':`再集 ${3-count%3} 件新单品解锁${PEOPLE[next].name}`;
}
function castFor(record){
 if(!record)return idxList(PEOPLE.length);
 const sets=Math.floor(record.items.length/3),roles=record.inherited?[...record.inherited]:[...starts];
 const n=Math.min(PEOPLE.length,Math.max(2+sets,roles.length+sets-(record.priorSets||0)));
 // Earlier profiles without explicit earned IDs use their original order.
 if(roles.length<n)roles.push(...nextRoles(roles,0,n-roles.length));
 return roles;
}
function cleanLook(source,record=null,roles=record&&castFor(record)){
 if(record&&workbenchCast)roles=[...new Set([...roles,...workbenchCast.pool(roles)])];
 const id=Number.isInteger(source?.person)&&PEOPLE[source.person]&&(!record||roles.includes(source.person))?source.person:0;
 const l=defaults(id);
 if(id!==source?.person)return l;
 for(const k of allParts){
  if(l[k]===source[k]||!Number.isInteger(source[k])||!usable(k,l))continue;
  if(record&&!record.items.includes(codeFor(k,source[k],id)))continue;
  if(catalog(k,l).some(x=>x.id===source[k]))l[k]=source[k];
 }
 // A standard uniform is available after the first school piece. It remains
 // a uniform when the child switches to each slot's basic variant.
 if(id===0&&source.school===1&&(!record||schoolTabs.some(k=>l[k])||record.items.some(c=>schoolTabs.includes(c.split(':')[0]))))return scholar(l);
 if(l.hair)l.suit=0;
 return l;
}
function putOn(wear,k,id){
 if(!usable(k,wear)||!catalog(k,wear).some(x=>x.id===id))return wear;
 let l={...wear,[k]:id};
 if(k==='stock'&&l.bottom===6)l.bottom=0;
 if(schoolTabs.includes(k))return scholar(l);
 if(k==='suit')Object.assign(l,{skirt:0,hair:0,dye:0,school:0});
 if(k==='skirt')l.school=0;
 if(k==='hair'&&id)l.suit=0;
 if(k==='dye')l.school=0;
 return l;
}
// IDs of temporarily hidden school and dress items survive a change of
// category, but only the pieces actually visible on the model are selected.
function isWorn(l,k,id){
 if(l[k]!==id)return false;
 if(schoolTabs.includes(k))return tailoring(l)&&!(k==='stock'&&l.bottom===6);
 if(['suit','skirt','footwear','dye'].includes(k)&&tailoring(l))return false;
 return k!=='footwear'||!!l.skirt;
}
// Both the basic uniform and the first dress have zero in every item slot.
// The active wardrobe must also match before hiding the return-to-pin action.
function canRestoreLook(look,pin){
 return !!pin&&pin.person===look.person&&(tailoring(look)!==tailoring(pin)||allParts.some(k=>look[k]!==pin[k]));
}
function outfitName(l){
 if(tailoring(l))return selected('shirt',l).name+' · '+selected('bottom',l).name;
 return selected(l.skirt?'skirt':'suit',l).name;
}
function partsFor(l){
 const result=male(l)?['suit','cape','head','wings','gems','pet']:
  ['suit','skirt','head','cape','wings','pet','gems','dye',...(l.skirt?['footwear']:[])];
 if(l.person===0)result.push('hair','face',...schoolTabs);
 return result;
}
function displayAsset(item){return item.asset==='flats'||item.asset==='pumps'?item.asset+'wear':item.asset}
function itemIcon(item,k){
 if(k==='dye'&&item.id)return `<i class="silkDye" style="background:${SWATCH[item.id]}"></i>`;
 if(!item.asset)return `<i class="silkRemove" aria-hidden="true">↺</i>`;
 const thumb=k==='suit'&&(item.id===0||item.id>=34&&item.id<=41);
 return `<img class="silkIcon" loading="${thumb?'eager':'lazy'}" alt="" decoding="async" draggable="false" data-asset="${thumb?'thumb'+item.id:displayAsset(item)}" style="filter:${item.filter}">`;
}
function fillIcons(container){
 for(const img of container.querySelectorAll('img[data-asset]')){
  img.onerror=()=>{img.style.visibility='hidden';if(img.isConnected)missingArt()};
  try{img.src=imageURL(img.dataset.asset)}catch{img.onerror()}
 }
}
let knownItems;
function inventoryKeys(){
 if(knownItems)return knownItems;
 knownItems=new Set();
 for(let person=0;person<PEOPLE.length;person++){
  for(const k of person===0||person===30?allParts:['suit']){
   if(!usable(k,{person}))continue;
   for(const {id} of catalog(k,{person}))if(!isBase(k,id,person))knownItems.add(codeFor(k,id,person));
  }
 }
 return knownItems;
}
const trialKey=storeKey+'.silk.trial';
// A wish changes the order of rewards, never a score, an owned piece or a
// character's eligibility. It belongs to a student, not to the teacher's rules.
const wishes={auto:'惊喜搭配',flight:'机翼战机',garden:'蝶翼萌宠'};
const safeWish=value=>typeof value==='string'&&Object.hasOwn(wishes,value)?value:'auto';
const newRecord=()=>({items:[],looks:{},pinned:{},last:null,hits:0,attempts:0,rounds:0,wish:'auto'});
const countValue=v=>Number.isSafeInteger(v)&&v>=0?v:0;
// A sparse v1 row may predate pins or tracking, but a broken row must not
// turn into an empty student and be written over on the next successful save.
function validRecord(r){
 if(!r||!Array.isArray(r.items)||r.items.length>2400||r.items.some(code=>!inventoryKeys().has(code)))return false;
 const role=id=>Number.isInteger(id)&&!!PEOPLE[id];
 if(r.last!=null&&!role(r.last))return false;
 if('inherited' in r&&(!Array.isArray(r.inherited)||r.inherited.length>PEOPLE.length||!r.inherited.every(role)))return false;
 for(const k of ['hits','attempts','rounds','priorSets'])if(k in r&&countValue(r[k])!==r[k])return false;
 if((r.hits||0)>(r.attempts||0))return false;
 for(const k of ['looks','pinned'])if(k in r){
  const map=r[k];if(!map||typeof map!=='object'||Array.isArray(map))return false;
  for(const id in map){
   const look=map[id];
   if(!role(look?.person)||String(look.person)!==id)return false;
   for(const part in look)if(!Number.isSafeInteger(look[part]))return false;
  }
 }
 return true;
}
function cleanRecord(raw){
 const r=newRecord();
 if(raw==null)return r;
 if(!Array.isArray(raw.items))throw Error('个人单品清单损坏');
 r.wish=safeWish(raw.wish);
 r.items=[...new Set(raw.items.filter(code=>inventoryKeys().has(code)))];
 if(Array.isArray(raw.inherited)){
  r.inherited=[...new Set([...starts,...raw.inherited.filter(id=>Number.isInteger(id)&&PEOPLE[id])])];
  r.priorSets=Math.min(countValue(raw.priorSets),Math.floor(r.items.length/3));
 }
 const roles=workbenchCast?[...new Set([...castFor(r),...visibleCast(r)])]:castFor(r);
 for(const key of ['looks','pinned'])for(const id of roles){
  if(raw[key]?.[id]?.person===id)r[key][id]=cleanLook(raw[key][id],r,roles);
 }
 if(roles.includes(raw.last))r.last=raw.last;
 for(const k of ['hits','attempts','rounds'])r[k]=countValue(raw[k]);
 return r;
}
// Keep a single validated snapshot in this room. Readers get independent
// cursors and maps. In particular, saving one cannot update a stale cursor.
let recentBook=null;
function storedStudent(value){
 if(!validRecord(value))throw Error('衣橱记录不完整');
 const r=cleanRecord(value);
 for(const wardrobe of [r.looks,r.pinned]){
  for(const look of Object.values(wardrobe))Object.freeze(look);
  Object.freeze(wardrobe);
 }
 Object.freeze(r.items);if(r.inherited)Object.freeze(r.inherited);
 return Object.freeze(r);
}
function rememberBook(id,raw,students){recentBook={id,raw,students:new Map(students)}}
// In browser storage an unworn slot can be omitted. Keep the original
// person and suit IDs, including zero. Reading and private exports always
// expand the same validated full looks, including old non-sparse entries.
const compactStudents=new WeakMap();
function compactStudent(r){
 if(compactStudents.has(r))return compactStudents.get(r);
 const out={...r,looks:{},pinned:{}};
 for(const key of ['looks','pinned'])for(const look of Object.values(r[key])){
  const saved={person:look.person,suit:look.suit};
  for(const slot in look)if(look[slot])saved[slot]=look[slot];
  out[key][look.person]=saved;
 }
 compactStudents.set(r,out);return out;
}
function readClass(id){
 try{
  const raw=localStorage.getItem(lockerKey(id));
  if(raw==null)return {id,raw,students:new Map()};
  if(recentBook?.id===id&&recentBook.raw===raw)return {id,raw,students:new Map(recentBook.students)};
  const data=JSON.parse(raw);
  if(data.version!==1||!Array.isArray(data.people))throw Error('衣橱文件格式不正确');
  const students=new Map();
  for(const row of data.people){
   if(!Array.isArray(row)||row.length!==2)throw Error('衣橱记录不完整');
   const [name,value]=row;
   if(typeof name!=='string'||!name.trim()||students.has(name))throw Error('衣橱名单不完整或重复');
   students.set(name,storedStudent(value));
  }
  rememberBook(id,raw,students);
  return {id,raw,students};
 }catch{return {id,blocked:true,students:new Map()}}
}
function writeClass(book,updates){
 if(book?.blocked||!book)return false;
 try{
  const key=lockerKey(book.id);
  if(localStorage.getItem(key)!==book.raw)return false;
  const students=new Map(book.students);
  for(const [name,r] of updates){
   if(typeof name!=='string'||!name.trim())return false;
   students.set(name,storedStudent(r));
  }
  const raw=JSON.stringify({version:1,people:Array.from(students,([name,r])=>[name,compactStudent(r)])});
  localStorage.setItem(key,raw);book.raw=raw;book.students=students;
  rememberBook(book.id,raw,students);return true;
 }catch{return false}
}
function savedLook(rec,person){
 const id=person??rec.last??0;
 // A pin is a bookmark, never a forced reset on the next round. Older
 // records sometimes have a pin without an active outfit for that role.
 return cleanLook(rec.looks[id]||rec.pinned[id]||defaults(id),rec);
}
// The default makes an outfit first. The two optional collections introduce
// their signature pair in the first three correct answers. Prefer an unseen
// piece over repeats once a child has collected a complete set.
function wishWeight(wish,k,item,airborne){
 if(k!=='pet'&&k!=='wings')return 0;
 const air=item.asset.startsWith('air-');
 if(wish==='auto')return airborne&&air?-1:0;
 if(wish==='garden')return air?6:0;
 if(!air)return 9;
 const shape=airCollection[k][item.id-20][2];
 return shape==='jet'||shape==='star'?0:4;
}
// Keep a favourite character playable even after its own pieces run out.
// The runway can reuse an owned look. The one new piece then goes to an
// available role in this same student's collection. No second prize or fee.
function remainingPieces(p,owned){
 const pool=[],seen=new Set(owned),same=id=>male(p.base.person)===male(id);
 const roles=visibleCast(p.record).sort((a,b)=>Number(same(b))-Number(same(a)));
 for(const person of roles){
  const role={person};
  for(const k of allParts){
   if(!usable(k,role))continue;
   for(const {id,name} of catalog(k,role)){
    const code=codeFor(k,id,person);
    if(seen.has(code)||isBase(k,id,person))continue;
    seen.add(code);pool.push({person,k,id,name,code});
   }
  }
 }
 return pool.reverse();
}
const collectedCode=card=>card.collect?.code||card.code;
const newPiece=card=>!!card.collect||!card.owned;
function earnCard(p){
 const l=p.look,person=l.person;
 const wish=safeWish(p.wish??p.record.wish),clothes=dresses(person).length>1?'suit':'skirt';
 const first=wish==='flight'?['wings','pet',clothes]:wish==='garden'?['pet',clothes,'wings']:[clothes,'pet','wings'];
 const parts=[...first,'head','cape','gems',...(!male(l)?['dye','skirt']:[]),
  ...(person===0?['face','hair','shirt','bottom','stock','shoes']:[]),...(l.skirt?['footwear']:[])];
 const partsUsed=new Set(p.prizes.map(prize=>prize.k)),codes=new Set(p.prizes.map(c=>c.code));
 const ownedCodes=new Set(p.record.items);
 for(const prize of p.prizes)ownedCodes.add(collectedCode(prize));
 const outfit=selected('suit',l),tags=outfit?.tags||[];
 const previous=p.prizes[p.prizes.length-1],flight=l.wings>=20||l.pet>=20;
 let card;
 for(const k of new Set(parts)){
  if(k==='footwear'&&(!l.skirt||tailoring(l)))continue;
  for(const item of catalog(k,l)){
   // Reserve 50 answers plus one bonus. Exclude even a fully dressed
   // starting look so every DIY selection can actually change the outfit.
   if(isBase(k,item.id,person)||p.base[k]===item.id||isWorn(l,k,item.id))continue;
   const code=codeFor(k,item.id,person),owned=ownedCodes.has(code);
   const matches=tags.filter(tag=>item.tags.includes(tag)).length;
   const theme=wishWeight(wish,k,item,flight);
   const priority=(codes.has(code)?300:0)+(owned?100:0)+(partsUsed.has(k)?30:0)+(previous?.k===k?24:0)+
    parts.indexOf(k)*2+theme-matches*.45+Math.random()*1.06;
   if(!card||priority<card.priority)card={priority,k,id:item.id,code,name:item.name,owned};
  }
 }
 if(!card)return null;
 if(p.classId&&card.owned&&ownedCodes.size<inventoryKeys().size){
  if(!p.remaining)p.remaining=remainingPieces(p,ownedCodes);
  while(p.remaining.length){
   const next=p.remaining.pop();
   if(!ownedCodes.has(next.code)){card.collect=next;break}
  }
 }
 p.look=putOn(l,card.k,card.id);
 // A display piece can be reused when a collection is exhausted. It must
 // never swallow a new grant for another unlocked character.
 if(!codes.has(card.code)||card.collect)p.prizes.push(card);
 return card;
}
