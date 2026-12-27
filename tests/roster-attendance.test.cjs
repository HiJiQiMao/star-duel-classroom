'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const normalizers=source('app').split('\n').filter(line=>/^const (clean|norm)=/.test(line)).join('\n');
const {rosterProgress,drawNames}=vm.runInNewContext(
  [normalizers,source('draw'),source('roster'),'({rosterProgress,drawNames})'].join('\n'),
  {act:{},modal:{addEventListener(){}}}
);

test('Roster edits retain exclusions matched by roll call, including full-width and lowercase names',()=>{
 const people=['Alice','李明·001','李明·002','小何','新生'];
 const history={absent:'ａｌｉｃｅ、李明·００１、离班学生',used:['小何','离班学生'],round:4};
 const edited=rosterProgress(people,history);
 assert.equal(edited.absent,'Alice、李明·001');
 assert.deepEqual([...edited.used],['小何']);
 assert.equal(edited.round,4);
 const current=drawNames({...edited,type:'names',names:people.join('\n'),single:true});
 assert.deepEqual([...current.list],['李明·002','小何','新生']);
 assert.equal(history.absent,'ａｌｉｃｅ、李明·００１、离班学生');
});

test('Bulk changes keep surviving attendance once and preserve each class independently',()=>{
 const people=['同学甲','同学乙','同学丙'];
 const a=rosterProgress(people,{absent:'同学乙，同学乙',used:['同学甲','同学甲','已删除']});
 const b=rosterProgress(people,{absent:'同学丙',used:['同学乙']});
 assert.equal(a.absent,'同学乙');
 assert.deepEqual([...a.used],['同学甲']);
 assert.equal(b.absent,'同学丙');
 assert.deepEqual([...b.used],['同学乙']);
});

function classroom(){
 const c={id:'a',label:'一班',people:['同学·01','同学·02','同学·03']};
 const other={id:'b',label:'二班',people:c.people.slice()};
 const S={classes:[c,other],lastClass:'a',numberRange:{first:1,last:40,absent:'9'},
  roll:{classId:'a',type:'names',single:false,names:c.people.join('\n'),used:['同学·02'],absent:'',round:5}};
 const status={current:true,writable:true,notices:[],saves:[]};
 const api=vm.runInNewContext([normalizers,source('draw'),`({numberClass,addNumberClass,setClassAttendance,presentNames,rollStatus,
  choose:n=>{pair=n;pairCounted=true},selection:()=>[pair,pairCounted]})`].join('\n'),{
  act:{},S,screen:'silkSetup',uid:()=> 'new',pictureStore:{isCurrent:()=>status.current},sourceData:null,portableClasses:true,
  save(force){assert.equal(force,true);status.saves.push(JSON.stringify(S));return status.writable},
  say(text){status.notices.push(text);return true},idxList:n=>Array.from({length:n},(_,i)=>i)
 });
 return {...api,S,status,c,other};
}

test('A numbered class has a fresh identity and independent attendance, including a single remaining pupil',()=>{
 const a=classroom(),range={first:8,last:11,absent:'９至１１'},original=JSON.stringify(a.S);
 assert.throws(()=>a.numberClass(range,' 一班 '),/同名/);
 assert.throws(()=>a.numberClass(range,'通用学号 ８–１１'),/通用学号/);
 assert.throws(()=>a.numberClass({...range,absent:'8–11'},'三班'),/至少/);
 const roster=a.numberClass(range,' 三班 ');assert.equal(roster.label,'三班');
 assert.equal(JSON.stringify(a.S),original);
 const added=a.addNumberClass(roster);assert.equal(added.id,'new');assert.equal(a.S.lastClass,added.id);
 assert.deepEqual([...added.people],['8 号','9 号','10 号','11 号']);assert.deepEqual([...a.presentNames(added)],['8 号']);
 assert.equal(a.S.numberRange.absent,'9');assert.equal(a.S.roll.round,5);assert.equal(a.S.roll.classId,'a');
});

test('Absence changes remove invalid pairs but preserve rounds, original draw size, and the other class',()=>{
 const a=classroom(),[one,two,three]=a.c.people;
 a.choose([one,two]);assert.equal(a.setClassAttendance(a.other,new Set([two])),'');
 assert.deepEqual([...a.selection()],[[one,two],true]);assert.equal(a.S.roll.absent,'');
 assert.equal(a.setClassAttendance(a.c,new Set([two,three])),'');
 assert.equal(a.S.roll.single,true);assert.deepEqual([...a.selection()],[null,false]);
 assert.deepEqual([...a.rollStatus(a.S.roll).list],[one]);assert.deepEqual([...a.S.roll.used],[two]);
 a.choose([one]);assert.equal(a.setClassAttendance(a.c,new Set()),'');
 assert.equal(a.S.roll.single,false);assert.equal(a.S.roll.round,5);assert.deepEqual([...a.selection()],[null,false]);
 assert.equal(a.other.progress.absent,two);assert.equal(a.rollStatus(a.S.roll).played,1);
 a.S.roll.single=true;assert.equal(a.setClassAttendance(a.c,new Set([one,two])),'');
 assert.equal(a.setClassAttendance(a.c,new Set()),'');assert.equal(a.S.roll.single,true);
});

test('A stale window, invalid attendance or rejected save cannot publish a new class or lose a selected pupil',()=>{
 const a=classroom(),original=JSON.stringify(a.S),roster=a.numberClass({first:2,last:4,absent:''},'三班');
 a.choose(a.c.people.slice(0,2));a.status.current=false;
 assert.equal(a.addNumberClass(roster),undefined);assert.match(a.setClassAttendance(a.c,new Set()),/变化/);
 a.status.current=true;assert.match(a.setClassAttendance(a.c,new Set(a.c.people)),/至少/);
 assert.match(a.setClassAttendance(a.c,new Set(['已转班'])),/变化/);assert.equal(a.status.saves.length,0);
 a.status.writable=false;
 for(const c of [a.c,a.other]){
  assert.match(a.setClassAttendance(c,new Set([c.people[0]])),/未保存/);
  assert.equal(JSON.stringify(a.S),original);assert.equal(a.status.saves.at(-1),original);
 }
 assert.equal(a.addNumberClass(roster),undefined);assert.equal(JSON.stringify(a.S),original);
 assert.equal(a.status.saves.at(-1),original);assert.deepEqual([...a.selection()],[a.c.people.slice(0,2),true]);
});
