// End-to-end classroom exercise. No game internals or test controls are
// exposed in the release. These fixtures use the existing local profile API.
'use strict';
const launchBrowser=require('./silk-browser.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const [source='dist/index.html',out='dist/silk-match',channel='chrome',groups='all']=process.argv.slice(2);
const touchMode=['webkit','firefox'].includes(channel)?'sequential taps':'simultaneous touches';
fs.mkdirSync(out,{recursive:true});
const url=pathToFileURL(path.resolve(source)).href,storage='starDuel.constellation.v1.local';
const errors=[],tests=[];
const log=(name,details='pass')=>{tests.push({name,details});console.log(name,details)};
const rows=[
 ['一加一等于几？','2','3','4','5','1 + 1 = 2'],
 ['四是偶数。','对','','','','能被 2 整除','判断题'],
 ['请填入负数 －3.5','-3.50','','','','负数的小数','数字填空'],
 ['选出两个质数','2、5','4','6','','质数只有两个正因数','多选题'],
 ['按季节先后排序','春、夏、秋、冬','风','','','四季','排序题'],
 ['拼出英语单词「苹果」','apple','x','','','apple','单词拼写'],
 ['看图，找出正确选项','C','','','','图中的 2 + 2 = 4','整题截图','题图.png'],
 ['看图计算 \\frac{4}{2} + 2','4','6','7','8','带图题','', '题图.png'],
];
const simple=Array.from({length:52},(_,i)=>[`${1+i} + 10 = ?`,String(11+i),String(22+i),String(12+i),String(14+i),'加 10 时十位加一']);
const roster={id:'silk',label:'模拟四年一班',people:['测试甲','测试乙','缺席','试卷暂存','观众甲','观众乙','观众丙'],progress:{absent:'缺席'}};
const profile=(list,rules={})=>({teams:[{name:'分组甲',hero:'nova00',members:[]},{name:'分组乙',hero:'nova03',members:[]}],
 current:'a',decks:[{id:'a',name:'课堂实测',list,tag:'数学'}],lastClass:roster.id,classes:[roster],history:[],sound:false,music:false,
 silkRules:{goal:5,timer:90,order:true,kind:'duel',reward:'auto',...rules}});
const button=(p,id,v)=>p.locator(`[data-do="${id}"]`+(v!==undefined?`[data-v="${v}"]`:''));
const tap=async(p,id,v)=>{
 await button(p,id,v).first().tap();
 if(['silkStart','silkAgain','silkLaunchPicked'].includes(id))await button(p,'silkGo').tap();
};
const board=(p,n)=>p.locator('#silkLane'+n);
const snapshot=async(p,tag,delay=160)=>{await p.waitForTimeout(delay);await p.screenshot({path:path.join(out,tag+'.jpg'),quality:89})};
const view=(p,id)=>p.locator(`body[data-view="silk${id}"]`).waitFor();
const result=p=>view(p,'Result');
const clock=p=>p.locator('#silkClock').innerText();
const choice=async(p,n,text)=>{
 const option=board(p,n).locator('.silkOption span').getByText(text,{exact:true});
 if(await option.count())return option.first().tap();
 return board(p,n).locator('.silkOption span').filter({hasText:new RegExp('^'+text+'$')}).first().tap();
};
const next=async (p,n,number)=>p.waitForFunction(({n,number})=>{
 const lane=document.getElementById('silkLane'+n);
 return lane?.dataset.phase==='answer'&&(lane.querySelector('.silkProgress')||document.querySelector('.silkShared .silkProgress')).textContent.includes(`第 ${number} /`);
},{n,number});
async function tapAll(p,selectors,stroke=false){
 const points=[];
 for(const id of selectors){
  const node=typeof id==='string'?p.locator(id):id;
  const box=await node.boundingBox();assert.ok(box);points.push({x:box.x+box.width/2,y:box.y+box.height/2,id:points.length+1,dy:stroke?box.height*.3:0});
 }
 // CDP is the path for real multi-finger touch input. Other engines can
 // run the same transitions using sequential touchscreen taps.
 if(p.context().browser().browserType().name()!=='chromium'){
  for(const {x,y,dy} of points){
   if(!stroke)await p.touchscreen.tap(x,y);
   else{await p.mouse.move(x,y-dy);await p.mouse.down();await p.mouse.move(x,y+dy,{steps:9});await p.mouse.up()}
  }
  return;
 }
 const client=await p.context().newCDPSession(p);
 for(let j=0;j<=(stroke?9:0);j++){
  const touchPoints=points.map(({x,y,id,dy})=>({x,y:y-dy+2*dy*j/9,id}));
  await client.send('Input.dispatchTouchEvent',{type:j?'touchMove':'touchStart',touchPoints});
 }
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await client.detach();
}
async function seeded(browser,data,{width=1280,height=720,motion='reduce'}={}){
 const context=await launchBrowser.context(browser,{viewport:{width,height},offline:true,hasTouch:true,reducedMotion:motion}),p=await context.newPage();
 p.setDefaultTimeout(16000);
 p.on('pageerror',e=>errors.push(e.stack.slice(0,480)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
 p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Network access '+req.url().slice(0,150))});
 await p.addInitScript(({storage,data})=>{
  if(!location.href.startsWith('file:')||localStorage.getItem(storage))return;
  if(data.decks[0].list.some(row=>row[7])){
   const figure=document.createElement('canvas');figure.width=560;figure.height=208;
   const ctx=figure.getContext('2d');ctx.fillStyle='#ffe2b8';ctx.fillRect(0,0,560,208);ctx.fillStyle='#42294c';ctx.textAlign='center';ctx.font='bold 57px sans-serif';ctx.fillText('2 + 2 = ?',280,80);ctx.font='bold 42px sans-serif';ctx.fillText('A.1    B.3    C.4    D.8',280,167);
   data.decks[0].images={'题图.png':figure.toDataURL('image/png')};
  }
  localStorage.setItem(storage,JSON.stringify(data));
 },{storage,data});
 await p.goto(url);await tap(p,'enterGame');await tap(p,'silkSetup');await view(p,'Setup');return p;
}
async function stored(p){return p.evaluate(key=>({profile:JSON.parse(localStorage[key]),book:JSON.parse(localStorage[key+'.silk.class.silk']||'null')}),storage)}
async function seat(p,n){
 await tap(p,'silkChoose');
 const list=[0,1,3,4].slice(0,n);for(const i of list)await tap(p,'silkPickName',i);
 await tap(p,'silkConfirm');await p.locator('#modal[open]').waitFor({state:'detached'});
}
async function taskMatrix(p){
 await seat(p,2);await tap(p,'silkStart');await next(p,1,1);
 await snapshot(p,'start');
 await p.keyboard.press('Escape');await p.waitForSelector('[data-do=silkResume]');const frozen=await clock(p);
 await p.waitForTimeout(1200);assert.equal(await clock(p),frozen);await p.keyboard.press('Space');
 await p.waitForSelector('#modal:not([open])',{state:'attached'});
 await tapAll(p,[0,1].map(i=>board(p,i).locator('.silkOption span').filter({hasText:/^2$/})));
 await p.waitForSelector('.silkFeedback');assert.equal(await p.locator('.silkRight').count(),2);
 await next(p,1,2);await choice(p,0,'对');await next(p,0,3);
 assert.equal(await board(p,1).locator('.silkProgress').innerText(),'第 2 / 8 题');await snapshot(p,'different-progress');
 await choice(p,1,'错');await snapshot(p,'wrong');
 const key=(n,name)=>board(p,n).locator(`[data-do=silkKey][data-v*=":${name}:"]`).tap();
 await key(0,'pen');assert.equal(await board(p,0).locator('.inkRow canvas').count(),1);await snapshot(p,'handwriting');await key(0,'pen');
 await next(p,1,3);await snapshot(p,'digits');
 for(const n of [0,1])for(const char of ['-','3','.','5','1','clear'])await key(n,char);
 await tapAll(p,['#silkLane0 .mixOK','#silkLane1 .mixOK']);await p.waitForSelector('.silkShowtime');await snapshot(p,'combo',350);
 await next(p,1,4);await snapshot(p,'multiple');
 const tiles=async(n,items)=>{
  for(const word of items){
   const labels=board(p,n).locator('.mixChoice:not(.marked) span');
   await labels.filter({hasText:new RegExp('^'+word+'$')}).first().tap();
  }
 };
 await tiles(0,['2','5']);await tiles(1,['5','2']);await tapAll(p,['#silkLane0 .mixOK','#silkLane1 .mixOK']);
 await next(p,1,5);await key(0,'ok');assert.ok(await board(p,0).locator('.sequenceInput').isVisible());
 await tiles(0,['秋']);await key(0,'undo');for(const n of [0,1])await tiles(n,['春','夏','秋','冬']);
 await snapshot(p,'sorting');await tapAll(p,['#silkLane0 .mixOK','#silkLane1 .mixOK']);
 await next(p,1,6);for(const n of [0,1])await tiles(n,['a','p','p','l','e']);await snapshot(p,'spelling');
 await tapAll(p,['#silkLane0 .mixOK','#silkLane1 .mixOK']);await next(p,0,7);assert.deepEqual(await board(p,0).locator('.silkOption').allTextContents(),['A','B','C','D']);await snapshot(p,'image');
 await p.locator('#silkLane1 .silkPicture').tap();const paused=await clock(p);await p.waitForTimeout(1340);
 assert.equal(await clock(p),paused);assert.ok(await p.locator('.silkReadTask img').evaluate(im=>im.naturalWidth===560));assert.equal(await p.locator('.silkReadTask p').count(),0);await snapshot(p,'zoom');
 await tap(p,'silkResume');await choice(p,0,'C');await choice(p,1,'C');await next(p,1,8);
 assert.equal(await p.locator('.mFrac').count(),2);await choice(p,0,'4');await choice(p,1,'4');
 await p.waitForSelector('.silkDIY');await snapshot(p,'diy');assert.equal(await p.locator('.silkFitting').count(),2);
 const share1=await p.locator('#silkFitting1 .silkPiece[aria-pressed=true]').count();
 await p.locator('#silkFitting0 .silkPiece[aria-pressed=true]').first().tap();assert.equal(await p.locator('#silkFitting1 .silkPiece[aria-pressed=true]').count(),share1);
 await tap(p,'silkDone',0);assert.equal(await p.locator('.silkReady').count(),1);await tap(p,'silkDone',1);await result(p);await snapshot(p,'result');
 const data=await stored(p),r=data.profile.history[0];assert.deepEqual(r.sides.map(s=>s.score),[80,70]);assert.equal(r.sides[0].best,8);
 assert.deepEqual(data.book.people.map(row=>row[1].items.length),[8,7]);assert.ok(data.profile.points.matches>=1);
 await tap(p,'silkReview');assert.equal(await p.locator('.reviewItem').count(),16);await tap(p,'wrongOnly');assert.equal(await p.locator('.reviewItem').count(),1);
 await p.locator('#modal .dialogTop [data-do=close]').tap();await tap(p,'silkTeach');await snapshot(p,'lecture');await p.locator('#modal .dialogTop [data-do=close]').tap();
 const csv=p.waitForEvent('download');await tap(p,'silkCSV');const file=await csv;
 const text=fs.readFileSync(await file.path(),'utf8');await file.delete();assert.ok(text.includes('测试甲'));assert.ok(text.includes('apple'));assert.ok(text.includes('四是偶数。'));
 await tap(p,'silkDefend');assert.equal(await p.locator('.silkSeat .silkPlaque b').first().textContent(),'1P测试甲');
 assert.ok(!(await p.locator('.silkStage').innerText()).includes('缺席'));
 log(`Independent progress, all 7 question formats, ${touchMode}, auto-reveal, picture pause, two-person DIY, review, CSV and champion rotation`);
}
async function race(p){
 await seat(p,2);await tap(p,'silkStart');await next(p,0,1);
 assert.equal(await p.locator('.silkQuestion').count(),1);assert.equal(await p.locator('.silkShared .silkQuestion').innerText(),rows[0][0]);
 assert.deepEqual(await board(p,0).locator('.silkOption span').allInnerTexts(),await board(p,1).locator('.silkOption span').allInnerTexts());
 await choice(p,0,'3');await p.waitForSelector('#silkLane0[data-phase=waiting]');
 assert.ok(!/正确答案|1 \+ 1/.test(await board(p,0).innerText()));assert.equal(await button(p,'silkDiscuss').count(),0);await snapshot(p,'rush-wait');
 await choice(p,1,'2');await snapshot(p,'rebound');
 await tap(p,'silkDiscuss');assert.match(await p.locator('.silkReadTask').innerText(),/1 \+ 1 = 2/);
 const paused=await clock(p);await p.waitForTimeout(1300);assert.equal(await clock(p),paused);
 await tap(p,'silkResume');await next(p,1,2);await snapshot(p,'rush');
 // Two fingers hit the correct choice in the same browser frame. Exactly
 // one score is awarded and the loser gets no fabricated attempt.
 await tapAll(p,[0,1].map(n=>board(p,n).locator('.silkOption span').filter({hasText:/^对$/})));
 await p.waitForSelector('#silkLane0[data-phase=feedback]');assert.equal(await p.locator('.silkRight').count(),1);
 await next(p,0,3);for(const i of [0,1]){
  await board(p,i).locator('[data-do=silkKey][data-v*=":9:"]').tap();await board(p,i).locator('.mixOK').tap();
 }
 await result(p);const data=await stored(p),r=data.profile.history[0];
 assert.equal(r.sides.reduce((a,s)=>a+s.score,0),20);assert.equal(r.sides.filter(x=>x.log[1].missed).length,1);
 assert.equal(data.book.people.reduce((a,[,s])=>a+s.attempts,0),5);
 assert.equal(r.sides.filter(x=>x.log[2].chosen==='9').length,2);
 log(`Rush first correct, ${touchMode}, two incorrect and only five attempts recorded`);
}
async function four(p){
 await seat(p,4);await snapshot(p,'four-seats');await tap(p,'silkStart');await next(p,0,1);
 const lanes=[0,1,2,3];await snapshot(p,'four-projection');
 assert.equal(new Set(await p.locator('.silkQuestion h2').allInnerTexts()).size,4);
 const choices=async()=>Promise.all(lanes.map(async n=>{
  const prompt=await board(p,n).locator('.silkQuestion h2').innerText();
  const hit=parseInt(prompt)+10;return board(p,n).locator('.silkOption span').filter({hasText:new RegExp('^'+hit+'$')});
 }));
 for(let i=0;i<3;i++){
  await next(p,3,i+1);await tapAll(p,await choices());assert.equal(await p.locator('.silkRight').count(),4);
 }
 assert.equal(await p.locator('.silkShowtime').count(),4);await snapshot(p,'four-walk');
 assert.equal(await p.locator('.silkFlourish').count(),0);
 const anims=await p.locator('.silkPage').evaluate(el=>el.getAnimations({subtree:true}).map(a=>a.animationName));
 assert.equal(anims.includes('silkWalk'),false);
 await p.waitForSelector('.silkDIY');assert.equal(await p.locator('.silkFitting').count(),4);await snapshot(p,'four-fittings');
 await tapAll(p,lanes.map(n=>`#silkFitting${n} .silkPiece:first-child`));
 assert.equal(await p.locator('.silkPiece[aria-pressed=false]').count(),4);
 await tapAll(p,lanes.map(n=>`#silkFitting${n} [data-do=silkDone]`));await result(p);await snapshot(p,'four-result');await p.waitForTimeout(500);
 assert.equal(await p.locator('.silkWinner').count(),4);const data=await stored(p);
 assert.equal(data.book.people.length,4);assert.ok(data.book.people.every(([,r])=>r.hits===3&&r.items.length===3));
 await tap(p,'silkArchive');await p.waitForSelector('#silk-rank-2[data-ready]');await snapshot(p,'four-ranks');
 assert.deepEqual(await p.locator('.silkTopTable tbody tr td:first-child').allInnerTexts(),['1','1','1','1']);
 await p.locator('#modal .dialogTop [data-do=close]').tap();await tap(p,'silkNext');await view(p,'Setup');
 const line=await p.locator('.silkCast').innerText();assert.ok(line.includes('观众乙')&&line.includes('观众丙')&&!line.includes('缺席'));
 log(`Four players, ${touchMode}, independent dress confirmations, reduced motion, tied ranks and priority for unplayed classmates`);
}
async function timeouts(p){
 await seat(p,2);await tap(p,'silkStart');await next(p,0,1);
 await choice(p,0,'11');await next(p,0,2);await choice(p,0,'12');
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.waitForSelector('[data-do=silkResume]');
 const left=await clock(p);await p.waitForTimeout(2100);assert.equal(await clock(p),left);await tap(p,'silkResume');
 await p.waitForSelector('.silkDIY');assert.equal(await p.locator('.silkFitting').count(),1);
 await snapshot(p,'single-winner');await tap(p,'silkPause');assert.ok(await button(p,'silkResume').isVisible());
 const diy=await clock(p);await p.waitForTimeout(1100);assert.equal(await clock(p),diy);
 await tap(p,'silkResume');await p.waitForSelector('.silkResult',{timeout:12500});
 const data=await stored(p);assert.equal(data.book.people.length,1);assert.equal(data.book.people[0][1].items.length,2);
 assert.equal(data.profile.history[0].reason,'时间到');assert.equal(data.profile.history[0].seconds,5);assert.equal(data.profile.history[0].sides[1].inactive,true);
 await tap(p,'silkAgain');await p.waitForSelector('.silkPlay');await p.waitForSelector('.silkResult',{timeout:8500});
 const nextData=await stored(p);assert.deepEqual(data.book,nextData.book);assert.equal(nextData.profile.history.length,1);
 log('Auto finish at timeout, paused timers, winner-only DIY, empty round excluded');
}
async function conflicts(p){
 await seat(p,2);await tap(p,'silkStart');await next(p,0,1);
 const other=await p.context().newPage();await other.goto(url);await other.waitForSelector('.enterGame');
 await other.evaluate(k=>localStorage.setItem(k+'.silk.class.silk',JSON.stringify({version:1,people:[['测试甲',{items:['head:4']}]]})),storage);
 await other.close();await p.bringToFront();if(await p.locator('#modal[open]').count())await tap(p,'silkResume');
 await choice(p,0,'11');await choice(p,1,'12');await result(p);
 const saved=await stored(p);assert.deepEqual(saved.book.people,[['测试甲',{items:['head:4']}]]);assert.equal(saved.profile.history.length,0);
 assert.match(await p.locator('.silkRecap').innerText(),/未保存/);await snapshot(p,'write-conflict');
 log('A second window updating the class wins over a stale result, without a fake success receipt');
}
async function keyControl(p){
 await tap(p,'silkStart');await next(p,0,1);assert.equal(await clock(p),'不限时');
 const answer=async(i,n)=>{
  const list=await board(p,i).locator('.silkOption span').allInnerTexts();const j=list.indexOf(String(n+10));
  await p.keyboard.press([['a','s','d','f'],['j','k','l',';']][i][j]);
 };
 await answer(0,1);await answer(1,3);await next(p,0,2);await answer(0,2);await p.waitForSelector('#silkLane0[data-phase=done]');
 assert.equal(await board(p,1).getAttribute('data-phase'),'answer');await snapshot(p,'wait-finish');await answer(1,4);
 await result(p);assert.deepEqual(await p.locator('.silkStat strong').allInnerTexts(),['20 分','20 分']);
 assert.equal((await stored(p)).profile.history.length,0);
 await tap(p,'silkAgain');assert.match(await board(p,0).locator('.silkQuestion').innerText(),/^5 /);await p.keyboard.press('Escape');
 await tap(p,'silkEnd');await result(p);assert.equal((await stored(p)).profile.history.length,0);
 log('Separated keyboard controls, unlimited session, no opponent lock, ordered continuation, no attempts');
}

// Even a normal five-question class has mismatched trays. One player can
// have paging buttons while the student next to them is already finished.
async function mixedFitting(p){
 const hits=[5,4,2,1];await seat(p,4);await tap(p,'silkStart');
 for(let turn=1;turn<=5;turn++){
  const list=[0,1,2,3].filter(i=>hits[i]>=turn);
  for(const i of list)await next(p,i,turn);
  await tapAll(p,list.map(i=>board(p,i).locator('.silkOption span').filter({hasText:new RegExp('^'+(10+turn+i*5)+'$')})));
 }
 await tap(p,'silkPause');await tap(p,'silkEnd');await p.waitForSelector('.silkDIY');
 assert.deepEqual(await p.locator('.silkCards').evaluateAll(nodes=>nodes.map(n=>n.childElementCount)),hits);
 const screens=[[1920,1080],[1280,720],[1024,768],[1024,600],[960,540],[800,600],[844,390],[667,375],
  [1024,1366],[920,800],[768,1024],[768,720],[750,720],[736,610],[620,560],[540,720],[390,844],[375,667],[320,568],[1280,720]];
 for(const done of [false,true]){
  if(done)await tap(p,'silkDone',3);
  for(const [width,height] of screens){
   await p.setViewportSize({width,height});await p.waitForTimeout(260);
   const issues=await p.evaluate(()=>{
    const q=document.querySelector('.silkFittings'),errors=new Set(),heights=[];
    if(q.scrollWidth>q.clientWidth+1)errors.add('page too wide');
    if(innerWidth>=666&&innerHeight>=375&&q.scrollHeight>q.clientHeight+2)errors.add('unnecessary scroll');
    for(const s of q.querySelectorAll('.silkFitting')){
     const tray=s.querySelector('.silkTray'),card=s.querySelector('.silkPiece');
     const art=s.querySelector('.silkModel').getBoundingClientRect(),box=tray.getBoundingClientRect();
     if(Math.min(art.width,art.height)<64)errors.add('missing portrait');
     if(Math.min(art.bottom-box.top,art.right-box.left)>1)errors.add('overlap');
     if(s.scrollHeight>s.clientHeight+1)errors.add('seat too tall');
     heights.push(tray.offsetHeight);
     if(!card)continue;
     const hint=s.querySelector('.silkRackHead p');
     for(let i=0;i<3;i++){
      if(i)card.click();
      if(!hint.textContent||hint.scrollWidth>hint.clientWidth+1)errors.add('cut hint '+hint.textContent);
     }
    }
    if(Math.max(...heights)-Math.min(...heights)>1)errors.add('misaligned');
    return [...errors];
   });
   if(issues.length||width===768&&height===720)await snapshot(p,'trays-'+width+'x'+height+'-'+done,0);
   assert.deepEqual(issues,[],`${width}x${height}, one ready ${done}: ${issues.join(', ')}`);
  }
 }
 assert.equal((await stored(p)).book,null);await tap(p,'silkSkip');await result(p);
 const {profile,book}=await stored(p);assert.equal(profile.history.length,1);assert.deepEqual(book.people.map(([,r])=>r.items.length),hits);
 log('Uneven prizes, changing windows and confirming one lane early',{screens:screens.length*2,hits});
}
async function longFitting(p){
 const seats=[0,1,2,3];await seat(p,4);await tap(p,'silkStart');
 const started=Date.now();
 for(let turn=1;turn<=50;turn++){
  await p.waitForFunction(number=>{
   const lanes=[...document.querySelectorAll('.silkLane[data-phase=answer]')];
   return lanes.length===4&&lanes.every(el=>el.querySelector('.silkProgress').textContent.includes('第 '+number+' /'));
  },turn);
  const selectors=await p.evaluate(()=>[...document.querySelectorAll('.silkLane')].map(lane=>{
   const answer=parseInt(lane.querySelector('.silkQuestion h2').textContent)+10;
   const choices=[...lane.querySelectorAll('.silkOption span')],at=choices.findIndex(span=>Number(span.textContent)===answer);
   return '#'+lane.id+' .silkOption:nth-child('+(at+1)+')';
  }));
  await tapAll(p,selectors);assert.equal(await p.locator('.silkRight').count(),4);
 }
 await p.waitForSelector('.silkDIY');assert.equal(await p.locator('.silkPiece').count(),200);
 const rows=()=>p.locator('.silkCards').evaluateAll(nodes=>nodes.map(row=>{
  const {left,right}=row.getBoundingClientRect(),all=[...row.children].map(el=>el.getBoundingClientRect());
  const visible=all.filter(a=>a.left>=left-1&&a.right<=right+1);
  return {n:+row.dataset.number,first:all.indexOf(visible[0]),last:all.indexOf(visible.at(-1)),visible:visible.length,
   clipped:all.filter(a=>Math.min(a.right,right)-Math.max(a.left,left)>4&&!visible.includes(a)).length};
 }));
 const check=async()=>{
  const views=await rows();for(const v of views){assert.equal(v.visible,v.n,JSON.stringify(v));assert.equal(v.clipped,0,JSON.stringify(v))}return views;
 };
 const end=Date.now();await snapshot(p,'full-trays');const first=await check();assert.ok(first.every(v=>v.n>=3&&v.first===0));
 const left=seats.map(n=>`#silkFitting${n} .silkPageButton:first-child`),right=seats.map(n=>`#silkFitting${n} .silkPageButton:last-child`);
 await tapAll(p,right);await p.waitForTimeout(100);assert.ok((await check()).every(v=>v.first===v.n));
 await tapAll(p,left.slice(1));await p.waitForTimeout(100);assert.deepEqual((await check()).map(v=>v.first),[first[0].n,0,0,0]);
 for(let i=0;i<20&&await p.locator(right[0]).isEnabled();i++){
  await p.locator(right[0]).tap();await p.waitForTimeout(35);
 }
 const last=await check();assert.equal(last[0].last,49);assert.equal(last[1].first,0);
 const tail=p.locator('#silkFitting0 .silkPiece').last();
 const was=await tail.getAttribute('aria-pressed');await tail.tap();assert.notEqual(await tail.getAttribute('aria-pressed'),was);
 await tap(p,'silkPause');const hold=await clock(p);
 for(const [width,height] of [[1920,1080],[800,600],[390,844],[320,568],[1280,720]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(300);
  const changed=await check();assert.equal(changed[0].last,49,'Last tried item after resize to '+width);
  assert.equal(changed[1].first,0,'Independent scroll position at '+width);
  const heights=await p.locator('.silkTray').evaluateAll(trays=>trays.map(tray=>tray.offsetHeight));
  assert.ok(Math.max(...heights)-Math.min(...heights)<=1,'Four aligned trays at '+width);
 }
 assert.equal(await clock(p),hold);await tap(p,'silkResume');await snapshot(p,'after-resize');
 assert.equal((await stored(p)).book,null);await tapAll(p,seats.map(i=>`#silkFitting${i} [data-do=silkDone]`));await result(p);
 const {profile,book}=await stored(p);assert.equal(profile.history.length,1);assert.equal(book.people.length,4);
 for(const [,r] of book.people){assert.equal(r.attempts,50);assert.equal(r.hits,50);assert.equal(new Set(r.items).size,50)}
 assert.deepEqual(await p.locator('.silkStat strong').allTextContents(),seats.map(()=>'500 分'));
 log('Four full 50-question lanes and 200 DIY cards, independent paging, touch, resize, pause and single settlement',{answers:200,seconds:(end-started)/1000,first});
}
async function digits(p){
 await tap(p,'silkStart');await next(p,1,1);
 const key=(i,k)=>board(p,i).locator(`[data-do=silkKey][data-v*=":${k}:"]`);
 const outputs=()=>p.locator('.silkLane output').allTextContents();
 // Hybrid screens may emit compatibility mouse events or only mouse events
 // after a touch. Neither should suppress a digit or type it twice.
 await key(0,'1').tap();await key(0,'5').click();await key(1,'9').click();await key(1,'4').tap();
 assert.deepEqual(await outputs(),['15','94']);
 for(const i of [0,1]){await key(i,'clear').tap();await key(i,'clear').click()}
 assert.deepEqual(await outputs(),['输入数字','输入数字']);
 const {x,y,width,height}=await key(0,'9').boundingBox(),left=x+width/2,top=y+height/2;
 await p.mouse.move(left,top);await p.mouse.down();await p.mouse.move(left-50,top);await p.mouse.move(left,top);await p.mouse.up();
 assert.deepEqual(await outputs(),['输入数字','输入数字']);
 await p.mouse.down();await p.keyboard.press('Escape');await p.keyboard.press('Space');await p.mouse.up();
 assert.deepEqual(await outputs(),['输入数字','输入数字']);
 for(const code of ['Minus','Digit3','Numpad8','Period','NumpadDecimal','Numpad4','Digit7'])await p.keyboard.press(code);
 assert.deepEqual(await outputs(),['-3.7','8.4']);
 await p.keyboard.press('Backspace');await p.keyboard.press('Delete');
 await p.keyboard.down('Digit5');await p.keyboard.down('Digit5');await p.keyboard.up('Digit5');
 await p.keyboard.press('Numpad2');await p.keyboard.press('Numpad5');
 assert.deepEqual(await outputs(),['-3.5','8.25']);await snapshot(p,'dual-keypads');
 await p.keyboard.press('NumpadEnter');assert.equal(await board(p,0).getAttribute('data-phase'),'answer');
 await p.keyboard.press('Enter');await result(p);
 assert.deepEqual(await p.locator('.silkStat strong').allInnerTexts(),['10 分','10 分']);
 log('Two physical number pads handle decimals, corrections, held keys and independent submits. Drag and pause cancel an unfinished tap');
}

async function mixedInput(p){
 await tap(p,'silkStart');await next(p,0,1);
 // Some whiteboards send pointer events without a synthetic click, then
 // expose the teacher's separate mouse through only mousedown/up. Test that
 // transition as well as a compatibility mouse replay on the first option.
 const states=await p.evaluate(()=>{
  const pick=(i,answer)=>[...document.querySelectorAll('#silkLane'+i+' .silkOption')].find(b=>b.querySelector('span').textContent===answer);
  const mouse=(b,x,y)=>{
   for(const type of ['mousedown','mouseup','click'])b.dispatchEvent(new MouseEvent(type,{clientX:x,clientY:y,bubbles:true,cancelable:true,button:0,detail:1}));
  };
  const center=b=>{const r=b.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]};
  const left=pick(0,'11'),right=pick(1,'13'),[x,y]=center(left);
  for(const type of ['pointerdown','pointerup'])left.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:71,isPrimary:true,clientX:x,clientY:y,bubbles:true,cancelable:true,button:0}));
  const scores=()=>[...document.querySelectorAll('.silkStatus strong')].map(s=>s.textContent);
  const first=scores();mouse(right,...center(right));const second=scores();
  return [first,second];
 });
 assert.deepEqual(states,[['10 分','0 分'],['10 分','10 分']]);
 await next(p,0,2);await next(p,1,2);
 const touched=await p.evaluate(()=>{
  const options=[...document.querySelectorAll('#silkLane0 .silkOption')],node=options[0];
  const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const opts={pointerType:'touch',pointerId:73,isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:y,button:0,detail:1};
  for(const [type,clientX] of [['pointerdown',x],['pointermove',x+32],['pointerup',x]])node.dispatchEvent(new PointerEvent(type,{...opts,clientX}));
  for(const type of ['mousedown','mouseup','click'])node.dispatchEvent(new MouseEvent(type,opts));
  return node.closest('.silkLane')?.dataset.phase;
 });
 assert.equal(touched,'answer');await choice(p,0,'12');await choice(p,1,'14');await result(p);
 assert.deepEqual(await p.locator('.silkStat strong').allInnerTexts(),['20 分','20 分']);
 log('A whiteboard tap without a click can be followed by a mouse-only answer. A drag with a compatibility click never submits');
}

