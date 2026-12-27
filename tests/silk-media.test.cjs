'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const runtime=read('src/silk-media.js');

test('The classroom art list has every checked-in WebP. Missing and truncated layers stop the build',()=>{
 const build=read('scripts/silk-assets.cjs'),module={};
 const visited=new Set();let failure='';
 const overlay={readFileSync(file){
  const name=path.basename(file);visited.add(name);
  if(failure==='absent'&&name==='band.webp')throw Error('Missing band.webp');
  const bytes=fs.readFileSync(file);
  return failure==='cut'&&name==='bg0.webp'?bytes.subarray(0,60):bytes;
 }};
 vm.runInNewContext(build,{module,require:id=>id==='node:fs'?overlay:require(id)});
 module.exports(root);
 const files=fs.readdirSync(path.join(root,'src/silk/art')).filter(x=>x.endsWith('.webp'));
 assert.deepEqual(visited,new Set([...files,'poster.webp']));
 failure='absent';assert.throws(()=>module.exports(root),/band\.webp/);
 failure='cut';assert.throws(()=>module.exports(root),/Invalid fitting-room image bg0\.webp/);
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
