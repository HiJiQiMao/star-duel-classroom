// The duel uses a 2D skeleton in stage coordinates. One unit is 1/206 of a
// standing fighter. Poses specify both wrists & ankles relative to the pelvis.
const actors=(()=>{
 const roster=[
  // hair, shadow, fringe, mantle, lining, skin, headpiece, costume
  ['161c35','070b1d','spike','bb3028','ff7134',1,'fox','scout'],
  ['182b4a','071728','helm','195072','4edfe4',1,'dive','heavy'],
  ['30223e','190d2a','braid','175b40','a6ce41',3,'leaf','robe'],
  ['f8ecff','9787c5','bob','6950bd','ff9efb',0,'crystal','wing'],
  ['40313c','211927','bare','b86319','ffc332',2,'beard','heavy'],
  ['efefff','939baa','top','f5ecdf','d0aa56',0,'moon','robe'],
  ['832841','360d29','spike','af1c3a','ff7355',0,'feather','wing'],
  ['5c3026','2f1921','bun','739339','e7da6c',1,'goggle','scout'],
  ['c4fcff','5984d4','spike','497ec5','bdfcff',1,'ice','heavy'],
  ['342153','140b2b','silk','432268','fc9e48',0,'hat','robe'],
  ['312639','110e21','spike','b62425','ffb742',1,'lion','scout'],
  ['191e3a','090e20','bun','0f7168','80ffe5',0,'flower','robe'],
  ['e8f9ff','92bedd','helm','dee7fe','446dcc',0,'porcelain','heavy'],
  ['842a9b','411351','bun','ffb229','e668ff',3,'earphones','scout'],
  ['d3d8e5','525476','knot','204175','e29242',2,'beard','heavy'],
  ['faf1ff','aaa7c2','bob','a61745','fe587c',0,'racer','scout'],
  ['21172a','090916','knot','fff1c7','d8831c',1,'fold','wing'],
  ['34edee','12507e','spike','155772','6cfff2',2,'dragon','heavy'],
  ['f3a9b0','ac537b','silk','da677b','ffd6bf',0,'bloom','robe'],
  ['311b2d','150d1d','bare','2b2130','e3a042',3,'clock','robe'],
  ['262038','090f22','top','ab191f','ff993a',1,'crest','robe'],
  ['effdff','88badc','silk','d2efff','2ca6d9',0,'moon','robe'],
  ['332840','11091d','top','574549','ffa234',2,'crest','heavy'],
  ['664092','271543','silk','53207f','fdb2ff',0,'butterfly','wing'],
  ['1d3039','0b1925','knot','197455','d8f7c6',1,'leaf','wing'],
  ['23305b','0b1029','top','2048ac','e6cb7d',1,'crest','heavy'],
  ['f4efff','aea6ca','top','282035','ec2647',1,'mask','scout'],
  ['4a2536','25152e','bun','f07423','ffdc6d',0,'flower','robe'],
  ['0e3948','061827','silk','1b6384','5df4ff',1,'tide','robe'],
  ['ffccda','c86590','silk','dd5086','ffeac2',0,'bloom','robe']
 ];
 const skin=[['#ffe9d8','#e89a95'],['#ffd3a5','#cd7260'],['#c27b51','#743e36'],['#a75c43','#5b2932']];
 const ink='#100e24',boot='#211e3b',pants='#363751',gold='#ffd181',white='#fff5d7',deep='#12132b';
 // Each silhouette has its own shoulder width and sleeve cut. These are
 // resolved on selection so a frame only needs to pose the finished design.
 const shoulders=[1,1.32,.9,.84,1.45,.94,.91,.88,1.34,.89,1,.84,1.1,.94,1.21,.9,.95,1.35,.86,1.03,1,.85,1.39,.87,.96,1.14,.98,.88,1,.85];
 const paths=new Map(),brushes=new WeakMap();
 function brush(c){
  const existing=brushes.get(c);if(existing)return existing;
  // The same local gradient can be reused under different bone transforms.
  const finishes=new Map();
  function enamel(color){
   if(finishes.has(color))return finishes.get(color);
   const grad=c.createLinearGradient(-32,-41,19,36);
   const shade=brightness=>'rgb('+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(color.slice(i,i+2),16)*brightness))).join(',')+')';
   grad.addColorStop(0,shade(1.25));grad.addColorStop(.32,color);grad.addColorStop(.45,shade(1.13));
   grad.addColorStop(.48,shade(.85));grad.addColorStop(.78,shade(.7));grad.addColorStop(1,shade(.52));
   finishes.set(color,grad);return grad;
  }
  function paint(d,f,s=ink,w=2){
   let p=paths.get(d);if(!p){p=new Path2D(d);paths.set(d,p)}
   if(f){c.fillStyle=s&&w>=1.5&&typeof f==='string'&&f.length===7&&f[0]==='#'&&f!==ink&&f!==white?enamel(f):f;c.fill(p)}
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
  function line(x,y,x2,y2,color,width){
   c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  const kit={paint,dot,at,line};brushes.set(c,kit);return kit;
 }
 function design(h){
  const id=h.img?[0,1,3,2,6,25][h.kit]:Number(h.id.slice(-2)),k=spellOf(h);
  const [a,b,style,j,t,s,gear,type]=roster[id]||roster[0];
  const [tone,shade]=skin[s];
  return {id,k,style,gear,type,hair:'#'+a,low:'#'+b,coat:h.img?k.color:'#'+j,trim:'#'+t,tone,shade,
   heavy:type==='heavy',robe:type==='robe',wing:type==='wing',female:[2,3,6,7,9,11,13,15,18,21,23,27,29].includes(id),
   mantle:shoulders[id]||1,drape:[2,3,5,9,11,16,18,19,20,21,23,24,25,27,28,29].includes(id),
   silk:[3,5,11,16,18,21,23,27,28,29].includes(id),plate:[1,4,8,12,17,22,25].includes(id),
   sleeveless:[3,4,7,11,14,21,23,26,27,29].includes(id),hairFlow:[5,14,16,20,21,23,24,25,26,28,29].includes(id)};
 }
 // The water spirit has a long articulated jaw, antlers and trailing fins.
 // Keep the jaw in head space, so even a dive cannot detach the whiskers.
 function dragon({paint:p,dot:o,at},time,charge,blink){
  const jade=charge?'#cffff3':'#53ecdf',dark='#0a3353',golden='#ffdfa3';
  p('M-2-22L-26-37L-31-52L-24-50L-18-39L-1-34L8-41L6-31L14-24Z',golden,ink,2);
  p('M-13 16Q-44 23-64 11L-53 7Q-74 3-82-19L-64-16L-75-32Q-53-18-42-22L-60-46L-24-30L-10-37L5-22Z','#147087',dark,2.5);
  p('M-9-14Q-44-9-68-26L-50-8L-74-14L-54-1L-62 0L-26 6M-41-28L-20-20',null,jade,2.6);
  p('M-28-20L-3-30L24-20L32-5L52-1L55 10L41 14L27 10L12 18L-10 24L-37 7L-23 2L-35-4Z','#16708b',ink,2.6);
  p('M-13-21L3-30L13-24L29-23L25-15L42-9L32-9L40 0L50 1L39 6L22 2L7 7L3 19L-9 15L-21 3L-1 3L-14-5L-1-8Z','#32c9c4',null);
  p('M-17-10L-45-34L-56-58L-44-49L-36-34L-18-28L-25-44L-16-40L-6-25L9-21L2-15Z',golden,ink,2);
  p('M-49-49L-39-33L-24-25L-29-28L-13-21',null,'#fff7cc',2.4);
  p('M-21 3L-49-4L-40 5L-52 14L-23 11L-34 26L-1 12L-7 7Z',jade,dark,2);
  p('M0-13L20-7L24-14L18-2L5-2Z',dark,ink,1.6);
  p('M-47-23L-25-15L-41-15L-28-8L-56-14M-41 0L-25 5L-35 7L-17 10M7-17L25-21L19-16L30-6M34-2L44 2L29 1L15 5',null,'#bafff3',1.1);
  p('M-7-5L-14 3L-8 9L1 7L-4 3L4-2M-26-16L-36-20L-32-8L-21-8Z','#094966',null);
  if(!blink){p('M5-10L19-7L21-10Q17 3 5-10','#efffff',jade,2);o(15,-7,1.8,dark)}
  p('M-5-12L-14-21L3-16L19-14L25-18L22-11L15-10Z',jade,null);
  p('M9 7L36 10L46 14L30 25L8 21Z','#112038',ink,1.4);
  p('M18 9L21 18L25 10L32 12L36 19L39 13L49 13L54 6L40 8Z',white,dark,1.2);
  at(10,15,charge?.24:Math.sin(time*3)*.04,()=>{
   p('M-9-6L12 3L35 2L29 10L13 11L4 21L5 14L-10 23L-3 9L-16 4Z','#86efea',dark,2);
   p('M13 3L18-4L21 3M26 2L29-3L31 3',white,dark,1);
  });
  p('M42 1L51 1L48 5L42 4Z',dark,null);
  p('M47 7C68 0 70 20 59 24M40 6C23-4 10 37-21 35Q-40 34-45 25',null,jade,1.8);
 }
 // Front of the face looks towards positive X. Light and shadow are painted
 // separately to keep the eyes readable even on the 720p classroom board.
 function head(ctx,d,t,energy,blink,hurt){
  const {paint:p,dot:o,at}=brush(ctx),{hair:H,low:L,k,trim:B,gear:G,style:F,shade:S,tone:T,coat:J,female:f,id}=d;
  const rim=k.light;
  if(id===17){dragon(brush(ctx),t,energy,blink);return}
  if(G==='dive'){
   o(1,-3,35,'#244a69',ink,3);o(1,-3,32,'#0e2243',gold,2);
   o(5,-4,28,'#07315b','#4a9bb6',2);
   p('M-16 2Q0-28 26-14Q15-22 8-21Q-9-18-16 2','#4a88bb',null);
   p('M-6 2C-6-19 23-22 24 1Q17-3 15 2Q11-3 7 2Q2-3-6 2','#31ffec','#cfffff',2);
   p('M0 2Q-3 9 0 16M8 2Q14 12 7 18M17 3Q15 6 19 13',null,rim,2);
   o(-25,0,10,deep,gold);o(-25,0,5,rim);o(19,-18,3,'white');
   return;
  }
  const metallic=G==='ice'||G==='porcelain';
  const mask=G==='mask',face=metallic?(G==='porcelain'?'#e6f6ff':'#95c8ed'):T;
  if(F==='bun'||F==='knot'){
   for(let i=0;i<(id===13||id===27?2:1);i++)at(i?7:-26,id===11?-2:i?-31:-26,i?.2:-.2,()=>{
    if(id===13)for(let j=0;j<8;j++)o(Math.sin(j*.785)*14,Math.cos(j*.785)*14,11,j%3?'#642797':'#a748c0',L,1.4);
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
   p(f?'M-9-6Q-4-11 8-5Q2-10-5-9Z':'M-10-8Q-4-8 7-3L9-4Q2-9-9-11Z',ink,null);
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
   if(id===14){
    p('M-17 1L-3 12L6 10L11 15L27 13L23 26Q16 45-19 50L-10 44Q-26 43-41 36Q-20 35-12 27Z',H,ink,2);
    p('M-16 10L-3 22L-4 17L7 24L16 23L4 34L11 32L-13 44L-4 34L-20 38L-9 30L-2 31Z','#8899ae',null);
    p('M-5 9Q3 17 15 14L26 17M-31 38Q-10 43 10 29M0 21L7 23L-4 28',null,'#e9f7ff',1.8);
    p('M8 19L18 20L23 17',null,ink,1.6);
   }
  }
  if(mask){
   p('M-15 5L17 11L28 10L26 22L13 31L-9 26Z',boot);
   p('M-6 11L16 17L26 13M7 20L18 25L24 20',null,rim,1.5);
  }
  if(F!=='bare'&&G!=='porcelain'){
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
  }else if(F==='bare'){
   p('M-22 9C-44-33 13-46 27-9L23-7Q18-15 9-12Q-7-16-11 9Z',T,ink,1.6);
   p('M-25-11Q-24-26-4-27L-14-21L-10-21Q-16-17-17-9L-20 5L-23 6Z',S,null);
   p('M-9-24Q2-30 15-21',null,'#ffe7be',2.4);
  }
  headGear(ctx,d,t,energy,blink);
 }
 function headGear(ctx,d,t,energy,blink){
  const {paint:p,dot:o,at}=brush(ctx),{hair:H,low:L,k,trim:B,gear:G,style:F,coat:J,id}=d;
  const rim=k.light,metallic=G==='ice'||G==='porcelain';
  if(G==='porcelain'){
   p('M-30 4L-29-18L-16-31L3-34L20-25L27-13L17-16L11-10L-2-11L-14 18Z',H,'#202654',2.2);
   p('M-23-21L-10-16L-7-27L0-23L6-31M-8-1L-2 14L9 18L6 24',null,'#b18a53',1.6);
   blossom(brush(ctx),-11,-17,1,'#4167b8','#182d70');
   p('M-22-3L-35 30L-23 37L-15 2Z','#2d4ca1',ink,1.4);p('M-26 4L-30 30M-21 8L-26 34',null,rim,1.4);
  }
  if(F==='top')at(-20,-28,-.4,()=>{
   o(0,0,11,H,ink);p('M-10 8Q-2-12 13-6L8 0L-5 8Z',gold,ink,1.1);o(4,-2,3,rim,ink,1);
  });
  if(G==='crest'||G==='tide'){
   if(id===22)p('M-34-4L-33-28L-25-41L-16-35L-5-53L2-36L19-40L23-25L9-16L-19-9Z','#483540',gold,2.8);
   if(id===25)p('M-24-8L-47-24L-31-20L-39-39L-20-29L-17-48L-6-28L12-31L19-22L6-15Z','#deeaff',gold,2);
   if(id===28)p('M-26-1L-47-13L-36-16L-49-38L-25-28L-17-49L-8-32L2-44L7-27L20-24L-1-16Z','#c5eeff','#3985bd',2.2);
  }
  if(G==='ice'||G==='leaf'||G==='crest'||G==='moon'||G==='tide'){
   p('M-17-22L-33-49L-20-41L-21-46L-9-26L-2-38L1-23L-7-16Z',metallic?B:gold,ink,1.8);
   p('M-27-43L-14-25L-8-19',null,white,2);
   o(-10,-22,4,k.color,white);
   if(id===2){
    p('M-27-9L-39-28L-58-37M-39-28L-40-47L-34-51M-29-33L-21-43L-4-46L6-53M-9-47L-14-55M12-34L24-43L31-43',null,gold,2.3);
    for(const [x,y] of [[-50,-34],[-38,-45],[-13,-48],[24,-43]])blossom(brush(ctx),x,y,.65,white,gold);
    o(-15,18,6,gold,ink,1.3,9);o(-15,17,3,J,null,1,6);
   }
   if(id===8){
    p('M-14 12L-11-10L-26-8L-53-20L-35-22L-39-40L-18-34L-24-52L-7-42L4-50L6-38L21-41L31-23L15-28L4-18L-2-27Z','#bbedff','#5199ce',2);
    p('M-41-19L-17-19L-25-33L-10-23L-15-39L1-30L6-41L11-34L-4-18L-11-14L-12-6L-19-13Z','#529add',null);
    p('M-11 6L-2 17L7 16L14 22L26 17L20 34L13 32L11 43L1 33L-6 35L-4 26L-17 23Z','#93cbff',ink,1.8);
    p('M-10 15L2 24L7 21L11 37L15 28L20 26L23 20L14 24L8 20L7 23Z','#e1ffff',null);
    p('M6 5L14 5M20 5L26 4',null,'#efffff',2.2);
   }
  }
  if(G==='goggle'||G==='clock'){
   at(0,G==='clock'?7:-19,-.14,()=>{
    p('M-24-1L-3-2M13 0L18 0',null,ink,G==='clock'?2:5);
    for(let j=0;j<2;j++){o(5+j*19,0,j?7:9,G==='clock'?'#44273177':'#28365a',gold,G==='clock'?1.6:2.4);p(j?'M21 1L24-4':'M1 2L5-5',null,rim,2)}
   });
  }
  if(G==='lion'){
   p('M-44 8L-39-10L-46-25L-32-38L-31-51L-16-46L-3-53L6-46L27-52L34-43L45-25L42-13L18-11L-10-9L-24-1L-28 12Z','#cd2927',white,3.3);
   for(const x of [-15,23]){o(x,-31,16,ink,white,4);o(x+3,-31,11,'#d62528',gold,2.5);o(x+5,-31,7,ink);o(x+6,-35,3.5,'white')}
   p('M-36-11L-26-24L-23-11L-12-15L-4-10L10-14L18-9L26-15L42-13L39-6L23-8L19-4L11-8L-6-5L-19-8L-25-3Z',white,'#ae371d',1.7);
   o(4,-20,8,'#d42126',gold,2,6);blossom(brush(ctx),3,-50,1.08,'#c30e32','#7b111a');
  }
  if(G==='hat')at(-2,-16,-.02,()=>{
   p('M-67 9L-54-9L-16-30L10-36L41-23L71 4L30 14L-19 18Z','#291b42',gold,2);
   p('M-67 9L-24 3L22 1L71 4L28 14L-24 20Z','#491e62',gold,1.3);
   p('M-54 3L-14-24L10-35L-4-18L22 1L38 1L17-15L55-1L71 4L-24 3Z','#53317b',null);
   p('M-53 12L-53 40M-39 15L-39 25M43 10L43 32M62 8L62 44',null,gold,1.3);
   o(43,34,3,rim);o(-39,27,3,rim);o(-53,41,5,'#744d88',gold);o(62,45,4,rim,gold);
  });
  if(G==='earphones'||G==='racer'||G==='porcelain'){o(-19,1,12,boot,B,2.6);o(-19,1,7,k.color,white);p('M-22 4L-16-2',null,white,2)}
  if(id===3||id===15){
   p('M-41 13Q-39 27-23 26L-17 23Q-28 6-16-20L-12 4L-3-23L-10-29L-17-26Q-32-11-35 4Z',H,ink,1.5);
   p('M-36 12L-27 17L-23 20L-26 7L-20-13L-20 5L-18 18L-15 20L-25 26Z',L,null);
   if(id===15)p('M-27 1L-19-10L-9-5L-5 6L-12 13L-22 11Z','#a51f42',ink,1.7);
  }
  if(id===21||id===29||id===23){
   at(-17,9,.12*Math.sin(t*4+id),()=>{
    p('M-4-9L-7 26L-13 36L-9 36L-18 51Q1 44 1 17L4 2Z',H,ink,1.6);
    p('M-1 4L-4 31L-11 43',null,L,2.6);
   });
   if(id===29){blossom(brush(ctx),-31,-20,.98,'#ffe9c9','#de7680');blossom(brush(ctx),-20,-28,.68,'#ffb3c2','#cd5077')}
  }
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
 function blossom({dot:o,at},x,y,r,f,s){
  at(x,y,.16,()=>{for(let j=0;j<5;j++)at(0,0,1.2566*j,()=>o(0,5,3.8,f,s,.9,5.5));o(0,0,2.7,gold)},r);
 }
 function lamp({dot:o,paint:p},color){
  p('M0-19L0 23M-2 16L-3 24M2 16L3 24',null,gold,1.6);
  p('M-7-14L7-14L12-8L10 8L5 14L-6 14L-11 7L-12-8Z',color,ink,2);
  p('M-3-11L3-11L6-4L4 8L0 12L-5 6Z','#ffcf52',null);
  p('M-11-9L11-9M-10 8L10 8M-5-14L5-14M-5 13L5 13',null,gold,1.8);
  o(0,0,3.5,white,null,1,6);
 }
 function koi({paint:p,dot:o},color){
  p('M23-4Q14-14 0-6L-9-7L-4-3Q-11 3-16 0L-25-9L-23 2L-30 9Q-19 10-14 4Q1 9 11 5L7 12L17 5Q24 1 23-4',white,'#58bddd',1.7);
  p('M2-7L8-8L13-5L21-6L21-1L8 2L7-3L-1-1L-6 2L-9 0Z',color,null);o(17,-3,1.8,ink);
 }
 // All paths are constant in local space. Motion only changes the attachment
 // transform. None of these accessories allocates a texture or a per-frame path.
 function backGear(b,d,z){
  const {paint:p,dot:o,at}=b,{id,coat:J,trim:B,k}=d;
  const t=z.time,wind=z.wind,lift=Math.sin(t*3.5+id)*3.2,slow=lift*.019;
  switch(id){
   case 0: // Ember fox, its head and tail follow the scout instead of his fist.
    at(-69,-5+lift,slow+wind*.32,()=>{
     p('M-6 19Q-57 15-38-27Q-38-9-28-7Q-35-24-19-42Q-23-25-10-17L11-24L18-18L24-5L38 1L24 9L6 8L15 22L0 17L-11 34L-9 22Z','#f15424','#ffad35',2.7);
     p('M-5 17Q-39 13-39-9Q-38 11-22 9L-28 3L-14 8L-19-24L-6-14L1-5L10-3L18 4L32 2L23 8L4 5L5 14L-9 25Z','#ffb331',null);
     p('M-16-24L-8-15L-8-7L-13-12ZM3-9L15-6L19-1L11-2ZM6 5L23 5L13 7L8 11Z',white,null);o(35,1,2.8,ink);
    },.93);break;
   case 1:
    at(-29,16,.3,()=>{
     p('M-22-27L-19-35L-6-37L3-28L7 26L-16 27Z','#122f45',ink,2.4);
     p('M-20-26L-16-32L-11-33L-13 23L-17 26Z','#2d7890',null);
     p('M-23-17L2-18M-20 14L4 13M-17-34L-8-35',null,'#c59651',4);
     p('M-16-13C-54 6-8 51 13 42M-10-32C-35-43-15-66 7-57',null,ink,8);
     p('M-16-13C-54 6-8 51 13 42M-10-32C-35-43-15-66 7-57',null,'#6298a5',3);
    });break;
   case 2:
    for(let j=0;j<5;j++)at(-13,1,-.36+.28*j+slow+wind*.5,()=>{
     p('M0 0Q-17 28-81 23L-67 14L-70 11Q-30-10 0 0Z',j%2?'#629342':'#24634a',gold,1.3);
     p('M-5 1Q-47 17-73 20M-36 12L-45 5M-45 16L-48 20',null,'#b9de64',1.4);
    },1-j*.077);
    blossom(b,-45,4,.73,white,gold);blossom(b,-65,19,.54,white,gold);break;
   case 3:case 6:
    for(let j=0;j<(id===6?6:4);j++)at(-8,7,-.73+j*(id===3?.53:.31)+slow-wind*.35,()=>{
     if(id===3){
      p('M0 3L-42 15L-97-7L-43-16L-8-7Z',j%2?'#765aba':'#bd96fc','#ffeaff',1.8);
      p('M-92-7L-43-13L-33-1L-5 3L-40 10Z',j%2?'#e4aafa':'#a5eaff',null);
      p('M-93-7L-34-1L-41 11L-38 1L-20 0L-42-14L-26-2Z',white,null);
     }else{
      p('M-1-5L-24-13L-99-12L-80 0L-49 6L-26 5L-24-1L-18 6L-2 4Z',j%2?'#ae192c':'#d33736',ink,2);
      p('M-96-10L-54-11L-44-5L-53-10L-25-10L-6-3L-71-5Z',j%2?'#ff7254':'#ffbec1',null);
      p('M-75-6L-43 0L-26-2M-36-9L-25-1',null,'#66142c',1.6);
     }
    },.99-Math.abs(j-(id===3?2:3))*.11);break;
   case 4:
    p('M-35-23L-14-18L-6 17L-14 49L-44 45L-48 11Z','#462a2d',ink,2.4);
    p('M-45-2L-30-6M-46 8L-29 4M-44 18L-25 14M-42 28L-23 24',null,'#ff9c20',4);break;
   case 5:
    at(-5,-23,slow,()=>{
     o(0,0,54,null,'#d4aa58',2);o(0,0,48,null,'#fff1b9',.8);
     at(0,0,-.36,()=>o(0,0,76,null,gold,1.5,19));o(-52,15,4,white,gold);o(47,-27,3.6,gold);
    });break;
   case 7:
    p('M-22-13L-41-10L-53 9L-55 46L-39 55L-13 54L-16 25Z','#597943',ink,2.7);
    p('M-52 17L-28 22L-28 33L-53 29ZM-42-9L-26-11L-25-6L-46-3Z','#d4cf7d',ink,1.6);
    at(-75,-21+lift*1.8,slow,()=>{
     p('M0-10Q-17-9-20-24Q-5-24 0-12Q1-28 16-31Q14-12 0-10Z','#abe455','#4c964b',2);
     o(0,0,19,'#e4f0ce',ink,2.4,13);o(1,3,15,'#354556',ink,1.5,9);o(-4,3,3,'#9bf946');o(6,3,3,'#9bf946');
     p('M-6 16L-3 21L3 21L6 16Z','#a8e56a',null);
    });break;
   case 8:
    for(let j=0;j<5;j++)at(-16,9,-.57+j*.4,()=>{
     p('M0 0L-43 19L-80-3L-50-17L-23-8Z','#479ae6','#deffff',2.1);
     p('M-77-3L-49-13L-48 1L-7 1L-43 16L-47 3Z','#baeaff',null);
     p('M-72-4L-48-1L-29-8M-48-1L-43 14',null,'#f4ffff',1.7);
    },.57+.29*Math.sin(j*.79));break;
   case 9:case 26:
    at(-10,0,.08+slow+wind*.46,()=>{
     p('M8-8Q-16-12-48 17Q-84 35-112 33L-90 48L-108 67L-65 62L-86 88L-24 62L-45 82L6 58Z',id===9?'#351c59':'#241e38',ink,2.4);
     p('M-10 0L-32 20L-101 36L-89 44L-44 31L-92 61L-56 54L-65 69L-7 31Z',id===9?'#713c9e':'#861c43',null);
     p('M-2 13Q-54 47-86 50M-94 64L-64 59L-72 73L-28 51',null,id===9?'#c595ff':'#e63752',1.8);
     if(id===9){o(-52,31,2,white);o(-40,46,3,gold);o(-67,52,1.8,white)}
    });break;
   case 13:
    p('M-19-15L-49-17L-58-8L-59 43L-37 54L-21 51Z','#e3901f',ink,2.8);
    p('M-57-6L-29-4L-32 34L-57 34Z','#ffbf2d',ink,1.8);p('M-49-12L-50 31M-37-12L-38 27',null,deep,4);break;
   case 14:
    for(let j=0;j<3;j++)at(-28+4*j,11+j,.18,()=>o(0,0,23,null,j===1?'#ffbc6d':'#bd6636',4,36));break;
   case 15:
    at(-36,36,.19+slow,()=>{
     p('M-24 5Q-26-21-4-24Q19-27 24-4L18 1L24 14L4 24L-18 17Z','#c12746',ink,2.3);
     p('M-10-11L19-11L23-4L15-1L18 7L-6 8L-14 1Z','#221534',ink,1.6);
     p('M-10-8L9-9L-1 5L-11-1ZM-20 0L-15 10L6 17L-16 14Z','#fd9195',null);o(-14,0,5,'#8a2450',white);
    });break;
   case 16:
    at(-72,-13+lift*1.7,slow,()=>{
     p('M-34 1L-9 0L-22-24L2-6L25-22L13-2L22-9L33-5L24-4L12 9L-3 15L-8 8Z','#ffce65','#ffe8ba',1.8);
     p('M-19-20L-4 2L3-5L19-18L8 5L-4 12L0 4L-19 2L-3 2Z','#fffbec',null);
    });break;
   case 17:
    at(-5,21,.04+slow+wind*.25,()=>{
     p('M-2 1L-38-16L-33-3L-60-8L-52 7Q-96 6-102 53Q-107 77-138 60Q-106 103-82 64L-79 75L-64 50L-56 61L-49 37L-20 46Z','#105168','#142436',3);
     p('M-1 4Q-93-7-96 56Q-108 80-132 64Q-93 96-81 46Q-75 27-41 28L-22 21L-44 19Z','#20959e',null);
     for(let j=0;j<5;j++)at(-32-9*j,11+1.2*j,-.33-.12*j,()=>{
      p('M-8 3L-2 9L-4 17L-9 14L-15 6Z','#0f6375','#59cbd4',.9);
      p('M-14 7L-9 13L-5 16L-12 14Z',k.light,null);
     });
     p('M-124 69Q-107 78-98 68Q-91 58-84 39Q-75 14-38 16M-62 12L-58 26M-76 18L-72 30M-88 35L-82 42',null,'#82ffed',2.2);
    });break;
   case 18:
    at(-32,-8+lift,-.34+slow,()=>{
     p('M0-3L32 58',null,'#6d344f',6);p('M0-3L32 58',null,gold,2);
     p('M-77-8L-71-36L-47-61L-12-73L21-62L43-45L58-18L56 15L41 41L14 58L-18 65L-48 53L-72 29Z','#e0758c','#ffdbb2',2.2);
     p('M-9-7L-71-36L-47-61ZM-9-7L-12-73L21-62ZM-9-7L43-45L58-18ZM-9-7L-18 65L-48 53ZM-9-7L-72 29L-77-8Z','#fba1ad',null);
     p('M-77-8L-9-7L-71-36M-47-61L-9-7L-12-73M21-62L-9-7L43-45M-72 29L-9-7L-48 53M-18 65L-9-7',null,'#9e465b',1.4);
     blossom(b,-51,-24,.92,'#ffebd4','#ffd4ac');blossom(b,-37,-42,.59,white,gold);blossom(b,-55,26,.65,white,gold);
    });break;
   case 19:
    at(-13,-12,t*.11,()=>{
     o(0,0,63,'#372432',gold,2);o(0,0,52,null,'#d39044',1.4);
     for(let j=0;j<12;j++)at(0,0,j*.523599,()=>p('M0-52L0-61M12-55L12-58',null,gold,2.6));
     p('M-30-28L0 0L-43 19',null,'#ffc466',3);o(0,0,7,gold,ink);
    });break;
   case 21:
    at(-6,-17,slow,()=>{
     p('M18-59A59 59 0 1 0 28 51Q-58 27-31-31Q-19-52 18-59Z','#5bcff0','#e0fbff',1.9);
     p('M-37-38Q-84 19-4 51Q-66 20-37-38',white,null);
     at(-76,-26+lift*1.9,-.4+slow,()=>koi(b,'#f57f58'));
     at(-69,47-lift*2,.36-slow,()=>koi(b,'#f47750'),.76);
    });break;
   case 23:
    at(-10,9,slow*1.8,()=>{
     p('M0 1Q-49-77-97-57Q-98-23-66 3Q-98 14-82 51Q-56 63-35 39L-42 69Q-9 52 0 1Z','#452463','#e4beff',2.1);
     p('M-9 0Q-67-61-91-52Q-73-12-9 0M-15 8Q-70 2-78 24Q-61 55-35 25Z','#af6ae2',null);
     p('M-16 0Q-68-22-81-43L-39-20ZM-35 10Q-69 10-71 24L-63 32Z','#ffbcff',null);
     o(-77,-36,5,'#61278e',gold);o(-61,26,4,'#61278e',gold);
    });break;
   case 24:
    at(-16,3,-.63,()=>{
     p('M-12-9L9-12L13 60L-9 62Z','#473b34',gold,2);
     for(let j=0;j<3;j++)at(-6+5*j,-6,(j-1)*.12,()=>{p('M0 4L0-52',null,gold,2);p('M0-30L-5-37L-5-52L0-47L5-53L5-39Z','#77bb8c',ink,1.2)});
    });break;
   case 25:
    at(-22,-10,.19+slow+wind*.2,()=>{
     p('M0 81L0-63',null,ink,6);p('M0 81L0-63',null,gold,2.6);
     p('M0-73L7-61L0-53L-6-61Z',white,gold,1.8);
     p('M-1-57Q-25-51-51-43Q-69-37-102-50L-88-27L-100-8Q-63 5-41-7L-4-20Z','#2343a8',gold,2.3);
     p('M-3-49L-42-33L-26-32L-66-14L-42-28L-60-25L-31-39ZM-79-39L-92-43L-83-29L-88-16L-78-12Z','#d9ebff',null);
    });break;
   case 27:
    at(-40,18+lift,slow+wind*.3,()=>{
     p('M26-18C-26-71-97 48-69 57Q-54 65-31 33Q-69 63-63 41C-51-3-12-29 21-6Z','#ff922a',gold,1.9);
     at(-46,-37+lift*2,.04-slow,()=>lamp(b,'#ed552a'),.83);
     at(-68,4-lift,-.05+slow,()=>lamp(b,'#fa7535'),.57);
    });break;
   case 28:
    at(-20,12+lift,.1+slow,()=>{
     p('M12 24Q-84 94-98 22Q-103-29-54-35L-69-49L-47-42L-41-55L-28-42L-10-26L-32-14L-49-21Q-77-21-74 12Q-71 44-6 8Z','#226ca6','#9edaef',1.9);
     p('M-12 23Q-77 65-86 15Q-92-16-66-25L-73-15L-64-16Q-82-3-73 19Q-58 40-12 23M-76-30L-90-45L-63-38L-77-55L-46-39L-59-36L-46-29Z','#77edff',null);
     p('M-55-36L-34-32L-42-26Z',white,null);o(-40,-31,2,deep);
    });break;
  }
 }
 // Wrist-borne props share the actual IK tip, including the clamped reach
 // of the arm. Positive angles turn a raised weapon towards the opponent.
 function wield(b,d,z,hand,near){
  const {paint:p,dot:o,at}=b,{id,k,coat:J,trim:B}=d;
  const swing=z.wind,flutter=Math.sin(z.time*3.6+id),aim=swing*.89+flutter*.04;
  const [x,y]=hand,[u,v]=near;
  switch(id){
   case 1:
    at(x+7,y,-.23+aim*.22,()=>{
     p('M-11-12L4-16L17-12L21 13L-8 14L-17 7Z','#254869',ink,2.6);
     p('M-9-10L12-12M-6 10L18 9M3-13L5 10',null,'#b99560',3);o(13,-1,9,'#04446a',gold,2);o(14,-1,5,k.light);o(15,-3,2,white);
    });break;
   case 2:
    at(x+7,y-11+flutter*3,aim*.3,()=>{
     p('M0 2Q-17-5-12-26Q-2-25 2-13Q6-30 24-30Q26-9 3-4L1 3Z','#8ccc54',ink,1.8);
     p('M-8-21L1-8L15-23M0-6L0 4',null,'#eaffaa',1.9);blossom(b,3,-10,.92,white,gold);
    });break;
   case 3:
    at(x+11,y-25+flutter*5,aim*.34,()=>{
     p('M0-26L13-3L0 16L-12-5Z','#9454d9','#f5cdff',2.1);
     p('M0-23L1-3L12-4L-1 13L-2-5L-10-5Z','#b6f6ff',null);
     p('M-21-17L-15-9L-20-3L-25-9ZM22-12L26-4L20 2L17-6Z','#fc88f9',white,1.1);
    });break;
   case 4:
    for(const [a,bx] of [hand,near])at(a,bx,-.47+aim*.5,()=>{
     p('M-23-13L-12-24L14-23L22-14L23 7L12 22L-16 20L-27 7Z','#5d3932',ink,2.9);
     p('M-22-9L-10-19L3-19L9-15L15 9L8 18L-13 15L-23 5Z','#e57419',gold,1.5);
     p('M-14-9L-11-13L4-11L9 3L3 10L-10 8L-14 4Z','#4a2430',ink,1.5);
     p('M-9-6L0-6L4 0L-1 6L-8 3Z',z.charge?white:'#ffc635',null);
     p('M12-18L17-4M15 0L17 7M-21 2L-14 13',null,'#ffde5d',3);
    },.93);break;
   case 5:
    at(x+11,y-25+flutter*3,aim*.34,()=>{
     o(0,0,15,'#335493',gold,1.8);p('M3-15A15 15 0 1 0 13 7Q-11 7 3-15Z','#ebf7ff',null);
     at(0,0,-.37,()=>o(0,0,22,null,k.light,1.4,6));o(8,-6,2,white);
    });break;
   case 7:
    at(x+2,y,.3+aim*.35,()=>{p('M-6-14L-5-24L5-24L5-16L11-12L10 2L-10 2L-11-11Z','#9dce64',ink,1.8);p('M-6-22L5-22M-9-12L9-12',null,gold,3);o(3,-7,3,white)});break;
   case 8:
    at(x,y,-.62+aim*.46,()=>{
     p('M-12 5L-17-18L-8-12L-5-35L6-18L19-24L14-3L10 13L-3 20Z','#5087c8','#c3f9ff',2.1);
     p('M-14-15L-5-5L-5-32L2-13L-1-3L16-20L5 7L-4 13Z','#b6eeff',null);
    });break;
   case 9:
    at(x+9,y+10,-.13+flutter*.14-swing*.65,()=>{
     p('M0-8Q12-7 10 7L1 14',null,gold,2);at(3,25,0,()=>lamp(b,'#df7771'),1.16);
     p('M-14 9L3 1L20 9L16 13L-9 13Z','#4c346c',gold,1.4);
    });break;
   case 11:
    at(x+2,y+4,.17+aim*.56,()=>{
     p('M0 0L-15-55L-4-63L12-65L26-64L45-56L55-44L65-28L63-14Z','#107b68','#abfbd4',2.2);
     p('M0 1L-13-54L-5-59ZM0 0L13-62L24-62ZM0 0L45-54L53-43ZM0 0L64-28L63-16Z','#5bd7b5',null);
     p('M1 0L-4-62M2 0L13-64M3 0L28-62M4 0L44-54M5 0L56-43M6 0L63-28',null,gold,1.3);
     p('M-5-28Q31-53 38-7M-3-32Q33-57 42-8',null,white,1.1);
     blossom(b,28,-44,.7,'#f2ffed','#8cf7d2');blossom(b,41,-31,.44,white,gold);o(2,-2,4,gold,ink,1.2);
    },.93);break;
   case 12:
    at(u,v,-.2+aim*.3,()=>{
     p('M-20-15L-8-22L16-14L18 7L5 25L-16 17Z','#e3f3ff','#15315c',2.4);
     p('M-16-8L-7 1L-7 9L5 20M1 0L6-12L8-13',null,'#b78545',1.7);
     blossom(b,1,-1,1.32,'#5487d2','#2b4188');o(0,0,3.3,'#162e78');
    });break;
   case 13:
    at(x+10,y-23+flutter*4,-.18+aim*.2,()=>{
     p('M-23-15L23-15L23 14L-23 14Z','#562890','#ff91ee',2.5);
     p('M-20-12L20-12L20 4L-20 4ZM-17 12L-10 7L11 7L16 12Z','#b451d0',white,1.3);
     for(const i of [-10,10]){o(i,-4,6,ink,'#fbd7ff',1.8);o(i,-4,2,'#ffcf76')}
    });break;
   case 14:
    at(x+8,y+6,aim*.25,()=>{
     p('M-15 4Q-1-25 32-20Q19-17 15-7L27-12Q23-1 14 4Q37 4 44-6Q35 21 8 20L-10 14Z','#228fc4','#c2f7ff',1.8);
     p('M-10 2Q2-19 26-19L15-10L19-13L14-8L9-9L12-12Z',white,null);o(35,-14,3,white);o(43,-18,2.2,k.light);
    });break;
   case 16:
    at(x+8,y-17+flutter*3,.23+aim*.3,()=>{
     p('M-22-25L0-13L21-29L15-6L7-2L-3 8L-14-4Z','#f0a43e',gold,2.1);
     p('M-19-21L-2-8L5-4L16-23L9-7L0-1L-10-6Z',white,null);
    });break;
   case 17:
    for(const [a,bx] of [hand,near])at(a,bx,-.13+aim*.38,()=>{
     p('M-9-7L4-15L14-13L28-21L22-8L12-3L32-6L26 4L12 7L24 10L17 17L0 13L-9 7Z','#1b97a5','#092b44',2.2);
     p('M9-9L27-19L22-10L12-5ZM14 0L30-5L25 2L14 4ZM11 9L22 10L17 15Z','#96ffee',null);
    });break;
   case 18:
    at(x+12,y-18+flutter*4,aim,()=>{blossom(b,0,0,1.16,'#ffd2da','#e65782');blossom(b,14,-16,.56,white,gold)});break;
   case 19:
    at(x+6,y-18+flutter*2,aim*.32,()=>{
     p('M-11 8Q-37 20-16 41Q8 59 8 11',null,gold,1.5);o(0,-19,4,null,gold,1.7);o(0,0,16,'#5f3827',gold,2.6);o(0,0,12,'#ffefd0','#a8571a',1.4);
     p('M-5-6L0 0L7-4M-8 0L-10 0M0 8L0 10',null,deep,2.1);o(0,0,2,'#c05528');
    });break;
   case 20:case 26:
    at(x,y,(id===20?.17:2.44)+(id===20?aim*.83:-aim*.86),()=>{
     p('M-3 17L-3-10L4-10L4 17Z',boot,gold,1.7);
     p('M-18-13L-7-10L0-18L8-10L19-14L11-5L0-3L-9-6Z',id===20?gold:'#94284d',ink,1.7);
     at(0,-14,0,()=>{
      p('M-6 4L-7-48L-2-73L4-83L7-49L6 3Z',id===20?'#ef4030':'#383954',id===20?'#ffbf5b':'#bdb9db',2);
      p('M-4-4L3-79L3-37L0-33L1-3Z',id===20?'#fff7be':'#ff6177',null);
     },1,id===20?.85:.57);
    });break;
   case 21:
    at(x+22,y-12+flutter*4,.18-aim*.39,()=>koi(b,'#f5755c'));break;
   case 22:
    at(x-3,y+10,-.13+aim*.22,()=>{
     p('M0-46L32-36L46-8L38 27L0 54L-35 29L-47-7L-33-34Z','#3d3238',ink,3.2);
     p('M0-42L30-31L41-7L33 24L0 49L-32 25L-41-6L-29-31Z','#b48543',gold,2.6);
     p('M0-35L24-25L34-6L27 18L0 39L-27 19L-34-5L-24-26Z','#363446','#643b29',2.3);
     p('M0-35L0-20L16-10L32-20M16-10L16 9L32 18M16 9L0 20L0 38M0 20L-16 10L-30 18M-16 10L-16-10L-30-18M-16-10L0-20',null,'#d6a054',2.2);
     p('M-24 10L-11-8L-8-3L3-22L8-12L12-15L25 9L9 3L2 15L-7 2Z',gold,ink,1.9);
     p('M-17 6L1-17L-4-2L3-4L1 9L-8-1Z',white,null);o(0,-39,3,white);o(0,42,3,white);
    },.96);break;
   case 23:
    at(x+4,y-4,.2+aim*.32,()=>{
     p('M0 12L0-26',null,ink,7);p('M0 12L0-26',null,gold,3);
     o(0,-36,19,'#782695',gold,2.3,24);o(0,-36,15,'#e4adff','#ffc997',1.8,19);
     p('M-12-34L3-54L11-50L-12-28ZM-6-23L10-44L12-41L-4-21Z',white,null);
     p('M-3-59L-15-67L-17-56L-7-52L0-54L9-51L17-62L8-61L0-58Z','#bf62ec',gold,1.3);
    });break;
   case 24:
    at(x+5,y,-.12+aim*.17,()=>{
     p('M-19-79L-8-58Q31-32 12-3Q31 29-3 52L-16 75',null,ink,10);
     p('M-19-79L-8-58Q31-32 12-3Q31 29-3 52L-16 75',null,gold,6.5);
     p('M-19-79L-8-58Q31-32 12-3Q31 29-3 52L-16 75',null,'#29865a',3.5);
     // The string tracks the draw hand until it snaps back on release.
     const draw=z.p===undefined?.5:Math.max(0,Math.min(1,((z.charge?.55:.39)-z.p)*20));
     const tip=-19+Math.min(-6,Math.max(-78,u-x+16))*draw;
     b.line(-17,-73,tip,-1,'#d5ffd1',1.5);b.line(tip,-1,-13,69,'#d5ffd1',1.5);
     p('M16-11L5-18L27-38L22-20L31-23L17-3L31 12L21 8L25 20L8 9Z','#6cd181','#ebffbf',1.5);
     if(draw>0||z.p>.87)at(tip,-1,0,()=>{
      p('M-5 0L83 0',null,gold,2.5);p('M73-6L94 0L73 5L77-1ZM4 0L-5-6L-2 1L-5 6Z','#f4ffc8','#81c777',1.4);
     });
    });break;
   case 25:
    at(x+1,y,.35+aim*.62,()=>{
     p('M0 63L0-64',null,ink,7);p('M0 63L0-64',null,gold,3.5);
     p('M0-99L10-67L0-53L-10-68Z','#c1d9ff','#413869',2.3);p('M0-97L5-71L0-58Z',white,null);
     p('M-4-62Q-14-49-32-53L-21-46L-24-41Q-12-39 4-59Z','#354dc9',gold,1.4);
    },.92);break;
   case 27:
    at(x+11,y-29+flutter*4,-.16+aim*.31,()=>lamp(b,'#f64e2a'),1.42);break;
   case 28:
    at(x+10,y-22+flutter*2,.05+aim*.2,()=>{
     o(0,0,17,'#19568c','#9aeafa',2);p('M-16 3Q-4-12 4-5T16-7Q5 17-9 6L-7 11Q-12 9-16 3Z','#65ddff',null);
     p('M-11-8L-7-12L2-12M-4 9L4 10L9 7',null,white,2.1);
    });break;
   case 29:
    at(u-3,v+7,Math.max(.19,Math.min(.86,Math.atan2(x-u,Math.max(1,v-y))+.09))+flutter*.024,()=>{
     p('M-5-71L-8-85L5-90L7-73L5-69L6-16L13-5Q41 22 19 39Q-1 52-19 39Q-38 22-13-6L-5-20Z','#a84f45',ink,2.7);
     p('M-3-51L4-52L4-15L10-3Q30 19 17 34Q2 47-17 34Q-29 23-10-3L-4-16Z','#ffe1a5','#e29776',1.7);
     p('M-13-79L13-79M-11-71L10-71M-8-62L8-62M-13 29L12 29M-7-38L6-38M-8-30L7-30M-8-24L7-24',null,'#592d35',3);
     p('M-3-76L-4 31M0-79L0 31M3-77L4 31',null,'#8e514d',1.25);
     blossom(b,-12,17,.8,'#f8858b','#b84d54');blossom(b,13,8,.5,'#e97593','#b65263');
    },.9);break;
  }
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
  const tools=brush(c),{paint:p,dot:o,at}=tools,{coat:J,trim:B,hair:H,low:L,style:F,k,id,heavy,robe}=d;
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
  if(d.hairFlow||F==='braid'){
   at(headPos[0]-18,headPos[1]-17,headTilt*.6+wave*1.7+wind*.78,()=>{
    p('M-1-5Q-31-19-43 11T-79 41L-68 39Q-72 55-90 59Q-43 65-28 28Q-31 47-45 61Q-8 52-7 22L0 23Z',L);
    p('M-4-4Q-27-12-40 13Q-55 35-65 37Q-48 35-36 17Q-43 38-58 45Q-37 41-22 10L-17 17L-15 6Z',H,null);
    p('M-15-4Q-37-1-40 16M-31 27Q-41 51-70 53',null,hi,1.3);
    if(F==='braid')for(let j=1;j<5;j++)o(-20-j*9,-8+j*12,6,H,gold,1.4);
   },id===14?.55:id===21||id===29?1.12:1);
  }
  at(neck[0]-4,neck[1]+3,tilt*.29,()=>backGear(tools,d,z));
  if(id===10||id===26||id===20||id===15||id===22||id===25){
   at(neck[0],neck[1]+2,wave*1.6+wind*.32,()=>{
    p('M0-4Q-30-26-63-9Q-97 7-126-22L-111 3L-120 9Q-89 24-54 8Q-29-2-5 11Z',J,ink,2);
    p('M-4 0Q-27-24-64-5Q-99 11-121-16Q-109 10-82 8L-89 5Q-51 3-43-7Q-35-10-4 7Z',B,null);
    p('M-9 4Q-47-6-65 9Q-85 18-103 11',null,hi,1.4);
    p('M-39 2Q-56 35-96 30L-79 26L-92 19Q-64 24-53 3Z',J,ink,1.8);
   },.8+wind*.3,1);
  }
  if(d.drape||id===14||id===17||id===22)at(-6,hip-17,.02+wave+wind*.71,()=>{
   p('M5-3Q-14 50-102 76L-69 71L-78 82Q-12 77 17 24Z',J,ink,2.5);
   p('M-88 75Q-26 60-4 15Q-18 61-88 75',B,null);
   p('M-75 80Q-27 72-14 53',null,gold,2);
  });
  function leg(front,x,y){
   const hx=front?11:-12,hy=hip+1;
   const [kx,ky,ankX,ankY]=joint(hx,hy,x,y,47,48,-1);
   const bulk=heavy?1.23:d.female?.85:id===26?.94:1;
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
   const mass=id===4?1.57:heavy?1.34:d.female?.86:1;
   link(sx,sy,ex,ey,33,()=>{
    p('M-12 0L-10-9L1-13L12-9L16 3L12 12L16 21L10 36L-11 36L-17 20L-13 12Z',front?boot:J);
    p('M-14 3L-3-9L10-6L5 1L11 6L-4 22L-9 11L-16 14Z',front?J:B,null);
    p('M-13 7L-7 13L7 3M-9 29L10 24',null,front?B:hi,1.9);
    if(d.sleeveless){
     p('M-12-4L8-7L14 1L10 18L8 32L-7 35L-13 27L-10 14Z',d.tone,ink,2.1);
     p('M-8-4L-4 4L-4 13L-1 20L-6 27L6 29L1 35L-8 34L-14 25L-11 14L-15 4Z',d.shade,null);
     p('M-12 12L11 9L11 16L-11 19Z',id===4?boot:J,gold,1.3);
    }
    if(heavy&&id!==4&&id!==14){
     p('M-21 5L-16-12L0-18L15-9L19 10L-1 3L-22 13Z',J,id===8?white:gold,2);
     p('M-19 13L-4 6L13 8L12 16L-1 13L-15 20Z',B,ink,1.2);
     if(id===12)blossom(tools,-2,-2,.76,'#3252a0','#243c6f');
    }
    if(d.drape&&!d.sleeveless){
     p('M-6-6L-16 9L-23 37L-4 46L14 35L10 22Z',J,gold,1.4);
     p('M-19 33L-6 40L11 32L-1 37L-10 32L-16 20Z',B,null);
    }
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
   const mantle=d.mantle;
   at(0,0,0,()=>{
    p('M-24-60L-5-66L18-59L25-35L17-12L27 5L9 14L-6 4L-27 12L-21-22Z',J,ink,2.6);
    p('M-24-53L-7-39L-16-29L2-17L-11-17L2 7L-26 11L-20-19L-29-33Z',deep,null);
    p('M-2-58L19-56L14-49L20-42L14-24L5-18Z',boot,null);
    p('M-3-60L7-26L14-14M-1-55L18-35L14-50M-17-18L-2-14',null,B,2);
    p('M-17-59L-3-57L1-43L-12-48L-8-43L-21-48Z',B,null);
    p('M-23-15L18-19L22-9L-24-5Z',boot,ink,1.5);
    p('M-22-14L17-18',null,B,1.5);
    p('M4-16L12-21L20-14L12-6Z',gold,ink,1.5);o(12,-14,3,accent,white,.9);
    if(d.drape||heavy){
     p('M-19-13L-5-10L-2 8L-19 32L-37 27Z',J,gold,1.8);
     p('M-17 2L-10 9L-21 20L-27 16Z',B,null);
     p('M-28-53L-14-67L-6-58L-9-34L-19-24L-27-27L-23-39L-31-36Z',boot,gold,1.5);
    }
   },mantle,1);
   p('M-17-70L11-69L15-53L-8-48L-17-54Z',d.shade);
  });
  const nearHand=arm(false,nearX,nearY);
  wield(tools,d,z,hand,nearHand);
  at(headPos[0],headPos[1],headTilt,()=>head(c,d,t,z.charge,z.blink,z.hurt));
  at(neck[0],neck[1],tilt*.8,()=>{
   p('M-27-24Q-15-7 2-8L19-14L15 5L7 10L-10 4L-15 9L-23-4Z',J,ink,2.2);
   p('M-24-18Q-12-5 4-6L-6-1L8 6L-13-2L-18-4Z',B,null);
   p('M-26-23L-15-14M11 1L15-8',null,hi,2);
   o(-14,0,4,gold,ink,1);o(-14,0,2,accent);
  },id===17?.62:id===1||id===0?1:.88,id===0?.93:id===1?.85:.52);
  c.restore();
  return {hand,nearHand,head:headPos};
 }
 return {render,design,joint};
})();
