// Seats are either all temporary or all named. Importing a class never
// implicitly assigns a practice result to the first child in the roster.
let desk=null,match=null,finishState=null;
const activeRoster=()=>S.classes?.find(c=>c.id===S.lastClass)||S.classes?.find(c=>c.id===S.roll?.classId)||S.classes?.[0];
const currentKind=()=>silkKinds[desk.rules.kind];
const sideName=(i,n)=>n===2?['左边','右边'][i]:(i+1)+' 号位';
// The initial costumes echo the four lanes (rose, blue, green and violet).
const defaultGuests=[19,48,42,14];
// The roster importer appends ·student number when names repeat. Reserve
// room for that suffix in narrow lanes so two classmates stay distinguishable.
function studentLabel(name,prefix=''){
 const at=name.lastIndexOf('·'),numbered=at>0&&at<name.length-1;
 const main=numbered?name.slice(0,at):name;
 const number=numbered?`<span class="silkID"><bdi dir="ltr">${esc(name.slice(at))}</bdi></span>`:'';
 return `<b class="silkStudent${name.length>5?' silkWideName':''}" title="${esc(name)}">${prefix}<span>${esc(main)}</span>${number}</b>`;
}
function blankDesk(){
 return {rules:silkPreferences(S.silkRules),guests:defaultGuests.map(id=>defaults(id)),guestWishes:defaultGuests.map(()=>'auto'),selected:new Map(),
  roster:null,book:null,names:[],turns:new Map(),offset:0,bank:null};
}
function sameList(c){
 if(!c||desk?.roster!==c)return false;
 const present=new Set(presentNames(c));
 return desk.names.every(n=>present.has(n));
}
function setRoster(c,saved){
 if(c?.id!==desk.roster?.id){desk.turns.clear();desk.names=[];desk.selected.clear()}
 desk.roster=c||null;
 const book=c?readClass(c.id):null;
 if(book?.raw!==desk.book?.raw)desk.selected.clear();
 desk.book=book;
 // A desktop round trip may return with a different deck or number of
 // seats. Use the same validation as a lesson imported in this window.
 const returning=Array.isArray(saved?.names)&&saved.names.length;
 if(returning){
  if(!c||c.id!==saved.id||pictureStore.blocked||book.blocked){anonymous();return false}
  desk.names=saved.names.slice(0,4);
 }
 if(!desk.names.length)return true;
 if(desk.names.length>currentKind().count)desk.names.length=currentKind().count;
 if(!sameList(c)||new Set(desk.names).size!==desk.names.length){anonymous();return false}
 return true;
}
function anonymous(){desk.names=[];desk.selected.clear()}
function isFreshSeat(i,name){
 const c=activeRoster();
 return sameList(c)&&desk.names[i]===name&&desk.book?.id===c?.id;
}
function staleDesk(){
 anonymous();fitting=null;showSetup();say('名单或到场状态有变化，请重新选择选手');
}
function seatsNow(){
 const n=currentKind().count;
 return idxList(n).map(i=>{
  const name=desk.names[i];
  if(!name)return {base:desk.guests[i],name:(i+1)+'P',classId:'',record:newRecord(),wish:desk.guestWishes[i]};
  const record=desk.book.students.get(name)||newRecord(),chosen=desk.selected.get(name);
  const base=chosen?cleanLook(chosen,record):savedLook(record,record.last??starts[i%2]);
  return {name,base,classId:desk.roster.id,record,wish:record.wish};
 });
}
function setupReady(){return screen==='silkSetup'&&!!desk&&!match}
function showSetup(saved){
 stopMatch();finishState=null;fitting=null;mode='silk';
 if(!desk)desk=blankDesk();
 if(desk.bank!==deck()){desk.offset=0;desk.bank=deck()}
 desk.rules=silkPreferences(S.silkRules);
 const restored=setRoster(activeRoster(),saved);
 const extras=action('Archive',icon('trophy')+'<span>班级衣橱</span>','','silkTool silkOpenArchive','aria-label="班级衣橱"')+
  action('TrialFromSetup',silkSymbol('hanger')+'<span>试衣间</span>','','silkTool silkOpenTrial','aria-label="试衣间"')+
  action('Help',icon('help'),'','silkTool','aria-label="玩法说明"');
 const top=topLine(['Hall','模式大厅'],'星穹衣橱',extras);
 screenFrame('Setup',top+`<div class="silkLounge"><section class="silkStage"></section>
  <section class="silkPlan" aria-label="开局设置">
   <nav class="silkKinds" aria-label="选择玩法"></nav>
   <div class="silkMaterials"></div>
   <div class="silkStartArea"></div>
  </section></div>`,0);
 refreshDesk();
 if(!restored)say('班级、到场状态或衣橱有变化，请重新选人');
}
act.silkHall=()=>hall();
act.silkTrialFromSetup=()=>{startTrial();fitting.fromSetup=true;$('.silkBack span').textContent='返回开局';$('.silkBack').setAttribute('aria-label','返回开局')};
act.silkHelp=()=>panel('星穹衣橱',`<div class="prose"><h3>开局</h3><p>点「开始答题」可用临时席位试玩。要保留个人衣橱，请先点「名单选人」或「随机选人」。点人物能换角色、选造型，还能选择优先收集机翼战机或蝶翼萌宠。</p>
 <h3>答题与换装</h3><p>独立答题各做各的，答完自动换题。抢答同题，每人一次机会。答对得 10 分并换一件，每连对 3 题，人物会起飞或走秀。分数相同并列，搭配不加分。</p>
 <h3>本局设置</h3><p>答完或整局时间到自动结算。可选胜者或答对过的同学限时搭配，10 至 60 秒。到时自动完成，获得的单品全部入库。点题图放大、按空格或 Esc 可停表。</p>
 <h3>双人共用键盘</h3><p>左边用 A S D F，右边用 J K L 和分号。填数字时左边用主键盘，右边用数字小键盘。左边按退格、右边按 Delete 删除一位，各按自己的回车提交。</p></div>`,btn('close','知道了','primary'),{size:'silkTeacher'});
