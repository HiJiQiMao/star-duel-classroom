// Random PK keeps a separate roll so a teacher's regular teams never get renamed.
const defaultRoll=()=>({single:false,type:'id',first:1,last:40,names:'',absent:'',used:[],round:1});
let pair=null,pairCounted=false,rolling=0,rollForm;
function rollData(){return S.roll||(S.roll=defaultRoll())}
function splitNames(text){return text.split(/[\n\r\t,，、;；]+/).map(clean).filter(Boolean)}
function drawNames(r){
 const min=r.single?1:2;
 let list,skipped,hidden=[];
 if(r.type==='id'){
  const a=Number(r.first),b=Number(r.last);
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b>999999||b-a+1<min||b-a>=200)throw Error(`请填写有效学号，范围为 ${min} 至 200 人`);
  list=idxList(b-a+1).map(n=>String(a+n)+' 号');
  for(const t of r.absent.split(/[\s,，、;；]+/).filter(Boolean)){
   const m=t.normalize('NFKC').match(/^(\d+)(?:[-~至](\d+))?号?$/);
   if(!m||Number(m[1])<a||Number(m[2]||m[1])>b||Number(m[2]||m[1])<Number(m[1]))throw Error('排除的学号应在范围内，例如 3、8、12-14');
   for(let i=Number(m[1]);i<=Number(m[2]||m[1]);i++)hidden.push(i+' 号');
  }
 }else{
  list=splitNames(r.names);if(list.length>200)throw Error('一份名单最多 200 人');
  if(list.some(x=>x.length>12))throw Error('每个姓名最多 12 个字符，请用逗号、换行或制表符分隔');
  hidden=splitNames(r.absent);
  if(hidden.some(x=>!list.some(n=>norm(n)===norm(x))))throw Error('排除名单中有找不到的姓名，请核对');
 }
 const unique=[...new Map(list.map(n=>[norm(n),n])).values()];skipped=list.length-unique.length;
 const blocked=new Set(hidden.map(norm));list=unique.filter(n=>!blocked.has(norm(n)));
 if(list.length<min)throw Error(r.single?'请至少保留一名同学':'请至少保留两名不同的同学');
 return {list,skipped};
}
function rollStatus(r){
 const {list}=drawNames(r),used=new Set(r.used),left=list.filter(n=>!used.has(n));
 return {list,left,played:list.length-left.length,guest:!r.single&&left.length===1};
}
// Single and double draws need at most two random indices, even during the animation.
const anyName=list=>list[Math.floor(Math.random()*list.length)];
function sampleNames(list,n){
 if(n===1||list.length<2)return [anyName(list)];
 const first=Math.floor(Math.random()*list.length),second=Math.floor(Math.random()*(list.length-1));
 return [list[first],list[second>=first?second+1:second]];
}
function nextPair(r){
 const {list,left,guest}=rollStatus(r);
 if(!left.length)return null;
 return guest?shuffle([left[0],anyName(list.filter(n=>n!==left[0]))]):sampleNames(left,r.single?1:2);
}
function drawPool(r){const {list,left,guest}=rollStatus(r);return guest||!left.length?list:left}
function countPair(){
 if(!['random','randomOne'].includes(mode)||!pair||pairCounted)return;
 const r=rollData();r.used=[...new Set([...r.used,...pair])];pairCounted=true;save();
}
function stopRolling(){clearInterval(rolling);rolling=0}
function fitDrawNames(){
 for(const el of $$('.drawCard strong')){
  const n=Array.from(el.textContent).reduce((a,c)=>a+(/[ -~]/.test(c)?.62:1),0);
  el.style.setProperty('--nameSize',`min(${Math.min(10,32/Math.max(n,1))}vw,${Math.min(12,56/Math.max(n,1))}vh)`);
 }
}
function openSingleDraw(){
 pair=null;pairCounted=false;rollData().single=true;save();drawRoom();
}
function drawRoom(){
 stopGame();stopRolling();const r=rollData(),{list,left,played,guest}=rollStatus(r);
 const single=!!r.single;
 mode=single?'randomOne':'random';
 const tabs=`<div class="rollTabs" role="group" aria-label="抽人方式">${btn('rollSize','双人 PK','','2',`aria-pressed="${!single}"`)}${btn('rollSize','单人随机','','1',`aria-pressed="${single}"`)}</div>`;
 const prompt=guest?'最后一位同学将和一名随机陪赛同学上场':!left.length?'本轮全员已上场，可以开始下一轮':single?`独立答 ${questionCount()} 题 · 开答才算上场，随机抽人不重复`:'本轮不重复抽取 · 开始答题后记为已上场';
 const card=i=>`<section class="drawCard c${i}"><i class="drawHalo"></i><i class="art ${single?'nova21':i?'nova03':'nova00'}"></i><small>${single?(pair?'请这位同学作答':'本次答题同学'):`<em class="sideTag">${i+1}P</em> ${sideLabel[i]}选手`}</small><strong id="draw${i}">${pair?esc(pair[i]):'?'}</strong></section>`;
 const start=single?btn('enterPick',icon('hero')+'选英雄','rollAlt')+btn('answerAlone',icon('play')+'直接答题','primary rollMain'):btn('enterPick','去选英雄 '+icon('right'),'primary rollMain');
 const assign=single?btn('designate',icon('people')+'指定一人',pair?'subtle':'rollAlt'):'';
 const buttons=pair?btn('roll',icon('swap')+'重新抽取','rollAlt','',drawPool(r).length<=(single?1:2)?'disabled':'')+start:assign+btn('roll',icon('spark')+(left.length?single?'随机抽一人':'开始抽人':'新一轮抽人'),'primary rollMain');
 setView('draw',`<div class="stage drawRoom${single?' singleDrawRoom':''}"><header class="topbar">${backBtn()}${ornament('随机 PK')}${toolsBar()}</header>
 <div class="drawStage"><div class="rollHeading">${tabs}<button class="rollSetup" data-do="rollSettings">${icon('people')}<b>${r.type==='id'?`学号 ${r.first} – ${r.last}`:esc(r.classTitle||'班级名单')}</b> · ${list.length} 人 ${icon('edit')}</button><span>第 ${r.round} 轮　已上场 ${played} / ${list.length} 人</span></div>
 <div class="drawCards">${card(0)}${single?'':card(1)+'<div class="cross"><i></i><b>VS</b></div>'}</div>
 <p class="rollNote">${prompt}</p><div class="rollActions">${buttons}</div>
 <div class="rollLinks">${pair?assign:''}${rosterEntry('draw')}${btn('rollSettings',icon('edit')+'设置名单 / 学号','subtle')}${btn('rollProgress',icon('people')+'查看进度','subtle')}${btn('rollReset',icon('swap')+'重置本轮','subtle','',played?'':'disabled')}</div></div>${dock()}</div>`);fitDrawNames();
}
// Manual selection uses the same attendance filter and round as a random draw.
act.designate=()=>{
 if(rolling||mode!=='randomOne'||!['draw','result'].includes(screen))return;
 const r=rollData(),{list}=rollStatus(r),used=new Set(r.used),byId=r.type==='id';
 studentPicker({list,byId,tag:i=>used.has(list[i])?'已上场':'',onPick:i=>{
  pair=[list[i]];pairCounted=false;drawRoom();play('join');
  const card=$('.drawCard');card.classList.add('revealed');if(!lowFX())burst(card,0,22);
 }});
};
function studentPicker({list,byId=false,tag,onPick,close=dismiss,title='指定一人',note='开始答题才计入本轮。已上场的同学可再次指定，不重复计数。'}){
 panel(icon('people')+esc(title),`<label class="fieldTitle" for="findStudent">${byId?'按学号查找':'按姓名查找'}</label>
 <input type="search" id="findStudent" ${byId?'inputmode="numeric"':''} autocomplete="off" placeholder="${byId?'输入学号，也可以直接点选':'输入姓名，也可以直接点选'}">
 <p class="note">${esc(note)}</p>
 <div class="studentGrid${byId?' numberGrid':''}"></div>`,btn('close','取消'),{size:'wide',close});
 const search=$('#findStudent'),grid=$('.studentGrid');
 const choices=list.map((n,i)=>({n,i,key:norm(n.normalize('NFKC')).replace(/\s/g,''),status:tag(i)}));
 function filter(){
  const term=norm(search.value.normalize('NFKC')).replace(/\s/g,'');
  const matches=choices.filter(t=>t.key.includes(term));
  if(byId&&term)matches.sort((a,b)=>Number(b.key===term+'号')-Number(a.key===term+'号'));
  grid.innerHTML=matches.map(({n,i,status})=>btn('chooseStudent','<b>'+esc(n)+'</b>'+(status?'<small>'+esc(status)+'</small>':''),'studentChoice',i)).join('')||'<p class="note">未找到参与本轮的同学</p>';
  grid.scrollTop=0;
 }
 search.oninput=filter;filter();
 // Keep the picker callback on this dialog only. Dismissing it releases the roster and match.
 grid.choose=i=>{if(list[i])onPick(i)};
}
act.chooseStudent=v=>modal.querySelector('.studentGrid')?.choose(+v);
act.rollSize=v=>{
 const r=rollData(),single=v==='1';
 if(rolling||screen!=='draw'||single===!!r.single)return;
 if(!single&&rollStatus(r).list.length<2)return say('双人 PK 至少需要两人，请先修改名单');
 r.single=single;pair=null;playCue('switch',single);pairCounted=false;save();drawRoom();
};
act.answerAlone=()=>{if(screen==='draw'&&mode==='randomOne'&&pair?.length===1&&!rolling)begin()};
act.rollBack=()=>{if(pairCounted)pair=null;drawRoom()};
act.rollProgress=()=>{
 const r=rollData(),{list,left,played}=rollStatus(r);
 const block=(name,group)=>`<section class="rollBlock"><b>${name} · ${group.length} 人</b><p>${group.map(esc).join('、')||'暂无'}</p></section>`;
 panel('第 '+r.round+' 轮 · 抽人进度',block('还没上场',left)+block('已经上场',list.filter(n=>r.used.includes(n)))+`<p class="note">本轮已上场 ${played} 人。${r.single?'每次只抽一名未上场的同学。':'人数为奇数时，最后一位同学会随机匹配一名陪赛同学。'}</p>`,btn('close','返回','primary'));
};
act.rollReset=()=>confirmBox('重置本轮','<p>所有人重新加入抽签池。名单和已完成的战报都会保留。</p>','开始新一轮',()=>{const r=rollData();r.used=[];r.round++;pair=null;save();drawRoom()});
act.rollSettings=()=>{rollForm={...rollData()};editRoll()};
function editRoll(){
 const r=rollForm,id=r.type==='id';
 panel(activeMode().name+' · 设置选手',`<div class="choices tabs">${rosterEntry('edit')}${btn('rollType','按学号','pick '+(id?'active':''),'id')}${btn('rollType','按姓名','pick '+(!id?'active':''),'names')}</div>
 ${id?`<div class="rollRange"><label>起始学号<input id="first" type="number" inputmode="numeric" min="1" max="999999" value="${esc(r.first)}"></label><label>结束学号<input id="last" type="number" inputmode="numeric" min="1" max="999999" value="${esc(r.last)}"></label></div>`:`<div class="spread"><label class="fieldTitle" for="rollNames">粘贴全班名单</label>${btn('useTeamList','读取两队名单','sm')}</div><textarea id="rollNames" rows="5" placeholder="每行一人，也可以用逗号分隔。重名请加学号区分。">${esc(r.names)}</textarea>`}
 <label class="fieldTitle" for="absent">本轮不参与的${id?'学号':'同学'}（选填）</label><input id="absent" placeholder="${id?'例如 3、8、12-14':'填写名单中的姓名，用逗号隔开'}" value="${esc(r.absent)}"><p class="infoLine" id="rollCheck" aria-live="polite"></p><p class="note">名单和进度仅保存在本机，不随课件导出。战报和导出的成绩会记录上场选手。修改名单时保留仍在名单内同学的进度。</p>`,btn('eraseRoll','清除名单','subtle')+'<i class="fill"></i>'+btn('close','取消')+btn('saveRoll','保存名单','primary'),{block:true});
 function validate(){
  if(id){r.first=$('#first').value;r.last=$('#last').value}else r.names=$('#rollNames').value;
  r.absent=$('#absent').value;
  try{const {list,skipped}=drawNames(r);$('#rollCheck').textContent=`共 ${list.length} 人参与抽签`+(skipped?`，合并了 ${skipped} 个重复姓名。重名请加学号。`:'');$('[data-do="saveRoll"]').disabled=false;return list}
  catch(err){$('#rollCheck').textContent=err.message;$('[data-do="saveRoll"]').disabled=true}
 }
 $$('#modal input,#modal textarea').forEach(el=>el.oninput=validate);validate();
 act.rollType=type=>{if(r.type===type)return;playCue('switch',type==='names');r.type=type;r.absent='';editRoll()};
 act.useTeamList=()=>{const names=S.teams.flatMap(t=>t.members.map(m=>m.name)).filter(Boolean);if(!names.length)return say('两队还没有填写姓名，请直接粘贴名单');$('#rollNames').value=names.join('\n');validate()};
 act.saveRoll=()=>{const list=validate();if(!list)return;
  const old=rollData(),keep=r.type===old.type,all=new Set(drawNames({...r,absent:''}).list);
  const edited=id||r.names!==old.names;
  const registered=edited&&S.classes?.find(c=>c.id===old.classId);
  if(registered)registered.progress={used:old.used,round:old.round,absent:old.absent};
  S.roll={...r,classTitle:edited?'':r.classTitle,classId:edited?'':r.classId,first:id?Number(r.first):1,last:id?Number(r.last):40,names:id?'':r.names,used:keep?old.used.filter(n=>all.has(n)):[],round:keep?old.round:1};
  if(!keep||pair?.some(n=>!list.includes(n)))pair=null;save();drawRoom();
 };
 act.eraseRoll=()=>confirmBox('清除抽签名单','<p>清除当前抽签名单和轮次，恢复为 1 至 40 号。已保存的班级、普通队伍和战报保留。</p>','清除',()=>{const cls=S.classes?.find(c=>c.id===S.roll?.classId);if(cls)delete cls.progress;S.roll={...defaultRoll(),single:!!r.single};pair=null;save();drawRoom()},editRoll,'bad');
}
act.roll=()=>{
 if(screen!=='draw'||rolling||modal.open)return;
 const r=rollData();if(!rollStatus(r).left.length){r.used=[];r.round++;save()}
 const pool=drawPool(r),old=pair;
 let result=nextPair(r);
 if(r.single&&old&&pool.length>1&&old[0]===result[0])result=[anyName(pool.filter(n=>n!==old[0]))];
 else if(!r.single&&old&&pool.length>2&&result.every(n=>old.includes(n))){
  const {guest,left}=rollStatus(r);const keep=guest?left[0]:result[0];result=shuffle([keep,anyName(pool.filter(n=>!old.includes(n)))]);
 }
 pairCounted=false;
 const cards=$$('.drawCard'),names=cards.map(card=>card.querySelector('strong'));
 const paint=values=>names.forEach((el,i)=>el.textContent=values[i]);
 const reveal=()=>{stopRolling();pair=result;drawRoom();play('join');$$('.drawCard').forEach((el,i)=>{el.classList.add('revealed');if(!lowFX())burst(el,i,22)})};
 if(lowFX())return reveal();
 cards.forEach(el=>el.classList.add('rolling'));
 $$('.drawRoom button:not([data-do="hall"])').forEach(b=>b.disabled=true);
 $('.rollNote').textContent=r.single?'正在抽取一位同学…':'正在抽取两位选手…';let n=0;
 rolling=setInterval(()=>{if(++n>17)return reveal();paint(sampleNames(pool,names.length));fitDrawNames();if(n%3===1)play('tick')},72);
};
act.enterPick=()=>{if(pair&&!rolling)home()};
act.nextPair=()=>{pair=null;pairCounted=false;draftFirst=S.nextFirst===1?1:0;drawRoom();act.roll()};
