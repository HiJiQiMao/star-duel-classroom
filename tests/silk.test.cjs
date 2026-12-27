'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=name=>fs.readFileSync(path.join(__dirname,'..','src',name+'.js'),'utf8');
const json=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','src',name+'.json'),'utf8'));
const plain=x=>JSON.parse(JSON.stringify(x));
function makeApi(random){
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
 const room=['flight','catalog','school','ornaments','closet','rules','archive'].map(s=>src('silk/'+s)).join('\n');
 const exports=['drawRoster','markRoster','classBoard','stylePoints','scoreRows','classForRestore','privateClass','parsePrivate','previousRecord','isWorn','tuneChoices','airFiles','courierFox','postDecoration','male','defaults','postParts','catalog','partsFor','usable','codeFor','isBase','cleanLook','allowed','castFor','inventoryKeys','putOn','cleanRecord','newRecord','writeClass','readClass','lockerKey','trialKey','earnCard','silkKinds','currentTime','holdClock','restartClock','makeMatch','advanceSeats','acceptChoice','prepareLooks','afterMatch','prizeChoice','combineLook','buildReport','drawSilk','attempts','rankings','isRight','silkPreferences','savedLook','labelFor'];
 exports.push('canRestoreLook','outfitName');
 const task=src('rich').split('// Only generate the markup')[0];
 const program=`const clean=v=>String(v??'').trim(),norm=v=>clean(v).toLowerCase();
 const idxList=n=>Array.from({length:n},(_,i)=>i),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 const shuffle=a=>[...a].reverse(),clipIndex=new Set(),uid=()=>Math.random().toString(36);
 const storeKey='game',S={rules:{partySize:3}},presentNames=c=>c.people.filter(name=>name!=='缺席');
 ${src('mode-info')}\n${src('decks')}\n${task}
 (function(){\n${room}\nreturn {${exports.join(',')}};})();`;
 const sandbox={PEOPLE:json('silk/models').people,localStorage:storage,clearTimeout};
 if(random)sandbox.Math=Object.assign(Object.create(Math),{random});
 const api=vm.runInNewContext(program,sandbox);
 return {...api,storage};
}
const api=makeApi();
const d={id:'t',name:'练习',list:Array.from({length:40},(_,i)=>[String(i+1),'yes','no','','',''])};
function round(kind='duel',r={},count=5){
 const rules=api.silkPreferences({kind,goal:count,...r});
 const players=Array.from({length:api.silkKinds[kind].count},(_,i)=>({classId:'c',name:'选手'+i,base:api.defaults(i%2?30:0),record:api.newRecord()}));
 return api.makeMatch(d,rules,players,api.drawSilk(d,rules),700);
}
const submit=(g,i,b=true,time=1)=>api.acceptChoice(g,i,g.sides[i].stamp,b?'yes':'no',time);
const report=g=>api.buildReport(g,'时间到',15000);
test('An existing class can wear its painted wing and companion codes without reacquiring items',()=>{
 const sets={wings:'云隼机翼 烈焰战翼 苍穹光翼 琥珀星帆 青玉星帆 星云水晶',pet:'巡航小鲸 抹茶小鲸 云霞小鲸 闪电号 破晓号 极光号'};
 for(const person of [0,30])for(let i=0;i<6;i++){
  const id=20+i,look={...api.defaults(person),pet:id,wings:id};
  const items=['wings:'+id,'pet:'+id];
  const r=api.cleanRecord({...api.newRecord(),items,last:person,looks:{[person]:look},pinned:{[person]:look}});
  assert.deepEqual(plain(api.savedLook(r)),plain(look));assert.deepEqual(plain(r.pinned[person]),plain(look));
  assert.deepEqual(new Set(r.items),new Set(items));
  for(const [part,names] of Object.entries(sets)){
   const it=api.catalog(part,look).find(t=>t.id===id);
   assert.equal(it.name,names.split(' ')[i]);assert.equal(it.asset,`air-${part}-${i}`);
   assert.equal(api.airFiles.get(it.asset),(part==='wings'?'flightW':'flightP')+i);
   assert.equal(api.savedLook({...r,items:[]})[part],0);
  }
 }
 assert.ok(!api.airFiles.has('air-pet-6'));assert.match(api.courierFox(),/silkFoxTail/);
});
test('Mixed seat counts keep random turns balanced across partial groups, including a fixed champion',()=>{
 for(const size of [4,5,6,7,11,20,23,24,39,60,199])for(const defending of [false,true]){
  const people=Array.from({length:size},(_,i)=>'同学'+i),keep=defending?[people[0]]:[],turns=new Map();
  let prior=[];
  for(let i=0;i<135;i++){
   const n=[4,3,2,2,4,2,3][i%7];
   const names=api.drawRoster(people,n,turns,prior,keep);
   assert.equal(new Set(names).size,n);if(defending)assert.equal(names[0],people[0]);
   api.markRoster(turns,names);
   const counts=people.slice(keep.length).map(name=>turns.get(name)||0);
   assert.ok(Math.max(...counts)-Math.min(...counts)<=1,`${size} students in round ${i}`);
   prior=names;
  }
 }
});
test('Seat previews never consume a turn, a hand-picked child stays and previously seated names lose ties',()=>{
 const names=['甲','乙','丙','丁','戊'],turns=new Map(),last=['戊','丁'];
 assert.deepEqual(plain(api.drawRoster(names,3,turns,last)),['丙','乙','甲']);
 assert.deepEqual(plain(api.drawRoster(names,3,turns,last,['戊'])),['戊','丙','乙']);
 assert.equal(turns.size,0);
 api.markRoster(turns,['甲','乙','丙','丁']);api.markRoster(turns,['戊','丁']);
 assert.ok(!api.drawRoster(names,4,turns,[]).includes('丁'));
});
test('The wardrobe opens as a five-question independent game. A course can export settings, never its participants',()=>{
 assert.deepEqual(plain(api.silkPreferences({kind:'other',goal:-2,timer:-1,diy:61,reward:'manual',roster:['学生'],slow:1})),
  {kind:'duel',goal:5,timer:90,reward:'auto',diy:30,order:false,low:false,slow:false});
 for(const n of [10,11,37,60])assert.equal(api.silkPreferences({diy:n}).diy,n);
 for(const n of [0,1,600,3600])assert.equal(api.silkPreferences({timer:n}).timer,n);
});
test('Independent seats answer and advance separately, ignoring a duplicate submit and releases from the preceding question',()=>{
 for(const kind of ['duel','trio','quartet']){
  const g=round(kind),[a,b]=g.sides;
  assert.ok(submit(g,0,true,100));assert.equal(a.score,10);assert.equal(a.prizes.length,1);
  assert.equal(submit(g,0),false);assert.equal(b.locked,false);
  assert.equal(api.advanceSeats(g,1149).length,0);
  assert.equal(api.advanceSeats(g,1150).length,1);
  assert.equal(a.index,1);assert.equal(b.index,0);assert.equal(b.phase,'answer');
  assert.equal(api.acceptChoice(g,0,1,'yes',1200),false);
  assert.ok(submit(g,1,false,1230));assert.equal(b.score,0);assert.equal(b.prizes.length,0);
  assert.ok(submit(g,0,true,1270));assert.ok(a.ready<b.ready);
  api.advanceSeats(g,2400);assert.equal(b.phase,'feedback');assert.ok(submit(g,0,true,2410));
  assert.equal(a.score,30);assert.equal(a.shows,1);assert.equal(a.feedback.show,true);
  assert.equal(a.prizes.length,3);assert.equal(a.record.items.length,0);
 }
});
test('Rush gives exactly one chance, hides an error until the other side answers and excludes unclaimed questions',()=>{
 const g=round('rush'),[a,b]=g.sides;
 assert.deepEqual(plain(a.questions),plain(b.questions));assert.notEqual(a.questions[0].options,b.questions[0].options);
 assert.ok(submit(g,1,false,0));assert.equal(b.phase,'waiting');assert.equal(submit(g,1,true,10),false);
 assert.ok(submit(g,0,true,21));assert.equal(a.ready,b.ready);assert.equal(b.feedback.right,false);
 assert.equal(api.advanceSeats(g,1420).length,0);assert.equal(api.advanceSeats(g,1421).length,2);assert.ok(submit(g,0,true,2450));assert.equal(b.log[1].missed,true);
 assert.equal(api.attempts(b),1);assert.equal(api.attempts(a),2);assert.equal(a.score,20);assert.equal(b.score,0);
 api.advanceSeats(g,4000);assert.ok(submit(g,1,false,4100));assert.ok(submit(g,0,false,4200));
 assert.equal(a.ready,b.ready);assert.equal(a.combo,0);assert.equal(b.prizes.length,0);
});
test('A rebound in rush keeps the full explanation time, slow review never makes a clean answer wait',()=>{
 const g=round('rush',{slow:true}),[a,b]=g.sides;
 submit(g,0,false,10);assert.equal(a.ready,Infinity);submit(g,1,true,600);
 assert.equal(a.ready,5300);assert.equal(b.ready,5300);
 assert.equal(api.advanceSeats(g,5299).length,0);assert.equal(api.advanceSeats(g,5300).length,2);
 submit(g,1,true,5400);assert.equal(a.ready,6450);assert.equal(b.ready,6450);
});
test('A pause freezes deadlines, individual feedback transitions and the whole-game timer',()=>{
 const g=round('trio',{timer:10});submit(g,0,true,40);api.holdClock(g,1100);
 assert.equal(api.currentTime(g,90000),400);assert.equal(api.advanceSeats(g,8000).length,0);
 assert.equal(submit(g,2),false);api.restartClock(g,10300);assert.equal(api.currentTime(g,11000),1100);
 assert.equal(api.advanceSeats(g,api.currentTime(g,11000)).length,1);
 assert.equal(submit(g,2,true,10000),false);assert.ok(submit(g,2,true,9999));
 assert.equal(round('duel',{timer:0}).limit,Infinity);
});
test('No score means no prizes or rank. Ties keep all leaders and participants who never answered are unranked',()=>{
 const g=round('quartet',{reward:'winner'});assert.equal(report(g).unranked,'本局无人得分');
 submit(g,0);submit(g,1);submit(g,2,false);
 const r=report(g);assert.deepEqual(plain(api.rankings(r).map(t=>t.rank)),[1,1,3,null]);
 assert.deepEqual(plain(api.prepareLooks(g,r)),[0,1]);assert.equal(g.sides[3].confirmed,true);
});
test('Teacher controls grant outfit editing to just the leader, everyone who scored or nobody without changing ownership',()=>{
 for(const [reward,expect] of [['winner',[0]],['everyone',[0,1]],['auto',[]]]){
  const g=round('trio',{reward});submit(g,0);submit(g,1);submit(g,2,false);
  api.advanceSeats(g,2900);submit(g,0,true,3000);submit(g,1,false,3000);
  assert.deepEqual(plain(api.prepareLooks(g,report(g))),expect);
  for(const p of g.sides){const r=api.afterMatch(p);assert.equal(r.items.length,p.hits);assert.equal(r.attempts,api.attempts(p))}
 }
});
test('One through forty bank rows work with every layout. No student repeats a question within the same sheet',()=>{
 for(const kind of Object.keys(api.silkKinds))for(let size=1;size<=40;size++)for(const order of [false,true]){
  const bank={...d,list:d.list.slice(0,size)},before=JSON.stringify(bank),goal=7;
  const hands=api.drawSilk(bank,{kind,order,goal},4);
  assert.equal(hands.length,api.silkKinds[kind].count);assert.equal(JSON.stringify(bank),before);
  for(const hand of hands){assert.equal(hand.length,Math.min(size,goal));assert.equal(new Set(hand.map(q=>q.prompt)).size,hand.length)}
  if(kind==='rush')assert.deepEqual(plain(hands[0]),plain(hands[1]));
  else if(size>=hands.length*goal)assert.equal(new Set(hands.flat().map(q=>q.prompt)).size,hands.length*goal);
 }
});
test('New students have base looks only, guest cosmetics do not enter an identified seat, three different pieces unlock a new role',()=>{
 const r=api.newRecord();assert.deepEqual(plain(api.castFor(r)),[0,30]);assert.equal(api.castFor(null).length,60);
 const sample={...api.defaults(0),head:1,hair:2,suit:38,wings:3,school:1,shirt:5,pet:2};
 assert.deepEqual(plain(api.cleanLook(sample,r)),plain(api.defaults(0)));
 assert.deepEqual(plain(api.cleanLook(api.defaults(47),r)),plain(api.defaults(0)));
 const saved=api.cleanRecord({...r,items:['pet:1','pet:1','head:2','invalid:4','person:22','suit:2000']});
 assert.equal(saved.items.length,2);assert.equal(api.castFor(saved).length,2);
 const richer=api.cleanRecord({...saved,items:[...saved.items,'head:3']});assert.equal(api.castFor(richer).length,3);
 assert.equal(api.allowed(richer,'head',3,30),false);assert.equal(api.allowed(richer,'pet',1,30),true);
});
test('Every role fits the whitelist, every valid piece has an asset or a procedural swatch and the final role is obtainable',()=>{
 const all=api.inventoryKeys(),r=api.cleanRecord({...api.newRecord(),items:[...all]});
 assert.ok(all.size>=174,'not enough distinct items to reach level 60: '+all.size);
 assert.equal(new Set(api.castFor(r)).size,60);
 const files=new Set(fs.readdirSync(path.join(__dirname,'../src/silk/art')));
 for(let id=0;id<60;id++){
  const base=api.defaults(id);assert.deepEqual(plain(api.cleanLook(base,r)),plain(base));
  for(const k of api.partsFor(base))for(const it of api.catalog(k,base)){
   assert.ok(api.allowed(r,k,it.id,id));if(!it.asset||/^(post|air)-/.test(it.asset))continue;
   const file=(['pumps','flats'].includes(it.asset)?it.asset+'wear':it.asset)+'.webp';assert.ok(files.has(file),file);
  }
 }
});
test('The character on stage chooses which of each pair comes first. Previously unlocked characters never switch or disappear',()=>{
 const earn=(record,person,items)=>{
  const p={record,base:api.defaults(person),look:api.defaults(person),hits:items.length,
   log:items.map(()=>({right:true})),prizes:items.map(code=>({code}))};
  const next=api.afterMatch(p),back=api.cleanRecord(plain(next));
  assert.deepEqual(plain(api.castFor(next)),plain(api.castFor(back)));
  assert.equal(back.last,person);return {rec:back,added:plain(p.unlocks)};
 };
 const codes=[...api.inventoryKeys()];assert.ok(codes.length>=174);
 const old=api.cleanRecord({...api.newRecord(),items:codes.slice(0,3),last:30});
 assert.deepEqual(plain(api.castFor(old)),[0,30,1]);
 for(const start of [0,30]){
  let r=api.newRecord();const got=[0,30];
  for(let i=0;i<58;i++){
   const person=i%4===0?start:30-start;
   const partial=earn(r,person,codes.slice(i*3,i*3+2));assert.deepEqual(partial.added,[]);
   const done=earn(partial.rec,person,[codes[i*3+2],codes[i*3]]);assert.equal(done.added.length,1);
   const next=done.added[0];if(i%2===0)assert.equal(next,person+1+i/2);
   assert.ok(!got.includes(next));got.push(next);r=done.rec;
   assert.deepEqual(plain(api.castFor(r)),got);
  }
  assert.equal(got.length,60);assert.deepEqual(earn(r,30,codes.slice(174,177)).added,[]);
  const backup=api.privateClass({label:'星班',people:['同学']},{students:new Map([['同学',r]])});
  assert.deepEqual(plain(api.castFor(api.parsePrivate(plain(backup)).students.get('同学'))),got);
 }
});
test('Both starters can collect all items without changing role. Duplicate wear never grants a second item or a locked outfit',()=>{
 const pool=api.inventoryKeys();
 for(const person of [0,30])for(const goal of [1,5,50]){
  let r=api.newRecord(),redirected=0;
  for(let n=0;n<260;n+=goal){
   const look=api.savedLook(r,person),roles=api.castFor(r),expected=new Set(r.items);
   const p={classId:'math',record:r,base:look,look,prizes:[],hits:0,log:[]};
   for(let i=0;i<goal;i++){
    const card=api.earnCard(p);p.hits++;p.log.push({right:true});
    assert.ok(api.isWorn(p.look,card.k,card.id));
    if(card.collect){
     redirected++;assert.ok(card.owned&&expected.has(card.code));
     const j=card.collect;assert.ok(roles.includes(j.person));assert.ok(!expected.has(j.code));
     assert.equal(j.code,api.codeFor(j.k,j.id,j.person));
     assert.ok(api.catalog(j.k,{person:j.person}).some(v=>v.id===j.id&&v.name===j.name));
    }
    expected.add(card.collect?.code||card.code);
   }
   const next=api.afterMatch(p);
   assert.equal(next.last,person);assert.deepEqual(new Set(next.items),expected);
   assert.ok(next.items.length-r.items.length<=goal);
   if(goal<=5)assert.equal(next.items.length,Math.min(n+goal,pool.size));
   assert.deepEqual(plain(api.savedLook(next,person)),plain(p.look));
   assert.equal(api.castFor(next).length,Math.min(2+Math.floor(next.items.length/3),60));
   r=next;
  }
  assert.ok(redirected>0);assert.equal(r.items.length,pool.size);assert.equal(r.items.length,196);
 }
});
test('The basic school uniform is only available after earning school clothing and survives saving all basic variants',()=>{
 const school={...api.defaults(0),school:1},r=api.newRecord();
 assert.equal(api.cleanLook(school,r).school,0);
 r.items.push('pet:2');assert.equal(api.cleanLook(school,r).school,0);
 r.items.push('shirt:1');const dressed=api.putOn(api.defaults(0),'shirt',1);
 const basic=api.putOn(dressed,'shirt',0);assert.deepEqual(plain(api.cleanLook(basic,r)),school);
 r.looks[0]=basic;r.last=0;const store=makeApi();assert.ok(store.writeClass(store.readClass('unit'),[['学生',r]]));
 const again=makeApi();again.storage.setItem(again.lockerKey('unit'),store.storage.getItem(store.lockerKey('unit')));
 assert.deepEqual(plain(again.savedLook(again.readClass('unit').students.get('学生'))),school);
});
test('Switching between a basic uniform and a basic dress keeps the pinned outfit reachable in either direction',()=>{
 const dress=api.defaults(0),uniform=api.putOn(dress,'shirt',0);
 assert.equal(api.canRestoreLook(dress,uniform),true);assert.equal(api.canRestoreLook(uniform,dress),true);
 assert.equal(api.canRestoreLook(dress,api.defaults(30)),false);assert.equal(api.canRestoreLook(dress),false);
 assert.equal(api.canRestoreLook(uniform,{...uniform}),false);
 assert.equal(api.outfitName(uniform),'月白衬衣 · 樱花百褶');assert.notEqual(api.outfitName(uniform),api.outfitName(dress));
 const skirt=api.catalog('skirt',dress).find(it=>it.id);
 assert.equal(api.outfitName(api.putOn(dress,'skirt',skirt.id)),skirt.name);
});
test('Class storage keeps names and classrooms separate. Stale windows and damaged lists cannot overwrite a newer record',()=>{
 const a=makeApi(),first=a.readClass('a'),stale=a.readClass('a'),other=a.readClass('b');
 const r=a.newRecord();r.items.push('head:3');r.last=0;r.pinned[0]={...a.defaults(0),head:3};
 assert.ok(a.writeClass(first,[['同学·01',r],['同学·02',a.newRecord()],['__proto__',a.newRecord()]]));
 assert.equal(a.writeClass(stale,[['同学·01',a.newRecord()]]),false);
 assert.ok(a.writeClass(other,[['同学·01',a.newRecord()]]));
 assert.equal(a.readClass('b').students.get('同学·01').items.length,0);
 assert.equal(a.readClass('a').students.get('同学·01').pinned[0].head,3);
 assert.equal(a.readClass('a').students.get('同学·02').items.length,0);assert.ok(a.readClass('a').students.has('__proto__'));
 a.storage.setItem(a.trialKey,JSON.stringify({last:38}));assert.equal(a.readClass('a').students.get('同学·02').last,null);
 for(const raw of ['?','{}','{"version":1,"people":[["孩子",{"items":false}]]}']){
  a.storage.setItem(a.lockerKey('a'),raw);const book=a.readClass('a');assert.equal(book.blocked,true);
  assert.equal(a.writeClass(book,[['同学·01',r]]),false);assert.equal(a.storage.getItem(a.lockerKey('a')),raw);
 }
});
test('Cached wardrobes are immutable across viewers and never acknowledge a failed or stale write',()=>{
 const a=makeApi(),book=a.readClass('test'),first={...a.newRecord(),items:['pet:1'],last:0,looks:{0:{person:0,pet:1}}};
 assert.ok(a.writeClass(book,[['同学',first]]));
 const read=a.readClass('test'),stale=a.readClass('test');assert.notEqual(read.students,stale.students);
 const prior=stale.students.get('同学');assert.equal(prior,read.students.get('同学'));
 assert.ok(Object.isFrozen(prior.items));assert.ok(Object.isFrozen(prior.looks[0]));
 const set=a.storage.setItem;a.storage.setItem=()=>{throw Error('空间不足')};
 assert.equal(a.writeClass(read,[['同学',a.newRecord()]]),false);
 assert.equal(a.readClass('test').students.get('同学').looks[0].pet,1);
 a.storage.setItem=set;assert.ok(a.writeClass(read,[['同学',a.newRecord()]]));
 assert.equal(a.writeClass(stale,[['同学',first]]),false);
 assert.equal(a.readClass('test').students.get('同学').items.length,0);
 const other={version:1,people:[['同学',{...first,hits:6,attempts:7}]]};
 set(a.lockerKey('test'),JSON.stringify(other));assert.equal(a.readClass('test').students.get('同学').hits,6);
});
test('A partial class, invalid counter or malformed look cannot be overwritten by the next lesson',()=>{
 const a=makeApi(),key=a.lockerKey('test'),good=a.newRecord();
 const records=[{...good,items:[null]},{...good,items:['unknown:4']},{...good,hits:1},{...good,hits:-1},
  {...good,attempts:'4'},{...good,looks:{0:{person:1}}},{...good,pinned:null},{...good,pinned:{0:{person:0,head:'not a number'}}},
  {...good,inherited:['0']},{...good,last:60},{...good,priorSets:-1},{...good,rounds:1.5}];
 const invalid=[['乙'],['乙',null],['甲',good],[' ',good],['乙',good,good],'乙丙',...records.map(r=>['乙',r])];
 for(const row of invalid){
  const raw=JSON.stringify({version:1,people:[['甲',good],row]});a.storage.setItem(key,raw);
  const book=a.readClass('test');assert.ok(book.blocked);assert.equal(book.students.size,0);
  assert.equal(a.writeClass(book,[['甲',good]]),false);assert.equal(a.storage.getItem(key),raw);
 }
 for(const record of records)assert.throws(()=>a.parsePrivate({format:'star-duel-silk-1',label:'班',roster:[{name:'乙',record}]}));
 a.storage.setItem(key,JSON.stringify({version:1,people:[['甲',{items:['pet:2']}]]}));
 const sparse=a.readClass('test');assert.ok(!sparse.blocked);assert.equal(sparse.students.get('甲').attempts,0);
 assert.ok(a.writeClass(sparse,[['丙',good]]));assert.deepEqual(plain(a.readClass('test').students.get('甲').items),['pet:2']);
});
test('Full records and compact records in a new window restore the exact same looks and pins for all 60 characters',()=>{
 const a=makeApi(),b=makeApi(),key=a.lockerKey('large');
 const original={...a.newRecord(),items:[...a.inventoryKeys()],last:0,wish:'flight',rounds:53,hits:325,attempts:371};
 for(let i=0;i<60;i++){
  original.looks[i]={...a.defaults(i),wings:20,pet:24,head:1,cape:2};
  original.pinned[i]={...a.defaults(i),wings:1,pet:1};
 }
 original.looks[0]=a.putOn(original.looks[0],'bottom',6);
 original.pinned[0]={...a.defaults(0),suit:39,skirt:99,dye:1,footwear:1};
 const full=JSON.stringify({version:1,people:[['同学',original]]});a.storage.setItem(key,full);
 const book=a.readClass('large'),valid=plain(book.students.get('同学'));
 assert.ok(a.writeClass(book,[['同学',original]]));const compact=a.storage.getItem(key);
 assert.ok(compact.length<full.length*.6);
 b.storage.setItem(key,compact);const restored=plain(b.readClass('large').students.get('同学'));
 assert.deepEqual(restored,valid);assert.equal(restored.looks[0].school,1);
 assert.equal(restored.pinned[59].head,0);assert.equal(restored.pinned[0].suit,39);
});
test('A full 50-question lesson plus the double reward changes every look without losing a card',()=>{
 for(const person of [0,1,8,25,30,59]){
  const base=api.defaults(person),record=api.newRecord();
  const p={base,look:{...base},record,prizes:[],diy:true,choices:new Map()};
  const cards=[];
  for(let j=0;j<51;j++){
   const old={...p.look};const card=api.earnCard(p);
   assert.ok(card,person+' at '+j);assert.ok(api.isWorn(p.look,card.k,card.id),card.code);
   assert.ok(!api.isWorn(old,card.k,card.id));assert.notDeepEqual(plain(p.look),old);
   cards.push(card.code);
  }
  assert.equal(new Set(cards).size,51);assert.equal(p.prizes.length,51);
  api.tuneChoices(p);
  for(const card of [...p.prizes,...p.prizes].reverse()){
   api.prizeChoice(p,card);
   for(const c of p.choices.values())assert.equal(api.isWorn(p.look,c.k,c.id),true);
  }
 }
});
test('An accessory alternative replaces the original selection. Incompatible items are unmarked, never forfeited',()=>{
 const p=round().sides[0];p.diy=true;p.choices=new Map();
 const card=(k,id)=>({k,id,code:k+':'+id,name:k+id});
 const suit=card('suit',39),skirt=card('skirt',99),stock=card('stock',1),pants=card('bottom',6),shirt=card('shirt',1),pet=card('pet',3),whale=card('pet',20);
 p.prizes=[suit,skirt,stock,pants,shirt,pet,whale];
 api.prizeChoice(p,skirt);api.prizeChoice(p,suit);assert.equal(p.choices.has('skirt'),false);assert.equal(p.look.suit,39);
 api.prizeChoice(p,shirt);assert.equal(p.choices.has('suit'),false);assert.equal(p.look.school,1);
 api.prizeChoice(p,stock);api.prizeChoice(p,pants);assert.equal(p.choices.has('stock'),false);
 api.prizeChoice(p,stock);assert.equal(p.choices.has('bottom'),false);assert.equal(p.look.stock,1);
 api.prizeChoice(p,pet);const hint=api.prizeChoice(p,whale);
 assert.match(hint.full,/替换.+保留/);assert.match(hint.brief,/保留/);assert.equal(hint.tiny,'已换');assert.equal(p.choices.get('pet'),whale);
 p.confirmed=true;api.prizeChoice(p,pet);assert.equal(p.look.pet,20);
 const result=api.afterMatch(p);assert.equal(result.items.length,p.prizes.length);assert.equal(result.looks[0].pet,20);
});
test('DIY uses the order of taps, so adding a companion never removes a dress, dye or shoes drawn before a suit',()=>{
 const p=round().sides[0];p.diy=true;p.choices=new Map();
 const card=(k,id)=>({k,id,code:k+':'+id,name:k+id});
 const dye=card('dye',1),skirt=card('skirt',99),shoes=card('footwear',1),suit=card('suit',39),pet=card('pet',3);
 p.prizes=[dye,skirt,shoes,suit,pet];
 for(const choice of [suit,skirt,shoes,dye,pet])api.prizeChoice(p,choice);
 for(const choice of p.prizes){
  assert.equal(p.choices.get(choice.k),choice,choice.k);
  assert.equal(api.isWorn(p.look,choice.k,choice.id),true,choice.k);
 }
 const look=plain(p.look);api.prizeChoice(p,pet);assert.deepEqual(plain(p.look),{...look,pet:0});
 assert.deepEqual(plain(api.afterMatch(p).looks[0]),{...look,pet:0});
});
test('Every fully equipped role can earn fifty alternatives, remove cards and save the displayed DIY outfit',()=>{
 const all=[...api.inventoryKeys()];
 for(let person=0;person<60;person++){
  const record={...api.newRecord(),items:all,inherited:Array.from({length:60},(_,i)=>i)};
  let base=api.defaults(person);
  for(const k of api.partsFor(base)){
   const piece=api.catalog(k,base).at(-1);if(piece)base=api.putOn(base,k,piece.id);
  }
  base=api.cleanLook(base,record);
  const p={base,look:{...base},record,prizes:[],choices:new Map(),diy:true,log:[],hits:0};
  for(let j=0;j<50;j++){
   const card=api.earnCard(p);assert.ok(card);assert.notEqual(card.id,base[card.k]);
   assert.ok(api.isWorn(p.look,card.k,card.id));p.log.push({right:true});p.hits++;
  }
  assert.equal(new Set(p.prizes.map(c=>c.code)).size,50);
  api.tuneChoices(p);
  for(let i=0;i<100;i++){
   const card=p.prizes[(i*17)%50],old={...p.look},on=p.choices.get(card.k)===card;
   api.prizeChoice(p,card);
   assert.equal(api.isWorn(p.look,card.k,card.id),!on);
   if(['wings','cape','pet','gems','head','face'].includes(card.k)){
    assert.deepEqual(plain(p.look),{...old,[card.k]:on?base[card.k]:card.id});
   }
  }
  const rec=api.afterMatch(p);assert.equal(rec.items.length,all.length);
  assert.deepEqual(plain(api.savedLook(rec,person)),plain(p.look));
 }
});
test('A fully dressed student can collect all 51 prizes in the longest awakening game, even with no spare suit',()=>{
 for(let person=30;person<60;person++){
  let base=api.defaults(person),record=api.newRecord();record.inherited=[...new Set([0,30,person])];
  for(const k of api.partsFor(base)){
   const {id}=api.catalog(k,base).at(-1);base=api.putOn(base,k,id);
   record.items.push(api.codeFor(k,id,person));
  }
  const bank={...d,list:Array.from({length:100},(_,i)=>[String(i+1),'yes','no','','',''])};
  const r=api.silkPreferences({kind:'awaken',goal:50,reward:'everyone'});
  const seats=[{base,record,classId:'extra',name:'甲'},{base:api.defaults(0),record:api.newRecord(),classId:'extra',name:'乙'}];
  const g=api.makeMatch(bank,r,seats,api.drawSilk(bank,r),0),p=g.sides[0];p.power='gift';
  const received=[];
  for(let i=0;i<50;i++){
   const now=i*1100;assert.ok(submit(g,0,true,now));
   for(const card of [p.feedback.card,p.feedback.extra].filter(Boolean))received.push(card.collect?.code||card.code);
   api.advanceSeats(g,now+1050);
  }
  assert.equal(p.score,500);assert.equal(received.length,51);assert.equal(new Set(received).size,51);
  const result=api.afterMatch(p);
  assert.deepEqual(new Set(result.items),new Set([...record.items,...received]),'Lost a displayed prize for role '+person);
  assert.equal(new Set(p.prizes.map(c=>c.code)).size,51);
 }
});
test('The two class boards handle ties, attendance, private names and style independently of game scores',()=>{
 const c={id:'c',label:'班级示例',people:['名字甲','名字乙','缺席','未参赛']};
 const rec=(hits,items=[])=>({...api.newRecord(),items,hits,attempts:10,last:0,looks:{0:{...api.defaults(0),pet:items.length?1:0}}});
 const book={students:new Map([['名字甲',rec(6)],['名字乙',rec(6,['pet:1'])],['缺席',rec(1)]])};
 const quiz=api.classBoard(c,book),style=api.classBoard(c,book,true);
 assert.deepEqual(plain(quiz.map(x=>x.rank)),[1,1,3]);assert.equal(quiz[0].score,60);assert.equal(quiz[0].rate,'60%');
 assert.equal(style[0].name,'名字乙');assert.equal(style[0].score,style[0].style+5);assert.ok(style[0].style<=100);
 assert.ok(!JSON.stringify(api.scoreRows(quiz,false,false)).includes('名字'));
 assert.deepEqual(plain(api.scoreRows(style,true,false).slice(1).map(row=>row[1])),['选手 1','选手 2','选手 3']);
 assert.equal(api.scoreRows([{...quiz[0],index:176}],false,false)[1][1],'选手 1');
 assert.ok(JSON.stringify(api.scoreRows(style,true,true)).includes('名字甲'));
 const exported=api.privateClass(c,book),loaded=api.parsePrivate(plain(exported));
 assert.deepEqual(plain(loaded.absent),['缺席']);assert.equal(loaded.students.size,3);
 assert.deepEqual(plain(api.classBoard(c,loaded,true)),plain(style));
 const newClass=api.classForRestore(loaded,[c]);assert.notEqual(newClass.id,c.id);assert.notEqual(newClass.label,c.label);
 assert.equal(newClass.progress.absent,'缺席');assert.equal(c.people.length,4);
});
test('An original private backup preserves only unlocked characters and correct item codes, including male-only rings',()=>{
 const legacy={correct:4,attempts:5,owned:['person:49','posthead:2','head:1','wings:2','wings:2','test'],
  look:{...api.defaults(49),head:2,cape:6},savedLooks:{30:{...api.defaults(30),head:1}},
  pinned:{49:{...api.defaults(49),head:2,gems:4}},favs:['pet:6'],album:[api.defaults(45)]};
 const restored=api.previousRecord(legacy);
 assert.equal(restored.hits,4);assert.equal(restored.attempts,5);assert.equal(restored.items.length,3);
 assert.ok(api.castFor(restored).includes(49));assert.ok(!api.castFor(restored).includes(45));
 assert.equal(restored.looks[49].head,2);assert.equal(restored.looks[30].head,0);assert.equal(restored.looks[49].cape,0);
 assert.equal(restored.pinned[49].gems,0);assert.equal(restored.pinned[49].head,2);
 const before=api.castFor(restored).length;restored.items.push('pet:1','pet:2','pet:3');assert.equal(api.castFor(restored).length,before+1);
 const fresh=api.cleanRecord(plain(restored));assert.deepEqual(plain(api.castFor(fresh)),plain(api.castFor(restored)));
});
test('A pre-inventory record inherits only actual saved looks, never album samples, gifts, pins or favourites',()=>{
 const r={correct:2,attempts:3,look:{...api.defaults(0),head:3},savedLooks:{54:{...api.defaults(54),cape:1}},
  favs:['head:7'],album:[{...api.defaults(49),head:2}],gifts:[{model:api.defaults(42)}],pinned:{3:api.defaults(3)}};
 const restore=api.previousRecord(r);
 assert.deepEqual(plain(restore.items).sort(),['head:3','postcape:1']);assert.equal(restore.looks[54].cape,1);
 assert.deepEqual(plain(api.castFor(restore)),[0,30,54]);assert.deepEqual(plain(restore.pinned),{});
 for(const owned of [false,1,'head:1',{},null,[{}]])assert.throws(()=>api.previousRecord({...r,owned}));
});
test('A private class import disambiguates original duplicate names by school code or rejects an ambiguous list without applying it',()=>{
 const data={format:'star-silk-students-2',label:'原版',roster:[{name:'同名',id:'07',away:true},{name:'同名',id:'14'}]};
 const restored=api.parsePrivate(data);assert.deepEqual(plain(restored.people),['同名·07','同名·14']);assert.deepEqual(plain(restored.absent),['同名·07']);
 for(const roster of [[],[{},{}],[{name:'同名'},{name:'同名'}],[{name:'小七',record:{attempts:2,correct:5}}],[{name:'甲\n乙'}],[{name:'=公式'}],Array(201).fill({name:'学生'})])assert.throws(()=>api.parsePrivate({...data,roster}));
 assert.throws(()=>api.parsePrivate({...data,format:'star-silk-trial'}));
});
test('Numbered legacy import keeps leading zeros, attendance and the matching outfit, without duplicating generated seat labels',()=>{
 const backup={format:'star-silk-students-2',label:'原班',roster:[
  {name:'林小树',id:'007',away:true,record:{correct:3,attempts:4,owned:['pet:1']}},
  {name:'小舟',id:'08'},{name:'小舟',id:'11'},{name:'01 号',id:'1'},{name:'阿云·02',id:'02'},{name:'无号'}]};
 const basic=api.parsePrivate(backup),all=api.parsePrivate(backup,true);
 assert.deepEqual(plain(basic.people),['林小树','小舟·08','小舟·11','01 号','阿云·02','无号']);
 assert.deepEqual(plain(all.people),['林小树·007',...basic.people.slice(1)]);
 assert.deepEqual(plain(all.absent),['林小树·007']);assert.equal(all.students.get('林小树·007').hits,3);
 assert.equal(all.students.has('林小树'),false);assert.equal(basic.students.get('林小树').items[0],'pet:1');
 backup.roster[0].id='00000000012345';assert.throws(()=>api.parsePrivate(backup,true));
 assert.deepEqual(plain(api.parsePrivate(backup).people),plain(basic.people));
});
test('Each seat chooses a collection without gaining items, changing the timer or introducing a scoring advantage',()=>{
 for(let id=0;id<60;id++)for(const wish of ['flight','garden','auto']){
  const g=round(),p=g.sides[0];p.wish=wish;p.look=p.base=api.defaults(id);
  assert.equal(p.record.items.length,0);
  for(let j=0;j<3;j++){
   assert.ok(submit(g,0,true,j*1400));assert.equal(p.score,(j+1)*10);
   assert.equal(p.ready,j*1400+1050);api.advanceSeats(g,p.ready);
  }
  assert.equal(p.shows,1);assert.equal(p.record.items.length,0);
  assert.equal(p.prizes.length,3);assert.equal(g.sides[1].prizes.length,0);
  const wing=p.prizes.find(c=>c.k==='wings'),pet=p.prizes.find(c=>c.k==='pet');
  assert.ok(wing&&pet);
  if(wish==='flight'){
   assert.ok(wing.id>=20&&wing.id<=22);assert.ok(pet.id>=23&&pet.id<=25);
  }else if(wish==='garden')assert.ok(wing.id<20&&pet.id<20);
 }
});
test('Personal collection preferences survive a private backup, default safely and cannot override an empty closet',()=>{
 const r=api.cleanRecord({...api.newRecord(),wish:'flight',last:0,looks:{0:{person:0,wings:20,pet:23}}});
 assert.equal(r.looks[0].wings,0);assert.equal(r.looks[0].pet,0);
 const c={people:['测试'],label:'模拟'},book={students:new Map([['测试',r]])};
 const back=api.parsePrivate(plain(api.privateClass(c,book)));
 assert.equal(back.students.get('测试').wish,'flight');
 for(const wish of ['__proto__',null,[],{},'constructor','unknown'])assert.equal(api.cleanRecord({...r,wish}).wish,'auto');
});
test('Two long classroom labels stay distinct after portable and HTML roster round trips',()=>{
 const data={label:'第一实验学校高年级六年级一班上学期语文拓展教学公开课示例',people:['星'],absent:[]},existing=[];
 for(let i=0;i<12;i++){
  const recovered=api.classForRestore(data,existing);
  assert.ok(recovered.label.length<=24);assert.ok(!existing.some(c=>c.label===recovered.label));existing.push(recovered);
 }
});
test('An active competition look and a pinned outfit for the same role remain independent after reload',()=>{
 const a=makeApi(),b=makeApi(),r=a.newRecord();
 r.items=['pet:1','pet:2','wings:1'];r.last=0;
 r.pinned[0]={...a.defaults(0),pet:1};r.looks[0]={...a.defaults(0),pet:2};
 r.pinned[30]={...a.defaults(30),wings:1};
 assert.equal(a.savedLook(r,0).pet,2);assert.equal(a.savedLook(r,30).wings,1);
 const look={...a.savedLook(r,0),wings:1};
 const after=a.afterMatch({look,record:r,hits:1,log:[{right:true}],prizes:[{code:'wings:1',owned:true}]});
 assert.equal(after.items.length,3);assert.equal(after.looks[0].wings,1);assert.equal(after.pinned[0].pet,1);
 const book=a.readClass('unit');assert.ok(a.writeClass(book,[['学生',after]]));
 b.storage.setItem(b.lockerKey('unit'),book.raw);const loaded=b.readClass('unit'),rec=loaded.students.get('学生');
 assert.equal(b.savedLook(rec).pet,2);assert.equal(b.savedLook(rec).wings,1);assert.equal(rec.pinned[0].pet,1);assert.equal(rec.pinned[0].wings,0);
 assert.deepEqual(plain(b.classBoard({people:['学生']},loaded,true)[0].look),plain(b.savedLook(rec)));
});

