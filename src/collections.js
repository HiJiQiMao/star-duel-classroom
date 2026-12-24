// A single selection dialog keeps list deletion separate from question-row editing.
function chooseRemovals(kind,records,onDelete,back,undoHint='可在当前窗口撤销本次删除。'){
 const names=kind==='bank'?'题库':kind==='people'?'学生':'班级',unit=kind==='bank'?'份':kind==='people'?'名':'个';
 const selected=new Set();
 const dispose=()=>{delete act.onlyCustom;delete act.confirmItems};
 function choose(){
  const rows=records.map((r,i)=>`<label class="removeItem"><input type="checkbox" data-index="${i}" ${selected.has(r.id)?'checked':''}><span><b>${esc(r.name)}</b><small>${esc(r.detail)}</small></span></label>`).join('');
  const hint=kind==='bank'?'内置题库可恢复原版，已保存的战报不受影响。':kind==='people'?'只修改当前班级。选中所有学生会同时删除这个班级。':'将同时清除所选班级的抽签记录，已保存的队伍和战报保留。';
  panel('批量删除'+names,`<div class="removeToolbar"><label><input id="toggleAllItems" type="checkbox">全选</label>${kind==='bank'?btn('onlyCustom','仅选自建','sm'):''}<strong id="removeCount" aria-live="polite"></strong></div><div class="removeItems">${rows}</div><p class="note">${hint}</p>`,btn('close','取消')+btn('confirmItems','删除所选','bad'),{size:'collectDialog',close:()=>{dispose();back()}});
  const all=$('#toggleAllItems'),boxes=$$('.removeItem input'),submit=$('[data-do=confirmItems]');
  function paint(){
   all.checked=selected.size===records.length;all.indeterminate=!all.checked&&!!selected.size;
   boxes.forEach((b,i)=>b.checked=selected.has(records[i].id));
   $('#removeCount').textContent='已选 '+selected.size+' / '+records.length+' '+unit;
   submit.disabled=!selected.size;
   submit.textContent=all.checked?'删除全部'+names:'删除所选'+names;
  }
  all.onchange=()=>{selected.clear();if(all.checked)records.forEach(r=>selected.add(r.id));paint()};
  boxes.forEach((b,i)=>b.onchange=()=>{if(b.checked)selected.add(records[i].id);else selected.delete(records[i].id);paint()});
  act.onlyCustom=()=>{selected.clear();records.filter(r=>r.custom).forEach(r=>selected.add(r.id));paint()};
  act.confirmItems=()=>{
   if(!selected.size)return;
   const items=records.filter(r=>selected.has(r.id)),total=items.reduce((n,r)=>n+r.count,0);
   const list=items.slice(0,5).map(r=>'<li>'+esc(r.name)+'</li>').join('');
   const extra=items.length>5?'<p>另有 '+(items.length-5)+' '+unit+'。</p>':'';
   const noBanks=kind==='bank'&&records.every(r=>selected.has(r.id)||r.draft&&!r.hasSaved);
   const summary=kind==='bank'?'共 '+total+' 道题。'+(noBanks?'删除后没有可直接开局的题库，请先恢复内置、导入或补全题库。':''):
    kind==='people'?'将从「'+esc(items[0].detail)+'」移除所选学生。'+(all.checked?'班级也会被删除。':''):'共 '+total+' 名学生，同时清除相关抽签进度。';
   const drafts=items.filter(r=>r.draft).length;
   const warning=drafts?'<p>含 '+drafts+' 份草稿。'+(items.some(r=>r.hasSaved)?'所选草稿对应的已保存版本也会一并删除。':'')+'</p>':'';
   confirmBox('确认删除'+(all.checked?'全部 ':' ')+items.length+' '+unit+names+'？','<ul class="deletePreview">'+list+'</ul>'+extra+'<p>'+summary+'</p>'+warning+'<p class="note">'+esc(undoHint)+'</p>','确认删除',()=>{delete act.yes;dispose();onDelete(selected)},()=>{delete act.yes;choose()},'bad');
  };
  paint();
 }
 choose();
}
function withoutBanks(state,ids){
 const decks=state.decks.filter(d=>!ids.has(d.id)),unitChanges={...state.unitChanges};
 for(const d of units)if(ids.has(d.id))unitChanges[d.id]=null;
 const available=availableDecks({decks,unitChanges});
 const current=available.some(d=>d.id===state.current)?state.current:available[0]?.id||'';
 return {decks,unitChanges,current};
}
function bankRemovalRecord(d){
 return {id:d.id,name:d.name,custom:!baseDeck(d.id),count:d.list.length,
  detail:(baseDeck(d.id)?isBuilt(d)?'内置':'已修改的内置题库':'自建')+' · '+d.list.length+' 题'+(d.id===S.current?' · 使用中':'')};
}
act.manageBanks=()=>chooseRemovals('bank',decks().map(bankRemovalRecord),ids=>{
 undoBank={before:bankFields(S),oldView:{id:viewed.id,search,pageNo,tableScroll,bankScroll}};
 Object.assign(S,withoutBanks(S,ids));
 viewed=deckById(viewed.id)||deck();resetPage();bankScroll=0;
 save();library();say('已删除 '+ids.size+' 份题库，可点「撤销上次」恢复');
},library);
act.restoreAllUnits=()=>confirmBox('恢复全部内置题库？','<p>已修改的内置题库将还原为初始内容。所有自建题库保留。</p>','恢复原版',()=>{
 undoBank={before:bankFields(S),oldView:{id:viewed.id,search,pageNo,tableScroll,bankScroll}};
 S.unitChanges={};viewed=deck();S.current=viewed.id;resetPage();save();library();
},act.restoreBanks);
