// A self-contained strip above the questions. The landscape is rasterised only
// on resize. All world motion is clipped by the canvas, never by answer boxes.
const localizedSkill=(h,index=4)=>typeof skillTitle==='function'?skillTitle(h,index):(typeof repertoire!=='undefined'?repertoire?.[h?.id]?.skills?.[index]?.name:'')||h?.spell||'Skill';
const theatre=(()=>{
 const tau=Math.PI*2,pi=Math.PI;
 const cap=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=cap(x);return x*x*(3-2*x)};
 const lerp=(a,b,v)=>a+(b-a)*v,beat=(t,start,span)=>cap((t-start)/span);
 const smooth=(t,start,span)=>ease(beat(t,start,span));
 const mask='rgba(13,15,40,0)';
 let stage=null,introJob=null;
 // The full-screen countdown is opaque. Paint it first and prepare the real
 // arena underneath it. A teacher may skip it before the first frame.
 function planIntro(heroes,boss=null){
  clear();
  const job=introJob={heroes,boss,frame:0};
  job.frame=requestAnimationFrame(()=>{
   if(job!==introJob)return;
   job.frame=requestAnimationFrame(()=>{if(job===introJob)prepareIntro()});
  });
 }
 function prepareIntro(){
  const job=introJob;
  if(job){
   cancelAnimationFrame(job.frame);introJob=null;
   mount(job.heroes,false,job.boss);
  }
  if(stage&&!stage.demo)wake(stage);
 }
 function resetFocus(s){
  if(!s.focusUntil)return;
  s.focusUntil=0;
  s.canvas.parentNode?.classList.remove('ultimateFocus','focus0','focus1');
 }
 function focusStage(s,i,now,m){
  const root=s.canvas.parentNode;if(!root)return;
  resetFocus(s);
  // Linked attacks share the centre, regardless of who tapped second.
  root.classList.add('ultimateFocus');
  if(!m.linked)root.classList.add('focus'+i);
  s.focusUntil=now+Math.min(1180,m.life);
 }
 function backdrop(c,w,h,demo){
  const horizon=h*.62,floor=h*.842;
  const grad=(y,a,b,stops)=>{
   const g=c.createLinearGradient(0,y,0,b);g.addColorStop(0,a);
   for(const [at,f] of stops)g.addColorStop(at,f);return g;
  };
  function rectangle(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
  function shape(points,f,stroke=false){
   c.beginPath();c.moveTo(points[0],points[1]);
   for(let j=2;j<points.length;j+=2)c.lineTo(points[j],points[j+1]);
   if(!stroke){c.fillStyle=f;c.fill()}else{c.lineWidth=stroke;c.strokeStyle=f;c.stroke()}
  }
  function circle(x,y,r,f,ry=r){
   c.beginPath();c.ellipse(x,y,r,ry,0,0,tau);c.fillStyle=f;c.fill();
  }
  function flare(x,y,r,col){
   const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,mask);circle(x,y,r,g);
  }
  let seed=217;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  rectangle(0,0,w,h,grad(0,'#10143b',h,[[.23,'#313878'],[.46,'#8865ab'],[.63,'#ffb990'],[.78,'#362b65'],[1,'#0c1232']]));
  const mx=w*.5,my=h*(demo?.31:.386),moon=Math.min(h*(demo?.193:.22),w*.128);
  flare(mx,my,moon*3.1,'#ffbba4cf');
  for(let j=0;j<300;j++)circle(rand()*w,rand()*h*.59,.24+rand()*h*.0022,j%6?'#feeada68':'#ffefbd');
  for(let i=0;i<22;i++){
   const x=rand()*w,y=rand()*h*.51,z=h*(.008+.025*rand());
   shape([x-8*z,y,x,y-z,x+2*z,y-z*1.6,x+6*z,y-.7*z,x+13*z,y],i%3?'#faafd821':'#ffcdd222');
  }
  circle(mx,my,moon,'#fffbd7');circle(mx,my,moon*.964,'#ffe6ba');
  const halo=c.createLinearGradient(0,my-moon,0,my+moon);
  halo.addColorStop(0,'#fff4d8');halo.addColorStop(1,'#ff9581');circle(mx,my,moon*.95,halo);
  for(let j=0;j<2;j++){
   c.beginPath();c.arc(mx,my,moon*(1.19+j*.06),0,tau);
   c.strokeStyle=j?'#fdf5ba45':'#ffdc99aa';c.lineWidth=j?2:.8;c.stroke();
  }
  for(let j=0;j<80;j++){
   const a=j*tau/80,s=Math.sin(a),q=Math.cos(a),d=moon*(j%10?1.2:1.285);
   shape([mx+moon*1.16*s,my+moon*1.16*q,mx+d*s,my+d*q],'#ffecbf99',1);
  }
  for(let j=0;j<4;j++){
   const x=mx+moon*(j%2?.94:-.8),y=my+moon*(j*.45-.4);
   shape([x-moon*1.2,y,x-.1*moon,y-.034*moon,x+moon*.15,y-.1*moon,x+1.3*moon,y],'#ffccba84');
  }
  for(let j=0;j<8;j++){
   const x=mx+moon*(.37+rand()*.97),y=my+moon*(rand()*.64-.31),a=(.015+rand()*.016)*h;
   shape([x-a,y-a*.22,x,y,x+.74*a,y-a*.66,x,y+.23*a],'#4a345c');
  }
  function tower(x,y,s,n,dark){
   c.save();c.translate(x,y);c.scale(s,s);
   const col=dark?'#1c193c':'#4d3466';
   rectangle(-.8,-n*21-20,1.6,n*21+22,col);
   for(let i=0;i<n;i++){
    const a=21-i*2.7,b=-(i+1)*21;
    rectangle(-a,b,a*2,23,col);
    for(let j=-2;j<3;j++)rectangle((a-3)*j*.42-1,b+4,2.1,8,j%2?'#ffba60':'#fd7a56');
    const r=a*1.9;
    shape([-r,b-6,-r*.63,b-4,-r*.12,b-16,0,b-21,r*.12,b-16,r*.63,b-4,r,b-6,r*.53,b+3,-r*.6,b+3],col);
    shape([-r,b-6,-r*.59,b-4,0,b-19,r*.6,b-4,r,b-6],'#ffbd7899',1.4);
    rectangle(-a-3,b+14,a*2+6,2,'#cf735d');
   }c.restore();
  }
  for(let n=0;n<3;n++){
   const pitch=h*(.12+n*.04);
   for(let x=-pitch;x<w+pitch;x+=pitch*.36){
    const y=h*(.55+n*.055)-h*(.065+n*.03)*(rand()*.8+Math.abs(x/w-.5)*1.8);
    const r=pitch*(rand()*.6+.7);
    shape([x-r,horizon+8,x-r*.4,y+r*.26,x-r*.32,y+r*.21,x-r*.12,y+r*.12,x,y,x+r*.22,y+.22*r,x+r*.5,y+r*.26,x+r,horizon+15],['#916095','#684983','#473567'][n]);
   }
  }
  rectangle(0,h*.46,w,h*.2,grad(h*.46,mask,h*.66,[[1,'#ffa27dba']]));
  for(const dir of [1,-1]){
   c.save();if(dir<0){c.translate(w,0);c.scale(-1,1)}
   const x=w*(dir===1?.152:.19);
   tower(x,horizon,.00325*h,dir===1?5:4,true);
   tower(x+w*.061,horizon,.00174*h,3,false);tower(w*.39,horizon,.0011*h,4,false);
   for(let j=0;j<75;j++){
    const x1=w*rand()*.49,y=horizon-h*(.012+rand()*.055);
    rectangle(x1,y,h*.034,horizon-y+4,'#3a2756');
    rectangle(x1+3,y+3,h*.009,1.5,j%3?'#ed9969':'#ffce72');
   }
   c.restore();
  }
  rectangle(0,horizon,w,h*.21,grad(horizon,'#d48291',h*.79,[[.38,'#515094'],[1,'#201d48']]));
  for(let j=0;j<280;j++){
   const x=rand()*w,y=horizon+rand()*.16*h;
   rectangle(x,y,rand()*.1*h,1+rand(),Math.abs(x-w/2)<moon*.65?'#ffdb9ecc':'#f3a6b842');
  }
  // Carved terrace and railings, kept below the players' silhouettes.
  for(const y of [.686,.746])rectangle(0,h*y,w,.012*h,'#21162e');
  const count=Math.ceil(w/h*3.7);
  for(let j=0;j<=count;j++){
   const x=j*w/count;
   rectangle(x-4,h*.667,8,h*.13,'#171631');rectangle(x-5,h*.663,10,h*.005,'#ffb366');
   if(j%2){
    flare(x,h*.651,h*.048,'#fd7628');circle(x,h*.65,.011*h,'#ffdc84');
   }
  }
  rectangle(0,h*.775,w,h*.23,grad(.775*h,'#403666',h,[[.47,'#262049'],[1,'#0d0e2b']]));
  for(let j=-16;j<=16;j++){
   const x=w*.5+j*h*.18;
   shape([x,h*.776,x*1.87-w*.435,h],'#161434',1.6);
  }
  for(const y of [.78,.816,.878,.98])rectangle(0,h*y,w,1,'#e497ad77');
  for(let j=0;j<3;j++){
   c.beginPath();c.ellipse(mx,floor,h*(.83+j*.03),h*(.073+.008*j),0,0,tau);
   c.strokeStyle=j?'#e0a45d75':'#ffc281b1';c.lineWidth=j===1?1.6:.8;c.stroke();
  }
  for(const dir of [1,-1]){
   c.save();if(dir<0){c.translate(w,0);c.scale(-1,1)}
   const g=c.createLinearGradient(0,0,w*.355,0);
   g.addColorStop(0,'#080d28ff');g.addColorStop(.44,demo?'#100f326b':'#0b1031bb');g.addColorStop(1,mask);
   rectangle(0,0,w*.355,h,g);
   const branch='#18122b';
   shape([0,h*.48,w*.03,h*.22,w*.134,h*.129,w*.14,h*.075,w*.215,h*.018,w*.139,h*.059,w*.115,h*.1,w*.043,h*.127,w*.099,-4,0,-1],branch);
   for(let j=0;j<170;j++){
    const x=w*rand()*.216,y=h*rand()*(.25-x/w);
    circle(x,y,h*(.004+rand()*.028),['#291534','#441539','#8a2654','#bf3661'][j%4]);
   }
   for(let j=0;j<2;j++){
    const x=w*(j?.112:.054),y=h*(j?.207:.334);
    rectangle(x,0,1,y,'#5c3243');flare(x,y,.102*h,'#ff7825cc');
    circle(x,y,.022*h,'#ec502b',.034*h);circle(x,y,.014*h,'#ff9652',.034*h);
    rectangle(x-h*.013,y-h*.035,h*.026,h*.007,'#ffca5c');
    rectangle(x-h*.013,y+h*.03,h*.026,h*.006,'#ffcb64');
    rectangle(x-1,y+h*.035,2,h*.045,'#fb8052');
   }
   c.restore();
  }
  rectangle(0,0,w,h,grad(0,'#08112bad',h,[[.25,mask],[.77,mask],[1,'#0d102ccc']]));
 }

 // Key poses. Axes are torso pitch in degrees, then the two foot targets
 // and the two wrist targets in the character's own frame, then head tilt.
 const stance=[-86,11,43,-10,-42,-10,68,-117,16,-108,-3];
 const lifted=[-91,3,27,-10,-28,-10,63,-143,3,-119,-1];
 const guard=[-72,23,58,-10,-53,-10,61,-111,20,-86,-2];
 const sink=[-55,36,63,-10,-57,-10,67,-95,-32,-53,-3];
 const gather=[-64,-12,53,-10,-44,-10,36,-93,-47,-92,14];
 const dash=[-60,56,56,-35,-79,-23,27,-75,-42,-29,-12];
 const thrust=[-74,31,51,-10,-48,-10,102,-119,8,-89,-9];
 const kick=[-85,-21,99,-104,-37,-10,34,-139,-76,-86,5];
 const launch=[-73,-9,57,-64,-40,-9,54,-106,-41,-140,-9];
 const air=[-81,-6,37,-64,-36,-12,30,-193,-59,-124,3];
 const send=[-76,19,50,-51,-33,-7,89,-109,48,-134,-4];
 const dive=[-79,28,42,-53,-37,-20,58,-174,43,-175,7];
 const smash=[-44,48,67,-9,-65,-9,77,-20,31,-29,2];
 const stagger=[-78,-22,49,-10,-39,-10,10,-120,-62,-85,-9];
 const rebound=[-65,-5,58,-10,-50,-10,20,-112,9,-115,9];
 const paths=[
  [[.18,sink],[.34,dash],[.47,thrust],[.53,launch],[.59,kick],[.66,kick],[.78,guard],[.9,sink]],
  [[.2,gather],[.32,guard],[.4,thrust],[.62,thrust],[.79,rebound]],
  [[.18,sink],[.34,air],[.41,air],[.48,send],[.65,send],[.8,launch],[.89,guard]],
  [[.16,guard],[.27,air],[.39,smash],[.59,smash],[.71,guard],[.8,thrust]],
  [[.16,sink],[.32,launch],[.45,dive],[.53,dive],[.6,smash],[.74,smash],[.88,guard]],
  [[.17,gather],[.26,dash],[.37,thrust],[.45,dash],[.55,kick],[.64,kick],[.79,sink],[.88,guard]]
 ];
 const strike=[[.18,guard],[.29,dash],[.48,thrust],[.57,thrust],[.73,guard]];
 function sample(keys,p,base){
  let old=base,a=0;
  for(let j=0;j<=keys.length;j++){
   const [b,next]=j===keys.length?[1,base]:keys[j];
   if(p<=b){
    const u=ease((p-a)/(b-a));
    return old.map((v,i)=>lerp(v,next[i],u));
   }
   a=b;old=next;
  }
  return base.slice();
 }
 // Attack and recoil clocks are independent. Opposite touches never lock or
 // cancel each other. At the impact beat each side can still receive a tap.
 function action(d,move,t,offset=0){
  const sec=t*.001,phase=sec*3.7+d.id*.9,drift=Math.sin(phase);
  const caster=d.robe||d.wing,side=d.heavy?guard:caster?lifted:stance;
  const pose=side.slice(),sway=2.2*drift;
  pose[0]+=sway;pose[1]+=Math.sin(phase*.5)*1.7;pose[7]+=sway+Math.sin(phase+.6)*2;
  pose[8]+=Math.cos(phase)*1.75;pose[9]+=sway;
  const z={pose,wind:0,charge:false,hurt:false,blink:(sec+d.id*.231)%3.56<.092,breath:drift*.72,time:sec,lift:0,reach:0};
  if(!move)return z;
  const p=cap((t-move.at)/move.life-offset),u=move.ult;
  const kit=move.kind;
  if(move.flinch){
   z.pose=sample([[.18,stagger],[.42,rebound]],p,pose);
   z.hurt=true;z.blink=p<.21;z.reach=-.05*Math.sin(p*pi);
   return z;
  }
  const close=move.close;
  z.pose=sample(u?paths[kit]:strike,p,pose);z.p=p;
  z.open=caster||u&&!close;z.charge=u&&p>.13&&p<.69;z.blink=false;
  z.wind=smooth(p,.12,.14)*(1-smooth(p,.62,.32));
  if(!u){
   z.reach=.25*smooth(p,.16,.31)*(1-smooth(p,.56,.38));
   z.lift=16*Math.sin(pi*beat(p,.16,.3));
  }else if(close){
   const lightning=kit===5,heavy=kit===4;
   const advance=heavy?smooth(p,.2,.38):lightning?smooth(p,.2,.15)*.67+.33*smooth(p,.41,.12):smooth(p,.21,.33);
   z.reach=advance*(1-smooth(p,.69,.25))-.035*Math.sin(pi*beat(p,0,.25));
   z.lift=heavy?54*Math.sin(pi*beat(p,.18,.42)):28*Math.sin(pi*beat(p,.22,.39));
   z.lift+=39*Math.sin(pi*beat(p,.69,.23));
  }else{
   z.reach=.14*smooth(p,.18,.22)*(1-smooth(p,.65,.27));
   z.lift=kit===2?52*Math.sin(pi*beat(p,.16,.69)):kit===3?25*Math.sin(pi*beat(p,.14,.245)):0;
  }
  return z;
 }
 // Some classroom WebViews lack Web Animations. Keep at most one timer per
 // fighter and give the static label the same pause/clear lifecycle.
 const labels=new Map();
 function controlLabel(tag,action){
  const label=labels.get(tag);if(!label)return;
  if(label.timer!=null){
   clearTimeout(label.timer);label.timer=null;
   label.left=Math.max(0,label.left-(performance.now()-label.start));
  }
  if(action==='cancel'||!label.left){
   tag.style.opacity='';labels.delete(tag);
  }else if(action==='play'){
   label.start=performance.now();
   label.timer=setTimeout(()=>controlLabel(tag,'cancel'),label.left);
  }
 }
 function stageAnimations(action){
  for(const tag of labels.keys())controlLabel(tag,action);
  for(const tag of $$('.battleShout,.streak,.sparkRoute i,.hitNumber,.expDeck.dealing .expCard,.expDeck.dealing .expFaceBack')){
   for(const a of tag.getAnimations?.()||[]){
    if(action==='cancel'||a.playState===(action==='pause'?'running':'paused'))a[action]();
   }
  }
 }
 function clear(){
  if(introJob){cancelAnimationFrame(introJob.frame);introJob=null}
  ringStage.cancelDraft();
  const s=stage;if(!s)return;
  stage=null;cancelAnimationFrame(s.frame);clearTimeout(s.sleep);resetFocus(s);
  s.observer?.disconnect();
  if(s.ring)ringStage.leave(s);else if(s.film)cinema.leave(s);
  stageAnimations('cancel');

  for(const canvas of [s.canvas,s.scenery])canvas.width=canvas.height=1;
 }
 function resize(s){
  const {canvas,scenery}=s;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(3600000/(w*h)));
  if(s.w===w&&s.h===h&&s.scale===scale)return;
  Object.assign(s,{w,h,scale,floor:h*.844,body:Math.min(h*(s.demo?.71:.704),w*(s.demo?.35:.305))});
  s.base=w*(s.demo?.273:.297);
  s.ratio=s.body/210;
  for(const el of [canvas,scenery]){
   el.width=Math.round(w*scale);el.height=Math.round(h*scale);
   el.getContext('2d').setTransform(scale,0,0,scale,0,0);
  }
  if(s.ring){ringStage.size(s);return}
  if(s.film){cinema.size(s);return}
  backdrop(scenery.getContext('2d'),w,h,s.demo);
 }
 function wake(s){
  clearTimeout(s.sleep);
  if(s===stage&&!s.frame&&!document.hidden)s.frame=requestAnimationFrame(t=>frame(s,t));
 }
 function mount(heroes,demo=false,boss=null){
  clear();
  const canvas=$('#dojoLive'),scenery=$('#dojoSky');
  if(!canvas||!scenery)return;
  const s=stage={canvas,scenery,c:canvas.getContext('2d'),demo,units:heroes.map(hero=>({
    hero,d:actors.design(hero),move:null,hit:null,ready:false
  })),frame:0,sleep:0,pausedAt:0,mix:null};
  s.boss=boss;s.ring=!!boss||demo||S.rules.stageStyle==='ring';
  s.film=!s.ring&&(demo||S.rules.stageStyle!=='legacy');
  if(s.ring)ringStage.enter(s,()=>wake(s));else if(s.film)cinema.enter(s);
  resize(s);
  if(window.ResizeObserver){
   s.observer=new ResizeObserver(()=>{if(stage===s){resize(s);wake(s)}});s.observer.observe(canvas);
  }
  wake(s);
 }
 function prepareAssist(action){
  if(stage?.boss)ringStage.prepareAssist(stage,action);
 }
 function replace(i,hero){
  const s=stage;if(!s?.ring)return;
  if(s.demo)rewind();
  ringStage.replace(s,i,hero);wake(s);
 }
 function freeze(on){
  const s=stage;if(!s||s.demo)return;
  if(on&&!s.pausedAt){
   if(s.ring)s.root.classList.add('stagePaused');
   stageAnimations('pause');
   s.pausedAt=performance.now();cancelAnimationFrame(s.frame);s.frame=0;clearTimeout(s.sleep)}
  if(!on&&s.pausedAt){
   if(s.ring)s.root.classList.remove('stagePaused');
   stageAnimations('play');
   const dt=performance.now()-s.pausedAt;
   for(const u of s.units){if(u.move)u.move.at+=dt;if(u.hit)u.hit.at+=dt}
   if(s.mix)s.mix.at+=dt;
   if(s.focusUntil)s.focusUntil+=dt;
   s.pausedAt=0;wake(s);
  }
 }
 function flashLabel(s,i,name){
  const tag=$('#shout'+i);if(!tag)return;
  tag.textContent=name;
  tag.getAnimations?.().forEach(a=>a.cancel());
  if(!tag.animate||!tag.getAnimations){
   if(!tag.style)return;
   controlLabel(tag,'cancel');
   tag.style.opacity='1';
   labels.set(tag,{left:lowFX()?760:s.demo?2340:1160});
   controlLabel(tag,'play');return;
  }
  if((s.film||s.ring)&&!lowFX()){
   const dir=i?1:-1;
   tag.animate([{opacity:0,transform:`translate3d(${dir*24}%,0,0) scale(.9)`},
    {opacity:1,transform:'scale(1.075)',offset:.14},
    {opacity:1,transform:'scale(1)',offset:.25},
    {opacity:1,transform:'scale(1)',offset:.82},
    {opacity:0,transform:'translateY(-10px) scale(1.1)'}],{duration:s.demo?2340:1160,easing:'ease-out'});
   return;
  }
  if(lowFX()){
   tag.animate([{opacity:1},{opacity:1}],{duration:760});return;
  }
  tag.animate([{opacity:0,transform:'translateY(9px) scale(.7)'},{opacity:1,transform:'translateY(0) scale(1.08)',offset:.15},{opacity:1,transform:'scale(1)',offset:.72},{opacity:0,transform:'translateY(-9px)'}],{duration:s.demo?2220:1020,easing:'ease-out'});
 }
 function ready(i,value){
  if(!stage||!stage.units[i]||stage.units[i].ready===value)return;
  stage.units[i].ready=value;wake(stage);
 }
 function restoreAttacks(i,count){
  const a=stage?.units[i];if(a&&!stage.demo)a.attacks=count;
 }
 function strikeAt(i,ult,now=performance.now(),skill=null){
  const s=stage;if(!s)return false;
  const a=s.units[i],other=s.units[1-i],k=a.d.k;
  if(s.pausedAt)return true;
  if(!ult&&a.move?.ult)resetFocus(s);
  if(ult&&s.demo&&(!s.ring||lowFX()))rally.cast();
  if(lowFX()){
   const skills=(a.handDrawn||a.cartoon)&&repertoire[a.hero.id]?.skills;
   const slot=ult?4:skill??a.attacks%4,chosen=skills?skills[slot]:null;
   if(!ult&&skills)a.attacks++;
   flashLabel(s,i,chosen?localizedSkill(a.hero,slot):ult?localizedSkill(a.hero,4):k.small);if(ult)specialAudio(a.hero.kit);return true;
  }
  const kind=[4,8,14,19,22].includes(a.d.id)?4:a.hero.kit;
  const pace=s.demo?1:Math.min(1,S.rules.pace);
  const life=s.demo?(ult?(s.ring?1960:2700):920):((ult&&!game?.perfectWin?1350:787)*pace);
  const next={at:now,life,kind,ult,close:ult&&[0,4,5].includes(kind),hit:false,impact:ult?.598:.54};
  if(skill!=null)next.skill=skill;
  if(a.move?.linked){
   s.mix=null;
   if(other.move)other.move.linked=false;
  }
  a.move=next;a.hit=null;
  if(s.ring)ringStage.start(s,i,next);
  if(ult){
   flashLabel(s,i,next.spec?localizedSkill(a.hero,next.skill):localizedSkill(a.hero,4));if(s.ring||s.film)cinema.sound(0,a.hero.kit,i);else specialAudio(a.hero.kit);
   const m=other.move;
   if(m?.ult&&!m.hit&&now-m.at<Math.min(m.life*.285,360)){
    const at=(m.at+now)/2;
    if(S.hype&&rally.lang()==='zh')rally.call(16,'双重大招');
    if(next.spec||m.spec)dance.link(next,m,at);
    else {next.at=m.at=at;m.linked=next.linked=true}
    s.mix={at:at+next.life*.59,life:next.life*.36};
    if(s.ring&&!s.demo)highlights.clash(game,at+next.life*.52-now);
   }
   focusStage(s,i,now,next);
  }else{
   if(s.demo)play(i?'blue':'red');
   if(next.spec)flashLabel(s,i,localizedSkill(a.hero,next.skill));
  }
  if(s.demo&&screen==='dojo'){
   const area=$('.demoSide.seat'+i);
   for(const button of area?.querySelectorAll('.demoMoves button')||[]){
    button.getAnimations?.().forEach(animation=>animation.cancel());
    if(button.dataset.v===(ult?String(i+2):next.spec?i+':'+next.skill:String(i)))
     button.animate?.([{boxShadow:'inset 0 0 1.3em '+k.light,transform:'scale(.96)'},{boxShadow:'inset 0 0 0 transparent',transform:'scale(1)'}],{duration:Math.min(next.life,880)});
   }
  }
  wake(s);return true;
 }
 function flinch(i){
  const s=stage;if(!s||lowFX())return false;
  s.units[i].hit={at:performance.now(),life:400,miss:true,flinch:true};wake(s);return true;
 }
 function pos(s,i,z,m){
  const dir=i?-1:1,x0=i?s.w-s.base:s.base;
  const gap=s.w-2*s.base,lim=gap*(m?.linked?.5:1);
  const advance=m?.close?Math.max(0,lim-s.body*(m.kind===4?.39:.447)):gap;
  return {x:x0+dir*advance*z.reach,y:s.floor-z.lift*s.ratio,dir};
 }
 function silhouette(s,a,i,m,z,alpha){
  const c=s.c,{x,y,dir}=pos(s,i,z,m);
  c.save();c.translate(x,y);c.scale(s.ratio*dir,s.ratio);c.globalAlpha*=alpha;
  const joints=actors.render(c,a.d,z);c.restore();return joints;
 }
 function ribbons(x,y,dir,r,k,strength,t){
  ctx.save();ctx.translate(x,y);ctx.scale(dir*r,r);ctx.globalAlpha*=strength;
  for(let j=0;j<6;j++){
   const v=.1+.8*((j*.271+t*3.7)%1),yy=.13*Math.sin(j*4+t*21);
   ctx.fillStyle=j%2?k.light:k.color;
   ctx.beginPath();ctx.moveTo(-v,yy);ctx.quadraticCurveTo(-.12,yy-.09,.28,yy+.01);
   ctx.quadraticCurveTo(-.14,yy-.06,-v,yy);ctx.fill();
  }
  ctx.restore();
 }

 function dust(s,time){
  // Drift a few petals in the foreground. The architecture never needs repainting.
  const c=s.c;
  for(let n=0;n<(s.demo?40:17);n++){
   const a=n*3.734+time*(.64+n%5*.21),v=(n*.341+time*(.023+n%4*.014))%1;
   const x=s.w*((2+n*.618-.24*v+.027*Math.sin(a))%1);
   c.save();c.translate(x,s.h*v);c.rotate(a*.95);
   c.fillStyle=n%3?'#ffc0e2ba':'#ffdd8ddd';
   c.beginPath();c.ellipse(0,0,s.body*(.006+.002*(n%3)),s.body*(.001+.004*Math.abs(Math.cos(a))),0,0,tau);c.fill();c.restore();
  }
 }
 function shadow(s,a,z,x,dir){
  const b=s.body,k=a.d.k,y=s.floor;
  const r=b*(.38-z.lift*.0014);
  ctx.save();ctx.translate(x,y);
  ctx.beginPath();ctx.ellipse(0,0,r,.065*b,0,0,tau);ctx.fillStyle='#05061b99';ctx.fill();
  const glowPower=a.ready||z.charge;
  ring(0,0,r*1.08,glowPower?k.light:k.color+'9e',Math.max(1,b*.008),.16);
  if(glowPower){
   ring(0,0,r*1.28,k.light,2,.16,z.time*4*dir,4.2);
   glow(0,-b*.26,b*.55,k.color,.32);
   for(let j=0;j<7;j++){
    const v=(z.time*1.5+j*.237)%1;
    starShape(r*Math.sin(j*2.3+v),-v*b*.61,b*.023*(1-v),j+v*6,k.light);
   }
  }
  ctx.restore();
 }
 function sweep(x,y,r,k,t,dir){
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
  ctx.rotate(.73-t*1.68);ctx.globalAlpha*=Math.sin(t*pi);
  for(let j=0;j<3;j++){
   const a=r*(1-j*.058),q=a*(.76+j*.063);
   ctx.beginPath();ctx.moveTo(a*.05,a*1.08);
   ctx.bezierCurveTo(a*1.47,a*.52,a*1.09,-a*.94,a*.16,-a);
   ctx.bezierCurveTo(q*1.31,-a*.68,q*1.32,a*.51,a*.05,a*1.08);
   ctx.fillStyle=[k.color+'dc',k.light+'ce','#fffcd7e6'][j];ctx.fill();
  }
  ctx.restore();
 }
 function special(s,a,i,z,joints,where,opponent){
  const m=a.move;if(!m)return;
  const {x,y,dir}=where,b=s.body,k=a.d.k,p=z.p;
  const tx=m.linked?s.w*.5:opponent.x,ty=(m.linked?s.floor:opponent.y)-b*.47;
  const release=!m.ult?.315:m.kind===2?.45:m.kind===3?.39:.365;
  const hx=x+dir*s.ratio*joints.hand[0],hy=y+s.ratio*joints.hand[1];
  const heavy=m.kind===4,ult=m.ult,seal=signature(a.hero,a.hero.kit);
  if(p<release+.08){
   const q=smooth(p,0,.23)*(1-smooth(p,release-.02,.10)),r=b*(ult?.165:.088)*q;
   if(r>.001){
    glow(hx,hy,r*2,k.color,.93);
    starShape(hx,hy,r*.84,p*8,'#fff9d4');
    if(ult){haloDial(hx,hy,r,p*2,k);glyph(seal,hx,hy,r*.78,k,dir,p)}
   }
  }
  if(m.close){
   if(!heavy&&p>.408&&p<.729){
    sweep(x,y-.39*b,.5*b,k,beat(p,.408,.321),dir);
    if(p>.51&&p<.667)glow(x+dir*b*.485,y-b*.51,b*.14,k.color,.79);
   }
   if(heavy&&p>.47&&p<.67){
    ribbons(hx,hy,dir,b*.6,k,Math.sin(pi*beat(p,.47,.2)),z.time);
    if(p>.59)ring(x,s.floor,beat(p,.59,.08)*b*.76,k.light,b*.026,.2);
   }
  }else if(p>release&&p<m.impact+.08){
   const u=beat(p,release,m.impact-release),r=b*(ult?.15:.071);
   const arc=ult&&m.kind===3?-.17:ult&&m.kind===2?.19:.105;
   const path=v=>pathPoint(lerp(hx,tx,v),lerp(hy,ty,v)-Math.sin(v*pi)*b*arc);
   ctx.save();ctx.globalAlpha*=1-beat(p,m.impact,.08);
   stream(path,u,r,p,k,m.kind,ult);
   const v=path(u),px=v[0],py=v[1];
   glow(px,py,1.88*r,k.color,.86);
   glyph(seal,px,py,r,k,dir,p);
   ctx.restore();
  }
  if(p>=m.impact&&p<.965){
   const u=beat(p,m.impact,.965-m.impact);
   const r=b*(ult?(m.linked?.42:.525):.232);
   if(heavy&&ult)ring(tx,s.floor,r*(.3+u*1.4),k.light+'bb',r*.045*(1-u),.25);
   novaHit(tx,ty,r,u,k,ult&&!m.linked?seal:null,dir,!ult);
  }
 }
 function clash(s,t){
  if(!s.mix||t<s.mix.at)return;
  const p=beat(t,s.mix.at,s.mix.life);
  if(p===1){s.mix=null;return}
  const x=s.w*.5,y=s.floor-s.body*.47,r=s.body*(.25+.35*ease(p));
  ctx.save();ctx.globalAlpha*=(1-p)**1.5;
  glow(x,y,1.22*r,'#ffbf72',.91);
  ctx.translate(x,y);ctx.scale(1.08,.77);
  for(let j=0;j<16;j++){
   ctx.rotate(2.4);
   ctx.fillStyle=j%3?'#fff9c9':'#fff';
   ctx.beginPath();ctx.moveTo(-r*.047,-r*.163);ctx.lineTo(0,-r*(1+j%4*.37));ctx.lineTo(r*.047,-r*.163);ctx.fill();
  }
  starShape(0,0,r*1.35,p*.65,'#ffffe9');ctx.restore();
 }
 function paint(s,t,lite){
  const b=s.body;
  let pulse=0;
  for(let i=0;i<2;i++){
   const a=s.units[i],m=a.move,other=s.units[1-i];
   if(a.hit&&t>=a.hit.at+a.hit.life)a.hit=null;
   if(!m)continue;
   const p=(t-m.at)/m.life;
   if(p>=1||lite){a.move=null;continue}
   if(p>=m.impact&&!m.hit){
    m.hit=true;
    if(!other.move&&!m.linked)other.hit={at:t,life:m.ult?415:260,flinch:true};
    if(m.ult&&(!m.linked||!i))play('match');
   }
   if(p>=m.impact&&m.ult)pulse=Math.max(pulse,1-beat(p,m.impact,.107));
  }
  if(pulse){
   ctx.fillStyle='rgba(255,230,205,'+pulse*.125+')';ctx.fillRect(0,0,s.w,s.h);
   ctx.translate(b*.016*pulse*Math.sin(t*.127),b*.011*pulse*Math.cos(t*.092));
  }
  const states=s.units.map((a,i)=>{
   const m=a.move,z=heroMotion.pose(a,m,action(a.d,m||a.hit,t),t*.001),at=pos(s,i,z,m);
   shadow(s,a,z,at.x,at.dir);
   if(m?.ult&&z.p>.21&&z.p<.56){
    const q=Math.sin(pi*beat(z.p,.21,.35));
    ribbons(at.x,at.y-b*.35,at.dir,b*.83,a.d.k,.68*q,z.time);
    if(m.close)for(const off of [.086,.043])silhouette(s,a,i,m,action(a.d,m,t,off),q*(.37-2.5*off));
   }
   return {z,at};
  });
  for(let i=0;i<2;i++){
   const a=s.units[i],f=states[i];f.joints=silhouette(s,a,i,a.move,f.z,1);
   Object.assign(a,f.at,{p:f.z.p,joints:f.joints});
  }
  for(let i=0;i<2;i++){
   const {z,at,joints}=states[i];special(s,s.units[i],i,z,joints,at,states[1-i].at);
   heroMotion.effect(ctx,s,s.units[i],s.units[1-i],t*.001,b);
  }
  clash(s,t);
  if(!lite)dust(s,t*.001);
 }
 function frame(s,t){
  s.frame=0;
  if(stage!==s||document.hidden||!s.w)return;
  if(screen==='dojo'&&modal.open&&s.canvas.parentNode?.closest('.dojo'))return;
  if(s.focusUntil&&(s.pausedAt||t)>=s.focusUntil)resetFocus(s);
  const lite=lowFX(),prev=ctx;
  ctx=s.c;ctx.save();
  try{
   if(!s.ring)ctx.clearRect(0,0,s.w,s.h);
   if(s.ring)ringStage.paint(s,s.pausedAt||t,lite);else if(s.film)cinema.paint(s,s.pausedAt||t,lite);else paint(s,s.pausedAt||t,lite);
  }finally{ctx.restore();ctx=prev}
  // An idle pose completely hidden by the launch screen needs no animation
  // loop. A material load still paints one ready frame. stepIn wakes it again.
  if(lite||s.pausedAt||(!s.demo&&game?.state==='count'))return;
  if(s.units.some(a=>a.move||a.hit))wake(s);
  else s.sleep=setTimeout(()=>wake(s),s.film?58:s.ring&&s.units.some(a=>a.handDrawn)?(s.demo?24:32):s.ring&&s.wasIdle?54:42);
 }
 function markup(){
  return '<canvas id="dojoSky" aria-hidden="true"></canvas><canvas id="dojoLive" aria-hidden="true"></canvas><span class="battleShout" id="shout0"></span><span class="battleShout" id="shout1"></span>';
 }
 document.addEventListener('visibilitychange',()=>{if(stage&&!document.hidden)wake(stage)});
 function rewind(){
  if(!stage)return;
  resetFocus(stage);
  for(const a of stage.units){a.move=null;a.hit=null;a.flash=0}
  stage.mix=null;stage.wasIdle=false;
  $$('.sparkRoute').forEach(el=>el.remove());
  stageAnimations('cancel');
  wake(stage);
 }
 const currentMove=i=>stage?.units[i]?.move?.style;
 return {mount,planIntro,prepareIntro,replace,prepareAssist,clear,markup,ready,resumeDemo:()=>{if(stage?.demo)wake(stage)},freeze,strikeAt,flinch,rewind,restoreAttacks,currentMove};
})();

