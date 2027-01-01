// All editing routes replace a deck instead of mutating a shared row or a live report.
function applyDeckChange(id,next,state=S){
 if(baseDeck(id)){
  const changes={...state.unitChanges};
  if(next===undefined)delete changes[id];else changes[id]=next;
  state.unitChanges=changes;
 }else{
  const custom=state.decks.slice(),at=custom.findIndex(d=>d.id===id);
  if(at<0&&next)custom.unshift(next);
  if(at>=0)custom.splice(at,1,...(next?[next]:[]));
  state.decks=custom;
 }
 const available=availableDecks(state);
 if(!available.some(d=>d.id===state.current))state.current=available[0]?.id||'';
}
function withoutQuestions(d,indices){
 const keep=(_,i)=>!indices.has(i),list=d.list.filter(keep);
 if(list.length<2)throw Error('题库至少保留 2 道题。可以先添加新题，或直接删除整份题库。');
 prepareRows(list,false);
 return attachImages({...d,list,...(d.subjects?{subjects:d.subjects.filter(keep)}:{})},d.images);
}
function changeQuestion(d,i,row,subject){
 if(!Number.isInteger(i)||i<0||i>d.list.length||(!row&&i===d.list.length))throw Error('请重新选择题目');
 if(!row)return withoutQuestions(d,new Set([i]));
 const list=d.list.slice(),subjects=d.subjects?.slice(),prompt=questionKey(clean(row[0]));
 if(!prompt||!norm(row[1])&&row[6]!=='化学方程式')throw Error('请填写题目和正确答案');
 if(row[6]!=='化学方程式'&&list.some((r,k)=>k!==i&&r[6]!=='化学方程式'&&questionKey(clean(r[0]))===prompt&&(r[7]||'')===(row[7]||'')))throw Error('已有相同题目，请修改题干');
 list[i]=row.map(clean);
 if(subjects)subjects[i]=clean(subject)||subjects[i]||'自选';
 const checked=prepareRows(list,false);
 if(checked.list.length!==list.length)throw Error('已有相同题目，请检查物质顺序、下标和配图');
 if(row[6]||row[7])list[i]=checked.list[i];
 return attachImages({...d,list,...(subjects?{subjects}:{})},d.images);
}
let openedDeck,undoBank=null,bankScroll=0,tableScroll=0,checkedRows=null,bankKind='';
function resetPage(){checkedRows=null;pageNo=tableScroll=0;search=bankKind=''}
function leaveLibrary(){
 stopVoice();undoBank=null;
 if(screen==='prep')return refreshSetup();
 if(screen==='silkSetup')return silkHub.refresh();
 if(!deck().id)return hall();
 if(openedDeck!==deck())refreshSetup();else dismiss();
}
act.library=()=>{openedDeck=viewed=deck();undoBank=null;bankScroll=0;resetPage();library()};
act.useDeck=()=>{
 if(!viewed.id)return;
 const changed=S.current!==viewed.id;
 S.current=viewed.id;
 const saved=!changed||save();
 leaveLibrary();
 if(changed&&saved)say(portableBanks?.status().warning||'已切换到「'+viewed.name+'」');
};
act.topic=id=>{const d=deckById(id);if(!d)return;viewed=d;stopVoice();resetPage();library()};
function commitDeck(next,message,{reset=false,restore=false,imported=false,focusRow}={}){
 const before={decks:S.decks,unitChanges:S.unitChanges,current:S.current};
 const oldView={id:viewed.id,search,bankKind,pageNo,tableScroll,bankScroll};
 const id=restore||next?.id||viewed.id;
 applyDeckChange(id,restore?undefined:next);
 undoBank={before,oldView};
 viewed=deckById(id)||deck();
 checkedRows=null;
 if(reset||restore||!next)resetPage();
 if(reset&&focusRow!=null)pageNo=Math.floor(focusRow/pageSize);
 function reopen(){
  library();
  if(focusRow==null)return;
  const target=$('[data-do="editQuestion"][data-v="'+focusRow+'"]');
  if(target){target.closest('tr').classList.add('justEdited');target.scrollIntoView({block:'nearest'})}
 }
 const saved=save();
 if(imported&&offerHTMLSave('已更新「'+viewed.name+'」 · '+viewed.list.length+' 道题',reopen,saved))return;
 reopen();say(message);
}
act.undoBank=()=>{
 if(!undoBank)return;
 const {before,oldView}=undoBank;
 Object.assign(S,before);undoBank=checkedRows=null;
 viewed=deckById(oldView.id)||deck();
 ({search,bankKind='',pageNo,tableScroll,bankScroll}=oldView);
 save();library();say('已撤销上次修改');
};
act.removeDeck=()=>{
 const d=viewed;if(!d.id)return;stopVoice();
 const fallback=decks().find(item=>item.id!==d.id);
 const switchInfo=S.current===d.id?(fallback?'将切换到「'+esc(fallback.name)+'」。':'删除后，请先新建、导入或恢复题库。'):'';
 const recover=baseDeck(d.id)?'可在「恢复内置」中找回原版。'+(isBuilt(d)?'':'你的修改会被删除。'):'删除前可先导出题目备份。';
 confirmBox('删除题库',`<p>确定删除「${esc(d.name)}」的全部 ${d.list.length} 道题吗？</p><p class="note">${switchInfo}${recover}已生成的战报会保留。</p>`,'确认删除',()=>commitDeck(null,'题库已删除'),library,'bad');
};
act.restoreBanks=()=>{
 const changed=units.filter(d=>Object.prototype.hasOwnProperty.call(S.unitChanges,d.id));stopVoice();
 panel(icon('restore')+'恢复内置题库',`<p class="note">选择要恢复的题库。其他题库和历史战报不受影响。</p><div class="restoreList">${changed.map(d=>`<div><div><b>${esc(d.name)}</b><p class="note">${S.unitChanges[d.id]?'已修改':'已删除'} · 原版 ${d.list.length} 题</p></div>${btn('restoreBank','恢复原版','sm',d.id)}</div>`).join('')||'<p class="note">所有内置题库都是原版。</p>'}</div>`,btn('close','返回','primary'),{close:library});
 if(changed.length>1)$('#modal .dialogFoot').insertAdjacentHTML('afterbegin',btn('restoreAllUnits','恢复全部内置','sm'));
};
act.restoreBank=id=>{
 const original=baseDeck(id);if(!original)return;
 const restore=()=>commitDeck(null,'已恢复「'+original.name+'」',{restore:id});
 if(!S.unitChanges[id])return restore();
 confirmBox('恢复原版',`<p>将「${esc(S.unitChanges[id].name)}」恢复为「${esc(original.name)}」？当前对这份题库的修改会被替换。</p>`,'确认恢复',restore,act.restoreBanks);
};

