'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const prep=read('prep'),review=prep.slice(prep.indexOf('const reviewKey='),prep.indexOf('let mergedRows='));
const code=new vm.Script(['rich','report','lecture','results'].map(read).join('\n')+`
 showResult=r=>{lastReport=r};
 practiceCard=()=>{};
 function workbench(banks){
  let matches,misses,reviewLimit,reviewScope='all';
  ${review}
  showReview();
  return {matches,repeatMisses};
 }
 ({saveFinishedReport,reportArt,openLecture,workbench,practice:()=>practice})
`);
const original='data:image/png;base64,'+'A'.repeat(5000)+'B';
const other=original.replace('AAA','AAC');
const shot={prompt:'看图作答',kind:'整题截图',answer:'C',chosen:'A',pic:'1.png',right:false};
const text={prompt:'2+1',answer:'3',chosen:'4',right:false};
const makeReport=(...log)=>({deckId:'math',mode:'classic',sides:[{log}]});
function classroom(images){
 const deck={id:'math',images},ui={},notices=[],tables=[],panels=[],noop=()=>{};
 const ctx={S:{history:[]},act:{},deckById:()=>deck,document:{addEventListener:noop},save:noop,recordLeaderboard:noop,
  Map,num:String,clean:String,esc:String,norm:String,icon:noop,btn:noop,ic:noop,title:noop,shuffle:list=>list,
  $:id=>ui[id]??={value:''},prepSession:{},say:t=>notices.push(t),panel:(_,body)=>panels.push(body),
  mixedColumns:[],saveQuestionTable:(name,rows,pictures)=>tables.push({rows,pictures}),
  bank:()=>({rows:[],pics:new Map()}),prepQuestionKey:r=>r[0],uniqueName:(_,name)=>name,ask:noop};
 return {...ctx,...code.runInNewContext(ctx),deck,notices,tables,panels,ui};
}

test('A saved report checks only played pictures, keeps text and rejects a same-name replacement',()=>{
 let used=0,unused=0;
 const a=classroom({get '1.png'(){used++;return original},get '2.png'(){unused++;throw Error('unused')}});
 const r=makeReport(shot,shot,text);
 a.saveFinishedReport(r);
 assert.equal(used,1);assert.equal(unused,0);
 const history=JSON.stringify(a.S.history);
 assert.ok(history.length<1000);
 const [stored]=JSON.parse(history);
 assert.match(a.reportArt(shot,stored),/src="data:image/);
 a.deck.images={'1.png':other};
 assert.match(a.reportArt(shot,stored),/原题图已变更/);
 a.openLecture(stored,()=>{});a.act.reveal();
 assert.match(a.panels.at(-1),/正确答案/);assert.doesNotMatch(a.panels.at(-1),/data:image/);
 a.act.saveMistakes();assert.equal(a.tables.length,0);assert.match(a.notices.at(-1),/恢复原图/);
 a.act.retry();assert.equal(a.practice().list.length,1);assert.equal(a.practice().list[0].prompt,text.prompt);
 assert.match(a.notices.at(-1),/已跳过 2 道截图题/);
 a.deck.images['1.png']=original;
 a.act.saveMistakes();assert.equal(a.tables[0].pictures['1.png'],original);
 a.act.retry();assert.equal(a.practice().list.length,3);
});

test('Detached desktop originals can be retried and legacy reports with only filenames stay readable',()=>{
 let online=true;
 const a=classroom({get '1.png'(){if(!online)throw Error('disk');return original}});
 const r=makeReport(shot);a.saveFinishedReport(r);
 online=false;assert.match(a.reportArt(shot,r),/暂时无法读取/);
 a.act.retry();assert.equal(a.practice(),null);assert.match(a.notices.at(-1),/已跳过 1 道截图题/);
 online=true;a.act.retry();assert.equal(a.practice().list.length,1);
 assert.match(a.reportArt(shot,makeReport(shot)),/src="data:image/);
 assert.match(a.reportArt(shot,r),/src="data:image/);
});

test('Workbench separates old screenshots and never copies a replacement into a practice bank',()=>{
 const a=classroom({'1.png':original});
 a.saveFinishedReport(makeReport(shot,text));
 a.deck.images['1.png']=other;
 a.saveFinishedReport(makeReport(shot,text));
 const bank={id:'math',name:'数学',pics:new Map([['1.png',other]]),rows:[
  [shot.prompt,shot.answer,'','','','',shot.kind,shot.pic],[text.prompt,text.answer]
 ]};
 const board=a.workbench([bank]);
 assert.equal(board.matches.length,3);
 assert.deepEqual(Array.from(board.matches,m=>m.at),[1,0,-1]);
 assert.match(a.ui['#misses'].innerHTML,/原题已变更/);
 bank.pics.set('1.png',original);
 board.repeatMisses();assert.match(a.notices.at(-1),/不足两道/);
});
