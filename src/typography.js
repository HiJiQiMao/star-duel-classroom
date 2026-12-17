// Normal answers and matching tiles share a fitting pass. Keep exactly the same
// size steps and scroll thresholds. No layout reads between individual writes.
function fitLabels(elements,minimum,slack){
 const overflow=el=>el.scrollHeight>el.clientHeight+slack||el.scrollWidth>el.clientWidth+slack;
 let active=elements.filter(overflow);
 if(!active.length)return active;
 const sizes=new Map();
 for(const el of active)sizes.set(el,parseFloat(getComputedStyle(el).fontSize));
 for(let pass=0;pass<12&&active.length;pass++){
  let changed=false;
  for(const el of active){
   const size=sizes.get(el);
   if(size<=minimum)continue;
   const next=Math.max(minimum,Math.floor(size*.87));
   el.style.fontSize=next+'px';
   sizes.set(el,next);changed=true;
  }
  if(!changed)break;
  active=active.filter(overflow);
 }
 // A neighbour changing its wrapping can alter the remaining space.
 return elements.filter(overflow);
}
function fitText(boards){
 const labels=[];
 const shared=boards.length===2&&game?.mode==='rush'&&game.hasCenter;
 for(const root of boards){
  root.classList.remove('reading');
  const targets=shared?'.ans>span':'.questionText,.ans>span';
  for(const el of root.querySelectorAll(targets)){
   if(el.style.fontSize)el.style.fontSize='';
   labels.push(el);
  }
 }
 const reading=new Set(fitLabels(labels,13,2).map(el=>el.closest('.board')));
 for(const root of reading){
  root.classList.add('reading');
  for(const el of root.querySelectorAll('.questionText,.ans>span'))el.style.fontSize='';
 }
}
function fitPairText(boards){
 const tiles=boards.flatMap(root=>Array.from(root.querySelectorAll('.pairTile')));
 for(const tile of tiles){
  if(tile.style.fontSize)tile.style.fontSize='';
  tile.classList.remove('scrollText');
 }
 for(const tile of fitLabels(tiles,14,1))tile.classList.add('scrollText');
}
