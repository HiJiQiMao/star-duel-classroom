'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=['mode-info.js','reward-settings.js','portable.js','websave.js'].map(file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8')).join('\n');

function browser(options={}){
 const S={decks:[{id:'a',name:'测试题库'}],unitChanges:{},current:'a',classes:[],history:['private']};
 const ui={S,act:{},downloads:[],problem:{hidden:true},hint:{},button:{},back:0};
 const window={addEventListener(){},...options.window};
 const offer=vm.runInNewContext(script+'\nofferHTMLSave',{
  window,S,act:ui.act,bundle:null,Blob,sourceMarker:options.sourceMarker,sourceID:options.sourceID,openSourceData:()=>({}),
  uid:()=>'example',coverPair:()=>[],courseText:JSON.stringify,courseHTML:text=>[text],decks:()=>S.decks,
  esc:text=>text.replaceAll('<','&lt;'),icon:()=>'',btn:(_,label)=>label,say(){},$$:()=>[],
  $:id=>({'#followHTML':ui.toggle,'.saveProblem':ui.problem,'.saveHint':ui.hint,'[data-do="saveImportHTML"]':ui.button})[id],
  panel(title,body,buttons,{close}){ui.body=body;ui.close=close;ui.toggle=body.includes('id="followHTML"')?{checked:false}:null},
  download(name,parts){ui.downloads.push({name,data:JSON.parse(parts.join(''))})}
 });
 ui.offer=(localOK=true)=>offer('已导入 <测试>',()=>ui.back++,localOK);
 ui.save=()=>ui.act.saveImportHTML(null,ui.button);
 return ui;
}

test('A full browser keeps linked roster deletion and undo in sync with HTML, with no false success when unlinked',async()=>{
 const app=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
 const saveCode=app.slice(app.indexOf('const savedBlocks='),app.indexOf('function say('));
 const S={decks:[],current:'mix',unitChanges:{},classes:[{id:'one',label:'一班',people:['示例甲','示例乙']}],history:[]};
 const original=S.classes,files=[],tick=()=>new Promise(resolve=>setImmediate(resolve));
 const window={addEventListener(){},showSaveFilePicker:async()=>({name:'最新.html',createWritable:async()=>({
  async write(blob){files.push(JSON.parse(await blob.text()))},async close(){}
 })})};
 const api=vm.runInNewContext([script,saveCode,'({save,linkHTML,htmlStatus,act})'].join('\n'),{
  S,window,bundle:null,act:{},Blob,uid:()=>'id',coverPair:()=>[],courseText:JSON.stringify,courseHTML:s=>[s],
  localStorage:{setItem(){throw Error('full')}},storeKey:'demo',selectionSave:0,clearTimeout,queueMicrotask,
  modal:{open:false},say(){},$$:()=>[]
 });
 await api.linkHTML(()=>{});
 S.classes=[];assert.equal(api.save(),true);await tick();
 assert.deepEqual(files[1].roster.classes,[]);
 assert.match(api.htmlStatus(),/已写入.*浏览器空间不足/);
 S.classes=original;assert.equal(api.save(),true);await tick();
 assert.deepEqual(files[2].roster.classes,original);
 api.act.unlinkHTML();S.classes=[];assert.equal(api.save(),false);await tick();
 assert.equal(files.length,3);
});
test('Source folders, desktop and Android apps never offer an HTML save after importing',()=>{
 const bridge={load:()=>({status:'new',token:'new'}),save:()=>({status:'ok',token:'ok'})};
 for(const config of [{sourceMarker:true},{sourceID:'local'},{window:{starDuelBanks:bridge}},{window:{starDuelAndroid:{}}},
  {window:{starDuelClasses:bridge}},{window:{navigator:{userAgent:'Electron/45.0'}}}]){
  const ui=browser(config);
  assert.equal(ui.offer(),false);assert.equal(ui.body,undefined);
 }
});

test('A standalone download carries every class and question bank after a privacy reminder',async()=>{
 const ui=browser();
 ui.S.classes=[{id:'a',label:'一班',people:['学生甲']},{id:'b',label:'二班',people:['学生乙']}];
 assert.equal(ui.offer(),true);
 assert.match(ui.body,/原 HTML 文件还没更新/);assert.match(ui.body,/新下载的 HTML 文件/);
 assert.match(ui.body,/学生姓名/);assert.match(ui.body,/2 个班/);assert.doesNotMatch(ui.body,/学生甲|<测试>/);
 assert.equal(ui.toggle,null);assert.equal(ui.downloads.length,0);
 await ui.save();
 const [{name,data}]=ui.downloads;
 assert.match(name,/含名单\.html$/);assert.deepEqual(data.library.decks,ui.S.decks);
 assert.deepEqual(data.roster.classes,ui.S.classes);assert.equal(data.history,undefined);
 assert.equal(ui.back,1);assert.equal(ui.act.saveImportHTML,undefined);
});

test('Dismissing a quota warning never writes a file or discards the imported bank',()=>{
 const ui=browser();
 ui.offer(false);assert.match(ui.body,/空间不足/);assert.doesNotMatch(ui.body,/学生姓名/);
 ui.close();assert.equal(ui.back,1);assert.equal(ui.downloads.length,0);
 assert.equal(ui.S.decks[0].name,'测试题库');assert.equal(ui.act.saveImportHTML,undefined);
});

test('Cancelling the picker keeps the prompt open and a failed write allows a manual download',async()=>{
 let cancel=true;
 const ui=browser({window:{async showSaveFilePicker(){
  if(cancel)throw new DOMException('cancel','AbortError');
  return {async createWritable(){throw Error('full')}};
 }}});
 ui.offer();assert.equal(ui.toggle.checked,false);ui.toggle.checked=true;ui.toggle.onchange();
 assert.match(ui.hint.innerHTML,/确认覆盖/);assert.match(ui.button.innerHTML,/选择文件并保存/);
 await ui.save();assert.equal(ui.problem.hidden,true);assert.equal(ui.back,0);
 cancel=false;ui.toggle.checked=true;await ui.save();
 assert.equal(ui.problem.hidden,false);assert.equal(ui.toggle.checked,false);assert.equal(ui.downloads.length,0);
 assert.match(ui.hint.innerHTML,/新下载的 HTML 文件/);assert.match(ui.button.innerHTML,/下载新 HTML/);
 await ui.save();assert.equal(ui.downloads.length,1);assert.equal(ui.back,1);
});

test('A linked HTML stops repeat prompts until the teacher unlinks it',async()=>{
 let saved;
 const ui=browser({window:{showSaveFilePicker:async()=>({name:'课堂.html',createWritable:async()=>({
  async write(blob){saved=JSON.parse(await blob.text())},async close(){}
 })})}});
 ui.offer();ui.toggle.checked=true;await ui.save();
 assert.deepEqual(saved.library.decks,ui.S.decks);assert.equal(ui.back,1);
 assert.equal(ui.offer(),false);ui.act.unlinkHTML();assert.equal(ui.offer(),true);
});

test('The post-import HTML carries only both prize lists and visibility, not previous draws',async()=>{
 const ui=browser();ui.S.rewards={win:['<星星>','<星星>'],lose:['唱歌'],target:'private'};ui.S.rewardPublic=false;
 ui.offer();await ui.save();
 const {data}=ui.downloads[0];assert.deepEqual(data.rewards,{win:['<星星>','<星星>'],lose:['唱歌']});
 assert.equal(data.rewardPublic,false);assert.doesNotMatch(JSON.stringify(data),/private/);
});
