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
const readSource=name=>fs.readFileSync(path.join(src,name+'.js'),'utf8');
const idle=()=>{};
test('Expanded reading still toggles after a rush miss without accepting stale board controls',()=>{
 const p={i:0,stamp:3,log:[],questions:[{prompt:'文'.repeat(180),options:['甲','乙']}]};
 const g={state:'play',mode:'rush',sides:[p]};
 const board={classList:{contains:()=>false,remove:idle,toggle(name){
  if(name==='readingOpen')return board.open=!board.open;
 }},querySelector:()=>null,querySelectorAll:()=>[]};
 const button={isConnected:true,closest:()=>board,insertAdjacentHTML:idle,setAttribute:idle};
 const env={g,act:{},document:{addEventListener:idle},window:{addEventListener:idle},modal:{open:false},
  mode:'rush',S:{rules:{},teams:[{members:[{}]}]},$:()=>board,compound:()=>false,typeset:String,esc:String,
  matchLabel:()=>'',btn:(_,label,cls,v)=>'serial='+v,idxList:()=>[0],pictureSlot:()=>'',toggleReading:idle};
 vm.runInNewContext(readSource('battle')+'\ngame=g;populateQuestion(g.sides[0]);',env);
 const serial=board.innerHTML.match(/serial=(\d+:\d+)/)[1];
 env.act.readPassage(serial,button);assert.equal(button.textContent,'收起');
 p.log.push({right:false});g.rushPending=0;
 env.act.readPassage(serial,button);assert.equal(button.textContent,'展开答题');
 env.act.readPassage(serial,button);assert.equal(button.textContent,'收起');
 p.stamp++;
 env.act.readPassage(serial,button);assert.equal(button.textContent,'收起');
 assert.equal(p.log.length,1);assert.equal(g.state,'play');
});
test('Linked specials use both portraits, pause on the active frame and disappear on undo',()=>{
 const classes=new Set(),bands=[];
 const banner={classList:{add:idle},set textContent(v){bands.length=0},appendChild:b=>bands.push(b),remove:()=>{bands.length=0}};
 const root={querySelector:()=>banner,classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)}};
 const el={getContext:()=>({})}; // No getAnimations on this older WebView.
 const env={document:{addEventListener:idle,createElement:()=>({style:{setProperty:idle}})},window:{},act:{},
  $:()=>el,$$:sel=>sel.includes('.ringCutin')?[banner]:[el],actors:{design:()=>({k:{name:'招式'}})},
  lowFX:()=>false,createUltimateMoves:()=>({start:idle}),esc:String,portrait:h=>h.name,spellOf:h=>h,
  performance:{now:()=>200},requestAnimationFrame:()=>1,cancelAnimationFrame:idle,clearTimeout:idle,
  S:{rules:{stageStyle:'ring',pace:1}},game:{},cinema:{sound:idle},highlights:{clash:idle}};
 const {theatre,ringStage}=vm.runInNewContext(readSource('ring')+'\n'+readSource('theatre')+'\n({theatre,ringStage})',env);
 ringStage.enter=s=>{s.root=root;s.units.forEach((a,i)=>{a.index=i;a.n=0})};
 theatre.mount([{name:'左'},{name:'右'}]);
 theatre.strikeAt(1,true,100);assert.equal(bands.length,1);assert.match(bands[0].innerHTML,/右/);
 theatre.strikeAt(0,true,110);assert.equal(bands.length,2);
 assert.match(bands[0].innerHTML,/左/);assert.match(bands[1].innerHTML,/右/);
 theatre.freeze(true);assert.ok(classes.has('stagePaused'));
 assert.match(fs.readFileSync(path.join(src,'ring.css'),'utf8'),/\.stagePaused \.ringCutin\.on[^{}]*\{animation-play-state:paused/);
 theatre.freeze(false);assert.ok(!classes.has('stagePaused'));
 theatre.freeze(true);theatre.rewind();theatre.freeze(false);assert.equal(bands.length,0);
});
