// Exercise the actual built document. Resize a single offline page between
// projector, tablet and narrow windows and hit-test both halves after scroll.
// node tools/silk-layout.cjs dist/index.html dist/silk-layout chrome
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launchBrowser=require('./silk-browser.cjs');
const [source='dist/index.html',output='dist/silk-layout',channel='chrome',groups='duel,trio,quartet,rush,solo,awaken']=process.argv.slice(2);
fs.mkdirSync(output,{recursive:true});
const url=pathToFileURL(path.resolve(source)).href;
const key='starDuel.constellation.v1.local';
// For the optional display-scaling sweep keep the physical display fixed.
// Changing CSS width alone would miss the cost of the larger backing canvas.
const scale=Number(process.env.SILK_DISPLAY_SCALE||1);
assert.ok([1,1.25,1.5,1.75,2].includes(scale),'SILK_DISPLAY_SCALE must be 1, 1.25, 1.5, 1.75 or 2');
const displays=[[1280,720],[1366,768],[1440,900],[1600,900],[1920,1080],[1920,1200],[2560,1440],[1536,2048],[2048,1536]];
const sizes=scale===1?[[1920,1080],[1366,768],[1280,720],[1024,768],[1024,600],[960,540],[800,600],[844,390],[667,375],[1024,1366],[768,1024],[390,844],[375,667],[320,568]]:
 displays.map(size=>size.map(v=>Math.round(v/scale)));
