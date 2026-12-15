// Rivergate / Arcade. Sprite cel coordinates are in the artist's full-resolution
// atlas. The fifth and sixth fields mark a root on the ground, not the crop center.
const ringStage=(()=>{
 const src=['@TERRACE@','@CRIMSON@','@AZURE@','@MOMENTUM@'],sheets=[];
 const red=[
  [62,3,277,390,198,385],[465,59,309,333,600,384],[858,43,369,349,1012,384],
  [6,447,403,356,188,795],[453,406,354,400,555,798],[850,441,363,363,1014,797],
  [62,848,274,393,180,1232],[487,959,278,284,611,1233],[902,805,296,441,1042,1238]
 ];
 const blue=[
  [71,5,272,368,202,365],[509,110,204,267,606,366],[887,39,357,334,1039,365],
  [38,412,327,362,172,765],[448,400,345,375,550,766],[815,452,329,316,974,764],
  [35,837,317,337,207,1165],[509,902,234,286,616,1178],[918,769,285,420,1052,1180]
 ];
 // Guard, uppercut, flying kick, sweep. Origins are the pelvis projected to ground.
 red.push([56,43,256,387,181,422],[463,2,200,428,536,421],[801,51,458,263,958,302],[1267,164,498,256,1429,406]);
 blue.push([51,472,261,408,183,871],[422,437,244,439,532,866],[799,468,446,288,945,746],[1266,590,500,284,1428,860]);
 const clamp=x=>Math.min(1,Math.max(0,x)),u=(p,start,end)=>clamp((p-start)/(end-start));
 const smooth=(p,a,b)=>{const n=u(p,a,b);return n*n*(3-2*n)};
 const pi=Math.PI,sin=Math.sin;
 function preload(n){
  if(!sheets[n]){const pic=sheets[n]=new Image();pic.decoding='async';pic.src=src[n]}
  return sheets[n];
 }
 function playerCard(i,h){
  return `<span class="matchFace">${portrait(h)}</span><div class="forceTrack" title="气势条随对方得分下降，按所选胜负规则结算"><div><i id="force${i}"></i></div></div>`;
 }
 function syncScore(g,i){
  const el=$('#force'+(1-i));if(!el)return;
  const max=40*Math.floor(g.goal/3)+10*(g.goal%3);
  el.style.transform=`scaleX(${clamp(1-g.sides[i].score/(max||1))})`;
 }
 function enter(s,wake){
  s.root=s.canvas.parentNode;s.root.classList.add('ringZone');
  s.units.forEach((a,i)=>{
   a.k=a.d.k;a.sig=signature(a.hero,a.hero.kit);
   a.pos={k:a.k,power:0};a.n=0;a.dir=i?-1:1;a.index=i;
   a.female=a.d.female;
   a.frames=a.female?blue:red;a.sheet=preload(a.female?2:1);
   a.cache=new Map();
   s.root.insertAdjacentHTML('beforeend',`<div aria-hidden="true" id="streak${i}" class="streak"></div>`);
  });
  s.layers=s.units.map(a=>a.pos);
  awakening.create(s);
  if(!lowFX()){
   // Use two small spark stencils at rest. Moving them does not invalidate the actors.
   s.ash=document.createElement('div');s.ash.className='ashCloud';
   for(let n=0;n<2;n++){
    const point=document.createElement('i');
    point.style.boxShadow=Array.from({length:13},(_,index)=>{
     const j=index+n*13;
     return `${((j*61.803+2)%98).toFixed(2)}cqw ${((j*14.19+5)%61).toFixed(2)}cqh ${j%3?0:2}px ${j%4?0:.55}px ${j%3?'#ffcd84':'#fff8c4'}`;
    }).join(',');
    s.ash.appendChild(point)
   }
   s.root.appendChild(s.ash);
  }
  s.combo=lowFX()?null:preload(3);
  for(const a of s.units){
   a.combo=s.combo;
   a.twin=a.female===s.units[1-a.index].female&&a.hero.kit===s.units[1-a.index].hero.kit&&a.index===1;
  }
  warmUniforms(s);
  s.sky=preload(0);
  s.loaded=event=>{if(!s.w||s.detached)return;if(event.target===s.sky)size(s);wake()};
  for(const img of [s.sky,...s.units.map(a=>a.sheet)])if(!img.complete)img.addEventListener('load',s.loaded,{once:true});
  s.gpu=cinema.hardwareFor(s);s.root.dataset.engine=s.gpu?'three':'canvas';
 }
 function leave(s){
  s.ash?.remove();awakening.remove(s);
  if(s.work)window.cancelIdleCallback?.(s.work);s.detached=true;
  for(const img of sheets)img?.removeEventListener('load',s.loaded);
  s.root.querySelectorAll('.streak').forEach(e=>e.remove());
  s.root.classList.remove('ringZone');delete s.root.dataset.engine;
  if(s.gpu)cinema.detach();
 }
 function size(s){
  const {w,h,scale,sky}=s;
  s.wasIdle=false;
  const b=s.focus=s.body=Math.min(h*(s.demo?.71:.635),w*(s.demo?.34:.275));
  s.floor=h*(s.demo?.89:.881);s.base=Math.max(w*(s.demo?.247:.252),b*.73);
  const c=s.scenery.getContext('2d');
  c.fillStyle='#451735';c.fillRect(0,0,w,h);
  if(sky.naturalWidth){
   // Keep the disc of the sun round. On wide projectors stretch only the outer
   // eaves, and on portrait screens crop equal amounts at the sides.
   const iw=sky.naturalWidth,ih=sky.naturalHeight;
   if(w/h<=iw/ih)c.drawImage(sky,(w-iw*h/ih)*.5,0,iw*h/ih,h);
   else{
    const mid=h*.97,margin=(w-mid)*.5,center=ih*.97,edge=(iw-center)*.5;
    c.drawImage(sky,0,0,edge,ih,0,0,margin+1,h);
    c.drawImage(sky,iw-edge,0,edge,ih,w-margin-1,0,margin+1,h);
    c.drawImage(sky,edge,0,center,ih,margin,0,mid,h);
   }
  }
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,s.demo?'#170d2a66':'#100c22fa');g.addColorStop(.12,s.demo?'#21112a15':'#210d29bc');
  g.addColorStop(.38,'#330d1c00');g.addColorStop(.78,'#29103205');g.addColorStop(1,'#120b22d0');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  if(s.gpu)try{s.gpu.api.resize(w,h,Math.min(scale,Math.sqrt(2300000/(w*h))))}catch{cinema.detach();s.gpu=null;s.root.dataset.engine='canvas'}
 }
 function start(s,i,m){
  const a=s.units[i];
  a.n++;
  // Cycle independently, so the third-answer skill never masks a particular move.
  if(!m.ult){
   const options=[3,11,10,4,12];
   m.pose=options[(a.attacks||0)%options.length];
   a.attacks=(a.attacks||0)+1;
   if(!a.combo?.naturalWidth&&m.pose>8)m.pose=m.pose===10?3:4;
  }
  m.kick=m.pose===4||m.pose===11||m.pose===12;m.impact=m.ult?.647:.49;
  if(s.demo)rally.report(i,a.n,m.ult);
 }
 // Keep small frame caches per actor, never download or sample the full arena.
 // Prepare one uniform at a time between lessons or while waiting for input.
 // Per-match caches are discarded when the stage unmounts.
 function warmUniforms(s){
  if(!window.requestIdleCallback||lowFX())return;
  const jobs=[];
  for(const f of [0,1,2,3,6,7,9,11,5,8,10,4,12])for(const a of s.units){
   if(a.twin||a.hero.kit!==(a.female?1:0))jobs.push([a,f]);
  }
  function prep(slot){
   s.work=0;if(s.detached||document.hidden||!jobs.length)return;
   const [a,id]=jobs[0];
   const sheet=id>=9?a.combo:a.sheet;
   if(sheet?.naturalWidth&&slot.timeRemaining()>3&&!s.units.some(u=>u.move||u.hit)){
    if(!a.cache.has(id))cel(a,id,false,true);
    jobs.shift()
   }else if(sheet?.complete&&!sheet.naturalWidth)jobs.shift();
   if(jobs.length&&!s.units.some(u=>u.move||u.hit))s.work=window.requestIdleCallback(prep);
   else s.work=0;
  }
  s.resumeWarm=()=>{if(!s.work&&jobs.length)s.work=window.requestIdleCallback(prep)};
  s.resumeWarm();
 }
 function cel(a,id,hit,prepare=false){
  const sheet=id>=9?a.combo:a.sheet;
  if(!sheet?.naturalWidth){if(id>=9&&!prepare)cel(a,0,hit);return}
  const [sx,sy,w,h,ox,oy]=a.frames[id];
  const recolor=a.hero.kit!==(a.female?1:0);
  const alt=a.twin;const key=id+(hit?32:0);
  let pic=a.cache.get(key);
  if(!pic&&(recolor||alt||hit)){
   pic=document.createElement('canvas');pic.width=w;pic.height=h;
   const g=pic.getContext('2d',{willReadFrequently:!hit});
   g.drawImage(sheet,sx,sy,w,h,0,0,w,h);
   if(hit){
    g.globalCompositeOperation='source-atop';g.fillStyle='#fffbd8dd';g.fillRect(0,0,w,h);
   }else{
    // Uniform palette swap, confined to the cloth. Preserve faces, hair and outlines.
    const pixels=g.getImageData(0,0,w,h),d=pixels.data;
    const tint=alt?(a.index?'#34bfff':'#fc4327'):a.k.color;
    const rgb=[1,3,5].map(i=>parseInt(tint.slice(i,i+2),16)/255);
    for(let i=0;i<d.length;i+=4){
     const r=d[i],g=d[i+1],b=d[i+2];
     const chroma=a.female?b-r:r-Math.max(g,b);
     if(chroma<10||(!a.female&&g>b+11))continue;
     const l=(r+g+b)/3,v=Math.min(1,(chroma-10)/23);
     for(let j=0;j<3;j++)d[i+j]+=(l+chroma*(rgb[j]-.35)-d[i+j])*v;
    }
    g.putImageData(pixels,0,0);
   }
   a.cache.set(key,pic);
  }
  if(prepare)return;
  if(pic)ctx.drawImage(pic,sx-ox,sy-oy);else ctx.drawImage(sheet,sx,sy,w,h,sx-ox,sy-oy,w,h);
 }
 function unit(s,a,now){
  const m=a.move,other=s.units[1-a.index];
  const p=a.p,b=s.body;
  a.drive=0;a.y=s.floor;a.id=0;a.back=0;a.bright=false;

  if(m){
   if(m.ult){
    a.id=p<.09?9:p<.29?8:p<.36?1:p<.41?2:p<.76?5:p<.88?7:p<.935?9:0;
    a.drive=(s.demo?.117:.165)*(smooth(p,.331,.435)-smooth(p,.72,.98));
    a.y-=b*.076*sin(pi*u(p,.082,.316));
   }else{
    a.id=p<.056?9:p<.17?1:p<(m.pose===11?.302:.408)?2:p<.655?m.pose:p<.74?9:p<.892?2:p<.965?7:0;
    a.drive=smooth(p,.137,.49)-smooth(p,.652,.933);
    const jump=m.pose===11?.36:m.pose===10?.058:0;
    const flight=u(p,m.pose===10?.365:.275,.741);
    a.y-=b*(.054*sin(pi*u(p,.171,.421))+4*flight*(1-flight)*jump+.12*sin(pi*u(p,.695,.932)));
   }
   if(!m.throwing&&p>=(m.ult?.32:.16)){
    m.throwing=true;cinema.sound(1,a.hero.kit,a.index,!!m.linked);
   }
  }else if(a.hit){
   const v=clamp((now-a.hit.at)/a.hit.life);
   a.back=Math.min(s.w*.052,b*.26)*smooth(v,0,.165)*(1-smooth(v,.22,1));
   a.y-=b*.082*sin(pi*u(v,0,.72));a.id=v<.56?6:v<.84?7:1;
   a.bright=v<.103&&!a.hit.miss;
  }else if(!a.hit&&other.move&&!other.move.hit&&other.p>.14)a.id=9;
  a.pos.power=0;
 }

 function dust(x,y,r,dir,t,k,p){
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.globalAlpha*=.93*(1-p);
  for(let j=0;j<15;j++){
   const d=r*(.09+(j%6)*.034+p*(.13+(j%7)*.124));
   const z=r*(.024-(j%5)*.003)*(1-p);
   ctx.fillStyle=j%3?'#ffc993':k.light;
   ctx.beginPath();ctx.ellipse(-d,-z-r*.12*((j*2.47)%1)*sin(p*pi),z*(j%4+.6),z,-.25,0,2*pi);ctx.fill();
  }
  ctx.restore();
 }
 function drawUnit(s,a,t,lite){
  const b=s.body,{x,y,dir,k,id,move:m,p}=a;
  const step=!lite&&!m&&!a.hit;
  const hover=step?sin(t*4.76+a.index*2):0;
  ctx.save();ctx.translate(x,s.floor);
  ctx.fillStyle='#1408189d';ctx.beginPath();ctx.ellipse(0,0,b*.399,b*.048,0,0,pi*2);ctx.fill();
  ctx.restore();
  if(a.ready||m?.ult){
   cinema.seal(x,s.floor-b*.02,b*(m?.ult?.51:.39),k,t,.87,.145);
   if(!lite)for(let j=0;j<24;j++){
    const f=(t*1.18+j*.127)%1;
    const dx=sin(j*2.4+t)*b*(.39-f*.14);
    ctx.save();ctx.globalAlpha*=sin(f*pi);ctx.fillStyle=j%3?k.light:'#fff';
    ctx.fillRect(x+dx,s.floor-b*f*(.44+j%3*.13),b*.009,b*(.012+j%7*.007));ctx.restore();
   }
  }
  if(m&&!m.ult&&p>.14&&p<.57){
   dust(a.origin,s.floor,b,dir,t,k,(p-.14)/.43);
   const span=sin(pi*u(p,.145,.553));
   ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
   for(let j=0;j<15;j++){
    const width=b*(.38+.72*(j%7/7))*span;
    const xx=-b*(.04+(j*3.49+t*3)%1*.38),yy=-b*(.08+.68*(j*2.38%1));
    ctx.globalAlpha=span*.79;ctx.fillStyle=j%4?k.light:'#fff';ctx.fillRect(xx,yy,-width,b*(.003+j%4*.002));
   }
   for(let j=3;j>0;j--){
    ctx.save();ctx.translate(-b*j*.174,0);ctx.scale(b/a.ref,b/a.ref);
    ctx.globalAlpha=.112*span*(4-j);cel(a,2,false);ctx.restore();
   }
   ctx.restore();
  }
  if(m&&p>.835)dust(x,s.floor,b,-dir,t,k,u(p,.835,1));
  ctx.save();ctx.translate(x,y);ctx.scale(dir*b/a.ref,b/a.ref);
  if(step){ctx.translate(0,-hover*1.65);ctx.rotate(.008*hover)}
  cel(a,id,a.bright);ctx.restore();
 }
 function drawAttack(s,a,enemy,t){
  const {p,move:m,dir,k}=a,hit=m.impact,b=s.body,duo=!!m.linked;
  const q=u(p,hit,1),target=duo?s.w*.5:enemy.x+dir*enemy.back;
  const mid=s.floor-b*(m.pose===12?.143:m.pose===10?.874:m.pose===11?.653:m.kick?.795:.651);
  if(!m.ult){
   const ext=smooth(p,.39,.49);
   // Fan of tapered speed strokes, with the pivot following the hip of the kicker.
   if((m.pose===4||m.pose===10)&&p>.365&&p<.68){
    const f=u(p,.365,.68);
    ctx.save();ctx.translate(a.x,a.y-b*.51);ctx.scale(dir*b,b);ctx.rotate(.36-.98*smooth(f,0,.42));
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha*=sin(pi*f)*.86;
    for(let n=0;n<3;n++){
     ctx.beginPath();ctx.arc(0,0,.634-n*.045,-.04,1.93-.18*n);
     ctx.quadraticCurveTo(.59,.36,.49-n*.05,-.022);ctx.closePath();
     ctx.fillStyle=n===0?k.light:n===1?k.color:'#fff';ctx.fill();
    }
    ctx.restore();
   }
   const x=a.x+dir*b*(.2+((m.pose===12||m.pose===11)?.558:m.pose===10?.13:.32)*ext),y=mid+b*(1-ext)*.28;
   if(m.pose===12&&p>.35&&p<.725)dust(x,s.floor,b,dir,t,k,u(p,.35,.725));
   if(m.pose===10&&p>.34&&p<.715){
    const g=smooth(p,.34,.536);
    ctx.save();ctx.globalAlpha*=sin(pi*u(p,.34,.715));ctx.globalCompositeOperation='lighter';
    stream(v=>pathPoint(a.x+dir*b*(.15+.18*v),s.floor-b*(.23+.94*v)),g,b*.24,t,k,a.hero.kit,false);
    ctx.restore();
   }
   if(p>.37&&p<.67){
    ctx.save();ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha*=sin(pi*u(p,.37,.67));
    const point=v=>pathPoint(x-dir*b*(1-v)*(m.kick?.61:.8),y+b*(1-v)*(1-v)*(m.kick?.56:.08));
    stream(point,1,b*.155,t,k,a.hero.kit,false);cinema.gleam(x,y,b*.112,k,.86);ctx.restore();
   }
   if(p>=hit){
    const tx=target-dir*b*.071;
    cinema.explode(s,tx,mid,k,q,S.hype?.57:.41,false,dir,t);
    if(q<.26)starShape(tx,mid,b*(.26-q),dir*.25,k.light,7);
    if(S.hype&&q<.43){
     ctx.save();ctx.translate(tx,mid);ctx.scale(b*dir,b);
     ctx.globalAlpha*=1-q/.43;ctx.globalCompositeOperation='lighter';
     for(let j=0;j<12;j++){
      ctx.rotate(2.4);const d=.048+q*1.43;
      ctx.beginPath();ctx.moveTo(d,-.012);ctx.lineTo(d+.08+.082*(j%4),0);ctx.lineTo(d,.015);ctx.closePath();
      ctx.fillStyle=j%3?k.light:'#fff';ctx.fill();
     }
     ctx.restore();
    }
   }
   return;
  }
  const flight=smooth(p,s.closeup?.47:.39,hit),fade=1-smooth(p,hit,.767),charge=smooth(p,.065,.33);
  // Give the projectile room between the two fists, even on a square board.
  const room=Math.min(1,Math.max(.55,Math.abs(target-a.x)/(b*1.08)));
  const radius=b*(.053+.186*charge+.095*flight)*(S.hype?1.1:1)*room;
  const hx=a.x+dir*b*(.08+.47*smooth(p,.275,.425));
  const hy=s.floor-b*(.895-.244*smooth(p,.27,.44));
  const point=v=>pathPoint(hx+(target-hx)*v,hy+(mid-hy)*v-b*.115*sin(pi*v));
  const [x,y]=point(flight);
  Object.assign(a.pos,{x,y,power:charge*(1-q),drive:flight,radius:b*.69,burst:q});
  if(fade>0){
   ctx.save();ctx.globalAlpha*=fade;
   if(p>.05&&p<.43)cinema.seal(a.x,s.floor-b*.52,b*.555,k,t,charge*.65*(1-smooth(p,.24,.42)),.88);
   if(p>.24)cinema.speed(s,target,mid,.55*charge,k,t,-dir);
   if(flight>.002){
    ctx.save();ctx.globalCompositeOperation='lighter';
    stream(point,flight,radius*.95,t,k,a.hero.kit,true);
    cinema.bolt(hx,hy,x,y,t,k,.74);ctx.restore();
   }
   glow(x,y,radius*1.48,k.color,.62);
   if(p>.039){
    cinema.seal(x,y,radius*1.13,k,t,.67*(1-flight),.94);
    cinema.present(a,x,y,radius*(a.sig==='fox'?.84:1),dir,t,p,flight);
    cinema.gleam(x+dir*radius*.65,y,radius*.56,k,.88);
   }
   ctx.restore();
  }
  if(p>=hit){
   shock(target,mid,b,k,m,dir);
   cinema.explode(s,target,mid,k,q,duo?1.03:.888,duo,dir,t);
   if(duo&&!a.index&&q<.61){
    ctx.save();ctx.globalAlpha*=1-q/.61;ctx.globalCompositeOperation='lighter';
    cinema.bolt(target-b*.07,0,target,mid,t,k,1);
    cinema.bolt(target,mid,target+b*.11,s.floor,t,enemy.k,1);
    starShape(target,mid,b*(.43-.59*q),t*1.08,'#fff');ctx.restore();
   }
  }
 }
 // Remap only the actor clock. The release catches up before the next
 // question, with no timer, input lock or change to the duration of the move.
 function contactTime(m,p){
  if(!m.hold||p<m.impact)return p;
  const peak=m.impact+.014;
  return peak+(1-peak)*u(p,m.impact+m.hold,1);
 }
 function shock(x,y,b,k,m,dir){
  const f=m.recoil;
  if(f>=1||!m.hold)return;
  const e=1-(1-f)**3;
  ctx.save();ctx.translate(x,y);
  if(m.linked){ctx.beginPath();ctx.rect(dir>0?-b*2:0,-b,2*b,2*b);ctx.clip()}
  ctx.globalAlpha*=1-f;
  ctx.globalCompositeOperation='lighter';
  ctx.rotate(-.16*dir);
  const radius=b*(.08+e*1.32);
  ring(0,0,radius,k.light,Math.max(1,b*.026*(1-e)),.33);
  ring(0,0,radius*.84,'#fff2cd',1.5,.32);
  ctx.scale(dir*b,b);
  ctx.beginPath();
  for(let n=0;n<18;n++){
   ctx.rotate(pi/9);
   const d=.21+.63*e,thick=(.005+.014*(n%3))*(1-f);
   ctx.moveTo(d,-thick);ctx.lineTo(d+.12+(n*7%5)*.088,0);ctx.lineTo(d,thick);
  }
  ctx.fillStyle=k.light;ctx.fill();ctx.restore();
 }
 function paint(s,now,lite){
  const [l,r]=s.units,t=now*.001,b=s.body;
  let force=0,dim=0,punch=0;
  for(const a of s.units){
   const m=a.move;a.p=0;
   if(a.hit&&now>=a.hit.at+a.hit.life)a.hit=null;
   if(!m)continue;
   const p=(now-m.at)/m.life;
   if(p>=1){a.move=null;continue}
   if(m.ult&&p>=m.impact&&!m.hit&&!lite)m.hold=Math.min(.081,(S.hype?88:61)/m.life);
   a.p=contactTime(m,clamp(p));
   if(p>=m.impact&&!m.hit){
    m.hit=true;const other=a===l?r:l;
    if(!m.linked&&!other.move)other.hit={at:m.hold?m.at+m.life*(m.impact+m.hold):now,life:m.ult?413:294};
    if(!m.linked||a===l)cinema.sound(2,a.hero.kit,a.index,!!m.linked);
   }
   if(m.ult){
    dim=Math.max(dim,smooth(p,.04,.38)-smooth(p,.58,.93));
    if(m.hold){
     m.recoil=u((p-m.impact)*m.life,0,Math.min(m.life*.34,360));
     punch=Math.max(punch,1-smooth(m.recoil,.05,.72));
    }
   }
   if(p>=m.impact)force=Math.max(force,(1-smooth(p,m.impact,m.impact+.156))*(m.ult?1:.48));
  }
  unit(s,l,now);unit(s,r,now);
  if(awakening.update(s,lite)){
   if(s.gpu&&!s.gpu.el.hidden)s.gpu.el.hidden=true;
   s.wasIdle=false;return;
  }
  clearFrame(s);
  const idle=!l.move&&!r.move&&!l.hit&&!r.hit;
  if(idle)s.resumeWarm?.();
  s.wasIdle=idle&&!l.ready&&!r.ready;
  // Resolve approach distance in the same time sample for both sides. No crossing.
  const contact=a=>a.move?.pose===10?.383:a.move?.pose===12?.85:a.move?.pose===11?.788:.588;
  const span=l.drive+r.drive;
  const gap=span>0?(contact(l)*l.drive+contact(r)*r.drive)/span:.588;
  const travel=Math.max(0,s.w-2*s.base-b*gap)/Math.max(1,span);
  for(const a of s.units){
   a.ref=a.id===10?439:a.id>=9?(a.female?391:372):(a.female?355:376);
   a.origin=a.index?s.w-s.base:s.base;
   a.x=a.origin+(a.drive*travel-a.back)*a.dir;
  }
  if(dim>0){ctx.fillStyle='#0f0622';ctx.globalAlpha=dim*.54;ctx.fillRect(0,0,s.w,s.h);ctx.globalAlpha=1}
  if(force&&!lite){
   if(punch>0){
    const z=1+punch*(S.hype?.061:.039);
    ctx.translate(s.w*.5*(1-z),s.floor*.74*(1-z));ctx.scale(z,z);
   }
   const kick=force*b*(S.hype?.027:.014)*(1+punch*.44);
   ctx.translate(kick*sin(t*135),kick*.66*sin(t*92));
  }
  if(!lite&&!s.wasIdle){
   ctx.save();
   for(let j=0;j<37;j++){
    const f=(t*(.081+j%5*.025)+j*.559)%1;
    const x=s.w*((j*.61803+f*.082)%1),y=s.floor-f*s.h*.84;
    ctx.globalAlpha=sin(f*pi)*.91;ctx.fillStyle=j%4?'#ffce77':'#fff3dc';
    ctx.fillRect(x,y,b*.006,b*(.006+j%4*.006));
   }ctx.restore();
  }
  const last=l.drive>r.drive?l:r;
  drawUnit(s,last===l?r:l,t,lite);drawUnit(s,last,t,lite);
  if(l.move)drawAttack(s,l,r,t);
  if(r.move)drawAttack(s,r,l,t);
  if(s.gpu){
   const visible=!lite&&(l.pos.power>.02||r.pos.power>.02);
   if(s.gpu.el.hidden===visible)s.gpu.el.hidden=!visible;
   if(visible)try{
    if(!s.gpu.el.isConnected)throw Error('lost');
    s.gpu.api.draw(s.layers,t%1024,s.w,s.h);
   }catch{cinema.detach();s.gpu=null;s.root.dataset.engine='canvas'}
  }
 }
 function clearFrame(s){
  // At rest only the two actors breathe. Do not invalidate a 4K transparent surface.
  if(!s.wasIdle||s.units.some(a=>a.move||a.hit||a.ready)){
   s.c.clearRect(0,0,s.w,s.h);return;
  }
  const b=s.body;
  for(const x of [s.base,s.w-s.base])s.c.clearRect(x-.465*b,s.floor-b*1.086,.93*b,b*1.17);
 }
 let warmed=0,decoding=false;
 function warm(){
  if(document.hidden||screen!=='cover')return;
  if(lowFX()||decoding)return;
  // Decode one sheet per idle slice, instead of bursting all four into memory in one frame.
  function later(){
   if(screen!=='cover'||document.hidden||lowFX()||warmed>=src.length||decoding)return;
   decoding=true;
   const pic=preload(warmed++);
   // Setting src alone defers the expensive PNG decode to the first drawImage.
   const next=()=>{decoding=false;if(warmed<src.length)requestIdleCallback(later,{timeout:900})};
   if(pic.decode)pic.decode().then(next,next);else next();
  }
  later();
 }
 return {enter,size,leave,start,paint,syncScore,playerCard,warm};
})();
