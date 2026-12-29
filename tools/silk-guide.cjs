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
  assert.ok(pages.includes('silk')&&pages.includes('author')&&pages.includes('commands'));
  const missing=await p.locator('a[href^="#"]').evaluateAll(all=>all.map(a=>a.hash.slice(1)).filter(id=>id&&!document.getElementById(id)));
  assert.deepEqual(missing,[]);
  // The cover and the copy-only chapter must work before the full gallery is parsed.
  assert.equal(await p.locator('#screens').count(),1);
  const ids=await p.locator('[id]').evaluateAll(nodes=>nodes.map(n=>n.id));
  assert.equal(new Set(ids).size,ids.length,'Duplicate anchors break search and direct links');
  assert.equal(await p.locator('.aiShort a').count(),6);
  await p.locator('.aiDesk .aiDoor').tap();await p.locator('#commands:visible').waitFor();
  assert.equal(await p.locator('#screens').count(),1);
  for(const [kind,n] of [['device',3],['class',7],['repair',2],['all',12],['class',7]]){
   await p.locator(`#cmdTabs [data-group="${kind}"]`).tap();
   assert.equal(await p.locator('#commands article:visible').count(),n);
  }
  // A deep link into a different category must reveal the requested command.
  await p.locator('#q').fill('快速迁移');await p.locator('#q').press('Enter');
  await p.locator('#aiMove:visible').waitFor();
  await go('start');assert.equal(await p.locator('#start .photo i').count(),9);
  assert.equal(await p.locator('#screens').count(),0);
  const columns=()=>p.locator('#start article').evaluateAll(nodes=>new Set(nodes.slice(0,2).map(n=>n.offsetLeft)).size);
  assert.equal(await columns(),2);await p.locator('#layout').tap();assert.equal(await columns(),1);
  await p.locator('#layout').tap();assert.equal(await columns(),2);
  await go('help');const faq=p.locator('#help tbody tr:visible'),count=await faq.count();
  await p.fill('#faqSearch','白板');assert.ok(await faq.count()>0&&await faq.count()<count);
  await p.fill('#faqSearch','');assert.equal(await faq.count(),count);
  await go('versions');await p.keyboard.press('/');await p.locator('#find a').first().waitFor();
  await p.keyboard.press('Escape');assert.ok(await p.locator('#find').isHidden());
  await p.locator('#menu').tap();await p.locator('.rail a[href="#start"]').tap();
  await p.locator('#start:visible').waitFor();assert.equal(await p.locator('#menu').getAttribute('aria-expanded'),'false');
  console.log('OK illustrated cover, deferred gallery, AI filters, reading layout, FAQ, search and drawer');
  let photos=0;
  for(const id of pages){
   await go(id);await checkWidth(id);
   const n=await p.locator('main>section:visible .photo img').evaluateAll(async imgs=>{
    for(const img of imgs){img.loading='eager';await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error(img.alt)}return imgs.length;
   });photos+=n;
   if(id==='silk'){assert.ok(n>=26);await screenshot('teacher')}
  }
  console.log('OK',pages.length,'chapters,',photos,'pictures, internal links, offline navigation');
  await go('ai');await p.locator('#tasks [data-task=new]').tap();await p.selectOption('#type',{label:'填空题'});
  const fillPrompt=await p.locator('#prompt').textContent(),sample=fillPrompt.slice(fillPrompt.indexOf('题目\t正确答案\t题型'));
  assert.equal(sample.split('\n').length,5);assert.match(sample,/fēn fēn\t纷纷\t填空题/);
  const tidy=p.locator('#ai details').filter({has:p.locator('#input')});
  if(!await p.locator('#input').isVisible())await tidy.locator('summary').first().tap();
  await p.fill('#input',sample);assert.match(await p.locator('#checked').textContent(),/已整理 4 道题/);
  assert.equal((await p.locator('#out').textContent()).split('\n').slice(1).every(r=>r.split('\t')[6]==='填空题'),true);
  console.log('OK three-column fill prompt and answer checker');
  for(const [word,id] of [['抖音号','author'],['豆包','commands'],['下载指令','aiGet'],['导入题库指令','aiImport'],['联系作者','contactAuthor'],['赞赏作者','supportAuthor'],['二创','creation'],['iPad','mobilePlay'],['HTML 查看器','mobilePlay'],['备用方案','mobilePlay'],['快速迁移','aiMove'],['修复题库','aiFix'],['换装','silk'],['私人备份','silkSave'],['试衣间','silk'],['接回原衣橱','silkSave'],['机翼战机','silk'],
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
  await go('devices');await p.locator('.deviceLine a[href="#mobilePlay"]').tap();
  await p.waitForFunction(()=>location.hash==='#mobilePlay');
  const mobile=p.locator('#mobilePlay');
  assert.equal(await mobile.locator('.appleLocal .btn').getAttribute('href'),await p.locator('.deviceLine a[href$="/StarDuel-Offline.html"]').getAttribute('href'));
  assert.equal(await mobile.locator('.appleOnline .btn').getAttribute('href'),'https://hijiqimao.github.io/star-duel-classroom/');
  assert.match(await mobile.innerText(),/不会自动同步/);
  for(const id of ['aiGetText','aiMobileText'])assert.match(await p.locator('#'+id).textContent(),/StarDuel-Offline\.html[\s\S]*查看器[\s\S]*备用方案[\s\S]*Safari/);
  console.log('OK local HTML, Safari fallback and both teacher prompts');
  await go('versions');await p.locator('.aiDesk .aiDoor').tap();await p.waitForSelector('#commands:visible');
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.guideCopy=t}}}));
  const copy=async id=>{
   await p.locator(`[data-copy="${id}"]`).tap();
   const [text,actual]=await p.evaluate(id=>[document.getElementById(id).textContent,window.guideCopy],id);
   assert.ok(text.length>5&&actual===text,id);return actual;
  };
  const prompts=await p.locator('#commands [data-copy]').evaluateAll(nodes=>nodes.map(n=>n.dataset.copy));
  assert.equal(prompts.length,12);
  const copies=new Set();for(const id of prompts)copies.add(await copy(id));assert.equal(copies.size,prompts.length);
  const initial=await copy('aiMoveText');await p.locator('#movePaths summary').tap();
  const source=String.raw`D:\旧版 $& <示例>`,target=String.raw`E:\课堂\新游戏.zip`;
  await p.fill('#sourcePath',source);await p.fill('#targetPath',target);
  const changed=await copy('aiMoveText');assert.ok(changed.includes('旧版位置 = '+source+'\n新版来源 = '+target));
  assert.equal(await p.locator('#aiMoveText *').count(),0);assert.ok(!changed.includes('旧版位置 = 自动查找'));
  await go('carry');
  for(const way of ['folder','course','keep']){
   await p.locator(`#moveTabs [data-way="${way}"]`).tap();assert.equal(await copy('movePrompt'),changed);
  }
  await go('commands');await p.locator('#autoPaths').tap();assert.equal(await copy('aiMoveText'),initial);
  await p.locator('#movePaths summary').tap();await go('author');assert.equal(await copy('wechatId'),'Object_Yun');
  assert.equal(await copy('douyinId'),'24919747645');
  assert.equal(await copy('creditLine'),'《星穹对决》原作者 @Iced（抖音号 24919747645）\n个人主页 https://hijiqimao.github.io/');
  for(const qr of ['homeQR','contactQR','wechatPayQR','alipayQR']){
   const img=p.locator('#author #'+qr);await img.tap();await p.locator('dialog[open] img').waitFor();
   assert.ok((await p.locator('#cap').textContent()).includes(await img.getAttribute('alt')));
   assert.equal(await p.locator('dialog[open] img').getAttribute('alt'),await img.getAttribute('alt'));
   await p.locator('#exit').tap();
  }
  await go('commands');await p.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('disabled')};document.execCommand=()=>false});
  await p.locator('[data-copy="aiMoveText"]').tap();
  assert.equal(await p.evaluate(()=>getSelection().toString()),initial);
  await p.locator('#aiMove details').first().locator('summary').tap();
  console.log('OK 12 distinct commands, local path edits/reset, migration from three tabs, manual copy, author QR gallery and attribution');
  for(const width of [1280,768,390,320]){
   await p.setViewportSize({width,height:width>1000?720:800});
   for(const id of ['versions','devices','commands','author','modes','bank','settings','silk']){await go(id);await checkWidth(id)}
   if(width<800){
    await p.locator('#menu').tap();await p.locator('.rail a[href="#author"]').tap();
    await p.locator('#author:visible').waitFor();assert.equal(await p.evaluate(()=>scrollY),0);
    await p.locator('#q').tap();await p.locator('#q').fill('换装');await p.locator('#find a').first().tap();
    await p.locator('#silk:visible').waitFor();
   }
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
