// All spell geometry is drawn locally, in hero coordinates (100 units to the radius).
const starSigns=['fox','jelly','sprout','wings','meteor','moon','bird','bloom','ice','lamp','lion','fan','prism','bolt','sail','crescent','crane','dragon','sakura','clock','swallow','koi','crags','butterfly','bamboo','thunder','raven','lantern','serpent','lyre'];
function signature(hero,kit){return !hero||hero.img?['meteor','ice','moon','sprout','bird','bolt'][kit]:starSigns[+hero.id.slice(-2)]}
const motifs=new Map();
function etch(d,fill,edge,width=1.9){
 let shape=motifs.get(d);if(!shape){shape=new Path2D(d);motifs.set(d,shape)}
 if(fill){ctx.fillStyle=fill;ctx.fill(shape)}if(edge){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke(shape)}
}
function glyph(sig,x,y,r,k,dir,t,turn=0){
 const c=k.color,l=k.light,w='#fffce5',dark='#171637';
 ctx.save();ctx.translate(x,y);ctx.rotate(turn);ctx.scale(dir*r/100,r/100);ctx.lineJoin='round';ctx.lineCap='round';
 const ink=ctx.createLinearGradient(-48,-72,56,62);ink.addColorStop(0,w);ink.addColorStop(.27,l);ink.addColorStop(.64,c);ink.addColorStop(1,l);
 const beat=Math.sin(t*TAU),leaf='M0 0Q-37 -48 0 -97Q32 -53 0 0Z';
 function petal(n,d,length,fold=0){
  for(let j=0;j<n;j++){
   ctx.save();ctx.rotate(j*TAU/n+fold);ctx.scale(length,length);
   etch(d,ink,w);etch('M0 -5L0 -80 -7 -41Z',w);ctx.restore();
  }
 }
 function fins(){
  ctx.save();ctx.translate(-51,0);ctx.rotate(beat*.32);etch('M10 1Q-24 -36 -58 -28Q-29 -20 -31 -4Q-41 6 -56 38Q-18 26 10 1',ink,w);ctx.restore();
  etch('M33 -9Q13 -49 -29 -39L0 -19M14 12Q2 46 -37 49Q-8 27 -24 12',l,w);
  etch('M-61 0C-14 -7 -1 -42 50 -25Q77 -17 89 0Q63 36 19 23Q-27 3 -61 5Z',ink,w,3);
  etch('M-46 3Q12 -25 37 -17Q25 -9 20 3Q-16 -3 -46 3M30 20Q40 -3 62 -3Q46 2 46 16Z',w);etch('M65 -10a4 4 0 1 0 1 0',dark,w);
 }
 switch(sig){
  case 'prism':
   ctx.rotate(beat*.21);
   for(let j=0;j<4;j++){
    ctx.rotate(TAU/4);etch('M0 -100 25 -43 0 -9 -25 -43Z M28 -34 68 -68 34 -28 15 -16Z',ink,w,2);
    etch('M0 -93 0 -12 -17 -46Z',w);
   }
   starShape(0,0,37,t*3,w);break;
  case 'crescent':
   ctx.rotate(-.52+t*1.42);
   etch('M-90 -59Q42 -15 81 -83Q116 15 16 89L27 34Q4 -13 -90 -59Z',ink,w,3);
   etch('M77 -67Q76 12 29 68Q64 5 43 -26L-36 -42Q43 -23 77 -67',w);
   ring(3,-13,73,l,3,1,.79,2.86);starShape(-43,37,19,t*4,w);break;
  case 'crane':
   ctx.rotate(beat*.1);
   etch('M-110 16 -43 2 -69 -78 0 -15 27 -18 83 -65 64 -23 110 -4 58 -8 8 42 -52 17Z',ink,w,2.7);
   etch('M-56 -59 -7 -6 -33 5Z M-51 13 24 -13 0 32Z M34 -15 73 -55 54 -22Z',w);
   etch('M-27 16 8 43 -66 85 -52 30Z',l,w,2.5);etch('M-19 20 -1 34 -60 77Z',ink);
   break;
  case 'sakura':
   ctx.rotate(t*2.3);
   for(let j=0;j<5;j++){
    ctx.rotate(TAU/5);etch('M0 -3Q-58 -53 -17 -95L0 -77 17 -95Q58 -53 0 -3Z',ink,w,2.6);
    etch('M0 -8Q-17 -39 0 -57Q16 -39 0 -8Z',w);
   }
   starShape(0,0,27,t,w,5);break;
  case 'swallow':
   ctx.rotate(beat*.14);
   etch('M98 -9 58 5Q1 56 -106 64L-29 9 -109 -6Q-24 -37 36 -23Q54 -43 75 -20Z',ink,w,3);
   for(const q of [-1,1]){
    ctx.save();ctx.scale(1,q*(1+beat*.13));etch('M40 1Q-15 -86 -99 -90Q-42 -72 -23 7Z',ink,w,3);
    etch('M-67 -79Q-42 -66 20 -6L-18 -21Z',w);ctx.restore();
   }
   etch('M58 -24 72 -20 65 -16Z',dark);break;
  case 'butterfly':
   for(const q of [-1,1]){
    ctx.save();ctx.scale(1,q*(.88+.14*beat));
    etch('M20 0C131 -30 97 -135 33 -78L-6 -40Q-69 -99 -73 -48L-52 -27 -103 -26Q-54 18 20 0',ink,w,3);
    etch('M12 -10Q33 -55 74 -77Q68 -41 12 -10M-3 -4Q-58 -83 -60 -47Z',l,w);
    ring(56,-52,9,w,4);etch('M30 0 Q64 -33 99 -22',null,w,2.5);ctx.restore();
   }
   etch('M-64 0Q32 -18 42 0Q33 18 -64 0',w);break;
  case 'bamboo':
   ctx.rotate(-.22+beat*.08);etch('M-79 63 -27 10M-25 7 17 -35M19 -37 58 -74',null,w,6);
   etch('M-30 17Q-123 20 -100 -53Q-57 -44 -30 17M2 -17Q-46 -30 -34 -88Q3 -72 2 -17M13 -29Q27 62 -5 82Q-21 12 13 -29M30 -48Q86 -61 110 -39Q71 -18 30 -48M22 -28Q81 -19 83 53Q57 40 22 -28',ink,w,2.8);
   etch('M-91 -42 -32 11M21 -30 77 41M6 -4 -4 60',null,w,2);break;
  case 'thunder':
   ctx.rotate(beat*.07);
   ring(0,0,73,w,2.6,.94,t*6,4.8);ring(0,0,88,l,2,.94,Math.PI-t*5,4.1);
   etch('M-100 -45 -16 -45 -34 -12 7 -12 -66 87 -40 22 -85 22Z M25 -89 103 -89 51 -29 91 -29 -26 102 23 7 -10 7Z',ink,w,3);
   etch('M36 -77 77 -77 14 -4 54 -10 8 52 31 2 1 0Z',w);break;
  case 'raven':
   ring(9,-2,63,l,9);ring(9,-2,56,dark,10);
   etch('M-107 -69Q15 -40 40 -35L72 -29 106 -5 66 0 32 40 -34 62 -6 40 -97 36 -57 28 -111 4 -76 3 -125 -35 -74 -22Z',ink,w,2.8);
   etch('M-85 -48Q1 -23 26 -4L-79 -16 -34 4 -80 10Q-20 21 19 10Z',dark);
   starShape(57,-17,11,.5,w);break;
  case 'lantern':
   ctx.rotate(beat*.11);
   for(const q of [-1,1,0]){
    ctx.save();ctx.translate(q*67,q*16);ctx.scale(q?.52:1,q?.52:1);
    etch('M-32 -65H32Q84 0 32 47H-32Q-84 0 -32 -65Z',ink,w,3);
    etch('M-32 -65H32M-30 46H30M0 48V88M-9 50V76M9 50V76',null,w,6);
    etch('M-18 -60Q-56 -15 -18 41M18 -60Q56 -15 18 41',null,l,4);
    starShape(0,-8,30,.1,w);ctx.restore();
   }break;
  case 'serpent':
   ctx.rotate(.14*beat);
   etch('M-115 22Q-88 -71 -17 -15C64 56 48 8 35 -4L9 -3 -18 -71 19 -49 14 -83 58 -50 91 -47 112 -14 82 -4 54 -19C139 97 5 77 -40 17Q-73 -23 -115 22Z',ink,w,2.5);
   etch('M-88 3Q-60 -37 -8 10Q32 53 70 38Q30 76 -22 18Q-54 -15 -88 3M50 -46 79 -34 53 -29Z',w);
   etch('M49 -52 69 -43 62 -39Z',dark);
   etch('M99 -11Q137 9 83 54M92 -48Q123 -88 53 -81',null,w,2.2);break;
  case 'lyre':
   ctx.rotate(-.5+.17*beat);
   etch('M-57 -87Q-18 -17 62 -86L81 -66 19 55 0 92 -30 50 -75 -68Z',ink,w,3);
   etch('M-48 -48Q0 -9 56 -51L5 54Z',dark,w,2);
   etch('M-28 -34 -13 18M-9 -28 -2 42M10 -27 10 40M28 -34 23 18',null,l,3);
   for(let j=0;j<3;j++)starShape(-83+j*17,20+j*13+beat*5,14-j*2,t,w);break;
  case 'fox':
   for(let n=-1;n<=1;n++){ctx.save();ctx.translate(-14,5);ctx.rotate(.61*n+beat*.13);etch('M0 0C-23 -64 -70 -5 -120 -29C-84 17 -58 11 -32 12Q-10 12 0 0',ink,l,3);etch('M-116 -27Q-93 -7 -66 -17L-76 -6Q-57 -14 -45 -12Q-81 3 -116 -27',w);ctx.restore()}
   etch('M-54 12Q-34 -35 12 -29L2 -50L30 -39L19 -82L56 -52L67 -66L70 -33L80 -10L107 1L86 14L54 18L32 38L75 47L81 56L20 50L3 27Q-17 17 -26 28L-68 40L-45 23Z',ink,w,3);
   etch('M26 -67L52 -44L36 -44ZM26 -28Q53 -11 72 -11L62 0L93 4L65 13L43 12L13 30L21 8L-2 2L42 -1Z',w);etch('M50 -24L73 -17L63 -13Z M95 -2L107 1L99 6Z',dark);break;
  case 'koi':
   for(const q of [-1,1]){ctx.save();ctx.translate(0,36*q*Math.cos(t*4));ctx.rotate(q*.29*Math.sin(t*4));ctx.scale(.86,q*.9);fins();ctx.restore()}break;
  case 'wings':case 'bird':
   for(const q of [-1,1]){
    ctx.save();ctx.scale(1,q*(.83+Math.sin(t*8)*.17));ctx.rotate(.10*beat);
    if(sig==='wings'){
     etch('M6 0Q17 -52 90 -91L78 -44L89 -50L66 -19L81 -21L40 -4L4 4M0 -1Q-38 -82 -107 -90L-78 -36L-92 -39L-54 -5Z',ink,w,3);
     etch('M8 -5L77 -75L52 -25L72 -34ZM0 -4L-94 -82L-60 -29L-72 -33Z',w);etch('M23 -19L55 -41L43 -21ZM-20 -15L-74 -61L-50 -25Z',l);
    }else{
     etch('M42 0Q9 -36 -85 -90L-44 -46L-99 -64L-52 -27L-108 -35Q-74 -7 -25 7L-100 0L-117 13L0 7Z',ink,w,3);
     etch('M17 0L-60 -67L-24 -21L-81 -50L-32 -10L-93 -29Q-57 3 17 0Z',w);
    }ctx.restore();
   }
   if(sig==='bird')etch('M-60 5L11 -11Q50 -28 65 -10L94 -1L63 4L42 22L3 13Z',ink,w,2.6);
   else etch('M0 -16L24 0L0 16L-43 0Z',w,l,3);
   break;
  case 'dragon':
   etch('M-114 34Q-108 -39 -42 -10Q-20 3 9 -13L-48 -43L-20 -40L-76 -79L3 -49L-16 -83L42 -46L70 -43L67 -29L109 -2L89 16L54 4L19 8L57 21L83 21Q66 52 30 37L-6 24L-36 35L-24 17Q-79 -11 -114 34Z',ink,w,3);
   etch('M-13 -50Q32 -22 57 -28L38 -11L77 -12L95 0L48 -4L14 1L-22 -10L9 -20ZM-60 -55L-100 -83L-30 -52Z',w);
   etch('M20 -26L53 -25L42 -17Z',dark);etch('M88 5C110 46 4 61 -32 75Q-54 85 -80 67M98 1Q103 -74 58 -79',null,w,2.4);break;
  case 'lion':
   for(const q of [-1,1]){ctx.save();ctx.scale(q,1);etch('M0 -63Q36 -94 78 -68L62 -50Q107 21 51 65L41 49L0 89Z',ink,w,3);ring(42,-11,28,w,7);ring(42,-11,17,dark,12);starShape(39,-14,9,0,w);etch('M0 9Q16 -6 22 13Q56 42 74 5Q62 56 17 41L0 58Z',w);ctx.restore()}starShape(0,-57,26,0,w);break;
  case 'jelly':
   for(let j=-2;j<=2;j++){ctx.save();ctx.translate(-1,j*14);ctx.rotate(j*.15+beat*.13);etch('M0 0Q-42 -29 -64 0T-116 0',null,j%2?l:w,4);ctx.restore()}
   etch('M-6 -73C125 -81 125 84 -6 73Q-31 56 -7 34Q-33 12 -9 0Q-33 -13 -7 -31Q-31 -50 -6 -73Z',ink,w,3);etch('M22 -55Q59 -49 63 -13Q52 -43 22 -49Z',w);break;
  case 'lamp':
   etch('M-43 -60L43 -60L64 -12L41 48L-41 48L-64 -12Z',ink,w,3);etch('M-41 -63H41M-40 49H40M0 50V85M-20 50L-17 72M20 50L17 72M0 -58V45M-24 -58Q-50 -8 -23 45M24 -58Q50 -8 23 45',null,w,4);starShape(0,-10,35,0,w);break;
  case 'clock':case 'moon':
   ctx.rotate(t*2);ring(0,0,78,l,2);ring(0,0,87,w,3,1,0,4.5);ring(0,0,92,l,2,1,3.4,2.7);
   if(sig==='moon'){etch('M29 -68A73 73 0 1 0 60 46A63 63 0 0 1 29 -68Z',ink,w);starShape(31,0,43,0,w)}
   else{for(let j=0;j<12;j++){ctx.rotate(TAU/12);etch('M0 -70V-55',null,w,3)}etch('M0 -56L5 -2L38 17L0 7L-7 -1Z',w,l)}break;
  case 'fan':
   ctx.translate(0,45);ctx.rotate(-1.31);for(let j=0;j<10;j++){etch('M0 0L0 -115L32 -111Z',ink,w);ctx.rotate(.28)}starShape(0,0,12,0,w);break;
  case 'sail':
   etch('M-99 20Q-67 29 99 17L59 52L-45 52ZM-2 -84Q56 -45 76 7L-2 9ZM-14 -67L-14 10L-83 9Q-34 -23 -14 -67Z',ink,w,3);etch('M-111 63Q-40 41 2 64T119 60',null,w,4);break;
  case 'crags':etch('M-113 51L-57 -29L-41 -9L-8 -80L34 -1L61 -37L111 51Z',ink,w,3);etch('M-57 -29L-36 18L-58 0L-86 27ZM-8 -80L16 -1L-7 -19L-47 26ZM61 -37L78 11L62 1L43 18Z',w);break;
  case 'bolt':
   ctx.rotate(-.43);etch('M-114 -38L24 -48L6 -17L114 -2L-35 63L-14 16L-92 7L-25 -21Z',ink,w,3);etch('M-91 -32L9 -42L-7 -11L84 -2L-17 44L6 6L-69 3L-4 -27Z',w);break;
  case 'meteor':etch('M-111 -70L35 -46Q89 -39 89 12Q82 75 11 62L-102 0L-38 6Z',ink,w,3);ring(33,9,38,w,6);starShape(33,9,27,t*5,w);break;
  case 'ice':
   ctx.rotate(t*2.3);petal(6,'M0 0L-17 -55L0 -100L17 -55Z',1);petal(6,'M0 0L-11 -43L0 -94L11 -43Z',.68,.52);break;
  default:
   ctx.rotate(t*2.6);petal(sig==='bloom'?7:4,sig==='bloom'?'M0 0Q-54 -43 -17 -91L0 -79L16 -92Q48 -49 0 0Z':leaf,1);petal(5,leaf,.53,-t*3);starShape(0,0,27,0,w);break;
 }
 ctx.restore();
}
// The twelve needles share two filled paths. Keep all edges in vector space at display scale.
let dialNeedles;
function needles(){
 if(dialNeedles)return dialNeedles;
 const paths=[new Path2D(),new Path2D()];
 for(let j=0;j<12;j++){
  const m=j%3===0,a=j*TAU/12,x=Math.sin(a),y=-Math.cos(a);
  const path=paths[+m],d=m?.8:.95;
  path.moveTo(x*1.13,y*1.13);path.lineTo(x+y*.027,y-x*.027);path.lineTo(x*d,y*d);path.lineTo(x-y*.027,y+x*.027);path.closePath();
 }
 return dialNeedles=paths;
}
function haloDial(x,y,r,t,k){
 ctx.save();ctx.translate(x,y);ctx.rotate(t*2.1);
 ring(0,0,r,k.light,1.45);ring(0,0,r*.94,k.light+'99',1.2);
 ring(0,0,r*1.1,'#fff6d7',1.2,1,0,2.25);ring(0,0,r*1.1,k.light,1.35,1,Math.PI,2.25);
 const paths=needles();ctx.scale(r,r);ctx.fillStyle=k.light;ctx.fill(paths[0]);ctx.fillStyle='#fffbe0';ctx.fill(paths[1]);
 for(let j=0;j<4;j++){starShape(0,-1,.109,t*4,'#fff9c5');ctx.rotate(Math.PI/2)}
 ctx.restore();
}
const shards=idxList(27).map(j=>({x:Math.cos(j*2.4),y:Math.sin(j*2.4),ray:.5+j*13%9*.11,size:.033+j%5*.015}));
function novaHit(x,y,r,p,k,sig,dir=1,arrival=false){
 const expand=1-(1-p)**3,count=arrival?16:27;
 ctx.save();ctx.translate(x,y);ctx.globalAlpha*=Math.min(1,(1-p)*2);
 if(p<.52)glow(0,0,r*(.2+p*1.75),k.color,.92-p);
 ring(0,0,r*expand,k.light,Math.max(.6,(1-p)*r*.034),.87,4*p,4.9);
 ring(0,0,r*(expand+.1),'#fff6ce',1,.87,3.7*p+Math.PI,2.76);
 const cs=Math.cos(p*.3),sn=Math.sin(p*.3);
 for(let j=0;j<count;j++){
  const part=shards[j],a=j*2.4+p*.3,dx=part.x*cs-part.y*sn,dy=(part.y*cs+part.x*sn)*.84,d=r*(expand*part.ray+p*.26);
  if(j%3===0){const m=Math.max(0,d-r*.4*(1-p)),h=1+r*.021*(1-p);ctx.beginPath();ctx.moveTo(dx*m,dy*m);ctx.lineTo(dx*d-dy*h,dy*d+dx*h);
   ctx.lineTo(dx*d*1.12,dy*d*1.12);ctx.lineTo(dx*d+dy*h,dy*d-dx*h);
   ctx.closePath();ctx.fillStyle=j%2?k.light:'#fff8d4';ctx.fill()}
  else starShape(dx*d,dy*d,r*part.size*(1-p*.7),a+p*3,j%2?k.light:'#fffef6');
 }
 if(sig){resonance(r,p,k);haloDial(0,0,r*(.32+.49*expand),p,k);glyph(sig,0,0,r*(.42+.31*expand),k,dir,p)}
 ctx.restore();
}
// Width follows the direction of motion. The two edges thin out independently.
// Bands share the same arc and falloff. Reuse the vertices for each lane in this frame.
const trailX=new Float64Array(25),trailY=new Float64Array(25),trailEdge=new Float64Array(25);
function trailSteps(count){
 return idxList(count+1).map(n=>{
  const f=n/count;return {f,fade:(1-f)**.71,width:Math.sin(Math.PI*f*.925)};
 });
}
// Reuse a scratch point while sampling a path. No coordinate array per trail segment.
const pointBuffer=new Float64Array(2);
function pathPoint(x,y){pointBuffer[0]=x;pointBuffer[1]=y;return pointBuffer}
const smallTrail=trailSteps(14),bigTrail=trailSteps(24);
function stream(at,u,r,t,k,kit,ult){
 const count=ult?24:14, span=ult?.67:.44,steps=ult?bigTrail:smallTrail;
 for(let n=0;n<=count;n++){
  const point=at(Math.max(0,u-(1-steps[n].f)*span));trailX[n]=point[0];trailY[n]=point[1];
 }
 const g=ctx.createLinearGradient(trailX[0],trailY[0],trailX[count],trailY[count]);g.addColorStop(0,k.color+'00');g.addColorStop(.48,k.color+'d2');g.addColorStop(.9,k.light);g.addColorStop(1,'#fff');
 for(let j=0;j<(ult?3:1);j++){
  ctx.beginPath();
  for(let n=0;n<=count;n++){
   const {f,fade,width}=steps[n],x=trailX[n],y=trailY[n];
   const sway=kit===5?Math.sin(n*5.2+Math.floor(t*18)*7)*.36:Math.sin(f*7+t*10+j*2.09)*(kit===1?.87:.63);
   const drift=r*sway*fade*(j?1.35:.54),w=r*width*(j?.047:.21);
   if(n===0)ctx.moveTo(x,y+drift-w);else ctx.lineTo(x,y+drift-w);
   trailEdge[n]=y+drift+w;
  }
  for(let n=count;n>=0;n--)ctx.lineTo(trailX[n],trailEdge[n]);
  ctx.closePath();ctx.fillStyle=j===1?'#fff8c5c7':g;ctx.fill();
 }
 for(let n=1;n<=(ult?19:7);n++){
  const v=u-n*.035;if(v<0)break;
  at(v);const x=pointBuffer[0],y=pointBuffer[1],size=r*(.02+.021*(n%5)),dy=Math.sin(n*2.4+t*2)*r*(n%6)*.24;
  starShape(x,y+dy,size,t*6+n,n%3?k.light:'#fff');
 }
}
// Inward motes on the wind-up, two travelling accents, then a fan of light on impact.
const accents=[
 'M-34 -3Q-8 -8 0 -4L15 0 3 5 -7 2 -4 6Z',
 'M-15 0L0 -6 19 0 0 6Z M-3 0L1 -13 5 0 1 13Z',
 'M-22 0Q5 -11 19 -1Q2 -5 -7 5L-20 2Z',
 'M-17 4Q-5 -12 17 -6Q9 11 -17 4L6 -3Z',
 'M-25 -6L-10 -3 -14 -8 19 0 -20 5 -12 1Z',
 'M-29 -2L-4 -6 -6 -1 22 -3 -11 7 -7 2Z'
];
function chargeSigil(x,y,r,p,kit,k,dir){
 ctx.save();ctx.translate(x,y);ctx.rotate(dir*(1-p)*1.1);
 ctx.globalAlpha*=Math.min(p*6,(1-p)*7,1);
 const d=r*(1.87-p*1.41);
 for(let n=0;n<6;n++){
  ctx.rotate(TAU/6);
  starShape(d,0,r*(.072+p*.082),.3,n%2?k.light:'#fffbe3');
 }
 ctx.restore();
}
function auraFlight(x,y,r,kit,k,p,dir){
 const a=p*10+kit*.78;
 ctx.save();ctx.translate(x,y);ctx.scale(dir*r/100,r/100);
 for(let j=-1;j<=1;j+=2){
  const z=Math.sin(a+j*.5);
  ctx.save();ctx.translate(-76+j*33*Math.cos(a),j*(64+25*z));
  ctx.rotate(j*z*.35);
  etch(accents[kit],k.light,'#fffbe3',1.5);ctx.restore();
 }
 ctx.restore();
}
let hitLines;
function resonance(r,p,k){
 if(p>.62)return;
 if(!hitLines){
  hitLines=new Path2D();
  for(let i=0;i<14;i++){
   const a=TAU*i/14,x=Math.cos(a),y=Math.sin(a),m=i%2?1.08:1.29;
   hitLines.moveTo(x*.52,y*.52);hitLines.lineTo(x*.94-y*.024,y*.94+x*.024);hitLines.lineTo(x*m,y*m);hitLines.lineTo(x*.94+y*.024,y*.94-x*.024);hitLines.closePath();
  }
 }
 ctx.save();ctx.globalAlpha*=.88*(1-p/.62);ctx.rotate(p*.6);
 const size=r*(.42+Math.sin(2.4*p)*.83);ctx.scale(size,size);ctx.fillStyle=k.light;ctx.fill(hitLines);ctx.restore();
}
function lanePulse(o,p){
 const {a,k,ult,sig,zone:[x,y,w,h]}=o;
 const r=a.r*.48,u=clamp((p-.11)/.68,0,1),v=1-(1-u)**2;
 ctx.save();ctx.globalAlpha=Math.min(1,(1-p)*4);
 const width=w-a.r*.7,at=t=>pathPoint(a.x+width*t,y+h-3-1.5*Math.sin(t*9));
 if(p<.89){stream(at,v,Math.min(10,h*.07),p,k,o.kit,ult);const q=at(v);glow(...q,Math.min(20,h*.17),k.light);starShape(...q,h*.087,0,'#fff')}
 if(p<.8){ctx.globalAlpha*=Math.min(1,(.8-p)*3);haloDial(a.x,a.y,r,p,k);if(ult){glow(a.x,a.y,r*1.12,k.color,.84);glyph(sig,a.x,a.y,r*.92,k,1,p)}}
 ctx.restore();
}
// The cover has room for the full emblem. Keep the portrait's face visible
// and draw everything inside the button's clip, including on a vertical board.
function coverSpell(o,p){
 const {a,b,k,i,kit,sig}=o,d=i?-1:1;
 const f=clamp((p-.145)/.34,0,1),u=1-(1-f)**3;
 const r=a.r*.59;
 const curve=v=>pathPoint(a.x+(b.x-a.x)*v,a.y+(b.y-a.y)*v-Math.sin(v*Math.PI)*r*.29);
 const [x,y]=curve(u);
 const bloom=Math.min(1,p*6),decay=clamp((1-p)/.255,0,1);
 const pulse=1-(1-clamp((p-.48)*2,0,1))**3;
 ctx.save();
 ctx.globalAlpha*=decay;
 if(p<.48){
  ctx.save();ctx.globalAlpha*=Math.min(1,(.48-p)*6);
  haloDial(a.x,a.y,r*(.89-bloom*.37),p,k);
  if(u>0)stream(curve,u,r*.61,p,k,kit,true);
  ctx.restore();
 }
 if(p>=.48){
  if(!o.hit){o.hit=true;if(o.duo)cinema.sound(2,kit,i,true)}
  ctx.save();ctx.globalAlpha*=1-pulse;
  ring(x,y,r*(.56+pulse*1.25),k.light,r*.052*(1-pulse),.83,p*5,5.95);
  ctx.restore();
 }
 const size=r*(.16+.38*bloom+.32*u+.12*Math.sin(Math.PI*pulse));
 glow(x,y,size*1.51,k.color,.57);
 haloDial(x,y,size*1.02,p*.79,k);
 ctx.save();ctx.globalAlpha*=bloom;
 auraFlight(x,y,size*.96,kit,k,p,d);
 glyph(sig,x,y,size*.89,k,d,p,d*(1-u)*-.38);
 ctx.restore();
 if(p>.46){
  const f=(p-.46)/.54;
  for(const j of shards){
   const dist=size*(1+f*(.35+j.ray*.53));
   starShape(x+dist*j.x,y+dist*j.y*.91,size*j.size*(1-f)*.9,p*5,k.light);
  }
 }
 ctx.restore();
}
function paintCast(o,p){
 if(o.cover)return coverSpell(o,p);
 const {a,b,k,kit,i,ult,sig,demo,zone,bounds}=o,dir=zone?1:i?-1:1;
 if(zone&&!demo)return lanePulse(o,p);
 const room=o.ceiling-o.lower;
 const r=Math.min(a.r*(ult?.315:.163),Math.abs(b.x-a.x)*(o.album?.37:.235),demo?Infinity:Math.max(room*.405,a.r*.112));
 const charge=ult?.205:.09,impact=ult?.664:.595;
 const slide=clamp((p-charge)/(impact-charge),0,1),u=slide*slide*(3-2*slide);
 const mid=demo?a.y-a.r*(zone?.27:.2):(o.lower+o.ceiling)*.5;
 const at=v=>{
  const h=a.y+(b.y-a.y)*v,arc=demo?Math.sin(v*Math.PI):Math.min(1,Math.sin(v*Math.PI)*1.46);
  const curl=sig==='koi'||sig==='dragon'||sig==='serpent'?Math.sin(v*TAU)*.26:sig==='bird'||sig==='wings'||sig==='butterfly'||sig==='swallow'?.11*Math.sin(v*TAU*2):kit===5?.12*Math.sin(v*TAU*3):0;
  return pathPoint(a.x+(b.x-a.x)*v,h+(mid-h)*arc+curl*arc*r+(i&&!zone?1:-1)*arc*r*.14);
 };
 if(p<charge+.24){
  const s=Math.min(1,p/charge);ctx.save();ctx.globalAlpha=Math.min(1,(charge+.24-p)/.24);
  if(ult){
   haloDial(a.x,a.y,a.r*(.62-.19*s),p,k);
   if(p<charge)chargeSigil(a.x,a.y,r,s,kit,k,dir);
  }
  const x=a.x+dir*.15*a.r;glow(x,a.y,r*(1.45-s*.36),k.color,.83);starShape(x,a.y,r*(.19+s*.61),.22+p*3,'#fff5cc');
  ctx.restore();
 }
 if(p>=charge&&p<impact+.07){
  ctx.save();ctx.globalAlpha=Math.min(1,(impact+.07-p)/.07);
  at(u);const x=pointBuffer[0],y=pointBuffer[1];stream(at,u,r,p,k,kit,ult);glow(x,y,r*1.32,k.color,ult?.76:1);
  if(ult){
   auraFlight(x,y,r,kit,k,p,dir);
   glyph(sig,x,y,r,k,dir,p,Math.sin(p*7)*.09);
  }
  else{starShape(x,y,r*.83,p*4,k.light);starShape(x,y,r*.59,-p*3,'#fff');ring(x,y,r*.68,k.light,1.5,.65,p*9,4.5)}
  ctx.restore();
 }
 if(p>impact){
  if(!o.hit){o.hit=true;if(o.target?.isConnected)move(o.target,[{transform:'none'},{transform:`translateX(${dir*3}%) scale(.966)`},{transform:'none'}],ult?305:190)}
  novaHit(b.x,b.y,r*(ult?1.94:2.16),(p-impact)/(1-impact),k,ult?sig:null,dir);
 }
}
function renderFX(t){
 if(laneHits.length)flushLaneHits();
 clearPaint();ctx.lineCap='round';
 let active=0;
 for(const shot of shots){
  if(t-shot.t>=shot.life)continue;
  // Measure both new portraits together on their first visible frame, after
  // processing taps. Changing a pick twice before paint discards the old spark.
  if(shot.origin){
   if(!shot.origin.isConnected)continue;
   shot.a=xy(shot.origin);shot.origin=null;
  }
  shots[active++]=shot;
 }
 shots.length=active;
 for(const o of shots){
  const p=clamp((t-o.t)/o.life,0,1),{a,b,k}=o;ctx.save();
  if(o.type!=='reward')markPaint(o);
  if(o.type==='reward')drawReward(o,p,k);
  else if(o.type==='echo')drawEcho(o,p);
  else if(o.type==='arrival')novaHit(a.x,a.y,a.r*.54,p,k,null,1,true);
  else{
   ctx.beginPath();
   if(o.zone)ctx.rect(...o.zone);
   else if(o.demo)ctx.rect(0,0,innerWidth,o.bounds);
   else{
    // Restrict impact flashes to the avatars, with a narrow path below the clock.
    const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x),radius=Math.min(a.r,b.r)*.54;
    ctx.rect(left-radius,0,2*radius,o.bounds);ctx.rect(right-radius,0,2*radius,o.bounds);
    ctx.rect(left,Math.min(o.lower+1,o.bounds-7),right-left,Math.max(0,o.ceiling-o.lower-2));
   }
   ctx.clip();
   if(!o.mini||!skillEffects.miniPaint(ctx,o.mini,o.zone,o.demo,p,t*.001))paintCast(o,p);
  }
  ctx.restore();
 }
 if(shots.length)fxFrame=requestAnimationFrame(renderFX);else{fxFrame=0;fxCanvas.style.display='none'}
}
// The album is a top-layer dialog, so its preview needs a separate drawing surface.
act.showSpell=id=>{
 const h=starterById.get(id),card=$('.fullPrint');if(!h||!card||card.querySelector('canvas,.artIncantation'))return;
 const k=spellOf(h),label=document.createElement('span');label.className='artIncantation';label.textContent=skillTitle(h,4);card.append(label);
 specialAudio(h.kit);setTimeout(()=>label.remove(),1540);if(lowFX())return;
 const canvas=document.createElement('canvas'),local=canvas.getContext('2d');card.append(canvas);
 const w=card.clientWidth,b=card.clientHeight,s=Math.min(1.65,devicePixelRatio||1);canvas.width=Math.ceil(w*s);canvas.height=Math.ceil(b*s);local.scale(s,s);
 const r=Math.min(w*.58,b*.37),a={r,x:w*.23,y:b*.54},target={r,x:w*.71,y:b*.43};
 const o={a,b:target,k,kit:h.kit,i:0,ult:true,demo:true,album:true,zone:[0,0,w,b],bounds:b,sig:signature(h,h.kit)};
 const start=performance.now();function frame(t){
  if(!canvas.isConnected||t-start>=1620){canvas.remove();return}
  const original=ctx;ctx=local;
  try{ctx.clearRect(0,0,w,b);ctx.save();paintCast(o,clamp((t-start)/1620,0,1));ctx.restore()}finally{ctx=original}
  requestAnimationFrame(frame);
 }requestAnimationFrame(frame);
};

