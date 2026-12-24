// A student standing at the board owns the same strip of glass throughout a match.
// In a small preview window page across the same seats instead of adding a second row.
function seatPlan(n,width,height,id){
 const gap=Math.min(16,Math.max(6,Math.round(width*.008)));
 if((id==='multi'&&n>=2||id==='pairs'&&n>=3)&&n<=4){
  const paged=width<n*180;
  return {cols:n,rows:1,gap,standing:true,paged};
 }
 // Larger simultaneous games, solo play and two-player matching have their own tile sizes.
 const w=width*.94-6,h=height*.85,limit=Math.max(1,Math.floor((w+gap)/(274+gap)));
 let best;
 for(let c=1;c<=Math.min(limit,n);c++){
  const rows=Math.ceil(n/c),cw=(w-(c-1)*gap)/c,ch=(h-(rows-1)*gap)/rows;
  const fit=Math.min(cw/340,ch/285),cost=(rows*c-n)/n;
  const value=fit-.55*cost-.045*Math.abs(Math.log(cw/Math.max(ch,1)));
  if(!best||value>best.value)best={cols:c,rows,gap,value};
 }
 return best;
}
// The physical height of this board belongs to the device, not to an exported lesson.
function reachControl(g){
 if(!$('.partyGrid.stationGrid')||!['multi','pairs'].includes(g.mode))return '';
 return `<div class="reachControl"><span>白板操作高度</span>${[false,true].map(on=>btn('setReach',on?'低位':'标准','sm',on?'low':'normal',`aria-pressed="${on===(S.lowReach===true)}"`)).join('')}${$('.partyLane')?.clientHeight<485?'<small>窗口太矮，放大窗口后生效</small>':''}</div>`;
}
act.setReach=(value,button)=>{
 if(!modal.open||!modal.contains(button)||game?.state!=='paused'||!['multi','pairs'].includes(game.mode))return;
 const low=value==='low';if(low===(S.lowReach===true))return;
 S.lowReach=low;
 for(const b of button.parentNode.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));
 positionParty();
 const boards=$$('.partyGrid .board');
 if(game.mode==='pairs')fitPairText(boards);else fitText(boards);
 save();
};
function stationResults(r,order){
 const seats=Array.from(order).sort((a,b)=>a.i-b.i),matching=r.mode==='pairs';
 return `<div class="stationResults">${seats.map(({i,rank,done,errors})=>{
  const p=r.sides[i],hero=heroOf(p,i);
  const place=rank==null?p.inactive?'未作答':'未排名':(order.some(t=>t.i!==i&&t.rank===rank)?'并列':'')+`第 ${rank} 名`;
  return `<article data-seat="${i}" class="rankRow c${i} ${rank===1?'champ':''}" style="--order:${i}">
   <div class="seatTag"><em>${i+1}P</em><b>${esc(p.name)}</b></div>
   <div class="stationMedal"><span class="rankFace">${portrait(hero)}</span><span>${rank===1?icon('trophy'):''}${place}</span></div>
   <div class="stationPoints">${matching?`已消 <strong>${done}</strong> / ${r.goal} 对`:`<strong>${p.score}</strong> 分`}</div>
   <div class="stationStats">${matching?`<span>配错 <b>${errors} 次</b></span><span>得分 <b>${p.score}</b></span>`:`<span>已答 <b>${done} / ${r.goal}</b></span><span>答对 <b>${p.hits}</b></span>`}<span>大招 <b>${Math.floor(p.hits/3)}</b></span></div>
  </article>`;
 }).join('')}</div>`;
}

// Page only on small screens. Keep every board measurable so a hidden user's
// current question, countdown and answer history survive a switch or rotation.
function stationPages(grid,paged){
 const nav=grid.parentNode.querySelector('.stationTabs');
 if(!paged){
  if(nav){nav.remove();grid.onscroll=null;grid.scrollLeft=0}
  return;
 }
 const slots=Array.from(grid.children);
 if(!nav){
  grid.insertAdjacentHTML('beforebegin',`<nav class="stationTabs" aria-label="切换座位">${slots.map((slot,i)=>{const seat=Number(slot.dataset.seat??slot.id.replace('seat',''));return btn('stationPage',(seat+1)+'P','c'+seat,i,`aria-label="第 ${seat+1} 个座位"`)}).join('')}</nav>`);
  const buttons=Array.from(grid.previousElementSibling.children);
  grid.onscroll=()=>{
   const i=Math.round(grid.scrollLeft/(grid.scrollWidth/slots.length));
   if(i===grid.activeSeat)return;
   grid.activeSeat=i;
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  };
 }
 const seat=slots[grid.activeSeat]||slots[0];
 grid.scrollLeft=seat.offsetLeft-slots[0].offsetLeft;
 grid.activeSeat=null;grid.onscroll();
}
act.stationPage=v=>{
 const grid=$('.stationPages'),seat=grid?.children[+v];if(!seat)return;
 grid.scrollLeft=seat.offsetLeft-grid.children[0].offsetLeft;grid.onscroll();
};

