'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const XLSX=require('../src/xlsx.full.min.js');
const {banksOnly}=require('../desktop/classroom-format.cjs')();
const base=path.join(__dirname,'..');
const src=name=>fs.readFileSync(path.join(base,'src',name+'.js'),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));
const slice=(name,start,end)=>{
 const js=src(name),a=js.indexOf(start),b=js.indexOf(end,a);
 assert.ok(a>=0&&b>a,name);return js.slice(a,b);
};
const api=vm.runInNewContext([
 'const act={},S={rules:{}},clipIndex=new Set(),mode="classic";',
 slice('app','const esc=','const builtins='),
 slice('download','const columns=','const mixedColumns='),
 "const mixedColumns=[...columns,'题型','配图'];",
 src('chem-formula'),src('chemistry'),src('chem-input'),
 slice('rich','const splitAnswer=','// Only generate the markup'),
 slice('rich-editor','const questionKinds=','// Some drag sources'),
 slice('library','function parseText(raw)','act.deckCSV='),
 slice('banks','function changeQuestion(','let openedDeck,'),
 slice('pack','function singleDeckRules(','function packDialog('),
 src('decks'),
 '({chemFormula,chemistry,chemInput,prepareRows,asText,parseText,S,chemistryColumns,chemistryExamples,drawQuestions,capacity,isRight,chosenText,changeQuestion,compound,act,singleDeckRules})'
].join('\n'),{exportWorkbook:(name,values)=>values});
const {chemFormula:f,chemistry:c,chemInput,prepareRows,asText,parseText,chemistryExamples:examples,chemistryColumns:headers,S,drawQuestions,capacity,isRight,changeQuestion}=api;
const bank=()=>({id:'lesson',name:'课堂',tag:'化学',list:prepareRows([headers,...examples]).list});
const form='化学方程式',none='无特殊条件';
const book=file=>{
 const x=XLSX.read(fs.readFileSync(path.join(base,file+'.xlsx')),{type:'buffer'});
 return XLSX.utils.sheet_to_json(x.Sheets[x.SheetNames[0]],{header:1,defval:'',raw:false});
};