// A simulated class can change its rules without resetting its pupils. Check
// the stored records against independent counts, even if the bell interrupts
// a rebound, two answers arrive together or the teacher holds the clock.
test('Every allowed fitting time, mode and award rule can share a class across interrupted rounds',t=>{
 let seed=996712;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const num=n=>Math.floor(random()*n),a=makeApi(random),students=new Map();
 const totals={rounds:0,answered:0,correct:0,pauses:0,edits:0};
 function run(kind,reward,order,slow,diy){
  const id=totals.rounds++,timer=[0,1,5,90,3600][id%5];
  const size=[1,2,3,5,7,20,40,65,200][num(9)],goal=[1,2,3,5,9,15,50][num(7)];
  const bank={id:'test',name:'星空',list:Array.from({length:size},(_,i)=>['题目'+i,'是','否','','',''])};
  const rules={kind,order,reward,diy,timer,goal,slow,low:!!(id%2)};
  assert.deepEqual(plain(a.silkPreferences(rules)),rules);
  const seats=Array.from({length:a.silkKinds[kind].count},(_,i)=>{
   const name='学号'+((i*11+id)%150),record=students.get(name)||a.newRecord();
   const roles=a.castFor(record),role=roles[num(roles.length)];
   record.wish=['auto','garden','flight'][num(3)];
   return {classId:'demo',name,record,base:a.savedLook(record,role),wish:record.wish};
  });
  const hands=a.drawSilk(bank,rules,num(800)),g=a.makeMatch(bank,rules,seats,hands,0);
  const counts=seats.map(()=>({attempts:0,hits:0,combo:0,shows:0}));
  assert.equal(g.goal,Math.min(size,goal));
  for(const h of hands)assert.equal(new Set(h.map(q=>q.prompt)).size,g.goal);
  if(kind==='rush')assert.deepEqual(plain(hands[0]),plain(hands[1]));
  let now=0,paused=0,steps=0;
  while(now<g.limit&&num(149)!==0){
   assert.ok(++steps<620,'the turn never finished');
   a.advanceSeats(g,now);
   if(g.sides.every(p=>p.phase==='done'))break;
   const active=g.sides.filter(p=>p.phase==='answer');
   if(!active.length){
    const next=Math.min(...g.sides.map(p=>p.ready));
    assert.ok(Number.isFinite(next)&&next>now);now=next;continue;
   }
   const p=active[num(active.length)],i=p.i,e=counts[i];
   if(num(5)===0){
    a.holdClock(g,now+paused);paused+=num(90000)+1;
    assert.equal(a.currentTime(g,now+paused),now);assert.equal(a.advanceSeats(g,now+paused).length,0);
    assert.equal(a.acceptChoice(g,i,p.stamp,'是',now),false);
    a.restartClock(g,now+paused);assert.equal(a.currentTime(g,now+paused),now);totals.pauses++;
   }
   assert.equal(a.acceptChoice(g,i,p.stamp-1,'是',now),false);
   if(Number.isFinite(g.limit))assert.equal(a.acceptChoice(g,i,p.stamp,'是',g.limit),false);
   const ok=random()<.69;
   assert.equal(a.acceptChoice(g,i,p.stamp,ok?'是':'否',now),true);e.attempts++;totals.answered++;
   if(ok){e.hits++;e.combo++;totals.correct++;if(e.combo%3===0)e.shows++}else e.combo=0;
   assert.equal(a.acceptChoice(g,i,p.stamp,'是',now),false);
   if(p.phase==='waiting'){assert.equal(kind,'rush');assert.equal(ok,false)}
   assert.equal(p.prizes.length,e.hits);assert.equal(p.score,e.hits*10);
   assert.equal(a.attempts(p),e.attempts);assert.equal(p.shows,e.shows);assert.equal(p.combo,e.combo);
   if(kind==='rush')assert.equal(g.sides[0].index,g.sides[1].index);
   now+=num(1001);
  }
  const r=a.buildReport(g,'模拟结算',Math.min(g.limit,now)),ranks=a.rankings(r),active=a.prepareLooks(g,r);
  const high=Math.max(...counts.map(x=>x.hits));
  for(const p of g.sides){
   const i=p.i,old=p.record,e=counts[i],rank=ranks.find(x=>x.i===i).rank;
   assert.equal(rank,high&&e.attempts?counts.filter(x=>x.hits>e.hits).length+1:null);
   const eligible=e.hits>0&&(reward==='everyone'||reward==='winner'&&e.hits===high);
   assert.equal(p.diy,eligible);assert.equal(active.includes(i),eligible);
   if(eligible){
    for(let j=0;j<11;j++){
     a.prizeChoice(p,p.prizes[num(p.prizes.length)]);totals.edits++;
     for(const x of p.choices.values())assert.ok(a.isWorn(p.look,x.k,x.id));
    }
    p.confirmed=true;const look=plain(p.look);a.prizeChoice(p,p.prizes[0]);assert.deepEqual(plain(p.look),look);
   }
   if(!e.attempts)continue;
   const next=a.afterMatch(p),items=new Set(old.items);
   for(const card of p.prizes)items.add(card.collect?.code||card.code);
   assert.deepEqual([...next.items],[...items]);assert.equal(next.hits,old.hits+e.hits);
   assert.equal(next.attempts,old.attempts+e.attempts);assert.equal(next.rounds,old.rounds+1);
   const roles=a.castFor(next);assert.equal(roles.length,Math.min(60,2+Math.floor(next.items.length/3)));
   assert.ok(a.castFor(old).every(k=>roles.includes(k)));assert.deepEqual(plain(a.savedLook(next,p.look.person)),plain(p.look));
   students.set(p.name,next);
  }
 }
 for(let diy=10;diy<=60;diy++)for(const kind of ['duel','rush','trio','quartet']){
  for(const reward of ['auto','winner','everyone'])for(const order of [false,true])for(const slow of [false,true]){
   try{run(kind,reward,order,slow,diy)}catch(e){t.diagnostic(JSON.stringify({kind,reward,order,slow,diy,seed}));throw e}
  }
 }
 const c={id:'demo',people:Array.from(students.keys()),label:'演示'};
 const restored=a.parsePrivate(plain(a.privateClass(c,{students})));
 assert.equal(students.size,150);assert.equal(totals.rounds,2448);
 for(const [name,rec] of students)assert.deepEqual(plain(rec),plain(restored.students.get(name)));
 t.diagnostic(JSON.stringify(totals));
});

