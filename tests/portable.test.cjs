'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs'),vm=require('node:vm');
const {openBanks}=require('../desktop/portable.cjs');
const script=fs.readFileSync(path.join(__dirname,'../src/portable.js'),'utf8');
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
test('Saved classes travel by default and a copied roster stays separate from the classroom PC',t=>{
 const dir=directory(t),original={...state(),classes:[{id:'first',label:'一班',people:['甲','乙']}]};
 const use=S=>vm.runInNewContext(script+'\nportableClasses',{window:{starDuelClasses:openClasses(dir)},bundle:null,S,localStorage:{getItem:()=>null},act:{},queueMicrotask,say(){}});
 const a=use(original);assert.equal(a.status().active,true);assert.equal(fs.readdirSync(dir).length,1);
 original.classes=[...original.classes,{id:'new',label:'三班',people:['丁','戊']}];
 a.write();assert.equal(JSON.parse(openClasses(dir).load().data).classes.length,2);
 const host={classes:[{id:'second',label:'二班',people:['丙']}]},b=use(host);
 assert.equal(host.classes[0].label,'一班');
 assert.equal(host.classes[1].people[1],'戊');
 assert.equal(b.profile(host).classes[0].label,'二班');
 host.classes=[];b.write();assert.equal(JSON.parse(openClasses(dir).load().data).classes.length,0);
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

function browserSave(S,createWritable){
 const web=fs.readFileSync(path.join(__dirname,'../src/websave.js'),'utf8');
 const window={addEventListener(type,fn){this[type]=fn},async showSaveFilePicker(){return {name:'课堂.html',createWritable}}};
 return vm.runInNewContext(script+'\n'+web+'\n({linkHTML,trackHTMLChanges,htmlStatus,htmlStorageBanner,bankStorageBanner,act,window})',{
  window,S,act:{},bundle:null,Blob,esc:String,uid:()=> 'example',coverPair:()=>[],courseText:JSON.stringify,courseHTML:text=>[text],$$:()=>[],say(){}
 });
}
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
