// The workbench is mounted after the normal startup gate. Every valid change
// publishes a new immutable deck via the same catalogue and storage as a match.
const prepSession={drafts:new Map(),loose:new Map(),checks:new WeakMap()};
function prepImportKind(rows,label=''){
 const first=rows.find(r=>r.some(clean));
 if(!first)return '';
 // A question header takes precedence over vocabulary like "name" in later rows.
 if(questionHeader(first))return 'q';
 if(/^(?:填写|检查|操作|导入|使用|模板|题库)?(?:说明|指南)$/.test(clean(label)))return '';
 const meta=detectRoster(rows);
 if(meta.head<0)return 'q';
 // Two-column vocabulary may itself contain the pair "name / 姓名".
 const row=rows[meta.head];
 if(meta.num<0&&rows.slice(0,meta.head+1).some(r=>r.filter(clean).length>=2&&r!==row))return 'q';
 if(meta.num<0&&meta.name>0&&/^(?:学生|姓名|名字|name)$/.test(norm(row[meta.name]))&&/^[a-z]+$/i.test(clean(row[0])))return 'q';
 if(meta.num<0&&norm(row[0])==='name'&&/^(姓名|名字)$/.test(norm(row[1])))return 'q';
 return 'c';
}
function prepPictureColumn(rows){
 const first=rows.find(r=>r.some(clean)),header=questionHeader(first);
 // The A-D answer-key layout has no picture field.
 return header==='indexed'?-1:7+questionOffset(first,header);
}
function checkPictureNames(files,images){
 // One file can serve several rows. Several files with the same key are ambiguous.
 const names=new Set([...images.keys()].map(norm));
 for(const f of files){
  const key=norm(f.name);
  if(names.has(key))throw Error('图片文件重名「'+clean(f.name)+'」。请改名并更新表格 H 列后再导入。');
  names.add(key);
 }
}
act.prepare=()=>{
 if(!['modes','silkSetup'].includes(screen))return;
 prepSession.fromSilk=screen==='silkSetup';
 stopGame();stopVoice();stopRolling();mode='classic';
 setView('prep','<div id="prepHost"></div>');
 openPreparation();
};
function openPreparation(){
 const host=$('#prepHost'),root=host.attachShadow({mode:'open'});
 root.innerHTML='<style>'+@PREPCSS@+'</style>'+@PREPHTML@;
 host.style.setProperty('--portrait','url("'+artURLs.get('nova05')+'")');
 mountPreparation(root,dismiss,say);
}
function mountPreparation(root,closeGamePanel,gameNotice){
const $=s=>root.querySelector(s), $$=s=>Array.from(root.querySelectorAll(s));
const bank=(name,rows,original=null)=>({name,id:original?.id||uid(),rows:rows.slice(),pics:new Map(Object.entries(original?.images||{})),original,at:0});
let banks=decks().map(d=>bank(d.name,d.list,d)),bankUndo=null;
for(const draft of [...prepSession.drafts.values()]){
 const index=banks.findIndex(b=>b.id===draft.id);
 if(index>=0&&draft.original===banks[index].original)banks[index]=draft;
 else{
  // Do not overwrite edits from the game made after opening an incomplete draft.
  if(draft.original){
   prepSession.drafts.delete(draft.id);draft.id=uid();draft.original=null;draft.name=draft.name.slice(0,24)+'（草稿）';
   prepSession.drafts.set(draft.id,draft);
  }
  banks.unshift(draft)
 }
}
// The empty editor can accept an import, but is not itself a saved bank or a draft.
const currentBank=()=>banks.find(b=>b.id===S.current)||banks[0]||bank('新题库',[]);
let active=currentBank(),view='desk',only=false,batch=false,selected=new Set(),visible=[],issues=[],reveal=true,listStart=0;
const pageSize=100,checkedRows=new WeakSet(),searchText=new WeakMap();
let trial=false,checked=false,revealed=false,picks=[],typing='',dirty=false,timer,undo=null,images=new Map(),warnings=[],working=false,localOK=true;
const loose=prepSession.loose;
let rejectBatches=[];
function rejectLinks(container){
 for(const item of rejectBatches){
  const button=document.createElement('button');
  button.type='button';button.className='smallbtn rejected';
  button.textContent='下载待修改题目（'+item.issues.length+' 行）'+(rejectBatches.length>1?' · '+item.name:'');
  button.title=item.issues[0].message;
  button.onclick=()=>downloadIssues(item);container.appendChild(button);
 }
}
function libraryNotice(){
 if(portableBanks)return portableBanks.status().warning;
 if(webSave.failed||!sourceData&&(writingOriginals()||webSave.localFull))return htmlStatus();
 return !webSave.handle&&!sourceData&&!localOK?'浏览器空间不足，请立即导出课件。':'';
}
root.host.addEventListener('websave',status);
function status(){
 const issue=libraryNotice(),message=active.problem||issue;
 const pending=prepSession.drafts.size;
 $('#status').classList.toggle('alert',!!message||!!pending||loose.size>0);
 $('#status').textContent=message||[
  pending?pending+' 份草稿需补全，本次打开期间保留':'',
  loose.size?loose.size+' 张未配图仅本次打开保留':'',
  sourceData?sourceData.status():portableBanks?'与游戏共用题库 · 保存至课堂数据文件夹':
  webSave.handle||webSave.failed?htmlStatus():'与当前游戏共用题库 · 换电脑前请导出课件'
 ].filter(Boolean).join('　·　');
 if(bankUndo)$('#status').insertAdjacentHTML('afterbegin',btn('undoBanks','撤销删除（'+bankUndo.count+' 份题库）','quiet'));
 rejectLinks($('#status'));
}
function syncBank(subjectSource=active.original){
 const b=active;
 dirty=false;
 try{
  if(issues.some(Boolean))throw Error('还有 '+issues.filter(Boolean).length+' 道待处理题，补全后自动同步。草稿仅本次打开保留。');
  if(b.rows.length<2)throw Error('请至少添加两道题。未完成的草稿仅本次打开保留。');
  const {list,skipped}=prepareRows(b.rows,false);
  if(skipped)throw Error('请先处理重复题目。');
  const next={id:b.id,name:b.name,tag:b.original?.tag||'自选',list};
  if(subjectSource?.subjects){
   const subjects=new Map(subjectSource.list.map((r,i)=>[r,subjectSource.subjects[i]]));
   next.subjects=b.rows.map((r,i)=>subjects.get(r)||b.rows.length===subjectSource.list.length&&subjectSource.subjects[i]||'自选')
  }
  attachImages(next,Object.fromEntries(b.pics));
  if(b.original&&deckById(b.id)!==b.original)throw Error('游戏中的原题库发生了变化，已保留草稿。');
  applyDeckChange(next.id,next);S.current=next.id;
  b.original=next;b.rows=next.list.slice();b.problem='';
  for(const r of b.rows)checkedRows.add(r);
  prepSession.checks.set(next,issues);
  for(const src of Object.values(next.images||{}))loose.delete(src);
  // Keep only pictures still referenced by rows. Deleted rows have a single undo snapshot.
  b.pics=new Map(Object.entries(next.images||{}));
  prepSession.drafts.delete(b.id);
  localOK=save();
  if(b.notice){
   b.notice=false;
   offerHTMLSave('已导入「'+b.name+'」 · '+list.length+' 道题',()=>{closeGamePanel();status()},localOK)
  }
 }catch(error){
  b.problem=error.message+'';
  prepSession.drafts.set(b.id,b);
 }
}
function title(){
 $('#desk').hidden=view!=='desk';$('#gallery').hidden=view!=='gallery';$('#review').hidden=view!=='review';
 $('.rightTools [data-a=try]').hidden=view==='review';
 if(view!=='gallery'&&$('#tiles').childElementCount){stopThumbnails($('#tiles'));$('#tiles').textContent='';photos=[];filtered=[];galleryChoice=null}
 if(view!=='review')$('#misses').textContent='';
 $$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.a===view));
 $('#title').innerHTML=`<span class="bookTop">${ic('books')} 切换题库 ${ic('right')}</span><strong>${banks.length?esc(active.name):'暂无题库'}</strong><span class="bookSub">${active.rows.length} 道题 <i></i> ${!banks.length?'新建或导入题库':active.problem||!active.original?'待同步':active.id===S.current?'游戏使用中':'点击切换'}</span>`;
 status()
}
function render(subjectSource){
 issues=scan(active);if(!issues.some(Boolean))only=false;
 if(dirty){
  bankUndo=null;
  if(!banks.length)banks.push(active);
  syncBank(subjectSource);
 }
 title();list();question();
 if(view==='gallery')showImages();else if(view==='review')showReview()
}
let bankScrollControl;
function manager(){
 const tools=btn('new','新建题库','btn','plus')+
  (banks.length?btn('rename','重命名当前题库','flat','edit'):'')+
  (window.starDuelPages?btn('manager','管理全部题库','quiet','books'):'')+
  (banks.length?btn('removeBanks','批量删除题库','flat danger','bin'):'');
 const rows=banks.map((b,i)=>`<button data-bank="${i}" class="bankRow ${active===b?'chosen':''}">${ic('book')}<span class="flex cut">${esc(b.name)}</span><small>${b.rows.length} 题 · ${b.problem||!b.original?'草稿':b.id===S.current?'使用中':baseDeck(b.id)?'内置':'我的'}</small>${ic('right')}</button>`).join('');
 popup('切换题库',`<div class="bankTools">${tools}</div>${bankUndo?btn('undoBanks','撤销上次删除的题库','quiet'):''}
 ${rows?bankViewport(rows):'<p>还没有题库，可以新建或导入题库。</p>'}`,'',null,true);
 const menu=$d.querySelector('.bankList');
 if(!menu)return;
 bankScrollControl=bindBankScroll(menu);
 menu.querySelector('.chosen')?.scrollIntoView({block:'nearest'});
}
function removeBanks(){
 const records=banks.map(b=>{
  const saved=b.original&&bankRemovalRecord(b.original);
  if(!b.problem&&saved)return saved;
  return {id:b.id,name:b.name,count:b.rows.length,custom:!baseDeck(b.id),draft:true,hasSaved:!!saved,
   detail:'草稿 · '+b.rows.length+' 题'+(saved?' · 同时删除「'+saved.name+'」'+saved.detail:'')};
 });
 dismiss();
 chooseRemovals('bank',records,ids=>{
  closeGamePanel();
  const before={library:bankFields(S),banks,active,drafts:new Map(prepSession.drafts),count:ids.size};
  const saved=banks.some(b=>b.original&&ids.has(b.id));
  if(saved&&!persistBanks(withoutBanks(S,ids)))return;
  bankUndo=before;undo=null;
  banks=banks.filter(b=>!ids.has(b.id));
  for(const id of ids)prepSession.drafts.delete(id);
  openBank(banks.includes(active)?active:currentBank());
  say(libraryNotice()||'已删除 '+ids.size+' 份题库，可在下方撤销。');
 },()=>{closeGamePanel();manager()},'删除会同步到游戏。离开备课室或再次修改题库前，可在下方撤销。');
}
function persistBanks(next){
 const previous=bankFields(S);
 Object.assign(S,next);
 localOK=save();
 if(!localOK&&!portableBanks&&!sourceData){
  Object.assign(S,previous);
  status();
  say(pictureStore.blocked?pictureSaveHint(false):'保存失败，已保留原题库。请检查可用空间。',5500);
  return false;
 }
 return true;
}
function undoBanks(){
 if(!bankUndo)return;
 dismiss();
 const {library,banks:restored,active:prior,drafts}=bankUndo;
 if((S.decks!==library.decks||S.unitChanges!==library.unitChanges||S.current!==library.current)&&!persistBanks(library))return;
 banks=restored;prepSession.drafts=drafts;bankUndo=null;
 openBank(prior);
 say(libraryNotice()||'已恢复上次删除的题库。');
}
function exportPrep(){
 if(!active.original||active.problem)return say('请先补全当前草稿，至少保留两道完整的题目。');
 if(loose.size||prepSession.drafts.size){
  return ask('仅导出游戏中已保存的内容？','未配题图片和未完成的草稿不包含在课件里。可先配图、补全题目后再导出。',()=>{viewed=active.original;packDialog(closeGamePanel)},'继续导出')
 }
 viewed=active.original;packDialog(closeGamePanel)
}
function chooseBank(b){
 if(!b.problem&&b.original&&S.current!==b.id){S.current=b.id;localOK=save()}
 openBank(b)
}
function returnGame(){
 if(working)return;
 const exit=()=>{
  // Desktop navigation can be cancelled if a report or a folder edit is unsaved.
  // Leave the current reader and image list live until the page actually changes.
  if(window.starDuelPages)return hall();
  delete prepSession.refreshReview;clearTimeout(timer);stopThumbnails($('#tiles'));stopThumbnails($('#pickGrid'));
  if(prepSession.fromSilk){prepSession.fromSilk=false;silkHub.refresh()}else hall();
  if(libraryNotice())window.setTimeout(()=>gameNotice(libraryNotice()),150);
 };
 if(banks.length&&(active.problem||!active.original))return ask('返回游戏？','未完成的题目将留在本次备课草稿中，游戏仍使用原有题库。关闭前请回来补全。',exit,'返回游戏');
 exit()
}

