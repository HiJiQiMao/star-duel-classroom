'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=['decks','goals','bomb','classroom'].map(name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8')).join('\n');

function quick(){
 const bank={id:'bank',name:'演示',list:Array(24)},modal={},fields={};
 const S={rules:{timer:90,goal:4,bombGoal:6},classes:[],rewards:{lose:['猜谜']},
  bombSettings:{source:'numbers',pass:'order',time:30,penalty:'猜谜'}};
 const $=key=>fields[key]??={classList:{toggle(){}}};
 const ctx={act:{},S,modal,$,$$:()=>[],esc:String,icon:()=>'',btn:(id,text)=>text,
  deck:()=>bank,decks:()=>[bank],deckById:id=>id===bank.id?bank:null,modeInfo:id=>({name:id}),
  canRace:()=>false,lifeEnabled:()=>false,supportsLineup:()=>false,distinctPick:()=>false,rosterEntry:()=>'班级名单',
  ensureClassroomMeta(){},ensureRewards(){},playCue(){},save(){},norm:s=>s,
  numberRange:()=>({first:1,last:2,list:ctx.present}),present:['1号','2号'],
  panel:(_,body,foot)=>{modal.open=true;modal.body=body+foot},dismiss:()=>modal.open=false,
  say:text=>modal.toast=text,begin:()=>ctx.route='play',home:()=>ctx.route='settings'};
 vm.runInNewContext(source,ctx);
 ctx.change=(id,value)=>$('#'+id).onchange({target:{value}});
 return ctx;
}

test('Flower quick launch ignores a stale duel shortcut and applies the selected duration only on confirmation',()=>{
 const a=quick(),{S,act,modal}=a;
 S.shortcut={id:'bomb',bank:'bank',time:0,n:2};
 act.launch();
 assert.match(modal.body,/value="30" selected/);
 assert.match(modal.body,/id="fastN"[^>]*value="6"/);
 assert.match(modal.body,/传花设置/);
 assert.doesNotMatch(modal.body,/不限时|先选英雄|班级名单/);
 a.change('fastTime','15');
 assert.equal(S.bombSettings.time,30);
 act.useLaunch('start');
 assert.equal(a.route,'play');
 assert.equal(a.bombOptions().time,15);
 assert.deepEqual({...S.bombSettings},{source:'numbers',pass:'order',time:15,penalty:'猜谜'});
 assert.equal(S.rules.timer,90);
 assert.equal(S.rules.goal,4);
 S.bombSettings.time=0;
 act.launch();
 assert.match(modal.body,/value="0" selected>随机/);
 a.change('fastMode','rush');
 assert.match(modal.body,/value="90" selected/);
 assert.match(modal.body,/不限时/);
 a.change('fastTime','120');
 act.useLaunch('start');
 assert.equal(S.rules.timer,120);
 assert.equal(S.bombSettings.time,0);
});

test('An ineligible flower roster keeps the quick draft open and still allows the settings route',()=>{
 const a=quick(),{S,act,modal}=a;
 a.present=['1号'];
 act.launch();
 a.change('fastMode','bomb');
 assert.match(modal.body,/value="30" selected/);
 a.change('fastTime','45');
 act.useLaunch('start');
 assert.equal(modal.open,true);
 assert.match(modal.toast,/至少/);
 assert.equal(S.bombSettings.time,30);
 assert.equal(a.route,undefined);
 act.useLaunch('pick');
 assert.equal(a.route,'settings');
 assert.equal(a.bombOptions().time,45);
 assert.equal(S.rules.timer,90);
});

test('Choosing a random flower timer on first use leaves the unlimited duel setting intact',()=>{
 const a=quick(),{S,act,modal}=a;
 delete S.bombSettings;
 S.rules.timer=0;
 S.shortcut={id:'bomb',bank:'bank',time:180,n:4};
 act.launch();
 assert.match(modal.body,/value="0" selected>随机/);
 assert.equal(S.bombSettings,undefined);
 act.useLaunch('start');
 assert.equal(a.bombOptions().time,0);
 assert.equal(S.rules.timer,0);
});
