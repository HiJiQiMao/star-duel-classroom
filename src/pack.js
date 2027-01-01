act.packQuick=()=>{viewed=deck();packDialog(dismiss)};
act.packDeck=()=>packDialog(library);
function courseText(data){
 return JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
}
function lessonCast(assigned,withTeams,heroes){
 const present=new Set([...starters,...heroes].map(h=>h.id));
 const teams=S.teams.map((t,i)=>({...(withTeams?t:defaults(i)),hero:t.hero}));
 teams.forEach((t,i)=>{if(!present.has(t.hero))t.hero=starters.find(s=>s.id!==teams[1-i].hero).id});
 return {teams,heroes,partyHeroes:assigned.map((id,i)=>present.has(id)?id:seatDefaults[i])};
}
function selectedHeroes(assigned){
 return gallery.filter(h=>assigned.includes(h.id)||S.teams.some(t=>t.hero===h.id));
}
// Never merge in the original lesson. Deleted students, photos and older decks must stay out.
function protectedLesson(withNames,withTeams=false,withHeroes=false){
 const assigned=party.map(p=>p.hero);
 return courseText({id:uid(),startMode:bundle?.startMode,...rewardFields(S),rules:S.rules,silkRules:S.silkRules?silkPreferences(S.silkRules):undefined,coverArt:coverPair().map(h=>h.id),
  ...lessonCast(assigned,withTeams,withHeroes?selectedHeroes(assigned):[]),
  library:bankFields(S),roster:withNames?rosterFields(S):undefined});
}
// A single deck gets a new identity. Only its own unit selection travels with it.
function singleDeckRules(rules,sourceId,exportId){
 const {chemScope,...copy}=rules;
 if(chemScope?.id===sourceId&&Array.isArray(chemScope.units)){
  copy.chemScope={id:exportId,units:[...chemScope.units]};
 }
 return copy;
}
function packDialog(back){
 stopVoice();
 const fromSilk=screen==='silkSetup';
 const selected=viewed,all=decks(),assigned=party.slice(0,seatCount()).map(p=>p.hero);
 const custom=selectedHeroes(assigned);
 const groups=S.classes||[],count=groups.reduce((n,c)=>n+c.people.length,0);
 const grouped=rosterFields(S).classes.filter(c=>c.fixedGroups).length;
 const include=(id,text)=>'<label class="agree"><input type="checkbox" id="'+id+'">'+text+'</label>';
 const body='<div class="exportForm">'+
  '<label>导出范围<select id="exportScope"><option value="all">全部题库（'+all.length+' 份，含自建 '+S.decks.length+' 份）</option>'+
  (selected.id?'<option value="one">仅当前题库 · '+esc(selected.name)+'（'+selected.list.length+' 题）</option>':'')+'</select></label>'+
  '<label>文件格式<select id="exportKind"><option value="html">HTML · 双击打开，离线使用</option><option value="json">JSON · 在游戏中导入</option></select></label>'+
  '<div class="exportOptions"><b>附加选项</b>'+
  (canLinkHTML()?include('linkHTML','本次打开期间，自动保存题库、班级名单和奖惩到所选网页'):'')+
  (customRewards(S)?'<label class="agree"><input type="checkbox" checked id="withRewards">包含自定义奖惩清单和展示方式</label>':'')+
  (groups.length?include('withClasses','包含班级名单和固定分组（'+groups.length+' 个班，'+count+' 人，'+grouped+' 个班已分组）'):'<p class="note">尚未保存班级名单。</p>')+
  include('withRoster','另含原两队阵容的队名、成员姓名和头像')+(custom.length?include('withHeroes','包含已选的自定义英雄图片（'+custom.length+' 张）'):'')+
  '</div><p class="note" id="shareNote" role="status"></p></div>';
 let preparing=null;
 panel(icon('download')+'导出课件',body,btn('close','取消')+btn('exportGame',icon('download')+'导出课件','primary'),{close:back,size:'exportDialog',dispose:()=>{preparing?.abort();delete act.exportGame}});
 const checked=id=>!!$('#'+id)?.checked;
 function summary(){
  const auto=$('#linkHTML');
  if(auto){
   auto.disabled=$('#exportKind').value!=='html'||$('#exportScope').value!=='all';
   if(auto.disabled)auto.checked=false;
   for(const el of $$('.exportForm input:not(#linkHTML)')){
    if(auto.checked){if(!el.disabled)el.dataset.previous=String(el.checked);el.checked=el.id==='withClasses'||el.id==='withRewards'}
    else if(el.disabled)el.checked=el.dataset.previous==='true';
    el.disabled=auto.checked;
   }
   if(auto.checked){
    $('#shareNote').classList.add('sensitive');
    $('#shareNote').textContent='题库、名单、固定分组、抽奖奖惩和衣橱玩法设置会自动更新。重新打开后需再次授权。含学生姓名，请勿公开分享。个人衣橱和战报只留本机。';
    return;
   }
  }
  const personal=['withRewards','withClasses','withRoster','withHeroes'].some(checked);
  const el=$('#shareNote');el.classList.toggle('sensitive',personal);
  el.textContent=(personal?'文件将包含勾选的资料，分享前请核对奖惩、姓名和图片。':'默认不含班级名单、队员姓名和自定义图片。')+
   ($('#exportKind').value==='html'?(document.body.dataset.startup?'新 HTML 仍使用当前启动密码。':'导出为一个完整网页。')+'后续修改请重新导出。':'在「题库 → 导入课件」中打开。')+' 不含个人衣橱、战报和抽签进度。';
 }
 $$('.exportForm input,.exportForm select').forEach(el=>el.onchange=summary);summary();
 act.exportGame=async(_,button)=>{
  if(preparing)return;
  if(checked('linkHTML'))return linkHTML(back);
  const full=$('#exportScope').value==='all',asJSON=$('#exportKind').value==='json';
  const cast=lessonCast(assigned,checked('withRoster'),checked('withHeroes')?custom:[]);
  const data={id:uid(),...(selected.id&&(fromSilk||usesSeats())?{startMode:fromSilk?'silk':mode}:{}),...rewardFields(S),rules:S.rules,silkRules:S.silkRules?silkPreferences(S.silkRules):undefined,coverArt:coverPair().map(h=>h.id),...cast};
  if($('#withRewards')&&!checked('withRewards')){delete data.rewards;delete data.rewardPublic}
  if(checked('withClasses'))data.roster=rosterFields(S);
  if(!asJSON)data.scope=full?'all':'one';
  if(full)data.library={...bankFields(S),current:selected.id||S.current};
  else{
   const single={...(mode==='pairs'?pairedDeck(selected):selected),id:uid()};
   data.rules=singleDeckRules(S.rules,selected.id,single.id);
   if(asJSON)data.deck=single;
   else data.library={decks:[single],current:single.id,unitChanges:Object.fromEntries(units.map(d=>[d.id,null]))};
  }
  const json=courseText(data);
  const title=(fromSilk?'星穹对决-星穹衣橱-':'星穹对决-')+(full?'全部题库':selected.name)+(data.roster||checked('withRoster')?'-含名单':'')+(cast.heroes.length?'-含自定义图':'');
  if(asJSON){
   if(new Blob([json]).size>96*1024*1024)return say('文件超过 96 MB，请精简图片或分批导出');
   download(title+'.json',json,'application/json');
  }else if(window.starDuelAndroid){
   if(!window.starDuelAndroid.saveLesson(title+'.html',json))return;
  }else{
   const controller=preparing=new AbortController(),label=button.innerHTML;
   const fields=$$('.exportForm input:enabled,.exportForm select:enabled');
   for(const field of fields)field.disabled=true;
   button.disabled=true;button.textContent='正在准备离线课件…';
   try{
    const media=await prepareCourseMedia(controller.signal,n=>{button.textContent='准备课件 '+n+'%'});
    if(controller.signal.aborted||!button.isConnected)return;
    download(title+'.html',courseHTML(json,undefined,media),'text/html;charset=utf-8');
   }catch(error){
    if(!controller.signal.aborted&&button.isConnected)say(error.message||'课件保存失败，请重试。',5500);
    return;
   }finally{
    preparing=null;button.disabled=false;button.innerHTML=label;
    for(const field of fields)field.disabled=false;
   }
  }
  back();say('请保存刚导出的课件文件');
 };
}
