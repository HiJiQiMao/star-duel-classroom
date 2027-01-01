// Both teacher entry points read local workbook pictures the same way. Drawing
// anchors and in-cell images have separate indexes. Never pair by ZIP order or
// fetch an external relationship. One reader is used for all sheets of a file.
function workbookPictures(paths,progress,signal,addPhoto){
 const imported=new Map(),shared=new Map(),relations=new Map(),filenames=new Map([...paths.keys()].map(s=>[s.toLowerCase(),s]));
 const pathFor=s=>filenames.get(s.toLowerCase())||s;
 function xml(path){
  const bytes=paths.get(pathFor(path));if(!bytes)return null;
  return new DOMParser().parseFromString(typeof bytes==='string'?bytes:new TextDecoder().decode(bytes),'application/xml');
 }
 const tags=(n,name)=>n?Array.from(n.getElementsByTagNameNS('*',name)):[];
 const first=(n,name)=>n?.getElementsByTagNameNS('*',name)[0];
 const attr=(n,k='id')=>n?.getAttribute('r:'+k)||n?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships',k);
 function relation(path,id){
  if(!id)return '';
  const pre=path.slice(0,path.lastIndexOf('/')+1);
  if(!relations.has(path)){
   const rels=xml(pre+'_rels/'+path.slice(pre.length)+'.rels');
   relations.set(path,new Map(tags(rels,'Relationship').map(n=>[n.getAttribute('Id'),n])));
  }
  const rel=relations.get(path).get(id),target=rel?.getAttribute('Target');
  if(!target||rel.getAttribute('TargetMode')==='External')return '';
  try{
   const url=new URL(target,'https://workbook.invalid/'+pre);
   return url.origin==='https://workbook.invalid'?pathFor(decodeURIComponent(url.pathname.slice(1))):'';
  }catch{return ''}
 }
 const book='xl/workbook.xml',sheets=tags(xml(book),'sheet');
 let inCell;
 function richImages(){
  const metadata=xml('xl/metadata.xml');
  const types=tags(first(metadata,'metadataTypes'),'metadataType');
  const futures=tags(metadata,'futureMetadata').find(n=>n.getAttribute('name')==='XLRICHVALUE');
  const future=tags(futures,'bk'),values=tags(xml('xl/richData/rdrichvalue.xml'),'rv');
  const schema=tags(xml('xl/richData/rdrichvaluestructure.xml'),'s').map(node=>{
   if(node.getAttribute('t')!=='_localImage')return -1;
   return tags(node,'k').findIndex(k=>k.getAttribute('n')==='_rvRel:LocalImageIdentifier');
  });
  const list='xl/richData/richValueRel.xml',rels=tags(xml(list),'rel');
  // Metadata and type IDs start at one. The following indices start at zero
  // and may deliberately repeat when a teacher reuses a photo.
  return tags(first(metadata,'valueMetadata'),'bk').map(entry=>{
   const item=tags(entry,'rc').find(r=>types[Number(r.getAttribute('t'))-1]?.getAttribute('name')==='XLRICHVALUE');
   if(!item)return '';
   const index=first(future[item.getAttribute('v')],'rvb')?.getAttribute('i');
   const value=values[index],col=schema[value?.getAttribute('s')];
   if(!(col>=0))return '';
   const ref=tags(value,'v')[col]?.textContent.trim();
   return relation(list,attr(rels[ref]));
  });
 }
 return async function readSheet(index,rows){
  const pictureCol=prepPictureColumn(rows);if(pictureCol<0)return 0;
  const path=relation(book,attr(sheets[index]));if(!path)return 0;
  const selected=new Map(),offset=pictureCol-7;
  function assign(row,col,pic){
   const r=rows[row],chem=r&&r[offset]&&/^(?:化学方程式|化学方程式题)$/.test(clean(r[offset+6]));
   if(col!==pictureCol||!(r?.[offset+1]||chem)||!Number.isInteger(row)||row<0)return;
   if(row===0&&questionHeader(rows[row]))return;
   if(!pic||!/^xl\/media\//i.test(pic)||!imageName(pic.split('/').pop())||!paths.has(pic))
    throw Error(`第 ${row+1} 行图片无法读取。请在表格中插入 PNG、JPG 或 WebP 文件。`);
   if(selected.has(row)&&selected.get(row)!==pic)throw Error(`第 ${row+1} 行配图列有多张图片，请只保留一张。`);
   selected.set(row,pic);
  }
  const cells=paths.get(path+'#cells');
  if(cells){
   if(!inCell)inCell=richImages();
   for(const [row,col,vm] of cells){
    const pic=inCell[vm-1];
    if(pic)assign(row,col,pic); // leave non-image Excel errors visible for review
   }
  }
  for(const link of tags(xml(path),'drawing')){
   const drawing=relation(path,attr(link));if(!drawing)continue;
   const doc=xml(drawing);
   for(const frame of [...tags(doc,'oneCellAnchor'),...tags(doc,'twoCellAnchor')]){
    const pos=first(frame,'from'),blip=first(frame,'blip');if(!pos||!blip)continue;
    const row=Number(first(pos,'row')?.textContent),column=Number(first(pos,'col')?.textContent);
    assign(row,column,relation(drawing,attr(blip,'embed')));
   }
  }
  for(const [i,pic] of selected){
   if(signal.aborted)return;
   if(!imported.has(pic)){
    if(progress)progress.textContent='正在读取表格题图 '+(imported.size+1)+'…';
    const type='image/'+pic.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg');
    let original;
    try{original=await importPicture(new Blob([paths.get(pic)],{type}))}
    catch{throw Error(`第 ${i+1} 行图片损坏或过大，请重新插入一张不超过 16 MB 的图片。`)}
    if(signal.aborted)return;
    // Some writers repeat a binary part for every occurrence instead of
    // sharing the relationship. Keep just one name in the exported lesson.
    if(!shared.has(original))shared.set(original,addPhoto(pic.split('/').pop(),original));
    imported.set(pic,shared.get(original));
   }
   rows[i][pictureCol]=imported.get(pic);
  }
  return selected.size;
 };
}
