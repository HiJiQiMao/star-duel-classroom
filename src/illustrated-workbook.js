// Build the illustrated sheet in a short-lived worker. Only the original bytes
// referenced by the exported rows cross the boundary, never classroom state.
function exportedPictures(rows,images){
 const selected=new Map(),references=new Map(),missing=new Set();
 let bytes=0;
 for(let i=1;i<rows.length;i++){
  const name=rows[i][7];if(!name)continue;
  let source;try{source=images?.[name]}catch{}
  if(typeof source!=='string'||!/^data:image\/(png|jpeg|webp);base64,/.test(source)){missing.add(name);continue}
  if(!selected.has(source)){
   bytes+=(source.length-source.indexOf(',')-1)*.75-(source.endsWith('==')?2:source.endsWith('=')?1:0);
   selected.set(source,selected.size);
  }
  references.set(i,selected.get(source));
 }
 return {sources:[...selected.keys()],references,missing,bytes};
}
// The sheet contains no hyperlinks or other objects. All filenames and XML
// attributes below are internal identifiers. Teachers' text stays in cells.
// Some offline engines expose createImageBitmap in workers but cannot read
// a Blob there. Decode the original data URLs in the document on those
// engines, one at a time. Only a pair of numbers per distinct image is sent
// alongside the original bytes. Sheet creation stays in the worker.
async function sheetPictureSizes(sources){
 const sizes=[];
 for(const source of sources){
  const image=new Image();image.decoding='async';
  try{
   image.src=source;await image.decode();
   if(!image.naturalWidth||!image.naturalHeight)throw Error('图片尺寸无效');
   sizes.push([image.naturalWidth,image.naturalHeight]);
  }finally{image.removeAttribute('src')}
 }
 return sizes;
}
async function illustratedWorkbook(api,rows,sources,references,sizes){
 const enc=new TextEncoder(),dec=new TextDecoder();
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const drawing='http://schemas.openxmlformats.org/drawingml/2006/';
 const rels=links=>xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+links+'</Relationships>';
 const book=api.utils.book_new(),sheet=api.utils.aoa_to_sheet(rows);
 sheet['!cols']=[45,26,18,18,18,40,16,53].map(wch=>({wch}));
 sheet['!rows']=rows.map((row,i)=>({hpt:references.has(i)?146:i?24:28}));
 api.utils.book_append_sheet(book,sheet,'题库');
 const C=api.CFB,zip=C.read(new Uint8Array(api.write(book,{type:'array',bookType:'xlsx'})),{type:'array'});
 function edit(name,change){
  const part=C.find(zip,name);if(!part)throw Error('表格结构不完整');
  part.content=enc.encode(change(dec.decode(part.content)));part.size=part.content.length;
 }
 function add(path,data){C.utils.cfb_add(zip,path,typeof data==='string'?enc.encode(data):data,{unsafe:true})}
 const extensions=new Set(),dimensions=[],links=[];
 for(const [i,source] of sources.entries()){
  const comma=source.indexOf(','),format=source.slice(11,source.indexOf(';'));
  if(!['png','jpeg','webp'].includes(format))throw Error('图片格式不支持');
  const body=source.slice(comma+1);
  let bytes;
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(body);
  else{const s=atob(body);bytes=new Uint8Array(s.length);for(let p=0;p<s.length;p++)bytes[p]=s.charCodeAt(p)}
  let w,h;
  if(sizes)[w,h]=sizes[i];
  else{
   let image;
   try{image=await createImageBitmap(new Blob([bytes],{type:'image/'+format}))}
   catch{throw Error('sheet-image-decoder')}
   w=image.width;h=image.height;image.close();
  }
  if(!w||!h)throw Error('图片尺寸无效');
  const scale=Math.min(280/w,161/h);
  dimensions.push([Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))]);
  extensions.add(format);
  const filename=`picture${i+1}.${format}`;
  add('xl/media/'+filename,bytes);
  links.push(`<Relationship Id="rId${i+1}" Type="${office}/image" Target="../media/${filename}"/>`);
 }
 const anchors=[];
 for(const [row,i] of references){
  const [width,height]=dimensions[i];
  anchors.push(`<xdr:oneCellAnchor><xdr:from><xdr:col>7</xdr:col><xdr:colOff>95250</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>247650</xdr:rowOff></xdr:from><xdr:ext cx="${width*9525}" cy="${height*9525}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${row}" name="Picture ${row}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i+1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`);
 }
 add('xl/drawings/drawing1.xml',xml+`<xdr:wsDr xmlns:xdr="${drawing}spreadsheetDrawing" xmlns:a="${drawing}main" xmlns:r="${office}">${anchors.join('')}</xdr:wsDr>`);
 add('xl/drawings/_rels/drawing1.xml.rels',rels(links.join('')));
 add('xl/worksheets/_rels/sheet1.xml.rels',rels(`<Relationship Id="rId1" Type="${office}/drawing" Target="../drawings/drawing1.xml"/>`));
 edit('sheet1.xml',text=>text.replace('</worksheet>','<drawing r:id="rId1"/></worksheet>'));
 edit('[Content_Types].xml',text=>{
  const parts=[...extensions].filter(ext=>!text.includes(`Extension="${ext}"`)).map(ext=>`<Default Extension="${ext}" ContentType="image/${ext}"/>`);
  return text.replace('<Override ',parts.join('')+'<Override ').replace('</Types>','<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
 });
 return new Uint8Array(C.write(zip,{fileType:'zip',type:'array'}));
}
async function writeIllustratedFile(rows,{sources,references}){
 const workerImages=typeof createImageBitmap==='function'&&typeof OffscreenCanvas==='function';
 const sizes=workerImages?undefined:await sheetPictureSizes(sources);
 const fallback=async()=>{
  if(typeof sheetAPI!=='function')throw Error('请从工作台的课堂战报中导出');
  return illustratedWorkbook(sheetAPI(),rows,sources,references,sizes||await sheetPictureSizes(sources));
 };
 if(typeof Worker==='undefined')return fallback();
 const library=document.getElementById('sheet')?.textContent||window.starDuelPages?.writer?.();
 if(!library)return fallback();
 const code=[library,'\n;',illustratedWorkbook.toString(),`\nonmessage=async e=>{
  try{const file=await illustratedWorkbook(XLSX,...e.data);postMessage(file,[file.buffer])}
  catch(error){postMessage(error?.message==='sheet-image-decoder'?'dimensions':null)}
 }`];
 let worker,url,timer;
 try{
  url=URL.createObjectURL(new Blob(code,{type:'text/javascript'}));worker=new Worker(url);
 }catch{if(url)URL.revokeObjectURL(url);return fallback()}
 try{
  const request=dimensions=>new Promise(resolve=>{
   timer=setTimeout(()=>resolve(null),45000);
   worker.onmessage=e=>resolve(e.data);worker.onerror=e=>{e.preventDefault();resolve(null)};
   worker.onmessageerror=()=>resolve(null);worker.postMessage([rows,sources,references,dimensions]);
  });
  let bytes=await request(sizes);
  // Some browsers implement both APIs on the main thread only. Retry that
  // specific decode failure once. A timeout or writer failure must stop.
  if(bytes==='dimensions'&&!sizes){clearTimeout(timer);bytes=await request(await sheetPictureSizes(sources))}
  if(!bytes?.byteLength)throw Error('带图表格未完成');
  return bytes;
 }finally{clearTimeout(timer);worker.terminate();URL.revokeObjectURL(url)}
}
let writingQuestions=false;
async function saveQuestionTable(name,rows,images,plainCSV=false){
 if(writingQuestions)return say('正在整理原图，请稍候');
 if(!rows.some((r,i)=>i&&r[7])){
  if(!plainCSV&&typeof exportWorkbook==='function')exportWorkbook(name,rows);else csv(name,rows);
  return;
 }
 const plan=exportedPictures(rows,images);
 if(plan.missing.size)return say(`有 ${plan.missing.size} 张原图暂时无法读取。请检查原题库或重新连接存储设备后再导出。`,6000);
 const limit=16*1024*1024;
 // Preserve originals if a sheet would exceed the game's own XLSX import limit.
 function saveDeckFile(reason){
  if(rows.length<3)return say(reason+'。只有一道错题，请在备课室打开原题，加入另一道题后导出课件。',7500);
  const list=rows.slice(1),pictures=Object.fromEntries([...plan.references].map(([row,i])=>[rows[row][7],plan.sources[i]]));
  const json=JSON.stringify({rules:{},deck:{name,list,images:pictures}});
  if(new Blob([json]).size>96*1024*1024)return say('题图总量过大，请在备课室分成多个题库后再导出。',6500);
  download(name+'.json',json,'application/json');say(reason+'。已改为带原图的 JSON 课件，用「题库 → 导入课件」打开。',8200);
 }
 if(plan.bytes>limit)return saveDeckFile('图片合计超过表格导入上限');
 writingQuestions=true;say(`正在整理 ${plan.sources.length} 张原图…`,45000);
 try{
  const bytes=await writeIllustratedFile(rows,plan);
  if(bytes.byteLength>limit&&rows.length>2)return saveDeckFile('表格超过 16 MB');
  download(name+'.xlsx',bytes,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const hint=bytes.byteLength>limit?'文件大于 16 MB，可用 Excel 查看。':rows.length===2?'只有一道题，请追加到已有题库。':'可直接导入游戏。';
  say('已导出带原图的 Excel。'+hint,5200);
 }catch{saveDeckFile('这台设备未能生成带图 Excel')}
 finally{writingQuestions=false}
}
