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
const collapsedLayouts=new WeakMap();
function toggleReading(board,open){
 // Restore the already fitted sizes on collapse. The label nodes change on
 // every new question and fitText invalidates the snapshot on viewport changes.
 const labels=board.querySelectorAll('.questionText,.ans>span,.mixChoice');
 if(open){
  // Chaos can shuffle the answer nodes while the enlarged question is open.
  collapsedLayouts.set(board,{first:labels[0],reading:board.classList.contains('reading'),sizes:new Map(Array.from(labels,el=>[el,el.style.fontSize]))});
  board.classList.add('reading');
  for(const el of labels)if(el.style.fontSize)el.style.fontSize='';
 }else{
  const saved=collapsedLayouts.get(board);
  collapsedLayouts.delete(board);
  if(!saved||saved.first!==labels[0])return fitText([board]);
  board.classList.toggle('reading',saved.reading);
  for(const el of labels)el.style.fontSize=saved.sizes.get(el)||'';
 }
}
function fitText(boards){
 const labels=[],lanes=[];
 const shared=game?.mode==='rush'&&game.hasCenter;
 for(const root of boards){
  collapsedLayouts.delete(root);
  if(root.classList.contains('readingOpen')){
   root.classList.add('reading');
   for(const el of root.querySelectorAll('.questionText,.ans>span,.mixChoice'))el.style.fontSize='';
   continue;
  }
  root.classList.remove('reading');
  lanes.push({root,tiles:root.querySelector('.sequenceInput')});
 }
 // Reset every lane before measuring. Switching one board to reading mode
 // must not trigger another layout for each of the remaining players.
 for(const lane of lanes){
  const tiles=lane.tiles;
  lane.read=tiles&&(tiles.querySelectorAll('.mixChoice').length>8||tiles.querySelector('.mixKeys').clientHeight<82);
 }
 for(const {root,read} of lanes){
  if(read){root.classList.add('reading');continue}
  const targets=(shared||root.classList.contains('passage')?'':'.questionText,')+'.ans>span,.mixChoice';
  for(const el of root.querySelectorAll(targets)){
   if(el.style.fontSize)el.style.fontSize='';
   labels.push(el);
  }
 }
 const reading=new Set(fitLabels(labels,13,2).map(el=>el.closest('.board')));
 for(const root of reading){
  root.classList.add('reading');
  for(const el of root.querySelectorAll('.questionText,.ans>span,.mixChoice'))el.style.fontSize='';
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