function subjectIcon(d){
 if(!baseDeck(d.id))return 'folder';
 if(d.id.startsWith('en'))return 'letter';
 return {mix:'layers','quiz-samples':'layers',math:'math',sub0:'book',sub1:'flask',sub2:'globe',sub3:'temple'}[d.id]||'book';
}
const rowKind=row=>row[6]||'单选题';
function kindMenu(d){
 const cache=indexOfDeck(d);
 if(!cache.kinds){
  const kinds=new Set(d.list.map(rowKind));
  cache.kinds=questionKinds.filter(k=>kinds.has(k));
 }
 if(!cache.kinds.includes(bankKind)||cache.kinds.length<2)bankKind='';
 if(cache.kinds.length<2)return '';
 return `<select id="bankKind" aria-label="按题型筛选"><option value="">全部题型</option>${cache.kinds.map(k=>`<option${k===bankKind?' selected':''}>${esc(k)}</option>`).join('')}</select>`;
}
function library(){
 delete act.saveQuestion;
 const list=decks(),empty=!viewed.id;
 const labels=d=>baseDeck(d.id)?isBuilt(d)?'内置':'已修改':'自建';
 const options=list.map(d=>`<option value="${esc(d.id)}" ${d.id===viewed.id?'selected':''}>${d.id===S.current?'✓ ':''}${esc(d.name)}（${d.list.length} 题）</option>`).join('');
 const menu=list.map(d=>`<button type="button" class="bankLink" data-do="topic" data-v="${esc(d.id)}" aria-pressed="${viewed.id===d.id}">
 ${icon(subjectIcon(d))}<span><strong>${esc(d.name)}</strong><small>${labels(d)} · ${d.list.length} 题${d.id===S.current?'<b>'+icon('check')+'使用中</b>':''}</small></span></button>`).join('');
 const shelf=`<aside class="shelf"><div class="shelfHeading">全部题库 <span>${list.length}</span></div>${bankViewport(menu)}
 ${empty?'':`<select id="decks" aria-label="选择题库">${options}</select>`}
 <div class="shelfActions">${btn('restoreBanks',icon('restore')+'恢复内置','sm subtle','',Object.keys(S.unitChanges).length?'':'disabled')}
 ${empty?'':btn('manageBanks',icon('selectList')+'批量删题库','sm subtle','','aria-label="批量删除题库" title="批量删除题库"')}</div></aside>`;
 const tools=`<div class="bankHead"><h3 title="${esc(viewed.name)}">${esc(viewed.name)}</h3><div class="bankTools">
 ${checkedRows?`<b id="selectionCount" aria-live="polite"></b>${btn('batch','取消选择','sm')+btn('deleteBatch','删除所选','sm bad')}`:btn('editDeck',icon('edit')+'编辑题库','sm subtle')+btn('copyDeck',icon('copy')+'复制题库','sm subtle')+btn('removeDeck',icon('trash')+'删除题库','sm subtle dangerLink')}</div></div>
 <div class="searchRow"><label>${icon('find')}<input id="wSearch" type="search" aria-label="搜索题目" placeholder="搜索题目、答案、学科或题型" value="${esc(search)}"></label>${empty?'':kindMenu(viewed)}
 ${checkedRows?'':btn('batch',icon('selectList')+'批量删题目','sm','','aria-label="批量删除题目"')+btn('addQuestion',icon('plus')+'添加题目','sm addRow')}</div>`;
 const table=`<div class="tableScroll"><table class="vocab bankTable"><thead><tr><th>序号</th><th>题目</th><th>正确答案</th><th>干扰项</th><th>${checkedRows?'<label class="checkRow"><input type="checkbox" id="selectPage">选本页</label>':'操作'}</th></tr></thead><tbody id="vList"></tbody></table></div>
 <div class="spread pager"><span id="countWords" aria-live="polite"></span><nav aria-label="题目分页">${ib('page','back','上一页','-1','sm subtle')}<span id="pageText"></span>${ib('page','right','下一页','1','sm subtle')}</nav></div>`;
 const blank=`<div class="noDeck">${icon('book')}<h3>还没有题库</h3><p class="note">点击上方「新建 / 导入」添加题目，或恢复内置题库。</p>${btn('restoreBanks','恢复内置题库','primary')}</div>`;
 const imports=`<div class="bankImports">${btn('loadPack',icon('upload')+'导入课件','sm subtle','','title="导入 JSON 或未加锁的 HTML 课件"')+btn('newDeck',icon('plus')+'新建 / 导入','sm')}<input type="file" id="course" hidden accept=".json,.html,.htm"></div>`;
 const foot=btn('packDeck',icon('download')+'导出课件','subtle')+(empty?'':btn('deckCSV',icon('sheet')+'导出题目','subtle','','title="带图题库导出为 Excel，超出 16 MB 自动改用 JSON 课件。纯文字导出为 CSV。"'))+'<i class="fill"></i>'+(undoBank?btn('undoBank',icon('restore')+'撤销上次','sm undoBtn'):'')+btn('close','关闭')+(empty?'':btn('useDeck',icon('check')+'使用题库','primary'));
 let scrollControl;
 panel(icon('book')+'题库',shelf+`<section class="bankView">${empty?blank:tools+table}</section>`,foot,{size:'bankDialog',tools:imports,close:leaveLibrary,dispose:()=>scrollControl?.dispose()});
 $('#modal .dialogTop').insertAdjacentHTML('afterend',bankStorageBanner());
 $('#course').onchange=loadCourse;
 if(empty)return;
 const menuEl=$('#modal .bankList');
 scrollControl=bindBankScroll(menuEl,top=>bankScroll=top,bankScroll);
 const selected=menuEl.querySelector('[aria-pressed="true"]');
 if(selected&&menuEl.clientHeight){
  const item=selected.getBoundingClientRect(),box=menuEl.getBoundingClientRect();
  if(item.top<box.top||item.bottom>box.bottom)menuEl.scrollTop+=item.top-box.top-5;
 }
 scrollControl.refresh();
 $('#decks').onchange=e=>act.topic(e.target.value);
 const picker=$('#bankKind');
 if(picker)picker.onchange=e=>{bankKind=e.target.value;pageNo=0;displayRows()};
 $('#wSearch').oninput=e=>{search=e.target.value;pageNo=0;displayRows()};
 displayRows(tableScroll);
}
// Keep at most one search result per immutable deck. A page turn is a slice,
// a refined query checks only previous matches, and an empty search indexes nothing.
function matchingRows(d,needle,kind=''){
 if(!needle&&!kind)return null;
 const cache=indexOfDeck(d),previous=cache.search;
 if(previous?.needle===needle&&previous.kind===kind)return previous.matches;
 if(needle&&!cache.keys)cache.keys=d.list.map((r,i)=>norm([r[0],r[1],d.subjects?.[i]||d.tag||'',rowKind(r)].join(' ')));
 const matches=[];
 const check=i=>{if((!kind||rowKind(d.list[i])===kind)&&(!needle||cache.keys[i].includes(needle)))matches.push(i)};
 if(previous&&(!previous.kind||previous.kind===kind)&&needle.startsWith(previous.needle)){
  for(const i of previous.matches)check(i);
 }else{
  for(let i=0;i<d.list.length;i++)check(i);
 }
 cache.search={needle,kind,matches};
 return matches;
}
function displayRows(top=0){
 const needle=norm(search),matches=matchingRows(viewed,needle,bankKind),count=matches?.length??viewed.list.length;
 const total=Math.max(1,Math.ceil(count/pageSize));
 pageNo=clamp(pageNo,0,total-1);
 const start=pageNo*pageSize,end=Math.min(count,start+pageSize);
 const page=matches?matches.slice(start,end):Array.from({length:end-start},(_,i)=>i+start);
 $('#vList').innerHTML=page.map(i=>{
  const [w,m,b,c,d,n]=viewed.list[i];
  const kind=rowKind(viewed.list[i]),chem=kind==='化学方程式',pic=viewed.list[i][7];
  const subject=viewed.subjects?.[i],info=[subject,kind,chem&&b!==subject&&b,pic].filter(Boolean).join(' · ');
  const fallback=kind==='整题截图'?'见题图':kind==='排序题'||kind==='单词拼写'||isDigitKind(kind,m)?'无':'自动生成';
  const options=(chem?[]:[b,c,d]).filter(Boolean).map(value=>`<span>${typeset(value)}</span>`);
  return `<tr>
 <td>${i+1}</td><td>${typeset(w)}${subject||viewed.list[i][6]||pic?`<small>${esc(info)}</small>`:''}${typeof clipIndex!=='undefined'&&clipIndex.has(norm(w))?ib('sayWord','sound','朗读 '+w,i,'xs subtle'):''}</td>
 <td>${chem?'条件 · ':''}${typeset(m)}${n?`<small>${typeset(n)}</small>`:''}</td><td class="distractors">${options.join('<i> / </i>')||`<em>${fallback}</em>`}</td>
 <td>${checkedRows?`<label class="checkRow"><input type="checkbox" data-row="${i}" aria-label="选择第 ${i+1} 题" ${checkedRows.has(i)?'checked':''}>第 ${i+1} 题</label>`:`<div class="questionLinks">${ib('editQuestion','edit','编辑第 '+(i+1)+' 题',i,'sm subtle')}${ib('removeQuestion','trash','删除第 '+(i+1)+' 题',i,'sm subtle dangerLink')}</div>`}</td></tr>`;
 }).join('')||`<tr><td colspan="5" class="centerText">${icon('find')}没有匹配的题目${btn('clearSearch','清空搜索','sm subtle')}</td></tr>`;
 if(checkedRows)bindRowSelection();
 const scroll=$('.tableScroll');scroll.scrollTop=top;tableScroll=scroll.scrollTop;scroll.onscroll=()=>{tableScroll=scroll.scrollTop};
 $('#countWords').textContent=(needle||bankKind?'找到 '+count+' / ':'共 ')+viewed.list.length+' 题 · '+(screen==='silkSetup'?silkHub.quantity(viewed):mode==='pairs'?'每人 '+questionCount(viewed)+' 对':(screen==='modes'?'异题每队 '+questionCount(viewed,S.rules,'classic')+' 题 · 同题共 '+questionCount(viewed,S.rules,'rush'):(mode==='rush'?'共 ':['multi','random','randomOne','solo'].includes(mode)?'每人 ':'每队 ')+questionCount(viewed))+' 题');
 $('#pageText').innerHTML=pageLinks(pageNo,total);
 $$('[data-do="page"]').forEach(b=>b.disabled=+b.dataset.v>0?pageNo===total-1:pageNo===0);
}
function pageLinks(current,total){
 const links=[`<span class="pageFraction">${current+1} / ${total}</span>`];
 // Bound the number of buttons even for large imported banks.
 const first=clamp(current-1,1,Math.max(1,total-4));
 const last=Math.min(first+2,total-2);
 const add=i=>links.push(btn('goPage',i+1,'sm subtle',i,`aria-label="第 ${i+1} 页"${i===current?' aria-current="page"':''}`));
 add(0);
 if(first>1)links.push('<i>…</i>');
 for(let i=first;i<=last;i++)add(i);
 if(last<total-2)links.push('<i>…</i>');
 if(total>1)add(total-1);
 return links.join('');
}
act.clearSearch=()=>{search=bankKind='';const picker=$('#bankKind');if(picker)picker.value='';pageNo=0;$('#wSearch').value='';displayRows();$('#wSearch').focus()};
act.goPage=v=>{pageNo=+v;displayRows();$('#pageText [aria-current]')?.focus({preventScroll:true})};
act.page=v=>{pageNo+=+v;displayRows()};act.sayWord=v=>speak(viewed.list[v][0]);

