// Registration points on the two original Rivergate atlases. Head, upper back,
// belt, attacking wrist and supporting wrist, in source pixels for each cel.
const arcade=(()=>{
 const male=[
  [222,50,162,88,207,169,285,97,224,88],
  [647,110,587,133,610,225,751,252,658,183],
  [1156,104,1082,97,1002,151,1203,166,971,135],
  [223,501,164,531,174,631,383,531,161,574],
  [551,457,500,511,574,594,603,477,536,511],
  [1023,492,979,530,1016,613,1162,507,1158,555],
  [125,889,126,966,197,1001,290,989,125,1045],
  [678,1011,604,1043,581,1115,681,1095,630,1216],
  [1037,889,995,937,1054,1006,1135,991,999,835],
  [202,88,145,126,184,213,248,90,205,114],
  [558,97,524,146,548,206,635,25,492,197],
  [962,96,900,112,960,201,1075,145,830,158],
  [1422,218,1362,256,1434,313,1540,247,1312,392]
 ];
 const female=[
  [218,60,171,104,207,172,283,111,188,114],
  [661,166,603,201,596,254,690,228,618,348],
  [1182,117,1104,129,1092,187,1221,170,1008,150],
  [191,469,149,519,181,585,337,508,160,519],
  [558,457,510,498,561,568,617,493,526,494],
  [1022,508,982,537,991,617,1120,522,1124,558],
  [153,881,146,929,221,972,302,934,155,1007],
  [665,989,600,1002,563,1050,657,1067,613,1163],
  [1042,854,1005,903,1051,958,1134,947,1028,786],
  [202,539,155,584,185,656,244,539,203,557],
  [552,532,530,572,544,651,625,458,496,616],
  [967,547,916,578,971,649,1066,589,828,616],
  [1462,667,1408,715,1487,780,1567,714,1315,844]
 ];
 // Rear knee, heel, front knee and heel. A lifted leg must not inherit the
 // standing shin angle or a skirt panel across its front. Source-pixel space.
 const boots=[
  [[142,268,102,338,274,266,275,341],[547,276,502,341,698,268,679,340],
   [985,268,908,324,1111,252,1048,274],[112,693,49,755,309,667,298,749],
   [572,678,554,751,671,530,738,482],[953,675,885,750,1113,676,1144,748],
   [188,1120,129,1176,298,1096,266,1171],[569,1197,532,1162,709,1125,711,1199],
   [998,1115,953,1191,1114,1103,1140,1196],[139,310,94,372,250,308,255,372],
   [536,289,497,357,625,221,594,270],[901,254,969,270,1087,205,1180,196],
   [1399,373,1448,367,1575,339,1673,362]],
  [[146,259,103,329,272,252,284,329],[551,285,539,332,673,273,654,337],
   [1015,253,950,299,1145,247,1099,267],[113,673,66,734,269,636,294,726],
   [574,645,557,724,662,509,734,462],[906,684,854,732,1066,671,1088,727],
   [172,1067,114,1111,297,1036,270,1113],[562,1146,540,1119,703,1060,689,1142],
   [999,1070,962,1135,1091,1069,1126,1142],[146,758,100,837,250,752,268,830],
   [512,729,483,817,624,658,585,710],[888,708,972,701,1088,639,1164,620],
   [1422,837,1493,831,1596,794,1684,831]]
 ];
 function height(female,id){return id===8||id===10?426:id>=9?(female?391:372):(female?355:376)}
 // Elbow of the arm closest to the viewer, used for sleeve occlusion.
 const elbows=[
  [[175,122],[565,192],[1005,103],[128,582],[507,543],[1074,549],[119,1005],[612,1141],[974,885],[229,144],[525,202],[851,134],[1329,335]],
  [[151,142],[609,288],[1054,126],[130,555],[501,536],[1063,554],[146,987],[610,1081],[1015,868],[237,572],[520,620],[864,596],[1355,779]]
 ];
 // Wind-up, step, release, follow-through, alternate normal strike.
 const sequences=[
  [1,2,10,3,11],[9,1,5,9,3],[9,10,7,5,5],[1,10,5,8,4],[7,10,7,1,10],
  [9,8,10,5,5],[1,2,11,4,11],[7,1,3,5,10],[1,10,7,5,3],[9,8,5,1,10],
  [7,12,11,7,4],[9,8,3,5,5],[9,1,5,3,3],[1,12,4,10,12],[9,1,10,5,5],
  [1,2,11,12,4],[9,5,10,8,3],[9,10,5,3,10],[1,4,5,8,5],[9,8,5,9,10],
  [1,2,3,1,5],[9,10,8,5,5],[9,2,12,7,3],[1,8,5,10,10],[1,9,3,5,3],
  [12,10,11,9,10],[7,2,12,3,11],[1,10,8,5,5],[9,8,10,3,10],[9,0,5,3,5]
 ];
 const idle=[0,0,0,0,1,8,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,8,0,0,1,0,0,0];
 // Wind-up, transfer, contact and recovery keys for the hand-painted atlases.
 // Use the actual technique, including the selected trial slot, not attack parity.
 const actions={
  jab:[1,2,3,9],sweep:[9,4,12,1],hunt:[9,10,5,8],stomp:[1,10,7,1],
  ram:[1,2,9,1],anchor:[9,1,3,9],jelly:[1,9,8,5],vortex:[8,5,1,9],
  boomerang:[9,8,3,5],bind:[8,5,7,1],ward:[1,9,5,9],tree:[1,9,8,9],
  blade:[9,8,3,1],rain:[1,9,8,5],blink:[9,2,1,9],guard:[1,0,9,0],
  heat:[1,9,8,9],pulse:[0,9,5,0],snare:[1,9,5,8],volley:[1,2,5,9],
  rush:[1,2,11,1],slice:[9,2,10,3],seed:[9,1,3,0],drones:[1,10,8,3],
  web:[8,5,7,1],heal:[9,0,8,5],spears:[9,1,7,5],armor:[8,0,9,1],
  dart:[9,1,3,5],umbrellas:[1,9,8,5],dome:[9,8,5,9],combo:[1,3,4,9],
  pounce:[1,10,11,7],drum:[8,4,5,1],wall:[1,8,9,5],parry:[1,9,3,9],
  clone:[1,2,8,9],bass:[8,1,7,5],slide:[9,2,12,1],equalizer:[1,9,5,8],
  wave:[9,1,5,9],sail:[1,0,8,3],flock:[1,8,5,0],claw:[1,2,3,1],
  coil:[8,5,9,0],gate:[1,9,8,5],parasol:[9,10,5,8],gears:[8,3,7,1],
  freeze:[8,0,3,9],koi:[1,10,8,3],seal:[1,9,5,0],rays:[1,8,3,9],
  flags:[1,8,10,9],cross:[9,3,12,1],eclipse:[1,9,5,8],lantern:[1,9,3,8],
  note:[9,1,3,0],tremolo:[1,9,5,3],staff:[1,8,9,0]
 };
 const bowActions={arrow:[1,3,3,5],bind:[7,1,3,8],slide:[9,2,3,1],arrows:[9,3,3,9]};
 function frame(a){
  const {d,move:m,p}=a,rest=idle[d.id],q=sequences[d.id];
  if(!m)return rest;
  const keys=!m.ult&&(d.id===24?bowActions:actions)[m.motion];
  if(keys){
   const h=m.impact||.49;
   if(p<h*.12||p>.93)return rest;
   if(p<h*.38)return keys[0];
   if(p<h*.68)return keys[1];
   if(p<h+(1-h)*.24)return keys[2];
   if(p<h+(1-h)*.63)return keys[3];
   return m.protect?rest:9;
  }
  // Archer: plant the leading foot before the projectile starts. The two
  // existing wrist positions in cel 3 define the nock and the bow grip.
  if(d.id===24){
   if(m.ult)return p<.09?rest:p<.24?1:p<.69?3:p<.82?5:rest;
   return p<.09?rest:p<.19?1:p<.60?3:p<.75?5:rest;
  }
  const close=heroMotion.closeRange(a);
  if(m.ult){
   if(d.id===25)return p<.09?1:p<.23?12:p<.31?7:p<.45?10:p<.52?2:p<.73?11:p<.85?9:0;
   if(d.id===8)return p<.08?9:p<.19?10:p<.29?8:p<.7?7:p<.83?1:0;
   // The fan swings through an open palm. The hammer falls at contact,
   // while projectile casters hold their release until the wave passes.
   if(d.id===11)return p<.09?rest:p<.20?9:p<.29?8:p<.675?3:p<.8?5:p<.9?9:rest;
   if(d.id===4)return p<.09?rest:p<.26?7:p<.565?10:p<.77?7:p<.92?1:rest;
   if(d.id===20)return p<.085?rest:p<.25?1:p<.48?2:p<.746?3:p<.865?1:p<.937?9:rest;
   if(d.id===26)return p<.13?rest:p<.235?7:p<.48?2:p<.745?12:p<.84?3:rest;
   return p<.07?rest:p<.23?q[0]:p<.49?q[1]:p<.72?q[2]:p<.83?q[3]:p<.94?(close?1:9):rest;
  }
  const hit=a.attacks%2===0?q[4]:m.pose;
  if(!close){
   // The palm opens as the projectile leaves, without a mid-cast guard or squat.
   const wind=q[0]===1&&rest!==1?9:q[0];
   return p<.065?rest:p<.214?wind:p<.565?hit:p<.737?q[3]:p<.86?9:rest;
  }
  const load=d.heavy?.28:.21;
  return p<.065?rest:p<load?q[0]:p<.364?2:p<.61?hit:p<.76?1:p<.884?9:rest;
 }
 // First normal attack and reactions before alternates and the ultimate.
 // Only prewarm poses a fighter can use. cel() still handles a missing sheet.
 function poses(a){
  const n=a.d.id,q=sequences[n];
  if(n===24)return [0,1,3,9,5,6,7];
  const common=[idle[n],q[0],9,heroMotion.strikePose(a),6,7,1,q[4]];
  if(heroMotion.closeRange(a))common.splice(3,0,2);
  const ultimate=n===25?[12,10,11,0]:n===8?[10,8,0,5]:q.slice(1,4);
  // Prewarm just the opening technique. The other three can share its cells.
  const first=a.cartoon&&actions[dance.profiles[n]?.[0]];
  return [...new Set(common.concat(ultimate,first||[]))];
 }
 function anchors(a,id=a.id){
  const f=a.frames[id],row=(a.female?female:male)[id],scale=206/height(a.female,id);
  return row.concat(boots[+a.female][id],elbows[+a.female][id]).map((v,j)=>(v-f[4+j%2])*scale);
 }
 function build(hero,i){
  const d=actors.design(hero);
  return {hero,d,index:i,dir:i?-1:1,k:d.k,sig:signature(hero,hero.kit),pos:{k:d.k,power:0},joints:{hand:[0,0]},
   female:d.female,n:0,attacks:0,move:null,hit:null,ready:false};
 }
 return {frame,poses,anchors,build,height};
})();