// Two near-simultaneous ultimates meet below the clock. No change to scoring or response deadlines.
function checkResonance(o){
 if(lowFX())return;
 const other=shots.find(s=>s!==o&&s.type==='spell'&&s.ult&&!s.zone&&!s.echo&&s.i!==o.i&&o.t-s.t<355);
 if(!other)return;
 const x=(o.a.x+o.b.x)/2,y=o.demo?(o.a.y+o.b.y)/2-o.a.r*.2:(o.ceiling+o.lower)/2;
 const r=Math.min(o.a.r*.48,o.demo?Infinity:(o.ceiling-o.lower)*.435);
 if(r<8)return;
 o.echo=other.echo=true;
 const begin=o.t+.37*o.life;
 shots.push({type:'echo',x,y,life:o.life*.42,t:begin,zone:[x-r*1.8,y-r*1.2,r*3.6,r*2.4],r,l:o.i?other.k:o.k,rhs:o.i?o.k:other.k});
}
function drawEcho(o,p){
 if(!p)return;
 const {x,y,r,l,rhs}=o;
 ctx.translate(x,y);
 const s=Math.sin(Math.PI*p);
 ctx.globalAlpha=s;
 for(const d of [-1,1]){
  const k=d===-1?l:rhs;
  ctx.save();ctx.scale(d,1);ctx.rotate(p*3);
  ring(0,0,r*(.43+s*.41),k.light,2,.94,0,2.45);
  ring(0,0,r*(.52+s*.44),k.color,1.6,.87,.6,2.37);
  ctx.restore();
 }
 ctx.scale(1.6,.81);
 glow(0,0,r*.87,'#ffc65b',s*.75);
 starShape(0,0,r*s,p*1.5,'#ffe694');
 starShape(0,0,r*s*.67,0,'#fffffb');
}
