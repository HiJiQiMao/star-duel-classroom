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
// Keep missing formula results distinct from genuinely optional blank cells.
// Only use the saved results. Do not run formulas or follow external links.
function sheetValues(api,ws,end){
 const rows=api.utils.sheet_to_json(ws,{header:1,defval:'',raw:false,blankrows:true,range:{s:{r:0,c:0},e:end}});
 const last=Math.min(end.c,api.utils.decode_range(ws['!ref']).e.c);
 for(let i=0;i<rows.length;i++){
  const row=rows[i];
  for(let j=0;j<=last;j++){
   if(row[j]!=null&&row[j]!=='')continue;
   const cell=ws[api.utils.encode_cell({r:i,c:j})];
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
 const book=api.read(content,{type:'array',sheets:0,sheetRows:5001,cellFormula:true,sheetStubs:true,cellHTML:false,cellStyles:false,bookVBA:false});
 const ws=book.Sheets[book.SheetNames[0]];
 if(!ws||!ws['!ref'])throw Error('第一张工作表为空');
 const bounds=api.utils.decode_range(ws['!ref']);
 if(bounds.e.r>5000||ws['!fullref']&&api.utils.decode_range(ws['!fullref']).e.r>5000)
  throw Error('单次导入最多 5000 行，请分批导入');
 return sheetValues(api,ws,{r:bounds.e.r,c:roster?Math.min(bounds.e.c,31):8});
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
  sheets.push({index,label,rows:sheetValues(api,sheet,{r:end.r,c:Math.min(31,end.c)})});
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
  const code=[document.getElementById('sheet').textContent,'\n;',sheetValues.toString(),'\n',worksheetRows.toString(),'\n',preparationSheets.toString(),'\nonmessage=',workerRead.toString(),';'];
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
