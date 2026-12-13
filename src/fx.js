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
function specialAudio(kind){
 if(!S.sound)return;unlock();if(!ac)return;
 try{
  const bus=ac.createGain();bus.gain.value=.48;bus.connect(effectBus);
  const start=ac.currentTime+.008;
  function glide(type,at,a,b,span,vol){
   const o=ac.createOscillator(),g=ac.createGain(),t=start+at;o.type=type;
   o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+span);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.022);g.gain.exponentialRampToValueAtTime(.0001,t+span);
   o.connect(g);g.connect(bus);o.start(t);o.stop(t+span+.03);
  }
  glide('triangle',0,128,920,.4,.14);glide('sine',.25,205,46,.62,.34);
  const notes=[[392,523,659,784,1046],[494,659,831,988,1318],[440,554,659,880,1109],[523,659,784,1046,1318]][kind%4];
  notes.forEach((n,i)=>{glide('triangle',.15+i*.063,n*.94,n,.39,.13);glide('sine',.41+i*.078,n*1.5,n*1.5,.54,.07)});
  const sample=noiseSamples.pop()||makeNoise();fillNoise();
  const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),vol=ac.createGain();vol.gain.value=.15;filter.type='lowpass';filter.frequency.value=kind===1?4000:1400;src.buffer=sample;src.connect(filter);filter.connect(vol);vol.connect(bus);src.start(start+.28);
 }catch{}
}
// One canvas, active only during casts. World coordinates use CSS pixels.
const fxCanvas=$('#effects');let ctx=fxCanvas.getContext('2d'),shots=[],fxFrame=0,fxScale=1;
let reducedMotion;
const lowFX=()=>!S.rules.effects||(reducedMotion??=matchMedia('(prefers-reduced-motion: reduce)')).matches;
function clearShow(){$$('.cutIn,.jointTitle,.simpleFX,.lightFX').forEach(el=>el.remove());cancelAnimationFrame(fxFrame);fxFrame=0;shots.length=0;laneHits.length=0;ctx.clearRect(0,0,fxCanvas.width,fxCanvas.height);fxCanvas.style.display='none'}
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
function sparkAt(el,i,kit){if(!el||lowFX())return;queueFX({type:'arrival',i,kit,a:xy(el),life:770})}
// Close-ups appear only in the stage area. Answer buttons are always accessible.
function cutIn(i,h,a,bounds,demo,life){
 const k=spellOf(h),label=document.createElement('aside');label.className=`cutIn edge${i}`;
 document.querySelector('.cutIn.edge'+i)?.remove();
 label.setAttribute('aria-hidden','true');label.style.setProperty('--spell',k.color);label.style.setProperty('--beam',k.light);
 label.style.setProperty('--length',life*.77+'ms');
 if(!demo){
  label.className+=' skillRibbon';
  const width=Math.min(a.r*1.19,innerWidth*.22),height=width*.237;
  label.style.cssText+=`;left:${a.x-width/2}px;top:${Math.min(bounds-height-4,a.y+.23*a.r)}px;width:${width}px;height:${height}px;font-size:${width*.141}px`;
  label.innerHTML=`<b>${k.name}</b>`;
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
 if(ult)cutIn(i,h,a,bounds,demo,life);
 const lower=demo?0:$('.centerMeter').getBoundingClientRect().bottom;
 const marker=demo?null:$('.missionText,.tugMeter');
 const ceiling=marker?marker.getBoundingClientRect().top:bounds;
 queueFX({type:'spell',a,b,kit,i,ult,demo,bounds,lower,ceiling,target,life});
}
const TAU=2*Math.PI;
function ring(x,y,r,color,w,sy=1,start=0,range=TAU){ctx.save();ctx.translate(x,y);ctx.scale(1,sy);ctx.beginPath();ctx.arc(0,0,Math.max(0,r),start,start+range);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();ctx.restore()}
function glow(x,y,r,color,power=1){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffffff');g.addColorStop(.24,color);g.addColorStop(1,color+'00');ctx.save();ctx.globalAlpha*=power;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore()}
function polygon(points,fill,stroke,w=1){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke()}}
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
 // Follow the gap above the chosen answer, then the board's outer margin.
 queueFX({type:'reward',i,ult:ultimate,kit:heroOf(sideData(i),i).kit,life:ultimate?610:490,
  points:[[startX,startY],[startX,a.top-4],[x,a.top-4],[x,b.top+18],[x+(i?-10:10),b.top+7]]});
}
function drawReward(o,p,k){
 const path=o.points,r=o.ult?11:8;
 if(!o.lengths){
  o.lengths=path.slice(1).map(([x,y],j)=>Math.hypot(x-path[j][0],y-path[j][1]));
  o.total=o.lengths.reduce((a,b)=>a+b,0);
 }
 const {lengths,total}=o;
 function pos(v){let d=clamp(v,0,1)*total;
  for(let j=0;j<lengths.length;j++){
   const n=lengths[j];if(d<=n&&n){const [x,y]=path[j],[x1,y1]=path[j+1];return [x+(x1-x)*d/n,y+(y1-y)*d/n]}
   d-=n;
  }return path[path.length-1];
 }
 const u=1-(1-p)**1.7;
 ctx.globalAlpha=Math.min(1,(1-p)*4);
 for(let j=12;j>=0;j--){const v=u-j*.015;if(v<0)continue;
  const [x,y]=pos(v);ctx.fillStyle=j>5?k.light:'#fff8bf';ctx.beginPath();ctx.arc(x,y,Math.max(1,(13-j)*.22),0,TAU);ctx.fill();
 }
 const [x,y]=pos(u);glow(x,y,r*1.6,k.color,.88);starShape(x,y,r,p*3,'#fffce3');
}