const icons={
 review:'M5 3h14v18H5z M9 7h6m-6 4h2m-2 4 2 2 5-5',
 board:'M3 4h18v13H3z M12 17v4m-5 0h10M7 9l3 3 6-5',
 books:'M3 4h4v16H3z M10 4h3v16h-3z M16 5l3-1 3 15-3 1z M3 8h4m3 7h3',
 people:'M15 21v-2a5 5 0 00-5-5H7a5 5 0 00-5 5v2m20 0v-2a5 5 0 00-4-5M9 3a4 4 0 100 8 4 4 0 000-8m7 0a4 4 0 010 8',
 help:'M22 12A10 10 0 112 12a10 10 0 0120 0M9 9a3 3 0 116 0c0 2-3 2-3 4m0 4v.1',
 book:'M6 3h13v18H6a2 2 0 01-2-2V5a2 2 0 012-2M4 19a2 2 0 012-2h13M8 7h6',
 up:'M3 15v4a2 2 0 002 2h14a2 2 0 002-2v-4M12 3v12M6 9l6-6 6 6',down:'M3 15v4a2 2 0 002 2h14a2 2 0 002-2v-4M12 3v12m-5-5 5 5 5-5',
 menu:'M3 5h18M3 12h18M3 19h18',plus:'M5 12h14M12 5v14',play:'M6 4q0-2 2-1l13 8q2 1 0 2L8 21q-2 1-2-1z', search:'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 1115 0M16 16l5 5',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',x:'M6 6l12 12M18 6L6 18',edit:'M13 4H5a2 2 0 00-2 2v13a2 2 0 002 2h13a2 2 0 002-2v-7M9 12L18 3q1-1 2 0l1 1q1 1 0 2l-9 9-4 1z',
 art:'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2M3 17l6-6 5 5 3-3 4 4M16 7a1.5 1.5 0 100 3 1.5 1.5 0 000-3',
 more:'M4 12h.1M12 12h.1M20 12h.1',expand:'M9 4H4v5M4 4l6 6m5 10h5v-5m0 5-6-6M4 15v5h5m6-16h5v5',ok:'M5 12l5 5 9-10',correct:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M7.5 12l3 3 6-6',
 bulb:'M8.5 16c0-3-4-3.5-4-8a7.5 7.5 0 0115 0c0 4.5-4 5-4 8zM9 19h6m-5 3h4M12 16v-5l-2-2m2 2 2-2', batch:'M10 4h10v16H4V9M3 5l2 2 4-4m-1 9h8m-8 4h6',
 list:'M3 5h.1M3 12h.1M3 19h.1M8 5h13M8 12h13M8 19h13', bin:'M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3m-5 5v6m4-6v6',copy:'M9 9h12v12H9zM5 16H3V3h13v2',
};
function ic(n){return `<svg aria-hidden="true" viewBox="0 0 24 24" class="svg" fill="${n==='play'?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${n==='more'?3.6:1.8}"><path d="${icons[n]||icons.book}"/></svg>`}
$$('[i]').forEach(t=>t.outerHTML=ic(t.getAttribute('i')));
const $d=$('#dlg'),letters='ABCD';
const say=(s,delay=3100)=>{clearTimeout(timer);$('#toast').textContent=s;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,delay)};
const row=()=>active.rows[active.at],num=n=>String(n+1).padStart(2,'0'),btn=(a,t,c='btn',i='')=>`<button class="${c}" data-a="${a}">${i?ic(i):''}${t}</button>`;
const picSrc=r=>active.pics.get(r?.[7]);
function prepQuestionKey(r){
 if(r[6]==='化学方程式'){
  try{return '化学方程式\t'+chemFormula.parse(r[0],r[1]).key+'\t'+norm(r[7])}catch{}
 }
 return questionKey(clean(r[0]))+'\t'+clean(r[7]);
}
function scan(b){
 const immutable=!dirty&&!b.problem&&b.original;
 if(immutable&&prepSession.checks.has(immutable))return prepSession.checks.get(immutable);
 const seen=new Set();
 const results=b.rows.map(r=>{
  if(!clean(r[0]))return '缺题干';
  if(!clean(r[1]))return '缺答案';
  if((r[7]&&!b.pics.has(r[7]))||(r[6]==='整题截图'&&!r[7]))return '缺图';
  const key=prepQuestionKey(r);if(seen.has(key))return '重复';seen.add(key);
  if(!checkedRows.has(r))try{prepareRows([r],false,true);checkedRows.add(r)}catch{return '格式'}
  return ''
 });
 if(immutable)prepSession.checks.set(immutable,results);
 return results;
}
// Rows are replaced on edit. Cache search strings by identity and render only
// the current page even when a search or picture link jumps to the last item.
function searchable(r){
 if(!searchText.has(r))searchText.set(r,norm(r.slice(0,6).join(' ')));
 return searchText.get(r);
}
function list(focus=true){
 const key=norm($('#find').value),qty=issues.filter(Boolean).length;
 visible=active.rows.map((r,i)=>i).filter(i=>(!only||issues[i])&&(!key||searchable(active.rows[i]).includes(key)));
 if(visible.length&&!visible.includes(active.at))active.at=visible[0];
 $('#tabs').innerHTML=`<button data-a="all" class="${only?'':'on'}">全部<span class="count">${active.rows.length}</span></button><button data-a="only" class="${only?'on':''}">待处理<span class="count ${qty?'warn':''}">${qty}</span></button>`;
 if(focus)listStart=Math.floor(Math.max(0,visible.indexOf(active.at))/pageSize)*pageSize;
 const end=listStart+pageSize;
 $('#list').innerHTML=(listStart?btn('earlier','上一页','btn wide'):'')+visible.slice(listStart,end).map(i=>{
 const r=active.rows[i];
 return `<button class="item ${active.at===i?'on':''}" data-q="${i}" title="${esc(r[0])}">${batch?`<span class="check ${selected.has(i)?'sel':''}">${selected.has(i)?ic('ok'):''}</span>`:''}<span class="num">${num(i)}</span><span class="cut flex">${esc(r[0]||'未填写题干')}</span>${issues[i]?`<span class="warn">${issues[i]}</span>`:r[7]?ic('art'):''}</button>`
 }).join('')+(visible.length>end?btn('load','下一页','btn wide'):'')||'<div class="empty">没有匹配的题目</div>';
 $('#batch').innerHTML=`<div class="railFoot">${batch?btn('select','全选','quiet')+btn('deleteMany','删除 ('+selected.size+')','danger')+btn('batch','取消','smallbtn'):btn('batch','批量管理','smallbtn','batch')+(undo?.bank===active?btn('undo','撤销删除','quiet'):btn('append','追加导入','smallbtn','up')+btn('add','加题','smallbtn','plus'))}</div>`;
 if(focus)$('#list .on')?.scrollIntoView({block:'nearest'});
}
let trialOptions=null,chemTrial=null;
function showChemistry(r,show,inClass,src){
 if(chemTrial?.row!==r){
  const q=chemistry.question(r,'化学',S.rules);
  chemistry.arrange([[q]],{list:active.rows.filter((r,i)=>!issues[i])},S.rules);
  chemTrial={row:r,q,seat:{i:0,stamp:1},codes:null};
 }
 const {q,seat,codes}=chemTrial;
 const image=src?`<button class="art" data-a="zoom" aria-label="放大题图"><img alt="题图"></button>`:'';
 return `<h3 class="question">${esc(q.prompt)}</h3>${image}<div class="chemPreview">
  ${show?chemInput.feedback(q,inClass&&!revealed?codes:null,!inClass||revealed):chemInput.panel(q,seat,'prepChem',!inClass)}
  ${show&&q.note?'<div class="explain"><strong>解析</strong><p>'+typeset(q.note)+'</p></div>':''}
  </div>`;
}
function options(r){
 const [,a='',b,c,d,,k]=r;
 if(k==='判断题')return ['对','错'];if(k==='整题截图')return [...letters];if(isDigitKind(k,a))return [];
 const seq=isSequence(k,a),shuffleTiles=seq&&(trial||k==='填空题');
 if(shuffleTiles&&trialOptions?.row===r)return trialOptions.values;
 const opts=k==='填空题'&&a?fillTiles(a,[b,c,d]):[...(k==='多选题'||seq?answerParts(k,a):[a]),b,c,d].filter(Boolean);
 if(seq&&a){
  if(shuffleTiles){
   trialOptions={row:r,values:shuffledOptions(k,a,opts)};
   return trialOptions.values;
  }
  const different=opts.findIndex(v=>v!==opts[0]);
  if(different>0)[opts[0],opts[different]]=[opts[different],opts[0]];
  return opts;
 }
 if(!k&&a&&opts.length===1){for(const [j,x] of active.rows.entries()){if(!issues[j]&&!x[6]&&x[1]&&!opts.includes(x[1]))opts.push(x[1]);if(opts.length===4)break}}
 if(opts.length>1&&a)opts.unshift(...opts.splice(-1-active.at%(opts.length-1)));
 return opts
}
function body(r,show,inClass=false){
 const [q,a='',b,c,d,why,k,pic]=r,src=picSrc(r),err=issues[active.at],order=isSequence(k,a),multi=k==='多选题',digit=isDigitKind(k,a),snap=k==='整题截图',choices=options(r),tag=inClass?'button':'div';
 const fill=k==='填空题';
 const answers=multi?splitAnswer(a):[a];
 let problem='',result='',correct=false;
 if(err&&!inClass){
 let msg=({缺图:'缺少题图'+(pic?' · '+esc(pic):''),缺答案:'还没有正确答案，请补充后核对选项。',重复:'题干和配图与前面的题目相同，请核对。',缺题干:'题干还是空的。',格式:'请检查题型和选项。'})[err];
 if(err==='格式')try{prepareRows([r],false,true)}catch(e){msg=esc(e.message.replace(/^第 1 行的?/,'→ '))}
 if(err==='缺答案'){
 const set=k==='判断题'?['对','错']:k==='整题截图'?[...letters]:null;
 const form=set?`<div class="row">${set.map(x=>`<button class="btn" data-correct="${x}">${x}</button>`).join('')}</div>`:`<div class="parts"><input class="field" aria-label="补充正确答案" id="fast" placeholder="${fill?'填写汉字、数字或英文单词':k==='单词拼写'?'直接填英文单词，例如 doctor':multi||order?'多个答案用顿号隔开':digit?'输入数字':'填写正确答案'}">${btn('fast',only&&visible.length>1?'保存并继续':'保存答案','btn primary')}</div>`;
 problem=`<div class="quickfix"><div class="row"><strong>补充正确答案</strong><small>${set?'点选后自动保存':'按回车保存'}</small></div>${form}<p id="fastErr"></p></div>`;
 }else problem=err==='缺图'?`<div class="issue pic">${ic('art')}<b>${msg}</b><small>把图片拖到这里，或按 Ctrl + V 粘贴</small>${btn('image','选择图片')}</div>`:`<div class="issue row">${msg}${btn('edit',err==='缺答案'?'补答案':'去修改')}</div>`
 }
 if(!err&&k==='化学方程式')return showChemistry(r,show,inClass,src);
 if(inClass&&checked&&!revealed){
 const selected=picks.map(i=>choices[i]);
 const answer=digit?typing.trim():multi?selected:sequenceText(k,selected);
 correct=isRight({kind:k,answer:a},answer);
 result=`<em>${correct?'答对了！':order||digit?'再想想。':'再想想，正确答案是 '+typeset(a)+'。'}</em> `
 }
 return `<h3 class="question">${typeset(q||'尚未填写题目')}</h3>${src?`<button class="art" data-a="zoom" aria-label="放大题图"><img alt="${esc(pic)}" decoding="async"><span class="zoomCue">${ic('expand')}</span></button>`:''}${problem}
 ${digit?`<div class="choices"><input type="text" class="field" inputmode="decimal" ${inClass?'id="number"':''} value="${esc(inClass?typing:'')}" placeholder="填写数字" ${inClass&&!checked?'':'disabled'}>${show?'正确答案　'+typeset(a):''}</div>`:`<div class="choices ${fill||k==='单词拼写'?'spellChoices':''}">${choices.map((o,i)=>{
 const picked=inClass&&!revealed&&picks.includes(i),right=show&&(order?picked&&correct:answers.includes(o));
 return `<${tag} class="choice ${right?'right':picked?(checked?'wrong':'picked'):''}" ${inClass?'data-pick="'+i+'"':''}><b>${order&&picked?picks.indexOf(i)+1:order?'':letters[i]}</b><span>${snap?'选项 '+o:typeset(o)}</span>${right?ic('correct'):''}</${tag}>`
 }).join('')}</div>`}
 ${inClass&&!checked&&(order||multi||digit)?`<div class="row inline">${order?sequenceMarkup(k,picks,choices,answerParts(k,a).length):`<span>${digit?fill?'填满自动判分':'输入数字后提交':'选择全部正确项'}</span>`}${order?btn('undoPick','撤回')+btn('clearPick','清空'):''}${fill&&order?'<small>选满自动判分</small>':btn('answer','提交答案','btn primary')}</div>`:''}
 ${show&&(result||why||order)?`<div class="explain">${ic('bulb')}<strong>${fill&&order?'正确答案':k==='单词拼写'?'正确拼写':order?'正确顺序':'答案解析'}</strong><p>${result}${order?typeset(a)+'　':''}${typeset(why)}</p></div>`:''}`
}
function question(){
 if(trial)return showTrial();
 const r=row(),i=active.at,n=visible.indexOf(i);
 if(!r||n<0){$('#sheet').innerHTML=`<div class="empty"><h2>${!banks.length?'暂无题库':!r?'这套题库还是空的':'没有匹配的题目'}</h2>${!banks.length?btn('import','导入题库','btn primary'):!r?btn('append','导入题目','btn primary'):btn('clear','查看全部')}${btn('showList','目录','mobile btn','list')}</div>`;return}
 $('#sheet').innerHTML=`<div class="sheetBody ${r[7]||issues[i]?'':'noart'}"><div class="bar"><div class="parts"><span class="qno">第 ${num(i)} 题</span><span class="pill">${esc(r[6]||'单选题')}</span></div><div class="row">${btn('edit','编辑题目','edit','edit')}<button data-a="more" class="icon dot" title="更多操作" aria-label="更多操作">${ic('more')}</button></div></div>${body(r,reveal)}</div>
 <footer><button class="mobile btn" data-a="showList">${ic('list')} 目录</button><label class="switch"><input id="reveal" type="checkbox" ${reveal?'checked':''}>显示答案</label><div class="row"><button class="btn" data-a="prev" ${n<1?'disabled':''}>${ic('left')}上一题</button><small>${n+1} / ${visible.length}</small><button class="btn primary" data-a="next" ${n===visible.length-1?'disabled':''}>下一题${ic('right')}</button></div></footer>`;
 if($('#sheet .art img'))$('#sheet .art img').src=picSrc(r);
 $('#reveal').onchange=e=>{reveal=e.target.checked;question()}
}
function go(i){trialOptions=null;chemTrial=null;active.at=i;checked=revealed=false;picks=[];typing='';if(!trial){
 const item=$('#list [data-q="'+i+'"]');
 if(item){$('#list .on')?.classList.remove('on');item.classList.add('on');item.scrollIntoView({block:'nearest'})}else list();
 $('#desk').classList.remove('showRail')
}question()}
function clearFilters(){only=batch=false;selected.clear();$('#find').value='';listStart=0}
function openBank(b){$('#desk').classList.remove('showRail');active=b;view='desk';clearFilters();render()}
$('#find').oninput=()=>{listStart=0;list();question()};
let edits=null,commitAction=null,trialSet=[],draftPic=null,oldRow=-1;
function releaseBankScroll(){bankScrollControl?.dispose();bankScrollControl=null}
function dismiss(){releaseBankScroll();importController?.abort();if($d.open)$d.close();$d.textContent='';edits=null;draftPic=null;commitAction=null;pendingFiles=[]}
function popup(h,html,yes='',run=null,wide=false){
 releaseBankScroll();
 $('#toast').hidden=true;
 $d.className=wide?'large':'';
 $d.innerHTML=`<div class="dhead row"><h2>${esc(h)}</h2><button class="icon" data-a="close" aria-label="关闭">${ic('x')}</button></div><div class="dbody">${html}<p id="error" role="alert"></p></div>${yes?`<div class="dfoot">${btn('close','取消')}${btn('commit',esc(yes),'btn primary')}</div>`:''}`;
 commitAction=run;if(!$d.open)$d.showModal()
}
$d.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
function err(s){if(!$d.open)return say(s);$('#error').textContent=s;$('#error').scrollIntoView({block:'nearest'})}
function resetIssue(){if($('#error'))$('#error').textContent=''}
function ask(title,note,fn,label='确定'){popup(title,'<p>'+esc(note)+'</p>',label,()=>{dismiss();fn()})}
function press(){if(!commitAction||working)return;try{commitAction()}catch(e){err(e.message)}}
function changed(){dirty=true;undo=null}
function rename(fresh=false){
 popup(fresh?'新建空白题库':'修改题库名称',`<label>题库名称<input class="field" maxlength="30" id="n" placeholder="如 七年级地理 · 期中复习" value="${fresh?'':esc(active.name)}"></label>`,fresh?'创建':'保存',()=>{
 const n=clean($('#n').value);if(!n)return err('请填写名称');
 dismiss();changed();if(fresh){banks.unshift(bank(n,[]));openBank(banks[0])}else{active.name=n;render()}});
 $('#n').select()
}
function more(){
 popup('第 '+(active.at+1)+' 题',`<div class="menuopts">${btn('image',picSrc(row())?'更换题图':'添加题图','menuitem','art')}${row()[7]&&row()[6]!=='整题截图'?btn('removePic','移除配图','menuitem','x'):''}${btn('copy','复制为新题','menuitem','copy')}${btn('del','删除本题','menuitem danger','bin')}</div>`)
}
function removeRows(set){
 if(!set.size)return say('请先选择题目');
 if(active.original&&active.rows.length-set.size<2){dismiss();return say('题库至少保留两道题。')}
 const count=set.size;
 ask('删除 '+count+' 道题？','删除会同步到游戏题库，可在下一次修改前撤销。',()=>{
 undo={bank:active,rows:active.rows,at:active.at,pics:active.pics,original:active.original};
 active.rows=active.rows.filter((r,i)=>!set.has(i));active.at=clamp(active.at,0,Math.max(0,active.rows.length-1));dirty=true;
 clearFilters();render();say('已删除 '+count+' 道题，可在题目列表下方撤销。')
 },'删除')
}
function hookImage(){
 const area=$('#slot');if(!area)return;
 area.innerHTML=`${draftPic?'<img alt="题图" decoding="async">':ic('art')}<div class="flex">${draftPic?'已添加配图':edits?.[7]?'缺少 '+esc(edits[7]):'添加配图（选填）'}<small>拖入图片或按 Ctrl + V 粘贴</small></div>${btn('pickStored','图片库')}${btn('image',draftPic?'换图':'上传')}${draftPic||edits[7]?btn('dropPicture','移除','quiet'):''}`
 if(draftPic)area.querySelector('img').src=draftPic;
}
// Data URLs already reside in memory. Delay attaching them until the tile is
// near the viewport so a bank with many images doesn't decode them all at once.
const thumbnails=new WeakMap();
function stopThumbnails(container){
 thumbnails.get(container)?.disconnect();thumbnails.delete(container);
}
function loadThumbnails(container,source){
 stopThumbnails(container);
 const nodes=container.querySelectorAll('img');
 const load=img=>{img.decoding='async';img.src=source(img)};
 if(nodes.length<=6||typeof IntersectionObserver==='undefined'){nodes.forEach(load);return}
 const visible=new IntersectionObserver(entries=>{
  if(thumbnails.get(container)!==visible)return;
  for(const {target,isIntersecting} of entries)if(isIntersecting){
   visible.unobserve(target);if(target.isConnected)load(target);
  }
 },{rootMargin:'100px'});
 thumbnails.set(container,visible);
 nodes.forEach(img=>visible.observe(img));
}
$('#picker').addEventListener('close',()=>stopThumbnails($('#pickGrid')));
function chooseStored(){
 catalogueImages();
 const box=$('#picker');
 box.innerHTML=`<div class="dhead row"><h2>从图片库选择</h2><button class="icon" data-a="closePicker" aria-label="关闭">${ic('x')}</button></div><div class="dbody"><input id="pickFind" type="search" class="field" placeholder="搜索图片名或题库" aria-label="搜索可用图片"><div id="pickGrid"></div></div>`;
 function draw(){
  const key=norm($('#pickFind').value),grid=$('#pickGrid');
  grid.innerHTML=photos.map((p,j)=>!key||norm(p.name).includes(key)||p.refs.some(r=>norm(r.b.name).includes(key))?`<button data-stored="${j}"><img loading="lazy" alt="${esc(p.name)}"><small class="cut">${esc(p.name)}</small></button>`:'').join('')||'<small>没有匹配的图片。</small>';
  loadThumbnails(grid,img=>photos[+img.parentElement.dataset.stored].src)
 }
 $('#pickFind').oninput=draw;draw();box.showModal()
}
function edit(mode){
 const isEdit=mode==='edit';oldRow=isEdit?active.at:-1;
 edits=mode==='add'?Array(8).fill(''):[...row()];draftPic=picSrc(edits)||null;
 popup((isEdit?'编辑第 '+(active.at+1)+' 题':mode==='copy'?'复制为新题':'添加题目'),`<div class="row"><label>题型</label><select class="field" id="kind">${questionKinds.map((x,i)=>`<option ${(edits[6]||'单选题')===x?'selected':''}>${x}</option>`).join('')}</select></div>
 <div class="prepMath"><button type="button" class="btn" data-script="_">下标</button><button type="button" class="btn" data-script="^">上标</button><span id="scriptPreview" aria-label="排版预览"></span></div>
 <label>题目 <small>最多 2000 个字符</small><textarea class="field" rows="3" id="q0" placeholder="输入题目内容">${esc(edits[0])}</textarea></label><div id="slot"></div>
 <div id="answers"></div><label>答案解析 <small>选填，最多 3000 个字符</small><textarea class="field" rows="3" id="q5" placeholder="可以写下提示或解题思路">${esc(edits[5])}</textarea></label>`,'保存题目',applyEdit,true);
 hookImage();
 $('#kind').onchange=()=>{edits[1]=$('#q1')?.value||'';edits[2]=edits[3]=edits[4]='';answerFields()};answerFields();
 const preview=$('#scriptPreview');let target=$('#q0');
 const mathField=e=>{
  if(!e.target.matches('textarea.field,input.field')||!/^q[0-5]$/.test(e.target.id))return;
  target=e.target;preview.innerHTML=typeset(target.value);
 };
 // Limit listeners to this particular edit panel, including replacement
 // answer fields when the question type changes.
 const form=preview.closest('.prepMath').parentElement;
 form.addEventListener('focusin',mathField);form.addEventListener('input',mathField);
 for(const tool of $$('[data-script]'))tool.onclick=()=>{
  if(!target.isConnected)target=$('#q0');
  insertMath(target,tool.dataset.script);preview.innerHTML=typeset(target.value);
 };
 if(!edits[1]&&edits[0])$('#q1').focus();else $('#q0').focus();
 preview.innerHTML=typeset(target.value)
}
function answerFields(){
 const k=$('#kind').value,fill=k==='填空题',seq=isSequence(k,edits[1]||''),opts=k==='判断题'?['对','错']:k==='整题截图'?[...letters]:null;
 if(k==='化学方程式'){
  $('#answers').innerHTML=`<small>上方题目写完整方程式，如 2H2O=2H2↑+O2↑。保留系数和气体、沉淀符号。</small>
  <label>反应条件或催化剂<input id="q1" class="field" placeholder="无特殊条件可留空" value="${esc(edits[1]||'')}"></label>
  <label>单元（选填）<input id="q2" class="field" placeholder="例如 自然界的水" value="${esc(edits[2]||'')}"></label>`;return
 }
 const help=fill||seq?typeHelp[questionKinds.indexOf(k)]:k==='多选题'?'用顿号分隔，例如 1、2、3':'';
 const wrong=fill?(edits.slice(2,5).some(Boolean)?'可全部留空，自动生成干扰项':''):seq?'选填，每格一项，含正确项共不超过 16 项':k==='单选题'?'留空时，游戏会从同题库其他单选题中取答案':k==='多选题'?'至少一项，和正确项合计不超过四项':'';
 $('#answers').innerHTML=`<label>${k==='排序题'?'正确顺序':'正确答案'} ${help?'<small>'+help+'</small>':''}
 ${opts?`<select id="q1" class="field"><option value="">请选择</option>${opts.map(v=>`<option ${v===edits[1]?'selected':''}>${v}</option>`).join('')}</select>`:`<input id="q1" class="field" value="${esc(edits[1])}" placeholder="${fill?'例如 纷纷、足、20 或 apple':k==='数字填空'?'填写数字':'输入正确答案'}">`}</label>
 ${wrong?`<label>干扰项 <small>${wrong}</small></label><div class="row">${[2,3,4].map(i=>`<input aria-label="干扰项${i-1}" placeholder="干扰项 ${i-1}" class="field" id="q${i}" value="${esc(edits[i])}">`).join('')}</div>`:''}`
}
function quickFix(value){
 const r=[...row()];r[1]=clean(value);
 let next;
 try{if(!r[1])throw Error('请填写答案');next=prepareRows([r],false,true).list[0]}catch(e){$('#fastErr').textContent=e.message.replace(/^第 1 行的?/,'');return}
 const pendingOnly=only;active.rows[active.at]=next;changed();render();
 say(pendingOnly&&!only?'待处理题目已清空':'已补充答案')
}
function applyEdit(){
 const r=idxList(6).map(i=>clean($('#q'+i)?.value));
 r.push($('#kind').value,edits[7]||'');
 if(!r[0]||!r[1]&&r[6]!=='化学方程式')return err('请填写题目和正确答案');
 if((r[7]||r[6]==='整题截图')&&!draftPic)return err('请补充题图或移除配图标记');
 let checkedRow;
 try{checkedRow=prepareRows([r],false,true).list[0]}catch(e){return err(e.message.replace(/^第 1 行的?/,''))}
 if(oldRow<0&&active.rows.length>=5000)return err('单套题库最多 5000 道题');
 if(checkedRow[7]&&draftPic)active.pics.set(checkedRow[7],draftPic);
 if(oldRow<0){active.at=active.rows.push(checkedRow)-1;clearFilters()}else active.rows[oldRow]=checkedRow;
 const state=only;changed();dismiss();$('#find').value='';render();
 say(state?(only?'已保存，继续处理下一题':'待处理题目已清空'):'已更新题目')
}
async function addPic(f){
 if(!f||working)return;
 const b=active,q=row(),draft=edits;if(!q&&!edits)return;
 const submit=draft&&$('[data-a="commit"]'),label=submit?.textContent;
 working=true;
 if(submit){submit.disabled=true;submit.textContent='正在处理题图…'}else say('正在处理题图…');
 try{
 const data=await importPicture(f),key=uniqueName(b.pics,f.name,data);
 if(draft!==edits)return;
 if(edits){draftPic=data;edits[7]=key;hookImage();resetIssue()}
 else if(b===active&&q===row()&&!$d.open){
 b.pics.set(key,data);const next=q.slice();next[6]=next[6]||'';next[7]=key;b.rows[b.at]=next;changed();render();say('已更新本题图片')
 }
 }catch(e){if(draft===edits)err(e.message)}finally{
  working=false;
  if(submit){submit.disabled=false;submit.textContent=label}
 }
}
$('#picture').onchange=e=>{const f=e.target.files[0];e.target.value='';addPic(f)};
function valid(){return active.rows.map((r,i)=>i).filter(i=>!issues[i])}
function beginTrial(){
 $('#toast').hidden=true;
 trialSet=valid();if(!trialSet.length)return say('请先补全至少一道题');
 trial=true;$('#stage').hidden=false;$('#stage').focus();go(trialSet.includes(active.at)?active.at:trialSet[0])
}
function showTrial(){
 const n=trialSet.indexOf(active.at),omitted=active.rows.length-trialSet.length;
 $('#stage').innerHTML=`<div class="present"><div class="bar"><button class="btn" data-a="back">${ic('left')}返回备课</button><div class="cut">${esc(active.name)}</div><span class="pill">试讲预览</span></div><section class="paper"><div class="sheetBody"><div class="parts"><b>第 ${active.at+1} 题</b><span class="pill">${esc(row()[6]||'单选题')}</span></div>${body(row(),checked,true)}</div>
 <footer><div class="row">${btn('reveal',checked?'重新作答':'公布答案')}<small>${omitted?'已跳过 '+omitted+' 道待处理题':''}</small></div><div class="row"><button class="btn" data-a="prev" ${n<1?'disabled':''}>上一题</button><span>${n+1} / ${trialSet.length}</span>${n<trialSet.length-1?btn('next','下一题','btn primary'):btn('back','结束试讲','btn primary')}</div></footer></section></div>`;
 if($('#stage .art img'))$('#stage .art img').src=picSrc(row());
 const field=$('#stage #number');
 if(field&&!checked)field.oninput=e=>{
  typing=field.value.normalize('NFKC').replace('−','-');
  if(!e.isComposing&&row()[6]==='填空题'&&fillNumberReady(row()[1],typing.trim()))answer();
 };
}
function back(){trial=false;$('#stage').hidden=true;$('#stage').innerHTML='';clearFilters();render()}
function answer(){
 const [,a,,,,,k]=row();if(isDigitKind(k,a)?!validNumber(typing.trim()):isSequence(k,a)?picks.length!==answerParts(k,a).length:!picks.length)return say('请先完成作答');
 checked=true;showTrial()
}
// Preserve the current picture, scroll position and shuffled tile order on each tap.
function updateTrialPicks(){
 const [,a,,,,,k]=row(),seq=isSequence(k,a);
 $$('#stage [data-pick]').forEach((el,i)=>{
  const pos=picks.indexOf(i);el.classList.toggle('picked',pos>=0);
  if(seq)el.querySelector('b').textContent=pos>=0?pos+1:'';
 });
 if(seq)updateSequence($('#stage .inline output'),k,picks,options(row()),answerParts(k,a).length);
}
function pick(i){
 if(checked)return;
 const [,a,,,,,k]=row(),seq=isSequence(k,a);
 if(k==='多选题'||seq){
  const total=seq?answerParts(k,a).length:0;
  if(picks.includes(i))picks=picks.filter(j=>j!==i);
  else if(seq&&picks.length>=total)return say('已选满，请撤回或提交');
  else picks.push(i);
  if(k==='填空题'&&picks.length===total)return answer();
  return updateTrialPicks();
 }
 else{picks=[i];checked=true}
 showTrial()
}
function step(dir){
 const a=trial?trialSet:visible;const i=a[a.indexOf(active.at)+dir];if(i!=null)go(i)
}
async function sheetFile(file,progress,signal){
 if(file.size>16*1024*1024)throw Error('表格过大，请分批导入');
 if(!/\.(xlsx?|csv|tsv|txt)$/i.test(file.name))throw Error('请选择 Excel、CSV、TXT 或图片。');
 const name=file.name.replace(/\.[^.]+$/,'');
 const result=await importRows(file,signal,false,true);
 if(signal.aborted)return;
 if(!workbookFile(file.name)){loadRows(result,name);return}
 const art=result.art.size?workbookPictures(result.art,progress,signal,addPhoto):null;
 let any=false;
 for(const {index,label,rows,formats} of result.sheets){
  const kind=prepImportKind(rows,label);
  if(!kind)continue;
  if(kind==='q')applyMathRuns({rows,formats});
  if(kind==='q'&&art)await art(index,rows);
  if(signal.aborted)return;
  loadRows(rows,/^(Sheet\d+|题库|班级名单|名单)$/i.test(label)?name:label,kind);any=true;
 }
 if(!any)throw Error('没有可用的题目或姓名。');
}
// Only the active classroom's question images belong here. Group shared
// pictures by data, not by filename. Keep unused imports outside saved decks.
let photos=[],filtered=[],scope='all',galleryLimit=36,galleryChoice=null;
function catalogueImages(){
 const grouped=new Map();
 const item=(src,name)=>{
  if(!grouped.has(src))grouped.set(src,{src,name,refs:[],names:new Set()});
  const p=grouped.get(src);p.names.add(name);return p
 };
 for(const b of banks)for(let i=0;i<b.rows.length;i++){
  const r=b.rows[i],src=b.pics.get(r[7]);
  if(r[7]&&src)item(src,r[7]).refs.push({b,i})
 }
 for(const [src,name] of loose)if(!grouped.has(src))item(src,name);
 photos=Array.from(grouped.values());
}
function showImages(){
 catalogueImages();title();
 const n=photos.filter(x=>!x.refs.length).length;
 $('#stats').textContent='共 '+photos.length+' 张图片 · '+photos.reduce((t,p)=>t+p.refs.length,0)+' 道题使用';
 $('#imageTabs').innerHTML=[['all','全部图片',photos.length],['current','当前题库',photos.filter(p=>p.refs.some(r=>r.b===active)).length],['free','未配题',n]].map(([id,name,count])=>`<button data-scope="${id}" class="${scope===id?'on':''}">${name}<span class="count">${count}</span></button>`).join('');
 drawTiles()
}
function drawTiles(){
 const key=norm($('#imageFind').value);
 filtered=photos.filter(p=>(scope==='all'||(scope==='free'?!p.refs.length:p.refs.some(r=>r.b===active)))&&(!key||[...p.names].some(name=>norm(name).includes(key))||p.refs.some(({b,i})=>norm(b.name+' '+b.rows[i][0]).includes(key))));
 $('#tiles').innerHTML=filtered.slice(0,galleryLimit).map((p,j)=>{
  const {name,refs}=p,r=refs.find(x=>x.b===active)||refs[0];
  return `<article class="tile"><button class="picture" data-photo="${j}" aria-label="放大 ${esc(name)}"><img alt="${esc(name)}" decoding="async" loading="lazy"><span class="zoomCue">${ic('expand')}</span></button>
  <div class="tileTitle"><strong class="cut">${esc(name)}</strong>${refs.length?`<small>${refs.length} 题引用</small>`:'<small class="warn">未配题</small>'}</div>
  <p class="cut">${r?esc(r.b.name)+' · 第 '+(r.i+1)+' 题':'本次打开期间保留，配题后随题库保存'}</p>
  <div class="row">${r?`<button class="quiet" data-refs="${j}">查看关联题目 ${ic('right')}</button>`:`<button class="flat danger" data-trash="${j}">移除</button>`}<button class="btn" data-assign="${j}">配给题目</button></div></article>`
 }).join('')+(filtered.length>galleryLimit?btn('moreTiles','查看更多','btn wide'):'')||`<div class="empty">${ic('art')}<h2>${key?'没有匹配的图片':scope==='free'?'没有未配题的图片':'这里还没有题图'}</h2>${key?'换个关键词试试':'把图片拖到这里，或按 Ctrl + V 粘贴。'}</div>`;
 loadThumbnails($('#tiles'),img=>filtered[+img.parentElement.dataset.photo].src)
}
function zoomAt(p){
 galleryChoice=p;const box=$('#zoom'),n=filtered.indexOf(p);
 box.innerHTML=`<div class="zoomTitle"><strong class="cut">${esc(p.name)}</strong><button class="icon" data-a="unzoom" aria-label="关闭">${ic('x')}</button></div><img alt="放大题图"><div class="row zoomFoot">${n>=0&&filtered.length>1?`<button class="icon" data-a="prevImage" aria-label="上一张">${ic('left')}</button><small>${n+1} / ${filtered.length}</small><button class="icon" data-a="nextImage" aria-label="下一张">${ic('right')}</button>`:''}<span class="flex"></span>${n<0?'':(p.refs.length?`<button class="flat" data-refs="${n}">关联 ${p.refs.length} 题</button>`:'')+`<button class="btn primary" data-assign="${n}">配给题目</button>`}</div>`;
 $('#zoom img').src=p.src;if(!box.open)box.showModal()
}
function moveImage(step){
 if(view!=='gallery'||!filtered.length)return;
 zoomAt(filtered[(filtered.indexOf(galleryChoice)+step+filtered.length)%filtered.length])
}
function references(p){
 galleryChoice=p;$('#zoom').close();
 popup('关联题目',`<div class="refIntro"><img alt="所选图片"><strong class="cut">${esc(p.name)}</strong></div><div class="bankList">${p.refs.map(({b,i},j)=>`<button class="bankRow" data-jump="${j}"><span class="flex cut"><small>${esc(b.name)} · 第 ${i+1} 题</small><br>${esc(b.rows[i][0])}</span>${ic('right')}</button>`).join('')}</div>`,'',null,true);
 $('.refIntro img').src=p.src
}
function assignPhoto(p){
 $('#zoom').close();galleryChoice=p;
 if(!banks.length)return say('请先在备课室添加题目，再配图。');
 popup('配给题目',`<div class="refIntro"><img alt="所选图片"><strong class="cut">${esc(p.name)}</strong></div>
 <label>选择题库<select id="imgBank" class="field">${banks.map((b,j)=>`<option value="${j}" ${active===b?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label>
 <input class="field" type="search" id="targetFind" placeholder="输入题号或关键词" aria-label="查找目标题目"><div id="targets" class="bankList"></div>`,'',null,true);
 $('.refIntro img').src=p.src;
 function choices(){
  const b=banks[+$('#imgBank').value],q=norm($('#targetFind').value);
  const matches=b.rows.map((r,i)=>i).filter(i=>!q||String(i+1)===q||norm(b.rows[i][0]).includes(q));
  $('#targets').innerHTML=matches.slice(0,80).map(i=>`<button class="bankRow" data-target="${i}"><small>第 ${i+1} 题</small><span class="flex cut">${esc(b.rows[i][0])}</span><small>${b.pics.get(b.rows[i][7])?'替换':'配图'}</small></button>`).join('')+(matches.length>80?'<small>输入题号可查找更多题目</small>':'')||'<small>没有匹配题目，请先在备课室添加题目。</small>'
 }
 $('#imgBank').onchange=$('#targetFind').oninput=choices;choices()
}
function applyPhoto(i){
 const b=banks[+$('#imgBank').value],p=galleryChoice,r=b.rows[i];
 const attach=()=>{
  dismiss();const key=uniqueName(b.pics,p.name,p.src);
  b.pics.set(key,p.src);const next=r.slice();next[6]=next[6]||'';next[7]=key;b.rows[i]=next;
  loose.delete(p.src);active=b;active.at=i;changed();clearFilters();scope='all';render();
  if(!b.problem&&!libraryNotice())say('已配给「'+b.name+'」第 '+(i+1)+' 题')
 };
 if(b.pics.get(r[7])&&b.pics.get(r[7])!==p.src)ask('替换第 '+(i+1)+' 题的配图？','只更新这道题，其他题目的配图保持不变。',attach,'替换');
 else attach()
}
function uniqueName(map,name,src){
 for(const [k,v] of map)if(v===src)return k;
 if(!imageName(name))name=picturedName(src);
 if(!map.has(name))return name;
 return uid()+'-'+name.slice(-80)
}
function keepLoose(name,src){
 if(loose.has(src))return;
 let bytes=src.length;for(const key of loose.keys())bytes+=key.length;
 if(bytes>48*1024*1024)throw Error('未配题图片太多，请先配题或移除不用的图片。');
 loose.set(src,name)
}
async function addImages(files){
 if(working||!files.length)return;
 working=true;let count=0,problem='';
 try{
  catalogueImages();const existing=new Set(photos.map(p=>p.src));
  let processed=0;
  for(const file of files){
   try{
    $('#stats').textContent=`正在处理题图 ${++processed} / ${files.length}`;
    const src=await importPicture(file);
    if(existing.has(src))continue;
    keepLoose(file.name,src);existing.add(src);count++
   }catch(e){problem=e.message}
  }
 }finally{working=false;scope='all';$('#imageFind').value='';showImages();$('#tiles').scrollTop=$('#tiles').scrollHeight}
 say(problem||(!count?'这些图片已在图片管理中。':'已添加 '+count+' 张，配题后随题库保存。'))
}
$('#photos').onchange=e=>{addImages([...e.target.files]);e.target.value=''};
$('#imageFind').oninput=()=>{galleryLimit=36;drawTiles()};

// Aggregate only when the teacher opens review. Match the original question
// AND answer. Never silently use a different answer from an edited bank.
let reviewScope='all',reviewLimit=60,misses=[],matches=[];
const reviewKey=(q,a,pic,k)=>JSON.stringify([q,a,pic||'',k||'']);
function showReview(){
 title();
 const reports=S.history.slice(0,30);
 const subset=reviewScope==='last'?reports.slice(0,1):reviewScope==='bank'?reports.filter(r=>r.deckId===active.id):reports;
 $('#reviewTabs').innerHTML=[['all','全部战报'],['last','最近一场'],['bank','当前题库']].map(([id,text])=>
  `<button data-period="${id}" class="${reviewScope===id?'on':''}">${text}</button>`).join('');
 const groups=new Map(),byId=new Map(banks.map(b=>[b.id,b])),lookup=new Map();
 let errors=0,attempts=0;
 for(const report of subset){
  for(const [i,side] of report.sides.entries()){
   if(i&&report.mode==='solo')continue;
   for(const q of side.log){
    if(q.missed)continue;
    const group=report.mode==='flags',amount=group?q.groupCount-q.groupHits:1;
    attempts+=group?q.groupCount:1;if(q.right)continue;
    errors+=amount;
    const k=reviewKey(q.chem?.formula||q.prompt,q.chem?.condition||q.answer,q.pic,q.kind);
    const stamp=q.pic&&report.pictureStamps?report.pictureStamps[q.pic]||'unknown':'';
    const id=JSON.stringify([report.deckId,k,stamp]);
    if(!groups.has(id)){
     const b=byId.get(report.deckId);
     if(b&&!lookup.has(b))lookup.set(b,new Map(b.rows.map((r,i)=>[reviewKey(r[0],r[1],r[7],r[6]),i])));
     const at=lookup.get(b)?.get(k)??-1;
     const unavailable=at>=0&&q.pic&&!reportPicture(q,report,b.pics);
     groups.set(id,{bank:b,at:unavailable?-1:at,report,q,count:0,choices:new Map()})
    }
    const item=groups.get(id),chosen=q.chosen||'未作答';
    item.count+=amount;if(!group)item.choices.set(chosen,(item.choices.get(chosen)||0)+1)
   }
  }
 }
 misses=[...groups.values()].sort((a,b)=>b.count-a.count);
 $('#reviewSummary').innerHTML=[['对战场次',subset.length],['答题次数',attempts],['答错次数',errors],['错题数',misses.length]].map(([label,n])=>
  `<div><span>${label}</span><strong>${n}</strong></div>`).join('');
 filterMisses()
}
prepSession.refreshReview=()=>{if(view==='review')showReview()};
function filterMisses(){
 const key=norm($('#reviewFind').value);
 matches=misses.filter(({q,bank})=>!key||norm([q.prompt,q.answer,bank?.name].join(' ')).includes(key));
 reviewLimit=60;$('#misses').scrollTop=0;drawMisses()
}
function drawMisses(){
 $('#repeatMisses').disabled=matches.filter(m=>m.at>=0).length<2;
 $('#repeatMisses').title=$('#repeatMisses').disabled?'至少需要两道仍在题库中的错题':'用筛选出的错题新建一份题库';
 $('#misses').innerHTML=matches.slice(0,reviewLimit).map(({bank,at,q,count,choices},i)=>{
  const frequent=[...choices].sort((a,b)=>b[1]-a[1])[0]?.[0];
  return `<article class="miss">
   <b>${num(i)}</b>
   <div><small>${esc(bank?.name||'原题库已移除')} · ${esc(q.kind||'单选题')}${q.pic?' · 含图':''}</small>
   <h3>${typeset(q.prompt)}</h3>
   <p>正确答案 <strong>${typeset(q.answer)}</strong>${frequent?'　常见错答 <em>'+typeset(frequent)+'</em>':'　仅记录小组对错'}</p></div>
   <span>答错 ${count} 次</span>
   ${at>=0?`<button class="btn" data-locate="${i}">查看原题 ${ic('right')}</button>`:'<small>原题已变更</small>'}</article>`
 }).join('')+(matches.length>reviewLimit?btn('moreMisses','查看更多','btn wide'):'')||
  `<div class="empty">${ic('review')}<h2>${misses.length?'没有匹配的错题':'这里还没有错题'}</h2>${misses.length?'换个关键词试试':'完成对战后，学生答错的题目会按错误次数排在这里。'}</div>`
}
$('#reviewFind').oninput=filterMisses;
function repeatMisses(){
 const b=bank('错题复习 · '+new Date().toLocaleDateString('zh-CN'),[]),seen=new Set();
 for(const {bank:source,at,q,report} of matches){
  if(at<0||b.rows.length>=5000)continue;
  const r=source.rows[at].slice(),src=r[7]&&reportPicture(q,report,source.pics);
  if(r[7]&&!src||!clean(r[1]))continue;
  if(src){r[7]=uniqueName(b.pics,r[7],src);b.pics.set(r[7],src)}
  const key=prepQuestionKey(r);
  if(seen.has(key))continue;
  seen.add(key);b.rows.push(r)
 }
 if(b.rows.length<2)return say('去重后不足两道有效原题，暂时无法生成题库');
 const skip=matches.length-b.rows.length;
 ask('生成复习题库？',`将 ${b.rows.length} 道错题和配图复制到新题库，并设为游戏当前题库。原题库仍会保留。${skip?'已跳过 '+skip+' 道重复、变更或超限的题目。':''}`,
  ()=>{banks.unshift(b);changed();openBank(b)},'生成并使用')
}


let mergedRows=new Map(),intent='',pending=[],pendingFiles=[],autoName='',importController=null,importBytes=0;
function openImport(mode){
 intent=mode;pendingFiles=[];const extra=mode==='append';
 popup(extra?'追加到当前题库':'导入题库',`<button data-a="browse" class="zone" id="zone">${ic('up')}<b>${'拖入文件，或点这里选择'}</b><small>${'可多选 Excel、CSV、TXT 和题图，或打开已导出的 HTML 课件'}</small></button>
 <div class="row"><span class="muted">可以从 Excel 整段粘贴</span>${btn('sequenceSample','填入拼写和排序示例','quiet')}${btn('chemTemplate','化学方程式模板','quiet','down')}${btn('fillTemplate','三列填空模板','quiet','down')}${btn('template','下载模板','quiet','down')}</div>
 <small>化学题用「化学方程式、反应条件」两列，可追加单元和解析。填空题可直接导入「题目、正确答案、题型」三列，保留表头，答案无需拆字。${sequenceTip}</small>
 <textarea rows="4" class="field" id="raw" placeholder="每行一道题，用制表符或英文逗号分隔&#10;题目,正确答案,题型&#10;fēn fēn,纷纷,填空题&#10;12＋8,20,填空题"></textarea>
 ${extra?'<small>将追加到「'+esc(active.name)+'」，保留原有题目。</small>':`<input id="customName" aria-label="名称" class="field" placeholder="${'题库名'}（默认使用文件名）" maxlength="${30}">`}
 <small>XLSX 的 H 列可直接插入图片，也可以填文件名后一起选图。只导入图片时每张图生成一道截图题。单独存图请到「图片管理」。</small>`,'导入并检查',accept,true);
 $('#files').accept='.xlsx,.xls,.csv,.tsv,.txt,.png,.webp,.jpg,.jpeg,.html,.htm'
}
function fileSelection(list){
 pendingFiles=list;resetIssue();$('#zone b').textContent=list.length?'已选择 '+list.length+' 个文件':'点击选择文件';$('#zone small').textContent=list.slice(0,3).map(f=>f.name).join(' · ')+(list.length>3?' 等':'')
}
$('#files').onchange=e=>{fileSelection([...e.target.files]);e.target.value=''};
function issue(s){if(warnings.length<4)warnings.push(s);else if(warnings.length===4)warnings.push('另有提示，请检查导入结果。')}
function addPhoto(name,src){
 if(images.get(name)===src)return name;
 if(images.has(name))name=picturedName(src,'图');
 if((importBytes+=src.length)>48*1024*1024)throw Error('图片总量过大，请分批处理');
 images.set(name,src);return name
}
function loadRows(rows,name,kind=prepImportKind(rows),detectHeader=true){
 if(!kind)return;
 if(!autoName)autoName=name;
 if(kind==='c')throw Error('这份表格像是班级名单，请从顶部的「班级管理」导入。');
 const old=intent==='append'?active.rows.length:0;
 const existing=old?active.rows.map((r,i)=>mergedRows.get(i)||r).concat(pending):pending;
 const review={name,issues:[],existing};
 const {list,skipped}=prepareRows(rows,detectHeader,true,review);
 for(const [i,r] of review.replacements||[]){
  if(i<old)mergedRows.set(i,r);else pending[i-old]=r;
 }
 for(const r of list)checkedRows.add(r);
 if(review.issues.length)rejectBatches.push(review);
 if(skipped)issue('已合并 '+skipped+' 道重复题');
 pending.push(...list);
}
async function accept(){
 if(working)return;
 const text=$('#raw').value,raw=text.trim()?text:'',name=clean($('#customName')?.value),files=[...pendingFiles],append=intent==='append';
 if(!raw&&!files.length)return err('请选择文件或粘贴内容');
 resetIssue();mergedRows=new Map();pending=[];warnings=[];autoName='';images=new Map();working=true;rejectBatches=[];importBytes=0;
 importController=new AbortController();const {signal}=importController;
 const submit=$('[data-a="commit"]'),old=submit.textContent;submit.disabled=true;submit.textContent='整理中…';
 const stamp=$('#raw');
 try{
 const pics=[],tables=[];
 for(const file of files)(pictureFile(file)?pics:tables).push(file);
 for(const f of tables){
 if(/\.html?$/i.test(f.name)){
  if(files.length!==1||raw)throw Error('请单独选择一份未加密的星穹对决课件。');
  const pack=await lessonData(f),deck=pack?.deck||pack?.library?.decks?.find(d=>d.id===pack.library.current)||pack?.library?.unitChanges?.[pack.library.current];
  if(!deck||!Array.isArray(deck.list)||pack.gate||pack.startup)throw Error('请选择备课室保存的单题库课件。');
  if(signal.aborted)return;
  const verified=attachImages({list:prepareRows(deck.list,false).list},deck.images);
  await checkLessonPictures([verified],[],()=>!signal.aborted);
  if(signal.aborted)return;
  images=new Map(Object.entries(verified.images||{}));autoName=clean(deck.name)||'随堂练习';
  if(append)loadRows(verified.list,autoName,'q',false);else pending=verified.list;
  if(pack.roster)issue('仅导入题目，未读取姓名。')
 }else await sheetFile(f,submit,signal);
 if(signal.aborted)return;
 }
 if(raw)loadRows(parseText(raw),'随堂练习');
 if(stamp!==$('#raw'))return;
 const photoMode=!tables.length&&!raw&&!append;let used=0,unlinked=0;
 if(!photoMode)checkPictureNames(pics,images);
 const fixed=new Map(),byName=new Map(),extras=new Map();
 if(!photoMode&&pics.length){
  function addMatch(r,i){
   if(!r[7])return;
   const key=norm(r[7]);
   if(!byName.has(key))byName.set(key,{rows:[],missing:[]});
   const entry=byName.get(key);
   if(i===undefined)entry.rows.push(r);
   else if(!picSrc(r))entry.missing.push(i);
  }
  for(const r of pending)addMatch(r);
  if(append)active.rows.forEach(addMatch);
 }
 let converted=0;
 for(const f of pics){
 if(stamp!==$('#raw'))return;
 submit.textContent=`正在处理题图 ${++converted} / ${pics.length}`;
 const img=await importPicture(f);
 if(signal.aborted)return;
 const key=addPhoto(imageName(clean(f.name))?clean(f.name):picturedName(img),img);
 if(photoMode)pending.push(['看图作答（第 '+(pending.length+1)+' 题）','','','','','','整题截图',key]);
 else{
 const match=byName.get(norm(f.name));
 if(!match||!match.rows.length&&!match.missing.length){if(!loose.has(img))extras.set(img,f.name);unlinked++}
 else{
  for(const i of match.missing)fixed.set(i,key);
  for(const r of match.rows)r[7]=key;
 }
 }
 }
 if(stamp!==$('#raw'))return;
 if(pending.length+(append?active.rows.length:0)>5000)throw Error('一套题库最多 5000 道题。');
 // Publish unmatched pictures only after the entire selection succeeded.
 if(extras.size){
  let bytes=0;
  for(const src of loose.keys())bytes+=src.length;
  for(const src of extras.keys())bytes+=src.length;
  if(bytes>48*1024*1024)throw Error('未配题图片太多，请先配题或移除不用的图片。');
  for(const [src,name] of extras)loose.set(src,name);
 }
 if(!pending.length&&!fixed.size&&!mergedRows.size){
  if(unlinked){dismiss();action('gallery');return say('未找到同名题目，请选择图片配给题目。')}
  throw Error(rejectBatches[0]?.issues[0].message||'没有找到题目，请检查表格。')
 }
 if(unlinked)issue(unlinked+' 张图已放入图片管理。');
 const b=append?active:bank((name||autoName||'截图题库').slice(0,30),[]);
 const looseByName=new Map();
 for(const [src,name] of loose){const key=norm(name);looseByName.set(key,looseByName.has(key)?null:src)}
 let first=b.rows.length;
 for(const [i,r] of mergedRows){b.rows[i]=r;first=Math.min(first,i)}
 for(const [i,key] of fixed){b.rows[i]=b.rows[i].slice();b.rows[i][7]=key;first=Math.min(first,i)}
 for(const r of [...pending,...Array.from(fixed.keys()).map(i=>b.rows[i])]){
 let key=r[7];if(!key)continue;
 if(!images.has(key)){
  const available=looseByName.get(norm(key));
  if(available&&!b.pics.has(key))images.set(key,available);
 }
 if(!images.has(key))continue;
 const src=images.get(key);if(b.pics.has(key)&&b.pics.get(key)!==src){let existing=[...b.pics.keys()].find(k=>b.pics.get(k)===src);r[7]=key=existing||picturedName(src,'配图-')}
 b.pics.set(key,src);used++
 }
 b.rows.push(...pending);b.at=first;if(!append)banks.unshift(b);
 dismiss();b.notice=true;changed();openBank(b);
 const missing=issues.filter(Boolean).length,excluded=rejectBatches.reduce((n,r)=>n+r.issues.length,0);
 say('导入 '+pending.length+' 题'+(used?'，已配图 '+used+' 题':'')+' · '+(missing?missing+' 道待处理':excluded?'':'格式检查通过')+
  (excluded?excluded+' 行未导入，可在底部下载检查':'')+(warnings.length?'　'+warnings.join(' '):''),3900)
 }catch(e){if(!signal.aborted){err(e.message);if($('#error'))rejectLinks($('#error'))}}
 finally{importController=null;pending=[];images.clear();mergedRows.clear();working=false;submit.disabled=false;submit.textContent=old}
}
function template(){act.mixedTemplate()}
function placeFiles(files){
 if(!files.length||working||trial||$('#zoom').open)return;
 if(!$d.open&&view==='gallery'&&files.every(pictureFile))return addImages(files);
 if($d.open&&$('#raw'))return fileSelection(files);
 if(files.length===1&&pictureFile(files[0])&&(edits||!$d.open&&view==='desk'&&row()))return addPic(files[0]);
 if($d.open)return;
 openImport(view==='desk'&&files.every(pictureFile)?'append':'import');fileSelection(files)
}
let dragTimeout;
root.addEventListener('dragover',e=>{
 if(![...e.dataTransfer.types].includes('Files'))return;e.preventDefault();
 if(!$d.open&&!trial){$('#drag').hidden=false;$('#drag').textContent=view==='desk'&&e.dataTransfer.items.length===1&&e.dataTransfer.items[0]?.type.startsWith('image/')?'松开鼠标，为当前题配图':'松开鼠标，导入文件';clearTimeout(dragTimeout);dragTimeout=setTimeout(()=>$('#drag').hidden=true,300)}
});
root.addEventListener('drop',e=>{e.preventDefault();$('#drag').hidden=true;placeFiles([...e.dataTransfer.files])});
root.addEventListener('paste',e=>{
 if(trial||$('#zoom').open)return;
 const files=[...e.clipboardData.files],text=e.clipboardData.getData('text/plain');
 if(files.length&&(!text||!text.includes('\t'))){e.preventDefault();placeFiles(files);return}
 if($d.open||e.target.matches('input,textarea')||!text.trim())return;
 e.preventDefault();openImport('import');$('#raw').value=text
});
function details(i){if(batch){selected.has(i)?selected.delete(i):selected.add(i);list(false)}else go(i)}
function filter(onlyIssues){if(onlyIssues&&!issues.some(Boolean))return say('这套题暂无待处理项');clearFilters();only=onlyIssues;list();question()}
function action(a){
 $('#toast').hidden=true;
 switch(a){
 case 'game':return returnGame();
 case 'review':view='review';reviewScope='all';$('#reviewFind').value='';return showReview();
 case 'repeatMisses':return repeatMisses();
 case 'moreMisses':reviewLimit+=60;return drawMisses();
 case 'pickStored':chooseStored();break;
 case 'closePicker':$('#picker').close();break;
 case 'gallery':view='gallery';scope='all';$('#imageFind').value='';galleryLimit=36;showImages();break;
 case 'uploadImages':$('#photos').click();break;
 case 'nextImage':case 'prevImage':moveImage(a==='nextImage'?1:-1);break;
 case 'moreTiles':galleryLimit+=36;drawTiles();break;
 case 'people':return act.classroomList('prep');
 case 'manager':dismiss();return act.library();
 case 'history':return act.history();
 case 'banks':return manager();
 case 'removeBanks':return removeBanks();
 case 'undoBanks':return undoBanks();
 case 'desk':view=a;$('#desk').classList.remove('showRail');render();break;
 case 'add':if(batch){batch=false;selected.clear();list(false)}dismiss();edit('add');break;
 case 'fast':quickFix($('#fast').value);break;
 case 'new':case 'rename':rename(a==='new');break;
 case 'close':dismiss();break;
 case 'commit':press();break;
 case 'import':case 'append':openImport(a);break;
 case 'browse':$('#files').click();break;
 case 'sequenceSample':{
  const raw=$('#raw');if(raw.value.trim()||pendingFiles.length)return err('请先清空输入框和已选文件，再填入示例');
  raw.value=asText(sequenceExamples);resetIssue();if($('#customName')&&!$('#customName').value)$('#customName').value='拼写与排序练习';break
 }
 case 'template':template();break;
 case 'fillTemplate':act.fillTemplate();break;
 case 'chemTemplate':act.chemTemplate();break;
 case 'edit':case 'copy':dismiss();edit(a);break;
 case 'more':more();break;
 case 'load':case 'earlier':{
  listStart+=a==='load'?pageSize:-pageSize;list(false);
  $('#list').scrollTop=a==='load'?0:$('#list').scrollHeight;break
 }
 case 'all':case 'clear':case 'only':case 'resolve':dismiss();filter(a==='only'||a==='resolve');if(a==='resolve')$('#desk').classList.add('showRail');break;
 case 'prev':case 'next':step(a==='prev'?-1:1);break;
 case 'try':beginTrial();break;
 case 'undoPick':picks.pop();updateTrialPicks();break;
 case 'clearPick':picks=[];updateTrialPicks();break;
 case 'answer':answer();break;
 case 'back':back();break;
 case 'reveal':if(checked){go(active.at)}else{checked=revealed=true;showTrial()}break;
 case 'save':exportPrep();break;
 case 'dropPicture':draftPic=null;edits[7]='';hookImage();break;
 case 'removePic':{
  const r=row(),src=picSrc(r);
  try{if(src)keepLoose(r[7],src)}catch(e){err(e.message);break}
  dismiss();active.rows[active.at]=r.slice();row()[7]='';changed();render();break
 }
 case 'image':if(!edits)dismiss();$('#picture').click();break;
 case 'zoom':zoomAt({name:row()[7],src:picSrc(row())});break;
 case 'unzoom':$('#zoom').close();break;
 case 'batch':batch=!batch;selected.clear();list(false);break;
 case 'select':if(visible.every(i=>selected.has(i)))selected.clear();else visible.forEach(i=>selected.add(i));list(false);break;
 case 'deleteMany':removeRows(new Set(selected));break;
 case 'del':dismiss();removeRows(new Set([active.at]));break;
 case 'undo':if(undo?.bank===active){
  const restored=undo;
  active.at=restored.at;active.rows=restored.rows;active.pics=restored.pics;
  changed();clearFilters();render(restored.original)
 }break;
 case 'showList':$('#desk').classList.toggle('showRail');break
 }
}
root.addEventListener('click',e=>{
 const t=e.target.closest('button,[data-a]');if(!t||t.disabled)return;
 if(working){if(t.dataset.a==='close'&&$d.open)dismiss();return}
 const d=t.dataset;
 if(d.chem!=null&&trial&&!checked&&chemTrial){
  const value=chemInput.pick(chemTrial.q,chemTrial.seat,d.chem,$('#stage'));
  if(value){chemTrial.codes=chemistry.errors(chemTrial.q,value);checked=true;showTrial()}
  return;
 }
 if(d.correct!=null)return quickFix(d.correct);if(d.a)return action(d.a);
 if(d.period!=null){reviewScope=d.period;return showReview()}
 if(d.locate!=null){const m=matches[+d.locate];if(m?.at>=0){m.bank.at=m.at;openBank(m.bank)}return}
 if(d.bank!=null){dismiss();return chooseBank(banks[+d.bank])}
 if(d.scope!=null){scope=d.scope;galleryLimit=36;showImages();return}
 if(d.stored!=null){
  const p=photos[+d.stored];draftPic=p.src;edits[7]=uniqueName(active.pics,p.name,p.src);$('#picker').close();hookImage();resetIssue();return
 }
 if(d.photo!=null)return zoomAt(filtered[+d.photo]);
 if(d.refs!=null)return references(filtered[+d.refs]);
 if(d.assign!=null)return assignPhoto(filtered[+d.assign]);
 if(d.target!=null)return applyPhoto(+d.target);
 if(d.trash!=null){
  const p=filtered[+d.trash];return ask('移除未配题图片？',p.name,()=>{loose.delete(p.src);showImages()},'移除')
 }
 if(d.jump!=null){
  const {b,i}=galleryChoice.refs[+d.jump];dismiss();b.at=i;return chooseBank(b)
 }
 if(d.q!=null)return details(+d.q);
 if(d.pick!=null)return pick(+d.pick);
});
root.addEventListener('keydown',e=>{
 if($('#zoom').open){if(e.key==='ArrowLeft'||e.key==='ArrowRight')moveImage(e.key==='ArrowLeft'?-1:1);return}
 if($d.open||e.ctrlKey||e.altKey||working)return;
 if(e.key==='Escape'){if(trial)back();else{$('#desk').classList.remove('showRail');if(view!=='desk')action('desk')}return}
 if(e.target.matches('input,textarea,select')){if(e.target.id==='number'&&e.key==='Enter')answer();if(e.target.id==='fast'&&e.key==='Enter'&&!e.isComposing)quickFix(e.target.value);return}
 if(view==='desk'&&['ArrowLeft','ArrowRight'].includes(e.key))step(e.key==='ArrowLeft'?-1:1)
});
render();
}
