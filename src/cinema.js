// Illustrated duel. The original art is displayed directly, including uploaded heroes.
// The spirit, charged particles and camera have independent clocks. WebGL is optional.
const cinema=(()=>{
 const pi=Math.PI,tau=pi*2,cl=x=>Math.max(0,Math.min(1,x));
 const norm=(p,a,b)=>cl((p-a)/(b-a)),smooth=(p,a,b)=>{const t=norm(p,a,b);return t*t*(3-2*t)};
 const mix=(a,b,v)=>a+(b-a)*v;
 let hardware=null,noGPU=false,cooldown=0,warmTimer=0,create,threadBlocked=false;
 const options={alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true};
 const offThread=()=>!threadBlocked&&typeof canThreadStorm==='function'&&canThreadStorm();
 function release(old){
  try{old.api?.dispose()}catch{}
  try{old.gl?.getExtension('WEBGL_lose_context')?.loseContext()}catch{}
 }
 function detach(){
  if(!hardware)return;
  hardware.el.remove();hardware.el.hidden=true;hardware.api?.sleep?.();
  clearTimeout(cooldown);
  cooldown=setTimeout(()=>{if(!hardware)return;
   const old=hardware;hardware=null;release(old);
  },20000);
 }
 function surface(){
  const el=document.createElement('canvas');el.className='storm';el.hidden=true;return el;
 }
 function lost(view){
  if(hardware!==view)return;
  hardware=null;noGPU=true;clearTimeout(cooldown);
  if(view.el.parentElement)view.el.parentElement.dataset.engine='canvas';
  view.el.remove();release(view);
 }
 function local(view){
  const el=view.el,gl=view.gl=el.getContext('webgl2',options);
  if(!gl)return lost(view);
  if(create==null)create=loadStorm();
  view.api=create(el,gl);
  el.addEventListener('webglcontextlost',()=>lost(view),{once:true});
  view.api.prepare();
  if(el.dataset)el.dataset.renderer='main';
 }
 function prepareHardware(){
  if(noGPU||lowFX()||!window.WebGL2RenderingContext)return;
  clearTimeout(cooldown);
  if(hardware)return hardware;
  const view=hardware={el:surface(),api:null,gl:null};
  function retry(size,frame){
   if(hardware!==view)return;
   threadBlocked=true;
   // Once transferred, a canvas cannot take a main-thread context. Replace
   // only that transparent layer and keep the current match, clock and rig.
   const old=view.el,el=surface();el.hidden=old.hidden;
   if(old.parentElement)old.replaceWith(el);
   view.el=el;view.api=null;
   try{
    local(view);
    if(size&&view.api)view.api.resize(...size);
    if(frame&&view.api&&!el.hidden)view.api.draw(...frame);
   }catch{lost(view)}
  }
  if(offThread()){
   try{view.api=threadStorm(view.el,options,retry)}catch{retry()}
  }else try{local(view)}catch{lost(view)}
  return hardware||undefined;
 }
 function warm(){
  if(hardware||noGPU||lowFX()||!window.WebGL2RenderingContext||!window.requestIdleCallback||S.rules.stageStyle==='legacy')return;
  if(warmTimer)return;
  function step(){
   warmTimer=0;
   if(hardware||noGPU||document.hidden||lowFX()||!['modes','home'].includes(screen)||S.rules.stageStyle==='legacy')return;
   if(!create&&!offThread()){
    try{create=loadStorm()}catch{noGPU=true;return}
    requestIdleCallback(step);return;
   }
   // A detached renderer has the same lifetime limit as a finished match.
   if(prepareHardware())detach();
  }
  // A JS idle slot can still coincide with the GPU rasterizing the new view.
  // Let the entrance animation finish before asking for a WebGL context.
  warmTimer=setTimeout(()=>requestIdleCallback(step),screen==='home'?380:780);
 }
 function hardwareFor(s){
  clearTimeout(warmTimer);warmTimer=0;
  const ready=prepareHardware();
  if(!ready)return;
  try{s.root.insertBefore(ready.el,s.canvas);return ready}
  catch{noGPU=true;detach()}
 }
 // Transparent padding from the square editor must not turn portrait uploads into hard rectangles.
 const bounds=new WeakMap();
 function soften(hero,node){
  const img=node.querySelector('img');
  if(!img||hero.photo)return;
  function apply(){
   if(!node.isConnected)return;
   let mask=bounds.get(hero);
   if(!mask){
    const c=document.createElement('canvas'),n=80;c.width=c.height=n;
    const g=c.getContext('2d');g.drawImage(img,0,0,n,n);
    const data=g.getImageData(0,0,n,n).data;
    let left=n,top=n,right=0,bottom=0;
    for(let j=0;j<n*n;j++)if(data[j*4+3]>24){
     const x=j%n,y=Math.floor(j/n);
     left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
    }
    const fade=(axis,a,b)=>`linear-gradient(${axis},transparent ${a*100/n}%,black ${(a+.16*(b-a))*100/n}%,black ${(b-.16*(b-a))*100/n}%,transparent ${b*100/n}%)`;
    mask=fade('90deg',left,right)+','+fade('180deg',top,bottom);
    bounds.set(hero,mask);
   }
   if('maskImage' in node.style)node.style.maskImage=mask;
   else node.style.webkitMaskImage=mask;
  }
  if(img.complete&&img.naturalWidth)apply();else img.addEventListener('load',apply,{once:true});
 }
 function enter(s){
  s.root=s.canvas.parentElement;s.root.classList.add('cinematic');
  s.title=document.createElement('div');s.title.className='sealVersus';
  s.title.innerHTML='<i></i><em>VS</em><i></i>';s.root.insertBefore(s.title,s.canvas);
  s.units.forEach((a,i)=>{
   const hero=a.hero,k=a.d.k;
   const wrap=document.createElement('div');wrap.className='artWall sideArt'+i;
   wrap.setAttribute('aria-hidden','true');
   const img=document.createElement('div');img.className='battleIllustration '+hero.id;
   if(hero.img){const image=document.createElement('img');image.src=hero.img;image.alt='';img.appendChild(image)}
   const label=document.createElement('div');label.className='roleLabel role'+i;
   label.innerHTML='<b>'+esc(hero.name)+'</b><small>'+esc(hero.alias||k.name)+'</small>';
   for(const el of [wrap,label]){el.style.setProperty('--aura',k.color);el.style.setProperty('--accent',k.light)}
   wrap.appendChild(img);s.root.insertBefore(wrap,s.canvas);
   if(s.demo)s.root.insertBefore(label,s.canvas);
   a.wall=wrap;a.img=img;a.label=label;a.k=k;a.sig=signature(hero,hero.kit);
   a.pos={k,power:0};
  });
  s.layers=s.units.map(a=>a.pos);
  s.gpu=hardwareFor(s);s.root.dataset.engine=s.gpu?'three':'canvas';
 }
 function leave(s){
  if(s.gpu)detach();
  s.units.forEach(a=>{a.wall.remove();a.label.remove()});s.title.remove();
  s.root.classList.remove('cinematic');delete s.root.dataset.engine;
 }
 function size(s){
  const {w,h,scale}=s,aspect=w/h;
  if(s.gpu)try{s.gpu.api.resize(w,h,Math.min(scale,Math.sqrt(2540000/(w*h))))}catch{s.gpu=null;detach()}
  const short=aspect<1.45;
  for(const a of s.units){
   const hero=a.hero,[cx,cy,fw]=hero.focus||[50,50,68];
   const scaleX=hero.img?1:1.681;
   const f=hero.img?(hero.photo?.935:1.075):Math.min(1.55,.81*59/fw);
   const width=Math.min(w*(short?.61:.5),Math.max(w*(s.demo?.326:.233),h*f));
   const height=width*scaleX;
   const x=w*(s.demo?(short?.203:.185):.289)-cx*.01*width;
   const y=Math.min(0,h*(s.demo?.255:.426)-cy*.01*height);
   const left=Math.max(s.demo?-w*.21:0,x);
   a.img.style.cssText=`width:${width}px;height:${height}px;left:${left}px;top:${hero.img?(h-height)*.4:y}px;transform-origin:${cx}% ${cy}%;`;
   a.wall.classList.toggle('photoWall',!!hero.img);
   a.wall.classList.toggle('trimStart',left>1);
   if(hero.img&&!hero.photo)a.wall.classList.add('uncropped');
   a.img.style.setProperty('--protect',Math.max(64,cx+6)+'%');

   if(hero.img)soften(hero,a.img);
  }
  s.focus=Math.min(w*.315,h*.86);
  const c=s.scenery.getContext('2d');
  c.fillStyle='#080918';c.fillRect(0,0,w,h);
  for(const [i,a] of s.units.entries()){
   const x=w*(i?.77:.23),y=h*.59,r=Math.max(w*.48,h*.74);
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,a.k.color+'b6');g.addColorStop(.42,a.k.color+'5a');g.addColorStop(1,a.k.color+'00');
   c.fillStyle=g;c.fillRect(0,0,w,h);
  }
  let seed=19;const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  c.globalCompositeOperation='screen';
  for(let j=0;j<136;j++){
   const x=w*(.27+rand()*.46),y=rand()*h,r=h*(.018+rand()*.154);
   const g=c.createRadialGradient(x,y,0,x,y,r);
   const col=s.units[x>w/2?1:0].k.color;
   g.addColorStop(0,col+'10');g.addColorStop(1,col+'00');
   c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let j=0;j<540;j++){
   const x=rand()*w,y=rand()*h,r=.29+rand()**4*1.17;
   c.fillStyle=j%4?'#ffcfa761':'#ffecccaa';c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  c.globalCompositeOperation='source-over';
 }
 function sound(phase,kit,i,duo=false,style=0,move=null){
  if(!S.sound||document.hidden)return;
  unlock();if(!ac||!effectBus)return;
  const t=ac.currentTime+.005;
  const bus=ac.createGain();bus.gain.value=duo?.79:.62;
  if(ac.createStereoPanner){
   const pan=ac.createStereoPanner();pan.pan.value=duo?0:i?.34:-.34;
   bus.connect(pan);pan.connect(effectBus);
  }else bus.connect(effectBus);
  function note(type,from,to,dur,level,atk=.01,wait=0){
   const o=ac.createOscillator(),g=ac.createGain(),a=t+wait;
   o.type=type;o.frequency.setValueAtTime(from,a);o.frequency.exponentialRampToValueAtTime(to,a+dur);
   g.gain.setValueAtTime(.0001,a);g.gain.linearRampToValueAtTime(level,a+atk);
   g.gain.exponentialRampToValueAtTime(.0001,a+dur);
   o.connect(g);g.connect(bus);o.start(a);o.stop(a+dur+.015);
  }
  function rush(from,to,v,span){
   const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain();
   src.buffer=noiseSamples.pop()||makeNoise();fillNoise();src.playbackRate.value=.68;
   filter.type='bandpass';filter.Q.value=.79;filter.frequency.setValueAtTime(from,t);filter.frequency.exponentialRampToValueAtTime(to,t+span);
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+span*.15);g.gain.exponentialRampToValueAtTime(.0001,t+span);
   src.connect(filter);filter.connect(g);g.connect(bus);src.start(t);src.stop(t+span);
  }
  const root=[146.83,196,293.66,174.61,220,261.63][kit];
  if(phase===0){
   note('sine',94,45,.49,.36);rush(380,4680,.57,.42);
   [1,1.5,2].forEach((m,n)=>note('triangle',root*m*.86,root*m,.55,.086,.062,n*.044));
  }else if(phase===1){
   // Play one material cue at the release marker. Do not schedule sounds
   // for future rounds, interrupted moves or a hidden arena.
   if(move?.spec&&!duo){
    const kind=move.motion,base=root*[1,1.125,1.25,1.5,2][move.skill];
    if(['tremolo','note','staff','nocturne','heal','blossom','garden','swarm'].includes(kind)){
     for(let i=0;i<4;i++)note('sine',base*[1,1.25,1.5,2][i],base*[1,1.25,1.5,2][i]*.995,.32,.097,.007,.047*i);
     return;
    }
    if(['clock','gears','anchor','freeze','parry','armor','kiln'].includes(kind)){
     for(let i=0;i<3;i++)note('triangle',base*4,base*(i%2?2:3),.095,.061,.004,i*.073);rush(4100,640,.54,.24);return;
    }
    if(['jelly','vortex','koi','falls','wave','coil','abyss','ocean','dragon','leviathan'].includes(kind)){
     rush(360,3260,.83,.39);for(let i=0;i<3;i++)note('sine',base*(1+i*.31),base*2.67,.14,.106,.023,.058*i);return;
    }
    if(['ram','jab','pounce','stomp','drum','bass','rave','titan'].includes(kind)){
     note('sine',base*.86,49,.325,.33,.008);rush(1300,150,.77,.25);return;
    }
   }
   if(!style||duo||!S.hype){rush(4700,240,.99,.37);note('triangle',530,57,.31,.17)}
   else if(style===1){rush(750,3200,.77,.35);note('triangle',122,59,.37,.23);note('sine',174,76,.28,.12,.02,.065)}
   else if(style===2){rush(6700,1400,.78,.12);note('triangle',1710,233,.114,.106);note('triangle',1060,209,.135,.13,.006,.116)}
   else{rush(6300,350,.55,.215);note('sine',2093,1960,.265,.075);note('sine',1568,1360,.264,.082,.007,.054);note('sine',1046,960,.245,.087,.007,.121)}
  }else{
   note('sine',165,39,.74,.83,.004);note('triangle',240,45,.39,.26);
   note('sine',84,36,.63,.21,.018,.109);rush(8500,88,1.56,.54);
   note('sine',root*4,root*3,.59,.073,.012,.024);
   note('sine',root*6,root*5,.42,.046,.017,.088);
  }
 }
 function ellipse(x,y,rx,ry,r,col){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,r,0,tau);ctx.fillStyle=col;ctx.fill();
 }
 function gleam(x,y,r,k,v){
  if(v<=0||r<1)return;
  ctx.save();ctx.translate(x,y);ctx.globalAlpha*=v;ctx.globalCompositeOperation='lighter';
  glow(0,0,r,k.color,.65);
  ellipse(0,0,r*1.43,r*.009,0,k.light);
  ellipse(0,0,r*.62,r*.023,0,'#fffce6');
  ellipse(0,0,r*.012,r*.44,.21,'#fff4d5');ctx.restore();
 }
 function speed(s,x,y,amount,k,t,side){
  if(amount<=0)return;
  ctx.save();ctx.translate(x,y);ctx.globalAlpha*=amount;ctx.globalCompositeOperation='lighter';
  for(let j=0;j<46;j++){
   const a=(j*2.39996+t*.023),d=s.focus*(.16+(j*.257+t*2.68)%1*.88);
   const end=d+s.focus*(.13+(j%7)*.105);
   const c=Math.cos(a),q=Math.sin(a),size=(.35+j%6*.36)*Math.min(s.h/500,1.7);
   if(c*side<0)continue;
   ctx.fillStyle=j%5?k.color+'85':'#ffedb9be';
   ctx.beginPath();ctx.moveTo(c*d,q*d);ctx.lineTo(c*end+q*size,q*end-c*size);ctx.lineTo(c*end-q*size,q*end+c*size);ctx.fill();
  }
  ctx.restore();
 }
 // Geometry is shared by all discharges at a given 19 Hz noise sample.
 // Rotate and scale the same normalized path, keeping stroke width in scene pixels.
 let arcTime=-1,arcPath;
 function lightning(t){
  const frame=Math.floor(t*19);
  if(frame===arcTime)return arcPath;
  arcTime=frame;arcPath=new Path2D();arcPath.moveTo(0,0);
  for(let j=1;j<28;j++){
   const v=j/28,off=(Math.sin(164.7*j+frame*63.4)+.72*Math.sin(j*2.5+frame*4.15))*Math.sin(v*pi)*.055;
   arcPath.lineTo(v,-off);
   if(j%8===7){arcPath.lineTo(v+.08,-2.7*off);arcPath.moveTo(v,-off)}
  }
  arcPath.lineTo(1,0);return arcPath;
 }
 function bolt(x,y,x2,y2,t,k,intensity){
  const dx=x2-x,dy=y2-y,len=Math.hypot(dx,dy);
  if(len<2)return;
  ctx.save();ctx.globalAlpha*=intensity;ctx.globalCompositeOperation='lighter';ctx.lineJoin='round';
  const path=lightning(t);
  ctx.transform(dx,dy,-dy,dx,x,y);
  const min=1/len;
  ctx.lineWidth=Math.max(min,.025);ctx.strokeStyle=k.color+'37';ctx.stroke(path);
  ctx.lineWidth=Math.max(min,.011);ctx.strokeStyle=k.color+'ae';ctx.stroke(path);
  ctx.lineWidth=Math.max(min,.004);ctx.strokeStyle='#fffad6';ctx.stroke(path);
  ctx.restore();
 }

 // A hand-drawn spirit moves in its own coordinate system; the painted hero remains intact.
 function fox(x,y,r,k,dir,t,drive){
  ctx.save();ctx.translate(x,y);ctx.scale(dir*r/100,r/100);
  ctx.rotate(.048*Math.cos(t*9)-.13);
  ctx.lineJoin='round';
  const fire=ctx.createLinearGradient(-130,85,67,-55);
  fire.addColorStop(0,k.color+'18');fire.addColorStop(.47,'#ed4217');fire.addColorStop(.84,'#ff9b27');fire.addColorStop(1,'#ffe17a');
  const hot=ctx.createLinearGradient(-12,0,51,58);
  hot.addColorStop(0,'#fffab9');hot.addColorStop(1,'#ff9a35');
  // The tails roll out in waves on three separate arcs.
  for(let j=0;j<7;j++){
   const a=j*.81+t*6;
   ctx.save();ctx.translate(-38,11);ctx.rotate((j-3)*.218+.15*Math.cos(a));
   ctx.scale(.84+drive*.24+.32*Math.sin(a*1.22),.75+.21*Math.cos(a));
   ctx.beginPath();ctx.moveTo(16,14);
   const py=33*Math.sin(a+1);
   ctx.bezierCurveTo(-43,-90,-120,py+29,-201,py-65);
   ctx.quadraticCurveTo(-162,py+3,-118,py+2);ctx.lineTo(-162,py+3);
   ctx.bezierCurveTo(-82,py+50,-55,-26,-31,31);ctx.closePath();
   ctx.fillStyle=fire;ctx.fill();ctx.strokeStyle=j%2?k.light:'#ff7c1f';ctx.lineWidth=1.65;ctx.stroke();
   ctx.beginPath();ctx.moveTo(2,9);ctx.quadraticCurveTo(-53,-53,-149,py-14);ctx.quadraticCurveTo(-69,-51,-21,33);ctx.fillStyle='#ffd456b3';ctx.fill();
   ctx.restore();
  }
  etch('M-74 43L-124 60L-85 14L-138 0L-57-23L-123-85Q-61-67-27-44Q-10-55 16-45L-27-93Q13-81 43-47L59-32L66-12L99 7L90 23L73 26L95 29L75 51L33 55L-19 89L-14 65L-104 91Z',fire,'#ffef99',2.4);
  etch('M-15-21L-83-67L-47-28L-62-36L-51-15L-17-9Z M-45-6L-89-8L-42 8L-60 15L-18 14L7 42L-9 63L33 42Z','#a62b16','#ffe77d',1.1);
  etch('M-47 1L9 11L33 27L63 11L92 9L84 20L57 26L41 36L74 38L86 32L70 48L30 49L-18 81L7 46L-64 41L-7 28Z',hot,'#ffffbd',1.35);
  etch('M3-30Q42-8 56-12L55 3L37 8L4-12L25-9Z M86 4L102 6L94 15L84 12Z','#46102b','#ffcc51',1.6);
  etch('M21-14L56-7L44 1L36 0Z M-9-83L26-50L9-65L20-45L39-45Z M-43-17L-31-17L9 1L-28-6Z','#fffddb');
  starShape(46,-4,12,.1,'#fffde4');ctx.fillStyle='#fff6b7';ctx.fillRect(-51,-5,97,1.6);
  ctx.restore();
 }
 function wings(x,y,r,k,dir,t){
  ctx.save();ctx.translate(x,y);ctx.scale(dir*r/100,r/100);ctx.rotate(.14*Math.sin(t*7));
  const di=ctx.createLinearGradient(-80,-15,60,32);
  di.addColorStop(0,'#89efff');di.addColorStop(.37,k.color);di.addColorStop(.64,'#6448e8');di.addColorStop(1,'#ffdaff');
  const q=.85+.15*Math.cos(t*14.1);
  for(const side of [-1,1]){
   ctx.save();ctx.scale(1,side*q);
   for(let n=0;n<6;n++){
    ctx.save();ctx.rotate(n*.258-.63+.05*Math.cos(t*12+n*.4));
    const sc=1.03-.112*n;ctx.scale(sc,sc);
    etch('M-3 4L-44 39L-107 68L-192 53L-139 28L-97 8L-85 19L-51 5Z',di,'#ffdeff',1.65);
    etch('M-16 5L-101 43L-182 52L-101 14L-85 19L-100 36L-50 13Z','#eeffffb3');
    etch('M-9 6L-103 41L-182 52M-103 41L-107 66M-139 29L-103 41',null,'#ffffffaa',1.15);
    starShape(-105,38,7,0,'#fffdf6');ctx.restore();
   }
   ctx.restore();
  }
  ctx.rotate(.18*Math.sin(t*4));etch('M-68 0L-3-35L55-9L83 0L55 9L-3 35Z',di,'#fff',2);
  etch('M-67 0L-3-11L80 0L-3 13Z M-3-35L-3 35L10 0Z','#fffacb','#ffcfff',.95);
  starShape(18,0,26,t*.84,'white');ctx.restore();
 }
 function present(a,x,y,r,dir,t,u,v){
  const k=a.k;
  if(a.sig==='fox')return fox(x,y,r*.94,k,dir,t,v);
  if(a.sig==='wings')return wings(x,y,r*.87,k,dir,t);
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
  // Each family has its own orbit. The crest is specific to the hero.
  const kind=a.hero.kit;
  const n=[6,5,6,7,8,5][kind];
  for(let j=0;j<n;j++){
   const ph=j*tau/n+t*(kind===5?5:2.26);
   ctx.save();ctx.rotate(ph);ctx.translate(r*(.99+.08*Math.cos(t*6+j)),0);
   const l=r*(.22+.14*Math.sin(t*4+j));
   if(kind===1||kind===3){
    ctx.rotate(t*3+ph);
    ellipse(0,0,l*.36,l,.24,k.light+'ac');ellipse(0,0,l*.1,l*.68,.24,'#fffeeb');
   }else{
    starShape(0,0,l,t*2,k.light,kind===4?5:4);
    starShape(0,0,l*.49,t*2,'#fffde1');
   }
   ctx.restore();
  }
  if(kind===5||kind===0)bolt(-r*1.54,0,r*1.5,0,t,k,.87);
  glyph(a.sig,0,0,r*.98,k,1,u,-.08*Math.sin(t*6));ctx.restore();
 }
 function seal(x,y,r,k,t,amount,cant){
  if(amount<=0||r<2)return;
  ctx.save();ctx.translate(x,y);ctx.scale(cant,1);ctx.globalAlpha*=amount;ctx.rotate(t*.34);
  haloDial(0,0,r,t*.58,k);ring(0,0,r*1.21,k.light+'ae',1);
  ctx.rotate(-t*.97);
  for(let j=0;j<48;j++){
   const main=j%6===0;
   ctx.rotate(tau/48);ctx.fillStyle=main?'#fff5bc':k.color;ctx.fillRect(-.75,-1.21*r,1.5,r*(main?.174:.052));
   if(main){
    const s=r*.037;
    ctx.beginPath();ctx.moveTo(0,-1.3*r);ctx.lineTo(s,-1.2*r);ctx.lineTo(0,-1.13*r);ctx.lineTo(-s,-1.2*r);ctx.fill();
   }
  }
  ctx.restore();
 }
 // A radial shatter with an expanding rim and a brief bright core, confined to the scene.
 const shardX=idxList(63).map(j=>Math.cos(2.4*j)),shardY=idxList(63).map(j=>Math.sin(2.4*j));
 const shardD=idxList(63).map(j=>.29+(j*89%37)*.025);
 function explode(s,x,y,k,q,scale,duo,dir,t){
  const r=s.focus*scale;
  const e=1-(1-q)**3;
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
  if(duo){ctx.beginPath();ctx.rect(-s.w,-s.h,s.w+1,2*s.h);ctx.clip()}
  ctx.globalAlpha*=Math.min(1,(1-q)*1.73);
  ctx.globalCompositeOperation='lighter';
  glow(0,0,(.27+e*.7)*r,k.color,.48*(1-q));
  const d=(.09+e)*r;
  // Two colour batches replace 63 state changes. Preserve every shard.
  ctx.save();ctx.rotate(.18*q);
  for(let batch=0;batch<2;batch++){
   ctx.fillStyle=batch?k.light:'#fffabf';ctx.beginPath();
   for(let j=0;j<63;j++){
    if((j%3!==0)!==!!batch)continue;
    const a=d*shardD[j],b=a*(.35+q*.79),size=r*(.006+j%5*.004)*(1-q);
    const dx=shardX[j],dy=shardY[j];
    ctx.moveTo(b*dx,b*dy);ctx.lineTo(a*dx+dy*size,a*dy-dx*size);
    ctx.lineTo(a*dx*1.17,a*dy*1.17);ctx.lineTo(a*dx-dy*size,a*dy+dx*size);ctx.closePath();
   }
   ctx.fill();
  }
  ctx.restore();
  for(let j=0;j<5;j++){
   ring(0,0,d*(1-j*.097),j%2?k.light:k.color,Math.max(1,(1-q)*(j%2?.007:.018)*r),j%2?.33:.84,q*3+j,3.7);
  }
  if(q<.69)for(let j=0;j<6;j++){
   const a=j*1.066,b=d*(.46+j*.118);
   bolt(0,0,b*Math.cos(a),b*Math.sin(a),t,k,(.69-q)*1.4);
  }
  ctx.restore();
  if(!duo||dir===1){
   gleam(x,y,r*(.41+e*.43),k,1-q);
   starShape(x,y,r*.55*(1-q)**3,.24+q*.37,'#fff7dc',7);
  }
 }
 function drift(s,t){
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let j=0;j<(s.demo?78:34);j++){
   const i=j%2,dir=i?-1:1,k=s.units[i].k;
   const v=(j*.619+t*(.069+.017*(j%5)))%1;
   const x=(.48*((j*.357+.62)%1)+.034*Math.sin(t+j)+v*.084)*s.w;
   const y=s.h*(1-v),r=s.focus*.0044*(.6+j%4*.32);
   ctx.globalAlpha=.86*Math.sin(v*pi);
   ellipse(i?s.w-x:x,y,r*.55,r*(1.5+j%3),dir*.63,j%3?k.light:'#fff9d2');
   if(j%9===0)starShape(i?s.w-x:x,y,r*2.6,t+j,k.light);
  }
  ctx.restore();
 }

 function cast(s,a,i,t){
  const m=a.move,k=a.k,dir=i?-1:1;
  const {w,h,focus:r}=s,art=s.demo;
  const sx=w*(art?.254:.348),sy=h*(art?.648:.668);
  const homeX=i?w-sx:sx;
  const layer=a.pos;layer.power=0;
  if(!m){
   if(a.ready)seal(homeX,sy,r*.267,k,t,.68,.56);
   return;
  }
  const p=m.p,hit=m.impact,duo=!!m.linked,big=m.ult,kit=a.hero.kit;
  const q=norm(p,hit,1),wind=smooth(p,.012,.26),after=1-smooth(p,hit+.042,.79);
  const drive=norm(p,big?.32:.12,hit),step=drive*drive*(2.54-1.54*drive);
  const tx=duo?w*.5:i?w*(art?.247:.307):w*(art?.753:.693);
  const base=h*(art?.51:.597);
  const mid=duo?base:base+h*.023;
  const radius=r*(big?(duo?.198:.252):.105);
  const range=tx-homeX-dir*(duo?radius*.84:0);
  const point=u=>{
   const travel=(kit===5?.022*Math.sin(u*6*pi):0)*Math.sin(pi*u);
   const wave=kit===2?-.136:kit===3?.157:kit===1?-.088:kit===4?-.23:kit===5?-.063:-.074;
   return pathPoint(homeX+range*u,sy+(mid-sy)*u+(Math.sin(u*pi)*wave+travel)*r*(big?1:.58));
  };
  point(step);
  const x=pointBuffer[0],y=pointBuffer[1];
  const energy=wind*(1-smooth(p,.63,.94));
  const arrival=norm(p,hit,1);
  Object.assign(layer,{x:q?tx:x,y:q?mid:y,power:energy*(big?.95:.36),
   radius:r*(big?.75:.36),drive:step,burst:arrival});
  if(big){
   seal(homeX,sy,r*(.26+.22*wind),k,t,.89*wind*(1-smooth(p,.38,.65)),.52);
   speed(s,tx,mid,energy*.57,k,t,-dir);
   if(wind>.03&&p<.65){
    for(let j=0;j<35;j++){
     const angle=j*2.4+t,d=(1-(t*1.38+.118*j)%1)*r*.55;
     const dx=homeX+Math.sin(angle)*d*.55,dy=sy+d*Math.cos(angle);
     ctx.save();ctx.globalAlpha*=energy;
     starShape(dx,dy,r*(.008+j%5*.003),angle,k.light);ctx.restore();
    }
   }
  }
  if(after>.001&&p>.001){
   ctx.save();ctx.globalAlpha*=after;
   const rr=radius*(.18+.82*wind)*(1+step*.23);
   if(step>.01){
    ctx.save();ctx.globalCompositeOperation='lighter';
    stream(point,step,rr*.98,t,k,kit,big);
    if(big)for(let j=0;j<3;j++){
     ctx.beginPath();ctx.moveTo(homeX,sy);
     const yy=y+(j-1)*rr*.96;
     ctx.bezierCurveTo(homeX+dir*r*.18,yy+rr*Math.cos(t*13+j),x-dir*r*.15,yy-rr*.92,x,y);
     ctx.strokeStyle=j?k.light:k.color;ctx.lineWidth=r*(j?.004:.014);ctx.stroke();
    }
    ctx.restore();
   }
   glow(x,y,rr*2.15,k.color,.69);
   if(big&&p>.07){
    const tilt=1-smooth(p,.32,.52);
    seal(x,y,rr*1.23,k,t,.58*tilt,.88);
    present(a,x,y,rr,dir,t,p,step);
   }else glyph(a.sig,x,y,rr,k,dir,p);
   gleam(x+dir*rr*.76,y,rr*.58,k,.83);
   ctx.restore();
  }
  if(p>=hit)explode(s,tx,mid,k,q,big?(duo?.93:.78):.349,duo,dir,t);
 }
 function paint(s,now,lite){
  const {w,h}=s,t=now*.001;
  let pressure=0,pulse=0,duo=false;
  for(let i=0;i<2;i++){
   const a=s.units[i],m=a.move,b=s.units[1-i];
   if(a.hit&&now-a.hit.at>=a.hit.life)a.hit=null;
   if(!m)continue;
   const p=m.p=cl((now-m.at)/m.life);
   if(lite||p>=1){a.move=null;continue}
   if(m.ult&&!m.fired&&p>=.329){
    m.fired=true;if(!m.linked||!i)sound(1,a.hero.kit,i,m.linked);
   }
   if(!m.hit&&p>=m.impact){
    m.hit=true;
    if(!m.linked&&!b.move)b.hit={at:now,life:m.ult?390:284,flinch:true};
    if(m.ult&&(!m.linked||!i))sound(2,a.hero.kit,i,m.linked);
   }
   if(m.ult){
    pressure=Math.max(pressure,smooth(p,.01,.2)*(1-smooth(p,.66,.985)));
    pulse=Math.max(pulse,p<m.impact?0:1-smooth(p,m.impact+.02,m.impact+.158));
    duo=duo||m.linked;
   }
  }
  for(let i=0;i<2;i++){
   const a=s.units[i],m=a.move,p=m?.p||0;
   const recoil=a.hit?Math.sin(norm(now-a.hit.at,0,a.hit.life)*pi):0;
   const charge=m?.ult?smooth(p,0,.23)*(1-smooth(p,.3,.45)):0;
   const push=m?smooth(p,.316,.55)*(1-smooth(p,.635,.94)):0;
   const step=push*(m?.ult?1:.37);
   const scale=1.012+(lite?0:.005*Math.sin(t*2.1+i))+.105*charge+.077*step+.016*recoil+.057*pulse;
   const pan=w*((s.demo?.048:.032)*step-.015*charge-.014*recoil+.004*pulse*Math.sin(103*t));
   a.img.style.transform=`translate3d(${pan}px,${(pulse*.009*Math.sin(117*t)-step*.01)*h}px,0) scale(${scale})`;

   a.wall.style.opacity=1-recoil*.27-(m?.ult?0:pressure*.23);
  }
  if(s.demo){
   const flare=Math.max(pressure,...s.units.map(a=>a.move?Math.sin(pi*a.move.p):0));
   s.title.style.opacity=String(1-flare);
  }
  if(pressure>0){
   ctx.fillStyle=`rgba(5,5,27,${.19*pressure})`;ctx.fillRect(0,0,w,h);
   if(pulse){ctx.fillStyle=`rgba(255,223,175,${pulse*.126})`;ctx.fillRect(0,0,w,h)}
  }
  if(!lite)drift(s,t);
  if(s.demo&&pressure<1){
   const radius=Math.min(h*.168,w*.105);
   seal(w*.5,h*.5,radius,{light:'#ffe6a0',color:'#fff5df'},t*.31,.71*(1-pressure),1);
  }
  if(duo&&pressure>.17){
   const k=s.units[0].k,fr=s.units[0].move?.p||0,b=Math.sin(pi*norm(fr,.335,.851));
   if(b>0){
    const y=h*(s.demo?.51:.597);
    bolt(w*.5,y,w*.55,y-h*.62,t,k,b*.83);
    bolt(w*.5,y,w*.45,y+h*.57,t,s.units[1].k,b*.83);
   }
  }
  for(let i=0;i<2;i++)cast(s,s.units[i],i,t);
  if(s.gpu&&s.gpu!==hardware){s.gpu=null;s.root.dataset.engine='canvas'}
  if(s.gpu){
   const visible=s.layers.some(a=>a.power>.01);
   s.gpu.el.hidden=!visible;
   if(visible)try{s.gpu.api.draw(s.layers,t%1024,w,h)}catch{
    noGPU=true;s.gpu=null;detach();s.root.dataset.engine='canvas';
   }
  }
 }
 return {enter,leave,paint,size,sound,present,explode,speed,gleam,seal,bolt,hardwareFor,detach,warm};
})();
