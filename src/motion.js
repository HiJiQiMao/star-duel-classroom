// Extra light is composited above the art and never intercepts a classroom touch.
function coverLights(){
 if(lowFX())return '';
 const sparks=idxList(4).map(j=>`<i style="--i:${j}"></i>`).join('');
 return `<div class="skyLights" aria-hidden="true"><div class="orbital">${sparks}</div><div class="starfall">${sparks}</div></div>`;
}
function shortLight(host,kind,ms){
 const node=document.createElement('i');node.className=kind+' lightFX';node.setAttribute('aria-hidden','true');
 host.append(node);setTimeout(()=>node.remove(),ms);return node;
}
function sceneMotion(view,previous){
 if(lowFX()||view===previous)return;
 if(previous==='cover'&&['modes','home','party'].includes(view)){
  const host=shortLight($('.stage'),'arrival',860);
  host.innerHTML=idxList(22).map(j=>`<i style="--turn:${j*360/22}deg;--lag:${(j*29)%117}ms"></i>`).join('');
 }
 if(view==='party'||view==='home'){
  const seats=$$('.partySlot,.camp');
  if(seats.length>6)return;
  seats.forEach((seat,j)=>{
   // Move only paint and light, not touch targets.
   const art=seat.querySelector('.seatArt,.heroArea');
   if(art){const wash=shortLight(art,'heroScan',1100);wash.style.animationDelay=j*48+'ms'}
  });
 }
 if(previous==='arena'&&view==='result'){
  const line=$('.winnerLine');
  if(line)move(line,[{opacity:.2,transform:'scale(.8)'},{opacity:1,transform:'scale(1.07)',offset:.6},{transform:'none'}],470);
 }
}
function heroSeal(seat){
 if(!seat||lowFX())return;
 const host=seat.querySelector('.seatArt,.heroArea');
 if(!host)return;
 const seal=shortLight(host,'sealHalo',890);
 seal.innerHTML=celestialDial()+icon('spark');
}
function selectRipple(tile){
 if(lowFX())return;
 const socket=tile.parentElement;socket.querySelector('.selectWave')?.remove();
 shortLight(socket,'selectWave',480);
}
function chargeTrail(board,p,l,r,ultimate){
 const field=board.parentElement,box=field.getBoundingClientRect(),avatar=field.querySelector('.rig'),aim=xy(avatar);
 const cx=(l.x+r.x)/2,cy=(l.y+r.y)/2;
 const size=clamp(Math.min(box.width,box.height)*.04,13,38);
 const ring=shortLight(field,'chargeRing'+(ultimate?' novaCharge':''),570);
 ring.style.cssText=`left:${cx-box.x}px;top:${cy-box.y}px;width:${size*(ultimate?6:4)}px`;
 for(let j=0;j<(ultimate?5:3);j++){
  const orb=shortLight(field,'starCharge'+(ultimate?' novaCharge':''),820);
  const dx=aim.x-cx,dy=aim.y-cy,swirl=(j%2?1:-1)*(j+1)*size*.85;
  orb.style.cssText=`left:${cx-box.x}px;top:${cy-box.y}px;width:${size*(j===0?1.16:.64)}px`;
  orb.innerHTML=icon('star');
  const path=idxList(10).map(k=>{
   const t=k/9,arc=Math.sin(t*Math.PI);
   return {transform:`translate(${t*dx+arc*swirl}px,${t*dy-arc*size*2.7}px) scale(${.6+arc*.7}) rotate(${t*185}deg)`,opacity:k===0||k===9?0:1};
  });
  orb.animate(path,{duration:435,delay:60+j*32,fill:'both',easing:'cubic-bezier(.45,0,.26,1)'});
 }
 if(ultimate||p.chain>1){
  const flare=shortLight(field,'comboAura',730);
  flare.style.setProperty('--shine',ultimate?'#ffce5a':'#75ffef');
 }
}
