// One shared hand. Participant order is local to this round, independent of roll call.
const bombPasses={random:'随机轮换',order:'按顺序',choose:'指定下一位'};
const bombTimes=[0,15,30,45,60,90,120,180];
const bombTimeLabel=v=>v?v+' 秒':'随机 30–60 秒';
function bombSources(){
 const r=numberRange(),rows=[{id:'numbers',label:`学号 · ${r.first}–${r.last} 号`,names:()=>r.list}];
 for(const c of S.classes||[])rows.push({id:'c:'+c.id,label:'姓名 · '+c.label,classId:c.id,names:()=>presentNames(c)});
 const seen=new Set();
 for(const set of [S.groups,...(S.groupSets||[])]){
  if(!set?.length)continue;
  const id=groupSource(set),c=(S.classes||[]).find(x=>x.id===id);
  if(seen.has(id)||id&&!c)continue;
  seen.add(id);
  const numbered=id?null:presentNumberGroups(set,r);
  rows.push({id:'g:'+id,label:'小组 · '+(c?.label||(numbered?'学号分组':'自定义分组')),classId:id||undefined,groups:true,numbered:!!numbered,
   names:()=>(numbered||set.filter(g=>presentGroup(g).members.length)).map(g=>g.name)});
 }
 return rows;
}
function bombOptions(){
 ensureClassroomMeta();ensureRewards();
 const settings=S.bombSettings||{},sources=bombSources();
 const source=sources.find(s=>s.id===settings.source)||sources.find(s=>s.id==='c:'+S.lastClass)||sources[0];
 const pass=Object.prototype.hasOwnProperty.call(bombPasses,settings.pass)?settings.pass:'random';
 const time=bombTimes.includes(settings.time)?settings.time:0;
 // A removed preset must never silently turn into a different punishment.
 const penalty=settings.penalty==null?null:S.rewards.lose.includes(settings.penalty)?settings.penalty:false;
 return {sources,source,list:source.names(),pass,time,penalty};
}
function bombReady(options=bombOptions(),quiet=false){
 const {list,source}=options;
 const msg=list.length<2?`至少需要${source.groups?'两个在场小组':'两名在场学生'}`:new Set(list.map(norm)).size!==list.length?'有重名，请先区分或改用学号':'';
 if(msg&&!quiet)say(msg);
 return !msg;
}
function bombLobby(){
 stopRolling();
 const opts=bombOptions(),{sources,source,list,pass,time,penalty}=opts,d=S.rules.chemScope?chemistry.filtered(deck(),S.rules):deck(),goal=questionCount();
 const penalties=[...new Set(S.rewards.lose)],ready=bombReady(opts,true);
 const soundHint=window.AudioContext||window.webkitAudioContext?'':'此环境不支持鼓声，请看鼓槌和倒计时。';
 const row=(label,body,help='')=>`<div class="expSetting"><b>${label}</b><div class="expRoster">${body}</div>${help?`<small>${help}</small>`:''}</div>`;
 const pick=(id,label,glyph,items,value)=>`<label class="expControl">${icon(glyph)}<select id="${id}" aria-label="${label}">${items.map(([v,t])=>`<option value="${esc(String(v))}"${v===value?' selected':''}>${esc(t)}</option>`).join('')}</select>${icon('down')}</label>`;
 const prefs={source:source.id,pass,time,penalty};
 const settings=(key,v)=>{prefs[key]=v;S.bombSettings=prefs;saveSelection()};
 setView('party',`<div class="stage partyLobby expeditionLobby bombLobby">${flowerPaint()}${partyVariantHeader()}
 <div class="expPanel"><section class="bombPoster">
  ${flowerLandscape()}${flowerPoster()}
  <div class="flowerTitle"><h1>击鼓传花</h1>
  <p>答对传花，答错继续答。<br>鼓停前全班答对 <b>${goal}</b> 题就过关！</p></div>
 </section>
 <section class="expForm">
 ${row('题库',`<button class="expControl" data-do="library">${icon('book')}<strong>${esc(d.name)}</strong><small>${d.list.length} 题</small>${icon('right')}</button>`)}
 ${row('参与者',pick('bombSource','参与者','people',sources.map(s=>[s.id,s.label]),source.id)+(source.id==='numbers'||source.numbered?btn('bombRange','设置学号','expRange'):''),ready?`在场 ${list.length} ${source.groups?'组':'人'} · 本局不计入总榜`:list.length<2?'至少需要两名学生或两个在场小组':'有重名，请区分或改用学号')}
 ${row('传花方式',pick('bombPass','传花方式','swap',Object.entries(bombPasses),pass))}
 ${row('限时',pick('bombTime','限时','clock',bombTimes.map(v=>[v,bombTimeLabel(v)]),time),soundHint)}
 ${row('全班目标',`<label class="expControl">答对 <input type="number" min="1" max="${Math.min(maxGoal,d.list.length)}" value="${goal}" id="bombGoal" aria-label="完成传花题数" inputmode="numeric" ${goal?'':'disabled'}> 题</label>`)}
 ${row('趣味惩罚',pick('bombPrize','趣味惩罚','star',[[-2,'不启用'],[-1,'从已有惩罚随机抽取'],...penalties.map((t,i)=>[i,t])],penalty===false?-2:penalties.indexOf(penalty))+btn('editRewards','编辑','expRange','bomb'),'鼓停后可揭晓或跳过。答题反馈和选人时停表。')}
 ${btn('partyStart',icon('play')+'开始击鼓传花','primary expStart','',ready&&goal?'':'disabled')}
 </section></div></div>`);
 $('#bombSource').onchange=e=>{settings('source',e.target.value);bombLobby()};
 $('#bombPass').onchange=e=>settings('pass',e.target.value);
 $('#bombTime').onchange=e=>settings('time',+e.target.value);
 $('#bombPrize').onchange=e=>{const i=+e.target.value;settings('penalty',i===-2?false:penalties[i]??null)};
 $('#bombGoal').onchange=e=>{
  const limit=Math.min(maxGoal,d.list.length),n=Number(e.target.value);
  S.rules.bombGoal=clamp(Number.isInteger(n)&&n?n:goal,1,limit);saveSelection();
  e.target.value=S.rules.bombGoal;$('.bombPoster b').textContent=S.rules.bombGoal;
 };
}
act.bombRange=()=>editNumberRange('击鼓传花',()=>{dismiss();bombLobby()});
const bombHolder=g=>g.bomb.list[g.bomb.index];
function bombNext(b){
 if(b.pass==='order')return (b.index+1)%b.list.length;
 if(!b.pool.length){
  b.pool=shuffle(idxList(b.list.length));
  const end=b.pool.length-1;
  if(b.pool[end]===b.index)[b.pool[0],b.pool[end]]=[b.pool[end],b.pool[0]];
 }
 return b.pool.pop();
}
function bombArena(g,{list,source,pass,time,penalty}){
 const seconds=time||30+Math.floor(Math.random()*31);
 const b=g.bomb={list,label:source.label,classId:source.classId,byId:source.id==='numbers',pass,seconds,penalty,index:-1,pool:[],passes:0,beats:0,beatAt:0,groups:!!source.groups,remaining:seconds*1000};
 b.index=bombNext(b);g.limit=b.remaining;g.finish='bomb';
 setView('arena',`<div class="stage arena kinetic ringMatch arena-boss arena-bomb">${flowerPaint()}<div class="skyline">
 <div class="arenaBar"><div class="ringTitle">${mark}<b>击鼓传花</b><i>${bombPasses[pass]}</i></div><div class="tools">${btn('pause',icon('pause')+'暂停','toolbar-btn helpbtn')}${toolsBar(false)}</div></div>
 <div class="bombRun">
  ${flowerLandscape()}<div class="bombFuse" aria-hidden="true"><i></i></div>
  <div class="bombTimer">${festivalDrum()}<b id="clock" role="timer" aria-label="剩余时间">${fmtTime(seconds)}</b></div>
  <div class="flowerTrack">
   <div class="flowerSide flowerFrom"><small id="flowerLastLabel"></small><b id="flowerLast"></b></div>
   <div class="flowerNow">
    <div class="flowerToken">${silkFlower()}</div>
    <small id="bombTurn"></small><strong id="bombName" aria-live="polite"></strong>
   </div>
   <div class="flowerSide flowerTo"><small id="flowerNextLabel"></small><b id="flowerNext"></b></div>
  </div>
  <div class="flowerScore"><small>全班答对</small><strong id="bombHits"></strong><span id="bombCount"></span></div>
 </div>
 </div><div class="quizArea"><section class="board c0" id="board0" aria-label="传花答题区"></section></div>
 <div class="countdown launch flowerIntro">${flowerLandscape()}<div class="readyLabel">击鼓传花</div>
 <div class="readyHint">第一位接花 · ${esc(bombHolder(g))}</div>
 <div class="flowerCount">${festivalDrum()}<b id="count" role="timer">3</b></div>
 <p>答对传花，鼓停前全班答对 ${g.goal} 题就过关！</p>
 ${btn('startNow','跳过倒计时 '+icon('next'),'readyGo')}</div></div>`);
}
function flowerIntroBeat(n){
 const count=$('#count');
 count.textContent=n||'开始';
 flowerStrike(3-n,true);
 move(count,[{transform:'scale(1.3)',opacity:.5},{transform:'scale(.93)',opacity:1,offset:.56},{transform:'none'}],280);
}
function flowerFreeze(paused){
 const node=$('.bombRun');
 node?.classList.toggle('frozen',paused);
 // Also hold a handoff in mid-flight when the teacher pauses.
 for(const a of node?.getAnimations?.({subtree:true})||[])if(paused)a.pause();else a.play();
}
function flowerScatter(final){
 if(lowFX())return;
 const host=$('.flowerToken');
 if(!host?.animate)return;
 const n=final?16:8;
 for(let i=0;i<n;i++){
  const e=document.createElement('i'),angle=Math.PI*2*i/n,r=(final?135:62)+i%3*16;
  e.className='silkPetal';host.append(e);
  const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
  const a=move(e,[{opacity:0,transform:'scale(.4)'},{opacity:1,offset:.24},
   {transform:`translate(${x}%,${y}%) rotate(${i*71}deg)`,opacity:.95,offset:.62},
   {transform:`translate(${x*1.4}%,${y+55}%) rotate(${i*71+62}deg)`,opacity:0}],final?840:605);
  a.onfinish=()=>e.remove();
 }
}
function bombFuse(g,value){
 $('.bombFuse i').style.transform=`scaleX(${value/g.bomb.seconds})`;
 $('.bombRun').classList.toggle('hurry',value<=10);
}
function bombHud(g){
 const b=g.bomb,hits=g.sides[0].hits;
 $('#bombHits').textContent=`${hits} / ${g.goal}`;
 $('#bombCount').textContent=`已传 ${b.passes} 次`;
}
function flowerPosition(g,previous){
 const b=g.bomb,first=!b.passes,final=g.sides[0].hits+1===g.goal;
 if(previous?.right)b.previous=previous.player;
 $('#flowerLastLabel').textContent=first?'本局参与':'上一位';
 $('#flowerLast').textContent=first?b.list.length+(b.groups?' 组':' 人'):b.previous;
 $('#flowerNextLabel').textContent=final?'最后一题':'下一位';
 $('#flowerNext').textContent=final?'答对过关':b.pass==='choose'?'待指定':b.pass==='order'?b.list[(b.index+1)%b.list.length]:'随机抽取';
 $('#bombTurn').textContent=previous&&!previous.right?'继续作答':'持花答题';
 const name=$('#bombName');
 name.textContent=bombHolder(g);
 name.title=bombHolder(g);
 name.classList.toggle('longHolder',name.textContent.length>4);
 if(!previous?.right||lowFX())return;
 // The old name is now on the left. Move the silk flower from there to the new holder.
 const token=$('.flowerToken');
 move(token,[{transform:'translate(var(--flower-x),var(--flower-y)) rotate(-85deg) scale(.67)'},{transform:'translate(-10vw,-12%) rotate(-28deg) scale(1.12)',offset:.47},
  {transform:'translate(0,6%) rotate(8deg) scale(.93)',offset:.83},{transform:'none'}],505,'ease-in-out');
 move(name,[{opacity:.45,transform:'translateX(14%)'},{opacity:1,transform:'none'}],290);
 flowerScatter(false);
}
function bombQuestion(g){
 g.phase='answer';g.advanceAt=null;g.last=-1;
 const p=g.sides[0],previous=p.log[p.log.length-1];
 flowerPosition(g,previous);bombHud(g);showQuestion(p);
 g.limit=g.elapsed+g.bomb.remaining;
 g.bomb.beatAt=g.elapsed;
 // Do not charge the receiving pupil for building the board or loading an image.
 if(g.state==='play')g.start=performance.now()-g.elapsed;
 flowerBeat(g);
}
function resolveBomb(g,p,board,st){
 const b=g.bomb,q=p.log[p.log.length-1];
 b.remaining=g.limit-g.elapsed;g.limit=Infinity;g.phase='wait';
 $('#clock').textContent=fmtTime(Math.ceil(b.remaining/1000));$('#bombTurn').textContent='反馈中 · 停表';
 flowerAudio.stop();
 if(q.right){flowerAudio.chime(p.hits===g.goal);st.textContent=p.hits===g.goal?'传花完成！':'答对了，传花！'}
 else{play('wrong');p.questions.push(p.questions[p.log.length-1]);st.textContent='答错了，继续作答'}
 board.querySelector('.bombTrack i').style.transform=`scaleX(${p.hits/g.goal})`;
 bombHud(g);g.advanceAt=g.elapsed+(q.right?700:1650)*S.rules.pace;
 if(p.hits===g.goal)return closeRound('传花完成');
 wakeClock(g);
}
function advanceBomb(g){
 if(g.phase!=='wait'||g.elapsed<g.advanceAt)return;
 const b=g.bomb,log=g.sides[0].log;
 if(log[log.length-1].right){
  if(b.pass==='choose'){
   g.phase='handoff';g.advanceAt=null;return pauseForPanel(()=>bombPick(g));
  }
  b.index=bombNext(b);b.passes++;
 }
 bombQuestion(g);
}
function bombPick(g){
 const b=g.bomb,choices=idxList(b.list.length).filter(i=>i!==b.index);
 studentPicker({list:choices.map(i=>b.list[i]),byId:b.byId,title:'指定下一位 · 已停表',note:'花在 '+bombHolder(g)+' 手中，选好后恢复计时。',tag:()=>'',close:pausePanel,onPick:i=>{
  if(game!==g||g.phase!=='handoff'||g.state!=='paused')return;
  b.index=choices[i];b.passes++;bombQuestion(g);act.resume();
 }});
}
function bombPause(g){
 panel(icon('pause')+'传花暂停',`<p>${esc(bombHolder(g))} 持花 · 已答对 ${g.sides[0].hits} / ${g.goal} 题</p><p class="note">提前结算不会触发惩罚。</p>`,btn('quit','退出')+btn('end','提前结算')+'<i class="fill"></i>'+btn('resume',g.phase==='handoff'?'指定下一位':'继续传花','primary'),{block:true,close:act.resume});
}
function bombBurst(g){
 const b=g.bomb,items=S.rewards.lose;
 b.draw=b.penalty===null?items[Math.floor(Math.random()*items.length)]:b.penalty;
 flowerAudio.stop();flowerStrike(b.beats,true);
 bombFuse(g,0);$('#bombTurn').textContent='鼓停 · 花落';$('.bombRun').classList.add('landed');
 flowerScatter(true);
 $$('#board0 button').forEach(el=>el.disabled=true);g.advanceAt=g.elapsed+950;
}
function bombDuration(g){
 const b=g.bomb,remaining=g.phase==='answer'?Math.max(0,g.limit-g.elapsed):b.remaining;
 return Math.max(0,b.seconds*1000-remaining);
}
function bombObjective(g){
 const {seconds,passes}=g.bomb;
 return {seconds,passes,defused:g.sides[0].hits===g.goal,holder:bombHolder(g)};
}
function bombResult(r,draw){
 const won=r.objective.defused,bad=reportIndex(r).wrong.length;
 setView('result',`<div class="stage result expResult bombResult">${flowerPaint()}<div class="topbar">${mast()}${ornament('击鼓传花战报')}${toolsBar(false)}</div>
 <div class="winnerLine">${laurel()}<h1>${resultTitle(r)}</h1>${laurel()}</div><div class="subtitle">${esc(r.sides[0].name)} · ${resultDetail(r)} · 作答 ${r.seconds} 秒</div>
 <section class="bombRecap">${flowerLandscape()}${won?flowerPoster():silkFlower()}<div class="flowerFinish">
 <h2>${won?'全班达成目标':(r.reason==='时间到'?'花落谁家':'当前持花人')}</h2>
 <strong>${won?'答对 '+r.sides[0].hits+' 题':esc(r.objective.holder)}</strong><div id="bombReveal">${draw?btn('bombReveal','揭晓趣味惩罚','primary')+btn('bombSkip','跳过'):'本局不计入总榜'}</div></div></section>
 <div class="recap">${btn('review','逐题回顾')}${lectureButton(r)}${bad?btn('retry','错题重练 · '+bad):''}${btn('exportCSV','导出成绩')}</div>
 <div class="recap mainActions">${btn('hall','模式大厅')}${btn('home','击鼓传花设置')}${btn('again','再来一局','primary')}</div></div>`);
 // Only the current result screen retains the draw. Never persist it in history or CSV.
 if(draw)$('#bombReveal').draw=draw;
 if(won){play('win');if(!lowFX())victoryShower(42)}
}
act.bombReveal=()=>{const el=$('#bombReveal');if(el?.draw)el.textContent=el.draw};
act.bombSkip=()=>{const el=$('#bombReveal');if(el)el.textContent='本次已跳过'};
