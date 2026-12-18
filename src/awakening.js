// A stance variation is chosen once per side. heroMotion owns each hero's
// choreography and projection. Three original cinematics have bespoke curves here.
function createUltimateMoves({u,smooth,dust,shock}){
 const pi=Math.PI,sin=Math.sin;
 const fixed=new Map([['nova00',1],['nova25',2],['nova08',3]]);
 const history=[new Map(),new Map()];
 function choose(last,blocked){
  const available=[1,2,3].filter(n=>n!==last&&n!==blocked);
  return available[Math.floor(Math.random()*available.length)];
 }
 function start(s,i,m){
  const a=s.units[i],other=s.units[1-i],previous=other.move;
  const id=a.hero.id,prior=history[i].get(id),signature=fixed.get(id);
  const joint=previous?.ult&&!previous.hit&&m.at-previous.at<Math.min(previous.life*.285,360);
  m.lastStyle=prior;
  m.style=signature||choose(prior,joint?previous.style:0);
  // If the fixed caster goes second in a simultaneous pair, adjust the
  // other choice only before its first visible frame. Never jump mid-move.
  if(joint&&signature===previous.style&&!fixed.has(other.hero.id)&&m.at-previous.at<40){
   previous.style=choose(previous.lastStyle,signature);
   history[1-i].set(other.hero.id,previous.style);
  }
  history[i].set(id,m.style);
 }
 /* Motion is sampled from the arena clock. The three moves use the same
    contact point and duration as the regular ultimate, including linked casts. */
 function specialPose(a,s,p,b,m){
  if(!fixed.has(a.hero.id))return;
  const launch=(from,to)=>{const f=u(p,from,to);return 4*f*(1-f)};
  const v=(lo,hi)=>smooth(p,lo,hi);
  if(m.style===1){
   // The crouch compresses, the run stays low, then one diagonal launch.
   a.drive=(.21*v(.23,.39)+.54*v(.37,.61)-.75*v(.739,.957));
   a.y-=b*(.068*launch(.283,.483)+.102*launch(.476,.663)+.146*launch(.751,.931));
  }else if(m.style===2){
   // Sweep, rise, flying finish. Land first, then spring back to the baseline.
   const first=.99*v(.075,.185)-.51*v(.242,.309);
   const rise=.51*v(.308,.367)-.81*v(.422,.509);
   const finish=.82*v(.503,.626)-v(.758,.921);
   a.drive=(first+rise+finish);
   a.y-=b*(.077*launch(.09,.173)+.16*launch(.326,.455)+.30*launch(.451,.77)+.11*launch(.777,.932));
  }else{
   // Fist raised, sink to one knee. The first ice shard rises at the planted hand.
   a.drive=.155*(v(.125,.37)-v(.75,.937));
   a.y-=b*(.105*launch(.151,.372)+.048*launch(.76,.923));
  }
 }
 function dashSpirit(s,a,target,t,under){
  const {x,dir,k,p,move:m}=a,b=s.body;
  const f=smooth(p,.25,m.impact),lift=smooth(p,.075,.349);
  const front=dir*Math.min(Math.max(0,(target-x)*dir),b*(.13+.35*lift));
  const fx=x+front+(target-x-front)*f,fy=s.floor-b*(.29+.35*f+.165*sin(pi*f));
  const r=b*(.102+.237*lift+.077*f)*(m.linked?.79:1),power=lift*(1-smooth(p,.65,.803));
  if(under){
   if(power>.005){
    ctx.save();ctx.globalAlpha*=power;
    glow(fx,fy,r*1.28,k.color,.56);
    if(a.handDrawn==='nova00'){
     // The companion itself becomes the spell, keeping one silhouette.
     m.foxX=fx;m.foxY=fy;
    }else cinema.present(a,fx,fy,r,dir,t,p,f);
    ctx.restore();
   }
   return;
  }
  if(power>.005){
   ctx.save();ctx.globalAlpha*=power;
   for(let n=0;n<17;n++){
    const v=(t*1.74+n*.381)%1;
    const px=fx-dir*b*v*(.96+n%4*.29),py=fy+b*(.22*sin(n*2.4)-.37*v*v);
    ctx.fillStyle=n%2?k.color:k.light;ctx.fillRect(px,py,dir*b*.043*(1-v),b*.009);
   }
   ctx.restore();
  }
  Object.assign(a.pos,{x:fx,y:fy,power:power*.83,drive:smooth(p,.31,m.impact),radius:b*.57,burst:u(p,m.impact,1)});
 }
 function signatureBack(s,a,t){
  const {p,x,y,dir,k,origin,move:m}=a,b=s.body,base=s.floor;
  if(!m?.style||!fixed.has(a.hero.id))return;
  const fade=1-smooth(p,.66,.83);
  if(!fade)return;
  if(m.style===2){
   const streak=p<.28?[.071,.19,12]:p<.47?[.292,.373,10]:[.466,.62,11];
   const f=u(p,streak[0],streak[1]+.107),amp=sin(pi*f);
   if(amp<=0)return;
   const cy=y-b*(p<.28?.154:.47);
   cinema.bolt(origin,base-b*.26,x,cy,t,k,amp*.92);
   cinema.bolt(origin-b*dir*.14,base-b*.78,x,cy+b*.032,t+.09,k,amp*.73);
   ctx.save();ctx.translate(x,cy);ctx.scale(dir*b,b);ctx.globalAlpha*=amp*.81;ctx.globalCompositeOperation='lighter';
   for(let j=0;j<10;j++){
    const top=((j*7)%11-5)*.064;
    ctx.beginPath();ctx.moveTo(.12,top);ctx.lineTo(-.24,top+.01);
    ctx.lineTo(-.48-j*.115,top*1.12);ctx.closePath();ctx.fillStyle=j%3?k.color:k.light;ctx.fill();
   }ctx.restore();
  }else if(m.style===1){
   const enemy=s.units[1-a.index];
   dashSpirit(s,a,m.linked?s.w*.5:enemy.x+dir*enemy.back,t,true);
   const lift=smooth(p,.1,.38)*fade;if(!lift)return;
   ctx.save();ctx.translate(x,base);ctx.scale(dir*b,b);ctx.globalAlpha*=lift;
   for(let j=0;j<6;j++){
    const y0=-.06-j*.088,l=.48+Math.min(1.4,Math.abs(x-origin)/b)*(.72+.16*sin(38*p+j*1.6));
    const wave=.16*sin(t*17+j*3);
    ctx.beginPath();ctx.moveTo(.27,y0);
    ctx.bezierCurveTo(-.10,y0-.27,-l*.33,y0+.15,-l,y0+wave-.18);
    ctx.quadraticCurveTo(-l*.44,y0+.092,-.06,y0+.032);ctx.closePath();
    ctx.fillStyle=j%2?k.light+'90':k.color+'aa';ctx.fill();ctx.strokeStyle=j%2?k.light:'#fff5d8';ctx.lineWidth=.005;ctx.stroke();
   }ctx.restore();
  }else if(p<.41){
   const power=sin(pi*u(p,.03,.414));if(!power)return;
   const xx=x-dir*b*.113,yy=y-b*(.53+.55*smooth(p,.09,.19)-.98*smooth(p,.29,.379));
   glow(xx,yy,b*.29*power,k.light,power*.78);
   for(let i=0;i<8;i++){
    const angle=i*pi/4+t*2.1,r=b*(.27-.17*power);
    starShape(xx+r*Math.cos(angle),yy+r*sin(angle),b*.035*power,angle,k.light);
   }
  }
 }
 function crystal(x,y,w,h,lean,shimmer,k){
  ctx.save();ctx.translate(x,y);ctx.rotate(lean);ctx.scale(w,h);
  // Split the front and back faces of each crystal along a chisel edge.
  ctx.beginPath();ctx.moveTo(-.72,0);ctx.lineTo(-.92,-.49);ctx.lineTo(.22,-1);ctx.lineTo(.87,-.63);ctx.lineTo(.74,-.14);ctx.lineTo(.33,.009);ctx.closePath();
  ctx.fillStyle=k.color;ctx.fill();
  ctx.beginPath();ctx.moveTo(.22,-1);ctx.lineTo(-.94,-.49);ctx.lineTo(-.1,-.34);ctx.closePath();ctx.fillStyle='#efffff';ctx.fill();
  ctx.beginPath();ctx.moveTo(.22,-1);ctx.lineTo(.87,-.63);ctx.lineTo(-.1,-.34);ctx.closePath();ctx.fillStyle=shimmer?k.light:k.color;ctx.fill();
  ctx.beginPath();ctx.moveTo(-.92,-.49);ctx.lineTo(-.1,-.34);ctx.lineTo(-.04,-.02);ctx.lineTo(-.72,0);ctx.closePath();ctx.fillStyle=k.light;ctx.fill();
  ctx.beginPath();ctx.moveTo(-.1,-.34);ctx.lineTo(.87,-.63);ctx.lineTo(.41,-.18);ctx.lineTo(-.04,0);ctx.closePath();ctx.fillStyle='#10144a6e';ctx.fill();
  ctx.beginPath();ctx.moveTo(.22,-1);ctx.lineTo(-.06,-.34);ctx.lineTo(-.86,-.49);ctx.lineTo(-.085,-.365);ctx.closePath();
  ctx.moveTo(.22,-1);ctx.lineTo(.93,-.63);ctx.lineTo(.04,-.38);ctx.lineTo(.8,-.63);ctx.closePath();
  ctx.moveTo(-.66,-.035);ctx.lineTo(-.98,-.49);ctx.lineTo(.22,-1);ctx.lineTo(-.82,-.47);ctx.closePath();ctx.fillStyle='#f7ffff';ctx.fill();
  ctx.beginPath();ctx.moveTo(-.8,-.45);ctx.lineTo(-.27,-.13);ctx.lineTo(-.2,-.32);ctx.lineTo(.56,-.57);ctx.lineTo(-.15,-.28);ctx.lineTo(-.60,-.12);ctx.closePath();
  ctx.moveTo(.07,-.24);ctx.lineTo(.54,-.44);ctx.lineTo(.07,-.17);ctx.closePath();
  ctx.moveTo(-.61,-.43);ctx.lineTo(-.03,-.68);ctx.lineTo(.1,-.819);ctx.lineTo(.07,-.644);ctx.closePath();
  ctx.fillStyle='#e6ffffa8';ctx.fill();
  ctx.beginPath();ctx.moveTo(-.72,0);ctx.lineTo(-.37,-.097);ctx.lineTo(-.27,-.035);ctx.lineTo(.42,-.21);ctx.lineTo(.31,-.09);ctx.lineTo(.72,-.17);ctx.lineTo(.66,0);ctx.closePath();ctx.fillStyle='#11113798';ctx.fill();ctx.restore();
 }
 function signatureAttack(s,a,enemy,t,target,mid,q){
  const {x,y,dir,k,p,move:m,origin}=a,b=s.body,base=s.floor,duo=!!m.linked,hit=m.impact;
  const gap=Math.max(0,(target-x)*dir);
  let fx=target,fy=mid,power=0;
  const original=fixed.has(a.hero.id);
  if(!original){
   const v=smooth(p,.28,hit),brightness=smooth(p,.13,.38)*(1-smooth(p,.632,.84));
   fx=x+(target-x)*v;fy=y+(mid-y)*v-b*(1-v)*.57;
   Object.assign(a.pos,{x:fx,y:fy,power:brightness*.58,drive:v,radius:b*.49,burst:q});
  }else if(m.style===1){
   dashSpirit(s,a,target,t,false);
   if(p>.15&&p<.63)dust(x,base,b,dir,t,k,u(p,.15,.63));
  }else if(m.style===2){
   const early=p<.306,up=p<.468;
   const start=early?.137:up?.312:.49,end=early?.27:up?.454:.742;
   const distance=early?.81:up?.25:.805;
   const arc=u(p,start,end),energy=sin(pi*arc);
   const attackY=early?.144:up?.49+.47*arc:.52;
   fx=x+dir*Math.min(gap,b*distance);fy=y-b*attackY;
   power=energy;
   if(arc>0&&arc<1){
    const ry=base-b*(early?.137:up?.859:.643);
    cinema.bolt(x-dir*b*.3,y-b*.24,fx,fy,t,k,energy);
    cinema.bolt(fx,fy,target,ry,t+.06,k,energy);
    cinema.gleam(fx,fy,b*.204,k,energy*.95);
    if(!up){
     const bolt=smooth(p,.488,.608);
     cinema.bolt(target-dir*b*.39,0,target,ry*bolt,t,k,energy);
     cinema.bolt(target+dir*b*.045,0,target,ry*bolt,t+.12,k,energy*.69);
    }
    if(!duo&&up&&arc>.37){
     const w=u(arc,.37,1);
     starShape(target,ry,b*.23*(1-w),-dir*.16,k.light,7);
     ring(target,ry,b*(.051+.31*w),k.color,Math.max(1,b*.018*(1-w)),.64);
    }
   }
   if(p>.72&&p<.84)dust(x,base,b,dir,t,k,u(p,.72,.84));
  }else{
   if(p<.345)return;
   if(m.anchor==null)m.anchor=(x-origin)*dir+b*.05;
   const hand=origin+dir*m.anchor;
   const flight=smooth(p,.35,hit);
   fx=hand+(target-hand)*flight;fy=base-b*(.025+.56*flight**5);
   power=1-smooth(p,.681,.862);
   const opacity=1-smooth(p,.75,.962);
   if(opacity>0){
    ctx.save();ctx.globalAlpha*=opacity;
    glow(fx,base-b*.065,b*.34,k.light,.66);
    ctx.beginPath();ctx.moveTo(hand,base);
    for(let j=1;j<=22;j++){const d=j/22;ctx.lineTo(hand+(fx-hand)*d,base+sin(j*2.43)*b*.018)}
    ctx.strokeStyle='#baf7ff';ctx.lineWidth=b*.018;ctx.stroke();
    for(let j=0;j<=8;j++){
     const n=j/8,start=.356+.24*n,grow=1-(1-u(p,start,start+.097))**3;
     if(!grow)continue;
     const z=smooth(p,.723+n*.056,.904+n*.065);
     const cx=hand+(target-hand)*n,cy=base+b*.012;
     const height=(.176+.37*n+.19*(j%2)+(j===8?.473:0))*b*grow*(1-z);
     const half=Math.min(b*(.047+.079*n),Math.max(.047*b,Math.abs(target-hand)*.116))*grow;
     if(height<1)continue;
     const lean=dir*(.235+.12*sin(j*3.75)-.16*n)*(duo?.66:1);
     crystal(cx,cy,half,height,lean,j%2,k);
     if(j===8||j===5)crystal(cx+dir*half*.83,cy,half*.63,height*.71,dir*.51,0,k);
     if(!(j%2))starShape(cx+sin(lean)*height,cy-Math.cos(lean)*height,.038*b*grow,t,k.light);
    }
    ctx.restore();
   }
   if(p<.6)dust(hand,base,b,dir,t,k,u(p,.349,.61));
  }
  if(original&&m.style!==1)Object.assign(a.pos,{x:fx,y:fy,power:power*.83,drive:smooth(p,.31,hit),radius:b*.57,burst:q});
  if(p>=hit){
   shock(target,mid,b,k,m,dir);
   cinema.explode(s,target,mid,k,q,duo?.83:m.style===3?.54:.704,duo,dir,t);
   if(duo&&!a.index&&q<.61)cinema.bolt(target-mid*.12,0,target,mid,t,k,1-q);
  }
 }

 return {start,pose:specialPose,trail:signatureBack,paint:signatureAttack};
}
