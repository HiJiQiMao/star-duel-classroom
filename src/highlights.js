// Nonblocking feedback is confined to the upper half of a two-player score match.
const highlights=(()=>{
 let timer=0;
 function clear(){
  clearTimeout(timer);
  $('.match-banner')?.remove();
 }
 function announce(g,title,delay,p,gain,ultimate){
  clear();
  const host=$('.arena.ringMatch .skyline');
  if(!host||!title)return;
  timer=setTimeout(()=>{
   if(game!==g||!host.isConnected||!['play','closing'].includes(g.state))return;
   const node=document.createElement('div');
   node.className='match-banner '+(p?'c'+p.i:'collision');
   if(title==='反超比分'||title==='血量反超'){
    node.classList.add('reversal');
    if(ultimate&&[1,2].includes(theatre.currentMove(p.i)))node.classList.add('dash-call');
   }
   node.setAttribute('aria-hidden','true');
   node.innerHTML=`<div class="match-rush"><i></i><b>${title}</b><i></i></div>`+
    (p?`<div class="match-side"><span>${esc(matchLabel(p.i))}</span>　${g.finish==='hp'?`造成 ${gain} 伤害`:'+'+gain}</div>`:'');
   host.appendChild(node);
   timer=setTimeout(()=>node.remove(),p?1000:760);
  },lowFX()?0:Math.max(0,delay));
 }
 function eligible(g){return (g?.finish==='score'||g?.finish==='hp')&&g.sides.length===2&&['classic','random','solo'].includes(g.mode)}
 function score(g,p,gain,ult){
  if(!eligible(g))return;
  const rec=g.highlights||(g.highlights={first:null,lead:null,turned:null});
  const hp=g.finish==='hp',field=hp?'dealt':'score';
  if(hp)gain=p.log[p.log.length-1].damage;
  const diff=p[field]-g.sides[1-p.i][field],was=diff-gain;
  let title='';
  if(was<0)rec.lead=1-p.i;
  if(p[field]===gain&&diff===gain){rec.first=p.i;title=hp?'率先命中':'率先得分'}
  else if(was<0&&diff===0)title=hp?'血量追平':'追平比分';
  else if(diff>0&&rec.lead===1-p.i){rec.turned=p.i;title=hp?'血量反超':'反超比分'}
  if(diff>0)rec.lead=p.i;
  announce(g,title,(ult?665:535)*Math.min(1,S.rules.pace),p,gain,ult);
 }
 function clash(g,delay){if(eligible(g)&&g.reason!=='血量清零')announce(g,'双招碰撞',delay)}
 return {score,clash,clear};
})();
function decorateResult(r,winner){
 const rec=r.highlights;
 if(r.sides.length===2&&r.mode!=='pairs')$$('.results>section').forEach((el,i)=>{
  const p=r.sides[i],card=el.querySelector('.novaCard');if(!card)return;
  el.classList.add('match-result');const n=attempts(p),all=p.hits>0&&p.hits===r.goal&&n===r.goal;
  const honor=p.inactive?'未作答':winner===i&&rec?.turned===i?'逆转取胜':all?'全题命中':p.best>=3?'连对高手':rec?.first===i?r.finish==='hp'?'率先命中':'率先得分':p.hits>0?'精准命中':'';
  const awarded=el.querySelector('.cardStats');
  const heroName=card.querySelector('b')?.textContent||'';
  awarded.insertAdjacentHTML('afterbegin',`<div class="match-honor">${icon(winner===i?'trophy':'star')}<span>${honor||((i+1)+'P　'+esc(heroName))}</span></div>`);
  const hp=r.finish==='hp'||r.objective?.relayRule==='hp';
  awarded.insertAdjacentHTML('beforeend',`<div class="match-stat"><span><strong>${p.inactive?'–':p.hits+'<small> / '+n+'</small>'}</strong>答对题数</span><span><strong>${p.best}</strong>最高连对</span><span><strong>${hp?p.score:Math.floor(p.hits/3)}</strong>${hp?'答题分数':'释放大招'}</span></div>`);
 });
}
