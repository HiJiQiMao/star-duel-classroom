// Project anonymised questions. Repeated errors on the same answer share one teaching card.
function teachingList(r){
 const index=reportIndex(r);
 if(index.lessons)return index.lessons;
 const groups=new Map();
 for(const {i,n} of index.wrong){
  const q=r.sides[i].log[n],key=JSON.stringify([q.prompt,q.answer,q.pic,q.kind]);
  let row=groups.get(key);
  if(!row){
   const answers=q.kind==='多选题'?splitAnswer(q.answer):[q.answer];
   row={...(q.chem?{chem:q.chem}:{}),pic:q.pic,kind:q.kind,prompt:q.prompt,answer:q.answer,tag:q.tag,note:q.note||'',choices:new Set(),count:0,
     options:isSequence(q.kind,q.answer)?spareTiles(q.kind,q.answer,q.options||[]):(q.options||[]).filter(a=>!answers.includes(a)).slice(0,3)};
   groups.set(key,row);
  }
  row.count+=r.mode==='flags'?q.groupCount-q.groupHits:1;
  if(r.mode!=='flags'&&q.chosen)row.choices.add(q.chosen);
 }
 return index.lessons=Array.from(groups.values()).sort((a,b)=>b.count-a.count);
}
function lectureButton(r){return reportIndex(r).studentErrors?btn('lecture',icon('book')+'错题讲评','lectureBtn'):''}
function openLecture(r,back){
 const rows=teachingList(r);if(!rows.length)return;
 let n=0,shown=false;
 function present(){
  const row=rows[n],wrong=Array.from(row.choices).map(typeset).join('、');
  panel(icon('book')+'错题讲评',`<div class="lessonBoard">
   <div class="lessonMeta"><span>${esc(row.tag||'课堂复习')}</span>第 ${n+1} / ${rows.length} 题<b>${r.mode==='flags'?'小组答错':'答错或跳过'} ${row.count} 次</b></div>
   <div class="lessonQuestion">${typeset(row.prompt)}${reportArt(row,r)}</div>
   <div class="lessonAnswer">${shown?`<small>正确答案</small><b>${typeset(row.answer)}</b>${row.note?'<p>'+typeset(row.note)+'</p>':''}${wrong?'<p class="lessonErrors">易错回答　'+wrong+'</p>':''}`:btn('reveal',icon('spark')+'揭晓答案','primary')}</div>
  </div>`,btn('saveMistakes',icon('download')+'导出错题','subtle')+'<i class="fill"></i>'+btn('lectureStep','上一题','',-1,n?'':'disabled')+(shown?btn('reveal','隐藏答案'):'')+(n+1<rows.length?btn('lectureStep','下一题','primary',1):btn('close','结束讲评','primary')),{size:'lessonWindow',close:back});
 }
 act.reveal=()=>{shown=!shown;present()};
 act.lectureStep=d=>{
  const next=n+Number(d);if(next<0||next>=rows.length)return;
  n=next;shown=false;present();
 };
 act.saveMistakes=()=>{
  const bank=r.deckId&&deckById(r.deckId);
  const pictures=Object.create(null);
  for(const row of rows){
   if(!row.pic||Object.hasOwn(pictures,row.pic))continue;
   const src=reportPicture(row,r,bank?.images);
   if(!src)return say('错题原图已变更或暂时无法读取，请恢复原图后再导出。',6000);
   pictures[row.pic]=src;
  }
  const data=[mixedColumns,...rows.map(({prompt,answer,options,note,kind,pic,chem})=>{
   if(chem)return chemistry.original({chem,note,pic});
   let wrong=kind==='多选题'?options.filter(x=>!splitAnswer(answer).includes(x)):kind&&!isSequence(kind,answer)?[]:options;
   if(kind==='填空题'){
    const src=bank?.list.find(item=>item[0]===prompt&&item[1]===answer&&(item[6]||'')===kind&&(item[7]||'')===(pic||''));
    wrong=src?src.slice(2,5).filter(Boolean):[];
   }
   return [prompt,answer,wrong[0]||'',wrong[1]||'',wrong[2]||'',note,kind||'',pic||''];
  })];
  return saveQuestionTable('星穹对决-课堂错题',data,pictures);
 };
 present();
}
document.addEventListener('keydown',e=>{
 if(!modal.open||!modal.classList.contains('lessonWindow')||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
 const key=e.code;
 if(!['ArrowLeft','ArrowRight','Space'].includes(key))return;
 e.preventDefault();if(e.repeat)return;
 if(key==='Space')act.reveal();
 else if(modal.querySelector(`[data-do="lectureStep"][data-v="${key==='ArrowLeft'?-1:1}"]:enabled`))act.lectureStep(key==='ArrowLeft'?-1:1);
});
