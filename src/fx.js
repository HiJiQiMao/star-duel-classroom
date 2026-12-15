// Build the same full-rate noise envelopes between interactions. Each concurrent cast uses a distinct sample.
const noiseSamples=[];
function makeNoise(){
 const len=Math.floor(ac.sampleRate*.42),sample=ac.createBuffer(1,len,ac.sampleRate),noise=sample.getChannelData(0);
 for(let i=0;i<len;i++){const fade=1-i/len;noise[i]=(Math.random()*2-1)*fade*fade*fade}
 return sample;
}
let preparingNoise=false;
function fillNoise(){
 if(preparingNoise||!ac||!S.sound||noiseSamples.length>=12||document.hidden)return;
 preparingNoise=true;
 const next=()=>{
  preparingNoise=false;
  if(!S.sound||document.hidden)return;
  noiseSamples.push(makeNoise());fillNoise();
 };
 if(window.requestIdleCallback)requestIdleCallback(next);else setTimeout(next,80);
}
// Offline rendering shares the exact envelope and device sample rate with the
// real-time fallback. Noise remains independent for simultaneous players.
const toneBank=new Map();
let preparingTone=false;
function scheduleTones(audio,bus,start,kind){
  function glide(type,at,a,b,span,vol){
   const o=audio.createOscillator(),g=audio.createGain(),t=start+at;o.type=type;
   o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+span);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.022);g.gain.exponentialRampToValueAtTime(.0001,t+span);
   o.connect(g);g.connect(bus);o.start(t);o.stop(t+span+.03);
  }
  glide('triangle',0,128,920,.4,.14);glide('sine',.25,205,46,.62,.34);
  const notes=[[392,523,659,784,1046],[494,659,831,988,1318],[440,554,659,880,1109],[523,659,784,1046,1318]][kind%4];
  notes.forEach((n,i)=>{glide('triangle',.15+i*.063,n*.94,n,.39,.13);glide('sine',.41+i*.078,n*1.5,n*1.5,.54,.07)});
}
function primeTones(){
 if(preparingTone||!S.sound||!ac||!window.OfflineAudioContext||document.hidden||toneBank.size===4)return;
 preparingTone=true;
 const work=async()=>{
  let available=false;
  try{
   if(!S.sound||document.hidden)return;
   const kind=toneBank.size,rate=ac.sampleRate;
   const offline=new OfflineAudioContext(1,Math.ceil(rate*1.32),rate);
   scheduleTones(offline,offline.destination,0,kind);
   const buffer=await offline.startRendering();
   if(buffer.sampleRate===rate){toneBank.set(kind,buffer);available=true}
  }catch{}finally{preparingTone=false}
  if(available)primeTones();
 };
 if(window.requestIdleCallback)requestIdleCallback(work);else setTimeout(work,140);
}
function specialAudio(kind){
 if(!S.sound)return;unlock();if(!ac)return;
 try{
  const bus=ac.createGain();bus.gain.value=.48;bus.connect(effectBus);
  const start=ac.currentTime+.008;
  const tones=toneBank.get(kind%4);
  if(tones){
   const source=ac.createBufferSource();source.buffer=tones;source.connect(bus);source.start(start);
  }else scheduleTones(ac,bus,start,kind);
  const sample=noiseSamples.pop()||makeNoise();fillNoise();
  const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),vol=ac.createGain();vol.gain.value=.15;filter.type='lowpass';filter.frequency.value=kind===1?4000:1400;src.buffer=sample;src.connect(filter);filter.connect(vol);vol.connect(bus);src.start(start+.28);
 }catch{}
}
// One canvas, active only during casts. World coordinates use CSS pixels.
const fxCanvas=$('#effects');let ctx=fxCanvas.getContext('2d'),shots=[],fxFrame=0,fxScale=1;
// Erase only the previously occupied parts of the backing store. Coordinates are
// rounded outwards in *device* pixels, including on 4K boards where fxScale < 1.
const dirty=new Float64Array(4*64);
let regionCount=0,coveredArea=0;
function dirtyArea(x,y,w,h){
 if(regionCount>=64)return;
 const off=regionCount++*4;
 const l=Math.floor(x*fxScale)-2,top=Math.floor(y*fxScale)-2;
 dirty[off]=l;dirty[off+1]=top;
 dirty[off+2]=Math.ceil((x+w)*fxScale)-l+2;dirty[off+3]=Math.ceil((y+h)*fxScale)-top+2;
 coveredArea+=dirty[off+2]*dirty[off+3];
}
function markPaint(o){
 if(o.zone){dirtyArea(...o.zone);return}
 if(o.type==='arrival'){
  const {x,y,r}=o.a;dirtyArea(x-r*1.24-4,y-r*1.24-4,r*2.48+8,r*2.48+8);return;
 }
 dirtyArea(0,0,fxCanvas.width/fxScale,o.bounds);
}
function clearPaint(){
 if(!regionCount)return;
 ctx.setTransform(1,0,0,1,0,0);
 if(regionCount>=64||coveredArea>fxCanvas.width*fxCanvas.height*.72)ctx.clearRect(0,0,fxCanvas.width,fxCanvas.height);
 else for(let j=0;j<regionCount*4;j+=4)ctx.clearRect(dirty[j],dirty[j+1],dirty[j+2],dirty[j+3]);
 ctx.setTransform(fxScale,0,0,fxScale,0,0);
 regionCount=coveredArea=0;
}
// Motion belongs to this device. Older profiles only stored rules.effects.
// A former automatic setting now resolves to full, regardless of the OS.
const lowFX=()=>S.motion==='lite';
function syncMotion(mode=S.motion){
 const lite=mode==='lite'||(mode==null&&S.rules.effects===false);
 S.motion=lite?'lite':'full';
 S.rules.effects=!lite;
 document.body.classList.toggle('lite',lite);
}
function clearShow(){$$('.cutIn,.jointTitle,.simpleFX,.lightFX').forEach(el=>el.remove());cancelAnimationFrame(fxFrame);fxFrame=0;shots.length=0;laneHits.length=0;clearPaint();fxCanvas.style.display='none'}
function move(el,frames,ms,easing='ease-out'){
 if(el?.animate&&!lowFX())return el.animate(frames,{duration:ms,easing});
}
function bump(el,n){move(el,[{transform:`scale(${n})`},{transform:'scale(.93)',offset:.68},{transform:'none'}],330)}
function flash(el){if(lowFX()){el.style.opacity=1;setTimeout(()=>el.style.opacity='',580);return}move(el,[{opacity:0,transform:'translateY(30%) scale(.5)'},{opacity:1,transform:'scale(1.2)',offset:.2},{opacity:1,transform:'translateY(-45%)',offset:.67},{opacity:0,transform:'translateY(-92%)'}],920)}
function xy(el){const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height*.54,r:Math.min(r.width,r.height)}}
function startFX(){
 if(!fxFrame){// Cap the drawing surface on 4K classroom displays without reducing text resolution.
  fxScale=Math.min(devicePixelRatio||1,1.45,Math.sqrt(2800000/Math.max(1,innerWidth*innerHeight)));const w=Math.ceil(innerWidth*fxScale),h=Math.ceil(innerHeight*fxScale);
  if(fxCanvas.width!==w)fxCanvas.width=w;
  if(fxCanvas.height!==h)fxCanvas.height=h;
  ctx.setTransform(fxScale,0,0,fxScale,0,0);fxCanvas.style.display='block';fxFrame=requestAnimationFrame(renderFX)}
}
function queueFX(o){
 startFX();
 if(shots.length>(mode==='multi'?29:10))shots.shift();const h=o.hero??(o.i==null?null:heroOf(sideData(o.i),o.i));
 shots.push({...o,k:h?spellOf(h):kits[o.kit],sig:signature(h,o.kit),t:performance.now()});
}
function clearCaster(i){
 shots=shots.filter(shot=>shot.i!==i);
 $$('.cutIn.edge'+i).forEach(node=>node.remove());
}
function sparkAt(el,i,kit){if(!el||lowFX())return;queueFX({type:'arrival',i,kit,origin:el,life:770})}
// Close-ups appear only in the stage area. Answer buttons are always accessible.
function cutIn(i,h,a,bounds,demo,life){
 const k=spellOf(h),label=document.createElement('aside');label.className=`cutIn edge${i}`;
 document.querySelector('.cutIn.edge'+i)?.remove();
 label.setAttribute('aria-hidden','true');label.style.setProperty('--spell',k.color);label.style.setProperty('--beam',k.light);
 label.style.setProperty('--length',life*.77+'ms');
 if(!demo){
  label.className+=' skillRibbon';
  const width=Math.min(a.r*1.33,innerWidth*.226),height=width*.222;
  label.style.cssText+=`;left:${a.x-width/2}px;top:${Math.min(bounds-height-4,a.y+.23*a.r)}px;width:${width}px;height:${height}px;font-size:${width*.141}px`;
  label.innerHTML=`<i class="flare"></i><span class="portraitFlash">${portrait(h)}</span><b>${esc(k.name)}</b>`;
  document.body.appendChild(label);setTimeout(()=>label.remove(),life*.81);return;
 }
 label.innerHTML=`<i class="flare"></i><div class="zoomFace">${portrait(h)}</div><div class="sigil"><small>${esc(h.name)} <i></i> 绝技</small><b>${k.name}</b></div>`;
 const w=Math.min(innerWidth*.34,a.r*1.37),height=w*.262;
 label.style.width=w+'px';label.style.height=height+'px';label.style.fontSize=w/10.3+'px';
 label.style.top=Math.max(2,Math.min(bounds-height-6,a.y+a.r*.22))+'px';
 label.style[i?'right':'left']=Math.max(0,(i?innerWidth-a.x:a.x)-w*.5)+'px';
 document.body.appendChild(label);setTimeout(()=>label.remove(),life*.79+80);
}
function cast(i,ult,demo){
 const scope=demo?'.camp':'.duelist',el=$(`${scope}.c${i} .rig`);
 const target=$(`${scope}.c${1-i} .rig`);
 if(!el||!target)return;
 const a=xy(el),b=xy(target),dir=i?-1:1,h=heroOf(sideData(i),i),kit=h.kit;
 const life=demo?1490:(ult?1370:795)*Math.min(1,S.rules.pace);
 if(ult)specialAudio(kit);
 if(lowFX()){
  const tag=document.createElement('span');tag.className='simpleFX';tag.textContent=spellOf(h)[ult?'name':'small'];el.parentNode.appendChild(tag);setTimeout(()=>tag.remove(),650);return;
 }
 move(el,[{transform:'none'},{transform:`translateX(${-dir*2.3}%) scale(.976)`,offset:.23},{transform:`translate(${dir*4}%,-2%) scale(1.02)`,offset:.43},{transform:'none'}],life*.75);
 const bounds=(demo?$('.legend'):$('.quizArea')).getBoundingClientRect().top;
 
 const lower=demo?0:$('.centerMeter').getBoundingClientRect().bottom;
 const marker=demo?null:$('.missionText,.tugMeter');
 const ceiling=marker?marker.getBoundingClientRect().top:bounds;
 if(ult)cutIn(i,h,a,bounds,demo,life);
 queueFX({type:'spell',a,b,kit,i,ult,demo,bounds,lower,ceiling,target,life});
 if(ult)checkResonance(shots[shots.length-1]);
}
const TAU=2*Math.PI;
function ring(x,y,r,color,w,sy=1,start=0,range=TAU){ctx.save();ctx.translate(x,y);ctx.scale(1,sy);ctx.beginPath();ctx.arc(0,0,Math.max(0,r),start,start+range);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();ctx.restore()}
function glow(x,y,r,color,power=1){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffffff');g.addColorStop(.24,color);g.addColorStop(1,color+'00');ctx.save();ctx.globalAlpha*=power;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore()}
// The unit path is the same for every spark. Preserve the original size, position, rotation and tint.
const sparkPaths=new Map();
function starShape(x,y,r,angle,color,points=4){
 if(!r)return;
 let path=sparkPaths.get(points);
 if(!path){
  path=new Path2D();path.moveTo(1,0);
  for(let j=1;j<2*points;j++){
   const a=j*Math.PI/points,s=j%2?.26:1;
   path.lineTo(Math.cos(a)*s,Math.sin(a)*s);
  }
  path.closePath();sparkPaths.set(points,path);
 }
 const c=Math.cos(angle)*r,s=Math.sin(angle)*r;
 ctx.save();ctx.transform(c,s,-s,c,x,y);ctx.fillStyle=color;ctx.fill(path);ctx.restore();
}
function reward(board,i,ultimate){
 if(lowFX()||board.classList.contains('reading'))return;
 const button=board.querySelector('.correct');if(!button)return;
 const a=button.getBoundingClientRect(),b=board.getBoundingClientRect();
 const inset=Math.max(4,Math.min(11,b.width*.014));
 const x=i?b.right-inset:b.left+inset;
 const startX=i?a.right:a.left, startY=a.top+Math.min(a.height*.16,15);
 // The ring owns a separate world. Keep this small glow out of its canvases.
 const points=[[startX,startY],[startX,a.top-4],[x,a.top-4],[x,b.top+18],[x+(i?-10:10),b.top+7]];
 const hero=heroOf(sideData(i),i),life=ultimate?610:490;
 if(!usesSeats()&&S.rules.stageStyle==='ring'&&button.animate){
  sparkRoute(board,i,points,life,spellOf(hero),ultimate);return;
 }
 queueFX({type:'reward',i,ult:ultimate,kit:hero.kit,life,points});
}
// Hardware-compositable dots share one piecewise-linear path. Keep the path
// inside the board gutter and remove it automatically with the current question.
function sparkRoute(board,i,points,life,k,ult){
 const path=points.map(([x,y],j)=>[x,y,j?Math.hypot(x-points[j-1][0],y-points[j-1][1]):0]);
 const total=path.reduce((sum,v)=>sum+v[2],0);
 if(total<1)return;
 let distance=0;
 const keys=path.map(([x,y,len],j)=>{
  distance+=len;
  return {offset:distance/total,transform:`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`,opacity:j===4?0:1}
 });
 // Keep the last segment visible until it reaches the portrait.
 keys[4].offset=1;
 const host=document.createElement('span');host.className='sparkRoute';
 host.style.setProperty('--light',k.light);host.style.setProperty('--tint',k.color);
 host.setAttribute('aria-hidden','true');
 const count=12;
 for(let j=count;j>=0;j--){
  const dot=document.createElement('i');
  dot.style.setProperty('--d',(j?Math.max(2,(13-j)*.465):ult?31:24)+'px');
  host.appendChild(dot);
  const a=dot.animate(keys,{delay:j*life*.012,duration:life*.86,easing:'cubic-bezier(.29,.55,.67,1)'});
  if(j===count)a.onfinish=()=>host.remove();
 }
 board.appendChild(host);
}
// Walk the charge trail in order. All sparks in a frame share one cursor.
function drawReward(o,p,k){
 const path=o.points,r=o.ult?11:8;
 if(!o.ends){
  const ends=o.ends=[0];
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j];
   ends.push(ends[j-1]+Math.hypot(b[0]-a[0],b[1]-a[1]));
  }
 }
 const ends=o.ends,u=1-(1-p)**1.7,total=ends[ends.length-1];
 ctx.globalAlpha=Math.min(1,(1-p)*4);
 let edge=1,x=0,y=0,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(let j=12;j>=0;j--){
  const v=u-j*.015;if(v<0)continue;
  const d=v*total;
  while(edge<ends.length-1&&d>ends[edge])edge++;
  const a=path[edge-1],b=path[edge],length=ends[edge]-ends[edge-1];
  const t=length?(d-ends[edge-1])/length:0;
  x=a[0]+(b[0]-a[0])*t;y=a[1]+(b[1]-a[1])*t;
  minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);
  ctx.fillStyle=j>5?k.light:'#fff8bf';ctx.beginPath();ctx.arc(x,y,Math.max(1,(13-j)*.22),0,TAU);ctx.fill();
 }
 glow(x,y,r*1.6,k.color,.88);starShape(x,y,r,p*3,'#fffce3');
 const padding=r*1.6+3;
 dirtyArea(minX-padding,minY-padding,maxX-minX+2*padding,maxY-minY+2*padding);
}