function refreshDesk(){
 if(!setupReady())return;
 const r=desk.rules,kind=currentKind(),players=seatsNow(),d=deck(),named=!!desk.names.length;
 const n=kind.count,c=desk.roster,present=c?presentNames(c).length:0,missing=named?n-desk.names.length:0;
 const rosterActions=c?action('Choose',icon('people')+'名单选人','','silkSoft')+
  (present>=n?action('Draw',icon('swap')+(missing?'随机补齐':'随机选人'),'','silkSoft'):'')+
  (named?action('Guest','取消选人','','silkLink'):''):action('Classes',icon('people')+'添加班级','','silkSoft');
 const stage=$('.silkStage');
 // The canvas includes transparent space for wide accessories. Use that
 // space for taller figures in the opening trio and quartet. Keep the whole
 // group at a common scale when someone brings wings or a companion.
 const wide=players.some(({base:l})=>l.wings||l.pet||male(l)&&l.gems);
 const opening=!named&&players.every(({base:l},i)=>l.person===defaultGuests[i]&&l.suit===defaults(l.person).suit&&!l.skirt&&!l.cape);
 const fit=wide?103:opening&&n===3?151:opening&&n===4?136:122;
 stage.innerHTML=`<div class="silkCast" data-count="${n}" style="--count:${n};--portrait:${fit}%">${players.map((p,i)=>named&&!p.classId?`
   <button type="button" class="silkSeat silkVacant tone${i}" data-do="silkChoose" aria-label="${i+1} 号位，名单选人">
    <span class="silkStand">${icon('people')}</span><span class="silkPlaque"><b>${i+1}P · 待选</b><small>点此选人</small></span>
   </button>`:`
   <button type="button" class="silkSeat tone${i}" data-wish="${p.wish}" data-do="silkMirror" data-v="${i}" aria-label="${esc(p.name)}，${wishes[p.wish]}，换角色与搭配">
    <span class="silkStand">${avatar('seat-'+i,p.base,p.name)}</span>
    <span class="silkPlaque">${studentLabel(p.name,named?`<em>${i+1}P</em>`:'')}<small>${p.wish==='auto'?esc(PEOPLE[p.base.person].name)+icon('swap'):silkSymbol(p.wish)+wishes[p.wish]}</small></span>
   </button>`).join('')}</div>
   <div class="silkRosterBar">
    <div>${named?`已选 ${desk.names.length} 人`:'临时席位'} · 点人物选造型</div>
    <div>${rosterActions}</div>
   </div>`;
 players.forEach((p,i)=>renderModel($('#silk-seat-'+i),p.base));
 $('.silkKinds').innerHTML=Object.entries(silkKinds).map(([id,k])=>action('Kind',silkSymbol(id)+`<span><b>${k.title}</b><small>${k.note}</small></span>`,id,'',pressed(r.kind===id))).join('');
 const line=(what,glyph,label,detail)=>action(what,glyph+`<span>${label}</span><b>${detail}</b>`+icon('right'),'','silkLine');
 const timing=timerLabel(r.timer);
 const current=c?esc(c.label)+' · '+present+' 人在场':'添加或导入名单';
 $('.silkMaterials').innerHTML=
  line('Bank',icon('book'),'题库',esc(d.name)+(d.id?' · '+d.list.length+' 题':''))+
  line('Classes',icon('people'),'班级',current)+
  line('Settings',silkSymbol('settings'),'本局设置',quantity(d)+' · '+timing+' · '+prizeModes[r.reward]);
 const note=!d.id?'先选择题库，再开始答题':missing?`保留已选同学，再选 ${missing} 人就能开局`:r.reward==='auto'?'答对自动换装，答完自动结算':`答对自动换装，局末${r.reward==='winner'?'胜者':'答对者'}搭配 ${r.diy} 秒`;
 const start=!d.id?action('Bank',icon('book')+'选择题库','','silkPrimary silkStart'):missing?action('Choose',icon('people')+'补齐选手','','silkPrimary silkStart'):action('Start',icon('play')+'开始答题','','silkPrimary silkStart');
 $('.silkStartArea').innerHTML=`<p>${note}</p><div>${action('Prepare',icon('edit')+(desktopArena?'教师工作台':'备课室'),'','silkSoft')}${start}</div>`;
}
function updateSettings(patch){
 const next=silkPreferences({...desk.rules,...patch}),n=silkKinds[next.kind].count;
 if(next.kind!==desk.rules.kind&&desk.names.length&&desk.names.length<n)return pickStudents(next.kind);
 desk.rules=next;
 if(desk.names.length>n)desk.names.length=n;
 S.silkRules={...desk.rules};saveSelection();refreshDesk();
}
act.silkKind=id=>{if(setupReady()&&Object.hasOwn(silkKinds,id))updateSettings({kind:id})};
act.silkBank=()=>{if(setupReady())act.library()};
act.silkPrepare=()=>{if(setupReady())act.prepare()};
act.silkClasses=()=>{if(setupReady())act.classroomList('silk')};
act.silkMirror=i=>{if(setupReady())openMirror(+i)};
act.silkGuest=()=>{anonymous();refreshDesk()};
function randomNames(c,n,keep=[]){
 const same=c.id===desk.roster?.id;
 return drawRoster(presentNames(c),n,same?desk.turns:null,same?desk.names:[],keep);
}
function useNames(c,list,kind=desk.rules.kind){
 if(!c||!S.classes.includes(c)||list.length!==silkKinds[kind].count||new Set(list).size!==list.length)return false;
 if(pictureStore.blocked){say('本机资料已变化或尚未读完，请重新打开游戏，或使用临时席位。',5000);return false}
 const present=new Set(presentNames(c));if(!list.every(n=>present.has(n)))return false;
 const book=readClass(c.id);
 if(book.blocked){say('这份班级衣橱暂时无法读取，原有数据已保留。请使用临时席位。',5000);return false}
 const changed=c.id!==S.lastClass||kind!==desk.rules.kind;
 if(c.id!==desk.roster?.id)desk.turns.clear();
 if(c.id!==desk.roster?.id||book.raw!==desk.book?.raw)desk.selected.clear();
 for(const name of desk.selected.keys())if(!list.includes(name))desk.selected.delete(name);
 desk.roster=c;desk.book=book;desk.names=list.slice();desk.rules.kind=kind;
 if(changed){S.lastClass=c.id;S.silkRules={...desk.rules};save()}
 return true;
}
act.silkDraw=()=>{
 if(!setupReady())return;
 const c=activeRoster(),n=currentKind().count;
 if(!c)return act.silkChoose();
 if(presentNames(c).length<n)return act.silkChoose();
 if(useNames(c,randomNames(c,n,desk.names.length<n?desk.names:[])))refreshDesk();
};
act.silkChoose=()=>pickStudents(desk.rules.kind);
function pickStudents(kind){
 if(!setupReady())return;
 if(!S.classes.length)return act.silkClasses();
 const n=silkKinds[kind].count;
 let c=activeRoster(),filter='',picked=idxList(n).map(i=>sameList(c)?desk.names[i]||'':'');
 function render(){
  const list=presentNames(c),set=new Set(list);
  const searchLabel=c.people.some(n=>n.includes('·')||/^\d+$/.test(n))?'搜索姓名或学号':'搜索名单';
  const selector=`<select id="silkClass" aria-label="切换班级">${S.classes.map((row,j)=>`<option value="${j}" ${row===c?'selected':''}>${esc(row.label)} · ${row.people.length} 人</option>`).join('')}</select>`;
  panel(icon('people')+'名单选人',`<div class="silkPeopleTools">${selector}<input id="silkFind" autocomplete="off" placeholder="${searchLabel}" aria-label="${searchLabel}">${btn('silkSample',icon('swap')+'随机选人','sm','',disabled(list.length<n))}${btn('silkClear','清空','sm subtle')}</div>
   <div class="silkOrder"></div><div class="silkPeople"></div><p class="note">${list.length<n?'本班到场人数不足，换个班级或减少人数。':'按站位从左到右点选，已排除的同学不会被抽到。'}</p>`,
   btn('close','取消','subtle')+btn('silkClasses','管理班级','subtle')+'<i class="fill"></i>'+btn('silkConfirm','先选造型')+
   btn('silkLaunchPicked',icon('play')+'直接开局','primary'),{size:'wide silkRosterPicker',dispose:releaseMenu('Unpick','PickName','Sample','Clear','Confirm','LaunchPicked')});
  const names=c.people.map((name,i)=>({name,i,text:norm(name),suffix:name.includes('·')?norm(name.slice(name.lastIndexOf('·')+1)):''}));
  const exact=row=>row.text===filter||row.suffix===filter;
  function sync(){
   $('.silkOrder').innerHTML=idxList(n).map(i=>action('Unpick',`<em>${i+1}P</em>${esc(picked[i]||'待选择')}`,i,'tone'+i,disabled(!picked[i]))).join('');
   const matches=filter?names.filter(row=>row.text.includes(filter)).sort((a,b)=>Number(exact(b))-Number(exact(a))):names;
   $('.silkPeople').innerHTML=matches.map(({name,i})=>{
    const at=picked.indexOf(name),absent=!set.has(name);
    return action('PickName',(at<0?'':(at+1)+'P · ')+esc(name)+(absent?' · 已排除':''),i,'',pressed(at>=0)+' '+disabled(absent));
   }).join('')||'<p class="note">未找到匹配的同学</p>';
   const count=picked.filter(Boolean).length;
   const button=$('[data-do=silkLaunchPicked]');button.disabled=count!==n;
   const ready=$('[data-do=silkConfirm]');ready.hidden=count!==n;ready.disabled=count!==n;
   button.innerHTML=count===n?icon('play')+'直接开局':`再选 ${n-count} 人`;
   $('[data-do=silkSample]').innerHTML=icon('swap')+(count&&count<n?'随机补齐':'随机选人');
  }
  act.silkPickName=index=>{
   const name=c.people[+index],at=picked.indexOf(name);if(!set.has(name))return;
   const empty=picked.indexOf('');
   if(at>=0)picked[at]='';else if(empty<0)return say('座位已满，点上面的名字可以换人');else picked[empty]=name;
   if(filter){$('#silkFind').value='';filter=''}
   sync();
  };
  act.silkUnpick=i=>{picked[+i]='';sync()};
  act.silkSample=()=>{
   const keep=picked.filter(Boolean);
   if(keep.length===n)picked=randomNames(c,n);
   else{const extra=randomNames(c,n,keep).slice(keep.length);picked=picked.map(name=>name||extra.shift())}
   filter='';search.value='';sync();
  };
  act.silkClear=()=>{picked.fill('');filter='';search.value='';sync()};
  const search=$('#silkFind');
  search.oninput=e=>{filter=norm(e.target.value);sync()};
  search.onkeydown=e=>{
   if(e.key!=='Enter'||e.isComposing||e.repeat||!filter)return;
   e.preventDefault();
   const matches=$$('.silkPeople button'),first=matches.filter(b=>exact(names[b.dataset.v]));
   const options=first.length?first:matches;
   if(options.length===1&&!options[0].disabled&&options[0].getAttribute('aria-pressed')!=='true')act.silkPickName(options[0].dataset.v);
  };
  $('#silkClass').onchange=e=>{c=S.classes[+e.target.value];picked.fill('');filter='';render()};
  function enter(start){
   if(!setupReady()||!modal.open||!$('.silkOrder')||!useNames(c,picked,kind))return;
   dismiss();if(start&&deck().list.length)launchMatch();else refreshDesk();
  }
  act.silkConfirm=()=>enter(false);act.silkLaunchPicked=()=>enter(true);
  sync();
 }
 render();
}
act.silkSettings=()=>{
 if(!setupReady())return;
 const r={...desk.rules};
 const number=(k,name,min,max,values,unit)=>`<div class="silkSetting"><label for="silk-${k}">${name}</label><div>${values.map(n=>action('Preset',n||'不限时',k+':'+n,'',pressed(n===r[k]))).join('')}<div class="silkNumber"><input id="silk-${k}" aria-label="自定义${name}" type="number" inputmode="numeric" step="1" min="${min}" max="${max}" value="${r[k]}"><span>${unit}</span></div></div></div>`;
 const extra=(k,label)=>`<label><input type="checkbox" data-silk-rule="${k}" ${r[k]?'checked':''}>${label}</label>`;
 const options=Object.entries(prizeModes).map(([k,label])=>action('Reward',label,k,'',pressed(r.reward===k))).join('');
 panel(silkSymbol('settings')+'本局设置',`<div class="silkSettingsBody">
  ${number('goal',r.kind==='rush'?'题目总数':'每人题数',1,50,[3,5,8,10],'题')}
  ${number('timer','整局时长',0,3600,[60,90,120,0],'秒')}
  <div class="silkSetting"><b>答题结束</b><div>${options}</div></div><p id="silkRewardHint"></p>
  <div id="silkDiyTime">${number('diy','搭配时间',10,60,[10,20,30,60],'秒')}</div>
  <div class="silkExtras">${extra('order','按题库顺序')}${extra('slow','错题多看一会')}${extra('low','白板低位')}</div>
  <p>题量不足时自动缩短到题库题数。整局时长设为 0 即不限时。</p></div>`,
  btn('close','取消','subtle')+btn('silkApply','保存设置','primary'),{size:'silkSettingsDialog',dispose:releaseMenu('Preset','Reward','Apply')});
 function sync(){
  $$('[data-do=silkPreset]').forEach(b=>{const [k,v]=b.dataset.v.split(':');b.setAttribute('aria-pressed',String($('#silk-'+k).value===v))});
  $$('[data-do=silkReward]').forEach(b=>b.setAttribute('aria-pressed',String(r.reward===b.dataset.v)));
  $('#silkDiyTime').hidden=r.reward==='auto';
  $('#silkRewardHint').textContent=r.reward==='auto'?'答对就穿，结束后直接展示全员造型。':(r.reward==='winner'?'得分第一的同学可以搭配，并列第一也可以。':'答对过的同学都能在自己的位置上搭配。')+'到时自动完成，获得的单品全部保留。';
 }
 act.silkPreset=raw=>{const [k,value]=raw.split(':');$('#silk-'+k).value=value;sync()};
 act.silkReward=value=>{r.reward=value;sync()};
 for(const el of $$('.silkSettingsBody input[type=number]'))el.oninput=sync;
 act.silkApply=()=>{
  for(const k of ['goal','timer','diy']){
   if(k==='diy'&&r.reward==='auto')continue;
   const input=$('#silk-'+k),n=input.valueAsNumber;
   if(!Number.isInteger(n)||n<+input.min||n>+input.max){input.focus();return say('请输入 '+input.min+' 至 '+input.max+' 的整数')}
   r[k]=n;
  }
  for(const input of $$('[data-silk-rule]'))r[input.dataset.silkRule]=input.checked;
  if(r.order!==desk.rules.order)desk.offset=0;
  dismiss();updateSettings(r);flushSelection();
 };
 sync();
};
