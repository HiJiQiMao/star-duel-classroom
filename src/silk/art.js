// Large images are addressed by key. The streamed HTML, the site and the
// two-page desktop app differ only in where those exact WebP bytes live.
const images=new Map(),urls=new Map(),pendingPaint=new Map(),shownModels=new WeakMap();
const decodedSizes=new Map();
let visualFrame=0,faceStyle,artFailure=false,refitTimer=0;
function imageURL(key){
 if(urls.has(key))return urls.get(key);
 let url;
 if(key==='air-pet-6')url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(courierFox());
 else if(key.startsWith('post-'))url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(postDecoration(key));
 else{
  const id=key.startsWith('air-')?airFiles.get(key):key;
  const node=silkMediaNode(),files=silkManifest(node);
  if(files)url=files.get(id);
  else{
   const bytes=node?.content.getElementById('silk-'+id)?.textContent;
   if(bytes)url='data:image/webp;base64,'+bytes;
  }
 }
 if(!url)throw Error('缺少试衣间素材 '+key);
 urls.set(key,url);
 if(urls.size>36)urls.delete(urls.keys().next().value);
 return url;
}
function pic(key){
 let job=images.get(key);
 if(!job){
  job=new Promise((resolve,reject)=>{
   const image=new Image();image.decoding='async';
   image.onload=()=>{
    if(images.get(key)===job){
     decodedSizes.set(key,image.naturalWidth*image.naturalHeight*4);
     trimImages();
    }
    resolve(image);
   };
   image.onerror=()=>reject(Error('无法读取衣橱图片 '+key));
   image.src=imageURL(key);
  }).catch(error=>{
   // Both synchronous manifest failures and asynchronous decode errors
   // are retryable. A late failure cannot evict a newer, healthy request.
   if(images.get(key)===job){images.delete(key);urls.delete(key)}
   throw error;
  });
 }else images.delete(key);
 images.set(key,job);
 // Only the current few portraits and wardrobe layers stay decoded.
 trimImages();
 return job;
}
// A full resolution portrait costs up to 6 MiB after decoding. Bound
// decoded surfaces as well as the count of small accessory layers.
function trimImages(){
 let bytes=0;for(const size of decodedSizes.values())bytes+=size;
 while(images.size>20||bytes>44*1024*1024&&images.size>1){
  const key=images.keys().next().value;
  bytes-=decodedSizes.get(key)||0;decodedSizes.delete(key);images.delete(key);
 }
}
function face(i){
 if(!faceStyle?.isConnected){
  faceStyle=document.createElement('style');
  try{faceStyle.textContent='.silkFace{background-image:url("'+imageURL('faces')+'")}'}catch{missingArt()}
  document.body.appendChild(faceStyle);
 }
 return `<span aria-hidden="true" class="silkFace" style="background-position:${(i%10)*100/9}% ${Math.floor(i/10)*20}%"></span>`;
}
function avatar(id,wear,label){
 return `<canvas id="silk-${id}" class="silkModel" width="380" height="470" role="img" aria-label="${esc(label||PEOPLE[wear.person].name)}的造型"></canvas><i class="silkSpark" aria-hidden="true"></i><i class="silkSpark" aria-hidden="true"></i>`;
}
function missingArt(){
 if(artFailure||!screen.startsWith('silk'))return;
 artFailure=true;say('暂时无法读取部分衣橱图片。答题仍可继续，请检查网络或离线文件是否完整。',5500);
}
function portraitWidth(canvas){
 const scale=clamp((window.devicePixelRatio||1)*1.12,2,2.5);
 const pixels=Math.min(canvas.clientWidth,canvas.clientHeight*38/47)*scale;
 // Wide fitting-room and photographic views get the original detail.
 // The 38:47 ratio keeps every seam on the same coordinate system.
 const large=canvas.id==='silk-mirror'||canvas.closest('.silkPhoto,.silkCloseup');
 return 38*clamp(Math.ceil(pixels/38),9,large?34:28);
}
// Place small accents in the painted 380 x 470 frame, not the possibly much
// wider seat. The face stays still and there is no per-frame canvas repaint.
function alignDetails(canvas,layer){
 const w=canvas.clientWidth,h=canvas.clientHeight,s=Math.min(w/380,h/470);
 const top=canvas.closest('.silkCloseup')?0:h-s*470;
 layer.style.cssText=`left:${canvas.offsetLeft+(w-s*380)/2}px;top:${canvas.offsetTop+top}px;width:${s*380}px;height:${s*470}px`;
}
function dressDetails(canvas,look,live){
 const stand=canvas.parentElement;
 let layer=stand.querySelector('.silkDetails');
 if(!live){layer?.remove();return}
 if(!layer){layer=document.createElement('span');layer.className='silkDetails';layer.setAttribute('aria-hidden','true');stand.appendChild(layer)}
 const [,neck,waist]=fitFor(look);
 const spot=(x,y,w,h=w)=>`left:${(40+x-w/2)*100/380}%;top:${(10+y-h/2)*100/470}%;width:${w*100/380}%;height:${h*100/470}%`;
 const gleam=(x,y,w)=>`<i class="silkJewel" style="${spot(x,y,w)}"></i>`;
 const brooch=male(look)?neck+13:[1,7].includes(look.gems)?neck+20:neck+32;
 let content=gleam(150,brooch,13)+gleam(151,waist+(look.skirt?10:3),19);
 if(look.wings){const [,,,,x,y]=wingBox(look);content+=gleam(x,y,26)}
 if(look.pet){
  const [x,y,w,h]=companionBox(look);
  if(look.pet===26){
   // An inline SVG needs unique gradient IDs even with four identical pets.
   const prefix=canvas.id+'-pet-';
   const fox=courierFox().replaceAll('id="','id="'+prefix).replaceAll('url(#','url(#'+prefix);
   content+=`<span class="silkCourier" style="${spot(x,y,w,h)}">${fox}</span>`;
  }
  content+=`<i class="silkPetWish ${look.pet>=23&&look.pet<=25?'silkJetWish':''}" style="${spot(x+13,y-h*.52,17)}"></i>`;
 }
 layer.innerHTML=content;alignDetails(canvas,layer);
}
// Sample only the painted costume, independent of seat, gender or palette.
// A tiny reusable surface handles dye, custom skirts and layered uniforms.
let swatch;
function lightRunway(canvas,runway){
 try{
  const s=canvas.width/380;
  swatch??=canvasOf(8,12).getContext('2d',{willReadFrequently:true});
  swatch.globalCompositeOperation='copy';
  swatch.drawImage(canvas,150*s,104*s,80*s,224*s,0,0,8,12);
  const pixels=swatch.getImageData(0,0,8,12).data;
  let sum=0,n=0;
  for(let i=0;i<pixels.length;i+=4){
   if(pixels[i+3]<128)continue;
   sum+=pixels[i]*.3+pixels[i+1]*.59+pixels[i+2]*.11;n++;
  }
  runway.dataset.light=n&&sum/n>158?'violet':'pearl';
 }catch{swatch=null;delete runway.dataset.light}
}
// A teacher may start in a small window, then move to the projector or go
// fullscreen. Only rebuild visible portraits when their pixel budget changes.
window.addEventListener('resize',()=>{
 if(!screen.startsWith('silk'))return;
 clearTimeout(refitTimer);
 refitTimer=setTimeout(()=>{
  if(match?.phase==='diy')fitCards();
  for(const canvas of $$('.silkModel')){
   const model=shownModels.get(canvas);
   if(!model||!canvas.clientWidth)continue;
   if(canvas.width!==portraitWidth(canvas))renderModel(canvas,model);
   else{const layer=canvas.parentElement.querySelector('.silkDetails');if(layer)alignDetails(canvas,layer)}
  }
 },150);
});
function renderModel(canvas,look,animate=false){
 if(!canvas)return;
 // Coalesce dressing-room taps. No stale image can win a rapid role change.
 const snapshot={...look,animate};shownModels.set(canvas,snapshot);
 renderTicket.delete(canvas);pendingPaint.set(canvas,snapshot);
 if(visualFrame)return;
 visualFrame=requestAnimationFrame(()=>{
  visualFrame=0;
  const jobs=[];
  for(const [canvas,model] of pendingPaint){
   if(!canvas.isConnected)continue;
   const live=!!canvas.closest('.silkMirror,.silkResultSeat,.silkSeat')&&!gentle();
   jobs.push({canvas,model,width:portraitWidth(canvas),live});
  }
  pendingPaint.clear();
  for(const {canvas,model,width,live} of jobs){
   paint(canvas,model,width,live&&model.pet===26).then(done=>{
    if(!done||!canvas.isConnected)return;
    const runway=canvas.closest('.silkRunway');if(runway)lightRunway(canvas,runway);
    if(live||canvas.parentElement.querySelector('.silkDetails'))dressDetails(canvas,model,live);
    canvas.dataset.ready='1';canvas.dataset.person=model.person;
    canvas.setAttribute('aria-label',PEOPLE[model.person].name+' · '+outfitName(model));
    if(model.animate&&!gentle()&&!match?.paused){
     canvas.getAnimations?.().filter(a=>a.id==='silkReveal').forEach(a=>a.cancel());
     canvas.animate?.([{opacity:.55,transform:'translateY(4px) scale(.98)'},{opacity:1,transform:'translateY(0) scale(1.015)',offset:.54},{transform:'none'}],{id:'silkReveal',duration:335,easing:'ease-out'});
    }
   }).catch(()=>{if(canvas.isConnected)missingArt()});
  }
 });
}
function gentle(){return lowFX()||matchMedia('(prefers-reduced-motion: reduce)').matches}
function changeBackdrop(id){
 const bg=$('.silkBackdrop');if(!bg)return;
 if(bg.dataset.scene===String(id)&&(bg.naturalWidth||!bg.complete))return;
 function load(scene,fallback){
  bg.dataset.scene=scene;
  bg.onload=()=>{bg.style.visibility='';bg.dataset.readyScene=scene};
  bg.onerror=()=>{
   if(!bg.isConnected||bg.dataset.scene!==scene)return;
   // Keep the gradient and all controls readable while offline. A failed
   // fallback must not recurse or leave a broken-image frame on the stage.
   bg.onerror=bg.onload=null;bg.style.visibility='hidden';delete bg.dataset.scene;
   missingArt();
   if(fallback!==undefined&&fallback!==scene)load(fallback);
   else delete bg.dataset.readyScene;
  };
  try{bg.src=imageURL('bg'+scene)}catch{bg.onerror()}
 }
 load(String(id),bg.dataset.readyScene);
}
function clearSurfaces(){
 clearTimeout(refitTimer);cancelAnimationFrame(visualFrame);visualFrame=0;pendingPaint.clear();
 for(const {surface} of linings.values())surface.width=0;
 linings.clear();
}
function releaseImages(){
 clearSurfaces();swatch=null;images.clear();decodedSizes.clear();urls.clear();faceStyle?.remove();faceStyle=null;artFailure=false;
}
