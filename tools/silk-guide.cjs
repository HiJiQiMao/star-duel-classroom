// Verify the offline teacher guide using the same navigation a teacher uses.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),launchBrowser=require('./silk-browser.cjs');
const [input='使用手册.html',out='dist/silk-guide',channel='chrome']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
async function run(){
 const faults=[],b=await launchBrowser(channel),p=await launchBrowser.page(b,{offline:true,viewport:{width:1366,height:768},hasTouch:true});
 p.setDefaultTimeout(11000);
 p.on('pageerror',e=>faults.push(e.stack.slice(0,230)));
 p.on('request',r=>{if(/^https?:/i.test(r.url()))faults.push('Network '+r.url().slice(0,112))});
 p.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,170))});
 const screenshot=tag=>p.screenshot({path:path.join(out,tag+'.jpg'),quality:82});
 const go=async id=>{
  await p.evaluate(id=>location.hash=id,id);
  await p.locator('main>section#'+id+':visible').waitFor();
  assert.equal(await p.locator('main>section:visible').count(),1);
  assert.equal(await p.locator('.rail nav a.sel').getAttribute('href'),'#'+id);
 };
 const checkWidth=async id=>{
  const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  assert.ok(size[0]<=size[1]+1,`${id} ${size[0]}/${size[1]}px overflow`);
 };
 try{
  await p.goto(pathToFileURL(path.resolve(input)).href);
  const pages=await p.locator('main>section').evaluateAll(all=>all.map(el=>el.id));
  assert.deepEqual(await p.locator('.rail nav a').evaluateAll(all=>all.map(el=>el.hash.slice(1))),pages);
  assert.ok(pages.includes('silk'));
  const missing=await p.locator('a[href^="#"]').evaluateAll(all=>all.map(a=>a.hash.slice(1)).filter(id=>id&&!document.getElementById(id)));
  assert.deepEqual(missing,[]);
  let photos=0;
  for(const id of pages){
   await go(id);await checkWidth(id);
   const n=await p.locator('main>section:visible .photo img').evaluateAll(async imgs=>{
    for(const img of imgs){img.loading='eager';await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error(img.alt)}return imgs.length;
   });photos+=n;
   if(id==='silk'){assert.ok(n>=26);await screenshot('teacher')}
  }
  console.log('OK',pages.length,'chapters,',photos,'pictures, internal links, offline navigation');
  for(const [word,id] of [['iPad','mobilePlay'],['快速迁移','aiMove'],['修复题库','aiFix'],['换装','silk'],['私人备份','silkSave'],['试衣间','silk'],['接回原衣橱','silkSave'],['机翼战机','silk'],
   ['没有名单','silkStart'],['缺席设置','silkStart'],['学号建班','silkStart'],['个人答题','silkSoloPlay'],['再抽一人','silkSoloPlay'],['换装觉醒','silkAwake'],['合影','silkTrial'],
   ['上拉展开','silkPlay'],['移花接木','skill'],['字母下标','mathNotation'],['云隼机翼','silkTrial'],
   ['巡航小鲸','silkTrial'],['血条','lifeBattle'],['扣血','lifeBattle'],['连对伤害','lifeBattle']]){
   await p.locator('#q').fill(word);const first=p.locator('#find a').first();await first.waitFor();
   assert.equal(await first.getAttribute('href'),'#'+id);await p.locator('#q').press('Enter');
   // The location may already have changed before hashchange closes search,
   // especially when the next result belongs to the same open chapter.
   await p.waitForFunction(id=>location.hash==='#'+id&&document.getElementById('find').hidden&&!document.getElementById('q').value,id);
   await p.locator('#'+id+':visible').waitFor();
  }
  for(const width of [1280,768,390,320]){
   await p.setViewportSize({width,height:width>1000?720:800});
   for(const id of ['versions','devices','commands','modes','bank','settings','silk']){await go(id);await checkWidth(id)}
   const first=p.locator('#silk .photo').first();await first.tap();await p.locator('dialog[open] #view img').waitFor();
   const caption=await p.locator('#cap').textContent();await p.locator('#next').tap();assert.notEqual(await p.locator('#cap').textContent(),caption);
   await p.locator('#expand').tap();await p.locator('#view .big').waitFor();await p.locator('#exit').tap();await p.locator('dialog[open]').waitFor({state:'hidden'});
   if(width===390)await screenshot('phone');
   await checkWidth('silk');
  }
  assert.deepEqual(faults,[]);console.log('OK',channel,'search, deep links, phone layout, picture controls, no network or errors');
 }catch(e){console.log('issues',faults);await screenshot('failed').catch(()=>{});throw e}finally{await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,760));process.exitCode=1});
