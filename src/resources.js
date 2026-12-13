// Base64 stays embedded in the offline document. Decode it without making one JS string object per byte.
function base64Bytes(text){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
 const binary=atob(text),bytes=new Uint8Array(binary.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}
function installArtwork(){
 // CSS variables inherit into the entire subtree. Keep their live values short.
 // Only CSSOM rules change, so exported lessons rebuild URLs from their own embedded bytes.
 const images=@ARTWORK@,sheet=document.styleSheets[0];
 for(const [id,original] of Object.entries(images)){
  let url=original;
  try{
   const bytes=base64Bytes(original.slice(original.indexOf(',')+1));
   url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
  }catch{}
  const target=id==='sky'?':root{--sky':'.'+id+'{--pic';
  sheet.insertRule(target+':url("'+url+'")}',sheet.cssRules.length);
 }
}
