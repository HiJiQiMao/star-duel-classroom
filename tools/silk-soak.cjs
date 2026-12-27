// Optional long run against a built document, with real browser timers. Only
// generated fixtures in a fresh, offline Playwright context are used.
// node tools/silk-soak.cjs dist/index.html 120 chrome dist/silk-soak.jsonl --all-modes
'use strict';
const os=require('node:os');
const { chromium } = require('playwright');
const { createHash }=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const { pathToFileURL }=require('node:url');
const [input='dist/index.html',minutes='5',channel='chrome',output='dist/silk-soak.jsonl']=process.argv.slice(2);
const software=process.argv.includes('--software'),reduced=process.argv.includes('--reduced');
const natural=process.argv.includes('--natural-gc');
const allModes=process.argv.includes('--all-modes');
const rotation=['duel','rush','trio','quartet',...(allModes?['solo','awaken']:[])];
// Turn on actual Web Audio for a continuous lesson. The browser is still
// headless. Count real source starts and check the exact bundled MP3 bytes.
const sound=process.argv.find(arg=>arg.startsWith('--sound='))?.slice(8)??'off';
if(!['zh','en','off'].includes(sound))throw Error('Choose --sound=zh, --sound=en or --sound=off');
function audioDigests(lang){
 if(lang==='off')return null;
 const zh=require('../src/ring/voices/mandarin.json');
 const mp3=f=>fs.readFileSync(path.join(__dirname,'..','src',f+'.mp3'));
 const clips={theme:mp3('silk/audio/round'),combo:lang==='zh'?Buffer.from(zh.完美连击,'base64'):mp3('silk/audio/perfect'),
  win:lang==='zh'?Buffer.from(zh.胜利,'base64'):mp3('silk/audio/bravo')};
 return Object.fromEntries(Object.entries(clips).map(([key,bytes])=>[createHash('sha256').update(bytes).digest('hex'),key]));
}
const location=pathToFileURL(path.resolve(input)).href;
const key='starDuel.constellation.v1.local';
const time=()=>new Date().toISOString();
const log=data=>{const line=JSON.stringify({at:time(),...data});fs.appendFileSync(output,line+'\n');if(data.event!=='match'||data.round%30===0)console.log(line)};
async function run(){
 assert.ok(Number.isFinite(+minutes)&&+minutes>0,'Provide a positive duration in minutes');
 fs.mkdirSync(path.dirname(output),{recursive:true});
 fs.closeSync(fs.openSync(output,'wx'));
 const start=Date.now(),deadline=start+Number(minutes)*60000;
 const sha=createHash('sha256').update(fs.readFileSync(input)).digest('hex');
 const b=await chromium.launch({channel,headless:true,args:['--enable-precise-memory-info',...software?['--disable-gpu']:[]]});
 const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true,offline:true,reducedMotion:reduced?'reduce':'no-preference'});
 const cdp=await p.context().newCDPSession(p);p.setDefaultTimeout(30000);
 const faults=[];
 const fail=why=>{faults.push(why);log({event:'fault',why})};
 p.on('request',q=>{if(/^https?:/.test(q.url()))fail('network '+q.url().slice(0,100))});
 p.on('pageerror',e=>fail(e.stack.slice(0,540)));
 p.on('console',m=>{if(m.type()==='error')fail(m.text().slice(0,160))});
 const poke=async (name,v)=>{
  const start=Date.now();
  await p.locator(`[data-do="${name}"]`+(v!=null?`[data-v="${v}"]`:'')).first().tap();
  if(Date.now()-start>1500)log({event:'slow-action',round,name,v,ms:Date.now()-start});
 };
 const wait=ms=>p.waitForTimeout(ms);
 let round=0,total=0,cards=0,completed=0;
 // Browser frames can stay responsive while a test driver is busy. Preserve
 // the two clocks separately, particularly across the ten-second DIY window.
 let last=performance.now(),driverGap=0,stage='opening';
 const heartbeat=setInterval(()=>{
  const now=performance.now();driverGap=Math.max(driverGap,Math.round(now-last-100));last=now;
 },100);
 // Locator.waitFor does not keep remote ElementHandles to old pages.
 // Retained handles would prevent GC of all questions, canvases and pictures.
 const sample=async()=>{
  const collected=!natural&&round%20===19;if(collected)await cdp.send('HeapProfiler.collectGarbage');
  const heap=await cdp.send('Runtime.getHeapUsage'),dom=await cdp.send('Memory.getDOMCounters');
  const stats=await p.evaluate(k=>{
   const sizes=Object.keys(localStorage).map(x=>[x,localStorage[x].length]);
   const classroom=JSON.parse(localStorage[k]),people=JSON.parse(localStorage[k+'.silk.class.load']||'{"people":[]}').people;
   return {history:classroom.history.length,students:people.length,owned:people.reduce((sum,entry)=>sum+entry[1].items.length,0),
    attempts:people.reduce((sum,entry)=>sum+entry[1].attempts,0),kib:Math.round(sizes.reduce((n,r)=>n+r[1],0)/1024),
    live:document.getElementsByTagName('*').length,canvases:document.querySelectorAll('canvas').length,long:window.silkMeasure.splice(0),frames:window.silkLag.splice(0),
    responseMs:window.silkResponses.splice(0),fitting:window.silkFitting,audio:window.silkAudio};
  },key);
  assert.ok(stats.history<=30);assert.ok(stats.students<=19);
  return {...stats,collected,freeMB:Math.round(os.freemem()/1048576),heapMB:+(heap.usedSize/1048576).toFixed(1),nativeMB:+(heap.backingStorageSize/1048576).toFixed(1),nodes:dom.nodes,listeners:dom.jsEventListeners};
 };
 try{
  log({event:'start',sha,minutes,channel,version:b.version(),software,reduced,natural,sound,rotation});
  await p.addInitScript(({k,sound,digests})=>{
   if(!location.protocol.startsWith('file'))return;
   if(digests){
    const counts=window.silkAudio={theme:0,combo:0,win:0},clips=new WeakMap();
    const proto=BaseAudioContext.prototype,decode=proto.decodeAudioData,start=AudioBufferSourceNode.prototype.start;
    proto.decodeAudioData=async function(bytes,...args){
     const hash=crypto.subtle.digest('SHA-256',bytes.slice(0));
     const result=await decode.call(this,bytes,...args);
     const key=Array.from(new Uint8Array(await hash),v=>v.toString(16).padStart(2,'0')).join('');
     if(digests[key])clips.set(result,digests[key]);
     return result;
    };
    AudioBufferSourceNode.prototype.start=function(...args){
     const id=clips.get(this.buffer),result=start.apply(this,args);
     if(id)counts[id]++;
     return result;
    };
   }
   window.silkMeasure=[];window.silkLag=[];window.silkResponses=[];window.silkTick=performance.now();
   // Capture the lifecycle in the document, independently of Playwright's
   // polling and retries. Observe only a new screen, never card mutations.
   document.addEventListener('DOMContentLoaded',()=>{
    new MutationObserver(()=>{
     const now=Math.round(performance.now());
     if(document.querySelector('.silkDIY')){
      const slots=Array.from(document.querySelectorAll('.silkFitting'));
      window.silkFitting={start:now,clock:document.querySelector('#silkClock')?.textContent,
       rack:slots.map(s=>s.querySelectorAll('.silkPiece').length),done:0,skip:0};
     }else if(document.querySelector('.silkResult')&&window.silkFitting){
      window.silkFitting.ms=now-window.silkFitting.start;
     }else if(document.querySelector('.silkLanes'))window.silkFitting=null;
    }).observe(document.getElementById('app'),{childList:true});
    document.addEventListener('pointerup',e=>{
     const action=e.target.closest('button')?.dataset.do;
     if(!window.silkFitting)return;
     if(action==='silkDone')window.silkFitting.done++;
     if(action==='silkSkip')window.silkFitting.skip++;
    },true);
   },{once:true});
   // This is a browser timing, not a measurement of physical touch hardware.
   // Stop at the first frame whose lane is in feedback or waiting for a rival.
   document.addEventListener('pointerup',e=>{
    const lane=e.target.closest('.silkOption')?.closest('.silkLane');if(!lane)return;
    const start=performance.now();
    requestAnimationFrame(function observe(){
     const elapsed=Math.round(performance.now()-start);
     if(lane.dataset.phase!=='answer')window.silkResponses.push(elapsed);
     else if(lane.isConnected&&elapsed<1500)requestAnimationFrame(observe);
    });
   },true);
   function frame(){
    const now=performance.now(),delta=now-window.silkTick;
    if(delta>200)window.silkLag.push([document.body?.dataset.view,Math.round(delta),document.hidden]);
    window.silkTick=now;requestAnimationFrame(frame);
   }
   requestAnimationFrame(frame);
   new PerformanceObserver(list=>{for(const e of list.getEntries())window.silkMeasure.push(Math.round(e.duration))}).observe({type:'longtask'});
   // Fixed, recognizable answers permit exact score validation without hooks
   // into the game, including number of attempts after an opponent wins.
   if(localStorage.getItem(k))return;
   const list=Array.from({length:60},(_,n)=>[`${n+1} + 10 = ?`,String(n+11),String(n+10),String(n+12),String(n+14),'两个数相加']);
   localStorage.setItem(k,JSON.stringify({teams:[{name:'甲',hero:'nova00',members:[]},{name:'乙',hero:'nova03',members:[]}],current:'soak',decks:[{id:'soak',name:'模拟练习',tag:'数学',list}],
    classes:[{id:'load',label:'模拟班',people:Array.from({length:20},(_,i)=>'测试'+(i+1)),progress:{absent:'测试20'}}],lastClass:'load',
    music:!!digests,sound:!!digests,hype:!!digests,announcer:sound,silkRules:{goal:5,timer:90,reward:'everyone',diy:10}}));
  },{k:key,sound,digests:audioDigests(sound)});
  await p.goto(location);await poke('enterGame');await poke('silkSetup');
  do{
   stage='seating';driverGap=0;
   // Rotate the starting mode in each set of six so every mode encounters
   // early confirmation, the teacher skip and a full DIY timeout.
   const t0=Date.now(),kind=rotation[(round+(allModes?Math.floor(round/6):0))%rotation.length];
   const n={duel:2,rush:2,trio:3,quartet:4,solo:1,awaken:2}[kind],powers=[];
   if(round){
    await poke(round%7===0?'silkHall':'silkSetup');if(round%7===0)await poke('silkSetup');
   }
   if(round%5===0){
    await poke('silkTrialFromSetup');await poke('silkTab','roles');
    for(let j=0;j<6;j++){
     const i=(round*6/5+j)%60;await poke('silkRole',i);await poke('silkShuffleLook');
     await p.locator(`#silk-mirror[data-person="${i}"]`).waitFor();
    }
    await poke('silkCloseMirror');
   }
   await poke('silkKind',kind);
   if(await p.locator('#modal.silkRosterPicker[open]').count()){
    await poke('silkSample');await poke('silkConfirm');
   }else await poke('silkDraw');
   if(round%3===0){
    await poke('silkMirror',String(round%n));await poke('silkWish',round%2?'garden':'flight');await poke('silkSaveLook');
   }
   stage='questions';await poke('silkStart');await poke('silkGo');
   if(kind==='awaken'){
    // Exercise the real opening draft. Interference and ice have separate
    // deterministic tests. Passive draws make the prize count predictable.
    stage='draft';
    for(let i=0;i<n;i++){
     const offer=p.locator(`#silkPack${i} :is([data-card=gift],[data-card=star],[data-card=garden],[data-card=flight])`).first();
     powers.push(await offer.getAttribute('data-card'));await offer.tap();
    }
    stage='questions';
   }
   await p.locator('.silkLane .silkOption').first().waitFor();assert.equal(await p.locator('.silkLane').count(),n);
   assert.ok(!(await p.locator('.silkStatus').allInnerTexts()).join('').includes('测试20'));
   if(round%9===1){await poke('silkPause');await wait(1180);await poke('silkResume')}
   const scores=Array(n).fill(0);let committed=0;
   for(let j=0;j<5;j++){
    const rush=kind==='rush',first=rush?(j+round)%2:0;
    await p.locator('.silkLane[data-phase=answer]').nth(n-1).waitFor({state:'attached'});
    await wait(680+(round+j)%4*370);
    const order=rush?[first,1-first]:Array.from({length:n},(_,i)=>i);
    for(const i of order){
     const lane=p.locator('#silkLane'+i);
     const prompt=await (rush?p:lane).locator('.silkQuestion h2').innerText();
     const correct=String(parseInt(prompt)+10),options=await lane.locator('.silkOption span').allTextContents();
     const right=rush?i!==first||j!==2:(round+i+j)%11!==0;
     const index=options.findIndex(value=>(value===correct)===right);assert.ok(index>=0);
     await lane.locator('.silkOption').nth(index).tap();
     if(right)scores[i]+=10;
     total++;committed++;if(rush&&right)break;
    }
   }
   stage='waiting for fitting';const lastAnswer=Date.now();
   await p.locator('.silkDIY').waitFor();
   stage='reading slots';const found=Date.now();
   const sections=p.locator('.silkFitting');const fittings=await sections.count();
   const controllerMs=[found-lastAnswer,Date.now()-found];
   assert.equal(fittings,scores.filter(s=>s>0).length);
   stage='dressing';
   for(let i=0;i<fittings;i++){
    const pieces=sections.nth(i).locator('.silkPiece');cards+=await pieces.count();
    await pieces.first().tap();await pieces.first().tap();
   }
   if(round%6!==3){
    if(round%6===2)await poke('silkSkip');
    else for(let i=0;i<fittings;i++)await poke('silkDone');
   }
   stage='result';await p.locator('.silkResult').waitFor({timeout:22000});
   const actual=(await p.locator('.silkStat strong').allInnerTexts()).map(x=>parseInt(x));assert.deepEqual(actual,scores);
   const status=await p.locator('.silkRecap [role=status]').innerText();assert.ok(!status.includes('未保存')&&!status.includes('未写入'),status);
   if(round%12===0){
    await poke('silkReview');await p.locator('.reviewItem').first().waitFor();
    const ts=Date.now();await p.locator('#modal [data-do=close]').first().tap();
    await p.locator('#modal[open]').waitFor({state:'hidden'});
    if(Date.now()-ts>1200)log({event:'slow-close',round,ms:Date.now()-ts});
   }
   await p.locator('.silkResultSeat canvas[data-ready]').nth(n-1).waitFor({state:'attached'});
   await wait(720);completed+=committed;
   const stats=await sample();assert.equal(stats.attempts,completed);
   assert.equal(stats.fitting.clock,'00:10');
   assert.deepEqual(stats.fitting.rack,scores.map((s,i)=>s/10+Number(s>0&&powers[i]==='gift')).filter(Boolean));
   if(kind==='solo')assert.equal(await p.locator('.silkLoot [role=listitem]').count(),scores[0]/10);
   assert.equal(stats.fitting.done,round%6===2||round%6===3?0:fittings);
   assert.equal(stats.fitting.skip,round%6===2?1:0);
   if(round%6===3)assert.ok(stats.fitting.ms>=9990&&stats.fitting.ms<12000,JSON.stringify(stats.fitting));
   else assert.ok(stats.fitting.ms>0&&stats.fitting.ms<10000,JSON.stringify(stats.fitting));
   assert.equal(stats.responseMs.length,committed,'Check pointer-up responses');
   if(stats.collected){assert.ok(stats.nodes<10000,'Growing detached DOM: '+stats.nodes);assert.ok(stats.listeners<200,'Check detached listeners')}
   log({event:'match',round:++round,kind,...(powers.length?{powers}:{}),total,cards,seconds:+((Date.now()-t0)/1000).toFixed(2),controllerMs,driverGap,...stats});
   assert.equal(faults.length,0);
  }while(Date.now()<deadline);
  if(sound!=='off'){
   const audio=await p.evaluate(()=>window.silkAudio);
   assert.ok(audio?.theme&&audio.combo,'Missing theme or combo audio');
   if(round>=2)assert.ok(audio.win,'No winner announcement');
  }
  const finalSha=createHash('sha256').update(fs.readFileSync(input)).digest('hex');
  assert.equal(finalSha,sha,'The game was rebuilt during verification');
  log({event:'pass',round,total,cards,seconds:Math.round((Date.now()-start)/1000),sha:finalSha,errors:faults.length});
 }catch(err){
  const error=err.stack.slice(0,1100),view=await p.locator('body').innerText({timeout:2000}).catch(()=>'');
  const metrics=await p.evaluate(()=>({hidden:document.hidden,lastFrame:Math.round(performance.now()-window.silkTick),long:window.silkMeasure,frames:window.silkLag,fitting:window.silkFitting})).catch(()=>null);
  log({event:'failed',round,total,stage,driverGap,error,view:view.slice(0,420),metrics});
  await p.screenshot({path:output+'.png',timeout:4500}).catch(()=>{});throw err;
 }finally{clearInterval(heartbeat);await b.close()}
}
run().catch(e=>{console.error(e.message.slice(0,450));process.exitCode=1});
