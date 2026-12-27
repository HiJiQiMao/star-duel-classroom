const csvItem=v=>{
 v=String(v??'');if(/^[\s]*[=+\-@＝＋－＠]/.test(v))v="'"+v;
 return '"'+(v.includes('"')?v.replace(/"/g,'""'):v)+'"';
};
const safeName=str=>str.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,68);
function download(name,buf,type){
 const file=new Blob(Array.isArray(buf)?buf:[buf],{type});
 if(typeof window!=='undefined'&&window.starDuelAndroid)return window.starDuelAndroid.save(name,file);
 const a=document.createElement('a');a.download=safeName(name);a.href=URL.createObjectURL(file);
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000);
}
function csv(name,rows){
 const parts=['\ufeff'];let chunk=[];
 function flush(){
  if(parts.length>1)parts.push('\r\n');
  parts.push(chunk.join('\r\n'));chunk=[];
 }
 for(const row of rows){
  chunk.push(row.map(csvItem).join(','));
  if(chunk.length===256)flush();
 }
 if(chunk.length)flush();
 download(name+'.csv',parts,'text/csv;charset=utf-8');
}
const columns=['题目','正确答案','干扰项1','干扰项2','干扰项3','解析'];
const mixedColumns=[...columns,'题型','配图'];
