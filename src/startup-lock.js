// A local launch gate only. Keep its verifiers out of classroom state, JSON and reports.
function startupStorage(win,source){
 if(win.starDuelLock)return {...win.starDuelLock,portable:true};
 if(source){
  const token=new URLSearchParams(win.location.search).get('token');
  if(win.location.hostname!=='127.0.0.1'||!token)
   throw Error('请双击源码版外层的「启动星穹对决.exe」，以读取这个文件夹的启动密码设置。');
  const suffix='?token='+encodeURIComponent(token);
  const request=async change=>{
   const options=change?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(change)}:{};
   const result=await win.fetch('/api/startup-lock'+suffix,{cache:'no-store',...options});
   if(result.status===409)return {ok:false,changed:true};
   if(!result.ok)throw Error();
   return result.json();
  };
  return {read:()=>request(),save:request,portable:true,
   ping:()=>win.fetch('/api/ping'+suffix,{cache:'no-store'}).catch(()=>{})};
 }
 // A standalone file cannot silently overwrite itself. Carry the verifier in
 // the new document and keep failed attempts only for this open session.
 const embedded=win.document.body.dataset.startup;
 let raw=null;
 if(embedded!==undefined){
  try{raw=win.atob(embedded)}
  catch{throw Error('启动密码设置损坏，请检查 HTML 文件是否完整。')}
 }
 return {
  read:()=>({ok:true,raw}),
  save({expected,next}){
   if(raw!==expected)return {ok:false,changed:true};
   raw=next;
   return {ok:true,raw};
  }
 };
}

function startupCredentials(store,cryptoApi){
 const digits=/^[0-9]{4}$/,alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const changed='其他窗口已修改启动密码设置，请重新打开游戏。';
 const ioError=store.portable?'无法读写启动密码设置。请检查文件夹权限，或从外层启动程序重新打开。':'无法读取启动密码设置，请检查 HTML 文件是否完整。';
 const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
 const random=n=>cryptoApi.getRandomValues(new Uint8Array(n));
 const valid=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
 let raw,record;
 function checkSupport(){
  if(!cryptoApi?.subtle)throw Error('当前环境无法验证密码。请使用新版 Edge、Chrome 或桌面版打开。');
 }
 async function load(){
  let response;
  try{response=await store.read()}catch{}
  if(!response?.ok)throw Error(ioError);
  const value=response.raw;
  if(value===null){raw=null;record=null;return false}
  let r;
  try{if(typeof value==='string'&&value.length<=1024)r=JSON.parse(value)}catch{}
  if(r?.version!==1||!valid(r.salt,32)||!valid(r.pin,64)||!valid(r.recovery,64)||
     !Number.isInteger(r.failures)||r.failures<0||r.failures>=5||!Number.isSafeInteger(r.until)||r.until<0)
   throw Error('启动密码设置损坏，请从备份恢复设置。题库和班级名单未改动。');
  checkSupport();raw=value;record=r;return true;
 }
 async function commit(expected,next,saveCopy){
  if(raw!==expected)throw Error(changed);
  const text=next===null?null:JSON.stringify(next);
  if(saveCopy)await saveCopy(text);
  let response;
  try{response=await store.save({expected,next:text})}catch{}
  if(response?.changed)throw Error(changed);
  if(!response?.ok||response.raw!==text)throw Error(ioError);
  raw=text;record=next;
 }
 async function derive(kind,value,salt){
  const enc=new TextEncoder();
  const key=await cryptoApi.subtle.importKey('raw',enc.encode(value),'PBKDF2',false,['deriveBits']);
  const result=await cryptoApi.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,
   salt:enc.encode('NOVA/'+kind+'/'+salt)},key,256);
  return hex(new Uint8Array(result));
 }
 async function verify(value,recover=false){
  const expected=raw,r=record,kind=recover?'recovery':'pin';
  if(!r)throw Error(changed);
  const wait=Math.ceil((r.until-Date.now())/1000);
  if(wait>0)throw Error('请在 '+wait+' 秒后重试。');
  if(recover){
   value=value.replace(/[\s-]/g,'').toUpperCase();
   if(value.length!==16||[...value].some(c=>!alphabet.includes(c)))throw Error('请输入完整的 16 位恢复码。');
  }else if(!digits.test(value))throw Error('请输入 4 位数字密码。');
  const actual=await derive(kind,value,r.salt);
  if(actual!==r[kind]){
   const blocked=r.failures===4;
   await commit(expected,{...r,failures:blocked?0:r.failures+1,until:blocked?Date.now()+60000:0});
   throw Error(blocked?'连续输错 5 次，请 60 秒后重试。':recover?'恢复码不正确，请核对后重试。':'密码不正确，请重试。');
  }
  if(r.failures||r.until)await commit(expected,{...r,failures:0,until:0});
  else{
   let response;
   try{response=await store.read()}catch{}
   if(!response?.ok)throw Error(ioError);
   if(response.raw!==expected||raw!==expected)throw Error(changed);
  }
 }
 // A new code is shown before committing. Closing the dialog or failing to
 // write leaves the previous password and recovery code valid.
 async function prepare(pin,repeat,current,recover=false){
  checkSupport();
  if(!digits.test(pin))throw Error('请设置 4 位数字密码。');
  if(pin!==repeat)throw Error('两次输入的密码不一致。');
  if(record)await verify(current,recover);
  const expected=raw,salt=hex(random(16));
  const code=Array.from(random(16),n=>alphabet[n%32]).join('');
  const [password,recovery]=await Promise.all([derive('pin',pin,salt),derive('recovery',code,salt)]);
  const next={version:1,salt,pin:password,recovery,failures:0,until:0};
  return {code:code.match(/.{4}/g).join('-'),confirm:saveCopy=>commit(expected,next,saveCopy)};
 }
 async function disable(value,saveCopy){await verify(value);await commit(raw,null,saveCopy)}
 return {load,verify,prepare,disable,enabled:()=>!!record};
}
