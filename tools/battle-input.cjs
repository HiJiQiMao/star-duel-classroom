// Check the finished game with two fingers and mixed questions. Run this in
// addition to battle-health.cjs for the minimum/maximum classroom bank sizes.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [file='index.html',out='dist/battle-input',engine='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local',url=pathToFileURL(path.resolve(file)).href;
const rows=[
 ['单选','二','一','三','四','看数字。'],
 ['判断','对','','','','偶数。','判断题'],
 ['数字','-3.50','','','','等值小数。','数字填空'],
 ['多选','2、5','4','6','','选质数。','多选题'],
 ['排序','春、夏、秋、冬','风','','','四季。','排序题'],
 ['拼写','apple','x','','','注意两个 p。','单词拼写'],
 ['整图','C','','','','2 + 2 = 4','整题截图','题图.png'],
 ['配图','4','5','6','7','看图选数。','','题图.png'],
 ['失误甲','是','否','','','重来一次。'],
 ['失误乙','是','否','','','重来一次。'],
];
const tiny=[['单选左','二','一','三','四',''],['单选右','二','一','三','四','']];
const mixed=rows.flatMap(r=>['甲','乙'].map(k=>[r[0]+k,...r.slice(1)]));
const profile=(list,goal=8,subjects)=>({teams:[{name:'红队',hero:'nova00',members:[]},{name:'蓝队',hero:'nova03',members:[]}],
 current:'test',decks:[{name:'图文练习',tag:'课堂',id:'test',list,subjects}],rules:{goal,timer:90,pace:.75},sound:false,music:false,history:[]});
