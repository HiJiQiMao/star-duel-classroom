// Primary attacks for the articulated cast. Coordinates are in the 900×500
// registration frame. X points towards the rival on either side of the screen.
// Keyframes: hips (x,y), chest pitch, A wrist (x,y), B wrist (x,y), twist, gaze.
// Each skill goes through its own preparation and contact pose. Shorter classroom
// attacks use the same keyframes with a different contact time.
const techniques=(()=>{
 const frames={
  1:[ // 深潜 · brace behind the tank, pull a chain, float a jelly, draw a vortex
   [[-10,17,1,7,-12,-20,27,11,-3],[17,14,9,-5,6,20,15,-14,1]],
   [[-8,7,-7,-6,-8,-32,23,16,5],[11,3,5,3,4,26,9,-18,-5]],
   [[-2,7,3,-1,1,-22,19,3,1],[1,-4,-6,6,2,4,-34,-5,-8]],
   [[-3,2,-4,-12,-10,15,-20,-9,-3],[4,17,6,16,4,-23,31,13,5]]
  ],
  2:[ // 苔冠 · circular release, downward roots, open guard, canopy
   [[-7,2,-6,11,-8,-19,28,13,5],[9,4,6,-7,9,14,23,-12,-4]],
   [[-5,1,-4,7,-24,4,-13,-4,-5],[6,16,7,-5,19,-14,38,8,4]],
   [[-5,11,4,23,-9,-24,24,11,3],[0,-3,-4,-14,-24,15,7,-9,-6]],
   [[-6,10,6,-7,0,-12,26,-4,0],[0,0,-6,14,13,-7,-25,7,-9]]
  ],
  4:[ // 磐炉 · free fist and planted hammer hand
   [[-10,9,-6,-21,-13,-4,-5,11,7],[10,8,6,33,-31,3,-4,-18,-5]],
   [[-3,12,5,18,-17,-9,-5,10,1],[0,-3,-6,-13,-20,6,-16,-8,-6]],
   [[-6,4,-6,-15,-7,-5,-25,9,5],[3,18,5,16,12,1,0,-7,6]],
   [[-7,12,2,16,-16,-10,-10,8,-1],[14,12,8,6,-19,13,-15,14,-4]]
  ],
  6:[ // 赤翎 · long arm chains and independently fanned feathers
   [[-7,6,3,34,9,-26,14,7,-3],[8,-6,-5,-10,-23,34,-55,-12,-5]],
   [[-7,16,4,-7,12,-16,0,12,-3],[10,3,5,-19,-18,11,-35,-10,3]],
   [[-4,10,4,12,-7,-21,-18,-11,2],[10,-2,-7,28,19,24,-30,15,1]],
   [[-5,4,-5,-5,-12,10,-18,-8,1],[-6,13,2,47,-15,-29,-37,14,-3]]
  ],
  7:[ // 芽点 · point, dispatch drone, plant the net, welcome pulse
   [[-5,6,-3,-21,16,6,-5,11,5],[8,3,6,22,-8,-6,7,-9,-4]],
   [[-7,7,4,-12,15,-6,0,-9,3],[3,-4,-6,19,-22,10,10,6,-5]],
   [[-1,2,-3,8,-13,1,1,-8,-4],[7,18,8,16,32,-10,9,8,3]],
   [[-3,11,3,-10,21,9,6,8,4],[0,-5,-6,24,-19,-12,-12,-6,-4]]
  ],
  8:[ // 霜脊 · strike, ice spines, plated guard, two-fist slam
   [[-9,10,-8,-11,-4,-20,4,14,2],[12,8,6,4,-15,33,-8,-14,-6]],
   [[-7,1,-4,8,-15,-6,-20,-6,-5],[5,14,7,-8,1,12,32,11,7]],
   [[-4,7,5,19,-20,-13,-9,11,3],[-4,3,-5,8,-31,-17,-24,-3,-3]],
   [[-4,0,-5,-8,-27,-13,-30,-8,-4],[4,19,8,21,15,25,22,10,4]]
  ],
  9:[ // 夜灯 · lead lantern, turn parasol, slip, set ward
   [[-6,6,-4,-20,9,-5,2,8,6],[7,1,5,21,-7,2,-2,-11,-4]],
   [[-2,6,1,-11,12,4,-3,8,1],[0,-1,-6,10,-25,8,-12,-8,-2]],
   [[-7,8,-4,-21,-14,6,5,12,4],[9,1,6,-16,18,1,-3,-16,-4]],
   [[-1,1,-3,-8,-21,2,-5,-8,-3],[1,11,4,8,25,7,8,7,4]]
  ],
  10:[ // 醒狮 · forward knee is already raised at rest
   [[-8,13,-4,5,4,-23,-15,13,2],[9,6,5,-6,9,16,-8,-15,-4]],
   [[-9,16,4,5,13,-17,8,6,4],[10,1,-3,12,-21,9,21,-9,4]],
   [[-3,4,-4,-7,-13,-2,-14,-8,-1],[9,12,4,14,6,16,3,14,-2]],
   [[-3,4,-5,-4,-9,13,9,-7,-2],[-1,16,4,15,14,-30,-13,9,3]]
  ],
  11:[ // 翠屏 · fan blade, twirl, sidestep, screen
   [[-5,7,-4,8,-3,-14,-24,12,3],[6,2,6,-4,0,14,20,-11,-3]],
   [[-7,4,-6,9,9,-21,16,14,4],[7,3,5,-10,-13,13,-14,-16,-5]],
   [[-7,5,-3,-5,7,-32,-24,16,2],[8,6,6,17,-18,5,11,-12,-4]],
   [[-2,4,-2,-8,-15,7,9,-6,2],[-1,9,3,22,-18,-27,-11,8,-5]]
  ],
  12:[ // 青釉 · palm, parry, porcelain echo, seal
   [[-10,7,-5,-27,11,9,-5,12,3],[10,4,5,9,-12,-12,3,-13,-4]],
   [[-5,8,-4,-26,-9,18,-13,14,-3],[9,8,6,10,14,21,-24,-14,1]],
   [[-7,6,4,3,14,-9,-2,-12,1],[1,0,-4,-15,-21,-13,11,15,-8]],
   [[0,3,-2,6,7,4,-9,-5,3],[-5,12,3,-35,17,12,-20,9,-4]]
  ],
  13:[ // 倒带 · bass, skate, toss, downbeat
   [[-3,-1,-4,-10,-26,5,3,-7,-2],[7,15,6,13,25,-6,4,11,4]],
   [[-10,11,6,-5,7,-2,5,7,-1],[8,4,-8,12,-15,7,0,-16,4]],
   [[-4,8,3,-15,14,8,4,-6,1],[3,-4,-4,16,-38,-8,-4,10,-6]],
   [[-4,6,-5,-16,4,2,2,8,7],[4,10,5,15,-15,19,13,-8,-2]]
  ],
  14:[ // 听潮 · planted on the anchor
   [[-8,8,-6,-10,5,-5,-6,8,-1],[9,6,6,28,-20,7,-5,-15,-2]],
   [[-6,9,-5,-13,-9,-13,-17,14,4],[9,1,5,13,-11,14,-6,-17,-4]],
   [[-6,6,4,16,-9,-5,-5,-5,3],[0,-2,-6,-8,-27,4,-19,7,-6]],
   [[-4,4,3,25,-17,-8,-10,8,-2],[-2,13,-4,-14,-3,2,0,-12,1]]
  ],
  15:[ // 弯月 · runner's tuck, deflection, shoulder volley and heat
   [[-10,13,4,-12,8,-15,6,8,1],[13,8,8,22,-19,-8,-9,-12,-6]],
   [[-6,8,-4,-1,-22,11,15,9,-3],[9,6,5,29,7,9,-13,-11,2]],
   [[-7,4,4,-5,7,-3,13,8,-5],[-2,1,-7,11,9,-12,-14,-10,6]],
   [[-3,12,4,-12,-14,17,-12,9,1],[0,-4,-5,18,-7,-19,8,-9,-5]]
  ],
  16:[ // 折金 · launch, raised sleeve, gather birds, cloud terrace
   [[-7,6,-4,10,-2,-17,11,-7,2],[5,3,5,-5,7,12,-9,11,-5]],
   [[-5,7,4,6,17,-14,23,13,4],[8,2,-5,-11,-21,11,-23,-15,-4]],
   [[-4,6,-3,-7,-11,14,-6,-8,-1],[0,5,4,24,7,-28,17,11,-4]],
   [[-2,9,3,13,5,-13,8,9,4],[0,-3,-4,-12,-13,18,22,-10,-6]]
  ],
  17:[ // 沧泷 · claw, coiling guard, ground wave, gate
   [[-8,11,-6,7,11,-28,-9,14,4],[15,7,8,-10,-12,20,-31,-16,-3]],
   [[-1,1,-6,-7,-15,10,-9,-11,-4],[-4,12,4,21,18,-28,-26,16,2]],
   [[-6,3,-4,7,-11,-11,-26,7,-2],[5,17,6,-10,26,13,12,-8,5]],
   [[-6,9,3,11,13,-10,8,12,2],[1,0,-6,-11,-7,6,-33,-12,-6]]
  ],
  18:[ // 绯雨 · pin, parasol, light feet, shield
   [[-5,8,-4,-3,6,-19,5,7,1],[6,2,4,4,-7,15,-16,-11,-4]],
   [[-7,3,-6,-12,-11,-19,-7,16,3],[9,3,6,10,-8,12,8,-17,-6]],
   [[-7,6,-4,13,6,-11,7,-10,3],[6,-1,4,-10,-9,6,-24,15,1]],
   [[-4,4,-3,-9,-8,7,3,7,2],[1,14,5,10,9,-17,-16,-6,-5]]
  ],
  19:[ // 子时 · suspend time, jump, gear drop, stop
   [[-5,8,3,-14,14,6,-11,7,1],[2,0,-4,8,-19,13,9,-7,-5]],
   [[-6,4,-6,-16,-7,13,5,11,1],[8,3,4,-5,16,-3,-13,-9,3]],
   [[-3,0,-3,-6,-19,6,-9,6,-2],[5,10,6,14,23,-3,10,-8,6]],
   [[-4,2,3,10,9,-5,3,-5,-4],[-2,4,-2,-23,-4,15,-19,6,1]]
  ],
  20:[ // 燕照 · rising cut, low dash, guard, point and lift
   [[-8,9,-6,-9,10,9,-7,14,3],[12,3,6,27,-21,-7,-8,-16,-5]],
   [[-9,13,4,-11,5,8,0,8,-4],[14,9,8,-13,-10,17,-11,-12,-5]],
   [[-6,6,-3,-4,-8,7,11,-7,-1],[-2,9,3,18,-28,-12,-19,12,-4]],
   [[-1,12,5,8,14,-7,-8,8,6],[6,0,-5,13,-15,14,-16,-10,-6]]
  ],
  21:[ // 汐珑 · moon blade, rising koi, flowing guard, moon wheel
   [[-7,6,-4,11,-6,-19,8,12,4],[7,4,6,-9,6,10,29,-14,-4]],
   [[-4,8,4,-6,13,-16,22,9,2],[4,-4,-5,14,-24,10,-9,-8,-6]],
   [[-2,8,3,19,-8,-15,19,11,3],[0,0,-4,-10,-8,13,3,-7,-5]],
   [[-3,6,6,10,-18,-23,17,-11,3],[1,2,-6,-6,9,3,24,13,-7]]
  ],
  22:[ // 岳垒 · the shield and left arm move on a shared hinge
   [[-9,11,-5,-8,-12,-10,-17,12,5],[12,8,7,-5,5,21,-6,-11,-3]],
   [[-1,1,-4,9,-17,-5,-26,-6,-5],[1,15,4,15,6,6,8,7,4]],
   [[-8,6,-5,12,-13,1,-13,-9,6],[3,19,6,-12,14,12,-1,11,4]],
   [[-5,3,3,-9,8,8,4,6,1],[0,5,-4,18,-21,-9,-19,-9,-2]]
  ],
  23:[ // 绮罗 · mirror step, aimed reflection, butterfly snare, round guard
   [[-8,6,-5,-26,-7,7,8,15,3],[9,1,5,10,7,12,-14,-17,-4]],
   [[-5,4,-2,-13,8,11,-7,7,4],[5,-1,4,19,-19,-3,11,-8,-5]],
   [[-6,7,-4,-18,13,11,-16,11,3],[8,5,5,11,13,-14,7,-15,-3]],
   [[-2,6,3,7,12,-8,7,-5,4],[0,4,-5,-9,-26,14,-11,7,-3]]
  ],
  24:[ // 竹翎 · draw hand B and bow hand A
   [[-8,6,-3,9,-4,-26,-7,-8,3],[3,2,2,0,-3,12,-2,11,-2]],
   [[-4,10,4,-4,28,-6,12,9,5],[-6,0,-5,9,-17,-19,-11,-11,-4]],
   [[-7,10,5,-4,-12,-9,-7,8,-4],[4,13,-5,-14,14,7,7,-11,3]],
   [[-5,3,-2,4,-13,-10,-10,-6,-5],[5,2,4,9,8,12,6,7,-4]]
  ],
  25:[ // 云骁 · keep the top of the pennant attached to the staff
   [[-8,9,-4,-8,-11,8,4,10,4],[11,7,6,16,-8,-10,-11,-12,-4]],
   [[-6,8,-5,-12,-7,-9,-5,16,4],[8,4,6,11,-3,13,6,-16,-6]],
   [[-3,9,4,-6,0,5,5,6,1],[1,-3,-5,4,-26,6,-14,-6,-6]],
   [[-4,5,-4,8,-10,-5,8,-6,4],[-1,11,4,-10,-6,15,-9,9,-2]]
  ],
  26:[ // 暮鸦 · dash, cross cut, shadow, eclipse
   [[-10,13,4,-9,9,-8,6,12,-3],[13,5,7,21,-18,-20,-8,-16,-6]],
   [[-7,5,-5,14,-14,-6,1,-11,5],[9,16,7,11,13,18,29,14,3]],
   [[-7,7,6,15,11,-8,-9,15,-4],[-3,3,-7,-14,-11,7,8,-18,4]],
   [[-4,9,3,18,-13,-19,7,11,3],[1,1,-5,-8,-18,17,-13,-14,-6]]
  ],
  27:[ // 灯晚 · offer, spin, lift, blessing
   [[-7,5,-4,-19,9,9,5,9,3],[8,1,5,12,-13,-6,6,-7,-4]],
   [[-7,7,5,-21,14,11,12,16,3],[6,0,-6,14,9,-5,-11,-17,-3]],
   [[-5,7,4,-9,12,6,8,6,3],[-2,-3,-6,-6,-26,8,-8,-9,-6]],
   [[-3,5,-4,-12,-13,11,-6,-8,4],[4,3,5,16,16,-8,15,10,-5]]
  ],
  28:[ // 沧衡 · claw, wrap, pressure, scale guard
   [[-9,9,-6,-29,11,14,-8,13,4],[13,6,8,14,6,-11,-7,-13,-4]],
   [[-1,2,-4,7,-12,-12,-14,-11,-4],[-2,9,4,-21,17,21,-22,12,4]],
   [[-6,2,-4,-12,-18,6,-19,-7,-4],[5,16,6,6,26,-3,13,10,5]],
   [[-3,6,4,11,6,-4,7,9,1],[-3,8,-4,-29,-17,11,-26,-8,-5]]
  ],
  29:[ // 桃弦 · pluck, tremolo, flower rain, chord
   [[-4,5,-4,-6,-8,3,-4,4,3],[5,3,6,10,11,-3,5,-7,-5]],
   [[-4,3,3,5,7,-8,-5,6,3],[2,1,-5,-5,-13,7,6,-8,-5]],
   [[-3,7,-4,-9,11,4,7,8,4],[6,4,5,9,-9,-7,-13,-8,-4]],
   [[-2,6,4,6,-9,-8,0,6,4],[0,2,-4,-8,9,8,-8,-5,-5]]
  ]
 };
 const {sin,PI}=Math;
 const beats=(t,a,b)=>{const k=Math.max(0,Math.min(1,(t-a)/(b-a)));return k*k*(3-2*k)};
 const windowAt=(t,a,b,c,d)=>beats(t,a,b)-beats(t,c,d);
 // A single virtual contact at 60%. Casts with very different durations keep
 // their own game clock. No animation or audio schedules an independent hit.
 function basic(h,m,p,recoil=0){
  const slot=m?.skill,keys=frames[h]?.[slot];
  if(!keys||m.ult)return null;
  const hit=m.impact>0&&m.impact<1?m.impact:.49;
  const t=p<hit?.6*p/hit:.6+.4*(p-hit)/(1-hit);
  const v=m.motion;
  const slow=m.protect||v==='jelly'||v==='tree'||v==='flock';
  const impulse=windowAt(t,0,.24,slow?.24:.31,slow?.54:.51);
  const strike=windowAt(t,slow?.245:.31,slow?.58:.557,slow?.733:.653,.988);
  const land=windowAt(t,.51,.6,.632,.773),settle=windowAt(t,.655,.761,.811,1);
  // Rotation leads the wrist by one beat during the transfer of weight.
  const arc=windowAt(t,.23,.415,.443,.6);
  const [a,b]=keys,at=i=>a[i]*impulse+b[i]*strike;
  const lean=at(2)+arc*b[2]*.32-settle*b[2]*.24;
  const twist=at(7),ax=at(3),ay=at(4),bx=at(5),by=at(6);
  const z={weight:1,x:at(0)-settle*b[0]*.29-recoil*6,y:at(1)+settle*(slow?1:4)+recoil*4,
   lean:lean-recoil*5,roll:-lean*.31-.11*twist,head:at(8)-lean*.33,yaw:twist*.011,
   A:[ax,ay,twist,ay*.27],B:[bx,by,-twist,-by*.27],wind:lean*.4-2.4*arc+2*settle,
   alt:0,fanOut:0,sendDrone:0,opacity:1};
  if(v==='stomp'){
   const knee=windowAt(t,.04,.25,.37,.592);
   z.R=[-6*knee,-18*knee,6*knee,5*knee];z.y+=4*land;z.head+=4*settle;
  }
  if(v==='sweep'||v==='blade'||v==='boomerang'||v==='cross'){
   z.A[1]+=12*arc;z.B[1]-=15*arc;z.yaw+=.068*arc;z.wind-=3*strike;
  }
  if(v==='blink'||v==='clone'){
   z.alt=.041*arc;z.opacity=1-.43*arc;z.wind-=3.6*arc;
  }
  // Fixed equipment uses an actual solved wrist for translation and a single
  // pivot for rotation. In particular, the pennant never slides off its staff.
  const hinge=(load,pass,hold)=>load*impulse+pass*arc+hold*strike;
  switch(h){
   case 1:
    z.tank=[0,0,-3*impulse+3*strike];z.A[0]-=.54*z.x;
    if(slot===1)z.B[1]-=23*arc;
    if(slot===2)z.B[0]+=9*arc;
    break;
   case 2:
    z.seed=[7*strike,(slot===1?-7:-13)*strike,12*arc+4*strike];z.wind-=3*arc;
    if(slot===0)z.B[0]+=11*arc;
    break;
   case 4:
    z.grip=hinge(1.3,-1.5,slot===3?-3.1:.5);z.A[1]-=slot===0?14*arc:0;
    if(slot===3)z.y+=4*sin(PI*t*6)*strike;
    break;
   case 6:
    z.fanOut=slot===3?1.18*impulse-1.35*strike:slot===1?-.9*impulse-1.12*strike+1.25*settle:-.92*impulse+1.48*strike;
    if(slot===2){
     z.alt=.057*arc;z.A[1]-=35*arc;z.B[1]+=22*arc;z.lean+=7*arc;
     z.R=[7*arc,-23*arc];z.L=[-7*arc,-26*arc];
    }
    break;
   case 7:
    z.sendDrone=slot===1?.73*strike-.16*impulse:slot===2?-.18*strike:slot===3?.14*strike:.35*strike;
    if(slot===1)z.B[1]-=21*arc;
    break;
   case 8:
    z.ice=[-4*impulse,-7*strike,hinge(-4,3,5)];
    if(slot===3)z.A[1]-=19*arc;
    break;
   case 9:
    z.light=[0,0,hinge(-13,slot===1?23:11,slot===3?-8:15)-18*settle];break;
   case 10:{
    const step=sin(6*PI*t)*(impulse+strike);
    z.lion=[0,0,hinge(-4,5,slot===1?7:-3)];
    if(slot===0){z.lean-=6*arc;z.A[0]+=19*arc;z.B[1]+=12*arc}
    if(slot===1){z.R=[16*strike,-12*arc+13*strike,4*arc,7*strike];z.y+=6*settle}
    if(slot===2){z.y+=4*step;z.R=[7*step,-13*step,0,-7*step]}
    break}
   case 11:
    z.fan=[0,0,slot===1?hinge(-12,18,-14):slot===2?hinge(-14,2,12):slot===3?hinge(7,3,-15):hinge(-13,11,16)];break;
   case 12:
    z.porcelain=[0,0,hinge(-5,5,slot===0?9:-5)];
    if(slot===1)z.B[0]+=11*land;
    break;
   case 13:{
    const beat=sin(8*PI*t)*(impulse+strike);
    z.cassette=[0,0,hinge(-12,9,14)+5*beat];z.head+=3*beat;
    if(slot===1)z.L=[16*strike,-16*arc,6*arc,-10*arc];
    if(slot===3||slot===0){z.y+=4*beat;z.A[1]+=8*beat}
    break}
   case 14:
    z.grip=slot===1?hinge(3,1,-4):hinge(1,0,-1);z.R=[z.B[0]*.42,z.B[1]*.4];break;
   case 15:
    z.helmet=[0,0,hinge(-6,3,9)];
    if(slot===0)z.R=[-10*arc,-13*arc,0,-4*arc];break;
   case 16:
    z.crane=[(slot===0?11:4)*strike,-8*arc,hinge(-7,7,11)];z.wind+=3*strike;break;
   case 17:
    z.water=[3*strike,0,hinge(-5,6,7)];
    if(slot===1)z.B[1]-=15*arc;break;
   case 18:
    z.parasol=[0,0,slot===1?hinge(-8,10,6):slot===3?hinge(-3,2,9):hinge(-4,4,-5)];
    if(slot===2)z.alt+=.033*settle;break;
   case 19:
    z.watch=[0,0,hinge(13,-20,slot===3?0:-13)+15*settle];break;
   case 20:
    z.sword=[0,0,slot===0?hinge(-6,-11,13):slot===2?hinge(-5,3,9):hinge(-3,7,-5)];
    if(slot===3)z.A[0]-=12*arc;
    break;
   case 21:
    z.koi=[6*strike,-5*arc,hinge(-5,7,10)];
    if(slot===1){z.alt=.075*arc;z.R=[10*strike,-14*arc]}
    break;
   case 22:
    z.grip=slot===0?hinge(-6,-1,6):slot===3?hinge(2,1,-9):hinge(-3,0,2);break;
   case 23:
    z.mirror=[0,0,hinge(-11,12,slot===3?-9:7)];
    if(slot===0)z.L=[14*arc,-17*arc,5*arc,8*arc];break;
   case 24:{
    const draw=slot===3?windowAt(t,.045,.11,.145,.227)+windowAt(t,.21,.29,.316,.402)+windowAt(t,.382,.475,.51,.56):0;
    z.B[0]-=draw*19;z.A[0]+=draw*5;z.lean-=draw*2.8;
    z.bow=[0,0,slot===1?hinge(7,-3,-6):hinge(-3,0,3)-3*draw];
    break}
   case 25:
    z.grip=slot===1?hinge(-6,6,9):slot===0?hinge(-2,3,6):slot===2?hinge(3,-2,0):hinge(2,3,-4);
    z.flag=[0,0,hinge(-2,4,2)];break;
   case 26:
    z.knife=[0,0,hinge(-9,12,slot===1?-11:11)];
    if(slot===0)z.B[1]+=20*arc;break;
   case 27:
    z.lantern=[0,0,hinge(-12,slot===1?21:10,slot===0?11:-12)+11*settle];
    if(slot===1){z.alt=.05*arc;z.R=[9*strike,-11*strike,0,9*arc];z.wind+=4*strike}
    break;
   case 28:
    z.wind-=4*strike;if(slot===1)z.A[1]-=16*arc;break;
   case 29:{
    const pluck=sin(t*PI*(slot===1?23:11))*(slot===3?impulse:impulse+strike);
    z.A[0]+=5*pluck;z.A[1]+=4*pluck;z.B[1]+=slot===1?7*pluck:0;
    z.pluck=[0,0,9*pluck-7*land];z.lute=[0,0,hinge(2,-1,slot===3?-6:3)];break}
  }
  return z;
 }
 // Short, non-scoring defensive reaction. Shift the shoulders in anticipation
 // of the opponent's hit without playing a second attack or moving the feet.
 const guardSlots=[0,3,2,3,1,1,3,0,2,3,3,3,3,3,3,1,2,1,3,3,2,3,3,3,2,3,3,2,3,3];
 function brace(h,z,k){
  if(!k)return z;
  const [,pose]=frames[h][guardSlots[h]];
  z.x-=4*k;z.y+=6*k;z.lean+=k*(h===22?5:3);z.head-=k*4;z.wind+=1.4*k;
  z.A=[k*pose[3]*.64,k*pose[4]*.61,4*k,0];
  z.B=[k*pose[5]*.64,k*pose[6]*.61,-4*k,0];
  z.grip=(h===22?-4:0)*k;
  if(h===6)z.fanOut=-.82*k;
  return z;
 }
 return {basic,brace};
})();
