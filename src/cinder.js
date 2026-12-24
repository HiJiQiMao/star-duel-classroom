// Artwork coordinates are joint landmarks on the supplied master illustration.
// Build small texture plates once. Animated transforms are driven by the stage clock.
const drawCinder=(()=>{
 const {sin,cos,atan2,hypot,acos,min,max,PI}=Math;
 let parts=null;
 function bind(img){
  function part(x,y,w,h,d){
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;
   const ctx=cv.getContext('2d');ctx.translate(-x,-y);ctx.clip(new Path2D(d));
   ctx.drawImage(img,x,y,w,h,x,y,w,h);return {cv,x,y};
  }
  return {
   face:part(411,115,179,184,`M446 217 L436 211 449 209 430 205 450 201 423 197 442 193 431 190 451 185 420 184 Q435 182 445 174 Q431 176 421 166 Q433 173 447 164 L429 160 452 157 Q442 153 440 142 Q450 153 463 149 Q443 142 445 130 Q449 145 475 139 L468 133 485 137 Q476 127 483 117 Q481 134 495 133 Q518 116 549 130 Q525 123 516 130 Q547 128 561 153 L562 138 565 158 Q579 158 578 150 L575 164 588 173 573 169 Q586 182 578 198 Q578 178 563 183 L574 205 563 196 568 216 556 203 556 218 548 204 547 212 551 219 545 222 546 226 542 228 544 230 540 234 Q538 251 530 249 L514 246 Q497 255 493 285 L460 263 455 223 439 221 448 219Z`),
   trunk:part(313,207,238,257,`M321 313 Q352 234 425 240 L430 217 439 214 487 239 486 266 513 249 544 276 519 286 535 302 532 359 520 410 523 451 515 454 510 431 477 430 471 452 358 437 367 403 365 403 323 433 319 426 354 390Z`),
   belt:part(324,416,189,130,`M360 424 Q401 412 477 441 L484 461 506 482 474 529 425 543 346 504 339 485Z`),
   leadThigh:part(417,456,252,168,`M429 501 L476 462 493 465 508 477 528 484 537 479 581 494 610 506 617 512 609 514 Q655 535 657 551 L663 595 630 607 563 613 551 606 527 603 422 551Z`),
   leadShin:part(555,516,120,249,`M562 580 L574 546 Q619 516 655 545 L663 605 659 635 665 659 650 676 644 705 635 708 635 744 598 751 593 709 586 707 584 684 Q551 672 568 644 L568 625 561 619Z`),
   frontFoot:part(569,712,168,115,`M584 733 L597 738 623 731 630 740 635 722 649 718 650 746 Q671 751 663 764 L680 776 684 782 Q703 787 714 788 L720 793 725 810 Q704 827 639 816 L612 813 575 813 576 789 583 765Z`),
   rearThigh:part(206,441,255,243,`M358 460 L396 445 454 487 424 550 331 644 316 664 244 633 223 600 240 587 253 569 295 524 276 535 228 569 224 565 242 545 279 518 307 506 319 495 338 486Z`),
   rearShin:part(119,566,229,199,`M251 580 L288 577 Q344 604 324 652 L296 683 265 699 231 723 197 716 169 747 130 731 144 707 143 695 153 681 154 652 163 640 207 607 221 594Z`),
   rearFoot:part(74,711,120,138,`M112 723 L135 721 167 736 174 746 155 768 161 782 151 787 152 807 159 836 110 840 Q83 842 84 827 L88 798 97 767 106 737Z`),
   leftArm:part(479,275,181,144,`M489 317 L512 287 Q541 286 559 309 L573 319 579 320 587 330 598 320 633 320 Q651 328 657 354 L646 388 Q636 414 596 407 L517 374Z`),
   leftWrist:part(547,215,117,195,`M567 361 L583 332 598 319 597 301 590 282 574 275 566 266 553 251 Q553 243 563 246 L562 238 Q565 223 597 226 Q608 230 614 266 L621 271 627 293 633 320 Q652 330 657 352 Q650 390 627 400 Q581 419 567 361Z`),
   rightArm:part(232,231,218,216,`M402 242 Q345 235 317 286 L266 320 251 342 247 379 Q231 410 264 423 L271 436 311 429 335 412 339 368 Q386 377 420 298 Q430 255 402 242Z`),
   rightWrist:part(238,349,147,161,`M247 390 Q263 357 304 364 Q338 368 338 399 L322 418 331 440 355 446 367 457 368 469 356 485 330 489 305 478 298 455 287 426 272 432 249 415Z`),
   halo:(()=>{const cv=document.createElement('canvas');cv.width=cv.height=160;const g=cv.getContext('2d'),f=g.createRadialGradient(80,80,0,80,80,80);f.addColorStop(0,'#fff6c8');f.addColorStop(.26,'#ff9624dd');f.addColorStop(.58,'#ff450055');f.addColorStop(1,'#ff200000');g.fillStyle=f;g.fillRect(0,0,160,160);return cv})()
  };
 }
 function ease(f,a,b){const x=min(1,max(0,(f-a)/(b-a)));return x*x*(3-2*x)}
 function move(c,p,x0,y0,x,y,q=0){c.save();c.translate(x,y);c.rotate(q);c.drawImage(p.cv,p.x-x0,p.y-y0);c.restore()}
 function link(c,p,x0,y0,x1,y1,X,Y,x,y){
  const q=atan2(y1-y0,x1-x0),u=atan2(y-Y,x-X),s=hypot(x-X,y-Y)/hypot(x1-x0,y1-y0);
  c.save();c.translate(X,Y);c.rotate(u);c.scale(s,1);c.rotate(-q);c.drawImage(p.cv,p.x-x0,p.y-y0);c.restore();
 }
 function hinge(x,y,X,Y,A,B,dir){
  const d=max(.01,hypot(X-x,Y-y)),q=atan2(Y-y,X-x)+dir*acos(min(1,max(-1,(d*d+A*A-B*B)/(2*d*A))));
  return [x+A*cos(q),y+A*sin(q)];
 }
 return function render(c,img,a,t,lite){
  const b=parts||(parts=bind(img)),m=a.move,f=a.p||0,u=m?.ult,hit=m?.impact||.49,guard=a.brace??(!m&&a.id===9?1:0);
  // 0: 烈焰突拳, 1: 狐火回旋, 2: 赤狐追猎, 3: 炎环踏爆, 4: 大招
  const sk=m?(u?4:(m.skill!=null?m.skill:((a.attacks||1)-1)%4)):-1;
  const attack=m?(ease(f,hit-(u?.205:.19),hit-.012)-ease(f,hit+.048,hit+(u?.246:.31))):0;
  const load=m?(ease(f,0,hit-.22)-ease(f,hit-.19,hit-.035)):0;
  const pass=m?(ease(f,.06,.37)-ease(f,.65,.95)):0;
  const hop=m?sin(PI*ease(f,.75,.962)):0,whip=m?sin(PI*ease(f,hit-.19,hit+.06)):0;
  const hurt=a.recoil||0,miss=a.hit?.miss?hurt:0,back=hurt-miss,sway=lite?0:sin(t*3.65+.12),breath=lite?0:sin(t*3.65-1.22);
  // Both quick jabs lead into the scored impact. The front wrist is extended
  // through hit stop, irrespective of the class tempo and trial duration.
  const jabL=sk===0?sin(PI*ease(f,hit*.11,hit*.52)):0;
  const jabR=sk===0?sin(PI*ease(f,hit*.38,hit*.79)):0;
  const knee=sk===3?ease(f,.015,hit*.54)-ease(f,hit*.59,hit):0;
  const stamp=sk===3?ease(f,hit-.085,hit)-ease(f,hit+.046,Math.min(1,hit+.245)):0;
  const rise=sk===2?sin(PI*ease(f,hit-.16,hit+.22)):0;
  const spin=sk===3?sin(PI*ease(f,hit-.09,Math.min(1,hit+.205))):0;
  const rush=sk===1?attack:0;
  // Hip translation, torso lean and an independently tracking head.
  const dx=5*sway-30*load+(sk===1?86:sk===3?38:52)*attack+24*jabL-23*back;
  const dy=5*breath+(u?54:sk===2?44:32)*load+(sk===1?22:10)*attack-46*rise-34*knee+47*stamp+27*miss-11*back;
  const lean=.019*sway-.18*load+(sk===1?.29:sk===2?-.16:sk===3?.22:.174)*attack+.09*jabL-.07*jabR-.295*back+.16*miss+.046*guard;
  const tx=(x,y)=>426+dx+(x-426)*cos(lean)-(y-450)*sin(lean),ty=(x,y)=>450+dy+(x-426)*sin(lean)+(y-450)*cos(lean);
  // Grounded lead and trailing shoes, flexing knees and a lifted heel in recovery.
  const rearX=153-29*pass+54*hop-26*rush,rearY=726-33*hop-7*attack-38*rise;
  const leadX=614+12*pass-64*hop+24*rush-36*knee,leadY=741-52*hop-18*load-39*rise-122*knee;
  const xk=607+.64*dx+16*load-31*hop+18*knee,yk=577+.44*dy-33*hop-22*rise-86*knee;
  const xr=266+.56*dx+6*dy*.34-8*attack+31*hop,yr=612+.6*dy-20*hop-18*rise;
  link(c,b.leadShin,607,577,614,741,xk,yk,leadX,leadY);
  link(c,b.leadThigh,456,505,607,577,456+dx,505+dy,xk,yk);
  move(c,b.frontFoot,614,741,leadX,leadY,.21*hop+.12*load+.24*rise);
  link(c,b.rearShin,266,612,153,726,xr,yr,rearX,rearY);
  link(c,b.rearThigh,381,490,266,612,381+dx,490+dy,xr,yr);
  move(c,b.rearFoot,153,726,rearX,rearY,-.26*hop+.09*attack-.18*rise);
  move(c,b.belt,426,450,426+dx,450+dy,lean*.4);
  const Sx=tx(517,329),Sy=ty(517,329);
  const punchExt=sk===0?max(attack,jabL*.68):attack;
  const reach=69+8*breath-28*load+(sk===1?174:sk===2?92:sk===3?73:178)*punchExt-15*guard-10*back;
  const height=-78+7*sway+(sk===2?64:22)*load+(sk===2?-119:sk===3?152:86)*punchExt-24*jabL-17*guard+57*back+21*miss;
  const extension=min(1,221.98/max(1,hypot(reach,height)));
  const Px=Sx+reach*extension,Py=Sy+height*extension;
  const [ex,ey]=hinge(Sx,Sy,Px,Py,105,117,1);
  if(!lite&&(whip>.24||jabL>.35||rise>.3)){
   for(let k=1;k<=2;k++){
    c.save();c.globalAlpha=.28/k*max(whip,jabL,rise);
    link(c,b.leftWrist,614,365,586,251,ex-24*k,ey+(sk===2?34*k:-8*k),Px-38*k,Py+(sk===2?46*k:-12*k));
    c.restore();
   }
  }
  link(c,b.leftArm,517,329,614,365,Sx,Sy,ex,ey);
  link(c,b.leftWrist,614,365,586,251,ex,ey,Px,Py);
  move(c,b.trunk,426,450,426+dx,450+dy,lean);
  move(c,b.face,478,238,tx(478,238),ty(478,238),lean*.42+.022*breath+.091*load-.16*rise-.18*back+.15*miss);
  // Rear shoulder stays attached to the jacket. Alternates punch in 普攻·连拳.
  const Ax=tx(375,285),Ay=ty(375,285),cover=guard||0;
  const Gx=Ax-39+7*sway+66*load+(sk===3?9:114)*attack+136*jabR+98*cover-32*back;
  const Gy=Ay+179+7*breath-35*load-(sk===3?113:74)*attack-138*jabR-112*cover-12*back;
  const [gx,gy]=hinge(Ax,Ay,Gx,Gy,130,90,1);
  link(c,b.rightArm,375,285,296,388,Ax,Ay,gx,gy);
  link(c,b.rightWrist,296,388,336,464,gx,gy,Gx,Gy);
  if(!lite&&(whip>0||load>.08||u||a.ready||jabL>.2||jabR>.2||rise>.1||spin>.1)){
   c.save();c.globalCompositeOperation='lighter';
   const fx=sk===3?leadX:jabR>jabL?Gx:Px,fy=sk===3?leadY+46:jabR>jabL?Gy:Py;
   const power=.42*load+.88*max(whip,jabL,jabR,rise,spin)+(a.ready?.26:0)+.45*attack;
   const r=48+68*power;
   c.globalAlpha=min(.94,power);c.drawImage(b.halo,fx-r,fy-r,2*r,2*r);
   // ⑤ 必杀·焰狐天降：下蹲蓄力旋涡 + 地面烈焰放射爆破
   if(u){
    if(load>.08){
     c.save();c.translate(426+dx,760);c.scale(1,.32);c.rotate(t*8);
     c.globalAlpha=load*.85;c.strokeStyle='#ffd472';c.lineWidth=14;
     c.beginPath();c.arc(0,0,150+90*(1-load),0,PI*1.45);c.stroke();
     c.strokeStyle='#ff5410';c.lineWidth=26;c.globalAlpha=load*.48;
     c.beginPath();c.arc(0,0,210+70*(1-load),PI*.6,PI*2.1);c.stroke();
     c.restore();
    }
    const burst=ease(f,hit-.04,hit+.1)-ease(f,hit+.14,hit+.42);
    if(burst>.04){
     c.save();c.translate(Px+110,790);
     c.globalAlpha=burst*.88;c.drawImage(b.halo,-290,-260,580,520);
     // Radiating eruption beams from ground impact
     for(let n=0;n<11;n++){
      const ang=-PI*.12-n*(PI*.76/10),len=(230+n%3*85)*burst;
      c.save();c.rotate(ang);
      c.globalAlpha=burst*.65;c.fillStyle=n%2?'#ff6214':'#ffd25c';
      c.beginPath();c.moveTo(0,-14*burst);c.lineTo(len,0);c.lineTo(0,14*burst);c.closePath();c.fill();
      c.globalAlpha=burst*.95;c.fillStyle='#fff9d6';
      c.beginPath();c.moveTo(0,-5*burst);c.lineTo(len*.78,0);c.lineTo(0,5*burst);c.closePath();c.fill();
      c.restore();
     }
     c.restore();
    }
   }
   // ① 普攻·连拳：三段急速拳风与火星
   if(sk===0&&(jabL>.15||jabR>.15||whip>.15)){
    const pwr=max(jabL,jabR,whip);
    c.save();c.translate(fx,fy);c.lineCap='round';
    for(let n=0;n<5;n++){
     const yy=(n-2)*16;
     c.globalAlpha=pwr*.85;c.strokeStyle=n%2?'#ff7818':'#ffe07d';c.lineWidth=(10-Math.abs(n-2)*2)*pwr;
     c.beginPath();c.moveTo(54,yy);c.lineTo(-140*pwr,yy+sin(t*40+n)*8);c.stroke();
    }
    c.restore();
   }
   // ② 狐火回旋 · 横扫尾迹
   if(sk===1&&attack>.06){
    c.save();c.translate(Px,Py);
    for(let n=0;n<9;n++){
     const j=n-4,tail=(240+n%3*95)*attack;
     c.globalAlpha=whip*(.85-Math.abs(j)*.08);c.fillStyle=n%3===0?'#fff4bd':n%2?'#ff9d2e':'#ff4a08';
     c.beginPath();c.moveTo(46,j*7);c.quadraticCurveTo(-tail*.45,j*22+sin(t*36+n)*16,-tail,j*12-12);c.quadraticCurveTo(-tail*.4,j*14,46,j*7+8);c.fill();
    }
    c.restore();
   }
   // ③ 赤狐追猎 · 手臂带起火弧
   if(sk===2&&rise>.08){
    c.save();c.translate(460+dx,460+dy);c.lineCap='round';
    const rArc=235;
    c.globalAlpha=rise*.55;c.strokeStyle='#ff4400';c.lineWidth=46*rise;
    c.beginPath();c.arc(0,0,rArc,-1.45,1.05);c.stroke();
    c.globalAlpha=rise*.92;c.strokeStyle='#ffc44d';c.lineWidth=18*rise;
    c.beginPath();c.arc(0,0,rArc,-1.35,.95);c.stroke();
    c.globalAlpha=rise;c.strokeStyle='#fffbe0';c.lineWidth=6*rise;
    c.beginPath();c.arc(0,0,rArc,-1.18,.8);c.stroke();
    c.restore();
   }
   // ④ 炎环踏爆 · 前脚着地后向外扩散
   if(sk===3&&spin>.08){
    c.save();c.translate(leadX,leadY+67);c.scale(1,.198);c.rotate(t*12);c.lineCap='round';
    const rW=86+300*ease(f,hit-.064,Math.min(1,hit+.211));
    c.globalAlpha=spin*.58;c.strokeStyle='#ff4800';c.lineWidth=52*spin;
    c.beginPath();c.arc(0,0,rW,-.4,PI*1.55);c.stroke();
    c.globalAlpha=spin*.92;c.strokeStyle='#ffcc55';c.lineWidth=22*spin;
    c.beginPath();c.arc(0,0,rW,-.2,PI*1.35);c.stroke();
    c.globalAlpha=spin;c.strokeStyle='#fffbe4';c.lineWidth=7*spin;
    c.beginPath();c.arc(0,0,rW,0,PI*1.1);c.stroke();
    c.restore();
   }
   // Forward blazing embers on every strike
   if(attack>.06||jabL>.25||jabR>.25||rise>.2||spin>.2){
    const ep=max(whip,jabL,jabR,rise,spin);
    for(let n=0;n<10;n++){
     const sp=(n/10-.45)*1.5,dist=(55+n*21)*max(attack,ep);
     c.globalAlpha=ep*(.9-n*.04);c.fillStyle=n%3?'#ffbe55':'#fff7d0';
     c.beginPath();c.arc(fx+cos(sp)*dist,fy+sin(sp)*dist,4.5+n%3*2,0,PI*2);c.fill();
    }
   }
   c.restore();
  }
  return sk===3?[leadX,leadY+67]:[Px,Py];
 };
})();
