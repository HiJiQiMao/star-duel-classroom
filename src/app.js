
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const app=$('#app'), modal=$('#modal'), toast=$('#toast');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy=obj=>JSON.parse(JSON.stringify(obj)), uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function shuffle(arr){
 const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;
}
const idxList=n=>Array.from({length:n},(_,i)=>i), clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim();
const norm=v=>clean(v).normalize('NFKC').toLowerCase();
const builtins=@DECKS@;
const groups=@QUESTIONS@;
// Each row is [prompt, correct, ...distractors, note]. Built-in English distractors are sampled from the same level.
const units=makeUnits();
const faces=['🦊','🐺','🐯','🐼','🦁','🐨','🐻','🐰','🐶','🐱','🐸','🐵','🦉','🐧','🐲','🐹','🦄','🐥','🐙','🐬'];
const sideLabel=['红方','蓝方'];
const defaults=i=>({name:['赤焰队','冰霜队'][i],hero:['nova00','nova03'][i],members:idxList(5).map(k=>({name:'',face:k*2+i}))});
const defaultRules={finish:'score',partySize:3,draft:'free',timer:90,goal:8,effects:true,turns:false,pace:1};
const bundle=JSON.parse($('#pack').textContent);
const storeKey='starDuel.v1.'+(bundle?.id||'local');
function initData(){
 const start={coverArt:bundle?.coverArt,partyHeroes:bundle?.partyHeroes,rules:{...defaultRules,...bundle?.rules},sound:true,teams:bundle?.teams||[defaults(0),defaults(1)],decks:bundle?[bundle.deck]:[],current:bundle?.deck.id||units[0].id,history:[]};
 try{
  const s=JSON.parse(localStorage.getItem(storeKey));if(s&&s.teams?.length===2&&Array.isArray(s.decks)&&Array.isArray(s.history)&&s.rules){
   return {...start,...s,rules:{...defaultRules,...s.rules}};
  }
 }catch{}
 return start;
}
let S=initData(),screen='',msgTimer,exitModal=()=>{},ignoreClose=false;
const decks=()=>[...S.decks,...units],deck=()=>decks().find(d=>d.id===S.current)||units[0];
const nameOf=(team,i)=>team.members[i].name||((i+1)+' 号选手');
const act=Object.create(null);
function save(){
 try{localStorage.setItem(storeKey,JSON.stringify(S));return true}
 catch{queueMicrotask(()=>say('本机空间不足，保存失败，当前页面仍可使用。换电脑或关闭前请打包课件',4200));return false}
}
function say(text,ms=2600){
 clearTimeout(msgTimer);
 (modal.open?modal:document.body).appendChild(toast);
 toast.textContent=text;toast.classList.add('show');
 msgTimer=setTimeout(()=>toast.classList.remove('show'),ms);
}
function setView(view,html){
 $$('.celebration').forEach(node=>node.remove());
 clearShow();dismiss();screen=view;document.body.dataset.view=view;app.innerHTML=html;window.scrollTo(0,0);
}
function dismiss(){
 if(modal.open)clearShow();
 clearTimeout(msgTimer);toast.classList.remove('show');document.body.appendChild(toast);
 if(modal.open)modal.close();
 modal.innerHTML='';exitModal=()=>{};ignoreClose=false;
}
function panel(title,body,foot='',opts={}){
 const oldTop=modal.open&&opts.keep?modal.querySelector('.body')?.scrollTop:0;
 document.body.appendChild(toast);
 modal.className=opts.size||'';exitModal=opts.close||dismiss;ignoreClose=!!opts.block;
 modal.innerHTML=`<header class="dialogTop"><h2 id="modalTitle">${title}</h2>${opts.nox?'':ib('close','close','关闭')}</header><div class="body">${body}</div>${foot?`<footer class="dialogFoot">${foot}</footer>`:''}`;
 if(!modal.open)modal.showModal();
 if(oldTop)modal.querySelector('.body').scrollTop=oldTop;
}
function confirmBox(title,content,yes,onYes,onNo,kind='primary',no='取消'){
 act.yes=onYes;
 panel(esc(title),content,btn('close',no)+btn('yes',yes,kind),{size:'small',close:onNo||dismiss,block:true});
}
modal.addEventListener('cancel',e=>{e.preventDefault();exitModal()});
let outside=false;
modal.addEventListener('pointerdown',e=>{outside=e.target===modal});
modal.addEventListener('click',e=>{if(outside&&e.target===modal&&!ignoreClose)exitModal()});
act.close=()=>exitModal();
function btn(doWhat,label,cls='',val='',attr=''){
 return `<button type="button" class="btn ${cls}" data-do="${doWhat}" data-v="${esc(val)}" ${attr}>${label}</button>`;
}
function ib(what,ico,title,v='',cls=''){
 return btn(what,icon(ico),'square '+cls,v,`title="${esc(title)}" aria-label="${esc(title)}"`);
}
function toolsBar(help=true){
 return `<div class="tools">${help?btn('help',icon('help')+'<span>玩法说明</span>','toolbar-btn helpbtn','','aria-label="玩法说明"'):''}${ib('sound',S.sound?'sound':'mute',S.sound?'关闭音效':'开启音效','','toolbar-btn')}${document.fullscreenEnabled||document.webkitFullscreenEnabled?ib('full',fullscreen()?'shrink':'expand',fullscreen()?'退出全屏':'全屏显示','','toolbar-btn'):''}</div>`;
}
function fullscreen(){return document.fullscreenElement||document.webkitFullscreenElement}
function syncFull(){
 const el=$('[data-do="full"]');if(!el)return;
 el.innerHTML=icon(fullscreen()?'shrink':'expand');el.title=fullscreen()?'退出全屏':'全屏显示';el.setAttribute('aria-label',el.title);
}
document.addEventListener('fullscreenchange',syncFull);document.addEventListener('webkitfullscreenchange',syncFull);
act.full=async()=>{
 const root=document.documentElement;
 try{if(fullscreen()){await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)}
 catch{say('请尝试使用 F11 或系统全屏按钮')}
};
let ac;
function unlock(){
 if(!S.sound)return;
 try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}
}
function play(which){
 if(!S.sound)return;
 unlock();if(!ac)return;
 const seq={tap:[735],join:[392,587,784],start:[392,523,659,784,1046],tick:[524],go:[988,1318],red:[523,784],blue:[659,988],right:[587,740,880,1175],wrong:[247,164],time:[329,247,196],win:[523,659,784,1046,0,784,880,1046,1318,1568],draw:[523,587,659,523],next:[660,882]}[which]||[];
 const delta=which==='tap'?.075:which==='win'?.116:which==='right'?.085:.092;
 const t=ac.currentTime+.01;
 seq.forEach((f,i)=>{
  if(!f)return;
  const o=ac.createOscillator(),g=ac.createGain(),at=t+i*delta;
  o.type=which==='tap'?'sine':'triangle';o.frequency.value=f;
  g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(which==='tap'?.026:.047,at+.006);
  g.gain.exponentialRampToValueAtTime(.0001,at+(which==='tap'?.08:delta*1.8));
  o.connect(g);g.connect(ac.destination);o.start(at);o.stop(at+delta*2+.03);
 });
}
act.sound=(v,el)=>{S.sound=!S.sound;save();el.innerHTML=icon(S.sound?'sound':'mute');el.title=S.sound?'关闭音效':'开启音效';el.setAttribute('aria-label',el.title);if(S.sound)play('next');else if(ac)ac.suspend().catch(()=>{});say(S.sound?'音效已开启':'音效已关闭',1150)};
