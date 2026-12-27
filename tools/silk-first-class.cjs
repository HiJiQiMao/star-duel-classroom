'use strict';
// A teacher with a fresh browser, no imported class and no previous settings.
// Read the public questions and tap real buttons. Never seed the page's data,
// advance its clock or skip the countdown. Run both a guest and a numbered round.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [source='index.html',out='dist/silk-first-class',channel='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local',book=key+'.silk.class.'+encodeURIComponent('@silk-number:1-40');
const questions=new Map([...require('../src/questions.json').flatMap(x=>x[1]),...require('../src/decks.json')[1][1]]);
function solve(text){
 if(questions.has(text))return questions.get(text);
 const m=/^(\d+) ([+−×÷]) (\d+) = \?$/.exec(text);
 assert.ok(m,'Unknown built-in question '+text);
 const a=+m[1],b=+m[3];return String({'+':a+b,'−':a-b,'×':a*b,'÷':a/b}[m[2]]);
}
async function run(){
 const browser=await launch(channel),errors=[],rounds=[];
 fs.mkdirSync(out,{recursive:true});
 try{
  for(const named of [false,true]){
   const p=await launch.page(browser,{offline:true,hasTouch:true,viewport:{width:1280,height:720}});
   p.setDefaultTimeout(18000);
   p.on('pageerror',e=>errors.push(e.message.slice(0,150)));
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))});
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Network request '+r.url().slice(0,90))});
   const actions=[];
   const tap=async id=>{await p.locator(`button[data-do="${id}"]:visible`).first().tap();actions.push(id)};
   const stored=k=>p.evaluate(name=>JSON.parse(localStorage.getItem(name)),k);
   const names=()=>p.locator('.silkPlaque .silkStudent').evaluateAll(list=>list.map(b=>b.title));
   const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:90});
   try{
    await p.goto(pathToFileURL(path.resolve(source)).href);
    assert.equal(await stored(book),null);
    await tap('enterGame');await tap('silkSetup');
    await p.locator('#silk-seat-1[data-ready]').waitFor();
    assert.equal(await p.locator('[data-do=silkKind][data-v=duel]').getAttribute('aria-pressed'),'true');
    assert.match(await p.locator('.silkMaterials').innerText(),/通用学号 1–40/);
    assert.match(await p.locator('.silkStartArea').innerText(),/答对自动换装，答完自动结算/);
    if(named)await tap('silkDraw');
    const seats=await names();assert.equal(new Set(seats).size,2);
    if(named){
     assert.ok(seats.every(n=>/^\d+\s*号?$/.test(n)&&parseInt(n)>0&&parseInt(n)<=40));
     await shot('draw');
    }
    await tap('silkStart');
    const beats=[],openingTaps=actions.length;
    assert.equal(openingTaps,named?4:3);
    for(const beat of ['3','2','1']){
     const el=p.locator('#silkBeat').filter({hasText:beat});
     await el.waitFor();beats.push(await el.textContent());
     assert.equal(await p.locator('.silkLane').count(),0);
    }
    const lane=i=>p.locator('#silkLane'+i);
    const ready=i=>p.locator(`#silkLane${i}[data-phase=answer] .silkQuestion h2`).waitFor();
    await ready(0);await ready(1);
    assert.match(await p.locator('#silkClock').textContent(),/^01:(30|29)$/);
    const prompts=new Set();
    async function answer(i,j){
     await ready(i);
     const panel=lane(i),text=await panel.locator('.silkQuestion h2').textContent(),value=solve(text);
     assert.ok(!prompts.has(text));prompts.add(text);
     const choices=await panel.locator('.silkOption span').allTextContents(),right=i===0||j>0;
     assert.ok(choices.includes(value),JSON.stringify({text,value,choices}));
     const index=choices.findIndex(x=>(x===value)===right);assert.ok(index>=0);
     await panel.locator('.silkOption').nth(index).tap();
     await panel.locator(right?'.silkRight .silkWinPiece':'.silkReview .silkCorrection').waitFor();
    }
    // Finish the left side while the other student is still reading question 1.
    const first=await lane(1).locator('h2').textContent();
    for(let i=0;i<2;i++){
     for(let j=0;j<5;j++)await answer(i,j);
     if(i===0){
      await lane(0).locator('.silkFinished').waitFor();
      assert.equal(await lane(1).locator('h2').textContent(),first);
      assert.equal(await lane(1).getAttribute('data-phase'),'answer');
      if(named)await shot('independent');
     }
    }
    await p.locator('.silkResult').waitFor();
    const scores=(await p.locator('.silkStat strong').allTextContents()).map(s=>parseInt(s));
    assert.deepEqual(scores,[50,40]);
    const saved=await stored(book),history=(await stored(key))?.history||[];
    if(named){
     await shot('result');assert.equal(history.length,1);assert.equal(saved.people.length,2);
     const records=new Map(saved.people);
     for(const [i,n] of seats.entries()){
      const record=records.get(n);assert.equal(record.attempts,5);assert.equal(record.hits,5-i);
      assert.equal(new Set(record.items).size,5-i);
     }
     await tap('silkDefend');const next=await names();
     assert.equal(next[0],seats[0]);assert.ok(!seats.includes(next[1]));
    }else{
     assert.equal(saved,null);assert.equal(history.length,0);
    }
    await p.reload();await tap('experience');await tap('silkTrial');
    await p.locator('#silk-mirror[data-ready]').waitFor();await tap('silkShuffleLook');
    assert.deepEqual(await stored(book),saved);
    assert.deepEqual((await stored(key))?.history||[],history);
    rounds.push({named,openingTaps,beats,distinctQuestions:prompts.size,scores,recorded:history.length});
    console.log('PASS',channel,rounds.at(-1));
   }catch(e){await shot('failed').catch(()=>{});throw e}
   finally{await p.context().close()}
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'first-class.json'),JSON.stringify({channel,rounds,errors},null,2)+'\n');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1});
