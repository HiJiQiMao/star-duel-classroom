// Exclusive to the split desktop renderer. Do not include editor markup here.
// The bridge can write unchanged dictionaries by key. Real exports and
// local recovery drafts still materialise the original offline image data.
function pictureReplacer(name,value){
 return name==='images'&&hydratePictureLinks.links?.get(value)||value;
}
function hydratePictureLinks(data){
 const links=hydratePictureLinks.links||(hydratePictureLinks.links=new WeakMap());
 for(const d of [...data.decks,...Object.values(data.unitChanges)]){
  if(!d?.images)continue;
  const pictures=Object.create(null);
  for(const [name,key] of Object.entries(d.images)){
   Object.defineProperty(pictures,name,{enumerable:true,configurable:true,get(){
    const value=window.starDuelPages.picture(key);
    if(!value)throw Error('无法读取题图，请重新打开游戏。');
    Object.defineProperty(pictures,name,{value,enumerable:true});
    return value;
   }});
  }
  links.set(pictures,d.images);
  d.images=pictures;
 }
}
const sourceData=null;
// On a new PC there is no local draw yet. Start with the selected portable
// class, but keep explicit number ranges and an existing round intact.
function initialClassDraw(state){
 if(state.roll||!state.classes?.length)return;
 const c=state.classes.find(item=>item.id===state.lastClass)||state.classes[0];
 const roll={...defaultRoll(),...c.progress,type:'names',names:c.people.join('\n'),classId:c.id,classTitle:c.label,single:true};
 try{roll.single=drawNames(roll).list.length===1;state.roll=roll}catch{}
}
function teacherEntry(){
 return btn('prepare',icon('book')+'<span>教师工作台</span>','toolbar-btn prepEntry','','aria-label="教师工作台" title="教师工作台"');
}
function openTeacher(section){
 if(!window.starDuelPages)return say('请从文件夹中的启动程序进入教师工作台');
 if(document.getElementById('lockedGate')||document.getElementById('startupSettings'))return;
 flushSelection();dismiss();stopVoice();stopRolling();
 return switchDesktopPage(screen==='silkSetup'?silkHub.departure(section):section);
}
act.prepare=()=>{
 if(!['cover','modes','silkSetup'].includes(screen)||document.querySelector('dialog[open]'))return;
 return openTeacher('desk');
};
act.teacherSection=section=>openTeacher(section);
function manageLink(section){
 return ['cover','modes','silkSetup'].includes(screen)||!deck().id?
  btn('teacherSection',icon('book')+(section==='people'?'导入与编辑名单':'管理题库'),'sm subtle',section):'';
}

// The picker only reads names, counts and IDs. Never traverse question
// rows or image dictionaries while the teacher filters this list.
act.library=library;
function library(){
 const all=decks();
 const search=all.length?'<label class="quickFind">'+icon('find')+'<input type="search" id="bankFind" autocomplete="off" placeholder="搜索题库名称或学科" aria-label="搜索题库"></label>':'';
 const none='<div class="classEmpty">'+icon('book')+'<h3>还没有题库</h3><p>请在教师工作台新建、导入或恢复内置题库。</p></div>';
 let scrollControl;
 panel(icon('book')+'题库',bankStorageBanner()+search+(all.length?bankViewport('','quickBanks'):none),
  manageLink('banks')+'<i class="fill"></i>'+btn('close','返回'),{size:'pickBank',dispose:()=>scrollControl?.dispose()});
 if(!all.length)return;
 const input=$('#bankFind'),box=$('.quickBanks');
 const rows=all.map(d=>({d,key:norm(d.name+' '+(d.tag||'')),custom:!baseDeck(d.id)}));
 function render(){
  const filter=norm(input.value),current=deck().id;
  box.innerHTML=rows.filter(r=>!filter||r.key.includes(filter)).map(({d,custom})=>{
   const selected=current===d.id;
   return `<button type="button" class="pickBankRow" data-do="pickBank" data-v="${esc(d.id)}" aria-pressed="${selected}">
    ${icon(custom?'folder':'book')}<span><strong>${esc(d.name)}</strong><small>${custom?'自建':'内置'} · ${d.list.length} 题</small></span>
    ${selected?icon('check'):icon('right')}</button>`
  }).join('')||'<p class="note">没有匹配的题库，请换个关键词。</p>';
 }
 render();
 const menu=box.parentElement;
 scrollControl=bindBankScroll(menu);
 input.oninput=()=>{render();menu.scrollTop=0;scrollControl.refresh()};
 box.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
}
act.pickBank=id=>{
 const next=deckById(id);if(!next)return;
 if(id===S.current)return dismiss();
 S.current=id;save();dismiss();
 if(screen!=='cover')refreshSetup();
 say(portableBanks?.status().warning||'已切换到「'+next.name+'」');
};

act.classroomList=where=>{
 if(rolling)return;
 const classes=()=>S.classes||[],list=classes(),picked=[];
 const quick=where==='quick',seats=where==='seats'||quick&&['multi','pairs'].includes(setup.id);
 const forDraw=['hall','draw','edit'].includes(where)||quick&&['random','randomOne'].includes(setup.id);
 let chosen=(forDraw&&list.find(c=>c.id===S.roll?.classId))||list.find(c=>c.id===S.lastClass)||list[0];
 function dispose(){
  delete act.classRange;
  for(const k of ['selectOne','chooseSample','resetPick','classUse','classGroups','rotateClass','carryClasses'])delete act[k];
 }
 function cancel(){
  dispose();
  if(quick)renderLaunch();else if(where==='edit')editRoll();else if(where==='teams')teamScreen();else if(where==='silk')silkHub.refresh();else dismiss();
 }
 const play=bindClassPlay(where,classes,()=>chosen,picked,cancel,dispose);
 function show(){
  const warning=portableClasses?.status().warning;
  const status=warning?'<p class="note">'+esc(warning)+'</p>':'';
  const groupButton=play.groupButton(id=>{
   if(id)chosen=list.find(c=>c.id===id)||chosen;
   show();
  });
  const seatTools=play.seatTools(show);
  const roster=chosen?`<div class="classPicker"><select aria-label="切换班级" id="classChoice">${play.options()}</select>${groupButton}</div>
   ${seatTools.bar}
   <div id="classStudents" class="classGrid">${chosen.people.map((name,i)=>seats?btn('selectOne',esc(name),'sm',i):'<span>'+esc(name)+'</span>').join('')}</div>
   <p class="note" id="classHint">${seats?seatTools.hint:where==='hall'?'「选用本班」切换点名名单。固定队以保存的分组为准。':''}</p>`:
   '<div class="classEmpty">'+icon('people')+'<h3>还没有班级</h3><p>在教师工作台的「班级管理」中导入表格或粘贴姓名。</p></div>';
  const range=numberRangeRow(where,show,chosen?'':groupButton,cancel);
  panel(icon('people')+(groupButton?'班级管理':'选择班级'),status+(chosen?roster+range:range+roster),btn('close','返回','subtle')+manageLink('people')+
   '<i class="fill"></i>'+play.buttons(!!chosen),{size:'wide classPanel playClasses',close:cancel});
  if(!chosen)return;
  $('#classChoice').onchange=e=>{chosen=list[+e.target.value];picked.length=0;show()};
  if(seats)play.seatInfo();
 }
 show();
};
