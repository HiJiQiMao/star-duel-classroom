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
