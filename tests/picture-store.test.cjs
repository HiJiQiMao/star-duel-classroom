'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=name=>fs.readFileSync(path.resolve(__dirname,'../src',name+'.js'),'utf8');
const moduleText=source('picture-store');
const factory=vm.runInNewContext(moduleText.slice(0,moduleText.indexOf('const pictureStore='))+'\ncreatePictureStore',{setTimeout,clearTimeout});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const png=(char,size=5*1024*1024)=>'data:image/png;base64,'+char.repeat(size);
const bank=(name,src)=>({id:name,name,tag:'题库',list:[['题目','对','错','','','','',src?'原图.png':''],['第二题','对','错']],...(src?{images:{'原图.png':src}}:{})});
const lesson=(...decks)=>({decks,current:decks[0]?.id||'',unitChanges:{},classes:[],history:[],sound:true});
// An asynchronous, transactional IDB double. Tests may interrupt either
// commit separately, just as browsers can deny one storage API but allow the other.
function disk(){
 let serial=0;
 const state={store:new Map(),records:new Map(),writes:[],fail:'',adds:0,opens:0};
 const storage={getItem:k=>state.store.get(k)??null,setItem(k,v){if(state.fail==='full')throw Error('quota');state.store.set(k,v);state.writes.push(k)}};
 function open(){
  state.opens++;if(state.fail==='denied')throw Error('unavailable');
  const request={result:{close(){},transaction(name,mode){
   assert.equal(name,'originals');
   const snapshot=new Map(state.records),ops=[];let abort=false;
   const store={add(src,key){state.adds++;assert(!snapshot.has(key));ops.push(()=>state.records.set(key,src))},
    get(key){const req={};ops.push(()=>{req.result=snapshot.get(key);req.onsuccess()});return req},
    delete(key){ops.push(()=>state.records.delete(key))}};
   const tx={abort(){abort=true},objectStore:()=>store};
   queueMicrotask(()=>{
    if(abort||state.fail===mode)return tx.onabort();
    for(const op of ops)op();tx.oncomplete();
   });return tx;
  }}};
  queueMicrotask(()=>request.onsuccess());return request;
 }
 state.read=(key='lesson')=>JSON.parse(storage.getItem(key));
 state.start=(key='lesson',folder=false)=>{
  const changes=[];
  const api=factory({open,storage,key,folder,uid:()=>String(++serial),encode:JSON.stringify,changed:ok=>changes.push(ok),snapshot:storage.getItem(key)});
  return {api,changes};
 };
 return state;
}
test('Small banks keep the old inline profile and can be used without IndexedDB',async()=>{
 const d=disk(),{api}=d.start(),small=lesson(bank('tiny',png('A',1000)));
 d.fail='denied';assert.equal(api.save(small),true);assert.equal(d.opens,0);assert.deepEqual(d.read(),small);
 const available=lesson(bank('medium',png('B',2*1024*1024)));api.save(available);await tick();
 assert.equal(api.failed,false);assert.equal(api.pending,false);assert.equal(d.read().decks[0].images['原图.png'],available.decks[0].images['原图.png']);
});
test('Originals stay in exports, are shared by banks and overrides, and leave storage only after their last reference',async()=>{
 const d=disk(),{api,changes}=d.start(),original=png('A');
 const live=lesson(bank('a',original),bank('b',original));live.unitChanges={math:bank('math',original),words:null};
 api.save(live);assert.equal(api.pending,true);assert.equal(d.read(),null);await tick();
 assert.deepEqual(changes,[true]);assert.equal(d.adds,1);assert.equal(d.records.size,1);
 const compact=d.read();assert(!compact.decks[0].images);assert.deepEqual(compact.decks[0].pictureRefs,compact.unitChanges.math.pictureRefs);
 assert.equal(live.decks[0].images['原图.png'],original);assert(!live.pictureRevision);
 api.save({...live,sound:false},true);assert.equal(d.adds,1);assert(!d.read().sound);
 const reopened=d.start().api,copy=d.read();assert(await reopened.restore(copy));assert.equal(copy.decks[0].images['原图.png'],original);
 assert.equal(copy.unitChanges.math.images['原图.png'],original);assert(!copy.pictureRevision);assert(!copy.decks[1].pictureRefs);
 reopened.save({...copy,decks:[],current:'math'});await tick();assert.equal(d.records.size,1);
 reopened.save(lesson());await tick();assert.equal(d.records.size,0);assert.deepEqual(d.read(),lesson());
});
test('A failed picture write, unavailable store or full profile never replaces the preceding classroom',async()=>{
 for(const fail of ['denied','readwrite','full']){
  const d=disk(),{api,changes}=d.start();api.save(lesson(bank('previous',png('A'))));await tick();
  const prior=d.read(),ids=[...d.records.keys()];d.fail=fail;api.save(lesson(bank('next',png('B'))));await tick();
  assert.deepEqual(changes,[true,false]);assert(api.failed&&!api.pending);assert.deepEqual(d.read(),prior);assert.deepEqual([...d.records.keys()],ids);
  d.fail='';const again=d.start().api;assert(await again.restore(prior));assert.equal(prior.decks[0].name,'previous');
 }
});
test('A newer import or undo wins while pictures are being written. Roster updates still commit synchronously',async()=>{
 const d=disk(),{api}=d.start(),a=lesson(bank('earlier',png('C'))),b=lesson(bank('replacement',png('D')));
 api.save(a);await tick();const prev=d.read();api.save(b);api.save(a);await tick();
 assert.deepEqual(d.read(),prev);assert.equal(d.records.size,1);
 api.save(b);const classes=[{id:'one',label:'测试',people:['甲','乙']}];api.save({...b,classes},true);
 assert.deepEqual(d.read().classes,classes);assert.equal(d.read().current,'earlier');
 await tick();assert.equal(d.read().current,'replacement');assert.deepEqual(d.read().classes,classes);assert.equal(d.records.size,1);
});
test('Two tabs cannot overwrite the last observed bank, even if pictures never changed or the storage event is delayed',async()=>{
 for(const img of [undefined,png('E')]){
  const d=disk(),first=d.start().api;first.save(lesson(bank('test',img)));await tick();
  const second=d.start().api,a=d.read(),third=d.start().api,b=d.read();assert(await second.restore(a));assert(await third.restore(b));
  first.save(lesson({...bank('test',img),name:'新题'}));const current=d.read();third.externalChange(JSON.stringify(current));
  assert.throws(()=>third.save(b,true));assert.throws(()=>second.save({...a,sound:false},true));
  assert(second.conflict&&third.conflict);assert.deepEqual(d.read(),current);assert.equal(d.read().decks[0].name,'新题');
 }
});
test('A wardrobe preflight sees a roster replacement before receiving a storage notification',()=>{
 const d=disk(),first=d.start().api;
 first.save(lesson(bank('test')));const second=d.start().api;
 assert.ok(second.isCurrent());
 first.save({...lesson(bank('test')),classes:[{id:'class',people:['甲','乙']}]});
 const writes=d.writes.length;
 assert.equal(second.isCurrent(),false);assert.ok(second.blocked);assert.ok(first.isCurrent());
 assert.equal(d.writes.length,writes);
});
test('A concurrent edit during an image transaction cannot publish stale rows or discard the other tab’s pictures',async()=>{
 const d=disk(),first=d.start().api;first.save(lesson(bank('a',png('A'))));await tick();
 const second=d.start().api;assert(await second.restore(d.read()));second.save(lesson(bank('b',png('B'))));
 first.save(lesson({...bank('a',png('A')),name:'保留'}));await tick();
 assert(second.failed&&second.conflict);assert.equal(d.read().decks[0].name,'保留');assert.equal(d.records.size,1);
 assert(await d.start().api.restore(d.read()));
});
test('Missing, altered length or foreign picture records block writes without partially hydrating the lesson',async()=>{
 const d=disk();d.start().api.save(lesson(bank('a',png('A')),bank('b',png('B'))));await tick();const initial=d.read();
 for(const entry of [['lesson::missing',5],['other::3',5],[initial.decks[1].pictureRefs[0][1],123]]){
  const {api}=d.start(),copy=d.read();copy.decks[1].pictureRefs[0]=['原图.png',...entry];assert.equal(await api.restore(copy),false);
  assert(api.blocked);assert(!copy.decks[0].images);assert.throws(()=>api.save(lesson()));assert.deepEqual(d.read(),initial);
  assert(await api.restore(d.read()));assert(!api.blocked);
 }
});
const rich=source('rich-editor');
const pictures=vm.runInNewContext(rich.slice(0,rich.indexOf('const pictureAccept='))+'\n({originalPicture,attachImages,picturedName,pictureByteLimit,pictureDataLimit})',{uid:()=>123});
test('Import accepts PNG, JPEG and WebP bytes with a missing or inaccurate MIME without converting the data',async()=>{
 for(const [ext,type,header] of [['png','png',[137,80,78,71,13,10,26,10]],['jpg','jpeg',[255,216,255]],['webp','webp',[82,73,70,70,4,0,0,0,87,69,66,80]]]){
  const raw=Buffer.from([...header,8,9,16,0,3]);
  for(const inputType of ['', 'image/jpeg', 'image/webp']){
   const f=new File([raw],`original.${ext}`,{type:inputType});
   const imported=await pictures.originalPicture(f);
   assert.equal(imported.type,'image/'+type);assert(Buffer.from(await imported.arrayBuffer()).equals(raw));
   const uri='data:image/'+type+';base64,'+raw.toString('base64');assert.equal(pictures.picturedName(uri),`题图-123.${ext}`);
  }
 }
 await assert.rejects(pictures.originalPicture(new File(['text'],'photo.png',{type:'image/png'})),/解码/);
 await assert.rejects(pictures.originalPicture({name:'photo.jpg',size:pictures.pictureByteLimit+1,type:'image/jpeg'}),/16 MB/);
});
test('Desktop and browser accept the same size of original picture, and reject out-of-range references',()=>{
 const format=require('../desktop/classroom-format.cjs')();
 // Three-byte groups plus padding and a JPEG data URL prefix, not a scaled thumbnail.
 const jpeg='data:image/jpeg;base64,'+'A'.repeat(4*Math.ceil(pictures.pictureByteLimit/3)-2)+'==';
 assert.equal(jpeg.length,pictures.pictureDataLimit);
 const lessonWith=src=>lesson(bank('photos',src));const b=lessonWith(jpeg);
 assert.equal(pictures.attachImages(b.decks[0],b.decks[0].images).images['原图.png'],jpeg);
 assert.equal(format.banksOnly(b).decks[0].images['原图.png'],jpeg);
 const large=lessonWith(jpeg+'A');assert.throws(()=>format.banksOnly(large));
 assert.throws(()=>pictures.attachImages(large.decks[0],large.decks[0].images));
});

