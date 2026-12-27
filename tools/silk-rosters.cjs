// All rosters in this exercise are synthetic. Play the same number in two
// separately created classes, then reopen the document and check both books.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const launch=require('./silk-browser.cjs'),{pathToFileURL}=require('node:url');
const [source='dist/index.html',out='dist/rosters',channel='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local';
fs.mkdirSync(out,{recursive:true});
async function run(){
 const browser=await launch(channel),errors=[];
 const p=await launch.page(browser,{viewport:{width:1280,height:720},offline:true,hasTouch:true});
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url().slice(0,80))});
 const action=(id,v)=>p.locator(`[data-do="${id}"]`+(v==null?'':`[data-v="${v}"]`)).first();
 const tap=(id,v)=>action(id,v).tap(),close=()=>p.locator('#modal .dialogFoot [data-do=close]').first().tap();
 const shot=id=>p.screenshot({path:path.join(out,id+'.jpg'),quality:91});
 const read=(id=key)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),id);
 const locker=c=>read(key+'.silk.class.'+encodeURIComponent(c.id));
 const home=async()=>{await tap('enterGame');await tap('silkSetup');await p.locator('#silk-seat-0[data-ready]').waitFor()};
 const search=async v=>{await p.fill('#silkFind',v);await p.press('#silkFind','Enter')};
 const order=()=>p.locator('.silkOrder').innerText();
 async function fitDialog(view){
  const sizes=[[1920,1080],[1366,768],[1280,720],[1024,768],[1024,600],[960,540],[800,600],[844,390],[667,375],[1024,1366],[768,1024],[390,844],[375,667],[320,568]];
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height});
   const issues=await p.locator('#modal').evaluate(async d=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const issues=[],body=d.querySelector('.body');body.scrollTop=0;
    if(d.scrollWidth>d.clientWidth+2||body.scrollWidth>body.clientWidth+2)issues.push('horizontal overflow');
    for(const e of d.querySelectorAll('button:enabled,input,select')){
     if(!e.getClientRects().length)continue;
     const usable=()=>{const r=e.getBoundingClientRect();return r.width>=24&&r.height>=24&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
     if(usable())continue;
     e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
     if(!usable())issues.push(e.dataset.do||e.id);
    }
    return [...new Set(issues)];
   });
   if(issues.length)await shot(`${view}-${width}x${height}`);
   assert.deepEqual(issues,[],`${view} ${width} × ${height} ${issues}`);
  }
  await p.setViewportSize({width:1280,height:720});
 }
 try{
  await p.addInitScript(k=>{
   if(!location.href.startsWith('file:')||localStorage.getItem(k))return;
   const people=['同名·008','同名·18','顾同学·08','同学·090','陆同学·72'];
   localStorage.setItem(k,JSON.stringify({teams:[{name:'甲',hero:'nova00',members:[]},{name:'乙',hero:'nova03',members:[]}],
    sound:false,music:false,history:[],classes:[{id:'r',label:'名单班',people}],lastClass:'r',
    roll:{type:'names',classId:'r',classTitle:'名单班',names:people.join('\n'),round:3,used:[people[1]],absent:people[1],single:false},
    numberRange:{first:1,last:40,absent:'2'},current:'d',decks:[{id:'d',name:'口算',list:[['2+2','4','3','5','6'],['1+3','4','2','3','5']]}],
    silkRules:{kind:'solo',timer:0,goal:1,order:true}}));
  },key);
  await p.goto(pathToFileURL(path.resolve(source)).href);await home();
  const range=(await read()).numberRange;
  await tap('silkChoose');await search('8');assert.match(await order(),/待选择/);
  await search('８号');assert.match(await order(),/待选择/);
  await search('１８');assert.match(await order(),/待选择/);
  await search('7');assert.match(await order(),/待选择/);
  await search('90');assert.match(await order(),/同学·090/);await tap('silkClear');
  await search('００８');assert.match(await order(),/同名·008/);
  await tap('silkAttendance');await tap('silkAbsent',0);await close();assert.match(await order(),/同名·008/);
  await tap('silkAttendance');await tap('silkAbsent',0);await tap('silkAttendanceSave');
  assert.match(await order(),/待选择/);assert.equal(await p.locator('.silkPeople button:disabled').count(),2);
  const roll=(await read()).roll;assert.equal(roll.absent,'同名·008、同名·18');assert.equal(roll.round,3);assert.deepEqual(roll.used,['同名·18']);
  await close();console.log('Padded IDs, ambiguous numbers, no partial auto-pick and active class exclusions preserve PK draw history');
  async function create(label,absent,fromChooser){
   if(fromChooser){
    await tap('silkChoose');await p.selectOption('#silkClass',String((await read()).classes.length));await tap('silkRange');
   }else{await tap('silkClasses');await tap('classRange')}
   await p.fill('#expFirst','８');await p.fill('#expLast','１２');await p.fill('#expAbsent','8-12');
   assert.ok(await action('numberRangeSave').isDisabled());await p.fill('#expAbsent',absent);
   await p.fill('#expClassName','名单班');assert.ok(await action('numberRangeSave').isDisabled());
   await p.fill('#expClassName',label);assert.equal(await action('numberRangeSave').innerText(),'新建并选用');await shot('create');
   if(!fromChooser)await fitDialog('create');
   await tap('numberRangeSave');await p.locator('#modal[open]').waitFor({state:'hidden'});
   assert.ok((await action('silkClasses').innerText()).includes(label));
   const data=await read(),c=data.classes.at(-1);assert.equal(data.lastClass,c.id);assert.equal(c.label,label);
   assert.deepEqual(c.people,['8 号','9 号','10 号','11 号','12 号']);assert.deepEqual(data.numberRange,range);assert.deepEqual(data.roll,roll);
   assert.equal(await locker(c),null);return c;
  }
  async function play(c,correct){
   await tap('silkChoose');await search('08');assert.match(await order(),/8 号/);
   await tap('silkLaunchPicked');await tap('silkGo');await p.locator('.silkOption span').filter({hasText:correct?/^4$/:/^3$/}).first().tap();
   await p.locator('.silkResult').waitFor();const report=(await read()).history[0];
   assert.equal(report.sides[0].classId,c.id);assert.equal(report.sides[0].name,'8 号');
   const book=await locker(c);assert.equal(book.people[0][1].items.length,Number(correct));
   assert.equal(book.people[0][1].attempts,1);assert.equal(book.people[0][1].hits,Number(correct));
   await tap('silkSetup');return book;
  }
  const a=await create('五年级一班','9-10',false),book=await play(a,true);
  const b=await create('五年级二班','11',true);assert.notEqual(a.id,b.id);await play(b,false);
  await p.reload();await home();await tap('silkArchive');
  assert.deepEqual(await p.locator('.silkTopTable tr td:nth-child(3)').allInnerTexts(),['0']);
  await p.selectOption('#silkBoardClass','1');assert.deepEqual(await p.locator('.silkTopTable tr td:nth-child(3)').allInnerTexts(),['10']);
  await close();await tap('silkChoose');await p.selectOption('#silkClass','1');
  assert.equal(await p.locator('.silkPeople button:disabled').count(),2);await tap('silkPickName',0);await tap('silkAttendance');
  await shot('attendance');await tap('silkAllPresent');await tap('silkAbsent',3);await tap('silkAttendanceSave');
  assert.match(await order(),/8 号/);assert.equal(await p.locator('.silkPeople button:disabled').count(),1);
  assert.equal((await read()).classes[1].progress.absent,'11 号');assert.deepEqual(await locker(a),book);
  assert.deepEqual((await read()).numberRange,range);assert.deepEqual((await read()).roll,roll);
  await p.selectOption('#silkClass','3');await tap('silkPickName',7);await tap('silkRange');await close();assert.match(await order(),/8 号/);
  await tap('silkAttendance');await tap('silkAbsent',7);await fitDialog('attendance');await tap('silkAttendanceSave');
  assert.match(await order(),/待选择/);assert.equal((await read()).numberRange.absent,'2、8');
  assert.equal(await p.locator('.silkPeople button:disabled').count(),2);await search('8');assert.match(await order(),/待选择/);
  await tap('silkClear');await search('9');await fitDialog('number-picker');await tap('silkConfirm');
  await tap('silkChoose');await tap('silkAttendance');await tap('silkAbsent',7);await tap('silkAttendanceSave');
  assert.match(await order(),/9 号/);assert.deepEqual((await read()).numberRange,range);assert.deepEqual((await read()).roll,roll);
  console.log('Range and roster attendance, retained seats and 42 responsive dialog checks');
  await close();assert.match(await action('silkClasses').innerText(),/通用学号/);
  await tap('silkClasses');await tap('newClass');await p.fill('#pasteClass','春雨\n夏禾\n秋露');await tap('pasteClass');
  await p.fill('#className','新导入的班');await tap('saveClass');await close();await p.locator('#classChoice').waitFor();await close();
  assert.match(await action('silkClasses').innerText(),/新导入的班/);
  assert.equal(await p.locator('.silkRosterBar [data-do=silkGuest]').count(),0);
  await tap('silkChoose');assert.deepEqual(await p.locator('.silkPeople button').allInnerTexts(),['春雨','夏禾','秋露']);await close();
  await p.reload();await home();assert.match(await action('silkClasses').innerText(),/新导入的班/);
  await tap('silkHall');await tap('classroomList','hall');
  const options=await p.locator('#classChoice option').allInnerTexts();assert.equal(options.length,4);assert.match(options[1],/五年级一班/);assert.match(options[2],/五年级二班/);
  assert.match(options[3],/新导入的班/);console.log('Returning from the roster editor replaces the previous general number seats and persists the selected class');
  assert.deepEqual(errors,[]);console.log('Same number in two independent classes, no preloaded awards, two separate leaderboards, hero roster, reload, cancel and attendance pass');
 }catch(error){await shot('failure').catch(()=>{});console.error(errors);throw error}finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1});
