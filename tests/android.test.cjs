'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
function bridge({memory=2,cores=8,limit=900000}={}){
 const events={},messages=[];
 const window={addEventListener:(name,handler)=>events[name]=handler};
 const document={currentScript:{dataset:{lessonLimit:String(limit)}},createElement:()=>({}),head:{appendChild(){}},getElementById:()=>null};
 class FileReader{
  async readAsDataURL(part){
   this.result='data:;base64,'+Buffer.from(await part.arrayBuffer()).toString('base64');this.onload();
  }
 }
 const ctx={window,document,FileReader,Blob,navigator:{deviceMemory:memory,hardwareConcurrency:cores}};
 vm.runInNewContext(read('android/mobile.js'),ctx);
 const port={postMessage:value=>messages.push(value)};
 const attach=source=>events.message({source,data:'star-duel-files-v1',ports:[port]});
 return {ctx,attach,messages,api:window.starDuelAndroid,reply:data=>port.onmessage({data})};
}
test('Android exports only after native handoff, ignores duplicate jobs and frees cancelled transfers',()=>{
 const b=bridge();b.attach({});assert.equal(b.messages.length,0);
 b.attach(null);assert.equal(b.messages.shift(),'ready');
 const name='麋鹿🦌'.repeat(44)+'.xlsx';
 const download=vm.runInNewContext(read('src/download.js')+'\ndownload',b.ctx);
 assert.equal(download(name,'abc','application/octet-stream'),true);
 const file=JSON.parse(b.messages.shift());
 assert.match(file.name,/\.xlsx$/);assert.ok(Buffer.byteLength(file.name)<=255);assert.equal(file.size,3);
 assert.equal(file.lesson,false);
 b.api.saveLesson('test.html','{}');assert.equal(b.messages.length,0);
 b.reply('cancel');assert.equal(b.api.saveLesson('a/b.html','{}'),true);
 assert.deepEqual(JSON.parse(b.messages.shift()),{name:'a_b.html',size:2,lesson:true});
});
test('Android streams an exact multibyte payload across chunk boundaries and checks HTML import capacity',async()=>{
 const b=bridge();b.attach(null);b.messages.shift();
 const text=JSON.stringify({title:'星装觉醒'.repeat(33000)});
 assert.equal(b.api.saveLesson('中文.html',text),true);
 const meta=JSON.parse(b.messages.shift());assert.equal(meta.size,Buffer.byteLength(text));
 const parts=[];
 for(let i=0;i<3;i++){
  b.reply('next');await new Promise(resolve=>setImmediate(resolve));
  const packet=b.messages.shift();assert.equal(packet[0],':');parts.push(Buffer.from(packet.slice(1),'base64'));
 }
 assert.equal(Buffer.concat(parts).toString(),text);
 b.reply('done');b.api.saveLesson('too-big.html',text.repeat(3));assert.equal(b.messages.length,0);
 assert.equal(b.api.saveLesson('next.html','{}'),true);
});
test('Android chooses lighter motion only for a new profile on constrained devices',()=>{
 const app=read('src/app.js');
 const init=app.slice(app.indexOf('function duelPreferences('),app.indexOf('const defaultRules='))+
   app.slice(app.indexOf('function initData()'),app.indexOf('let S=initData()'));
 function initial(memory,saved){
  const {ctx}=bridge({memory});
  return vm.runInNewContext('let profileAtOpen=null;\n'+init+'\ninitData()',{
   ...ctx,defaultRules:{effects:true},defaults:()=>({}),units:[{id:'demo'}],
   bundle:null,storeKey:'demo',localStorage:{getItem:()=>saved?JSON.stringify({teams:[{},{}],decks:[],motion:saved}):null}
  });
 }
 assert.equal(initial(2).motion,'lite');assert.equal(initial(8).motion,undefined);
 assert.equal(initial(2).rules.relayRule,'hp');
 assert.equal(initial(2,'full').motion,'full');assert.equal(initial(8,'lite').motion,'lite');
});
