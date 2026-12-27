'use strict';
// On the hosted edition, a classroom that only plays the wardrobe should
// never download the other game's battle sheets. The offline build is kept
// independent and continues to carry the bytes in its original templates.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
module.exports=function siteMedia(root){
 const dir=path.join(root,'dist/site'),used=new Set();
 fs.mkdirSync(dir,{recursive:true});
 function write(prefix,ext,bytes){
  const digest=createHash('sha256').update(bytes).digest('hex').slice(0,16);
  const file=`${prefix}-${digest}.${ext}`;
  fs.writeFileSync(path.join(dir,file),bytes);used.add(file);return file;
 }
 // Keep the exact encoded clips. One file per language avoids hundreds of
 // requests on a slow classroom network, including the offline export path.
 function audio(prefix,entries){
  const parts=entries.map(value=>Buffer.from(value,'base64'));
  if(parts.some((part,i)=>!part.length||part.toString('base64')!==entries[i]))throw Error('Invalid sound bank '+prefix);
  const file=write('sound-'+prefix,prefix.startsWith('music-')?'mp3':'bin',Buffer.concat(parts));
  let offset=0;
  return parts.map(bytes=>{
   const id=`${file}#${offset}:${bytes.length}`;
   offset+=bytes.length;return id;
  });
 }
 function publish(id,data){
  if(id.startsWith('music-'))return audio(id,[data])[0];
  const match=/^data:image\/(webp|png);base64,/.exec(data);
  // Small wardrobe preview is part of the hall, even on a slow connection.
  if(!match||id==='portrait-silk-gate')return data;
  const bytes=Buffer.from(data.slice(match[0].length),'base64');
  return write('scene-'+id,match[1],bytes);
 }
 function finish(){
  for(const file of fs.readdirSync(dir))if(/^(?:scene|sound)-[a-z0-9-]+-[a-f0-9]{16}\.(?:png|webp|mp3|bin)$/.test(file)&&!used.has(file))fs.unlinkSync(path.join(dir,file));
 }
 return {publish,audio,finish};
};
