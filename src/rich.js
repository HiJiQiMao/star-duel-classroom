// Optional G/H columns. Old six-column banks stay unchanged.
const splitAnswer=a=>a.split(/[、|｜]/).map(clean);
// Accept full-width keyboards without changing scientific notation or case.
// NFKC would turn 2² into 22 and CO and Co must remain different options.
function optionKey(text){
 return text.normalize('NFC').replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0));
}
// Bank identity and grading preserve case. Only search uses the folded norm().
const questionKey=optionKey;
const validNumber=s=>typeof s==='string'&&s.length<=14&&/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s);
const isDigitKind=(kind,answer)=>kind==='数字填空'||kind==='填空题'&&validNumber(answer);
const isSequence=(kind,answer)=>kind==='排序题'||kind==='单词拼写'||kind==='填空题'&&!validNumber(answer);
const characterTiles=kind=>kind==='单词拼写'||kind==='填空题';
const answerParts=(kind,answer)=>characterTiles(kind)?[...answer]:splitAnswer(answer);
const sequenceText=(kind,parts)=>parts.join(characterTiles(kind)?'':'、');
// Use the written precision, never the correctness of a prefix, to decide when to submit.
function fillNumberReady(answer,value){
 if(!validNumber(value)||value.endsWith('.'))return false;
 if(answer.startsWith('-')&&!value.startsWith('-'))return false;
 const places=answer.split('.')[1]?.length||0;
 if(places)return (value.split('.')[1]?.length||0)>=places;
 return value.replace(/\D/g,'').length>=answer.replace(/\D/g,'').length;
}
function numberHint(q){
 if(q.kind!=='填空题')return '输入数字';
 const places=q.answer.split('.')[1]?.length||0;
 return places?'小数 '+places+' 位自动提交':'满 '+q.answer.replace(/\D/g,'').length+' 位自动提交';
}
// Prefer common sound/shape confusions. The fallback is local and stable across
// preview, play and retries. Only tile positions are shuffled, never the saved row.
const fillNeighbors=new Map();
for(const group of [
 '纷分芬粉份扮','足走是促捉','鞋斜协写谢','子字仔籽了','排牌拍派徘','练炼连莲链',
 '辣拉蜡赖腊','椒交郊骄浇','充冲虫重种','表标彪飘票','演眼掩沿言','芋玉遇雨羽',
 '头投豆斗由','靠考告烤稿','近进尽斤金','故顾固古姑','意义易亿艺','明名鸣命朋',
 '月用目日曰','青清请晴情睛精','日目白田旧','在再载栽才','已己巳以乙','做作坐座左',
 '的地得他她','里理礼李力','城成诚程乘','师诗狮失时','生声升胜省','峰锋风蜂丰',
 '花华画化话','高告稿搞膏','看着春首香','大太犬天夫','木本未末禾','人入八个久',
 '水永冰泉小','学雪觉校穴','江讲将奖浆','光广黄晃亮','山出仙闪善','霜双相雪湘',
 'aeiouy','bdpqg','mnwhu','iltfj','cszvx','rknmh'
])for(const ch of group)if(!fillNeighbors.has(ch))fillNeighbors.set(ch,group);
const fillTileCache=new Map();
function fillTiles(answer,extras=[]){
 const custom=extras.length?extras.filter(Boolean):[];
 if(!custom.length){
  const hit=fillTileCache.get(answer);
  if(hit)return hit.slice();
 }
 const letters=[...answer];
 if(custom.length||!letters.length||letters.length>=16)return letters.concat(custom);
 const latin=/^[a-zA-Z]/.test(answer);
 let pool=latin?'abcdefghijklmnopqrstuvwxyz':'风花雪月山水日光春秋天地飞云雨星河树木小鸟红绿白青东西南北';
 if(latin&&answer===answer.toUpperCase())pool=pool.toUpperCase();
 let offset=0,maxNear=0;
 const near=new Array(letters.length),used=new Set();
 for(let i=0;i<letters.length;i++){
  const v=letters[i],low=v.toLowerCase();
  offset+=v.codePointAt(0);
  used.add(low);
  const group=fillNeighbors.get(low)||'';
  const mapped=v===v.toUpperCase()?group.toUpperCase():group;
  near[i]=mapped;if(mapped.length>maxNear)maxNear=mapped.length;
 }
 offset%=pool.length;
 const target=Math.min(16,letters.length+3+(letters.length%2===0?1:0));
 function add(v){
  if(!v||letters.length>=target)return;
  const low=v.toLowerCase();
  if(used.has(low))return;
  used.add(low);letters.push(v);
 }
 for(let i=0;letters.length<target&&i<maxNear;i++)for(const group of near)add(group[i]);
 for(let i=0;i<pool.length&&letters.length<target;i++)add(pool[(offset+i)%pool.length]);
 if(fillTileCache.size>=512)fillTileCache.clear();
 fillTileCache.set(answer,letters.slice());
 return letters;
}
// Equal labels represent separate tiles. A single correct tile may occupy any position.
function shuffledOptions(kind,answer,items){
 const result=shuffle(items);
 if(isSequence(kind,answer)){
  const parts=answerParts(kind,answer);
  if(parts.length>1&&parts.every((v,i)=>result[i]===v)){
   const other=result.findIndex(v=>v!==result[0]);
   if(other>0)[result[0],result[other]]=[result[other],result[0]];
  }
 }
 return result;
}
function spareTiles(kind,answer,options){
 const left=[...options];
 for(const value of answerParts(kind,answer)){
  const i=left.indexOf(value);if(i>=0)left.splice(i,1);
 }
 return left;
}
function mixedQuestion([prompt,answer,b,c,d,note,kind,pic],tag){
 const base={prompt,answer,note,kind,tag,pic};
 if(kind==='整题截图')return {...base,options:['A','B','C','D']};
 if(kind==='判断题')return {...base,options:['对','错']};
 if(isDigitKind(kind,answer))return {...base,options:[]};
 const parts=kind==='填空题'?fillTiles(answer,[b,c,d]):answerParts(kind,answer).concat([b,c,d].filter(Boolean));
 const options=shuffledOptions(kind,answer,parts);
 return {...base,options};
}
const compound=q=>!!q.chem||q.kind==='多选题'||isDigitKind(q.kind,q.answer)||isSequence(q.kind,q.answer);
// Keep each picked option intact until grading. A single distractor can itself
// contain a separator, e.g. the button “2、3” alongside buttons “2” and “3”.
function chosenText(value){
 if(value?.reaction)return value.text;
 return Array.isArray(value)?value.map(x=>/[、|｜]/.test(x)?'「'+x+'」':x).join('、'):value;
}
function isRight(q,value){
 if(q.chem)return !chemistry.errors(q,value).length;
 if(isDigitKind(q.kind,q.answer))return validNumber(value)&&Number(value)===Number(q.answer);
 if(q.kind==='多选题'){
  const picked=Array.isArray(value)?value:splitAnswer(value),expected=splitAnswer(q.answer);
  return picked.length===expected.length&&expected.every(x=>picked.includes(x));
 }
 // Portable decks and saved reports may retain the original | or ｜ separators.
 return value===q.answer||q.kind==='排序题'&&value===sequenceText(q.kind,splitAnswer(q.answer));
}
// Only generate the markup below. No evaluation or HTML from imported cells.
const mathCache=new Map();
const mathCmdRe=/[a-zA-Z]+/y,mathDigitsRe=/\d+/y,mathLetterRe=/[a-zA-Zα-ωΑ-Ω](?![\wα-ωΑ-Ω]|\.[a-zA-Z])/y;
const mathSymbols=new Map([['times','×'],['div','÷'],['pi','π'],['pm','±'],['le','≤'],['ge','≥'],['ne','≠'],['cdot','·'],
 ['leq','≤'],['geq','≥'],['neq','≠'],['approx','≈'],['infty','∞'],['angle','∠'],['triangle','△'],['circ','°'],['alpha','α'],['beta','β'],['theta','θ'],['Delta','Δ']]);