// Positions are fractions of the original image, so a resize or window move
// doesn't lose the formula the student is reading. No canvas or extra decode.
function stationImageBox(w,h,iw,ih,zoom,cx,cy){
 const scale=Math.min(w/iw,h/ih)*zoom;
 const width=iw*scale,height=ih*scale;
 const offset=(screen,length,c)=>length<=screen?(screen-length)/2:Math.min(0,Math.max(screen-length,screen/2-length*c));
 const x=offset(w,width,cx),y=offset(h,height,cy);
 return {x,y,width,height,cx:(w/2-x)/width,cy:(h/2-y)/height};
}
function openStationArt(button,img){
 const board=button.closest('.board'),lane=board?.closest('.partyLane');
 if(!lane||board.stationViewer||!img.naturalWidth||!img.naturalHeight)return;
 const view=document.createElement('section'),seat=Number(lane.dataset.seat)+1;
 const keyboard=button===document.activeElement;
 const p=game.sides[Number(board.id.slice(5))];
 const worksheet=p?.questions[p.log.length]?.kind==='整题截图';
 view.className='stationViewer';view.setAttribute('aria-label',seat+'P 题图');
 const action=(what,label,hint)=>btn('stationArt',label,'',what,`aria-label="${hint}"`);
 view.innerHTML=`<header><b>${seat}P</b><span>拖动看图</span><output></output></header>
   <div class="stationGlass" tabindex="0" role="group" aria-label="题图，可用方向键移动"></div>
   <div class="stationZoom">${action('minus','−','缩小题图')}${action('fit','全图','查看整张题图')}${action('plus','＋','放大题图')}</div>
   ${btn('stationArt','返回答题','stationReturn','back')}`;
 const glass=view.querySelector('.stationGlass'),label=view.querySelector('output');
 const minus=view.querySelector('[data-v="minus"]'),plus=view.querySelector('[data-v="plus"]');
 const oldSize=Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
 const pointers=new Map();let rect,box,zoom=1;
 const render=(cx,cy)=>{
  box=stationImageBox(rect.width,rect.height,img.naturalWidth,img.naturalHeight,zoom,cx,cy);
  img.style.cssText=`width:${box.width}px;height:${box.height}px;transform:translate(${box.x}px,${box.y}px)`;
 };
 function setZoom(to,cx=box.cx,cy=box.cy){
  zoom=Math.max(1,Math.min(8,to));minus.disabled=zoom===1;plus.disabled=zoom===8;
  label.textContent=Math.round(zoom*10)/10+'×';
  label.previousElementSibling.textContent=zoom===1?'完整题图':'拖动看图';
  render(cx,cy);
 }
 function resize(){
  rect=glass.getBoundingClientRect();pointers.clear();
  if(!rect.width||!rect.height)return;
  if(box)return render(box.cx,box.cy);
  // Tall pictures already gain height in a full lane. For a wide screenshot
  // open at the first line instead of creating another thumbnail.
  const full=Math.min(rect.width/img.naturalWidth,rect.height/img.naturalHeight);
  const center=worksheet?0:.5;
  setZoom(full<oldSize*1.5?2:1,center,center);
 }
 function close(){
  board.stationViewer=null;pointers.clear();view.remove();
  board.inert=false;board.removeAttribute('aria-hidden');img.removeAttribute('style');img.removeAttribute('draggable');button.prepend(img);
  if(keyboard&&button.isConnected)button.focus({preventScroll:true});
 }
 function actionAt(value){
  if(value==='back')return close();
  if(value==='fit')setZoom(1,.5,.5);
  else setZoom(value==='plus'?zoom*2:zoom/2);
 }
 function pan(x,y){render(box.cx-x/box.width,box.cy-y/box.height)}
 glass.onpointerdown=e=>{
  if(e.button!==0||pointers.size>=2)return;
  e.preventDefault();glass.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
 };
 glass.onlostpointercapture=glass.onpointerup=glass.onpointercancel=e=>pointers.delete(e.pointerId);
 glass.onpointermove=e=>{
  const point=pointers.get(e.pointerId);if(!point||!box)return;
  const [x,y]=point,dx=e.clientX-x,dy=e.clientY-y;
  point[0]+=dx;point[1]+=dy;
  if(pointers.size===1)return pan(dx,dy);
  const [a,b]=[...pointers.values()].find(p=>p!==point);
  const before=Math.hypot(a-x,b-y),after=Math.hypot(a-point[0],b-point[1]);
  if(before<4||after<4)return;
  const to=Math.max(1,Math.min(8,zoom*after/before));
  const mx=(a+x)/2-rect.left-rect.width/2,my=(b+y)/2-rect.top-rect.height/2;
  setZoom(to,box.cx+(mx-(mx+dx/2)*zoom/to)/box.width,box.cy+(my-(my+dy/2)*zoom/to)/box.height);
 };
 view.onkeydown=e=>{
  if(modal.open||game?.state!=='play')return;
  const scroll={ArrowLeft:[48,0],ArrowRight:[-48,0],ArrowUp:[0,48],ArrowDown:[0,-48]}[e.code];
  if(scroll)pan(...scroll);
  else if(e.code==='Escape')close();
  else if(e.key==='+'||e.key==='=')actionAt('plus');
  else if(e.key==='-')actionAt('minus');
  else if(e.code==='Space'&&e.target.closest('button'))return e.stopPropagation();
  else return;
  e.preventDefault();e.stopPropagation();
 };
 board.stationViewer={close,resize};view.actionAt=actionAt;
 img.draggable=false;glass.append(img);lane.append(view);
 if(keyboard)glass.focus({preventScroll:true});
 board.inert=true;board.setAttribute('aria-hidden','true');resize();
}
act.stationArt=(v,button)=>{
 if(game?.mode==='multi'&&game.state==='play'&&button.isConnected&&!modal.open)button.closest('.stationViewer')?.actionAt(v);
};
