// One choreography per portrait. All clocks come from the arena, including hit
// stop, pause and replay. Times do not create timers or hold up the next answer.
const heroMotion=(()=>{
 const pi=Math.PI,TAU=2*pi,{sin,cos}=Math;
 const sat=v=>Math.max(0,Math.min(1,v)),step=(v,lo,hi)=>sat((v-lo)/(hi-lo));
 const ease=(v,lo,hi)=>{const x=step(v,lo,hi);return x*x*(3-2*x)};
 const arc=(v,lo,hi)=>sin(pi*step(v,lo,hi));
 const idOf=a=>a.d?.id??(Number(a.hero.id.slice(-2))||0);
 // Pelvis height, pitch, planted feet, lead wrist, rear wrist, gaze. The stance
 // is also the final key of each recovery, so a new attack has a clean join.
 const idle=[
  [-82,17,46,-39,66,-116,6,-103,-5],  // 焰尾
  [-77,7,48,-46,53,-95,-23,-101,3],  // 深潜
  [-89,1,33,-26,54,-131,-27,-81,1],  // 苔冠
  [-91,-5,22,-26,55,-114,-63,-117,5],// 折光
  [-67,23,62,-53,69,-93,-8,-91,-7],  // 磐炉
  [-91,-2,34,-22,60,-131,5,-103,2],  // 月汐
  [-83,20,39,-42,66,-96,-48,-88,-4], // 赤翎
  [-80,9,34,-47,61,-125,3,-76,2],    // 芽点
  [-76,14,54,-51,51,-106,-29,-80,0], // 霜脊
  [-88,4,31,-25,63,-107,-28,-123,-5],// 夜灯
  [-72,16,54,-58,64,-140,19,-126,6], // 醒狮
  [-89,2,32,-36,55,-128,-11,-93,-4], // 翠屏
  [-85,5,36,-44,62,-130,15,-110,-1], // 青釉
  [-78,12,43,-44,61,-121,-34,-93,6], // 倒带
  [-79,6,55,-42,68,-105,-24,-87,1],  // 听潮
  [-75,25,51,-50,78,-103,20,-105,-9],// 弯月
  [-91,3,29,-29,63,-130,-7,-98,3],   // 折金
  [-73,16,55,-56,74,-114,-30,-89,-5],// 沧泷
  [-87,0,31,-34,54,-133,8,-102,-3],  // 绯雨
  [-87,-3,33,-37,55,-123,-18,-96,5], // 子时
  [-75,22,53,-47,73,-100,-43,-77,-7],// 燕照
  [-90,-4,24,-33,56,-129,-53,-99,3], // 汐珑
  [-71,12,55,-57,72,-108,1,-98,-3],  // 岳垒
  [-91,-6,27,-30,59,-121,-43,-119,4],// 绮罗
  [-85,4,42,-46,69,-135,5,-120,-1],  // 竹翎
  [-76,17,53,-49,67,-125,-9,-93,-6], // 云骁
  [-61,34,57,-64,68,-74,-41,-58,-8], // 暮鸦
  [-90,-6,24,-31,48,-145,-58,-103,6],// 灯晚
  [-86,7,43,-46,71,-113,-18,-107,1], // 沧衡
  [-89,2,28,-28,42,-139,22,-96,-6]   // 桃弦
 ];
 // Full joint targets, in the rig's native space. Feet as well as hands move.
 const brace=[-68,21,55,-10,-55,-10,68,-112,12,-101,-7];
 const coil=[-70,-14,55,-10,-37,-10,33,-104,-61,-95,8];
 const leap=[-79,-6,47,-60,-28,-16,42,-186,-49,-129,3];
 const dive=[-65,45,50,-44,-65,-31,104,-81,17,-59,-9];
 const twist=[-75,-19,45,-10,-40,-10,23,-160,-73,-91,8];
 const rush=[-58,54,59,-32,-78,-24,56,-76,-36,-32,-12];
 const slice=[-64,34,64,-10,-58,-10,103,-78,-39,-58,-9];
 const kick=[-83,-23,100,-113,-34,-10,27,-141,-71,-93,7];
 const skid=[-50,29,89,-10,-45,-11,57,-64,-33,-46,-6];
 const lift=[-80,11,46,-10,-48,-10,53,-185,-15,-118,-8];
 const spread=[-85,-5,29,-34,-34,-12,69,-152,-72,-126,6];
 const summon=[-90,-7,33,-10,-26,-10,44,-174,-30,-145,3];
 const push=[-76,23,47,-10,-52,-10,102,-118,52,-103,-7];
 const thrust=[-72,29,58,-10,-57,-10,104,-131,-19,-88,-9];
 const clap=[-82,7,38,-10,-36,-10,68,-134,42,-137,-3];
 const toss=[-84,10,41,-10,-42,-10,84,-152,-52,-110,-3];
 const hammer=[-41,49,70,-9,-68,-9,85,-23,40,-27,2];
 const archer=[-80,-3,47,-10,-43,-10,78,-137,-15,-141,4];
 const loose=[-79,8,48,-10,-45,-10,86,-132,-72,-131,-3];
 const strum=[-85,13,35,-10,-40,-10,49,-151,42,-82,-6];
 const sweep=[-64,24,91,-34,-41,-8,74,-110,-39,-91,-7];
 const rise=[-75,-7,62,-70,-30,-10,54,-117,-20,-166,3];
 // Normal anticipation and strike; ultimate gather, release and finish;
 // maximum advance, normal and ultimate lift, minimum space at contact.
 const score=[
  [rush,thrust,skid,rush,thrust,.96,.06,.12,.68],
  [brace,push,coil,clap,push,.18,.01,.025,.72],
  [summon,slice,spread,hammer,lift,.10,.025,.018,.76],
  [spread,toss,twist,leap,spread,.28,.12,.24,.69],
  [coil,hammer,brace,leap,hammer,.92,.08,.30,.72],
  [twist,lift,summon,spread,toss,.11,.035,.17,.65],
  [leap,dive,skid,spread,dive,.68,.18,.28,.76],
  [coil,toss,brace,rise,toss,.19,.08,.14,.66],
  [brace,thrust,summon,lift,hammer,.18,.025,.096,.74],
  [twist,clap,coil,summon,clap,.12,.02,.065,.66],
  [skid,kick,brace,rise,hammer,.94,.15,.28,.76],
  [twist,slice,coil,spread,slice,.22,.045,.11,.74],
  [brace,push,brace,clap,thrust,.37,.01,.055,.75],
  [coil,sweep,twist,kick,clap,.48,.085,.13,.71],
  [brace,toss,coil,skid,lift,.21,.03,.055,.80],
  [rush,kick,coil,rush,kick,1,.12,.22,.78],
  [clap,toss,clap,summon,spread,.13,.05,.115,.68],
  [coil,push,skid,lift,push,.31,.045,.10,.83],
  [lift,slice,twist,spread,clap,.10,.055,.165,.72],
  [clap,push,clap,lift,clap,.06,.01,.02,.68],
  [rush,slice,twist,dive,slice,.96,.095,.21,.74],
  [spread,push,coil,spread,lift,.14,.045,.125,.71],
  [brace,thrust,coil,brace,hammer,.88,.032,.12,.87],
  [twist,spread,summon,twist,spread,.10,.07,.16,.71],
  [archer,loose,lift,archer,loose,.08,.01,.04,.76],
  [rush,thrust,skid,rise,kick,1,.06,.28,.81],
  [skid,sweep,skid,rush,sweep,1,.04,.09,.69],
  [rise,toss,spread,rise,summon,.15,.11,.215,.64],
  [coil,lift,twist,summon,push,.22,.029,.096,.74],
  [clap,strum,lift,clap,strum,.06,.015,.048,.67]
 ];
 const profile=a=>score[idOf(a)]||score[0];
 const contact=a=>profile(a)[8];
 function strikePose(a){
  const id=idOf(a);
  if(id===4)return 7;
  if(id===26||id===13)return 12;
  if(id===22||id===17||id===1||id===19||id===29)return 5;
  if(id===6)return 11;
  const move=profile(a)[1];
  return move===hammer?12:move===kick?11:move===lift?10:3;
 }
 function travel(s,a){
  const m=a.move;if(!m)return;
  const p=a.p,id=idOf(a),r=profile(a),u=m.ult;
  // These three original signature attacks have dedicated flight curves.
  if(u&&!a.hero.img&&(id===0||id===8||id===25))return;
  const reach=r[5],hit=m.impact,air=r[u?7:6],from=u?.243:.135;
  const f=ease(p,from,hit-.016)-ease(p,hit+.075,.963);
  const spring=arc(p,from,hit+.16);
  let lift=spring*air,drive=reach*f;
  if(reach<.5){
   // Limit the caster's step in body lengths, including on wide projectors.
   const gap=s.base==null?s.body:s.w-2*s.base;
   drive*=Math.min(.84,s.body/Math.max(s.body,gap));
   lift*=.84;
  }else if(id===4||id===10||id===22){
   // The contact frame of a planted slam must meet the floor.
   lift=air*arc(p,from,hit);drive=reach*(ease(p,from,hit-.05)-ease(p,hit+.123,.978));
  }else if(id===15||id===26){
   // One low feint, a cut across the stage, then a separate recovery.
   drive=(u?.38:.22)*arc(p,.05,from+.09)+ease(p,from+.08,hit-.02)-ease(p,hit+.09,.945);
   lift=air*arc(p,from+.075,hit+.09);
  }
  if(reach>.55){
   // Complete the lunge before impact. A low sweep plants the near hand.
   const land=ease(p,hit-.18,hit-.018)-ease(p,hit+.045,hit+.167);
   drive+=(1-drive)*land;
   if(id===26||id===4||id===22||id===20||(!u&&id===0&&a.attacks%2===1))lift*=1-land;
  }
  a.drive=Math.min(1,drive);a.y=s.floor-s.body*(lift+(reach>.55?.074:.024)*arc(p,hit+.11,.97));
  if(!u){m.pose=strikePose(a);m.kick=r[1]===kick||r[1]===sweep}
 }
 function pose(a,m,z,t){
  if(z.hurt||m?.flinch)return z;
  const id=idOf(a),r=score[id]||score[0],rest=idle[id]||idle[0],v=z.pose;
  const phase=t*(2.7+(id%6)*.32)+id*1.47,sway=sin(phase),breath=cos(phase*.87);
  const x=r[5]>.55?3.1:1.8;
  v[0]=rest[0]+x*sway;v[1]=rest[1]+1.5*breath;
  v[2]=rest[2];v[3]=-10;v[4]=rest[3];v[5]=-10;
  v[6]=rest[4]+2.6*breath;v[7]=rest[5]+2.8*sway;
  v[8]=rest[6]-1.9*breath;v[9]=rest[7]-1.7*sway;v[10]=rest[8]+breath;
  z.open=r[5]<.5&&id!==24&&id!==29&&id!==18&&id!==11;
  if(!m)return z;
  const p=z.p??a.p??0,u=m.ult,hit=m.impact||(u?.647:.49),detail=(m.style||2)-2;
  // Most of the motion is anticipation. The final extension is intentionally
  // fast, followed by a short hold that keeps the hit readable on projectors.
  let start=v,end=v,q=0;
  const wind=(u?.195:.20)+(id%4-1.5)*.012,release=hit-(u?.208:.119),hold=hit+.064;
  if(p<wind){end=r[u?2:0];q=ease(p,0,wind)}
  else if(u&&p<release){start=r[2];end=r[3];q=ease(p,wind,release)}
  else if(p<hold){start=r[u?3:0];end=r[u?4:1];q=ease(p,u?release:wind,hit-.018)}
  else{start=r[u?4:1];q=ease(p,hold,.988)}
  for(let j=0;j<11;j++)v[j]=start[j]+(end[j]-start[j])*q;
  const pulse=arc(p,.02,.962);
  if(u){v[1]+=detail*3*pulse;v[9]+=detail*8*pulse;v[6]+=sin(phase)*pulse*2.4}
  if(id===25&&u&&p<.47){
   const cut=arc(p,.07,.31),upper=arc(p,.297,.47);
   for(let j=0;j<11;j++)v[j]+=(sweep[j]-v[j])*cut+(lift[j]-v[j])*upper;
  }
  z.wind=Math.max(z.wind||0,pulse*(.49+r[5]*.51));
  return z;
 }
 // Each glyph has its own silhouette, an illuminated face and an ink detail.
 // Paths are compiled on first use, never for all 30 heroes at startup.
 const marks=[
  ['M-87 32Q-42 36 -70-44Q-27-20 -17-48L17-85Q5-44 54-33Q112 13 30 51Q-10 72 -87 32Z','M-58 34Q-12 23 -24-20L5-9L22-45Q65-10 47 21Q22 57-58 34Z'],
  ['M-87 8C-86-93 75-104 87 5Q72 33 43 17Q18 34 1 19Q-35 35-52 15Q-70 31-87 8Z','M-74 1Q-44-63 29-59Q-27-51-46-1L-57 8Z','M-48 21C-73 53-31 57-44 88M-16 22Q-31 42-16 57T-14 99M19 25Q48 50 18 86M51 17Q29 47 62 58'],
  ['M-91 52Q-96-19-35-39Q10-59 88-46Q73 17 28 35Q-5 54 -91 52Z','M-90 51Q-12-5 83-45Q35 46-90 51Z','M-86 50L16-7M-40 18L-35-16M-7 4L29 10'],
  ['M-96 3L-24-32L8-70L96-9L23 57L-20 32Z','M-93 3L7-21L88-9L23 57L-1 12Z','M-20-32L7-21L23 57M7-21L10-68M-93 3L-1 12L88-9'],
  ['M-85-15L-33-72L43-71L84-24L69 47L20 80L-48 58Z','M-74-13L-29-68L39-65L57-28L-6-13L-23 54Z','M-76-9L-16-3L20 78M-16-3L43-73M-16-3L63 36'],
  ['M-3-95C-138-63-105 102 6 94Q71 88 94 15C19 65-56-16-3-95Z','M-34-74Q-113 21 -5 81Q-115 65-75-33Z'],
  ['M-95 42Q-40-64 17-47L94-31L43-19L61-11L25-7L32 0L-16 20L-4 26L-66 31Z','M-82 35L24-33L84-31L-48 26Z','M-105 52L35-25'],
  ['M-5-41C-60-109-109-36-62-9C-135 11-75 90-28 46C-31 124 50 89 32 45C105 84 112 0 60-9C98-76 22-100-5-41Z','M0-32Q49-25 29 16Q5 49-24 20Q-44-14 0-32Z'],
  ['M-76 6L-31-56L74-82L62 32L-31 78Z','M-76 6L1-14L74-82L62 32Z','M-31-56L1-14L-31 78M1-14L62 32'],
  ['M-60-31L-24-63L-6-82L5-66L31-65L56-31L50 45L4 77L-51 48Z','M-35-24L26-28L32 29L4 49L-36 28Z','M-59-31H56M-51 46H50M-4-82V-98M4 77V98'],
  ['M-81-5L-92-63L-52-55L-27-83L0-66L35-85L52-54L92-65L80-6L61 40L37 67Q0 94-37 66L-63 38Z','M-80-27Q-61-73-11-36Q-6 17-51 12ZM80-27Q61-73 11-36Q6 17 51 12ZM-43 37Q0 22 43 37L31 60H-31Z','M-67-30L-35-19M67-30L35-19M-10 9H10L0 19ZM-39 39L14 49L40 37'],
  ['M-76 57L-76-37Q0-121 82-36L-4 73Z','M-76 28V-37Q0-121 82-36L56-4Q1-51-76 28Z','M-4 69L-75-34M-4 69L-39-60M-4 69V-75M-4 69L40-61M-4 69L83-36'],
  ['M-73-40L0-85L73-40V40L0 85L-73 40Z','M-65-35L0-76L65-35L36-6L0-28L-35-6Z','M0-76V-30L28-13L-22 21L-8 43L-31 65M-66 36L-22 21L36 21L63 39'],
  ['M-87-54H87V54H-87Z','M-67-29Q-67-39-56-39H58Q67-39 67-29V14H-67ZM-43 49L-33 28H34L43 49Z','M-43-26A13 13 0 1 1-43 0A13 13 0 1 1-43-26M43-26A13 13 0 1 1 43 0A13 13 0 1 1 43-26M-30-13H30'],
  ['M-92 30L89 21L52 54L-54 60ZM-58 14L-14-67L-16 11ZM-2 11L-1-90L74 12Z','M9-60L62 5H9ZM-42 8L-22-39L-23 7Z','M-2-89V34M-85 74Q-61 59-34 74T20 74T75 74'],
  ['M-100-6L-36-64L-9-61L-33-24L93-26L4 62L-17 64L4 15L-60 27L-30-4Z','M-54 13L58-13L4 36L18 5Z'],
  ['M-95-52L-32-21L-9-76L24-24L69-56L61-33L95-20L58-17L27 36L-28 70L-17 11Z','M-93-51L-18-13L26 37L-12 13ZM-9-76L24-24L-20-8Z','M-8-9L-26 64L23 20L60-31'],
  ['M-90-64L-43-56L-26-90L-4-53L33-43L49-14L98 0L86 27L42 30L72 48L42 58L8 38L-44 49L-33 21L-98 28L-62-5L-101-22L-49-27Z','M-84-54L-16-35L-59-21L16-24L48 0L82 5L42 13L4 1L-30 17L-15-6L-64 4L-42-14Z','M7-19L34-9L13-6ZM49 17Q14 31 15 51M78 10L80 12'],
  ['M-5-78Q-83-117-61-32Q-112-9-68 34Q-37 77-8 43Q13 95 46 49Q104 32 64-14Q94-89 20-66L5-43Z','M-1-50Q-33-82-48-46Q-61-21-2 24Q43-9 46-43Q34-77-1-50Z','M-3 13L-26-11M0 9L22-7M-4 11L-4-21'],
  ['M-76 0A76 76 0 1 1 76 0A76 76 0 1 1-76 0Z','M-61 0A61 61 0 1 1 61 0A61 61 0 1 1-61 0Z','M0 0L-2-41M0 0L33 19M-48 0H-55M48 0H55M0 48V54M0-47V-54'],
  ['M-92-70Q-16-55 21-20L70-31L101-16L67-10L37 14Q-12 40-63 76L-32 15L-94 28L-50-3Z','M-78-57L23-12L-17-6ZM-69 18L38 1L-49 56Z'],
  ['M-45-14Q-5-78 67-28Q89-19 99 3Q14 53-42 14L-86 53L-79 2L-93-47Z','M-28-15Q18-51 55-25L23 6L-5-4L-46 8Z','M71-9L68-7M50-33Q27-8 53 16M-34-14L-17 17'],
  ['M-74-49L0-83L74-49L65 24L0 87L-65 24Z','M-64 8L-26-30L-9-8L14-54L60 8L25-10L-2 28L-22-3Z','M-59 21L0 69L58 20M0 32V66'],
  ['M-5-12C-97-127-130-4-53 5C-117 28-38 105-1 19C39 103 115 28 56 5C131-14 99-125 2-13Z','M-6 3Q-83-61-74-26Q-70-8-6 3ZM6 3Q83-61 74-26Q70-8 6 3ZM-6 11L-43 36L-32 46ZM6 11L43 36L32 46Z','M0 37V-20L-13-43M0-16L13-43'],
  ['M-97-19L-57-20L-41-7L44-7L21-32L103 0L21 32L44 7L-41 7L-56 22L-98 19L-74 0Z','M-73 0L97 0L29 23L49 3Z'],
  ['M-49-83Q4-63 53-79L44-66L84-35Q17-9-46-16L-44 84L-56 93L-61-85Z','M9-73L-27-39H4L-16-18L44-49H15L33-68Z'],
  ['M-95-26L-41-57L-4-29L43-71L28-18L58-23L96-5L56 10L30 44L-5 30L-81 64L-46 15Z','M-89-21L-41-45L-9-24L-34-4ZM-56 48L-9 11L19 31Z','M48-8L59-5'],
  ['M-55-61Q0-89 55-61L40 40L16 65H-16L-40 40Z','M-41-48Q0-66 41-48L30 20L-30 20Z','M-39 39H39M-16 65L0 85L16 65'],
  ['M-87-15Q-36-65 22-36Q87-33 74 14Q62 59 16 55Q-37 53-44 13Q-46-23 3-17Q35-9 26 14Q3 34-8 12Q9 22 11 9Q3-10-17 5Q-35 35 14 41Q65 40 52-4Q43-37-8-36Z','M-75-23Q-4-83 49-49L84-63L59-33L100-29L67-8L38-24L7-34Z','M40-34L56-32'],
  ['M-47 22V-62L68-82V32C73 62 11 79 9 46Q8 21 52 19L50-37L-31-22V34Q-31 57-62 64Q-95 69-93 47Q-89 23-47 22Z','M-31-54L51-69V-57L-31-38Z']
 ];
 const glyphs=[],enamel=new WeakMap();
 // The gradient follows the glyph coordinate system. Share across particles
 // with the same two colors and release it with the rendering context.
 function finish(c,k){
  let colors=enamel.get(c);
  if(!colors){colors=new Map();enamel.set(c,colors)}
  const key=k.color+k.light;
  let g=colors.get(key);
  if(!g){
   g=c.createLinearGradient(-32,-85,28,94);
   g.addColorStop(0,'#fff9db');g.addColorStop(.32,k.light);
   g.addColorStop(.46,k.color);g.addColorStop(.74,k.color);g.addColorStop(1,'#372040');
   if(colors.size>=64)colors.clear();
   colors.set(key,g);
  }
  return g;
 }
 function mark(c,id,x,y,r,rot,k,stretch=1){
  if(r<.002)return;
  const [body,face,line]=glyphs[id]||(glyphs[id]=marks[id].map(d=>new Path2D(d)));
  const scale=r*.01;
  c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,scale*stretch);
  c.fillStyle=finish(c,k);c.strokeStyle=k.light;c.lineWidth=4;c.fill(body);c.stroke(body);
  c.fillStyle=k.light;c.fill(face);
  if(line){c.strokeStyle=id===13||id===19?'#462446':'#fffcec';c.lineWidth=5;c.stroke(line)}
  c.restore();
 }
 // Local projection coordinates are in actor heights. +x always points at the
 // target. Each side of a simultaneous cast stops at the same contact plane.
 function line(c,x,y,X,Y,bow,w,k){
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+X)*.5,(y+Y)*.5+bow,X,Y);
  c.lineWidth=w;c.strokeStyle=k.color;c.stroke();c.lineWidth=w*.34;c.strokeStyle=k.light;c.stroke();
 }
 function ellipse(c,x,y,rx,ry,rot,w,col){
  c.beginPath();c.ellipse(x,y,rx,ry,rot,0,TAU);c.lineWidth=w;c.strokeStyle=col;c.stroke();
 }
 function petals(c,id,x,y,r,t,k,count){
  for(let j=0;j<count;j++){
   const a=j*2.399+t*.6,d=r*(.46+(j*7%11)*.054);
   mark(c,id,x+d*cos(a),y+d*sin(a)*.69,r*(.073+j%3*.021),a+t*1.6,k);
  }
 }
 function effect(c,s,a,enemy,t,b){
  const m=a.move;if(!m||!b)return;
  const id=idOf(a),k=a.d.k,u=m.ult,p=a.p,hit=m.impact;
  if(p<.052||p>.961)return;
  if(u&&s.ring&&(a.hero.id==='nova00'||a.hero.id==='nova08'))return;
  const dir=a.dir,travel=profile(a)[5],floor=s.floor;
  // The bow rig already draws its nocked arrow. Do not stack the projectile
  // heads on the grip during the draw.
  if(s.ring&&id===24&&p<(u?.31:.218))return;
  const target=m.linked?s.w*.5:enemy.x+dir*(enemy.back||0);
  const hand=a.joints?.hand,relX=hand?hand[0]/206:.31,relY=hand?hand[1]/206:-.59;
  const X=(target-a.x)*dir/b,Y=-.565,fromX=Math.min(X*.68,relX),fromY=(a.y-floor)/b+relY;
  const start=u?(s.ring&&id===24?.31:.275):.218,age=step(p,start,hit),f=ease(p,start,hit),h=step(p,hit,.96);
  const alpha=ease(p,.052,start)*(1-ease(p,hit+.026,u?.938:.79));if(alpha<=.001)return;
  const dx=X-fromX,dy=Y-fromY,mid=fromX+dx*f,high=fromY+dy*f+((m.style||2)-2)*.065*sin(pi*f);
  const power=(m.linked?.83:1)*(u?1:.55);
  c.save();c.translate(a.x,floor);c.scale(dir*b,b);c.globalAlpha*=alpha;
  c.lineCap='round';c.lineJoin='round';
  if(m.linked&&a.handDrawn!=='nova03'){c.beginPath();c.rect(-s.w/b,-s.h/b,X+s.w/b+.035,s.h*2/b);c.clip()}
  if(a.handDrawn==='nova03'){
   // The hovering crystal breaks into a fan, then converges on the target.
   const originY=fromY-.068,curve=Math.sin(pi*f),channels=u?3:0;
   const reach=Math.min(.286,Math.max(.117,s.floor/b+originY-.042));
   for(let n=-channels;n<=channels;n++){
    const spread=n/3,fan=spread*reach-(u?0:.094),offset=Math.abs(spread)*.17*curve;
    const x=fromX+dx*f-offset,y=originY+(Y-originY)*f+fan*curve;
    const tail=Math.max(0,f-(u?.42:.31));
    if(f>0){
     c.beginPath();
     for(let j=0;j<=7;j++){
      const v=tail+(f-tail)*j/7,tx=fromX+dx*v-Math.abs(spread)*.17*sin(pi*v),ty=originY+(Y-originY)*v+fan*sin(pi*v);
      if(j)c.lineTo(tx,ty);else c.moveTo(tx,ty);
     }
     c.save();c.globalCompositeOperation='lighter';c.lineWidth=u?.032:.022;c.strokeStyle='#7d49e479';c.stroke();
     c.lineWidth=.006;c.strokeStyle='#ffd7ffdb';c.stroke();c.restore();
     if(!n||curve>.08)prismRig.shard(c,x,y,(u?.107:.095)*(n?curve*.78:1)*(1-h),1.57+Math.atan2(Y-originY+fan*pi*Math.cos(pi*f),dx));
    }
   }
   c.restore();return;
  }
  if(!u){
   const bend=travel>.58?-.08:-.15,offset=sin(pi*f)*bend;
   const x=mid,y=high+offset+(id===4||id===22?.30*f:0);
   if(travel>.58&&!(s.ring&&(id===20||id===25||id===26))){
    const light=arc(p,.246,hit+.182);
    if(light>0){
     c.save();c.globalAlpha*=light;
     const low=id===4||id===10||id===22||id===26;
     const rx=id===15||id===26?.61:.45,ry=low?.32:.46;
     const angle=(id===26||id===20?-1:1)*(-1.48+1.98*age);
     c.translate(.12,low?-.31:-.54);c.rotate(angle);
     c.beginPath();c.moveTo(.09,-ry);
     c.bezierCurveTo(rx*1.58,-ry*.46,rx,ry*.54,-.15,ry);
     c.bezierCurveTo(rx*.96,ry*.39,rx*1.12,-ry*.42,.09,-ry);
     c.fillStyle=k.color;c.strokeStyle=k.light;c.lineWidth=.012;c.fill();c.stroke();c.restore();
    }
   }else if(travel<=.58&&f>0&&f<1){
    line(c,fromX+dx*Math.max(0,f-.33),fromY+dy*Math.max(0,f-.33)+offset*.6,x,y,bend*.24,.037,k);
   }
   if(!s.ring||![11,20,25,26].includes(id)||f>.68)
    mark(c,id,x,y,(.078+.066*f)*(1-h),id===24?0:.14*sin(12*p+id),k);
   c.restore();return;
  }
  // Start with a small object in the caster's hand, then reveal the main shape.
  const lift=sin(pi*f),scale=power*(.6+.4*ease(p,.2,.5)),r=(.21+.065*f)*scale;
  const dx0=(a.origin==null?0:(a.origin-a.x)*dir/b),cx=Math.min(fromX,dx0+.27);
  const span=X-cx,fly=cx+span*f;
  if(p<start){
   if(!s.ring||![11,20,25,26].includes(id))mark(c,id,fromX,fromY,.14*power,-.15+sin(t*3)*.09,k);
   c.restore();return;
  }
  switch(id){
   case 0:case 8:{
    // Also cover the compact stage, which has no separate cinematic layer.
    line(c,fromX,fromY,mid,high,-.15,.058,k);mark(c,id,mid,high,r,0,k);break;
   }
   case 1:{ // A diving bell draws pressure rings and releases a jellyfish.
    const y=high-.16*lift;
    for(let n=0;n<4;n++){
     const j=step(f,.1*n,1),w=fromX+dx*j;
     ellipse(c,w,y,.062+.031*n,.19+.062*n+.095*h,-.12,.011,n%2?k.light:k.color);
    }
    mark(c,1,mid,y-.04,r,-.18+.16*cos(t*7),k,.96+.14*sin(t*13));
    for(let n=0;n<9;n++)ellipse(c,mid-.04-n*.059,y+.28-.45*((n*.33+p*1.7)%1),.011+.006*(n%3),.013+.006*(n%3),0,.005,k.light);
    break;
   }
   case 2:{ // Roots rise sequentially, with leaves at each fork.
    line(c,fromX,-.05,mid,-.035,-.04,.032,k);
    for(let j=0;j<8;j++){
     const d=j/7,g=ease(p,.26+d*.269,.368+d*.269);if(!g)continue;
     const x=fromX+dx*d,y=-(.27+.29*d+.16*(j%2))*g,sg=j%2?1:-1;
     c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x-.23*sg,y*.46,x+.19*sg,y*.43,x,y);
     c.strokeStyle=k.color;c.lineWidth=.051*g;c.stroke();c.strokeStyle=k.light;c.lineWidth=.012*g;c.stroke();
     mark(c,2,x+.046*sg,y,.137*g,sg*.67+t*.03,k);
    }break;
   }
   case 3:{ // Two banks of faceted wings split a single beam into six rays.
    for(let n=-3;n<=3;n++){
     if(!n)continue;
     const sy=fromY+n*.112*(.73+.27*lift),mx=mid-.044*Math.abs(n),y=high+n*.127*lift;
     line(c,fromX,sy,mx,y,n*.086*lift,.028,k);
     mark(c,3,mx,y,(.112+.022*Math.abs(n))*scale,n*.29*(1-f),k);
    }break;
   }
   case 4:{ // Molten rocks streak down, followed by the hammer crater.
    for(let j=0;j<5;j++){
     const n=j-2,g=step(p,.287+.025*(j%3),hit+.012*(j%2)),x=X+n*.198-(1-g)*.56,y=-1.46+1.27*g*g;
     line(c,x-.23,y-.53,x,y,.026,.066,k);mark(c,4,x,y,(j===2?.245:.127)*scale,p*5+j,k);
    }
    ellipse(c,X,-.035,.22+.58*f,.043+.06*f,0,.018,k.light);break;
   }
   case 5:{ // A crescent crosses two inclined orbital planes.
    const y=high-.35*lift;
    for(let j=-1;j<=1;j+=2){
     ellipse(c,mid,y,.425*scale,.105*scale,j*.46,.009,k.light);
     mark(c,3,mid+.395*scale*cos(t*6*j),y+.195*scale*sin(t*6*j),.044,j*t,k);
    }
    mark(c,5,mid,y,r,-.26+f*.64,k);break;
   }
   case 6:case 16:case 20:case 26:{ // Feathers, folding cranes, swallows, eclipse.
    const n=id===6?6:id===16?7:id===20?3:5;
    if(id===26){
     const x=cx+span*.59,d=.258*scale;
     c.beginPath();c.arc(x,-.87,d,0,TAU);c.fillStyle='#160e27';c.fill();ellipse(c,x,-.87,d,d,0,.026,k.light);
     line(c,cx,-.28,fly,-.53,.106,.049,k);line(c,cx,-.87,fly,-.37,-.18,.023,k);
    }
    for(let j=0;j<n;j++){
     const pos=j-(n-1)/2,off=(.074+Math.abs(pos)*.052),g=ease(p,.268+.019*(j%3),hit+.024*(j%2));
     const stretch=.19+Math.abs(pos)*.052,wing=id===16||id===20||id===26?.78+.24*cos(t*11+j):1;
     let x=cx+span*g,y=Y+pos*off*(1-.49*g);
     if(s.ring&&(id===20||id===26)){
      // Flight follows the wrist rather than crossing the fighter on the rush in.
      x=fromX+dx*g;
      y+=((fromY-Y)*.6)*(1-g);
     }
     if(id===6){y-=.66*(1-g);x+=pos*.126*(1-g)}
     if(id===16)y-=sin(pi*g)*(.11+.29*(j%2));
     if(id===20)y+=.18*cos(g*pi*2+j*2.1)*(1-g);
     if(id===26)y-=.36*sin(g*pi+j*.92)*(1-g);
     if(s.ring&&id===20){
      // Fold the wings through the dive. Leave a taper behind each swallow.
      c.save();c.translate(x,y);c.rotate(.21*pos*cos(pi*g));
      const flap=.061*wing;
      c.beginPath();c.moveTo(.123,0);c.quadraticCurveTo(.026,-.016,-.095,-flap*1.54);
      c.lineTo(-.026,-.012);c.lineTo(-.141,-.038);c.lineTo(-.073,0);
      c.lineTo(-.141,.038);c.lineTo(-.026,.012);c.quadraticCurveTo(-.063,flap*.4,-.078,flap);c.closePath();
      c.fillStyle=k.color;c.fill();c.lineWidth=.006;c.strokeStyle='#ffdd9b';c.stroke();
      c.beginPath();c.moveTo(-.6,.069*pos);c.quadraticCurveTo(-.21,-.042,.094,0);
      c.quadraticCurveTo(-.23,-.014,-.6,.069*pos);c.fillStyle=k.light;c.fill();
      c.restore();continue;
     }
     line(c,x-Math.min(.56,Math.abs(span)*.35),y+(id===6?-.25:.025),x,y,.046*pos,.016,k);
     mark(c,id,x,y,(id===6?.16:id===20?.126:.122)*scale,id===6?.71:pos*stretch*(1-g),k,wing);
    }break;
   }
   case 7:case 18:case 27:{ // Spiralling seeds, downward petals, rising lanterns.
    const n=id===7?10:id===18?13:8;
    for(let j=0;j<n;j++){
     const d=j/(n-1),a=j*2.39+t*2.7,fall=(j*.34+p*1.28)%1;
     let x=fromX+dx*f*d,y=high+.32*sin(a);
     if(id===7){x=mid+.32*cos(a)*(1-h);y=high+.31*sin(a)-.075*lift}
     if(id===18){x+=.065*sin(a);y=-1.18+fall*1.12}
     if(id===27){x+=.027*sin(a);y=-.04-fall*1.08}
     mark(c,id,x,y,(.062+.024*(j%3))*scale,id===27?.11*sin(a):a,k);
    }
    if(id===18){
     c.beginPath();c.moveTo(mid-.44,-.88);c.quadraticCurveTo(mid,-1.29,mid+.44,-.88);
     c.quadraticCurveTo(mid,-1.03,mid-.44,-.88);c.fillStyle=k.color;c.fill();c.lineWidth=.012;c.strokeStyle=k.light;c.stroke();
     line(c,mid,-1.04,mid,-.46,0,.022,k);
    }else mark(c,id,mid,high,r*.74,id===7?t*2.1:0,k);break;
   }
   case 9:{ // Pendant dream lamps descend at different lengths.
    for(let j=0;j<5;j++){
     const x=fromX+dx*f*j*.25,y=-1.16+(.65+.21*sin(j*2.7))*ease(p,.26+j*.037,.48+j*.033);
     line(c,x,-1.42,x,y,.01,.009,k);mark(c,9,x,y,(.104+.078*(j===4))*scale,.12*sin(t*5+j),k);
    }break;
   }
   case 10:{ // Lion dance on drum posts.
    for(let j=0;j<4;j++){
     const x=cx+span*j/3,d=(.13+.13*(j%2))*ease(p,.24+j*.059,.39+j*.063);
     c.fillStyle='#9d301f';c.fillRect(x-.06,-d,.12,d);
     ellipse(c,x,-d,.086,.022,0,.018,'#ffdb6e');
    }
    mark(c,10,fly,high-.33*lift,.326*scale,.18*sin(f*TAU),k);
    for(let j=0;j<2;j++)ellipse(c,fly,high-.33*lift,.37+.08*j,.31+.076*j,0,.009,k.light);
    break;
   }
   case 11:{ // Folding fan opens in the wrist and peels off jade crescents.
    if(!s.ring)mark(c,11,fromX,fromY,.252*scale,-.76+1.3*f,k,.54+.46*f);
    for(let j=0;j<3;j++){
     const g=step(p,.275+.047*j,hit+.015*j),x=fromX+dx*g;
     if(g<=0)continue;
     c.save();c.translate(x,fromY+(Y-fromY)*g);c.rotate((j-1)*.23);
     const grow=.24+.76*ease(g,0,.36);
     c.scale(grow,grow);c.globalAlpha*=.84;
     c.beginPath();c.moveTo(-.19,-.36);c.bezierCurveTo(.28,-.23,.32,.11,-.19,.36);
     c.quadraticCurveTo(.39,0,-.19,-.36);c.fillStyle=k.color;c.fill();
     c.strokeStyle=k.light;c.lineWidth=.009;c.stroke();
     c.beginPath();c.moveTo(-.19,-.36);c.bezierCurveTo(.21,-.18,.28,.10,-.19,.36);
     c.strokeStyle='#e0fff5';c.lineWidth=.005;c.stroke();
     c.restore();
    }break;
   }
   case 12:{ // Interlocking porcelain plates with lit gold seams.
    const d=.192*scale;
    mark(c,12,mid,high,d,0,k);
    for(let j=0;j<6;j++){
     const a=j*pi/3+f*.38;mark(c,12,mid+d*1.55*cos(a),high+d*1.55*sin(a),d*.78,f*.38,k);
    }break;
   }
   case 13:{ // Stereo waveform with a rewinding cassette.
    c.beginPath();
    for(let j=0;j<34;j++){
     const x=fromX+(mid-fromX)*j/33,v=.02+.20*Math.abs(sin(j*.48+t*13)*sin(j*.67));
     c.moveTo(x,high-v);c.lineTo(x,high+v);
    }
    c.lineWidth=.014;c.strokeStyle=k.light;c.stroke();
    mark(c,13,mid,high,r,-.11*sin(t*6),k);break;
   }
   case 14:{ // A red junk rides the crest, rather than another ice projectile.
    for(let j=0;j<3;j++){
     const y=-.12-j*.065;
     c.beginPath();c.moveTo(fromX,y);c.quadraticCurveTo(mid-.5,y-.03,mid-.29,y-.25);
     c.bezierCurveTo(mid-.04,y-.59,mid+.12,y-.53,mid+.2,y-.32);
     c.quadraticCurveTo(mid+.05,y-.44,mid-.004,y-.15);c.lineTo(mid+.13,y);
     c.fillStyle=j%2?k.color:k.light;c.fill();
    }
    mark(c,14,mid-.067,high-.20*lift-.19,.277*scale,.15*sin(t*9),{color:'#b53d35',light:'#ffc673'});break;
   }
   case 15:{
    for(let j=0;j<4;j++)line(c,cx-.34,-.16-.13*j,fly,-.18-.115*j,.14-j*.036,.019+j*.004,k);
    for(let j=0;j<2;j++){
     const x=fly-j*.52;ellipse(c,x,-.22,.168,.168,0,.026,j?k.light:'#ffebf4');
     ellipse(c,x,-.22,.123,.123,0,.009,k.light);
    }
    mark(c,15,fly,-.56,r,-.07,k);break;
   }
   case 17:case 28:{ // Spiral tide versus a nine-bend horizontal river.
    const wave=id===17?.216:.12,turns=id===17?2:4.5,fx=mid,fy=high-wave*sin(turns*pi*f);
    c.beginPath();
    for(let n=0;n<=36;n++){
     const v=n/36,x=fromX+dx*f*v,y=fromY+dy*f*v-wave*sin(turns*pi*f*v);
     if(!n)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.lineWidth=id===17?.14:.093;c.strokeStyle=k.color;c.stroke();c.lineWidth=.021;c.strokeStyle=k.light;c.stroke();
    for(let n=0;n<9;n++){
     const g=f*n/9,x=fromX+dx*g,y=fromY+dy*g-wave*sin(turns*pi*g);
     ellipse(c,x,y,.025+.022*g,.064+.037*g,.16*cos(turns*pi*g),.009,k.light);
    }
    if(id===17){
     const radius=.33*scale;
     mark(c,17,fx,fy,radius,Math.min(.38,-.29*cos(TAU*f)),k);
     for(let j=0;j<3;j++)ellipse(c,fx,fy+.17+j*.088,.34-j*.051,.061,-.088,.011,k.light);
    }else{
     ellipse(c,fx,fy,.32,.34,t*.48,.013,k.light);mark(c,28,fx,fy,r*1.09,t*.8,k);
    }break;
   }
   case 19:{ // Sweep backwards through twelve clock marks.
    const radius=(.29+.13*f)*scale;
    mark(c,19,mid,high,radius,-f*TAU,k);
    for(let j=0;j<12;j++){
     const g=j*pi/6,d=radius*1.04;
     line(c,mid+cos(g)*d,high+sin(g)*d,mid+cos(g)*d*1.14,high+sin(g)*d*1.14,0,j%3?.011:.022,k);
    }break;
   }
   case 21:{ // Two koi exchange places on an inclined loop.
    const a=f*pi*2.5+.38,d=.31*(1-h)+.06;
    ellipse(c,mid,high,d*1.16,d*.8,.12,.013,k.light);
    for(let j=0;j<2;j++){
     const angle=a+j*pi;
     mark(c,21,mid+d*cos(angle),high+d*.75*sin(angle),.197*scale,angle+pi*.5,j?k:{color:'#ee6840',light:'#ffefbc'});
    }break;
   }
   case 22:{
    for(let j=0;j<6;j++){
     const x=cx+span*j/5,d=(.22+.14*(j%3))*ease(p,.265+j*.04,.46+j*.032);
     if(d<.005)continue;
     c.save();c.translate(x,0);c.scale(j%2?-1:1,d);
     c.beginPath();c.moveTo(-.24,0);c.lineTo(-.16,-.58);c.lineTo(-.105,-.62);c.lineTo(-.053,-.98);
     c.lineTo(.066,-.76);c.lineTo(.094,-.38);c.lineTo(.16,-.3);c.lineTo(.22,0);
     c.fillStyle='#42344a';c.fill();c.strokeStyle=k.light;c.lineWidth=.012;c.stroke();
     c.beginPath();c.moveTo(-.24,0);c.lineTo(-.16,-.58);c.lineTo(-.105,-.62);c.lineTo(-.053,-.98);
     c.lineTo(-.03,-.54);c.lineTo(-.095,-.42);c.lineTo(-.06,-.32);c.lineTo(-.11,0);
     c.fillStyle=k.color;c.fill();
     c.beginPath();c.moveTo(-.053,-.98);c.lineTo(-.03,-.54);c.lineTo(-.064,-.17);c.lineTo(.002,-.51);
     c.lineTo(.058,-.32);c.lineTo(.016,-.57);c.fillStyle=k.light;c.fill();
     c.restore();
     for(let i=0;i<3;i++){
      c.save();c.translate(x+(i-1)*.138,-d*(.8+.42*sin(j+i+p*7)));c.rotate(j+i+p*7);
      c.fillStyle=i?k.light:k.color;c.fillRect(-.018,-.018,.036,.036);c.restore();
     }
    }
    mark(c,22,fly,-.5,.367*scale,-.1*lift,k);break;
   }
   case 23:{
    ellipse(c,mid,high,.24*scale,.406*scale,.2,.028,'#ffcc87');
    petals(c,23,mid,high,.56*scale,t*1.5,k,8);
    mark(c,23,mid,high,r,.18*sin(8*t),k,.64+.32*cos(15*t));break;
   }
   case 24:{ // Layered arrow fan converges at a single contact point.
    for(let n=-3;n<=3;n++){
     const g=ease(p,.31+.016*Math.abs(n),hit+.012*Math.abs(n));
     const x=fromX+dx*g;
     if(s.ring){
      if(g<=0)continue;
      const fan=Math.sin(pi*g),y=fromY+dy*g+n*.119*fan;
      line(c,fromX,fromY,x,y,n*.053*lift,.012,k);
      // Narrow luminous barbs follow the direction of travel.
      c.save();c.translate(x,y);c.rotate(Math.atan2(dy+n*.374*Math.cos(pi*g),dx));
      c.scale(Math.min(1,g*10),1);
      c.beginPath();c.moveTo(.058,0);c.lineTo(-.037,-.021);c.lineTo(-.015,0);c.lineTo(-.037,.021);
      c.closePath();c.fillStyle=k.light;c.fill();
      c.beginPath();c.moveTo(-.083,0);c.lineTo(.049,0);
      c.lineWidth=.005;c.strokeStyle='#f4ffce';c.stroke();c.restore();
     }else{
      const y=high+n*.154*(1-g);
      line(c,fromX,fromY+n*.096,x,y,n*.09*lift,.015,k);
      mark(c,24,x,y,.18*scale,-n*.11,k);
     }
    }break;
   }
   case 25:{
    // Thunder pennants rise in the rider's wake alongside the original bolts.
    for(let n=0;n<4;n++){
     const d=ease(p,.28+.06*n,.47+.049*n);
     const x=cx+span*n*.25;
     if(!d)continue;
     line(c,x,-.02,x,-.16-.22*d,0,.01,k);
     mark(c,25,x,-.16-.22*d+.035*sin(t*9+n),.149*scale*d,.15,k);
    }break;
   }
   case 29:{
    for(let j=0;j<5;j++)line(c,fromX,fromY+.041*j,mid,high+(j-2)*.081,sin(t*11+j*.59)*.17,.011,k);
    for(let j=0;j<5;j++){
     const g=(j*.21+p*1.3)%1;
     mark(c,29,fromX+dx*f*g,high-.214*sin(g*TAU+p*7),.073+.021*(j%2),.22*sin(t*6+j),k);
    }
    petals(c,18,mid,high,.493*scale,t,k,8);mark(c,29,mid,high,r*.73,-.06,k);break;
   }
  }
  c.restore();
 }
 return {pose,travel,contact,strikePose,effect,mark,closeRange:a=>profile(a)[5]>.55};
})();
