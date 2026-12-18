// Base64 stays embedded in the offline document. Decode it without making one JS string object per byte.
function base64Bytes(text){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
 const binary=atob(text),bytes=new Uint8Array(binary.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}
// Keep large media out of the executable script. Reads are synchronous and
// local to the document, including a previously exported offline lesson.
function mediaData(id){
 return document.getElementById('battleMedia').content.getElementById('art-'+id).textContent;
}
function mediaEntries(ids){
 const entries=Array.isArray(ids)?[]:Object.create(null);
 for(const [key,id] of Object.entries(ids))Object.defineProperty(entries,key,{enumerable:true,get:()=>mediaData(id)});
 return entries;
}
const artURLs=new Map();
function installArtwork(){
 // CSS variables inherit into the entire subtree. Keep their live values short.
 // Only CSSOM rules change, so exported lessons rebuild URLs from their own embedded bytes.
 const images=@ARTWORK@,sheet=document.styleSheets[0];
 for(const id of Object.keys(images)){
  const original=images[id];
  let url=original;
  try{
   const bytes=base64Bytes(original.slice(original.indexOf(',')+1));
   url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
  }catch{}
  const target=id==='sky'?':root{--sky':'.'+id+'{--pic';
  artURLs.set(id,url);
  sheet.insertRule(target+':url("'+url+'")}',sheet.cssRules.length);
 }
}
// Share the exact CSS URLs with the image decoder. Keep only the next screen's
// work queued and let the browser evict decoded pixels under memory pressure.
let artPending=[],artBusy=false;
function warmArtwork(ids){
 if(!ids.length){artPending.length=0;return}
 if(!window.requestIdleCallback||!window.Image?.prototype.decode||document.hidden)return;
 artPending=[...new Set(ids)].filter(id=>artURLs.has(id));
 if(artBusy||!artPending.length)return;
 artBusy=true;
 function next(){
  if(document.hidden||!artPending.length){artPending=[];artBusy=false;return}
  const pic=new Image();
  pic.decoding='async';pic.src=artURLs.get(artPending.shift());
  const done=()=>requestIdleCallback(next);
  pic.decode().then(done,done);
 }
 requestIdleCallback(next);
}
