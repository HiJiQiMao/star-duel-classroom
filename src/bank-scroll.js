// Interactive classroom displays can hide the system thumb, even when the list overflows.
function bankViewport(menu,items='bankItems'){
 const arrow=label=>`<button type="button" aria-controls="bankMenu" aria-label="${label}" title="${label}">${icon('down')}</button>`;
 return `<div class="bankViewport"><div class="bankList" id="bankMenu" tabindex="0" aria-label="题库列表"><div class="${items}">${menu}</div></div>
  <div class="bankRail" hidden>${arrow('题库向上翻页')}<div class="bankTrack" role="scrollbar" aria-controls="bankMenu" aria-label="滚动题库列表" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" tabindex="0"><i></i></div>${arrow('题库向下翻页')}</div></div>`;
}
function bindBankScroll(menu,remember=()=>{},initialTop=0){
 const rail=menu.nextElementSibling,track=rail.querySelector('.bankTrack'),thumb=track.firstElementChild;
 const [up,down]=rail.querySelectorAll('button');
 let max=0,travel=0,page=0,drag=null;
 function sync(){
  if(!max)return;
  const top=Math.max(0,Math.min(max,menu.scrollTop));
  remember(top);
  thumb.style.transform=`translateY(${travel*top/max}px)`;
  track.setAttribute('aria-valuenow',String(Math.round(100*top/max)));
  up.disabled=top<=0;down.disabled=top>=max-1;
 }
 function refresh(){
  const height=menu.clientHeight;
  rail.hidden=!height||menu.scrollHeight<=height+1;
  menu.classList.toggle('withRail',!rail.hidden);
  if(rail.hidden){max=0;return}
  // The rail can wrap long bank names. Restore only once the final width is known.
  if(initialTop){menu.scrollTop=initialTop;initialTop=0}
  max=menu.scrollHeight-height;
  const trackHeight=track.clientHeight,size=Math.min(trackHeight,Math.max(36,trackHeight*height/menu.scrollHeight));
  travel=trackHeight-size;
  page=Math.max(height*.7,height-64);
  thumb.style.height=size+'px';
  sync();
 }
 up.onclick=()=>{menu.scrollTop-=page};
 down.onclick=()=>{menu.scrollTop+=page};
 rail.onwheel=e=>{e.preventDefault();menu.scrollTop+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?page:1)};
 track.onkeydown=e=>{
  const pos=menu.scrollTop,steps={Home:0,End:max,PageUp:pos-page,PageDown:pos+page,ArrowUp:pos-56,ArrowDown:pos+56};
  if(Object.hasOwn(steps,e.key)){e.preventDefault();menu.scrollTop=steps[e.key]}
 };
 track.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||!travel)return;
  const rect=thumb.getBoundingClientRect();
  if(e.target!==thumb)menu.scrollTop+=(e.clientY-rect.top-rect.height/2)*max/travel;
  drag={id:e.pointerId,y:e.clientY,top:menu.scrollTop};
  track.setPointerCapture(e.pointerId);
 };
 track.onpointermove=e=>{if(drag?.id===e.pointerId&&travel)menu.scrollTop=drag.top+(e.clientY-drag.y)*max/travel};
 track.onlostpointercapture=()=>{drag=null};
 menu.onscroll=sync;
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(refresh):null;
 observer?.observe(menu);observer?.observe(menu.firstElementChild);
 refresh();
 return {refresh,dispose:()=>observer?.disconnect()};
}
