// Preview the selected pair in the arena without replacing the draft or writing the roster.
function openSkillTrial(team,side){
 if(modal.open)return;
 const chips=team.map((hero,i)=>{
  const k=spellOf(hero);
  return `<button class="trial-chip" data-do="previewCast" data-v="${i}" style="--glow:${k.light};--edge:${k.color}"><i>${portrait(hero)}</i><span><strong>${esc(hero.name)}</strong><small>${esc(k.name)}</small></span></button>`;
 }).join('');
 const duo=`<button class="trial-chip clashChip" data-do="previewCast" data-v="2">${icon('bolt')}双人大招</button>`;
 const replay=`<button class="repeat-button" data-do="repeatCast">${icon('play')}再放一次</button>`;
 const close=()=>{theatre.clear();rally.stop();delete act.previewCast;delete act.repeatCast;dismiss()};
 const body=`<div class="dojoStage trialStage">${theatre.markup()}</div><div class="trial-rail">${chips}${duo}${replay}</div>`;
 panel(icon('bolt')+'英雄试招',body,'',{size:'trialDialog',close,tools:'<div class="trial-note" aria-live="polite"></div>'});
 theatre.mount(team,true);
 let pick=side;
 act.previewCast=v=>{
  pick=Number(v);theatre.rewind();
  for(const el of modal.querySelectorAll('[data-do=previewCast]'))el.setAttribute('aria-pressed',String(Number(el.dataset.v)===pick));
  const at=performance.now();
  for(let i=0;i<2;i++)if(pick===2||pick===i)theatre.strikeAt(i,true,at);
  const names=['','疾速突进','腾空连击','撼地爆发'];
  const motion=i=>names[theatre.currentMove(i)];
  $('.trial-note').textContent=lowFX()?'轻量模式 · 仅显示招式名':pick===2?motion(0)+'  ×  '+motion(1):motion(pick)+' · 不计分';
 };
 act.repeatCast=()=>act.previewCast(pick);
 act.previewCast(side);
}
