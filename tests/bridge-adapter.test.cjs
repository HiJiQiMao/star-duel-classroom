'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const script=new vm.Script([
 source('mode-info'),source('chem-formula'),source('chemistry'),
 source('leaderboard'),
 source('teams').split('\n').find(line=>line.startsWith('const supportsLineup =')),
 source('bridge-adapter'),'({starBridge,prepareStandings,recordLeaderboard,chemistry})'
].join('\n'));
const groups=[{name:'甲',id:'g1'},{name:'乙',id:'g2'}];
const roster=[{name:'甲',id:'s1',groupId:'g1'},{name:'乙',id:'s2',groupId:'g2'}];
const plain={id:'one',prompt:'测试题',answer:'A',type:'单选题'};
const reaction={id:'two',prompt:'4H2 + 2O2 = 4H2O',answer:'点燃',type:'化学方程式',image:'data:image/png;base64,AQ=='};
const hit={...plain,chosen:'A',right:true},miss={...plain,chosen:'B',right:false};
const side=(name,log,playerClass='c')=>{
 const hits=log.filter(q=>q.right).length;
 return {name,classId:playerClass,hits,score:hits*10,log};
};
// Exercise the bridge entry and exit, with no DOM, browser storage or real host.
function launch({students=roster,teams=groups,mode='classic',winReward=10}={}){
 const packets=[],origin='https://lesson.invalid',noop=()=>{},clean=v=>String(v??'').trim();
 const peer={postMessage:p=>packets.push(structuredClone(p))};
 const window={parent:peer,location:{search:'?starSession=demo',protocol:'https:',origin},
  addEventListener(name,cb){if(name==='message')this.receive=cb},localStorage:{getItem:noop,setItem:noop}};
 const S={rules:{},teams:[{},{}],history:[]};
 const api=script.runInNewContext({window,S,URLSearchParams,app:{},act:{mode:noop},setTimeout:noop,
  console,clean,norm:s=>clean(s).toLowerCase(),clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
  starters:[{id:'a',group:0},{id:'b',group:0}],realms:[0],realmHeroes:[],party:[],relayPicks:new Map(),
  sideLabel:['红方','蓝方'],defaultRoll:()=>({}),bombTimes:[],bombPasses:{},installArtwork:noop,
  hall:noop,syncMotion:noop,rally:{apply:noop},resultTitle:()=>'',say:noop});
 api.starBridge.start();
 const payload={appId:'star-duel',protocol:'star-bridge/v1',sessionId:'demo',appConfig:{mode,winReward},
  classContext:{classId:'c',className:'测试班',students,groups:teams},
  questionBank:{bankId:'bank',items:[plain,reaction]}};
 window.receive({source:peer,origin,data:{type:'STAR_LAUNCH',payload}});
 assert.equal(packets.at(-1).type,'STAR_STARTED');
 function finish(sides,extra={}){
  const r={mode,sides,deckId:'bank',date:1,finish:'score',...extra};
  api.prepareStandings(r);S.history.unshift(r);api.recordLeaderboard(r);
  api.starBridge.saved();api.starBridge.saved();
  assert.equal(packets.filter(p=>p.type==='STAR_REPORT').length,S.history.length);
  return packets.at(-1).report;
 }
 return {S,finish,question:level=>api.chemistry.question(S.decks[0].list[1],'化学',{chemLevel:level})};
}
test('Linked results use the winning roster type and never turn a synthetic team into a student',()=>{
 const students=[{id:'s1',name:'小王',groupId:'g1'},{id:'s2',name:'红方'}];
 for(const teams of [[],[{name:'红方',id:'g1'}]])for(const winReward of [10,0]){
  const {S,finish}=launch({students,teams,mode:'tug',winReward});
  const report=finish([side(S.groups[0].name,[miss,hit]),side(S.groups[1].name,[miss])]);
  assert.deepEqual(report.pointAwards,[]);assert.deepEqual(report.mistakes[0].studentNames,[]);
 }
 const {finish}=launch({mode:'tug'});
 const results=extra=>finish([side('甲',[hit]),side('乙',[miss])],extra).pointAwards;
 assert.deepEqual(results({}).map(a=>[a.targetType,a.targetId,a.delta]),[['group','g1',10]]);
 assert.deepEqual(results({individual:true}).map(a=>[a.targetType,a.targetId,a.delta]),[['student','s1',10]]);
 assert.deepEqual(results({temporary:true}),[]);
 assert.deepEqual(finish([side('甲',[hit],'other'),side('乙',[miss])],{individual:true}).pointAwards,[]);
});
test('Co-op keeps student identities despite duplicate group names and no classId on voyage records',()=>{
 const {finish}=launch({mode:'duo'});
 const report=finish([side('甲',[hit],null),side('乙',[hit],null)],{objective:{won:true}});
 assert.deepEqual(report.pointAwards.map(a=>a.targetId),['s1','s2']);
});
test('Skipped and unclaimed questions never earn points or inflate the returned mistake counts',()=>{
 const {finish}=launch({mode:'rush',winReward:0});
 const report=finish([side('甲',[hit]),side('乙',[{...miss,chosen:'',missed:true}])],{individual:true});
 assert.deepEqual(report.pointAwards.map(a=>a.targetId),['s1']);assert.deepEqual(report.mistakes,[]);
 assert.equal(report.summary.totalQuestions,1);assert.equal(report.summary.accuracyRate,1);
});
test('Linked chemistry mistakes retain the exact ID, prompt and condition needed to recover the source image',()=>{
 const {finish,question}=launch();
 for(const level of ['basic','standard','challenge']){
  const wrong={...question(level),right:false,chosen:'答错'};
  const report=finish([side('甲',[wrong,miss]),side('乙',[wrong])],{individual:true});
  assert.deepEqual(report.mistakes[0],{questionId:reaction.id,prompt:reaction.prompt,correctAnswer:reaction.answer,
   wrongCount:2,studentNames:['甲','乙']});
  assert.equal(report.mistakes[1].questionId,plain.id);
  assert.equal(finish([side('甲',[wrong]),side('乙',[hit])],{deckId:'other'}).mistakes[0].questionId,undefined);
 }
});
