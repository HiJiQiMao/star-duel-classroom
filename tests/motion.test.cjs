'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=path.join(__dirname,'../src');
const script=fs.readFileSync(path.join(src,'fx.js'),'utf8');
function profile(effects,motion){
 const S={rules:{effects},motion};
 const body={classList:{toggle:(name,value)=>{body[name]=value}}};
 const env={document:{body},S,$:()=>({getContext:()=>({})})};
 const api=vm.runInNewContext(script+'\nsyncMotion();({lowFX,syncMotion})',env);
 return {...api,S,body};
}
function check(p,mode){
 assert.equal(p.S.motion,mode);
 assert.equal(p.lowFX(),mode==='lite');
 assert.equal(p.body.lite,mode==='lite');
 assert.equal(p.S.rules.effects,mode==='full');
}
test('Fresh, legacy enabled and formerly automatic profiles use full animation',()=>{
 for(const effects of [undefined,true])check(profile(effects),'full');
 for(const effects of [true,false])check(profile(effects,'auto'),'full');
});
test('Legacy and explicitly saved lightweight choices survive restart',()=>{
 check(profile(false),'lite');check(profile(true,'lite'),'lite');check(profile(false,'full'),'full');
});
test('Settings update rendering and course imports preserve the local choice',()=>{
 const p=profile(true);
 for(const mode of ['lite','full']){
  p.syncMotion(mode);check(p,mode);
  assert.deepEqual(p.S.rules,{effects:mode==='full'});
  p.S.rules={effects:mode!=='full'};p.syncMotion();check(p,mode);
  check(profile(p.S.rules.effects,p.S.motion),mode);
 }
});
test('Game scripts and styles never read the OS animation preference',()=>{
 for(const file of fs.readdirSync(src).filter(name=>/\.(css|js)$/.test(name)&&!name.endsWith('.min.js'))){
  assert.doesNotMatch(fs.readFileSync(path.join(src,file),'utf8'),/prefers-reduced-motion/i,file);
 }
});
test('Both settings dialogs share exactly two motion choices, with no extra shortcuts',()=>{
 const read=name=>fs.readFileSync(path.join(src,name+'.js'),'utf8');
 assert.match(read('lobby'),/\[\['full','完整'\],\['lite','轻量'\]\]/);
 assert.match(read('pairs'),/motionRow\(row\)/);
 for(const file of ['cover','theatre','fx'])assert.doesNotMatch(read(file),/motionShortcut|enableMotion|restoreMotion/);
});