function typeset(value){
 const s=String(value??'');
 if(!/[\\^_]/.test(s))return esc(s);
 if(mathCache.has(s))return mathCache.get(s);
 let i=0;
 function arg(depth){
  if(s[i]!=='{')throw Error();
  i++;const x=parse(depth+1);
  if(s[i++]!=='}')throw Error();
  return x;
 }
 function parse(depth){
  if(depth>8)throw Error();
  let html='';
  while(i<s.length&&(!depth||s[i]!=='}')){
   const c=s[i++];
   if(c==='\\'){
    mathCmdRe.lastIndex=i;
    const cmd=mathCmdRe.exec(s)?.[0]||'';i+=cmd.length;
    if(cmd==='frac'||cmd==='dfrac'||cmd==='tfrac')html+='<span class="mFrac"><b>'+arg(depth)+'</b><b>'+arg(depth)+'</b></span>';
    else if(cmd==='sqrt')html+='<span class="mRoot">√<b>'+arg(depth)+'</b></span>';
    else html+=mathSymbols.get(cmd)||esc(c+cmd);
   }else if(c==='^'||c==='_'){
    const tag=c==='^'?'sup':'sub';
    // A bare letter is a script after a mathematical base, not part of a
    // filename or an identifier such as first_name, x_y_z or A_B.png.
    mathDigitsRe.lastIndex=i;
    let atom=mathDigitsRe.exec(s)?.[0];
    if(!atom&&/[a-zA-Zα-ωΑ-Ω0-9)}\]]/.test(s[i-2]||'')&&
       !/[\w.]/.test(s[i-3]||'')){
     mathLetterRe.lastIndex=i;
     if(mathLetterRe.test(s))atom=s[i];
    }
    if(atom)i+=atom.length;
    else if(s[i]==='{')atom=arg(depth);
    else{html+=c;continue}
    html+='<'+tag+'>'+atom+'</'+tag+'>';
   }else html+=esc(c);
  }
  return html;
 }
 let result;try{result=parse(0)}catch{return esc(s)}
 if(mathCache.size>=1024)mathCache.clear();
 mathCache.set(s,result);return result;
}
function pictureSlot(name){
 return name?`<button type="button" class="problemArt" data-do="zoomProblem" title="点按放大" aria-label="放大题图"><img decoding="async" alt="${esc(name)}"><small>放大 ⤢</small></button>`:'';
}
function showArt(root,source,name){
 const img=root.querySelector('.problemArt img');if(!img)return;
 const lane=game?.sides.find(p=>p.nextArt?.name===name);
 if(lane){const ready=lane.nextArt.img;ready.alt=name;img.replaceWith(ready);lane.nextArt=null;return}
 try{const src=source?.[name];if(src){img.src=src;return}}catch{}
 img.alt='题图暂时无法读取';say('题图暂时无法读取，请检查原图是否可用');
}
function cancelProblemWarmup(p){
 const job=p.warmJob;if(!job)return;
 p.warmJob=null;
 if(job.idle)window.cancelIdleCallback?.(job.handle);else clearTimeout(job.handle);
}
// Only two lanes can hold a warm image. Desktop image properties perform a
// synchronous bridge read on first access, so resolve them inside the idle job.
function warmProblem(p,n){
 if(p.i>1||p.i===1&&game.mode==='rush'||typeof Image==='undefined')return;
 const owner=game,name=p.questions[n+1]?.pic;
 if(p.warmJob?.n===n&&p.warmJob.name===name)return;
 cancelProblemWarmup(p);
 if(p.nextArt?.name!==name)p.nextArt=null;
 if(!name||name===p.questions[n].pic||p.nextArt)return;
 const job=p.warmJob={name,n,idle:!!window.requestIdleCallback};
 const load=()=>{
  if(p.warmJob!==job)return;
  p.warmJob=null;
  if(owner!==game||document.hidden||p.log.length!==n||owner.state!=='play'||owner.sides.some(s=>s.nextArt?.name===name))return;
  // A disconnected desktop drive can fail a speculative read. Leave the
  // current question usable and let the normal display path retry later.
  let src;try{src=deck().images?.[name]}catch{return}
  if(!src)return;
  const img=new Image();img.decoding='async';img.src=src;
  p.nextArt={name,img};img.decode?.().catch(()=>{});
 };
 job.handle=job.idle?window.requestIdleCallback(load,{timeout:750}):setTimeout(load,180);
}
function drawCenter(q){
 const area=$('.quizArea');if(!area)return;
 let card=$('#problemCenter');
 area.classList.toggle('withPicture',!!q.pic);
 if(!q.pic){card?.remove();return}
 if(!card){
  card=document.createElement('section');card.id='problemCenter';
  area.insertBefore(card,$('#board1'));
 }
 if(card.dataset.pic!==q.pic){
  card.innerHTML='<h3></h3>'+pictureSlot(q.pic);
  card.dataset.pic=q.pic;showArt(card,deck().images,q.pic);
 }
 card.firstElementChild.innerHTML=typeset(q.prompt);
 card.firstElementChild.scrollTop=0;
}
act.zoomProblem=(_,button)=>{
 if(game?.state!=='play')return;
 const img=button.querySelector('img');if(!img?.hasAttribute('src'))return;
 if(game.mode==='multi'&&button.closest('.partyLane'))return openStationArt(button,img);
 paused();if(game.state!=='paused')return;
 panel('查看题图 · 已暂停','<img class="largeArt" alt="题图">',btn('resume','返回答题','primary'),{close:act.resume,size:'zoomArt',block:true});
 $('.largeArt').src=img.src;
};
// A filename can be reused when a teacher edits a deck. Remember a small
// content stamp once per picture actually used, never its data URL in history.
const reportArtCache=new WeakMap();
function reportArtStamp(images,name,src){
 let cache=reportArtCache.get(images);
 if(!cache)reportArtCache.set(images,cache=new Map());
 const old=cache.get(name);if(old?.src===src)return old.stamp;
 let a=2166136261,b=5381;
 for(let i=0;i<src.length;i++){
  const c=src.charCodeAt(i);
  a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;
 }
 const stamp=src.length+':'+(a>>>0)+':'+(b>>>0);
 cache.set(name,{src,stamp});return stamp;
}
function rememberReportPictures(r,bank){
 if(!r.deckId||r.pictureStamps)return;
 for(const side of r.sides)for(const {pic} of side.log){
  if(!pic)continue;
  const stamps=r.pictureStamps??=Object.create(null);
  if(Object.hasOwn(stamps,pic))continue;
  stamps[pic]=null;
  try{
   bank??=deckById(r.deckId);
   const images=bank?.images,src=images?.[pic];
   if(src)stamps[pic]=reportArtStamp(images,pic,src);
  }catch{} // Losing the desktop drive must not prevent settlement.
 }
}
function reportPicture(q,r,images){
 if(!q.pic)return;
 try{
  images??=r?.deckId&&deckById(r.deckId)?.images;
  const src=images instanceof Map?images.get(q.pic):images?.[q.pic];
  if(!src)return;
  // Legacy reports have filenames only. Retry unavailable originals each time.
  if(r?.pictureStamps&&r.pictureStamps[q.pic]!==reportArtStamp(images,q.pic,src))return null;
  return src;
 }catch{return}
}
function reportArt(q,r){
 if(!q.pic)return '';
 const src=reportPicture(q,r);
 if(src===null)return '<span class="note">原题图已变更或无法核对，已隐藏配图。请恢复原图后再查看。</span>';
 return src?`<img loading="lazy" class="reportArt" src="${esc(src)}" alt="题图">`:
  '<span class="note">题图暂时无法读取，请检查原题库或重新连接存储设备。</span>';
}
function sequenceDisplay(kind,picks,choices,total){
 const values=picks.map(i=>choices[i]);
 if(characterTiles(kind))return values.join(' ')+(values.length?'  ':'')+Array(total-values.length).fill('＿').join(' ');
 return values.length?values.join(' → '):'按顺序点选';
}
function orderCount(selected,total){return `已选 ${selected}/${total}`}
function sequenceMarkup(kind,picks,choices,total){
 const spell=characterTiles(kind);
 const value=`<output aria-live="polite" aria-label="${spell?'拼写进度':'已选顺序'}">${typeset(sequenceDisplay(kind,picks,choices,total))}</output>`;
 return spell?value:`<div class="orderStatus">${value}<small class="orderCount">${orderCount(picks.length,total)}</small></div>`;
}
function updateSequence(out,kind,picks,choices,total){
 const display=sequenceDisplay(kind,picks,choices,total);
 if(/[\\^_]/.test(display))out.innerHTML=typeset(display);else out.textContent=display;
 if(kind==='排序题')out.nextElementSibling.textContent=orderCount(picks.length,total);
 followSequence(out);
}
function inputPanel(q,p,practiceMode=false,action=practiceMode?'practiceInput':'mixInput'){
 if(q.chem)return chemInput.panel(q,p,action,!practiceMode&&mode==='solo'&&p.i===1);
 const number=isDigitKind(q.kind,q.answer),ordered=isSequence(q.kind,q.answer),disabled=!practiceMode&&mode==='solo'&&p.i===1;
 const hints=practiceMode||mode==='multi'||mode==='silk'&&p.i>1||disabled?'ABCD':keys[p.i];
 const key=(label,v,style='')=>`<button class="mixKey ${style}" data-do="${practiceMode?'practiceInput':'mixInput'}" data-v="${p.i}:${v}:${p.stamp}" ${disabled?'disabled':''}>${label}</button>`;
 if(ordered){
  const spell=characterTiles(q.kind),target=answerParts(q.kind,q.answer).length;
  const keyboard=!practiceMode&&!disabled&&!!keys[p.i]&&(!usesSeats(mode)||mode==='randomOne');
  const compact=q.options.every(v=>v.length<=9),columns=compact?Math.min(4,Math.ceil(q.options.length/2)):2;
  const tiles=q.options.map((v,j)=>key(`<kbd data-hint="${keyboard?hints[j%4]:''}">${keyboard&&j<4?hints[j]:''}</kbd><span>${typeset(v)}</span>`,j,'mixChoice')).join('');
  const group=keyboard&&q.options.length>4?key((p.i?'U':'Q')+' 换键','group','keyGroup'):'';
  const controls=q.kind==='填空题'&&target===1?'<output>点选一个答案</output>':
   sequenceMarkup(q.kind,[],q.options,target)+group+key('撤回','undo')+key('清空','clear')+
   (q.kind==='填空题'?'<small class="fillHint">填满自动提交</small>':key('提交','ok','mixOK'));
  return `<div class="mixInput sequenceInput ${compact?'shortTiles':''} ${spell?'spellTiles':''}" style="--tile-cols:${Math.max(2,columns)}"><div class="mixKeys">${tiles}</div>
   <div class="mixBar${group?' withGroup':''}">${controls}</div></div>`;
 }
 const body=number?['1','2','3','4','5','6','7','8','9','-','0','.'].map(x=>key(x,x)).join(''):
  q.options.map((x,j)=>key('<kbd data-hint="'+hints[j]+'">'+hints[j]+'</kbd><span>'+typeset(x)+'</span>',j,'mixChoice')).join('');
 const hint=number?numberHint(q):'可选多项';
 return `<div class="mixInput ${number?'digits':''}"><div class="mixKeys">${body}</div><div class="mixBar"><output>${hint}</output>${number?key('手写','pen','penToggle'):''}${key(number?'⌫':'重选','clear')}${key('提交','ok','mixOK')}</div></div>`;
}
// Selection and scoring stay synchronous. Read all progress heights together
// before the next paint, skipping outputs replaced by a submit or a new round.
const sequenceScroll=new Set();
function followSequence(out){
 if(!out.isConnected)return;
 if(!sequenceScroll.size)requestAnimationFrame(()=>{
  const pending=[];
  for(const node of sequenceScroll)if(node.isConnected)pending.push([node,node.scrollHeight]);
  sequenceScroll.clear();
  for(const [node,height] of pending)node.scrollTop=height;
 });
 sequenceScroll.add(out);
}
function pickInput(q,p,key,root){
 if(q.chem)return chemInput.pick(q,p,key,root);
 const number=isDigitKind(q.kind,q.answer),ordered=isSequence(q.kind,q.answer),auto=q.kind==='填空题';
 const total=ordered&&q.answer?answerParts(q.kind,q.answer).length:q.options?.length;
 const a=p.picks;
 if(key==='pen'){togglePad(root,p);return}
 if(key==='write'){
  if(number&&p.pad?.writing&&p.pad.commit()&&auto&&fillNumberReady(q.answer,a.join('')))return a.join('');
  return;
 }
 if(p.pad?.writing){
  if(key==='clear'){p.pad.clear();return}
  if(key==='ok'&&!p.pad.commit())return;
 }
 if(key==='ok'){
  if(number&&!validNumber(a.join('')))return say('请填写有效数字');
  if(ordered&&a.length!==total)return say('请按顺序选满 '+total+' 项再提交');
  if(!a.length)return say('请先选择答案');
  if(number)return a.join('');
  const picked=a.map(j=>q.options[j]);
  return ordered?sequenceText(q.kind,picked):picked;
 }
 if(ordered&&key==='group')p.tilePage=((p.tilePage||0)+1)%Math.ceil(q.options.length/4);
 else if(ordered&&key==='undo')a.pop();
 else if(key==='clear'){if(number)a.pop();else a.length=0}
 else if(number){
  if(key==='-'){if(a[0]==='-')a.shift();else if(a.length<14)a.unshift('-')}
  else if(a.length<14&&(/^\d$/.test(key)||key==='.'&&!a.includes('.')))a.push(key);
 }else if(q.options[+key]!=null){
  const pos=a.indexOf(+key);
  if(pos>=0)a.splice(pos,1);
  else if(ordered&&a.length===total)return say('已选满，请撤回或提交');
  else a.push(+key);
  if(auto&&a.length===total)return sequenceText(q.kind,a.map(j=>q.options[j]));
 }
 if(auto&&number&&(/^\d$/.test(key)||key==='-')&&fillNumberReady(q.answer,a.join('')))return a.join('');
 const out=root.querySelector('output');
 const choices=root.querySelectorAll('.mixChoice');
 if(number)out.textContent=a.join('')||numberHint(q);
 else if(ordered)updateSequence(out,q.kind,a,q.options,total);
 else out.textContent=a.map(i=>choices[i].firstElementChild.dataset.hint).join(' + ')||'可选多项';
 choices.forEach((b,j)=>{
  const index=a.indexOf(j),marked=index>=0,badge=b.firstElementChild;
  if(b.classList.contains?.('marked')!==marked){
   b.classList.toggle('marked',marked);
   b.setAttribute('aria-pressed',String(marked));
  }
  const inGroup=!ordered||Math.floor(j/4)===(p.tilePage||0);
  const label=ordered&&marked?String(index+1):inGroup?badge.dataset.hint:'';
  if(badge.textContent!==label)badge.textContent=label;
 });
 if(key==='group')choices[p.tilePage*4]?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function lockInput(root,q,conceal,value){
 if(q.chem)return chemInput.lock(root,q,conceal,value);
 root.querySelectorAll('.mixKey').forEach(b=>b.disabled=true);
 if(!conceal){
  const bar=root.querySelector('.mixBar');if(bar)bar.innerHTML='<output>答案　'+typeset(q.answer)+'</output>';
 }
}
act.mixInput=v=>{
 const [i,key,stamp]=v.split(':'),p=game?.sides[i];
 if(!p||game.state!=='play'||modal.open||+stamp!==p.stamp||!canAnswer(game,p)||mode==='solo'&&p.i===1)return;
 const q=p.questions[p.log.length];if(!q||!compound(q))return;
 const value=pickInput(q,p,key,$('#board'+i));
 if(value!=null)submitChoice(p.i,-1,p.stamp,value);
};

// Decode in sequence to bound peak memory on classroom PCs. Original files never leave this machine.
let readDigit;
function prepareDigits(){
const samples=[
 ['506021031626486989977451','50301103061939497896937050','60402103061739497896937160','501106294978949160'],
 ['03195059','13125059','105059','5059','2413504929/2979','135059/2979','1059','7049'],
 ['02113060918263452709197999','031130608184650999','03116081917345081999','0110608294070899','031060829363362816295987','0110608193753719094898'],
 ['01206081926445458698693907','01107082634454858779492807','0090448496792907','023070926435659698693907','001060917345849698693807','0091448587692907'],
 ['6015269606/7079','60150696/7179','606909/060696','6059160696/6169','707919050190/0595','00150797/7079','60150696/6169','00670696/7179','010696/7179','7064150595/6169','70790696060570'],
 ['9010033453949678491807','9000043453849698792908','90101443739597692907','90000443749698793907','90000533638597692907','10041343639497692907/1090'],
 ['9011200417396887957463441516','801004173958789674431525','701203061839698795634415','801203173969879564431517','604112041739698795643425','903111041839798695643416'],
 ['00905839','01009039','01917959','009049/1474','02009039','019159','10805039','009039/2474','009079'],
 ['5483938150200213448698794907143454','5050130223558597784918072555828150','54938150201103245585977849071554','502002147586976939071454839260','5021022445548496784918072454','5021032454828150/5415072969898654'],
 ['8492714020031545838179','6092846415032150919659','9093643414032040819399','615011032455848160/8189','905011042553819179','70927354041230609289','70916345041130609179','60917354140221609079']
];
function cloud(strokes){
 let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
 for(const line of strokes)for(const [x,y] of line){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
 const w=xmax-xmin,h=ymax-ymin,s=[];
 for(const line of strokes){
  let last;
  for(const [x,y] of line){
   const p=[(x-xmin)/Math.max(w,.001),(y-ymin)/Math.max(h,.001)];
   if(!last)s.push(p);
   else{
    const steps=Math.ceil(Math.hypot(p[0]-last[0],p[1]-last[1])*15);
    for(let k=1;k<=steps;k++)s.push([last[0]+(p[0]-last[0])*k/steps,last[1]+(p[1]-last[1])*k/steps])
   }
   last=p;
  }
 }
 return {points:s.length>72?Array.from({length:72},(_,i)=>s[Math.round(i*(s.length-1)/71)]):s,w,h};
}
const templates=samples.map(group=>group.map(v=>cloud(v.split('/').map(line=>line.match(/../g).map(pair=>[+pair[0],+pair[1]]))).points));
function gap(a,b){
 let sum=0;
 for(const [x,y] of a){
  let min=3;
  for(const p of b){const dx=x-p[0],dy=y-p[1],d=dx*dx+dy*dy;if(d<min)min=d}
  sum+=min;
 }
 return sum/a.length
}
return function read(lines){
 if(!lines.length)return '';
 const {points,w,h}=cloud(lines);
 if(h<.1||h<.32*w)return '';
 if(w<.18*h)return '1';
 let dist=Infinity,n='';
 for(let k=0;k<10;k++)for(const sample of templates[k]){
  const d=gap(points,sample)+gap(sample,points);
  if(d<dist){dist=d;n=String(k)}
 }
 return dist<.066?n:'';
}

}
function togglePad(root,p){
 const grid=root.querySelector('.mixKeys'),toggle=root.querySelector('.penToggle');
 if(p.pad){
  p.pad.clear();p.pad=null;grid.hidden=false;root.querySelector('.inkRow').remove();toggle.textContent='手写';return;
 }
 if(!readDigit)readDigit=prepareDigits();
 grid.hidden=true;toggle.textContent='键盘';
 const wrap=document.createElement('div');wrap.className='inkRow';
 wrap.innerHTML='<canvas aria-label="每次写一个数字"></canvas><div><small>每次写一位</small><button type="button" class="mixKey">写入</button></div>';
 grid.after(wrap);
 const canvas=wrap.firstElementChild,ctx=canvas.getContext('2d'),write=wrap.querySelector('button');
 const lines=[];let id=null,rect=null;
 const clear=()=>{lines.length=0;ctx.clearRect(0,0,canvas.width,canvas.height);id=null};
 const commit=()=>{
  const digit=readDigit(lines);
  if(!digit){say('没看清，请点 ⌫ 重写，或切换键盘');return false}
  if(p.picks.length>=14){say('最多输入 14 位');return false}
  p.picks.push(digit);root.querySelector('output').textContent=p.picks.join('');clear();return true;
 };
 p.pad={get writing(){return lines.length>0},clear,commit};
 // Use the same stamped action as the other keys. Only the primary finger
 // is guaranteed a synthetic click on multi-touch displays.
 write.dataset.do=toggle.dataset.do;
 write.dataset.v=toggle.dataset.v.replace(':pen:',':write:');
 function point(e){
  return [(e.clientX-rect.left)*canvas.width/rect.width,(e.clientY-rect.top)*canvas.height/rect.height];
 }
 // A real pointer takes precedence over its compatibility mouse events.
 // Mouse-only strokes occur on some browsers with a touchscreen attached.
 const penId=e=>e.pointerId??'mouse';
 canvas.onpointerdown=canvas.onmousedown=e=>{
  if(toggle.disabled||id!==null||e.button!==0||lines.length>=15||e.type==='mousedown'&&e.sourceCapabilities?.firesTouchEvents)return;
  e.preventDefault();id=penId(e);if(id!=='mouse')canvas.setPointerCapture(id);rect=canvas.getBoundingClientRect();
  if(!lines.length){
   canvas.width=Math.max(1,Math.round(rect.width*1.5));canvas.height=Math.max(1,Math.round(rect.height*1.5));
   ctx.lineWidth=5;ctx.strokeStyle='#ffedaf';ctx.lineCap='round';ctx.lineJoin='round';
  }
  lines.push([point(e)]);
 };
 canvas.onpointermove=canvas.onmousemove=e=>{
  if(id!==penId(e)||toggle.disabled)return;
  const line=lines[lines.length-1];if(line.length>=512)return;
  const pt=point(e);ctx.beginPath();ctx.moveTo(...line[line.length-1]);ctx.lineTo(...pt);ctx.stroke();line.push(pt);
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=canvas.onmouseup=canvas.onmouseleave=e=>{if(id===penId(e))id=null};
}
