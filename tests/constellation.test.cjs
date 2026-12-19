'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,'src',name),'utf8');
const roster=JSON.parse(read('nova.json')),books=JSON.parse(read('skills.json')),atlas=JSON.parse(read('rigs/atlas.json'));
const dance=vm.runInNewContext(read('choreography.js').replace('@SKILLS@',JSON.stringify(books))+'\ndance');
const body=(hero,index)=>({hero,d:{id:index},attacks:1});
test('The 30 distinct heroes own 150 named attacks with ordered effect cues',()=>{
 const ids=roster.map(h=>h.id),names=new Set();
 assert.equal(ids.length,30);assert.deepEqual(Object.keys(books).sort(),ids);assert.equal(dance.profiles.length,30);
 for(const [id,h] of roster.entries()){
  const book=books[h.id];assert.equal(book.skills.length,5);assert.equal(h.spell,book.skills[4].name);
  for(const [slot,sk] of book.skills.entries()){
   assert.ok(sk.name&&sk.fx&&sk.action&&sk.ms>0);names.add(sk.name);
   const m={ult:slot===4,skill:slot};dance.plan({demo:true},body(h,id),m);
   assert.equal(m.spec.name,sk.name);assert.equal(m.life,sk.ms);assert.ok(m.motion&&m.impact>m.release&&m.impact<1);
   let last=0;for(const [ms,cue] of sk.markers){assert.ok(cue&&ms>last&&ms<=sk.ms);last=ms}
  }
 }
 assert.equal(names.size,150);
});
test('Every non-ultimate attack has an effect path and all classroom casts keep the quiz clock',()=>{
 const effects=read('skill-effects.js');
 for(const [id,h] of roster.entries()){
  const a=body(h,id);
  for(let n=0;n<8;n++){
   a.attacks=n+1;const m={life:640,ult:false};dance.plan({demo:false},a,m);
   assert.equal(m.skill,n%4);assert.equal(m.life,640);assert.equal(m.impact,.49);
   assert.ok(effects.includes(`case '${m.motion}':`),m.motion);
  }
  const m={life:1270,ult:true};dance.plan({},a,m);assert.equal(m.impact,.647);assert.equal(m.life,1270);
 }
});
test('Every pairing shares one ultimate impact time on both sides',()=>{
 for(const [i,left] of roster.entries())for(const [j,right] of roster.entries()){
  const a={ult:true},b={ult:true};dance.plan({demo:true},body(left,i),a);dance.plan({demo:true},body(right,j),b);
  const ms=Math.max(a.life,b.life);dance.link(a,b,145);
  assert.ok(a.linked&&b.linked);assert.equal(a.life,ms);assert.equal(b.life,ms);
  assert.equal(a.at+a.life*a.impact,b.at+b.life*b.impact);
 }
});
test('Rig sheets and editable masters exist and cropped layers stay inside their own atlas',()=>{
 assert.deepEqual(Object.keys(atlas).sort(),roster.filter((_,i)=>i!==0&&i!==3).map(h=>h.id));
 assert.ok(fs.statSync(path.join(root,'src/ring/duel.png')).size>100000);
 for(const [id,rig] of Object.entries(atlas)){
  assert.ok(rig.parts.head&&rig.parts.body&&rig.parts.hand&&rig.arm.length===6&&rig.feet.length===10,id);
  assert.ok(fs.statSync(path.join(root,'tools/illustrations/sources',id+'.webp')).size>1000);
  const webp=fs.readFileSync(path.join(root,'src/rigs',id+'.webp'));
  assert.equal(webp.toString('ascii',8,16),'WEBPVP8X');
  const w=webp.readUIntLE(24,3)+1,h=webp.readUIntLE(27,3)+1;
  for(const v of Object.values(rig.parts)){
   const [x,y,width,height]=v;assert.ok(v.length===8&&v.every(Number.isFinite));
   assert.ok(x>=0&&y>=0&&width>0&&height>0&&x+width<=w&&y+height<=h,id);
  }
 }
});
test('Uploaded heroes retain their original kit and never borrow a built-in motion slot',()=>{
 const move={ult:true,life:1300};dance.plan({demo:true},{hero:{id:'custom111',img:'local'}},move);
 assert.deepEqual(move,{ult:true,life:1300});
});
test('Compact skill cards stay Chinese while English remains an announcer voice layer',()=>{
 const heroes=read('heroes.js'),theatre=read('theatre.js'),battle=read('battle.js'),ring=read('ring.js');
 assert.match(heroes,/const skillTitle=\(h,index=4\)=>/);
 assert.match(heroes,/const skillVoiceTitle=\(h,index=4\)=>/);
 assert.match(theatre,/localizedSkill\(h,j\)/);
 assert.match(battle,/skillVoiceTitle\(heroOf\(sideData\(p\.i\),p\.i\),4\)/);
 assert.match(ring,/skillVoiceTitle\(a\.hero,m\.skill\)/);
});
test('Retired whack-a-mole entry is absent from the playable source',()=>{
 const retired=new RegExp('\\u6253\\u5730\\u9F20|\\u661F\\u7A79\\u6253\\u5730\\u9F20','i');
 for(const folder of ['src','scripts','desktop','tests']){
  for(const name of fs.readdirSync(path.join(root,folder),{withFileTypes:true})){
   if(!name.isFile()||!/(?:\.js|\.css|\.cjs|\.html)$/i.test(name.name))continue;
   const text=fs.readFileSync(path.join(root,folder,name.name),'utf8');
   assert.doesNotMatch(text,retired,`${folder}/${name.name}`);
  }
 }
});