// Practice has its own roster. Switching characters here leaves classroom teams alone.
const dojoPair=[0,3];
const fightersForDemo=()=>starters.concat(gallery);
function demoConsole(i){
 const h=fightersForDemo()[dojoPair[i]],k=spellOf(h),side=i?'右':'左';
 const arrow=(delta)=>`<button class="swapActor" data-do="swapActor" data-v="${i}:${delta}" aria-label="${side}侧${delta<0?'上一':'下一'}位英雄">${icon('right')}</button>`;
 const book=repertoire[h.id];
 const moves=book?book.skills.map((sk,j)=>`<button data-do="trial" class="${j===4?'finisher':'ability'}" data-v="${j===4?i+2:i+':'+j}" title="${esc(sk.action)}" aria-label="${i+1}P ${esc(h.name)} ${esc(localizedSkill(h,j))}"><i>${j===4?'必杀技':'0'+(j+1)}</i><b>${esc(localizedSkill(h,j))}</b></button>`).join(''):
 `<button data-do="trial" data-v="${i}">普攻</button><button data-do="trial" class="finisher" data-v="${i+2}">${icon(k.ico)}${localizedSkill(h,4)}</button>`;
 return `<div class="demoSide seat${i}" style="--accent:${k.light};--aura:${k.color}">
  <div class="demoPick">${arrow(-1)}<button class="pickActor" data-do="actorList" data-v="${i}" title="选择英雄" aria-label="${side}侧换英雄，当前${esc(h.name)}"><span class="demoFace">${portrait(h)}</span><span><small>${i+1}P · 换将</small><b>${esc(h.name)}</b></span></button>${arrow(1)}</div>
  <div class="demoMoves">${moves}</div>
 </div>`;
}
let dojoFrom='',dojoAlbum=null;
act.leavePractice=()=>{
 const entry=dojoAlbum;dojoAlbum=null;
 if(entry){cover();album(entry.id,entry.story);return}
 if(dojoFrom==='experience'){cover();act.experience();return}
 dojoFrom==='cover'?cover():dojoFrom==='modes'?hall():dojoFrom==='draw'?drawRoom():home();
};
act.dojo=from=>openDojo(from);
function openDojo(from,entry=null){
 dojoFrom=from;dojoAlbum=entry;
 stopRolling();
 dojoPair.splice(0,2,...(entry?.pair||coverPair().map(h=>starters.indexOf(h))));
 setView('dojo',`<main class="stage dojo">
  <header class="topbar"><div class="dojoRoute">${btn('leavePractice',icon('back')+'<span>返回</span>','toolbar-btn helpbtn','','aria-label="返回原页面"')}<button class="duelPlay" data-do="duelClass">${icon('bolt')}答题对战</button></div>${ornament('英雄演武场')}<div class="dojoCommands">${rally.button()}${toolsBar(false)}</div></header>
  <div class="dojoStage">${theatre.markup()}</div>
  <footer class="demoBar">${demoConsole(0)}<div class="duet"><button data-do="trial" data-v="4">${icon('bolt')}双人大招</button><button data-do="hall" class="dojoHall">模式大厅 ${icon('right')}</button></div>${demoConsole(1)}</footer></main>`);
 theatre.mount(dojoPair.map(i=>fightersForDemo()[i]),true);
 const arena=$('.dojoStage');
 if(arena){
  arena.addEventListener('pointerdown',e=>{
   if(modal.open||screen!=='dojo'||e.button!==0)return;
   const r=arena.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
   if(x<.46||x>.54)act.trial(x<.5?'0':'1');
  });
 }
}
act.duelClass=()=>{
 if(screen!=='dojo')return;
 if(!deck().id)return act.library();
 mode='classic';pair=null;duelPlayers=null;matchTeams=null;locked=[false,false];draftFirst=0;
 const roster=fightersForDemo();
 if(roster[dojoPair[0]]&&roster[dojoPair[1]]){
  for(let i=0;i<2;i++)S.teams[i].hero=roster[dojoPair[i]].id;
 }
 home();
};
act.actorList=v=>{
 if(screen!=='dojo')return;
 const side=Number(v);
 const cards=fightersForDemo().map((h,j)=>`<button data-do="selectActor" data-v="${side}:${j}" style="--accent:${spellOf(h).light};--aura:${spellOf(h).color}" aria-pressed="${dojoPair[side]===j}"><span class="illustratedPick">${portrait(h)}</span><b>${esc(h.name)}</b></button>`).join('');
 panel(icon('hero')+(side?'右':'左')+'侧换将',`<input hidden type="file" id="heroUpload" data-side="${side}" accept="image/png,image/jpeg,image/webp"><div class="actorShelf">${cards}</div>`,'',{size:'actorChooser'});
 const close=modal.querySelector('.dialogTop [data-do="close"]');
 close.insertAdjacentHTML('beforebegin',btn('newHero',icon('upload')+'上传英雄','sm uploadActor'));
 $('#heroUpload').onchange=loadHeroImage;

};
act.selectActor=v=>{
 if(screen!=='dojo')return;
 const [i,j]=v.split(':').map(Number);
 dismiss();act.swapActor(i+':'+(j-dojoPair[i]));act.trial(i+2);
};
act.swapActor=v=>{
 if(screen!=='dojo')return;
 const [i,step]=v.split(':').map(Number);
 dojoPair[i]=(dojoPair[i]+step+fightersForDemo().length)%fightersForDemo().length;
 $('.demoSide.seat'+i).outerHTML=demoConsole(i);
 theatre.replace(i,fightersForDemo()[dojoPair[i]]);
};
act.trial=v=>{
 if(screen!=='dojo')return;
 const s=String(v);
 if(s.includes(':')){
  const [side,skill]=s.split(':').map(Number);
  return theatre.strikeAt(side,false,performance.now(),skill);
 }
 const id=Number(v);
 if(id===4){
  const now=performance.now();theatre.strikeAt(0,true,now);theatre.strikeAt(1,true,now);
 }else theatre.strikeAt(id%2,id>1);
};
