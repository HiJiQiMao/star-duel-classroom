// Test the finished game with live Excel imports and simultaneous touches.
// node tools/chemistry-check.cjs index.html dist/chemistry chrome
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [file='index.html',out='dist/chemistry',engine='chrome']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href,key='starDuel.constellation.v1.local';
const answers=[
 {name:'H₂O',products:['O₂↑','H₂↑'],condition:'通电',numbers:[2,1,2]},
 {name:'H₂O₂',products:['O₂↑','H₂O'],condition:'MnO₂',numbers:[2,1,2]},
 {name:'KMnO₄',products:['O₂↑','MnO₂','K₂MnO₄'],condition:'加热',numbers:[2,1,1,1]},
 {name:'Fe + CuSO₄',products:['Cu','FeSO₄'],condition:'无特殊条件',numbers:[1,1,1,1]},
 {name:'CO₂ + Ca(OH)₂',products:['H₂O','CaCO₃↓'],condition:'无特殊条件',numbers:[1,1,1,1]}
];
async function run(){
 const browser=await launch(engine);
 const p=await launch.page(browser,{offline:true,hasTouch:true,viewport:{width:1366,height:768}});
 const errors=[],cdp=browser.browserType().name()==='chromium'?await p.context().newCDPSession(p):null;
 fs.mkdirSync(out,{recursive:true});p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 const tap=(a,v)=>p.locator('[data-do="'+a+'"]'+(v==null?'':'[data-v='+JSON.stringify(String(v))+']')+':visible').first().tap();
 const read=()=>p.evaluate(k=>JSON.parse(localStorage[k]),key);
 const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 const board=i=>p.locator('#board'+i);
 const product=(b,x)=>b.locator('.chemTiles').getByText(x,{exact:true});
 const condition=(b,x)=>b.locator('.chemMenu').getByText(x,{exact:true});
 const ready=async b=>b.locator('.chemProduct:enabled').first().waitFor();
 const question=async b=>{
  const label=(await b.locator('.questionText,h2').first().innerText()).split('＝')[0].trim().replace(/^2/,'');
  const answer=answers.find(v=>v.name===label);assert.ok(answer,label);return answer;
 };
 async function both(nodes){
  if(!cdp){for(const n of nodes)await n.tap();return}
  const touchPoints=await Promise.all(nodes.map(async(el,i)=>{
   const b=await el.boundingBox();assert.ok(b);return {id:i+1,x:b.x+b.width/2,y:b.y+b.height/2};
  }));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 let bank;
 async function begin(level='standard',mode='classic',indices=[0,1],goal=1){
  // Every row in the isolated test profiles comes from the workbook importer.
  const d={...bank,list:indices.map(i=>bank.list[i])};
  const cfg={decks:[d],current:d.id,teams:[{name:'红队',hero:'nova00',members:[]},{name:'蓝队',hero:'nova03',members:[]}],
   sound:false,music:false,history:[],rules:{chemLevel:level,goal,timer:0,pace:.75,duelFinish:'score',rushFinish:'score',partySize:4}};
  await p.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,cfg]);
  await p.reload();await tap('enterGame');await tap('mode',mode);
  if(mode==='multi')await tap('partyStart');
  else{await tap('lock',0);await tap('lock',1)}
  await tap('startNow');await ready(board(0));await p.waitForTimeout(400);
 }
 async function choose(b,opts={}){
  const a=await question(b);
  let products=a.products;
  if(opts.basic)products=products.map(v=>v.replace(/[↑↓]/g,''));
  if(opts.skip)products=products.slice(1);
  for(const x of products)await product(b,x).tap();
  assert.equal(await b.locator('.chemProduct.marked').count(),products.length);
  if(opts.basic)return b.locator('.chemSubmit');
  const button=condition(b,opts.wrong?'高温':a.condition);
  if(!opts.balance)return button;
  await button.tap();await b.locator('.chemNumber').first().waitFor();
  if(opts.back){
   await b.locator('.chemClear').tap();assert.equal(await b.locator('.chemProduct.marked').count(),products.length);
   await button.tap();
  }
  for(const [i,n] of a.numbers.entries())if(n>1&&!opts.unbalanced){
   await b.locator('.chemNumber').nth(i).tap();await b.locator('.chemPad').getByText(String(n),{exact:true}).tap();
  }
  return b.locator('.chemSubmit');
 }
 async function result(){
  await p.locator('[data-do=review]:visible').first().waitFor();
  const history=(await read()).history;assert.equal(history.length,1);
  return history[0].sides;
 }
 async function practice(code,opts={}){
  await tap('review');await p.locator('.chemReview [data-do=chemRetry][data-v$=":'+code+'"]').first().tap();
  const b=p.locator('.practice');await ready(b);await (await choose(b,opts)).tap();
  await b.locator('.chemFeedback:not(.chemWrong)').waitFor();
  await tap('nextPractice');assert.match(await p.locator('.practiceDone').innerText(),/答对 1 \/ 1/);
 }
 try{
  await p.goto(url);await tap('enterGame');await tap('library');await tap('newDeck');
  for(const [action,n] of [['mixedTemplate',11],['chemTemplate',5]]){
   const [d]=await Promise.all([p.waitForEvent('download'),tap(action)]);
   const saved=path.join(out,action+'.xlsx');await d.saveAs(saved);
   await p.locator('#file').setInputFiles(saved);
   await p.locator('#validation').filter({hasText:n+' 道有效题'}).waitFor();
   assert.equal((await p.locator('#raw').inputValue()).split('化学方程式').length-1,n===5?5:2);
   if(n===11)await tap('clearRaw');
  }
  await tap('saveDeck');await p.locator('#modal [data-do=saveImportHTML]').waitFor();
  const saved=await read();bank=saved.decks.find(d=>d.id===saved.current);assert.equal(bank.list.length,5);
  console.log('PASS',engine,'offline template download, import, persist');
  await p.locator('#modal [data-do=close]:visible').last().tap();
  await tap('rules');await tap('chemScope',0);await tap('chemScope',1);await tap('saveRules');
  const activeUnits=()=>p.locator('.chemUnitList [aria-pressed=true]').allTextContents();
  for(const ext of ['json','html']){
   const source=await read(),scope=source.rules.chemScope;
   assert.equal(scope.id,source.current);assert.equal(scope.units.length,2);
   await tap('library');await tap('packDeck');
   await p.selectOption('#exportScope','one');await p.selectOption('#exportKind',ext);
   const [download]=await Promise.all([p.waitForEvent('download',{timeout:60000}),tap('exportGame')]);
   const single=path.resolve(out,'single.'+ext);await download.saveAs(single);
   assert.deepEqual((await read()).rules.chemScope,scope);
   let course;
   if(ext==='html'){
    await p.goto(pathToFileURL(single).href);
    course=await p.locator('#pack').evaluate(el=>JSON.parse(el.textContent));
    await tap('enterGame');await tap('rules');
    assert.deepEqual(await activeUnits(),scope.units);
    await p.goto(url);await tap('enterGame');await tap('library');
   }else course=JSON.parse(fs.readFileSync(single,'utf8'));
   const exported=ext==='html'?course.library.current:course.deck.id;
   assert.notEqual(exported,source.current);
   assert.deepEqual(course.rules.chemScope,{...scope,id:exported});
   await p.locator('#course').setInputFiles(single);await tap('yes');
   await p.locator('#modal [data-do=saveImportHTML]').waitFor();
   await p.reload();await tap('enterGame');
   const restored=await read();
   assert.notEqual(restored.current,source.current);assert.notEqual(restored.current,exported);
   assert.deepEqual(restored.rules.chemScope,{...scope,id:restored.current});
   assert.deepEqual(restored.decks.find(d=>d.id===bank.id),bank);
   assert.deepEqual(restored.decks.find(d=>d.id===restored.current).list,bank.list);
   await tap('rules');assert.deepEqual(await activeUnits(),scope.units);await tap('saveRules');
   console.log('PASS',ext,'single-deck export, re-import and reload retain the selected units');
  }
  await begin();
  await board(0).locator('.chemCondition').first().tap();assert.match(await board(0).locator('output').innerText(),/先选择/);
  const left=await choose(board(0)),right=await choose(board(1),{wrong:true});await both([left,right]);
  await board(0).locator('.chemFeedback:not(.chemWrong)').waitFor();assert.match(await board(1).locator('.chemWrong').innerText(),/反应条件/);
  const s=await result();assert.deepEqual(s.map(t=>t.hits),[1,0]);assert.deepEqual(s.map(t=>t.score),[10,0]);
  assert.deepEqual(s[1].log[0].chemErrors,['condition']);
  await practice('condition');assert.deepEqual((await read()).history[0].sides,s);
  console.log('PASS standard, simultaneous input, reverse order, condition feedback, score and targeted practice');
  await begin('challenge');
  const a=await choose(board(0),{balance:true,back:true}),b=await choose(board(1),{balance:true,unbalanced:true});
  await shot('challenge');await both([a,b]);
  const t=await result();assert.deepEqual(t.map(x=>x.hits),[1,0]);assert.deepEqual(t[1].log[0].chemErrors,['balance']);
  await practice('balance',{balance:true});
  console.log('PASS challenge, back, coefficient matching by product, targeted practice');
  await begin('standard','rush',[0,1,2]);
  assert.deepEqual(await board(0).locator('.chemProduct span').allInnerTexts(),await board(1).locator('.chemProduct span').allInnerTexts());
  await (await choose(board(0),{skip:true})).tap();
  assert.equal(await board(0).locator('.chemFeedback').innerText(),'等待对方作答');
  assert.equal(await board(0).locator('.chemEquation').count(),0);
  await (await choose(board(1))).tap();const r=await result();
  assert.deepEqual(r.map(t=>t.hits),[0,1]);assert.deepEqual(r[0].log[0].chemErrors,['missing']);
  console.log('PASS rush, same panel, no disclosure, omitted product');
  for(const mode of ['multi']){
   const basic=mode==='multi';
   await begin(basic?'basic':'standard',mode,[0,1,2,3,4]);
   const buttons=[];
   for(let i=0;i<4;i++){
    const b=board(i);assert.equal(await b.locator('.chemCondition').count(),basic?0:6);
    buttons.push(await choose(b,{basic}));
   }
   await shot(mode);await both(buttons);
   const teams=await result();assert.deepEqual(teams.map(s=>s.hits),[1,1,1,1]);
   console.log('PASS',mode,basic?'basic':'standard','four seats, simultaneous answers');
  }
  // Play the whole challenge with two physical key layouts. In particular,
  // a numeric keypad condition must not submit the other player's answer.
  async function keyboardProducts(i){
   const b=board(i),a=await question(b),tiles=await b.locator('.chemProduct span').allTextContents();
   let page=0;
   for(const label of a.products){
    const j=tiles.indexOf(label);assert.ok(j>=0,label);
    if(Math.floor(j/4)!==page){await p.keyboard.press(i?'KeyU':'KeyQ');page=1-page}
    await p.keyboard.press([['KeyA','KeyS','KeyD','KeyF'],['KeyJ','KeyK','KeyL','Semicolon']][i][j%4]);
   }
   assert.equal(await b.locator('.chemProduct.marked').count(),a.products.length);return a;
  }
  await begin('challenge');
  for(let i=0;i<2;i++){
   const ans=await keyboardProducts(i),key=i?'Numpad':'Digit',sel=await board(i).locator('.chemCondition').allInnerTexts();
   await p.keyboard.press(key+(sel.indexOf(ans.condition)+1));
   await board(i).locator('.chemNumber').first().waitFor();
   for(const [j,n] of ans.numbers.entries()){
    if(j)await p.keyboard.press(i?'KeyU':'KeyQ');
    if(n!==1)await p.keyboard.press(key+n);
   }
   await p.keyboard.press(i?'NumpadEnter':'Enter');
  }
  assert.deepEqual((await result()).map(s=>s.hits),[1,1]);console.log('PASS two independent chemistry keyboard layouts');
  await begin();
  await keyboardProducts(0);await keyboardProducts(1);
  await p.keyboard.press('Digit4');await p.keyboard.press('Numpad4');
  assert.deepEqual((await result()).map(s=>s.hits),[0,0]);
  await tap('lecture');await tap('reveal');
  const [d]=await Promise.all([p.waitForEvent('download'),tap('saveMistakes')]);
  const savedErrors=path.join(out,'mistakes.xlsx');await d.saveAs(savedErrors);
  await p.reload();await tap('enterGame');await tap('library');await tap('newDeck');
  await p.locator('#file').setInputFiles(savedErrors);await p.locator('#validation').filter({hasText:'2 道有效题'}).waitFor();
  const raw=await p.locator('#raw').inputValue();
  for(const row of bank.list.slice(0,2))assert.ok(raw.includes(row.slice(0,7).join('\t')),row[0]);
  console.log('PASS export two real mistakes and re-import their formulas, conditions, units and notes');
  assert.deepEqual(errors,[]);
 }catch(e){
  console.error('Last screen:',(await p.locator('body').innerText()).slice(-530),errors);await shot('failure');throw e;
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