async function lateRelease(p){
 await seat(p,2);await tap(p,'silkStart');await next(p,1,1);
 const row=board(p,0).locator('.silkOption').first(),box=await row.boundingBox();
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();
 const at=(await board(p,1).locator('.silkOption span').allTextContents()).indexOf('11');
 assert.ok(at>=0);await p.keyboard.press(['j','k','l',';'][at]);
 await next(p,0,2);await p.mouse.up();
 assert.equal(await board(p,0).getAttribute('data-phase'),'answer');
 assert.deepEqual(await p.locator('.silkStatus strong').allTextContents(),['0 分','10 分']);
 await choice(p,0,'12');await result(p);
 const r=(await stored(p)).profile.history[0];
 assert.deepEqual(r.sides.map(s=>s.score),[10,10]);
 assert.deepEqual(r.sides.map(s=>s.log.map(q=>!!q.missed)),[[true,false],[false,true]]);
 log('Held option cannot answer the following question after a rival wins on the keyboard');
}
async function orderKeys(p){
 await tap(p,'silkStart');await next(p,1,1);
 const sets=[['A','S','D','F'],['J','K','L',';']],groups=['q','u'],page=[0,0];
 const words=[['立春','春分','立夏','夏至','立秋','秋分','立冬','冬至'],[...'classroom']];
 for(let j=0;j<9;j++)for(const i of [0,1]){
  const word=words[i][j];if(!word)continue;
  const tiles=await board(p,i).locator('.mixChoice').evaluateAll(nodes=>nodes.map(n=>n.matches('.marked')?'':n.querySelector('span').textContent));
  const at=tiles.indexOf(word);assert.ok(at>=0,word);
  const target=Math.floor(at/4),n=Math.ceil(tiles.length/4);
  while(page[i]!==target){await p.keyboard.press(groups[i]);page[i]=(page[i]+1)%n}
  await p.keyboard.press(sets[i][at%4].toLowerCase());
  assert.equal(await board(p,i).locator('.marked').count(),j+1,'keyboard choices for seat '+i);
 }
 await snapshot(p,'keyboard-order');await p.keyboard.press('Enter');
 assert.equal(await board(p,1).getAttribute('data-phase'),'answer');
 await p.keyboard.press('NumpadEnter');await result(p);
 assert.deepEqual(await p.locator('.silkStat strong').allInnerTexts(),['10 分','10 分']);
 log('Left and right key groups select eight seasons and nine letters including duplicates without crossing lanes');
}
async function pens(p){
 await seat(p,4);await tap(p,'silkStart');await next(p,3,1);
 const hands=[0,1,2,3],pads=hands.map(i=>board(p,i).locator('.inkRow canvas'));
 const key=v=>tapAll(p,hands.map(i=>board(p,i).locator(`.mixKey[data-v^="${i}:${v}:"]`)));
 const values=()=>p.locator('.silkLane output').allTextContents();
 await key('-');await key('pen');await tapAll(p,pads,true);await snapshot(p,'pens');await key('write');
 assert.deepEqual(await values(),hands.map(()=>'-1'));
 await tapAll(p,pads,true);await tap(p,'silkPause');await tap(p,'silkLow');await tap(p,'silkResume');
 assert.equal(await p.locator('.silkPlay.silkLow').count(),0);
 await key('write');await key('pen');await key('.');await key('5');
 assert.deepEqual(await values(),hands.map(()=>'-11.5'));
 await key('ok');await result(p);
 assert.deepEqual(await p.locator('.silkStat strong').allInnerTexts(),hands.map(()=>'10 分'));
 assert.deepEqual((await stored(p)).profile.history[0].sides.map(s=>s.log[0].chosen),hands.map(()=>'-11.5'));
 log('Four individual handwriting pads, pause, whiteboard height switch, keyboard correction and recorded decimals',
  ['webkit','firefox'].includes(channel)?'sequential pen strokes':'four simultaneous pen strokes');
}
async function selectAndDress(p){
 await tap(p,'silkHall');await tap(p,'launch');await p.selectOption('#fastBank','a');await p.selectOption('#fastMode','silk');
 await view(p,'Setup');assert.match(await p.locator('.silkMaterials').innerText(),/课堂实测/);
 await seat(p,2);const names=()=>p.locator('.silkPlaque b').allTextContents();
 assert.deepEqual(await names(),['1P测试甲','2P测试乙']);
 await tap(p,'silkKind','quartet');await snapshot(p,'add-two');
 assert.equal(await button(p,'silkSample').innerText(),'随机补齐');
 await tap(p,'silkSample');await tap(p,'silkConfirm');
 assert.deepEqual((await names()).slice(0,2),['1P测试甲','2P测试乙']);assert.equal((await names()).length,4);
 assert.ok(!(await names()).join('').includes('缺席'));
 await tap(p,'silkKind','trio');assert.equal((await names()).length,3);
 await tap(p,'silkKind','quartet');await p.locator('#modal .dialogTop [data-do=close]').tap();
 assert.equal((await names()).length,3);
 await tap(p,'silkKind','duel');await tap(p,'silkChoose');await tap(p,'silkUnpick','0');
 await tap(p,'silkPickName','3');await snapshot(p,'switch-left');await tap(p,'silkConfirm');
 assert.deepEqual(await names(),['1P试卷暂存','2P测试乙']);
 for(const [i,wish] of ['flight','garden'].entries()){
  await tap(p,'silkMirror',String(i));await tap(p,'silkWish',wish);
  assert.equal(await button(p,'silkItem').count(),0);assert.equal(await button(p,'silkRole').count(),2);
  await snapshot(p,'wish-'+wish);await tap(p,'silkSaveLook');
 }
 const players=new Map((await stored(p)).book.people);
 assert.equal(players.get('试卷暂存').wish,'flight');assert.equal(players.get('测试乙').wish,'garden');
 assert.equal(players.get('试卷暂存').items.length,0);assert.equal(players.get('测试乙').items.length,0);
 await tap(p,'silkChoose');await tap(p,'silkLaunchPicked');
 for(let i=0;i<3;i++){
  await next(p,0,i+1);await next(p,1,i+1);
  const correct=[0,1].map(n=>board(p,n).locator('.silkOption').filter({hasText:String(i+11+n*3)}));
  await tapAll(p,correct);
  if(i===2){
   assert.equal(await p.locator('.silkBackdrop').getAttribute('data-scene'),'10');
   await p.locator('.silkShowtime').nth(1).waitFor();
   assert.equal(await p.locator('.silkFlourish').count(),2);
   assert.match(await board(p,0).innerText(),/起飞/);assert.match(await board(p,1).innerText(),/走秀/);
   // Saving a full-window screenshot on WebKit can outlast a 950 ms cut-in.
   // Touch its actual centre while both are live. Inspect the two sides in
   // the same frame, and only then encode the remaining pupil's celebration.
   const skip=button(p,'silkSkipShow',0);
   const target=await skip.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y)),width:r.width,height:r.height};
   });
   assert.ok(target.hit&&target.width>=40&&target.height>=40,JSON.stringify(target));
   await p.touchscreen.tap(target.x,target.y);
   assert.deepEqual(await p.locator('.silkLane').evaluateAll(lanes=>lanes.map(l=>l.querySelectorAll('.silkFlourish').length)),[0,1]);
   assert.equal(await board(p,0).locator('.silkStatus strong').textContent(),'30 分');
   await snapshot(p,'flight-show',95);
  }
 }
 await result(p);await snapshot(p,'showcase');assert.equal(await p.locator('.silkBackdrop').getAttribute('data-scene'),'1');
 assert.deepEqual(await p.locator('.silkStat strong').allInnerTexts(),['30 分','30 分']);
 const got=new Map((await stored(p)).book.people),air=got.get('试卷暂存'),garden=got.get('测试乙');
 assert.ok(air.items.some(x=>/^wings:2[012]$/.test(x)));assert.ok(air.items.some(x=>/^pet:2[345]$/.test(x)));
 assert.ok(garden.items.every(x=>!/^pet:2\d|^wings:2\d/.test(x)));
 assert.equal(got.size,2);
 await tap(p,'silkNext');const random=await names();assert.ok(random.every(name=>!/缺席|试卷暂存|测试乙/.test(name)));
 log('Quick launch, resize without losing names, fill only empty seats, two personal reward collections, direct start and clean rotation');
}

