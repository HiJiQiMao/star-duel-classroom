// Large images are addressed by key. The streamed HTML, the site and the
// two-page desktop app differ only in where those exact WebP bytes live.
const images=new Map(),urls=new Map(),pendingPaint=new Map(),shownModels=new WeakMap();
let visualFrame=0,faceStyle,artFailure=false,refitTimer=0;
function imageURL(key){
 if(urls.has(key))return urls.get(key);
 let url;
 if(key.startsWith('air-'))url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(airArt(key));
 else if(key.startsWith('post-'))url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(postDecoration(key));
 else{
  const node=silkMediaNode(),files=silkManifest(node);
  if(files)url=files.get(key);
  else{
   const bytes=node?.content.getElementById('silk-'+key)?.textContent;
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
   image.onload=()=>resolve(image);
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
 while(images.size>20)images.delete(images.keys().next().value);
 return job;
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
 return `<canvas id="silk-${id}" class="silkModel" width="380" height="470" role="img" aria-label="${esc(label||PEOPLE[wear.person].name)}的造型"></canvas>`;
}
function missingArt(){
 if(artFailure||!screen.startsWith('silk'))return;
 artFailure=true;say('暂时无法读取部分衣橱图片。答题仍可继续，请检查网络或离线文件是否完整。',5500);
}
function portraitWidth(canvas){
 const scale=clamp((window.devicePixelRatio||1)*1.2,1.25,2);
 const pixels=Math.min(canvas.clientWidth,canvas.clientHeight*38/47)*scale;
 return 38*clamp(Math.ceil(pixels/38),7,19);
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
   if(model&&canvas.clientWidth&&canvas.width!==portraitWidth(canvas))renderModel(canvas,model);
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
   jobs.push({canvas,model,width:portraitWidth(canvas)});
  }
  pendingPaint.clear();
  for(const {canvas,model,width} of jobs){
   paint(canvas,model,width).then(done=>{
    if(!done||!canvas.isConnected)return;
    canvas.dataset.ready='1';canvas.dataset.person=model.person;
    canvas.setAttribute('aria-label',PEOPLE[model.person].name+' · '+outfitName(model));
    if(model.animate&&!gentle()){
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
 clearSurfaces();images.clear();urls.clear();faceStyle?.remove();faceStyle=null;artFailure=false;
}
