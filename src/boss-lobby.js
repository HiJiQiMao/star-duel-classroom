// A class expedition shares one question. The existing seats and their hero picks stay untouched.
// A virtual roll never becomes a saved class or changes the random PK roll.
const bossNumberId='@boss-numbers';
let expeditionSource='auto';
function bossNumberClass(settings=defaultRoll()){
 const {first,last,absent=''}=settings;
 const range={first,last,absent,type:'id',single:true};
 const {list}=drawNames(range);
 // Keep indices stable across absences, including when someone returns mid-round.
 const people=absent?drawNames({...range,absent:''}).list:list;
 const present=new Set(list);
 const numbers=(first===last?first:first+'–'+last)+' 号';
 return {id:bossNumberId,byId:true,people,label:'全班 · '+numbers,option:'学号抽签 · '+numbers,first,last,absent,
  progress:{absent:people.filter(name=>!present.has(name)).join('、')}};
}
function bossNumbers(state=S){
 try{return bossNumberClass(state.bossNumbers)}catch{return bossNumberClass()}
}
function bossClass(state=S,source=expeditionSource){
 if(source==='manual')return null;
 const list=state.classes||[];
 if(source==='numbers'||!list.length)return bossNumbers(state);
 const c=list.find(c=>c.id===state.lastClass)||list.find(c=>c.id===state.roll?.classId)||list[0];
 return {...c,name:c.label};
}
function bossLevel(){return [0,1,2].includes(S.rules.bossLevel)?S.rules.bossLevel:1}
function bossReady(){const c=bossClass();return !c||bossAttendance(c).total>0}
function partyVariantHeader(){
 const tab=(id,label,glyph)=>btn('partyVariant',icon(glyph)+label,'',id,`aria-pressed="${mode===id}"`);
 return `<header class="topbar partySwitcher">${backBtn()}<nav aria-label="多人 PK 玩法">${tab('multi','同屏竞赛','people')}${tab('boss','全班远征 <em>BOSS</em>','shield')}</nav>${toolsBar()}</header>`;
}
act.partyVariant=id=>{
 if(screen!=='party'||mode===id||!['multi','boss'].includes(mode)||!['multi','boss'].includes(id))return;
 mode=id;home();
};
function bossLobby(){
 stopRolling();
 const c=bossClass(),d=deck(),level=bossLevel(),n=questionCount();
 const select=(S.classes||[]).map(item=>`<option value="${esc(item.id)}"${item.id===c?.id?' selected':''}>姓名抽签 · ${esc(item.label)}</option>`).join('');
 const roster=`<div class="expRoster"><label class="expControl">${icon('people')}<select aria-label="点名方式" id="bossClass"><option id="bossNumberOption" value="${bossNumberId}"${c?.byId?' selected':''}>${bossNumbers().option}</option>${select}<option value=""${c?'':' selected'}>老师点名（不抽签）</option></select>${icon('down')}</label>${btn('bossRange','设置学号','expRange')}</div>`;
 const levels=expeditionLevels.map((name,i)=>btn('bossDifficulty',name,'',i,`aria-pressed="${i===level}"`)).join('');
 const goal=`<div class="expGoal">${btn('bossStep',icon('minus'),'','-1','aria-label="减少一题"')}<label><input id="bossGoal" aria-label="远征题数" inputmode="numeric" autocomplete="off" maxlength="4" value="${n||requestedGoal(S.rules,'boss')}"> 题</label>${btn('bossStep',icon('plus'),'','1','aria-label="增加一题"')}</div>`;
 setView('party',`<div class="stage partyLobby expeditionLobby">${partyVariantHeader()}
  <div class="expPanel">
   <section class="expPoster nova17" aria-label="远征首领，水巷龙灵沧泷">
    <div class="expTarget"><span>${icon('shield')}水巷龙灵</span><h2>沧泷</h2><b>${icon('heart')}<span id="expHP"></span></b></div>
    <div class="expMilestones"><span><b>3</b> 连对放大招</span><i></i><span><b>5</b> 连对合击</span></div>
   </section>
   <section class="expForm">
    <div class="expHeading"><h1>全班远征</h1><p id="expIntro"></p></div>
    <div class="expSetting"><b>题库</b><button class="expControl" data-do="library">${icon('book')}<strong>${esc(d.name)}</strong><small>${d.list.length} 题</small>${icon('right')}</button></div>
    <div class="expSetting"><b>点名方式</b>${roster}<small id="expAttendance"></small></div>
    <div class="expSetting"><b>题数</b>${goal}</div>
    <div class="expSetting"><b>难度</b><div class="expLevel" role="group" aria-label="远征难度">${levels}</div></div>
    ${btn('partyStart',icon('play')+'开始挑战','primary expStart')}
   </section>
  </div>
 </div>`);
 $('#bossClass').onchange=e=>{
  const id=e.target.value;
  expeditionSource=!id?'manual':id===bossNumberId?'numbers':'auto';
  if(expeditionSource==='auto'){S.lastClass=id;saveSelection()}
  syncExpedition();
 };
 const input=$('#bossGoal');
 input.onfocus=()=>input.select();
 input.onchange=()=>setExpeditionGoal(input.value);
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();input.blur()}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();act.bossStep(e.key==='ArrowUp'?'1':'-1')}
 };
 syncExpedition();
}
act.bossRange=()=>{
 if(screen!=='party'||mode!=='boss'||!bossClass()?.byId)return;
 const c=bossNumbers();
 panel(icon('people')+'设置学号',`<div class="rollRange">
  <label>起始学号<input id="expFirst" inputmode="numeric" maxlength="6" value="${esc(c.first)}"></label>
  <label>结束学号<input id="expLast" inputmode="numeric" maxlength="6" value="${esc(c.last)}"></label></div>
  <label class="fieldTitle" for="expAbsent">缺席学号（选填）</label>
  <input id="expAbsent" placeholder="例如 3、8、12-14" value="${esc(c.absent)}">
  <p class="infoLine" id="expCount" aria-live="polite"></p>`,
  btn('close','取消')+btn('bossRangeSave','确定','primary'),{size:'small expRangeDialog'});
 const check=()=>{
  const result=$('#expCount'),confirm=$('[data-do="bossRangeSave"]');
  const number=id=>{
   const text=$(id).value.normalize('NFKC').trim();
   return /^\d+$/.test(text)?Number(text):0;
  };
  const settings={first:number('#expFirst'),last:number('#expLast'),absent:$('#expAbsent').value.trim()};
  try{
   const roster=bossNumberClass(settings),count=bossAttendance(roster).total;
   result.textContent=`${count} 人可出战 · ${roster.people.length-count} 人缺席`;
   confirm.disabled=false;return settings;
  }catch(error){result.textContent=error.message;confirm.disabled=true}
 };
 $$('#modal input').forEach(el=>el.oninput=check);check();
 act.bossRangeSave=()=>{
  if(!$('#expCount'))return;
  const settings=check();if(!settings)return;
  S.bossNumbers=settings;saveSelection();dismiss();syncExpedition();
 };
};
function syncExpedition(){
 const c=bossClass(),status=c&&bossAttendance(c),n=questionCount();
 $('[data-do="bossRange"]').hidden=!c?.byId;
 $('#bossNumberOption').textContent=bossNumbers().option;
 $('#expIntro').textContent=c?'思考 8 秒后自动抽签，也可提前抽签或指定'+(c.byId?'学号。':'同学。'):'思考 8 秒后由老师口头点名，也可提前开始作答。';
 $('#expAttendance').textContent=!status?'不抽取姓名，成绩按全班记录。':!status.total?'全部缺席，请切换班级或选择老师点名。':`${status.total} 人可出战${status.absent?' · '+status.absent+' 人缺席':''} · ${!status.remaining?'下题开始新一轮':status.remaining===status.total?'抽完一轮再重复':'还有 '+status.remaining+' 人未上场'}`;
 $('#expHP').textContent=`${n?bossMax(n,bossLevel()):0} 血量`;
 $('#bossGoal').disabled=!n;
 for(const b of $$('[data-do="bossStep"]'))b.disabled=!n||(+b.dataset.v>0?n>=Math.min(deck().list.length,maxGoal):n<=1);
 $('[data-do="partyStart"]').disabled=!n||!!status&&!status.total;
 for(const b of $$('[data-do="bossDifficulty"]'))b.setAttribute('aria-pressed',+b.dataset.v===bossLevel());
}
function setExpeditionGoal(value){
 const limit=Math.min(deck().list.length,maxGoal);
 if(!limit)return;
 const parsed=String(value).normalize('NFKC').trim(),n=/^\d+$/.test(parsed)?Number(parsed):null;
 if(!n||n>limit)say(`可选 1 至 ${limit} 题`);
 S.rules.bossGoal=clamp(n??questionCount(),1,limit);
 $('#bossGoal').value=S.rules.bossGoal;saveSelection();syncExpedition();
}
act.bossStep=v=>{
 if(mode!=='boss'||screen!=='party'||!['1','-1'].includes(v))return;
 setExpeditionGoal(questionCount()+Number(v));
};
act.bossDifficulty=v=>{
 if(mode!=='boss'||screen!=='party'||!['0','1','2'].includes(v))return;
 S.rules.bossLevel=Number(v);saveSelection();syncExpedition();
};
function bossResult(r){
 const won=outcome(r)==='all',p=r.sides[0],o=r.objective,bad=reportIndex(r).wrong.length;
 const count=attempts(p),damage=o.max-o.left;
 const recent=[];
 for(let i=p.log.length-1;i>=0&&recent.length<5;i--){
  const q=p.log[i],h=starterById.get(q.hero);
  if(h&&!q.missed&&!recent.includes(h))recent.push(h);
 }
 const team=recent.reverse().map(h=>`<i title="${esc(h.name)}">${portrait(h)}</i>`).join('');
 const stat=(label,value)=>`<div><strong>${value}</strong><span>${label}</span></div>`;
 setView('result',`<div class="stage result expResult${won?' expWon':''}">
  <div class="topbar">${mast()}${ornament('远征战报')}${toolsBar(false)}</div>
  <div class="winnerLine">${laurel()}<h1>${resultTitle(r)}</h1>${laurel()}</div>
  <div class="subtitle">${esc(p.name)} · ${expeditionLevels[o.level]} · ${r.seconds} 秒${o.participants?' · '+o.participants+' 人出战':''}</div>
  <section class="expSummary">
   <div class="expEnemy nova17"><div>${team}</div></div>
   <div class="expStats">
    <div class="expDamage"><b>${icon('bolt')}全班伤害</b><strong>${damage} <small>/ ${o.max}</small></strong></div>
    <div class="expBar"><i style="width:${clamp(damage/Math.max(1,o.max)*100,0,100)}%"></i></div>
    <div class="expNumbers">${stat('答对 / 已答',p.hits+' / '+count)}${stat('最高连对',p.best)}${stat('专属大招',o.ults)}${stat('英雄合击',o.combos)}</div>
   </div>
  </section>
  <div class="recap">${btn('review',icon('book')+'逐题回顾')}${lectureButton(r)}${bad?btn('retry',icon('bolt')+'错题重练 · '+bad):''}${btn('exportCSV',icon('download')+'导出成绩')}</div>
  <div class="recap mainActions">${btn('hall',icon('home')+'模式大厅')}${btn('home',icon('gear')+'远征设置')}${btn('again',icon('play')+'再来一局','primary')}</div>
 </div>`);
 play(won?'win':'draw');if(won&&!lowFX())victoryShower(56);
}
