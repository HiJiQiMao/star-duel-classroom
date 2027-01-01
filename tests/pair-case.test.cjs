'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const helpers=read('app').split('\n').filter(l=>/^const (idxList|clean|norm)=/.test(l)).join('\n');
const {pairPool,pairIssue,drawPairs}=vm.runInNewContext(
 [helpers,read('rich'),read('decks'),read('pairs'),'({pairPool,pairIssue,drawPairs})'].join('\n'),
 {act:{},S:{unitChanges:{},rules:{}},isBuilt:()=>false,shuffle:items=>items.slice()}
);

test('Pair hands retain distinct letters, element case and script positions on both columns',()=>{
 const rows=[['US','CO'],['us','Co'],['2²','A'],['22','a'],['H₂','x²'],['H2','x2']];
 for(const list of [rows,rows.map(([a,b])=>[b,a])]){
  const bank={list},before=JSON.stringify(list);
  assert.equal(pairPool(bank).length,list.length);
  for(const hand of drawPairs(bank,list.length,4)){
   const pairs=new Map(hand.map(q=>[q.prompt,q.answer]));
   assert.equal(pairs.size,list.length);
   for(const [prompt,answer] of list)assert.equal(pairs.get(prompt),answer);
  }
  assert.equal(JSON.stringify(list),before);
 }
});

test('Pair pool still groups equivalent width variants and repeated answers',()=>{
 const bank={list:[['CO','gas'],['ＣＯ','other'],['Co','metal'],['钴','ｍｅｔａｌ']]};
 assert.equal(pairPool(bank).length,2);
 assert.equal(pairPool(bank)[1].length,2);
 assert.match(pairIssue({list:[['甲','CO'],['乙','ＣＯ']]}),/答案只有 1 种/);
});
