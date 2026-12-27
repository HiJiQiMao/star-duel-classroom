'use strict';
// Exercise the real Windows source launcher in a fresh directory. Only the
// launcher and page are copied. No local classes or existing profiles are read.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises'),launch=require('./silk-browser.cjs');
const engine=process.argv[2]||'msedge',version=require('../package.json').version;
const root=path.resolve(__dirname,'..'),folder=path.join(root,'release',`星穹对决-星装觉醒-V${version}-源码版`);
const exe='启动星穹对决.exe',game='游戏文件';
const mock=(name,text)=>({name:name+'.csv',mimeType:'text/csv',buffer:Buffer.from('\ufeff'+text)});
const students=mock('随身测试班','学号,姓名\r\n01,同学甲\r\n02,同学甲\r\n03,同学乙');
const prompts=['太阳升起的方向','地图上左手的方向','地图上右手的方向','日落的方向'];
const questions=mock('随身方向题',['题目,正确答案,干扰项1,干扰项2,干扰项3,解析',
 ...prompts.map((q,i)=>q+','+(i%2?'西,东':'东,西')+',南,北,方向判断')].join('\r\n'));
async function run(){
 assert.equal(process.platform,'win32','Run npm run release:source on Windows first');
 assert.ok(fs.existsSync(path.join(folder,exe)),'Generate the source distribution first');
 const dist=path.join(root,'dist');fs.mkdirSync(dist,{recursive:true});
 const copy=fs.mkdtempSync(path.join(dist,'随身课堂-')),data=path.join(copy,game,'课堂数据');
 const read=name=>JSON.parse(fs.readFileSync(path.join(data,name),'utf8'));
 const bank='随身题库.json',roster='随身班级.json';
 let b,server,stopped,p,bookId,key;
 const errors=[];
 try{
  fs.mkdirSync(path.join(copy,game));
  for(const name of [exe,path.join(game,'index.html')])fs.copyFileSync(path.join(folder,name),path.join(copy,name),fs.constants.COPYFILE_EXCL);
  server=spawn(path.join(copy,exe),['--test-server'],{cwd:copy,windowsHide:true,stdio:['ignore','pipe','ignore']});
  stopped=once(server,'close');
  const url=await Promise.race([once(server.stdout,'data').then(([line])=>String(line).trim()),
   stopped.then(()=>{throw Error('The launcher stopped before printing the address')}),
   delay(15000,null,{ref:false}).then(()=>{throw Error('The launcher did not start')})]);
  const origin=new URL(url).origin;assert.equal(new URL(url).hostname,'127.0.0.1');
  b=await launch(engine);
  const tap=(action,v)=>p.locator(`button[data-do="${action}"]${v===undefined?'':`[data-v="${v}"]`}:visible`).first().tap();
  const book=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key+'.silk.class.'+encodeURIComponent(bookId));
  const profile=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const enter=async context=>{
   p=await context.newPage();p.setDefaultTimeout(15000);
   p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120))});
   p.on('response',r=>{if(!r.ok())errors.push('Server '+r.status()+' '+new URL(r.url()).pathname)});
   await p.goto(url,{timeout:60000});await tap('enterGame');await tap('silkSetup');
   await p.locator('.silkMaterials').waitFor();
   const id=await p.locator('body').getAttribute('data-classroom');assert.ok(id);
   key='starDuel.constellation.v1.source.'+id;
  };
  async function fresh(){
   const context=await launch.context(b,{hasTouch:true,viewport:{width:1280,height:720}});
   await context.route(/^https?:/,route=>{
    if(new URL(route.request().url()).origin===origin)return route.continue();
    errors.push('Unexpected external request');return route.abort();
   });
   await enter(context);return context;
  }
  async function written(name,check){
   for(let i=0;i<160;i++){
    if(fs.existsSync(path.join(data,name))&&check(read(name)))return read(name);
    await delay(50);
   }
   throw Error(name+' was not saved');
  }
  const first=await fresh();
  assert.equal(read(roster).classes.length,0);assert.equal(read(bank).decks.length,0);
  await tap('silkClasses');await p.setInputFiles('#classFile',students);await p.check('#allStudentNumbers');
  await tap('saveClass');await tap('classUse','silk');
  const names=['同学甲·01','同学甲·02','同学乙·03'];
  const people=await written(roster,d=>d.classes.length===1);
  assert.deepEqual(people.classes[0].people,names);bookId=people.lastClass;assert.equal(bookId,people.classes[0].id);
  await tap('silkBank');await tap('newDeck');await p.setInputFiles('#file',questions);
  await p.locator('#validation').filter({hasText:/4/}).waitFor();await p.fill('#deckName','随身方向题');await tap('saveDeck');
  const saved=await written(bank,d=>d.decks.length===1&&d.decks[0].id===d.current);
  assert.deepEqual(saved.decks[0].list.map(q=>q[0]),prompts);
  await tap('silkSettings');await p.fill('#silk-goal','1');await p.check('[data-silk-rule=order]');await tap('silkApply');
  await tap('silkChoose');await tap('silkPickName',0);await tap('silkPickName',1);await tap('silkLaunchPicked');
  for(const i of [0,1]){
   const lane=p.locator('#silkLane'+i);assert.equal(await lane.locator('h2').innerText(),prompts[i]);
   await lane.locator('.silkOption').filter({hasText:/东$/}).tap();
  }
  await p.locator('.silkResult').waitFor();const result=(await profile()).history[0];
  assert.equal(result.deckId,saved.current);assert.deepEqual(result.sides.map(s=>s.score),[10,0]);
  const personal=await book(),records=new Map(personal.people);
  assert.deepEqual(names.slice(0,2).map(n=>records.get(n).items.length),[1,0]);
  await p.close();await enter(first);assert.deepEqual(await book(),personal);
  assert.equal((await profile()).history[0].id,result.id);await first.close();
  const second=await fresh();
  const labels=await p.locator('.silkMaterials').innerText();assert.match(labels,/随身测试班/);assert.match(labels,/随身方向题/);
  await tap('silkChoose');assert.deepEqual(await p.locator('.silkPeople button').allInnerTexts(),names);
  assert.equal(await book(),null);assert.equal((await profile()).history.length,0);
  await p.keyboard.press('Escape');await tap('silkHall');await tap('mode','classic');
  await tap('lock',0);await tap('lock',1);await tap('startNow');
  await p.locator('#board0 .ans:enabled').first().waitFor();
  const text=await p.locator('#board0 .questionText').innerText();assert.ok(prompts.includes(text));
  const hit=prompts.indexOf(text)%2?/西$/:/东$/;
  const meter=p.locator('.forceTrack').nth(1),before=Number(await meter.getAttribute('aria-valuenow'));
  await p.locator('#board0 .ans').filter({hasText:hit}).tap();
  assert.equal(Number(await meter.getAttribute('aria-valuenow')),before-10);
  await second.close();assert.deepEqual(read(roster),people);assert.deepEqual(read(bank),saved);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,'source launcher, CSV roster and bank, new profiles, isolated outfits, live hero damage, no external requests');
 }finally{
  if(b)await b.close();
  if(server&&server.exitCode===null)server.kill();if(stopped)await stopped;
  // Only remove the specific files produced inside this new test directory.
  for(const name of [bank,bank+'.bak',roster])if(fs.existsSync(path.join(data,name)))fs.unlinkSync(path.join(data,name));
  for(const name of [exe,path.join(game,'index.html')])if(fs.existsSync(path.join(copy,name)))fs.unlinkSync(path.join(copy,name));
  for(const dir of [data,path.join(copy,game),copy])if(fs.existsSync(dir)&&!fs.readdirSync(dir).length)fs.rmdirSync(dir);
 }
}
run().catch(e=>{console.error(e.stack.slice(0,900).replace(/\?token=[^\s"']+/g,''));process.exitCode=1});
