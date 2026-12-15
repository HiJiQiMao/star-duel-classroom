'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const r=name=>fs.readFileSync(path.join(root,'src',name),'utf8');
const uri=(type,bytes)=>`data:${type};base64,`+Buffer.from(bytes).toString('base64');
const asset=(file,type)=>uri(type,fs.readFileSync(path.join(root,'src/art',file)));
const heroes=JSON.parse(r('nova.json'));
function portraitStyle({id,focus:[x,y,w]}){
 const pc=v=>Number(v.toFixed(3))+'%';
 // Locate each face in a common square mask regardless of the composition of the original art.
 const zoom=10000/w, horiz=Math.max(0,Math.min(100,(x-w/2)*100/(100-w)));
 const vert=Math.max(0,Math.min(100,(y-w*301/1012)*100/(100-w*301/506)));
 return `.${id}{--zoom:${pc(zoom)};--fx:${pc(horiz)};--fy:${pc(vert)};--cx:${x}%;--cy:${y}%}`;
}
const artwork=Object.fromEntries(['sky',...heroes.map(h=>h.id)].map(id=>[id,asset(id+'.webp','image/webp')]));
const css=['style','heroes','lobby','battle','responsive','modes','draft','variants','show','nova','party','polish','pairs','motion','spotlight','banks','goals','classroom','aura','theatre','cinema','ring','aurora','dialogs'].map(k=>r(k+'.css')).join('\n').replace('@TITLE@',asset('title.woff2','font/woff2'))+'\n'+heroes.map(portraitStyle).join('\n');
const version=require('../package.json').version;
const preview=process.argv.includes('--preview');
const sourceEdition=process.argv.includes('--source')||(!preview&&fs.existsSync(path.join(root,'..','启动星穹对决.exe')));
const folderId=sourceEdition?require('./classroom-folder.cjs')(root):'';
if(require('../desktop/package.json').version!==version)throw Error('Desktop and HTML versions must match');
// Substitute embedded resources before joining the modules. This scans each
// source once, without repeatedly searching through megabytes of base64.
const resources={
 VERSION:version.split('.').slice(0,2).join('.'),
 ARTWORK:JSON.stringify(artwork),
 MOMENTUM:uri('image/png',fs.readFileSync(path.join(root,'src/ring/momentum.png'))),
 CRIMSON:uri("image/png",fs.readFileSync(path.join(root,"src/ring/crimson.png"))),
 AZURE:uri("image/png",fs.readFileSync(path.join(root,"src/ring/azure.png"))),
 TERRACE:uri('image/png',fs.readFileSync(path.join(root,'src/ring/terrace.png'))),
 CALLS:JSON.stringify(Array.from({length:17},(_,i)=>fs.readFileSync(path.join(root,'src/ring/voices',String(i).padStart(3,'0')+'.mp3')).toString('base64'))),
 NOVA:JSON.stringify(heroes).replace(/</g,'\\u003c'),
 DECKS:r('decks.json'),QUESTIONS:r('questions.json'),AUDIO:r('clips.json'),
 IGNITE:fs.readFileSync(path.join(root,'src/ignite.mp3')).toString('base64'),
 SKYWARD:fs.readFileSync(path.join(root,'src/skyward.mp3')).toString('base64')
};
const modules=[
 'resources','visuals','app','portable','modes','draw','decks','heroes','voice','teams','fx',
 'workbook','library','banks','collections','pack','websave','goals','lobby','typography','battle','variants',
 'results','party','cover','scene','spells','pairs','soundtrack','motion','classroom','actors','storm.min','cinema','rally','awakening','ring','theatre','roster','boot'
];
const used=new Set();
// The launcher uses a loopback service. Normal HTML previews stay self-contained.
const folderCode=sourceEdition?[
 require('../desktop/classroom-format.cjs').toString(),
 r('source-files.js'),r('source.js')
].join('\n'):'';
const engine=folderCode+'\n'+modules.map(name=>r(name+'.js').replace(/@([A-Z]+)@/g,(_,id)=>{
 if(!Object.hasOwn(resources,id))throw Error('Unknown resource '+id+' in '+name);
 used.add(id);return resources[id];
})).join('\n');
for(const id of Object.keys(resources))if(!used.has(id))throw Error('Unused resource '+id);
const sheet=r('xlsx.full.min.js').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,x=>'\\x'+x.charCodeAt(0).toString(16).padStart(2,'0'));
const license=name=>fs.readFileSync(path.join(root,'licenses',name+'.txt'),'utf8').replace(/--/g,'—');
const connectPolicy=sourceEdition?"'self'":"'none'";
const head=`<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#101a39">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src ${connectPolicy}; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>星穹对决 · NOVA 课堂竞技场</title>
<link rel="icon" href="${uri('image/png',fs.readFileSync(path.join(root,'desktop','icon.png')))}">
<style>${css}</style>
<!-- Word pronunciations synthesized offline with Kokoro 82M, af_heart. Arcade announcer: original Kokoro 82M am_fenrir utterances and effects. NOVA illustrations supplied with the project. Classroom effects for Star Duel.
SheetJS Community Edition 0.20.3, (C) SheetJS. Nonprinting characters escaped for embedding.
${license('SheetJS')}
Three.js r180
${license('Three')}
Ma Shan Zheng subset
${license('MaShanZheng')}
-->
</head>`;
const dom=`<div id="landscape" aria-hidden="true"></div><div id="stars" aria-hidden="true"></div><main id="app"></main><canvas id="effects" aria-hidden="true"></canvas>
<dialog id="modal" aria-labelledby="modalTitle"></dialog><div id="toast" role="status" aria-live="polite"></div>
<noscript>请在桌面版中运行，或使用支持 JavaScript 的浏览器打开。</noscript>`;
const body=folderId?`<body data-classroom="${folderId}">`:'<body>';
const html=head+'\n'+body+'\n'+dom+'\n<script id="pack" type="application/json">null</script>\n<script id="sheet" type="text/plain">\n'+sheet+'\n</script>\n<script id="engine">\n(()=>{\n"use strict";\nconst shell='+JSON.stringify(dom)+';\n'+engine+'\n})();\n</script>\n</body>\n</html>';
new Function(engine);new Function(sheet);
if((html.match(/<\/script/ig)||[]).length!==3)throw Error('Unexpected script tag');
const output=preview?'dist/index.html':'index.html';
fs.mkdirSync(path.dirname(path.join(root,output)),{recursive:true});
fs.writeFileSync(path.join(root,output),html);
console.log('Built',output,Buffer.byteLength(html),'bytes');
