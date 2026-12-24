// Cinder's companion. The head banks about its ruff. The trailing plume turns
// later, so there is a visible counter-motion during each change of direction.
const drawFireFox=(()=>{
 let textures;
 const sin=Math.sin,cos=Math.cos,pi=Math.PI;
 function prepare(img){
  const layer=(w,h)=>{const texture=document.createElement('canvas');texture.width=w;texture.height=h;return texture};
  function sample(x,y,w,h,outline){
   const tex=layer(w,h),ctx=tex.getContext('2d');ctx.translate(-x,-y);
   const path=new Path2D(outline);ctx.clip(path);ctx.drawImage(img,x,y,w,h,x,y,w,h);
   ctx.lineWidth=2.2;ctx.strokeStyle='#ffce6885';ctx.stroke(path);return tex;
  }
  const head=sample(186,114,211,235,`M244 337Q251 320 236 301L230 278L213 300L224 279L228 245L197 260L225 235L240 206L214 220Q257 191 265 184L228 188L266 174L251 170L277 163L251 156L278 158L272 149L299 159Q305 143 322 125L327 151L353 135L347 163Q359 174 363 190L385 204Q384 211 379 213L373 220L361 221Q328 209 316 222Q300 232 306 258L298 252L303 272L297 263L278 289L280 278L253 315L257 342Z`);
  const plume=sample(6,298,314,319,`M256 331Q227 343 178 321L206 331L134 314L166 325Q98 311 91 325Q161 309 201 338Q82 306 33 382L83 347Q29 395 15 441L35 410Q13 449 40 491L39 462Q55 539 104 572L81 542Q123 582 188 604L160 581Q205 598 236 594L247 579Q201 577 267 519L251 521L279 491Q230 525 213 514L244 499L187 510L218 482Q155 510 135 447Q186 510 215 477Q153 488 150 426Q154 405 188 390L167 409L216 383L246 372L250 347Z`);
  const hc=head.getContext('2d');hc.save();hc.globalCompositeOperation='destination-in';
  const fade=hc.createLinearGradient(0,220,0,292);
  fade.addColorStop(0,'white');fade.addColorStop(.53,'#ffffffca');fade.addColorStop(1,'#ffffff00');
  hc.fillStyle=fade;hc.fillRect(184,114,216,239);hc.restore();
  const halo=layer(164,164),cx=halo.getContext('2d'),gl=cx.createRadialGradient(82,82,0,82,82,82);
  gl.addColorStop(0,'#fff7ba');gl.addColorStop(.15,'#ffac43af');gl.addColorStop(.46,'#ff570952');gl.addColorStop(1,'#fd2f0000');cx.fillStyle=gl;cx.fillRect(0,0,164,164);
  return {img,head,plume,halo};
 }
 return function drawFireFox(c,img,a,t,lite,k){
  if(!img.width)return;
  if(!textures||textures.img!==img)textures=prepare(img);
  const {head,plume,halo}=textures,m=a.move,p=m?a.p:0,ult=!!m?.ult,hit=m?.impact||.54;
  const s=(lo,hi)=>{const q=Math.max(0,Math.min(1,(p-lo)/(hi-lo)));return q*q*(3-2*q)};
  const leap=s(hit-(ult?.253:.17),hit-.012)-s(hit+.077,.978),power=s(.05,hit-.22)-s(hit-.17,hit+.028),kick=a.recoil||0;
  const time=lite?0:t,beat=sin(2.47*time),charge=ult?power:power*.5;
  // The neck rotates first. Keep a shared pivot all the way to the tail.
  const dx=sin(time*1.98)*11-charge*52-kick*33,dy=beat*13-charge*31+kick*28;
  // Only the hunt and the ultimate send the fox past the fighter. A boxing
  // wind-up leaves the face clear; during the stomp the fox sinks with him.
  const hunt=m?.skill===2,follow=ult?376:hunt?481:m?.skill===1?98:44;
  let noseX=253+dx+follow*leap,noseY=329+dy+(hunt?109:m?.skill===3?93:36)*leap-(hunt?135:42)*sin(pi*leap);
  const rootX=253+dx*.6-36*leap,rootY=329+dy*.7-20*leap;
  const flight=m?.foxX!=null?s(.14,hit-.07)-s(hit+.086,.964):0;
  const energy=1+.09*leap+(ult?.1*power+flight*(m.linked?.82:1.34):0);
  if(flight>0){
   // Project the same contact point used by the hit spark into the rig.
   const tx=401+a.dir*(m.foxX-a.x)/k-91*energy,ty=838+(m.foxY-a.y)/k+134*energy;
   noseX+=(tx-noseX)*flight;noseY+=(ty-noseY)*flight;
  }
  const alpha=c.globalAlpha;
  c.save();
  c.globalAlpha=alpha*(.94-.21*leap);
  c.translate(rootX,rootY);c.rotate(.08*sin(time*2.1-.8)+.17*charge+.4*leap);
  c.scale(1+.045*cos(time*1.72)-.16*kick,1+.063*beat+.08*power);
  c.drawImage(plume,-247,-31);
  if(!lite){
   c.globalCompositeOperation='lighter';c.globalAlpha=.36*alpha;
   c.drawImage(halo,-324,1,264,259);
   for(let j=0;j<4;j++){
    const f=(time*.61+j/4)%1,r=118+34*f,shift=sin(time*3+j*2)*12;
    c.globalAlpha=alpha*.82*sin(pi*f);c.lineWidth=1.6+3*f;c.strokeStyle=j%2?'#ff8d21':'#ffdb6d';
    c.beginPath();c.moveTo(-12,31+shift);c.bezierCurveTo(-130,-r+64,-290-r*.54,145+shift,-83,226+shift+r*.22);c.stroke();
   }
  }
  c.restore();
  c.save();c.globalCompositeOperation='lighter';
  if(!lite||leap>.001){
   const reach=leap*Math.min(1,follow/330),lift=96*reach;
   if(flight>0){
    const endX=noseX+54*energy,endY=noseY-135*energy;
    for(let j=-3;j<=3;j++){
     const span=74*j,swirl=sin(j*1.8+t*11)*28;
     c.globalAlpha=alpha*flight*(.26-.033*Math.abs(j));
     c.beginPath();c.moveTo(rootX-44,rootY+103+span*.34);
     c.bezierCurveTo(rootX+161,rootY+32+span+swirl,endX-311,endY+span-100+swirl,endX,endY);
     c.quadraticCurveTo(endX-258,endY+span*.58-17,rootX-44,rootY+103+span*.34);
     c.fillStyle=j%2?'#ff7516':'#ff3900';c.fill();
     c.lineWidth=2.1;c.strokeStyle='#ffb143';c.stroke();
    }
   }
   for(let j=0;j<(lite?2:6);j++){
    const q=j/6,wave=(8+25*leap)*sin(time*9+j*3);
    c.globalAlpha=alpha*(j===0?.22:.75);c.lineCap='round';c.lineWidth=j===0?30:1.4+j*.86;
    c.strokeStyle=j===0?'#ff4b04':j%2?'#ff8a23':'#ffdf84';c.beginPath();
    c.moveTo(rootX-27,rootY+23);c.bezierCurveTo(rootX+54,rootY-12-88*reach+wave-lift*q,noseX-21-121*reach,noseY-70-lift+wave-110*flight,noseX+32,noseY-55-11*q-141*flight);c.stroke();
   }
  }
  c.globalAlpha=alpha*.42;c.drawImage(halo,noseX-89,noseY-176-142*flight,225,216);c.drawImage(halo,rootX-98,rootY-78,157,161);
  c.globalAlpha=alpha*(.26+.28*charge);c.drawImage(halo,noseX-148,noseY-245,342,332);c.restore();
  if(!lite&&hunt&&leap>.16){
   for(let k=1;k<=2;k++){
    c.save();c.globalAlpha=alpha*(.32/k)*leap;
    c.translate(noseX-k*46,noseY+k*8);c.rotate(.24*leap);c.scale(energy,energy);
    c.drawImage(head,-67,-215);
    c.restore();
   }
  }
  c.save();c.translate(noseX,noseY);c.rotate(.051*cos(time*2.47)-.17*charge+.29*leap-.22*flight-.14*kick);c.scale(energy,energy);
  c.drawImage(head,-67,-215);
  c.globalCompositeOperation='lighter';
  c.globalAlpha=alpha*(.26+.24*beat+.49*power);c.drawImage(halo,91,-160,35,35);
  if(!lite){
   for(let i=0;i<12;i++){
    const f=(time*(.52+.083*(i%5))+i*.383)%1;
    const x=-54+sin(i*4.39+f*3.7)*61-f*(26+128*leap),y=-20-195*f;
    c.globalAlpha=alpha*sin(pi*f)*.94;c.fillStyle=i%3?'#ff9131':'#ffd36d';
    c.beginPath();c.moveTo(x,y);c.lineTo(x-2,y+5);c.lineTo(x+leap*33+9,y-6);c.fill();
   }
  }
  c.restore();
 };
})();