async function run(){
 const browser=await launch(engine),p=await launch.page(browser,{hasTouch:true,offline:true,viewport:{width:1280,height:720}});
 const errors=[],cdp=browser.browserType().name()==='chromium'?await p.context().newCDPSession(p):null;
 p.setDefaultTimeout(14000);fs.mkdirSync(out,{recursive:true});
 p.on('pageerror',e=>errors.push(e.message.slice(0,230)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,230))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,100))});
 const snap=id=>p.screenshot({path:path.join(out,id+'.jpg'),quality:93});
 const action=(name,v)=>p.locator(`[data-do="${name}"]${v==null?'':`[data-v="${v}"]`}:visible`).first().tap();
 const lane=i=>p.locator('#board'+i);
 const wait=()=>Promise.all([0,1].map(i=>lane(i).locator('.ans:enabled,.mixKey:enabled').first().waitFor()));
 const hp=()=>p.locator('.duelist [role=meter]').evaluateAll(els=>els.map(e=>Number(e.getAttribute('aria-valuenow'))));
 async function begin(data,mode='classic'){
  await p.evaluate(([key,data])=>{
   const c=document.createElement('canvas');c.width=460;c.height=160;const pen=c.getContext('2d');
   pen.fillStyle='#fff';pen.fillRect(0,0,460,160);pen.fillStyle='#1e376f';pen.font='bold 34px sans-serif';
   pen.fillText('2 + 2 = ?',144,54);pen.fillText('A.1    B.3    C.4    D.8',50,124);
   data.decks[0].images={'题图.png':c.toDataURL()};localStorage.setItem(key,JSON.stringify(data));
  },[key,data]);
  await p.reload();await action('enterGame');await action('mode',mode);
  await action('lock',0);await action('lock',1);await action('startNow');await wait();
 }
 async function result(){
  await p.locator('.lifeResult').waitFor();
  const history=await p.evaluate(k=>JSON.parse(localStorage[k]).history,key);
  assert.equal(history.length,1);const [r]=history;assert.equal(r.finish,'hp');
  for(const [i,s] of r.sides.entries())assert.equal(s.log.reduce((a,q)=>a+(q.damage||0),0),r.objective.max-r.objective.left[1-i]);
  return r;
 }
 async function touch(nodes){
  if(!cdp){for(const el of nodes)if(await el.isEnabled())await el.tap();return}
  const touchPoints=await Promise.all(nodes.map(async(el,i)=>{
   const b=await el.boundingBox();assert.ok(b);return {id:i+1,x:b.x+b.width/2,y:b.y+b.height/2};
  }));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 async function prepare(i){
  const b=lane(i),label=await b.locator('.questionText').innerText(),name=label.slice(0,2);
  const choice=text=>b.locator('.ans').filter({hasText:text}).first();
  if(name==='单选')return choice('二');
  if(name==='判断')return choice('对');
  if(name==='失误')return choice('否');
  if(name==='整图')return choice('C');
  if(name==='配图')return choice('4');
  if(name==='数字'){
   for(const v of '-3.5')await b.locator(`.mixKey[data-v^="${i}:${v}:"]`).tap();
  }else{
   const correct={多选:'52',排序:'春夏秋冬',拼写:'apple'}[name];assert.ok(correct,label);
   for(const value of correct)await b.locator('.mixChoice:not(.marked) span').filter({hasText:new RegExp('^'+value+'$')}).first().tap();
  }
  return b.locator('.mixOK');
 }
 try{
  await p.goto(url);
  await begin(profile(mixed,10,mixed.map(r=>r[0].slice(0,2))));
  assert.deepEqual(await hp(),[130,130]);let zoomed=0;
  for(let n=0;n<10;n++){
   await wait();
   const labels=await p.locator('.board .questionText').allInnerTexts();
   assert.equal(labels[0].slice(0,2),labels[1].slice(0,2));
   if(await lane(0).locator('.problemArt').count()){
    await lane(0).locator('.problemArt img').evaluate(img=>img.decode());
    await lane(0).locator('.problemArt').tap();await p.locator('.largeArt').waitFor();
    const clock=await p.locator('#clock').innerText();await p.waitForTimeout(1130);
    assert.equal(await p.locator('#clock').innerText(),clock);await action('resume');zoomed++;
   }
   const left=await prepare(0),right=await prepare(1);
   if(labels[0].startsWith('拼写'))await snap('spelling');
   await touch([left,right]);
  }
  const whole=await result();assert.equal(zoomed,2);assert.equal(whole.reason,'双方完成');
  for(const s of whole.sides){
   assert.equal(s.log.length,10);assert.equal(s.hits,8);assert.equal(s.score,100);
   let streak=0,hits=0;
   for(const q of s.log){
    if(q.prompt.startsWith('失误')){assert.equal(q.damage,0);streak=0;continue}
    assert.ok(q.right);hits++;streak++;assert.equal(q.damage,hits%3===0?20:streak>1?15:10);
   }
  }
  assert.equal(whole.objective.left[0],whole.objective.left[1]);
  console.log('PASS',engine,cdp?'simultaneous touches':'sequential touch','mixed answers, repeated letters, 2 image pauses, equal HP');
  await begin(profile(tiny,5000));assert.deepEqual(await hp(),[10,10]);
  await touch([await prepare(0),await prepare(1)]);
  const ko=await result();assert.equal(ko.reason,'血量清零');assert.equal(ko.goal,1);
  assert.deepEqual(ko.objective.left.slice().sort((a,b)=>a-b),[0,10]);
  assert.equal(ko.sides.filter(s=>s.inactive).length,1);assert.equal(ko.sides.flatMap(s=>s.log).length,1);
  assert.equal(await p.locator('[data-do=drawPenalty]').count(),0);
  await begin(profile(tiny,1),'rush');await touch([await prepare(1),await prepare(0)]);
  const rush=await result();assert.equal(rush.reason,'血量清零');assert.equal(rush.sides.filter(s=>s.inactive).length,1);
  assert.equal(rush.sides.flatMap(s=>s.log).filter(q=>q.missed).length,1);
  assert.equal(await p.locator('[data-do=drawPenalty]').count(),0);
  console.log('PASS capped bank, one-hit KO, single report, no penalty for a player with no attempt');
  const bank=Array.from({length:10000},(_,i)=>['单选'+i,'二','一','三','四','']);
  await begin(profile(bank,5000));assert.deepEqual(await hp(),[66660,66660]);
  assert.equal(await p.locator('.board .track i').count(),6);
  await touch([await prepare(0),await prepare(1)]);assert.deepEqual(await hp(),[66650,66650]);
  await action('pause');await action('undo',1);assert.deepEqual(await hp(),[66660,66650]);
  await action('resume');await wait();
  for(const [width,height] of [[1920,1080],[1280,720],[800,450],[390,844],[320,568]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(220);
   const broken=await p.evaluate(()=>{
    const vs=[...document.querySelectorAll('.duelist .points strong')];
    const clock=document.querySelector('.centerMeter').getBoundingClientRect();
    return vs.length!==2||vs.some((v,i)=>{const r=v.getBoundingClientRect();return !r.width||r.left<0||r.right>innerWidth||v.scrollWidth>v.clientWidth+1||(i?r.left<clock.right:r.right>clock.left)});
   });
   await snap('large-'+width);assert.equal(broken,false,'five-digit HP '+width);
  }
  await action('pause');await action('end');await action('yes');const large=await result();
  assert.equal(large.goal,5000);assert.deepEqual(large.objective.left,[66660,66650]);
  assert.deepEqual(errors,[]);console.log('PASS 10000 questions, five-digit HP, compact progress, undo and 5 viewports, no script errors or external requests');
 }catch(e){await snap('failed').catch(()=>{});console.error(errors.slice(0,4));throw e}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1});
