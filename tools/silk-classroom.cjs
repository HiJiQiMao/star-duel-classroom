// A new, isolated offline browser profile is created for every exercise. The
// names and marks below are generated fixtures. No classroom files are read.
'use strict';
const launchBrowser=require('./silk-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const [source='dist/index.html',output='dist/silk-classroom',channel='chrome',groups='large,rotate,full,stale,delayed,collect,uniform,numbered']=process.argv.slice(2);
fs.mkdirSync(output,{recursive:true});
const url=pathToFileURL(path.resolve(source)).href,profile='starDuel.constellation.v1.local',book=profile+'.silk.class.unit';
const results=[],faults=[];
const button=(p,action,v)=>p.locator(`[data-do="${action}"]${v===undefined?'':`[data-v="${v}"]`}`).first();
const tap=(p,action,v)=>button(p,action,v).tap();
const log=(test,data)=>{results.push({test,...data});console.log(test,JSON.stringify(data))};
const snap=(p,name)=>p.screenshot({path:path.join(output,name+'.jpg'),quality:85});
const until=(p,selector)=>p.locator(selector).first().waitFor();
const read=(p,key)=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
async function open(b,kind){
 const ctx=await launchBrowser.context(b,{offline:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:1280,height:720}});
 const p=await ctx.newPage();p.setDefaultTimeout(20000);
 p.on('pageerror',e=>faults.push(e.message));
 p.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,200))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))faults.push('network '+r.url().slice(0,100))});
 await p.addInitScript(({profile,book,kind})=>{
  if(!location.href.startsWith('file:')||localStorage.getItem(profile))return;
  const n=kind==='large'?200:kind==='rotate'?24:6,people=Array.from({length:n},(_,i)=>'同学·'+String(i+1).padStart(3,'0'));
  const list=Array.from({length:50},(_,i)=>[`${i+1} ＋ 10 = ?`,String(i+11),String(i+5),String(i+10),String(i+12),'十位加一']);
  const data={teams:[{name:'甲',members:[],hero:'nova00'},{name:'乙',members:[],hero:'nova03'}],
   decks:[{id:'a',name:'整数相加',list,tag:'数学'}],current:'a',classes:[{id:'unit',label:'示例班',people,progress:{absent:people[n-1]}}],lastClass:'unit',
   history:[],music:false,sound:false,silkRules:{kind:kind==='rotate'?'trio':'duel',goal:1,timer:0,reward:'auto',order:true}};
  if(kind==='uniform'){
   const student={items:['shirt:1'],last:0,hits:1,attempts:1,rounds:1};
   localStorage.setItem(book,JSON.stringify({version:1,people:[[people[0],student]]}));
  }
  if(kind==='collect'){
   data.silkRules.reward='everyone';
   const ids=(n,start=1)=>Array.from({length:n},(_,i)=>i+start);
   const parts={wings:[...ids(12),...ids(6,20)],pet:[...ids(11),...ids(6,20)],posthead:ids(8),postcape:ids(6),postgems:[1,2,3,4,6,7],suit:[2001]};
   const items=Object.entries(parts).flatMap(([slot,list])=>list.map(id=>slot+':'+id));
   const row={items,looks:{30:{person:30,suit:2000}},last:30,hits:56,attempts:57,rounds:12,wish:'flight'};
   localStorage.setItem(book,JSON.stringify({version:1,people:[[people[0],row]]}));
  }
  localStorage.setItem(profile,JSON.stringify(data));
  if(kind!=='large')return;
  // A dense pre-optimisation document with every look and pin present.
  const inherited=Array.from({length:60},(_,i)=>i),items=['head:1','posthead:1','pet:1','wings:1','wings:20','pet:23'];
  const outfits=inherited.map(person=>({person,suit:person<30?person:2000+2*(person-30),skirt:0,cape:0,head:1,gems:0,wings:20,pet:23,dye:0,hair:0,face:0,school:0,shirt:0,bottom:0,stock:0,shoes:0,footwear:0}));
  const looks={...outfits},pinned={...outfits.map(l=>({...l,wings:1,pet:1}))};
  const roster=people.map((name,i)=>[name,{items,inherited,looks,pinned,priorSets:2,last:i%60,wish:'flight',hits:300-i,attempts:354,rounds:71}]);
  const full=JSON.stringify({version:1,people:roster});
  try{localStorage.setItem(book,full)}catch(err){
   if(err.name!=='QuotaExceededError')throw err;
   // Windows WebKit's quota may reject the old full representation before
   // this test even starts. Feed those same 24,000 looks through the file UI.
   window.largeBackup={length:full.length,file:{format:'star-duel-silk-1',label:'大班',
    roster:roster.map(([name,record],i)=>({name,record,away:i===199}))}};
  }
 },{profile,book,kind});
 await p.goto(url);await tap(p,'enterGame');return p;
}
async function opening(p){await tap(p,'silkSetup');await until(p,'.silkSetup')}
async function seats(p,n){
 await tap(p,'silkChoose');for(let i=0;i<n;i++)await tap(p,'silkPickName',i);
 await tap(p,'silkConfirm');await until(p,'.silkSeat .silkID');
}
async function answer(p,n){
 const q=p.locator('#silkLane'+n),value=parseInt(await q.locator('h2').textContent())+10;
 await q.locator('.silkOption span').filter({hasText:new RegExp('^'+value+'$')}).tap();
 assert.equal(await q.locator('.silkRight').count(),1);
}
async function markOne(p,n){
 await tap(p,'silkStart');await until(p,'.silkLane[data-phase=answer]');await answer(p,n);
 await tap(p,'silkPause');await tap(p,'silkEnd');await until(p,'.silkResult');
 return p.locator('.silkRecap [role=status]').innerText();
}
async function large(p){
 const backup=await p.evaluate(()=>window.largeBackup);
 let key=book;
 if(backup){
  await opening(p);await tap(p,'silkArchive');
  await p.setInputFiles('#silkPrivateFile',{name:'大班.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup.file))});
  await tap(p,'yes');await p.locator('.silkMaterials').filter({hasText:'大班'}).waitFor();
  const s=await read(p,profile);assert.equal(s.classes.length,2);assert.equal(s.classes[1].people.length,200);
  key=profile+'.silk.class.'+encodeURIComponent(s.lastClass);assert.notEqual(key,book);
  await tap(p,'silkHall');
 }
 const length=()=>p.evaluate(k=>localStorage.getItem(k).length,key),before=backup?.length||await length();assert.ok(before>3600000);
 const time=await p.evaluate(()=>{
  const times=[];
  for(const action of ['silkSetup','silkDraw','silkDraw','silkDraw','silkDraw','silkDraw','silkDraw','silkArchive']){
   const button=document.querySelector('[data-do='+action+']'),t=performance.now();button.click();times.push(+(performance.now()-t).toFixed(1));
  }
  return times;
 });
 assert.equal(await p.locator('.silkTopTable tbody tr').count(),200);
 await until(p,'#silk-rank-2[data-ready]');await snap(p,'200-students');
 await tap(p,'silkBoard','style');assert.equal(await p.locator('.silkTopTable tbody tr').count(),200);
 await p.locator('#modal .dialogTop [data-do=close]').tap();await tap(p,'silkGuest');await seats(p,2);
 const status=await markOne(p,1);assert.match(status,/已记录/);
 const after=await length();assert.ok(after<before*.55,after+' of '+before);
 await p.reload();await tap(p,'enterGame');await opening(p);await seats(p,2);
 await tap(p,'silkMirror',1);await until(p,'#silk-mirror[data-person="1"]');
 assert.equal(await p.locator('[data-do=silkRole]').count(),60);
 await tap(p,'silkRole',59);await until(p,'#silk-mirror[data-person="59"]');
 await tap(p,'silkTab','pet');assert.equal(await button(p,'silkItem','pet:23').getAttribute('aria-pressed'),'true');
 await tap(p,'silkRestorePin');assert.equal(await button(p,'silkItem','pet:1').getAttribute('aria-pressed'),'true');
 await tap(p,'silkUndoLook');assert.equal(await button(p,'silkItem','pet:23').getAttribute('aria-pressed'),'true');
 await tap(p,'silkCloseMirror');await tap(p,'silkArchive');
 const downloads=p.waitForEvent('download');await tap(p,'silkBackup');await tap(p,'yes');const d=await downloads;
 const exported=JSON.parse(fs.readFileSync(await d.path(),'utf8'));await d.delete();
 assert.equal(exported.roster.length,200);assert.equal(exported.roster[199].away,true);
 for(const [i,student] of exported.roster.entries()){
  const r=student.record;assert.equal(r.hits,300-i+(i===1?1:0));assert.equal(r.attempts,354+(i===1?1:0));
  assert.equal(Object.keys(r.looks).length,60);assert.equal(Object.keys(r.pinned).length,60);
  for(let j=0;j<60;j++){
   assert.equal(r.pinned[j].person,j);assert.equal(r.pinned[j].pet,1);assert.equal(r.pinned[j].wings,1);
   if(i===1&&j===1)continue;
   assert.equal(r.looks[j].person,j);assert.equal(r.looks[j].wings,20);assert.equal(r.looks[j].pet,23);
  }
 }
 log('200 students, 12,000 outfits plus 12,000 pins checked on disk after re-opening',{source:backup?'private backup':'stored profile',before,after,firstMs:time[0],repeatDrawMs:time.slice(1,-1),boardMs:time.at(-1)});
}
async function rotate(p){
 await seats(p,3);
 const selected=()=>p.locator('.silkSeat .silkStudent').evaluateAll(nodes=>nodes.map(n=>n.title));
 const champion='同学·002',seen=new Set();let last;
 for(let round=1;round<=13;round++){
  const names=await selected();assert.equal(names.length,3);assert.equal(names[1],champion);
  assert.ok(!names.includes('同学·024'));assert.equal(new Set(names).size,3);
  if(last)assert.equal(names.filter(name=>last.includes(name)).length,1);
  for(const n of names){if(n===champion)continue;if(round<=11)assert.ok(!seen.has(n),n);seen.add(n)}
  assert.match(await markOne(p,1),/已记录/);
  const stored=await read(p,book);assert.equal(stored.people.length,1);
  const [[name,r]]=stored.people;assert.equal(name,champion);assert.equal(r.hits,round);assert.equal(r.attempts,round);assert.equal(r.rounds,round);
  const data=await read(p,profile);assert.equal(data.history.length,round);assert.equal(data.history[0].sides[1].name,name);
  if(round===11)await snap(p,'defend');if(round<13)await tap(p,'silkDefend');last=names;
 }
 assert.equal(seen.size,22);await tap(p,'silkNext');const draw=await selected();
 assert.ok(draw.every(name=>name!=='同学·024'&&!last.includes(name)));
 await markOne(p,0);await tap(p,'silkAgain');await until(p,'.silkLane[data-phase=answer]');await answer(p,2);
 await tap(p,'silkPause');await tap(p,'silkEnd');await until(p,'.silkResult');
 const again=await read(p,profile);assert.deepEqual(again.history[0].sides.map(s=>s.name),draw);
 assert.equal(again.history[0].sides[2].score,10);assert.equal(again.history.length,15);
 log('Champion holds the middle seat for 13 matches. Next and replay preserve identity',{challengers:seen.size,seats:draw,rounds:again.history.length});
}
async function full(p){
 await seats(p,2);
 // Deterministically target either write. The browser and both original
 // storage areas are untouched outside this one disposable page.
 await p.evaluate(key=>{
  const save=Storage.prototype.setItem;
  window.failSilkWrite=key;
  Storage.prototype.setItem=function(k,v){if(k===window.failSilkWrite)throw new DOMException('test full','QuotaExceededError');return save.call(this,k,v)};
 },book);
 const noBook=await markOne(p,0);assert.match(noBook,/未保存/);assert.equal(await read(p,book),null);assert.deepEqual((await read(p,profile)).history,[]);
 await snap(p,'full');const csv=p.waitForEvent('download');await tap(p,'silkCSV');const file=await csv;
 const text=fs.readFileSync(await file.path(),'utf8');assert.match(text,/同学·001/);assert.match(text,/整数相加/);await file.delete();
 await p.evaluate(()=>{window.failSilkWrite=null});await tap(p,'silkSetup');assert.match(await markOne(p,1),/已记录/);
 assert.equal((await read(p,book)).people[0][0],'同学·002');assert.equal((await read(p,profile)).history.length,1);
 await p.evaluate(key=>{window.failSilkWrite=key},profile);await tap(p,'silkSetup');
 const noProfile=await markOne(p,0);assert.match(noProfile,/衣橱已保存，战报未写入/);
 assert.equal((await read(p,book)).people.length,2);assert.equal((await read(p,profile)).history.length,1);
 log('Quota fallback, CSV rescue, recovery and partial save',{noBook,noProfile,rows:text.split('\n').length});
}
async function delayed(p){
 await seats(p,2);await tap(p,'silkStart');await until(p,'.silkLane[data-phase=answer]');await answer(p,0);
 await tap(p,'silkPause');
 // A same-document storage write leaves the initial profile in memory and
 // sends no storage event. This reproduces a write ahead of notification.
 await p.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.classes=[];localStorage.setItem(k,JSON.stringify(s))},profile);
 await tap(p,'silkEnd');await until(p,'.silkResult');
 assert.match(await p.locator('.silkRecap [role=status]').innerText(),/已变化.*未保存/);
 assert.equal(await read(p,book),null);assert.deepEqual((await read(p,profile)).classes,[]);
 log('No orphaned awards after a roster change without a storage event',{});
}
async function numbered(p){
 const roster=[{name:'新同学',id:'007',record:{correct:3,attempts:5,owned:['pet:3']}},
  {name:'请假',id:'07',away:true},{name:'同名',id:'13'},{name:'同名',id:'19'},{name:'20 号',id:'20'}];
 async function restore(){
  await tap(p,'silkArchive');await p.setInputFiles('#silkPrivateFile',{name:'旧班级.json',mimeType:'application/json',
   buffer:Buffer.from(JSON.stringify({format:'star-silk-students-2',label:'旧名单',roster}))});
  const toggle=p.locator('#silkLegacyNumbers');await toggle.waitFor();assert.equal(await toggle.isChecked(),false);
  await toggle.check();await tap(p,'yes');
 }
 await restore();await until(p,'.silkMaterials button:has-text("旧名单")');
 const loaded=await read(p,profile),active=loaded.classes.find(c=>c.id===loaded.lastClass);
 assert.equal(loaded.classes.length,2);assert.equal(active.progress.absent,'请假·07');
 assert.deepEqual(active.people,['新同学·007','请假·07','同名·13','同名·19','20 号']);
 const oldBook=await read(p,profile+'.silk.class.'+encodeURIComponent(active.id));
 assert.equal(oldBook.people[0][0],active.people[0]);assert.deepEqual(oldBook.people[0][1].items,['pet:3']);
 await tap(p,'silkChoose');await p.fill('#silkFind','００７');await p.press('#silkFind','Enter');
 assert.match(await p.locator('.silkOrder').innerText(),/新同学·007/);await tap(p,'close');
 roster[0].id='1234567890123456';await restore();await until(p,'#toast.show');
 assert.equal((await read(p,profile)).classes.length,2);await p.uncheck('#silkLegacyNumbers');await tap(p,'yes');
 const retry=await read(p,profile);assert.equal(retry.classes.length,3);
 assert.equal(retry.classes.at(-1).people[0],'新同学');assert.equal(retry.classes.at(-1).people[2],'同名·13');
 log('Optional legacy student numbers preserve attendance, leading zeros and records. Overlong number can be retried without overwriting',{classes:3});
}
async function uniform(p){
 await seats(p,2);await tap(p,'silkMirror',0);await tap(p,'silkTab','shirt');
 await tap(p,'silkItem','shirt:1');await tap(p,'silkItem','shirt:0');await tap(p,'silkPin');
 assert.equal(await button(p,'silkRestorePin').count(),0);
 await tap(p,'silkResetLook');assert.equal(await button(p,'silkRestorePin').count(),1);
 await tap(p,'silkSaveLook');
 const current=async()=>(await read(p,book)).people[0][1];
 const before=await current();assert.equal(before.pinned[0].school,1);assert.equal(before.looks[0].school??0,0);
 await p.reload();await tap(p,'enterGame');await opening(p);await seats(p,2);await tap(p,'silkMirror',0);
 await tap(p,'silkRestorePin');await until(p,'#silk-mirror[aria-label*="月白衬衣"][aria-label*="樱花百褶"]');
 assert.equal(await button(p,'silkRestorePin').count(),0);await snap(p,'uniform');await tap(p,'silkSaveLook');
 const restored=await current();assert.equal(restored.looks[0].school,1);assert.deepEqual(restored.pinned,before.pinned);
 await tap(p,'silkMirror',0);await tap(p,'silkResetLook');await tap(p,'silkPin');
 await tap(p,'silkTab','shirt');await tap(p,'silkItem','shirt:0');await tap(p,'silkRestorePin');
 await until(p,'#silk-mirror[data-ready="1"]:not([aria-label*="月白衬衣"])');await tap(p,'silkSaveLook');
 const reset=await current();assert.equal(reset.looks[0].school??0,0);assert.equal(reset.pinned[0].school??0,0);
 assert.equal(reset.hits,1);assert.deepEqual(reset.items,['shirt:1']);assert.equal((await read(p,book)).people.length,1);
 log('Pin, reset, reload and restore distinguish the plain school uniform from the first dress in both directions',{items:reset.items.length});
}
async function collect(p){
 const before=await read(p,book);assert.equal(before.people[0][1].items.length,56);
 await seats(p,2);await until(p,'#silk-seat-0[data-person="30"]');await tap(p,'silkStart');
 await answer(p,0);assert.match(await p.locator('#silkLane0 .silkWinPiece').innerText(),/星邮小狐/);
 await tap(p,'silkPause');await tap(p,'silkEnd');await until(p,'#silk-fit-0[data-ready]');
 assert.deepEqual(await read(p,book),before);
 await p.locator('#silkFitting0 .silkPiece').first().tap();await tap(p,'silkDone',0);await until(p,'.silkResult');
 const rows=(await read(p,book)).people;assert.equal(rows.length,1);
 const result=rows[0][1];assert.equal(result.last,30);assert.equal(result.items.length,57);assert.ok(result.items.includes('pet:26'));
 assert.equal(result.items.includes('suit:2003'),false);
 assert.equal(result.hits,57);assert.equal(result.attempts,58);assert.equal(result.inherited.length,21);assert.equal(result.looks[30].suit,2000);
 assert.match(await p.locator('.silkStat small').first().innerText(),/新角色/);
 // The new fox completes this pupil's first collection. Only the next
 // correct answer may fill another role's closet, without changing roles.
 await tap(p,'silkAgain');await tap(p,'silkGo');await answer(p,0);
 assert.match(await p.locator('#silkLane0 .silkWinPiece').innerText(),/收集 · 望舒/);
 await tap(p,'silkPause');await tap(p,'silkEnd');await until(p,'#silk-fit-0[data-ready]');
 assert.deepEqual((await read(p,book)).people,rows);
 await tap(p,'silkDone',0);await until(p,'.silkResult');
 const second=(await read(p,book)).people;assert.equal(second.length,1);
 const final=second[0][1];assert.equal(final.last,30);assert.equal(final.items.length,58);
 assert.deepEqual(final.items.slice(-2),['pet:26','suit:2003']);
 assert.equal(final.hits,58);assert.equal(final.attempts,59);assert.deepEqual(final.inherited,result.inherited);
 await p.reload();await tap(p,'enterGame');await opening(p);await seats(p,2);
 await tap(p,'silkMirror',0);await tap(p,'silkRole',31);await tap(p,'silkTab','suit');await tap(p,'silkItem','suit:2003');await tap(p,'silkSaveLook');
 await until(p,'#silk-seat-0[data-person="31"]');assert.equal((await read(p,book)).people[0][1].looks[31].suit,2003);
 log('The last wearable fox unlocks a role, then the next answer awards a different role’s outfit without scoring twice',{before:56,after:58,roles:21});
}
async function stale(p){
 await seats(p,2);await tap(p,'silkStart');await until(p,'.silkLane[data-phase=answer]');await answer(p,0);
 const other=await p.context().newPage();await other.goto(url);
 await p.evaluate(key=>{window.sawProfile=false;window.addEventListener('storage',e=>{if(e.key===key)window.sawProfile=true})},profile);
 await other.evaluate(k=>{const data=JSON.parse(localStorage.getItem(k));data.classes[0].people[0]='已调班';localStorage.setItem(k,JSON.stringify(data))},profile);
 await p.waitForFunction(()=>window.sawProfile);await other.close();await p.bringToFront();
 if(!await button(p,'silkEnd').isVisible())await tap(p,'silkPause');
 await tap(p,'silkEnd');await until(p,'.silkResult');const detail=await p.locator('.silkRecap [role=status]').innerText();
 assert.match(detail,/已变化.*未保存/);assert.equal(await read(p,book),null);
 await tap(p,'silkSetup');await tap(p,'silkStart');assert.equal(await p.locator('.silkPlay').count(),0);
 await tap(p,'silkGuest');assert.match(await markOne(p,0),/临时席位/);
 const saved=await read(p,profile);assert.equal(saved.classes[0].people[0],'已调班');assert.equal(saved.history.length,0);assert.equal(await read(p,book),null);
 log('Changed roster in second window blocks stale writes and allows a temporary game',{detail});
}
(async()=>{
 const b=await launchBrowser(channel);
 try{
  for(const kind of groups.split(',')){
   const p=await open(b,kind);
   try{
    if(kind!=='large')await opening(p);
    await ({large,rotate,full,stale,delayed,collect,uniform,numbered})[kind](p);
   }catch(error){await snap(p,'failed-'+kind).catch(()=>{});throw error}
   finally{await p.context().close()}
  }
  assert.deepEqual(faults,[]);
 }finally{
  fs.writeFileSync(path.join(output,'classroom.json'),JSON.stringify({channel,results,faults},null,2));await b.close();
 }
})().catch(error=>{console.error(error);process.exitCode=1});
