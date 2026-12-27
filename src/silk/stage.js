// Opening, card selection, play and DIY are mutually exclusive phases of
// the same pausable clock. No board exists until the countdown completes.
function marquee(){
 return `<svg class="silkMarquee" viewBox="0 0 360 360" aria-hidden="true">
  <circle cx="180" cy="180" r="152" stroke-width="2"/><circle cx="180" cy="180" r="142" stroke-dasharray="1 10" stroke-linecap="round" stroke-width="5"/>
  <g>${idxList(12).map(i=>`<path transform="rotate(${i*30} 180 180)" d="M180 8q0 18 14 20-14 2-14 20 0-18-14-20 14-2 14-20Z"/>`).join('')}</g>
 </svg>`;
}
function openStage(g){
 g.phase='count';g.elapsed=0;g.limit=introLength;g.beat=null;
 const n=g.sides.length,roster=g.sides.map((p,i)=>studentLabel(p.classId?p.name:PEOPLE[p.look.person].name,`<em>${i+1}P</em>`)).join('');
 const line=p=>`<div class="silkEntrance tone${p.i}"><div class="silkStand">${avatar('intro-'+p.i,p.look,p.name)}</div></div>`;
 const group=items=>`<div class="silkWing" style="--group:${items.length}">${items.map(line).join('')}</div>`;
 const split=Math.ceil(n/2);
 const stage=`<div class="silkPrelude" data-count="${n}"><div class="silkEntrants">
  ${group(g.sides.slice(0,split))}<section class="silkDial"><span>STELLAR ATELIER</span><h2>${currentKind().title}</h2>
  <div class="silkDialFace">${marquee()}<b aria-live="polite" id="silkBeat"></b></div>
  ${action('Go','跳过倒计时','','silkSoft')}</section>${n>1?group(g.sides.slice(split)):''}</div>
  <div class="silkRollcall">${roster}</div></div>`;
 g.stageClass=(g.r.low?'silkLow ':'')+(g.rush?'silkRush':n===1?'silkSolo':n>2?'silkMany':'silkTwin');
 screenFrame('Play',g.header+stage,g.scenes.play,'silkOpening');
 for(const p of g.sides)renderModel($('#silk-intro-'+p.i),p.look);
 rally.warmCheers();g.since=performance.now();schedule(g);
}
function introTick(g,time){
 if(time>=introLength)return enterBoards(g);
 const n=Math.ceil((introLength-time)/1000),digit=$('#silkBeat');
 if(g.beat!==n){
  digit.textContent=n;g.beat=n;$('#silkClock').textContent='准备';
  if(!gentle())digit.animate?.([{transform:'scale(.8)',opacity:.35},{transform:'scale(1.08)',opacity:1,offset:.42},{transform:'scale(1)'}],{id:'silkCount',duration:420,easing:'ease-out'});
  play('tick');rally.studio(n);
 }
 g.timer=setTimeout(()=>schedule(g),Math.max(1,Math.ceil(introLength-time-(n-1)*1000)));
}
act.silkGo=()=>{if(match?.phase==='count'&&!match.paused&&!modal.open&&!document.hidden)enterBoards(match)};
function enterBoards(g){
 if(g!==match||g.phase!=='count')return;
 clearTimeout(g.timer);held.clear();rally.stop();
 if(g.r.kind==='awaken')return openCards(g);
 startPlay(g);
}
function startPlay(g){
 if(g!==match||g.paused||!['draft','count'].includes(g.phase))return;
 const n=g.sides.length;
 g.phase='play';g.elapsed=0;g.limit=g.r.timer?g.r.timer*1000:Infinity;
 // Only a real game consumes a draw and advances an ordered bank.
 if(g.r.order)desk.offset=(desk.offset+g.goal*(g.rush?1:n))%g.bank.list.length;
 markRoster(desk.turns,desk.names);
 const page=$('.silkPlay');
 page.classList.remove('silkOpening','silkDrawing');page.classList.add(...g.stageClass.split(' '));
 $('.silkPrelude,.silkDraft').remove();
 page.insertAdjacentHTML('beforeend',`<div class="silkLanes" data-count="${n}" style="--players:${n}">${g.rush?'<div class="silkShared tone0"></div>':''}${g.sides.map(p=>laneShell(p,g)).join('')}</div>`);
 for(const p of g.sides){renderModel($('#silk-seat-'+p.i),p.look);paintQuestion(g,p)}
 g.since=performance.now();play('go');rally.studio('go');schedule(g);
}
// Interference cards share the hero arena's targeting rules. Personal
// cards reward the next correct answer and never alter marks or grades.
const studioCards={
 trade:['移花接木','交换双方未作答的题','swap'],frost:['冰晶封印','随机冰封对方一项，点一下破冰','ice'],
 eye:['天眼排错','帮自己排除一个错项','eye'],shuffle:['选项乱序','打乱对方选项顺序','shuffle'],
 gift:['双份惊喜','下次答对，多得一件单品','gift'],star:['星光守护','下次答错保留连对次数','star'],
 garden:['花间来信','下次答对，优先获得蝶翼或萌宠','garden'],flight:['云端来信','下次答对，优先获得机翼或战机','flight']
};
function studioIcon(key){
 const id=studioCards[key][2],path=chaosGlyphs[key==='frost'?'frost':key];
 return path?`<svg class="ico" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="${path}"/></svg>`:id==='gift'?icon('gift'):silkSymbol(id==='star'?'shine':id);
}
const eligibleTile=q=>q&&!compound(q)&&q.kind!=='整题截图'&&q.options.length>=2;
function cardOptions(g,p){
 const rival=g.sides[1-p.i],pool=[];
 if(canTradeTasks(p,rival))pool.push('trade');
 if(rival.questions.some(eligibleTile))pool.push('frost','shuffle');
 if(p.questions.some(eligibleTile))pool.push('eye');
 // Always offer a positive card, including for all-numeric banks.
 const friendly=shuffle(['gift',g.goal>1?'star':'garden','flight',...(g.goal>1?['garden']:[])]);
 return shuffle([...shuffle(pool).slice(0,2),...friendly.slice(0,Math.max(1,3-pool.length))]);
}
function openCards(g){
 g.phase='draft';g.limit=6000;g.elapsed=0;
 $('.silkPlay').classList.add('silkDrawing');
 $('.silkPrelude').outerHTML=`<div class="silkDraft">${g.sides.map(p=>{
  p.offers=cardOptions(g,p);
  return `<section class="tone${p.i}" id="silkPack${p.i}"><h2>${esc(p.name)} · 选一张觉醒卡</h2><div>${p.offers.map((key,j)=>action('SelectCard',studioIcon(key)+`<b>${studioCards[key][0]}</b><small>${studioCards[key][1]}</small>`,p.i+':'+j,'silkMagic','data-card="'+key+'"')).join('')}</div><p>6 秒后自动抽取</p></section>`;
 }).join('')}</div>`;
 g.since=performance.now();rally.studio('ready');schedule(g);
}
function receiveCard(p,key){
 if(p.power||!p.offers.includes(key))return;
 p.power=key;
 const pack=$('#silkPack'+p.i);
 for(const b of pack.querySelectorAll('button')){b.disabled=true;b.setAttribute('aria-pressed',String(b.dataset.card===key))}
 pack.querySelector('p').textContent='已获得「'+studioCards[key][0]+'」';
}
act.silkSelectCard=(v,b)=>{
 const g=match,[i,j]=v.split(':'),p=g?.sides[i];
 if(!p||g.paused||modal.open||g.phase!=='draft'||document.hidden||!b?.isConnected||p.power)return;
 if(currentTime(g,performance.now())>=g.limit)return autoCards(g);
 receiveCard(p,p.offers[j]);
 if(g.sides.every(s=>s.power))startPlay(g);
};
function autoCards(g){
 for(const p of g.sides)if(!p.power)receiveCard(p,p.offers[Math.floor(Math.random()*p.offers.length)]);
 startPlay(g);
}
function showPower(p){
 const lane=laneAt(p);lane.querySelector('.silkPower')?.remove();
 if(p.phase!=='answer'||!p.power)return;
 const [name,note]=studioCards[p.power],auto=['gift','star','flight','garden'].includes(p.power);
 const button=action('Power',studioIcon(p.power)+`<span>${name}<small>${auto?'自动生效':'点我使用'}</small></span>`,p.i+':'+p.stamp,'silkPower',`title="${note}" aria-label="${name}，${note}"${auto?' disabled':''}`);
 lane.querySelector('.silkRunway').insertAdjacentHTML('beforeend',button);
}
act.silkPower=(v,b)=>{
 const [i,stamp]=v.split(':'),g=match,p=g?.sides[i];
 if(!p||g.phase!=='play'||g.paused||modal.open||document.hidden||!b?.isConnected||!p.power||p.stamp!==+stamp||p.phase!=='answer')return;
 const foe=g.sides[1-p.i],key=p.power,t=currentTime(g,performance.now());
 if(t>=g.limit)return endPlay(g,'时间到');
 if(key!=='eye'&&foe.phase!=='answer')return say('等对方开始答题再用，卡片已保留');
 const other=foe.questions[foe.index],q=p.questions[p.index];
 if(key==='trade'){
  if(!canTradeTasks(p,foe)||p.excluded||foe.excluded||sealAlive(p.seal,p,t)||sealAlive(foe.seal,foe,t))return say('双方需在未作答、未提示的不同题目上换题，卡片已保留');
  stopVoice();tradeTasks(p,foe);held.clear();
  for(const s of g.sides){s.stamp++;s.tilePage=0;paintQuestion(g,s)}
 }else if(key==='frost'){
  const seal=sealOption(other,foe.stamp,t,foe.excluded);
  if(!seal)return say('请等对方进入有两个可选项的单选或判断题，卡片已保留');
  foe.seal=seal;
 }else if(key==='eye'){
  if(!eligibleTile(q))return say('请在单选或判断题上用，卡片已保留');
  const wrong=shuffle(q.options.map((v,j)=>j).filter(j=>q.options[j]!==q.answer));
  p.excluded=new Set(wrong.slice(0,1));
  const option=laneAt(p).querySelectorAll('.silkOption');
  for(const tile of option)if(p.excluded.has(+tile.dataset.v.split(':')[1])){tile.disabled=true;tile.classList.add('silkExcluded')}
  if(p.excluded.has(p.seal?.index)){p.seal=null;drawSeal(laneAt(p),null,p,t)}
 }else if(key==='shuffle'){
  if(!eligibleTile(other))return say('请等对方进入单选或判断题，卡片已保留');
  const area=laneAt(foe).querySelector('.silkAnswers'),a=[...area.children],next=shuffle(a);
  if(a.every((btn,i)=>btn===next[i]))next.push(next.shift());
  area.append(...next);held.clear();
 }else return;
 p.power=null;showPower(p);play('skill');say(studioCards[key][0]+' · '+(key==='frost'?'点一下破冰，再点作答':studioCards[key][1]));schedule(g);
};
function refreshSeal(p,now){
 if(!p.seal)return Infinity;
 if(p.phase!=='answer'||!sealAlive(p.seal,p,now))p.seal=null;
 drawSeal(laneAt(p),p.seal,p,now);
 return p.seal?(p.seal.end-now)%1000||1000:Infinity;
}
