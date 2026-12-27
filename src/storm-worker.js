// The transparent particle overlay can render independently from the classroom
// controls. Both paths run the exact same shaders and size calculation.
function canThreadStorm(){
 return !!(window.Worker&&window.OffscreenCanvas&&window.HTMLCanvasElement?.prototype.transferControlToOffscreen);
}
function stormThread(){
 let api,failed=false;
 function fail(){if(!failed){failed=true;self.postMessage('fallback')}}
 self.onmessage=({data})=>{
  if(failed)return;
  try{
   if(data.canvas){
    const el=data.canvas,gl=el.getContext('webgl2',data.options);
    if(!gl)return fail();
    el.addEventListener('webglcontextlost',fail,{once:true});
    api=loadStorm()(el,gl);api.prepare();self.postMessage('ready');
   }else if(data.size)api.resize(...data.size);
   else if(data.frame){api.draw(...data.frame);self.postMessage('shown')}
  }catch{fail()}
 };
}
function threadStorm(el,options,fallback){
 let worker,ready=false,closed=false,inFlight=false,latest=null,size=null,pendingSize=false,timer;
 // Never build up a queue of old particle positions behind a busy GPU. Keep
 // at most one frame in flight and coalesce superseded updates during startup.
 function flush(){
  if(!ready||closed||inFlight)return;
  if(pendingSize){pendingSize=false;worker.postMessage({size})}
  if(latest&&!el.hidden){inFlight=true;worker.postMessage({frame:latest});latest=null}
 }
 function dispose(){
  if(closed)return;
  closed=true;clearTimeout(timer);latest=null;worker?.terminate();releaseSource();
 }
 function fail(){
  if(closed)return;
  const frame=latest;dispose();fallback(size,frame);
 }
 const api={
  resize(w,h,scale){
   if(size&&size[0]===w&&size[1]===h&&size[2]===scale)return;
   size=[w,h,scale];pendingSize=true;latest=null;flush();
  },
  draw(layers,t,w,h){
   // Only the shader inputs cross the boundary. Heroes, art, answers and
   // class information stay on the page, even in a custom lesson.
   latest=[layers.map(({x,y,k,power,radius,burst,drive})=>({x,y,power,radius,burst,drive,k:{color:k.color,light:k.light}})),t,w,h];
   flush();
  },
  sleep(){latest=null},dispose
 };
 // Some browsers read the Blob asynchronously. Retain it through startup,
 // then release on the ready message or on any early shutdown.
 let url=URL.createObjectURL(new Blob([loadStorm.toString(),'\n(',stormThread.toString(),')();'],{type:'text/javascript'}));
 function releaseSource(){if(url){URL.revokeObjectURL(url);url=null}}
 try{
  worker=new Worker(url);
  worker.onmessage=({data})=>{
   if(closed)return;
   if(data==='ready'){releaseSource();ready=true;clearTimeout(timer);el.dataset.renderer='worker'}
   else if(data==='shown')inFlight=false;
   else return fail();
   try{flush()}catch{fail()}
  };
  worker.onerror=e=>{e.preventDefault();fail()};
  worker.onmessageerror=fail;
  const canvas=el.transferControlToOffscreen();
  worker.postMessage({canvas,options},[canvas]);
  timer=setTimeout(fail,8000);
  return api;
 }catch(e){dispose();throw e}
}
