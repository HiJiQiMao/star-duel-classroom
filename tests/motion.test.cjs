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
test('Leaving during the countdown keeps the input locked and resumes the same beat on return',()=>{
 let time=0,visibility,next;
 const g={state:'count',start:0,last:-1},beats=[];
 const env={g,act:{},performance:{now:()=>time},introLength:2550,beatLength:710,
  introBeat:(_,n)=>beats.push(n),window:{addEventListener:idle},
  document:{hidden:false,addEventListener:(event,fn)=>{if(event==='visibilitychange')visibility=fn}},
  setTimeout:(fn,delay)=>{next={fn,delay};return 1},clearTimeout:()=>{next=null}};
 vm.runInNewContext(readSource('battle')+'\ngame=g;tick()',env);
 assert.equal(next.delay,710);assert.deepEqual(beats,[3]);
 time=260;env.document.hidden=true;visibility();
 assert.equal(next,null);
 time+=12000;env.act.startNow();assert.equal(g.state,'count');
 env.document.hidden=false;visibility();
 assert.equal(next.delay,450);assert.deepEqual(beats,[3]);
 time+=450;next.fn();assert.equal(g.elapsed,710);assert.deepEqual(beats,[3,2]);
});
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
 vm.runInNewContext(readSource('teams')+'\n'+readSource('battle')+'\ngame=g;populateQuestion(g.sides[0]);',env);
 const serial=board.innerHTML.match(/serial=(\d+:\d+)/)[1];
 env.act.readPassage(serial,button);assert.equal(button.textContent,'收起');
 p.log.push({right:false});g.rushPending=0;
 env.act.readPassage(serial,button);assert.equal(button.textContent,'展开答题');
 env.act.readPassage(serial,button);assert.equal(button.textContent,'收起');
 p.stamp++;
 env.act.readPassage(serial,button);assert.equal(button.textContent,'收起');
 assert.equal(p.log.length,1);assert.equal(g.state,'play');
});
test('Long choices keep their fitted font sizes when a chaos skill shuffles the expanded panel',()=>{
 const nodes=['18px','13px','16px'].map(fontSize=>({style:{fontSize}}));
 const board={querySelectorAll:()=>nodes,classList:{add:idle,contains:()=>false,toggle:idle}};
 const toggle=vm.runInNewContext(readSource('typography')+'\ntoggleReading',{});
 toggle(board,true);assert.ok(nodes.every(el=>!el.style.fontSize));
 [nodes[1],nodes[2]]=[nodes[2],nodes[1]];
 toggle(board,false);
 assert.deepEqual(nodes.map(el=>el.style.fontSize),['18px','16px','13px']);
});
test('Ring stage pauses CSS animations cleanly and survives undo without Web Animations',()=>{
 const classes=new Set(),sparks=[];
 const spark={remove:()=>{sparks.length=0}};
 const root={classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)}};
 const el={getContext:()=>({})}; // No getAnimations on this older WebView.
 const env={document:{addEventListener:idle},window:{},act:{},
  $:()=>el,$$:sel=>sel.includes('.sparkRoute')?sparks:[el],actors:{design:()=>({k:{name:'招式'}})},
  lowFX:()=>false,createUltimateMoves:()=>({start:idle}),esc:String,portrait:h=>h.name,spellOf:h=>h,
  performance:{now:()=>200},requestAnimationFrame:()=>1,cancelAnimationFrame:idle,clearTimeout:idle,
  S:{rules:{stageStyle:'ring',pace:1}},game:{},cinema:{sound:idle},highlights:{clash:idle}};
 const {theatre,ringStage}=vm.runInNewContext(readSource('ring')+'\n'+readSource('theatre')+'\n({theatre,ringStage})',env);
 ringStage.enter=s=>{s.root=root;s.units.forEach((a,i)=>{a.index=i;a.n=0})};
 theatre.mount([{name:'左'},{name:'右'}]);
 theatre.strikeAt(1,true,100);
 theatre.strikeAt(0,true,110);
 sparks.push(spark);
 theatre.freeze(true);assert.ok(classes.has('stagePaused'));
 assert.match(fs.readFileSync(path.join(src,'ring.css'),'utf8'),/\.stagePaused \.ashCloud i[^{}]*\{animation-play-state:paused/);
 theatre.freeze(false);assert.ok(!classes.has('stagePaused'));
 theatre.freeze(true);theatre.rewind();theatre.freeze(false);assert.equal(sparks.length,0);
});
test('Expedition undo restores only normal counters and resets the returning hero',()=>{
 const picks=[],env={act:{},theatre:{restoreAttacks:(side,count)=>picks[side]=count},getScores:idle};
 const undo=vm.runInNewContext(readSource('boss')+'\nbossQuestion=bossPause=()=>{};undoBoss',env);
 const g={boss:{max:100,left:40,roll:{}},sides:[{log:[{},{damage:10},{},{},{}]}],
  moves:[true,false,true,undefined,false].map(counter=>({counter,used:[],last:-1}))};
 // Undo an enraged counter, a skip, a normal counter and a successful hit.
 for(const expected of [2,2,1,1]){
  undo(g);assert.deepEqual(picks,[0,expected]);
 }
 assert.equal(g.boss.left,50);
});
test('Undo and replay keep each fighter on the same skill in full and lightweight modes',()=>{
 for(const lite of [false,true]){
  const tags=[0,1].map(()=>({style:{}})),canvas={getContext:()=>({})};
  const timers=new Map();
  let now=100,id=0;
  const env={act:{},window:{addEventListener:idle},document:{addEventListener:idle},
   performance:{now:()=>now},requestAnimationFrame:()=>1,cancelAnimationFrame:idle,
   setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id},clearTimeout:i=>timers.delete(i),
   $:sel=>sel.startsWith('#shout')?tags[Number(sel.slice(-1))]:canvas,$$:()=>[],
   actors:{design:()=>({k:{},id:26})},S:{rules:{stageStyle:'ring',pace:1}},
   lowFX:()=>lite,usesSeats:()=>false,createUltimateMoves:()=>({start:idle}),
   cinema:{sound:idle},specialAudio:idle,highlights:{clash:idle}};
  const skills=fs.readFileSync(path.join(src,'skills.json'),'utf8');
  const {ringStage,theatre,undoAnswer,recordAnswer}=vm.runInNewContext(
   readSource('choreography').replace('@SKILLS@',skills)+'\n'+readSource('ring')+'\n'+readSource('theatre')+
   '\n'+readSource('battle')+'\n({ringStage,theatre,undoAnswer,recordAnswer})',env);
  ringStage.enter=s=>{
   s.root={classList:{add:idle,remove:idle}};
   s.units.forEach(a=>Object.assign(a,{n:0,attacks:0,handDrawn:a.hero.id}));
  };
  ringStage.leave=idle;
  theatre.mount([{id:'nova26'},{id:'nova26'}]);
  const sides=[0,1].map(i=>({i,log:[],hits:0,score:0,chain:0,best:0}));
  const hit=i=>{
   const p=sides[i],ult=(p.hits+1)%3===0;
   recordAnswer(p,{right:true,gain:ult?20:10});theatre.strikeAt(i,ult,now);
   assert.equal(tags[i].style.opacity,'1');
   return tags[i].textContent;
  };
  const undo=i=>{theatre.freeze(true);theatre.rewind();undoAnswer(sides[i]);theatre.freeze(false)};
  const names=JSON.parse(skills).nova26.skills.map(s=>s.name);
  assert.equal(hit(1),names[0]);
  for(const slot of [0,1,4,2,3,4,0]){
   assert.equal(hit(0),names[slot]);const score=sides[0].score;
   undo(0);assert.equal(timers.size,0);assert.equal(tags[0].style.opacity,'');
   assert.equal(hit(0),names[slot]);assert.equal(sides[0].score,score);
  }
  recordAnswer(sides[0],{right:false,gain:0});undo(0);
  assert.equal(hit(0),names[1]);assert.equal(hit(1),names[1]);
  now+=150;theatre.freeze(true);assert.equal(timers.size,0);
  now+=1000;theatre.freeze(false);assert.equal(timers.size,2);
  for(const t of [...timers.values()]){assert.equal(t.delay,(lite?760:1160)-150);t.fn()}
  assert.equal(timers.size,0);assert.ok(tags.every(t=>t.style.opacity===''));
  hit(0);theatre.clear();assert.equal(timers.size,0);
 }
});
