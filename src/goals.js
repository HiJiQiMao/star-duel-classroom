// Keep unfinished input out of the live rules until the teacher confirms the dialog.
let goalDraft='',goalTouched=false;
function parseGoal(text,id){
 const s=String(text).normalize('NFKC').trim();
 if(!/^\d+$/.test(s))return null;
 const n=Number(s);
 return validGoal(n)&&n>=goalMinimum(id)?n:null;
}
function goalControl(title){
 const matching=mode==='pairs',unit=matching?'对':'题',key=goalKey(mode);
 const presets=mode==='randomOne'?[1,2,3,4,5,6,8,10,12,20]:[4,6,8,10,12,20];
 const shortcuts=presets.map(n=>btn('setRule',n+' '+unit,'pick goalPreset',key+':'+n)).join('');
 return `<section class="fieldrow goalField">
  <div class="goalHead">
   <div><b>${title}</b><small>自定义 ${goalMinimum(mode)}–${maxGoal} ${unit}</small></div>
   <div class="goalStepper">
    ${btn('stepGoal',icon('minus'),'goalStep','-1',`aria-label="减少一${unit}"`)}
    <label><input id="customGoal" aria-label="${matching?'自定义配对数':'自定义题数'}" inputmode="numeric" autocomplete="off" enterkeyhint="done" aria-describedby="goalHint" value="${esc(goalDraft)}"><span>${unit}</span></label>
    ${btn('stepGoal',icon('plus'),'goalStep','1',`aria-label="增加一${unit}"`)}
   </div>
  </div>
  <div class="choices goalChoices">${shortcuts}${btn('maxGoal','用满题库','pick fillGoal')}</div>
  <p id="goalHint" aria-live="polite"></p>
 </section>`;
}
function goalMessage(value,limit){
 const total=(options.chemScope&&mode!=='pairs'?chemistry.filtered(deck(),options):deck()).list.length;
 if(value===null)return `请输入 ${goalMinimum(mode)} 至 ${maxGoal} 之间的整数。`;
 if(!total)return '请先添加或恢复题库。';
 const actual=Math.min(value,limit);
 if(screen==='modes'){
  const n=partyCount(options),each=Math.min(value,Math.floor(total/n));
  return `题库共 ${total} 题 · 双人各 ${actual} 题 · 抢答共 ${Math.min(total,value)} 题 · ${n} 人 PK ${each?'各 '+each+' 题':'题量不足'}`;
 }
 if(mode==='pairs'){
  if(limit<2)return pairIssue(deck());
  return `有 ${limit} 个不同答案，${actual<value?'实际':''}每人消除 ${actual} 对。${actual*seatCount(options)>limit?'不同选手可能遇到相同的题。':''}`;
 }
 if(!limit){
  const seats=mode==='multi'?partyCount(options):2;
  return `${seats} 人至少需要 ${seats} 道题，请${options.chemScope?'多选单元或':''}换题库。`;
 }
 const label=mode==='randomOne'?'本次答':mode==='rush'?'抢答共':mode==='multi'?partyCount(options)+' 人各答':mode==='solo'?'你和星核守卫各答':'双方各答';
 const extra=mode==='randomOne'?'单人题数单独保存。':mode==='rush'?'双方共用同一套题。':mode==='grid'?'连线或棋盘满时提前结束。':mode==='tug'?'旗帜到达终点时提前结束。':'选手间的题目不重复。';
 return value>limit?`题库共 ${total} 题，实际按上限出题。${label} ${actual} 题。`:`${label} ${actual} 题。${extra}`;
}
function bindGoal(){
 const input=$('#customGoal'),hint=$('#goalHint'),minimum=goalMinimum(mode);
 const limit=capacity(deck(),options,mode);
 const fill=$('[data-do="maxGoal"]'),all=screen==='modes'?(options.chemScope?chemistry.filtered(deck(),options):deck()).list.length:limit;
 fill.disabled=all<minimum;fill.dataset.v=String(Math.min(maxGoal,all));
 const sync=()=>{
  const value=parseGoal(input.value,mode);
  input.setAttribute('aria-invalid',value===null);
  $('[data-do="saveRules"]').disabled=value===null;
  const practiceButton=$('[data-do="practiceSettings"]');
  if(practiceButton)practiceButton.disabled=value===null;
  $$('.goalStep').forEach(b=>b.disabled=value===(b.dataset.v==='1'?maxGoal:minimum));
  $$('.goalPreset').forEach(b=>{
   const active=value===Number(b.dataset.v.split(':')[1]);
   b.setAttribute('aria-pressed',active);b.classList.toggle('active',active);
  });
  hint.textContent=goalMessage(value,limit);
  hint.className=value===null?'goalError':value>limit||limit<minimum?'goalLimit':'';
 };
 input.oninput=()=>{goalTouched=true;goalDraft=input.value;sync()};
 input.onfocus=()=>input.select();
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();if(parseGoal(input.value,mode)!==null)act.saveRules();return}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();act.stepGoal(e.key==='ArrowUp'?1:-1)}
 };
 sync();
}
function setGoalDraft(value){
 const input=$('#customGoal');input.value=String(value);input.oninput();
}
act.stepGoal=step=>{
 const value=parseGoal(goalDraft,mode);
 setGoalDraft(clamp((value??requestedGoal(options,mode))+Number(step),goalMinimum(mode),maxGoal));
};
act.maxGoal=v=>setGoalDraft(v);
