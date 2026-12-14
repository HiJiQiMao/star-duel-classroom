// The duel uses a 2D skeleton in stage coordinates. One unit is 1/206 of a
// standing fighter. Poses specify both wrists & ankles relative to the pelvis.
const actors=(()=>{
 const roster=[
  // hair, shadow, fringe, mantle, lining, skin, headpiece, costume
  ['161c35','070b1d','spike','bb3028','ff7134',1,'fox','scout'],
  ['182b4a','071728','helm','195072','4edfe4',1,'dive','heavy'],
  ['30223e','190d2a','braid','175b40','a6ce41',3,'leaf','robe'],
  ['f8ecff','9787c5','bob','6950bd','ff9efb',0,'crystal','wing'],
  ['40313c','211927','bare','b15020','ffbd31',2,'beard','heavy'],
  ['efefff','939baa','top','f5ecdf','d0aa56',0,'moon','robe'],
  ['832841','360d29','spike','af1c3a','ff7355',0,'feather','wing'],
  ['5c3026','2f1921','bun','739339','e7da6c',1,'goggle','scout'],
  ['c4fcff','5984d4','spike','497ec5','bdfcff',1,'ice','heavy'],
  ['342153','140b2b','silk','432268','fc9e48',0,'hat','robe'],
  ['312639','110e21','spike','b62425','ffb742',1,'lion','scout'],
  ['191e3a','090e20','bun','0f7168','80ffe5',0,'flower','robe'],
  ['e8f9ff','92bedd','helm','dee7fe','446dcc',0,'porcelain','heavy'],
  ['842a9b','411351','bun','ffb229','e668ff',3,'earphones','scout'],
  ['d3d8e5','525476','spike','204175','e29242',2,'beard','heavy'],
  ['faf1ff','aaa7c2','bob','a61745','fe587c',0,'racer','scout'],
  ['21172a','090916','top','fff1c7','d8831c',1,'fold','wing'],
  ['34edee','12507e','spike','155772','6cfff2',2,'dragon','heavy'],
  ['f3a9b0','ac537b','silk','b9365d','ffb6b1',0,'bloom','robe'],
  ['311b2d','150d1d','bare','2b2130','e3a042',3,'clock','heavy'],
  ['262038','090f22','top','ab191f','ff993a',1,'crest','robe'],
  ['effdff','88badc','silk','d2efff','2ca6d9',0,'moon','robe'],
  ['332840','11091d','top','574549','ffa234',2,'crest','heavy'],
  ['664092','271543','silk','53207f','fdb2ff',0,'butterfly','wing'],
  ['1d3039','0b1925','top','197455','c4ffc9',0,'leaf','wing'],
  ['23305b','0b1029','top','2048ac','e6cb7d',1,'crest','heavy'],
  ['f4efff','aea6ca','top','282035','ec2647',1,'mask','scout'],
  ['4a2536','25152e','bun','f07423','ffdc6d',0,'flower','robe'],
  ['0e3948','061827','top','1b6384','5df4ff',1,'dragon','robe'],
  ['ffccda','c86590','silk','dd5086','ffeac2',0,'bloom','robe']
 ];
 const skin=[['#ffe9d8','#e89a95'],['#ffd3a5','#cd7260'],['#c27b51','#743e36'],['#a75c43','#5b2932']];
 const ink='#100e24',boot='#211e3b',pants='#363751',gold='#ffd181',white='#fff5d7',deep='#12132b';
 const paths=new Map();
 function brush(c){
  function paint(d,f,s=ink,w=2){
   let p=paths.get(d);if(!p){p=new Path2D(d);paths.set(d,p)}
   if(f){c.fillStyle=f;c.fill(p)}
   if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke(p)}
  }
  function dot(x,y,r,f,s=null,w=1.6,ry=r){
   c.beginPath();c.ellipse(x,y,r,ry,0,0,Math.PI*2);
   if(f){c.fillStyle=f;c.fill()}
   if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}
  }
  function at(x,y,r,fn,sx=1,sy=sx){
   c.save();c.translate(x,y);if(r)c.rotate(r);c.scale(sx,sy);fn();c.restore();
  }
  return {paint,dot,at};
 }
 function design(h){
  const id=h.img?[0,1,3,2,6,25][h.kit]:Number(h.id.slice(-2)),k=spellOf(h);
  const [a,b,style,j,t,s,gear,type]=roster[id]||roster[0];
  const [tone,shade]=skin[s];
  return {id,k,style,gear,type,hair:'#'+a,low:'#'+b,coat:h.img?k.color:'#'+j,trim:'#'+t,tone,shade,
   heavy:type==='heavy',robe:type==='robe',wing:type==='wing',female:[2,3,6,7,9,11,13,15,18,21,23,24,27,29].includes(id)};
 }
 // Front of the face looks towards positive X. Light and shadow are painted
 // separately to keep the eyes readable even on the 720p classroom board.
 function head(ctx,d,t,energy,blink,hurt){
  const {paint:p,dot:o,at}=brush(ctx),{hair:H,low:L,k,trim:B,gear:G,style:F,shade:S,tone:T,coat:J,female:f,id}=d;
  const rim=k.light;
  if(G==='dive'){
   o(1,-3,35,'#244a69',ink,3);o(1,-3,32,'#0e2243',gold,2);
   o(5,-4,28,'#07315b','#4a9bb6',2);
   p('M-16 2Q0-28 26-14Q15-22 8-21Q-9-18-16 2','#4a88bb',null);
   p('M-6 2C-6-19 23-22 24 1Q17-3 15 2Q11-3 7 2Q2-3-6 2','#31ffec','#cfffff',2);
   p('M0 2Q-3 9 0 16M8 2Q14 12 7 18M17 3Q15 6 19 13',null,rim,2);
   o(-25,0,10,deep,gold);o(-25,0,5,rim);o(19,-18,3,'white');
   return;
  }
  const metallic=G==='ice'||G==='dragon'||G==='porcelain';
  const mask=G==='mask',face=metallic?(G==='porcelain'?'#e6f6ff':L):T;
  if(F==='bun'){
   for(let i=0;i<2;i++)at(i?5:-21,i?-27:-22,i?.2:-.2,()=>{
    o(0,0,17,H,ink,2.5);p('M-15-3Q-9-17 6-15Q-8-10-10 4Q-6-2-2-3Q-10 7-3 15Q-14 12-15-3',L,null);
    p('M-11 10Q-3 4 9 9',null,gold,3);
   });
  }
  p('M-24-11C-16-29 5-35 22-19Q26-15 27-4L26 2L30 9L27 11L26 20L15 29Q10 31-5 22L-23 8Z',face,ink,2.4);
  p('M-21-11L20-20L26-8L20-10L20-4L13-6L7 5L5-4L-5-1L-6 12L8 27L-14 16Z',metallic?'#273854':S,null);
  p('M27 12L25 16M24 22L15 28',null,white,1.5);
  function eye(){
   p('M-8 1Q2 2 9-4Q8 8 0 8L-5 6Z','#fff7ef',null);
   if(!blink){
    o(3,3,4.35,ink,null,1,5.2);
    o(3,4,2.8,energy?rim:B);o(4,3,1.65,deep);o(1.8,1,1.35,'#fff');
    p('M-10-2L-7 0Q2 2 10-5L9-1L7 1Q0 4-7 2Z',ink,null);
    p('M-4 7Q0 9 4 7',null,ink,1);
   }else{
    p('M-10-3L10-6L10 10L-9 10Z',face,null);p('M-6 4Q3 7 8 2',null,ink,2);
   }
   p('M-10-8Q-4-8 7-3L9-4Q2-9-9-11Z',ink,null);
  }
  at(6,3,hurt?.12:energy?-.08:0,eye,f?1:.93,f?1:.88);
  at(23,2,.09,eye,-.46,.78);
  p('M18 9L16 12L20 13',null,metallic?rim:S,1.2);
  if(energy&&!hurt)p('M11 17L22 17Q15 25 11 17','#752c43',ink,1);
  else p(hurt?'M11 20L16 18L20 19':'M12 19L20 17',null,ink,1.4);
  if(f&&!metallic)p('M-5 12L-1 10M-2 13L2 11',null,'#e27181',.9);
  if(id===0||metallic)p('M-9 10L3 11L-3 13L0 14L-6 16Z',metallic?rim:'#cb3932',null);
  if(G==='beard'||G==='clock'){
   p('M-15 7L0 16L16 14L28 15L25 30L19 29L14 36L-4 29L-17 17Z',H,ink);
   p('M-9 16L7 26L5 20L20 22L15 32L1 27Z',L,null);p('M9 20L22 19',null,white,1.6);
  }
  if(mask||metallic&&G!=='porcelain'){
   p('M-15 5L17 11L28 10L26 22L13 31L-9 26Z',G==='ice'?'#5288cd':boot);
   p('M-6 11L16 17L26 13M7 20L18 25L24 20',null,rim,1.5);
  }
  if(F!=='bare'){
   p('M-26 23Q-24 12-32 3C-42-22-20-40 5-37Q30-34 33-11L22-16L20-7L13-19L8-7L-5-9L-13 18L-20 12Z',L);
   if(F==='spike'||F==='top'){
    p('M-12 11L-12-3L-22 5L-19-6L-36 2L-31-9L-45-8Q-35-14-31-23L-40-30Q-23-25-18-30L-22-41L-6-34L-2-46L10-35L24-38L23-31Q33-27 36-13L26-17L32-4L19-12L13-22L4-8L6-18Q-2-7-12 11Z',H,ink,2);
    p('M-43-8L-20-17L-26-12L-10-18L-15-13L3-20L-10 2L-14-6L-34 1L-29-9Z',L,null);
    p('M-37-28L-20-23L-12-25L-18-31L-2-27L2-32L18-27M-31-19L-16-19L-9-23',null,id===0?'#f57436':rim,1.7);
    p('M8-32Q24-36 32-18L19-26L23-21Z',B,null);
   }else if(F!=='helm'){
    p('M-19 16L-22 24Q-38 20-36 10L-41 12Q-33 4-34-14C-33-35-4-44 14-35Q33-28 34-12L40 4Q33 0 29-7L26-1L19-17L18-8L11-17Q8-7-8 0L-3-11Q-10 6-12 18L-16 11L-16 21Z',H,ink,2.1);
    p('M-38 12C-29 8-33-25-11-32Q-26-18-22-1L-12-16L-17 10L-23 21Z',L,null);
    p('M-28-14Q-12-24-3-22L-6-18L8-21L6-18L12-20L8-16L-13-13L-13-16L-28-10Z','#ffffff75',null);
    p('M-33 15Q-25 10-26-2M-18-2L-21 12M23-28L31-16M3-17L-6-4',null,rim,1.1);
   }
  }else{
   p('M-23 8C-40-29 0-42 19-21L27-6L14-17L-2-10L-8 10Z',S);
   p('M-18-15Q-8-27 5-25',null,rim,2);
  }
  if(G==='porcelain')p('M-31-2L-16-29L1-35L24-28L33-13L20-17L12-7L-6-11L-17 18Z',H,'#202654',2.9);
  if(F==='top')at(-20,-28,-.4,()=>{
   o(0,0,11,H,ink);p('M-10 8Q-2-12 13-6L8 0L-5 8Z',gold,ink,1.1);o(4,-2,3,rim,ink,1);
  });
  if(G==='ice'||G==='dragon'||G==='leaf'||G==='crest'||G==='moon'){
   p('M-17-22L-33-49L-20-41L-21-46L-9-26L-2-38L1-23L-7-16Z',metallic?B:gold,ink,1.8);
   p('M-27-43L-14-25L-8-19',null,white,2);
   o(-10,-22,4,k.color,white);
   if(G==='dragon')p('M-11-11L-37-5L-52 5L-38 4L-42 13L-16 5Z',B,ink,1.4);
  }
  if(G==='goggle'||G==='clock'){
   at(0,G==='clock'?7:-19,-.14,()=>{
    p('M-29-1L34-4',null,ink,5);
    for(let j=0;j<2;j++){o(5+j*19,0,9,'#28365a',gold,2.4);p(j?'M21 1L24-4':'M1 2L5-5',null,rim,2)}
   });
  }
  if(G==='lion'){
   p('M-35 1L-38-23L-18-36L-8-46L5-38L32-42L39-21L30-14L2-18L-14-8L-24 2Z','#cb221f',white,3.3);
   for(const x of [-10,21]){o(x,-29,12,ink,white,4);o(x+3,-29,7,'#bf191c',gold,2);o(x+4,-32,3,'white')}
   p('M-16-13L4-20L27-18',null,gold,3);
  }
  if(G==='hat')at(-2,-16,-.02,()=>{
   p('M-22 3Q-18-30-36-43Q-1-36 20-3Q59 4 63 19Q6 5-64 15Q-57-1-22 3Z','#2f1c53',gold,2.2);
   p('M-23-5L16-11L21-1L-22 6Z','#6f388d',ink,1.2);o(0,-4,5,rim,gold);
   p('M39 14L39 35',null,gold,1.2);o(39,37,3,rim);
  });
  if(G==='earphones'||G==='racer'||G==='porcelain'){o(-19,1,12,boot,B,2.6);o(-19,1,7,k.color,white);p('M-22 4L-16-2',null,white,2)}
  if(G==='bloom'||G==='flower'||G==='butterfly'||G==='crystal'||G==='fold'||G==='feather'){
   at(-21,-5,.2,()=>{
    if(G==='bloom'||G==='flower'){
     for(let j=0;j<6;j++)at(0,0,j*1.047,()=>o(0,7,5,B,gold,1,7));
    }else p('M0 4L-23-21L-9-18L-2-10L2-18L1 1L-11 13L-17 6Z',G==='fold'?white:k.color,rim,1.8);
    o(0,1,4,rim,white);p('M-2 4L-2 21',null,gold,1.3);o(-2,22,2.5,rim);
   });
  }
  if(!blink&&energy){ctx.save();ctx.globalAlpha*=.72;p('M6 6L-17 8L-44 5L-15 4Z',rim,null);o(7,5,2.5,'white');ctx.restore()}
 }
 // Two-link IK lets a leading foot stay planted during a crouch, then release
 // for a leap. Segment lengths cap reach and keep joints on the correct side.
 function joint(ax,ay,bx,by,u,v,bend){
  // A fully folded limb has no target direction. Use a stable horizontal axis.
  const x=bx===ax&&by===ay?1:bx-ax,y=by-ay,d=Math.hypot(x,y);
  const span=Math.min(u+v-.1,Math.max(Math.abs(u-v)+.1,d));
  const a=(u*u-v*v+span*span)/(2*span),h=Math.sqrt(Math.max(0,u*u-a*a))*bend;
  return [ax+(a*x-h*y)/d,ay+(a*y+h*x)/d,ax+span*x/d,ay+span*y/d];
 }
 function render(c,d,z){
  c.save();
  c.lineCap='round';c.lineJoin='round';
  const {paint:p,dot:o,at}=brush(c),{coat:J,trim:B,hair:H,low:L,style:F,k,id,heavy,robe,wing}=d;
  const hi=k.light,accent=k.color;
  const [hip,angle,frontX,frontY,backX,backY,fistX,fistY,nearX,nearY,faceTilt]=z.pose;
  const tilt=angle*.0174533,t=z.time,wind=z.wind,breathe=z.breath;
  const cos=Math.cos(tilt),sin=Math.sin(tilt),point=(x,y)=>[x*cos-y*sin,hip+x*sin+y*cos];
  const headPos=point(1,-81-breathe),neck=point(0,-54-breathe);
  const headTilt=tilt*.46+faceTilt*.01745;
  function link(x,y,bx,by,len,draw,sx=1){
   c.save();c.translate(x,y);c.rotate(Math.atan2(y-by,x-bx)+Math.PI/2);
   c.scale(sx,Math.hypot(bx-x,by-y)/len);draw();c.restore();
  }
  // Trailing locks, scarf and overlapping panels are separate bones.
  const wave=Math.sin(t*4.9+id)*.058;
  if(F==='top'||F==='silk'||F==='braid'||F==='bun'){
   at(headPos[0]-18,headPos[1]-17,headTilt*.6+wave*1.7+wind*.78,()=>{
    p('M-1-5Q-31-19-43 11T-79 41L-68 39Q-72 55-90 59Q-43 65-28 28Q-31 47-45 61Q-8 52-7 22L0 23Z',L);
    p('M-4-4Q-27-12-40 13Q-55 35-65 37Q-48 35-36 17Q-43 38-58 45Q-37 41-22 10L-17 17L-15 6Z',H,null);
    p('M-15-4Q-37-1-40 16M-31 27Q-41 51-70 53',null,hi,1.3);
    if(F==='braid')for(let j=1;j<5;j++)o(-20-j*9,-8+j*12,6,H,gold,1.4);
   },F==='bun'?.56:1);
  }
  if(wing)at(neck[0]-11,neck[1]+5,.13+wave*1.6-wind*.37,()=>{
   for(let j=0;j<4;j++)at(0,0,-.36+j*.36,()=>{
    p('M-1 0L-51-2L-89-15L-40-22L-17-15Z',j%2?J:accent,hi,1.5);
    p('M-5-3L-84-15L-38-19Z','#ffffff99',null);
   },1-j*.084);
   p('M-12 2L-34-13L-29 2L-72 30L-20 20Z',J,hi);
  });
  if(id===0||id===10||id===26||id===20||id===17||id===15||heavy||d.gear==='hat'){
   at(neck[0],neck[1]+2,wave*1.6+wind*.32,()=>{
    p('M0-4Q-30-26-63-9Q-97 7-126-22L-111 3L-120 9Q-89 24-54 8Q-29-2-5 11Z',J,ink,2);
    p('M-4 0Q-27-24-64-5Q-99 11-121-16Q-109 10-82 8L-89 5Q-51 3-43-7Q-35-10-4 7Z',B,null);
    p('M-9 4Q-47-6-65 9Q-85 18-103 11',null,hi,1.4);
    p('M-39 2Q-56 35-96 30L-79 26L-92 19Q-64 24-53 3Z',J,ink,1.8);
   },.8+wind*.3,1);
  }
  if(robe||heavy)at(-6,hip-17,.25+wave+wind*.71,()=>{
   p('M5-3Q-14 50-102 76L-69 71L-78 82Q-12 77 17 24Z',J,ink,2.5);
   p('M-88 75Q-26 60-4 15Q-18 61-88 75',B,null);
   p('M-75 80Q-27 72-14 53',null,gold,2);
  });
  function leg(front,x,y){
   const hx=front?11:-12,hy=hip+1;
   const [kx,ky,ankX,ankY]=joint(hx,hy,x,y,47,48,-1);
   const bulk=heavy?1.18:1;
   link(hx,hy,kx,ky,47,()=>{
    p('M-14-5Q-3-15 14-7L15 5L19 14L14 30L16 39L10 52L-10 50L-16 30L-14 24L-18 11Z',boot,ink,2.2);
    p('M5-3L13 0L16 11L9 27L2 31L11 33L5 42L-4 40L-12 24L-4 28Z',pants,null);
    p('M-15 14L12 20L-9 21Z',front?B:J,null);
    if(heavy||robe)p('M-12 12L11 16L10 21L-14 17Z',J,gold,1.3);
   },bulk);
   link(kx,ky,ankX,ankY,48,()=>{
    p('M-11-3L9-3L12 8L8 37L10 48L-9 50L-11 35L-14 17Z',deep);
    p('M-9 10L10 7L6 21L8 32L3 39L-3 27Z',front?J:pants,null);
    p('M-12 9L9 6M-9 33L8 31M-9 37L8 35',null,B,1.8);
    p('M-10 11L3 6L12 9L9-5L3-10L-13-4Z',front?J:boot,ink,2);
    p('M-7-4L5-7L8-2',null,hi,1.6);
   },bulk);
   at(ankX,ankY,Math.max(-1.08,Math.min(.71,(-10-ankY)*.012))*(front?-1:1),()=>{
    p('M-10-5L6-8L10-2L22 3L25 9Q8 13-10 10L-12 4Z',boot,ink,2.6);
    p('M-10 7Q9 10 23 6L24 9Q15 11-10 10Z',front?B:J,null);
    p('M4-4L18 2L9 2L7 5L0 0Z',J,null);p('M14 3L19 4',null,white,1.5);
   },front?1:-.94,1);
  }
  function arm(front,x,y){
   const [sx,sy]=point(front?14:-15,-49-breathe);
   const [ex,ey,wx,wy]=joint(sx,sy,x,y,33,32,1);
   const mass=heavy?1.35:1;
   link(sx,sy,ex,ey,33,()=>{
    p('M-12 0L-10-9L1-13L12-9L16 3L12 12L16 21L10 36L-11 36L-17 20L-13 12Z',front?boot:J);
    p('M-14 3L-3-9L10-6L5 1L11 6L-4 22L-9 11L-16 14Z',front?J:B,null);
    p('M-13 7L-7 13L7 3M-9 29L10 24',null,front?B:hi,1.9);
    if(heavy)p('M-21 5L-16-12L0-18L15-9L19 10L-1 3L-22 13Z',J,gold,2);
    if(robe)p('M-6-6L-16 9L-21 37L3 43L14 34L10 22Z',J,gold,1.2);
   },mass);
   link(ex,ey,wx,wy,32,()=>{
    p('M-12-1L7-5L13 4L9 23L12 31L-11 34L-10 24L-15 13Z',boot);
    p('M-12 3L4 0L7 13L4 28L-6 28L-9 12Z',J,null);
    p('M-6 4L7 6L-3 20L1 11L-8 10Z',B,null);
    p('M-10 24L9 22L10 29L-11 31Z',B,ink,1.2);
    p('M-8 25L7 24',null,white,1.7);
   },mass);
   at(wx,wy,Math.atan2(wy-ey,wx-ex),()=>{
    const raised=front&&z.open;
    if(raised){
     p('M-3-7L5-8L13-15L16-13L10-6L22-9L24-6L15-2L25-1L25 2L14 4L21 8L19 11L8 9L1 13L-4 11Z',d.tone);
     p('M-5-8L4-9L10 4L4 10L-4 11Z',boot,ink,1.4);
    }else{
     p('M-6-9L6-12L13-9L15 3L8 12L0 10L-7 6Z',front?deep:boot,ink,2.3);
     p('M2-9L8-9L11-2L9 3L5 1L-3 5L-3-2Z',front?J:B,null);
     p('M9-6L12 1M0 7L7 8L10 5',null,hi,1.6);
    }
   },mass);
   return [wx,wy];
  }
  leg(true,frontX,frontY);const hand=arm(true,fistX,fistY);
  leg(false,backX,backY);
  at(0,hip,tilt,()=>{
   const mantle=heavy?1.14:d.female?.92:1;
   at(0,0,0,()=>{
    p('M-24-60L-5-66L18-59L25-35L17-12L27 5L9 14L-6 4L-27 12L-21-22Z',J,ink,2.6);
    p('M-24-53L-7-39L-16-29L2-17L-11-17L2 7L-26 11L-20-19L-29-33Z',deep,null);
    p('M-2-58L19-56L14-49L20-42L14-24L5-18Z',boot,null);
    p('M-3-60L7-26L14-14M-1-55L18-35L14-50M-17-18L-2-14',null,B,2);
    p('M-17-59L-3-57L1-43L-12-48L-8-43L-21-48Z',B,null);
    p('M-23-15L18-19L22-9L-24-5Z',boot,ink,1.5);
    p('M-22-14L17-18',null,B,1.5);
    p('M4-16L12-21L20-14L12-6Z',gold,ink,1.5);o(12,-14,3,accent,white,.9);
    if(robe||heavy){
     p('M-19-13L-5-10L-2 8L-19 32L-37 27Z',J,gold,1.8);
     p('M-17 2L-10 9L-21 20L-27 16Z',B,null);
     p('M-28-53L-14-67L-6-58L-9-34L-19-24L-27-27L-23-39L-31-36Z',boot,gold,1.5);
    }
   },mantle,1);
   p('M-17-70L11-69L15-53L-8-48L-17-54Z',d.shade);
  });
  const nearHand=arm(false,nearX,nearY);
  at(headPos[0],headPos[1],headTilt,()=>head(c,d,t,z.charge,z.blink,z.hurt));
  at(neck[0],neck[1],tilt*.8,()=>{
   p('M-27-24Q-15-7 2-8L19-14L15 5L7 10L-10 4L-15 9L-23-4Z',J,ink,2.2);
   p('M-24-18Q-12-5 4-6L-6-1L8 6L-13-2L-18-4Z',B,null);
   p('M-26-23L-15-14M11 1L15-8',null,hi,2);
   o(-14,0,4,gold,ink,1);o(-14,0,2,accent);
  });
  c.restore();
  return {hand,nearHand,head:headPos};
 }
 return {render,design,joint};
})();
