// Save only confirmed display names. Exporting names into a lesson is opt-in.
function rosterEntry(place){
 const label=place==='hall'?'班级名单':place==='seats'?'名单选人':place==='quick'?'班级名单':'Excel 名单';
 return `<button class="rosterEntry ${place==='hall'||place==='seats'?'':'btn sm'}" data-do="classroomList" data-v="${place}">${icon('people')}<span>${label}</span></button>`;
}
function detectRoster(rows){
 const key=x=>norm(x).replace(/[\s*（()）_·-]/g,'');
 const width=Math.min(32,Math.max(1,...rows.slice(0,80).map(r=>r.length)));
 let head=-1,name=-1,num=-1;
 for(let j=0;j<Math.min(25,rows.length);j++){
  const row=rows[j].slice(0,width).map(key);
  const find=row.findIndex(x=>/^(学生姓名|学生名字|姓名|名字|学生|学员姓名|选手姓名|姓名必填|姓名中文|中文姓名|name|studentname)$/.test(x));
  if(find>=0){head=j;name=find;num=row.findIndex(x=>/^(学号|学号选填|编号|座号|学生编号|班级学号|序号|考号|id|studentid|number)$/.test(x));break}
 }
 if(name<0){
  const sample=rows.find(r=>r.some(clean))||[];
  name=Math.max(0,sample.findIndex(v=>clean(v)&&!/^\d+$/.test(clean(v))));
  if(name>0&&/^\d+$/.test(clean(sample[0])))num=0;
 }
 return {head,name,num,width};
}
function rosterPreview(rows,{head,name,num}){
 const entries=[],unique=new Set(),counts=new Map(),issues=[];
 let empty=0,duplicates=0;
 const issue=(n,why)=>{if(issues.length<3)issues.push(`第 ${n} 行${why}`)};
 if(name===num)return {people:[],duplicates,empty,issues:['姓名和学号需要选不同的列']};
 for(let i=head+1;i<rows.length;i++){
  const raw=String(rows[i][name]??''),person=clean(raw),id=num<0?'':clean(rows[i][num]);
  if(!person){if(id)issue(i+1,'缺少姓名');else empty++;continue}
  if(/[\t\n\r,，、;；]/.test(raw)||person.length>12||/^[=+@]/.test(person)){
   issue(i+1,'的姓名需在 12 个字符内，且一格只填一人');continue
  }
  const k=norm(person),code=norm(id),pairKey=JSON.stringify([k,code]);
  if(unique.has(pairKey)){duplicates++;continue}
  unique.add(pairKey);counts.set(k,(counts.get(k)||0)+1);
  entries.push({person,id,k,line:i+1});
 }
 const people=[],used=new Set();
 for(const e of entries){
  const same=counts.get(e.k)>1;
  if(same&&!e.id){issue(e.line,'与其他同学重名，请补学号或修改姓名');continue}
  const n=same?e.person+'·'+e.id:e.person;
  if(n.length>12||/[\t\n\r,，、;；]/.test(n)||used.has(norm(n))){
   issue(e.line,'的重名标记过长或重复，请调整学号');continue
  }
  used.add(norm(n));people.push(n);
 }
 if(!people.length&&!issues.length)issues.push('没有识别到姓名，请调整列或起始行');
 if(people.length>200)issues.push('每个班最多 200 人，请分班导入');
 return {people,duplicates,empty,issues};
}
act.nameTemplate=()=>exportWorkbook('星穹对决-学生名单模板',[
 ['姓名','学号（选填）'],['顾言','01'],['许知夏','02'],['陈墨','03'],['叶青','04'],['林云','05'],['顾言','06']
],'班级名单');
act.classroomList=where=>{
 const quick=where==='quick',draw=where==='draw'||where==='edit',teams=where==='teams';
 const seats=where==='seats'||quick&&['pairs','multi'].includes(setup.id);
 const take=seats?(quick?setup.size:seatCount()):0;
 if(rolling)return;
 const back=()=>{if(quick)renderLaunch();else if(teams)teamScreen();else if(where==='edit')editRoll();else dismiss()};
 const classes=()=>S.classes||[];
 let undoClasses=null;
 let chosen=classes().find(c=>c.id===S.lastClass)||classes()[0],session=null,controller,fileName='',picked=[],editing=null;
 const abort=()=>{controller?.abort();controller=null};
 const cancel=()=>{abort();dispose();back()};
 function dispose(){
  session=null;delete act.managePeople;
  for(const key of ['readNames','editClass','saveClass','deleteClass','classUse','selectOne','chooseSample','resetPick','pasteClass','newClass','manageClasses','undoClasses','carryClasses','packClasses'])delete act[key];
 }
 function show(){
  editing=null;
  const cls=classes(),list=chosen?.people||[],ready=!!chosen;
  const groups=cls.map((c,i)=>`<option value="${i}" ${c===chosen?'selected':''}>${esc(c.label)} · ${c.people.length} 人</option>`).join('');
  const filePicker='<input type="file" id="classFile" accept=".xls,.xlsx,.csv,.txt,.tsv" hidden>';
  const template=btn('nameTemplate',icon('download')+'下载模板','sm subtle');
  const paste=btn('newClass',icon('copy')+'粘贴名单','sm');
  const imports=ready?`<div class="classImports">${template+paste+btn('readNames',icon('upload')+'导入表格','sm')}</div>`:'';
  const roster=ready?`<div class="classPicker"><select id="classChoice" aria-label="切换班级">${groups}</select>
   ${btn('editClass',icon('edit')+'编辑名单','sm subtle')+btn('managePeople',icon('selectList')+'批量删学生','sm subtle')}
   <div class="classDeletes">${btn('deleteClass',icon('trash')+'删除本班','sm subtle dangerLink')+btn('manageClasses','批量删班级','sm subtle dangerLink')}</div></div>
   ${seats?`<div class="spread"><b id="seatTarget"></b>${btn('chooseSample','随机选人','sm')}${btn('resetPick','清空','sm subtle')}</div>`:''}
   <div class="classGrid" id="classStudents">${list.map((person,i)=>seats?btn('selectOne',esc(person),'sm',i):`<span>${esc(person)}</span>`).join('')}</div>`:
   `<div class="classEmpty">${icon('people')}<h3>添加第一个班级</h3><p>从表格导入，或直接粘贴姓名。预览无误后再保存。</p>
   <div class="center">${btn('readNames',icon('upload')+'选择表格','primary')+paste}</div>
   <small>Excel 或 CSV · 读取首张表的前 32 列 · 每班最多 200 人<br>支持单列姓名，重名时请填写学号。</small>${template}</div>`;
  let actions='';
  const use=(label,what,main=false)=>btn('classUse',label,main?'primary':'',what);
  if(ready){
   if(seats)actions=use('按顺序入座','seats',true);
   else if(teams)actions=use('随机分成两队','teams',true);
   else if(quick)actions=setup.id==='solo'?use('选择一名学生','solo',true):['random','randomOne'].includes(setup.id)?use('用于本局点名','quick',true):use('随机分成两队','teams',true);
   else if(draw)actions=use('用这份名单抽人','draw',true);
   else actions=use('随机分队','teams')+use('单人点名','one')+use('双人 PK','two',true);
  }
  const store=portableClasses?.status();
  const status=!store?htmlStorageBanner(true,where):store.warning?
   `<div class="classStorage warning" role="status"><span>${esc(store.warning)}</span>${store.ready?btn('carryClasses','重试保存','sm'):''}</div>`:'';
  const tools=(ready?btn('packClasses',icon('download')+'导出课件','sm subtle'):'')+(undoClasses?btn('undoClasses','撤销删除','sm'):'');
  panel(icon('people')+'班级名单',filePicker+status+roster+`<p class="note" id="classHint">${seats?'点姓名决定入座顺序。':teams?'随机分队最多 120 人，保存阵容后生效。':ready?'战报记录实际参赛人。':''}</p>`,
   btn('close','返回','subtle')+tools+'<i class="fill"></i>'+actions,{close:cancel,size:ready?'wide classPanel':'classPanel',tools:imports});
  const file=$('#classFile');
  file.onchange=()=>{if(file.files?.[0])read(file.files[0])};
  act.readNames=()=>file.click();
  if(ready)$('#classChoice').onchange=e=>{chosen=cls[+e.target.value];picked=[];show()};
  if(seats&&ready)seatInfo();
 }
 act.packClasses=()=>{viewed=deck();packDialog(show)};
 act.carryClasses=()=>{portableClasses.write(true);show()};
 function seatInfo(){
  $('#seatTarget').textContent=`按入座顺序点选 · ${picked.length} / ${take} 人`;
  $$('#classStudents button').forEach((b,i)=>{
   const n=picked.indexOf(i);
   b.setAttribute('aria-pressed',String(n>=0));b.textContent=(n>=0?(n+1)+'P · ':'')+chosen.people[i];
  });
  $('[data-do=classUse]').disabled=picked.length!==take;
  $('[data-do=chooseSample]').disabled=take>chosen.people.length;
 }
 act.selectOne=v=>{
  const n=picked.indexOf(+v);
  if(n>=0)picked.splice(n,1);
  else if(picked.length>=take)return say('席位已满，请先取消一位');
  else picked.push(+v);
  seatInfo();
 };
 act.chooseSample=()=>{picked=shuffle(idxList(chosen.people.length)).slice(0,take);seatInfo()};
 act.resetPick=()=>{picked=[];seatInfo()};
 act.editClass=()=>{
  editing=chosen;
  panel(icon('edit')+'编辑班级名单',`<p class="note">每行一人，可以改名、增删。仍在名单中的同学保留抽签进度，历史战报不变。</p><textarea id="pasteClass" rows="9">${esc(chosen.people.join('\n'))}</textarea>`,
    btn('close','返回')+btn('pasteClass','预览修改','primary'),{size:'small',close:show});
 };
 act.newClass=()=>{
  panel(icon('copy')+'粘贴学生名单','<p class="note">从 Excel 复制一列或多列，或每行输入一个姓名。</p><textarea id="pasteClass" rows="8" placeholder="姓名&#9;学号&#10;林晓&#9;01&#10;江宁&#9;02"></textarea>',btn('close','返回')+btn('pasteClass','预览名单','primary'),{size:'small',close:show});
 };
 act.pasteClass=()=>{try{const txt=$('#pasteClass').value;if(!clean(txt))return say('请先粘贴姓名');preview(editing?txt.split(/\r?\n/).map(v=>[v]):parseText(txt),editing?.label||'班级 '+(classes().length+1))}catch(e){say(e.message)}};
 async function read(f){
  if(f.size>8*1024*1024)return say('请使用 8 MB 以内的表格');
  if(!/\.(xlsx?|csv|txt|tsv)$/i.test(f.name))return say('请选择 Excel 或 CSV 文件');
  controller=new AbortController();const signal=controller.signal;
  const done=()=>{abort();show()};
  panel('读取学生名单','<p class="note">在本机读取第一张工作表…</p>',btn('close','取消'),{close:done,size:'small'});
  try{
   const raw=await importRows(f,signal,true);if(signal.aborted)return;
   preview(raw,f.name.replace(/\.[^.]+$/,'').slice(0,24));
  }catch{if(!signal.aborted){show();say('无法读取这份表格，请另存为 .xlsx 或 CSV 后重试',3200)}}
 }
 function preview(rows,title){
  if(!rows.length||rows.length>5001){show();return say('请检查工作表是否为空或超过 5000 行')}
  const cols=detectRoster(rows),column=n=>n<26?String.fromCharCode(65+n):'A'+String.fromCharCode(39+n);
  const options=v=>idxList(cols.width).map(i=>`<option value="${i}" ${v===i?'selected':''}>${column(i)} 列 ${esc(clean(rows[cols.head]?.[i]).slice(0,8))}</option>`).join('');
  panel(icon('people')+'预览学生名单',`<div class="rosterForm"><label>班级名称<input maxlength="24" id="className" value="${esc(title)}"></label>
  <label>姓名<select id="nameColumn">${options(cols.name)}</select></label>
  <label>学号<select id="numColumn"><option value="-1">不使用</option>${options(cols.num)}</select></label>
  <label>从第几行读<input id="classFrom" type="number" min="1" max="${rows.length}" value="${cols.head+2}"></label></div>
  <div id="rosterInfo" role="status"></div><div class="classGrid" id="classPreview"></div>
  <p class="note">仅保存预览中的姓名。不同学号的重名同学会自动加上学号，完全相同的记录合并为一人。</p>
  <p class="note">${portableClasses||sourceData?.connected()?'学生姓名会随游戏文件夹一起复制，请勿公开分享。':sourceData?'当前无法写入文件夹。请先导出含名单的课件，再从外层启动程序打开。':webSave.handle?'姓名将自动写入所选网页，请勿公开分享。':!editing&&standaloneHTML()?'保存班级后，可以选择把题库和名单一起存进 HTML 文件。':'名单保存在本机，换电脑使用时请导出含名单的课件。'}</p>`,btn('close','取消')+btn('saveClass','保存班级','primary'),{close:()=>{session=null;show()},size:'wide classPanel'});
  function refresh(){
   const head=+$('#classFrom').value-2;
   const r=rosterPreview(rows,{name:+$('#nameColumn').value,num:+$('#numColumn').value,head:Number.isInteger(head)&&head>=-1?head:-1});
   session=r;fileName=clean($('#className').value);
   if(!fileName)r.issues.unshift('请填写班级名称');
   if(!Number.isInteger(head)||head< -1||head>=rows.length-1)r.issues.unshift('请选择包含姓名的起始行');
   if(classes().some(c=>c!==editing&&norm(c.label)===norm(fileName)))r.issues.unshift('已有同名班级，请修改班级名称');
   $('#rosterInfo').classList.toggle('hasIssues',!!r.issues.length);
   $('#rosterInfo').textContent=r.issues.join('　')||`共 ${r.people.length} 人 · 合并 ${r.duplicates} 条重复记录 · 跳过 ${r.empty} 个空行`;
   $('#classPreview').innerHTML=r.people.slice(0,200).map(n=>`<span>${esc(n)}</span>`).join('');
   $('[data-do=saveClass]').disabled=!!r.issues.length;
  }
  $$('.rosterForm input,.rosterForm select').forEach(el=>el.oninput=refresh);refresh();
 }
 act.saveClass=()=>{
  if(!session||session.issues.length)return;
  const prev=classes(),old=chosen,oldRoll=S.roll;
  chosen={id:editing?.id||uid(),label:fileName,people:session.people};
  const current=editing&&oldRoll?.classId===chosen.id;
  if(editing){
   const set=new Set(chosen.people),history=current?oldRoll:editing.progress;
   if(history)chosen.progress={used:history.used.filter(n=>set.has(n)),round:history.round,
    absent:splitNames(history.absent).filter(n=>set.has(n)).join('、')};
   if(current){
    S.roll={...oldRoll,...chosen.progress,names:chosen.people.join('\n'),classTitle:chosen.label};
    try{rollStatus(S.roll)}catch{
     chosen=old;S.roll=oldRoll;return say('调整后参赛人数不足，请先修改当前抽签人数或排除名单');
    }
   }
  }
  S.classes=editing?prev.map(c=>c===editing?chosen:c):[...prev,chosen];
  const prior=S.lastClass;S.lastClass=chosen.id;
  const saved=save(),added=!editing;
  if(!saved&&!(standaloneHTML()&&(added||webSave.handle))){S.classes=prev;S.lastClass=prior;S.roll=oldRoll;chosen=old;return say('本机空间不足，名单未保存')}
  undoClasses=null;
  if(current&&draw){pair=null;pairCounted=false;rollForm={...S.roll};drawRoom()}
  session=null;picked=[];
  if(added&&offerHTMLSave('已添加「'+chosen.label+'」 · '+chosen.people.length+' 人',show,saved))return;
  show();say(portableClasses?(portableClasses.status().warning||'班级已保存到游戏文件夹'):htmlStatus());
 };
 const snapshot=()=>({classes:classes(),lastClass:S.lastClass,roll:S.roll,chosen,pair,pairCounted});
 function applyRoster(next){
  const before=snapshot();
  const put=s=>{S.classes=s.classes;S.lastClass=s.lastClass;S.roll=s.roll;chosen=s.chosen;pair=s.pair;pairCounted=s.pairCounted};
  put(next);
  if(!save()){put(before);show();return false}
  picked=[];
  if(draw){rollForm={...rollData()};drawRoom()}
  return true;
 }
 function removeClasses(ids){
  const prev=snapshot(),next=classes().filter(c=>!ids.has(c.id));
  const keep=next.includes(chosen)?chosen:next[0];
  const change={...prev,classes:next,chosen:keep,lastClass:ids.has(S.lastClass)?keep?.id:S.lastClass};
  if(ids.has(S.roll?.classId))Object.assign(change,{roll:{...defaultRoll(),single:!!S.roll.single},pair:null,pairCounted:false});
  if(!applyRoster(change))return;
  undoClasses=prev;show();say('已删除 '+ids.size+' 个班级，可撤销');
 }
 act.deleteClass=()=>confirmBox('删除班级',`<p>删除「${esc(chosen.label)}」和它的抽签记录。已保存的阵容和历史战报保留。</p>`,'删除',()=>removeClasses(new Set([chosen.id])),show,'bad');
 act.manageClasses=()=>chooseRemovals('class',classes().map(c=>({id:c.id,name:c.label,detail:c.people.length+' 人',count:c.people.length})),removeClasses,show);
 act.managePeople=()=>chooseRemovals('people',chosen.people.map(name=>({id:name,name,detail:chosen.label,count:1})),ids=>{
  if(ids.size===chosen.people.length)return removeClasses(new Set([chosen.id]));
  const prev=snapshot(),people=chosen.people.filter(n=>!ids.has(n)),current=S.roll?.classId===chosen.id;
  const updated={...chosen,people},progress=current?S.roll:chosen.progress;
  if(progress)updated.progress={round:progress.round,used:progress.used.filter(n=>people.includes(n)),absent:splitNames(progress.absent).filter(n=>people.includes(n)).join('、')};
  const change={...prev,chosen:updated,classes:prev.classes.map(c=>c===chosen?updated:c)};
  if(current){
   change.roll={...S.roll,...updated.progress,names:people.join('\n')};
   try{rollStatus(change.roll)}catch{change.roll=defaultRoll()}
   change.pair=null;change.pairCounted=false;
  }
  if(!applyRoster(change))return;
  undoClasses=prev;show();say('已从本班移除 '+ids.size+' 名学生，可撤销');
 },show);
 act.undoClasses=()=>{if(undoClasses&&applyRoster(undoClasses)){undoClasses=null;show();say('已撤销删除')}};
 act.classUse=what=>{
  if(!chosen)return;
  const names=chosen.people;
  if(what==='solo'){
   const grid=$('#classStudents');
   grid.innerHTML=names.map((person,i)=>btn('selectOne',esc(person),'sm',i)).join('');
   $('#classHint').textContent='点一位同学作为本局选手，与星核守卫对战。';
   $('[data-do=classUse]').disabled=true;
   act.selectOne=v=>{
    setup.student=names[+v];
    S.lastClass=chosen.id;save();cancel();say('本局选手 · '+setup.student);
   };
   return;
  }
  if(what==='seats'){
   if(picked.length!==take)return;
   picked.forEach((i,j)=>{party[j].name=names[i];if(!quick)redrawSeat(j)});
   S.lastClass=chosen.id;save();cancel();return say('已按选择顺序入座');
  }
  if(what==='teams'){
   if(names.length<2||names.length>120)return say('分队支持 2 至 120 人，请选择其他班级');
   if(!teams){rosters=copy(S.teams);quickTeams=quick}
   S.lastClass=chosen.id;save();dispose();
   if(quick)dismiss();
   spreadTeams(names.map((name,i)=>({name,face:i%faces.length})));
   return;
  }
  const old=rollData(),single=what==='one'||what==='quick'&&setup.id==='randomOne'||what==='draw'&&old.single;
  if(!single&&names.length<2)return say('双人 PK 需要至少两名同学');
  const prev=classes().find(c=>c.id===old.classId);
  if(prev)prev.progress={used:old.used,round:old.round,absent:old.absent};
  S.roll={...defaultRoll(),...chosen.progress,type:'names',names:names.join('\n'),classId:chosen.id,classTitle:chosen.label,single};
  try{rollStatus(S.roll)}catch{S.roll=old;return say('本班可参加人数不足，请先在单人点名中调整排除名单')}
  S.lastClass=chosen.id;pair=null;pairCounted=false;save();dispose();dismiss();
  if(quick){renderLaunch();say(chosen.label+' · 已用于点名')}else drawRoom();
 };
 show();
};