test('化学 · 单库导出跟随新编号保留单元，不改变原库和难度',()=>{
 const source=bank(),units=['自然界的水','金属材料'];
 const rules={chemLevel:'challenge',chemBoard:'full',chemScope:{id:source.id,units}};
 const out={...source,id:'exported'},copy=api.singleDeckRules(rules,source.id,out.id);
 assert.deepEqual(plain(copy),{...rules,chemScope:{id:out.id,units}});
 assert.notEqual(copy.chemScope.units,units);
 assert.equal(c.filtered(out,copy).list.length,2);
 assert.equal(rules.chemScope.id,source.id);
 assert.equal(c.filtered(source,rules).list.length,2);
});
test('化学 · 导出其他题库不携带原库单元，未筛选时仍使用全部题目',()=>{
 const options={goal:5,chemLevel:'basic'},scope={id:'other',units:['自然界的水']};
 for(const rules of [options,{...options,chemScope:scope},{...options,chemScope:{id:'lesson',units:null}}]){
  const copy=api.singleDeckRules(rules,'lesson','exported');
  assert.deepEqual(plain(copy),options);
  assert.equal(c.filtered({...bank(),id:'exported'},copy).list.length,5);
 }
});
test('化学 · 下标、元素大小写、化合价歧义、括号、结晶水和箭头',()=>{
 const a=f.parse('２H_2O_{2} → 2H₂O + O2↑','二氧化锰');
 assert.equal(a.formula,'2H₂O₂ = 2H₂O + O₂↑');assert.equal(a.condition,'MnO₂');
 assert.equal(f.parse('2Al+3H2SO4->Al2(SO4)3+3H2↑').condition,none);
 assert.equal(f.parse('CuSO4·5H2O=CuSO4+5H2O','△').formula,'CuSO₄·5H₂O = CuSO₄ + 5H₂O');
 assert.equal(f.parse('Co+CuSO4＝CoSO4+Cu').formula,'Co + CuSO₄ = CoSO₄ + Cu');
 assert.throws(()=>f.parse('CO+CuSO4=CoSO4+Cu'),/未配平/);
 assert.equal(f.condition('常温'),none);assert.equal(f.condition('Δ'),'加热');
 assert.equal(f.parse('2KClO3=2KCl+3O2↑','MnO2、加热').condition,'MnO₂、加热');
});
test('化学 · 提示不配平行、无效元素及受限写法，空白行不改变行号',()=>{
 const review={issues:[]},bad=['H2+O2=H2O','2Xx=2H','H2OO)(=H2O2','2H2O=H2↑++O2↑','Na⁺+Cl⁻=NaCl',
  '0H2+O2=H2O','H2O⇌H2O','H2=H2','CO+CO=2CO','C+O2=CO+O+O2+CO2','H2O2=H2O+O2↑↓'];
 const rows=[headers,examples[1],[],...bad.map(x=>[x,'']),examples[0]];
 const checked=prepareRows(rows,true,true,review);
 assert.equal(checked.list.length,2);assert.equal(review.issues.length,bad.length);
 assert.deepEqual(review.issues.map(x=>x.line),bad.map((_,i)=>i+4));assert.match(review.issues[0].message,/O 左 2、右 1/);
 assert.match(review.issues[1].message,/元素符号/);assert.equal(review.header,headers);
 assert.throws(()=>prepareRows([[examples[0][0],'通电','','不填','','',form]],false,true),/D、E/);
});
test('化学 · 两列含空白条件、可选解析、编号列和八列混合表可往返',()=>{
 const numbered=[['序号','化学方程式','反应条件','解析'],['1','2H2O=2H2↑+O2↑','通电','电解'],['2','Fe+CuSO4=FeSO4+Cu']];
 const list=prepareRows(numbered).list;
 assert.equal(list[0][5],'电解');assert.equal(list[1][1],none);assert.equal(list[1][2],'');
 const mixed=[['题目','正确答案','干扰项1','干扰项2','干扰项3','解析','题型','配图'],
   ['一周有几天','7','5','6'],['Fe+CuSO4=FeSO4+Cu','','金属','','','铁置换铜',form,'试管.png']];
 const ok=prepareRows(mixed).list;assert.equal(ok[1][1],none);assert.equal(ok[1][7],'试管.png');
 assert.deepEqual(plain(prepareRows(parseText(asText(ok))).list),plain(ok));
 assert.equal(prepareRows([['题目','正确答案'],['A=B','是','否'],['C=D','否','是']]).list[0][6],undefined);
});
test('化学 · 跨单元去重保留顿号和解析，再次追加不重复累积，条件冲突可修正',()=>{
 const one=['2H2+O2=2H2O','点燃','第10单元 常见的酸、碱、盐','第一条解析'];
 const two=['O₂+2H₂→2H₂O','点燃','第2单元 空气','第二条解析'];
 const {list,skipped}=prepareRows([headers,one,two,examples[0]]);assert.equal(skipped,1);
 assert.equal(list.length,2);assert.equal(f.units(list[0][2]).length,2);
 assert.match(list[0][2],/酸、碱、盐/);assert.match(list[0][5],/第一条解析.*第二条解析/);
 const original=plain(list),review={issues:[],existing:list};
 const dupe=prepareRows([headers,two,one,[one[0],'通电']],true,true,review);
 assert.equal(dupe.skipped,2);assert.equal(review.replacements?.size||0,0);assert.equal(review.issues[0].line,4);
 assert.match(review.issues[0].message,/条件不同/);assert.deepEqual(plain(list),original);
 const more={issues:[],existing:list};
 prepareRows([headers,[two[0],'点燃','专题三','第三条解析']],true,true,more);
 assert.match(more.replacements.get(0)[2],/专题三/);assert.deepEqual(plain(list),original);
});
test('化学 · 实际 Excel、游戏下载模板和桌面课件都保留正确的题型',()=>{
 for(const [file,action,size,count] of [['化学方程式模板','chemTemplate',5,5],['混合题库模板','mixedTemplate',11,2]]){
  const a=prepareRows(book(file)).list,b=prepareRows(api.act[action]()).list;
  assert.equal(a.length,size);assert.equal(b.length,size);
  assert.equal(a.filter(row=>row[6]===form).length,count);
  assert.deepEqual(plain(a.filter(row=>row[6]===form)),plain(b.filter(row=>row[6]===form)));
  const d={id:'check',name:'检查',list:a};assert.equal(banksOnly({decks:[d],unitChanges:{},current:d.id}).decks[0].list.length,size);
 }
});
test('化学 · 录入时重排反应物不能绕过查重，空条件存为无特殊条件',()=>{
 const d=bank(),i=d.list.length;
 const next=changeQuestion(d,i,['C+O2=CO2','','第2单元','','','',form,'']);
 assert.equal(next.list[i][1],none);assert.equal(d.list.length,i);
 assert.throws(()=>changeQuestion(next,i+1,['O2+C=CO2','','','','','',form,'']),/已有相同/);
});
test('化学 · 单元过滤依题库生效，题数上限、科目对齐和完整题库保持一致',()=>{
 const d=bank();d.subjects=d.list.map((_,i)=>'主题'+i);
 const scope={id:d.id,units:['空气和氧气']},rules={chemScope:scope};
 const filtered=c.filtered(d,rules);assert.equal(filtered.list.length,2);assert.deepEqual(plain(filtered.subjects),['主题1','主题2']);
 assert.equal(capacity(d,rules,'classic'),1);assert.equal(capacity(d,rules,'rush'),2);
 assert.equal(c.filtered({...d,id:'other'},rules).list.length,5);assert.equal(d.list.length,5);
 S.rules=rules;const questions=drawQuestions(d,1,'classic');
 assert.equal(questions.flat().length,2);assert.ok(questions.flat().every(q=>q.chem.unit==='空气和氧气'));
});
test('化学 · 前三题八个位置固定，正确项始终可选，条件自适应，原题不变',()=>{
 const d=bank(),copy=plain(d);
 const set=d.list.slice(0,3).map(row=>c.question(row,'化学',{}));
 c.arrange([set],d,{});
 assert.equal(set[0].options.length,8);
 for(const q of set){
  assert.equal(new Set(q.options).size,8);assert.deepEqual(q.options,set[0].options);
  assert.ok(q.chem.right.every(term=>q.options.includes(term.label)));assert.ok(q.chem.menu.includes(q.chem.condition));
  assert.equal(q.chem.menu.length,6);assert.ok(api.compound(q));
 }
 const custom=['光照','催化剂','持续加热'].map((v,i)=>c.question([d.list[i][0],v],'',{}));
 c.arrange([custom],d,{});
 for(const q of custom)assert.ok(q.chem.menu.includes(q.chem.condition));
 assert.deepEqual(plain(d),copy);
});
test('化学 · 全库物质不足八种时固定补足位置，难度和各座位答题状态独立',()=>{
 const d={list:bank().list.slice(0,2)},before=plain(c.info(d).pool);
 const make=level=>Array.from({length:10},(_,i)=>c.question(d.list[i%2],'化学',{chemLevel:level}));
 const hands=[make('basic'),make('standard'),make('standard'),make('basic')];
 c.arrange(hands,d,{chemBoard:'full'});
 for(const [i,h] of hands.entries())for(const q of h){
  const first=hands[i===0||i===3?0:1][0];
  assert.deepEqual(q.options,first.options);assert.equal(new Set(q.options).size,8);
  if(q!==first)assert.notEqual(q.options,first.options);
  assert.ok(isRight(q,c.computer(q,true)));
  if(q.chem.level==='basic')assert.ok(q.options.every(v=>!/[↑↓]$/.test(v)));
 }
 c.arrange(hands,d,{chemBoard:'group'});assert.deepEqual(plain(c.info(d).pool),before);
 for(const q of hands.flat())assert.ok(isRight(q,c.computer(q,true)));
});
test('化学 · 标准模式选项无序、元素符号大小写敏感、催化剂和生成物分开计分',()=>{
 const d=bank(),q=c.question(d.list[1],'化学',{});c.arrange([[q]],d,{});
 assert.equal(q.chem.condition,'MnO₂');
 const answer=(products,cond='MnO₂')=>c.answer(q,products,cond);
 assert.ok(isRight(q,answer(['O₂↑','H₂O'])));
 assert.deepEqual(plain(c.errors(q,answer(['H₂O']))),['missing']);
 assert.deepEqual(plain(c.errors(q,answer(['H₂O','O₂']))),['symbol']);
 assert.deepEqual(plain(c.errors(q,answer(['O₂↑','H₂O','MnO₂']))),['extra']);
 assert.deepEqual(plain(c.errors(q,answer(['O₂↑','H₂O'],'加热'))),['condition']);
 assert.equal(isRight(q,answer(['O₂↑','h₂O'])),false);
 assert.equal(isRight(q,answer(['O₂↑','O₂↑'])),false);
 assert.deepEqual(plain(c.original(q)),plain(d.list[1]));
 const perm=c.question(d.list[2],'化学',{});assert.ok(isRight(perm,c.answer(perm,['MnO₂','O₂↑','K₂MnO₄'],'加热')));
});
test('化学 · 挑战按所选物质逐个核对系数，多位数、系数一和供氧提示',()=>{
 const rules={chemLevel:'challenge'},q=c.question(bank().list[0],'化学',rules);
 assert.equal(q.prompt,'H₂O ＝ ？');assert.ok(isRight(q,c.answer(q,['O₂↑','H₂↑'],'通电',[2,1,2])));
 assert.deepEqual(plain(c.errors(q,c.answer(q,['O₂↑','H₂↑'],'通电',[2,2,1]))),['balance']);
 const large=c.question(['2C8H18+25O2=16CO2+18H2O','点燃'],'',rules);
 assert.ok(isRight(large,c.answer(large,['H₂O','CO₂'],'点燃',[2,25,18,16])));
 assert.match(c.question(['2C+O2=2CO','点燃'],'',rules).prompt,/氧气不足/);
 assert.match(c.question(['C+O2=CO2','点燃'],'',rules).prompt,/氧气充足/);
});
test('化学 · 挑战按通入量区分石灰水反应，保留原式和判题规则',()=>{
 const rules={chemLevel:'challenge'},d={list:prepareRows([headers,
  ['Ca(OH)2+CO2=CaCO3↓+H2O',''],['Ca(OH)2+2CO2=Ca(HCO3)2','']]).list};
 const set=d.list.map(row=>c.question(row,'化学',rules));
 c.arrange([set],d,rules);
 assert.match(set[0].prompt,/少量 CO₂/);assert.match(set[1].prompt,/过量 CO₂/);
 assert.doesNotMatch(set[1].prompt,/2CO₂|Ca\(HCO₃\)₂/);
 assert.ok(isRight(set[0],c.answer(set[0],['CaCO₃↓','H₂O'],none,[1,1,1,1])));
 assert.ok(isRight(set[1],c.answer(set[1],['Ca(HCO₃)₂'],none,[1,2,1])));
 assert.ok(!isRight(set[1],c.answer(set[1],['Ca(HCO₃)₂'],none,[1,1,1])));
 for(const [i,q] of set.entries())assert.deepEqual(plain(c.original(q)),plain(d.list[i]));
 assert.match(c.question(['2CO2+Ca(OH)2=Ca(HCO3)2',''],'化学',rules).prompt,/过量 CO₂/);
});
test('化学 · 自建题库同反应物不同产物，即使只抽一题也能区分',()=>{
 const rules={chemLevel:'challenge'},d={list:prepareRows([headers,
  ['4NH3+3O2=2N2+6H2O','点燃'],['4NH3+5O2=4NO+6H2O','催化剂']]).list};
 const questions=d.list.map(row=>c.question(row,'化学',rules));
 for(const q of questions)c.arrange([[q]],d,rules);
 assert.notEqual(questions[0].prompt,questions[1].prompt);
 for(const q of questions){
  assert.doesNotMatch(q.prompt,/4NH₃|[35]O₂/);
  assert.ok(isRight(q,c.computer(q,true)));
 }
});
test('化学 · 三种难度、全库和分组面板、电脑、双人抢答和旧题型共存',()=>{
 const d=bank();d.list.push(['一周有几天？','7','4','5','6','']);
 for(const chemLevel of ['basic','standard','challenge'])for(const chemBoard of ['group','full']){
  S.rules={chemLevel,chemBoard};
  const [left,right]=drawQuestions(d,d.list.length,'rush');
  assert.equal(left.length,d.list.length);assert.deepEqual(left,right);
  assert.equal(left.filter(q=>!q.chem).length,1);
  for(const q of left.filter(q=>q.chem)){
   assert.equal(isRight(q,c.computer(q,true)),true);assert.equal(isRight(q,c.computer(q,false)),false);
   assert.notEqual(q.options,right[left.indexOf(q)].options);
   const html=chemInput.panel(q,{i:0,stamp:1},'mixInput');
   if(chemLevel==='basic'){
    assert.ok(q.prompt.includes(q.chem.condition));assert.ok(q.options.every(x=>!/[↑↓]/.test(x)));
    assert.doesNotMatch(html,/chemCondition/);assert.match(html,/chemSubmit/);
   }else assert.match(html,/chemCondition/);
   if(chemBoard==='full')for(const x of c.info(d).pool)assert.ok(q.options.includes(chemLevel==='basic'?x.replace(/[↑↓]/g,''):x));
  }
 }
});


