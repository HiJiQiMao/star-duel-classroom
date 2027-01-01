'use strict';
// Run against the actual offline document. Only synthetic rosters and isolated
// browser profiles are used. No teacher data is read and no server is needed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),launch=require('./silk-browser.cjs');
const X=require('../src/xlsx.full.min.js');
const [file='dist/index.html',out='dist/group-migration',channel='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local',errors=[],url=pathToFileURL(path.resolve(file)).href;
const expected=[{name:'星辰组',members:['小林·01','小宁']},{name:'月光组',members:['小林·03','小周']}];
fs.mkdirSync(out,{recursive:true});
function fixture(){
 const wb=X.utils.book_new(),sheet=X.utils.aoa_to_sheet([
  ['姓名','学号','组别'],['小林','01','星辰组'],['小宁','02',''],['小林','03','月光组'],['小周','04','']
 ]);
 sheet['!merges']=['C2:C3','C4:C5'].map(X.utils.decode_range);
 X.utils.book_append_sheet(wb,sheet,'名单');
 return {name:'示例班.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  buffer:Buffer.from(X.write(wb,{type:'buffer',bookType:'xlsx'}))};
}
async function run(){
 const browser=await launch(channel);
 let p;
 const el=s=>p.locator(s),button=id=>el(`button[data-do="${id}"]:visible`).first();
 const click=id=>button(id).click();
 const state=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const shot=label=>p.screenshot({path:path.join(out,label+'.png'),animations:'disabled'});
 const closeNotice=async()=>{if(await el('#modal.htmlReminder[open]').count())await click('close')};
 async function open(target=url){
  if(p)await p.context().close();
  p=await launch.page(browser,{acceptDownloads:true,offline:true,viewport:{width:1280,height:720},reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url().slice(0,120))});
  await p.goto(target,{timeout:60000});
  if(target===url)await click('enterGame');
 }
 async function download(action,name){
  const done=p.waitForEvent('download',{timeout:50000});
  await action();const d=await done,filename=path.resolve(out,name);
  await d.saveAs(filename);await d.delete();return filename;
 }
 async function inspect(groups=expected){
  await click('classGroups');await el('[data-gname="0"]').waitFor();
  const actual=await p.evaluate(()=>Array.from(document.querySelectorAll('[data-gname]'),(node,i)=>({
   name:node.value,members:document.querySelector(`[data-gmems="${i}"]`).value.split('\n')
  })));
  assert.deepEqual(actual,groups);await click('close');
 }
 async function saveRoster(){
  await click('saveClass');await closeNotice();await el('#classChoice').waitFor();
 }
 async function paste(text){
  await click('newClass');await el('#pasteClass').fill(text);await click('pasteClass');await el('#className').waitFor();
 }
 async function pack(names,filename){
  await click('packClasses');await el('#exportKind').selectOption('json');
  if(names)await el('#withClasses').check();
  return download(()=>click('exportGame'),filename);
 }
 try{
  await open();await click('classroomList');await el('#classFile').setInputFiles(fixture());
  await el('#groupColumn').waitFor();assert.equal(await el('#groupColumn').inputValue(),'2');
  assert.equal(await el('#groupPreview>div').count(),2);await shot('merged');
  await saveRoster();await inspect();
  const first=(await state()).classes[0],table=await download(()=>click('exportGroups'),'groups.xlsx');
  const sheet=X.read(fs.readFileSync(table));
  assert.deepEqual(X.utils.sheet_to_json(sheet.Sheets[sheet.SheetNames[0]],{header:1}),
   [['姓名','小组'],...expected.flatMap(g=>g.members.map(n=>[n,g.name]))]);
  console.log('PASS merged Excel group cells, leading zeroes, namesakes, Excel export');
  await paste('姓名\t分组\n小甲\t甲组\n小乙\t乙组\n小丙\t');
  assert.equal(await button('saveClass').isDisabled(),true);assert.match(await el('#rosterInfo').innerText(),/第 4 行/);
  await el('#groupColumn').selectOption('-1');assert.equal(await button('saveClass').isDisabled(),false);
  await click('close');await paste('姓名\t小组\n小甲\t甲组\n小乙\t乙组');
  await el('#className').fill('另一个班');await saveRoster();
  const second=[{name:'甲组',members:['小甲']},{name:'乙组',members:['小乙']}];
  await inspect(second);await el('#classChoice').selectOption('0');await inspect();
  await el('#classFile').setInputFiles(table);await button('updateGroups').waitFor();
  await el('#className').fill('示例班');assert.equal(await button('saveClass').isDisabled(),true);
  await click('updateGroups');await click('close');await button('updateGroups').waitFor();await shot('update');
  await click('updateGroups');await click('yes');await inspect();
  assert.deepEqual((await state()).classes[0],first);assert.equal((await state()).classes.length,2);
  const anonymous=await pack(false,'anonymous.json');
  const text=fs.readFileSync(anonymous,'utf8');assert.doesNotMatch(text,/小林|星辰组|示例班|fixedGroups/);
  const json=await pack(true,'named.json'),data=JSON.parse(fs.readFileSync(json,'utf8'));
  assert.deepEqual(data.roster.classes.map(c=>c.fixedGroups),[expected,second]);
  assert.doesNotMatch(JSON.stringify(data.roster),/played|away|progress|record/);
  console.log('PASS group-only update, cancellation, blanks, separate classes, privacy');
  await open();await click('library');await el('#course').setInputFiles(json);await click('yes');await closeNotice();
  assert.notEqual((await state()).classes[0].id,first.id);await click('classroomList');await inspect();
  await el('#classChoice').selectOption('1');await inspect(second);await click('close');
  const before=await state();
  await click('library');await el('#course').setInputFiles(json);await el('#courseReplaceClasses').waitFor();
  assert.equal(await el('#courseReplaceClasses').isChecked(),false);await click('yes');await closeNotice();
  const keep=await state();assert.deepEqual(keep.classes,before.classes);assert.deepEqual(keep.groups,before.groups);
  await click('silkSetup');await click('silkArchive');
  await el('#silkBoardClass').selectOption('0');
  const backup=await download(async()=>{await click('silkBackup');await click('yes')},'private.json');
  assert.deepEqual(JSON.parse(fs.readFileSync(backup,'utf8')).fixedGroups,expected);
  await open();await click('silkSetup');await click('silkArchive');
  await el('#silkPrivateFile').setInputFiles(backup);await click('yes');await el('#modal[open]').waitFor({state:'hidden'});
  const recovered=await state();
  assert.deepEqual(recovered.groups.map(({name,members})=>({name,members})),expected);
  assert.ok(recovered.groups.every(g=>g.classId===recovered.classes[0].id));
  console.log('PASS fresh class IDs, default keep-local import, private backup and restore');
  // A teacher may have reordered both the groups and the members independently
  // of the original class list. The migration helper must retain both orders.
  const reordered=expected.slice().reverse().map(g=>({...g,members:g.members.slice().reverse()}));
  data.roster.classes[0].fixedGroups=reordered;
  const manualSource=path.resolve(out,'reordered.json');
  fs.writeFileSync(manualSource,JSON.stringify(data));
  await open(pathToFileURL(path.resolve('使用手册.html')).href+'#moveTool');
  await el('#moveFiles').setInputFiles(manualSource);
  const tsv=await download(()=>el('#moveList button').filter({hasText:'下载班级名单'}).first().click(),'class.tsv');
  await open();await click('classroomList');await el('#classFile').setInputFiles(tsv);
  await saveRoster();await inspect(reordered);
  console.log('PASS guide TSV round trip keeps custom group and member order');
  // The class list is A,B,C while the last three saved groups are A,C,B.
  // Deleting A should select B, even after updating B and undoing the deletion.
  await open();await click('classroomList');
  const tableFor=(id,prefix='')=>'姓名\t小组\n'+id+'甲\t'+prefix+id+'一组\n'+id+'乙\t'+prefix+id+'二组';
  for(const id of 'ABC'){
   await paste(tableFor(id));await el('#className').fill(id+'班');await saveRoster();
  }
  const regroup=async(id,prefix='')=>{
   await el('#classChoice').selectOption('0');await paste(tableFor(id,prefix));
   await click('updateGroups');await click('yes');await el('#classChoice').waitFor();
  };
  const removeCurrent=async()=>{
   await click('classDeletes');await click('deleteClass');await click('yes');await el('#classChoice').waitFor();
  };
  await regroup('A');await removeCurrent();
  const deleted=await state();
  assert.equal(deleted.lastClass,deleted.classes[0].id);
  assert.equal(deleted.groups[0].name,'B一组');
  assert.deepEqual(deleted.groupSets.map(set=>set[0].name),['C一组']);
  await regroup('B','新');await click('undoClasses');await el('#classChoice').waitFor();
  const restored=await state();
  assert.equal(restored.groups[0].name,'A一组');
  assert.deepEqual(restored.groupSets.map(set=>set[0].name).sort(),['C一组','新B一组']);
  await removeCurrent();await click('close');
  await el('[data-do=mode][data-v=classic]').first().click();await click('luckyHub');
  await el('#rwSrcSel').selectOption('group:0');
  assert.deepEqual(await el('#rwTargetSel option').allTextContents(),['B甲']);
  console.log('PASS deletion selects matching teams, undo preserves subsequent edits, draw uses the selected class');
  assert.deepEqual(errors,[]);console.log('PASS no network or runtime errors');
 }catch(e){
  if(p&&!p.isClosed())await shot('failure').catch(()=>{});
  console.error(errors);throw e;
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
