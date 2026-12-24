'use strict';
// Create an offline source distribution from the tracked project files only.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const version=require('../package.json').version;
const dest=path.join(root,'release',`星穹对决-星海共鸣-V${version}-源码版`);
const launcherName='启动星穹对决.exe';

function compileLauncher(project,stage){
 const windir=process.env.WINDIR||'C:\\Windows';
 const csc=path.join(windir,'Microsoft.NET','Framework64','v4.0.30319','csc.exe');
 if(process.platform!=='win32'||!fs.existsSync(csc))throw Error('源码随身版需要在 Windows 上使用 .NET Framework 编译启动程序。');
 const png=fs.readFileSync(path.join(project,'desktop','icon.png'));
 const width=png.readUInt32BE(16),height=png.readUInt32BE(20),header=Buffer.alloc(22);
 header.writeUInt16LE(1,2);header.writeUInt16LE(1,4);
 header[6]=width%256;header[7]=height%256;
 header.writeUInt16LE(1,10);header.writeUInt16LE(32,12);
 header.writeUInt32LE(png.length,14);header.writeUInt32LE(22,18);
 const icon=path.join(stage,'.launcher.ico'),output=path.join(stage,launcherName);
 fs.writeFileSync(icon,Buffer.concat([header,png]));
 execFileSync(csc,['/nologo','/codepage:65001','/target:winexe','/optimize+','/platform:x64',
  '/reference:System.Windows.Forms.dll','/reference:System.Web.Extensions.dll','/win32icon:'+icon,'/out:'+output,
  path.join(project,'scripts','source-launcher.cs'),path.join(project,'scripts','source-server.cs')],{stdio:'inherit'});
 fs.unlinkSync(icon);
 execFileSync(output,['--star-duel-check'],{cwd:stage,stdio:'inherit',timeout:20000});
}

function distribute(){
 if(fs.existsSync(dest))throw Error(`已有源码版，请先移出旧包再生成，原文件已保留。\n${dest}`);
 const files=execFileSync('git',['ls-files','--cached','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
 for(const required of ['scripts/source.cjs','scripts/source-server.cs','scripts/source-launcher.cs','src/source.js','package.json'])
  if(!files.includes(required))throw Error('请先将源码版新增文件加入 Git，再生成交付包。缺少 '+required);
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 const stage=fs.mkdtempSync(path.join(path.dirname(dest),'.source-'));
 const project=path.join(stage,'游戏文件');
 try{
  for(const file of files){
   // Build the page from the exported sources, never copy a local course or a stale page.
   if(file==='index.html'||file.startsWith('成品/')||/(^|\/)(课堂数据\/|随身(?:题库|班级)\.json|启动密码\.json)/.test(file))continue;
   const from=path.join(root,file),to=path.join(project,file);
   if(!fs.lstatSync(from).isFile())throw Error(`请检查源码文件 ${file}`);
   fs.mkdirSync(path.dirname(to),{recursive:true});
   fs.copyFileSync(from,to,fs.constants.COPYFILE_EXCL);
  }
  const options={cwd:project,stdio:'inherit',env:{...process.env,STAR_DUEL_PREVIEW:'0'}};
  execFileSync(process.execPath,['scripts/build.cjs','--source'],options);
  execFileSync(process.execPath,['scripts/test.cjs'],options);
  compileLauncher(project,stage);
  const rootItems=fs.readdirSync(stage).sort();
  if(rootItems.join('|')!==[launcherName,'游戏文件'].sort().join('|'))throw Error('源码版外层结构异常。');
  fs.renameSync(stage,dest);
 }catch(error){
  // Only the fresh staging directory belongs to this invocation.
  fs.rmSync(stage,{recursive:true,force:true});
  throw error;
 }
 console.log('源码版已生成',dest);
}
distribute();