// One pupil can finish the whole sheet before the other touches the board.
// In a second round let the remaining stylist use a real minute, with no
// simulated clock and no teacher action between Start and the result.
async function separatePace(p){
 const answer=async(i,j)=>{
  await next(p,i,j);
  const question=await board(p,i).locator('.silkQuestion h2').innerText();
  await choice(p,i,String(parseInt(question)+10));
 };
 await tap(p,'silkChoose');await tap(p,'silkPickName',0);await tap(p,'silkPickName',1);
 await tap(p,'silkLaunchPicked');await next(p,1,1);
 const untouched=await board(p,1).locator('.silkTask').innerText();
 for(let j=1;j<=5;j++)await answer(0,j);
 await p.locator('#silkLane0[data-phase=done]').waitFor();
 assert.equal(await board(p,1).locator('.silkTask').innerText(),untouched);
 assert.deepEqual(await p.locator('.silkStatus strong').allInnerTexts(),['50 分','0 分']);
 assert.equal((await stored(p)).profile.history.length,0);await snapshot(p,'finished-vs-first');
 for(let j=1;j<=5;j++)await answer(1,j);
 await result(p);const first=await stored(p);
 assert.equal(first.profile.history.length,1);assert.equal(await p.locator('.silkWinner').count(),2);
 assert.deepEqual(first.book.people.map(([,r])=>[r.hits,r.items.length]),[[5,5],[5,5]]);
 await tap(p,'silkSetup');await tap(p,'silkSettings');
 await tap(p,'silkPreset','goal:3');await tap(p,'silkReward','everyone');
 await tap(p,'silkPreset','diy:60');await tap(p,'silkApply');
 await p.evaluate(()=>{
  const timing=window.lessonTiming={};
  new MutationObserver(()=>{
   if(document.querySelector('.silkDIY'))timing.start=performance.now();
   if(document.querySelector('.silkResult'))timing.end=performance.now();
  }).observe(document.getElementById('app'),{childList:true});
 });
 await tap(p,'silkStart');
 for(let j=1;j<=3;j++)for(const i of [1,0])await answer(i,j);
 await p.locator('.silkDIY').waitFor();assert.equal(await clock(p),'01:00');
 await tap(p,'silkDone',0);await p.locator('#silkFitting0 .silkReady').waitFor();
 const piece=p.locator('#silkFitting1 .silkPiece[aria-pressed=true]').first();
 const id=await piece.getAttribute('data-v');await piece.tap();
 const changed=button(p,'silkWear',id);assert.equal(await changed.getAttribute('aria-pressed'),'false');
 await p.locator('#silkClock').filter({hasText:/^00:0[5-9]$/}).waitFor({timeout:58000});
 assert.deepEqual((await stored(p)).book,first.book);assert.equal((await stored(p)).profile.history.length,1);
 await changed.tap();assert.equal(await changed.getAttribute('aria-pressed'),'true');
 await result(p);const duration=Math.round(await p.evaluate(()=>lessonTiming.end-lessonTiming.start));
 assert.ok(duration>=59990&&duration<62000,'Check 60-second DIY duration '+duration);
 const final=await stored(p);assert.equal(final.profile.history.length,2);
 assert.deepEqual(final.book.people.map(([,r])=>[r.hits,r.attempts,r.items.length,r.rounds]),[[8,8,8,2],[8,8,8,2]]);
 await p.reload({timeout:60000});await tap(p,'enterGame');await tap(p,'silkSetup');
 const reopened=await stored(p);assert.deepEqual(reopened.book,final.book);
 assert.equal(reopened.profile.history.length,2);assert.equal(reopened.profile.silkRules.diy,60);
 log('Five completed against one untouched sheet, automatic result, one early confirmation, one full minute and reload',{duration});
}

