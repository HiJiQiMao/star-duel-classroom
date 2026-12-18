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
function workerRead(event){
 try{postMessage({rows:worksheetRows(XLSX,event.data.bytes,event.data.roster)})}
 catch(e){postMessage({problem:e.message||'无法读取工作表'})}
}
const workbookFile=name=>/\.xlsx?$/i.test(name);
// One short-lived parser per import. Send bytes as data, never as script source.
// A failed file is not retried. Only worker startup failures use the main thread.
async function importRows(file,signal,roster=false){
 const content=await file.arrayBuffer();
 if(signal.aborted)return;
 if(!workbookFile(file.name))return readLocalFile(file,content);
 const fallback=bytes=>worksheetRows(sheetAPI(),bytes,roster);
 if(typeof Worker==='undefined')return fallback(content);
 let worker,url;
 try{
  const code=[document.getElementById('sheet').textContent,'\n;',sheetValues.toString(),'\n',worksheetRows.toString(),'\nonmessage=',workerRead.toString(),';'];
  url=URL.createObjectURL(new Blob(code,{type:'text/javascript'}));
  worker=new Worker(url);
 }catch{return fallback(content)}
 finally{if(url)URL.revokeObjectURL(url)}
 let cancel,timeout;
 try{
  const result=await new Promise(resolve=>{
   cancel=()=>resolve(null);
   timeout=setTimeout(()=>resolve({problem:'读取超时，请将表格另存为 CSV 再导入'}),30000);
   signal.addEventListener('abort',cancel,{once:true});
   worker.onmessage=e=>resolve(e.data);
   worker.onerror=e=>{e.preventDefault();resolve(null)};
   worker.onmessageerror=cancel;
   worker.postMessage({bytes:content,roster},[content]);
  });
  if(signal.aborted)return;
  if(!result)return fallback(await file.arrayBuffer());
  if(result.problem)throw Error(result.problem);
  return result.rows;
 }finally{
  clearTimeout(timeout);
  signal.removeEventListener('abort',cancel);
  worker.terminate();
 }
}
