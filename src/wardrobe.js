// The full-size ring uses the atlas fighter's proportions. Assemble the uniform
// once in pose space so a replay only needs a sprite blit and live spell light.
const wardrobe=(()=>{
 const ink='#101222',edge='#302431',ivory='#fff1c2',gold='#d6ac63',shadow='#080e20';
 const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
 const cloth=[
  // Jacket, trousers, reflection. Keep dark folds even for the pale costumes.
  ['bd2d25','272439','ff9232'],['183654','1a273b','87fff2'],['33553a','192f2a','ffe57e'],
  ['886cca','38325c','ffe5ff'],['9a4b1c','30242b','ffc547'],['dbd9e1','514965','ffecb1'],
  ['821c35','2a1b30','ff634c'],['768856','3e4b3e','cafc7b'],['4975ab','243654','99e1ff'],
  ['3c245e','221931','ffb452'],['a71d1e','32202c','ffd66d'],['10615b','123138','8df8d4'],
  ['c3d2ed','202e50','a4ceff'],['eba721','352640','ff92ff'],['263954','1e2944','85dbff'],
  ['ae1b36','241e32','ff636b'],['dbc595','443838','ffe28b'],['133e50','0d2637','73fcec'],
  ['bb6374','4a2339','ffd2b0'],['211f31','211e2a','f3c464'],['991f22','301c2c','ff9529'],
  ['79bde5','244566','e7fdff'],['544448','282028','f0c477'],['693a91','271939','f5acfb'],
  ['d5d9c6','153a3c','9cffe2'],['244ba1','1f2851','afceff'],['292234','211a2a','f33a43'],
  ['d76928','713239','ffe593'],['25516f','17283d','8be2f9'],['d76689','682e49','ffdeaa']
 ];
 // Head pitch is independent from spine tilt in the lunge and recoil poses.
 const shavedCuts=[
  'M-23 -26H24V2L11 11L5 8L-17 4L-23 5Z',
  'M-25 -27H27V8L-10 4L-24 -1Z',
  'M-26 -32H31V4L-8 2L-19 0L-26 -12Z',
  'M-27 -28H26V4L-17 3L-27 4Z',
  'M-24 -27H23V6L-23 3Z',
  'M-25 -28H26V7L-19 1L-25 3Z',
  'M-36 -21H16L18 9L-1 15L-9 24L-34 24Z',
  'M-26 -27H28V8L14 10L-18 5L-26 -6Z',
  'M-19 -20H18V5L-7 11L-17 1Z',
  'M-25 -24H23L17 9L11 6L-14 6L-25 -1Z',
  'M-18 -20H17V7L-13 12L-18 10Z',
  'M-19 -25H30V5L12 7L-14 8L-19 2Z',
  'M-22 -27H22L24 -8L18 10L-8 10L-22 3Z'
 ];
 const shavedPitch=[.12,.22,.26,.08,.11,.18,-.92,.31,-.22,.32,-.12,.17,.23];
 const shortHair=[3,6,7,11,13,15];
 const ribbons=new Set([5,10,14,16,20,22,24,25,26,27,28,29]);
 const textured=[1,8,10,12,17,22];
 // A texture is a small, masked part of the existing offline hero artwork.
 // Only the fighters in this scene request one. A late decode replaces any
 // provisional outfit on the next draw, including in the low-effects mode.
 function equip(a,wake){
  if(a.hero.img||!textured.includes(a.d.id))return;
  const url=artURLs.get(a.hero.id);if(!url)return;
  const mat=a.material=new Image();mat.decoding='async';
  mat.onload=()=>{mat.onload=null;for(const [id,v] of a.cache)if(v.plain)a.cache.delete(id);wake()};
  mat.src=url;
 }
 const rgb=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
 // Contour along the inside of the ponytail. Each point is attached to its
 // own atlas pose, so the cropped styles keep the ear, neck and raised arm.
 const haircuts=[
  'M85 4H202L193 47L187 84L163 90L130 151L77 167Z',
  'M510 98H638L629 159L622 183L589 190L569 224L523 242Z',
  'M921 36H1169L1149 94L1141 116L1064 106L970 118Z',
  'M45 413H173L165 457L158 491L133 503L105 562L54 551Z',
  'M443 405H538L534 442L522 460L488 509L445 519Z',
  'M822 449H1010L997 475L985 526L953 536L848 559Z',
  'M48 844H130L122 893L102 927L95 981L45 969Z',
  'M511 908H640L633 957L635 982L596 997L550 1042L519 1055Z',
  'M911 778H989L993 880L970 926L916 963Z',
  'M52 476H182L173 514L166 549L143 555L110 603L62 613Z',
  'M422 464H526L525 517L516 554L479 578L428 610Z',
  'M800 465H953L940 500L928 544L882 555L842 580L801 569Z',
  'M1270 589H1441L1429 622L1412 686L1370 738L1271 741Z'
 ];
 // One scratch surface, never retained by the two-entry replay cache.
 let scratch,g;
 const paths=new Map();
 function outline(path){
  let shape=paths.get(path);
  if(!shape){shape=new Path2D(path);paths.set(path,shape)}
  return shape;
 }
 function fabric(a,id,frame,sheet,points,scale,tones){
  const [sx,sy,w,h,ox,oy]=frame,n=a.d.id,f=a.female;
  if(!scratch){
   scratch=document.createElement('canvas');
   scratch.width=512;scratch.height=448;
   g=scratch.getContext('2d',{willReadFrequently:true});
  }
  if(w>scratch.width)scratch.width=w;
  if(h>scratch.height)scratch.height=h;
  g.clearRect(0,0,w,h);
  g.drawImage(sheet,sx,sy,w,h,0,0,w,h);
  if(f&&shortHair.includes(n)){
   g.save();g.translate(-sx,-sy);g.globalCompositeOperation='destination-out';g.fill(outline(haircuts[id]));g.restore();
  }
  if(n===4||n===19){
   g.save();g.translate(points[0]/scale+ox-sx,points[1]/scale+oy-sy);
   g.scale(1/scale,1/scale);
   g.globalCompositeOperation='destination-out';
   g.fill(outline(shavedCuts[id]));g.restore();
  }
  const pixels=g.getImageData(0,0,w,h),data=pixels.data;
  const coat=rgb(tones[0]),pants=rgb(tones[1]),hair=rgb(a.d.hair.slice(1));
  const dark=[2,4,13,14,19].includes(n),cold=n===17||n===8||n===12;
  const silver=[5,14,26].includes(n),dress=a.d.drape||a.d.plate||n===26;
  const [hx,hy,,,bx,by]=points;
  const backlight=rgb(tones[2]),urban=[6,7,13,15].includes(n);
  const cuff=urban?rgb(n===7?'859455':n===13?'70359d':n===6?'461929':'253345'):null;
  const edgeOffset=(w*3-2)*4;
  for(let j=0;j<h;j++){
   const y=(j+sy-oy)*scale,dy=y-hy,leg=y>by+1;
   for(let i=0,k=j*w*4;i<w;i++,k+=4){
    if(data[k+3]<4)continue;
    const r=data[k],v=data[k+1],b=data[k+2],x=(i+sx-ox)*scale,dx=x-hx;
    const light=(r+v+b)/3,red=r-Math.max(v,b),cool=b-r;
    const skin=r-v>11&&v-b>9&&r>75&&v-b>red*.32;
    const fringe=dx>-26&&dx<19&&dy<5&&dy>-38;
    const tail=dx<-13&&dx>-124&&dy>-59&&dy<61&&!leg&&b-v<38;
    if(urban&&dy>16&&y<by+2&&Math.abs(x-bx)<16&&(skin||light>142&&cool<43)){
     for(let z=0;z<3;z++)data[k+z]=light*(.06+cuff[z]*.0046);
    }else if(f&&dress&&skin&&dy>34&&y<by+1&&Math.abs(x-bx)<15){
     for(let z=0;z<3;z++)data[k+z]=light*(.043+coat[z]*.00281);
    }else if(f&&(fringe||tail)&&!skin&&r>70&&cool<55&&b>=v-8){
     for(let z=0;z<3;z++)data[k+z]=(light*.00375)*hair[z]+Math.max(0,light-181)*.62;
    }else if(silver&&!(id===8&&dx<0)&&dx>-30&&dx<23&&dy<0&&dy>-33&&light>10&&red<10){
     for(let z=0;z<3;z++)data[k+z]=Math.min(255,light*2.9+18)*hair[z]/255;
    }else if(skin&&(dark||cold)){
     if(cold){data[k]=light*(n===12?1:.45);data[k+1]=light*(n===17?.97:.88);data[k+2]=light*1.15}
     else{data[k]=r*.73;data[k+1]=v*.61;data[k+2]=b*.66}
    }else if(!skin){
     const seam=dress&&light>121&&Math.abs(cool)<41&&(leg||f&&dy>12);
     if(leg&&dress&&(seam||(!f&&red>14)||f&&cool>54)){
      // Replace white shoe soles and tracksuit piping with dyed leather.
      const value=.48+light/339;
      for(let z=0;z<3;z++)data[k+z]=pants[z]*value+light*.07;
     }else if(leg&&light>14&&(f?cool>2:cool>0||Math.abs(red)<10)){
      for(let z=0;z<3;z++)data[k+z]=light*(.29+pants[z]/(f?88:57));
     }else if(seam||(!f?red>8&&v-b<=Math.max(12,red*.34):cool>9&&b-v>8)){
      const value=seam?light*.83:Math.max(r,b),hue=leg&&dress?pants:coat;
      for(let z=0;z<3;z++)data[k+z]=value*(.058+hue[z]*.00475)+Math.max(0,light-108)*.32;
     }else if(dress&&!f&&dy>11&&y<by&&Math.abs(x-bx)<22&&light<86&&light>12){
      for(let z=0;z<3;z++)data[k+z]=light*(.63+coat[z]/143);
     }
    }
    // Catch the light from the sunset along the inner edge. Keep the ink contour.
    if(j>2&&i+2<w&&data[k+3]>190&&data[k-edgeOffset+3]<48&&light>29){
     const sheen=leg?.16:.39;
     for(let z=0;z<3;z++)data[k+z]+=(255-data[k+z])*sheen*(.32+backlight[z]*.0027);
    }
   }
  }
  g.putImageData(pixels,0,0);return scratch;
 }
 function tools(c,image){
  function at(x,y,angle,draw,sx=1,sy=sx){c.save();c.translate(x,y);if(angle)c.rotate(angle);c.scale(sx,sy);draw();c.restore()}
  function tone(x,y,u,v,...colors){const g=c.createLinearGradient(x,y,u,v);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g}
  function beam(x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
  function p(path,fill,stroke=null,w=.62){const d=outline(path);if(fill){c.fillStyle=fill;c.fill(d)}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(d)}}
  const l=(path,s,w)=>p(path,null,s,w);
  function oval(x,y,r,fill,stroke=null,w=.6,h=r){c.beginPath();c.ellipse(x,y,r,h,0,0,2*Math.PI);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}}
  function piece(path,x,y,w,h,u,v,a,b){
   if(!image)return false;
   c.save();c.clip(outline(path));c.drawImage(image,x,y,w,h,u,v,a,b);c.restore();return true;
  }
  const metal=(x,y,u,v)=>tone(x,y,u,v,'#725037','#f4d694','#fffbde','#c48942','#593120','#e1b870');
  function jewel(x,y,r,color){oval(x,y+.6,r+.7,shadow);oval(x,y,r,metal(x-r,y-r,x+r,y+r));oval(x,y,r*.68,color,ink,.38);oval(x-r*.24,y-r*.22,r*.24,'#fff')}
  function bloom(x,y,r,color){at(x,y,.3,()=>{for(let i=0;i<5;i++){c.rotate(1.257);oval(0,-2.2,1.55,color,'#58233399',.3,2.58);l('M0-1L0-3.2',ivory,.33)}oval(0,0,.98,gold)},r/5)}
  function sparkle(x,y,r,color){at(x,y,.15,()=>{beam(0,0,4,color+'77');p('M0-4L.65-.7L3 0L.65.5L0 4L-.62.53L-3 0L-.58-.5Z',color)},r/4)}
  return {c,p,l,tone,metal,at,oval,beam,piece,jewel,bloom,sparkle};
 }
 function dress(b,a,id,pts,palette){
  const {c,p,l,at,oval,piece,tone,metal,beam,bloom,jewel,sparkle}=b,d=a.d,n=d.id;
  const [hx,hy,sx,sy,bx,by,x,y,u,v]=pts;
  const [coat,base,light]=palette.map(t=>'#'+t),silk=d.drape;
  const tilt=clamp(Math.atan2(hx-bx,by-hy),-.68,.92);
  const fast=[2,4,10,11,12].includes(id),low=[1,7,12].includes(id);
  const frost=[3,8,17,21,28].includes(n),rim=frost?light:gold;
  const long=silk||[17,22,26].includes(n);
  const steel=(w)=>tone(-w,-2,w,5,ink,base,coat,light+'c4',coat,base,ink);
  const seam=(w)=>frost?tone(-w,0,w,3,coat,light,'#ffffff',light,coat):metal(-w,0,w,4);
  const fold=(w)=>tone(-w,-5,w,8,shadow,base,coat,base,coat,shadow);
  function sash(x0,y0,angle,size,col){
   at(x0,y0,angle,()=>{
    p('M4 -6 C-36 -19 -45 28 -95 12 Q-80 20 -71 20 L-89 25 C-45 35 -29 -3 3 6Z',tone(-17,-6,-10,15,base,col,base,col,shadow),ink,.5);
    l('M1 -5 C-36 -16 -45 29 -92 14 M-80 25 C-53 27 -31 1 -17 1',rim,.55);
    l('M1 2 C-33 -13 -58 38 -109 19 M-21 -5 Q-54 24 -82 20',col,.75);
   },size);
  }
  function plume(len,w,col){
   at(0,0,0,()=>{
    p('M1 0 Q-21 -20 -56 -2 Q-42 -4 -29 3 L-35 3 Q-13 12 1 0Z',tone(0,-11,-2,7,base,col,base),ink,.58);
    l('M-54 -2 Q-31 -13 -1 0 M-39 -6 Q-18 -4 0 1',light,.52);
   },len/56,w/18);
  }
  function shard(len,w,col){
   at(0,0,0,()=>{
    p('M1 1 L-27 -9 -56 -2 -29 8Z',tone(-11,8,-43,-12,base,col,'#ffffff',coat),light,.65);
    p('M0 0L-27 -8 -22 0 -56 -2 -29 8 -31 3Z',base+'ac');
    l('M-55 -2 L-22 0 0 1 M-27 -9 L-22 0 -29 8',ivory,.62);
   },len/56,w/18);
  }
  // Back ornaments move with the shoulder, independently of the front hand.
  function mantle(){
   if(n===0)at(sx-7,sy+8,fast?.24:-.12,()=>{
    beam(-33,-10,41,'#ff611f95');
    const fire=tone(-34,-35,-46,11,'#fff6b2','#ff9d31','#e73313d9','#b3271900');
    p('M6 13 Q-22 23 -47 8 Q-65 2 -77 -20 Q-64 -10 -58 -13 Q-73 -24 -70 -37 Q-53 -24 -42 -22 L-44 -39 Q-34 -36 -28 -26 L-24 -35 L-20 -23 Q-13 -20 -9 -14 L2 -11 Q-5 -4 -17 -5 Q-33 -3 -19 4Z',fire,'#ff9c38',.76);
    p('M-42 -36L-31 -22 -39 -25 M-32 -17Q-25 -13 -12 -15L-20 -11 -30 -13 M-57 -17Q-46 -13 -47 -2L-57 -9Q-44 8 -14 10Q-42 4 -43 -11Z','#fff1a0');
    l('M-66 -32Q-39 -19 -36 -11 M-19 -6Q-29 -2 -28 4T-52 7 M-18 -19L-9 -14 -1 -11',ivory,.8);
    beam(-20,-13,7,'#fff090aa');sparkle(-20,-13,3.4,'#ffffe1');
   });
   if(n===23)at(sx-11,sy+9,fast?.28:0,()=>{
    const edge='#efbcff';
    beam(-26,-13,46,'#cf75ff66');
    for(const dir of [1,-1])at(0,0,0,()=>{
     const wing='M4 0C-9 -23 -62 -68 -75 -56Q-67 -40 -68 -29Q-60 -31 -59 -21Q-48 -24 -46 -12Q-38 -16 -34 -7Q-21 -9 -11 1Z';
     p(wing,tone(-16,1,-50,-56,'#291842','#c277fa','#462872','#180f3a'),edge,1);
     for(let j=0;j<4;j++)at(0,0,j*.157,()=>{
      l('M-3 -1Q-27 -12 -63 -16',edge,.56);
      oval(-51,-14,3-j*.36,j%2?'#f9dbff':'#ae6bff','#311349',.65,1.8);
     });
     l('M-70 -54Q-27 -31 -4 -3M-65 -42Q-58 -33 -44 -35',ivory,.68);
     sparkle(-58,-39,4.6,ivory);
    },dir>0?1:.76,dir>0?1:-.72);
   });
   if(n===9||n===21||n===27||n===28||n===29||n===5){
    const veil=n===9?'#a570ff':light;
    at(sx,sy+7,fast?.4:-.12,()=>{
     for(let i=0;i<2;i++)at(0,i*11,-.38*i,()=>{
      p('M3 -4 C-40 -17 -50 57 -106 20 C-69 74 -39 15 2 10Z',tone(-35,6,-29,38,base+'55',veil+'c2',coat+'86',veil+'20'),veil+'b8',.58);
      l('M-11 2C-46 9 -71 66 -106 20M-8 1Q-39 9 -51 29',ivory+'ac',.58);
      for(let j=0;j<5;j++)sparkle(-34-j*12,17+18*Math.sin(j*.59),2.5+j%2,veil);
     },i?.83:1);
    });
   }
  }
  function back(){
   mantle();
   if(long)at(bx,by,fast?.55:.05,()=>{
    p('M-14 -6 Q-27 34 -87 62 Q-55 60 -43 51 L-69 75 Q-18 67 18 7 L12 -8Z',fold(64),ink,.8);
    p('M-18 5 Q-40 45 -85 61 Q-58 57 -24 36 Q-36 54 -66 74 Q-22 59 -3 10Z',tone(-50,24,-21,59,coat,base,coat));
    l('M-83 61 Q-49 57 -27 39 M-62 71 Q-11 52 12 5 M-46 58 Q-30 53 -12 31',rim,.75);
   },.96,clamp(-by/97,.31,1));
   if(ribbons.has(n)){
    sash(sx,sy,fast?.38:-.14,n===26?1.16:.93,n===26?'#ac163a':coat);
    // The lower streamer follows the turn on the arena clock.
   }
   if(d.hairFlow&&!d.female){
    at(hx-9,hy-11,fast?.3:-.28,()=>{
     p('M3 -1 Q-15 -19 -35 8 T-83 19 Q-60 33 -43 23 Q-59 36 -74 33 Q-46 41 -32 20 T5 5Z',tone(-18,-6,-9,15,d.low,d.hair,d.low,d.hair),ink,.7);
     for(let j=0;j<6;j++)at(-j,j*1.6,j*.024,()=>l('M0 -2 Q-17 -14 -37 10 T-87 15',j%2?d.low:light+'90',.58));
    });
   }
   at(sx,sy+7,tilt*.44,()=>{
    if([3,6,8].includes(n)){
     beam(-31,-9,46,light+'42');
     for(let i=0;i<7;i++)at(-6,0,1.03-i*.267,()=>{
      const size=(n===8?45:71)-i*3+8*(i%2);
      if(n===6){
       plume(size,16,i%2?'#c83635':'#fa6455');
       l('M-2 0L-21 -6 -47 -1 -23 1 -32 4 -11 3',i%2?'#230e20':'#ffd5a2',1);
       jewel(-16,-1,2.1,light);
      }
      else if(n===3){shard(size,14,i%2?'#faacff':'#84dfff');sparkle(-size*.72,-3,4,ivory)}
      else shard(size,n===8?22:13,i%2?'#bee8ff':light);
     });
     sparkle(-47,-24,5,'#ffffff');sparkle(-57,4,3,light);
    }
    if(n===18||n===19){
     const rain=n===18,R=rain?49:42;
     at(-22,-8,-.21,()=>{
      oval(0,0,R,rain?tone(-24,-48,30,41,'#fee2d6','#c7556b','#732845'):'#120b2259',gold,1.1);
      oval(0,0,R-4,null,ivory,.55);oval(0,0,R-9,null,gold,.7);
      for(let i=0;i<60;i++){c.rotate(Math.PI/30);
       if(rain&&i%3===0){l('M0 0L0 -49',i%2?'#833044':'#ffceab',.58);if(i%9===0)bloom(4,-34,3.8,'#fff1df')}
       else if(!rain)l(i%5?'M0 -39L0 -41':'M0 -34L0 -41',ivory,i%5?.56:1.65);
      }
      if(!rain)l('M-16 -27L0 0 -24 5',gold,1.4);
     });
    }
    if(n===5||n===21||n===28){
     const color=n===5?ivory:light;
     oval(-17,-6,41,null,color,1);oval(-17,-6,44,null,color+'92',.6);
     p('M-19 -47 A41 41 0 0 0 -17 35 Q-77 -6 -19 -47',color+'ea');sparkle(-57,5,6,color);
     if(n===21)for(const j of [0,1])at(-43,j?25:-39,j?-.2:.25,()=>{p('M0 0Q-9 -7 -15 0L-21 -4 -19 4 -15 1Q-4 6 0 0','#fcfbf3',light);oval(-5,-1,2,'#ea5833')});
    }
    if(n===17){
     at(-6,3,-.24,()=>{
      beam(-40,1,37,light+'48');
      for(let i=0;i<5;i++)at(0,3*i,(i-2)*.125,()=>{
       p('M0 3 C-39 -13 -47 19 -84 -11 Q-68 15 -47 11 C-27 10 -13 -3 0 3',tone(-21,3,-67,-4,coat+'00','#22bfbb99',light+'60'));
       l('M0 3 C-39 -13 -47 19 -84 -11',i%2?light:ivory,.72);
      });
     });
    }
    if(n===7||n===13){
     at(-21,5,.14,()=>{
      p('M0 -17Q-17 -19 -18 -10L-17 15 Q-17 23 2 21L12 12L10 -15Z',fold(19),ink,1.3);
      l('M-16 -9L3 -10 4 9 -15 11 M-14 14L-6 14',light,1);
      if(n===13){oval(-6,0,8,base,light,.7);oval(-6,0,4,ink,light)}
      else{oval(-12,-31,8,ink,light,.8,6);oval(-9,-31,2,light);plume(11,8,light);l('M-12 -37Q-19 -47 -24 -44',light,2)}
     });
    }
    if(n===1){l('M8 6 Q-53 -30 -27 40',ink,6);l('M8 6 Q-53 -30 -27 40',gold,.85)}
   });
  }
  function shoulder(){
   at(sx-2,sy+1,tilt*.63,()=>{
    if(n===24||n===2){
     for(let j=0;j<8;j++)at(1,-4,.42-j*.28,()=>plume(22+6*(j%3),12,n===24?'#fffcf4':'#96b648'));
     jewel(-2,-4,4,base);return;
    }
    if(n===6||n===13||n===15||n===0||n===7){
     const neon=n===15?'#fb2547':light;
     const pad='M-14 4Q-12 -13 0 -11Q12 -10 11 4L-3 10Z';
     p(pad,tone(-15,0,12,-4,ink,coat,base,shadow),ink,.69);
     l('M-13 3L-3 8 10 2M-10 -4Q0 -15 8 -6',neon,1);
     l('M-7 1L-1 -5 -2 1 5 -3 0 4',ivory,1.3);
    }
    if(n===10){
     piece('M-10 -7Q0 -14 9 -5L8 7Q-2 13 -12 8Z',59,600,267,325,-12,-12,22,25);
    }else if(d.plate||n===20||n===14){
     if(n===8){for(let i=0;i<5;i++)at(5,1,.47-i*.46,()=>shard(22+i*2,11,'#a8dffe'));return}
     const shell='M-21 8Q-19 -17 1 -15Q15 -15 17 3Q-4 -3 -21 8Z';
     for(let j=2;j>=0;j--)at(-j*2,j*6,-.08*j,()=>{
      p(shell,steel(20),ink,1);
      if(n===17||n===1)piece(shell,0,n===17?327:361,204,141,-21,-16,39,26);
      if(n===12)piece(shell,0,554,221,239,-21,-15,39,30);
      l('M-21 8Q-4 -3 17 3M-19 5Q-4 -5 16 1',seam(17),.82);
      for(let i=0;i<4;i++)oval(i*8-14,-.8-i*.9,.8,ivory);
     });
     jewel(-4,-6,3.7,base);
    }else if(silk){
     at(0,0,-.4,()=>plume(19,9,light));bloom(-4,0,4.3,light);
     l('M-9 1Q-12 10 -3 15M-10 1Q-16 12 -6 18',gold,.55);
    }
   },a.female?.87:1);
  }
  function crown(){
   if(n===2){
    for(let i=0;i<4;i++)at(-12-i*3,-14,-.12+i*.13,()=>{
     l('M0 0Q-11 20 -6 39Q-4 45 -10 54',ink,3.6);
     l('M0 0Q-11 20 -6 39Q-4 45 -10 54','#895a3f',1.15);
     for(let j=1;j<6;j++)oval(-6+(j-3)**2*.55,8*j,1.6,j%2?gold:base,ink,.44);
    });
    l('M-15 -12Q-27 -17 -30 -34M-26 -22L-36 -26M-29 -31L-24 -36M-18 -12Q0 -22 12 -13M2 -16L6 -29 12 -34',metal(-31,-33,5,-9),1.45);
    for(const [x,y] of [[-25,-24],[-14,-16],[4,-22]])bloom(x,y,4.4,ivory);
    jewel(6,-12,2.6,'#76dc81');
   }
   if([11,18,21,23,27,29].includes(n)){
    const tint=n===11?'#67ebcd':n===23?'#d69aff':n===21?'#a0efff':n===27?'#ffbe41':'#fc97b6';
    l('M-7 -7 L-33 -19 M-13 -10L-20 -27 M-19 -8Q-29 -4 -29 10',gold,.94);
    for(let i=0;i<4;i++)at(-14,-12,-.21+i*.45,()=>plume(13+i*2,5,i%2?gold:tint));
    bloom(-19,-11,6.8,tint);bloom(-12,-17,4,ivory);bloom(-24,-5,3.2,ivory);
    jewel(-29,10,2.5,tint);sparkle(-19,-13,3,ivory);
   }
   if([5,16,20,22,24,25,26,28].includes(n)){
    const pale=n===5||n===26;
    const shine=pale?'#ffffff':n===28?'#62e1ff':n===25?'#639bff':n===20?'#df5044':'#8d756e';
    p('M-22 -9Q-19 -28 -4 -21Q9 -25 15 -11Q10 -17 7 -14Q15 -8 12 1Q8 -11 0 -12Q5 -2 -6 9Q-1 -1 -9 -7Q-10 11 -26 22Q-16 3 -22 -9',tone(-13,-23,-4,6,d.low,d.hair,shine,d.hair,d.low,d.low),ink,.57);
    l('M-18 -6Q-16 -21 -1 -18Q9 -18 12 -10 M-4 -13 Q1 -7 -4 3 M-15 -8 Q-12 6 -24 16',shine,.81);
    for(let j=0;j<6;j++)at(-j*1.8,-j*.35,.035*j,()=>l('M-13 -14Q-21 -3 -18 10 M-3 -14Q5 -8 5 -3',j%2?d.low+'ad':shine+'a6',.66));
    if(n===16||n===22||n===28)l('M-21 -13L-32 -25 -21 -21 -18 -29 -14 -20 -6 -22 -13 -13',seam(24),1.24);
    else if(n===24)at(-13,-14,.55,()=>plume(21,7,ivory));
    else l('M-19 -15 L-27 -21 M-22 -13L-30 -17',gold,1);
    jewel(-16,-16,3.4,light);
    if(n===25||n===20)at(-14,-21,.26,()=>plume(38,11,n===25?'#91baff':'#da3032'));
   }
  }
  function veteran(){
   const smith=n===4,shout=id===6||id===8||id===10;
   const skin=tone(-15,9,10,-12,'#38202a','#94553c',smith?'#e89e67':'#bc754e','#f5bd89');
   const beard=tone(-9,0,7,18,'#251927','#5b4040','#2a2027','#877064');
   if(id===6||id===12||id===2)at(hx,hy,0,()=>{
    // Continue the collar through the exposed neck on a recoil or a low sweep.
    if(id===6){
     p('M-7 6L15 1L20 18Q6 13 -9 24Z',tone(-9,18,17,5,'#452436','#915238','#da975c'),edge,.8);
     l('M-8 23Q3 13 17 16',base,3);
    }else{
     const collar=id===12?'M-24 4L-17 -5Q-4 6 17 -10L23 -6Q19 12 7 22L-9 22Z':'M-26 -12L-9 -5L-2 18L-20 13Z';
     p(collar,tone(-17,-8,15,13,base,coat,shadow),ink,.8);
     l(id===12?'M-23 1L-12 14M22 -5L14 8':'M-25 -8L-19 9',gold,.85);
    }
   });
   at(hx,hy,shavedPitch[id],()=>{
    if(id!==6){
     p('M-13 2L-15 13L-6 21L4 19L9 9Z',tone(-12,7,1,16,'#3c1d27','#85482e','#673128'),edge,.52);
     l('M-12 6L-7 17L0 19','#be774d',.86);
    }
    p('M-13 12Q-17 6 -16 -5C-15 -19 -2 -24 10 -16Q16 -13 15 -4L18 -2L16 1L20 6L16 7L15 15Q13 20 5 18L-7 12Z',skin,ink,1.04);
    p('M-14 -4Q-10 -12 -1 -10L2 -7L-5 -4L0 8L-9 2Z','#71353088');
    l('M-10 -8Q-6 -13 2 -11 M8 -8L14 -6','#8e452b80',.78);
    l('M0 3L3 6L-3 4M12 5L16 6','#dd8b63',.68);
    l('M-14 -9Q-5 -25 9 -16Q14 -13 15 -7','#ffe5bc',1);
    l('M-7 -12Q-3 -16 2 -16 M9 -10L14 -8',ivory+'ad',.68);
    p('M1 -4L14 -1L13 3L7 4L4 8L-1 2Z','#783d33');
    p('M5 0L13 .4L9 2Z','#ffefd2');oval(10,.85,1,ink);
    p('M1 -6L12 -3L15 -4L13 -.8L5 -2Z',edge,ink,.47);
    l('M13 1L18 5L14 5 M1 3L6 5L9 5','#ffce89',.7);
    p('M-12 0Q-19 -5 -16 4Q-15 9 -10 7L-10 2Z',tone(-17,5,-11,0,'#653226','#bd7455','#673938'),edge,.55);
    l('M-15 2Q-12 -1 -12 4L-14 5','#683539',.9);
    if(smith){
     p('M-10 1Q-3 11 4 10L8 8L15 8L17 17L14 22L10 20L7 24L-5 17Z',beard,ink,.74);
     for(let i=0;i<8;i++)l('M'+(-7+i*3)+' '+(5+Math.min(i,3)*2)+'q2 5 1 8',i%2?'#cca885':'#211622',.56);
     l('M2 -16L7 -10L5 -9L9 -3','#793c34',1.15);
     l('M1 -16L6 -10L4 -9L8 -3',ivory,.48);
    }else{
     l('M-13 0L4 -1M12 -1Q14 -3 16 -1',gold,.8);
     jewel(-12,7,1.48,light);
     oval(8,1,5.3,'#973c2045',gold,1.15,4.2);
     l('M5 1L8 -2',ivory,.74);
     p('M3 13Q9 14 15 12L14 18L9 22L4 19Z',beard,ink,.7);
     l('M6 9Q10 6 15 8',ink,1.9);
    }
    if(shout){
     p('M6 10Q9 8 15 9L15 15Q11 13 7 14Z','#290e1f',ink,.5);
     l('M8 10L14 10',ivory,1.36);
    }else l('M7 11Q10 10 15 10',smith?'#dd9274':ink,.8);
   },id===8||id===10?.86:.965);
  }
  function head(){
   if(n===4||n===19)return veteran();
   const angle=tilt*(id===1||id===5?.25:.50)+(id===6?-.5:0);
   at(hx,hy,angle,()=>{
    if(n===17){
     l('M-4 -11 Q-14 -29 -35 -35 L-29 -30 L-35 -24 M8 -14 Q4 -26 -9 -34 L-4 -24 L-11 -25','#367087',3.5);
     l('M-4 -11 Q-14 -29 -35 -35 L-29 -30 L-35 -24 M8 -14 Q4 -26 -9 -34 L-4 -24 L-11 -25',light,1.3);
     beam(-2,-4,42,'#4ce7eb62');
     const jaw='M-26 -7L-42 -24 -21 -19 -31 -31 -8 -19 3 -27 8 -18 19 -25 17 -14 23 -9 20 -4 32 4 31 10 25 14 19 11 12 10 8 14 20 19 14 23 5 20 -13 15 -22 16 -15 7 -34 3 -19 1Z';
     p(jaw,steel(32),ink,.97);
     piece(jaw,0,0,595,407,-43,-30,78,54);
     l('M-41 -24Q-7 -13 1 -6 M-28 -27Q-22 -15 4 -9M16 -18L16 -10 M23 -1Q35 7 32 11M8 13Q12 19 21 19',light,.92);
     l('M25 9 C37 6 42 17 35 17 S15 -5 -8 3 S-46 1 -63 -8 M5 7Q-6 17 -40 10',light,.7);
     l('M19 11L18 14L21 12M25 13L25 15L27 13',ivory,.94);
     beam(12,-8,9,'#52ffffce');p('M7 -10Q11 -5 16 -7L10 -10Z','#f4fffc',light,.66);
     return;
    }
    if(n===1||n===12||n===8){
     const shape=n===1?'M-23 7Q-26 -16 -9 -20L6 -22 Q23 -20 23 -2 Q23 14 14 19L-17 16Z':
      n===12?'M-22 2Q-22 -16 -5 -20Q14 -21 18 -5L21 8L16 14L9 15L7 21L-12 15L-20 13Z':
      'M-10 17L-22 7 -30 -6 -19 -5 -28 -19 -16 -16 -21 -25 -7 -20 -9 -27 8 -20 17 -12 19 -4 16 2 15 13 11 21 4 15Z';
     p(shape,steel(22),ink,1.2);
     if(n===1){
      piece(shape,88,0,470,388,-25,-23,52,45);
      l('M-20 11Q-4 12 15 19M-20 14Q-1 16 11 21',metal(-17,8,17,17),1.6);
      beam(9,-5,10,'#58ffe953');
     }else if(n===12){
      piece(shape,36,19,452,403,-23,-20,46,43);
      l('M-18 5Q-22 12 -22 30',base,2);jewel(-20,9,3,'#1a3672');
     }else{
      piece(shape,181,0,358,300,-30,-24,51,42);
      beam(6,-5,6,'#42f7ffbb');l('M4 -6L8 -5','#ffffff',1.15);
     }
     return;
    }
    if(n===10){
     const cap='M-28 0 Q-27 -27 -13 -28 Q-8 -33 1 -28Q17 -32 22 -15 L20 -4 Q-3 -20 -28 0Z';
     p(cap,'#b22c21',ink);piece(cap,0,0,602,279,-28,-32,50,32);
     l('M-28 1Q-9 -20 20 -4','#fff5de',1.8);
     oval(0,-24,4,'#c81318',gold);return;
    }
    if(n===9){
     p('M-46 -1Q-17 -19 -9 -26 Q2 -31 11 -20L43 -6Q5 -11 -46 -1Z',tone(-13,-30,1,2,base,coat,ink),gold,.85);
     l('M-43 -2L35 -6M-10 -24L-24 -8M8 -21L21 -9M-32 -3V15 M31 -6V7',gold,.59);
     for(const [x,y] of [[-12,-15],[-27,-8],[-1,-19],[14,-12]])sparkle(x,y,2.8,'#ffe195');
     l('M-27 -4Q-12 7 3 -6 M-30 -5Q-20 12 -12 2',gold,.72);
     jewel(-32,16,2,light);jewel(31,8,1.8,light);
    }
    if(n===26)p('M-11 0Q5 11 15 6L11 17 -2 22Z',steel(14),ink);
    if(n===14){
     p('M-8 2Q1 15 9 9L14 10L14 17L8 21L6 26L-4 19Z',tone(-3,6,1,22,ink,'#b0bfd1',ink),edge);
     l('M-4 10L3 19M2 14L6 22M9 13L11 16',ivory,.73);
    }
    if(n===0){
     p('M7 -12Q-3 -24 -20 -21Q-12 -20 -8 -16L-19 -18Q-9 -11 0 -13Z',tone(-17,-21,5,-12,light,'#f64c22','#6e211b'));
     l('M5 -11Q-3 -21 -17 -20 M0 -11L-14 -16',light,.74);
    }
    if(a.female&&shortHair.includes(n)){
     if([7,11,13].includes(n)){
      for(let j=0;j<8;j++)oval(-18+6*Math.cos(j*2),-14+6*Math.sin(j*2),7,tone(-26,-24,-15,-7,d.low,d.hair,d.low),ink,.45);
     }else{
      const len=n===3?1:n===6?.68:.72;
      at(-5,-5,-angle*.6,()=>{
       p('M5 -11 Q-9 -15 -12 1 Q-13 15 -18 19 Q-14 19 -11 17 L-14 21 Q-3 20 3 14 L0 17 Q7 10 5 -2Z',tone(-14,-6,-1,3,d.low,d.hair,d.low),ink,.67);
       l('M2 -10 Q-10 -6 -10 13 M3 -6 Q1 9 -6 16 M-5 -8 Q-10 -6 -12 6',d.hair,.96);
      },1,len);
     }
    }
    if(n===7||n===13||n===6||n===15){
     if(n===7){oval(-3,-14,6,'#294150',gold,1.7,4);oval(9,-14,5,'#332725',gold,1.7,4)}
     else{l('M-12 0 Q-17 -15 -3 -18',light,1.45);jewel(-12,0,n===13?6:3.2,coat)}
    }
    crown();
    if(a.female&&silk&&n!==9){
     if(n===3)at(-11,-3,.62,()=>{shard(11,5,'#84dcff');jewel(0,0,2.5,light)});
     l('M-10 2L-12 11M-12 1L-16 16',rim,.56);jewel(-12,11,1.86,coat);sparkle(-16,16,2.6,light);
    }
    if(d.hairFlow&&!a.female){
     l('M-25 -22Q-12 -11 1 -11M-19 -22L-16 -12 -7 -20',seam(18),1.24);
     jewel(-15,-13,3.2,coat);
     if(n===5||n===22){oval(-13,-23,7,d.hair,ink,.7,6);l('M-19 -20L-7 -18',gold,2)}
    }
   });
  }
  function boot(j){
   const kx=pts[j],ky=pts[j+1],ax=pts[j+2],ay=pts[j+3],len=Math.hypot(ax-kx,ay-ky);
   at(ax,ay,Math.atan2(kx-ax,ay-ky),()=>{
    p('M-10 1L-12 -21Q-4 -16 11 -24L10 2Q0 7 -10 1Z',tone(-13,0,12,-5,shadow,base,coat,base,shadow),ink,.58);
    l('M-12 -21Q-4 -16 11 -24M-11 -18Q-4 -13 11 -21M-10 0Q0 6 10 1',seam(12),.88);
    l('M-8 -15L6 -6L-7 -2M8 -18L-6 -9L7 -3',rim+'a6',.58);
    if(d.plate)jewel(0,-13,2.6,light);
   },.94,clamp(len/37,.42,1.08));
  }
  function bracer(){
   const ex=pts[18],ey=pts[19],len=Math.hypot(ex-u,ey-v);
   if(len<16)return;
   at(u,v,Math.atan2(ey-v,ex-u),()=>{
    const trim=n===6||n===15?'#e53846':n===13?'#ea72f1':rim;
    const leather=tone(7,-9,8,9,shadow,base,coat,base,shadow);
    const line=tone(6,-9,8,9,base,trim,ivory,trim,base);
    p('M7 -7Q12 -5 24 -9L23 9Q15 7 7 7Q9 0 7 -7Z',leather,ink,.66);
    l('M8 -7Q10 0 8 7M21 -8Q23 -2 20 8',line,1.28);
    if(d.plate||n===14){
     for(let i=2;i>=0;i--)at(10+i*4.3,0,0,()=>{
      p('M-2 -6Q3 -10 6 -6L4 -1L6 6Q2 8 -2 5L0 0Z',leather,ink,.52);
      l('M-1 -5L1 0 -1 5',line,.94);
     });
     jewel(15,0,2.8,light);
    }else if(d.drape){
     l('M11 0L15 -5L19 0L15 5Z M15 -5V5',line,.72);
     jewel(15,0,1.92,light);
    }else{
     l('M11 -3H18L15 0H20 M12 3H17',trim,1.4);
    }
   },Math.min(1,len/24),a.female?.85:1);
  }
  function skirt(){
   const left=Math.atan2(bx-pts[10],pts[11]-by);
   const train=n===26?.53:n===3||n===24?.74:1;
   const len=clamp(-by/102,.30,1.03)*(fast?.54:1)*train;
   if([17,22,25].includes(n)){
    for(const dir of [-1,1])at(bx+dir*13,by,-dir*(fast?.95:.48),()=>{
     for(let j=3;j>=0;j--)at(0,8*j,.04*j,()=>{
      p('M-10 -3H10L12 7L1 11L-12 7Z',tone(-12,8,12,0,base,coat,base,shadow),ink,.9);
      l('M-11 6L1 9L11 6M-8 0L-8 4M7 0V5',seam(10),.77);
      for(let i=-6;i<=6;i+=4)oval(i,1,.68,rim);
     });
    },1,fast?.5:1);
    return;
   }
   const pale=n===24||n===16||n===5;
   // A second, pleated hem belongs to the trailing hip. Fold it away from a raised knee.
   if(d.silk||n===2||n===9||n===24){
    const tidal=n===21||n===28;
    const petal=[11,18,27,29].includes(n);
    const brocade=tone(-54,55,16,67,base,coat,light,coat,base,coat,base);
    const flutter=clamp(left*.32,-.2,.36);
    const size=clamp(-by/116,.32,1)*(fast||id===5?.55:1);
    at(bx,by,flutter,()=>{
     const sweep='M-14 -4 C-22 32 -30 69 -68 90 Q-30 93 -12 75 L-20 95 Q12 86 18 52 L11 2Z';
     p(sweep,brocade,ink,.95);
     p('M-13 2Q-24 77 -62 89 Q-25 87 -10 46 L-15 81 Q5 60 10 12Z',base+'a6');
     l('M-62 87 Q-30 85 -10 68 M-18 92Q10 78 15 52 M-58 85Q-30 83 -15 69',seam(32),1);
     if(tidal){
      for(let i=0;i<3;i++)at(-44+i*16,81-i*7,-.2,()=>l('M-10 1Q-2 2 0 -5C3 -13 12 -5 5 -2 Q1 0 4 -4M-8 4 Q-1 5 6 1',light,.82));
     }else if(petal){
      l('M-46 86Q-32 73 -25 77T-3 56',gold,.8);
      for(let j=0;j<4;j++)bloom(-41+j*10,81-j*4-j%2*3,j%2?3.1:5.1,j%2?light:ivory);
     }else{
      for(let j=0;j<5;j++)at(-42+j*7,83-j*4,-.19*j,()=>p('M0 0Q1 -11 13 -17L7 -4Z',light+'90',ivory,.48));
     }
    },n===3||n===24?.83:1,size);
   }
   const silkTint=pale?'#faefd6':coat;
   at(bx,by,clamp(left*.66,.1,.86),()=>{
    p('M-17 -7Q-11 38 -37 77 Q-15 75 -1 62 L-4 71 Q21 61 22 28 L14 -5Z',fold(28),ink,.86);
    p('M-14 1 Q-12 42 -35 76 Q-1 61 3 27 L-9 64 Q17 45 16 1Z',tone(-22,7,11,17,base,coat,silkTint,base,coat));
    l('M-33 75Q-7 64 4 41 M-16 1Q-10 40 -25 62 M11 13Q14 54 -3 68',seam(19),1.1);
    l('M-9 6 Q-9 39 -16 47 M0 2 Q4 27 -4 42',light+'aa',.64);
    if([2,3,9,21,23,24,28].includes(n)){
     l('M2 2Q-6 10 -1 21T-12 47Q-26 60 -16 61Q-10 62 -12 56',rim,.64);
     for(let j=0;j<6;j++)at(-16+j*3,52-j*7,j%2?.89:-.95,()=>plume(8,3,light));
    }
    if([5,16,19,20,26].includes(n)){
     l('M-19 63Q0 46 1 32T8 16M-22 66Q-4 58 4 48',gold,.8);
     for(let j=0;j<3;j++)at(-14+j*6,55-j*9,j*.32,()=>{
      p('M-5 0Q2 1 5 -9L0 -4L-2 -12L-2 -5Z',j%2?gold:light);
      sparkle(-4,3,1.7,ivory);
     });
    }
    if([11,18,27,29].includes(n))for(let j=0;j<4;j++)bloom(-12+j*4,54-j*8,3+j%2,light);
   },1,len);
   at(bx,by,fast?.56:0,()=>{
    p('M-3 0Q2 28 43 55 Q42 45 31 27 Q18 15 18 -4Z',tone(4,30,33,10,base,silkTint,base,coat),ink,.76);
    l('M-2 1 Q8 29 41 53 M12 5Q22 29 32 37',rim,.74);
   },1,len);
  }
  function tunic(){
   const cx=hx-(a.female?4:6),cy=hy+17;
   const h=Math.hypot(bx-cx,by-cy);
   at(bx,by,Math.atan2(cx-bx,by-cy),()=>{
    p('M-15 1Q-15 -21 -21 -40L-6 -47 Q1 -40 8 -44Q19 -31 15 0Z',tone(-17,-22,16,-24,base,coat,base,base,coat),ink,.74);
    p('M-18 -38Q-2 -26 14 -6L12 -17 Q0 -34 -7 -45Z',base);
    p('M12 -37Q-3 -14 -18 -7L-14 0Q-2 -4 16 -29Z',tone(-16,-12,8,-20,coat,base,coat));
    l('M-9 -45 Q-3 -34 4 -28 M12 -38 Q2 -16 -16 -6 M14 -33 Q7 -18 -9 -6',seam(14),.92);
    for(let i=0;i<3;i++)l('M-10 '+(-4-i*3)+'q8 1 18 -5',light+'65',.68);
   },a.female?.95:1.07,clamp(h/43,.36,1.25));
  }
  function cuirass(){
   const h=Math.hypot(hx-bx,hy+17-by);
   at(bx,by,Math.atan2(hx-5-bx,by-hy-17),()=>{
    const outer='M-22 -38 Q-10 -49 2 -43L18 -39Q24 -21 17 -3Q1 1 -19 -6Z';
    p(outer,steel(23),ink,.86);
    p('M-16 -42Q1 -32 17 -39L14 -35Q2 -27 -16 -37Z',seam(16),ink,.7);
    for(let i=0;i<3;i++)at(0,-11-i*8,0,()=>{
     p('M-18 -5L5 -1 Q12 -1 19 -6L18 1 Q10 5 5 5 L-18 1Z',tone(-18,-3,22,1,shadow,base,coat,base,shadow),ink,.82);
     l('M-17 0L5 4Q11 4 18 0',rim,.68);
     for(let j=-11;j<16;j+=7)oval(j,0,.74,ivory);
    });
    jewel(5,-29,6,n===4?'#ff7729':light);
    beam(5,-29,11,light+'4c');
   },1,clamp(h/46,.45,1.2));
  }
  function belt(){
   at(bx,by,tilt*.28-.08,()=>{
    p('M-21 -7 Q0 -3 20 -9 L21 2 Q7 8 -21 3Z',tone(-19,1,20,-2,shadow,base,'#443338',shadow,base),ink,.8);
    l('M-20 -7Q0 -3 20 -9M-21 3Q7 8 21 2M-18 0L16 -3',seam(19),.88);
    jewel(5,-1,4.35,n===24?'#43c69c':coat);
    for(let j=1;j<5;j++)oval(5-j*5,0,1,gold);
    if(!long&&!d.plate)return;
    l('M2 3 Q0 12 -11 18 M4 3Q2 16 -8 22',gold,.68);
    jewel(-9,21,1.92,light);
   });
  }
  function weapon(){
   if(n===19){
    at(x+9,y+7,-.23,()=>{
     beam(0,0,20,'#ffca4c6d');oval(0,-10,2.4,base,gold,1.3);
     oval(0,0,10,metal(-9,-4,10,4),ink,.8);
     oval(0,0,7,base,gold,.84);
     l('M-4 -3L0 0L2 -6 M-1 -6V-5 M-5 0H-6 M6 0H5 M0 5V6',ivory,1.08);
     l('M0 -12Q16 -1 12 12T-1 17',gold,.72);
     sparkle(6,-6,4.2,ivory);
    });
   }else if(n===24){
    const raised=!low&&id!==6&&id!==9,drawn=id===3;
    const size=id===3?1:id===0?.88:.67;
    at(x,y,raised?(id===0?.26:0):-.69,()=>{
     for(const dir of [-1,1])at(0,0,0,()=>{
      const arm='M-2 0 Q-5 -15 5 -28 T-11 -60 Q-5 -52 1 -45 Q17 -32 7 -20 Q0 -11 2 0Z';
      p(arm,tone(-6,-30,12,-30,base,'#3a9658',ink,light),gold,.97);
      l('M-2 -4 Q-7 -14 2 -22 Q13 -32 -3 -48 M4 -12L-3 -7L2 -3',ivory,.6);
      at(6,-27,2.48,()=>plume(14,5,'#77d55a'));
      at(3,-32,-.56,()=>plume(10,4,ivory));
      sparkle(-10,-58,3,light);
     },1,dir);
     if(!drawn)l('M-10 -59V59',ivory,.72);
    },size);
   }else if(n===22){
    at(x+(id===9?16:5),y+14,-.18,()=>{
     oval(0,0,31,steel(34),ink,1.65,36);
     piece('M0 -35A30 35 0 1 1 -0.1 -35Z',0,187,386,481,-32,-36,64,74);
     oval(0,0,31,null,seam(26),2.3,36);
     oval(0,0,28,null,gold,.93,33);
    });
   }else if(n===29){
    at(u+7,v+25,.81,()=>{
     p('M-3 -34 Q-5 -14 -12 -7C-30 21 25 25 12 -7 Q4 -18 3 -34Z',metal(-13,0,14,2),edge,1);
     l('M0 -33V-61',edge,6);l('M0 -33V-62',gold,3.5);
     for(let j=-2;j<=2;j++)l('M'+j+' -59v68',ivory,.46);
     jewel(0,-62,3,coat);bloom(9,-2,5,'#ff927a');
    });
   }else if(n===9||n===27){
    const lamp=()=>{l('M0 -16V-10M0 9V15',gold,.92);beam(0,0,25,'#ff942878');oval(0,0,8,tone(-9,-4,9,2,'#c33c29','#ffe88e','#f98132'),gold,.95,10);l('M-4 -9H4 M-4 9H4',gold,2.45)};
    at(x+16,y-8,.18,lamp);if(n===27)at(sx-53,sy-24,-.24,lamp,.72);
   }else if(n===16){
    at(x+14,y-24,-.1,()=>{
     beam(0,0,24,'#ffc7446f');p('M-19 -6L-6 -13L1 -3L17 -12L7 2L-2 6L-14 2L-22 4L-11 -3Z',metal(-9,-13,8,5),ivory);
     l('M-6 -13L-2 6L7 2M-19 -6L-9 -4',ivory,.84);
    });
   }else if([1,4,8,17].includes(n)){
    for(const [xx,yy] of [[x,y],[u,v]])at(xx,yy,.22,()=>{
     beam(1,-2,20,light+'64');
     l('M-10 3Q-9 -13 6 -11 M-9 7Q-4 13 8 7',seam(9),1.3);
     for(let j=0;j<4;j++)jewel(j*3.5-5,-5-j%2,1.6,light);
    });
   }
  }
  return {back,front(){
   if(long||d.plate){boot(10);boot(14)}
   if(long){
    skirt();
    if(!d.plate&&![1,2,5,6,7,12].includes(id))tunic();
   }
   if(d.plate&&![1,2,5,6,7,12].includes(id))cuirass();
   if(long||d.plate||[6,13,15].includes(n))belt();
   shoulder();head();
  },bracer,weapon};
 }
 // Props pivot about the registered grip. Paint lacquer, bevels and inlay only
 // once per equipped fighter, then use the arena clock to articulate the wrist.
 function makeProp(a){
  const n=a.d.id,fan=n===11,pole=n===25,short=n===26;
  const [coat,base,light]=cloth[n].map(t=>'#'+t);
  const len=fan?46:pole?91:short?53:78;
  const width=fan?14:38,top=len+4,height=top+(pole?64:22);
  const pic=document.createElement('canvas');
  pic.width=width*2;pic.height=height*2;
  const c=pic.getContext('2d'),{p,l,tone,metal,jewel,bloom}=tools(c);
  c.scale(2,2);c.translate(width/2,top);c.lineJoin='round';c.lineCap='round';
  if(fan){
   p('M0 0L-4.2 -43Q0 -48 4.2 -43Z',tone(-3,-42,3,-11,light,'#139a84',coat,base),gold,.43);
   l('M-3 -40Q0 -44 3 -40M0 0L0 -37',ivory,.65);
   l('M0 -14L-2 -36',base,.5);
  }else{
   const guard=pole?-53:-9;
   l(pole?'M0 -55V60':'M0 -10V18',ink,5.2);
   l(pole?'M0 -55V60':'M0 -10V18',metal(-2,0,2,0),3.3);
   for(let j=0;j<6;j++)l('M-1.8 '+(j*3-6)+'l3.6 2',base,1.38);
   jewel(0,pole?59:17,2.75,coat);
   c.translate(0,guard);
   const blade=pole?'M-3 1L-6 -17L0 -38L6 -17L3 1Z':short?'M-4 0Q-6 -24 9 -44Q4 -20 4 0Z':'M-4 0Q-5 -52 10 -69Q5 -55 3 0Z';
   p(blade,tone(-5,0,6,0,base,coat,light,'#fffce4',light),ink,1.14);
   l(pole?'M0 -37L5 -17L2 0':short?'M9 -44Q4 -20 4 0':'M10 -69Q5 -55 3 0',ivory,1.2);
   l(pole?'M0 -31V-2':short?'M6 -36Q-1 -12 -1 -2':'M8 -64Q0 -44 -1 -2',base,.88);
   p('M-14 -6Q-6 -4 0 -9Q6 -4 14 -6L7 1L0 3L-7 1Z',metal(-12,1,12,-2),ink,.8);
   jewel(0,-3,3,light);
   if(pole)bloom(0,2,4,'#ed5354');
  }
  return {pic,len,width,top,height};
 }
 function wrist(c,a,pts,t){
  const n=a.d.id,m=a.move,p=a.p||0,fan=n===11,pole=n===25,short=n===26;
  const {pic,width,top,height,len}=a.prop||(a.prop=makeProp(a));
  const h=m?.impact||.49,low=a.id===1||a.id===7,fast=a.id===2;
  const ease=(lo,hi)=>{const v=clamp((p-lo)/(hi-lo),0,1);return v*v*(3-2*v)};
  const load=m?ease(.05,h-.19)-ease(h-.19,h-.065):0;
  const strike=m?ease(h-.18,h+.026)-ease(h+.06,.94):0;
  const swing=m?Math.sin(Math.PI*clamp((p-h+.166)/.236,0,1)):0;
  const breath=(!m&&!a.hit&&!lowFX()) ? .043*Math.sin(t*3.2+n) : 0;
  let angle=(low?1.23:.46)+breath;
  if(fan)angle=.32+breath-.55*load+1.32*strike;
  else if(pole)angle+=.87*load+1.03*strike;
  else if(short)angle=1.19+.93*load-.82*strike+breath;
  else angle+=.44*load+1.55*strike;
  if(fast)angle=Math.max(angle,1.07);
  if(a.id===10)angle=Math.max(angle,1.59);
  if(pole&&a.id===9)angle=.29;
  if(a.id===6)angle=1.37;
  c.save();c.translate(pts[6],pts[7]);c.rotate(angle);
  if(swing>0&&!lowFX()){
   const dir=short?-1:1;
   c.save();c.scale(dir,1);c.globalAlpha*=swing*.76;
   const end=-Math.PI/2,start=end-(fan?.92:1.33)*swing;
   c.beginPath();c.arc(0,0,len,start,end);c.lineTo(1,-len*.79);
   c.quadraticCurveTo(-.62*len,-.78*len,len*Math.cos(start),len*Math.sin(start));
   c.fillStyle=a.k.color;c.fill();
   c.beginPath();c.arc(0,0,len+2,start,end);c.strokeStyle=a.k.light;c.lineWidth=1.7;c.stroke();
   c.beginPath();c.arc(0,0,len-4,start+.12*swing,end);c.strokeStyle=ivory;c.lineWidth=.8;c.stroke();c.restore();
  }
  if(fan){
   const open=1.52-1.18*load+.43*strike;
   c.rotate(-open*.5);
   for(let i=0;i<11;i++){
    if(i)c.rotate(open*.1);
    c.drawImage(pic,-width/2,-top,width,height);
   }
  }else c.drawImage(pic,-width/2,-top,width,height);
  if(swing>0){
   c.translate(0,-len);c.globalAlpha*=swing;c.fillStyle='#fff7ce';
   c.fillRect(-.75,-5,1.5,10);c.fillRect(-5,-.75,10,1.5);
  }
  c.restore();
 }
 function cel(a,id){
  const cached=a.cache.get(id);if(cached)return cached;
  const sheet=id>=9?a.combo:a.sheet,frame=a.frames[id],points=arcade.anchors(a,id);
  const scale=206/arcade.height(a.female,id),[sx,sy,w,h,ox,oy]=frame;
  const tones=cloth[a.d.id].slice();
  if(a.twin||a.hero.img)tones[0]=a.twin?'34bfff':a.d.coat.slice(1);
  const sprite=fabric(a,id,frame,sheet,points,scale,tones);
  const mat=a.material?.naturalWidth?a.material:null;
  const [hx,hy,sx0,sy0,bx,by,x,y]=points;
  // Allocate only the space this costume can occupy, in the original atlas resolution.
  const n=a.d.id,reach=n===24?72:n===22?57:n===16||n===9||n===27?48:26;
  const cape=a.d.drape||[17,22,26].includes(n);
  const trail=n===26?132:ribbons.has(n)?108:
   [9,21].includes(n)?115:[0,3,6,17,18,19,23].includes(n)?97:64;
  const hem=cape?(id===2||id===4||id>=10?119:96):31;
  const hair=a.d.hairFlow?98:n===17?68:50;
  const left=Math.floor(Math.min((sx-ox)*scale-4,sx0-trail,bx-hem,hx-hair,x-reach));
  const top=Math.floor(Math.min((sy-oy)*scale-5,hy-43,sy0-(trail>64?75:49),y-reach,n===29?points[9]-26:0));
  const right=Math.ceil(Math.max((sx+w-ox)*scale+4,hx+50,x+reach,bx+47,n===29?points[8]+65:0));
  const bottom=Math.ceil(Math.max((sy+h-oy)*scale+4,7,y+reach,by+29,n===29?points[9]+50:0));
  const pic=document.createElement('canvas'),res=1/scale;
  pic.width=Math.ceil((right-left)*res);pic.height=Math.ceil((bottom-top)*res);
  const c=pic.getContext('2d');
  c.scale(res,res);c.translate(-left,-top);c.lineJoin='round';c.lineCap='round';
  const outfit=dress(tools(c,mat),a,id,points,tones);
  outfit.back();
  const layer=()=>c.drawImage(sprite,0,0,w,h,(sx-ox)*scale,(sy-oy)*scale,w*scale,h*scale);
  layer();outfit.front();
  // The near fist is in front of the lapel. Restore its original sleeve
  // all the way to the elbow, especially when guarding or drawing a bow.
  const u=points[8],v=points[9];
  if(a.d.drape||a.d.plate){
   const ex=points[18],ey=points[19];
   const angle=Math.atan2(ey-v,ex-u);
   c.save();c.translate(u,v);c.rotate(angle);
   const len=Math.hypot(ex-u,ey-v);
   c.beginPath();c.ellipse(0,0,10.9,10.5,0,0,Math.PI*2);
   c.moveTo(0,-7);c.lineTo(len,-9);c.lineTo(len,9);c.lineTo(0,7);c.closePath();
   c.clip();c.rotate(-angle);c.translate(-u,-v);layer();c.restore();
  }
  outfit.bracer();outfit.weapon();
  const entry={pic,points,left,top,scale,plain:!!a.material&&!mat};
  a.cache.set(id,entry);return entry;
 }
 function streamer(c,a,pts,t){
  const n=a.d.id,p=a.p||0,phase=lowFX()?0:t*3.8+n*.57;
  const wind=a.move?Math.sin(Math.PI*clamp((p-.1)/.83,0,1)):0;
  const fall=clamp((-pts[3]-18)/120,0,1);
  const tip=(43-65*wind+10*Math.sin(phase))*fall;
  const bend=18-41*wind+8*Math.sin(phase-1.2);
  const length=81+16*wind;
  c.save();c.translate(pts[2],pts[3]+6);
  c.beginPath();c.moveTo(0,-3);
  c.bezierCurveTo(-28,-7,-48,bend+25,-length,tip);
  c.lineTo(-length+9,tip+5);c.lineTo(-length+1,tip+8);
  c.bezierCurveTo(-48,bend+30,-27,3,0,5);c.closePath();
  c.fillStyle=n===24?'#358b6c':'#'+cloth[n][2]+'ce';c.fill();
  c.lineWidth=.75;c.strokeStyle='#2d142d';c.stroke();
  c.beginPath();c.moveTo(-10,0);c.bezierCurveTo(-34,3,-50,bend+24,-length+6,tip+3);
  c.strokeStyle=ivory;c.stroke();c.restore();
 }
 function draw(c,a,cel,t){
  const {pic,points,left,top,scale}=cel;
  if(a.bright&&!cel.flash){
   const flash=cel.flash=document.createElement('canvas');
   flash.width=pic.width;flash.height=pic.height;
   const g=flash.getContext('2d');g.drawImage(pic,0,0);
   g.globalCompositeOperation='source-atop';g.fillStyle='#fffbd8bd';g.fillRect(0,0,pic.width,pic.height);
  }
  if(ribbons.has(a.d.id))streamer(c,a,points,t);
  c.drawImage(a.bright?cel.flash:pic,left,top,pic.width*scale,pic.height*scale);
  const n=a.d.id;
  if(n===11||n===20||n===25||n===26)wrist(c,a,points,t);
  // The bow is cached with the hand. Its string must follow the nock until
  // release, then spring back even while the body holds the same pose.
  if(a.d.id===24&&a.id===3){
   const [,,,,,,x,y,u,v]=points;
   const phase=a.move?(a.p-(a.move.ult?.31:.218))*a.move.life:200;
   const draw=clamp(1+phase/(a.move?.ult?86:16),0,1);
   const pull=phase<0?draw*draw*(3-2*draw):Math.exp(-phase/24)*Math.cos(phase*.062);
   const rest=x-10;
   c.save();c.beginPath();c.moveTo(rest,y-59);
   c.lineTo(rest+(u-rest)*pull,y+(v-y)*pull);c.lineTo(rest,y+59);
   c.strokeStyle='#b3ffc4';c.lineWidth=.76;c.stroke();
   if(phase<0){
    const dx=x-rest+(rest-u)*pull,dy=(y-v)*pull;
    c.translate(x,y);c.rotate(Math.atan2(dy,dx));
    const tail=-Math.hypot(dx,dy),tip=tail+Math.hypot(x-u,y-v)+29;
    c.beginPath();c.moveTo(tail,0);c.lineTo(tip,0);
    c.strokeStyle='#e3ffbf';c.lineWidth=1.2;c.stroke();
    c.fillStyle='#d1ff9b';c.beginPath();c.moveTo(tip+9,0);c.lineTo(tip-4,-3);c.lineTo(tip-1,0);c.lineTo(tip-4,3);c.fill();
   }
   c.restore();
  }
  if(a.bright||lowFX())return;
  if([0,2,3,5,6,8,9,14,17,21,23,24,27,28].includes(n)){
   const [,,sx,sy,,,,y]=points;
   const opacity=c.globalAlpha;c.save();c.globalCompositeOperation='lighter';c.fillStyle='#'+cloth[n][2];
   for(let i=0;i<6;i++){
    const f=(t*.54+i*.167)%1;
    const xx=n===24?points[6]+6*Math.sin(i+f*5):sx-23-42*f+9*Math.sin(i+f*5);
    const yy=(n===24?y:sy)+22-54*f;
    c.globalAlpha=opacity*.83*Math.sin(f*Math.PI);c.fillRect(xx,yy,1,2.7);c.fillRect(xx-.9,yy+1,2.8,.7);
   }
   c.restore();
  }
 }
 return {equip,cel,draw};
})();
