'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..','src',file),'utf8');
const heroes=JSON.parse(read('nova.json'));
const chronicle=vm.runInNewContext(read('chronicle.js')+'\nchronicle',{icon:id=>'fallback:'+id});

test('All thirty heroes have distinct dialogue, emblems and call signs',()=>{
 const cards=heroes.map(chronicle.get);
 assert.equal(cards.length,30);
 assert.equal(new Set(heroes.map(h=>h.alias)).size,30);
 for(const field of ['line','reply','shape','detail']){
  assert.ok(cards.every(x=>x[field]&&typeof x[field]==='string'));
  assert.equal(new Set(cards.map(x=>x[field])).size,30);
 }
 for(const [i,h] of heroes.entries()){
  const c=cards[i];assert.equal(c.i,i);assert.ok(h.alias);
  const svg=chronicle.emblem(h);
  assert.ok(svg.includes('viewBox="0 0 64 64"')&&svg.includes(c.shape)&&svg.includes(c.detail));
  assert.doesNotMatch(svg,/foreignObject|href=|<image|<script|<style/i);
 }
});
test('The album has fifteen symmetric chapters, each for two different heroes',()=>{
 const stories=new Map();
 for(const h of heroes){
  const a=chronicle.get(h),mate=heroes[a.partner],b=chronicle.get(mate);
  assert.notEqual(a.i,a.partner);assert.ok(chronicle.linked(h,mate));assert.ok(chronicle.linked(mate,h));
  assert.equal(heroes.filter(x=>chronicle.linked(h,x)).length,1);
  assert.ok(a.title.length>1&&a.story.length>30);
  assert.equal(b.title,a.title);assert.equal(b.story,a.story);
  stories.set(a.title,(stories.get(a.title)||0)+1);
 }
 assert.equal(stories.size,15);assert.ok([...stories.values()].every(n=>n===2));
});
test('Uploaded portraits cannot accidentally inherit a canonical character story',()=>{
 for(const h of [null,undefined,{id:'custom1',img:'local'},{id:'nova00',img:'custom'},{id:'nova98'},{id:'nova00extra'}]){
  assert.ok(!chronicle.get(h));assert.equal(chronicle.linked(heroes[3],h),false);
  assert.equal(chronicle.linked(h,heroes[3]),false);assert.equal(chronicle.emblem(h),'fallback:star');
 }
});
