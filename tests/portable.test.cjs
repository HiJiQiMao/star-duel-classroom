'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs'),vm=require('node:vm');
const {openBanks}=require('../desktop/portable.cjs');
const {checkedFixedGroups,checkedRewards}=require('../desktop/classroom-format.cjs')();
const script=[checkedFixedGroups,checkedRewards].join('\n')+'\n'+
 ['reward-settings','portable'].map(name=>fs.readFileSync(path.join(__dirname,'../src/'+name+'.js'),'utf8')).join('\n');
const deck=(id='abc')=>({id,name:'自建'+id,tag:'自选',list:[['第一题','甲','乙'],['第二题','乙','甲']]});
const state=()=>({decks:[deck()],current:'abc',unitChanges:{math:null},classes:['仅本机'],teams:['仅本机'],history:['仅本机']});
function directory(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'star-banks-'));
 t.after(()=>{
  for(const file of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,file));
  fs.rmdirSync(dir);
 });
 return dir;
}
test('Smart fill answers survive restart and copying the portable classroom folder',t=>{
 const folder=directory(t),copy=directory(t),store=openBanks(folder),data=state();
 data.decks[0].list=['纷纷','足','20','apple','-0.5'].map((answer,i)=>['题'+i,answer,'','','','','填空题','']);
 store.load();assert.equal(store.save(JSON.stringify(data)).status,'ok');
 for(const name of fs.readdirSync(folder))fs.copyFileSync(path.join(folder,name),path.join(copy,name));
 for(const dir of [folder,copy])assert.deepEqual(JSON.parse(openBanks(dir).load().data).decks[0].list,data.decks[0].list);
 for(const answer of ['abc123','字'.repeat(17),'--2','<br>']){
  data.decks[0].list[0][1]=answer;assert.equal(store.save(JSON.stringify(data)).status,'invalid');
 }
});
test('Long material, choices and explanations survive a folder restart',t=>{
 const folder=directory(t),store=openBanks(folder),data=state();
 data.decks[0].list[0]=['材料'.repeat(1000),'甲'.repeat(500),'乙'.repeat(500),'','','析'.repeat(3000)];
 store.load();
 assert.equal(store.save(JSON.stringify(data)).status,'ok');
 assert.deepEqual(JSON.parse(openBanks(folder).load().data).decks[0].list,data.decks[0].list);
});
function attach(bridge,S,cache=new Map(),bundle=null){
 const localStorage={getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
 return vm.runInNewContext(script+'\nportableBanks',{window:{starDuelBanks:bridge},bundle,S,localStorage,act:{},queueMicrotask,say(){}});
}
test('A clean Windows folder migrates only banks. A copy uses its own banks and leaves the host library alone',t=>{
 const a=directory(t),b=directory(t),teacher=state(),file='随身题库.json';
 teacher.decks[0].extra='仅本机';
 const service=attach(openBanks(a),teacher);
 teacher.decks=[deck('xyz'),...teacher.decks];teacher.current='xyz';service.write();
 assert.equal(service.status().warning,'');
 assert.ok(!fs.readFileSync(path.join(a,file),'utf8').includes('仅本机'));
 fs.copyFileSync(path.join(a,file),path.join(b,file));
 const other={...state(),decks:[deck('host')],current:'host',unitChanges:{}};
 const portable=attach(openBanks(b),other);
 assert.deepEqual(Array.from(other.decks,d=>d.id),['xyz','abc']);
 assert.equal(other.current,'xyz');assert.equal(other.unitChanges.math,null);
 assert.equal(portable.profile().decks[0].id,'host');
 other.decks=[];other.current='mix';other.unitChanges={};
 portable.write();
 const next=state();attach(openBanks(b),next);assert.equal(next.decks.length,0);
 assert.equal(JSON.parse(openBanks(a).load().data).decks.length,2);
});
test('Malformed snapshots recover the previous file and two corrupt copies are never replaced',t=>{
 const folder=directory(t),file=path.join(folder,'随身题库.json'),a=openBanks(folder);
 a.load();a.save(JSON.stringify(state()));a.save(JSON.stringify({...state(),decks:[],current:'mix'}));
 fs.writeFileSync(file,'{');
 const b=openBanks(folder),loaded=b.load();
 assert.equal(loaded.status,'backup');assert.equal(JSON.parse(loaded.data).current,'abc');
 assert.equal(b.save(loaded.data).status,'ok');
 fs.writeFileSync(file,'bad');fs.writeFileSync(file+'.bak','bad');
 const c=openBanks(folder);assert.equal(c.load().status,'invalid');
 assert.equal(c.save(JSON.stringify(state())).status,'invalid');assert.equal(fs.readFileSync(file,'utf8'),'bad');
});
test('An older window cannot replace newer edits, and unrelated settings do not write the disk',t=>{
 const folder=directory(t),old=openBanks(folder),current=openBanks(folder);
 const profile=state(),service=attach(old,profile);
 current.load();current.save(JSON.stringify({...state(),decks:[],current:'mix'}));
 profile.music=false;service.write();assert.equal(service.status().warning,'');
 profile.decks=[deck('old')];service.write();assert.match(service.status().warning,/其他窗口/);
 assert.equal(JSON.parse(openBanks(folder).load().data).decks.length,0);
});
test('An unwritable folder offers a retry after restart without replacing new edits',t=>{
 const folder=directory(t),bridge=openBanks(folder),cache=new Map();
 attach(bridge,state());
 const profile=state(),readonly=attach({load:bridge.load,save:()=>({status:'unavailable'})},profile,cache);
 profile.decks=[deck('work')];profile.current='work';readonly.write();
 assert.equal(readonly.status().retry,true);assert.equal(cache.size,1);
 const next=state(),retry=attach(openBanks(folder),next,cache);
 assert.equal(next.decks[0].id,'work');assert.equal(retry.status().retry,true);
 retry.write(true);assert.equal(cache.size,0);assert.equal(retry.status().warning,'');
 assert.equal(JSON.parse(openBanks(folder).load().data).current,'work');
});
test('Desktop can reach the workbench after a read error, but distinguishes unsaved edits',()=>{
 const s=state(),bridge={load:()=>({status:'invalid'}),save:()=>assert.fail('must preserve the file')};
 const service=attach(bridge,s);
 assert.ok(service.status().warning);assert.equal(service.status().unsaved,false);
 s.current='mix';service.write();assert.equal(service.status().unsaved,false);
 s.decks=[deck('edit')];service.write();assert.equal(service.status().unsaved,true);
 const roster=vm.runInNewContext(script+'\nportableClasses',{window:{starDuelClasses:bridge},bundle:null,S:s,act:{},queueMicrotask,say(){}});
 assert.equal(roster.status().unsaved,false);s.classes=[];roster.write();assert.equal(roster.status().unsaved,true);
});
test('Standalone lessons and web builds never write the portable library',()=>{
 const bridge={load(){throw Error('unexpected bridge')}};
 assert.equal(attach(bridge,state(),new Map(),{id:'lesson'}),null);
 assert.equal(attach(undefined,state()),null);
});

const {openClasses,classesOnly,portableFolder}=require('../desktop/portable.cjs');
function attachClasses(dir,S,say=()=>{}){
 return vm.runInNewContext(script+'\nportableClasses',{
  window:{starDuelClasses:openClasses(dir)},bundle:null,S,localStorage:{getItem:()=>null},
  act:{},queueMicrotask,say,norm:s=>s.normalize('NFKC').toLowerCase(),splitNames:text=>text.split('、').filter(Boolean)
 });
}
test('Mac and Windows share the same data subfolder, while existing flat installations retain their files',t=>{
 const folder=directory(t),data=path.join(folder,'游戏文件','课堂数据');
 assert.equal(portableFolder(path.join(folder,'启动星穹对决.app','Contents','MacOS','StarDuel'),'darwin'),data);
 assert.equal(portableFolder(path.join(folder,'游戏文件','程序','StarDuel.exe'),'win32'),data);
 fs.writeFileSync(path.join(folder,'随身题库.json'),'{}');
 assert.equal(portableFolder(path.join(folder,'StarDuel.exe'),'win32'),folder);
});
test('Class files exclude draw progress, scores, images and extra fields; deleted classes leave no secondary file',t=>{
 const dir=directory(t),service=openClasses(dir),data={classes:[{id:'example',label:'二班',people:['甲','乙'],progress:{round:4},extra:'only-local'}],lastClass:'example',teams:['only-local'],history:['only-local']};
 assert.equal(service.load().status,'new');
 assert.equal(service.save(JSON.stringify(data)).status,'ok');
 const stored=JSON.parse(openClasses(dir).load().data);
 assert.deepEqual(stored,{classes:[{id:'example',label:'二班',people:['甲','乙']}],lastClass:'example'});
 assert.throws(()=>classesOnly({classes:[{...data.classes[0],people:['甲','甲']}]}));
 assert.equal(service.save(JSON.stringify({classes:[]})).status,'ok');
 assert.equal(fs.readdirSync(dir).length,1);
 assert.equal(JSON.parse(openClasses(dir).load().data).classes.length,0);
});
const fixed=[{name:'星光',members:['丙','甲']},{name:'晨风',members:['乙']}];
const groupedClass=id=>({id,label:id+'班',people:['甲','乙','丙']});
const groupSet=(classId,groups=fixed)=>groups.map((g,i)=>({...g,id:'g'+(i+1),classId,played:[g.members[0]]}));
test('Two classes with the same names keep independent group and member order across folders',t=>{
 const a=directory(t),b=directory(t),s={classes:[groupedClass('aa'),groupedClass('bb')],lastClass:'bb'};
 const store=attachClasses(a,s);
 s.groups=groupSet('bb',[...fixed].reverse());s.groupSets=[groupSet('aa'),groupSet('',[{name:'临时',members:['旁听']}])];
 assert.equal(store.write(),true,'a grouping-only save must reach disk');
 s.groups[0].played.push('甲');assert.equal(store.write(),undefined,'a team turn must not rewrite the folder');
 const name='随身班级.json',text=fs.readFileSync(path.join(a,name),'utf8');
 assert.doesNotMatch(text,/played|旁听|临时|classId|progress/);
 fs.copyFileSync(path.join(a,name),path.join(b,name));
 const other={classes:[]};attachClasses(b,other);
 assert.deepEqual(structuredClone(other.groups),groupSet('bb',[...fixed].reverse()).map(g=>({...g,played:[]})));
 assert.deepEqual(structuredClone(other.groupSets[0]),groupSet('aa').map(g=>({...g,played:[]})));
 assert.equal(other.useGroups,true);
 s.classes=[{...s.classes[0],people:['甲','乙']}];store.write();
 const pruned=JSON.parse(fs.readFileSync(path.join(a,name),'utf8'));
 assert.deepEqual(pruned.classes[0].fixedGroups,[{name:'星光',members:['甲']},fixed[1]]);
 assert.equal(pruned.classes.length,1);
});
test('Old folders upgrade only from their original local profile, never another class or a stale roster',t=>{
 for(const kind of ['matching','foreign','changed','upgraded','missing']){
  const a=directory(t),service=openClasses(a);service.load();
  const result=service.save(JSON.stringify({classes:[groupedClass('aa')],lastClass:'aa'}));
  const state={classes:[],groups:groupSet('aa'),portableProgress:{id:kind==='foreign'?'not-this-folder':result.id,
   records:kind==='changed'?{aa:{count:3,stamp:7}}:{},fixed:kind==='upgraded'}};
  if(kind==='missing')state.groups[0].members=['移出的同学'];
  attachClasses(a,state);
  const file=JSON.parse(openClasses(a).load().data);
  assert.deepEqual(file.classes[0].fixedGroups,kind==='matching'?fixed:undefined,kind);
 }
});
test('Invalid team imports never replace a valid portable roster',t=>{
 const a=directory(t),store=openClasses(a);store.load();
 const write=fixedGroups=>store.save(JSON.stringify({classes:[{...groupedClass('aa'),fixedGroups}]})).status;
 assert.equal(write(fixed),'ok');
 for(const invalid of [[],[fixed[0]],null,[fixed[0],{name:'晨风',members:['丙']}],[fixed[0],{name:'晨风',members:['丁']}],
  [fixed[0],{name:'晨风',members:[]}],[fixed[0],{name:'星光',members:['乙']}]]){
  assert.equal(write(invalid),'invalid');
  assert.deepEqual(JSON.parse(openClasses(a).load().data).classes[0].fixedGroups,fixed);
 }
});
test('Saved classes travel by default and a copied roster stays separate from the classroom PC',t=>{
 const dir=directory(t),original={...state(),classes:[{id:'first',label:'一班',people:['甲','乙']}]};
 const use=S=>attachClasses(dir,S);
 const a=use(original);assert.equal(a.status().active,true);assert.equal(fs.readdirSync(dir).length,1);
 original.classes=[...original.classes,{id:'new',label:'三班',people:['丁','戊']}];
 a.write();assert.equal(JSON.parse(openClasses(dir).load().data).classes.length,2);
 const host={classes:[{id:'second',label:'二班',people:['丙']}]},b=use(host);
 assert.equal(host.classes[0].label,'一班');
 assert.equal(host.classes[1].people[1],'戊');
 assert.equal(b.profile(host).classes[0].label,'二班');
 host.classes=[];b.write();assert.equal(JSON.parse(openClasses(dir).load().data).classes.length,0);
});
test('Only an unchanged portable class restores local draw indices after a round trip to another PC',async t=>{
 const a=directory(t),b=directory(t),file='随身班级.json',first={classes:[]};
 const original=attachClasses(a,first);
 first.classes=[
  {id:'one',label:'一班',people:['甲同学','乙同学','丙同学']},
  {id:'two',label:'二班',people:['丁同学','戊同学'],progress:{round:3,used:['戊同学'],absent:''}}
 ];
 first.lastClass='one';
 first.roll={classId:'one',single:true,round:2,used:['甲同学'],absent:'乙同学'};
 assert.equal(original.write(),true);
 const cache=JSON.parse(JSON.stringify(original.profile(first)));
 assert.doesNotMatch(JSON.stringify(cache),/同学|一班|二班/);
 const same=structuredClone(cache);
 attachClasses(a,same);
 assert.equal(same.roll.single,true);assert.equal(same.roll.round,2);
 assert.deepEqual(Array.from(same.roll.used),['甲同学']);assert.equal(same.roll.absent,'乙同学');

 fs.copyFileSync(path.join(a,file),path.join(b,file));
 const other={classes:[]},second=attachClasses(b,other);
 assert.equal(other.roll,undefined);
 other.classes=[{...other.classes[0],people:['丙同学','甲同学','乙同学']},other.classes[1]];
 assert.equal(second.write(),true);
 fs.copyFileSync(path.join(b,file),path.join(a,file));
 const notices=[];
 attachClasses(a,cache,message=>notices.push(message));
 await Promise.resolve();
 assert.equal(cache.roll.classId,'one');assert.equal(cache.roll.single,true);
 assert.equal(cache.roll.names,'丙同学\n甲同学\n乙同学');
 assert.equal(cache.roll.round,1);assert.equal(cache.roll.absent,'');assert.equal(cache.roll.used.length,0);
 assert.equal(cache.classes[0].progress,undefined);
 assert.deepEqual(structuredClone(cache.classes[1].progress),first.classes[1].progress);
 assert.match(notices.join(''),/核对排除名单/);
});
test('Draw exclusions use the same spelling rules when saving and reopening',t=>{
 const dir=directory(t),state={classes:[]},service=attachClasses(dir,state);
 state.classes=[{id:'demo',label:'测试',people:['Alice','Bob','Carol']}];
 state.roll={classId:'demo',round:1,used:[],absent:'alice'};
 assert.equal(service.write(),true);
 const cache=structuredClone(service.profile(state));
 attachClasses(dir,cache);
 assert.equal(cache.roll.absent,'Alice');
});
test('Bulk removal preserves unselected custom and built-in banks, supports a completely empty library and leaves the snapshot intact',()=>{
 const units=[deck('mix'),deck('math')];
 const logic=fs.readFileSync(path.join(__dirname,'../src/collections.js'),'utf8');
 const app=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
 const run=vm.runInNewContext(app.slice(app.indexOf('function availableDecks'),app.indexOf('let catalogue;'))+logic+'\nwithoutBanks',{units,act:{}});
 const prior={decks:[deck('a'),deck('b')],unitChanges:{},current:'a'};
 const next=run(prior,new Set(['a','math']));
 assert.equal(next.decks.length,1);assert.equal(next.current,'b');assert.equal(next.unitChanges.math,null);
 const empty=run(next,new Set(['b','mix']));assert.equal(empty.current,'');assert.equal(empty.decks.length,0);
 assert.equal(prior.decks.length,2);assert.deepEqual(prior.unitChanges,{});
});

function prepRemoval(){
 const src=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
 const prep=src('prep'),app=src('app'),logic=src('collections');
 const units=[deck('mix'),deck('math')],S=state(),original=S.decks[0];
 const draft={id:'new',name:'草稿',rows:[]};
 const banks=[draft,{id:original.id,original,rows:original.list},{id:'mix',original:units[0],rows:units[0].list}];
 const ctx={S,units,banks,active:banks[1],bankUndo:null,undo:null,act:{},prepSession:{drafts:new Map([[draft.id,draft]])},
  portableBanks:null,sourceData:null,pictureStore:{},save:()=>true,libraryNotice:()=>'',say(){},status(){},dismiss(){},closeGamePanel(){},
  openBank:b=>{ctx.active=b},bank:()=>({rows:[]}),isBuilt:d=>units.includes(d),
  chooseRemovals(kind,records,remove){assert.equal(kind,'bank');ctx.records=records;ctx.remove=(...ids)=>remove(new Set(ids))}};
 vm.runInNewContext([
  script.slice(0,script.indexOf('function openPortableBanks')),
  app.slice(app.indexOf('const baseDeck='),app.indexOf('let catalogue;')),
  logic.slice(logic.indexOf('function withoutBanks'),logic.indexOf('act.manageBanks=')),
  prep.slice(prep.indexOf('const currentBank='),prep.indexOf('let active=currentBank()')),
  prep.slice(prep.indexOf('function removeBanks()'),prep.indexOf('function exportPrep()')),
  'removeBanks()'
 ].join('\n'),ctx);
 return ctx;
}
test('Preparation removes saved banks and drafts together and restores the same active bank, pictures and draft on undo',()=>{
 const c=prepRemoval(),{banks,active,S}=c;
 active.original.images={'图.png':'data:image/png;base64,AA=='};
 assert.deepEqual(Array.from(c.records,r=>[r.custom,!!r.draft]),[[true,true],[true,false],[false,false]]);
 c.remove('new','abc','mix');
 assert.equal(c.banks.length,0);assert.equal(c.active.rows.length,0);assert.equal(c.prepSession.drafts.size,0);
 assert.equal(S.current,'');assert.equal(S.unitChanges.mix,null);assert.equal(S.decks.length,0);
 assert.deepEqual(S.classes,['仅本机']);assert.deepEqual(S.history,['仅本机']);
 c.undoBanks();
 assert.equal(c.banks,banks);assert.equal(c.active,active);assert.equal(c.prepSession.drafts.get('new'),banks[0]);
 assert.equal(S.current,'abc');assert.equal(S.decks[0].images['图.png'],'data:image/png;base64,AA==');
 assert.deepEqual(S.unitChanges,{math:null});assert.equal(c.bankUndo,null);
});
test('Preparation leaves banks intact on save failure and allows retrying undo',()=>{
 const c=prepRemoval(),{banks,active,S}=c,previous=S.decks;
 c.save=()=>false;c.remove('new','abc');
 assert.equal(c.banks,banks);assert.equal(c.active,active);assert.equal(c.prepSession.drafts.size,1);
 assert.equal(S.decks,previous);assert.equal(S.current,'abc');assert.equal(c.bankUndo,null);
 c.save=()=>true;c.remove('new','abc');assert.equal(c.active.id,'mix');
 c.save=()=>false;c.undoBanks();assert.equal(c.active.id,'mix');assert.equal(S.current,'mix');assert.ok(c.bankUndo);
 c.save=()=>true;c.undoBanks();assert.equal(c.active,active);assert.equal(S.decks,previous);
});
test('Removing an unsaved draft in preparation leaves the active library alone without writing it',()=>{
 const c=prepRemoval(),{active,S}=c,previous=S.decks;
 c.save=()=>assert.fail('draft-only removal must not save');
 c.remove('new');assert.equal(c.active,active);assert.equal(c.prepSession.drafts.size,0);
 c.undoBanks();assert.equal(S.decks,previous);assert.equal(c.prepSession.drafts.size,1);
});

function browserSave(S,createWritable,screen='hall',bundle=null){
 const web=['mode-info.js','websave.js'].map(file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8')).join('\n');
 const window={addEventListener(type,fn){this[type]=fn},async showSaveFilePicker(){return {name:'课堂.html',createWritable}}};
 return vm.runInNewContext(script+'\n'+web+'\n({linkHTML,trackHTMLChanges,htmlStatus,htmlStorageBanner,bankStorageBanner,act,window,go:v=>screen=v})',{
  window,S,act:{},bundle,screen,Blob,esc:String,uid:()=> 'example',coverPair:()=>[],courseText:JSON.stringify,courseHTML:text=>[text],$$:()=>[],say(){}
 });
}
test('A linked HTML includes a group-only edit once and strips local rotation and scores',async()=>{
 const S={...state(),classes:[groupedClass('a')]},written=[];
 const web=browserSave(S,async()=>({async write(b){written.push(JSON.parse(await b.text()))},async close(){}}));
 await web.linkHTML(()=>{});S.groups=groupSet('a');assert.equal(web.trackHTMLChanges(),true);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(written.length,2);assert.equal(written[0].roster.classes[0].fixedGroups,undefined);
 assert.deepEqual(written[1].roster.classes[0].fixedGroups,fixed);
 S.groups[0].played=[];assert.equal(web.trackHTMLChanges(),false);
});
test('Linked HTML keeps the chosen entry and tracks only public wardrobe rule changes',async()=>{
 for(const [start,bundle,expected] of [['silkSetup',null,'silk'],['hall',{startMode:'silk'},'silk'],['hall',null,undefined]]){
  const S={...state(),classes:[],silkRules:{kind:'rush',goal:4,students:['个人记录']}},saved=[];
  const browser=browserSave(S,async()=>({async write(b){saved.push(JSON.parse(await b.text()))},async close(){}}),start,bundle);
  await browser.linkHTML(()=>{});
  browser.go(start==='hall'?'silkSetup':'hall');
  S.silkRules={...S.silkRules,students:['其他记录']};S.history=[{name:'个人记录'}];
  assert.equal(browser.trackHTMLChanges(),false);
  S.silkRules.diy=45;assert.equal(browser.trackHTMLChanges(),true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(saved.length,2);assert.equal(saved[1].silkRules.diy,45);
  for(const file of saved){assert.equal(file.startMode,expected);assert.equal(file.silkRules.kind,'rush');assert.equal(file.silkRules.students,undefined);assert.equal(file.history,undefined)}
  browser.act.unlinkHTML();S.silkRules.goal=11;assert.equal(browser.trackHTMLChanges(),false);
 }
});
test('HTML saves the latest banks and names even if an edit arrives during the first write',async()=>{
 const S={...state(),classes:[]},saved=[];
 let release;
 const hold=new Promise(resolve=>{release=resolve});
 const browser=browserSave(S,async()=>({
  async write(blob){saved.push(JSON.parse(await blob.text()));await hold},async close(){}
 }));
 assert.equal(browser.htmlStorageBanner(true),'');assert.equal(browser.bankStorageBanner(),'');
 const saving=browser.linkHTML(()=>{});
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(browser.htmlStatus(),/正在保存/);
 const event={preventDefault(){this.blocked=true}};
 browser.window.beforeunload(event);assert.equal(event.blocked,true);
 S.decks=[deck('latest')];S.current='latest';browser.trackHTMLChanges();
 S.classes=[{id:'one',label:'一班',people:['甲','乙']}];browser.trackHTMLChanges();
 release();await saving;
 assert.equal(saved.length,2);assert.deepEqual(saved[1].library.decks,S.decks);
 assert.deepEqual(saved[1].roster.classes,S.classes);assert.ok(!JSON.stringify(saved).includes('仅本机'));
 assert.match(browser.htmlStatus(),/已写入「课堂.html」/);
 browser.act.unlinkHTML();S.classes=[];browser.trackHTMLChanges();
 assert.match(browser.htmlStatus(),/本机/);
 assert.equal(browser.htmlStorageBanner(true),'');assert.equal(browser.bankStorageBanner(),'');
});
test('A failed HTML write aborts the update and stops automatic saving',async()=>{
 let aborted=false,attempts=0;
 const S={...state(),classes:[]};
 const browser=browserSave(S,async()=>{
  attempts++;
  return {async write(){throw Error('full')},async abort(){aborted=true}};
 });
 await browser.linkHTML(()=>{});
 assert.equal(aborted,true);assert.match(browser.htmlStatus(),/写入失败/);
 assert.match(browser.htmlStorageBanner(true),/classStorage warning/);assert.match(browser.bankStorageBanner(),/bankStorage warning/);
 S.decks=[];browser.trackHTMLChanges();assert.equal(attempts,1);
});

test('Desktop banks only show a storage banner when a save needs attention',t=>{
 const bridge=openBanks(directory(t)),S=state();
 const view=vm.runInNewContext(script+'\n({bankStorageBanner,portableBanks})',{
  window:{starDuelBanks:bridge},bundle:null,S,act:{},esc:String,btn:(_,label)=>label,queueMicrotask,say(){}
 });
 assert.equal(view.bankStorageBanner(),'');
 const save=bridge.save;
 bridge.save=()=>({status:'unavailable'});
 S.decks=[deck('next')];view.portableBanks.write();
 assert.match(view.bankStorageBanner(),/bankStorage warning/);assert.match(view.bankStorageBanner(),/重试保存/);
 bridge.save=save;view.portableBanks.write(true);assert.equal(view.bankStorageBanner(),'');
});

test('Copied picture banks open offline with both questions and one embedded image',t=>{
 const a=directory(t),b=directory(t),s=state(),d=s.decks[0];
 d.list=[['选图','B','','','','','整题截图','图.png'],['求面积','12','','','','','数字填空','图.png']];
 const src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAwMCAO+ip1sAAAAASUVORK5CYII=';
 d.images={'图.png':src};
 const service=attach(openBanks(a),s);assert.equal(service.status().warning,'');
 const file='随身题库.json',bytes=fs.readFileSync(path.join(a,file),'utf8');
 assert.equal(bytes.split(src).length,2);
 fs.copyFileSync(path.join(a,file),path.join(b,file));
 const fresh=state();attach(openBanks(b),fresh);
 assert.deepEqual(JSON.parse(JSON.stringify(fresh.decks[0])),d);
 const invalid=JSON.parse(bytes);invalid.decks[0].images['图.png']='https://invalid.example/图.png';
 const reader=openBanks(b);reader.load();assert.equal(reader.save(JSON.stringify(invalid)).status,'invalid');
 assert.equal(fs.readFileSync(path.join(b,file),'utf8'),bytes);
});

test('Portable bank carries spelling and sixteen long repeated sort tiles',t=>{
 const dir=directory(t),s=state(),d=s.decks[0];
 d.list=[['医生','doctor','x','','','','单词拼写',''],['大排序',Array.from({length:16},(_,i)=>String(i%9).repeat(500)).join('、'),'','','','','排序题','']];
 const svc=attach(openBanks(dir),s);assert.equal(svc.status().warning,'');
 const fresh=state();attach(openBanks(dir),fresh);
 assert.deepEqual(JSON.parse(JSON.stringify(fresh.decks[0])),d);
});

const wheel={rewards:{win:['书签','书签','星穹积分 +10 分'],lose:['猜谜','拍手']},rewardPublic:false};
test('Prize lists survive a folder copy with no pupils, keep weights and exclude private session data',t=>{
 const dir=directory(t),copy=directory(t),s={classes:[],history:['private']};
 const folder=attachClasses(dir,s);
 Object.assign(s,structuredClone(wheel));s.rewards.drawn=['private'];
 assert.equal(folder.write(false,true),true);
 s.roll={round:2,used:['private']};assert.equal(folder.write(),undefined);
 const name='随身班级.json';
 fs.copyFileSync(path.join(dir,name),path.join(copy,name));
 assert.deepEqual(JSON.parse(openClasses(copy).load().data),{classes:[],lastClass:'',...wheel});
 const local={win:['仅本机'],lose:['本机挑战']},other={classes:[],rewards:local,rewardPublic:true};
 const visit=attachClasses(copy,other);
 assert.deepEqual(structuredClone(other.rewards),wheel.rewards);
 assert.equal(other.rewardPublic,false);
 assert.deepEqual(visit.profile(other).rewards,local);
 assert.equal(visit.profile(other).rewardPublic,true);
 other.rewardPublic=true;assert.equal(visit.write(),true);
 other.classes=[groupedClass('new')];visit.write();other.classes=[];visit.write();
 const current=JSON.parse(openClasses(copy).load().data);
 assert.deepEqual(current,{classes:[],lastClass:'',...wheel,rewardPublic:true});
 assert.equal(JSON.parse(openClasses(dir).load().data).rewardPublic,false);
});
test('Only matching pre-upgrade profiles migrate automatically. Foreign rosters never acquire host prizes on an unrelated edit',t=>{
 for(const kind of ['matching','foreign','checked']){
  const dir=directory(t),file=openClasses(dir);file.load();
  const {id}=file.save(JSON.stringify({classes:[groupedClass('abc')]}));
  const local={classes:[],...structuredClone(wheel),portableProgress:{id:kind==='foreign'?'stranger':id,records:{},rewardChecked:kind==='checked'}};
  const link=attachClasses(dir,local);
  assert.deepEqual(local.rewards,wheel.rewards);
  local.classes=[...local.classes,groupedClass('another')];link.write();
  assert.deepEqual(JSON.parse(openClasses(dir).load().data).rewards,kind==='matching'?wheel.rewards:undefined);
  local.rewards=structuredClone(wheel.rewards);
  assert.equal(link.write(false,true),true);
  assert.deepEqual(JSON.parse(openClasses(dir).load().data).rewards,wheel.rewards);
 }
});
test('Malformed imported reward columns cannot replace an existing class or its prizes',t=>{
 const dir=directory(t),store=openClasses(dir);store.load();
 const data={classes:[groupedClass('one')],...wheel};assert.equal(store.save(JSON.stringify(data)).status,'ok');
 for(const bad of [null,[],{}, {win:[],lose:['x']},{win:[' '],lose:['y']},{win:['x'],lose:[7]},
  {win:['abc\nxyz'],lose:['z']},{win:['x'.repeat(2001)],lose:['y']},{win:Array(1001).fill('x'),lose:['y']}]){
  assert.equal(store.save(JSON.stringify({...data,rewards:bad})).status,'invalid');
 }
 assert.equal(store.save(JSON.stringify({...data,rewardPublic:'false'})).status,'invalid');
 assert.deepEqual(JSON.parse(openClasses(dir).load().data),{...data,lastClass:'one'});
});
test('Conflicting desktop edits report failure without overwriting another teacher or publishing rejected prizes',t=>{
 const dir=directory(t),s={classes:[],...structuredClone(wheel)};
 const a=attachClasses(dir,s),other={classes:[]},b=attachClasses(dir,other);
 other.rewards={win:['其他老师'],lose:['读一遍']};assert.equal(b.write(false,true),true);
 const previous=s.rewards;s.rewards={win:['冲突'],lose:['未保存']};
 assert.equal(a.write(false,true),false);assert.match(a.status().warning,/其他窗口/);
 s.rewards=previous;assert.equal(a.write(),undefined);
 assert.deepEqual(JSON.parse(openClasses(dir).load().data).rewards,other.rewards);
});
test('A failed synchronous save keeps the old host profile and retries the exact prize edit',()=>{
 let ready=false,actual;
 const S={classes:[],...structuredClone(wheel)},bridge={load:()=>({status:'new',id:'demo',token:'new'}),
  save:raw=>{if(!ready)return {status:'unavailable'};actual=JSON.parse(raw);return {status:'ok',id:'demo',token:'saved'}}};
 const link=vm.runInNewContext(script+'\nportableClasses',{window:{starDuelClasses:bridge},bundle:null,S,act:{},queueMicrotask,say(){}});
 S.rewards={win:['新奖品'],lose:['新挑战']};
 assert.deepEqual(link.profile(S).rewards,wheel.rewards);
 assert.equal(link.write(false,true),false);assert.match(link.status().warning,/未写入/);
 ready=true;assert.equal(link.write(false,true),true);assert.deepEqual(actual.rewards,S.rewards);
 assert.equal(link.status().warning,'');
});

test('Overlapping linked HTML changes retain the latest list and visibility and ignore draw history',async()=>{
 const S={...state(),classes:[],...structuredClone(wheel)},saved=[];
 let release;const hold=new Promise(resolve=>{release=resolve});
 const web=browserSave(S,async()=>({async write(blob){saved.push(JSON.parse(await blob.text()));await hold},async close(){}}));
 const first=web.linkHTML(()=>{});await new Promise(resolve=>setImmediate(resolve));
 S.history=[{name:'中奖人'}];assert.equal(web.trackHTMLChanges(),false);
 S.rewards={win:['书签','书签'],lose:['拍手']};assert.equal(web.trackHTMLChanges(),true);
 S.rewardPublic=true;assert.equal(web.trackHTMLChanges(),true);
 release();await first;
 assert.equal(saved.length,2);assert.equal(saved[0].rewardPublic,false);assert.equal(saved[1].rewardPublic,true);
 assert.deepEqual(saved[1].rewards,S.rewards);assert.doesNotMatch(JSON.stringify(saved),/中奖人/);
});
