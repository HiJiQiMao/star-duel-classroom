// Vendored full 30-hero layered skeletal + WebGL2 skinning rig engine from workshop
// Keep the rig engine isolated from the game's globals.
const workshopRig = (() => {
  const { sin, cos, PI, atan2, hypot } = Math, TAU = PI * 2, rad = PI / 180;
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = t => (t = clamp(t), t * t * (3 - 2 * t));
  const ease = (p, a, b) => smooth((p - a) / (b - a));
  const bell = (p, a, b, d, e) => ease(p, a, b) - ease(p, d, e);
  let c = null, b = 220, liteMode = false, readyArt = null, master = null;
  const shape = false, bones = false;
  const fxOn = () => !liteMode;
  function bitmap(w, h) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; }
  function pivot(x, y, r) { c.translate(x, y); c.rotate(r); c.translate(-x, -y); }
  function oval(x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
  function glow(x, y, rx, ry, col, alpha = 1) {
    c.save(); c.translate(x, y); c.scale(1, ry / Math.max(1, rx)); c.globalAlpha *= alpha;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
  }
  const restParts = Object.create(null);
  let restBound = false, twinsBound = false;
  function bindTiles(map) {
    if (!readyArt || !readyArt.naturalWidth) return;
    for (const [key, def] of Object.entries(map)) {
      const [x, y, w, h, d] = def;
      const tile = bitmap(w, h), ctx = tile.getContext("2d");
      ctx.translate(-x, -y); if (d) ctx.clip(new Path2D(d));
      ctx.drawImage(readyArt, x, y, w, h, x, y, w, h);
      restParts[key] = { tile, x, y };
    }
    restBound = true;
  }
  function piece(key, x = 0, y = 0, angle = 0, dx = 0, dy = 0) {
    const part = restParts[key]; if (!part) return;
    c.save(); c.translate(x + dx, y + dy); if (angle) c.rotate(angle);
    c.drawImage(part.tile, part.x - x, part.y - y); c.restore();
  }
  function bone(x, y, angle, body) { c.save(); pivot(x, y, angle); body(); c.restore(); }
  function marker(local, x, y) { const pt = local.inverse().multiply(c.getTransform()).transformPoint({ x, y }); return [pt.x, pt.y]; }
const add=(v,w)=>[v[0]+w[0],v[1]+w[1],v[2]+w[2]],sub=(v,w)=>[v[0]-w[0],v[1]-w[1],v[2]-w[2]],mul=(v,k)=>[v[0]*k,v[1]*k,v[2]*k];
const dot=(v,w)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2],mag=v=>Math.sqrt(dot(v,v)),norm=v=>mul(v,1/Math.max(1e-9,mag(v)));
const angle=(p,q)=>atan2(q[1]-p[1],q[0]-p[0]),len2=(p,q)=>hypot(q[1]-p[1],q[0]-p[0]);
function turn(v,p,q,r,yaw=0){
 const [x,y,z]=sub(v,p),w=x*cos(yaw)+z*sin(yaw);
 return add(q,[w*cos(r)-y*sin(r),w*sin(r)+y*cos(r),z*cos(yaw)-x*sin(yaw)])
}
// Two spheres meet on a circle. The reference bend of the limb picks a unique point on it.
// Reference joints are immutable. Cache only bind-pose data, never animated positions.
const limbRest=new WeakMap(),linkRest=new WeakMap();
function ik(ref,base,target){
 let rest=limbRest.get(ref);
 if(!rest){
  const [p,k,q]=ref,one=sub(k,p),axis=norm(sub(q,p));
  rest={a:mag(one),d:mag(sub(q,k)),pole:sub(one,mul(axis,dot(one,axis)))};
  limbRest.set(ref,rest);
 }
 const {a,d,pole}=rest,delta=sub(target,base),distance=mag(delta),dir=mul(delta,1/Math.max(1e-9,distance));
 const radius=Math.min(a+d-.01,Math.max(Math.abs(a-d)+.01,distance));
 const center=(a*a-d*d+radius*radius)/(2*radius);
 const bend=norm(sub(pole,mul(dir,dot(pole,dir))));
 const elbow=add(add(base,mul(dir,center)),mul(bend,Math.sqrt(Math.max(0,a*a-center*center))));
 return [base,elbow,add(base,mul(dir,radius))];
}

// Rectangles and paths use sheet coordinates. Overlap is confined to covered seams.
const restMap={
 moonHair:[8,85,402,344,'M8 85 H344 L397 117 L376 182 L309 232 L265 277 L256 335 L237 427 H8Z'],
 moonHead:[278,10,203,212,'M278 11 H481 V189 L425 187 L417 204 L375 177 L350 180 L344 132 L290 133Z'],
 moonBack:[225,218,157,241,'M316 233 L361 241 L381 362 L365 400 L344 457 L232 443 L232 295Z'],
 moonTunic:[257,169,246,260,'M357 171 L397 194 L420 180 L448 212 L489 230 L476 364 L475 402 L364 410 L362 375 L333 370 L348 356 L352 273 L281 270 L266 226Z'],
 moonBelt:[345,349,142,107,'M370 373 L470 362 L479 409 L421 445 L363 445 L359 410Z'],
 moonUpper:[424,214,144,213,'M431 216 L482 228 L491 282 L504 300 L530 319 L551 326 L561 421 L484 426 L453 362Z'],
 moonCuff:[487,233,68,111,'M504 245 L540 241 L553 325 L537 341 L496 334 L491 307Z'],
 moonHand:[487,140,65,124,'M489 140 H552 L546 237 L538 252 L505 252 L488 222Z'],
 moonTrain:[2,404,404,519,'M2 461 L276 465 L333 450 L380 411 L399 426 L306 547 L285 747 L188 916 H2Z'],
 moonLayer:[26,392,478,542,'M363 411 L472 397 L499 502 L478 699 L462 706 L432 526 L404 646 L344 784 L292 884 L213 929 L123 913 L38 900 L45 743 L127 652 L185 578 L239 568 L336 477Z'],
 moonFront:[122,403,359,432,'M371 420 L460 404 L476 488 L386 679 L325 747 L270 810 L143 819 L166 725 L252 666Z'],
 moonFoot:[279,516,140,502,'M289 582 L410 525 L382 800 L407 974 L416 1012 H288Z'],
 moonStride:[353,399,193,610,'M444 411 L477 407 L520 615 L467 820 L468 913 L543 970 L542 999 L401 988 L387 835 L354 819Z'],
 budHair:[1086,67,399,249,'M1096 86 L1482 70 V312 H1244 L1191 266 L1149 221 L1101 181Z'],
 budCrown:[992,1,283,223,'M992 2 H1275 L1256 96 L1182 124 L1137 148 L1125 202 L1085 217 L1010 203Z'],
 budCore:[984,186,218,251,'M1063 192 L1111 196 L1143 229 L1195 245 L1160 341 L1166 420 L1063 427 L1044 335 L1022 284 L985 247Z'],
 budRuff:[939,202,136,178,'M972 207 L1055 214 L1067 251 L1023 274 L961 301 L940 274Z M1001 322 L1034 290 L1057 350 L1000 378 L960 378Z'],
 budRuff2:[1122,204,133,137,'M1137 220 L1178 216 L1232 267 L1250 326 L1203 312 L1167 282 L1127 261Z'],
 budArm:[882,249,161,112,'M899 314 L974 286 L1027 257 L1038 280 L944 354 L897 346Z'],
 budWrist:[827,248,115,98,'M834 280 L854 254 L925 297 L918 338 L896 344Z'],
 budPalm:[738,210,129,88,'M742 218 L855 214 L857 266 L842 286 L750 285Z'],
 budArm2:[1151,260,133,127,'M1158 266 L1201 298 L1281 347 L1275 384 L1194 374 L1154 319Z'],
 budWrist2:[1242,330,138,65,'M1268 342 L1368 351 L1367 383 L1257 389 L1259 363Z'],
 budPalm2:[1340,310,146,83,'M1355 356 L1371 317 L1478 321 L1479 388 L1351 380Z'],
 budTrain:[1083,372,452,463,'M1105 381 L1161 387 L1220 435 L1533 397 V834 L1157 832 L1092 682Z'],
 budCape:[1156,389,377,262,'M1162 398 L1277 429 L1494 402 L1531 605 L1491 635 L1455 615 L1384 578 L1266 554 L1209 512Z'],
 budTail:[908,362,223,358,'M1064 368 L1106 394 L1122 464 L1033 550 L1025 660 L1014 697 L911 646 L919 428Z'],
 budFar:[986,420,189,500,'M1053 442 L1166 497 L1112 721 L1012 918 L984 894 L999 801 L1027 727 L1062 693Z'],
 budLeg:[986,429,145,562,'M1020 471 L1085 442 L1101 586 L1102 665 L1081 704 L1046 884 L1041 977 L995 986 L1006 916 L1032 752 L1012 707 L1054 630Z'],
 budBelt:[988,336,265,285,'M1055 348 L1135 344 L1160 380 L1207 458 L1250 613 L1193 614 L1146 575 L1102 524 L1062 465 L1000 475 L1013 420Z']
};
function blink(t,a,focus){
 const q=(t+1.13*a.side)%4.33;
 return Math.max(focus,bell(q,2.11,2.183,2.23,2.324),a.recoil*.94)
}
function eye(x,y,width,height,angle,lid,dark){
 c.save();c.translate(x,y);c.rotate(angle);
 const shade=c.createLinearGradient(0,-height,0,height);
 shade.addColorStop(0,dark?'#6c3929':'#875039');shade.addColorStop(1,dark?'#bf7956':'#dc9a78');
 c.fillStyle=shade;c.globalAlpha*=lid;
 c.beginPath();c.ellipse(0,0,width,height,0,0,TAU);c.fill();
 c.beginPath();c.moveTo(-width,0);c.quadraticCurveTo(0,(2*lid-1)*height,width,.35);
 c.strokeStyle='#331817';c.lineWidth=1.45;c.stroke();c.restore()
}
function drawStance(a,t){
 const lunar=a.id===0,o=lunar?[396,1000,975,1]:[1108,974,970,-1],k=b*(lunar?1.026:.948)/o[2],d=a.dir*o[3];
 const base=c.getTransform(),m=a.pose;
 c.save();c.translate(a.x,a.y);c.scale(k*d,k);c.translate(-o[0],-o[1]);
 let hand,aux;
 const R=a.recoil,{wind:w,drive:f,reach:q,power,j}=m,A=a.flourish,B=sin(2.58*t+a.side*.68),S=sin(t*1.87-a.side),V=sin(t*2.17-1.36+a.side),g=sin(t*3.02+.43),attack=!!a.move;
 if(lunar){
  const sweep=j===1,dash=j===2,thrust=j===0,slip=j===3,raise=j===4;
  const step=thrust?f:dash?f*.92:slip?-.63*f:0,waist=5*B-w*22+f*(dash?53:sweep?11:slip?-31:raise?6:36)-R*17+q*8;
  const low=4*S+20*w+step*36+10*R+q*11,lean=.021*S-.074*w+f*(sweep?.019:dash?.205:slip?-.17:raise?-.097:.148)-.124*R+.069*q+.045*A;
  piece('moonStride',444,500,-.185*step+.012*S,waist*.55,-4*step);
  piece('moonFoot',338,721,.133*step+.01*w,waist*.11,-1.5*step);
  piece('moonTrain',386,433,.055*V+.114*step-.033*R+.023*A,waist*.74,low*.58);
  piece('moonLayer',403,410,.021*S+.089*step+.025*w+.02*R,waist*.78,low*.63);
  piece('moonFront',388,422,.019*g+.09*step+.03*w,waist*.83,low*.55);
  c.save();c.translate(waist,low);pivot(415,390,lean);
  piece('moonHair',375,144,.079*V+.033*S+.158*step-.053*w+.06*A-.112*R);
  piece('moonBack',324,253,.025*g+(sweep?.284:slip?-.148:.077)*f-.077*w-.052*R);
  const up=.028*B-.075*A+.196*w-(sweep?.923:dash?.68:slip?-.12:raise?1.08:.47)*f+(raise?-.07:.348)*q+.116*R;
  const elbow=.04*S+.111*A-.16*w+(sweep?1.09:dash?1.946:slip?.19:raise?1.27:1.74)*f+(raise?-.11:.81)*q-.051*R;
  bone(465,260,up,()=>{
   piece('moonUpper');
   bone(521,318,elbow,()=>{
    piece('moonCuff');
    bone(523,246,.041*S+.12*A-.13*w-(sweep?.066:.194)*f-.14*q,()=>{
     piece('moonHand');hand=marker(base,516,153)
    })
   })
  });
  piece('moonTunic');piece('moonBelt',416,389,-lean*.36,0,-.19*low);
  bone(393,178,.023*B-.40*lean+.069*A+.034*w-.04*R-(raise?.145*f:0),()=>{
   piece('moonHead');const lid=blink(t,a,Math.max(0,A*1.55-.57));
   if(lid>0){eye(434,130.2,7.7,4.6,.12,lid,false);eye(453,133,2.5,2.8,-.09,lid,false)}
  });
  c.restore()
 }else{
  const drop=j===1,call=j===2;
  const dx=5*S-19*f+11*w+19*R,dy=3*B+4*w+(drop?12:-2)*f+7*R;
  const lean=.022*S+.032*A+.09*w+(call?.033:drop?-.138:-.094)*f+.168*R;
  piece('budTrain',1154,425,-.068*V-.113*f-.053*power-.04*A,dx*.69,dy);
  piece('budCape',1177,435,-.043*S-.12*f-.046*A,dx*.67,dy);
  piece('budTail',1096,395,.033*V-.072*f+.061*q,dx,dy);
  piece('budFar',1093,494,-.037*B-.066*A-.098*f,dx,dy);
  piece('budLeg',1078,505,.033*S+.042*V+.05*f,dx,dy);
  c.save();c.translate(dx,dy);pivot(1106,383,lean);
  piece('budHair',1115,145,-.096*V-.03*B-.12*f+.046*w-.045*A+.12*R);
  const back=-.086*B-.285*A+.215*w-(call?.695:drop?.37:.211)*f-.11*q+.15*R;
  bone(1160,276,back,()=>{
   piece('budArm2');bone(1268,363,.073*V-.19*A-.28*w-(call?.268:.06)*f+.13*q,()=>{
    piece('budWrist2');bone(1355,366,.071*S+.097*A+.26*f,()=>{
     piece('budPalm2');aux=marker(base,1401,354)
    })
   })
  });
  piece('budRuff',1022,270,-.03*V+.035*f);
  piece('budCore');piece('budBelt',1102,379,-.66*lean-.019*V);
  piece('budRuff2',1152,242,.043*S-.066*f);
  bone(1082,192,.031*B-.47*lean+.034*A-.06*f+.081*R,()=>{
   piece('budCrown');const lid=blink(t,a,0);
   if(lid>0){eye(1049.6,145,8,4.8,-.26,lid,true);eye(1028.6,150.2,3.7,3.2,.12,lid,true)}
  });
  const up=.085*B+.236*A+(drop?.375:-.356)*w+(call?.754:drop?-.576:.373)*f+.207*q-.251*R;
  const elbow=.075*V-.11*A+.136*w+(call?-.55:drop?-.44:-.812)*f+.24*q+.18*R;
  bone(1019,277,up,()=>{
   piece('budArm');bone(912,320,elbow,()=>{
    piece('budWrist');bone(848,271,-.105*S+.085*A-.042*w+(drop?-.44:.357)*f-.27*q,()=>{
     piece('budPalm');hand=marker(base,813,249)
    })
   })
  });
  c.restore()
 }
 c.restore();a.otherHand=aux;return hand
}

// X/Y refer to the new atlas at 1665 × 945. Z encodes the designed bend and depth.
const guards=[
 {name:'赤翎',tint:'#ff673a',base:[489,927],pelvis:[458,502,0],chest:[624,392,0],neck:[698,335,19],
  legA:[[409,523,69],[277,716,158],[114,794,80]],
  legB:[[486,552,-50],[687,595,40],[656,808,-15]],
  armA:[[586,342,86],[405,372,148],[277,411,88]],
  armB:[[714,410,-49],[782,530,-61],[881,641,30]],
  eyes:[[776,264,7,3.2,.26],[799,270,3,2.65,-.23]],
  masks:{
   feather1:'M289 0H429L467 64 411 49 486 107 583 225 539 197 420 88Z',
   feather2:'M480 13L578 129 610 222 588 247 544 161 508 88Z',
   feather3:'M181 71L323 38 395 67 491 119 577 233 517 239 367 130 227 98Z',
   feather4:'M147 210L232 128 329 115 382 137 432 144 570 242 499 234 351 197 229 177Z',
   feather5:'M155 320L262 214 395 193 571 236 556 270 369 264 246 278Z',
   feather6:'M227 388L289 294 438 239 578 245 577 299 522 321 443 337 384 348 325 371 339 344 247 358Z',
   pin:'M514 223L580 196 610 235 623 300 558 304 515 291Z',
   calfB:'M619 596L669 561 733 586 703 742 690 821 623 827 600 661Z',
   thighB:'M426 527L536 496 612 514 726 552 740 594 700 644 621 626 507 628 403 576Z',
   shoeB:'M593 828L623 789 698 783 723 854 789 884 772 936H574Z',
   kneeB:'M685 585Q689 552 704 554Q750 569 720 633L712 644Q681 628 685 585Z',
   calfA:'M81 785L200 669 264 656 320 674 347 716 284 768 203 788 124 827 79 809Z',
   thighA:'M307 573L333 457 400 434 494 480 474 549 412 652 321 726 252 756 214 698 263 659Z',
   kneeA:'M247 724Q272 691 310 706Q342 722 299 753L254 762 231 746Z',
   shoeA:'M22 789L93 763 159 790 140 831 117 864 124 939H22Z',
   hip:'M321 509L371 432 460 412 504 465 534 522 437 589 365 583 313 548Z',
   belt:'M449 427L487 404 550 503 519 524 465 471Z',
   trunk:'M464 434L517 388 559 303 652 281 682 285 725 360 750 389 692 460 664 496 580 490 520 518Z',
   shoulderB:'M695 384L740 382 776 417 808 493 828 545 767 569 705 482 685 440Z',
   foreB:'M736 515L789 488 821 509 919 629 871 678 790 589 756 552Z',
   handB:'M846 647L890 611 950 657 1026 678 1026 758 877 759 891 699Z',
   shoulderA:'M368 362L505 319 585 293 619 301 633 346 596 381 481 408 412 408 376 387Z',
   foreA:'M230 427L345 366 392 350 448 374 451 401 331 433 247 451Z',
   handA:'M115 415L217 414 273 388 294 434 232 512 134 514 115 461Z',
   goggles:'M652 336L720 365 750 390 731 421 680 411 659 400Z',
   head:'M601 168L744 131 854 200 824 309 794 348 754 330 709 365 676 339 651 291 612 254Z',
   tuft:'M600 202L701 131 758 141 744 169 667 216 703 202 624 238 608 226Z'
 }},
 {name:'芽点',tint:'#7ada80',base:[1375,928],pelvis:[1387,400,0],chest:[1381,284,0],neck:[1367,184,21],
  legA:[[1347,450,49],[1321,649,137],[1216,800,74]],
  legB:[[1444,460,-45],[1407,656,53],[1375,802,-27]],
  armA:[[1322,239,69],[1263,327,121],[1199,255,178]],
  armB:[[1456,231,-39],[1570,182,6],[1509,113,52]],
  eyes:[[1346,115,7.3,3,-.25],[1315,127,4.4,2.6,-.1]],
  masks:{
   calfB:'M1354 641L1446 618 1461 676 1406 815 1346 822 1319 721Z',
   thighB:'M1354 437L1442 402 1517 476 1478 578 1440 669 1376 707 1324 616Z',
   shoeB:'M1327 802L1373 810 1415 798 1425 866 1454 898 1459 939H1317Z',
   calfA:'M1178 793L1220 703 1257 634 1304 598 1369 602 1372 647 1330 725 1242 818Z',
   thighA:'M1270 520L1298 423 1381 391 1416 473 1389 610 1340 671 1252 669 1283 593Z',
   shoeA:'M1106 940L1141 837 1181 765 1257 798 1211 927 1172 941Z',
   hip:'M1269 466L1310 401 1348 345 1472 362 1515 464 1455 532 1381 518 1314 516Z',
   pouch:'M1274 448L1326 438 1378 449 1359 559 1296 552 1265 532Z',
   belt:'M1343 347L1432 358 1487 371 1487 407 1435 389 1330 369Z',
   vial1:'M1267 388L1333 325 1357 343 1337 384 1298 419 1263 408Z',
   vial2:'M1389 389L1415 389 1409 463 1383 462Z',
   vial3:'M1451 403L1486 384 1529 459 1466 470Z',
   shoulderB:'M1425 204L1478 180 1538 164 1594 176 1600 212 1495 267 1466 271Z',
   foreB:'M1483 114L1519 83 1617 160 1602 219 1565 209 1523 152Z',
   handB:'M1382 55L1446 53 1493 75 1532 98 1508 144 1450 114 1394 86Z',
   trunk:'M1286 207L1338 183 1407 167 1465 200 1498 276 1475 355 1476 397 1342 361 1349 320 1316 290Z',
   shoulderA:'M1234 304L1266 242 1302 193 1351 197 1368 247 1348 301 1297 351 1251 368Z',
   foreA:'M1157 247L1201 227 1284 312 1287 344 1244 371 1175 291Z',
   handA:'M1149 157L1195 157 1206 197 1222 255 1185 277 1149 225Z',
   hairL:'M1237 94L1251 21 1338 10 1360 49 1290 109 1268 158 1242 160Z',
   hairR:'M1332 43L1367 0H1499L1475 77 1394 55 1416 107 1452 120 1447 179 1398 164 1385 100Z',
   head:'M1237 126L1272 50 1340 32 1399 44 1412 104 1429 127 1414 164 1398 181 1399 211 1351 198 1310 168 1264 201Z',
   drone:'M1125 44H1231V150L1182 157 1137 147Z'
 }}
];

function bind(g){
 g.tiles={};
 for(const [key,path] of Object.entries(g.masks)){

 // Include horizontal and vertical path commands in bounds.
 const pairs=path.match(/[MLQHV][^MLQHVZ]*/g),xs=[],ys=[];
 for(const entry of pairs){const nums=entry.slice(1).match(/\d+/g).map(Number);
 if(entry[0]==='H')xs.push(...nums);else if(entry[0]==='V')ys.push(...nums);else nums.forEach((n,i)=>(i%2?ys:xs).push(n))}
 const x=Math.min(...xs),y=Math.min(...ys),tile=bitmap(Math.max(...xs)-x+1,Math.max(...ys)-y+1);
 const ctx=tile.getContext('2d');ctx.translate(-x,-y);ctx.clip(new Path2D(path));ctx.drawImage(master,0,0);
 g.tiles[key]={tile,x,y}
 }
}

// The offset toe is a pivot, the other boot stays put. References define different bend planes.
function motion(i,t,z){
 const g=guards[i],red=i===0;
 const phase=red?t*3.1+.44:t*2.26-1.04,sw=sin(phase),lift=sin(phase-1.28),air=sin(phase*.58-.26);
 const cycle=red?t%5.8:(t+.77)%6.85;
 const f=red?bell(cycle,.46,1.21,1.45,2.51):bell(cycle,.96,1.83,2.12,3.23);
 const j=red?bell(cycle,3.76,4.22,4.29,5.15):bell(cycle,4.42,4.98,5.29,6.32);
 const rocker=red?.03*(1+lift)+.077*f:.025*(1+air)+.062*j;
 const toe=red?[105,925,80]:[1174,929,74];
 const toeAnkle=turn(g.legA[2],toe,toe,rocker);
 const delta=red?[7*sw+15*f-8*j,5*lift+13*f-5*j+3,4*air]:[6*air+8*f-10*j,3.6*lift+3*f+7*j+1,2*sw];
 const k=red?1:-1;
 delta[0]+=2*k*z.x;delta[1]+=2*z.y;
 const hips=add(g.pelvis,delta),pelvisAngle=k*rad*z.roll+(red?-.018*sw-.026*f+.027*j:.027*air+.036*f-.026*j);
 const turnHip=red?.037*air-.04*f:.05*sw+.055*f;
 const chestAngle=k*rad*z.lean+(red?.024*sw+.054*f-.052*j:-.025*air-.054*f+.022*j);
 const twist=z.yaw+(red?.068*lift+.053*f-.031*j:-.042*lift+.065*f-.061*j);
 const chest=add(turn(g.chest,g.pelvis,hips,chestAngle,twist),[0,red?2.3*air:3*lift,0]);
 const torso=p=>turn(p,g.chest,chest,chestAngle,twist);
 const neck=torso(g.neck),faceAngle=k*rad*z.head+(red?.024*air-.06*f+.037*j:-.04*sw+.058*f-.066*j);
 const chains={};
 for(const key of ['legA','legB']){
 const ref=g[key],root=turn(ref[0],g.pelvis,hips,pelvisAngle,turnHip);
 const p=key==='legA'?toeAnkle:ref[2],v=key==='legA'?z.L:z.R;
 chains[key]=ik(ref,root,v?add(p,[2*k*v[0],2*v[1],2*(v[2]||0)]):p)
 }
 for(const key of ['armA','armB']){
 const ref=g[key],near=key==='armA',root=torso(ref[0]);
 let end=torso(ref[2]);
 if(red)end=add(end,near?[3*lift+7*f,-10*air-18*f+14*j,4*air]:[7*lift+15*f-8*j,-5*sw-6*f-25*j,5*sw]);
 else if(near)end=add(end,[9*air-15*f+8*j,8*lift-23*f+10*j,8*air+6*f]);
 else end=add(turn(ref[2],g.neck,neck,faceAngle),[3*air+8*f+10*j,2*sw-10*f-4*j,6*lift]);
 const v=near?z.A:z.B;
 if(v)end=add(end,[2*k*v[0],2*v[1],2*(v[2]||0)]);
 chains[key]=ik(ref,root,end)
 }
 return {z,hips,pelvisAngle,turnHip,chest,chestAngle,twist,neck,faceAngle,chains,f,j,sw,lift,air,phase,torso,rocker,toe}
}
function figure(i,t,m){
 const g=guards[i],red=i===0;
 const {hips,pelvisAngle,turnHip,chest,chestAngle,twist,neck,faceAngle,chains,f,j,sw,lift,air,phase,torso}=m;
 const plate=(key,o,d,rotation=0,sx=1,sy=1)=>{
 const p=g.tiles[key];c.save();c.translate(d[0],d[1]);c.rotate(rotation);c.scale(sx,sy);c.drawImage(p.tile,p.x-o[0],p.y-o[1]);c.restore()
 };
 const pelvis=p=>turn(p,g.pelvis,hips,pelvisAngle,turnHip);
 function limb(part,key,idx){
 const p=g[key],q=chains[key],a=p[idx],a2=p[idx+1],z=q[idx],z2=q[idx+1];
 const r=angle(z,z2),u=angle(a,a2),depth=(z[2]+z2[2]-a[2]-a2[2])*.5;
 const image=g.tiles[part];c.save();c.translate(z[0],z[1]);c.rotate(r);c.scale(len2(z,z2)/len2(a,a2),1+depth*.00048);c.rotate(-u);c.drawImage(image.tile,image.x-a[0],image.y-a[1]);c.restore()
 }
 if(red){
 const hinge=[578,249,35],anchor=torso(hinge),flap=sin(t*2.46-.52);
 for(let n=6;n>=1;n--){
 const angle=(3.2*flap+2.1*sin(t*1.41-.65*n)-3.7*f+3.2*j)*(.94-.10*n)+.81*(n-3.5)*flap;
 plate('feather'+n,hinge,anchor,chestAngle*.57+angle*rad+m.z.fanOut*(n-3.5)*.077,1+.025*sw,1)
 }
 plate('pin',hinge,anchor,chestAngle-.065*air)
 }else{
 const bun=[1384,54,20];plate('hairR',bun,turn(bun,g.neck,neck,faceAngle),faceAngle+.061*lift+.035*f)
 }
 function leg(z){
 const k='leg'+z,q=chains[k];
 limb('calf'+z,k,1);limb('thigh'+z,k,0);
 if(red)plate('knee'+z,g[k][1],q[1],.5*(angle(q[1],q[2])-angle(g[k][1],g[k][2])));
 plate('shoe'+z,g[k][2],q[2],z==='A'?m.rocker:0)
 }
 function arm(z){
 const k='arm'+z,q=chains[k],near=z==='A';
 limb('shoulder'+z,k,0);limb('fore'+z,k,1);
 const a=red?(near?.053*lift+.12*f-.09*j:.062*lift-.093*f+.11*j):(near?.079*sw+.15*f-.09*j:faceAngle+.032*lift+.09*j);
 plate('hand'+z,g[k][2],q[2],a)
 }
 leg('B');plate('hip',g.pelvis,hips,pelvisAngle);leg('A');arm('B');
 plate('trunk',g.chest,chest,chestAngle,cos(twist),1+.009*air);
 plate('belt',g.pelvis,hips,pelvisAngle*.52+chestAngle*.48);
 if(!red){
 const pouch=[1325,461,70];plate('pouch',pouch,pelvis(pouch),pelvisAngle-.047*lift);
 [[1335,352,25],[1400,402,50],[1473,401,26]].forEach((p,n)=>plate('vial'+(n+1),p,pelvis(p),pelvisAngle+.092*sin(phase-.85-.47*n)+.06*f))
 }
 arm('A');
 plate('head',g.neck,neck,faceAngle);
 if(red){
 const top=[686,381,45],hair=[698,200,14];
 plate('goggles',top,torso(top),chestAngle+.037*lift);
 plate('tuft',hair,turn(hair,g.neck,neck,faceAngle),faceAngle+.039*lift)
 }else{
 const curl=[1300,75,25];plate('hairL',curl,turn(curl,g.neck,neck,faceAngle),faceAngle+.057*sin(phase-.45))
 }
 const lid=bell((t+(red?.2:1.38))%(red?4.08:3.85),2.75,2.821,2.86,2.964);
 if(lid>.01){c.save();c.translate(neck[0],neck[1]);c.rotate(faceAngle);c.translate(-g.neck[0],-g.neck[1]);
 for(const [x,y,w,h,r] of g.eyes){eye(x,y,w,h,r,lid,false);if(lid>.48){c.save();c.translate(x,y);c.rotate(r);c.beginPath();c.moveTo(-w,.25);c.quadraticCurveTo(0,h*.93,w,.35);c.strokeStyle='#40201f';c.lineWidth=1.58;c.stroke();c.restore()}}c.restore()}
 if(!red){
 const wrist=chains.armA[2],tip=turn([1179,158,178],g.armA[2],wrist,.079*sw+.15*f-.09*j);
 const spot=add(tip,[6*air-16*f,-54+7*sin(t*3.47)-20*f-6*j,0]);spot[0]-=m.z.sendDrone*160;spot[1]-=m.z.sendDrone*108;m.drone=spot;
 plate('drone',[1180,126],spot,.095*sin(t*3.17)-.15*f);
 if(!shape)glow(spot[0]+6,spot[1]+5,34,34,'#6fff87',.16+.12*air)
 }
 if(bones&&!shape){
 c.lineCap='round';c.lineJoin='round';
 const wire=(pts,color)=>{
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle='#1a1329a6';c.lineWidth=11;c.stroke();c.strokeStyle=color;c.lineWidth=5;c.stroke();
 for(const [x,y] of pts){oval(x,y,11,11,'#18132c');oval(x,y,8,8,color);oval(x,y,3,3,'#fff')}
 };
 wire([chains.armA[0],chest,chains.armB[0]],'#ffe3a2');wire([neck,chest,hips],'#ffe3a2');wire([chains.legA[0],hips,chains.legB[0]],'#ffe3a2');
 for(const [name,q] of Object.entries(chains))wire(q,name.endsWith('A')?'#85fff4':'#ffb36d')
 }
}

// Coordinates are in a 900 x 500 registration frame, scaled back to original pixels when binding.
// Per side: root, middle joint, wrist/ankle, then hand or toe. A is screen-left on the atlas.
// Each actor's extra cut lines preserve hard silhouettes for weapons, hair and fabrics.
const specs=new Map();
function actor(h,label,sheet,dir,left,right,body,L,R,A,B,motion,extra=[]){
 const [cx,ground,height,px,py,tx,ty,nx,ny,hx,hy]=body;
 const axis=(a,z)=>[[a[0],a[1],z],[a[2],a[3],z+42],[a[4],a[5],z-3],[a[6],a[7],z-4]];
 const [tempo,sway,drop,tilt,moveA,moveB,period,config={}]=motion;
 specs.set(h,{h,label,sheet,dir,left,right,cx,ground,height,hips:[px,py,0],chest:[tx,ty,0],neck:[nx,ny,4],head:[hx,hy,8],L:axis(L,15),R:axis(R,-18),A:axis(A,22),B:axis(B,-18),tempo,sway,drop,tilt,moveA,moveB,period,extra,...config})
}
const layer=(bone,x,y,wave,gesture,path,kind='')=>({bone,x,y,wave,gesture,path,kind});
// Divers, engineer and glacier
actor(1,'探潮',0,1,0,307,[150,489,419,142,252,146,184,159,139,167,92],
 [116,275,64,375,36,445,52,476],[165,272,222,334,216,447,252,476],
 [117,159,69,201,55,264,51,286],[178,164,218,170,249,128,279,93],
 [1.93,3.1,4,2,[0,4],[7,-13],6.3],[
 layer('head',158,131,0,0,'115 38 217 37 213 127 178 154 117 117','dome'),
 layer('A',53,288,-4.5,-4,'13 292 62 288 77 312 50 421 -5 410 -4 348','tank'),
 layer('chest',110,134,1.2,-2,'54 170 67 93 114 88 135 116 99 143'),
 layer('hips',134,267,1.2,1.5,'82 249 164 247 156 356 97 426 69 412')]);
actor(4,'镇炉',0,1,307,619,[459,487,442,461,209,453,146,447,86,447,50],
 [432,246,383,358,364,442,350,473],[482,246,493,351,488,441,526,473],
 [390,113,345,180,357,232,373,260],[485,116,518,147,553,145,569,175],
 [1.44,1.4,2.6,1.3,[3,-10],[0,0],6.9,{fixed:'B'}],[
 layer('fixed',564,180,0,0,'552 168 575 168 582 387 615 402 615 492 518 491 526 403 546 386','furnace'),
 layer('hips',453,212,.7,.45,'421 194 497 205 504 373 415 361'),
 layer('hips',441,223,2.4,2,'426 214 448 218 441 297 429 302'),
 layer('head',452,83,0,0,'409 17 476 16 488 86 453 102 422 81')]);
actor(8,'霜甲凝拳',0,1,619,900,[775,490,456,792,216,782,139,783,81,786,44],
 [760,251,717,360,703,443,718,477],[811,249,835,341,832,445,875,476],
 [730,95,697,158,679,241,691,287],[817,120,852,185,841,133,830,101],
 [1.75,3.4,4,-2.4,[5,-8],[-8,-6],5.45],[
 layer('chest',727,105,1.2,2,'660 152 676 45 701 63 706 8 758 68 750 110 705 135','ice'),
 layer('hips',753,269,2,2.8,'624 268 737 249 755 307 667 365 658 463 628 398'),
 layer('hips',771,255,1.28,-2,'769 219 811 219 775 372 731 418'),
 layer('head',777,77,0,0,'741 2 835 2 808 73 772 86 750 63')]);
// Crown and traveler
actor(2,'唤芽',1,1,0,413,[213,488,475,250,192,247,144,234,95,228,56],
 [230,219,149,355,114,448,102,479],[272,225,305,327,344,453,371,482],
 [210,126,151,182,91,219,48,228],[277,117,320,122,352,64,383,50],
 [1.75,3.5,3,-1.72,[-4,8],[6,-12],7.4,{eyes:[239,56]}],[
 layer('head',221,68,0,0,'130 0 304 0 308 83 255 92 195 97 160 72'),
 layer('head',189,78,2.7,3,'29 176 101 100 189 44 201 95 137 148 111 185 36 213'),
 layer('hips',210,214,2.26,-1.9,'4 227 137 245 203 161 179 256 86 319 2 311'),
 layer('hips',174,279,1.56,1.8,'0 303 168 234 174 299 53 439 15 460 3 377'),
 layer('hips',223,250,-1.45,-1,'183 242 273 200 264 315 306 440 220 480 153 451'),
 layer('B',371,40,4,8,'346 0 402 1 392 40 359 46','seed')]);
actor(9,'夜巡回望',1,-1,413,900,[617,487,465,660,211,684,153,681,95,688,62],
 [638,240,615,349,578,442,549,479],[676,244,703,348,730,442,715,479],
 [655,141,579,151,522,166,510,187],[713,149,765,135,774,99,751,58],
 [1.55,2.1,2,1.6,[4,-8],[0,0],6.7,{temple:'B',eyes:[691,60]}],[
 layer('head',682,66,0,0,'567 0 722 0 755 65 740 84 671 112 575 85'),
 layer('head',686,62,.65,1.05,'564 0 724 0 760 76 696 50 575 35'),
 layer('A',510,183,4.2,-5,'473 184 538 184 543 337 473 338','light'),
 layer('chest',690,129,2.7,2.6,'651 111 693 110 733 195 800 239 741 264 671 188'),
 layer('hips',680,246,1.85,-2.2,'625 165 704 213 891 230 900 360 729 306'),
 layer('hips',683,276,1.79,1.7,'655 206 746 283 900 314 900 461 779 425 718 370'),
 layer('hips',630,280,.86,-1.3,'620 257 698 289 836 433 697 450 634 421')]);
// Lion dance and skates
actor(10,'金鸡独立',2,1,0,479,[237,493,480,250,223,241,158,238,106,243,75],
 [242,243,245,352,236,450,266,481],[273,244,362,203,321,286,297,339],
 [196,125,119,128,121,87,129,56],[286,139,354,131,409,122,454,129],
 [3.53,4.8,5.4,2.72,[0,-3],[3,-17],4.38,{freeR:[10,-15],lift:1.1}],[
 layer('A',129,94,2.1,-4.2,'56 2 220 1 210 55 197 106 144 109 132 68 107 97 77 124','lion'),
 layer('hips',211,233,3.2,4,'7 181 94 181 225 217 197 248 47 224 5 269'),
 layer('hips',218,242,2.74,-3,'0 292 78 228 223 231 146 290 0 372'),
 layer('hips',243,255,6,6,'235 241 261 249 235 345 204 339'),
 layer('head',242,100,.6,0,'194 47 218 19 283 21 267 101 227 107 199 93')]);
actor(13,'滑步听拍',2,-1,479,900,[682,493,483,716,226,722,160,712,108,698,72],
 [693,254,648,348,574,412,518,452],[746,259,808,329,743,416,781,454],
 [678,137,624,199,576,227,548,257],[766,138,814,110,762,82,737,56],
 [4.53,7.4,6.7,4.3,[-12,-16],[0,0],4.1,{temple:'B',roll:12,eyes:[708,61]}],[
 layer('head',686,83,2.1,2.5,'622 40 665 3 708 36 679 89 635 106'),
 layer('head',725,44,-2.9,3,'704 28 725 1 805 0 791 89 756 71 739 45'),
 layer('A',548,251,5.6,6,'515 271 562 245 584 279 535 305','cassette'),
 layer('hips',688,270,3.7,-1,'677 227 718 219 695 323 684 393 660 382'),
 layer('hips',682,237,1.1,2,'632 237 678 222 704 246 671 291 626 276')]);
actor(11,'翠扇藏锋',3,1,0,420,[201,490,462,188,219,187,154,189,86,195,47],
 [203,238,238,330,174,432,194,474],[185,249,243,329,292,438,318,481],
 [164,127,111,171,59,216,20,228],[227,118,288,153,335,122,363,89],
 [1.84,2.3,2,2.04,[1,6],[-12,5],5.95,{eyes:[214,37]}],[
 layer('B',357,94,5,-13,'263 26 423 5 422 76 366 106 265 108','fan'),
 layer('A',110,176,2.04,3,'67 185 140 154 124 243 68 346 19 310'),
 layer('B',282,151,2.7,-2.2,'237 147 310 123 330 228 260 284 245 199'),
 layer('hips',150,298,1.45,2.1,'4 339 122 304 164 248 192 356 123 478 34 468 0 420'),
 layer('hips',170,278,1.12,-1.2,'36 378 170 291 178 363 127 446 7 443')]);
actor(12,'瓷阵推山',3,-1,420,900,[666,488,446,661,235,666,162,663,111,658,73],
 [629,274,523,318,486,446,447,480],[680,281,759,370,828,446,873,476],
 [616,134,555,143,479,135,463,76],[703,133,756,188,697,210,629,213],
 [1.65,3.55,4.45,-2.15,[-3,-9],[-7,-5],7.05],[
 layer('head',688,83,4.6,3.8,'675 69 703 65 718 137 699 124'),
 layer('hips',668,268,2.43,-2.5,'654 240 705 255 841 206 889 238 832 270 765 311'),
 layer('hips',684,278,2.68,3.9,'684 263 781 307 875 271 900 320 893 423 849 389 822 343 708 332'),
 layer('hips',660,255,3.8,4.1,'641 252 683 251 679 407 623 408'),
 layer('A',471,132,2,2.7,'443 48 483 56 495 139 458 148','porcelain')]);
// Captain, racer, paper and brass
actor(14,'踏锚望海',4,1,0,474,[217,492,469,218,228,202,145,209,88,204,44],
 [174,260,122,368,99,446,124,482],[243,263,326,222,322,330,366,360],
 [128,120,91,167,126,212,146,224],[254,138,309,152,363,166,383,197],
 [1.61,2.34,3.6,-1.87,[4,-6],[0,0],7.21,{fixed:'B',eyes:[221,41]}],[
 layer('fixed',380,200,0,0,'355 184 409 179 401 351 458 344 465 498 270 496 267 395 327 376 355 358','anchor'),
 layer('head',208,78,2.53,-2,'200 51 292 71 326 132 239 111'),
 layer('head',167,42,4,2,'51 21 168 15 170 54 84 90'),
 layer('A',140,222,2,4,'81 231 145 194 177 204 165 309 86 303'),
 layer('hips',143,233,2.1,1.14,'0 255 102 243 180 252 170 410 7 435')]);
actor(15,'弯道抢位',4,-1,474,900,[690,491,458,684,245,634,180,621,115,606,79],
 [656,266,575,323,554,427,525,479],[715,265,793,344,844,432,875,478],
 [599,157,566,228,607,186,633,164],[690,132,754,174,810,206,830,231],
 [3.2,6.1,5.1,-3.12,[-5,-9],[3,-8],5.4,{eyes:[595,83]}],[
 layer('B',829,229,2.82,-3.1,'785 245 820 219 870 234 889 340 795 324 777 295','helmet'),
 layer('head',615,68,1.9,1,'557 51 640 38 658 75 613 60 562 93'),
 layer('hips',689,241,1,1.3,'626 235 720 200 734 234 645 263')]);
actor(16,'纸鹤寻风',5,1,0,449,[244,493,478,233,181,238,130,241,73,237,43],
 [224,222,256,317,218,437,222,476],[253,222,253,303,264,433,291,480],
 [192,118,139,151,69,137,30,160],[289,123,330,132,372,83,410,68],
 [1.58,2.71,2.26,1.74,[-2,-9],[4,-8],7.7,{eyes:[256,42]}],[
 layer('B',398,38,8,-5,'339 12 447 2 440 48 349 55','crane'),
 layer('head',204,38,2.8,2,'107 45 185 46 210 9 221 74 117 131'),
 layer('A',119,140,1.1,2.8,'1 144 104 103 141 135 204 257 192 371 0 283'),
 layer('B',332,122,-1.78,2.05,'289 151 364 66 385 160 319 293'),
 layer('hips',241,246,2.04,-2.3,'34 316 197 245 249 210 217 379 161 469 39 402'),
 layer('hips',254,217,1.45,1,'250 195 327 271 355 390 301 425')]);
actor(19,'悬表校时',5,-1,449,900,[707,490,457,737,199,739,128,722,76,720,42],
 [716,238,698,349,683,448,657,479],[764,240,768,350,755,445,783,477],
 [688,112,614,119,572,104,542,102],[784,111,802,177,775,215,752,217],
 [1.43,1.65,1.55,-1.8,[3,6],[0,0],6.45,{eyes:[712,39]}],[
 layer('A',542,106,11,5,'526 96 554 96 582 245 503 239','watch'),
 layer('hips',671,287,1.17,1.84,'595 350 655 307 723 211 682 371 602 460'),
 layer('hips',775,240,-1.07,-1.9,'751 222 774 198 869 400 785 457')]);
// Tide
actor(17,'游龙擒势',6,1,0,465,[227,492,469,202,278,220,191,245,145,278,96],
 [159,311,109,356,59,442,75,478],[251,302,338,351,389,441,428,471],
 [170,154,90,139,131,116,176,103],[281,206,331,248,385,287,439,303],
 [2.42,5.9,6.35,3.6,[6,-10],[10,7],5.8],[
 layer('head',231,79,2.6,3,'54 13 227 0 243 96 120 92 49 117','water'),
 layer('hips',164,265,3.03,1.7,'0 181 102 220 173 240 155 275 86 238 0 263'),
 layer('hips',155,272,2.2,2.7,'0 251 139 267 106 324 33 339 58 416 0 398'),
 layer('hips',210,275,3.9,3.8,'166 269 239 272 240 430 185 470 157 379 99 455 98 423'),
 layer('chest',203,150,4.44,-6,'188 135 224 139 213 228 195 248')]);
actor(28,'分海',6,-1,465,900,[685,489,485,698,196,681,140,676,91,671,61],
 [670,230,629,340,600,450,575,480],[726,231,740,345,747,447,776,477],
 [620,119,565,127,523,117,483,100],[736,136,776,183,829,222,864,225],
 [1.62,2.82,2.15,-1.82,[-6,-11],[3,12],8.2,{eyes:[666,55]}],[
 layer('head',710,66,2.6,3,'690 15 855 33 875 147 734 152 698 93'),
 layer('A',568,123,2.03,1,'478 207 554 98 592 140 599 336 528 385'),
 layer('B',795,204,-2.8,1.5,'770 179 813 198 831 247 894 285 899 339 802 332'),
 layer('hips',732,219,1.65,-2,'707 211 793 259 900 315 897 426 812 406'),
 layer('hips',677,224,1.2,1.4,'629 240 685 201 676 349 604 410 558 436'),
 layer('hips',689,200,3.4,-4,'681 193 706 195 695 322 676 329')]);
// Paired spring scenes
actor(18,'迎雨展袖',7,1,0,425,[214,484,481,195,234,191,174,220,130,230,98],
 [181,254,124,354,119,445,87,476],[221,257,284,344,349,430,375,478],
 [162,164,122,181,155,173,169,144],[231,151,288,209,338,233,381,252],
 [1.78,2.23,2.8,2.11,[-3,1],[6,-11],6.7,{eyes:[241,108]}],[
 layer('A',171,155,1.5,1.35,'26 0 282 0 269 91 236 45 201 70 189 129 121 157 73 221 29 142','parasol'),
 layer('A',154,185,4.3,3,'142 172 167 177 148 251 120 251'),
 layer('B',297,216,1.85,2.2,'242 178 349 219 325 291 289 335'),
 layer('hips',116,274,2.12,2.4,'2 234 99 221 153 268 84 285 4 310'),
 layer('hips',143,312,1.6,1.94,'0 302 140 285 174 244 115 394 7 411')]);
actor(29,'拨弦问春',7,-1,425,900,[626,486,449,623,251,624,175,620,131,618,91],
 [602,280,590,324,532,427,503,479],[659,260,698,345,764,435,806,469],
 [594,159,554,200,622,209,660,215],[699,151,750,163,737,104,715,83],
 [2.05,1.76,2.05,-1.41,[-4,4],[0,-3],5.6,{eyes:[621,101]}],[
 layer('head',673,105,2.19,2,'653 92 701 98 702 172 665 148'),
 layer('chest',693,179,1.15,1,'606 221 651 163 720 33 759 18 708 220 671 277 612 256','lute'),
 layer('B',746,173,1.82,-2.92,'718 99 806 126 897 99 896 218 810 231 790 328 746 240'),
 layer('A',622,209,2,2,'581 188 660 202 673 229 617 224','pluck'),
 layer('hips',701,299,2.46,-.53,'673 241 806 294 897 318 879 438 755 402'),
 layer('hips',656,299,1.27,1.45,'586 298 637 255 729 416 650 476 548 478')]);
// Red and violet
actor(20,'燕返剑诀',8,1,0,464,[244,490,483,310,199,286,146,291,98,302,72],
 [280,243,209,342,157,448,144,484],[333,226,388,338,384,444,424,476],
 [245,121,202,163,160,205,150,222],[324,130,368,174,352,137,336,91],
 [2.36,3.85,3.92,2.04,[-6,7],[4,-8],5.1,{eyes:[306,78]}],[
 layer('A',156,222,-1.86,2,'-22 373 104 225 155 198 179 222 120 291 13 423 -19 435','sword'),
 layer('head',266,39,3.31,2.2,'55 2 296 1 241 95 93 136 58 75'),
 layer('A',192,154,2.56,-3,'40 119 186 136 163 174 30 213'),
 layer('hips',236,219,1.8,2.7,'39 253 243 223 264 292 124 408 41 384'),
 layer('hips',299,250,-2.1,-1.31,'198 336 305 220 323 385 232 457 159 461'),
 layer('hips',329,226,4.96,3,'311 224 330 214 336 316 302 323')]);
actor(23,'回眸照蝶',8,-1,464,900,[674,492,484,645,212,664,140,655,104,647,73],
 [621,240,550,290,600,369,611,417],[658,260,606,351,565,446,536,483],
 [648,125,612,169,581,135,569,112],[681,146,709,196,761,220,804,221],
 [1.9,2.8,2.6,-2.67,[6,-4],[6,-9],6.1,{eyes:[650,69],freeL:[2,-9]}],[
 layer('A',573,111,3.25,4.32,'534 11 605 12 605 89 582 107 561 152 542 147','mirror'),
 layer('head',691,79,2.45,-3.99,'664 23 800 49 899 63 898 112 758 183 690 123'),
 layer('B',708,171,2.89,2.23,'679 135 730 177 854 136 900 160 891 300 785 268 704 236'),
 layer('hips',668,247,1.8,2.37,'625 199 751 301 898 274 898 402 787 380 672 312'),
 layer('hips',668,316,1.29,-1,'642 278 735 317 878 432 812 456 667 413')]);
// Sky and bamboo
actor(21,'悬月引鲤',9,1,0,439,[216,492,494,237,171,232,137,235,100,235,67],
 [226,206,254,304,205,442,209,481],[257,207,280,276,218,299,187,321],
 [206,130,159,184,103,201,79,206],[267,112,316,84,347,51,388,48],
 [1.99,3.36,3.87,2.65,[-4,6],[4,-8],6.88,{eyes:[241,65],freeL:[7,-5],freeR:[-8,7],hover:1}],[
 layer('B',387,24,6,9,'351 0 437 0 433 44 397 34 354 25','koi'),
 layer('head',211,95,2.95,2.22,'3 95 135 67 224 49 196 143 87 191 10 142'),
 layer('A',133,195,3.68,-2.2,'75 198 175 152 165 238 48 284'),
 layer('B',304,88,-2.2,-2.6,'287 76 329 70 351 164 399 228 340 324 310 288 316 197'),
 layer('hips',185,221,2.2,1.71,'0 215 202 192 170 264 50 338 1 371'),
 layer('hips',201,249,1.98,-1.53,'37 335 203 218 229 253 125 380 43 476')]);
actor(24,'搭箭听风',9,-1,439,900,[683,491,482,706,210,704,156,693,109,674,77],
 [683,241,598,349,568,444,550,479],[729,254,750,358,779,449,809,479],
 [651,131,596,159,532,155,502,154],[764,131,799,171,741,158,711,154],
 [1.72,2.43,2.2,-1.44,[-2,-4],[10,-4],6.6,{eyes:[676,75],bow:true}],[
 layer('A',510,155,0,0,'446 123 491 68 619 0 618 20 548 92 522 147 526 201 560 270 592 323 559 353 519 283 487 179','bow'),
 layer('head',714,64,3.4,1.8,'681 18 773 13 802 55 892 35 895 139 756 137 697 91'),
 layer('B',791,153,1.76,2.65,'756 160 836 176 899 155 899 210 809 215'),
 layer('hips',740,208,2.33,-2.2,'722 151 824 231 900 220 900 309 791 265'),
 layer('hips',729,241,1.84,2.4,'706 230 889 331 898 440 818 404 746 312')]);
// Heraldry
actor(22,'铁壁迎击',10,1,[[0,0],[0,500]],[[441,0],[446,164],[477,270],[509,455],[509,500]],[250,485,375,263,278,255,218,278,168,292,136],
 [204,320,105,389,61,450,45,476],[317,324,413,348,443,428,479,463],
 [175,187,135,237,119,278,130,307],[330,188,366,224,352,260,331,278],
 [1.67,3.23,3.7,2.4,[4,-8],[0,0],6.4,{fixed:'B',eyes:[296,134],scale:1.08}],[
 layer('fixed',367,348,0,0,'263 342 287 244 333 204 387 195 472 255 477 355 415 465 368 484 307 427','shield'),
 layer('chest',174,161,1.7,-1,'0 89 137 115 205 171 142 212 62 164 10 198'),
 layer('hips',131,259,1.88,-1.1,'0 198 144 210 117 283 48 351 4 315'),
 layer('head',254,170,2.9,-2.94,'112 134 278 104 256 167 163 176')]);
actor(25,'执旗候令',10,-1,[[441,0],[446,164],[477,270],[509,455],[509,500]],900,[689,477,452,710,208,718,160,714,128,711,101],
 [696,246,668,330,661,433,650,468],[734,246,733,336,751,435,770,466],
 [691,170,657,197,635,163,630,145],[744,159,775,202,757,227,735,223],
 [1.74,1.77,1.56,-1.86,[0,0],[1,-3],7.66,{eyes:[707,104],fixed:'A'}],[
 layer('fixed',638,65,2.2,3.2,'449 56 603 40 634 27 633 133 535 114 455 99','flag'),
 layer('fixed',632,169,0,0,'636 0 651 0 645 167 638 482 618 483 625 132','pole'),
 layer('head',760,91,2.1,1.96,'719 59 802 53 895 119 865 206 753 134'),
 layer('chest',766,198,2.6,-1.77,'754 166 895 229 900 305 827 332 753 241'),
 layer('hips',733,255,1.53,-2.24,'707 242 891 316 899 399 818 466 773 411')]);
// Rogue, dancer
actor(26,'回身藏刃',11,1,0,448,[210,489,461,214,247,249,184,263,144,273,107],
 [190,268,301,367,200,444,226,474],[237,274,284,322,229,442,249,478],
 [194,150,137,194,92,232,76,252],[262,181,289,220,300,170,298,136],
 [2.36,4.7,6.32,3.73,[-5,-8],[5,-3],4.83,{eyes:[271,112]}],[
 layer('A',83,240,1.95,-3.6,'0 266 78 224 107 238 68 270 1 284','knife'),
 layer('head',246,67,3.14,-3.3,'40 0 248 7 272 67 192 112 48 145 1 121'),
 layer('chest',200,150,2.34,1.75,'128 153 210 111 259 124 221 144 170 226'),
 layer('hips',191,264,3.1,2.7,'6 267 174 293 214 239 174 316 26 393'),
 layer('hips',199,275,2.6,-3.15,'51 353 201 256 184 343 115 411 76 492')]);
actor(27,'提灯踏云',11,-1,448,900,[663,491,480,683,209,678,141,662,95,651,68],
 [650,239,654,337,635,444,655,480],[695,240,707,307,766,297,796,280],
 [642,125,565,109,518,93,487,104],[699,106,710,69,734,25,770,15],
 [2.16,3.9,3.17,-2.85,[-4,-10],[8,4],7.5,{eyes:[646,66],freeR:[6,-14]}],[
 layer('A',494,108,4.3,-6.12,'446 103 504 98 535 145 535 270 480 285 446 226','lantern'),
 layer('B',754,17,-2.7,3.79,'747 0 898 0 900 273 835 284 850 211 778 162 816 61'),
 layer('head',700,68,2.56,-1.7,'670 5 719 11 693 94 785 141 715 194 686 124'),
 layer('hips',643,205,2.3,2.3,'517 169 662 184 645 234 544 283 603 358 508 346'),
 layer('hips',679,240,-2.38,-2.8,'665 207 753 227 836 211 759 264 819 357 793 430 716 362')]);

// The actor moves in local space before the stage mirror. The two-bone chains
// live in three dimensions, so foreshortening does not require a change of bone length.
function animateRig(g,t,side,z){
 const h=g.h,u=t*g.tempo+h*1.69+.65*side,v=(t+.237*h+.66*side)%g.period;
 const wave=sin(u),lag=sin(u-1.28),air=sin(.73*u-.55);
 const q=v/g.period,gesture=bell(q,.066,.266,.349,.58),settle=bell(q,.58,.69,.727,.89);
 let x=g.sway*(wave*.84+.4*air+g.dir*gesture),y=g.drop*(.5*lag+.31+gesture*.76);
 let turnBody=rad*g.tilt*(.7*wave+.45*air+gesture-.35*settle),roll=-rad*g.tilt*(.43*wave+.26*gesture);
 let look=-.48*turnBody+rad*(1.46*lag+1.84*gesture*g.dir);
 let travel=0,alt=0;
 // Individual accents interrupt the breathing rhythm.
 switch(h){
 case 1:turnBody+=.045*gesture;look-=.087*gesture;break;
 case 2:turnBody-=.033*gesture;look-=.044*gesture;break;
 case 4:look+=.068*gesture;roll*=.42;break;
 case 8:y+=3*settle;turnBody-=.033*settle;break;
 case 9:look=.027*lag-.059*gesture;break;
 case 10:y+=4.1*sin(u*1.96)*sin(u*1.96);turnBody-=.05*settle;break;
 case 11:roll+=.033*air;look+=.06*settle;break;
 case 12:x-=4*gesture;look*=.35;break;
 case 13:travel=12*sin(u*.52);turnBody+=.056*lag;look+=.078*sin(u*1.04-.68);break;
 case 14:look+=.045*air-.045*gesture;break;
 case 15:turnBody-=.074*gesture;y+=3*gesture;break;
 case 16:look-=.045*gesture;break;
 case 17:turnBody+=.065*gesture;look+=.055*settle;break;
 case 18:turnBody-=.026*gesture;break;
 case 19:look-=.066*gesture;break;
 case 20:turnBody+=.04*settle;break;
 case 21:alt=23+8*wave+5*gesture;travel=6*air;turnBody-=.035*gesture;break;
 case 22:x+=4*gesture;y+=2.1*gesture;turnBody+=.04*gesture;break;
 case 23:look-=.076*gesture;break;
 case 24:turnBody=.014*air+.022*gesture;look*=.53;break;
 case 25:look+=.057*gesture;break;
 case 26:y+=5.1*gesture;turnBody+=.044*gesture;look-=.074*settle;break;
 case 27:x+=3*lag;turnBody+=.04*settle;break;
 case 28:look+=.06*gesture;break;
 case 29:look-=.052*gesture;break;
 }
 const k=g.dir,amp=z.weight;
 x+=k*z.x*amp;y+=z.y*amp;turnBody+=k*z.lean*rad*amp;roll+=k*z.roll*rad*amp;look+=k*z.head*rad*amp;
 const hips=add(g.hips,[x,y,air*2]),yaw=z.yaw*amp+.044*wave+.032*gesture;
 const root=p=>turn(p,g.hips,hips,roll,-.68*yaw);
 const chest=add(turn(g.chest,g.hips,hips,turnBody,yaw),[.7*lag,1.7*lag,1.5*air]);
 const trunk=p=>turn(p,g.chest,chest,turnBody,yaw);
 const neck=trunk(g.neck),head=turn(g.head,g.neck,neck,look);
 const chains={},bonesMap={},targets={};
 function rigid(name,p,m,r=0){
 const a=cos(r),d=sin(r);bonesMap[name]=[a,d,-d,a,m[0]-a*p[0]+d*p[1],m[1]-d*p[0]-a*p[1]]
 }
 function link(name,p,r,m,n){
 let rest=linkRest.get(p);
 if(!rest||rest.end!==r){
  const a0=angle(p,r);
  rest={end:r,cos0:cos(a0),sin0:sin(a0),length:len2(p,r)};
  linkRest.set(p,rest);
 }
 const {cos0,sin0,length}=rest,a1=angle(m,n),k=len2(m,n)/length,c1=cos(a1),s1=sin(a1);
 const a=c1*cos0*k+s1*sin0,d=s1*cos0*k-c1*sin0;
 const b=c1*sin0*k-s1*cos0,e=s1*sin0*k+c1*cos0;
 bonesMap[name]=[a,d,b,e,m[0]-a*p[0]-b*p[1],m[1]-d*p[0]-e*p[1]]
 }
 rigid('fixed',[0,0],[0,0]);rigid('head',g.neck,neck,look);rigid('chest',g.chest,chest,turnBody);rigid('hips',g.hips,hips,roll);
 link('spine',g.hips,g.chest,hips,chest);
 for(const name of ['L','R','A','B']){
 const ref=g[name],arm=name==='A'||name==='B',left=name==='L'||name==='A',free=left?g.freeL:g.freeR;
 const joint=(arm?trunk:root)(ref[0]);let p=ref[2],a=0;
 if(arm){
 const [dx,dy]=left?g.moveA:g.moveB,amount=gesture+.37*sin(u+(left?.54:1.63))-.34*settle;
 const wrist=g.temple===name?turn(p,g.neck,neck,look):trunk(p);
 p=g.fixed===name?ref[2]:add(wrist,[dx*amount,dy*amount+.86*lag,2.5*air]);
 a=g.fixed===name?0:.054*sin(u-(left?.92:.31))+.096*gesture*(left?-1:1);
 if(h===29&&left){a=.078*sin(t*14)*(.27+gesture);p=add(p,[1.1*wave,1.85*sin(t*12)*gesture,0])}
 if(h===24){a=0;p[1]=trunk(g.A[2])[1]}
 if(h===12&&left)a=-.049*gesture;
 }else if(free){
 p=add(root(p),[free[0]*(gesture+.34*air),free[1]*(gesture+.43*lag),4*wave]);a=.084*lag+.095*gesture
 }else if(h===13&&left){
 a=.026*lag;p=turn(p,ref[3],ref[3],a)
 }
 const target=z[name];
 if(target){
 p=add(p,[target[0]*k*amp,target[1]*amp,(target[2]||0)*amp]);
 a+=rad*(target[3]||0)*k*amp
 }
 const chain=ik(ref,joint,p);chains[name]=chain;targets[name]=p;
 link(name+0,ref[0],ref[1],chain[0],chain[1]);link(name+1,ref[1],ref[2],chain[1],chain[2]);rigid(name,ref[2],chain[2],a);
 }
 for(let i=0;i<g.extra.length;i++){
 const {x,y,bone,wave:sway,gesture:accent,kind}=g.extra[i],pin=[x,y,0],m=bonesMap[bone];
 const d=[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5],0];
 const lagged=sin(u*(.76+.038*i)-.68*i-1.3);
 // Idle sway can be negative or zero. Attack offsets use pose weight, just
 // like the wrist they follow, even for a stationary hammer or shield.
 let rot=atan2(m[1],m[0])*.72+rad*(sway*lagged+accent*gesture);
 if(['light','watch','lantern','tank'].includes(kind))rot=rad*(sway*sin(t*(kind==='watch'?3.85:2.95)-.55)+accent*gesture);
 if(kind==='flag')rot+=.027*sin(5*t);
 if(kind==='fan')rot+=.083*sin(5.1*t)*gesture;
 if(kind==='lion'){d[1]+=2.3*lag;rot+=.062*settle}
 if(kind==='pluck')rot+=.064*sin(14*t)*gesture;
 if(kind==='crane'||kind==='koi'||kind==='seed'){d[1]+=4*lagged-7*gesture;d[0]+=4*wave}
 if(kind==='lute')rot=turnBody;
 if(kind==='bow')rot=0;
 const dr=z[kind];
 if(dr){d[0]+=dr[0]*k*amp;d[1]+=dr[1]*amp;rot+=dr[2]*rad*k*amp}
 if(!kind)rot+=rad*z.wind*amp*(i%2?.71:1)*k;
 // Follow the *solved* grip, including reach limits and the 2D pose weight.
 // A second pivot up the pole carries the fabric's independent flutter.
 if(bone==='fixed'&&g.fixed&&z.grip!=null){
  const wrist=g[g.fixed][2],tip=chains[g.fixed][2],angle=z.grip*rad*k*amp;
  const pivot=turn(pin,wrist,tip,angle);
  rigid('extra'+i,pin,pivot,rot+angle);
 }else rigid('extra'+i,pin,d,rot)
 }
 return {bonesMap,chains,targets,hips,chest,head,neck,alt,travel,gesture,wave,lag,air}
}

