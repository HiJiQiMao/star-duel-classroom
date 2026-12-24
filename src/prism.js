// 折光 · articulated 2D figure. Native coordinate space of the supplied duel portrait.
// Keep only the occupied sub-rectangles of the joint layers, shared between matches.
const prismRig=(()=>{
 let rig=null;
 function prepare(img){
  const parts={};
  const cut=(id,x,y,w,h,d)=>{
   const tile=document.createElement('canvas');tile.width=w;tile.height=h;
   const c=tile.getContext('2d');c.translate(-x,-y);c.clip(new Path2D(d));c.drawImage(img,x,y,w,h,x,y,w,h);
   parts[id]=[tile,x,y];
  };
  cut('wingA',1410,45,312,250,'M1423 245Q1428 181 1463 115L1449 169L1430 228Q1458 151 1486 134L1576 52L1550 101L1525 121L1512 121L1432 242Q1515 140 1616 101L1713 66L1606 181L1695 168L1618 214L1575 219L1551 231L1433 255Z');
  cut('wingB',1414,229,292,134,'M1425 247L1515 247L1564 259L1570 266L1520 271L1607 292L1690 353L1652 345L1596 339L1555 327L1508 303L1440 269Z M1567 250L1606 246L1589 253L1601 255L1580 257Z');
  cut('wingC',1410,235,184,212,'M1423 249L1482 284L1542 333L1500 314L1532 357L1574 442L1510 388L1488 360L1457 313L1469 359L1433 317Z');
  cut('veilL',1240,397,232,337,'M1246 546L1320 418L1340 414Q1348 551 1376 589L1408 625L1451 660L1405 636Q1405 692 1424 719L1351 654L1335 630L1324 669L1328 710L1281 628Z');
  cut('veilR',1350,391,295,327,'M1365 432L1405 405Q1480 495 1554 526Q1614 560 1624 646L1633 696Q1608 656 1562 626L1546 598L1542 643L1485 621L1412 579L1384 521Z');
  cut('leftLeg',1097,388,291,456,'M1325 397L1371 436Q1360 465 1341 474Q1311 489 1261 599L1243 618L1206 697L1213 699L1188 745L1185 758L1191 774L1189 823L1175 822L1177 805L1168 818L1160 831Q1137 838 1105 832L1109 818L1126 806L1141 779L1147 766L1150 741L1155 733L1163 688L1171 686L1173 677L1178 677Q1192 626 1214 601L1230 555L1242 522Z');
  cut('rightLeg',1347,381,293,461,'M1364 430L1395 387L1439 448Q1467 500 1479 561L1494 586L1509 606Q1534 629 1549 676L1559 675L1576 731L1586 740L1594 778L1608 801L1624 816L1628 829Q1606 837 1575 828L1564 811L1560 817L1561 821L1550 818L1546 772L1551 749L1532 720L1518 699L1525 695Q1496 670 1475 619L1445 589L1415 550L1392 504Z');
  cut('sashR',1383,363,340,303,'M1390 372Q1422 438 1449 447L1458 467L1479 474L1488 465Q1612 479 1640 510Q1702 550 1688 605L1674 650Q1703 551 1584 503L1495 496Q1422 466 1390 411Z');
  cut('sashL',1133,373,225,319,'M1332 378Q1266 402 1242 410C1165 438 1152 513 1195 558L1215 545C1176 517 1159 455 1235 435L1280 420Q1241 473 1228 526Q1126 614 1149 678Q1140 626 1184 600Q1239 565 1269 513L1345 392Z');
  cut('tabard',1300,344,139,206,'M1313 382L1330 353L1408 347L1422 417L1397 411L1387 478L1401 516L1343 467L1337 411L1319 431L1329 397Z');
  cut('core',1281,203,166,209,'M1313 245Q1346 238 1342 219L1340 207L1373 205L1378 227L1396 233Q1425 225 1433 249L1432 279Q1443 303 1419 321L1404 377L1372 404L1321 379L1332 349L1321 319L1325 293L1323 275Z');
  cut('head',1264,100,164,148,'M1370 224L1364 218L1347 217L1337 211L1319 217L1312 211L1317 222L1293 221L1284 205L1286 222Q1265 212 1283 187L1289 171L1282 184Q1268 155 1294 132Q1334 91 1368 117L1396 149Q1423 157 1406 189L1387 203L1374 208Z');
  cut('backArm',1394,231,109,258,'M1405 242Q1424 229 1430 248L1433 287L1441 321L1440 338L1450 367L1460 391L1474 433Q1486 438 1491 451L1486 458L1481 454L1482 463L1475 469L1466 467L1457 458L1454 432L1427 387L1416 337L1415 308L1404 271Z');
  cut('sleeve',1231,228,113,139,'M1240 325L1252 321L1260 302L1268 295L1276 277L1281 278Q1292 226 1324 241Q1343 247 1328 273L1304 301L1299 309L1288 329L1257 353Q1236 363 1236 334Z');
  cut('ribbon',1191,268,132,155,'M1279 288L1262 279L1248 299L1257 294L1263 286L1274 296Z M1291 303L1286 329Q1293 352 1274 390L1294 366L1291 335L1302 352L1307 329L1299 299Z');
  cut('forearm',1168,258,109,112,'M1179 280L1190 267L1201 277L1229 307L1257 320Q1274 335 1262 346L1252 354Q1246 359 1236 351L1211 333L1193 301L1180 289Z');
  cut('palm',1103,235,100,58,'M1195 271L1184 282L1173 276L1145 278L1108 257L1117 255L1109 250L1127 255L1121 250L1131 252L1144 259L1160 257L1151 249L1155 246L1182 255Z');
  cut('gem',1120,165,54,93,'M1147 173L1165 210L1147 246L1127 210Z');
  const h=document.createElement('canvas');h.width=h.height=144;
  const g=h.getContext('2d'),gl=g.createRadialGradient(72,72,4,72,72,72);
  gl.addColorStop(0,'#f2f6ff');gl.addColorStop(.32,'#d486ffcc');gl.addColorStop(.68,'#6c5eff55');gl.addColorStop(1,'#8536ff00');
  g.fillStyle=gl;g.fillRect(0,0,144,144);parts.halo=h;
  return parts;
 }
 const rotate=(c,x,y,angle)=>{c.translate(x,y);c.rotate(angle);c.translate(-x,-y)};
 const ease=(v,l,h)=>{let f=Math.min(1,Math.max(0,(v-l)/(h-l)));return f*f*(3-2*f)};
 function draw(c,img,a,t,lite){
  if(!rig)rig=prepare(img);
  const drawLayer=id=>{let part=rig[id];c.drawImage(part[0],part[1],part[2])};
  function turn(id,x,y,r){ c.save();rotate(c,x,y,r);drawLayer(id);c.restore() }
  const p=a.move?a.p:0,ult=!!a.move?.ult,impact=a.move?.impact||.55,R=a.recoil||0;
  const wind=ease(p,.008,impact*.49)-ease(p,impact*.49,impact*.81),cast=ease(p,impact*.51,impact*.83)-ease(p,impact+.075,1),breath=lite?0:Math.sin(t*2.76),pulse=lite?0:Math.sin(t*3.45+.7),flutter=lite?0:Math.sin(t*2.4);
  // Slash passes through a high wrist; the rain cast stays aloft. In a step the
  // wings tuck in, then fan out on recovery. The barrier opens both arms.
  const type=ult?-1:a.move?.skill,slash=type===0,rain=type===1,step=type===2,ward=type===3;
  const release=(ult?1.18:1)*cast,brace=a.brace||0;
  const pass=ease(p,impact*.42,impact*.72)-ease(p,impact*.72,impact);
  const angle=.021*breath+.136*wind+(step?.155:rain?.08:ward?-.042:-.122)*release+.21*R,drift=-breath*4+R*6,fly=ult?1:0;
  const pos=c.getTransform();
  c.save();c.translate(0,drift);
  turn('veilL',1330,417,-.046*flutter-.11*release-.08*wind);
  turn('veilR',1394,418,-.045*pulse-.18*release-.06*wind);
  turn('leftLeg',1346,423,(step?.164:.035)*cast+fly*.15*wind-.022*R);
  turn('rightLeg',1388,420,-.025*cast-fly*.2*cast+.032*R);
  turn('sashR',1402,404,.054*flutter-.25*release-.15*R);
  turn('sashL',1330,387,.029*pulse-.13*cast-.071*wind);
  drawLayer('tabard');
  rotate(c,1368,387,angle);
  const beat=flutter*.078+.32*brace+wind*.355+release*(step?.54:ward?-.253:rain?-.08:.073)+R*.16-(step?.23*pass:0);
  turn('wingA',1424,258,beat*.83);
  turn('wingB',1424,258,beat*.35);
  turn('wingC',1424,258,-beat*.46);
  turn('backArm',1416,261,-.04*pulse-(ward?.94:rain?.16:step?.27:.52)*release+.11*wind-.29*R);
  drawLayer('core');turn('head',1354,217,-.6*angle+.035*pulse-.138*R);
  const upper=.05*breath-.21*brace-.51*wind+release*(rain?1.13:step?-.26:ward?.72:slash?.565:.795)-R*.48+(slash?.55*pass:0);
  rotate(c,1309,265,upper);turn('ribbon',1270,298,-upper*.79+flutter*.07);drawLayer('sleeve');
  const lower=.046*pulse+.31*brace+.68*wind+(rain?.18:step?.48:ward?-.16:slash?-1.01:-.61)*cast-.64*R+(slash?.61*pass:0);
  rotate(c,1251,337,lower-upper);drawLayer('forearm');
  rotate(c,1189,274,-lower+wind*.25+(rain?-.21:ward?.83:slash?-.15:.43)*cast+R*.3);drawLayer('palm');
  const map=pos.inverse().multiply(c.getTransform()),hand=map.transformPoint({x:1148,y:257});
  c.restore();
  const size=(1+.1*pulse+.32*wind+.25*(a.ready?1:0))*(1-cast*.9),gy=hand.y-46-7*flutter;
  if(size>.16){
   c.save();c.translate(hand.x-8*wind,gy);c.rotate(.14*pulse+.3*wind);c.scale(size*(.88+.12*breath),size);
   c.save();c.globalCompositeOperation='lighter';c.drawImage(rig.halo,-72,-72,144,144);c.restore();
   c.translate(-1147,-210);drawLayer('gem');c.restore();
  }
  if(!lite&&(wind>.08||cast>.05||a.ready)){
   c.save();c.globalCompositeOperation='lighter';
   // Crystal wing resonance pulse during charge & cast
   const wingGlow=Math.min(1,wind*.9+cast*.75+(a.ready?.28:0));
   if(wingGlow>.1){
    c.globalAlpha=wingGlow*.48;
    c.drawImage(rig.halo,1430,85,250,240);
   }
   // Rotating prismatic diamond seal at palm during charge/release
   const seal=Math.max(wind,cast*.9);
   if(seal>.08){
    c.save();c.translate(hand.x-18*cast,hand.y-12);
    const sr=(46+54*seal)*(ult?1.32:1);
    c.rotate(t*3.8+wind*1.4);c.globalAlpha=seal*.82;
    c.strokeStyle='#ffb3ff';c.lineWidth=ult?5:3.2;
    c.beginPath();c.moveTo(0,-sr);c.lineTo(sr*.72,0);c.lineTo(0,sr);c.lineTo(-sr*.72,0);c.closePath();c.stroke();
    c.rotate(Math.PI/4);c.strokeStyle='#8ceeff';c.lineWidth=2.2;c.globalAlpha=seal*.65;
    c.beginPath();c.arc(0,0,sr*.76,0,Math.PI*2);c.stroke();
    c.restore();
   }
   // Prismatic light beams & shimmering crystal shards shooting forward on cast
   if(cast>.06){
    c.save();c.translate(hand.x-14,hand.y-8);
    const rays=ult?5:3,len=(ult?196:134)*cast;
    for(let j=0;j<rays;j++){
     const ang=(j-(rays-1)/2)*(ult?.19:.16);
     c.save();c.rotate(ang);
     c.globalAlpha=cast*.35;c.strokeStyle=j%2?'#6ff7ff':'#e080ff';c.lineWidth=(ult?22:13)*cast;c.lineCap='round';
     c.beginPath();c.moveTo(0,0);c.lineTo(-len,0);c.stroke();
     c.globalAlpha=cast*.66;c.strokeStyle='#ffffff';c.lineWidth=(ult?7:4)*cast;
     c.beginPath();c.moveTo(0,0);c.lineTo(-len*.9,0);c.stroke();
     c.restore();
    }
    const shards=ult?12:8;
    for(let j=0;j<shards;j++){
     const ang=(j/shards-.5)*1.45+Math.sin(j*3.1)*.18;
     const d=(60+j*24)*cast*(ult?1.35:1);
     const sx=-Math.cos(ang)*d,sy=Math.sin(ang)*d,r=(10+j%3*5)*cast;
     c.save();c.translate(sx,sy);c.rotate(ang+t*4);
     c.globalAlpha=cast*.9;c.fillStyle=j%3===0?'#ffffff':j%2?'#ff9efb':'#7cf4ff';
     c.beginPath();c.moveTo(0,-r*1.5);c.lineTo(r*.7,0);c.lineTo(0,r*1.5);c.lineTo(-r*.7,0);c.closePath();c.fill();
     c.restore();
    }
    c.restore();
   }
   c.restore();
  }
  return [hand.x,hand.y];
 }
 // Shoot the floating gem from the hand, using its native facets and cached glow.
 draw.shard=(c,x,y,r,angle)=>{
  if(!rig||r<.001)return;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r/36,r/36);
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=.34;c.drawImage(rig.halo,-63,-63,126,126);c.restore();
  c.drawImage(rig.gem[0],-27,-45);c.restore();
 };
 return draw;
})();
function drawPrism(c,img,a,t,lite){return prismRig(c,img,a,t,lite)}