test('Awakening rewards affect clothing only and a star shields an existing streak once',()=>{
 const g=round('awaken'),[p,other]=g.sides;p.power='star';
 assert.ok(submit(g,0,false,1));assert.equal(p.power,'star');api.advanceSeats(g,1500);
 assert.ok(submit(g,0,true,1600));api.advanceSeats(g,2700);
 assert.ok(submit(g,0,false,2800));assert.equal(p.power,null);assert.equal(p.combo,1);api.advanceSeats(g,4300);
 assert.ok(submit(g,0,false,4500));assert.equal(p.combo,0);assert.equal(p.score,10);
 other.power='gift';assert.ok(submit(g,1,false,10));assert.equal(other.power,'gift');api.advanceSeats(g,1500);
 assert.ok(submit(g,1,true,1600));assert.equal(other.power,null);assert.equal(other.prizes.length,2);
 assert.equal(other.hits,1);assert.equal(other.score,10);assert.equal(other.log[1].gain,10);assert.equal(other.combo,1);
 assert.equal(api.afterMatch(other).items.length,2);assert.equal(p.record.items.length,0);
});
test('Solo challenge uses one independent desk and awards only right answers',()=>{
 const g=round('solo',{reward:'everyone'},2),p=g.sides[0];assert.equal(g.sides.length,1);
 submit(g,0,false,10);api.advanceSeats(g,1410);submit(g,0,true,1500);api.advanceSeats(g,2550);
 const r=report(g);assert.equal(r.sides.length,1);assert.equal(r.objective.kind,'solo');assert.equal(r.sides[0].score,10);
 assert.deepEqual(plain(api.prepareLooks(g,r)),[0]);assert.equal(api.afterMatch(p).items.length,1);
 assert.equal(api.afterMatch(p).attempts,2);assert.equal(api.afterMatch(p).hits,1);
});
test('Temporary preference cards favour the selected set without changing the student preference',()=>{
 for(const power of ['garden','flight']){
  const g=round('awaken'),p=g.sides[0];p.wish='auto';p.power=power;submit(g,0,true,10);
  assert.equal(p.wish,'auto');assert.equal(p.power,null);assert.equal(p.score,10);
  assert.equal(p.prizes[0].k,power==='garden'?'pet':'wings');assert.equal(p.prizes[0].id>=20,power==='flight');
 }
});
