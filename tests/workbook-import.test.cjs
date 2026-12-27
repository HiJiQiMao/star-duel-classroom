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

// The same file carries shared rich strings, inline runs and a plain roster.
test('Excel letter scripts survive the editor and workbench without changing a roster or a picture key',async()=>{
 const b=XLSX.utils.book_new();
 for(const name of ['题目','名单'])XLSX.utils.book_append_sheet(b,XLSX.utils.aoa_to_sheet([['Fx','xα','literal','','','','','Fx']]),name);
 const zip=XLSX.CFB.read(XLSX.write(b,{type:'buffer',bookType:'xlsx',bookSST:true}),{type:'buffer'});
 function edit(ending,fn){
  const part=zip.FileIndex[zip.FullPaths.findIndex(p=>p.endsWith(ending))];
  const src=Buffer.from(part.content).toString();const value=fn(src);assert.notEqual(src,value);
  part.content=Buffer.from(value);part.size=part.content.length;
 }
 edit('sharedStrings.xml',s=>s.replace('<t>Fx</t>','<r><t>F</t></r><r><rPr><vertAlign val="subscript"/></rPr><t>x</t></r>'));
 edit('sheet1.xml',s=>s.replace(/<c r="B1"[^>]*>.*?<\/c>/,'<c r="B1" t="inlineStr"><is><r><t>x</t></r><r><rPr><vertAlign val="superscript"/></rPr><t>α</t></r></is></c>'));
 const file=input(XLSX.CFB.write(zip,{type:'buffer',fileType:'zip'}));
 const [row]=await read(file,{});assert.equal(row[0],'F_{x}');assert.equal(row[1],'x^{α}');assert.equal(row[7],'Fx');
 assert.equal((await read(file,{},true))[0][0],'Fx');
 const {sheets}=await read(file,{},false,true);vm.runInNewContext(code+';applyMathRuns',{TextDecoder})(sheets[0]);
 assert.equal(sheets[0].rows[0][0],'F_{x}');assert.equal(sheets[0].rows[0][1],'x^{α}');assert.equal(sheets[1].rows[0][0],'Fx');
});
test('Excel scripts fall back on mismatched text and only produce escaped math markup',()=>{
 const math=vm.runInNewContext(code+';mathRuns');
 const xml='<r><t>a &amp; b</t></r><r><rPr><vertAlign val="subscript"/></rPr><t>&lt;i&gt;</t></r>';
 assert.equal(math(xml,'mismatch'),'mismatch');assert.equal(math(xml,'a & b<i>'),'a & b_{<i>}');
});