test('化学 · 同反应不同倍数按最简整数比归一去重，且最简配平判对',()=>{
 const a=f.parse('4H2+2O2=4H2O','点燃'),b=f.parse('2H2+O2=2H2O','点燃');
 assert.equal(a.formula,'2H₂ + O₂ = 2H₂O');assert.equal(a.key,b.key);
 const {list,skipped}=prepareRows([headers,['2H2+O2=2H2O','点燃'],['4H2+2O2=4H2O','点燃'],examples[0]]);
 assert.equal(list.length,2);assert.equal(skipped,1);
 const q=c.question(['4H2+2O2=4H2O','点燃'],'',{chemLevel:'challenge'});
 assert.equal(isRight(q,c.answer(q,['H₂O'],'点燃',[2,1,2])),true);
 assert.equal(isRight(q,c.answer(q,['H₂O'],'点燃',[4,2,4])),false);
});
test('化学 · 衣橱模式进入配平后保持 silkKey 动作不卡死',()=>{
 const q=c.question(bank().list[0],'化学',{chemLevel:'challenge'});c.arrange([[q]],bank(),{});
 const p={i:0,stamp:7};
 const initial=chemInput.panel(q,p,'silkKey');
 assert.match(initial,/data-do="silkKey"/);assert.doesNotMatch(initial,/data-do="mixInput"/);
 let html=initial;
 const box={dataset:{},classList:{toggle(){}},querySelector:()=>({textContent:'',classList:{toggle(){}}}),querySelectorAll:()=>[],set innerHTML(v){html=v},get innerHTML(){return html}};
 const root={querySelector:()=>box};
 chemInput.pick(q,p,String(q.options.indexOf('H₂↑')),root);
 chemInput.pick(q,p,'c0',root);
 assert.match(html,/data-do="silkKey"/);assert.doesNotMatch(html,/data-do="mixInput"/);
 assert.match(html,/data-v="0:d1:7"/);assert.match(html,/data-v="0:back:7"/);assert.match(html,/data-v="0:ok:7"/);
});
