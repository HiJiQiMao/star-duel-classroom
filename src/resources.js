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
 const early=document.getElementById('lobbyMedia')?.content.getElementById('art-'+id);
 return (early||document.getElementById('battleMedia').content.getElementById('art-'+id)).textContent;
}
function mediaEntries(ids){
 const entries=Array.isArray(ids)?[]:Object.create(null);
 for(const [key,id] of Object.entries(ids))Object.defineProperty(entries,key,{enumerable:true,get:()=>mediaData(id)});
 return entries;
}
const artURLs=new Map(),artworkBytes=@ARTWORK@;
let preferDataURL=typeof location==='object'&&location?.protocol==='file:',blobProbeDone=false;
function fallbackArtworkToData(){
 preferDataURL=true;
 const sheet=document.getElementById?.('portraitStyles')?.sheet||document.styleSheets[0];
 if(!sheet)return;
 for(const [id,url] of artURLs.entries()){
  const original=artworkBytes[id];
  if(!original||url===original)continue;
  try{URL.revokeObjectURL?.(url)}catch{}
  artURLs.set(id,original);
  const target=id==='sky'?':root{--sky':'.'+id+'{--pic';
  sheet.insertRule(target+':url("'+original+'")}',sheet.cssRules.length);
 }
}
function artworkURL(original){
 if(preferDataURL)return original;
 try{
  const bytes=base64Bytes(original.slice(original.indexOf(',')+1));
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
  if(!blobProbeDone&&typeof Image==='function'&&typeof location==='object'&&location?.protocol){
   blobProbeDone=true;
   const probe=new Image();
   probe.onerror=fallbackArtworkToData;
   probe.src=url;
  }
  return url;
 }catch{return original}
}
// Large data URLs cost the browser another full parse of several megabytes.
// Use a short-lived URL only when the browser can decode the bytes natively.
// The original bytes remain embedded, and no URL escapes into saved lessons.
function setStageImage(image,data){
 image.decoding='async';
 const parts=!preferDataURL&&typeof data==='string'&&data.length>524288&&Uint8Array.fromBase64&&/^data:(image\/(?:webp|png));base64,/.exec(data);
 if(!parts){image.src=data;return}
 let url;
 function release(){
  if(!url)return;
  image.removeEventListener('load',release);image.removeEventListener('error',onFail);
  URL.revokeObjectURL(url);url='';
 }
 function onFail(){
  release();
  preferDataURL=true;
  image.src=data;
 }
 try{
  const bytes=Uint8Array.fromBase64(data.slice(parts[0].length));
  url=URL.createObjectURL(new Blob([bytes],{type:parts[1]}));
  image.addEventListener('load',release);image.addEventListener('error',onFail);
  image.src=url;
 }catch{release();image.src=data}
}
function installArtwork(ids=Object.keys(artworkBytes)){
 // CSS variables inherit into the entire subtree. Keep their live values short.
 // Only CSSOM rules change, so exported lessons rebuild URLs from their own embedded bytes.
 // A dedicated sheet keeps idle portrait changes out of the main stylesheet.
 const sheet=document.getElementById?.('portraitStyles')?.sheet||document.styleSheets[0];
 for(const id of ids){
  if(artURLs.has(id))continue;
  const original=artworkBytes[id];if(!original)continue;
  const url=artworkURL(original);
  const target=id==='sky'?':root{--sky':'.'+id+'{--pic';
  artURLs.set(id,url);
  sheet.insertRule(target+':url("'+url+'")}',sheet.cssRules.length);
 }
}
// Decode unvisited skins in short bursts. A first click on a mode/album
// installs any outstanding URLs before the new cards can be laid out.
function finishArtwork(){
 const ids=Object.keys(artworkBytes).filter(id=>!artURLs.has(id));
 if(!ids.length)return;
 const drain=()=>{
  if(document.hidden)return;
  installArtwork(ids.splice(0,3));
  if(ids.length)window.requestIdleCallback(drain,{timeout:350});
 };
 if(window.requestIdleCallback)window.requestIdleCallback(drain,{timeout:350});
 else installArtwork(ids);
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
