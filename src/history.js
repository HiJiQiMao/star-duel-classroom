act.history=()=>{
 panel(icon('trophy')+'课堂战报',`${S.history.length?'<p class="note">本机保留最近 30 场记录，点击一场比赛查看答题细节。</p>':''}<div class="records">${S.history.map((r,i)=>`<button data-do="past" data-v="${i}" class="record"><div>${r.objective?.rotation?esc(r.objective.rotation.label)+' · '+r.sides.length+' 人轮换':['randomOne','boss','bomb','flags'].includes(r.mode)?esc(r.sides[0].name):r.mode==='silk'?esc((r.classLabel?r.classLabel+' · ':'')+r.sides.map(s=>s.name).join('、')):usesSeats(r.mode)?r.sides.length+(r.objective?.batches?' 人分批 · ':' 人同屏 · ')+esc(r.name):esc(r.sides[0].name)+' · '+esc(r.sides[1].name)}<small>${modeInfo(r.mode).name} · ${fmtDate(r.date)}　${esc(r.name)} · ${r.seconds} 秒</small></div><div><b>${esc(resultTitle(r))}</b><small>${resultDetail(r)}</small></div>${icon('right')}</button>`).join('')||`<div class="empty">${icon('trophy')}<h3>还没有对局记录</h3><p>完成一局后，可在这里查看成绩、回顾答题和重练错题。</p><small>本机保留最近 30 场战报</small></div>`}</div>`,(S.history.length?btn('clearReports','清空记录','subtle'):'')+'<i class="fill"></i>'+btn('close','返回','primary'));
};
act.clearReports=()=>confirmBox('清空战报','<p>删除本机的全部比赛记录？已导出的文件仍然保留。</p>','清空',()=>{
 const before=S.history;S.history=[];
 if(!save(true)){
  S.history=before;act.history();return say('清空未完成，原战报已保留。请检查本机存储后再试。',5500);
 }
 lastReport=null;prepSession.refreshReview?.();act.history();
},act.history,'bad');
act.past=v=>{lastReport=S.history[+v];review(false)};