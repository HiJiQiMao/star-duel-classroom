
// Local decks, imports and standalone course copies
function parseText(raw){
 let source=raw.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
 const start=source.search(/\S/),end=source.indexOf('\n',start);
 const sample=start<0?'':source.slice(source.lastIndexOf('\n',start)+1,end<0?source.length:end);
 // A missing answer on the first line can leave only punctuation in the question.
 const example=sample.includes('\t')||sample.includes(',')?sample:
  source.slice(end+1,end+8193).split('\n',5).find(s=>/[\t,]/.test(s))||sample;
 const sep=example.includes('\t')?'\t':example.includes(',')?',':sample.includes('，')?'，':null;
 if(!sep)return source.split('\n').map(s=>s.trim().split(/\s*(?:[|｜：:]|—| - |\s{2,}|\s+(?=[\u3400-\u9fff]))\s*/u));
 const rows=[];let line=[],field='',quoted=false;
 for(let i=0;i<=source.length;i++){
  const c=i===source.length?'\n':source[i];
  if(c==='"'&&quoted&&source[i+1]==='"'){field+='"';i++;continue}
  if(c==='"'&&(quoted||!field)){quoted=!quoted;continue}
  if(!quoted&&(c===sep||c==='\n')){
   line.push(field);field='';
   if(c==='\n'){
    // A single-field row may be a complete reading question containing
    // punctuation. Real delimiters have already been split above.
    rows.push(line);line=[];
   }
  }else field+=c;
 }
 if(quoted)throw Error('双引号未成对，请检查内容');
 return rows;
}
function readLocalFile(file,content){
 if(workbookFile(file.name))return worksheetRows(sheetAPI(),content);
 const bytes=new Uint8Array(content);let value;
 if(bytes[0]===255&&bytes[1]===254)value=new TextDecoder('utf-16le').decode(bytes);
 else if(bytes[0]===254&&bytes[1]===255)value=new TextDecoder('utf-16be').decode(bytes);
 else try{value=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{value=new TextDecoder('gb18030').decode(bytes)}
 return parseText(value);
}
const mixedExamples=[
 ['一周有几天？','7','6','8','','','单选题',''],
 ['地球是恒星。','错','','','','地球是行星。','判断题',''],
 ['计算 \\sqrt{16} + \\frac{1}{2}','4.5','','','','','数字填空',''],
 ['选出偶数','2、4','1','3','','能被 2 整除。','多选题',''],
 ['从小到大排列','1、3、5、7','','','','','排序题',''],
 ['医生','doctor','','','','注意有两个 o。','单词拼写',''],
 ['香蕉','banana','e','','','注意 a 和 n 的个数。','单词拼写',''],
 ['连词成句：我每天去上学。','I、go、to、school、every、day','','','','','排序题',''],
 ['按从小到大的顺序排列所有数字','3、5、5、9、12、18','','','','相同数字都要选。','排序题','']
];
const chemistryExamples=[
 ['2H2O=2H2↑+O2↑','通电','自然界的水','电解水时，氢气与氧气的体积比约为 2∶1。'],
 ['2H2O2=2H2O+O2↑','MnO2','空气和氧气','二氧化锰作催化剂，反应前后质量和化学性质不变。'],
 ['2KMnO4=K2MnO4+MnO2+O2↑','加热','空气和氧气','这里的二氧化锰是生成物。'],
 ['Fe+CuSO4=FeSO4+Cu','','金属材料','铁表面有红色固体析出。'],
 ['CO2+Ca(OH)2=CaCO3↓+H2O','','碳和碳的氧化物','澄清石灰水变浑浊。']
];
const chemistryColumns=['化学方程式','反应条件','单元','解析'];
act.chemTemplate=()=>exportWorkbook('星穹对决-化学方程式模板',[chemistryColumns,...chemistryExamples],'化学方程式');
const sequenceExamples=mixedExamples.slice(5);
const sequenceTip='A 列填「医生」，B 列填 doctor，G 列选「单词拼写」。排序题按正确顺序填，例如 3、5、5、9、12、18。C 至 E 列可留空，或每格填一个干扰项。';
act.mixedTemplate=()=>exportWorkbook('星穹对决-混合题库模板',[mixedColumns,...mixedExamples,...chemistryExamples.slice(0,2).map(([q,a,,note])=>[q,a,'','','',note,'化学方程式',''])]);
act.fillTemplate=()=>exportWorkbook('星穹对决-三列填空题示例',[
 ['题目','正确答案','题型'],['fēn fēn','纷纷','填空题'],['画蛇添（ ）','足','填空题'],
 ['12＋8','20','填空题'],['苹果的英文','apple','填空题']
]);
const examples=[['一年有几个月？','12','10','11','13','一年有十二个月。'],['哪个是水果？','苹果','黄瓜','白菜','生菜',''],['正方形有四条边。','对','错','','','正方形有四条相等的边。'],['5 × 3 = ?','15','8','2','12','']];
let viewed,search='',pageNo=0,editDeck;
const questionLimits={prompt:2000,option:500,note:3000};
const excelProblem=v=>/^【Excel 公式.*】$|^#(?:DIV\/0!|VALUE!|REF!|NAME\?|NUM!|NULL!|SPILL!|CALC!|N\/A)$/i.test(v);
// Editor rows are re-read without the spreadsheet header. A and B may be actual answers.
function questionHeader(row=[]){
 if(/^(?:题号|序号|编号)$/.test(norm(row[0])))row=row.slice(1);
 if(/^(?:完整)?化学方程式$/.test(norm(row[0]))&&/^(?:反应条件(?:或催化剂)?|条件)$/.test(norm(row[1])))return 'chemistry';
 if(!/^(题目|问题|题干|试题|题目内容|题干内容|单词|英文|question|word|prompt)$/.test(norm(row[0])))return '';
 const second=norm(row[1]);
 if(/^(?:(?:正确|参考|标准)?答案|answer)$/.test(second)&&/^(?:题型|题目类型|type)$/.test(norm(row[2]))&&!row.slice(3).some(clean))return 'compact';
 if(/^(?:选项\s*)?a(?:\s*选项)?$/.test(second)&&/^(?:选项\s*)?b(?:\s*选项)?$/.test(norm(row[2]))&&
    /^(?:(?:正确|参考|标准)?答案|正确选项|(?:correct )?answer|key)(?:\s*\(.*\))?$/.test(norm(row[5])))return 'indexed';
 return /答案|释义|^中文$|^含义$|^answer$|^meaning$/.test(second)?'standard':'';
}
function questionOffset(row,header){
 return header&&/^(?:题号|序号|编号)$/.test(norm(row[0]))?1:0;
}
function bankProblem(list){
 if(list.length<2)return '请至少准备两道不同的题';
 let first,needsOptions=false;
 for(const row of list){
  if(row[6])continue;
  if(!row[2]&&!row[3]&&!row[4])needsOptions=true;
  const key=optionKey(row[1]);
  if(first!==undefined&&first!==key)return '';
  first=key;
 }
 return needsOptions?'答案全部相同，请为每道题补充至少一个干扰项':'';
}
function prepareRows(data,detectHeader=true,partial=false,review=null){
 if(data.length>5002)throw Error('一次最多导入 5000 道题');
 const lines=[];
 const rows=data.map(r=>r.map(v=>clean(v).replace(/^'(?=[=+@\-＝＋－＠])/u,''))).filter((r,i)=>{
  if(!r.some(Boolean))return false;
  lines.push(i+1);return true;
 });
 const header=detectHeader&&questionHeader(rows[0]),oldKeys=header==='indexed';
 const offset=questionOffset(rows[0],header);
 const positional=oldKeys&&/正确选项|^key\b/.test(norm(rows[0][offset+5]));
 if(review)review.header=header?data[lines[0]-1]:null;
 const chemHeader=header==='chemistry'?rows[0].slice(offset).map(norm):null;
 if(header){rows.shift();lines.shift()}
 if(rows.length>5000)throw Error('一次最多导入 5000 道题');
 const list=[],seen=new Map(),reactions=new Map();
 // Keep a reference to the original row. Never discard edited choices or
 // explanations just because the question and correct answer match.
 const promptId=(text,pic)=>questionKey(text)+(pic?'\t'+pic:'');
 for(const [i,r] of (review?.existing||[]).entries()){
  if(r[6]==='化学方程式'){
   try{reactions.set(chemFormula.parse(r[0],r[1]).key+'\t'+(r[7]||''),{existing:i})}catch{}
  }else seen.set(promptId(r[0],r[7]),r);
 }
 let skipped=0;
 rows.forEach((row,idx)=>{
  const line=lines[idx];
  if(offset)row=row.slice(offset);
  const fail=message=>{throw Object.assign(Error(`第 ${line} 行${message}`),{line})};
  const check=(value,max,column,label)=>{
   if(offset)column=String.fromCharCode(column.charCodeAt(0)+offset);
   if(value?.length>max)fail(` · ${column} 列「${label}」有 ${value.length} 个字符，最多 ${max} 个，超出 ${value.length-max} 个`);
  };
  try{
  const badCell=row.findIndex(excelProblem);
  if(badCell>=0)fail(' · '+String.fromCharCode(65+offset+badCell)+' 列公式报错或未计算，请在 Excel 中重新计算并保存，或粘贴为值');
  // Only a named third column can displace the traditional first distractor.
  if(chemHeader){
   const unit=chemHeader.findIndex(v=>v==='单元'||v==='所属单元'),note=chemHeader.findIndex(v=>v==='解析'||v==='提示');
   if(row.some((v,i)=>v&&i>1&&i!==unit&&i!==note))fail('化学表只支持「化学方程式、反应条件、单元、解析」四列，后两列可省略');
   row=[row[0],row[1]||'',row[unit]||'','','',row[note]||'','化学方程式',''];
  }
  if(header==='compact'){
   if(row.slice(3).some(Boolean))fail('超出三列表头，请只填题目、正确答案和题型，或改用混合模板');
   row=[row[0],row[1],'','','','',row[2]||'',''];
  }
  let [q,a,b,c,d,note,kind='',pic='']=row;
  if(oldKeys){
   kind=pic='';
   const choices=[a,b,c,d],key=optionKey(row[5]||'');
   const text=choices.findIndex(v=>v&&optionKey(v)===key);
   const letter=/^(?:选项\s*)?([A-Da-d])$/.exec(key);
   const index=letter?'ABCD'.indexOf(letter[1].toUpperCase()):-1;
   if(!positional&&/^[A-D]$/.test(key)&&text>=0&&text!==index)
    fail('的答案同时匹配选项序号和另一项原文，请明确填写“选项'+key+'”或“选项'+'ABCD'[text]+'”');
   const pos=index<0||(!positional&&/^[a-d]$/.test(key)&&text>=0)?text:index;
   if(pos<0||!choices[pos])fail('的答案请填 A、B、C、D 或选项原文');
   a=choices.splice(pos,1)[0];[b,c,d]=choices;note=row[6];
  }
  // A full screenshot may already contain all the wording. Keep a unique
  // picture in the duplicate key, and still require its actual answer.
  if(!q&&pic&&(kind==='整题截图'||kind==='截图题'))q='看图作答';
  if(!q||!a&&!/^(?:化学方程式|化学方程式题)$/.test(kind))fail('缺少题目或正确答案');
  if(row.slice(oldKeys?7:8).some(Boolean))fail('的列数过多，请按模板填写，含逗号的内容建议从表格粘贴');
  check(q,questionLimits.prompt,'A','题目');
  if(oldKeys){
   for(let j=1;j<=4;j++)check(row[j],questionLimits.option,'ABCDE'[j],'选项 '+'ABCD'[j-1]);
  }else{
   for(let j=2;j<=4;j++)check(row[j],questionLimits.option,'ABCDE'[j],'干扰项 '+(j-1));
  }
  check(note,questionLimits.note,oldKeys?'G':'F','解析');
  kind=typeName(kind,fail);
  if(!oldKeys&&kind!=='多选题'&&kind!=='排序题')check(a,questionLimits.option,'B','正确答案');
  if(pic&&!imageName(pic))fail('的配图请填文件名，例如 地图.png');
  if(kind==='整题截图'&&!pic)fail('的整题截图需要填写配图文件名');
  if(kind==='化学方程式'){
   try{
    const parsed=chemFormula.row([q,a,b,c,d,note,kind,pic]);
    const id=parsed.key+'\t'+pic,prev=reactions.get(id);
    if(prev){
     const old=prev.existing==null?list[prev.at]:review.replacements?.get(prev.existing)||review.existing[prev.existing];
     if(old[1]!==parsed.row[1])fail('同一方程式的反应条件不同，请核对');
     const merged=chemFormula.merge(old,parsed.row);
     if(prev.existing==null)list[prev.at]=merged;
     else if(merged[2]!==old[2]||merged[5]!==old[5])(review.replacements??=new Map()).set(prev.existing,merged);
     skipped++;return;
    }
    reactions.set(id,{at:list.length});list.push(parsed.row);return;
   }catch(e){if(e.line)throw e;fail(' · '+e.message)}
  }
  if(kind==='判断题'){
   const yes=['对','正确','是','√','✓','true'],no=['错','错误','否','×','✗','false'];
   if(![...yes,...no].includes(norm(a)))fail('的判断题答案请填 对 或 错');
   a=yes.includes(norm(a))?'对':'错';b=a==='对'?'错':'对';c=d='';
  }
  if(kind==='整题截图'){
   a=optionKey(a).toUpperCase();if(!/^[A-D]$/.test(a))fail('的截图答案请填 A 至 D');
   b=c=d='';
  }
  if(kind==='填空题'){
   a=optionKey(a).replace('−','-');
   if(/^\p{Script=Han}(?:\s*[、|]\s*\p{Script=Han})+$/u.test(a))a=splitAnswer(a).join('');
   if(!validNumber(a)&&!/^\p{Script=Han}{1,16}$/u.test(a)&&!/^[a-zA-Z]{1,16}$/.test(a))
    fail('的填空题答案请填 1 至 16 个汉字、一个英文单词（最多 16 个字母）或数字（含负号和小数点最多 14 位）');
  }
  if(kind==='数字填空'){
   a=optionKey(a).replace('−','-');
   if(!validNumber(a))fail('的填空答案应为最多 14 位的数字，可含负号和小数点');
  }
  let parts;
  if(kind==='填空题'&&!validNumber(a)){
   const tile=/^[a-zA-Z]/.test(a)?/^[a-zA-Z]$/:/^\p{Script=Han}$/u;
   if([b,c,d].some(x=>x&&!tile.test(x)))fail('的填空题无需填写干扰项，选填时每格填一个同类汉字或字母');
   parts=answerParts(kind,a);
   if(parts.length+[b,c,d].filter(Boolean).length>16)fail('的填空题含干扰项最多 16 个字或字母');
  }else if(kind==='多选题'||isSequence(kind,a)){
   if(kind==='单词拼写'){
    a=optionKey(a);
    if(!/^[a-zA-Z]{2,16}$/.test(a))fail('的单词拼写请直接填写 2 至 16 个英文字母，例如 doctor。短语请用排序题');
    if([b,c,d].some(x=>x&&!/^[a-zA-Z]$/.test(x)))fail('的拼写干扰项每格只能填一个英文字母');
   }
   parts=answerParts(kind,a);
   const count=parts.length+[b,c,d].filter(Boolean).length;
   if(parts.length<2||parts.some(x=>!x)||count>(kind==='多选题'?4:16))fail(kind==='多选题'?'请用顿号分隔正确项，总共 2 至 4 项':'请填至少两项，排序项用顿号分隔，含干扰项最多 16 项');
   parts.forEach((x,i)=>check(x,questionLimits.option,'B','正确答案第 '+(i+1)+' 项'));
   if(kind==='多选题'){
    if(!b&&!c&&!d)fail('的多选题需要至少一个干扰项');
    if(new Set(parts.map(optionKey)).size!==parts.length)fail('有重复选项');
   }
   if(kind==='排序题'&&[b,c,d].some(x=>x&&/[、|｜]/.test(x)))fail('的排序干扰项每格只能填一项');
   a=kind==='单词拼写'?a:parts.join('、');
  }
  if(isDigitKind(kind,a)&&(b||c||d))fail('的数字填空请留空干扰项');
  if(b||c||d){
   const choices=new Set(parts?parts.map(optionKey):[optionKey(a)]);
   for(const value of [b,c,d])if(value){
    const key=optionKey(value);
    if(choices.has(key))fail('有重复选项，请改成不同的答案');
    choices.add(key);
   }
  }
  const item=[q,a,b||'',c||'',d||'',note||'',...(kind||pic?[kind,pic]:[])];
  const id=promptId(q,pic),prior=seen.get(id);
  if(prior){
   if((prior[6]||'')!==kind||optionKey(prior[1])!==optionKey(a))fail('与前面的同名题答案不同或题型不同');
   if([2,3,4,5].some(i=>optionKey(prior[i]||'')!==optionKey(item[i])))
    fail('与前面的同名题选项或解析不同，请核对后修改题干');
   skipped++;return;
  }
  seen.set(id,item);list.push(item);
  }catch(e){
   if(!review||e.line!==line)throw e;
   review.issues.push({line,message:e.message,row:data[line-1]});
  }
 });
 if(review?.issues.length)return {list,skipped};
 const problem=!partial&&bankProblem(list);
 if(problem)throw Error(problem);
 return {list,skipped};
}
function asText(rows){return rows.map(r=>r.map(v=>/^["]|[\n\t"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v).join('\t')).join('\n')}
act.deckCSV=()=>saveQuestionTable(viewed.name,[mixedColumns,...viewed.list.map(r=>idxList(8).map(j=>r[j]||''))],viewed.images,true);
act.template=()=>{
 const pairs=mode==='pairs',name='星穹对决-'+(pairs?'消消乐':'通用')+'题库模板';
 exportWorkbook(name,[columns,...examples].map(row=>row.slice(0,pairs?2:6)));
};
function downloadIssues(review){
 const rows=[review.header||mixedColumns.slice(),...review.issues.map(e=>e.row)];
 if(rows.some(row=>row.some(cell=>String(cell).length>32767)))return csv('待修改题目',rows);
 exportWorkbook('待修改题目',rows,'待修改题目',review.issues);
}
function exportWorkbook(name,rows,tab='题库',issues=null){
 try{
  const XLSX=sheetAPI();
  const wb=XLSX.utils.book_new(),sheet=XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols']=(rows[0]===chemistryColumns?[44,18,26,66]:[44,30,25,20,20,58,20,25]).slice(0,rows[0].length).map(wch=>({wch}));
  XLSX.utils.book_append_sheet(wb,sheet,tab);
  if(issues){
   const notes=XLSX.utils.aoa_to_sheet([['待修改表行号','原表行号','需要检查的内容'],...issues.map((e,i)=>[i+2,e.line,e.message])]);
   notes['!cols']=[{wch:18},{wch:14},{wch:90}];
   XLSX.utils.book_append_sheet(wb,notes,'检查说明');
  }
  const mixed=rows[0]===mixedColumns;
  if(mixed){
   const help=XLSX.utils.aoa_to_sheet([['题型','填写方法'],...questionKinds.map((x,i)=>[x,typeHelp[i]]),
    ['长度','题目最多 2000 个字符，每个选项最多 500 个，解析最多 3000 个。多选和排序按单个选项计算。'],
    ['配图','在 XLSX 的 H 列插入一张本地图片。也可填文件名（如 地图.png），导入后点「批量配图」。'],
    ['数学','以文本输入 \\frac{1}{2}、\\sqrt{9}、x^n、F_x 或 H_2O。多个字母用 F_{net}，也可用 Excel 上下标格式。'],
    ['整题截图','题图自带 A 到 D 选项时，可留空题目。G 列选整题截图，H 列插入图片或填文件名。']]);
   help['!cols']=[{wch:18},{wch:98}];XLSX.utils.book_append_sheet(wb,help,'填写说明');
  }
  let file=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  if(mixed&&XLSX.CFB){
   const zip=XLSX.CFB.read(new Uint8Array(file),{type:'array'}),part=XLSX.CFB.find(zip,'sheet1.xml');
   const xml=new TextDecoder().decode(new Uint8Array(part.content));
   const rule='<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="G2:G5001"><formula1>"'+questionKinds.join(',')+'"</formula1></dataValidation></dataValidations>';
   part.content=new TextEncoder().encode(xml.replace('</sheetData>','</sheetData>'+rule));part.size=part.content.length;
   file=new Uint8Array(XLSX.CFB.write(zip,{fileType:'zip',type:'array'}));
  }
  download(name+'.xlsx',file,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 }catch{csv(name,rows);say('已生成可用 Excel 打开的 CSV 文件')}
};
act.newDeck=()=>{editDeck={id:uid(),name:'',list:[]};editor()};
act.editDeck=()=>{editDeck=viewed;editor()};
act.copyDeck=()=>{editDeck={...viewed,name:viewed.name.slice(0,26)+'（副本）',id:uid()};editor()};
function editor(){
 stopVoice();
 const existing=editDeck.id===viewed.id,initial=asText(editDeck.list),images={...editDeck.images};
 let changedArt=false;
 function back(){
  if((changedArt||raw.value!==initial||name.value!==editDeck.name)&&!confirm('离开后将丢弃本次未保存的编辑，确认返回？'))return;
  disposeEditor();library();
 }
 panel(icon('edit')+(existing?'批量编辑题库':editDeck.list.length?'复制题库':'新建题库'),`<label class="fieldTitle" for="deckName">题库名称</label><input id="deckName" maxlength="30" placeholder="例如 五年级科学复习" value="${esc(editDeck.name)}">
 ${mode==='pairs'?'':rowCreator()}
 <div class="row io"><label for="raw">题目内容</label><i class="fill"></i>${btn('readFile',icon('upload')+'导入表格','sm')}${btn('template',icon('download')+'下载模板','sm subtle')}${mode==='pairs'?'':btn('fillTemplate','三列填空模板','sm subtle')+btn('chemTemplate','化学方程式模板','sm subtle')+btn('mixedTemplate','混合模板','sm subtle')+'<label class="artPicker">批量配图<input id="batchPictures" hidden type="file" accept="'+pictureAccept+'" multiple></label>'}${btn('sample','填入示例','sm subtle')}${btn('clearRaw','清空','sm subtle')}<input type="file" id="file" hidden accept=".xlsx,.xls,.csv,.tsv,.txt"></div>
 <p class="note">${mode==='pairs'?'每行一对，例如「医生,doctor」和「香蕉,banana」。可用无图单选、判断、填空和单词拼写题，至少需要两种不同的正确答案。':'化学题可用「化学方程式、反应条件」两列，单元和解析选填。混合模板选 G 列「化学方程式」，A 填完整方程式，B 填条件，无特殊条件可留空。填空可用「题目、正确答案、题型」三列。'}</p>
 ${mode==='pairs'?'':`<div class="sequenceSample">${btn('sequenceSample','填入拼写和排序示例','sm subtle')}<span>${sequenceTip}</span></div>`}
 ${mode==='pairs'?'':'<div class="columnGuide"><b>题目</b><b>正确答案</b><span>干扰项 1</span><span>干扰项 2</span><span>干扰项 3</span><span>解析</span><span>题型</span><span>配图</span></div>'}
 <textarea id="raw" class="raw" aria-label="编辑题目" spellcheck="false" rows="5" placeholder="粘贴 Excel 表格，或用英文逗号分隔&#10;一年有几个月？,12,10,11,13&#10;地球是恒星吗？,否,是">${esc(initial)}</textarea>${mode==='pairs'?'':'<p class="note">也支持带「题目、A、B、C、D、答案、解析」表头的表格。</p>'}<div class="note" id="validation" aria-live="polite"></div>`,btn('close','返回')+btn('saveDeck',existing?'保存修改':'保存并使用','primary'),{size:'wide deckEditor',block:true,close:back});
 const raw=$('#raw'),name=$('#deckName'),status=$('#validation'),fileInput=$('#file');
 const reviewBox=document.createElement('div');
 reviewBox.className='importReview';reviewBox.hidden=true;status.after(reviewBox);
 function hideReview(){reviewBox.hidden=true;reviewBox.textContent=''}
 function showIssues(review,count){
  reviewBox.hidden=false;
  reviewBox.innerHTML='<div class="reviewActions"><strong>已加入 '+count+' 道题 · '+review.issues.length+' 行未导入</strong>'+
   '<button type="button" class="btn sm" id="getIssues">下载待修改题目</button></div>'+
   '<div class="importIssues" tabindex="0"></div><small>下载后看「检查说明」，改好第一张表再追加。关闭编辑窗口前请下载。</small>';
  reviewBox.querySelector('.importIssues').textContent=review.issues.map(e=>e.message).join('\n');
  $('#getIssues').onclick=()=>downloadIssues(review);
  reviewBox.scrollIntoView({block:'nearest'});
 }
 function importTable(rows,current,fileName='',pictures){
  if(prepImportKind(rows)==='c')throw Error('这是学生名单，请从「班级管理」导入。');
  const review={issues:[],existing:current};
  const incoming=prepareRows(rows,true,true,review);
  const count=incoming.list.length;
  if(!count&&!review.issues.length&&!incoming.skipped)throw Error('表格中没有题目');
  if(count||review.replacements?.size){
   const all=current.concat(incoming.list);
   for(const [i,r] of review.replacements||[])all[i]=r;
   if(all.length>5000)throw Error('合并后超过 5000 道题，请分批导入其他题库');
   if(pictures)for(const r of incoming.list)if(r[7]&&pictures.has(r[7])){
    images[r[7]]=pictures.get(r[7]);changedArt=true;
   }
   raw.value=asText(all);imported=true;cachedText=null;
   if(fileName&&!name.value.trim())name.value=fileName.replace(/\.[^.]+$/,'').slice(0,30);
   // Both sets are already validated. Only the size and auto-generated
   // distractors depend on the combined bank. A manual edit invalidates this cache.
   const problem=bankProblem(all);
   if(problem){cachedText=raw.value;cachedList=null;status.className='note problem';status.textContent=problem}
   else validated(raw.value,{list:all,skipped:incoming.skipped});
  }
  if(review.issues.length)showIssues(review,count);
  else say('已加入 '+count+' 道题'+(incoming.skipped?'，已合并 '+incoming.skipped+' 道重复题':''));
 }
 const controller=new AbortController();
 let timer=0,cachedText=null,cachedList=null,loading=false,imported=false;
 raw.onpaste=event=>{
  const text=event.clipboardData?.getData('text/plain')||'';
  if(!/[\n\r\t]/.test(text))return;
  imported=true;
  if(loading||raw.value.trim()||!text.trim().includes('\n')||event.clipboardData?.files.length)return;
  try{
   const rows=parseText(text);
   event.preventDefault();hideReview();importTable(rows,[]);
  }catch(e){say(e.message,5000)}
 };
 // Do not keep the detached textarea and its parsed 5000 rows alive in act.
 function disposeEditor(){
  clearTimeout(timer);controller.abort();
  for(const action of ['sample','sequenceSample','clearRaw','readFile','saveDeck'])delete act[action];
  editDeck=null;
 }
 function validated(text,{list,skipped}){
  cachedText=text;cachedList=list;
  const unit=mode==='pairs'?'对':'题';
  const prefix=mode==='rush'?'共':['multi','random','randomOne','solo','pairs'].includes(mode)?'每人':'每队';
  const preview={list},count=questionCount(preview);
  const issue=mode==='pairs'&&!count?pairIssue(preview):'';
  status.className=issue?'note problem':'note good';
  status.textContent=`${list.length} 道有效题 · ${issue||prefix+' '+count+' '+unit}${skipped?' · 已合并 '+skipped+' 道重复题':''}`;
  const missing=new Set(list.map(r=>r[7]).filter(key=>key&&!images[key]));
  if(missing.size){status.className='note problem';status.textContent+=' · 缺 '+missing.size+' 张配图，请选择「批量配图」匹配 '+[...missing].slice(0,2).join('、')}
  return list;
 }
 function parse(){
  clearTimeout(timer);
  const text=raw.value;
  if(cachedText===text)return cachedList;
  try{
   return validated(text,prepareRows(parseText(text)));
  }
  catch(err){
   cachedText=text;cachedList=null;
   status.className='note problem';status.textContent=err.message;
   return null;
  }
 }
 // A save always checks the current value, including a paste followed by an immediate click.
 raw.oninput=event=>{
  clearTimeout(timer);cachedText=null;
  if(!raw.value.trim()){
   status.className='note';
   status.textContent='每库 2 至 5000 题。题目、单个选项、解析分别最多 2000、500、3000 个字符。XLSX 最多 16 MB，XLS、CSV、TSV、TXT 最多 8 MB。';
   cachedText=cachedList=null;
  }else if(event&&(event.isComposing||raw.value.length>4096)){
   status.className='note';status.textContent='正在核对题目…';
   timer=setTimeout(()=>{if(raw.isConnected)parse()},135);
  }else parse();
 };
 if(mode!=='pairs')wireCreator(raw,images,()=>{changedArt=imported=true;cachedText=null;raw.oninput()},setLoading);
 raw.oninput();
 act.sequenceSample=()=>{
  if(loading)return;
  try{
   let rows=raw.value.trim()?parseText(raw.value):[];
   const first=rows.find(r=>r.some(clean));
   if(questionHeader(first)==='compact')rows=prepareRows(rows,true,true).list;
   if(questionHeader(first)==='indexed')return say('当前为 A 至 D 选项表，请在新题库中使用拼写和排序示例');
   const seen=new Set(rows.map(r=>questionKey(clean(r[0])))),add=sequenceExamples.filter(r=>!seen.has(questionKey(r[0])));
   if(!add.length)return say('示例已在题库中');
   if(first&&/^(?:序号|题号|编号)$/.test(norm(first[0])))return say('当前表格有编号列，请在新题库中使用拼写和排序示例');
   raw.value=asText(rows.concat(add));if(!name.value)name.value='拼写与排序练习';raw.oninput();
   raw.scrollTop=raw.scrollHeight;
  }catch(e){say(e.message)}
 };
 act.sample=()=>{raw.value+=(raw.value.trim()?'\n':'')+asText(examples);if(!name.value)name.value='示例挑战';parse()};
 act.clearRaw=()=>{raw.value='';imported=false;hideReview();raw.oninput()};
 act.readFile=()=>fileInput.click();
 function setLoading(active){
  loading=active;raw.readOnly=active;fileInput.disabled=active;if($('#batchPictures'))$('#batchPictures').disabled=active;
  for(const action of ['readFile','clearRaw','sample','sequenceSample','saveDeck']){
   const button=modal.querySelector('[data-do="'+action+'"]');if(button)button.disabled=active;
  }
 }
 fileInput.onchange=()=>readTable(fileInput.files[0]);
 fileInput.addEventListener('bankfile',e=>readTable(e.detail));
 async function readTable(file){
  fileInput.value='';
  if(loading||!file)return;
  if(!/\.(xlsx?|csv|tsv|txt)$/i.test(file.name))return say('请选择 Excel、CSV、TXT 或 TSV 题库文件');
  const workbook=/\.xlsx$/i.test(file.name),limit=workbook?16:8;
  if(file.size>limit*1024*1024)return say(`文件超过 ${limit} MB，请分批导入`);
  let current=[];
  try{if(raw.value.trim())current=prepareRows(parseText(raw.value),true,true).list}
  catch{return say('请先修正或清空输入区，再追加新题')}
  clearTimeout(timer);
  const before=status.textContent;
  setLoading(true);
  try{
   const result=await importRows(file,controller.signal,false,workbook?'first':false);
   if(!fileInput.isConnected||!result)return;
   if(!workbook)return importTable(result,current,file.name);
   const sheet=result.sheets[0];if(!sheet)throw Error('第一张工作表为空或已隐藏，请将题库放到第一张表');
   if(prepImportKind(sheet.rows)==='c')throw Error('这是学生名单，请从「班级管理」导入。');
   applyMathRuns(sheet);
   // Stage all embedded images before publishing any of the imported rows.
   // Make a fresh name if two workbooks both refer to image1.png.
   const pictures=new Map();let bytes=0;
   if(result.art.size){
    const add=(key,src)=>{
     if((bytes+=src.length)>48*1024*1024)throw Error('题图过多，请分成多个题库');
     const known=images[key]||pictures.get(key);
     if(known&&known!==src)key=picturedName(src);
     pictures.set(key,src);return key;
    };
    await workbookPictures(result.art,status,controller.signal,add)(sheet.index,sheet.rows);
    if(controller.signal.aborted||!fileInput.isConnected)return;
   }
   status.textContent=before;
   importTable(sheet.rows,current,file.name,pictures);
  }catch(err){
   if(!fileInput.isConnected)return;
   status.textContent=before;
   say(/[\u4e00-\u9fff]/.test(err.message)?err.message:'无法读取文件，请检查工作表或使用模板',5000);

  }finally{if(fileInput.isConnected)setLoading(false)}
 };
 act.saveDeck=()=>{
  if(loading)return;
  const list=parse(),title=clean(name.value);if(!list)return say(status.textContent);if(!title)return say('请填写题库名称');
  const d={id:editDeck.id,name:title,list,tag:editDeck.tag||'自选'};
  try{attachImages(d,images)}catch(e){return say(e.message,5000)}
  if(editDeck.subjects){
   // The same caption ("看图作答") can denote different subjects. Match
   // the same prompt and picture pair used for duplicate detection.
   const key=r=>questionKey(r[0])+'\t'+(r[7]||'');
   const previous=new Map(editDeck.list.map((r,i)=>[key(r),editDeck.subjects[i]]));
   d.subjects=list.map((r,i)=>previous.get(key(r))||(list.length===editDeck.list.length&&editDeck.subjects[i])||'自选');
  }
  const ask=imported&&(changedArt||raw.value!==initial);
  disposeEditor();
  if(existing)return commitDeck(d,'题库已保存',{reset:true,imported:ask});
  applyDeckChange(d.id,d);S.current=d.id;const saved=save();refreshSetup();
  if(!ask||!offerHTMLSave('已添加「'+title+'」 · '+list.length+' 道题',dismiss,saved))say('已使用「'+title+'」');
 };
}
act.loadPack=()=>$('#course').click();
function bankDrag(e){
 if(!modal.open||!modal.classList.contains('bankDialog')&&!modal.classList.contains('deckEditor'))return;
 const data=e.dataTransfer;
 if(!data||!Array.from(data.types).includes('Files')&&!data.files.length)return;
 e.preventDefault();e.stopPropagation();
 if(e.type==='dragover'){data.dropEffect='copy';return}
 if(data.files.length!==1)return say('请每次拖入一份题库表格或课件');
 const file=data.files[0],input=modal.querySelector('#course');
 if(input?.disabled||modal.querySelector('#file')?.disabled)return;
 if(/\.(?:json|html?)$/i.test(file.name)){
  if(!input)return say('请先保存当前编辑，再到「题库」导入课件');
  return loadCourse({target:input},file);
 }
 if(!/\.(?:xlsx?|csv|tsv|txt)$/i.test(file.name))return say('请拖入题库表格或课件。图片请用「批量配图」');
 if(input)act.newDeck();
 modal.querySelector('#file')?.dispatchEvent(new CustomEvent('bankfile',{detail:file}));
}
for(const type of ['dragover','drop'])modal.addEventListener(type,bankDrag);
// Read only the JSON data block, never execute the source document.
async function lessonData(file){
 const html=/\.html?$/i.test(file.name);
 const error=message=>{throw Object.assign(Error(message),{lesson:true})};
 if(file.size>(html?180:96)*1024*1024)error('文件过大，请在原游戏中分批导出 JSON 课件。');
 const text=await file.text();
 if(!html)return JSON.parse(text);
 const tag='<script id="pack" type="application/json">',at=text.indexOf(tag);
 const end=at<0?-1:text.indexOf('</scr'+'ipt>',at);
 if(at<0||end<0)error('没有找到课件资料，请选择游戏导出的 HTML 或 JSON。');
 if(/<body\b[^>]*\bdata-startup/i.test(text.slice(0,at)))error('请先打开原游戏并解锁，再导出 JSON 课件。');
 const data=JSON.parse(text.slice(at+tag.length,end));
 if(!data)error('原始游戏文件里没有保存题库，请从原游戏导出课件后再导入。');
 if(data.gate||data.startup)error('请先打开原游戏并解锁，再导出 JSON 课件。');
 // Single-bank HTML hides every built-in unit to run on its own. Import it
 // as one additional deck, just like its JSON counterpart.
 const lib=data.library;
 if(lib?.decks?.length===1&&lib.decks[0]?.id===lib.current&&
    (data.scope==='one'||(!data.scope&&units.every(u=>u.id==='quiz-samples'||lib.unitChanges?.[u.id]===null)))){
  data.deck=lib.decks[0];delete data.library;
 }
 return data;
}
function courseBanks(data){
 const validId=v=>typeof v==='string'&&/^[a-z0-9_-]{1,80}$/i.test(v)&&!Object.prototype.hasOwnProperty.call(Object.prototype,v);
 function parseBank(d,id){
  if(!d||!validId(id)||!Array.isArray(d.list)||!d.list.every(row=>Array.isArray(row)&&row.every(v=>typeof v==='string'))||!clean(d.name))throw Error();
  const {list}=prepareRows(d.list,false);
  const next={id,name:clean(d.name).slice(0,32),tag:clean(d.tag||'自选').slice(0,12),list};
  attachImages(next,d.images);
  if(Array.isArray(d.subjects)&&d.subjects.length===list.length)next.subjects=d.subjects.map(x=>clean(x).slice(0,12));
  return next;
 }
 if(!data.library){
  const next=parseBank(data.deck,uid());
  return {decks:[next,...S.decks],unitChanges:S.unitChanges,current:next.id};
 }
 const full=data.library,unitsChanged={},seen=new Set(units.map(d=>d.id));
 for(const [key,d] of Object.entries(full.unitChanges||{})){
  if(!seen.has(key))throw Error();
  unitsChanged[key]=d===null?null:parseBank(d,key);
 }
 const decks=full.decks.map(d=>{
  if(seen.has(d.id))throw Error();seen.add(d.id);return parseBank(d,d.id);
 });
 const result={decks,unitChanges:unitsChanged,current:full.current},list=availableDecks(result);
 if(!list.some(d=>d.id===result.current))result.current=list[0]?.id||'';
 return result;
}
// A syntactically valid data URL can still contain a truncated picture. Decode
// each distinct imported image once before the user confirms a replacement.
async function checkLessonPictures(banks,heroes,active){
 const checked=new Set();
 async function verify(src,label){
  if(checked.has(src))return;
  const image=new Image();
  try{
   image.decoding='async';image.src=src;await image.decode();
   checked.add(src);
  }catch{throw Object.assign(Error('课件中的'+label+'无法读取，请检查原图后重新导出。'),{lesson:true})}
  finally{image.removeAttribute('src')}
 }
 for(const bank of banks)for(const [name,data] of Object.entries(bank?.images||{})){
  if(!active())return;
  await verify(data,'题图「'+name+'」');
 }
 for(const h of heroes){
  if(!active())return;
  await verify(h.img,'英雄图片「'+h.name+'」');
 }
}
function courseRoster(raw){
 if(!raw)return null;
 const labels=new Set(),classes=raw.classes.map(c=>{
  const label=clean(c.label).slice(0,24);
  if(!label||labels.has(norm(label))||!Array.isArray(c.people)||c.people.some(n=>typeof n!=='string'))throw Error();
  labels.add(norm(label));
  const preview=rosterPreview(c.people.map(n=>[n]),{head:-1,name:0,num:-1});
  if(preview.issues.length||preview.people.length!==c.people.length)throw Error();
  const next={id:uid(),label,people:preview.people};
  if(c.fixedGroups!==undefined){
   try{next.fixedGroups=checkedFixedGroups(c.fixedGroups,next.people)}
   catch{throw Object.assign(Error('课件的分组有重复、空组或名单外成员，请在原电脑核对分组后重新导出。'),{lesson:true})}
  }
  return next;
 });
 const last=raw.classes.findIndex(c=>c.id===raw.lastClass);
 return {classes,lastClass:(classes[last]||classes[0])?.id};
}
// A lesson carries gameplay rules. The arena and animation preference belong to this device.
function courseRules(r){
 const rules={...defaultRules,...duelPreferences(r,true),relayRule:relayPreference(r,true),effects:S.motion!=='lite',heroStyle:S.rules?.heroStyle==='cartoon'?'cartoon':'real'};
 const choices={
  chemLevel:['basic','standard','challenge'],chemBoard:['group','full'],
  finish:['first','score'],pairSize:[1,2,3,4],partySize:idxList(10).map(i=>i+3),
  draft:['free','turn'],timer:[0,60,90,120,180],pace:[.75,1,2],
  illustrated:[true,false],turns:[true,false],bossLevel:[0,1,2],
  relaySize:[0,2,3,5],relayHelp:[true,false],relayChest:[true,false]
 };
 for(const [key,values] of Object.entries(choices))if(values.includes(r[key]))rules[key]=r[key];
 for(const key of ['goal','singleGoal','bossGoal','bombGoal'])if(validGoal(r[key]))rules[key]=r[key];
 return rules;
}
async function loadCourse(e,drop){
 const input=e.target,file=drop||input.files[0];input.value='';if(!file||input.disabled)return;
 input.disabled=true;
 try{
  const data=await lessonData(file);if(!input.isConnected)return;
  const r=data.rules,materialsOnly=data.teams==null&&(!!data.library||!!data.deck);
  if(!r||!materialsOnly&&(!Array.isArray(data.teams)||data.teams.length!==2))throw Error();
  const incoming=courseBanks(data),roster=data.roster?.classes?.length===0?null:courseRoster(data.roster);
  const message=data.library?'将用课件中的 '+availableDecks(incoming).length+' 份题库替换当前全部题库。请先导出需要保留的内容。':
   '加入「'+esc(incoming.decks[0].name)+'」共 '+incoming.decks[0].list.length+' 道题，原题库保留。';
  // A shared lesson never contains a student's wardrobe. Existing IDs must
  // remain usable when a teacher imports someone else's lesson for its bank.
  const optional=roster&&S.classes.length>0;
  const grouped=roster?.classes.filter(c=>c.fixedGroups).length||0;
  const groupNote=grouped?`其中 ${grouped} 个班带有固定分组。`:'这份课件没有保存班级分组。';
  const names=optional?`<label class="saveFollow"><input id="courseReplaceClasses" type="checkbox">用课件的 ${roster.classes.length} 个班替换本机 ${S.classes.length} 个班</label>
   <p class="note">${groupNote}默认保留本机名单和分组。替换会重置抽签进度，新班级不会继承原有衣橱，请先做好私人备份。</p>`:
   roster?`将导入课件中的 ${roster.classes.length} 个班级。${groupNote}`:'班级名单和固定分组保留。';
  // Old lessons may contain just the display flag. Leave existing lists and visibility together.
  let prizes;
  try{prizes=checkedRewards(data)}
  catch{throw Object.assign(Error('课件奖惩清单无效，未导入。请在原机核对后重新导出。'),{lesson:true})}
  const different=prizes.rewards&&!sameRewards(S,prizes),protect=different&&customRewards(S);
  const prizeChoice=different?`<label class="saveFollow"><input type="checkbox" id="courseRewards" ${protect?'':'checked'}>使用课件奖惩（奖励 ${prizes.rewards.win.length} 项、惩罚 ${prizes.rewards.lose.length} 项，${prizes.rewardPublic?'公开清单':'抽中揭晓'}）</label>`+
   (protect?'<p class="note">本机已有自定义奖惩。勾选后替换，取消勾选则保留。</p>':''):'';
  const rules=courseRules(r);
  if(r.chemScope?.id===(data.library?.current||data.deck?.id)&&Array.isArray(r.chemScope?.units)){
   const bank=availableDecks(incoming).find(d=>d.id===incoming.current);
   if(bank){
    const valid=new Set(chemistry.info(bank).names),units=r.chemScope.units.filter(v=>valid.has(v));
    if(units.length)rules.chemScope={id:bank.id,units:[...new Set(units)]};
   }
  }
  const custom=(materialsOnly?[]:data.heroes||[]).slice(0,14).filter(h=>typeof h.img==='string'&&/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(h.img)&&/^custom[a-z0-9]+$/.test(h.id)&&Number.isInteger(h.kit)&&kits[h.kit]).map(h=>({id:h.id,name:clean(h.name).slice(0,7),img:h.img,kit:h.kit,photo:!!h.photo}));
  const teams=materialsOnly?null:data.teams.map((t,i)=>{if(!Array.isArray(t.members)||!t.members.length)throw Error();return {name:clean(t.name).slice(0,8)||defaults(i).name,hero:[...starters,...custom].some(h=>h.id===t.hero)?t.hero:defaults(i).hero,members:t.members.slice(0,60).map(m=>({name:clean(m.name).slice(0,12),face:Number.isInteger(m.face)&&faces[m.face]?m.face:0}))}});
  const importedBanks=data.library?[...incoming.decks,...Object.values(incoming.unitChanges)]:[incoming.decks[0]];
  await checkLessonPictures(importedBanks,custom,()=>input.isConnected);
  if(!input.isConnected)return;
  const seats=partySetup(data.partyHeroes,custom);
  const portable=portableClasses?.status()||sourceData?.connected();
  const carry=roster&&portable?'<p class="note">导入后，学生姓名会随整个游戏文件夹一起复制。请勿公开分享。</p>':'';
  const scope=materialsOnly?'保留本机队伍、英雄、对局设置和战报。':'使用课件的队伍、英雄和对局设置，战报保留。';
  confirmBox('导入课堂课件','<p>'+message+'</p><p>'+names+'</p>'+prizeChoice+carry+'<p class="note">'+scope+'</p>',data.library?'确认替换并导入':'确认导入',()=>{
   const takeClasses=roster&&(!optional||$('#courseReplaceClasses').checked);
   if(!materialsOnly){
    for(const h of custom){const old=gallery.find(x=>x.id===h.id);if(!old)gallery.push(h);else if(old.img!==h.img){const id='custom'+uid();[...teams,...seats].forEach(t=>{if(t.hero===h.id)t.hero=id});gallery.push({...h,id})}}
    storeGallery();party.splice(0,party.length,...seats);S.partyHeroes=seats.map(t=>t.hero);
    S.teams=teams;if(takeClasses||!S.groups?.[0]?.classId)S.useGroups=false;
    if(Array.isArray(data.coverArt)&&data.coverArt.length===2&&data.coverArt.every(id=>starterById.has(id)))S.coverArt=data.coverArt;
    S.rules=rules;
    if(data.silkRules)S.silkRules=silkPreferences(data.silkRules);
   }
   const takeRewards=different&&$('#courseRewards').checked;
   if(takeRewards)Object.assign(S,prizes);
   Object.assign(S,incoming);
   if(takeClasses){installRoster(S,roster);if(S.roll?.classId)S.roll=numericRoll(numberRange(),S.numberProgress,S.roll.single)}
   if(screen!=='prep')syncMotion();const saved=save();
   if(screen==='prep'||screen==='silkSetup')refreshSetup();
   else if(data.startMode==='silk'&&deck().id)act.silkSetup();
   else if(data.startMode==='randomOne'&&deck().id)openSingleDraw();else if(data.startMode==='pairs'&&deck().id){mode='pairs';home()}else hall();
   const summary='课件中的题库'+(takeClasses?'、名单':'')+(takeRewards?'、抽奖奖惩':'')+'已导入';
   if(!offerHTMLSave(summary,dismiss,saved)){
    const warning=portableClasses?.status().warning||portableBanks?.status().warning;
    say(warning||summary,warning?6500:3000);
   }
  },library,data.library?'bad':'primary');
  if(optional&&!data.library)$('#courseReplaceClasses').onchange=e=>{
   const target=$('#modal [data-do=yes]'),replace=e.target.checked;
   target.textContent=replace?'确认替换并导入':'确认导入';
   target.classList.toggle('bad',replace);target.classList.toggle('primary',!replace);
  };
 }catch(err){
  if(input.isConnected)say(err.lesson?err.message:'无法识别课件，请选择游戏导出的 JSON 或未加锁的 HTML。',4600);
 }finally{input.disabled=false}
}
