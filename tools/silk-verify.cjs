'use strict';
// Run against a finished document. No rebuild, user browser profile, browser
// download or network service is needed. The optional site test uses loopback.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const engines=['chrome','msedge','firefox','webkit'];
const checks=['hall','health','match','layout','classroom','shared','materials','illustrated','archive','art','flight','atelier','effects','rosters','reading','notation','crossover','portable','audio','whiteboard','guide'];
const tokens=process.argv.slice(2);
if(tokens.includes('--help')){
 console.log('npm run test:classroom -- chrome,msedge,firefox,webkit [--release] [--site] [--only=match,layout]');
 console.log('默认用 Chrome 检查 dist/index.html。--release 使用根目录 index.html。--site 额外检查 dist/site。');
 console.log('可选检查',checks.join(', '));
 process.exit(0);
}
function selected(arg,options){
 const list=[...new Set(arg.split(','))];
 for(const k of list)if(!options.includes(k))throw Error('无法识别 '+JSON.stringify(k)+'，可选 '+options.join(', '));
 return list;
}
const targets=selected(tokens.length&&!tokens[0].startsWith('--')?tokens.shift():'chrome',engines);
const file=tokens.includes('--release')?'index.html':'dist/index.html';
const site=tokens.includes('--site');
const guide='使用手册.html';
let suite=checks;
for(const flag of tokens){
 if(flag.startsWith('--only=')&&suite===checks)suite=selected(flag.slice(7),checks);
 else if(!['--release','--site'].includes(flag))throw Error('未知参数 '+flag+'。运行 --help 查看用法。');
}
const all=[];
for(const browser of targets){
 for(const name of suite){
  if(name==='whiteboard'&&!['chrome','msedge'].includes(browser))continue;
  all.push({browser,name});
 }
}
if(site)all.push({browser:'chrome',name:'site'});
if(!all.length)throw Error('没有可运行项目。白板多点检查需要 Chrome 或 Edge。');
require.resolve('playwright');
if(suite.includes('illustrated')||suite.includes('notation')){
 const cmd=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
 if(spawnSync(cmd,['-B','-c','import xlsxwriter'],{windowsHide:true}).status!==0)
  throw Error('图文 Excel 检查需要带 xlsxwriter 的 Python 3。可通过 PYTHON 指定解释器。');
}
const digest=name=>createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex');
const files=[file];
if(suite.includes('guide'))files.push(guide);
if(site)files.push('dist/site/index.html');
const report={started:new Date().toISOString(),files:Object.fromEntries(files.map(f=>[f,digest(f)])),runs:[]};
const dist=path.join(root,'dist');fs.mkdirSync(dist,{recursive:true});
const dir=fs.mkdtempSync(path.join(dist,'classroom-check-'));
const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log('检查目录',dir);save();
for(const {browser,name} of all){
 const label=name+'-'+browser,out=path.join(dir,label),start=Date.now();
 const args=name==='audio'||name==='whiteboard'?[file,browser]:name==='site'?['dist/site',out,browser,file]:[name==='guide'?guide:file,out,browser];
 const tool=name==='whiteboard'?'tools/whiteboard-check.cjs':name==='health'?'tools/battle-health.cjs':`tools/silk-${name}.cjs`;
 console.log(`[${report.runs.length+1}/${all.length}]`,label);
 const fd=fs.openSync(out+'.log','wx');let child;
 try{child=spawnSync(process.execPath,[tool,...args],{cwd:root,stdio:['ignore',fd,fd],windowsHide:true})}
 finally{fs.closeSync(fd)}
 const text=fs.readFileSync(out+'.log','utf8'),seconds=Math.round((Date.now()-start)/100)/10;
 const run={name,browser,seconds,code:child.status,log:label+'.log'};
 if(name==='audio'&&text.includes('UNAVAILABLE'))run.limitation='仅验证无声运行，播放能力未验证';
 if(child.error)run.error=child.error.message;
 report.runs.push(run);save();
 if(run.code!==0){console.error('未通过',label,run.error||text.slice(-650));process.exitCode=1}
 else console.log('通过',seconds+'s',run.limitation||'');
}
report.changed=files.filter(f=>report.files[f]!==digest(f));
if(report.changed.length){console.error('检查中成品发生变化',report.changed);process.exitCode=1}
report.finished=new Date().toISOString();report.passed=report.runs.filter(r=>r.code===0).length;save();
console.log('完成',report.passed+'/'+report.runs.length,'个检查。报告位于',path.join(dir,'report.json'));
