'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const root=path.join(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const runtime=read('src/silk-media.js');

test('The full portraits, the role sheet and the nine preview thumbnails keep separate pixel budgets',()=>{
 const dir=path.join(root,'src/silk/art'),files=fs.readdirSync(dir).filter(f=>f.endsWith('.webp'));
 const size=name=>{
  const data=fs.readFileSync(path.join(dir,name));
  assert.equal(data.toString('ascii',12,16),'VP8X',name);
  return [data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1];
 };
 const portraits=files.filter(f=>/^p\d+\.webp$/.test(f));assert.equal(portraits.length,104);
 for(const name of portraits){
  const [w,h]=size(name);assert.equal(w*3,h*2,name);
  assert.ok(w>=(/^p20\d\d\./.test(name)?864:840),name+' has been downscaled');
 }
 for(const id of [0,34,35,36,37,38,39,40,41])assert.deepEqual(size('thumb'+id+'.webp'),[240,360]);
 assert.deepEqual(size('faces.webp'),[1920,1152]);
 const page=path.join(root,process.env.STAR_DUEL_PREVIEW==='1'?'dist/index.html':'index.html');
 assert.ok(fs.statSync(page).size<100*1024*1024,'The clean offline game must fit the repository file limit');
});

test('The classroom art list has every checked-in WebP. Missing and truncated layers stop the build',()=>{
 const build=read('scripts/silk-assets.cjs'),module={};
 const visited=new Set();let failure='';
 const overlay={readFileSync(file,encoding){
  const name=path.basename(file);visited.add(name);
  if(failure==='absent'&&name==='band.webp')throw Error('Missing band.webp');
  if(failure==='swap'&&name==='flightP0.webp')return fs.readFileSync(path.join(path.dirname(file),'flightP1.webp'));
  const bytes=fs.readFileSync(file,encoding);
  return failure==='cut'&&name==='bg0.webp'?bytes.subarray(0,60):bytes;
 }};
 vm.runInNewContext(build,{module,require:id=>id==='node:fs'?overlay:require(id)});
 module.exports(root);
 const files=fs.readdirSync(path.join(root,'src/silk/art')).filter(x=>x.endsWith('.webp'));
 assert.deepEqual(visited,new Set([...files,'poster.webp','manifest.json']));
 failure='absent';assert.throws(()=>module.exports(root),/band\.webp/);
 failure='cut';assert.throws(()=>module.exports(root),/Invalid fitting-room image bg0\.webp/);
 failure='swap';assert.throws(()=>module.exports(root),/Mismatched flight artwork flightP0\.webp/);
});

test('The twelve public alpha WebPs match the verified source manifest and classroom keys',()=>{
 const manifest=JSON.parse(read('artwork/silk-flight/manifest.json'));
 const {airFiles,airCollection}=vm.runInNewContext(read('src/silk/flight.js')+'\n;({airFiles,airCollection})');
 const fingerprint=bytes=>createHash('sha256').update(bytes).digest('hex');
 // Original PNGs stay in the authoring project. Pin the complete source and export manifest.
 assert.equal(fingerprint(JSON.stringify(manifest)),'9bbdaf3f420be3056bae830f0cd2d414e9e71e12998efca302235597d561aac5');
 assert.equal(airFiles.size,12);
 assert.equal(new Set(Object.values(manifest).map(r=>r.png)).size,12);
 assert.equal(new Set(Object.values(manifest).map(r=>r.webp)).size,12);
 for(const [key,id] of airFiles){
  const [,part,number]=key.split('-'),wing=part==='wings',row=manifest[id];
  assert.equal(row.source,airCollection[part][number][0]+'.png');
  assert.match(row.png,/^[a-f0-9]{64}$/);
  const file=fs.readFileSync(path.join(root,'src/silk/art',id+'.webp'));
  assert.equal(fingerprint(file),row.webp);
  assert.equal(file.toString('ascii',8,16),'WEBPVP8X');assert.ok(file[20]&16);
  const w=file.readUIntLE(24,3)+1,h=file.readUIntLE(27,3)+1;
  assert.deepEqual([w,h],wing?[1416,1000]:[480,460]);
  const [originalWidth,originalHeight]=wing?[1416,1000]:[960,920];
  assert.equal(w*originalHeight,h*originalWidth);
 }
});

test('A truncated or duplicated online directory cannot produce a partial offline course',()=>{
 const manifest=vm.runInNewContext(runtime+'\nsilkManifest');
 const file='silk-bg0-7843e05918901ae0.webp',other='silk-p30-7843e05918901ae0.webp';
 const node={dataset:{count:'2',files:file+' '+other}};
 const files=manifest(node);assert.equal(files.get('p30'),other);
 node.dataset.count='3';assert.throws(()=>manifest(node),/目录不完整/);
 node.dataset.count='2';node.dataset.files=file;assert.throws(()=>manifest(node),/目录不完整/);
 node.dataset.files=file+' '+file;assert.throws(()=>manifest(node),/目录错误/);
 node.dataset.files='';assert.throws(()=>manifest(node),/目录缺失/);
 assert.equal(manifest({dataset:{}}),null);
});

test('A damaged image on an HTTP classroom LAN bypasses the corrupt cache on retry',async()=>{
 const seen=[],bytes=fs.readFileSync(path.join(root,'src/silk/art/band.webp'));
 const fetch=async(_,opts)=>{seen.push(opts.cache);return {ok:true,blob:async()=>new Blob([seen.length===1?bytes.subarray(0,40):bytes])}};
 const offlineImage=vm.runInNewContext(runtime+'\nmediaBase64=()=>"decoded";offlineImage',{
  window:{},setTimeout,clearTimeout,AbortController,fetch,createImageBitmap:async()=>({close(){}})
 });
 await assert.rejects(offlineImage('a.webp'),/图片损坏/);
 assert.equal(await offlineImage('a.webp'),'decoded');assert.equal(await offlineImage('a.webp'),'decoded');
 assert.deepEqual(seen,['default','reload','default']);
});

test('A missing entry can be painted again without an application restart',async()=>{
 let src='';
 const node={dataset:{},content:{getElementById:()=>src?{textContent:src}:null}};
 class MockImage{set src(url){this.url=url;queueMicrotask(()=>this.onload())}}
 const pic=vm.runInNewContext(read('src/silk/art.js')+'\npic',{
  window:{addEventListener(){}},Image:MockImage,silkManifest:()=>null,silkMediaNode:()=>node
 });
 await assert.rejects(pic('band'),/缺少试衣间素材/);
 src='loaded';assert.equal((await pic('band')).url,'data:image/webp;base64,loaded');
});
