'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const XLSX=require('../src/xlsx.full.min.js');
const code=fs.readFileSync(path.join(__dirname,'../src/illustrated-workbook.js'),'utf8');
const load=extra=>vm.runInNewContext(code+'\n({exportedPictures,illustratedWorkbook,saveQuestionTable})',{TextDecoder,TextEncoder,atob,Blob,...extra});
const header=['题目','正确答案','干扰项1','干扰项2','干扰项3','解析','题型','配图'];
const rows=[header,['=1+1','C','','','','面积','整题截图','图.png'],['题目 2','对','','','','','判断题',''],['题目 3','A','','','','','整题截图','图.png'],['题目 4','B','','','','','整题截图','原图.jpg']];
const images={'图.png':'data:image/png;base64,AAMCBQ==','原图.jpg':'data:image/jpeg;base64,AAAA/w=='};

test('Picture workbook stores each original once and anchors pictures only to the matching H cells',async()=>{
 let decoded=0,closed=0;
 const api=load({createImageBitmap:async src=>{decoded++;assert.equal(src.size,4);return {width:1600,height:900,close(){closed++}}}});
 const plan=api.exportedPictures(rows,{...images,get 'unused.png'(){assert.fail('unrelated picture was read')}});
 assert.deepEqual(Array.from(plan.references,row=>[...row]),[[1,0],[3,0],[4,1]]);assert.equal(plan.missing.size,0);
 const bytes=await api.illustratedWorkbook(XLSX,rows,plan.sources,plan.references);
 assert.equal(decoded,2);assert.equal(closed,2);
 const book=XLSX.read(bytes,{type:'array',bookFiles:true});
 assert.deepEqual(XLSX.utils.sheet_to_json(book.Sheets['题库'],{header:1}),rows);
 assert.equal(book.Sheets['题库'].A2.f,undefined);
 const content=f=>Buffer.from(book.files[f].content);
 assert.deepEqual(content('xl/media/picture1.png'),Buffer.from([0,3,2,5]));
 assert.deepEqual(content('xl/media/picture2.jpeg'),Buffer.from([0,0,0,255]));
 assert.equal(Object.keys(book.files).filter(k=>k.startsWith('xl/media/')).length,2);
 const doc=content('xl/drawings/drawing1.xml').toString();
 assert.deepEqual(Array.from(doc.matchAll(/<xdr:col>(\d+)<\/xdr:col>.*?<xdr:row>(\d+)<\/xdr:row>.*?r:embed="(rId\d+)"/g),m=>m.slice(1)),[['7','1','rId1'],['7','3','rId1'],['7','4','rId2']]);
 const types=content('[Content_Types].xml').toString();
 for(const mime of ['image/png','image/jpeg','application/vnd.openxmlformats-officedocument.drawing+xml'])assert.ok(types.includes(mime));
 assert.ok(content('xl/worksheets/_rels/sheet1.xml.rels').toString().includes('../drawings/drawing1.xml'));
 assert.ok(content('xl/drawings/_rels/drawing1.xml.rels').toString().includes('../media/picture2.jpeg'));
});

test('A missing picture is reported and cannot quietly become a filename-only export',async()=>{
 const messages=[];const api=load({say:msg=>messages.push(msg),download:()=>assert.fail('missing original')});
 await api.saveQuestionTable('数学',rows,{...images,get '原图.jpg'(){throw Error('disk unavailable')}});
 assert.match(messages[0],/1 张原图暂时无法读取/);
});

test('A partial worker graphics implementation can export the original images using document dimensions',async()=>{
 const checked=[],removed=[],saved=[];
 class Image{
  async decode(){checked.push(this.src);this.naturalWidth=480;this.naturalHeight=240}
  removeAttribute(k){assert.equal(k,'src');removed.push(this.src)}
 }
 const api=load({Image,sheetAPI:()=>XLSX,say(){},download:(name,bytes)=>saved.push({name,bytes}),
  createImageBitmap:()=>assert.fail('Blob decoding is not available off thread')});
 await api.saveQuestionTable('纸上问答',rows,images);
 assert.equal(saved.length,1);assert.equal(saved[0].name,'纸上问答.xlsx');
 assert.deepEqual(checked,Object.values(images));assert.deepEqual(removed,checked);
 const book=XLSX.read(saved[0].bytes,{type:'array',bookFiles:true});
 assert.deepEqual(Buffer.from(book.files['xl/media/picture1.png'].content),Buffer.from([0,3,2,5]));
 assert.match(Buffer.from(book.files['xl/drawings/drawing1.xml'].content).toString(),/cx="2667000" cy="1333500"/);
});

test('When the writer is unavailable the independent JSON contains just the selected bank and used pictures',async()=>{
 const saves=[];const api=load({say(){},sheetAPI(){throw Error('offline')},download:(...args)=>saves.push(args)});
 await api.saveQuestionTable('课堂错题',rows,{...images,'其他班级.png':'data:image/png;base64,AAAA'});
 assert.equal(saves.length,1);assert.equal(saves[0][0],'课堂错题.json');
 assert.deepEqual(JSON.parse(saves[0][1]),{rules:{},deck:{name:'课堂错题',list:rows.slice(1),images}});
});

test('When a worker cannot decode a picture, retry once with dimensions and release the worker and URL',async()=>{
 const messages=[],saved=[],released=[];
 class Image{async decode(){this.naturalWidth=320;this.naturalHeight=180}removeAttribute(){}}
 class Worker{
  postMessage(input){messages.push(input[3]);this.onmessage({data:input[3]?Uint8Array.of(1,2,3):'dimensions'})}
  terminate(){released.push('terminated')}
 }
 const api=load({Image,Worker,OffscreenCanvas:class{},createImageBitmap:async()=>{},setTimeout,clearTimeout,
  URL:{createObjectURL(){return 'blob:worker'},revokeObjectURL(url){released.push(url)}},
  document:{getElementById(){return {textContent:'placeholder'}}},say(){},download:name=>saved.push(name)});
 await api.saveQuestionTable('配图',rows,images);
 assert.equal(messages.length,2);assert.equal(messages[0],undefined);
 assert.deepEqual(Array.from(messages[1],size=>[...size]),[[320,180],[320,180]]);
 assert.deepEqual(saved,['配图.xlsx']);assert.deepEqual(released,['terminated','blob:worker']);
});

test('Text-only deck and review keep the usual CSV and workbook formats',async()=>{
 const files=[],api=load({csv:()=>files.push('csv'),exportWorkbook:()=>files.push('xlsx')});
 await api.saveQuestionTable('课堂',[header,rows[2]],images,true);
 await api.saveQuestionTable('重练',[header,rows[2]],images);
 assert.deepEqual(files,['csv','xlsx']);
});
