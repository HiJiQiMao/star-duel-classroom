'use strict';
// Optional migration check for a developer who has the 5934766 standalone
// wardrobe. No classroom profile or real backup is used. The old game writes
// a synthetic private file, which is then opened by the new game's real UI.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [previous,game='dist/index.html',channels='chrome']=process.argv.slice(2);
if(!previous)throw Error('node tools/silk-legacy.cjs <original star-silk HTML> [new HTML] [chrome,msedge,firefox,webkit]');
const targets=[...new Set(channels.split(','))];
const errors=[];
async function visit(engine,file,run){
 const browser=await launch(engine);
 try{
  const page=await launch.page(browser,{offline:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:1280,height:720}});
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',q=>{if(/^https?:/i.test(q.url()))errors.push(q.url().slice(0,120))});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
  await page.goto(pathToFileURL(path.resolve(file)).href,{timeout:60000});
  return await run(page);
 }finally{await browser.close()}
}
async function download(page,action){
 const [file]=await Promise.all([page.waitForEvent('download'),action()]);
 const raw=fs.readFileSync(await file.path(),'utf8');
 await file.delete();
 return JSON.parse(raw.replace(/^\uFEFF/,''));
}
async function collect(page){
 await page.locator('#rack').waitFor();
 const original=await page.evaluate(()=>{
  const room=studentRoom(numberRoom),record=pupilOf(room,'n2');
  const player={student:{room,key:'n2',no:2},turnRewards:0},round={roster:[player],chapter:0};
  // Obtain only cards offered to unlocked roles by the original reward pool.
  for(let step=0;step<400;step++){
   let card;
   for(const person of ownedCharacters(record)){
    player.model=starter(person);
    const skirt=catalog('skirt',player.model).find(v=>v.id&&ownsItem(record,'skirt',v.id,person));
    if(skirt)player.model=fitLook(player.model,'skirt',skirt.id);
    card=newCards(player,round)[0];if(card)break;
   }
   if(!card)break;
   grantItem(record,card.k,card.it.id,player.model.person);player.turnRewards++;
  }
  record.correct=itemCount(record);record.attempts=record.correct+7;record.awards=record.correct;record.pinned={};
  for(const id of ownedCharacters(record)){
   let look=starter(id);
   const slots=['suit','head','wings','pet','gems','cape'];if(!male(id))slots.push('dye');
   for(const k of slots){
    const item=catalog(k,look).filter(t=>t.id&&t.id!==look[k]&&ownsItem(record,k,t.id,id)).at(-1);
    if(item)look=fitLook(look,k,item.id);
   }
   record.savedLooks[id]=ownedModel(record,look);record.pinned[id]=starter(id);
  }
  record.look=record.savedLooks[59];room.data.pupils.n2=normaliseInventory(copy(record));
  const first=pupilOf(room,'n1');grantItem(first,'head',1,0);
  putStudentLook(first,fitLook(starter(0),'head',1));first.correct=first.attempts=first.awards=1;
  // Simulate an even older record. A photo must not unlock character 59.
  const earlier=pupilOf(room,'n3');earlier.attempts=6;earlier.correct=2;
  earlier.look={...starter(30),pet:1};earlier.savedLooks[1]=starter(1);earlier.album=[starter(59)];delete earlier.owned;
  return {roles:ownedCharacters(record).length,items:itemCount(record)};
 });
 assert.deepEqual(original,{roles:60,items:183});
 const data=await download(page,()=>page.evaluate(()=>downloadPupilRoom(studentRoom(numberRoom),null,4)));
 assert.equal(data.format,'star-silk-students-2');assert.equal(data.roster.length,4);
 return data;
}
async function restore(page,data){
 const click=id=>page.locator(`button[data-do="${id}"]:visible`).first().tap();
 await click('enterGame');await click('silkSetup');await click('silkArchive');
 await page.locator('#silkPrivateFile').setInputFiles({name:'模拟班旧版备份.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await click('yes');await page.locator('#modal[open]').waitFor({state:'hidden'});
 await page.reload({timeout:60000});await click('enterGame');await click('silkSetup');
 await click('silkArchive');await click('silkBackup');
 const current=await download(page,()=>click('yes'));
 assert.equal(current.format,'star-duel-silk-1');
 assert.deepEqual(current.roster.map(r=>r.name),data.roster.map(r=>r.name));
 const old=data.roster[1].record,now=current.roster[1].record;
 assert.equal(now.hits,old.correct);assert.equal(now.attempts,old.attempts);assert.equal(now.last,old.look.person);
 const codes=old.owned.filter(t=>t!=='school:1'&&!t.startsWith('person:'));
 assert.deepEqual([...now.items].sort(),codes.sort());assert.equal(now.items.length,183);
 assert.equal(new Set(now.inherited).size,60);
 for(const [target,source] of [['looks','savedLooks'],['pinned','pinned']]){
  assert.equal(Object.keys(old[source]).length,60);assert.equal(Object.keys(now[target]).length,60);
  for(const [id,look] of Object.entries(old[source])){
   // The classroom supplies the background for the entire stage.
   const {bg,...outfit}=look;
   assert.deepEqual(now[target][id],outfit,`${target} of character ${id}`);
  }
 }
 const first=current.roster[0].record,earlier=current.roster[2].record;
 assert.deepEqual(first.items,['head:1']);assert.equal(first.hits,1);
 assert.deepEqual(earlier.items,['pet:1']);assert.equal(earlier.hits,2);
 assert.ok(earlier.inherited.includes(1)&&!earlier.inherited.includes(59));
 assert.equal(current.roster[3].record,undefined);
}
async function run(){
 const data=await visit(targets[0],previous,collect);assert.deepEqual(errors,[]);
 for(const engine of targets){
  await visit(engine,game,page=>restore(page,data));assert.deepEqual(errors,[]);
  console.log('OK',engine,'183 items, 60 characters, 60 current and 60 pinned outfits, old record and empty seat');
 }
}
run().catch(e=>{console.error(e.stack.slice(0,740));process.exitCode=1});
