// Build each hand after drawing so other question types keep their positions.
// Only the displayed choices and that student's answer enter the match log.
const chemistry=(()=>{
 const {kind,normal,conditions,units,parse,line,term}=chemFormula;
 const labels={basic:'基础',standard:'标准',challenge:'挑战'};
 const reasons={extra:'生成物选错',missing:'遗漏生成物',symbol:'气体或沉淀符号',condition:'反应条件',balance:'配平系数'};
 const bare=v=>v.replace(/[↑↓]$/,'');
 const normalize=(v,level)=>level==='basic'?bare(v):v;
 const byName=new WeakMap(),byDeck=new WeakMap();
 const ruleLevel=r=>Object.hasOwn(labels,r?.chemLevel)?r.chemLevel:'standard';
 function info(d){
  if(!d?.list)return {count:0,names:[]};
  let cache=byDeck.get(d);
  if(cache&&cache.source===d.list&&cache.size===d.list.length)return cache;
  const names=new Set(),pool=new Set(),variants=new Map();let count=0;
  for(const r of d.list)if(r[6]===kind){
   count++;
   for(const label of units(r[2]))names.add(label);
   const reaction=details(r);
   for(const x of reaction.right)pool.add(x.label);
   const reactants=reaction.left.map(x=>x.label).sort().join('+');
   if(!variants.has(reactants))variants.set(reactants,new Map());
   variants.get(reactants).set(reaction.formula,reaction);
  }
  const cues=new Map();
  for(const group of variants.values())if(group.size>1)challengeCues([...group.values()],cues);
  cache={count,names:[...names].sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true})),pool:[...pool],cues,source:d.list,size:d.list.length};
  byDeck.set(d,cache);return cache;
 }
 function details(row){
  let c=byName.get(row);
  if(!c||c.source!==row[0]||c.raw!==row[1]){
   const {left,right,formula,condition}=parse(row[0],row[1]);
   c={source:row[0],raw:row[1],left,right,formula,condition};byName.set(row,c);
  }
  return c;
 }
 function selections(d,r){
  return r?.chemScope?.id===d.id&&Array.isArray(r.chemScope.units)?r.chemScope.units:[];
 }
 function filtered(d,r){
  const selection=selections(d,r);
  if(!selection.length)return d;
  const data=info(d),key=JSON.stringify(selection);
  if(!data.names.length)return d;
  if(data.key===key)return data.filtered;
  const wanted=new Set(selection),subjects=[];
  const list=d.list.filter((row,i)=>{
   if(row[6]!==kind||!units(row[2]).some(v=>wanted.has(v)))return false;
   if(d.subjects)subjects.push(d.subjects[i]);
   return true;
  });
  data.key=key;
  return data.filtered=list.length&&list.length!==d.list.length?{...d,list,...(d.subjects?{subjects}:{})}:d;
 }
 function reactionCue(left,right){
  if(left.length!==2)return '';
  const has=label=>left.some(x=>x.label===label);
  if(has('C')&&has('O₂')&&right.length===1){
   if(bare(right[0].label)==='CO')return '氧气不足';
   if(bare(right[0].label)==='CO₂')return '氧气充足';
  }
  if(has('CO₂')&&left.some(x=>/OH$|\(OH\)₂$/.test(x.label))){
   if(right.some(x=>x.label.includes('HCO₃')))return '通入过量 CO₂';
   if(right.some(x=>bare(x.label).endsWith('CO₃')))return '通入少量 CO₂';
  }
  return '';
 }
 // Resolve imported variants against the whole bank, even if just one is
 // sampled this round. Prefer a short clue over giving away a coefficient.
 function challengeCues(group,cues){
  const clues=[
   c=>reactionCue(c.left,c.right),
   c=>'生成物有 '+c.right.length+' 种',
   c=>c.condition,
   c=>'生成物含 '+c.right.map(x=>x.label).join('、')
  ];
  for(const clue of clues){
   const values=group.map(clue);
   if(values.includes('')||new Set(values).size!==group.length)continue;
   group.forEach((c,i)=>cues.set(c.formula,values[i]));return;
  }
 }
 function challengePrompt(left,cue){
  return left.map(x=>x.label).join(' + ')+' ＝ ？'+(cue?'（'+cue+'）':'');
 }
 function question(row,tag,r){
  const {left,right,formula,condition}=details(row),level=ruleLevel(r),unit=row[2]||'';
  const prompt=level==='challenge'?challengePrompt(left,reactionCue(left,right)):
   line(left)+' ＝ ？'+(level==='basic'?'（'+condition+'）':'');
  return {kind,tag:unit||'化学',pic:row[7]||'',note:row[5]||'',prompt,
   answer:formula+(condition===normal?'':'（'+condition+'）'),
   chem:{formula,condition,left,right,level,unit},options:[]};
 }
 const spare=['O₂↑','H₂↑','H₂O','CO₂','CO','CO₂↑','CaCO₃↓','Cu','Fe','CuO','NaCl','MgO','NaOH','SO₂','MnO₂','Fe₂O₃','AgCl↓','KCl'];
 const similar=[['O₂↑','H₂↑','H₂O','H₂O₂'],['CO','CO₂','CO₂↑','CaCO₃↓','CaO'],['K₂MnO₄','MnO₂','KCl','KMnO₄'],['FeO','Fe₂O₃','Fe₃O₄','Fe'],['FeSO₄','Fe₂(SO₄)₃','CuSO₄','ZnSO₄'],['FeCl₂','FeCl₃','CuCl₂','CaCl₂','NaCl'],['NaOH','Ca(OH)₂','Cu(OH)₂↓','Fe(OH)₃↓'],['Na₂SO₄','Na₂CO₃','NaHCO₃','K₂CO₃']];
 function boardOptions(level,required,pool,full){
  // Sort a full board only once per deal and difficulty. Even a short bank
  // keeps the same filler tiles and positions on every page for all seats.
  const known=full?.get(level);
  if(known&&[...required].every(v=>known.tiles.has(v)))return known.options;
  const tiles=new Set(required);
  const add=v=>tiles.add(normalize(v,level));
  if(full){
   for(const v of pool)add(v);
  }else{
   const close=new Set();
   for(const value of required){
    if(level!=='basic'&&bare(value)!==value)close.add(bare(value));
    for(const group of similar)if(group.includes(value))for(const alt of group)close.add(alt);
   }
   for(const v of shuffle([...close]).slice(0,Math.max(2,6-tiles.size)))if(tiles.size<8)add(v);
   // Partial shuffle of this deal's private pool. Swap both elements so a
   // later block can still draw every product, including previous choices.
   for(let n=pool.length;n&&tiles.size<8;){
    const j=Math.floor(Math.random()*n),v=pool[j];
    pool[j]=pool[--n];pool[n]=v;add(v);
   }
  }
  if(tiles.size<8)for(const v of shuffle(spare)){add(v);if(tiles.size>=8)break}
  if(!full)return shuffle([...tiles]);
  const options=[...tiles].sort((a,b)=>a.localeCompare(b,'en'));
  full.set(level,{tiles,options});return options;
 }
 function distribute(block,required,pool,full){
  const options=boardOptions(block[0].chem.level,required,pool,full);
  const must=new Set(block.map(q=>q.chem.condition));
  const menu=[...conditions];
  for(const v of must)if(!menu.includes(v)){
   const pos=menu.map(t=>!must.has(t)&&t!==normal).lastIndexOf(true);
   if(pos>=0)menu[pos]=v;
  }
  for(const q of block){q.options=options.slice();q.chem={...q.chem,menu:menu.slice()}}
 }
 function arrange(hands,d,r,rush=false){
  if(!hands.some(h=>h.some(q=>q.chem)))return hands;
  const full=r?.chemBoard==='full'?new Map():null;
  const data=info(d),pool=full?data.pool:data.pool.slice();
  for(const hand of rush?[hands[0]]:hands){
   let block=[],required=new Set();
   function finish(){
    if(block.length)distribute(block,required,pool,full);
    block=[];required=new Set();
   }
   for(const q of hand)if(q.chem){
    if(q.chem.level==='challenge'&&data.cues.has(q.chem.formula))
     q.prompt=challengePrompt(q.chem.left,data.cues.get(q.chem.formula));
    const needed=q.chem.right.map(x=>normalize(x.label,q.chem.level));
    if(block.length>=3||block.length&&block[0].chem.level!==q.chem.level||
       !full&&new Set([...required,...needed]).size>6)finish();
    block.push(q);needed.forEach(v=>required.add(v));
   }
   finish();
  }
  if(rush&&hands[1])hands[0].forEach((item,i)=>{
   if(item.chem)hands[1][i]={...item,options:[...item.options]};
  });
  return hands;
 }
 function answer(q,products,condition,coefficients){
  const {left,level}=q.chem;
  const show=level==='challenge',numbers=coefficients?.map(Number)||[];
  const right=products.map((label,i)=>show?term({label},numbers[left.length+i]):label).join(' + ');
  const lhs=show?left.map((x,i)=>term(x,numbers[i])).join(' + ')+' = ':'';
  return {reaction:true,products:[...products],condition,numbers,text:lhs+right+'（'+condition+'）'};
 }
 function errors(q,value){
  if(value===q.answer)return [];
  if(!value?.reaction||!Array.isArray(value.products))return ['missing'];
  const c=q.chem,chosen=value.products,expected=c.right.map(x=>x.label);
  const targets=expected.map(bare),actual=chosen.map(bare),issues=[];
  if(chosen.length>expected.length||actual.some(x=>!targets.includes(x))||new Set(actual).size!==chosen.length)issues.push('extra');
  if(targets.some(x=>!actual.includes(x))&&(chosen.length<expected.length||!issues.length))issues.push('missing');
  if(c.level!=='basic'&&chosen.some(x=>targets.includes(bare(x))&&!expected.includes(x)))issues.push('symbol');
  if(c.level!=='basic'&&value.condition!==c.condition)issues.push('condition');
  if(c.level==='challenge'&&!issues.includes('missing')&&!issues.includes('extra')){
   const a=value.numbers||[],order=[...c.left,...actual.map(x=>c.right[targets.indexOf(x)])];
   if(order.length!==a.length||order.some((item,i)=>a[i]!==item.n))issues.push('balance');
  }
  return issues;
 }
 function record(q,value){
  return q.chem?{chemErrors:errors(q,value)}:{};
 }
 function diagnose(codes){
  return (codes||[]).map(code=>reasons[code]).filter(Boolean).join('、');
 }
 function original(q){
  const c=q.chem;return [c.formula,c.condition,c.unit||'','','',q.note||'',kind,q.pic||''];
 }
 function computer(q,hit){
  const c=q.chem,products=c.right.map(x=>normalize(x.label,c.level));
  if(!hit)products[0]=q.options.find(x=>!products.includes(x))||'—';
  return answer(q,products,c.condition,[...c.left,...c.right].map(x=>x.n));
 }
 return {labels,reasons,info,selections,filtered,question,arrange,answer,errors,record,diagnose,original,computer,ruleLevel};
})();
