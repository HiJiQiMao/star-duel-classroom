'use strict';
// A normal lesson is a single document. A hosted page and the two-page desktop
// build instead use addressable WebP files, read only by an open fitting room.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
// Only publish real classroom layers. A missing shoe is as much a build
// failure as a missing full character. Never ship unrelated images in art/.
const series=(name,n,start=0)=>Array.from({length:n},(_,i)=>name+(i+start));
const flight=[...series('flightW',6),...series('flightP',6)];
const expected=[
 ...flight,
 'thumb0',...series('thumb',8,34),...series('p',30),...series('p',60,2000),...series('p',8,34),...series('p',4,47),'p52','p53',
 ...series('sk',8,34),...series('exp',6),...series('hair',4),...series('styled',4),...series('torso',4),...series('pleat',5,1),
 ...[0,1,2,6,7,8,9,10,11].map(id=>'bg'+id),
 ...'band blouse bluecape boots bow bowSocks bunny cape crown ear ebony faces flatswear heels kitten lace mintskirt neck pleat pumpswear rose shirt staff stellar sweater trouser wing'.split(' ')
].sort();
function checkArtwork(file,bytes){
 if(bytes.length<30||bytes.toString('ascii',0,4)!=='RIFF'||bytes.readUInt32LE(4)+8!==bytes.length||
    bytes.toString('ascii',8,12)!=='WEBP'||!['VP8 ','VP8L','VP8X'].includes(bytes.toString('ascii',12,16))||
    bytes.readUInt32LE(16)>bytes.length-20)throw Error('Invalid fitting-room image '+file);
}
module.exports=function silkAssets(root){
 const folder=path.join(root,'src/silk/art');
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'artwork/silk-flight/manifest.json'),'utf8'));
 if(Object.keys(manifest).length!==flight.length||flight.some(id=>!manifest[id]))throw Error('Incomplete flight manifest');
 const entries=expected.map(id=>{
  const file=id+'.webp';
  const bytes=fs.readFileSync(path.join(folder,file));
  checkArtwork(file,bytes);
  const hash=createHash('sha256').update(bytes).digest('hex');
  if(manifest[id]&&hash!==manifest[id].webp)throw Error('Mismatched flight artwork '+file);
  return {id,bytes,file:'silk-'+id+'-'+hash.slice(0,16)+'.webp'};
 });
 const poster=fs.readFileSync(path.join(folder,'../poster.webp'));
 checkArtwork('poster.webp',poster);
 function inline(){
  return '<template id="silkMedia">'+entries.map(({id,bytes})=>`<i id="silk-${id}">${bytes.toString('base64')}</i>`).join('')+'</template>';
 }
 function external(target){
  const dir=path.join(root,'dist',target);
  fs.mkdirSync(dir,{recursive:true});
  const files=entries.map(e=>e.file);
  for(const {file,bytes} of entries)fs.writeFileSync(path.join(dir,file),bytes);
  // Each deployment consists only of the images in its generated manifest.
  for(const file of fs.readdirSync(dir))if(/^silk-[a-zA-Z0-9]+-[a-f0-9]{16}\.webp$/.test(file)&&!files.includes(file))fs.unlinkSync(path.join(dir,file));
  return '<template id="silkMedia" data-files="'+files.join(' ')+'" data-count="'+files.length+'"></template>';
 }
 return {inline,external,poster};
};
