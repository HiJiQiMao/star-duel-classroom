// A class expedition shares one question. The existing seats and their hero picks stay untouched.
// Only the range and attendance are shared. The expedition keeps independent turns.
const bossNumberId='@boss-numbers';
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
 return bossNumberClass(numberRange(state))
}
// The group manager saves an empty classId for groups made with “按学号分组”.
// Pasted names have no classId. Only recognise a complete set of generated numbers.
// null means a custom roster, whereas [] means the numbered groups are all absent.
function presentNumberGroups(groups,range){
 if(!groups?.length||!groups.every(g=>g.classId===''&&Array.isArray(g.members)&&
  g.members.every(name=>/^[1-9]\d{0,5} 号$/.test(name))))return null;
 const present=new Set(range.list);
 return groups.map(g=>({...g,members:g.members.filter(n=>present.has(n))})).filter(g=>g.members.length);
}
function bossClass(state=S,source=state.expeditionSource){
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
 if(mode==='boss'){
  return `<header class="topbar partySwitcher">${backBtn()}<nav aria-label="团队争霸玩法">${tab('relay','团队车轮战','flame')}${tab('tug','能量拔河','flag')}${tab('boss','全班远征 <em>BOSS</em>','shield')}</nav>${toolsBar()}</header>`;
 }
 if(mode==='pairs'||mode==='bomb'){
  return `<header class="topbar partySwitcher funSwitcher">${backBtn()}<nav aria-label="娱乐模式玩法">${tab('grid','三子连线','gem')}${tab('gomoku','五子棋','gem')}${tab('pairs','知识消消乐','star')}${tab('bomb','击鼓传花','drum')}</nav>${toolsBar()}</header>`;
 }
 return `<header class="topbar partySwitcher">${backBtn()}${ornament('多人 PK')}${toolsBar()}</header>`;
}
act.partyVariant=id=>{
 if(mode===id||!['multi','boss','relay','tug','grid','gomoku','pairs','bomb'].includes(id))return;
 mode=id;home();
};
function bossLobby(){
 stopRolling();
 const c=bossClass(),d=S.rules.chemScope?chemistry.filtered(deck(),S.rules):deck(),level=bossLevel(),n=questionCount();
 const {chapter,stars}=raidRecord(c),ch=raidChapters[chapter],enemy=starterById.get(ch.hero);
 const select=(S.classes||[]).map(item=>`<option value="${esc(item.id)}"${item.id===c?.id?' selected':''}>姓名抽签 · ${esc(item.label)}</option>`).join('');
 const roster=`<div class="expRoster"><label class="expControl">${icon('people')}<select aria-label="点名方式" id="bossClass"><option id="bossNumberOption" value="${bossNumberId}"${c?.byId?' selected':''}>${bossNumbers().option}</option>${select}<option value=""${c?'':' selected'}>老师点名（不抽签）</option></select>${icon('down')}</label>${btn('bossRange','设置学号','expRange')}</div>`;
 const levels=expeditionLevels.map((name,i)=>btn('bossDifficulty',name,'',i,`aria-pressed="${i===level}"`)).join('');
 const goal=`<div class="expGoal">${btn('bossStep',icon('minus'),'','-1','aria-label="减少一题"')}<label><input id="bossGoal" aria-label="远征题数" inputmode="numeric" autocomplete="off" maxlength="4" value="${n||requestedGoal(S.rules,'boss')}"> 题</label>${btn('bossStep',icon('plus'),'','1','aria-label="增加一题"')}</div>`;
 setView('party',`<div class="stage partyLobby expeditionLobby">${partyVariantHeader()}
  <div class="expPanel">
   <section class="expPoster ${ch.hero}" aria-label="远征首领，${ch.title}${enemy.name}">
    ${btn('raidMap',icon('flag')+'远征地图 2.0 '+icon('right'),'raidOpen')}
    <div class="expTarget"><span>${icon('shield')}${chapter?`第 ${chapter} 关 · `:'经典 · '}${ch.title}</span><h2>${enemy.name}</h2><b>${icon('heart')}<span id="expHP"></span></b></div>
    <div class="expMilestones">${chapter?`<b>${raidStars(stars[chapter])}</b><span>${ch.rule}</span>`:'<span><b>3</b> 连对放大招</span><i></i><span><b>5</b> 连对合击</span>'}</div>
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
  S.expeditionSource=!id?'manual':id===bossNumberId?'numbers':'auto';
  if(S.expeditionSource==='auto')S.lastClass=id;
  saveSelection();bossLobby();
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
 editNumberRange('出战',()=>{dismiss();bossLobby()});
};
function syncExpedition(){
 const c=bossClass(),status=c&&bossAttendance(c),n=questionCount();
 $('[data-do="bossRange"]').hidden=!c?.byId;
 $('#bossNumberOption').textContent=bossNumbers().option;
 $('#expIntro').textContent=c?'8 秒后自动翻牌，也可提前点牌或指定'+(c.byId?'学号。':'同学。'):'思考 8 秒后由老师口头点名，也可提前开始作答。';
 $('#expAttendance').textContent=!status?'不抽取姓名，成绩按全班记录。':!status.total?'全部缺席，请切换班级或选择老师点名。':`${status.total} 人可出战${status.absent?' · '+status.absent+' 人缺席':''} · ${!status.remaining?'下题开始新一轮':status.remaining===status.total?'抽完一轮再重复':'还有 '+status.remaining+' 人未上场'}`;
 const timed=raidRecord(c).chapter===3;
 $('#expHP').textContent=`${n?bossMax(n,bossLevel()):0} 血量`+(timed&&n?' · '+raidSeconds(n)+' 秒':'');
 $('#bossGoal').disabled=!n;
 for(const b of $$('[data-do="bossStep"]'))b.disabled=!n||(+b.dataset.v>0?n>=Math.min(capacity(deck(),S.rules,'boss'),maxGoal):n<=1);
 $('[data-do="partyStart"]').disabled=!n||!!status&&!status.total;
 for(const b of $$('[data-do="bossDifficulty"]'))b.setAttribute('aria-pressed',+b.dataset.v===bossLevel());
}
function setExpeditionGoal(value){
 const limit=Math.min(capacity(deck(),S.rules,'boss'),maxGoal);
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
  <div class="subtitle">${esc(p.name)} · ${o.chapter?`第 ${o.chapter} 关 · ${raidStars(o.stars)} · `:''}${expeditionLevels[o.level]} · ${r.seconds} 秒${o.participants?' · '+o.participants+' 人出战':''}</div>
  <section class="expSummary">
   <div class="expEnemy ${raidChapters[o.chapter||0].hero}"><div>${team}</div></div>
   <div class="expStats">
    <div class="expDamage"><b>${icon('bolt')}全班伤害</b><strong>${damage} <small>/ ${o.max}</small></strong></div>
    <div class="expBar"><i style="width:${clamp(damage/Math.max(1,o.max)*100,0,100)}%"></i></div>
    <div class="expNumbers">${stat('答对 / 已答',p.hits+' / '+count)}${stat('最高连对',p.best)}${stat('专属大招',o.ults)}${stat('英雄合击',o.combos)}</div>
   </div>
  </section>
  <div class="recap">${resultPrizes(r)}${btn('leaderboard',icon('star')+'总榜')}${btn('review',icon('book')+'逐题回顾')}${lectureButton(r)}${bad?btn('retry',icon('bolt')+'错题重练 · '+bad):''}${btn('exportCSV',icon('download')+'导出成绩')}</div>
  <div class="recap mainActions">${btn('hall',icon('home')+'模式大厅')}${btn('home',icon('gear')+'远征设置')}${btn('again',icon('play')+'再来一局',o.stars&&o.chapter<5?'':'primary')}${o.stars&&o.chapter<5?btn('raidNext','下一关 '+icon('right'),'primary'):''}</div>
 </div>`);
 play(won?'win':'draw');if(won&&!lowFX())victoryShower(56);
 if(won)rally.call(12,'挑战成功');
}
