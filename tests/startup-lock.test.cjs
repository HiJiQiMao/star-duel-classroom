'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),os=require('node:os');
const {webcrypto}=require('node:crypto');
const {openStartupLock}=require('../desktop/portable.cjs');
const script=fs.readFileSync(path.join(__dirname,'../src/startup-lock.js'),'utf8');
const {startupStorage,startupCredentials}=vm.runInNewContext(script+'\n({startupStorage,startupCredentials})',{TextEncoder,URLSearchParams,Date});
function directory(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'star-duel-lock-'));
 t.after(()=>{for(const name of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,name));fs.rmdirSync(dir)});
 return dir;
}
const open=dir=>startupCredentials({...openStartupLock(dir),portable:true},webcrypto);
const file=dir=>path.join(dir,'启动密码.json');
async function create(dir){
 const auth=open(dir);
 assert.equal(await auth.load(),false);
 const next=await auth.prepare('0123','0123');
 assert.equal(fs.existsSync(file(dir)),false);
 await next.confirm();
 return {auth,code:next.code};
}

test('A clean folder needs no PIN, and invalid or cancelled settings cannot lock the teacher out',async t=>{
 const dir=directory(t),auth=open(dir);
 assert.equal(await auth.load(),false);
 await assert.rejects(auth.prepare('123','123'),/4 位/);
 await assert.rejects(auth.prepare('1234','0012'),/不一致/);
 await auth.prepare('0709','0709');
 assert.deepEqual(fs.readdirSync(dir),[]);
 assert.equal(await open(dir).load(),false);
});
test('Folder copy keeps its own PIN and recovery code without modifying the roster or banks',async t=>{
 const dir=directory(t),copy=directory(t);
 const files=['随身班级.json','随身题库.json','随身题库.json.bak'];
 for(const name of files)fs.writeFileSync(path.join(dir,name),JSON.stringify({sample:name}));
 const {code}=await create(dir);
 assert.match(code,/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
 const raw=fs.readFileSync(file(dir),'utf8');
 assert(!raw.includes(code.replaceAll('-','')));assert.notEqual(JSON.parse(raw).pin,'0123');
 for(const name of fs.readdirSync(dir))fs.copyFileSync(path.join(dir,name),path.join(copy,name));
 const auth=open(copy);assert(await auth.load());
 await auth.verify('0123');
 await assert.rejects(auth.disable('3210'),/不正确/);
 await assert.rejects(auth.prepare('0304','0304','1234'),/不正确/);
 await assert.rejects(auth.prepare('0304','0304','INVALID',true),/恢复码/);
 const fresh=await auth.prepare('0304','0304',code.toLowerCase().replaceAll('-',' '),true);
 await fresh.confirm();
 const reopened=open(copy);assert(await reopened.load());
 await assert.rejects(reopened.verify(code,true),/恢复码/);
 await assert.rejects(reopened.verify('0123'),/不正确/);
 await reopened.verify('0304');
 await reopened.disable('0304');
 assert.equal(await open(copy).load(),false);
 assert.equal(fs.readFileSync(file(dir),'utf8'),raw);
 for(const name of files)assert.equal(fs.readFileSync(path.join(copy,name),'utf8'),JSON.stringify({sample:name}));
});
test('Changed or unreadable settings cannot be overwritten by a stale window',async t=>{
 const dir=directory(t);
 const {auth}=await create(dir);
 const other=open(dir);await other.load();
 const first=await auth.prepare('1234','1234','0123');
 await other.disable('0123');
 await assert.rejects(first.confirm(),/其他窗口/);
 assert(!fs.existsSync(file(dir)));
 for(const data of ['{','null','{}','{"version":1}','x'.repeat(1025)]){
  fs.writeFileSync(file(dir),data);
  await assert.rejects(open(dir).load(),/损坏|无法读写/);
  assert.equal(fs.readFileSync(file(dir),'utf8'),data);
 }
});
test('Repeated failures are carried across launches and expire after one minute',async t=>{
 const dir=directory(t);await create(dir);
 const clock=Date.now();t.mock.method(Date,'now',()=>clock);
 for(let i=1;i<=5;i++){
  const auth=open(dir);await auth.load();
  await assert.rejects(auth.verify('1234'),i===5?/60 秒/:/不正确/);
 }
 const next=open(dir);await next.load();
 await assert.rejects(next.verify('0123'),/60 秒/);
 Date.now.mock.mockImplementation(()=>clock+61000);
 await next.verify('0123');
 assert.equal(JSON.parse(fs.readFileSync(file(dir),'utf8')).until,0);
});
test('Standalone HTML moves its verifier with the document and never consults browser password storage',async()=>{
 const browser=startup=>({document:{body:{dataset:{startup}}},atob,
  get localStorage(){throw Error('must not depend on browser storage')}});
 const first=startupCredentials(startupStorage(browser()),webcrypto);
 assert.equal(await first.load(),false);
 const next=await first.prepare('4321','4321');
 let embedded;
 await next.confirm(raw=>{embedded=btoa(raw)});
 const second=startupCredentials(startupStorage(browser(embedded)),webcrypto);
 assert(await second.load());await second.verify('4321');
 assert.equal(await startupCredentials(startupStorage(browser()),webcrypto).load(),false);
 await second.disable('4321',raw=>assert.equal(raw,null));
 assert(!second.enabled());
});
test('Source edition requires its launcher and never falls back to a different password store',()=>{
 assert.throws(()=>startupStorage({location:{hostname:'',search:''}},'folder'),/启动星穹对决/);
});
