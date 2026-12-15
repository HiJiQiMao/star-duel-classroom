'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const format=require('../desktop/classroom-format.cjs')();
const source=fs.readFileSync(path.join(__dirname,'../src/source-files.js'),'utf8');
const {createHash,webcrypto}=require('node:crypto');
const hash=value=>value===null?null:createHash('sha256').update(value,'utf8').digest('hex');
const open=vm.runInNewContext(source+'\nopenSourceServer',{Blob,crypto:webcrypto,TextEncoder});
const banks={decks:[{id:'words',name:'词语',tag:'自选',list:[['春','暖'],['夏','凉']]}],unitChanges:{math:null},current:'words'};
const roster={classes:[{id:'room',label:'示例班',people:['甲','乙']}],lastClass:'room'};
const empty={decks:[],unitChanges:{math:null},current:''};
const raw=(value,id)=>JSON.stringify({format:1,id,...value});
const clone=value=>JSON.parse(JSON.stringify(value));
function server(initial={banks:null,roster:null,backup:null}){
 const api={disk:{...initial},requests:[],fail:false};
 api.fetch=async(url,options={})=>{
  api.requests.push({url,options});
  if(api.fail)throw Error('offline');
  if(url.startsWith('/api/ping'))return new Response(null,{status:204});
  if(!url.includes('token=1234567890abcdef'))return new Response('',{status:403});
  if(!options.method)return Response.json(api.disk);
  const body=JSON.parse(options.body),keys=Object.keys(body.writes);
  if(keys.includes('banks'))keys.push('backup');
  for(const key of keys){
   if(body.expected[key]!==hash(api.disk[key]))
    return Response.json({error:'changed'},{status:409});
  }
  if(body.writes.banks!==undefined){
   if(!body.recoveringBanks&&api.disk.banks!==null)api.disk.backup=api.disk.banks;
   api.disk.banks=body.writes.banks;
  }
  if(body.writes.roster!==undefined)api.disk.roster=body.writes.roster;
  return Response.json({ok:true,saved:Object.fromEntries(keys.map(k=>[k,hash(api.disk[k])]))});
 };
 return api;
}
test('Server bridge preserves portable IDs, deletions and the desktop JSON format',async()=>{
 const api=server(),files=open(format,'1234567890abcdef',api.fetch);
 assert.deepEqual(clone(await files.load()),{banks:null,roster:null});
 await files.save({banks,roster});
 assert.deepEqual(JSON.parse(api.requests.at(-1).options.body).expected,{banks:null,backup:null,roster:null});
 const first=JSON.parse(api.disk.banks),names=JSON.parse(api.disk.roster);
 assert.deepEqual(format.banksOnly(first),banks);assert.deepEqual(format.classesOnly(names),roster);
 await files.save({banks:empty,roster:{classes:[]}});
 assert.equal(JSON.parse(api.disk.banks).id,first.id);assert.equal(JSON.parse(api.disk.roster).id,names.id);
 assert.deepEqual(format.banksOnly(JSON.parse(api.disk.banks)),empty);
 assert.deepEqual(format.classesOnly(JSON.parse(api.disk.roster)),{classes:[],lastClass:''});
 assert.equal(api.disk.backup,raw(banks,first.id));
});
test('Only changed files travel, with UTF-8 SHA-256 hashes for their original versions',async()=>{
 const initial={banks:raw(banks,'bank')+'\r\n',roster:raw(roster,'class'),backup:raw(empty,'bank')};
 const api=server(initial),files=open(format,'1234567890abcdef',api.fetch);
 await files.load();await files.save({roster:{classes:[]}});
 const names=JSON.parse(api.requests.at(-1).options.body);
 assert.deepEqual(names.expected,{roster:hash(initial.roster)});
 assert.deepEqual(Object.keys(names.writes),['roster']);
 await files.save({banks:empty});
 const questions=JSON.parse(api.requests.at(-1).options.body);
 assert.deepEqual(questions.expected,{banks:hash(initial.banks),backup:hash(initial.backup)});
 assert.deepEqual(Object.keys(questions.writes),['banks']);
 await files.save({banks});
 assert.deepEqual(JSON.parse(api.requests.at(-1).options.body).expected,
  {banks:hash(questions.writes.banks),backup:hash(initial.banks)});
});
test('A valid bank backup can be restored while corrupt classroom files stay untouched',async()=>{
 const valid=raw(banks,'saved'),api=server({banks:'{',roster:null,backup:valid}),files=open(format,'1234567890abcdef',api.fetch);
 assert.deepEqual(clone(await files.load()),{banks,roster:null,backup:true});
 await files.save({banks});assert.equal(api.disk.banks,valid);assert.equal(api.disk.backup,valid);
 api.disk.banks='bad';api.disk.backup='also bad';
 await assert.rejects(files.load(),/随身题库/);assert.equal(api.disk.banks,'bad');
 api.disk.banks=valid;api.disk.roster='{}';
 await assert.rejects(files.load(),/随身班级/);assert.equal(api.disk.roster,'{}');
});
test('A stale page cannot replace newer disk changes',async()=>{
 const initial={banks:raw(banks,'bank'),roster:raw(roster,'class'),backup:null},api=server(initial);
 const left=open(format,'1234567890abcdef',api.fetch),right=open(format,'1234567890abcdef',api.fetch);
 await left.load();await right.load();await left.save({banks:empty});
 await assert.rejects(right.save({banks}),/其他窗口/);
 assert.deepEqual(format.banksOnly(JSON.parse(api.disk.banks)),empty);
 // A bank edit does not block an independent roster update.
 await right.save({roster:{classes:[]}});
 assert.deepEqual(format.classesOnly(JSON.parse(api.disk.roster)),{classes:[],lastClass:''});
 await assert.rejects(right.save({banks}),/其他窗口/);
});
test('Saving banks never adopts a roster deleted by another window as the local baseline',async()=>{
 const api=server({banks:raw(banks,'bank'),roster:raw(roster,'class'),backup:null});
 const left=open(format,'1234567890abcdef',api.fetch),right=open(format,'1234567890abcdef',api.fetch);
 await left.load();await right.load();
 await left.save({roster:{classes:[]}});
 await right.save({banks:empty});
 await assert.rejects(right.save({roster}),/其他窗口/);
 assert.deepEqual(JSON.parse(api.disk.roster).classes,[]);
});
test('A successful response must confirm the submitted contents and bank backup',async()=>{
 const api=server({banks:raw(banks,'bank'),roster:raw(roster,'class'),backup:null});
 const files=open(format,'1234567890abcdef',async(url,opts)=>{
  if(!opts.method)return api.fetch(url,opts);
  return Response.json({ok:true,saved:{banks:hash(raw(empty,'bank')),backup:null,roster:hash(api.disk.roster)}});
 });
 await files.load();
 await assert.rejects(files.save({banks:empty}),/无法确认/);
 await assert.rejects(files.save({roster:{classes:[]}}),/无法确认/);
});
test('Invalid input, oversized data and a stopped launcher never mutate files',async()=>{
 const api=server(),files=open(format,'1234567890abcdef',api.fetch);await files.load();
 await assert.rejects(files.save({roster:{classes:[{}]}}),/格式/);assert.equal(api.requests.length,1);
 const tiny=open({...format,limit:12},'1234567890abcdef',api.fetch);await tiny.load();
 await assert.rejects(tiny.save({banks}),/超过/);
 assert.equal(await files.ping(),true);
 api.fail=true;assert.equal(await files.ping(),false);
 await assert.rejects(files.save({banks}),/重新启动/);assert.equal(api.disk.banks,null);
 assert.throws(()=>open(format,'short',api.fetch),/启动地址/);
});
