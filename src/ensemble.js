// Each costume carries a cropped texture atlas and registration points in art space.
// Only active or recently selected atlases are decoded. Never sample pixels in play.
const ensemble=(()=>{
 const atlas=@ATLAS@,sources=@FIGHTERS@,cache=new Map();
 const {sin,PI}=Math,e=dance.ease;
 function fetchRig(id){
  if(!atlas[id])return null;
  let im=cache.get(id);if(im)cache.delete(id);else{im=new Image();im.decoding='async';im.src=sources[id]}
  cache.set(id,im);if(cache.size>4)cache.delete(cache.keys().next().value);return im;
 }
 function load(s,a){
  const im=fetchRig(a.hero.id);if(!im)return;
  a.handDrawn=a.hero.id;a.costume=im;
  if(!im.complete&&s.wakeMaterial)im.addEventListener('load',s.wakeMaterial,{once:true});
 }
 const flying=new Set([5,6,16,20,21,23,26,27,28,29]);
 const shoulder=[0,-.78,-.51,0,-.96,-.48,-.81,-.26,-.87,-.52,.22,.26,-.77,.34,.37,-.72,.24,.26,.42,.18,.62,.32,-.18,.24,.11,-.84,-.49,.65,.48,.17];
 const wrist=[0,-.53,-.57,0,-.55,-.59,-.82,-.77,-.48,-.7,-.32,.64,-.54,-.49,-.68,-.36,-.53,-.39,-.21,-.28,.56,.3,0,-.39,-.18,-.29,0,.38,-.74,-.32];
 const cosPulse=(p,hit,count)=>Math.cos(count*PI*2*(p-hit));
 function paint(c,a,t,lite,b,s){
  if(a.realRig&&typeof realCast!=='undefined'&&realCast.enabled())return realCast.paint(c,a,t,lite,b,s);
  if(!a.costume)return;
  const r=atlas[a.hero.id],im=a.costume,parts=r.parts,idx=a.d.id;
  const [x,y]=r.waist,[lx,ly,fx,fy,rx,ry,gx,gy,ox,oy]=r.feet,m=a.move,p=a.p||0,impact=m?.impact||.55;
  const wind=m?e(p,0,impact*.45)-e(p,impact*.46,impact*.87):0;
  const beat=m?e(p,impact*.51,impact*.978)-e(p,impact+.036,.975):0;
  const repeat=m?.motion==='combo'?3:m?.motion==='tremolo'?5:m?.motion==='volley'||m?.motion==='arrows'?2:0;
  const extend=repeat?beat*(.75+.25*cosPulse(p,impact,repeat)):beat;
  const speed=m?sin(PI*e(p,impact*.35,impact+.145)):0;
  const hurt=a.recoil||0,defense=(!m&&a.id===9?.55:0)+(m?.protect?extend:0);
  const life=lite?0:t,cycle=life*PI+idx*1.67,breath=lite?0:sin(cycle),sway=lite?0:sin(cycle-.69);
  const heavy=a.d.heavy||idx===22,air=flying.has(idx),mount=idx===25;
  const leggy=!air&&![2,9,11,16,18,19,25].includes(idx),tempo=m?.motion;
  const sweep=['sweep','slice','boomerang','parasol','cross','tremolo','combo'].includes(tempo);
  const intercept=m?.protect?-.54:1,turn=sweep?sin(PI*2*e(p,.12,.84)):0;
  const dash=m?.melee||mount,step=leggy&&m?sin(PI*e(p,.1,.82))*(dash?1:.38):0;
  const lift=air?10+5*sway:0,scale=(s.demo?1.023:.986)/(idx===26?333:idx===22?316:350);
  const angle=(.016*sway-(heavy?.098:.129)*wind+(dash?.215:.109)*extend*intercept-.18*hurt+turn*.111)*(mount?.6:1);
  const dx=2*breath-7*wind+extend*(dash?13:5)-10*hurt,dy=1.9*sway+9*wind+6*hurt+4*defense-3*extend;
  const horse=mount?(sin(cycle*1.6)*2+7*speed*sin(p*20)):0;
  const rotate=(x,y,q)=>{c.translate(x,y);c.rotate(q);c.translate(-x,-y)};
  const layer=name=>{const v=parts[name];if(!v)return;const [u,v0,w,h,X,Y]=v;c.drawImage(im,u,v0,w,h,X,Y,w*.5,h*.5)};
  const joint=(name,q)=>{const f=parts[name];if(!f)return;c.save();rotate(f[6],f[7],q);layer(name);c.restore()};
  const base=c.getTransform();c.save();c.translate(a.x,a.y);c.scale(scale*b*a.dir,scale*b);c.translate(-ox,-oy-lift);
  const ground=base.inverse();
  // Leg links meet at the knee. Keep the supporting foot tied to the ground.
  function leg(front){
   const n=front?'right':'left',leg=n+'Leg',boot=n+'Boot',v=parts[leg];
   if(!v){layer(boot);return}
   const kx=front?rx:lx,ky=front?ry:ly,ax=front?gx:fx,ay=front?gy:fy,sign=front?-1:1;
   const kick=(tempo==='stomp'?wind*1.5:step)*(front?1:-.57),stride=mount?speed*sin(p*17+sign):0;
   const hipX=v[6],hipY=v[7],X=kx+dx*.62+sign*dy*.4+kick*9+stride*8,Y=ky+dy*.36-Math.abs(kick)*8-stride*7;
   function bone(tag,u,v,endX,endY,U,V,tx,ty){
    if(!parts[tag])return;
    const len=Math.max(1,Math.hypot(endX-u,endY-v));
    const rot=Math.atan2(endY-v,endX-u);c.save();c.translate(U,V);c.rotate(Math.atan2(ty-V,tx-U));
    c.scale(Math.max(.82,Math.min(1.18,Math.hypot(tx-U,ty-V)/len)),1);c.rotate(-rot);c.translate(-u,-v);layer(tag);c.restore();
   }
   if(!leggy&&!mount){
    const twist=(.014*sin(cycle-sign*.72)+sign*.045*wind-.048*extend+turn*.093)*(idx===26?.36:1);
    c.save();c.translate(dx,dy);rotate(hipX,hipY,twist);layer(leg);joint(boot,twist*.84);c.restore();return;
   }
   bone(leg,hipX,hipY,kx,ky,hipX+dx,hipY+dy,X,Y);
   bone(boot,kx,ky,ax,ay,X,Y,ax+15*kick+stride*13,ay-12*Math.abs(kick)-9*Math.abs(stride));
  }
  leg(true);leg(false);
  c.translate(dx,dy+horse);rotate(x,y,angle);
  const extra=.042*sin(cycle-1.25)+wind*.105-extend*(idx===6?.35:.124)+.1*hurt;

  function limb(name,key,off){
   if(!key)return;
   const [u,v,ex,ey,hx,hy]=key;
   const freedom=idx===17?.44:idx===15?.36:idx===25?.56:idx===20?.62:idx===18?.42:idx===22?.65:1;
   const bending=off?(.47*wind-.63*extend)*.52:shoulder[idx]*(extend*intercept-.44*wind+.24*turn-.26*defense);
   const rotation=off&&mount?.043*sway-.089*wind+.127*speed:(off?-.034:.039)*sway+(bending+.142*hurt)*freedom;
   const elbow=off?(idx===25?.016:.3)*(-.35*wind+.27*extend):.044*breath+wrist[idx]*(extend*intercept-.51*wind-.4*turn)+.23*defense;
   c.save();rotate(u,v,rotation);
   if(!off&&idx===22)c.translate(13*extend-7*wind,4*wind-6*extend);
   layer(name);rotate(ex,ey,elbow*freedom);layer(name+'Tip');
   if(!off){
    if([11,13,15,23,24,25].includes(idx))joint('prop',idx===25?(1.13*extend-.33*wind):idx===24?.06*wind:idx===15?.04*sway:.061*sway-.148*wind+.223*speed);
    if(idx===12){c.save();c.translate(hx,hy);c.fillStyle='#bccce0';c.strokeStyle='#293764';c.lineWidth=2.2;c.beginPath();c.ellipse(0,-5,9,12,-.34,0,2*PI);c.fill();c.stroke();c.restore()}
    const end=ground.multiply(c.getTransform()).transformPoint({x:hx,y:hy});
    a.joints.hand[0]=(end.x-a.x)*a.dir*206/b;a.joints.hand[1]=(end.y-a.y)*206/b;
   }
   c.restore();
  }


  layer('body');
  limb('rear',r.off,true);
  joint('extra',idx===29?-.079*speed:extra*(idx===6?.92:.54));
  joint('head',.032*sin(cycle-.44)-angle*.56+.094*wind-.152*hurt+.037*turn);
  limb('hand',r.arm,false);
  if(idx===10||idx===18)joint('prop',.026*sway-.092*speed+.055*wind);
  c.restore();
 }
 return {load,paint,fetchRig};
})();
