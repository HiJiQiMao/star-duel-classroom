// Pure reader shared by the classroom, teacher workbench and offline guide.
// Keep element symbols case-sensitive: CO and Co are different substances.
const chemFormula=(()=>{
 const kind='化学方程式',normal='无特殊条件',sub='₀₁₂₃₄₅₆₇₈₉';
 const conditions=[normal,'点燃','加热','高温','通电','MnO₂'];
 const elements=new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe '+
  'Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' '));
 const digits=s=>s.replace(/\d/g,d=>sub[+d]);
 const plain=s=>String(s??'').normalize('NFKC').replace(/\s+/g,'').replace(/_\{(\d+)\}|_(\d+)/g,(_,a,b)=>a||b);
 function condition(raw){
  const value=plain(raw);
  if(!value||['无','无条件','常温','无特殊条件','不需要','无反应条件','无需条件'].includes(value))return normal;
  if(/^[△Δ∆]$/.test(value))return '加热';
  if(['二氧化锰','MnO2催化','MnO2作催化剂','MnO2(催化剂)'].includes(value))return 'MnO₂';
  if(!/^[\p{Script=Han}A-Za-z0-9、,+/·()℃°Δ△-]{1,18}$/u.test(value))throw Error('反应条件请填简短文字或催化剂，如点燃、加热或 MnO2');
  return value.replace(/([a-zA-Z)])(\d+)/g,(_,a,n)=>a+digits(n));
 }
 function count(token,label){
  if(!token)return 1;
  if(!/^[1-9]\d{0,2}$/.test(token))throw Error(label+'应为 1 至 999 的整数');
  return +token;
 }
 function add(total,group,factor){
  for(const [el,n] of group){
   const sum=(total.get(el)||0)+n*factor;
   if(!Number.isSafeInteger(sum)||sum>1e9)throw Error('原子总数过大，请检查括号和下标');
   total.set(el,sum);
  }
 }
 function molecule(value){
  if(!value||value.length>90||!/^[A-Za-z0-9()\[\]]+$/.test(value))throw Error('请检查化学式「'+value.slice(0,40)+'」，暂支持中性物质和常见括号');
  const parts=value.match(/[A-Z][a-z]?|\d+|./g),frames=[{atoms:new Map()}];
  for(let i=0;i<parts.length;i++){
   const token=parts[i];
   if(token==='('||token==='['){
    if(frames.length>6)throw Error('括号嵌套过多');
    frames.push({atoms:new Map(),close:token==='('?')':']'});continue;
   }
   let part;
   if(token===')'||token===']'){
    const top=frames.pop();
    if(!top.atoms.size||top.close!==token)throw Error('「'+value+'」括号不匹配或为空');
    part=top.atoms;
   }else{
    if(!elements.has(token))throw Error('「'+value+'」中的元素符号 '+token+' 无效，请检查大小写');
    part=[[token,1]];
   }
   add(frames[frames.length-1].atoms,part,count(/^\d+$/.test(parts[i+1])?parts[++i]:'','下标'));
  }
  if(frames.length!==1)throw Error('「'+value+'」括号不配对');
  return frames[0].atoms;
 }
 function side(raw,products){
  const atoms=new Map(),seen=new Set(),parts=raw.split('+');
  if(parts.length>(products?3:5))throw Error(products?'每题支持 1 至 3 种生成物':'反应物最多 5 种');
  const items=parts.map(text=>{
   const match=/^(\d*)([^↑↓]+?)([↑↓]?)$/.exec(text);
   if(!match||!text||(!products&&match[3]))throw Error('请用 + 分隔物质，↑ 或 ↓ 只写在生成物末尾');
   const n=count(match[1],'配平系数'),base=match[2],mark=match[3];
   if(seen.has(base))throw Error('同侧重复出现 '+base+'，请合并系数');
   seen.add(base);
   const pieces=base.split(/[·⋅]/);
   const label=pieces.map((piece,i)=>{
    const mult=i?piece.match(/^\d+/)?.[0]||'':'',body=piece.slice(mult.length);
    add(atoms,molecule(body),n*count(mult,'结晶水系数'));
    return mult+digits(body);
   }).join('·')+mark;
   return {label,n};
  });
  return {atoms,items};
 }
 const term=(item,n=item.n)=>(n===1?'':String(n))+item.label;
 const line=items=>items.map(x=>term(x)).join(' + ');
 const signature=items=>items.map(x=>term(x)).sort().join('+');
 const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a};
 function parse(equation,rawCondition){
  if(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼₊₋₌]/.test(equation))throw Error('请使用中性物质的化学式，下标可直接写数字，暂不支持离子方程式');
  const normalized=plain(equation);
  if(normalized.length>320)throw Error('化学方程式过长，请只填完整反应式');
  const parts=normalized.split(/->|→|⟶|⟹|⇒|={1,3}|═/);
  if(parts.length!==2||!parts[0]||!parts[1])throw Error('请填完整方程式，如 2H2O=2H2↑+O2↑，反应条件单独放在 B 列');
  const a=side(parts[0],false),b=side(parts[1],true);
  const diff=[];
  for(const el of new Set([...a.atoms.keys(),...b.atoms.keys()])){
   const l=a.atoms.get(el)||0,r=b.atoms.get(el)||0;
   if(l!==r)diff.push(el+' 左 '+l+'、右 '+r);
  }
  if(diff.length)throw Error('方程式未配平（'+diff.join('，')+'）');
  const factor=[...a.items,...b.items].reduce((g,x)=>gcd(g,x.n),0);
  const left=factor>1?a.items.map(x=>({...x,n:x.n/factor})):a.items;
  const right=factor>1?b.items.map(x=>({...x,n:x.n/factor})):b.items;
  const formula=line(left)+' = '+line(right);
  if(signature(left)===signature(right))throw Error('反应物和生成物相同，请核对方程式');
  return {left,right,formula,condition:condition(rawCondition),key:signature(left)+'='+signature(right)};
 }
 const units=s=>String(s||'').split(/[;；]/).map(v=>v.trim()).filter(Boolean);
 function merge(a,b){
  const u=[...new Set([...units(a[2]),...units(b[2])])].join('；');
  const n=[...new Set([a[5],b[5]].filter(Boolean).flatMap(v=>v.split(' ｜ ')))].join(' ｜ ');
  if(u.length>500||n.length>3000)throw Error('合并后的单元或解析过长，请精简后再导入');
  const r=a.slice();r[2]=u;r[5]=n;return r;
 }
 function row(r){
  const [q,a,u='',d,e,note='',,pic='']=r;
  if(d||e)throw Error('化学题由系统配选项，D、E 列请留空。C 列可填单元');
  if(u.length>500||units(u).some(v=>v.length>60))throw Error('单元名称过长，每个单元最多 60 个字');
  const parsed=parse(q,a);
  return {row:[parsed.formula,parsed.condition,[...new Set(units(u))].join('；'),'','',note,kind,pic],key:parsed.key};
 }
 return {kind,normal,conditions,parse,condition,line,term,units,merge,row};
})();
