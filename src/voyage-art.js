// Artwork for the journeys. Only the selected globe is decoded. Its original
// bytes remain in the second media block of the portable document.
const voyageArt=(()=>{
 const planets=@WORLDS@,urls=new Map();
 function globe(i,cls=''){
  if(!urls.has(i))urls.set(i,artworkURL(planets[i]));
  return `<span class="vPlanet vSky${i} ${cls}" aria-hidden="true"><i></i><img alt="" draggable="false" decoding="async" src="${urls.get(i)}"><i></i></span>`;
 }
 // Swept-wing exploratory craft, with a keel and twin propulsion trails.
 function ship(cls=''){
  return `<svg viewBox="0 0 116 86" aria-hidden="true" class="vShip ${cls}">
   <g fill="currentColor"><path d="M29 27 1 31 26 32ZM29 59 1 55 26 54ZM47 42 0 43 47 44Z"/><path d="M45 39 17 43 45 47Z" opacity=".58"/></g>
   <path d="M82 42 16 3 43 39V47L16 83 82 44Z" fill="#c1dafa"/>
   <path d="M27 27 14 14 77 36 54 40ZM27 59 14 72 77 50 54 46Z" fill="#6488bb"/>
   <path d="M72 36 23 24 32 36 56 42 32 50 23 62 72 50 113 43Z" fill="#f6d28e" stroke="#ffedc7" stroke-width="1.5"/>
   <path d="M41 38 80 38 111 43 80 48 41 48 34 43Z" fill="#fff5d4"/>
   <path d="M38 43 98 43 60 48 43 48Z" fill="#6596c8"/>
   <path d="M87 43 64 37 55 43 64 49Z" fill="#264b87"/><path d="M80 43 65 39 59 43Z" fill="#8effff"/>
   <path d="M24 7 51 25 32 16ZM24 79 51 61 32 70Z" fill="#fff6ca"/>
  </svg>`;
 }
 function pennant(cls=''){
  return `<svg class="vPennant ${cls}" viewBox="0 0 48 54" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
   <path d="M8 51 14 4" stroke-width="3.1"/><path d="M13 10C23 3 31 15 45 10L39 20 44 31C29 34 20 23 10 30Z" fill="currentColor" fill-opacity=".4" stroke-width="2.1"/>
   <path d="M25 13 27 18 33 20 27 22 25 27 23 22 17 20 23 18Z" stroke="none" fill="currentColor"/>
   <path d="M11 35Q16 31 26 34T39 36Q35 41 27 38T11 35Z" fill="currentColor"/>
  </svg>`;
 }
 function orbit(){
  return `<svg viewBox="0 0 640 600" class="vOrbit" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".78">
   <ellipse cx="320" cy="258" rx="291" ry="104" transform="rotate(-24 320 258)"/>
   <ellipse cx="320" cy="258" rx="314" ry="118" stroke-dasharray="3 6" transform="rotate(-24 320 258)"/>
   <circle cx="320" cy="258" r="194" stroke-dasharray="1 6"/>
   <path d="M117 173a220 220 0 0 1 290-118m83 65a220 220 0 0 1-5 279m-100 69a220 220 0 0 1-241-79"/>
   <g fill="currentColor"><circle cx="165" cy="167" r="5"/><circle cx="459" cy="355" r="3"/><path d="M434 63 438 74 449 78 438 82 434 93 430 82 419 78 430 74Z"/><path d="M152 380 154 387 161 389 154 391 152 398 150 391 143 389 150 387Z"/></g>
  </svg>`;
 }
 function voyagePath(ratio){
  const x=Math.max(0,Math.min(100,ratio*100));
  return `<div class="vFlight" style="--done:${x.toFixed(3)}%" aria-hidden="true"><i></i>${[0,25,50,75,100].map(n=>`<b class="${x>=n?'lit':''}" style="left:${n}%"></b>`).join('')}${ship()}</div>`;
 }
 // The linked strike follows two separate Bezier trajectories. Tail samples
 // are evaluated in time, so a slower display still reaches the same impact.
 function link(v,items){
  const view=$('.vSkyline'),world=view?.querySelector('.vPlanet');
  if(!view||!world||lowFX())return;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)return;
  const rect=view.getBoundingClientRect(),r=world.getBoundingClientRect(),w=rect.width,h=rect.height;
  const dx=r.x-rect.x+r.width/2,dy=r.y-rect.y+r.height/2,radius=r.width/2,dpr=devicePixelRatio||1;
  const sync=items.every(q=>q.right),token=v.token;
  const origins=items.map((q,i)=>{
   if(!q.right&&!q.helpRight)return null;
   const mark=view.querySelector('.wing'+i+' .heroGlyph,.wing'+i+' .vIdentity>.ico');
   const m=mark?.getBoundingClientRect();
   const x=m?.width?m.x-rect.x+m.width/2:w*(i?.83:.17),y=m?.height?m.y-rect.y+m.height/2:h*.56;
   const k=spellOf(v.heroes[i]);return {x,y,color:k.color,light:k.light,sign:i?1:-1};
  });
  canvas.className='vLinkFX';canvas.setAttribute('aria-hidden','true');canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
  view.append(canvas);ctx.scale(dpr,dpr);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  const start=performance.now(),life=sync?1360:920;
  function trace(a,t,offset){
   const p=clamp(t,0,1),s=p*p*(3-2*p),curve=4*s*(1-s);
   return [a.x+(dx-a.x)*s,a.y+(dy-a.y)*s+curve*(offset*h+a.sign*h*.18*Math.sin(s*4.2-.6))];
  }
  function stroke(a,t,offset,thickness,color){
   ctx.strokeStyle=color;
   for(let j=0;j<16;j++){
    const u=t-j*.023,b=trace(a,u,offset),c=trace(a,u-.023,offset);
    ctx.globalAlpha=(1-j/16)*clamp((1.32-t)*3,0,1);ctx.lineWidth=Math.max(.4,thickness*(1-j/17));
    ctx.beginPath();ctx.moveTo(...b);ctx.lineTo(...c);ctx.stroke();
   }
  }
  function frame(now){
   const p=(now-start)/life;
   if(!canvas.isConnected||v.token!==token||p>=1||game?.state!=='play'||lowFX()){canvas.remove();return}
   ctx.clearRect(0,0,w,h);
   const t=clamp(p/.48,0,1.4);
   if(t<1.32)for(const a of origins){
    if(!a)continue;
    stroke(a,t,0,h*.032,a.color);stroke(a,t,0,h*.011,'#fffce6');
    for(const side of [-1,1])stroke(a,t-.055,side*.085,h*.007,a.light);
    const [x,y]=trace(a,t,0),rad=radius*.68;
    const halo=ctx.createRadialGradient(x,y,.1,x,y,rad);halo.addColorStop(0,'#fffde6');halo.addColorStop(.26,a.light);halo.addColorStop(1,a.color+'00');
    ctx.fillStyle=halo;ctx.globalAlpha=clamp((1.22-t)*4,0,1);ctx.fillRect(x-rad,y-rad,2*rad,2*rad);
   }
   if(p>.43){
    const u=(p-.43)/.57,z=1-(1-u)**3;
    ctx.save();ctx.translate(dx,dy);ctx.globalAlpha=(1-u)**1.6;
    for(let i=0;i<(sync?2:1);i++){
     const r=radius*(.4+z*(1.52+i*.48));ctx.strokeStyle=i?'#9eefff':'#ffeb92';ctx.lineWidth=1+radius*.05*(1-u);
     ctx.beginPath();ctx.ellipse(0,0,r*1.34,r*.79,(i?-.38:.38),0,Math.PI*2);ctx.stroke();
    }
    for(let j=0;j<(sync?36:19);j++){
     const angle=j*2.4,r=radius*(.36+z*(1+(j%6)*.41)),x=Math.cos(angle)*r,y=Math.sin(angle)*r;
     ctx.strokeStyle=j%2?'#ffdea2':'#a9f5ff';ctx.lineWidth=1+(j%4)*.55;
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x*(1-.27*(1-u)),y*(1-.27*(1-u)));ctx.stroke();
    }
    ctx.restore();
   }
   requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
 }
 return {globe,ship,pennant,orbit,voyagePath,link};
})();
