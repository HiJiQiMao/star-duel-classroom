// Rivergate / Arcade. Sprite cel coordinates are in the artist's full-resolution
// atlas. The fifth and sixth fields mark a root on the ground, not the crop center.
const ringStage=(()=>{
 const src=['@TERRACE@','@CRIMSON@','@AZURE@','@MOMENTUM@'],sheets=[],streaks=[0,0];
 const red=[
  [62,3,277,390,198,385],[465,59,309,333,600,384],[858,43,369,349,1012,384],
  [6,447,403,356,188,795],[453,406,354,400,555,798],[850,441,363,363,1014,797],
  [62,848,274,393,180,1232],[487,959,278,284,611,1233],[902,805,296,441,1042,1238]
 ];
 const blue=[
  [71,5,272,368,202,365],[509,110,204,267,606,366],[887,39,357,334,1039,365],
  [38,412,327,362,172,765],[448,400,345,375,550,766],[815,452,329,316,974,764],
  [35,837,317,337,207,1165],[509,902,234,286,616,1178],[918,769,285,420,1052,1180]
 ];
 // Guard, uppercut, flying kick, sweep. Origins are the pelvis projected to ground.
 red.push([56,43,256,387,181,422],[463,2,200,428,536,421],[801,51,458,263,958,302],[1267,164,498,256,1429,406]);
 blue.push([51,472,261,408,183,871],[422,437,244,439,532,866],[799,468,446,288,945,746],[1266,590,500,284,1428,860]);
 const clamp=x=>Math.min(1,Math.max(0,x)),u=(p,start,end)=>clamp((p-start)/(end-start));
 const smooth=(p,a,b)=>{const n=u(p,a,b);return n*n*(3-2*n)};
 const pi=Math.PI,sin=Math.sin;
 function preload(n){
  if(!sheets[n]){const pic=sheets[n]=new Image();setStageImage(pic,mediaData(src[n]))}
  return sheets[n];
 }
 // Only uploaded characters need the legacy pose sheets. A built-in pair
 // can start, play and change places without decoding those extra PNGs.
 function loadFighter(s,a){
  duelCast.load(s,a);
  if(a.handDrawn)return;
  a.frames=a.female?blue:red;a.sheet=preload(a.female?2:1);
  a.combo=lowFX()?null:preload(3);
  if(s.loaded)for(const im of [a.sheet,a.combo])if(im&&!im.complete)im.addEventListener('load',s.loaded,{once:true});
 }
 function playerCard(i,h,g){
  const face=`<span class="matchFace">${portrait(h)}</span>`;
  const relay=g.relay?.byHealth;
  if(!relay&&g.finish!=='hp')return face+`<div class="questionRail"><span id="progress${i}">进度 0 / ${g.goal}</span><div><i id="force${i}"></i></div></div>`;
  const maximum=relay?g.relay.totalHp:g.hpMax;
  const hint=relay?'当前选手与候补的剩余血量之和':lifeHint+'。血量归零结束';
  const scale=relay&&maximum<=20?` style="--step:${100/maximum}%"`:'';
  return face+`<div class="forceTrack"${scale} role="meter" aria-label="${sideLabel[i]}剩余血量" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${maximum}" title="${hint}"><div><em></em><i id="force${i}"></i></div></div>`;
 }
 function syncScore(g,i,hit,ultimate){
  streaks[i]=g.sides[i]?.chain||0;
  if(g.relay?.byHealth)return;
  const hp=g.finish==='hp',side=hp?1-i:i,el=$('#force'+side);if(!el)return;
  if(!hp){
   const n=g.sides[i].log.length;
   $('#progress'+i).textContent=`进度 ${n} / ${g.goal}`;
   el.style.transform=`scaleX(${clamp(n/g.goal)})`;return;
  }
  const log=g.sides[i].log;
  syncLife(side,lifeLeft(g,side),g.hpMax,hit?log[log.length-1].damage:0,ultimate);
 }
 function syncLife(side,left,maximum,damage=0,ultimate=false){
  const el=$('#force'+side);
  if(!el)return;
  const ratio=left/maximum,track=el.parentNode.parentNode;
  if(track.getAttribute('aria-valuenow')===String(left))return;
  track.setAttribute('aria-valuenow',left);
  track.classList.toggle('danger',ratio>0&&ratio<=.28);
  track.classList.toggle('empty',left===0);
  track.style.setProperty('--fill',ratio);
  const value=$('#pts'+side),loss=$('#gain'+side);
  value.textContent=left;
  // Only our damage flash needs restarting. Enumerating animations here
  // forces a layout between the answer and the rest of the scoreboard.
  loss.damageFlash?.cancel();
  if(!damage){loss.textContent='';return}
  loss.textContent='−'+damage;
  loss.classList.toggle('super',ultimate);
  loss.damageFlash=flash(loss);
 }
 function enter(s,wake){
  streaks[0]=streaks[1]=0;
  s.root=s.canvas.parentNode;s.root.classList.add('ringZone');
  s.units.forEach((a,i)=>{
   Object.assign(a,arcade.build(a.hero,i));
   s.root.insertAdjacentHTML('beforeend',`<div aria-hidden="true" id="streak${i}" class="streak"></div>`);
  });
  s.layers=s.units.map(a=>a.pos);
  if(!lowFX()){
   // Use two small spark stencils at rest. Moving them does not invalidate the actors.
   s.ash=document.createElement('div');s.ash.className='ashCloud';
   for(let n=0;n<2;n++){
    const point=document.createElement('i');
    point.style.boxShadow=Array.from({length:13},(_,index)=>{
     const j=index+n*13;
     return `${((j*61.803+2)%98).toFixed(2)}cqw ${((j*14.19+5)%61).toFixed(2)}cqh ${j%3?0:2}px ${j%4?0:.55}px ${j%3?'#ffcd84':'#fff8c4'}`;
    }).join(',');
    s.ash.appendChild(point)
   }
   s.root.appendChild(s.ash);
  }

  for(const a of s.units){
   a.twin=a.hero.id===s.units[1-a.index].hero.id&&a.index===1;
  }
  s.wakeMaterial=()=>{if(!s.detached){s.wasIdle=false;wake()}};
  for(const a of s.units)loadFighter(s,a);
  for(const a of s.units){a.cache=paletteCache(a);if(!a.handDrawn)wardrobe.equip(a,s.wakeMaterial)}
  warmUniforms(s);
  s.sky=preload(0);
  s.loaded=event=>{if(!s.w||s.detached)return;if(event.target===s.sky)size(s);wake()};
  for(const img of [s.sky,...s.units.flatMap(a=>[a.sheet,a.combo])])if(img&&!img.complete)img.addEventListener('load',s.loaded,{once:true});
  s.gpu=cinema.hardwareFor(s);s.root.dataset.engine=s.gpu?'three':'canvas';
  if(!s.demo&&!s.boss&&game?.relay?.byHealth)warmRelayBench(s,game);
 }
 // Prepare at most one reserve per side. Let the existing bounded rig cache
 // and mesh worker do the work while the teacher introduces the round.
 function warmRelayBench(s,g){
  if(!window.requestIdleCallback||lowFX()||typeof realCast==='undefined'||!realCast.enabled())return;
  if(s.benchWork)window.cancelIdleCallback?.(s.benchWork);
  const teams=g.relay.teams;
  let i=0;
  function prepare(slot){
   s.benchWork=0;
   if(s.detached||game!==g||document.hidden||g.state==='closing'||lowFX())return;
   if(slot.timeRemaining()>5){
    const t=teams[i],runner=t.runners[t.idx+1];
    if(runner&&realCast.has(runner.hero)&&runner.hero!==t.runners[t.idx].hero){
     realCast.load(s,{hero:heroOf(runner,i)});
    }
    i++;
   }
   if(i<teams.length)s.benchWork=window.requestIdleCallback(prepare);
  }
  s.benchWork=window.requestIdleCallback(prepare);
 }
 function replace(s,i,hero){
  // Keep the existing scene and GPU context. Drop work for the outgoing costume.
  s.wasIdle=false;
  const incoming=s.units[1-i].move;
  if(incoming&&!s.demo&&!s.boss)incoming.substituted=true;
  // Two runners can pick the same hero. Reuse its rig, but not the previous
  // runner's hit or attack animation.
  const current=s.units[i];
  if(!s.demo&&!s.boss&&game?.relay?.byHealth&&current.hero.id===hero.id){
   current.move=null;
   current.hit=null;
   current.flash=0;
   warmRelayBench(s,game);
   return;
  }
  if(s.work)window.cancelIdleCallback?.(s.work);
  s.work=0;
  const a=arcade.build(hero,i);
  s.units[i]=a;s.layers[i]=a.pos;loadFighter(s,a);
  // A substitution may turn a mirror match into a regular match and vice versa.
  const right=s.units[1],twin=s.units[0].hero.id===right.hero.id;
  if(right.twin!==twin){
   right.twin=twin;
   if(i===0)right.cache=paletteCache(right);
  }
  a.cache=paletteCache(a);if(!a.handDrawn)wardrobe.equip(a,s.wakeMaterial);
  if(!s.boss)warmUniforms(s);
  if(!s.demo&&!s.boss&&game?.relay?.byHealth)warmRelayBench(s,game);
 }
 function leave(s){
  s.ash?.remove();
  if(s.benchWork)window.cancelIdleCallback?.(s.benchWork);
  if(s.work)window.cancelIdleCallback?.(s.work);s.detached=true;
  for(const img of sheets)img?.removeEventListener('load',s.loaded);
  s.root.querySelectorAll('.streak').forEach(e=>e.remove());
  s.root.classList.remove('ringZone','stagePaused');delete s.root.dataset.engine;
  if(s.gpu)cinema.detach();
 }
 function size(s){
  const {w,h,scale,sky}=s;
  s.wasIdle=false;
  const b=s.focus=s.body=Math.min(h*(s.demo?.695:s.boss?.55:.59),w*(s.demo?.34:.275));
  s.floor=h*(s.demo?.89:.881);s.base=Math.max(w*(s.demo?.247:.252),b*.73);
  const c=s.scenery.getContext('2d');
  c.fillStyle='#451735';c.fillRect(0,0,w,h);
  if(sky.naturalWidth){
   // Keep the disc of the sun round. On wide projectors stretch only the outer
   // eaves, and on portrait screens crop equal amounts at the sides.
   const iw=sky.naturalWidth,ih=sky.naturalHeight;
   if(w/h<=iw/ih)c.drawImage(sky,(w-iw*h/ih)*.5,0,iw*h/ih,h);
   else{
    const mid=h*.97,margin=(w-mid)*.5,center=ih*.97,edge=(iw-center)*.5;
    c.drawImage(sky,0,0,edge,ih,0,0,margin+1,h);
    c.drawImage(sky,iw-edge,0,edge,ih,w-margin-1,0,margin+1,h);
    c.drawImage(sky,edge,0,center,ih,margin,0,mid,h);
   }
  }
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,s.demo?'#170d2a66':'#100c22fa');g.addColorStop(.12,s.demo?'#21112a15':'#210d29bc');
  g.addColorStop(.38,'#330d1c00');g.addColorStop(.78,'#29103205');g.addColorStop(1,'#120b22d0');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  if(s.gpu)try{s.gpu.api.resize(w,h,Math.min(scale,Math.sqrt(2300000/(w*h))))}catch{cinema.detach();s.gpu=null;s.root.dataset.engine='canvas'}
 }
 // A replay needs the same tinted cels. Retain only the last two palettes, never their arenas.
 const palettes=new Map();
 function paletteCache(a){
  const key=a.hero.id+':'+(a.twin?'twin':a.d.coat);
  const cache=palettes.get(key)||new Map();
  palettes.delete(key);palettes.set(key,cache);
  if(palettes.size>2)palettes.delete(palettes.keys().next().value);
  return cache;
 }
 // A draft never owns a second renderer. Fill the same two palette caches
 // used by enter(), only when the selection has settled and the main thread is idle.
 let draft=null;
 function cancelDraft(){
  if(!draft)return;
  draft.detached=true;
  clearTimeout(draft.timer);
  if(draft.work)window.cancelIdleCallback?.(draft.work);
  draft=null;
 }
 function warmDraft(){
  cancelDraft();
  if(document.readyState==='loading'||!window.requestIdleCallback||lowFX()||S.rules.stageStyle!=='ring'||screen!=='home')return;
  const s=draft={work:0,detached:false,units:[]};
  s.timer=setTimeout(()=>{
   if(s.detached||document.hidden||screen!=='home'||lowFX()||S.rules.stageStyle!=='ring')return;
   s.work=window.requestIdleCallback(()=>{
    if(s.detached||document.hidden||screen!=='home'||lowFX()||modal.open)return;
    s.work=0;
    warm();
    s.units=[0,1].map(i=>{
     const first=mode==='relay'&&S.rules.relayRule==='hp'&&relayDraft?.[i].runners[0];
     return arcade.build(heroOf(first||sideData(i),i),i);
    });
    s.units[1].twin=s.units[0].hero.id===s.units[1].hero.id;
    for(const a of s.units){
     if(!a.hero.img&&typeof duelCast!=='undefined')duelCast.load(s,a);
     if(a.handDrawn){a.cache=new Map();continue}
     a.frames=a.female?blue:red;a.sheet=preload(a.female?2:1);a.combo=preload(3);
     a.cache=paletteCache(a);
     wardrobe.equip(a,()=>{});
    }
    warmUniforms(s);
   });
  },240);
 }
 const specials=createUltimateMoves({u,smooth,dust,shock});
 function start(s,i,m){
  const a=s.units[i];
  a.n++;
  if(m.ult)specials.start(s,i,m);else a.attacks++;
  m.impact=m.ult?.647:.49;
  if(a.handDrawn||a.cartoon)dance.plan(s,a,m);
  if(s.boss&&i===0&&s.allies?.length)m.allies=s.allies;
  if(s.demo)rally.report(i,a.n,m.ult,m.spec?(typeof skillVoiceTitle==='function'?skillVoiceTitle(a.hero,m.skill):m.spec.name):'');
 }
 function prepareAssist(s,action){
  if(s.work)window.cancelIdleCallback?.(s.work);
  s.work=0;
  s.allies=[];
  if(!lowFX()&&['finish','assist'].includes(action)){
   const a=s.units[0];
   const n=action==='finish'?4:2;
   const list=s.boss.lineup,at=list.indexOf(a.hero);
   s.allies=Array.from({length:n},(_,j)=>{
    const ally=arcade.build(list[(at-j-1+list.length)%list.length],0);
    // Keep the two live rigs pinned while loading up to four allies.
    ally.cache=new Map();ally.id=0;loadFighter({units:s.units},ally);
    if(!ally.handDrawn)wardrobe.equip(ally,s.wakeMaterial);
    else{ally.move={ult:false,life:800,skill:0};dance.plan(s,ally,ally.move)}
    return ally;
   });
  }
  warmUniforms(s);
 }
 // Keep small frame caches per actor, never download or sample the full arena.
 // Prepare one uniform at a time between lessons or while waiting for input.
 function warmUniforms(s){
  if(!window.requestIdleCallback||lowFX())return;
  const jobs=[];
  // The thinking period also gives summoned allies time to prepare their two poses.
  for(const a of s.allies||[])if(!a.handDrawn)for(const f of [0,3])jobs.push([a,f]);
  const plans=s.units.map(a=>a.handDrawn?[]:arcade.poses(a));
  for(let i=0;i<Math.max(...plans.map(p=>p.length));i++){
   s.units.forEach((a,j)=>{
    const f=plans[j][i];
    if(f!=null&&!a.cache.has(f)&&!a.handDrawn)jobs.push([a,f]);
   });
  }
  function prep(slot){
   s.work=0;if(s.detached||document.hidden||!jobs.length||lowFX())return;
   if(s===draft&&(screen!=='home'||modal.open||S.rules.stageStyle!=='ring'))return;
   const [a,id]=jobs[0];
   const sheet=id>=9?a.combo:a.sheet;
   if(s.units.some(u=>u.move||u.hit))return;
   if(!sheet||sheet.complete&&!sheet.naturalWidth||a.cache.has(id)&&!a.cache.get(id).plain)jobs.shift();
   else if(!sheet.naturalWidth||a.material&&!a.material.complete){
    // A pending portrait must not block the opponent or cause a second dye pass.
    jobs.push(jobs.shift());
   }else if(slot.timeRemaining()>(s===draft?8:5)){
    wardrobe.cel(a,id);jobs.shift();
   }
   if(jobs.length)s.work=window.requestIdleCallback(prep);
  }
  s.resumeWarm=()=>{if(!s.work&&jobs.length)s.work=window.requestIdleCallback(prep)};
  s.resumeWarm();
 }
 function unit(s,a,now){
  const m=a.move,other=s.units[1-a.index];
  const p=a.p,b=s.body;
  a.drive=0;a.y=s.floor;a.id=m?0:arcade.frame(a);a.back=0;a.bright=false;a.recoil=0;
  // The opponent can be interrupted, paused or replaced. Derive anticipation
  // entirely from the shared fight clock so a rewind clears it immediately.
  const contact=other.move?.impact||.49;
  a.brace=!m&&!a.hit&&other.move?smooth(other.p,.12,contact*.72)*(1-smooth(other.p,contact*.83,contact)):0;
  if(m){
   if(m.ult)specials.pose(a,s,p,b,m);
   heroMotion.travel(s,a);
   if(m.spec)dance.travel(s,a);
   // Reserve room for the upper facets of the crystal wings at full extension.
   if(a.handDrawn==='nova03'&&a.y<s.floor)a.y=s.floor-(s.floor-a.y)*(s.demo?(m.ult?.37:.62):.31);
   a.id=arcade.frame(a);
   if(!m.throwing&&p>=(m.ult?.32:m.release??.16)){
    m.throwing=true;cinema.sound(1,a.hero.kit,a.index,!!m.linked,m.style,m);
   }
  }else if(a.hit){
   const v=clamp((now-a.hit.at)/a.hit.life);
   const weight=a.d.heavy?.73:1,miss=a.hit.miss;
   const recoil=smooth(v,0,.175)*(1-smooth(v,.24,.97));
   a.recoil=recoil*weight;
   a.back=Math.min(s.w*.052,b*(miss?.07:.26))*a.recoil;
   if(miss){
    // A wrong answer breaks the guard. Save the knockback for a real hit.
    a.id=v<.22?9:v<.74?1:arcade.frame(a);
   }else{
    a.y-=b*.102*weight*sin(pi*u(v,0,.65));
    a.id=v<.51?6:v<.72?7:v<.91?1:arcade.frame(a);
    a.bright=v<.103;
   }
  }else if(!a.hit&&other.move&&!other.move.hit&&other.p>.14)a.id=9;
  if(!a.handDrawn&&a.id>=9&&!a.combo?.naturalWidth)a.id=m?3:0;
  a.pos.power=0;
 }

 function dust(x,y,r,dir,t,k,p){
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.globalAlpha*=.93*(1-p);
  for(let j=0;j<15;j++){
   const d=r*(.09+(j%6)*.034+p*(.13+(j%7)*.124));
   const z=r*(.024-(j%5)*.003)*(1-p);
   ctx.fillStyle=j%3?'#ffc993':k.light;
   ctx.beginPath();ctx.ellipse(-d,-z-r*.12*((j*2.47)%1)*sin(p*pi),z*(j%4+.6),z,-.25,0,2*pi);ctx.fill();
  }
  ctx.restore();
 }
 function drawAuraBack(s,a,t){
  const b=s.body,{x,y,k}=a,kit=a.hero?.kit??0;
  const chain=streaks[a.index]||0;
  const heat=Math.min(1.65,1+Math.max(0,chain-1)*.18+(a.ready?.22:0)+(a.move?.ult?.35:0));
  const flicker=(.85+.15*sin(t*13+a.index*3)+.08*sin(t*29+a.index))*Math.min(1.22,heat);
  ctx.save();ctx.globalCompositeOperation='lighter';
  // Warm/cool ground reflection on the arena floor
  const gx=b*.54*flicker,gy=b*.085*(.9+.12*heat);
  const gg=ctx.createRadialGradient(x,s.floor,b*.03,x,s.floor,gx);
  gg.addColorStop(0,k.light+(heat>1.15?'cc':'99'));gg.addColorStop(.5,k.color+'44');gg.addColorStop(1,'transparent');
  ctx.fillStyle=gg;ctx.beginPath();ctx.ellipse(x,s.floor,gx,gy,0,0,pi*2);ctx.fill();
  // Combo-heated rotating floor ring at 3+ streak
  if(chain>=3){
   ctx.save();ctx.globalAlpha=.38+.18*sin(t*7);ctx.strokeStyle=k.light;ctx.lineWidth=Math.max(1.5,b*.012);
   ctx.beginPath();ctx.ellipse(x,s.floor,b*.48,b*.062,0,t*2.4,t*2.4+pi*1.35);ctx.stroke();
   ctx.restore();
  }
  // Ambient body glow behind the fighter (staying within ±0.85*b for partial clearFrame)
  const cy=y-b*.44,gr=b*.58*flicker;
  const bg=ctx.createRadialGradient(x,cy,b*.04,x,cy,gr);
  bg.addColorStop(0,k.light+(heat>1.15?'58':'42'));bg.addColorStop(.52,k.color+'24');bg.addColorStop(1,'transparent');
  ctx.fillStyle=bg;ctx.beginPath();ctx.arc(x,cy,gr,0,pi*2);ctx.fill();
  if(a.handDrawn){ctx.restore();return}
  if(kit===0){
   // Living fire tongues: white-gold core -> orange mid -> crimson tip
   const flames=chain>=3?18:14;
   for(let j=0;j<flames;j++){
    const f=(t*(1.05+j%4*.22)*Math.min(1.28,heat)+j*.193)%1;
    const sway=sin(t*(6+j%3*2)+j*1.7)*b*.065*f;
    const fx=x+sin(j*2.37)*b*.28*(1-f*.35)+sway;
    const fy=s.floor-b*(.04+f*(.66+j%3*.12)*Math.min(1.25,heat));
    const r=b*(.055+j%3*.014)*(1-f*.72)*Math.min(1.2,heat);
    const col=f<.26?'#fff4b8':f<.62?k.light:k.color;
    ctx.globalAlpha=sin(f*pi)*(.78-f*.32);
    ctx.fillStyle=col;
    ctx.beginPath();
    ctx.moveTo(fx-r*.72,fy+r*.4);
    ctx.quadraticCurveTo(fx-r*.55,fy-r*.7,fx+sway*.35,fy-r*1.85);
    ctx.quadraticCurveTo(fx+r*.55,fy-r*.7,fx+r*.72,fy+r*.4);
    ctx.quadraticCurveTo(fx,fy+r*.9,fx-r*.72,fy+r*.4);
    ctx.fill();
   }
  }else if(kit===1){
   const n=chain>=3?14:10;
   for(let j=0;j<n;j++){
    const f=(t*(.55+j%3*.16)*Math.min(1.25,heat)+j*.23)%1;
    const fx=x+sin(j*3.1+t*1.4)*b*.32,fy=s.floor-b*(.08+f*.72*Math.min(1.2,heat)),r=b*(.024+j%3*.008)*Math.min(1.18,heat);
    ctx.globalAlpha=sin(f*pi)*.75;ctx.fillStyle=j%2?k.light:'#e2ffff';
    ctx.beginPath();ctx.moveTo(fx,fy-r*1.5);ctx.lineTo(fx+r,fy);ctx.lineTo(fx,fy+r*1.5);ctx.lineTo(fx-r,fy);ctx.closePath();ctx.fill();
   }
  }else if(kit===2){
   const n=chain>=3?12:9;
   for(let j=0;j<n;j++){
    const ang=t*(1.1+j%3*.3)*Math.min(1.3,heat)+j*2.1,fx=x+Math.cos(ang)*b*.34,fy=y-b*(.18+(j%5)*.14)+sin(ang*2)*b*.04;
    ctx.globalAlpha=.45+.45*sin(t*5+j*1.9);
    starShape(fx,fy,b*(.02+j%3*.009)*Math.min(1.2,heat),t+j,j%2?k.light:'#fff',4);
   }
  }else if(kit===3){
   ctx.lineWidth=Math.max(1.5,b*.014*Math.min(1.2,heat));ctx.lineCap='round';
   const n=chain>=3?6:4;
   for(let j=0;j<n;j++){
    const f=(t*.9*Math.min(1.25,heat)+j/n)%1,ry=s.floor-b*(.1+f*.68),rx=b*(.34-f*.12);
    ctx.globalAlpha=sin(f*pi)*.65;ctx.strokeStyle=j%2?k.light:k.color;
    ctx.beginPath();ctx.ellipse(x,ry,rx,b*.048,sin(t*3+j)*.18,0,pi*1.25);ctx.stroke();
   }
  }else if(kit===4){
   const n=chain>=3?14:10;
   for(let j=0;j<n;j++){
    const f=(t*(.75+j%3*.18)*Math.min(1.25,heat)+j*.21)%1;
    const fx=x+sin(j*2.9)*b*.34,fy=s.floor-b*(.06+f*.75);
    ctx.globalAlpha=sin(f*pi)*.7;ctx.fillStyle=j%2?k.light:'#fff6cc';
    ctx.fillRect(fx,fy,b*.01,b*(.055+j%3*.025)*Math.min(1.2,heat));
   }
  }else{
   // Lightning crackling arcs around the fighter
   ctx.lineCap='round';
   const n=chain>=3?6:4;
   for(let j=0;j<n;j++){
    const phase=Math.floor(t*(chain>=3?18:14)+j*3.7);
    if((phase+j)%(chain>=3?2:3))continue;
    const sx=x+sin(phase*1.7+j)*b*.32,sy=y-b*(.14+(phase*3%5)*.15);
    const mx=sx+sin(phase*4.3)*b*.12,my=sy-b*.12;
    const ex=mx+Math.cos(phase*2.9)*b*.14,ey=my-b*.11;
    ctx.globalAlpha=.85;ctx.strokeStyle=k.color;ctx.lineWidth=Math.max(2,b*.02);
    ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(mx,my);ctx.lineTo(ex,ey);ctx.stroke();
    ctx.strokeStyle='#ffffff';ctx.lineWidth=Math.max(1,b*.007);ctx.stroke();
   }
  }
  ctx.restore();
 }
 function drawAuraFront(s,a,t){
  const b=s.body,{x,y,dir,k,move:m,p}=a,kit=a.hero?.kit??0;
  const chain=streaks[a.index]||0;
  ctx.save();ctx.globalCompositeOperation='lighter';
  // Foreground sparks / rising embers for 3D depth (more embers at higher streak)
  const count=(kit===0?10:6)+(chain>=3?5:chain>=2?2:0);
  for(let j=0;j<count;j++){
   const f=(t*(kit===0?1.35:.85)+j*.173+a.index*.4)%1;
   const fx=x+sin(j*4.1+t*2.5)*b*.33+dir*b*.05*f;
   const fy=s.floor-b*(.06+f*(.74+j%3*.09));
   const r=b*(kit===0?.011:.013)*(1-f*.55);
   ctx.globalAlpha=sin(f*pi)*(.9-.25*f);
   ctx.fillStyle=j%3?k.light:'#fff8d6';
   ctx.beginPath();ctx.arc(fx,fy,r,0,pi*2);ctx.fill();
  }
  // Curved attack motion-arc / flame slash during strikes
  if(!a.handDrawn&&m&&p>.16&&p<.66){
   const q=u(p,.16,.66),fade=sin(q*pi);
   const cx=x+dir*b*.14,cy=y-b*.48,rad=b*(m.ult?.58:.42);
   ctx.save();ctx.translate(cx,cy);ctx.scale(dir,1);
   const a0=-1.15+q*.45,a1=a0+1.55*fade+.35;
   ctx.lineCap='round';
   ctx.globalAlpha=fade*.58;ctx.strokeStyle=k.color;ctx.lineWidth=b*(m.ult?.11:.072)*fade;
   ctx.beginPath();ctx.arc(0,0,rad,a0,a1);ctx.stroke();
   ctx.globalAlpha=fade*.92;ctx.strokeStyle=k.light;ctx.lineWidth=b*(m.ult?.048:.03)*fade;
   ctx.beginPath();ctx.arc(0,0,rad,a0+.08,a1-.05);ctx.stroke();
   ctx.globalAlpha=fade;ctx.strokeStyle='#ffffff';ctx.lineWidth=b*.012*fade;
   ctx.beginPath();ctx.arc(0,0,rad,a0+.16,a1-.1);ctx.stroke();
   ctx.restore();
  }
  ctx.restore();
 }
 function drawUnit(s,a,t,lite){
  const b=s.body,{x,y,dir,k,move:m,p}=a;
  if(a.handDrawn?!duelCast.ready(a):!a.sheet?.naturalWidth)return;
  const step=!lite&&!m&&!a.hit;
  const hover=step?sin(t*(2.88+a.d.id%7*.31)+a.index*2):0;
  const flying=[3,6,21,23,27].includes(a.d.id);
  const air=clamp((s.floor-y)/b*2.5+(a.id===11?.31:flying?.17:0));
  // An airborne fighter casts a softer, shorter shadow. Keep it on the floor.
  ctx.save();ctx.translate(x,s.floor);
  ctx.globalAlpha*=1-air*.64;
  const spread=b*(a.id===12?.51:.409)*(1-.29*air);
  ctx.fillStyle='#15051f55';ctx.beginPath();ctx.ellipse(0,0,spread*1.16,b*.057,0,0,pi*2);ctx.fill();
  ctx.fillStyle='#12071696';ctx.beginPath();ctx.ellipse(0,0,spread,b*.034,0,0,pi*2);ctx.fill();
  ctx.restore();
  if(a.ready||m?.ult){
   cinema.seal(x,s.floor-b*.02,b*(m?.ult?.51:.39),k,t,.87,.145);
   if(!lite){
    const alpha=ctx.globalAlpha;
    for(let j=0;j<24;j++){
     const f=(t*1.18+j*.127)%1;
     const dx=sin(j*2.4+t)*b*(.39-f*.14);
     ctx.globalAlpha=alpha*sin(f*pi);ctx.fillStyle=j%3?k.light:'#fff';
     ctx.fillRect(x+dx,s.floor-b*f*(.44+j%3*.13),b*.009,b*(.012+j%7*.007));
    }
    ctx.globalAlpha=alpha;
   }
  }
  if(m&&!m.ult&&a.drive>.26&&p>.14&&p<.57){
   dust(a.origin,s.floor,b,dir,t,k,(p-.14)/.43);
   const span=sin(pi*u(p,.145,.553));
   ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
   for(let j=0;j<15;j++){
    const width=b*(.38+.72*(j%7/7))*span;
    const xx=-b*(.04+(j*3.49+t*3)%1*.38),yy=-b*(.08+.68*(j*2.38%1));
    ctx.globalAlpha=span*.79;ctx.fillStyle=j%4?k.light:'#fff';ctx.fillRect(xx,yy,-width,b*(.003+j%4*.002));
   }
   ctx.restore();
  }
  if(m?.ult)specials.trail(s,a,t);
  if(m?.spec)skillEffects.under(ctx,s,a,t);
  if(!lite&&m&&p>.835&&heroMotion.closeRange(a)){
   dust(x,s.floor,b,-dir,t,k,u(p,.835,1));
  }
  if(!lite&&a.hit&&!a.hit.miss){
   const v=(t*1000-a.hit.at)/a.hit.life;
   if(v>.64&&v<1)dust(x,s.floor,b*.56,dir,t,k,u(v,.64,1));
  }
  const boss=s.boss&&a.index,ratio=boss?(s.boss.enraged?1.19:1.12):1;
  const width=ratio*(.66+.34*a.d.mantle);
  if(boss&&s.boss.enraged){
   const r=b*.54;
   ctx.save();ctx.translate(x,y-r);ctx.globalAlpha=.54;
   glow(0,0,r*1.22,'#25e6fa',.67);haloDial(0,0,r,t*.3,k);ctx.restore();
  }
  if(!lite)drawAuraBack(s,a,t);
  if(m?.allies)assist(s,a,t);
  if(duelCast.ready(a)){
   duelCast.paint(ctx,a,t,lite,b*ratio,s);
   // The effects use the stage body size, while the boss is drawn larger.
   if(boss){a.joints.hand[0]*=ratio;a.joints.hand[1]*=ratio}
   if(!lite)skillEffects.companion(ctx,s,a,t);
   if(!lite)drawAuraFront(s,a,t);
   return;
  }
  ctx.save();ctx.translate(x,y);ctx.scale(dir*b*width/206,b*ratio/206);
  if(step){
   ctx.translate(hover*(a.d.heavy?.6:1.8),flying?-8-5*hover:-hover);
   ctx.rotate((a.d.heavy?.004:.009)*hover);
  }
  // Pivot through the supporting foot during wind-up and landing. The cast
  // origin follows the wrist through that same transform, including mirrors.
  let pitch=0;
  if(!lite&&m){
   const hit=m.impact;
   const load=sin(pi*u(p,.02,hit*.52));
   const release=sin(pi*u(p,hit-.161,hit+.114));
   const settle=sin(pi*u(p,.756,.958));
   pitch=(a.d.heavy?.69:1)*(-.052*load+.043*release-.032*settle);
   if(a.d.id===24&&a.id===3)pitch=0;
  }else if(a.hit&&!lite)pitch=(a.hit.miss?.049:-.084)*a.recoil;
  if(pitch)ctx.rotate(pitch);
  const pts=drawCel(a,t);
  const cs=Math.cos(pitch),sn=sin(pitch);
  a.joints.hand[0]=(pts[6]*cs-pts[7]*sn)*width;
  a.joints.hand[1]=(pts[7]*cs+pts[6]*sn)*ratio;
  ctx.restore();
  if(!lite)drawAuraFront(s,a,t);
 }
 function drawCel(a,t){
  const cel=wardrobe.cel(a,a.id);
  wardrobe.draw(ctx,a,cel,t);
  return cel.points;
 }
 function assist(s,a,t){
  const allies=a.move.allies,p=a.p,b=s.body;
  for(let i=0;i<allies.length;i++){
   const ally=allies[i],f=smooth(p,.03+i*.035,.28+i*.03)-smooth(p,.68,.9);
   if(f<=0||!(ally.handDrawn?duelCast.ready(ally):ally.sheet.naturalWidth))continue;
   // Leave the lead fighter a clear lane even for stationary, ranged casts.
   const close=heroMotion.closeRange(a),wide=s.w>4*b;
   const slots=allies.length===2?(close?[.12,.32]:[.085,.505]):(close?[.075,.204,.335,.465]:[.06,.174,.458,.588]);
   const x=s.w*slots[i]-b*.10*(1-f),y=s.floor-(i%2?.205:.005)*b,scale=b*(wide?.55:.39)/206;
   ally.id=p>.325+.028*i?3:0;
   ctx.save();ctx.globalAlpha*=f*.88;
   let sx,sy;
   if(ally.handDrawn){
    ally.x=x;ally.y=y;ally.p=u(p,.12+i*.03,.91);ally.recoil=0;
    duelCast.paint(ctx,ally,t,false,scale*206,s);
    sx=x+ally.joints.hand[0]*scale;sy=y+ally.joints.hand[1]*scale;
   }else{
    ctx.translate(x,y);ctx.scale(scale,scale);const pts=drawCel(ally,t);
    sx=x+pts[6]*scale;sy=y+pts[7]*scale;
   }
   ctx.restore();
   if(p>.29&&p<.76){
    const progress=smooth(p,.29+i*.032,.647);
    const tx=sx+(s.units[1].x-sx)*progress,ty=sy+(s.floor-b*.6-sy)*progress;
    const bow=b*(i%2?-.36:.30)*progress;
    ctx.save();ctx.globalAlpha*=f*.87;ctx.globalCompositeOperation='lighter';
    ctx.beginPath();ctx.moveTo(sx,sy);
    ctx.quadraticCurveTo((sx+tx)*.5,(sy+ty)*.5+bow,tx,ty);
    ctx.strokeStyle=ally.k.color+'77';ctx.lineWidth=b*.034;ctx.stroke();
    ctx.strokeStyle=ally.k.light;ctx.lineWidth=b*.01;ctx.stroke();
    for(let j=0;j<6;j++){
     const u=(j/6+t*2)%1;
     starShape(sx+(tx-sx)*u,sy+(ty-sy)*u+2*bow*u*(1-u),b*.024,t+j,ally.k.light);
    }
    ctx.restore();cinema.gleam(tx,ty,b*.105,ally.k,f);
   }
  }
 }
 function drawAttack(s,a,enemy,t){
  const {p,move:m,dir,k}=a,hit=m.impact,b=s.body,duo=!!m.linked;
  const q=u(p,hit,1),target=duo?s.w*.5:enemy.x+dir*enemy.back;
  // The impact stays on the target when the attacker switches to recovery.
  if(m.spec&&m.contactHeight==null)m.contactHeight=m.ult?.59:m.motion==='stomp'||m.motion==='vortex'?.18:.565;
  if(m.contactHeight==null&&p>=hit){
   m.contactHeight=m.ult?.59:a.id===12||a.id===7?.21:a.id===10?.8:a.id===11||a.id===4?.68:.565;
  }
  const mid=s.floor-b*(m.contactHeight??.59);
  if(m.spec)skillEffects.paint(ctx,s,a,enemy,t);
  if(!m.spec||m.ult&&!skillEffects.customFinal(a.d.id))heroMotion.effect(ctx,s,a,enemy,t,b);
  if(!m.ult){
   if(p>=hit){
    const tx=target-dir*b*.071;
    cinema.explode(s,tx,mid,k,q,S.hype?.57:.41,false,dir,t);
    if(q<.26)starShape(tx,mid,b*(.26-q),dir*.25,k.light,7);
    if(!lowFX()&&q<.72){
     // Gravity-arcing elemental impact sparks
     ctx.save();ctx.globalCompositeOperation='lighter';
     const fade=1-q/.72;
     for(let j=0;j<12;j++){
      const ang=(j/12-.5)*2.4+sin(j*4.7)*.35;
      const spd=b*(.38+(j%5)*.14);
      const sx=tx+dir*Math.cos(ang)*spd*q;
      const sy=mid+sin(ang)*spd*q+b*.62*q*q;
      ctx.globalAlpha=fade*(j%3?.88:1);
      ctx.fillStyle=j%3?k.light:'#fff7d4';
      ctx.beginPath();ctx.arc(sx,sy,b*(.012+j%3*.005)*fade,0,pi*2);ctx.fill();
     }
     ctx.restore();
    }
    if(S.hype&&q<.43){
     ctx.save();ctx.translate(tx,mid);ctx.scale(b*dir,b);
     ctx.globalAlpha*=1-q/.43;ctx.globalCompositeOperation='lighter';
     for(let j=0;j<12;j++){
      ctx.rotate(2.4);const d=.048+q*1.43;
      ctx.beginPath();ctx.moveTo(d,-.012);ctx.lineTo(d+.08+.082*(j%4),0);ctx.lineTo(d,.015);ctx.closePath();
      ctx.fillStyle=j%3?k.light:'#fff';ctx.fill();
     }
     ctx.restore();
    }
   }
   return;
  }
  specials.paint(s,a,enemy,t,target,mid,q);
 }
 // Remap only the actor clock. The release catches up before the next
 // question, with no timer, input lock or change to the duration of the move.
 function contactTime(m,p){
  if(!m.hold||p<m.impact)return p;
  const peak=m.impact+.014;
  return peak+(1-peak)*u(p,m.impact+m.hold,1);
 }
 function shock(x,y,b,k,m,dir){
  const f=m.recoil;
  if(f>=1||!m.hold)return;
  const e=1-(1-f)**3;
  ctx.save();ctx.translate(x,y);
  if(m.linked){ctx.beginPath();ctx.rect(dir>0?-b*2:0,-b,2*b,2*b);ctx.clip()}
  ctx.globalAlpha*=1-f;
  ctx.globalCompositeOperation='lighter';
  ctx.rotate(-.16*dir);
  const radius=b*(.08+e*1.32);
  ring(0,0,radius,k.light,Math.max(1,b*.026*(1-e)),.33);
  ring(0,0,radius*.84,'#fff2cd',1.5,.32);
  ctx.scale(dir*b,b);
  ctx.beginPath();
  for(let n=0;n<18;n++){
   ctx.rotate(pi/9);
   const d=.21+.63*e,thick=(.005+.014*(n%3))*(1-f);
   ctx.moveTo(d,-thick);ctx.lineTo(d+.12+(n*7%5)*.088,0);ctx.lineTo(d,thick);
  }
  ctx.fillStyle=k.light;ctx.fill();ctx.restore();
 }
 function paint(s,now,lite){
  const [l,r]=s.units,t=now*.001,b=s.body;
  let force=0,dim=0,punch=0;
  for(const a of s.units){
   const m=a.move;a.p=0;
   if(a.hit&&now>=a.hit.at+a.hit.life)a.hit=null;
   if(!m)continue;
   const p=(now-m.at)/m.life;
   if(p>=1){a.move=null;continue}
   if(m.ult&&p>=m.impact&&!m.hit&&!lite)m.hold=Math.min(.081,(S.hype?88:61)/m.life);
   a.p=contactTime(m,clamp(p));
   if(p>=m.impact&&!m.hit){
    m.hit=true;const other=a===l?r:l;
    if(!m.linked&&!m.substituted&&!other.move)other.hit={at:m.hold?m.at+m.life*(m.impact+m.hold):now,life:m.ult?413:294};
    if(!m.linked||a===l)cinema.sound(2,a.hero.kit,a.index,!!m.linked);
   }
   if(m.ult){
    dim=Math.max(dim,smooth(p,.04,.38)-smooth(p,.58,.93));
    if(m.hold){
     m.recoil=u((p-m.impact)*m.life,0,Math.min(m.life*.34,360));
     punch=Math.max(punch,1-smooth(m.recoil,.05,.72));
    }
   }
   if(p>=m.impact)force=Math.max(force,(1-smooth(p,m.impact,m.impact+.156))*(m.ult?1:.48));
  }
  unit(s,l,now);unit(s,r,now);
  clearFrame(s);
  const idle=!l.move&&!r.move&&!l.hit&&!r.hit;
  if(idle)s.resumeWarm?.();
  s.wasIdle=idle&&!l.ready&&!r.ready;
  // Resolve approach distance in the same time sample for both sides. No crossing.
  const contact=heroMotion.contact;
  const span=l.drive+r.drive;
  const gap=span>0?(contact(l)*l.drive+contact(r)*r.drive)/span:.588;
  const travel=Math.max(0,s.w-2*s.base-b*gap)/Math.max(1,span);
  for(const a of s.units){
   a.origin=a.index?s.w-s.base:s.base;
   let distance=travel;
   if(a.move?.style&&a.move.linked){
    const reach=contact(a)*.64;
    distance=Math.max(0,s.w*.5-s.base-b*reach);
   }
   a.x=a.origin+(a.drive*distance-a.back)*a.dir;
  }
  if(dim>0){ctx.fillStyle='#0f0622';ctx.globalAlpha=dim*.54;ctx.fillRect(0,0,s.w,s.h);ctx.globalAlpha=1}
  if(!lite&&s.units.some(a=>a.handDrawn&&a.move?.ult))duelCast.direct(ctx,s);
  if(force&&!lite){
   if(punch>0){
    const z=1+punch*(S.hype?.061:.039);
    ctx.translate(s.w*.5*(1-z),s.floor*.74*(1-z));ctx.scale(z,z);
   }
   const kick=force*b*(S.hype?.027:.014)*(1+punch*.44);
   ctx.translate(kick*sin(t*135),kick*.66*sin(t*92));
  }
  if(!lite&&!s.wasIdle){
   ctx.save();
   for(let j=0;j<37;j++){
    const f=(t*(.081+j%5*.025)+j*.559)%1;
    const x=s.w*((j*.61803+f*.082)%1),y=s.floor-f*s.h*.84;
    ctx.globalAlpha=sin(f*pi)*.91;ctx.fillStyle=j%4?'#ffce77':'#fff3dc';
    ctx.fillRect(x,y,b*.006,b*(.006+j%4*.006));
   }ctx.restore();
  }
  const last=l.drive>r.drive?l:r;
  drawUnit(s,last===l?r:l,t,lite);drawUnit(s,last,t,lite);
  if(l.move)drawAttack(s,l,r,t);
  if(r.move)drawAttack(s,r,l,t);
  if(!lite&&(s.demo||S.hype)){if(l.move?.ult)duelCast.focus(ctx,s,l);if(r.move?.ult)duelCast.focus(ctx,s,r)}
  if(s.gpu){
   const visible=!lite&&(l.pos.power>.02||r.pos.power>.02);
   if(s.gpu.el.hidden===visible)s.gpu.el.hidden=!visible;
   if(visible)try{
    if(!s.gpu.el.isConnected)throw Error('lost');
    s.gpu.api.draw(s.layers,t%1024,s.w,s.h);
   }catch{cinema.detach();s.gpu=null;s.root.dataset.engine='canvas'}
  }
 }
 function clearFrame(s){
  // At rest only the two actors breathe. Do not invalidate a 4K transparent surface.
  if(!s.wasIdle||s.units.some(a=>a.move||a.hit||a.ready)){
   s.c.clearRect(0,0,s.w,s.h);return;
  }
  const b=s.body;
  const left=Math.max(0,s.base-b),end=s.base+b;
  if(end>=s.w-end)s.c.clearRect(left,0,s.w-2*left,s.h);
  else{
   s.c.clearRect(left,0,end-left,s.h);
   s.c.clearRect(s.w-end,0,end-left,s.h);
  }
 }
 function warm(){
  if(document.readyState==='loading'||sheets[0]||document.hidden||modal.open||lowFX()||!['cover','modes','home'].includes(screen))return;
  // The same backdrop may have been requested by a faster route into play.
  const pic=preload(0);
  if(pic.decode)pic.decode().catch(()=>{});
 }
 return {enter,size,leave,start,paint,syncScore,syncLife,playerCard,warm,warmDraft,cancelDraft,replace,prepareAssist};
})();