// Bind a fine triangular skin to the actor's joints, once when equipped.
// Each vertex uses up to four bones. Visible surfaces retain their original atlas UVs.
const keys=['fixed','hips','spine','chest','head','A0','A1','A','B0','B1','B','L0','L1','L','R0','R1','R',...Array.from({length:10},(_,i)=>'extra'+i)];
function shapeBoundary(boundary,y){
 if(typeof boundary==='number')return boundary;
 for(let k=1;k<boundary.length;k++){
 const [x0,y0]=boundary[k-1],[x1,y1]=boundary[k];
 if(y<=y1)return x0+(x1-x0)*(y-y0)/(y1-y0)
 }
 return boundary[boundary.length-1][0]
}
function distanceSquared(x,y,p,q){
 const X=q[0]-p[0],Y=q[1]-p[1],ratio=clamp(((x-p[0])*X+(y-p[1])*Y)/(X*X+Y*Y+.001));
 const dx=x-p[0]-X*ratio,dy=y-p[1]-Y*ratio;
 return dx*dx+dy*dy
}
function signed(x,y,poly){
 let near=Infinity,inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const p=poly[i],q=poly[j];
 near=Math.min(near,distanceSquared(x,y,p,q));
 if((p[1]>y)!==(q[1]>y)&&x<(q[0]-p[0])*(y-p[1])/(q[1]-p[1])+p[0])inside=!inside
 }
 return inside?Math.sqrt(near):-Math.sqrt(near)
}
function binding(g){
 const lines=[];
 const line=(key,p,q,r,factor=1)=>{
  const X=q[0]-p[0],Y=q[1]-p[1];
  lines.push({index:keys.indexOf(key),x:p[0],y:p[1],X,Y,den:X*X+Y*Y+.001,rr:r*r,factor});
 };
 line('hips',g.L[0],g.R[0],28);line('spine',g.hips,g.chest,29);line('chest',g.chest,g.neck,26);line('head',g.neck,g.head,30,1.5);line('head',g.head,g.head,45,2);
 for(const k of ['A','B','L','R']){
 const arm=k==='A'||k==='B',ref=g[k];
 line(k+0,ref[0],ref[1],arm?15:22);line(k+1,ref[1],ref[2],arm?13:19);
 line(k,ref[2],ref[3],arm?13:18,1.5)
 }
 // Points beyond a prop's feathered bounds always have zero influence.
 const polygons=g.extra.map(({kind,path})=>{
 const a=path.split(' ').map(Number),points=Array.from({length:a.length/2},(_,i)=>[a[i*2],a[2*i+1]]);
 const width=['sword','pole','mirror','watch','light','koi','seed','crane','bow','anchor','lantern','shield','helmet','furnace'].includes(kind)?4:10;
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 return {kind,width,points,left:Math.min(...xs)-width,right:Math.max(...xs)+width,top:Math.min(...ys)-width,bottom:Math.max(...ys)+width}
 });
 // Both consumers copy each result immediately. Reuse scratch space for every vertex.
 const list=new Float32Array(keys.length),out=new Float64Array(8),ids=out.subarray(0,4),weights=out.subarray(4);
 return (x,y)=>{
 list.fill(0);out.fill(0);
 for(let i=0;i<lines.length;i++){
 const l=lines[i],index=l.index,px=x-l.x,py=y-l.y,ratio=clamp((px*l.X+py*l.Y)/l.den);
 const dx=px-l.X*ratio,dy=py-l.Y*ratio;
 const v=l.factor/Math.pow(.5+(dx*dx+dy*dy)/l.rr,2.55);
 list[index]=Math.max(list[index],v)
 }
 let amount=0,extra=-1;
 for(let i=0;i<polygons.length;i++){
 const {kind,width,points,left,right,top,bottom}=polygons[i];
 if(x<left||x>right||y<top||y>bottom)continue;
 const sd=signed(x,y,points);
 const a=ease(sd,-width,width);
 if(((kind==='sword'&&x<128)||(kind==='watch'&&y>117)||(kind==='light'&&y>193)||(kind==='lantern'&&y>132))&&sd>-1){ids[0]=17+i;weights[0]=1;return out}
 if(a>.02&&a>=amount-.025){amount=a;extra=17+i}
 }
 let fixed=0;
 if(!g.freeL&&!g.freeR)fixed=ease(y,g.ground-45,g.ground-18);
 if(g.freeL||g.freeR)fixed=ease(y,g.ground-19,g.ground-5);
 if(!g.hover&&g.h!==13&&fixed>0){list[0]=Math.min(10000,fixed/Math.max(.001,1-fixed)*3)}
 for(let n=0;n<17;n++){
 const v=list[n];if(v<=weights[3])continue;
 let j=3;while(j>0&&v>weights[j-1]){weights[j]=weights[j-1];ids[j]=ids[j-1];j--}
 ids[j]=n;weights[j]=v
 }
 if(extra>=0){const sum=weights[0]+weights[1]+weights[2];ids[3]=extra;weights[3]=amount;
 for(let k=0;k<3;k++)weights[k]=weights[k]/sum*(1-amount)
 }else{
 const sum=weights[0]+weights[1]+weights[2]+weights[3];for(let k=0;k<4;k++)weights[k]/=sum
 }
 return out
 }
}
// Use the same arithmetic and typed arrays for synchronous and background builds.
function buildMesh(g){
 const bind=binding(g);
 const steps=(g.h===20||g.h===1||g.h===19||g.h===27)?155:100;
 const columns=Math.ceil((shapeBoundary(g.right,0)-shapeBoundary(g.left,0))*steps/500);
 const pts=new Float32Array((steps+1)*(columns+1)*10),tris=new Uint16Array(steps*columns*6);
 let vertex=0,tri=0;
 for(let r=0;r<=steps;r++){
 const y=r*500/steps,l=shapeBoundary(g.left,y),right=shapeBoundary(g.right,y);
 for(let i=0;i<=columns;i++){
 const x=l+(right-l)*i/columns;pts[vertex++]=x;pts[vertex++]=y;
 pts.set(bind(x,y),vertex);vertex+=8;
 if(i&&r){const a=r*(columns+1)+i,b=a-columns-1;
 tris[tri++]=b-1;tris[tri++]=b;tris[tri++]=a;tris[tri++]=a;tris[tri++]=a-1;tris[tri++]=b-1}
 }}
 return {pts,tris};
}
// A single short-lived worker serves simultaneous players. Only the vertex
// and index buffers cross threads. Texture upload stays with the WebGL context.
let meshWorker,meshTimer,meshSourceURL,meshId=0;
const meshJobs=new Map();
// WebKit can fetch a local worker script after its constructor returns.
// The first completed mesh confirms that the script has been read.
function releaseMeshSource(){
 if(meshSourceURL){URL.revokeObjectURL(meshSourceURL);meshSourceURL=null}
}
function stopMeshWorker(){
 clearTimeout(meshTimer);meshWorker?.terminate();meshWorker=null;
 releaseMeshSource();
 for(const resolve of meshJobs.values())resolve(null);
 meshJobs.clear();
}
function prepareMesh(model){
 if(typeof Worker==='undefined')return null;
 try{
  if(!meshWorker){
   const source=[`const keys=${JSON.stringify(keys)},clamp=${clamp},smooth=${smooth},ease=${ease};`,
    shapeBoundary,distanceSquared,signed,binding,buildMesh,
    `onmessage=({data:{id,model}})=>{
     const mesh=buildMesh(model);
     postMessage({id,mesh},[mesh.pts.buffer,mesh.tris.buffer]);
    }`].join('\n');
   meshSourceURL=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
   const w=meshWorker=new Worker(meshSourceURL);
   w.onerror=e=>{e.preventDefault();if(meshWorker===w)stopMeshWorker()};
   w.onmessageerror=()=>{if(meshWorker===w)stopMeshWorker()};
   w.onmessage=({data:{id,mesh}})=>{
    if(meshWorker!==w)return;
    releaseMeshSource();
    meshJobs.get(id)?.(mesh);meshJobs.delete(id);
    if(!meshJobs.size){clearTimeout(meshTimer);meshTimer=setTimeout(stopMeshWorker,1000)}
   };
  }
  clearTimeout(meshTimer);meshTimer=setTimeout(stopMeshWorker,15000);
  const id=++meshId;
  meshWorker.postMessage({id,model});
  return new Promise(resolve=>meshJobs.set(id,resolve));
 }catch{stopMeshWorker();return null}
}
function createGpu(){
 if(typeof document==="undefined"||typeof document.createElement!=="function")return null;const layer=bitmap(8,8);let gl=layer.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
 if(!gl)return null;
 // A swinging rigid accessory can cross an empty part of the deforming mesh.
 // Transparent texels there must not erase the chain, blade or pendant below.
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 const vs=shader(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 layout(location=0) in vec2 pt;
 layout(location=1) in vec4 j;
 layout(location=2) in vec4 w;
 uniform vec3 mx[27],my[27];
 uniform vec4 box;
 out vec2 uv;
 void main(){
 vec3 p=vec3(pt,1.0);vec2 v=vec2(0);
 for(int k=0;k<4;k++){int n=int(j[k]);v+=w[k]*vec2(dot(mx[n],p),dot(my[n],p));}
 gl_Position=vec4((v-box.xy)*box.zw*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 uv=pt/vec2(900.,500.);
 }`);
 const fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec2 uv;uniform sampler2D atlas;uniform float cut;out vec4 pixel;
 void main(){pixel=texture(atlas,uv);pixel*=smoothstep(cut,cut+.18,pixel.a);}
 `);
 const pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr);
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
 const loc=k=>gl.getUniformLocation(pr,k),mx=loc('mx[0]'),my=loc('my[0]'),box=loc('box'),cut=loc('cut');
 const xx=new Float32Array(81),yy=new Float32Array(81);
 // Restoring a lost context does not restore its textures or vertex arrays.
 let lost=false;
 layer.addEventListener?.('webglcontextlost',()=>{lost=true});
 function valid(){if(!lost&&gl.isContextLost())lost=true;return !lost}
 const atlasCache=new WeakMap();function equip(g,img,mesh){
 const {pts,tris}=mesh||buildMesh(g);
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function upload(type,arr){const buffer=gl.createBuffer();gl.bindBuffer(type,buffer);gl.bufferData(type,arr,gl.STATIC_DRAW);return buffer}
 const verts=upload(gl.ARRAY_BUFFER,pts),idx=upload(gl.ELEMENT_ARRAY_BUFFER,tris);
 for(const [n,size,offset] of [[0,2,0],[1,4,8],[2,4,24]]){gl.enableVertexAttribArray(n);gl.vertexAttribPointer(n,size,gl.FLOAT,false,40,offset)}
 let data=atlasCache.get(img);
 if(!data){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 data={tex,refs:0};atlasCache.set(img,data)}
 data.refs++;
 const tex=data.tex;
 const left=Math.min(...[0,100,200,300,400,500].map(y=>shapeBoundary(g.left,y)))-58;
 const right=Math.max(...[0,100,200,300,400,500].map(y=>shapeBoundary(g.right,y)))+58;
 return {g,vao,verts,idx,tex,left,width:right-left,count:tris.length,dispose(){gl.deleteVertexArray(vao);gl.deleteBuffer(verts);gl.deleteBuffer(idx);if(--data.refs===0){gl.deleteTexture(tex);atlasCache.delete(img)}}}
 }
 // A cast's afterimages have the same mesh and scale. Composite the current
 // layer again until the next pose replaces it, without another GPU pass.
 let rendered=null;
 function draw(f,m){
 const {width,left,g}=f,span=600,px=Math.min(1.87,Math.max(1.1,Math.ceil(Math.abs(c.getTransform().a)*4)/4));
 const w=Math.ceil(width*px),h=Math.ceil(span*px);
 if(rendered?.pose===m&&rendered.vao===f.vao&&rendered.w===w&&rendered.h===h){
 c.drawImage(layer,0,layer.height-h,w,h,left,-56,width,span);return
 }
 if(layer.width<w||layer.height<h){layer.width=Math.max(layer.width,Math.ceil(600*px),w);layer.height=Math.max(layer.height,h)}
 gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.useProgram(pr);gl.bindVertexArray(f.vao);gl.bindTexture(gl.TEXTURE_2D,f.tex);
 for(let i=0;i<keys.length;i++){
 const a=m.bonesMap[keys[i]]||m.bonesMap.fixed,k=i*3;
 xx[k]=a[0];xx[k+1]=a[2];xx[k+2]=a[4];yy[k]=a[1];yy[k+1]=a[3];yy[k+2]=a[5]
 }
 gl.uniform3fv(mx,xx);gl.uniform3fv(my,yy);gl.uniform4f(box,left,-56,1/width,1/span);
 gl.uniform1f(cut,g.sheet===0?.075:.028);
 gl.drawElements(gl.TRIANGLES,f.count,gl.UNSIGNED_SHORT,0);
 rendered={pose:m,vao:f.vao,w,h};
 c.drawImage(layer,0,layer.height-h,w,h,left,-56,width,span)
 }
 return {draw,equip,layer,gl,valid}
}
// Opening the title screen or playing in cartoon mode needs no skinning
// context. A blocked driver or shader compilation error must not abort boot.
let gpu;
function hasGpu(fig){
 return !!(fig.rig&&gpu&&gpu.valid())
}