const bigReport=id=>({id,mode:'multi',sides:[{name:'演示',score:20,log:[{prompt:'长题'+id+'文'.repeat(1120000),answer:'月'}]}]});
const bigRows=()=>Array.from({length:1001},(_,n)=>['第 '+n+' 题'+'甲'.repeat(1100),'甲','乙']);
test('Large question lists, images, and history commit together and clear independently',async()=>{
 const d=disk(),journal=d.start().api,live=lesson({...bank('试验',png('F',2200000)),list:bigRows()});
 live.history=[bigReport('one')];journal.save(live);await journal.settled();
 const compact=d.read();assert.equal(d.records.size,3);assert.equal(compact.history.length,0);assert.equal(compact.decks[0].list.length,0);
 assert(compact.decks[0].listRef&&compact.decks[0].pictureRefs&&compact.reportRefs);
 assert(JSON.stringify(compact).length<800);assert.equal(live.decks[0].list.length,1001);
 const reader=d.start().api;assert(await reader.restore(compact));assert.deepEqual(JSON.parse(JSON.stringify(compact)),live);
 const again=d.adds;reader.save({...compact,sound:false},true);assert.equal(d.adds,again);
 compact.history=[];reader.save(compact);await tick();assert.equal(d.records.size,2);assert(!d.read().reportRefs);
 reader.save(lesson());await tick();assert.equal(d.records.size,0);assert(!d.read().pictureRevision);
});
test('The newest report and roster win during quick saves and unchanged reports are never rewritten',async()=>{
 const d=disk(),{api}=d.start();const s=lesson(bank('q'));s.history=[bigReport('first')];
 api.save(s);s.classes=[{people:['示例']}];s.points={matches:1};api.save(s,true);
 assert.equal(d.read().classes[0].people[0],'示例');assert.equal(d.read().points.matches,1);
 await api.settled();assert.equal(d.adds,1);
 s.history.unshift(bigReport('second'));api.save(s);s.history.unshift(bigReport('third'));api.save(s);await api.settled();await tick();
 const reopen=d.start().api,result=d.read();assert(await reopen.restore(result));assert.deepEqual(Array.from(result.history,v=>v.id),['third','second','first']);
 assert.equal(d.records.size,3);const writes=d.adds;result.history.pop();reopen.save(result);await tick();assert.equal(d.adds,writes);assert.equal(d.records.size,2);
});
test('Missing archive records cannot partially replace live banks, reports or originals',async()=>{
 const d=disk(),s=lesson({...bank('q',png('X')),list:bigRows()});s.history=[bigReport('a')];const {api}=d.start();api.save(s);await api.settled();
 for(const mutate of [x=>x.reportRefs[0][1]++,x=>x.decks[0].listRef[0]='outside::rows/1',x=>x.reportRefs[0]=x.decks[0].listRef]){
  const copy=d.read(),again=d.start().api;mutate(copy);assert.equal(await again.restore(copy),false);assert(again.blocked);
  assert(!copy.decks[0].images);assert.equal(copy.decks[0].list.length,0);assert.equal(copy.history.length,0);
  assert(await again.restore(d.read()));assert(!again.blocked);
 }
});
test('Desktop profiles archive reports but leave portable materials to the folder',async()=>{
 const d=disk(),{api}=d.start('desktop',true),s=lesson({...bank('local',png('P',2200000)),list:bigRows()});s.history=[bigReport('desktop')];
 api.save(s);await api.settled();const compact=d.read('desktop');assert.equal(d.records.size,1);assert(compact.decks[0].images);assert.equal(compact.decks[0].list.length,1001);
 const other=d.start('desktop',true).api;assert(await other.restore(compact));assert.equal(compact.history[0].id,'desktop');
});
test('Temporary lessons may use complete material and reports without publishing a partial recovery',async()=>{
 const d=disk(),s=lesson(bank('good',png('A')),bank('bad',png('B')),bank('plain'));
 s.history=[bigReport('good'),bigReport('bad')];s.unitChanges={mix:bank('mix',png('B'))};
 const writer=d.start().api;writer.save(s);await writer.settled();const index=d.read(),working=d.read();
 d.records.delete(index.decks[1].pictureRefs[0][1]);d.records.delete(index.reportRefs[1][0]);
 const reader=d.start().api;assert.equal(reader.temporary(working),false);assert.equal(await reader.restore(working),false);
 assert.deepEqual(working,index);assert(reader.temporary(working));assert(reader.failed&&reader.blocked);
 assert.deepEqual(working.decks.map(t=>t.id),['good','plain']);assert.deepEqual(Object.keys(working.unitChanges),[]);
 assert.equal(working.decks[0].images['原图.png'],s.decks[0].images['原图.png']);
 assert.deepEqual(Array.from(working.history,r=>r.id),['good']);assert.equal(working.pictureRevision,undefined);
 assert.throws(()=>reader.save(working));assert.throws(()=>reader.save(working,true));assert.deepEqual(d.read(),index);
});
test('A denied archive can fall back to embedded material, without touching the classroom folder',async()=>{
 for(const folder of [false,true]){
  const d=disk(),writer=d.start('lesson',folder).api,live=lesson(bank('lab',png('X')));live.history=[bigReport('old')];
  writer.save(live);await writer.settled();const original=d.read(),copy=d.read();d.fail='denied';
  const reader=d.start('lesson',folder).api;assert.equal(await reader.restore(copy),false);
  assert(reader.temporary(copy,{decks:[{...bank('lab'),name:'embedded'}]}));
  assert.equal(copy.decks[0].name,folder?'lab':'embedded');assert.equal(copy.history.length,0);
  assert.throws(()=>reader.save(copy));assert.deepEqual(d.read(),original);d.fail='';
  assert(await d.start('lesson',folder).api.restore(d.read()));
 }
});
test('A synchronous storage failure stays visible to the desktop switch until a later save succeeds',()=>{
 const d=disk(),writer=d.start().api,s=lesson(bank('normal'));writer.save(s);d.fail='full';
 assert.throws(()=>writer.save({...s,music:false},true));assert(writer.failed);assert.deepEqual(d.read(),s);
 d.fail='';writer.save({...s,music:false},true);assert(!writer.failed);assert.equal(d.read().music,false);
});
