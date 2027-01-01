// The partners face a common destination. Their energy crosses the sky above
// the quiz; both answer boards stay independent and scores are revealed once.
const voyageDuo=(()=>{
 const rules=voyageRules,art=voyageArt;
 function arena(g){
  const v=g.voyage;
  const crew=v.heroes.map((h,i)=>{
   const k=spellOf(h);
   return `<div class="vWing wing${i}" style="--wingLight:${k.light};--wingColor:${k.color}">
    <div class="vPortrait ${h.img?'custom':h.id}">${h.img?portrait(h):''}</div>
    <div class="vIdentity">${chronicle.emblem(h)}<span><b>${esc(h.name)}</b><small>${i+1}P　${esc(v.names[i])}</small></span></div>
    <p class="vCrewLine"></p>
   </div>`;
  }).join('');
  return `<section class="vSkyline">${crew}
    <div class="vObjective" aria-live="polite">${art.globe(v.route)}<div class="vStars"><span id="vStarCount"></span><div id="vPath"></div><small id="vLamps"></small></div></div>
   </section>
   <div class="quizArea vPairQuiz">${g.sides.map(p=>`<section class="board c${p.i}" id="board${p.i}" aria-label="${p.i+1}P 答题区"></section>`).join('')}</div>
   <footer class="vPairNotice" aria-live="polite"></footer>`;
 }
 function refresh(g){
  const v=g.voyage,o=rules.objective(g),answer=g.phase==='answer';
  const synced=g.phase==='feedback'&&g.sides[0].log[v.step-1]?.sync;
  $('#vStarCount').innerHTML=icon('star')+`<b>${o.stars}</b><span> / ${o.need} 星</span>`;
  $('#vPath').innerHTML=art.voyagePath(o.stars/(o.need||1));
  $('#vLamps').innerHTML=`${rules.routes[v.route].name}　<span>星灯 × ${o.available}</span>`;
  const crew=$$('.vWing');
  for(const [i,h] of v.heroes.entries()){
   const entry=chronicle.get(h),item=g.sides[i].log[v.step-1];
   crew[i].classList.toggle('isReady',!!(answer&&v.pending[i]&&i!==v.helper));
   const line=crew[i].querySelector('.vCrewLine');
   line.textContent=answer?(v.helper!==-1?i===v.helper?'一起再试一次':'帮助搭档重新作答':v.pending[i]?'已交卷，等待搭档':entry?.line||'等待作答'):
    g.phase==='offer'?'等待援助选择':synced?(entry?.reply||'合击成功'):
    item?.missed?'已跳过':item?.right?skillTitle(h,v.tally.hits%4):item?.helpRight?'援助成功':'和搭档一起看看答案';
  }
 }
 function notice(content,kind=''){
  const footer=$('.vPairNotice');footer.className='vPairNotice '+kind;footer.innerHTML=content;
 }
 function resetCard(i){
  const card=$('#board'+i);card.className=`board c${i}`;card.scrollTop=0;return card;
 }
 function question(g){
  resetCard(0);resetCard(1);
  notice(`<span>${icon('spark')} 各自作答，两人提交后一起揭晓</span><span class="vKeyHelp">左侧 A S D F　·　右侧 J K L ;</span>`);
  refresh(g);showBatch(g.sides);
 }
 function wait(g,i,assist=false){
  const v=g.voyage,h=v.heroes[i],entry=chronicle.get(h),card=resetCard(i);
  card.classList.add('vWaiting');
  const head=assist?'请和搭档一起思考':'已交卷';
  const note=assist?'一起讨论另一侧的题目':`等待 ${2-i}P 提交后揭晓`;
  card.innerHTML=`<div class="vWaitText" style="--glint:${spellOf(h).light}">${chronicle.emblem(h)}<b>${head}</b><p>${note}</p>
   ${assist?`<span>${esc(entry?.reply||'一起加油')}</span>`:btn('vWithdraw',icon('restore')+'重新作答','sm',v.token+':'+i)}</div>`;
  refresh(g);
 }
 function retry(g){
  const v=g.voyage,i=v.helper;resetCard(i);wait(g,1-i,true);
  notice(`<span>${icon('spark')} 已使用星灯 · 两人一起重做 ${i+1}P 这道题，答对补 1 星</span>`,'vAssistNotice');
  showBatch([g.sides[i]]);refresh(g);
 }
 function offer(g){
  const v=g.voyage,i=v.pending[0].right?1:0;
  for(const side of [0,1]){
   const card=resetCard(side);card.classList.add('vWaiting');
   const h=v.heroes[side];
   card.innerHTML=`<div class="vWaitText" style="--glint:${spellOf(h).light}">${chronicle.emblem(h)}<b>${side===i?(v.pending[side].timeout?'时间到':'再想一想'):'点亮 1 星'}</b><p>${side===i?'可以和搭档再试一次':'你可以帮助另一位同学'}</p></div>`;
  }
  notice(`<span>${icon('spark')} 用 1 盏星灯，帮助 ${i+1}P 再答一次？</span><div>${btn('vRescue','直接揭晓','sm',v.token+':0')}${btn('vRescue','搭档援助','sm primary',v.token+':1')}</div>`,'vOffer');
  refresh(g);play('join');
 }
 function reviewCard(p,v){
  const i=p.i,q=p.log[v.step-1],card=resetCard(i);card.classList.add('vFeedback');
  if(q.missed){card.innerHTML=`<div class="vWaitText">${icon('next')}<b>本轮已跳过</b><p>不计入成绩或错题</p></div>`;return}
  const response=q.timeout?'未在限时内提交':q.chosen;
  const first=q.right?'首次答对 · +1 星':q.helpRight?'援助成功 · +1 星':q.timeout?'时间到':'再接再厉';
  const help=q.helpRight!=null?`<p class="${q.helpRight?'good':'oops'}"><b>搭档援助</b>${q.helpTimeout?'时间到':typeset(q.retry)}</p>`:'';
  card.innerHTML=`<div class="vFeedbackHead"><b>${i+1}P　${esc(v.names[i])}</b><strong class="${q.right||q.helpRight?'good':'oops'}">${icon(q.right||q.helpRight?'check':'restore')}${first}</strong></div>
   <div class="vFeedbackBody ${q.pic?'withArt':''}">${pictureSlot(q.pic)}<div><h3>${typeset(q.prompt)}</h3>
    <p class="${q.right?'good':'oops'}"><b>${q.right?'回答正确':'首次作答'}</b>${typeset(response)}</p>${help}
    ${q.chem?`<p class="${q.right?'good':'oops'}">${esc(chemistry.diagnose(q.chemErrors))}</p>${chemInput.equation(q.chem)}`:q.right?'':`<p class="good"><b>正确答案</b>${typeset(q.answer)}</p>`}${q.note?`<p class="vNote">${typeset(q.note)}</p>`:''}</div></div>`;
  if(q.pic)showArt(card,deck().images,q.pic);
 }
 function phase(g){
  if(g.phase==='offer')return offer(g);
  const v=g.voyage,added=v.tally.stars-v.previous.tally.stars,more=v.tally.available>v.previous.tally.available;
  const skipped=g.sides[0].log[v.step-1].missed;
  for(const p of g.sides)reviewCard(p,v);
  const final=v.step===g.goal;
  const message=skipped?'本轮跳过 · 已调整通关目标':added===3?'双星合击　+3 星'+(more?'　·　补充 1 盏星灯':''):added?`共同点亮 ${added} 星`:'一起看看正确答案';
  notice(`<span>${icon(added?'spark':'book')} ${message}</span>${btn('vNext',(final?'查看战报':'下一轮')+icon('right'),'primary',v.token)}`,'vRevealed');
  refresh(g);
  if(!skipped){
   const sync=added===3;
   if(added){
    play(sync?'wave':'match',Math.min(v.tally.sync+1,5));
    voyageArt.link(v,g.sides.map(p=>p.log[v.step-1]));
   }else play('wrong');
  }
 }
 return {arena,question,phase,refresh,wait,retry,resetCard};
})();