async function run(){
 const b=await launchBrowser(channel);
 const check=async (name,bank,rules,options,fn)=>{
  if(groups!=='all'&&!groups.split(',').includes(name))return;
  const p=await seeded(b,profile(bank,rules),options);
  try{await fn(p);assert.deepEqual(errors,[])}catch(e){
   await snapshot(p,'failed-'+name,0).catch(()=>{});
   console.error(name,errors,await p.locator('body').innerText({timeout:1800}).then(text=>text.slice(0,470)).catch(()=>''));throw e;
  }finally{await p.context().close()}
 };
 try{
  await check('matrix',[...rows,...rows],{goal:8,reward:'everyone',diy:30},{motion:'no-preference'},taskMatrix);
  await check('race',rows,{goal:3,kind:'rush'},{},race);
  await check('four',simple,{goal:3,kind:'quartet',reward:'winner'},{width:1280,height:720},four);
  await check('timers',simple,{goal:5,timer:5,reward:'winner',diy:10},{width:1920,height:1080},timeouts);
  await check('storage',simple,{goal:1},{},conflicts);
  await check('keys',simple,{goal:2,timer:0},{},keyControl);
  await check('digits',[rows[2],['输入八点二五','8.25','','','','小数','数字填空']],{goal:1,timer:0},{},digits);
  await check('late',simple,{kind:'rush',goal:2,timer:0},{},lateRelease);
  await check('hybrid',simple,{goal:2,timer:0},{},mixedInput);
  await check('order',[['按时间顺序排列','立春、春分、立夏、夏至、立秋、秋分、立冬、冬至','','','','','排序题'],['拼出教室','classroom','z','','','','单词拼写']],{goal:1,timer:0},{},orderKeys);
  await check('pens',[['填写负十一点五。','-11.5','','','','','数字填空']],{kind:'quartet',goal:1,timer:0,low:true},{},pens);
  await check('choose',simple,{goal:3,timer:90},{motion:'no-preference'},selectAndDress);
  await check('pace',simple,{order:false},{motion:'no-preference'},separatePace);
  await check('trays',simple,{kind:'quartet',goal:5,timer:0,reward:'everyone',diy:60},{},mixedFitting);
  await check('long',simple,{kind:'quartet',goal:50,timer:0,reward:'everyone',diy:60},{motion:'no-preference'},longFitting);
 }finally{fs.writeFileSync(path.join(out,'match.json'),JSON.stringify({errors,tests},null,2));await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,750));process.exitCode=1});
