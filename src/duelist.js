// The demonstration uses the same display list, stage clock and match events as class play.
const duelCast=(()=>{
 let plate=null;
 function load(s,a){
  const id=a.hero.id;if(a.hero.img)return;
  if(s.wakeMaterial&&artURLs.has(id)){a.closeup=new Image();a.closeup.decoding='async';a.closeup.src=artURLs.get(id)}
  a.cartoon=typeof realCast!=='undefined'&&realCast.mode()==='cartoon';
  if(a.cartoon){a.handDrawn=null;a.realRig=null;a.costume=null;return}
  if(id!=='nova00'&&id!=='nova03'){
   if(typeof realCast!=='undefined'&&realCast.enabled()&&realCast.has(id))return realCast.load(s,a);
   a.realRig=null;
   return ensemble.load(s,a);
  }
  a.realRig=null;
  a.handDrawn=id;
  if(!plate){plate=new Image();setStageImage(plate,mediaData('@DUEL@'));plate.decode?.().catch(()=>{})}
  if(!plate.complete&&s.wakeMaterial)plate.addEventListener('load',s.wakeMaterial,{once:true});
 }
 function ready(a){
  if(a.realRig&&typeof realCast!=='undefined'&&realCast.enabled())return realCast.ready(a);
  return a.handDrawn&&(a.costume||plate)?.naturalWidth>0;
 }
 function paint(c,a,t,lite,b,s){
  if(a.realRig&&typeof realCast!=='undefined'&&realCast.enabled())return realCast.paint(c,a,t,lite,b,s);
  if(a.costume)return ensemble.paint(c,a,t,lite,b,s);
  const fox=a.handDrawn==='nova00',face=fox?1:-1,ox=fox?401:1368,oy=fox?838:832;
  const q=(s.demo?1.052:1.005)/(fox?715:726),k=b*q;
  c.save();c.translate(a.x,a.y);c.scale(a.dir*face*k,k);c.translate(-ox,-oy);
  c.imageSmoothingEnabled=true;
  if(fox)drawFireFox(c,plate,a,t,lite,k);
  const [px,py]=(fox?drawCinder:drawPrism)(c,plate,a,t,lite);
  c.restore();a.joints.hand[0]=face*(px-ox)*q*206;a.joints.hand[1]=(py-oy)*q*206;
 }
 function direct(c,s){
  // Track the caster during anticipation. The camera clears before the hit.
  const actor=s.units.find(v=>v.handDrawn&&v.move?.ult);if(!actor)return;
  const m=actor.move,p=actor.p;
  const e=(a,b)=>{let n=Math.min(1,Math.max(0,(p-a)/(b-a)));return n*n*(3-2*n)};
  const f=e(.035,.255)-e(.29,.499);if(f<=0)return;
  const z=1+f*(m.linked?.056:s.demo?(actor.costume?.192:.27):.129),x=m.linked?s.w/2:actor.x+actor.dir*s.body*.11,y=s.floor-s.body*.685;
  c.translate(x*(1-z),y*(1-z));c.scale(z,z);
 }
 // A single slanted reveal slides over the fight, inside the scoreboard's canvas.
 // It uses the already embedded portrait and never pauses scoring or the clock.
 function focus(c,s,a){
  const p=a.p,m=a.move,im=a.closeup;
  if(!m?.ult||!im?.naturalWidth||p<.047||p>.391)return;
  const {w,h}=s,k=a.k,dir=a.dir,split=m.linked||s.units[1-a.index].move?.ult;
  const reveal=dance.ease(p,.047,.137),exit=dance.ease(p,.281,.391),v=reveal-exit;
  if(v<=0)return;
  const W=w*(split?.496:.734),H=Math.min(h*(s.demo?.55:.42),W*.626),T=h*(s.demo?.49:.56)-H*.5;
  const [fx,fy,zoom]=a.hero.focus,iw=im.naturalWidth,ih=im.naturalHeight;
  const sw=iw*Math.min(1,zoom/49)*(1-.108*(p-.047)/.344),sh=Math.min(ih,sw*H/W);
  const left=Math.max(0,Math.min(iw-sw,iw*fx*.01-sw*.57));
  const top=Math.max(0,Math.min(ih-sh,ih*fy*.01-sh*.46));
  c.save();c.setTransform(s.scale,0,0,s.scale,0,0);c.translate(dir>0?0:w,T);c.scale(dir,1);
  c.globalAlpha=v;c.translate(-W*.3*(1-v),0);
  const slope=H*.12,edge=H*.24;
  c.beginPath();c.moveTo(-8,slope);c.lineTo(W,0);c.lineTo(W-edge,H-slope);c.lineTo(-8,H);c.closePath();
  c.lineWidth=H*.027;c.strokeStyle=k.color;c.stroke();c.lineWidth=H*.009;c.strokeStyle=k.light;c.stroke();c.clip();
  c.fillStyle='#0e0c24';c.fillRect(0,0,W,H);
  c.drawImage(im,left,top,sw,sh,0,0,W,H);
  const wash=c.createLinearGradient(0,0,W,0);wash.addColorStop(0,'#100922f2');wash.addColorStop(.28,'#0a0728a0');wash.addColorStop(.54,'#16071a00');wash.addColorStop(.79,'#0f081000');wash.addColorStop(1,k.color+'ca');
  c.fillStyle=wash;c.fillRect(0,0,W,H);
  for(let j=0;j<29;j++){
   const u=((j*.329+p*3.6)%1)*W,y=H*((j*.271)%1),d=W*(.038+(j%6)*.026);
   if(y>H*.2&&y<H*.78&&u>W*.27&&u<W*.78)continue;
   c.fillStyle=j%3?k.light+'8c':'#fffae9';c.beginPath();c.moveTo(u,y);c.lineTo(u-d,y+H*.026);c.lineTo(u-d*.36,y+H*.018);c.fill();
  }
  c.translate(W*.198,H*.57);c.scale(dir,1);c.textAlign='center';c.textBaseline='middle';
  const size=Math.min(.247*H,.132*W);
  c.font=`bold ${size}px Xing,serif`;c.fillStyle='#fff6db';c.shadowColor='#100719';c.shadowBlur=5;c.fillText(a.hero.name,0,0);
  c.font=`bold ${Math.min(H*.08,W*.055)}px sans-serif`;c.fillStyle=k.light;c.fillText('奥  义',0,-size*.82);
  c.fillRect(-size,-size*.51,size*2,H*.006);c.restore();
 }
 return {load,ready,paint,direct,focus};
})();
