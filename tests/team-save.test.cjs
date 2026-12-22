'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../src/teams.js'),'utf8');
test('Saving teams under a storage quota keeps the editable draft and the old matchup until a successful retry',()=>{
 const old=[{name:'甲'},{name:'乙'}],S={teams:old,rules:{turns:false},useGroups:true};
 let ok=false,refreshes=0,warning;
 const ctx={act:{},S,clean:s=>s,$:()=>({checked:true}),save:strict=>{assert.equal(strict,true);return ok},
  say:s=>warning=s,refreshSetup:()=>refreshes++};
 const read=vm.runInNewContext(code+`
 rosters=['红','蓝'].map(name=>({name,members:[{name:'球员'}]}));matchTeams=[{},{}];
 ()=>({rosters,matchTeams})`,ctx);
 ctx.act.saveTeams();
 assert.equal(S.teams,old);assert.equal(S.rules.turns,false);assert.equal(S.useGroups,true);
 assert.equal(refreshes,0);assert.match(warning,/未保存/);assert.equal(read().rosters[0].name,'红');assert.ok(read().matchTeams);
 ok=true;ctx.act.saveTeams();
 assert.equal(S.teams[0].name,'红');assert.equal(S.rules.turns,true);assert.equal(S.useGroups,false);
 assert.equal(read().matchTeams,null);assert.equal(refreshes,1);
});