const scenarios={
 short:['九的平方是多少？','81','18','90','729','9 × 9 = 81'],
 number:['小明与同学均匀分配图中的苹果，每人能分几个？','-32.50','','','','示例','数字填空','a.png'],
 spell:['拼出英文单词「课室」','classroom','k','u','w','classroom','单词拼写'],
 multi:['下面哪些说法有道理？','第一项、第二项','第三项','第四项','','举一反三','多选题'],
 picture:['看图，选择正确答案。','C','','','','图中 2 + 2 = 4','整题截图','a.png'],
 long:['图书馆准备给四个班级分发课外读物。今天运来的新书比昨天多百分之十，昨天一共运来三百本书，'.repeat(3)+'今天一共运来了多少本？','今天运来的新书有三百三十本，正好比昨天的数量多百分之十。','昨天的新书数量与今天的新书数量一样多。','abcdefghijklmnopqrstuvwxyz0123456789','题干没有说明学校一共有多少学生。','这是解析。'.repeat(50)],
 sequence:['将六项按时间顺序排列','起床、刷牙、上学、中午放学、傍晚放学、睡觉','课间活动','','','按先后顺序','排序题'],
 dates:['按季节先后排列','立春、春分、立夏、夏至、立秋、秋分、立冬、冬至','','','','按节气先后顺序','排序题'],
 sentences:['将短语按时间顺序排列','整理好文具和课本、带上水壶出门、从家里步行到学校、进入校园后问候老师、放好书包打开课本、开始朗读第一课','','','','按先后顺序','排序题'],
 judge:['九大于一。','对','','','','9 > 1','判断题'],
};
const rows=[],errors=[];
const control=(p,id,v)=>p.locator(`[data-do="${id}"]${v!=null?`[data-v="${v}"]`:''}`).first();
const press=async(p,id,v)=>{
 await control(p,id,v).evaluate(e=>e.click());
 if(['silkStart','silkAgain'].includes(id)){
  await control(p,'silkGo').evaluate(e=>e.click());
  if(await p.locator('.silkDraft').count())for(const i of [0,1])await control(p,'silkSelectCard',i+':0').evaluate(e=>e.click());
 }
};
const waitFrame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
async function inspect(p,kind,view){
 for(const [width,height] of sizes){
  await p.setViewportSize({width,height});await p.evaluate(waitFrame);
  // The rack and canvases share a 150 ms debounce during live resizes.
  if(view==='fitting')await p.waitForTimeout(190);
  const info=await p.evaluate(()=>{
   const host=document.querySelector('dialog[open]')||document.querySelector('.silkPage');
   const q=s=>[...host.querySelectorAll(s)],round=Math.round;
   const sizes=n=>{const b=n.getBoundingClientRect();return [round(b.width),round(b.height)]};
   const visible=n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
   // Every new question is mounted at the top. Undo any scrollIntoView
   // from checking the last button on the preceding viewport size.
   for(const el of q('.silkQuestion,.silkAnswers,.mixKeys,.silkLanes,.silkShelf,.silkFittings,.silkWinners,.silkLoot'))el.scrollTop=0;
   const problems=new Set(),scroll=new Set();
   const check=(el)=>{
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return [x,y].every(Number.isFinite)&&el.contains(document.elementFromPoint(x,y));
   };
   const label=n=>n.dataset.do||n.dataset.silkRule||n.id||n.className;
   const active=q('button:not(:disabled), input:not([type=hidden]), select').filter(visible);
   for(const el of q('.silkDye,.silkShelf[data-category=dye] .silkRemove')){
    const [w,h]=sizes(el);
    if(w<12||Math.abs(w-h)>1)problems.add('distorted swatch '+w+'x'+h);
   }
   const portraits=q('.silkModel').filter(visible).map(sizes);
   if(q('.silkModel').some(n=>!visible(n)||sizes(n).some(v=>v<50)))problems.add('portrait too small');
   for(const loot of q('.silkLoot')){
    const items=[...loot.children],box=loot.getBoundingClientRect();
    if(loot.scrollWidth>loot.clientWidth+2||items.some(item=>item.scrollWidth>item.clientWidth+2))problems.add('cropped loot');
    if(!check(items[0]))problems.add('hidden first prize');
    if(items.length<=5&&innerWidth>=800&&innerHeight>=600&&items.at(-1).getBoundingClientRect().bottom>box.bottom+1)problems.add('hidden five-question prizes');
    loot.scrollTop=loot.scrollHeight;
    if(!check(items.at(-1)))problems.add('unreachable last prize');
    loot.scrollTop=0;
   }
   for(const n of q('.silkID')){
    const b=n.getBoundingClientRect(),parent=n.parentElement.getBoundingClientRect();
    if(!visible(n)||b.right>parent.right+1||b.left<parent.left-1||n.clientWidth<31)problems.add('hidden number');
   }
   for(const h of q('.silkQuestion h2')){
    const box=h.parentElement.getBoundingClientRect(),b=h.getBoundingClientRect();
    if(b.top<box.top-1||b.top+18>box.bottom)problems.add('hidden prompt');
   }
   const clock=host.querySelector('#silkClock');
   if(clock){
    const a=clock.getBoundingClientRect();
    for(const el of q('.silkGameTop button,.silkGameTop b,.silkGameTop small').filter(visible)){
     const b=el.getBoundingClientRect();if(a.right>b.left+1&&a.left<b.right-1)problems.add('timer overlap '+label(el));
    }
   }
   for(const el of active){
    const action=label(el),[w,h]=sizes(el);
    if(w<24||h<24){problems.add('target '+action+' '+w+'x'+h);continue}
    if(check(el))continue;
    el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    if(!check(el))problems.add('covered '+action);
    else scroll.add(action);
   }
   // The first line of a genuinely long question must be readable before
   // scrolling. A native overflow viewport is valid, clipping is not.
   for(const el of q('.silkQuestion,.silkOption,.silkResponse,.mixKeys,.silkTray,.silkReadTask,.silkFitting,.silkPlan')){
    if(!visible(el))continue;
    const style=getComputedStyle(el);
    if(el.scrollHeight-el.clientHeight>3&&style.overflowY==='hidden')problems.add('cut '+label(el));
    if(el.scrollWidth-el.clientWidth>3&&style.overflowX==='hidden')problems.add('cut width '+label(el));
   }
   for(const el of q('.silkLane,.silkFitting,.silkResultSeat,.silkPage,.silkPaper')){
    if(el.scrollWidth-el.clientWidth>3)problems.add('wide '+el.classList[0]);
    if(el.scrollHeight-el.clientHeight>3)problems.add('tall '+el.classList[0]);
   }
   for(const tile of q('.sequenceInput:not(.spellTiles) .mixChoice')){
    if(tile.scrollWidth>tile.clientWidth+3||tile.scrollHeight>tile.clientHeight+3)problems.add('cut sorting text');
    const number=tile.querySelector('kbd'),value=tile.querySelector('span');
    const r=tile.getBoundingClientRect(),t=value.getBoundingClientRect();
    if(t.top<r.top-1||t.bottom>r.bottom+1)problems.add('cut sorting lines');
    for(const next of tile.parentNode.children){
     if(next===tile)break;const other=next.getBoundingClientRect();
     if(r.left<other.right-1&&other.left<r.right-1&&r.top<other.bottom-1)problems.add('overlapping sorting rows');
    }
    if(number&&visible(number)&&number.textContent&&number.getBoundingClientRect().right>value.getBoundingClientRect().left+1)problems.add('overlapping order marker');
   }
   const keys=q('.silkResponse button:not(:disabled)').filter(visible);
   const size=keys.length?[0,1].map(i=>Math.min(...keys.map(n=>sizes(n)[i]))):null;
   if(innerWidth>=1280&&innerHeight>=720&&scroll.has('silkAnswer'))problems.add('hidden choice');
   if(innerWidth>=1280&&innerHeight>=720&&innerWidth/innerHeight>1.2){
    for(const grid of q('.hasShortSort .mixKeys'))if(grid.scrollHeight>grid.clientHeight+2)problems.add('hidden short sorting tile');
   }
   return {buttons:active.length,size,portraits,scroll:[...scroll],problems:[...problems]};
  });
  const tag=kind+'-'+view+'-'+width+'x'+height;
  rows.push({kind,view,width,height,...info});
  if(info.problems.length||(process.env.SILK_SCREENSHOTS==='yes'&&[720,844].includes(height)))
   await p.screenshot({path:path.join(output,tag+'.jpg'),quality:85,timeout:10000});
 }
 await p.setViewportSize({width:1280,height:720});await p.evaluate(waitFrame);
 const found=rows.filter(r=>r.kind===kind&&r.view===view&&r.problems.length);
 console.log(kind,view,'checked',sizes.length,'issues',found.length,[...new Set(found.flatMap(r=>r.problems))].join(' / '));
}
async function checkGame(b,kind){
 const n=({solo:1,duel:2,trio:3,quartet:4,rush:2,awaken:2})[kind];assert.ok(n);
 const p=await launchBrowser.page(b,{offline:true,hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:scale,viewport:{width:1280,height:720}});
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,120))});
 p.setDefaultTimeout(16000);
 const list=Object.values(scenarios).flatMap(row=>Array(kind==='rush'?1:n).fill(row));
 await p.addInitScript(({key,list,kind})=>{
  const image=document.createElement('canvas');image.width=480;image.height=320;
  const ctx=image.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,480,320);ctx.font='40px Arial';ctx.fillStyle='black';ctx.fillText('2 + 2 = ?',110,130);ctx.fillText('A.1   B.3   C.4   D.5',30,220);
  localStorage.setItem(key,JSON.stringify({sound:false,music:false,current:'d',decks:[{id:'d',name:'教室大屏多学科混合测试题库',list,tag:'数学',images:{'a.png':image.toDataURL()}}],
   classes:[{id:'c',label:'模拟五年级科学与数学兴趣班',people:Array.from({length:60},(_,i)=>'同名学生测试·'+(2000+i))}],lastClass:'c',
   teams:[{name:'甲',hero:'nova00',members:[]},{name:'乙',hero:'nova03',members:[]}],silkRules:{kind,goal:1,timer:0,reward:'everyone',diy:60,order:true}}));
 },{key,list,kind});
 try{
  await p.goto(url);
  assert.ok(Math.abs(await p.evaluate(()=>devicePixelRatio)-scale)<.01,'Browser did not apply the requested display scale');
  await press(p,'enterGame');await press(p,'silkSetup');await press(p,'silkDraw');
  await inspect(p,kind,'setup');
  if(kind==='duel'){
   for(const [action,name] of [['silkSettings','rules'],['silkChoose','roster']]){
    await press(p,action);await inspect(p,kind,name);await p.locator('#modal .dialogTop [data-do=close]').evaluate(e=>e.click());
   }
   await press(p,'silkMirror',0);await inspect(p,kind,'starter');await press(p,'silkCloseMirror');
   await press(p,'silkTrialFromSetup');await inspect(p,kind,'trial');
   await press(p,'silkTab','dye');await press(p,'silkItem','dye:11');
   assert.equal(await p.locator('.silkItems .silkDye').count(),23);
   await inspect(p,kind,'dyes');await press(p,'silkCloseMirror');
  }
  await press(p,'silkStart');
  for(const name of Object.keys(scenarios)){
   await p.locator('.silkLane[data-phase=answer]').nth(n-1).waitFor({state:'attached'});
   assert.equal(await p.locator('.silkQuestion h2').first().textContent(),scenarios[name][0]);
   await inspect(p,kind,name);
   if(['sequence','dates','sentences','spell'].includes(name)){
    await p.locator('.mixKeys').evaluateAll((groups,n)=>groups.forEach(grid=>{
     const buttons=grid.querySelectorAll('.mixChoice');
     for(let i=0;i<n;i++)buttons[i].click();
    }),name==='spell'?9:name==='dates'?8:6);
    await inspect(p,kind,name+'-filled');
   }
   if(name==='short'){
    await p.locator('.silkOption span').filter({hasText:/^81$/}).evaluateAll(nodes=>nodes.forEach(node=>node.click()));
    await p.locator('.silkFitting').first().waitFor();await inspect(p,kind,'fitting');await press(p,'silkSkip');await inspect(p,kind,'result');
    // Repeat one real prize to test maximum text width at every breakpoint.
    // The separate match suite plays through to an actual 50-question result.
    if(kind==='solo')for(const count of [5,50]){
     await p.locator('.silkLoot').evaluate((loot,count)=>{
      const sample=loot.firstElementChild;
      sample.lastChild.textContent='星际旅行者';
      while(loot.children.length<count)loot.append(sample.cloneNode(true));
     },count);
     await inspect(p,kind,'loot-'+count);
    }
   }else{
    await press(p,'silkPause');await press(p,'silkEnd');
   }
   if(name!=='judge')await press(p,'silkAgain');
  }
 }finally{await p.context().close()}
}
async function run(){
 const b=await launchBrowser(channel);
 try{for(const kind of groups.split(','))await checkGame(b,kind)}
 finally{fs.writeFileSync(path.join(output,'layout.json'),JSON.stringify({scale,rows,errors},null,2));await b.close()}
 const failed=rows.filter(r=>r.problems.length);console.log('Screens',rows.length,'failed',failed.length,'errors',errors.length);
 assert.deepEqual(errors,[]);assert.equal(failed.length,0);
}
run().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});
