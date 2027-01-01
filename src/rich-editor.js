const questionKinds=['单选题','判断题','数字填空','多选题','排序题','整题截图','单词拼写','填空题','化学方程式'];
function typeName(raw,fail){
 if(!raw)return '';
 const name=({'单选':'单选题','选择题':'单选题','判断':'判断题','数字填空题':'数字填空','填空':'填空题','多选':'多选题','排序':'排序题','拼写':'单词拼写','拼写题':'单词拼写','单词拼写题':'单词拼写','截图题':'整题截图','化学方程式题':'化学方程式'})[raw]||raw;
 if(!questionKinds.includes(name))fail('的题型不认识，请按混合模板填写');
 return name==='单选题'?'':name;
}
const imageName=s=>s.length<=120&&!/[\\/:*?"<>|]/.test(s)&&/\.(?:png|webp|jpe?g)$/i.test(s);
// Keep a bounded cache of verified, immutable data strings. A changed image with
// the same filename always goes through validation, including imported lessons.
// FileReader converts a 16 MiB file to up to 22,369,624 base64 characters.
// The browser, source launcher and desktop shell agree on the same ceiling.
const pictureByteLimit=16*1024*1024,pictureDataLimit=4*Math.ceil(pictureByteLimit/3)+23;
const picturedName=(data,prefix='题图-')=>prefix+uid()+(data.startsWith('data:image/png;')?'.png':data.startsWith('data:image/jpeg;')?'.jpg':'.webp');
const verifiedArt=new Set();let verifiedBytes=0;
function validPicture(data){
 if(typeof data!=='string'||data.length>pictureDataLimit)return false;
 if(verifiedArt.has(data))return true;
 if(!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(data))return false;
 return rememberPicture(data);
}
function rememberPicture(data){
 if(verifiedArt.has(data))return true;
 while(verifiedArt.size>=256||verifiedBytes+data.length>48*1024*1024){
  const first=verifiedArt.values().next().value;verifiedBytes-=first.length;verifiedArt.delete(first);
 }
 verifiedArt.add(data);verifiedBytes+=data.length;return true;
}
function attachImages(d,source){
 const images=Object.create(null);let bytes=0;
 for(const row of d.list){
  const name=row[7];if(!name||images[name])continue;
  const data=source?.[name];
  if(!imageName(name)||!validPicture(data))throw Error('缺少或无法读取「'+name+'」，请点击批量配图');
  if((bytes+=data.length)>48*1024*1024)throw Error('题图过多，请分成多个题库');
  images[name]=data;
 }
 if(bytes)d.images=images;else delete d.images;
 return d;
}
// Some drag sources omit the MIME type. The browser still decodes the actual bytes.
const pictureFile=f=>!!f&&(/^image\//i.test(f.type)||!f.type&&/\.(?:png|webp|jpe?g)$/i.test(f.name));
// Keep the original file. Verify the actual format before decoding, even for
// extension-only drops. This is also used by the Excel drawing importer.
async function originalPicture(file){
 if(!file||!file.size||file.size>pictureByteLimit||!(file.type?/^image\/(png|webp|jpe?g)$/i.test(file.type):pictureFile(file)))
  throw Error('请用不超过 16 MB 的 PNG、JPG 或 WebP 图片');
 const head=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const magic=(offset,...bytes)=>bytes.every((v,i)=>head[offset+i]===v);
 const type=magic(0,137,80,78,71,13,10,26,10)?'image/png':magic(0,255,216,255)?'image/jpeg':
  magic(0,82,73,70,70)&&magic(8,87,69,66,80)?'image/webp':'';
 if(!type)throw Error('无法解码图片，请检查文件内容或另存为 PNG 后重试');
 return file.type===type?file:file.slice(0,file.size,type);
}
// Decode on the worker to reject damaged images. Do not rasterize, resize or
// re-encode the original bytes. One cached worker is reserved per active job.
async function readPicture(event){
 try{
  const bitmap=await createImageBitmap(event.data);bitmap.close();
  postMessage({data:new FileReaderSync().readAsDataURL(event.data)});
 }catch{postMessage(null)}
}
let idlePictureWorker,pictureExpiry;
async function pictureInBackground(file){
 // A partial graphics implementation can expose createImageBitmap without
 // working worker-side Blob decoding. Use the document decoder in that case.
 if(typeof Worker==='undefined'||typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function')return;
 let worker=idlePictureWorker,url,timer;
 idlePictureWorker=null;clearTimeout(pictureExpiry);
 try{
  if(!worker){
   url=URL.createObjectURL(new Blob(['onmessage=',readPicture.toString()],{type:'text/javascript'}));
   worker=new Worker(url);
  }
  const result=await new Promise(resolve=>{
   worker.onmessage=e=>resolve(e.data);
   worker.onerror=e=>{e.preventDefault();resolve(null)};
   worker.onmessageerror=()=>resolve(null);
   timer=setTimeout(()=>resolve(null),30000);worker.postMessage(file);
  });
  if(result&&!idlePictureWorker){
   worker.onmessage=worker.onmessageerror=worker.onerror=null;
   idlePictureWorker=worker;worker=null;
   pictureExpiry=setTimeout(()=>{idlePictureWorker.terminate();idlePictureWorker=null},1000);
  }
  return result;
 }catch{return null}finally{clearTimeout(timer);worker?.terminate();if(url)URL.revokeObjectURL(url)}
}
async function importPicture(file){
 const original=await originalPicture(file);
 const result=await pictureInBackground(original);
 if(result?.data){rememberPicture(result.data);return result.data}
 const img=new Image();
 try{
  const data=await new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onload=()=>resolve(reader.result);
   reader.onerror=()=>reject(Error('图片读取失败'));reader.readAsDataURL(original);
  });
  img.decoding='async';img.src=data;await img.decode();
  rememberPicture(data);return data;
 }catch(e){throw Error(/[\u4e00-\u9fff]/.test(e.message)?e.message:'无法解码图片，请另存为 PNG 后重试')}
 finally{img.removeAttribute('src')}
}
const pictureAccept='image/jpeg,image/png,image/webp';
const typeHelp=['留空干扰项时，从其他单选题取答案。','正确答案填「对」或「错」。','只填一个数字，支持负数、小数。','正确项用顿号分开，另填干扰项，共 3 至 4 项。','正确顺序用顿号分隔，如 3、5、5、9、12、18。允许重复，含可选干扰项共 2 至 16 项。','上传含题干和选项的截图，答案填 A、B、C 或 D。','题目填「医生」，答案直接填 doctor，自动拆分。C 至 E 列可各填一个干扰字母，共 2 至 16 个字母。','直接填汉字、英文单词（各 1 至 16 个字）或数字。自动配选项，填满自动判分。','A 列写完整方程式，如 2H2O=2H2↑+O2↑。B 列写条件或催化剂，无特殊条件留空。C 列可填单元，D、E 留空。'];
function kindOptions(kind=''){
 return questionKinds.map((x,i)=>`<option ${kind===x?'selected':''} value="${i?x:''}">${x}</option>`).join('');
}
const mathTools=[['分数','\\frac{1}{2}'],['根号','\\sqrt{9}'],['平方','^2'],['下标','_'],['上标','^'],['π','π'],['×','×'],['÷','÷']];
// The same notation is preserved in the question bank, preparation room,
// game, CSV and HTML lessons. Keep the digit selected for immediate typing.
function insertMath(target,insert){
 const start=target.selectionStart,end=target.selectionEnd;
 if(insert==='_'||insert==='^'){
  const selected=target.value.slice(start,end);
  target.setRangeText(insert+'{'+(selected||'2')+'}',start,end,'end');
  if(!selected)target.setSelectionRange(start+2,start+3);
 }else target.setRangeText(insert,start,end,'end');
 target.focus();
}
function richToolbar(kind){
 return `<div class="richTools"><select id="qKind" aria-label="题型">${kindOptions(kind)}</select>
 <label class="artPicker">＋ 配图<input hidden type="file" accept="${pictureAccept}" id="qArt"></label>
 <button type="button" id="dropArt" hidden>移除图片</button>
 ${mathTools.map(([label],i)=>`<button type="button" data-math="${i}">${label}</button>`).join('')}</div>
 <div class="qLive"><img hidden alt="题图预览"><div><small id="kindHelp"></small><div id="mathPreview"></div></div></div>`;
}
function wireRich(fields,images,initial,saveButton){
 const picker=$('#qArt'),kind=$('#qKind'),remove=$('#dropArt'),img=$('.qLive img');
 let pic=initial||'',target=fields[0],working=false;
 const placeholders=fields.map(f=>f.placeholder),texts=fields.map(f=>f.closest('.qField')?.querySelector('span')?.innerHTML);
 const examples=['完整方程式，如 Fe+CuSO4=FeSO4+Cu','反应条件，如通电（选填）','单元（选填）'];
 const names=['完整方程式','反应条件或催化剂（选填）','单元（选填）'];
 function preview(){
  if(kind.value==='化学方程式'&&fields[0].value){
   try{
    const formula=chemFormula.parse(fields[0].value,fields[1].value);
    $('#mathPreview').innerHTML=chemInput.equation(formula);return
   }catch(e){$('#mathPreview').textContent=e.message;return}
  }
  $('#mathPreview').innerHTML=typeset(target.value);
 }
 function refresh(){
  const chemical=kind.value==='化学方程式';
  fields.forEach((f,i)=>{
   const label=f.closest('.qField'),caption=label?.querySelector('span');
   (label||f).hidden=chemical&&(i===3||i===4);
   f.placeholder=chemical&&i<3?examples[i]:placeholders[i];
   if(caption&&i<3)caption.innerHTML=chemical?names[i]:texts[i];
   if(!label)f.setAttribute('aria-label',f.placeholder);
  });
  const note=$('.questionFields .optionNote');if(note)note.hidden=chemical;
  $('#kindHelp').textContent=typeHelp[kind.selectedIndex]+'　可粘贴截图';
  preview();
  img.hidden=remove.hidden=!pic;
  if(pic)img.src=images[pic];else img.removeAttribute('src');
 }
 kind.onchange=refresh;
 for(const field of fields){
  field.onfocus=field.oninput=()=>{target=field;preview()};
 }
 for(const tool of $$('[data-math]'))tool.onclick=()=>{
  insertMath(target,mathTools[+tool.dataset.math][1]);refresh();
 };
 remove.onclick=()=>{pic='';refresh()};
 async function load(file){
  if(!file||working)return;
  working=true;saveButton.disabled=true;$('#kindHelp').textContent='正在处理题图…';
  try{
   const data=await importPicture(file);if(!picker.isConnected)return;
   const filename=clean(file.name);
   pic=imageName(filename)&&!images[filename]?filename:picturedName(data);
   images[pic]=data;refresh();
  }catch(e){if(picker.isConnected)say(e.message)}
  finally{working=false;saveButton.disabled=false;if(picker.isConnected)$('#kindHelp').textContent=typeHelp[kind.selectedIndex]+'　可粘贴截图'}
 }
 picker.onchange=()=>{load(picker.files[0]);picker.value=''};
 picker.closest('.body').addEventListener('paste',e=>{
  if(/[\t\n\r]/.test(e.clipboardData?.getData('text/plain')||''))return;
  const f=e.clipboardData?.files[0];if(!pictureFile(f))return;
  e.preventDefault();load(f);
 });
 refresh();
 return {get pic(){return pic},get kind(){return kind.value},reset(){pic='';target=fields[0];refresh()}};
}
function rowCreator(){
 return `<details class="rowMaker"><summary>逐题添加 · 贴截图 / 写公式</summary>${richToolbar('')}
 <div class="quickFields">${['题目（整题截图可留空）','正确答案','干扰项 1','干扰项 2','干扰项 3','解析（选填）'].map(name=>`<input class="quickInput" aria-label="${name}" placeholder="${name}">`).join('')}</div>
 <button type="button" id="appendRow" class="btn primary sm">添加到下方题库</button></details>`;
}
function wireCreator(raw,images,onChange,setLoading){
 const batch=$('#batchPictures'),add=$('#appendRow'),fields=$$('.quickInput');
 const info=wireRich(fields,images,'',add);
 raw.closest('.body').addEventListener('paste',e=>{
  if(e.defaultPrevented&&pictureFile(e.clipboardData?.files[0]))$('.rowMaker').open=true;
 });
 add.onclick=()=>{
  if(raw.readOnly)return;
  const row=fields.map(el=>el.hidden?'':clean(el.value));row.push(info.kind,info.pic);
  if(!row[0]&&info.kind==='整题截图')row[0]='看图作答';
  if(!row[0]||!row[1]&&info.kind!=='化学方程式')return say('请先填写题目和正确答案');
  try{
   const records=raw.value.trim()?parseText(raw.value):[];
   if(questionHeader(records.find(r=>r.some(clean)))){
    const converted=prepareRows(records,true,true).list;records.splice(0,records.length,...converted);
   }
   const checked=prepareRows([row],false,true).list[0];
   records.push(checked);raw.value=asText(records);
   fields.forEach(f=>f.value='');info.reset();onChange();fields[0].focus();
   say('已添加到列表 · '+records.length+' 行');
  }catch(e){say(e.message)}
 };
 batch.onchange=async()=>{
  const files=Array.from(batch.files);batch.value='';if(!files.length||raw.readOnly)return;
  setLoading(true);const status=$('#validation');
  try{
   const needed=new Map();
   for(const row of prepareRows(parseText(raw.value)).list)if(row[7]){
    const key=norm(row[7]);
    if(!needed.has(key))needed.set(key,new Set());
    needed.get(key).add(row[7]);
   }
   if(!needed.size)throw Error('请先在表格第 H 列填图片文件名，再导入表格');
   const found=new Map();let size=0;
   for(const file of files){
    const name=norm(file.name);if(!needed.has(name))continue;
    if(found.has(name))throw Error('文件重名，请检查 '+file.name);
    status.textContent=`正在处理题图 ${found.size+1} / ${needed.size}`;
    const data=await importPicture(file);if(!batch.isConnected)return;
    if((size+=data.length*needed.get(name).size)>48*1024*1024)throw Error('题图过多，请分成多个题库');
    found.set(name,data);
   }
   if(!found.size)throw Error('没有匹配的文件，请核对第 H 列文件名和后缀');
   for(const [key,data] of found)for(const name of needed.get(key))images[name]=data;
   onChange();say('成功匹配 '+found.size+' 张题图');
  }catch(e){if(batch.isConnected){raw.oninput();say(e.message,5000)}}
  finally{if(batch.isConnected)setLoading(false)}
 };
}

// Build digit templates on first use only. Pen strokes are private to a single lane.
