// A long English question has all four controls. Make sure pupils can still
// use their card, pull handle, voice and magnifier on the same board.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const [input='dist/index.html',out='dist/reading',channel='chrome']=process.argv.slice(2);
const sizes=[[1920,1080],[1366,768],[1280,720],[1024,768],[1024,600],[960,540],[800,600],[844,390],[667,375],[1024,1366],[768,1024],[390,844],[375,667],[320,568]];
fs.mkdirSync(out,{recursive:true});
async function run(){
 const browser=await launch(channel),issues=[],p=await launch.page(browser,{viewport:{width:1280,height:720},offline:true,hasTouch:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(13500);
 p.on('pageerror',e=>issues.push(e.message));p.on('console',e=>{if(e.type()==='error')issues.push(e.text().slice(0,120))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url().slice(0,120))});
 const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:90});
 const button=(id,scope=p)=>scope.locator(`[data-do="silk${id}"]`).first();
 const left=p.locator('#silkLane0'),right=p.locator('#silkLane1');
 const dimensions=async expanded=>{
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height});
   const faults=await p.evaluate(async expanded=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const problems=[];
    for(const lane of document.querySelectorAll('.silkLane')){
     const find=s=>lane.querySelector(s),power=find('.silkPower'),meta=find('.silkQuestionMeta'),paper=find('.silkPaper');
     if(!power||lane.querySelectorAll('.silkPower').length!==1||meta.contains(power)!==expanded)problems.push('power');
     const caption=power?.querySelector('span');
     if(!caption?.offsetWidth||getComputedStyle(caption).visibility!=='visible')problems.push('invisible card name');
     if(meta.scrollWidth>meta.clientWidth+2||paper.scrollWidth>paper.clientWidth+2)problems.push('header overflow');
     if(find('.silkQuestion').clientHeight<23)problems.push('covered prompt');
     const answers=find('.silkAnswers');
     if(innerHeight>innerWidth&&answers.scrollHeight>answers.clientHeight+1)problems.push('short options below fold');
     for(const name of ['Power','Pull','Zoom','Speak','Answer']){
      const e=find(`[data-do="silk${name}"]`),r=e?.getBoundingClientRect();
      if(!r||r.width<24||r.height<24||!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))problems.push(name);
     }
    }
    return problems;
   },expanded);
   if(faults.length){issues.push([width,height,expanded,faults]);await shot(`error-${width}-${height}-${expanded}`)}
   else if(expanded&&[1280,320].includes(width))await shot('reading-'+width);
  }
 };
 try{
  await p.addInitScript(()=>{
   const list=Array.from({length:30},(_,i)=>[`${i+1}. I am a small animal with two long ears. I hop around the garden and love carrots. What am I?`,'rabbit','bird','horse','cat','Two long ears.']);
   localStorage.setItem('starDuel.constellation.v1.local',JSON.stringify({music:false,sound:false,history:[],current:'z',
    teams:[{name:'月',hero:'nova00',members:[]},{name:'星',hero:'nova03',members:[]}],
    decks:[{id:'z',name:'阅读',tag:'英语',list}],silkRules:{kind:'awaken',order:true,timer:0,goal:15}}));
  });
  await p.goto(pathToFileURL(path.resolve(input)).href);await p.locator('[data-do=enterGame]').first().tap();await button('Setup').tap();await button('Start').tap();
  await button('Go').evaluate(b=>{
   let seed=12;const random=Math.random;
   try{Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);b.click()}finally{Math.random=random}
  });
  await p.locator('#silkPack0 [data-card=eye]').tap();await p.locator('#silkPack1 [data-card=shuffle]').tap();
  await button('Power',left).waitFor();await dimensions(false);
  await p.setViewportSize({width:1280,height:720});await button('Pull',left).tap();
  assert.equal(await right.locator('.silkRunway .silkPower').count(),1);
  await button('Pull',right).tap();await dimensions(true);
  console.log('Layout issues',issues);assert.deepEqual(issues,[]);
  await button('Pull',left).tap();assert.equal(await left.locator('.silkRunway .silkPower').count(),1);
  await button('Pull',left).tap();await button('Zoom',left).tap();await button('Resume').tap();
  await button('Power',left).tap();assert.equal(await left.locator('.silkExcluded:disabled').count(),1);
  await button('Power',right).tap();assert.equal(await p.locator('.silkPower').count(),0);
  assert.equal(await p.locator('.silkExpanded').count(),2);
  await left.locator('.silkOption').filter({hasText:'rabbit'}).tap();await left.locator('.silkRight').waitFor();
  await left.locator('.silkProgress').filter({hasText:/2 *\//}).waitFor();
  assert.equal(await p.locator('.silkExpanded').count(),1);assert.equal(await right.locator('.silkPower').count(),0);
  assert.deepEqual(issues,[]);console.log('Both readers, all 14 sizes closed and expanded, independent collapse, pause, two single-use powers and next prompt pass');
 }catch(e){await shot('failed').catch(()=>{});console.error(issues);throw e}finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,800));process.exitCode=1});