// Cached joint plates for browsers with no WebGL2 or after a graphics reset.
function plates(g,img){
 const bind=binding(g),k=1.64,tiles=keys.map(()=>[]),step=4;
 const left=[],right=[];
 for(let y=0;y<500;y+=step){
 left[y]=shapeBoundary(g.left,y);right[y]=shapeBoundary(g.right,y);
 for(let x=Math.floor(left[y]);x<right[y];x+=step){
 const v=bind(x+2,y+2);let n=0;for(let i=1;i<4;i++)if(v[i+4]>v[n+4])n=i;
 tiles[v[n]].push([x,y])
 }
 }
 return tiles.map((a,id)=>{
 if(!a.length)return null;
 const X=a.map(p=>p[0]),Y=a.map(p=>p[1]),x=Math.min(...X)-3,y=Math.min(...Y)-3;
 const w=Math.max(...X)-x+7,h=Math.max(...Y)-y+7,cv=bitmap(Math.ceil(w*k),Math.ceil(h*k)),d=cv.getContext('2d');
 d.scale(k,k);d.translate(-x,-y);d.beginPath();
 for(const [u,v] of a){const l=Math.max(left[v],u-2.2),r=Math.min(right[v],u+step+2.2);d.rect(l,v-2.2,r-l,step+4.4)}
 d.clip();d.drawImage(img,0,0,900,500);
 return {x,y,w,h,cv,id}
 }).filter(Boolean)
}
function equipSkin(g,img,mesh){
 if(gpu===undefined){
 try{gpu=createGpu()}catch{gpu=null}
 }
 let rig=null;
 if(gpu&&gpu.valid()){
 try{rig=gpu.equip(g,img,mesh)}catch{rig=null}
 }
 return {g,img,rig,flat:rig?null:plates(g,img)}
}
function drawSkin(fig,m){
 if(hasGpu(fig))return gpu.draw(fig.rig,m);
 if(!fig.flat)fig.flat=plates(fig.g,fig.img);
 for(let p of fig.flat){c.save();c.transform(...m.bonesMap[keys[p.id]]);c.drawImage(p.cv,p.x,p.y,p.w,p.h);c.restore()}
}
function wires(m){
 const stroke=(p,col)=>{
 c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.strokeStyle='#1a122dc9';c.lineWidth=6;c.stroke();c.strokeStyle=col;c.lineWidth=2.6;c.stroke();
 for(let [x,y] of p){oval(x,y,5.9,5.9,'#151029');oval(x,y,4.2,4.2,col);oval(x,y,1.6,1.6,'#fff')}
 };
 const {L,R,A,B}=m.chains;
 stroke([A[0],m.chest,B[0]],'#ffdea6');stroke([m.neck,m.chest,m.hips],'#ffdea6');stroke([L[0],m.hips,R[0]],'#ffdea6');
 for(let k of ['L','R','A','B'])stroke(m.chains[k],k==='A'||k==='L'?'#7efff4':'#ffb35e')
}
function detail(g,m,t,a){
 if(shape)return;
 const point=(key,x,y)=>{const z=m.bonesMap[key];return [z[0]*x+z[2]*y+z[4],z[1]*x+z[3]*y+z[5]]};
 const light=(key,x,y,r,col,opacity)=>{let p=point(key,x,y);glow(...p,r,r,col,opacity)};
 const h=g.h,signal=.32+.13*m.wave+.13*m.gesture;
 if(h===1)light('extra0',183,103,32,'#62fff6',signal);
 if(h===4)light('extra0',564,458,57,'#ff690a',signal*.8);
 if(h===8)light('head',795,38,8,'#53eaff',.61);
 if(h===9)light('extra2',509,243,40,'#ffb340',signal);
 if(h===27)light('extra0',491,179,48,'#ffd567',signal);
 if(h===16)light('extra0',397,42,19,'#ffdc72',signal);
 if(h===23)light('extra0',578,67,30,'#d184ff',signal);
 if(h===2)light('extra5',372,36,25,'#ffed75',signal);
 if(h===17)light('head',298,107,14,'#68fff0',signal);
 if(h===13)light('extra2',548,266,32,'#ff7bf7',signal);
 if(h===21)light('extra0',398,23,25,'#68ddff',signal*.74);
 if(g.eyes){
 const lid=blink(t*.91+h*.31,a,0);
 if(lid>.1){c.save();c.transform(...m.bonesMap.head);eye(...g.eyes,3.3,1.57,.07*g.dir,lid,h===2||h===13);c.restore()}
 }
 if(bones)wires(m)
}

