// Per-seat state is local to the current question. Use the same stamped
// dispatch as the existing number pad, including in rush and practice.
const chemInput=(()=>{
 const labelFor=c=>chemistry.labels[c.level];
 function key(s,title,value,css='',attrs=''){
  const attr=s.action==='prepChem'?'data-chem="'+value+'"':'data-do="'+s.action+'" data-v="'+s.i+':'+value+':'+s.stamp+'"';
  return `<button type="button" class="mixKey ${css}" ${attr} ${attrs} ${s.disabled?'disabled':''}>${title}</button>`;
 }
 const keyboard=(s,k)=>s.hints?' data-shortcut="'+k+'"':'';
 const switchKey=s=>s.i?'U':'Q';
 const balanceHint=s=>s.condition+(s.hints?' · 数字改系数，'+switchKey(s)+' 换项，回车提交':' · 点系数修改，1 可保留');
 const labelSize=t=>t.length>9?' chemXL':t.length>6?' chemLong':'';
 function picker(q,p,s){
  const c=q.chem,level=c.level,base=level==='basic',pages=Math.ceil(q.options.length/8);
  const chosen=p.picks.map(j=>q.options[j]);
  const hint=base?'选出生成物':level==='challenge'?'选生成物，点条件后配平':'先选生成物，再点条件提交';
  const help=s.hints&&q.options.length>4?`<small class="chemSwitch">${switchKey(s)} 换组</small>`:'';
  const stepper=pages>1?`<div class="chemPages">${key(s,'‹','prev','chemPage','aria-label="上一页物质"')}<b>${s.page+1}/${pages}</b>${key(s,'›','next','chemPage','aria-label="下一页物质"')}</div>`:'';
  const products=q.options.slice(s.page*8,s.page*8+8).map((v,i)=>{
   const n=s.page*8+i,on=p.picks.includes(n);
   return key(s,`<span>${esc(v)}</span><i aria-hidden="true">✓</i>`,n,'chemProduct'+labelSize(v)+(on?' marked':''),'aria-pressed="'+on+'"'+(Math.floor(n/4)===(p.tilePage||0)&&s.hints?keyboard(s,s.hints[n%4]):''));
  }).join('');
  const controls=base?key(s,'提交答案','ok','chemSubmit'):c.menu.map((v,j)=>
   key(s,esc(v),'c'+j,'chemCondition'+labelSize(v)+(v===chemFormula.normal?' chemNone':''),'aria-label="'+esc(v)+(level==='challenge'?'，进入配平':'，提交答案')+'"'+keyboard(s,j+1))).join('');
  return `<div class="chemInfo${chosen.length?' hasPicks':''}"><b>${labelFor(c)}</b><output aria-live="polite">${chosen.length?esc(chosen.join(' + ')):hint}</output>${base?'':'<small class="chemNextStep">'+(level==='challenge'?'点条件去配平':'点条件提交')+'</small>'}${help}${stepper}${key(s,'清空','clear','chemClear')}</div>
  <div class="chemTiles">${products}</div>
  <div class="chemLower ${base?'chemBasic':''}">${base?'':`<small>条件<br>${level==='challenge'?'配平':'提交'}</small>`}<div class="chemMenu">${controls}</div></div>`;
 }
 function balance(q,p,s){
  const left=q.chem.left.map(x=>x.label),right=p.picks.map(i=>q.options[i]);
  const formula=[...left,...right].map((name,i)=>{
   const op=i===left.length?'＝':i?'+':'';
   return `<span class="chemTerm">${op?'<b>'+op+'</b>':''}${key(s,String(s.numbers[i]||'＿'),'n'+i,'chemNumber'+(i===s.at?' marked':''),'aria-label="'+esc(name)+' 的系数" aria-pressed="'+(i===s.at)+'"')}${esc(name)}</span>`;
  }).join('');
  return `<div class="chemInfo"><b>配平</b><output>${esc(balanceHint(s))}</output>${key(s,'返回','back','chemClear')}</div>
   <div class="chemFormula">${formula}</div><div class="chemPad">${[1,2,3,4,5,6,7,8,9,0].map(n=>key(s,n,'d'+n,'chemDigit')).join('')}${key(s,'⌫','del','chemDigit','aria-label="退格"')}${key(s,'提交','ok','chemSubmit')}</div>`;
 }
 function panel(q,p,action,disabled=false,hints=null){
  p.picks=[];p.tilePage=0;
  const s=p.reaction={action,i:p.i,stamp:p.stamp,page:0,disabled,hints};
  return `<div class="mixInput chemInput" data-level="${q.chem.level}">${picker(q,p,s)}</div>`;
 }
 // Number row / keypad select conditions in display order. In the second
 // step they enter coefficients. Q / U cycles product groups or coefficients.
 function shortcut(q,p,code){
  const s=p.reaction,next=code==='KeyQ'||code==='KeyU';
  if(!s||s.disabled||p.stamp!==s.stamp)return '';
  if(code==='Enter'||code==='NumpadEnter')return 'ok';
  if(next)return s.numbers?'n'+((s.at+1)%s.numbers.length):'group';
  if(code==='Backspace'||code==='Delete')return s.numbers?'del':'clear';
  if(!/^(?:Digit|Numpad)\d$/.test(code))return '';
  const n=+code.slice(-1);
  if(s.numbers)return 'd'+n;
  return q.chem.level!=='basic'&&n>0&&n<=q.chem.menu.length?'c'+(n-1):'';
 }
 function pick(q,p,k,root){
  const s=p.reaction,c=q.chem,box=root.querySelector('.chemInput');
  if(!s||!box||s.disabled||s.stamp!==p.stamp||box.dataset.locked)return;
  const picked=()=>p.picks.map(i=>q.options[i]);
  const warn=text=>{box.querySelector('output').textContent=text};
  const pageCount=Math.ceil(q.options.length/8);
  function refresh(){
   box.classList.toggle('isBalancing',!!s.numbers);
   box.innerHTML=s.numbers?balance(q,p,s):picker(q,p,s);
  }
  if(s.numbers){
   if(k==='back'){s.numbers=null;refresh();return}
   if(k==='ok'){
    if(s.numbers.some(x=>!Number(x)))return warn('系数须为正整数，1 可保留');
    return chemistry.answer(q,picked(),s.condition,s.numbers);
   }
   if(/^n\d+$/.test(k)&&+k.slice(1)<s.numbers.length){
    s.at=+k.slice(1);s.replace=true;
   }else if(/^d\d$/.test(k)||k==='del'){
    let str=s.numbers[s.at];
    if(k==='del')str=str.slice(0,-1);
    else{
     if(s.replace)str='';
     if(str.length>=3||!str&&k==='d0')return warn('系数为 1 至 999 的整数');
     str+=k.slice(1);
    }
    s.replace=false;s.numbers[s.at]=str;
   }else return;
   box.querySelectorAll('.chemNumber').forEach((b,i)=>{
    b.textContent=s.numbers[i]||'＿';b.classList.toggle('marked',i===s.at);b.setAttribute('aria-pressed',String(i===s.at));
   });
   warn(balanceHint(s));return;
  }
  if(k==='group'||k==='next'||k==='prev'){
   if(k==='group'){
    p.tilePage=(p.tilePage+1)%Math.ceil(q.options.length/4);s.page=Math.floor(p.tilePage/2);
   }else{s.page=(s.page+(k==='next'?1:-1)+pageCount)%pageCount;p.tilePage=s.page*2}
   refresh();
   if(k==='group'){
    box.querySelectorAll('.chemProduct').forEach((b,i)=>b.classList.toggle('keyFocus',Math.floor(i/4)===p.tilePage%2));
    if(c.level!=='basic')warn((picked().join(' + ')||'选生成物')+' · 按 1–6 选条件');
   }
   return;
  }
  if(/^c\d+$/.test(k)||k==='ok'){
   if(!p.picks.length)return warn('请先选择生成物');
   if(k==='ok'&&c.level!=='basic')return warn(s.hints?'请点条件，或按对应数字 1–'+c.menu.length:'请点下方的反应条件');
   const condition=c.level==='basic'?c.condition:c.menu[+k.slice(1)];
   if(!condition)return;
   if(c.level!=='challenge')return chemistry.answer(q,picked(),condition);
   s.condition=condition;s.at=0;s.replace=true;s.numbers=Array(c.left.length+p.picks.length).fill('1');
   refresh();return;
  }
  if(k==='clear')p.picks.length=0;
  else if(/^\d+$/.test(k)&&q.options[+k]!=null){
   const i=+k,pos=p.picks.indexOf(i);
   if(pos>=0)p.picks.splice(pos,1);
   else if(p.picks.length<3)p.picks.push(i);
   else return warn('最多选 3 种，再点已选项可取消');
  }else return;
  box.querySelectorAll('.chemProduct').forEach((b,i)=>{
   const on=p.picks.includes(s.page*8+i);
   b.classList.toggle('marked',on);b.setAttribute('aria-pressed',String(on));
  });
  box.querySelector('.chemInfo').classList.toggle('hasPicks',!!p.picks.length);
  warn(picked().join(' + ')||(c.level==='basic'?'选出生成物':c.level==='challenge'?'选生成物，点条件后配平':'先选生成物，再点条件提交'));
 }
 function equation(c){
  return `<div class="chemEquation"><span>${esc(chemFormula.line(c.left))}</span><span class="chemEqual">${c.condition===chemFormula.normal?'':'<small>'+esc(c.condition)+'</small>'}＝</span><span>${esc(chemFormula.line(c.right))}</span></div>`;
 }
 function feedback(q,codes,answerOnly=false){
  const mistake=chemistry.diagnose(codes),c=q.chem;
  return `<div role="status" class="chemFeedback${mistake?' chemWrong':''}"><b>${mistake?esc(mistake)+' · 请核对':answerOnly?'正确方程式':'回答正确'}</b>
   ${equation(c)}${mistake&&codes.includes('condition')?'<small>正确条件　'+esc(c.condition)+'</small>':''}</div>`;
 }
 function lock(root,q,conceal,value){
  const box=root.querySelector('.chemInput');if(!box)return;
  box.dataset.locked='1';box.classList.remove('isBalancing');
  box.innerHTML=conceal?'<div class="chemFeedback"><b>等待对方作答</b></div>':feedback(q,value==null?q.chemErrors:chemistry.errors(q,value),value==null);
 }
 return {panel,pick,feedback,equation,lock,shortcut};
})();
