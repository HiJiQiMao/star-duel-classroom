'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const XLSX=require('../src/xlsx.full.min.js');
const code=fs.readFileSync(path.join(__dirname,'../src/workbook.js'),'utf8');
const read=vm.runInNewContext(code+'\nimportRows',{XLSX,TextDecoder});
const input=(bytes,name='测试.xlsx')=>({name,arrayBuffer:async()=>Uint8Array.from(bytes).buffer});

test('An invalid XLSX never becomes a text roster, question bank or preparation sheet',async()=>{
 for(const bytes of [[],[80,75,3,4],Buffer.from('姓名\n测试同学'),Buffer.alloc(1024)]){
  for(const [roster,prep] of [[true,false],[false,false],[false,true]]){
   await assert.rejects(read(input(bytes,'坏文件.XLSX'),{},roster,prep),/无法识别 XLSX/);
  }
 }
});

test('Excel imports still accept XLSX and legacy XLS through the main-thread fallback',async()=>{
 const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['姓名'],['示例甲'],['示例乙']]),'名单');
 for(const bookType of ['xlsx','xls']){
  const file=input(XLSX.write(book,{type:'buffer',bookType}),'名单.'+bookType);
  const rows=await read(file,{},true);
  assert.equal(rows[2][0],'示例乙');
  assert.equal((await read(file,{},false,true)).sheets[0].rows[1][0],'示例甲');
  assert.equal(await read(file,{aborted:true}),undefined);
 }
});

test('The editor reads only the first sheet while preparation still merges visible worksheets',async()=>{
 const book=XLSX.utils.book_new();
 for(const title of ['第一章','隐藏的答案','第二章']){
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['题目','正确答案'],['题目内容',title]]),title);
 }
 XLSX.utils.book_set_sheet_visibility(book,1,1);
 const file=input(XLSX.write(book,{type:'buffer',bookType:'xlsx'}));
 const labels=v=>Array.from(v.sheets,s=>s.label);
 assert.deepEqual(labels(await read(file,{},false,'first')),['第一章']);
 assert.deepEqual(labels(await read(file,{},false,true)),['第一章','第二章']);
});

test('Preparation keeps local image positions and drawing relationships without copying the whole grid',()=>{
 const sheet=vm.runInNewContext(code+'\npreparationSheets',{TextDecoder});
 const xml='<worksheet><sheetData><row r="2"><c vm="4" r="H2" t="e"><v>#VALUE!</v></c>'+
  '<c r="A2" vm="8"/><c r="I24" t="e" vm="12"/><c r="G9" vm="5"/></row></sheetData>'+
  '<drawing r:id="rId2"/></worksheet>';
 const zip={
  'xl/metadata.xml':'<metadata/>','xl/worksheets/sheet1.xml':xml,'xl/drawings/drawing1.xml':'<drawing/>',
  'xl/richData/richValueRel.xml':'<richValueRels/>','xl/media/photo.jpeg':'original','xl/styles.xml':'ignore'
 };
 const book={SheetNames:[],files:Object.fromEntries(Object.entries(zip).map(([k,v])=>[k,{content:Buffer.from(v)}]))};
 const {art}=sheet({read:()=>book},[],true);
 assert.deepEqual(JSON.parse(JSON.stringify(art.get('xl/worksheets/sheet1.xml#cells'))),[[1,7,4],[23,8,12]]);
 assert(!art.get('xl/worksheets/sheet1.xml').includes('sheetData'));assert.match(art.get('xl/worksheets/sheet1.xml'),/drawing/);
 assert.equal(art.get('xl/media/photo.jpeg').toString(),'original');assert(!art.has('xl/styles.xml'));
});
