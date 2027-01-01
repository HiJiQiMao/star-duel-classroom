// Save only confirmed display names. Exporting names into a lesson is opt-in.
function detectRoster(rows){
 const key=x=>norm(x).replace(/[\s*（()）_·-]/g,'');
 const width=Math.min(32,Math.max(1,...rows.slice(0,80).map(r=>r.length)));
 let head=-1,name=-1,num=-1,group=-1;
 for(let j=0;j<Math.min(25,rows.length);j++){
  const row=rows[j].slice(0,width).map(key);
  const find=row.findIndex(x=>/^(学生姓名|学生名字|姓名|名字|学生|学员姓名|选手姓名|姓名必填|姓名中文|中文姓名|name|studentname)$/.test(x));
  if(find>=0){
   head=j;name=find;
   num=row.findIndex(x=>/^(学号|学号选填|编号|座号|学生编号|班级学号|序号|考号|id|studentid|number)$/.test(x));
   group=row.findIndex(x=>/^(?:小组|组|小组名称|小组名|小组编号|组别|组名|组号|分组|分组名称|所属小组|所在小组|队名|队伍|group|groupname|team|teamname)(?:选填|可选)?$/.test(x));
   break;
  }
 }
 if(name<0){
  const sample=rows.find(r=>r.some(clean))||[];
  name=Math.max(0,sample.findIndex(v=>clean(v)&&!/^\d+$/.test(clean(v))));
  if(name>0&&/^\d+$/.test(clean(sample[0])))num=0;
 }
 return {head,name,num,group,width};
}
function rosterPreview(rows,{head,name,num,group=-1,showNumbers=false}){
 const entries=[],unique=new Map(),counts=new Map(),issues=[];
 let empty=0,duplicates=0;
 const issue=(n,why)=>{if(issues.length<3)issues.push(`第 ${n} 行${why}`)};
 if(name===num)return {people:[],duplicates,empty,issues:['姓名和学号需要选不同的列']};
 if(group>=0&&(group===name||group===num))return {people:[],duplicates,empty,issues:['小组、姓名和学号需要选不同的列']};
 const grouped=group>=0&&rows.some((row,i)=>i>head&&clean(row[group]));
 const merged=new Map();
 if(grouped)for(const [column,first,last] of rows.groupMerges||[]){
  if(column!==group||first<=head)continue;
  for(let i=first+1;i<=last;i++){
   if(merged.has(i)){issue(i+1,'有重叠的合并小组，请先核对表格');break}
   merged.set(i,rows[first][group]);
  }
 }
 for(let i=head+1;i<rows.length;i++){
  const raw=String(rows[i][name]??''),person=clean(raw),id=num<0?'':clean(rows[i][num]);
  const label=grouped?clean(rows[i][group])||(person?clean(merged.get(i)):''):'';
  if(excelProblem(person)||excelProblem(id)){issue(i+1,'姓名或学号公式异常，请重新计算或粘贴为值');continue}
  if(!person){if(id||label)issue(i+1,'缺少姓名');else empty++;continue}
  if(grouped&&!label){issue(i+1,'缺少小组，请补齐或选择「不导入分组」');continue}
  if(excelProblem(label)||label.length>10){issue(i+1,'小组名称无效，请填 1 至 10 个字符');continue}
  if(/[\t\n\r,，、;；]/.test(raw)||person.length>12||/^[=+@]/.test(person)){
   issue(i+1,'的姓名需在 12 个字符内，且一格只填一人');continue
  }
  const k=norm(person),code=norm(id),pairKey=JSON.stringify([k,code]);
  if(unique.has(pairKey)){
   if(unique.get(pairKey)!==label)issue(i+1,'的同一学生出现在不同组，请核对学号与小组');
   else duplicates++;
   continue;
  }
  unique.set(pairKey,label);counts.set(k,(counts.get(k)||0)+1);
  entries.push({person,id,k,line:i+1,label});
 }
 const people=[],used=new Set(),byName=new Map();
 for(const e of entries){
  const same=counts.get(e.k)>1;
  if(same&&!e.id){issue(e.line,'与其他同学重名，请补学号或修改姓名');continue}
  const n=same||showNumbers&&e.id?e.person+'·'+e.id:e.person;
  if(n.length>12||/[\t\n\r,，、;；]/.test(n)||used.has(norm(n))){
   issue(e.line,'的姓名和学号过长或重复，请将显示名控制在 12 个字符内');continue
  }
  used.add(norm(n));people.push(n);
  if(e.label){
   if(!byName.has(e.label))byName.set(e.label,[]);
   byName.get(e.label).push(n);
  }
 }
 if(!people.length&&!issues.length)issues.push('没有识别到姓名，请调整列或起始行');
 if(people.length>200)issues.push('每个班最多 200 人，请分班导入');
 if(grouped&&!issues.length&&byName.size<2)issues.push('固定分组至少需要 2 个不同的组名。只导入姓名可选「不导入分组」。');
 const fixedGroups=grouped&&!issues.length?Array.from(byName,([name,members])=>({name,members})):undefined;
 return {people,duplicates,empty,issues,fixedGroups};
}
// Class edits leave previously earned outfits intact for undo and returning
// pupils. Only read the names on an actual edit. Do not create a silk room.
function rosterOutfits(id,prior){
 try{
  const raw=localStorage.getItem(lockerKey(id));
  if(prior?.raw===raw)return prior;
  const rows=raw==null?[]:JSON.parse(raw).people;
  return {raw,names:new Set(rows.map(row=>row[0]))};
 }catch{return null}
}
function rosterLinks(original,edited,outfits){
 const old=new Set(original),next=new Set(edited);
 return {returning:edited.filter(n=>!old.has(n)&&outfits.has(n)),leaving:original.filter(n=>!next.has(n)&&outfits.has(n))};
}
// Use the same name matching as roll call, then persist the current spelling.
// An unrelated edit must not put an excluded student back into the draw.
function rosterProgress(people,history){
 const names=new Map(people.map(n=>[norm(n),n]));
 const retained=list=>[...new Set(list.map(n=>names.get(norm(n))).filter(Boolean))];
 return {round:history.round||1,used:retained(Array.isArray(history.used)?history.used:[]),
  absent:retained(splitNames(history.absent)).join('、')};
}
act.nameTemplate=()=>exportWorkbook('星穹对决-学生名单模板',[
 ['姓名','学号（选填）','小组（选填）'],['顾言','01','晨星组'],['许知夏','02','月光组'],['陈墨','03','晨星组'],['叶青','04','银河组'],['林云','05','月光组'],['顾言','06','银河组']
],'班级名单');
// The native modal also receives drops on its backdrop. Bind once to that
// dialog, so switching classes never stacks listeners on the workbench.
function rosterDrag(e){
 if(!modal.open||!modal.classList.contains('classPanel'))return;
 const zone=modal.querySelector('#classDrop'),data=e.dataTransfer;
 if(e.type==='dragleave'){
  if(!modal.contains(e.relatedTarget))zone?.classList.remove('dragging');
  return;
 }
 if(!data||!Array.from(data.types).includes('Files')&&!data.files.length)return;
 e.preventDefault();e.stopPropagation();
 // Never import over an open preview or while the previous file is being read.
 if(!zone){data.dropEffect='none';return}
 if(e.type==='drop'){
  zone.classList.remove('dragging');
  zone.dispatchEvent(new CustomEvent('rosterfiles',{detail:data.files}));
 }else{
  data.dropEffect='copy';zone.classList.add('dragging');
 }
}
for(const type of ['dragenter','dragover','dragleave','drop'])modal.addEventListener(type,rosterDrag);
act.classroomList=where=>{
 const quick=where==='quick',draw=where==='draw'||where==='edit',teams=where==='teams';
 const seats=where==='seats'||quick&&['pairs','multi'].includes(setup.id);
 if(rolling)return;
 const back=()=>{if(quick)renderLaunch();else if(teams)teamScreen();else if(where==='edit')editRoll();else if(where==='silk')silkHub.refresh();else dismiss()};
 const classes=()=>S.classes||[];
 let undoClasses=null;
 let chosen=classes().find(c=>c.id===S.lastClass)||classes()[0],session=null,controller,fileName='',picked=[],editing=null;
 const abort=()=>{controller?.abort();controller=null};
 const cancel=()=>{abort();dispose();back()};
 function dispose(){
  session=null;delete act.managePeople;delete act.classRange;delete act.reviseNames;delete act.exportGroups;delete act.updateGroups;
  for(const key of ['readNames','editClass','saveClass','deleteClass','classUse','selectOne','chooseSample','resetPick','pasteClass','newClass','manageClasses','classDeletes','classGroups','rotateClass','undoClasses','carryClasses','packClasses'])delete act[key];
 }
 const play=bindClassPlay(where,classes,()=>chosen,picked,cancel,dispose);
 function show(){
  editing=null;delete act.reviseNames;
  const cls=classes(),list=chosen?.people||[],ready=!!chosen;
  const filePicker='<input type="file" id="classFile" accept=".xls,.xlsx,.csv,.txt,.tsv" hidden>';
  const template=btn('nameTemplate',icon('download')+'下载模板','sm subtle');
  const paste=btn('newClass',icon('copy')+'粘贴名单','sm');
  const imports=ready?`<div class="classImports">${template+paste}</div>`:'';
  const drop=`<button type="button" id="classDrop" data-do="readNames">${icon('upload')}<span><b>拖入学生名单，或点击选择文件</b><b class="dropActive">松开鼠标，预览学生名单</b><small>Excel、CSV、TXT、TSV · 每次一份，最大 8 MB</small></span></button>`;
  const groupButton=play.groupButton(id=>{
   if(id)chosen=classes().find(c=>c.id===id)||chosen;
   show();
  });
  const seatTools=play.seatTools(show);
  const grouped=ready&&((S.groups?.[0]?.classId===chosen.id)||(S.groupSets||[]).some(set=>set?.[0]?.classId===chosen.id));
  const roster=ready?`<div class="classPicker classPrimaryRow"><div class="classChoiceBox"><small>当前班级</small><div class="classChoiceLine"><select id="classChoice" aria-label="切换班级">${play.options()}</select><span class="classRosterCount">${list.length} 人</span><span class="classRosterState ${grouped?'isGrouped':'isPlain'}">${grouped?'已分组':'未分组'}</span></div></div>
   <div class="classActions" aria-label="班级操作">${groupButton+btn('editClass',icon('edit')+'编辑名单','sm subtle')+btn('classDeletes',icon('trash')+'删除选项','sm subtle dangerLink','','aria-haspopup="dialog"')}</div></div>
   ${seatTools.bar}
   <div class="classGrid" id="classStudents">${list.map((person,i)=>seats?btn('selectOne',esc(person),'sm',i):`<span>${esc(person)}</span>`).join('')}</div>`:
   `<div class="classEmpty"><h3>添加第一个班级</h3><p>先预览名单，确认无误后再保存。</p>${drop}
   <div class="center">${paste+template}</div>
   <small>读取首张表的前 32 列 · 每班最多 200 人<br>支持「姓名、学号、小组」。可只填姓名，重名请填学号。</small></div>`;
  const range=numberRangeRow(where,show,ready?'':groupButton,cancel);
  const contents=ready?roster+drop+range:range+roster;
  const actions=play.buttons(ready);
  const store=portableClasses?.status();
  const status=!store?htmlStorageBanner(true,where):store.warning?
   `<div class="classStorage warning" role="status"><span>${esc(store.warning)}</span>${store.ready?btn('carryClasses','重试保存','sm'):''}</div>`:'';
  const tools=(ready?btn('packClasses',icon('download')+'导出课件','sm subtle'):'')+
   (grouped&&groupButton?btn('exportGroups','导出分组表','sm subtle'):'')+(undoClasses?btn('undoClasses','撤销删除','sm'):'');
  panel(icon('people')+(groupButton?'班级管理':'班级名单'),filePicker+status+contents+`<p class="note" id="classHint">${seats?seatTools.hint:teams?'随机分队最多 120 人，保存阵容后生效。':ready&&!groupButton?'战报记录实际参赛人。':''}</p>`,
   btn('close','返回','subtle')+tools+'<i class="fill"></i>'+actions,{close:cancel,size:ready?'wide classPanel':'classPanel',tools:imports});
  const file=$('#classFile');
  file.onchange=()=>{if(file.files.length)read(file.files);file.value=''};
  $('#classDrop').addEventListener('rosterfiles',e=>read(e.detail));
  act.readNames=()=>file.click();
  if(ready)$('#classChoice').onchange=e=>{chosen=cls[+e.target.value];picked.length=0;show()};
  if(seats&&ready)play.seatInfo();
 }
 act.packClasses=()=>{viewed=deck();packDialog(show)};
 act.exportGroups=()=>{
  const groups=rosterFields(S).classes.find(c=>c.id===chosen?.id)?.fixedGroups;
  const rows=(groups||[]).flatMap(g=>g.members.map(n=>[n,g.name]));
  if(!rows.length||rows.length!==chosen.people.length)return say('名单和分组不一致，请先到「分组管理」同步最新名单，核对后保存。',5000);
  exportWorkbook(chosen.label.replace(/[\\/:*?"<>|]/g,'_')+'-分组表',[['姓名','小组'],...rows],'班级分组');
 };
 act.classDeletes=()=>panel(icon('trash')+'删除选项',
  '<p class="note">当前班级 · '+esc(chosen.label)+'</p><div class="classDeleteOptions">'+
  btn('managePeople','批量删学生')+btn('deleteClass','删除本班','subtle dangerLink')+btn('manageClasses','批量删班级','subtle dangerLink')+'</div>',
  btn('close','返回'),{size:'small',close:show});
 act.carryClasses=()=>{portableClasses.write(true);show()};
 act.editClass=()=>{
  editing=chosen;fileName=chosen.label;
  panel(icon('edit')+'编辑班级名单',`<p class="note">每行一人，可以改名、增删。仍在名单中的同学保留抽签进度，历史战报不变。</p><textarea id="pasteClass" rows="9">${esc(chosen.people.join('\n'))}</textarea>`,
    btn('close','返回')+btn('pasteClass','预览修改','primary'),{size:'small',close:show});
 };
 act.newClass=()=>{
  panel(icon('copy')+'粘贴学生名单','<p class="note">每行一人。已有分组时，从 Excel 连同「姓名、学号、小组」表头一起复制，学号可选填。</p><textarea id="pasteClass" rows="8" placeholder="姓名&#9;学号&#9;小组&#10;林晓&#9;01&#9;晨星组&#10;江宁&#9;02&#9;月光组"></textarea>',btn('close','返回')+btn('pasteClass','预览名单','primary'),{size:'small',close:show});
 };
 act.pasteClass=()=>{try{const txt=$('#pasteClass').value;if(!clean(txt))return say('请先粘贴姓名');preview(editing?txt.split(/\r?\n/).map(v=>[v]):parseText(txt),editing?fileName:'班级 '+(classes().length+1))}catch(e){say(e.message)}};
 async function read(files){
  if(files.length!==1)return say('一次只能导入一份名单，请分次拖入');
  const f=files[0];
  if(f.size>8*1024*1024)return say('请使用 8 MB 以内的表格');
  if(!/\.(xlsx?|csv|txt|tsv)$/i.test(f.name))return say('请选择 Excel、CSV、TXT 或 TSV 名单文件');
  controller=new AbortController();const signal=controller.signal;
  const done=()=>{abort();show()};
  panel('读取学生名单','<p class="note">在本机读取第一张工作表…</p>',btn('close','取消'),{close:done,size:'small classPanel'});
  try{
   const raw=await importRows(f,signal,true);if(signal.aborted)return;
   preview(raw,f.name.replace(/\.[^.]+$/,'').slice(0,24));
  }catch{if(!signal.aborted){show();say('无法读取这份表格，请另存为 .xlsx 或 CSV 后重试',3200)}}
 }
 function preview(rows,title,resume){
  if(!rows.length||rows.length>5001){show();return say('请检查工作表是否为空或超过 5000 行')}
  if(!editing&&questionHeader(rows.find(r=>r.some(clean)))){show();return say('这是题库表格，请从「导入题库」导入。',4000)}
  const cols=detectRoster(rows),column=n=>n<26?String.fromCharCode(65+n):'A'+String.fromCharCode(39+n);
  const options=v=>idxList(cols.width).map(i=>`<option value="${i}" ${v===i?'selected':''}>${column(i)} 列 ${esc(clean(rows[cols.head]?.[i]).slice(0,8))}</option>`).join('');
  let outfits=editing?rosterOutfits(editing.id):null;
  const revise=editing?btn('reviseNames','返回修改','subtle'):'';
  if(editing)act.reviseNames=()=>{
   const pasted=rows.map(row=>row[0]).join('\n'),label=fileName;
   session=null;act.editClass();fileName=label;$('#pasteClass').value=pasted;
  };
  panel(icon('people')+'预览学生名单',`<div class="rosterForm${editing?'':' withGroups'}"><label>班级名称<input maxlength="24" id="className" value="${esc(title)}"></label>
  <label>姓名<select id="nameColumn">${options(cols.name)}</select></label>
  <label>学号<select id="numColumn"><option value="-1">不使用</option>${options(cols.num)}</select></label>
  ${editing?'':`<label>小组<select id="groupColumn"><option value="-1">不导入分组</option>${options(cols.group)}</select></label>`}
  <label>从第几行读<input id="classFrom" type="number" min="1" max="${rows.length}" value="${cols.head+2}"></label></div>
  <div id="numberDisplay" hidden><label class="agree"><input type="checkbox" id="allStudentNumbers">名单上显示所有学号，方便按学号选人</label></div>
  <div id="rosterInfo" role="status"></div>
  <div id="groupPreview" class="groupPreview" hidden></div>
  <div id="groupUpdate" hidden></div>
  <div id="rosterOutfitInfo" hidden><p class="note" role="status"></p><div hidden><label class="agree"><input id="linkPrevious" type="checkbox">已核对是原来的同学，接回原衣橱</label></div></div>
  <div class="classGrid" id="classPreview"></div>
  <p class="note">只保存预览中显示的内容。默认仅重名时显示学号，完全相同的记录会合并。</p>
  <p class="note">${portableClasses||sourceData?.connected()?'学生姓名会随游戏文件夹一起复制，请勿公开分享。':sourceData?'当前无法写入文件夹。请先导出含名单的课件，再从外层启动程序打开。':webSave.handle?'姓名将自动写入所选网页，请勿公开分享。':!editing&&standaloneHTML()?'保存班级后，可以选择把题库和名单一起存进 HTML 文件。':'名单保存在本机，换电脑使用时请导出含名单的课件。'}</p>`,btn('close','取消')+revise+btn('saveClass','保存班级','primary'),{close:()=>{session=null;show()},size:'wide classPanel'});
  const warning=$('#rosterOutfitInfo'),link=$('#linkPrevious'),saveButton=$('[data-do=saveClass]');
  if(resume){
   for(const field of ['nameColumn','numColumn','groupColumn','classFrom'])$('#'+field).value=resume[field];
   $('#allStudentNumbers').checked=resume.numbers;
  }
  function showLinks(r){
   const info=[],{returning,leaving}=rosterLinks(editing.people,r.people,outfits?.names||new Set());
   if(!outfits)info.push('暂时无法核对班级衣橱。请保留原显示名，新增同名同学请加学号。');
   if(leaving.length)info.push(`有 ${leaving.length} 位同学的衣橱将移出本班显示。改名不会转移衣橱，请先做私人备份。`);
   if(returning.length)info.push('本班曾为「'+returning.join('、')+'」保存衣橱。如为新同学，点「返回修改」并加上不同的学号。');
   warning.hidden=!info.length;warning.querySelector('p').textContent=info.join(' ');
   warning.querySelector('div').hidden=!returning.length;link.checked=false;
   const canSave=()=>!r.issues.length&&(!returning.length||link.checked);
   link.onchange=()=>{saveButton.disabled=!canSave()};saveButton.disabled=!canSave();
   r.verify=()=>{
    const latest=rosterOutfits(editing.id,outfits);
    if(latest===outfits)return canSave();
    outfits=latest;showLinks(r);say('衣橱资料有更新，请核对后再保存');return false;
   };
  }
  function refresh(){
   const head=+$('#classFrom').value-2;
   const num=+$('#numColumn').value;
   $('#numberDisplay').hidden=num<0;
   const group=editing?-1:+$('#groupColumn').value;
   const r=rosterPreview(rows,{name:+$('#nameColumn').value,num,group,showNumbers:num>=0&&$('#allStudentNumbers').checked,head:Number.isInteger(head)&&head>=-1?head:-1});
   session=r;fileName=clean($('#className').value);
   if(!fileName)r.issues.unshift('请填写班级名称');
   if(!Number.isInteger(head)||head< -1||head>=rows.length-1)r.issues.unshift('请选择包含姓名的起始行');
   const target=chosen,update=$('#groupUpdate'),currentNames=new Set(target?.people);
   const canUpdate=!!(target&&r.fixedGroups&&!r.issues.length&&currentNames.size===r.people.length&&r.people.every(n=>currentNames.has(n)));
   update.hidden=!canUpdate;
   update.innerHTML=canUpdate?`<span>与「${esc(target.label)}」名单一致，保留原班级和衣橱</span>`+btn('updateGroups','只更新本班分组','sm'):'';
   act.updateGroups=()=>{
    if(!canUpdate||session!==r||!classes().includes(target))return;
    const selection={numbers:$('#allStudentNumbers').checked};
    for(const field of ['nameColumn','numColumn','groupColumn','classFrom'])selection[field]=$('#'+field).value;
    const back=()=>preview(rows,fileName,selection);
    confirmBox('更新本班分组',`<p>为「${esc(target.label)}」的 ${r.people.length} 位学生应用表中的 ${r.fixedGroups.length} 组。原班级、姓名顺序、个人衣橱和抽签记录保留。原有分组将被替换。</p>`,'确认更新',()=>{
     const before={lastClass:S.lastClass,groups:S.groups,groupSets:S.groupSets,useGroups:S.useGroups};
     const next=rosterGroupSet(target.id,r.fixedGroups,classGroupMap(S).get(target.id));
     activateClassGroups(S,[next],target.id);S.lastClass=target.id;
     if(!save(true)){Object.assign(S,before);back();return say('分组未保存，请检查本机存储空间后重试。')}
     if(typeof duelPlayers!=='undefined'){duelPlayers=null;matchTeams=null}
     session=null;picked.length=0;show();
     say(portableClasses?.status().warning||sourceData?.status()||`已更新「${target.label}」的 ${next.length} 组，班级和衣橱保留。`,4200);
    },back);
   };
   if(classes().some(c=>c!==editing&&norm(c.label)===norm(fileName)))r.issues.unshift(canUpdate&&norm(target.label)===norm(fileName)?'已有同名班级，可只更新分组。新建班级请改名。':'已有同名班级，请修改班级名称');
   $('#rosterInfo').classList.toggle('hasIssues',!!r.issues.length);
   $('#rosterInfo').textContent=r.issues.join('　')||`共 ${r.people.length} 人 · ${r.fixedGroups?'按表格保存 '+r.fixedGroups.length+' 组 · ':editing?'':'未分组 · '}合并 ${r.duplicates} 条重复记录 · 跳过 ${r.empty} 个空行`;
   const groupView=$('#groupPreview');groupView.hidden=!r.fixedGroups;
   groupView.innerHTML=(r.fixedGroups||[]).map(g=>`<div><b>${esc(g.name)} · ${g.members.length} 人</b><span>${g.members.map(esc).join('、')}</span></div>`).join('');
   $('#classPreview').hidden=!!r.fixedGroups;
   $('#classPreview').innerHTML=r.people.slice(0,200).map(n=>`<span>${esc(n)}</span>`).join('');
   if(editing)showLinks(r);else saveButton.disabled=!!r.issues.length;
  }
  $$('.rosterForm input,.rosterForm select,#allStudentNumbers').forEach(el=>el.oninput=refresh);refresh();
 }
 act.saveClass=()=>{
  if(!session||session.issues.length||session.verify&&!session.verify())return;
  const prev=classes(),old=chosen,oldRoll=S.roll;
  chosen={id:editing?.id||uid(),label:fileName,people:session.people};
  const current=editing&&oldRoll?.classId===chosen.id;
  if(editing){
   const history=current?oldRoll:editing.progress;
   if(history)chosen.progress=rosterProgress(chosen.people,history);
   if(current){
    S.roll={...oldRoll,...chosen.progress,names:chosen.people.join('\n'),classTitle:chosen.label};
    try{rollStatus(S.roll)}catch{
     chosen=old;S.roll=oldRoll;return say('调整后参赛人数不足，请先修改当前抽签人数或排除名单');
    }
   }
  }
  S.classes=editing?prev.map(c=>c===editing?chosen:c):[...prev,chosen];
  const prior=S.lastClass,priorGroups={groups:S.groups,groupSets:S.groupSets,useGroups:S.useGroups};S.lastClass=chosen.id;
  if(session.fixedGroups)activateClassGroups(S,[rosterGroupSet(chosen.id,session.fixedGroups)],chosen.id);
  else selectRosterGroups(S,chosen.id);
  const saved=save(),added=!editing;
  if(!saved&&!(standaloneHTML()&&added)){S.classes=prev;S.lastClass=prior;S.roll=oldRoll;Object.assign(S,priorGroups);chosen=old;return say('本机空间不足，名单未保存')}
  if((session.fixedGroups||prior!==chosen.id)&&typeof duelPlayers!=='undefined'){duelPlayers=null;matchTeams=null}
  // Saving a roster selects it in S.lastClass. Return to this class even
  // if the wardrobe was previously using an anonymous number range.
  if(where==='silk')silkHub.roster(false);
  undoClasses=null;
  if(current&&draw){pair=null;pairCounted=false;rollForm={...S.roll};drawRoom()}
  session=null;picked.length=0;
  if(added&&offerHTMLSave('已添加「'+chosen.label+'」 · '+chosen.people.length+' 人',show,saved))return;
  show();say(portableClasses?(portableClasses.status().warning||'班级已保存到游戏文件夹'):htmlStatus());
 };
 const snapshot=()=>({classes:classes(),lastClass:S.lastClass,roll:S.roll,groups:S.groups,groupSets:S.groupSets,useGroups:S.useGroups,chosen,pair,pairCounted});
 function applyRoster(next){
  const before=snapshot();
  const put=s=>{S.classes=s.classes;S.lastClass=s.lastClass;S.roll=s.roll;S.groups=s.groups;S.groupSets=s.groupSets;S.useGroups=s.useGroups;chosen=s.chosen;pair=s.pair;pairCounted=s.pairCounted};
  put(next);
  if(!save()){put(before);show();return false}
  picked.length=0;
  if(draw){rollForm={...rollData()};drawRoom()}
  return true;
 }
 function removeClasses(ids){
  const prev=snapshot(),next=classes().filter(c=>!ids.has(c.id));
  const keep=next.includes(chosen)?chosen:next[0];
  const change={...prev,classes:next,chosen:keep,lastClass:ids.has(S.lastClass)?keep?.id:S.lastClass};
  if(ids.has(S.groups?.[0]?.classId)||ids.has(S.lastClass)){
   selectRosterGroups(change,change.lastClass);
   if(S.useGroups===false)change.useGroups=false;
  }
  if(change.groupSets)change.groupSets=change.groupSets.filter(set=>!ids.has(set?.[0]?.classId));
  if(ids.has(S.roll?.classId))Object.assign(change,{roll:numericRoll(numberRange(),S.numberProgress,S.roll.single),pair:null,pairCounted:false});
  if(!applyRoster(change))return;
  const seats=[];
  if(typeof party!=='undefined')for(const s of party)if(ids.has(s.classId)){
   seats.push({seat:s,name:s.name,classId:s.classId});s.name='';delete s.classId;
  }
  if(typeof duelPlayers!=='undefined'&&duelPlayers?.some(p=>ids.has(p.classId)))duelPlayers=null;
  if(typeof matchTeams!=='undefined'&&matchTeams?.some(t=>ids.has(t.classId)))matchTeams=null;
  undoClasses={...prev,removed:ids,seats};show();say('已删除 '+ids.size+' 个班级，可撤销');
 }
 const removalHint='可在当前窗口撤销本次删除。如需保留个人衣橱，请在删除前到「班级衣橱」做私人备份。';
 act.deleteClass=()=>confirmBox('删除班级',`<p>删除「${esc(chosen.label)}」和它的抽签记录。已保存的阵容和历史战报保留。</p>`+(rosterOutfits(chosen.id)?.names.size?`<p>${removalHint}</p>`:''),'删除',()=>removeClasses(new Set([chosen.id])),show,'bad');
 act.manageClasses=()=>chooseRemovals('class',classes().map(c=>({id:c.id,name:c.label,detail:c.people.length+' 人',count:c.people.length})),removeClasses,show,removalHint);
 act.managePeople=()=>chooseRemovals('people',chosen.people.map(name=>({id:name,name,detail:chosen.label,count:1})),ids=>{
  if(ids.size===chosen.people.length)return removeClasses(new Set([chosen.id]));
  const prev=snapshot(),people=chosen.people.filter(n=>!ids.has(n)),current=S.roll?.classId===chosen.id;
  const updated={...chosen,people},progress=current?S.roll:chosen.progress;
  if(progress)updated.progress=rosterProgress(people,progress);
  const change={...prev,chosen:updated,classes:prev.classes.map(c=>c===chosen?updated:c)};
  if(current){
   change.roll={...S.roll,...updated.progress,names:people.join('\n')};
   try{rollStatus(change.roll)}catch{
    change.roll.single=true;
    try{rollStatus(change.roll)}catch{change.roll=numericRoll(numberRange(),S.numberProgress,true)}
   }
   change.pair=null;change.pairCounted=false;
  }
  if(!applyRoster(change))return;
  undoClasses=prev;show();say('已从本班移除 '+ids.size+' 名学生，可撤销');
 },show,rosterOutfits(chosen.id)?.names.size?removalHint:undefined);
 act.undoClasses=()=>{
  if(!undoClasses)return;
  // Other classes may have been regrouped while the undo button was visible.
  // Keep those live sets (including their current names and rotation progress).
  const prev=undoClasses,restored={...prev,groups:S.groups,groupSets:S.groupSets,useGroups:S.useGroups};
  if(prev.removed){
   const removed=[prev.groups,...(prev.groupSets||[])].filter(set=>prev.removed.has(set?.[0]?.classId));
   restored.groupSets=[...(S.groupSets||[]),...removed];
   if(prev.removed.has(prev.lastClass)||prev.removed.has(prev.groups?.[0]?.classId)){
    selectRosterGroups(restored,prev.lastClass);
    restored.useGroups=prev.useGroups;
   }
  }
  if(!applyRoster(restored))return;
  for(const {seat,name,classId} of prev.seats||[])if(!seat.name&&!seat.classId)Object.assign(seat,{name,classId});
  undoClasses=null;show();say('已撤销删除');
 };
 show();
};
