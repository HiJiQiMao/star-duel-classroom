const questionKinds=['单选题','判断题','数字填空','多选题','排序题','整题截图'];
function typeName(raw,fail){
 if(!raw)return '';
 const name=({'单选':'单选题','选择题':'单选题','判断':'判断题','数字填空题':'数字填空','填空题':'数字填空','填空':'数字填空','多选':'多选题','排序':'排序题','截图题':'整题截图'})[raw]||raw;
 if(!questionKinds.includes(name))fail('的题型不认识，请按混合模板填写');
 return name==='单选题'?'':name;
}
const imageName=s=>s.length<=120&&!/[\\/:*?"<>|]/.test(s)&&/\.(?:png|webp|jpe?g)$/i.test(s);
function attachImages(d,source){
 const images=Object.create(null);let bytes=0;
 for(const row of d.list){
  const name=row[7];if(!name||images[name])continue;
  const data=source?.[name];
  if(!imageName(name)||typeof data!=='string'||data.length>4194304||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(data))throw Error('缺少或无法读取「'+name+'」，请点击批量配图');
  if((bytes+=data.length)>48*1024*1024)throw Error('题图过多，请分成多个题库');
  images[name]=data;
 }
 if(bytes)d.images=images;else delete d.images;
 return d;
}
async function importPicture(file){
 if(!/^image\/(png|webp|jpeg)$/.test(file.type)||file.size>16*1024*1024)throw Error('请用不超过 16 MB 的 PNG、JPG 或 WebP 图片');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  img.src=url;await img.decode();
  const canvas=document.createElement('canvas'),scale=Math.min(1,1920/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.93));
  canvas.width=canvas.height=1;
  if(!blob||blob.size>3100000)throw Error('图片过大，请先裁去空白');
  return await new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onload=()=>resolve(reader.result);
   reader.onerror=()=>reject(Error('图片读取失败'));reader.readAsDataURL(blob);
  });
 }catch(e){throw Error(/[\u4e00-\u9fff]/.test(e.message)?e.message:'无法解码图片，请另存为 PNG 后重试')}
 finally{URL.revokeObjectURL(url)}
}
const pictureAccept='image/jpeg,image/png,image/webp';
const typeHelp=['留空干扰项时，从其他单选题取答案。','正确答案填「对」或「错」。','只填一个数字，支持负数、小数。','正确项用顿号分开，另填干扰项，共 3 至 4 项。','按正确顺序用顿号分开 2 至 4 项，系统打乱。','上传含题干和选项的截图，答案填 A、B、C 或 D。'];
function kindOptions(kind=''){
 return questionKinds.map((x,i)=>`<option ${kind===x?'selected':''} value="${i?x:''}">${x}</option>`).join('');
}
const mathTools=[['分数','\\frac{1}{2}'],['根号','\\sqrt{9}'],['平方','^2'],['下标','_2'],['π','π'],['×','×'],['÷','÷']];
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
 function refresh(){
  $('#kindHelp').textContent=typeHelp[kind.selectedIndex]+'　可粘贴截图';
  $('#mathPreview').innerHTML=typeset(target.value);
  img.hidden=remove.hidden=!pic;
  if(pic)img.src=images[pic];else img.removeAttribute('src');
 }
 kind.onchange=refresh;
 for(const field of fields){
  field.onfocus=field.oninput=()=>{target=field;$('#mathPreview').innerHTML=typeset(field.value)};
 }
 for(const tool of $$('[data-math]'))tool.onclick=()=>{
  target.setRangeText(mathTools[+tool.dataset.math][1],target.selectionStart,target.selectionEnd,'end');target.focus();refresh();
 };
 remove.onclick=()=>{pic='';refresh()};
 async function load(file){
  if(!file||working)return;
  working=true;saveButton.disabled=true;
  try{
   const data=await importPicture(file);if(!picker.isConnected)return;
   const filename=clean(file.name);
   pic=imageName(filename)&&!images[filename]?filename:'题图-'+uid()+'.webp';
   images[pic]=data;refresh();
  }catch(e){if(picker.isConnected)say(e.message)}
  finally{working=false;saveButton.disabled=false}
 }
 picker.onchange=()=>{load(picker.files[0]);picker.value=''};
 picker.closest('.body').addEventListener('paste',e=>{
  if(/[\t\n\r]/.test(e.clipboardData?.getData('text/plain')||''))return;
  const f=e.clipboardData?.files[0];if(!f?.type.startsWith('image/'))return;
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
  if(e.defaultPrevented&&e.clipboardData?.files[0]?.type.startsWith('image/'))$('.rowMaker').open=true;
 });
 add.onclick=()=>{
  if(raw.readOnly)return;
  const row=fields.map(el=>clean(el.value));row.push(info.kind,info.pic);
  if(!row[0]&&info.kind==='整题截图')row[0]='看图作答';
  if(!row[0]||!row[1])return say('请先填写题目和正确答案');
  try{
   const records=raw.value.trim()?parseText(raw.value):[];
   if(questionHeader(records.find(r=>r.some(clean)))==='indexed'){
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
