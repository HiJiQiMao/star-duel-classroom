'use strict';
const fs=require('node:fs'),path=require('node:path');
const {randomUUID}=require('node:crypto');

// A fresh distribution gets its own marker. A rebuild must keep the teacher's
// directory, its marker and all existing data intact.
function classroomFolder(root){
 const dir=path.join(root,'课堂数据'),guide=path.join(dir,'使用说明.txt');
 fs.mkdirSync(dir,{recursive:true});
 const current=fs.existsSync(guide)?fs.readFileSync(guide,'utf8'):'';
 const found=current.match(/^目录标识 ([a-f0-9-]{36})$/m)?.[1];
 if(current&&!found)throw Error('无法识别「课堂数据」中的使用说明，已保留原文件。');
 const id=found||randomUUID();
 const text=`星穹对决 · 课堂数据

双击源码版外层的「启动星穹对决.exe」。启动程序会自动使用本文件夹，无需手动选择位置。
题库写入「随身题库.json」，班级和学生姓名写入「随身班级.json」。
「随身题库.json.bak」是上一次的题库备份。名单不另存副本。
启用启动密码后，请保留「启动密码.json」，恢复码请由老师单独保管。

等保存完成后关闭游戏，复制或压缩整套源码版，换电脑后仍从外层启动程序打开。
不要直接打开「游戏文件」里的 index.html，那样浏览器无法把修改写回当前文件夹。
班级文件含学生姓名，请勿公开分享。请保留本说明和完整目录。

目录标识 ${id}
`;
 if(!current)fs.writeFileSync(guide,text,{flag:'wx'});
 const seed=(name,value)=>{
  const file=path.join(dir,name);
  if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify({format:1,id:randomUUID(),...value}),{flag:'wx'});
 };
 if(!fs.existsSync(path.join(dir,'随身题库.json.bak')))seed('随身题库.json',{decks:[],unitChanges:{},current:'mix'});
 seed('随身班级.json',{classes:[],lastClass:''});
 return id;
}
module.exports=classroomFolder;
