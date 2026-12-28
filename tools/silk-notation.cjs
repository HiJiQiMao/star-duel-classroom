// Two real XLSX encodings, the normal worker and the fallback parser.
// Exercise both editing surfaces, exported text and the actual game board.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const launch=require('./silk-browser.cjs');
const [input='dist/index.html',out='dist/notation',channel='chrome']=process.argv.slice(2);
const key='starDuel.constellation.v1.local';
fs.mkdirSync(out,{recursive:true});
const fixture=String.raw`
import xlsxwriter as x
from pathlib import Path
import sys
for inline in [False,True]:
 book=x.Workbook(Path(sys.argv[1])/('inline.xlsx' if inline else 'shared.xlsx'),{'constant_memory':inline})
 ws=book.add_worksheet('上下标练习')
 sub=book.add_format({'font_script':2});sup=book.add_format({'font_script':1})
 ws.write_row(0,0,['题目','正确答案','干扰项1','干扰项2','干扰项3','解析'])
 ws.write_rich_string(1,0,'F',sub,'x',' + H',sub,'2','O + M',sup,'abc')
 ws.write_rich_string(1,1,'F',sub,'y')
 ws.write(1,2,'x_i');ws.write(1,3,'x_{abc}');ws.write(1,4,'H_2O');ws.write_rich_string(1,5,'a',sub,'n',' = 3')
 ws.write_row(2,0,['题二','x^2','z_1','x_n','y_{max}','OK'])
 book.close()

`;
execFileSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['-X','utf8','-c',fixture,out],{windowsHide:true});
async function exercise(browser,inline){
 // On macOS End can scroll the page without moving a textarea's caret.
 async function append(field,text){
  await field.focus();
  await field.evaluate(el=>el.setSelectionRange(el.value.length,el.value.length));
  await field.pressSequentially(text);
 }
 const p=await launch.page(browser,{viewport:{width:1280,height:720},offline:true,reducedMotion:'reduce',acceptDownloads:true});
 const issues=[];p.setDefaultTimeout(14500);p.on('pageerror',e=>issues.push(e.stack.slice(0,260)));
 p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url().slice(0,90))});p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,132))});
 await p.addInitScript(({key,inline})=>{
  if(inline)Object.defineProperty(window,'Worker',{value:undefined,configurable:true});
  else {window.workers=0;const Old=window.Worker;window.Worker=function(...args){workers++;return new Old(...args)}}
  localStorage.setItem(key,JSON.stringify({music:false,sound:false,history:[],current:'demo',decks:[{name:'起始',id:'demo',tag:'数学',list:[['a','1','2'],['b','2','1']]}],teams:[{name:'一',hero:'nova00',members:[]},{name:'二',hero:'nova03',members:[]}],silkRules:{kind:'duel',goal:1,timer:90,order:true}}));
 },{key,inline});
 const act=(a,v)=>p.locator(`[data-do="${a}"]`+(v==null?'':`[data-v="${v}"]`)).first().click();
 const prep=a=>p.locator(`#prepHost [data-a="${a}"]:visible`).first().click();
 const state=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const save=async n=>{await p.fill('#deckName',n);await act('saveDeck');await p.locator('#modal.htmlReminder .dialogFoot [data-do=close]').click()};
 const upload=async file=>{
  await act('silkBank');await act('newDeck');await p.setInputFiles('#file',file);
  await p.waitForFunction(()=>document.querySelector('#raw').value.includes('题二'));
  assert.match(await p.inputValue('#raw'),/F_\{x\} \+ H_\{2\}O \+ M\^\{abc\}/);
 };
 try{
  await p.goto(pathToFileURL(path.resolve(input)).href);await act('enterGame');await act('silkSetup');
  await upload(path.resolve(out,inline?'inline.xlsx':'shared.xlsx'));
  assert.equal(await p.evaluate(()=>!!window.workers),!inline);
  assert.match(await p.inputValue('#raw'),/F_\{y\}.*a_\{n\}/);await save('公式练习');
  await act('silkBank');await p.locator('#vList sub').first().waitFor();assert.equal(await p.locator('#vList sup').first().innerText(),'abc');
  await act('editQuestion',0);const f=p.locator('#qField0');await append(f,' + Fnet');
  await f.evaluate(el=>el.setSelectionRange(el.value.length-3,el.value.length));await p.locator('[data-math]').filter({hasText:'下标'}).click();
  assert.match(await f.inputValue(),/F_\{net\}$/);assert.equal(await p.locator('#mathPreview sub').last().innerText(),'net');
  await p.locator('[data-math]').filter({hasText:'上标'}).click();await p.keyboard.insertText('k');assert.match(await f.inputValue(),/\^\{k\}$/);
  await act('saveQuestion');await p.locator('#vList sup').filter({hasText:'k'}).first().waitFor();
  const task=p.waitForEvent('download');await act('deckCSV');const csv=await task;
  const text=fs.readFileSync(await csv.path(),'utf8');assert.match(text,/F_\{net\}\^\{k\}/);await csv.delete();
  await act('useDeck');await upload({name:'再次导入.csv',mimeType:'text/csv',buffer:Buffer.from(text)});await save('重读公式');
  await act('silkPrepare');await p.locator('#prepHost #sheet .question sub').first().waitFor();
  await prep('edit');const note=p.locator('#prepHost #q5');await append(note,' + v');
  await p.locator('#prepHost [data-script="_"]').click();await p.keyboard.insertText('t');assert.match(await note.inputValue(),/v_\{t\}$/);
  assert.equal(await p.locator('#prepHost #scriptPreview sub').last().innerText(),'t');await prep('commit');await prep('try');await prep('reveal');
  await p.locator('#prepHost .present sub').filter({hasText:'net'}).first().waitFor();await prep('back');await prep('game');
  await p.locator('.silkSetup').waitFor();const data=await state();assert.equal(data.history.length,0);assert.match(data.decks.find(d=>d.id===data.current).list[0][5],/v_\{t\}$/);
  await act('silkSettings');await p.locator('input[data-silk-rule=order]').check();await act('silkApply');await act('silkStart');await act('silkGo');await p.locator('#silkLane0 h2 sub').first().waitFor();
  assert.deepEqual(await p.locator('#silkLane0 h2 sub').allInnerTexts(),['x','2','net']);assert.deepEqual(await p.locator('#silkLane0 h2 sup').allInnerTexts(),['abc','k']);
  await p.locator('#silkLane0 .silkOption sub').filter({hasText:'y'}).click();await p.locator('#silkLane0 .silkRight').waitFor();
  assert.deepEqual(issues,[]);console.log('OK',inline?'inlineStr, main thread':'shared strings, worker','XLSX → bank → editor → CSV → reimport → prepare → board');
 }catch(e){console.error(issues);console.log((await p.locator('body').innerText()).slice(-250));await p.screenshot({path:path.join(out,'fail.jpg'),quality:85});throw e}
 finally{await p.context().close()}
}
(async()=>{const b=await launch(channel);try{for(const inline of [false,true])await exercise(b,inline)}finally{await b.close()}})().catch(e=>{console.error(e.stack.slice(0,820));process.exitCode=1});
