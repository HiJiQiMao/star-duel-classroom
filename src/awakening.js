// One clock for contact, camera and both portraits. The top half is a composited
// layer. No additional full-screen canvas or independently scheduled animations.
const awakening=(()=>{
 const sat=x=>Math.min(1,Math.max(0,x)),ease=x=>1-(1-sat(x))**3;
 const speeds=Array.from({length:19},(_,n)=>`<i style="top:${n*5.42}%;left:${(n*67)%138-38}%;width:${9+n%7*5}%;opacity:${.17+(n%3)*.12}"></i>`).join('');
 function create(s){
  if(!S.rules.cutin||lowFX())return;
  const frame=document.createElement('div');
  frame.className='ascension';frame.hidden=true;frame.setAttribute('aria-hidden','true');
  s.units.forEach((a,i)=>{
   const h=a.hero,[x,y,zoom]=h.focus||[50,45,76];
   const el=document.createElement('div');el.className='ascend sideAsc'+i;
   el.style.setProperty('--flame',a.k.color);el.style.setProperty('--shine',a.k.light);
   const code=esc(h.alias||'NOVA'),name=esc(h.name);
   el.innerHTML=`<div class="crestSky"><strong>${code}</strong><div class="sunArc"></div></div>
    <div class="ascPortrait"><div class="soulImage ${h.img?'imported':h.id}"></div></div>
    <div class="ascVignette"></div><div class="ascLines">${speeds}</div>
    <div class="titleRune"><small><i></i>${name}　·　${code}<i></i></small><b>${esc(a.k.name)}</b><span class="slashBeam"></span>
    <div><em></em>奥义释放<em></em></div></div>`;
   const face=el.querySelector('.soulImage');
   if(h.img){const pic=new Image();pic.src=h.img;pic.alt='';face.appendChild(pic)}
   face.style.setProperty('--zoomArt',String(Math.max(1.48,Math.min(3.25,107/zoom))));
   face.style.setProperty('--artOffset',String((y/100)*1012/602));
   face.style.setProperty('--artX',x+'%');face.style.setProperty('--artY',y+'%');
   a.inset={el,beam:el.querySelector('.slashBeam'),sky:el.querySelector('.crestSky'),portrait:el.querySelector('.ascPortrait'),rune:el.querySelector('.titleRune'),lines:el.querySelector('.ascLines'),ring:el.querySelector('.sunArc')};
   frame.appendChild(el);
  });
  const seam=document.createElement('div');seam.className='cutSeam';seam.innerHTML='<b>VS</b>';frame.appendChild(seam);
  s.root.appendChild(frame);s.closeup=frame;
 }
 function update(s,lite){
  const el=s.closeup;if(!el)return false;
  const [l,r]=s.units;
  const left=l.move?.ult&&l.p<.51,right=r.move?.ult&&r.p<.51;
  if(lite||(!left&&!right)){
   if(!el.hidden){el.hidden=true;s.root.classList.remove('cutActive')}
   return false
  }
  const duo=left&&right,p=left?l.p:r.p;
  const enter=ease(p/.089),exit=sat((p-.404)/.103)**2,hold=sat(p/.51);
  if(el.hidden){el.hidden=false;s.root.classList.add('cutActive')}
  const variant=duo?'duo':left?'left':'right';
  if(el.dataset.angle!==variant)el.dataset.angle=variant;
  el.style.opacity=String(Math.min(1,enter*1.55)*(1-exit));
  el.style.transform=`translate3d(0,${(1-enter)*-10}%,0) scaleY(${.73+.27*enter-.17*exit})`;
  for(const a of s.units){
   if(!(a.index?right:left))continue;
   const {portrait,rune,lines,ring,sky,beam}=a.inset;
   const rush=ease(p/.158),stamp=ease((p-.045)/.104),glint=sat((p-.107)/.22);
   sky.style.opacity=String(.28+.64*rush-.24*hold);
   beam.style.opacity=String(Math.sin(Math.PI*glint));
   beam.style.transform='translate3d('+((glint-.5)*42)+'%,0,0) scaleX('+(1-(1-glint)**4)+')';
   const d=a.dir;
   portrait.style.transform=`translate3d(${d*((enter-1)*24+(hold-.5)*4+exit*19)}%,0,0) scale(${.81+rush*.315+hold*.065+exit*.235})`;
   rune.style.opacity=String(Math.min(1,stamp*1.6));
   rune.style.transform=`translate3d(${d*(1-stamp)*41}%,0,0) rotate(-5deg) scale(${1+.46*(1-stamp)+.04*hold})`;
   ring.style.transform=`rotate(${d*(hold*58-20)}deg)`;
   lines.style.transform=`skewY(-7deg) translate3d(${d*(hold-.5)*46}%,0,0)`;
  }
  // The occluded simulation still advances. Only its invisible rendering is skipped.
  return p>=.089&&p<=.402;
 }
 function remove(s){
  s.root.classList.remove('cutActive');s.closeup?.remove();s.closeup=null;
 }
 return {create,update,remove}
})();
