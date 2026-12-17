// The source launcher serves this page and owns the files beside the project.
// Only validated classroom data crosses this loopback bridge.
function openSourceServer(format,token,fetchImpl=fetch){
 const {limit,idOK,banksOnly,classesOnly}=format;
 if(typeof token!=='string'||token.length<16)throw Error('源码版启动地址无效，请从外层重新启动。');
 const suffix='?token='+encodeURIComponent(token);
 const classroom='/api/classroom'+suffix,pingURL='/api/ping'+suffix;
 let opened=null;
 class SourceProblem extends Error{}
 const bytes=value=>new Blob([value]).size;
 async function digest(raw){
  if(raw===null)return null;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 }
 function decode(raw,validate){
  if(raw===null)return null;
  if(typeof raw!=='string'||bytes(raw)>limit)return undefined;
  try{
   const value=JSON.parse(raw);
   if(value.format===1&&idOK(value.id))return {id:value.id,data:validate(value)};
  }catch{}
 }
 function snapshot(value){
  if(!value||!['banks','roster','backup'].every(key=>value[key]===null||typeof value[key]==='string'))
   throw new SourceProblem('课堂数据服务返回异常，请从外层重新启动。');
  return {banks:value.banks,roster:value.roster,backup:value.backup};
 }
 function inspect(raw){
  const primary=decode(raw.banks,banksOnly);
  let banks=primary,recovered=false;
  if(primary===undefined||primary===null&&raw.backup!==null){banks=decode(raw.backup,banksOnly);recovered=!!banks}
  if(!banks&&(raw.banks!==null||raw.backup!==null))
   throw new SourceProblem('随身题库.json 无法读取，已保留原文件，请先检查内容。');
  const roster=decode(raw.roster,classesOnly);
  if(roster===undefined)throw new SourceProblem('随身班级.json 无法读取，已保留原文件，请先检查内容。');
  return {
   result:{banks:banks?.data||null,roster:roster?.data||null,...(recovered?{backup:true}:{})},
   state:{hashes:{},ids:{banks:banks?.id||crypto.randomUUID(),roster:roster?.id||crypto.randomUUID()},recovered}
  };
 }
 async function request(url,options){
  let response;
  try{response=await fetchImpl(url,{cache:'no-store',...options})}
  catch{throw new SourceProblem('无法连接源码版启动服务，请从外层重新启动。')}
  if(response.status===409)throw new SourceProblem('课堂数据已在其他窗口修改，请先导出课件，再重新打开。');
  if(!response.ok)throw new SourceProblem(response.status===413?'课堂数据超过 64 MB，请先精简内容。':'无法写入课堂数据，请检查可用空间后重试。');
  try{return await response.json()}
  catch{throw new SourceProblem('课堂数据服务返回异常，请从外层重新启动。')}
 }
 async function load(){
  opened=null;
  const raw=snapshot(await request(classroom)),checked=inspect(raw);
  // Keep just the versions after loading. Hash files one at a time to bound peak memory.
  for(const key of Object.keys(raw))checked.state.hashes[key]=await digest(raw[key]);
  opened=checked.state;
  return checked.result;
 }
 async function save(changes){
  if(!opened)throw new SourceProblem('请先读取课堂数据。');
  const writes={};
  for(const [key,validate,name] of [['banks',banksOnly,'随身题库.json'],['roster',classesOnly,'随身班级.json']]){
   if(!Object.prototype.hasOwnProperty.call(changes,key))continue;
   try{writes[key]=JSON.stringify({format:1,id:opened.ids[key],...validate(changes[key])})}
   catch{throw new SourceProblem(name+' 内容格式有误，请检查后再保存。')}
   if(bytes(writes[key])>limit)throw new SourceProblem(name+' 超过 64 MB，请先精简内容。');
  }
  if(!Object.keys(writes).length)return;
  const expected={},next={};
  for(const key of Object.keys(writes)){
   expected[key]=opened.hashes[key];
   next[key]=await digest(writes[key]);
  }
  if(writes.banks){
   expected.backup=opened.hashes.backup;
   next.backup=opened.recovered?expected.backup:expected.banks;
  }
  const value=await request(classroom,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expected,writes,recoveringBanks:opened.recovered})});
  if(value?.ok!==true||Object.keys(next).some(key=>value.saved?.[key]!==next[key]))
   throw new SourceProblem('无法确认课堂数据已写入，请先导出课件，再重新打开。');
  // Advance only confirmed files. Other tabs may have changed unrelated data.
  Object.assign(opened.hashes,next);
  if(writes.banks)opened.recovered=false;
 }
 async function ping(){
  try{return (await fetchImpl(pingURL,{cache:'no-store'})).ok}catch{return false}
 }
 return {load,save,ping};
}
