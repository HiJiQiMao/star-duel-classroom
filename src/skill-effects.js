// Effects share the fighter's coordinate space and impact clock. All distances
// are fractions of a standing figure, including on the smaller classroom stage.
const skillEffects=(()=>{
 const {sin,cos,PI}=Math,turn=PI*2,E=dance.ease,mark=heroMotion.mark;
 const customFinal=id=>id===1||id===20||id===21||id===23||id===29;
 function oval(c,x,y,r,h,color,w=.006,rot=0){
  c.beginPath();c.ellipse(x,y,Math.abs(r),Math.abs(h),rot,0,turn);c.lineWidth=w;c.strokeStyle=color;c.stroke();
 }
 function ray(c,x,y,X,Y,k,w=.018,bend=0){
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+X)*.5,(y+Y)*.5+bend,X,Y);
  c.lineWidth=w;c.strokeStyle=k.color;c.stroke();c.lineWidth=w*.32;c.strokeStyle=k.light;c.stroke();
 }
 function flare(c,x,y,r,k){
  if(r<.001)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffffed');g.addColorStop(.14,k.light);g.addColorStop(.33,k.color+'b0');g.addColorStop(1,k.color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
 }
 function cut(c,x,y,r,tilt,k,wide=1){
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(r,r*wide);
  c.beginPath();c.moveTo(-.54,-1);c.bezierCurveTo(.7,-.47,.62,.56,-.65,1);c.bezierCurveTo(.24,.53,.37,-.55,-.54,-1);
  c.fillStyle=k.color;c.fill();c.lineWidth=.024;c.strokeStyle=k.light;c.stroke();
  c.beginPath();c.moveTo(-.46,-1.04);c.bezierCurveTo(.77,-.45,.68,.56,-.56,1.04);c.lineWidth=.011;c.strokeStyle='#ffffef';c.stroke();c.restore();
 }
 function local(c,s,a){c.save();c.translate(a.x,s.floor);c.scale(a.dir*s.body,s.body);c.lineCap='round';c.lineJoin='round'}
 // Field art stays behind the caster. Slow landscape motion contrasts with
 // the quicker projectile arcs. The opposite player keeps their own half.
 function field(c,s,a,t){
  const id=a.d.id,k=a.k,m=a.move,p=a.p,h=m.impact;
  const g=E(p,.18,h-.021);if(!g||!s.canvas)return;
  const X=(s.w*.5-a.x)*a.dir/s.body,span=Math.max(.34,X),x=m.linked?Math.max(-.13,X-.32):X;
  const y=-.55,z=m.linked?.78:1,seed=t*.45;
  c.save();c.globalAlpha*=.82*g;
  if(m.linked){c.beginPath();c.rect(-s.w/s.body,-2,X+s.w/s.body,3);c.clip()}
  const seal=(id,x,y,size,angle=0)=>mark(c,id,x,y,size,angle,k);
  const shaft=(x,y,X,Y,width)=>{
   const r=c.createLinearGradient(x,y,X,Y);r.addColorStop(0,k.color+'00');r.addColorStop(.8,k.color+'80');r.addColorStop(1,k.light+'f1');
   c.beginPath();c.moveTo(x-width,y);c.lineTo(x+width,y);c.lineTo(X+width*.18,Y);c.lineTo(X-width*.18,Y);c.fillStyle=r;c.fill();
   c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=r;c.lineWidth=.009;c.stroke();
  };
  if([2,7,18,29].includes(id)){
   const blossom=id===18||id===29;
   for(let i=0;i<11;i++){
    const u=i/10-.5,up=g*(.79+.19*cos(i*.63+3)),sx=x-.03,dx=x+u*1.64*z,dy=-up;
    c.beginPath();c.moveTo(sx,0);c.bezierCurveTo(sx-.23,-.48*g,x+u*.63,-.52*g,dx,dy);
    c.lineWidth=.037;c.strokeStyle=blossom?'#582541':'#123a32';c.stroke();c.lineWidth=.006;c.strokeStyle=k.light;c.stroke();
    for(let j=0;j<4;j++)seal(blossom?18:id,dx+.099*cos(j*1.83+seed+i),dy+.076*sin(j*1.83+i),.044+.036*(j%2),i+j+seed);
   }
  }else if([6,15,16,20,27].includes(id)){
   // Feathered fans open at the shoulders. Each feather has its own bright rachis.
   for(let side of [-1,1])for(let j=0;j<9;j++){
    const u=j/8,d=side*g*(.39+.53*u)*z,bend=(.31-.06*u)*side;
    const end=-.97+.71*u-.22*g+.039*sin(t*8+j*.47);
    c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(bend,y-.16,d,end);c.quadraticCurveTo(bend*.86,y+.04,.02,y+.12);
    c.fillStyle=j%2?k.color+'93':k.light+'aa';c.fill();c.strokeStyle=k.light;c.lineWidth=.006;c.stroke();
    ray(c,0,y,d,end,k,.011,-.075);
   }
  }else if([1,14,17,21,28].includes(id)){
   for(let j=0;j<4;j++){
    c.beginPath();c.moveTo(x-span-.33,.04);
    for(let u=0;u<=42;u++){
     const d=u/42,xx=x-span-.33+(span+1.1)*d;
     c.lineTo(xx,-.06-j*.048-g*(.073+.106*cos(10*d-t*5+j*.45)+.034*sin(24*d+t*4)));
    }
    c.lineWidth=.009;c.strokeStyle=k.light;c.stroke();c.lineTo(x+.77,.04);c.fillStyle=k.color+'46';c.fill();
   }
   if(id===14)seal(17,x,-.68,.43*z,.21*sin(t*4));
  }else if([10,11,12,19,22].includes(id)){
   if(id===12)for(let n=0;n<3;n++){
    const dx=x+(n-1)*.39*z,yy=-.75*g+.081*(n%2);
    c.save();c.translate(dx,yy+.27);c.scale(.29,.29);c.globalAlpha*=.87;
    ensemble.paint(c,{...a,x:0,y:0,dir:1,joints:{hand:[0,0]}},t-.12*n,false,1,s);c.restore();
   }
   const n=id===11?18:12,d=(id===11?.47:.38)*z;
   for(let j=0;j<n;j++){
    const b=turn*j/n+(id===19?-seed*4:seed),size=j%2?.08:.135;
    const xx=x+cos(b)*d,yy=y+sin(b)*d;
    if(id===22){
     c.beginPath();for(let v=0;v<=6;v++){const u=v*PI/3;c.lineTo(xx+.102*cos(u),yy+.102*sin(u))}
     c.strokeStyle=k.light;c.lineWidth=.009;c.stroke();
    }else if(id===19)ray(c,xx,yy,x+d*1.23*cos(b),y+d*1.23*sin(b),k,j%3?.009:.026);
    else seal(id,xx,yy,size,b+PI/2);
   }
  }else if([0,4,8,24,26].includes(id)){
   for(let j=0;j<14;j++){
    const v=(j*.236+p*2.1)%1,xx=x+(j/14-.52)*2.5*z,low=id===4||id===8;
    if(low)shaft(xx,0,xx,-(.1+.57*v),.057);
    else{shaft(xx-.32,-1.28,xx,-1.25+v*1.28,.024);seal(id===0?6:id,xx,-1.25+v*1.28,.068,id===24?1.36:.54)}
   }
  }else{
   for(let j=-4;j<=4;j++){
    const ratio=j/4,xx=x+ratio*z*.95;
    shaft(xx+.28*sin(t*4+ratio),-1.41,x+ratio*.42*z,-.04,.078);
    if(id===3)seal(3,xx,-.95+.28*Math.abs(ratio),.135,.72*ratio);
    if(id===5||id===9)seal(5,xx,-1.15+.24*sin(t*3+j),.094,seed+ratio);
    if(id===25&&j%2)seal(25,xx,-.54+.12*sin(t*4+j),.19,0);
   }
  }
  c.restore();
 }
 function under(c,s,a,t){
  const m=a.move,h=m.impact,p=a.p,id=a.d.id,k=a.k,q=E(p,0,h*.48)-E(p,h,.97);
  if(m.motion==='hunt'){
   const enemy=s.units[1-a.index],v=E(p,m.release,h);
   m.foxX=a.x+v*(enemy.x-a.x);m.foxY=s.floor-s.body*(.28+.24*sin(v*PI));
  }
  if(q<.005)return;
  local(c,s,a);c.globalAlpha*=q;
  if(m.ult)field(c,s,a,t);
  if(m.ult||m.protect){
   const r=(m.ult?.55:.43)*(.63+.37*q),yy=(a.y-s.floor)/s.body-.53;
   c.globalAlpha*=m.ult?.88-.62*E(p,.3,h):.93;c.fillStyle=k.color+'29';c.beginPath();c.arc(0,yy,r,0,turn);c.fill();
   oval(c,0,yy,r,r,k.light,.006);oval(c,0,yy,r*.96,r*.96,k.color,.012);
   const n=m.ult?12:6;
   for(let j=0;j<n;j++){
    const d=turn*j/n+t*(m.protect?.86:-1.3),x=r*cos(d),y=yy+r*sin(d);
    if(j%3===0)mark(c,id,x,y,.06*q,d+PI/2,k);else ray(c,x*.93,yy+(y-yy)*.93,x*1.05,yy+(y-yy)*1.05,k,.009);
   }
  }else if(['blink','slide','clone'].includes(m.motion)){
   const d=(a.origin-a.x)*a.dir/s.body;
   for(let j=0;j<3;j++){
    const x=d*(1-j*.33);c.globalAlpha=.36*q;
    if(a.costume||a.realRig)ensemble.paint(c,{...a,x,y:0,dir:1,joints:{hand:[0,0]}},t-.08*j,false,1,s);
    oval(c,x,-.48,.14,.46,k.light,.013,-.1);
   }
  }else oval(c,0,-.028,.18+.28*q,.052,k.light,.008);
  c.restore();
 }
 function companion(c,s,a,t){
  const id=a.d.id,k=a.k;if(id===0||id===3)return;
  local(c,s,a);c.translate(0,(a.y-s.floor)/s.body);const x=.34+.055*cos(t*1.6+id),y=-.66+.058*sin(t*2.15+id);
  if([1,5,7,13,16,19,21,23,27].includes(id)){
   const z=id===19?-t*1.3:id===5?.43*t:.16*sin(3*t);
   flare(c,x,y,.098,k);mark(c,id,x,y,.061,z,k,id===23?.76+.26*sin(11*t):1);
  }
  for(let j=0;j<4;j++){
   const v=(t*(.31+.04*(j%3))+j*.249+id*.08)%1,xx=(j%2?1:-1)*(.29+.096*sin(j+t*1.83+id+v*4)),yy=-.09-v*.79;
   c.globalAlpha=.85*sin(v*PI);
   if([1,14,17,21,28].includes(id))oval(c,xx,yy,.014,.017,k.light,.004);
   else if([2,6,7,16,18,20,23,26,29].includes(id))mark(c,id===29?18:id,xx,yy,.025+v*.012,t+j,k);
   else {c.fillStyle=k.light;c.fillRect(xx,yy,.006,.016+.024*v)}
  }
  c.restore();
 }
 function finale(c,id,k,sx,sy,X,Y,f,p,t,q,duo){
  const arc=sin(PI*f),x=sx+(X-sx)*f-(duo?.3*f:0),y=sy+(Y-sy)*f-.19*arc;
  if(id===1){
   const v=(.23+.19*f)*(duo?.71:1),top=-1.3+.49*f;
   for(let i=-4;i<=4;i++){
    const a=x+i*v*.24;
    ray(c,a,top,a+.06*sin(t*7+i),-.09,k,.018,.14*sin(i+t));
    const b=(p*2.3+i*2.45+13)%1;oval(c,a,-b,.015+b*.02,.025,k.light,.004);
   }
   for(let i=0;i<3;i++)oval(c,x,-.41,v*(1.1+.2*i),.51-.038*i,k.light,.006);
   mark(c,1,x,top,v,.03*sin(t*4),k,1+.08*sin(8*t));
  }else if(id===20){
   const wing=.67+.23*sin(t*10),r=.14+.21*f;
   for(let sign of [-1,1])for(let j=0;j<7;j++){
    const u=j/6,xx=x-r*(.63+1.84*u),yy=y+sign*r*(1.52-u)*wing;
    ray(c,x,y,xx,yy,k,.043,-sign*.18*wing);mark(c,6,xx,yy,r*(.56-.26*u),sign*(.26+.39*u),k);
   }
   mark(c,20,x,y,r,.18*sin(t*5),k);flare(c,x-.026,y,.15,k);
  }else if(id===21){
   const r=.41*(.3+.7*f),a=turn*f+.4;
   for(let n=-4;n<=4;n++){
    const z=x+n*.089*f,w=(n*.57+t*1.9+10)%1;
    ray(c,z,-1.32,z,-.07,k,.021);flare(c,z,-1.19+w*1.1,.054,k);
   }
   mark(c,5,x,-.71,r,.51,k);
   for(let j=0;j<2;j++)mark(c,21,x+cos(a+j*PI)*r,-.58+sin(a+j*PI)*r,.186,a+j*PI+1.57,j?k:{color:'#ff8745',light:'#fff3c9'});
   oval(c,x,-.05,r*1.69,.071,k.light,.016);
  }else if(id===23){
   for(let j=0;j<5;j++){
    const u=j/4,z=sx+(x-sx)*u;
    oval(c,z,-.56,.18*f,.42*f,j%2?k.light:k.color,.013,(u-.5)*.6);
   }
   for(let j=0;j<(duo?12:22);j++){
    const a=t*2.64+j*2.39,l=.5+.5*cos(a),xx=sx+(x-sx)*l,yy=-.56+sin(a)*(.21+.21*(j%3)/2);
    mark(c,id,xx,yy,.046+.035*(j%3),.6*cos(a),k,.55+.41*sin(a*5));
   }
   mark(c,id,x,y,.3,0,k,.74+.22*cos(t*10));
  }else if(id===29){
   const r=.21+.13*f;
   const moon=x-.05;flare(c,moon,-.77,r*1.45,{color:'#ffbde4',light:'#fff9ac'});
   mark(c,5,moon,-.77,r,.16,k);
   for(let i=-3;i<=3;i++)ray(c,sx,sy+.018*i,x,-.49+i*.073,k,.013,.18*sin(i*.65+16*t));
   for(let i=0;i<13;i++){
    const v=(i*.39+p*2)%1;mark(c,i%3?18:29,sx+(x-sx)*v,-.57+.36*sin(v*turn+i),.041+.026*(i%3),i+t,k);
   }
   for(let i=0;i<3;i++)oval(c,x,-.052,(.43+.17*i)*f,.024*i+.02,k.light,.006);
  }else if(id===19){
   for(let j=0;j<2;j++)ray(c,x,y,x+cos(-f*turn*(j+1))*.34,y+sin(-f*turn*(j+1))*.34,k,.016);
  }else if([2,7,9,18,27].includes(id)){
   for(let j=0;j<(duo?8:17);j++){
    const v=(p*1.7+j*.57)%1,z=sx+(x-sx)*(.5+.61*sin(2.4*j+t*.38));
    mark(c,id,z,id===18?v*1.17-1.19:-1.08*v,.037+(j%3)*.012,id===27?0:t*.54+j,k);
   }
  }
  if(q>0&&q<.74){
   const v=E(q,0,.74);c.globalAlpha*=1-v;
   for(let i=0;i<(duo?6:10);i++){
    const a=turn*i/(duo?6:10)+.37*v,r=.21+(.38+.21*(i%2))*v;
    mark(c,id,X+r*cos(a),Y+r*.79*sin(a),.063,a,k);
   }
  }
 }
 function paint(c,s,a,enemy,t){
  const m=a.move,p=a.p,h=m.impact,id=a.d.id,k=a.k,kind=m.motion,duo=m.linked;
  const fade=E(p,.01,.13)-E(p,h+.035,.98);if(fade<.001)return;
  const X=((duo?s.w*.5:enemy.x+a.dir*enemy.back)-a.x)*a.dir/s.body,Y=-(m.contactHeight??.565);
  const sx=a.joints.hand[0]/206,sy=(a.y-s.floor)/s.body+a.joints.hand[1]/206;
  const r=Math.min(h-.08,m.release),f=E(p,r,h),q=E(p,h,1),v=sin(f*PI),x=sx+(X-sx)*f,y=sy+(Y-sy)*f;
  local(c,s,a);c.globalAlpha*=fade;
  if(duo){c.beginPath();c.rect(-s.w/s.body,-2,s.w/s.body+X+.042,3);c.clip()}
  if(p<h){
   const u=E(p,.01,r)-E(p,r,h);
   flare(c,sx,sy,(m.ult?.205:.135)*u,k);
   for(let j=0;j<5;j++){
    const a=j*turn/5+t*4.2,d=(.21-.13*u);ray(c,sx+cos(a)*d,sy+sin(a)*d,sx+cos(a+.34)*d*.79,sy+sin(a+.34)*d*.79,k,.008);
   }
  }
  if(m.ult){if(p>=r)finale(c,id,k,sx,sy,X,Y,f,p,t,q,duo);c.restore();return}
  if(p<r){c.restore();return}
  const beam=(tx,ty,bend=0,w=.022)=>ray(c,sx,sy,tx,ty,k,w,bend);
  const token=(z,yy,size=.12,rot=0,icon=id)=>mark(c,icon,z,yy,size,rot,k);
  const hoop=(z,yy,rx,ry,rot=0)=>oval(c,z,yy,rx,ry,k.light,.009,rot);
  const path=(z,yy,size,rot=0,icon=id)=>{beam(z,yy,-.085*v);token(z,yy,size,rot,icon)};
  const lock=(z,yy,d)=>{hoop(z,yy,d,d);hoop(z,yy,d*.81,d*.81);for(let i=0;i<4;i++){const a=t*3+i*PI/2;ray(c,z+d*cos(a)*.66,yy+d*sin(a)*.66,z+d*cos(a)*1.2,yy+d*sin(a)*1.2,k,.016)}};
  switch(kind){
   case 'jab':case 'ram':case 'pounce':case 'rush':case 'combo':{
    const wide=kind==='ram',flurry=kind==='combo',lift=kind==='pounce';
    for(let j=-2;j<=2;j++){
     const xx=x-.4-.1*(j%2),yy=y+.08*j;
     ray(c,xx,yy-(lift?.3:0),x,y+j*(wide?.124:.019),k,.021,j*.025);
    }
    if(flurry)for(let j=0;j<3;j++)cut(c,x-j*.12,y+.16*sin(j*2+p*16),.17,j*2+p*4,k);
    else if(wide){hoop(x,y,.098,.32);token(x,y,.172)}
    else {flare(c,x,y,.19,k);if(kind!=='jab')cut(c,x,y,.29,lift?.88:-.32,k)}
    break;
   }
   case 'claw':case 'cross':case 'slice':case 'sweep':case 'blade':{
    const claw=kind==='claw',n=claw?3:kind==='cross'?2:1;
    for(let j=0;j<n;j++)cut(c,x-.027*j,y+(claw?(j-1)*.115:0),claw?.29:kind==='sweep'?.48:.36,claw?-.69:n===2?(j?-.81:.81):-.91+1.36*f,k);
    if(!m.melee)beam(x,y,.28*v,.037);if(kind==='sweep')token(x-.11,y,.097,p*8);
    break;
   }
   case 'anchor':{
    const pos=1-E(p,h+.03,.97),xx=sx+(x-sx)*pos,yy=sy+(y-sy)*pos,n=Math.min(28,Math.ceil(Math.hypot(xx-sx,yy-sy)/.064));
    for(let j=0;j<n;j++){
     const u=j/n;oval(c,sx+u*(xx-sx),sy+u*(yy-sy)+.116*sin(u*PI)*v,.048,j%2?.012:.024,k.light,.009,Math.atan2(yy-sy,xx-sx));
    }
    ray(c,xx-.16,yy,xx+.055,yy,k,.028);ray(c,xx-.101,yy-.07,xx-.101,yy+.07,k,.019);
    for(let j of [-1,1])ray(c,xx-.06,yy+j*.126,xx+.055,yy,k,.028,j*.049);
    break;
   }
   case 'jelly':case 'lantern':case 'hunt':case 'seed':case 'sail':case 'koi':case 'boomerang':{
    const back=kind==='boomerang'?q:0,z=x+(sx-x)*back,yy=y-(kind==='seed'?.38:kind==='koi'?.43:.21)*v+.27*sin(PI*back);
    if(kind==='hunt'){for(let j=0;j<5;j++)flare(c,z-j*.105,yy+.21+.047*sin(j+t*12),.104-.012*j,k);break}
    path(z,yy,kind==='seed'?.085:.177,kind==='boomerang'?p*16:kind==='koi'?f*turn:.17*sin(t*7));
    if(kind==='jelly'||kind==='lantern')for(let j=-2;j<=2;j++)ray(c,z+j*.04,yy+.046,z+.07*sin(t*7+j),yy+.29,k,.009);
    if(kind==='sail')for(let j=0;j<4;j++)cut(c,z-.23*j,-.21,.18,-.91,k);
    break;
   }
   case 'bind':case 'snare':case 'web':case 'coil':case 'seal':{
    const spin=kind==='coil',z=spin?x:X;beam(x,y,.13*sin(p*14),.03);
    for(let j=0;j<4;j++){
     const yy=-.16-j*.21*f,d=(.46-.19*f)*f;
     hoop(z,yy,d,.079,j%2?.26:-.26);token(z+d*cos(t*6+j),yy+.07*sin(t*6+j),.067*f,j+t);
     if(kind==='web'||kind==='bind')ray(c,z-d,yy,z+d,yy-.22,k,.011,.05);
    }
    if(kind==='snare'||kind==='seal')token(X,Y,.3*f,-.45+t*.21);
    break;
   }
   case 'wave':case 'pulse':case 'bass':case 'drum':case 'vortex':case 'stomp':{
    const floor=kind==='stomp'||kind==='vortex';
    for(let i=0;i<5;i++){
     const u=E(p,r+i*.026,h+i*.021),d=.08+u*(floor?.41:.26),z=(floor?.12:sx)+(X-(floor?.12:sx))*u;
     if(floor){hoop(z,-.034-i*.027,d,.077,.04*sin(t*5));if(kind==='stomp')cut(c,z,-.13,.12+.07*(i%2),-1.78,k)}
     else if(kind==='wave')cut(c,z,-.24-.067*i,.24+.045*i,-.75,k);
     else hoop(z,y,d*(kind==='drum'?1:.43),d,kind==='bass'?.23:0);
    }
    if(kind==='vortex')for(let i=0;i<9;i++)token(x+.34*cos(i*2+t*8),-.09-.04*i,.036,i+t);
    else if(!floor)token(x,y,.139,.15*sin(t*6));break;
   }
   case 'guard':case 'wall':case 'dome':case 'armor':case 'heat':case 'ward':case 'parry':case 'heal':case 'freeze':case 'gate':case 'eclipse':{
    const d=.48*E(p,r,h-.04),wall=kind==='wall'||kind==='gate',gear=kind==='armor'||kind==='heat';
    if(wall){for(let i=0;i<5;i++){
     const xx=.31+.11*i,yy=-(1.42+.53*sin(i*.79))*d;
     ray(c,xx,0,xx,yy,k,.071);token(xx,yy,.115*f,t*.4);
    }}else if(kind==='freeze'||kind==='eclipse'){
     c.fillStyle='#1c132ab0';c.beginPath();c.arc(x,y,d,0,turn);c.fill();lock(x,y,d);token(x,y,d*.79,kind==='freeze'?-f*turn:0);
    }else{
     hoop(.04,-.51,d*1.07,d*1.16);hoop(.04,-.51,d*1.11,d*1.21);
     for(let i=0;i<7;i++){
      const a=i*turn/7+t*(gear?3:1.29),xx=.04+cos(a)*d,yy=-.51+sin(a)*d;
      if(kind==='heal'){ray(c,xx-.04,yy,xx+.04,yy,k);ray(c,xx,yy-.04,xx,yy+.04,k)}
      else token(xx,yy,(gear?.118:.068)*f,a+1.57);
     }
    }
    if(kind==='parry')cut(c,x,y,.39,-.5,k);else ray(c,.43,-.39,x,y,k,.024,-.12*v);
    break;
   }
   case 'slide':case 'blink':case 'clone':{
    for(let j=0;j<5;j++){
     const yy=-.26-.118*j;ray(c,(a.origin-a.x)*a.dir/s.body,yy,x,y,k,.014,(j-2)*.05);token(x-j*.096,yy,.075,t+j);
    }
    cut(c,x,y,.38,.82,k);break;
   }
   case 'dart':case 'arrow':case 'arrows':case 'volley':case 'rays':case 'drones':case 'flock':{
    const count=kind==='dart'||kind==='arrow'?1:kind==='arrows'?5:3;
    if(id===15)lock(X,Y,.164+.015*sin(t*12));
    for(let i=0;i<count;i++){
     const a=i-(count-1)*.5,u=E(p,r+i*.022,h+i*.017),z=sx+(X-sx)*u,yy=sy+(Y-sy)*u+a*.22*sin(PI*u);
     beam(z,yy,kind==='rays'?0:a*.101*v,kind==='rays'?.049:.013);
     if(id===24){ray(c,z-.24,yy,z+.04,yy,k,.018);for(const j of [-1,1])ray(c,z-.05,yy+.038*j,z+.04,yy,k,.016)}
     else token(z,yy,kind==='dart'?.087:.115,a*.39,id===27?6:id);
    }break;
   }
   case 'spears':case 'rain':case 'gears':case 'tree':case 'flags':{
    const fall=kind==='rain'||kind==='gears';
    for(let j=0;j<6;j++){
     const u=E(p,r+.024*j,h+.013*j),z=.24+(X-.24)*j*.2,yy=fall?-1.45+1.13*u:-(.48+.17*(j%3))*u;
     if(u<=0)continue;ray(c,z+(fall?-.16:0),fall?-1.35:0,z,yy,k,kind==='spears'?.067:.024);
     token(z,yy,kind==='gears'?.163:.112,kind==='gears'?t*5+j:0);
     if(kind==='tree')for(const j of [-1,1]){ray(c,z,yy*.42,z+j*.125,yy*.92,k,.018);token(z+j*.125,yy*.88,.096,j*.85)}
    }break;
   }
   case 'parasol':case 'umbrellas':{
    const n=kind==='parasol'?1:3;
    for(let j=0;j<n;j++){
     const z=x-.07*j,yy=y+(.5*(n-1)-j)*.29,d=n===1?.36:.21;c.save();c.translate(z,yy);c.rotate(n===1?t*9:.47*sin(t*6+j));
     ray(c,0,-d,0,d*.65,k);c.beginPath();c.moveTo(-d,0);c.quadraticCurveTo(0,-d*1.52,d,0);c.closePath();c.fillStyle=k.color+'ca';c.fill();
     for(let i=-3;i<4;i++)ray(c,0,-d*.75,d*i/3,0,k,.008);c.restore();
    }break;
   }
   case 'equalizer':case 'staff':case 'note':case 'tremolo':{
    if(kind==='equalizer')for(let j=0;j<19;j++){
     const z=.21+(x-.21)*j/18;ray(c,z,-.06,z,-.11-.79*Math.abs(sin(j*.75+t*9)),k,.036);
    }else for(let i=0;i<(kind==='note'?1:5);i++){
     const a=i*.064;ray(c,sx,sy+a*.32,x,y+a-.09,k,.011,.19*sin(t*12+i));token(x-.12*i,y-.24*sin(i*2+p*7),.073,i*.26);
    }break;
   }
  }
  if(f>.96)flare(c,X,Y,.125*(1-q),k);
  c.restore();
 }
 // Party play reuses the overlay timer and clips the move to the seat header.
 // Idle seats hold no skeleton or canvas. Names and answers keep their hit boxes.
 function miniCast(hero,slot,ult,life){
  if(!repertoire[hero.id])return null;
  const a=arcade.build(hero,0),s={demo:false,units:[a,{back:0}]};
  duelCast.load(s,a);a.id=0;a.recoil=0;a.move={life,ult,skill:slot};dance.plan(s,a,a.move);
  return s;
 }
 function miniPaint(c,s,zone,demo,p,time){
  const [x,y,w,h]=zone,b=Math.min(w*.44,h*.87),a=s.units[0],enemy=s.units[1];
  if(!duelCast.ready(a)||b<28)return false;
  s.w=w;s.h=h;s.body=b;s.floor=h*.96;s.base=b*.52;enemy.x=w-b*.52;
  a.p=p;a.drive=0;a.y=s.floor;a.origin=s.base;dance.travel(s,a);
  a.x=s.base+a.drive*Math.min(b*.7,w*.22);a.y=Math.max(a.y,s.floor-b*.06);
  c.save();c.translate(x,y);c.globalAlpha=dance.ease(p,0,.12)-dance.ease(p,.77,1);
  if(demo){c.fillStyle='#0e092baf';c.fillRect(0,0,w,h)}
  else{const mask=c.createLinearGradient(0,0,b*1.27,0);mask.addColorStop(0,'#121129f7');mask.addColorStop(.74,'#18112ae6');mask.addColorStop(1,'#18112a00');c.fillStyle=mask;c.fillRect(0,0,b*1.28,h)}
  if(demo||a.move.ult||a.move.motion==='hunt')under(c,s,a,time);
  duelCast.paint(c,a,time,false,b,s);
  c.globalAlpha*=demo?.92:.29;
  if(a.move.ult&&!customFinal(a.d.id))heroMotion.effect(c,s,a,enemy,time,b);
  paint(c,s,a,enemy,time);
  c.restore();return true;
 }
 return {under,companion,paint,customFinal,miniCast,miniPaint};
})();
