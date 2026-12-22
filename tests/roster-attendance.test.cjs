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
