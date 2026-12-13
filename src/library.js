
// Local decks, imports and standalone course copies
const isBuilt=d=>units.includes(d);
const csvItem=v=>{
 v=String(v??'');if(/^[\s]*[=+\-@＝＋－＠]/.test(v))v="'"+v;
 return '"'+v.replace(/"/g,'""')+'"';
};
const safeName=str=>str.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,68);
function download(name,buf,type){
 const a=document.createElement('a');a.download=safeName(name);a.href=URL.createObjectURL(new Blob([buf],{type}));
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000);
}
function csv(name,rows){download(name+'.csv','\ufeff'+rows.map(row=>row.map(csvItem).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
function parseText(raw){
 let source=raw.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
 const sample=source.split('\n').find(x=>x.trim())||'';
 const sep=sample.includes('\t')?'\t':sample.includes(',')?',':sample.includes('，')?'，':null;
 if(!sep)return source.split('\n').map(s=>s.trim().split(/\s*(?:[|｜：:]|—| - |\s{2,}|\s+(?=[\u3400-\u9fff]))\s*/u));
 const rows=[];let line=[],field='',quoted=false;
 for(let i=0;i<=source.length;i++){
  const c=i===source.length?'\n':source[i];
  if(c==='"'&&quoted&&source[i+1]==='"'){field+='"';i++;continue}
  if(c==='"'&&(quoted||!field)){quoted=!quoted;continue}
  if(!quoted&&(c===sep||c==='\n')){
   line.push(field);field='';
   if(c==='\n'){
    if(line.length===1&&(sep===','||sep==='，'||sep==='\t')){
     const m=line[0].match(/^(.+?)[，,\t](.+)$/);if(m)line=[m[1],m[2]];
    }
    rows.push(line);line=[];
   }
  }else field+=c;
 }
 if(quoted)throw Error('双引号未成对，请检查内容');
 return rows;
}
function readLocalFile(file,content){
 const ext=file.name.toLowerCase().split('.').pop();
 if(['xls','xlsx'].includes(ext)){
  const book=XLSX.read(content,{type:'array',sheets:0,sheetRows:5001,cellFormula:false,cellHTML:false,cellStyles:false,bookVBA:false});
  const ws=book.Sheets[book.SheetNames[0]];if(!ws||!ws['!ref'])throw Error('第一张工作表为空');
  const bounds=XLSX.utils.decode_range(ws['!ref']);if(bounds.e.r>5000||ws['!fullref']&&XLSX.utils.decode_range(ws['!fullref']).e.r>5000)throw Error('单次导入最多 5000 行，请分批导入');
  return XLSX.utils.sheet_to_json(ws,{header:1,defval:'',raw:false,range:{s:{r:0,c:0},e:{r:bounds.e.r,c:6}}});
 }
 const bytes=new Uint8Array(content);let value;
 if(bytes[0]===255&&bytes[1]===254)value=new TextDecoder('utf-16le').decode(bytes);
 else try{value=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{value=new TextDecoder('gb18030').decode(bytes)}
 return parseText(value);
}
const columns=['题目','正确答案','干扰项1','干扰项2','干扰项3','解析'];
const examples=[['一年有几个月？','12','10','11','13','一年有十二个月。'],['哪个是水果？','苹果','黄瓜','白菜','生菜',''],['正方形有四条边。','对','错','','','正方形有四条相等的边。'],['5 × 3 = ?','15','8','2','12','']];
let viewed,search='',pageNo=0,editDeck;
function prepareRows(data,detectHeader=true){
 if(data.length>5002)throw Error('一次最多导入 5000 道题');
 const rows=data.map(r=>r.map(v=>clean(v).replace(/^'(?=[=+@\-＝＋－＠])/u,''))).filter(r=>r.some(Boolean));
 const header=rows[0]||[],indexed=/^(?:a|选项\s*a)$/i.test(header[1])&&/^(?:b|选项\s*b)$/i.test(header[2]);
 const hasHeader=indexed||/^(题目|问题|题干|单词|英文|question|word|prompt)$/i.test(header[0])&&/答案|释义|^中文$|^含义$|^answer$|^meaning$/i.test(header[1]);
 if(detectHeader&&hasHeader)rows.shift();if(rows.length>5000)throw Error('一次最多导入 5000 道题');
 const list=[],seen=new Map();let skipped=0;
 rows.forEach((row,idx)=>{
  const fail=message=>{throw Error(`第 ${idx+(hasHeader?2:1)} 行${message}`)};
  let [q,a,b,c,d,note]=row;
  if(detectHeader&&indexed){const choices=[a,b,c,d],key=norm(row[5]).toUpperCase(),pos=/^[A-D]$/.test(key)?'ABCD'.indexOf(key):choices.findIndex(v=>v&&norm(v)===norm(key));if(pos<0||!choices[pos])fail('的答案请填 A、B、C、D 或选项原文');a=choices.splice(pos,1)[0];[b,c,d]=choices;note=row[6]}
  if(!q||!a)fail('缺少题目或正确答案');
  if(row.slice(indexed?7:6).some(Boolean))fail('的列数过多，请按模板填写，含逗号的内容建议从表格粘贴');
  if(q.length>160||[a,b,c,d].some(v=>v?.length>60)||note?.length>400)fail('内容太长，题目、选项、解析分别最多 160、60、400 个字符');
  if(seen.has(norm(q))){if(seen.get(norm(q))!==norm(a))fail('与前面的同名题答案不同');skipped++;return}seen.set(norm(q),norm(a));
  const choices=[a,b,c,d].filter(Boolean);if(new Set(choices.map(norm)).size<choices.length)fail('有重复选项，请改成不同的答案');
  list.push([q,a,b||'',c||'',d||'',note||'']);
 });
 if(list.length<2)throw Error('请至少准备两道不同的题');
 if(list.some(r=>!r.slice(2,5).some(Boolean))&&new Set(list.map(r=>norm(r[1]))).size<2)throw Error('答案全部相同，请为每道题补充至少一个干扰项');
 return {list,skipped};
}
function asText(rows){return rows.map(r=>r.map(v=>/^["]|[\n\t"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v).join('\t')).join('\n')}
act.deckCSV=()=>csv(viewed.name,[columns,...viewed.list.map(r=>idxList(6).map(j=>r[j]||''))]);
act.template=()=>{
 const pairs=mode==='pairs',name='星穹对决-'+(pairs?'消消乐':'通用')+'题库模板';
 const rows=[columns,...examples].map(row=>row.slice(0,pairs?2:6));
 try{
  const wb=XLSX.utils.book_new(),sheet=XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols']=[44,30,20,20,20,48].slice(0,rows[0].length).map(wch=>({wch}));
  XLSX.utils.book_append_sheet(wb,sheet,'题库');
  const file=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  download(name+'.xlsx',file,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 }catch{csv(name,rows);say('已生成可用 Excel 打开的 CSV 模板')}
};
act.newDeck=()=>{editDeck={id:uid(),name:'',list:[]};editor()};
act.editDeck=()=>{editDeck=copy(viewed);editor()};
act.copyDeck=()=>{editDeck={...copy(viewed),name:viewed.name.slice(0,26)+'（副本）',id:uid()};editor()};
function editor(){
 stopVoice();const existing=editDeck.id===viewed.id,initial=asText(editDeck.list),back=()=>{if($('#raw').value===initial&&$('#deckName').value===editDeck.name)return library();if(confirm('离开后将丢弃本次未保存的编辑，确认返回？'))library()};
 panel(icon('edit')+(existing?'批量编辑题库':editDeck.list.length?'复制题库':'新建题库'),`<label class="fieldTitle" for="deckName">题库名称</label><input id="deckName" maxlength="30" placeholder="例如 五年级科学复习" value="${esc(editDeck.name)}"><div class="row io">${btn('readFile',icon('upload')+'导入表格','sm')}${btn('template','下载模板','sm')}${btn('sample','填入示例','sm')}${btn('clearRaw','清空','sm subtle')}<input type="file" id="file" hidden accept=".xlsx,.xls,.csv,.tsv,.txt"></div>
 <p class="note">${mode==='pairs'?'消消乐只需两列，左列题目，右列正确答案。每行一对，至少两个不同答案。可以粘贴 Excel 表格，也能用其他模式的题库。':'每行一题，按「题目、正确答案、干扰项 1、干扰项 2、干扰项 3、解析」分列。支持从 Excel 粘贴，也能导入带表头的「题目、A、B、C、D、答案、解析」。仅填前两列时自动配选项。'}</p>
 <textarea id="raw" class="raw" aria-label="编辑题目" spellcheck="false" rows="8" placeholder="可粘贴表格，也可用英文逗号分隔&#10;一年有几个月？,12,10,11,13&#10;地球是恒星吗？,不是,是">${esc(initial)}</textarea><div class="note" id="validation" aria-live="polite"></div>`,btn('close','返回')+btn('saveDeck',existing?'保存修改':'保存并使用','primary'),{size:'wide',block:true,close:back});
 const raw=$('#raw'),name=$('#deckName'),status=$('#validation');
 function parse(){try{const {list,skipped}=prepareRows(parseText(raw.value));status.className='note good';status.textContent=`${list.length} 道有效题 · ${mode==='pairs'?'每人 '+questionCount({list})+' 对':`${mode==='rush'?'共':['multi','random','randomOne','solo'].includes(mode)?'每人':'每队'} ${questionCount({list})} 题`}${skipped?' · 已合并 '+skipped+' 道重复题':''}`;return list}catch(err){status.className='note problem';status.textContent=err.message;return null}}
 raw.oninput=()=>{if(raw.value.trim())parse();else status.textContent='每个题库 2 至 5000 道题。支持 XLSX、XLS、CSV、TSV、TXT，文件不超过 8 MB。'};raw.oninput();
 act.sample=()=>{raw.value+=(raw.value.trim()?'\n':'')+asText(examples);if(!name.value)name.value='示例挑战';parse()};act.clearRaw=()=>{raw.value='';raw.oninput()};act.readFile=()=>$('#file').click();
 $('#file').onchange=async e=>{
  const input=e.target,file=input.files[0];input.value='';if(!file)return;if(file.size>8*1024*1024)return say('文件超过 8 MB，请仅保留题目后重试');
  try{
   const content=await file.arrayBuffer();if(!input.isConnected)return;const {list,skipped}=prepareRows(readLocalFile(file,content));
   if(raw.value.trim()&&!parse())return say('请先修正或清空输入区，再追加新题');
   raw.value=(raw.value.trim()?asText(parse())+'\n':'')+asText(list);
   if(!name.value.trim())name.value=file.name.replace(/\.[^.]+$/,'').slice(0,30);
   parse();say(`已读入 ${list.length} 道题${skipped?'，已合并重复题':''}`);
  }catch(err){say(/[\u4e00-\u9fff]/.test(err.message)?err.message:'无法读取文件，请检查工作表或使用模板',4000)}
 };
 act.saveDeck=()=>{
  const list=parse(),title=clean(name.value);if(!list)return say(status.textContent);if(!title)return say('请填写题库名称');
  const d={id:editDeck.id,name:title,list,tag:editDeck.tag||'自选'};
  if(editDeck.subjects){
   const previous=new Map(editDeck.list.map((r,i)=>[norm(r[0]),editDeck.subjects[i]]));
   d.subjects=list.map((r,i)=>previous.get(norm(r[0]))||(list.length===editDeck.list.length&&editDeck.subjects[i])||'自选');
  }
  if(existing)return commitDeck(d,'题库已保存',{reset:true});
  applyDeckChange(d.id,d);S.current=d.id;save();refreshSetup();say('已使用「'+title+'」');
 };
}
act.loadPack=()=>$('#course').click();
async function loadCourse(e){
 const input=e.target,file=input.files[0];input.value='';if(!file)return;if(file.size>16*1024*1024)return say('课件超过 16 MB，请先精简图片');
 try{
  const data=JSON.parse(await file.text());if(!input.isConnected)return;
  const d=data.deck,r=data.rules;if(!Array.isArray(d.list)||!d.list.every(row=>Array.isArray(row)&&row.every(v=>typeof v==='string'))||!clean(d.name)||!r||!Array.isArray(data.teams)||data.teams.length!==2)throw Error();
  const {list}=prepareRows(d.list);const next={id:uid(),name:clean(d.name).slice(0,32),tag:clean(d.tag||'自选').slice(0,6),list};
  if(Array.isArray(d.subjects)&&d.subjects.length===list.length)next.subjects=d.subjects.map(x=>clean(x).slice(0,6));
  const rules={...defaultRules};for(const [k,vs] of Object.entries({finish:['first','score'],pairSize:[1,2,3,4],partySize:idxList(10).map(i=>i+3),draft:['free','turn'],timer:[0,60,90,120,180],pace:[.75,1,2],effects:[true,false],turns:[true,false]}))if(vs.includes(r[k]))rules[k]=r[k];
  for(const key of ['goal','singleGoal'])if(validGoal(r[key]))rules[key]=r[key];
  const custom=(data.heroes||[]).slice(0,14).filter(h=>typeof h.img==='string'&&/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(h.img)&&/^custom[a-z0-9]+$/.test(h.id)&&Number.isInteger(h.kit)&&kits[h.kit]).map(h=>({id:h.id,name:clean(h.name).slice(0,7),img:h.img,kit:h.kit,photo:!!h.photo}));
  const teams=data.teams.map((t,i)=>{if(!Array.isArray(t.members)||!t.members.length)throw Error();return {name:clean(t.name).slice(0,8)||defaults(i).name,hero:[...starters,...custom].some(h=>h.id===t.hero)?t.hero:defaults(i).hero,members:t.members.slice(0,60).map(m=>({name:clean(m.name).slice(0,12),face:Number.isInteger(m.face)&&faces[m.face]?m.face:0}))}});
  const seats=partySetup(data.partyHeroes,custom);
  confirmBox('导入课堂课件',`<p>加入「${esc(next.name)}」共 ${list.length} 道题，切换为课件中的队伍、英雄和对局设置。原题库和战报保留。</p>`,'确认导入',()=>{for(const h of custom){const old=gallery.find(x=>x.id===h.id);if(!old)gallery.push(h);else if(old.img!==h.img){const id='custom'+uid();[...teams,...seats].forEach(t=>{if(t.hero===h.id)t.hero=id});gallery.push({...h,id})}}storeGallery();party.splice(0,party.length,...seats);S.partyHeroes=seats.map(t=>t.hero);S.decks.unshift(next);S.teams=teams;if(Array.isArray(data.coverArt)&&data.coverArt.length===2&&data.coverArt.every(id=>starterById.has(id)))S.coverArt=data.coverArt;S.rules=rules;S.current=next.id;save();document.body.classList.toggle('lite',!rules.effects);if(data.startMode==='randomOne')openSingleDraw();else if(data.startMode==='pairs'){mode='pairs';home()}else hall();say('课件已导入')},library);
 }catch(err){say('无法识别课件。请选择由「打包课件」生成的 JSON 文件。')}
}
