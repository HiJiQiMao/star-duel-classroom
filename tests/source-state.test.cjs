'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const app=read('app');
const saveCode=app.slice(app.indexOf('const savedBlocks='),app.indexOf('function say('));
const source=[read('reward-settings'),read('portable'),read('source'),read('websave'),saveCode].join('\n');
const script=new vm.Script(source+'\n({sourceData,save})');
const withPictures=new vm.Script(source+'\n'+read('picture-store').split("window.addEventListener('storage'")[0]+'\n({sourceData,save})');
const clone=value=>JSON.parse(JSON.stringify(value));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const banks={decks:[{id:'science',name:'自然题库',tag:'自选',list:[['阴','云'],['晴','阳光']]}],unitChanges:{math:null},current:'science'};
const roster={classes:[{id:'test',label:'演示班',people:['甲','乙']}],lastClass:'test'};

function launch({disk={banks,roster},local={},write=async()=>{},pictures=false}={}){
 const writes=[],act={library(){}},cache=new Map();
 let heartbeat,online=true,full=false;
 const S={decks:[],current:'mix',unitChanges:{},classes:[],history:[],music:true,...clone(local)};
 const files={load:async()=>clone(disk),async save(changes){writes.push(clone(changes));await write()},ping:async()=>online};
 const context={S,act,files,window:{addEventListener(){}},bundle:null,sourceID:'source',storeKey:'profile',
  location:{protocol:'http:',hostname:'127.0.0.1',search:'?token=example'},URLSearchParams,
  openSourceServer:()=>files,classroomFormat:require('../desktop/classroom-format.cjs'),
  profileAtOpen:null,uid:()=>'sample',localStorage:{getItem:k=>cache.get(k)??null,setItem(k,v){if(full)throw Error('空间不足');cache.set(k,v)}},
  units:[{id:'mix'}],splitNames:v=>v.split('、').filter(Boolean),
  selectionSave:0,clearTimeout,queueMicrotask,setInterval:fn=>{heartbeat=fn;return 1},clearInterval(){},$$:()=>[],
  screen:'',toast:{textContent:''},say(){},panel(){},btn:(_,label)=>label,esc:String};
 const {sourceData,save}=(pictures?withPictures:script).runInNewContext(context);
 return {sourceData,save,S,writes,act,profile:()=>JSON.parse(cache.get('profile')),
  async disconnect(){online=false;await heartbeat();await heartbeat();assert.equal(sourceData.connected(),false)},
  setFull(value){full=value}};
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

test('Source reopens a draw on the same roster and clears legacy or mismatched positions',async()=>{
 const original=launch();
 await original.sourceData.start();
 original.S.roll={classId:'test',single:true,round:2,used:['甲'],absent:'乙'};
 original.save();
 const local=original.profile(),same=launch({local});
 assert.equal(await same.sourceData.start(),true);
 assert.deepEqual(clone(same.S.roll.used),['甲']);assert.equal(same.S.roll.absent,'乙');
 assert.equal(same.S.roll.single,true);assert.equal(same.S.roll.round,2);

 const legacy=clone(local);
 delete legacy.portableProgress.records.test.stamp;
 for(const [profile,people] of [[legacy,['甲','乙']],[local,['乙','甲']],[local,['丙','乙']],[local,['丁']]]){
  const disk={banks,roster:{...roster,classes:[{...roster.classes[0],people}]}};
  const reopened=launch({local:profile,disk});
  assert.equal(await reopened.sourceData.start(),true);
  const {roll}=reopened.S;
  assert.equal(roll.classId,'test');assert.equal(roll.names,people.join('\n'));
  assert.equal(roll.single,true);assert.equal(roll.round,1);
  assert.equal(roll.used.length,0);assert.equal(roll.absent,'');
  assert.deepEqual(reopened.writes,[]);
  const next=reopened.profile().portableProgress.records.test;
  assert.equal(typeof next.stamp,'number');assert.deepEqual(next.used,[]);assert.deepEqual(next.absent,[]);
 }
});

test('A two-player source draw switches to single when the class shrinks to one student',async()=>{
 const original=launch();
 await original.sourceData.start();
 original.S.roll={classId:'test',single:false,round:2,used:['甲','乙'],absent:''};
 original.save();
 const disk={banks,roster:{...roster,classes:[{...roster.classes[0],people:['乙']}]}};
 const reopened=launch({local:original.profile(),disk});
 assert.equal(await reopened.sourceData.start(),true);
 assert.equal(reopened.S.roll.type,'names');assert.equal(reopened.S.roll.names,'乙');
 assert.equal(reopened.S.roll.single,true);assert.equal(reopened.S.roll.used.length,0);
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

test('Source upgrades the matching local reward pool and only rewrites for settings, not draw progress',async()=>{
 const prizes={rewards:{win:['卡','卡','贴纸'],lose:['朗读']},rewardPublic:false};
 const a=launch({local:prizes});await a.sourceData.start();
 assert.deepEqual(a.writes,[{roster:{...roster,...prizes}}]);
 const b=launch({disk:{banks,roster:a.writes[0].roster},local:{rewards:{win:['旧'],lose:['旧']},rewardPublic:true}});
 await b.sourceData.start();assert.deepEqual(clone(b.S.rewards),prizes.rewards);assert.equal(b.S.rewardPublic,false);
 b.S.roll={classId:'test',used:['乙'],absent:''};b.save();await tick();assert.deepEqual(b.writes,[]);
 b.S.rewardPublic=true;b.save(true);await tick();
 b.S.rewards={win:['新'],lose:['拍手']};b.save(true);await tick();
 assert.deepEqual(b.writes[0],{roster:{...roster,...prizes,rewardPublic:true}});
 assert.deepEqual(b.writes[1],{roster:{...roster,rewards:b.S.rewards,rewardPublic:true}});
});
test('Source failed write keeps prize settings with its pending classroom draft after restart',async()=>{
 const a=launch({write:async()=>{throw Error('磁盘已满')}});
 await a.sourceData.start();a.S.rewards={win:['试验'],lose:['拍手']};a.S.rewardPublic=false;
 a.save(true);await tick();
 const draft=a.profile();assert.deepEqual(draft.folderDraft,{roster:true});
 assert.deepEqual(draft.rewards,a.S.rewards);assert.equal(draft.rewardPublic,false);
 const b=launch({local:draft});assert.equal(await b.sourceData.start(),false);
 await b.act.sourceChoice('library:local');
 assert.deepEqual(b.writes,[{roster:{...roster,rewards:draft.rewards,rewardPublic:false}}]);
});

for(const pictures of [false,true])test(`First strict edit after disconnect survives immediate restart (picture store: ${pictures})`,async()=>{
 const rewards={win:['旧奖品'],lose:['旧挑战']};
 const disk={banks,roster:{...roster,rewards,rewardPublic:true}};
 for(const change of ['rewards','visibility','groups']){
  const a=launch({disk,pictures});
  await a.sourceData.start();await a.disconnect();
  if(change==='rewards')a.S.rewards={win:['贴纸','贴纸'],lose:['猜谜']};
  if(change==='visibility')a.S.rewardPublic=false;
  if(change==='groups')a.S.groups=roster.classes[0].people.map(name=>({classId:'test',name:name+'组',members:[name]}));
  assert.equal(a.save(true),true);
  assert.match(a.sourceData.status(),/修改暂存在本机/);
  assert.deepEqual(a.writes,[]);
  const local=a.profile();
  assert.deepEqual(local.folderDraft,{roster:true},change);
  assert.deepEqual(local.classes,roster.classes);assert.deepEqual(local.decks,[]);
  const b=launch({disk,local,pictures});
  assert.equal(await b.sourceData.start(),false);
  assert.deepEqual(b.writes,[]);
  await b.act.sourceChoice('library:local');
  const expected={...clone(roster),rewards:a.S.rewards,rewardPublic:a.S.rewardPublic};
  if(change==='groups')expected.classes[0].fixedGroups=a.S.groups.map(({name,members})=>({name,members}));
  assert.deepEqual(b.writes,[{roster:clone(expected)}]);
  assert.equal(b.profile().folderDraft,undefined);
 }
});

test('Rejected strict edits never mark a draft or write the folder, even on the next save',async()=>{
 const disk={banks,roster:{...roster,rewards:{win:['旧奖励'],lose:['旧惩罚']},rewardPublic:true}};
 for(const offline of [false,true]){
  const a=launch({disk,pictures:true});await a.sourceData.start();
  if(offline)await a.disconnect();
  const before=a.profile(),old=a.S.rewards;
  a.setFull(true);a.S.rewards={win:['未确认'],lose:['未确认']};
  assert.equal(a.save(true),false);a.S.rewards=old;
  assert.deepEqual(a.profile(),before);
  assert.doesNotMatch(a.sourceData.status(),/修改暂存在本机/);
  a.setFull(false);a.save();await tick();
  assert.deepEqual(a.writes,[]);
  assert.equal(a.profile().folderDraft,undefined);
  assert.deepEqual(a.profile().rewards,disk.roster.rewards);
 }
});

test('A rejected offline change leaves a previously saved draft available for recovery',async()=>{
 const a=launch({pictures:true});await a.sourceData.start();await a.disconnect();
 a.S.rewards={win:['已暂存'],lose:['拍手']};
 assert.equal(a.save(true),true);
 const saved=a.profile();
 a.setFull(true);a.S.rewardPublic=false;
 assert.equal(a.save(true),false);a.S.rewardPublic=undefined;
 assert.deepEqual(a.profile(),saved);
 assert.equal(a.sourceData.busy(),false);
 assert.match(a.sourceData.status(),/修改暂存在本机/);
 const b=launch({local:saved,pictures:true});
 assert.equal(await b.sourceData.start(),false);
 await b.act.sourceChoice('library:local');
 assert.deepEqual(b.writes,[{roster:{...roster,rewards:a.S.rewards,rewardPublic:true}}]);
});

test('Choosing a legacy folder discards both offline prize lists and visibility across restarts',async()=>{
 const defaults=clone(vm.runInNewContext(read('reward-settings')+'\nDEFAULT_REWARDS()'));
 const a=launch({local:{rewards:defaults,rewardPublic:true},write:async()=>{throw Error('断连')}});
 await a.sourceData.start();
 a.S.rewards={win:['放弃的奖励'],lose:['放弃的惩罚']};a.S.rewardPublic=false;
 a.save(true);await tick();
 const b=launch({local:a.profile()});
 assert.equal(await b.sourceData.start(),false);
 await b.act.sourceChoice('library:folder');
 assert.equal(b.sourceData.connected(),true);assert.deepEqual(b.writes,[]);
 assert.deepEqual(clone(b.S.rewards),defaults);assert.equal(b.S.rewardPublic,true);
 const saved=b.profile();
 assert.equal(saved.folderDraft,undefined);
 assert.deepEqual(saved.rewards,defaults);assert.equal(saved.rewardPublic,true);
 const reopened=launch({local:saved});
 assert.equal(await reopened.sourceData.start(),true);
 assert.deepEqual(reopened.writes,[],'discarded prizes must not migrate into the old folder');
 assert.deepEqual(reopened.S.rewards,defaults);assert.equal(reopened.S.rewardPublic,true);
});

test('Choosing a folder with saved prizes restores its weights and display setting',async()=>{
 const prizes={rewards:{win:['书签','书签','贴纸'],lose:['朗读']},rewardPublic:false};
 const local={...roster,folderDraft:{roster:true},rewards:{win:['草稿'],lose:['挑战']},rewardPublic:true};
 const b=launch({disk:{banks,roster:{...roster,...prizes}},local});
 assert.equal(await b.sourceData.start(),false);
 await b.act.sourceChoice('library:folder');
 assert.deepEqual(b.profile().rewards,prizes.rewards);assert.equal(b.S.rewardPublic,false);
 assert.deepEqual(b.writes,[]);
});

test('Resolving only a bank conflict still upgrades the original local prizes',async()=>{
 const prizes={rewards:{win:['星卡'],lose:['猜谜']},rewardPublic:false};
 const b=launch({local:{...prizes,folderDraft:{banks:true}}});
 assert.equal(await b.sourceData.start(),false);
 await b.act.sourceChoice('library:folder');
 assert.deepEqual(b.writes,[{roster:{...roster,...prizes}}]);
 assert.deepEqual(b.profile().rewards,prizes.rewards);assert.equal(b.S.rewardPublic,false);
});