act.batch=()=>{checkedRows=checkedRows?null:new Set();stopVoice();library()};
function bindRowSelection(){
 const master=$('#selectPage'),boxes=$$('#vList input[data-row]');
 const sync=()=>{
  const selected=boxes.filter(box=>box.checked).length;
  master.checked=selected>0&&selected===boxes.length;
  master.indeterminate=selected>0&&selected<boxes.length;master.disabled=!boxes.length;
  $('#selectionCount').textContent=`已选 ${checkedRows.size} 题`;
  $('[data-do="deleteBatch"]').disabled=!checkedRows.size;
 };
 const update=box=>{
  if(box.checked)checkedRows.add(+box.dataset.row);else checkedRows.delete(+box.dataset.row);
 };
 for(const box of boxes)box.onchange=()=>{update(box);sync()};
 master.onchange=()=>{for(const box of boxes){box.checked=master.checked;update(box)}sync()};
 sync();
}
act.deleteBatch=()=>{
 if(!checkedRows?.size)return;
 let next;try{next=withoutQuestions(viewed,checkedRows)}catch(e){return say(e.message,4000)}
 const count=checkedRows.size;
 const sample=[...checkedRows].slice(0,4).map(i=>`<li>第 ${i+1} 题　${esc(viewed.list[i][0])}</li>`).join('');
 confirmBox(`删除选中的 ${count} 道题？`,`<p>「${esc(viewed.name)}」将保留 ${next.list.length} 道题。</p><ul class="deletePreview">${sample}</ul>${count>4?`<p class="note">另外还选中了 ${count-4} 道题。</p>`:''}<p class="note">所有页面勾选的题目都会删除，包括当前搜索结果以外的题目。</p>`,'确认删除',()=>commitDeck(next,`已删除 ${count} 道题`),library,'bad');
};
act.removeQuestion=v=>{
 const i=+v,row=viewed.list[i];if(!row)return;stopVoice();
 let next;try{next=changeQuestion(viewed,i,null)}catch(e){return say(e.message,4000)}
 confirmBox('删除这道题？',`<p class="note">${esc(viewed.name)} · 第 ${i+1} 题</p><p class="deletePrompt">${esc(row[0])}</p><p class="note">删除后还剩 ${next.list.length} 道题，之前的战报会保留。</p>`,
 '确认删除',()=>commitDeck(next,'已删除第 '+(i+1)+' 题'),library,'bad');
};
act.addQuestion=()=>{
 if(viewed.list.length>=5000)return say('题库已满 5000 题，请另建题库或先删除题目');
 questionForm(viewed.list.length);
};
act.editQuestion=v=>questionForm(+v);
function questionForm(i,draft,images={...viewed.images},kind,pic){
 stopVoice();const adding=i===viewed.list.length,original=viewed.list[i]||[];
 const initial=idxList(6).map(n=>original[n]||'');
 if(viewed.subjects)initial.push(viewed.subjects[i]||'自选');
 const values=draft||initial;
 const field=(j,name,max,placeholder='',lines=0)=>`<label class="qField qField${j}"><span>${name}${j<2?'<em>必填</em>':''}</span>
 ${lines?`<textarea rows="${lines}" id="qField${j}" placeholder="${placeholder}">${esc(values[j])}</textarea>`:`<input type="text" id="qField${j}" maxlength="${max}" placeholder="${placeholder}" value="${esc(values[j])}">`}</label>`;
 const read=()=>initial.map((_,k)=>$('#qField'+k).value);
 const back=()=>{
  const current=read();
  if(info.kind===(original[6]||'')&&info.pic===(original[7]||'')&&current.every((s,j)=>s===initial[j]))return library();
  confirmBox('放弃本次修改？','<p>这道题还没有保存。</p>','放弃修改',library,()=>questionForm(i,current,images,info.kind,info.pic),'bad','继续编辑');
 };
 panel(icon('edit')+(adding?'添加题目':'编辑第 '+(i+1)+' 题'),
 `<p class="questionOrigin">${esc(viewed.name)}</p>${richToolbar(kind??original[6])}<div class="questionFields">
 ${field(0,'题目',null,'输入题干，最多 2000 个字符',3)}
 ${field(1,'正确答案',null,'每个选项最多 500 个字符',2)+ (viewed.subjects?field(6,'学科',12,'例如 语文'):'')}
 <p class="optionNote">${mode==='pairs'?'消消乐只使用题目和正确答案。':''}填空题可直接写完整答案，无需干扰项。排序和拼写可选填干扰项，每格一项。数字填空和截图题请留空。</p>
 ${[2,3,4].map(j=>field(j,'干扰项 '+(j-1),null,'选填，最多 500 个字符',2)).join('')}
 ${field(5,'解析',null,'选填，最多 3000 个字符',3)}</div><p class="note problem" id="rowError" role="alert"></p>`,
 btn('close','取消')+btn('saveQuestion',adding?'保存题目':'保存修改','primary'),{size:'questionForm',close:back,block:true});
 const info=wireRich(idxList(6).map(j=>$('#qField'+j)),images,pic??original[7],$('[data-do="saveQuestion"]'));
 act.saveQuestion=()=>{
  const values=read();
  let next;
  try{
   const row=values.slice(0,6);if(info.kind==='化学方程式')row[3]=row[4]='';if(info.kind||info.pic)row.push(info.kind,info.pic);
   next=changeQuestion({...viewed,images},i,row,values[6]);
  }
  catch(e){$('#rowError').textContent=e.message;$('#rowError').scrollIntoView({block:'nearest'});return}
  const match=norm(next.list[i].slice(0,2).join(' ')).includes(norm(search));
  const reveal=adding||!match;
  commitDeck(next,adding?'已添加 1 道题':'已保存第 '+(i+1)+' 题',{reset:reveal,imported:!!info.pic&&info.pic!==original[7],focusRow:i});
 };
}
