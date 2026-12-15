'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const app=read('app');
const saveCode=app.slice(app.indexOf('const savedBlocks='),app.indexOf('function say('));
const script=new vm.Script([read('portable'),read('source'),read('websave'),saveCode,
 '({sourceData,save})'].join('\n'));
const clone=value=>JSON.parse(JSON.stringify(value));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const banks={decks:[{id:'science',name:'自然题库',tag:'自选',list:[['阴','云'],['晴','阳光']]}],unitChanges:{math:null},current:'science'};
const roster={classes:[{id:'test',label:'演示班',people:['甲','乙']}],lastClass:'test'};

function launch({disk={banks,roster},local={},write=async()=>{}}={}){
 const writes=[],act={library(){}},cache=new Map();
 const S={decks:[],current:'mix',unitChanges:{},classes:[],history:[],music:true,...clone(local)};
 const files={load:async()=>clone(disk),async save(changes){writes.push(clone(changes));await write()},ping:async()=>true};
 const context={S,act,files,window:{addEventListener(){}},bundle:null,sourceID:'source',storeKey:'profile',
  location:{protocol:'http:',hostname:'127.0.0.1',search:'?token=example'},URLSearchParams,
  openSourceServer:()=>files,classroomFormat:require('../desktop/classroom-format.cjs'),
  localStorage:{setItem:(k,v)=>cache.set(k,v)},units:[{id:'mix'}],splitNames:v=>v.split('、').filter(Boolean),
  selectionSave:0,clearTimeout,queueMicrotask,setInterval:()=>1,clearInterval(){},$$:()=>[],
  screen:'',toast:{textContent:''},say(){},panel(){},btn:(_,label)=>label,esc:String};
 const {sourceData,save}=script.runInNewContext(context);
 return {sourceData,save,S,writes,act,profile:()=>JSON.parse(cache.get('profile'))};
}

test('Source reads the folder without duplicating banks or a class draw in local storage',async()=>{
 const {sourceData,save,S,writes,profile}=launch();
 assert.equal(await sourceData.start(),true);
 assert.deepEqual(S.decks,banks.decks);assert.deepEqual(S.unitChanges,banks.unitChanges);
 assert.deepEqual(S.classes,roster.classes);assert.equal(S.lastClass,'test');
 S.roll={classId:'test',names:'甲\n乙',used:['乙'],round:2,absent:'甲'};S.music=false;
 save();
 const saved=profile();
 assert.deepEqual(saved.decks,[]);assert.deepEqual(saved.unitChanges,{});assert.deepEqual(saved.classes,[]);
 assert.equal(saved.music,false);assert.equal(saved.folderDraft,undefined);
 assert.deepEqual(saved.portableProgress.records.test.used,[1]);
 assert.doesNotMatch(JSON.stringify(saved),/自然题库|演示班|甲|乙/);
 assert.deepEqual(writes,[]);assert.equal(sourceData.banner(),'');
});

for(const key of ['banks','roster'])test('Failed source save preserves only the unsaved '+key+' draft',async()=>{
 const {sourceData,S,save,profile}=launch({write:async()=>{throw Error('写入失败')}});
 await sourceData.start();
 if(key==='banks')S.decks=[{...S.decks[0],name:'新题库'}];
 else S.classes=[{...S.classes[0],people:['新同学']}];
 save();await tick();
 assert.equal(sourceData.connected(),false);
 assert.match(sourceData.status(),/写入失败/);
 const saved=profile();assert.deepEqual(saved.folderDraft,{[key]:true});
 if(key==='banks'){
  assert.deepEqual(saved.decks,S.decks);assert.deepEqual(saved.classes,[]);
 }else{
  assert.deepEqual(saved.classes,S.classes);assert.deepEqual(saved.decks,[]);assert.deepEqual(saved.unitChanges,{});
 }
});

test('Source serializes overlapping edits and writes the latest changes including a full roster deletion',async()=>{
 let release;const gate=new Promise(resolve=>{release=resolve});
 const {sourceData,S,save,writes}=launch({write:()=>gate});
 await sourceData.start();
 S.current='mix';save();
 S.current='science';save();S.classes=[];S.lastClass='';save();
 assert.equal(sourceData.busy(),true);assert.equal(writes.length,1);
 assert.deepEqual(writes[0],{banks:{...banks,current:'mix'}});
 release();await tick();
 assert.equal(sourceData.busy(),false);
 assert.deepEqual(writes[1],{banks,roster:{classes:[],lastClass:''}});
 assert.equal(writes.length,2);
});

test('An explicit local draft choice takes precedence over a recovered bank backup',async()=>{
 const edited={...banks,decks:[{...banks.decks[0],name:'未保存的题库'}]};
 const {sourceData,S,act,writes,profile}=launch({local:{...edited,folderDraft:{banks:true}},disk:{banks,roster,backup:true}});
 assert.equal(await sourceData.start(),false);
 assert.deepEqual(writes,[]);assert.match(sourceData.banner(),/使用文件夹资料/);
 await act.sourceChoice('library:local');
 assert.deepEqual(writes,[{banks:edited}]);assert.deepEqual(S.decks,edited.decks);
 assert.deepEqual(S.classes,roster.classes);assert.equal(sourceData.connected(),true);
 assert.equal(profile().folderDraft,undefined);
});
