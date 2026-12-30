// The workbook parser stays inert on the cover and throughout a normal match.
// Offline exports include the original source, never a live Worker or a blob URL.
function sheetAPI(){
 if(typeof XLSX!=='undefined')return XLSX;
 const script=document.createElement('script');
 script.textContent=document.getElementById('sheet').textContent;
 try{document.head.append(script)}finally{script.remove()}
 if(typeof XLSX==='undefined')throw Error('表格组件启动失败，请使用 CSV 格式');
 return XLSX;
}
// Retain only superscript and subscript runs. Never turn workbook XML
// into HTML. On any mismatch use the original SheetJS display value.
function mathRuns(xml,plain){
 if(typeof xml!=='string'||!xml.includes('vertAlign')||typeof plain!=='string'||plain.length>12000)return plain;
 const symbols={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
 const text=t=>t.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g,(entity,k)=>{
  if(k[0]!=='#')return symbols[k];
  const n=k[1]==='x'?parseInt(k.slice(2),16):Number(k.slice(1));
  return n<=0x10ffff?String.fromCodePoint(n):entity;
 }).replace(/_x([a-f0-9]{4})_/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)));
 let raw='',formatted='';
 for(const part of xml.matchAll(/<(?:[\w.-]+:)?r(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?r\s*>/g)){
  const t=part[1].match(/<(?:[\w.-]+:)?t(?:\s[^>]*)?>([^<]*)<\/(?:[\w.-]+:)?t\s*>/);
  if(!t)continue;
  const v=text(t[1]),align=part[1].match(/<(?:[\w.-]+:)?vertAlign\s[^>]*?\bval\s*=\s*["'](sub|super)script["']/);
  raw+=v;
  formatted+=align&&v&&!/[{}]/.test(v)?(align[1]==='sub'?'_':'^')+'{'+v+'}':v;
 }
 return raw===plain?formatted:plain;
}
// SheetJS retains shared-string runs on cell.r, but drops inline runs.
// Match the real sheet relationship, including reordered and hidden sheets.
function inlineRuns(book,index){
 const files=book.files,id=book.Workbook?.Sheets?.[index]?.id;
 if(!files||!id)return;
 const read=path=>files[path]?.content?new TextDecoder().decode(files[path].content):'';
 const rels=read('xl/_rels/workbook.xml.rels');
 for(const [tag] of rels.matchAll(/<(?:[\w.-]+:)?Relationship\s[^>]*>/g)){
  if(tag.match(/\bId\s*=\s*["']([^"']+)/)?.[1]!==id||/\bTargetMode\s*=/.test(tag))continue;
  const file=tag.match(/\bTarget\s*=\s*["'](?:\/?xl\/)?(worksheets\/[^"'\/]+\.xml)["']/i)?.[1];
  if(!file)return;
  const data=read('xl/'+file);
  if(!data.includes('vertAlign')||!data.includes('inlineStr'))return;
  const runs=new Map();
  for(const m of data.matchAll(/<(?:[\w.-]+:)?c\s+([^>]*?\bt\s*=\s*["']inlineStr["'][^>]*)>([\s\S]*?)<\/(?:[\w.-]+:)?c\s*>/g)){
   const address=/\br\s*=\s*["']([A-I]\d+)["']/.exec(m[1]);
   if(address&&m[2].includes('vertAlign'))runs.set(address[1],m[2]);
  }
  return runs;
 }
}
// Keep missing formula results distinct from genuinely optional blank cells.
// Only use the saved results. Do not run formulas or follow external links.
function sheetValues(api,ws,end,formats=[],inline){
 const rows=api.utils.sheet_to_json(ws,{header:1,defval:'',raw:false,blankrows:true,range:{s:{r:0,c:0},e:end}});
 const last=Math.min(end.c,api.utils.decode_range(ws['!ref']).e.c);
 for(let i=0;i<rows.length;i++){
  const row=rows[i];
  for(let j=0;j<=last;j++){
   if(row[j]!=null&&row[j]!==''&&(!formats||j>6))continue;
   const key=api.utils.encode_cell({r:i,c:j}),cell=ws[key];
   if(row[j]!=null&&row[j]!==''){
    if(cell?.t==='s'&&!cell.f&&row[j]===cell.v){
     const rich=mathRuns(cell.r||inline?.get(key),cell.v);
     if(rich!==cell.v)formats.push([i,j,rich]);
    }
    continue;
   }
   if(cell?.t==='e'||cell?.f&&(cell.t==='z'||cell.v==null)){
    const error=cell.w||'未计算';
    row[j]='【Excel 公式'+error+'】';
   }else if(row[j]==null)row[j]='';
  }
 }
 return rows;
}
// Shared with the worker and with the synchronous fallback on older displays.
function worksheetRows(api,content,roster=false){
 const book=api.read(content,{type:'array',sheets:0,bookFiles:!roster,sheetRows:5001,cellFormula:true,sheetStubs:true,cellHTML:false,cellStyles:false,bookVBA:false});
 const ws=book.Sheets[book.SheetNames[0]];
 if(!ws||!ws['!ref'])throw Error('第一张工作表为空');
 const bounds=api.utils.decode_range(ws['!ref']);
 if(bounds.e.r>5000||ws['!fullref']&&api.utils.decode_range(ws['!fullref']).e.r>5000)
  throw Error('单次导入最多 5000 行，请分批导入');
 const formats=roster?null:[],rows=sheetValues(api,ws,{r:bounds.e.r,c:roster?Math.min(bounds.e.c,31):8},formats,!roster&&inlineRuns(book,0));
 // Preserve real vertical merges for the chosen group column only. A blank
 // cell without an Excel merge must never inherit the previous pupil's group.
 if(roster&&ws['!merges']?.length)rows.groupMerges=ws['!merges'].filter(({s,e})=>
  s.c===e.c&&s.c<32&&s.r>=0&&e.r>s.r&&s.r<rows.length
 ).map(({s,e})=>[s.c,s.r,Math.min(e.r,rows.length-1)]);
 if(formats)applyMathRuns({rows,formats});
 return rows;
}
// Apply only after distinguishing question banks from rosters. Leave file
// names, serial numbers and question types unchanged, even in a mixed book.
function applyMathRuns({rows,formats}){
 if(!formats?.length)return;
 const header=rows.find(row=>row.some(v=>String(v).trim()));
 const offset=/^(题号|序号|编号)$/.test(String(header?.[0]).trim())?1:0;
 for(const [i,j,value] of formats)if(j>=offset&&j<offset+6)rows[i][j]=value;
}
// The preparation room merges visible worksheets. Keep the media from the
// parser's existing ZIP pass, without copying large grids into the XML DOM.
function preparationSheets(api,bytes,withArt,firstOnly=false){
 const book=api.read(bytes,{type:'array',cellHTML:false,cellFormula:true,sheetStubs:true,sheetRows:5002,bookFiles:withArt,...(firstOnly?{sheets:0}:{})});
 const sheets=[];
 for(const [index,label] of book.SheetNames.entries()){
  if(firstOnly&&index>0)break;
  if(book.Workbook?.Sheets?.[index]?.Hidden)continue;
  const sheet=book.Sheets[label];if(!sheet?.['!ref'])continue;
  const end=api.utils.decode_range(sheet['!fullref']||sheet['!ref']).e;
  if(end.r>5000)throw Error('单张表最多 5000 道题');
  const formats=[],rows=sheetValues(api,sheet,{r:end.r,c:Math.min(31,end.c)},formats,inlineRuns(book,index));
  sheets.push({index,label,rows,formats});
 }
 const art=new Map(),files=book.files;
 if(files&&Object.keys(files).some(k=>/^xl\/(?:drawings|richData)\//i.test(k))){
  const decoder=new TextDecoder(),rich=!!files['xl/metadata.xml'];
  for(const [key,file] of Object.entries(files)){
   if(!file?.content)continue;
   if(/^xl\/worksheets\/[^/]+\.xml$/.test(key)){
    const text=decoder.decode(file.content);
    // Excel represents images placed inside a cell as error cells with a
    // value metadata index. Keep only their coordinates, not 5000 rows of XML.
    if(rich&&/\svm\s*=/.test(text)){
     const cells=[];
     for(const m of text.matchAll(/<(?:[\w.-]+:)?c\s+[^>]*>/g)){
      const address=/\sr\s*=\s*["']([HI])(\d+)["']/.exec(m[0]),vm=/\svm\s*=\s*["'](\d+)["']/.exec(m[0]);
      if(address&&vm)cells.push([Number(address[2])-1,address[1]==='H'?7:8,Number(vm[1])]);
     }
     if(cells.length)art.set(key+'#cells',cells);
    }
    if(/<(?:[\w.-]+:)?drawing\b/.test(text))art.set(key,text.replace(/<(?:[\w.-]+:)?sheetData\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?sheetData\s*>/,''));
   }else if(/^xl\/(?:workbook\.xml$|_rels\/workbook\.xml\.rels$|worksheets\/_rels\/|drawings\/|metadata\.xml$|richData\/|media\/)/i.test(key))art.set(key,file.content);
  }
 }
 return {sheets,art};
}
function workerRead(event){
 const {bytes,roster,preparation,withArt}=event.data;
 try{
  const rows=preparation?preparationSheets(XLSX,bytes,withArt,preparation==='first'):worksheetRows(XLSX,bytes,roster);
  // Transfer media buffers once, even when multiple ZIP views share one.
  // The short-lived worker no longer needs them after this message.
  const transfer=new Set();
  if(rows.art)for(const data of rows.art.values())if(ArrayBuffer.isView(data))transfer.add(data.buffer);
  postMessage({rows},[...transfer]);
 }catch(e){postMessage({problem:e.message||'无法读取工作表'})}
}
const workbookFile=name=>/\.xlsx?$/i.test(name);
// One short-lived parser per import. Send bytes as data, never as script source.
// A failed file is not retried. Only worker startup failures use the main thread.
async function importRows(file,signal,roster=false,preparation=false){
 const content=await file.arrayBuffer();
 if(signal.aborted)return;
 if(!workbookFile(file.name))return readLocalFile(file,content);
 // SheetJS can interpret arbitrary bytes as a one-cell text sheet. Reject a
 // renamed or damaged XLSX before it becomes a plausible one-student roster.
 if(/\.xlsx$/i.test(file.name)){
  const head=new Uint8Array(content,0,Math.min(4,content.byteLength));
  if(content.byteLength<30||head[0]!==0x50||head[1]!==0x4b||head[2]!==3||head[3]!==4)
   throw Error('无法识别 XLSX 工作簿，请在 Excel 中另存为未加密的 .xlsx 或 CSV 后重试');
 }
 const withArt=preparation&&/\.xlsx$/i.test(file.name);
 const fallback=bytes=>preparation?preparationSheets(sheetAPI(),bytes,withArt,preparation==='first'):worksheetRows(sheetAPI(),bytes,roster);
 if(typeof Worker==='undefined')return fallback(content);
 let worker,url;
 try{
  const code=[document.getElementById('sheet').textContent,'\n;',mathRuns.toString(),'\n',inlineRuns.toString(),'\n',applyMathRuns.toString(),'\n',sheetValues.toString(),'\n',worksheetRows.toString(),'\n',preparationSheets.toString(),'\nonmessage=',workerRead.toString(),';'];
  url=URL.createObjectURL(new Blob(code,{type:'text/javascript'}));
  worker=new Worker(url);
 }catch{if(url)URL.revokeObjectURL(url);return fallback(content)}
 let cancel,timeout;
 try{
  const result=await new Promise(resolve=>{
   cancel=()=>resolve(null);
   timeout=setTimeout(()=>resolve({problem:'读取超时，请将表格另存为 CSV 再导入'}),30000);
   signal.addEventListener('abort',cancel,{once:true});
   worker.onmessage=e=>resolve(e.data);
   worker.onerror=e=>{e.preventDefault();resolve(null)};
   worker.onmessageerror=cancel;
   worker.postMessage({bytes:content,roster,preparation,withArt},[content]);
  });
  if(signal.aborted)return;
  if(!result)return fallback(await file.arrayBuffer());
  if(result.problem)throw Error(result.problem);
  return result.rows;
 }finally{
  clearTimeout(timeout);
  signal.removeEventListener('abort',cancel);
  worker.terminate();
  // Some WebKit hosts read the blob after the Worker constructor returns.
  URL.revokeObjectURL(url);
 }
}