// Normalized time. x always faces the opponent, y points down. Each highlighted
// arm uses its own target in depth. Knees / elbows are solved in the old rigs.
const score=[
 // release, contact, FX anchor, brief
 [.425,.68,'B','收拳沉腰 · 天狐扑击'],
 [.39,.69,'B','下潜蓄压 · 水牢合围'],
 [.36,.68,'B','展臂托种 · 花庭盛开'],
 [.365,.62,'A','振翼升空 · 七晶穿刺'],
 [.31,.61,'B','压锤蓄热 · 地火连爆'],
 [.36,.53,'B','拂袖踏月 · 星环横切'],
 [.43,.645,'B','收翅拔高 · 俯冲落阵'],
 [.34,.67,'A','指尖发令 · 藤蔓破土'],
 [.37,.71,'B','仰身聚寒 · 冰脊升起'],
 [.38,.685,'A','挑灯升空 · 星灯垂落'],
 [.23,.68,'B','腾跃踩桩 · 醒狮扑击'],
 [.33,.635,'B','翻腕展扇 · 玉刃三叠'],
 [.395,.705,'A','立掌列阵 · 瓷片合印'],
 [.265,.65,'A','侧滑听拍 · 音浪回弹'],
 [.34,.68,'B','踏锚引潮 · 龙卷覆港'],
 [.38,.59,'A','压弯起步 · 彗尾突进'],
 [.305,.69,'B','双袖送风 · 纸鹤归群'],
 [.36,.69,'B','拧腰引龙 · 破浪探爪'],
 [.345,.655,'B','举伞回身 · 樱花骤雨'],
 [.37,.72,'A','拨转怀表 · 时针归零'],
 [.415,.62,'A','蓄剑跃起 · 火凤纵斩'],
 [.365,.725,'B','悬月托鲤 · 天瀑垂落'],
 [.38,.635,'B','沉身架盾 · 玄甲震地'],
 [.33,.69,'A','提膝照镜 · 幻蝶合拢'],
 [.453,.687,'A','后撤满弓 · 群箭齐射'],
 [.37,.66,'A','扬旗引雷 · 霆光破阵'],
 [.255,.69,'A','低身瞬步 · 血月三斩'],
 [.31,.735,'A','提灯轻跃 · 百灯化凰'],
 [.36,.69,'A','平掌分海 · 双潮合流'],
 [.32,.72,'A','回腕轮指 · 弦音逐月']
];
const emptyPose=()=>({weight:1,x:0,y:0,lean:0,head:0,roll:0,yaw:0,wind:0,alt:0,rush:0,drift:0,fanOut:0,sendDrone:0,opacity:1});
function solo(a){
 const z=emptyPose(),r=a.recoil;
 if(!a.move){
  z.x=-8*r;z.y=5*r;z.lean=-6*r;z.head=-4*r;z.roll=2*r;z.wind=3*r;
  return z
 }
 const p=a.p,id=a.hero,[start,hit]=score[id],pulse=(i,j,k,l)=>bell(p,i,j,k,l);
 const up=(i,j)=>{const f=clamp((p-i)/(j-i));return 4*f*(1-f)};
 const pre=pulse(0,start*.72,start-.018,start+.084),drive=pulse(start-.05,start+.104,hit+.01,.94);
 const hitBeat=pulse(hit-.117,hit,hit+.044,.91),end=pulse(hit+.035,hit+.128,hit+.16,1);
 // Root shift, torso pitch, and independent A/B wrist offsets in figure units.
 function pose(hold,swing,accent=[],after=[]){
  const v=i=>(hold[i]||0)*pre+(swing[i]||0)*drive+(accent[i]||0)*hitBeat+(after[i]||0)*end;
  z.x=v(0);z.y=v(1);z.lean=v(2);z.roll=v(2)*-.23;z.head=-v(2)*.42+v(7);
  z.A=[v(3),v(4),v(8),v(4)*.21];z.B=[v(5),v(6),-v(8),-v(6)*.21];
  z.yaw=.011*v(8);z.wind=v(9)+v(2)*.31+1.3*end
 }
 switch(id){
 case 1:
  pose([-5,11,3,3,-5,-24,21,-6,10],[6,4,-4,0,-6,18,-16,5,-9],[4,9,8,-3,7,5,23],[-4,6,-2]);z.tank=[0,0,1.5*pre-2*drive];z.alt=.056*up(.225,.398);break;
 case 2:
  pose([-7,7,5,14,4,-11,20,-5,7],[3,-4,-6,-5,-31,11,-10,-1,-9],[5,3,9,14,11,8,24,4],[2,6,2,-1,12,-5,6]);z.alt=.116*pulse(.19,.43,.58,.9);
  z.drift=.047*sin(PI*p);z.seed=[14*drive,-8*drive,8*drive];z.wind+=3*drive;break;
 case 4:{
  const swing=pulse(.15,.33,.41,.535);
  pose([-8,6,-6,-17,-15,0,0,6],[4,7,4,20,-8,0,0,-3],[-2,6,2,-2,27,0,0,6],[-1,4,-3]);
  z.furnace=[-5*swing,-38*swing,3*swing];z.B=[-5*swing,-37*swing,0,4*swing];z.y+=5*up(.525,.68);break}
 case 6:{
  const leap=up(.16,.645),dive=pulse(.395,.6,.678,.98),spring=pulse(.02,.141,.158,.28);
  pose([2,14,5,-8,17,-7,7,-4],[-4,-6,-7,-12,-12,34,-59,-3,-13],[18,18,16,-12,31,2,54,5,6],[-4,7,3,-6,-12,4,8]);
  z.alt=.257*leap+.054*up(.704,.99);z.rush=.82*dive;z.drift=-.067*spring;
  z.fanOut=1.65*leap-1.26*spring-.95*hitBeat;z.L=[-18*leap,-46*leap];z.R=[22*leap,-25*leap];z.lean-=11*leap;break}
 case 7:{
  const hop=up(.145,.53),point=pulse(.295,.474,.624,.88);
  pose([-8,11,5,-5,24,5,4,-8],[8,-5,-4,12,-19,18,27,4,8],[8,7,8,5,7,16,26,-2],[-3,6,-4]);
  z.R=[-18*hop,-42*hop];z.alt=.139*hop+.043*up(.53,.732);z.drift=.078*point;
  // The rear glove rests on her goggles. Keep the wrist outside the torso.
  z.sendDrone=.81*point;z.B[0]=6*point-8*hitBeat;z.B[1]=9*point-9*hitBeat;break}
 case 8:
  pose([-4,6,-6,-21,-22,-9,-13,-7,12],[6,8,3,-8,-11,20,5,2,-14],[6,12,5,17,27,1,26,1],[0,6,-2]);z.ice=[-6*pre,-9*pre,-6*pre+4*hitBeat];z.alt=.05*up(.32,.57);break;
 case 9:
  pose([-5,5,4,-11,19,2,2,-6],[3,-1,-4,2,-19,3,-1,3],[6,4,5,10,22,0,0,2],[-4,5,-2]);
  z.light=[0,0,-17*pre+20*drive-17*hitBeat];z.alt=.124*pulse(.23,.49,.62,.932);z.drift=.13*up(.17,.944);break;
 case 10:{
  const one=up(.11,.326),two=up(.326,.51),last=up(.51,.701),hop=one+two+last;
  pose([-5,13,-6,7,10,-13,-9,7,9],[3,1,4,-5,-11,3,-22,-2,-11],[10,12,5,17,16,6,25,3,4],[-5,5,-4,4,6,-9,12]);
  z.y+=-6*hop+7*(up(.284,.377)+up(.475,.563));z.lean+=4*(one-two);
  z.lion=[3*drive,-2*hop,-4*pre+4*hop];z.R=[24*hitBeat-12*hop,-12*hop+18*hitBeat,8*hop,9*hop];
  z.alt=.086*one+.14*two+.181*last+.068*up(.741,.983);z.rush=.23*pulse(.12,.305,.72,.966)+.22*pulse(.326,.497,.73,.967)+.43*pulse(.51,.665,.74,.967);break}
 case 11:
  pose([-4,5,-5,5,-16,-19,-8,3,13],[5,2,4,13,7,6,12,-5,-13],[5,3,1,-2,-5,14,-16,1],[-3,3,-2,4,-9,-9,6]);
  z.fan=[0,0,-16*pre+19*drive-17*hitBeat];z.drift=.077*up(.275,.89);z.alt=.034*up(.275,.53);break;
 case 12:
  pose([-10,10,-4,-22,14,11,-12,5,-11],[0,-3,1,3,-19,-14,-6,-3,9],[12,12,6,6,23,20,6,1],[-2,6,-3,0,2]);
  z.alt=.085*pulse(.21,.385,.545,.68);z.drift=.095*drive;z.porcelain=[0,0,-8*pre+6*hitBeat];break;
 case 13:{
  const rock=sin(PI*8*p)*pulse(.028,.16,.69,.95);
  pose([-9,11,-7,-7,-25,4,2,6,14],[8,5,6,14,-24,-14,13,-6,-11],[-3,8,-8,-9,38,-9,3,5],[-3,3,1,8,-17,5,1]);
  z.lean+=4*rock;z.y+=5*rock;z.A[1]+=12*rock;z.L=[17*drive,-18*drive,0,-11*drive];z.cassette=[0,0,-16*pre+18*drive+7*rock];
  z.alt=.094*up(.41,.706);z.rush=.61*pulse(.13,.465,.48,.821)+.16*pulse(.64,.778,.785,.99);z.drift=-.029*pre;break}
 case 14:
  pose([-7,5,-4,-10,-13,0,0,5],[5,2,5,19,-14,0,0,-5],[3,6,-2,-16,24,0,0,1],[0,2,-2]);
  z.yaw=-.06*pre+.11*drive;z.wind-=4*drive;break;
 case 15:
  pose([-7,12,3,-9,12,-13,-12,-6,-6],[14,7,6,13,-16,-13,-17,-6,12],[5,-4,-3,14,-8,-8,14,5],[-6,6,-4,-9,11,8,7]);
  z.helmet=[0,0,-9*pre+13*drive];z.alt=.108*up(.22,.59)+.038*up(.677,.955);z.rush=.96*pulse(.326,.575,.63,.953);z.drift=-.071*pre;break;
 case 16:
  pose([-5,6,3,9,14,-9,12,-5],[1,-3,-4,-4,-24,12,-9,-2,11],[5,5,8,9,7,5,18,4],[-1,3,2,-8,7]);
  z.crane=[5*drive,-8*drive,13*drive-9*pre];z.alt=.138*up(.12,.922);z.wind+=3*drive;break;
 case 17:
  pose([-9,13,-7,-14,8,-19,-3,-4,11],[12,0,5,-11,-17,6,-28,-2,-16],[5,11,4,24,19,9,7,5],[-3,5,-4,-6,8,4,19]);
  z.water=[3*drive,0,-7*pre+8*drive];z.rush=.54*pulse(.295,.562,.73,.977);z.alt=.093*up(.28,.692);break;
 case 18:
  pose([-7,7,-5,-4,9,-19,-12,5,11],[4,-4,5,4,-10,7,-22,-6,-8],[5,9,1,7,8,8,23,4],[-3,5,-3,1,6,-5,4]);
  z.parasol=[0,0,-8*pre+9*drive-5*hitBeat];z.alt=.109*up(.223,.859);z.drift=.162*up(.22,.932);z.wind-=3*drive;break;
 case 19:
  pose([-4,1,-2,-13,12,4,-8,4],[2,-1,3,4,-14,5,-8,-4],[2,1,-2,-3,21,-3,8,2]);
  z.watch=[0,0,12*pre-16*drive+14*hitBeat];z.rush=.53*pulse(.525,.561,.785,.842);z.opacity=1-.89*(pulse(.495,.52,.56,.6)+pulse(.774,.803,.85,.886));break;
 case 20:
  pose([-8,12,-6,-3,-23,-8,11,6,13],[11,-3,4,19,-16,16,-10,-4,-12],[4,14,5,12,32,-4,20,5],[-5,6,-3,-6,15,5,4]);
  z.sword=[0,0,6*pre+3*drive-14*hitBeat];z.alt=.181*up(.209,.62)+.062*up(.708,.979);z.rush=.87*pulse(.319,.609,.723,.974);break;
 case 21:
  pose([-3,3,4,7,11,0,15,-5],[5,1,-4,-3,-17,7,-2,-3],[3,6,6,15,8,10,19,6],[-5,3,-3]);
  z.L=[-13*drive,-14*drive,0,6*drive];z.R=[7*drive,-7*drive];z.koi=[8*drive,-4*drive,17*drive];z.alt=.069*up(.135,.942);z.drift=.119*up(.17,.94);break;
 case 22:{
  const ram=pulse(.333,.596,.714,.986),lift=pulse(.155,.345,.447,.605);
  pose([-9,7,-5,-8,-14,0,0,6],[6,2,4,12,-19,0,0,-4],[3,8,4,-5,21,0,0,4],[-2,4,-3]);
  z.shield=[13*ram-6*lift,-22*lift,-7*lift+4*ram];z.B=[z.shield[0],z.shield[1]];z.rush=.61*ram;z.alt=.041*up(.374,.61);break}
 case 23:
  pose([-4,7,4,-8,11,-15,-9,-4,11],[6,0,-6,9,-12,9,-22,3,-13],[5,6,7,4,11,13,11,4],[-4,3,2]);
  z.mirror=[0,0,-13*pre+9*drive];z.L=[19*drive,-20*drive,4*drive,9*drive];z.alt=.129*up(.14,.908);z.drift=.07*sin(TAU*p);break;
 case 24:{
  const draw=pulse(.012,.359,.453,.529),snap=pulse(.45,.493,.524,.79);
  pose([-8,10,-3,6,5,-17,0,4,-10],[2,2,2,3,-4,4,1,-2,12],[-4,5,-1,-5,6,-4,4],[-3,2,-2]);
  z.B[0]+=-12*draw+12*snap;z.A[0]+=6*draw;z.bow=[0,0,-3*draw+4*snap];
  z.alt=.098*up(.215,.658);z.drift=-.096*pulse(.104,.363,.61,.96);break}
 case 25:{
  const pull=pulse(.084,.28,.39,.616),tip=pulse(.4,.599,.691,.96);
  pose([-6,6,-4,0,0,-9,-7,-2],[4,1,4,0,0,14,9,-3],[3,8,3,0,0,3,12,4],[-4,4,-2]);
  const dx=-5*pull+7*tip,dy=-14*pull,rot=-3*pull+5*tip;
  z.A=[dx,dy];z.pole=[dx,dy,rot];z.flag=[dx+1.9*rot,dy,rot+4*tip];z.alt=.115*up(.221,.643);z.rush=.67*pulse(.363,.635,.738,.981);break}
 case 26:{
  const cut1=pulse(.213,.309,.353,.44),cut2=pulse(.365,.486,.505,.611),cut3=pulse(.544,.676,.765,.965);
  pose([-6,15,6,-10,7,-9,11,-7,12],[6,4,-3,-7,-14,6,-8,5,-11],[7,6,7,16,29,6,17,-3],[-4,3,-2,-6,-7]);
  z.lean+=6*cut1-6*cut2;z.knife=[0,0,13*cut1-16*cut2+15*cut3];z.A[1]+=21*cut1-19*cut2;
  z.alt=.048*cut1+.147*cut2+.043*cut3;z.rush=.83*cut1+.72*cut2+.98*cut3;z.opacity=1-.64*(up(.208,.299)+up(.37,.47)+up(.562,.662));break}
 case 27:
  pose([-4,6,5,-10,18,-13,12,-6,7],[7,-2,-5,8,-14,11,8,4,-9],[3,6,6,6,14,12,0,3],[-4,3,-2,-8,-8,0,4]);
  z.R=[-12*pre+17*drive,15*pre-19*drive,0,8*drive];z.lantern=[0,0,17*pre-16*drive+12*hitBeat];
  z.alt=.124*up(.193,.792)+.051*up(.792,.978);z.rush=.38*up(.207,.92);z.wind+=4*drive;break;
 case 28:
  pose([-4,3,-4,-11,-8,8,-13,5,-14],[5,0,3,4,15,-7,-15,-4,14],[3,7,3,4,-29,11,19,4],[-3,3,-3,-4,9,-4,-8]);
  z.alt=.055*pulse(.236,.471,.6,.816);z.wind-=5*drive;break;
 case 29:{
  const pluck=sin(p*PI*29)*pulse(.08,.22,.646,.778);
  pose([-5,5,4,4,-10,-4,-8,3],[3,1,-3,7,7,4,-3,-5],[4,7,6,8,12,3,9,6],[-4,2,-2,-3,-4]);
  z.A[0]+=6*pluck;z.A[1]+=6*pluck;z.pluck=[0,0,9*pluck-12*hitBeat];z.lute=[0,0,3*pre-2*drive];z.alt=.061*up(.22,.88);break}
 }
 if(id===1){z.A=[-z.x*.82,-z.y*.48,0,0];z.lean*=.8}
 if(id===24){z.B[0]*=.64;z.wind*=.6}
 if(id===20){z.A[1]*=.78;z.wind*=.71}
 z.x-=6*r;z.lean-=5*r;z.y+=4*r;
 return z
}

  function setEnv(ctx, body, lite) { c = ctx; b = body; liteMode = !!lite; }
  function bindIdle(img) { readyArt = img; if (!restBound) bindTiles(restMap); }
  function bindTwins(img) { master = img; if (!twinsBound) { guards.forEach(bind); twinsBound = true; } }
  function isIdleReady() { return restBound; }
  function isTwinsReady() { return twinsBound; }
  return { setEnv, bindIdle, bindTwins, isIdleReady, isTwinsReady, specs, guards, score, emptyPose, solo, animateRig, prepareMesh, equipSkin, drawSkin, detail, shapeBoundary, motion, figure, drawStance, hasGpu, bell, ease, clamp };
})();
