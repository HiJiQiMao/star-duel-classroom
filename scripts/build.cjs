'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
// Normalize before JSON encoding so Windows and Linux embed identical HTML and CSS.
const readText=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const r=name=>readText(path.join(root,'src',name));
const uri=(type,bytes)=>`data:${type};base64,`+Buffer.from(bytes).toString('base64');
const asset=(file,type)=>uri(type,fs.readFileSync(path.join(root,'src/art',file)));
const heroes=JSON.parse(r('nova.json'));
// Keep subject labels alongside their source rows. Only the standard eight
// question columns enter the bank, so it can be edited or exported directly.
const examples=JSON.parse(r('quiz-examples.json'));
const exampleBank={id:'quiz-samples',name:'多学科题型示例',tag:'综合',
 subjects:examples.map(row=>row[0]),list:examples.map(row=>row.slice(1)),
 images:{'借阅记录.png':asset('quiz-books.png','image/png'),'气温记录.png':asset('quiz-weather.png','image/png')}};
function portraitStyle({id,focus:[x,y,w]}){
 const pc=v=>Number(v.toFixed(3))+'%';
 // Locate each face in a common square mask regardless of the composition of the original art.
 const zoom=10000/w, horiz=Math.max(0,Math.min(100,(x-w/2)*100/(100-w)));
 const vert=Math.max(0,Math.min(100,(y-w*301/1012)*100/(100-w*301/506)));
 return `.${id}{--zoom:${pc(zoom)};--fx:${pc(horiz)};--fy:${pc(vert)};--cx:${x}%;--cy:${y}%;--eye:${Number((y*506/301).toFixed(3))}cqw}`;
}
// Chromium 108 (Windows 7) needs prefixed masks and gradient text. Keep each
// fallback in its own rule so later overrides, including mask:none, still win.
function stylesheet(name){
 const composite={intersect:'source-in',exclude:'xor'};
 return r(name+'.css').replace(/\{[^{}]*\}/g,block=>block.replace(
  /([{;]\s*)(mask(?:-image|-composite)?|background-clip):([^;}]+)/g,
  (declaration,lead,property,value)=>{
   if(block.includes('-webkit-'+property+':'))return declaration;
   const fallback=property==='mask-composite'?composite[value.trim()]:value;
   return fallback?`${lead}-webkit-${property}:${fallback};${property}:${value}`:declaration;
  }));
}
// A color-mix() containing var() only fails at computed-value time on 108,
// so a preceding border or shadow declaration would also be discarded.
const legacyColors=`@supports not (color:color-mix(in srgb,red,transparent)){
 .teamBox{border:2px solid var(--trim)}
 .draft .legend .skillChip,.seatLegend>button{border-color:var(--kit,var(--accent))}
 .atlas{background:radial-gradient(ellipse at 0 50%,#7e8de840,transparent 65%)}
 .puppet.novaCard{box-shadow:0 8px 23px #070f2ea3,0 0 0 1px #522f29,0 0 24px #e6bb7099}
 .avatar .novaCard{box-shadow:0 4px 12px #070f2ea3,0 0 14px #e6bb7099}
 .introPortrait{box-shadow:0 0 42px #ffe9a84a,0 8px 10px #060b1f66}
 @media(min-aspect-ratio:4/5){.wingCaption span{border-block:1px solid #fff4d07a}}
}`;
const artwork=Object.fromEntries(['sky',...heroes.map(h=>h.id)].map(id=>[id,asset(id+'.webp','image/webp')]));
const css=['style','heroes','lobby','battle','responsive','modes','draft','variants','show','nova','party','polish','pairs','motion','spotlight','bank-scroll','banks','goals','classroom','aura','theatre','cinema','ring','aurora','dialogs','arena-ui','trial','highlights','startup','rich','chemistry','boss-lobby','boss','bomb','expedition','roster-stage','leaderboard','reward','relay','fun','chronicle','starlight','voyage','fleet','voyage-results','whiteboard','silk-gate'].map(stylesheet).concat(legacyColors).join('\n').replace('@TITLE@',asset('title.woff2','font/woff2'))+'\n'+heroes.map(portraitStyle).join('\n');
const version=require('../package.json').version;
const gameTitle=`星穹对决 ${version} · 星装觉醒`;
const preview=process.argv.includes('--preview');
const site=process.argv.includes('--site');
if(site&&(preview||process.argv.includes('--source')))throw Error('Build the hosted site separately');
const sourceEdition=process.argv.includes('--source')||(!site&&!preview&&fs.existsSync(path.join(root,'..','启动星穹对决.exe')));
const folderId=sourceEdition?require('./classroom-folder.cjs')(root):'';
if(require('../desktop/package.json').version!==version)throw Error('Desktop and HTML versions must match');
// Substitute embedded resources before joining the modules. This scans each
// source once, without repeatedly searching through megabytes of base64.
// Full-size lossless runtime copies. tools/prepare-ring-art.py --check
// compares every RGBA pixel against the retained PNG masters.
const ringImage=id=>uri('image/webp',fs.readFileSync(path.join(root,'src/ring',id+'.webp')));
const rigs=JSON.parse(r('rigs/atlas.json'));
const realSheetKeys=['idle','twin','iron','roots','pulse','jade','harbor','aureate','river','petal','fire','breeze','gate','dusk'];
const realSheets=Object.fromEntries(realSheetKeys.map((k,i)=>[i<2?k:String(i-2),uri('image/webp',fs.readFileSync(path.join(root,'src/rigs-real/sheets',k+'.webp')))]));
// Keep the original bytes offline without making V8 compile artwork as code.
// The inert template is also copied into saved lessons by courseHTML().
// Make the real cover usable before the parser reaches the large battle atlases.
const lobbyMedia=[],battleMedia=[],publisher=site?require('./site-media.cjs')(root):null;
function mediaRef(id,data,hosted){
 if(!/^[a-z0-9-]+$/i.test(id)||!/^(?:data:image\/(?:png|webp);base64,)?[A-Za-z0-9+/]+=*$/.test(data))throw Error('Invalid media '+id);
 const bank=/^(portrait-|music-|calls-|mandarin-)/.test(id)?lobbyMedia:battleMedia;
 if(publisher)data=hosted||publisher.publish(id,data);
 bank.push('<i id="art-'+id+'">'+data+'</i>');
 return id;
}
function mediaSet(prefix,items){
 const sounds=publisher&&['words','mandarin','calls'].includes(prefix)?publisher.audio(prefix,Object.values(items)):null;
 const ids=Object.entries(items).map(([k,data],i)=>[k,mediaRef(prefix+'-'+i,data,sounds?.[i])]);
 return 'mediaEntries('+JSON.stringify(Array.isArray(items)?ids.map(pair=>pair[1]):Object.fromEntries(ids))+')';
}
// The game and downloadable lessons share the same renderer. Only the hosted
// site and two-page workbench can resolve separate images at runtime.
const silk=require('./silk-assets.cjs')(root);
const silkModules=['flight','catalog','school','garment','fabric','ornaments','render','art','closet','rules','archive','room','records','setup','stage','play','finish','photo'];
const silkSource=silkModules.map(name=>r('silk/'+name+'.js')).join('\n');
const resources={
 SILKPOSTER:mediaRef('portrait-silk-gate',uri('image/webp',silk.poster)),
 SILKMODELS:JSON.stringify(JSON.parse(r('silk/models.json'))).replace(/</g,'\\u003c'),
 SILKCSS:JSON.stringify(['room','setup','play','finish','records','stage','boutique'].map(s=>stylesheet('silk/'+s)).join('\n')),
 SILKSOURCE:silkSource,
 ATLAS:JSON.stringify(rigs),SKILLS:JSON.stringify(JSON.parse(r('skills.json'))).replace(/</g,'\\u003c'),
 FIGHTERS:mediaSet('fighter',Object.fromEntries(Object.keys(rigs).map(id=>[id,uri('image/webp',fs.readFileSync(path.join(root,'src/rigs',id+'.webp')))]))),
 REALSHEETS:mediaSet('real',realSheets),
 VERSION:version,
 ARTWORK:mediaSet('portrait',artwork),
 WORLDS:mediaSet('world',[0,1,2].map(i=>asset('world'+i+'.webp','image/webp'))),
 MOMENTUM:mediaRef('momentum',ringImage('momentum')),
 CRIMSON:mediaRef('crimson',ringImage('crimson')),DUEL:mediaRef('duel',ringImage('duel')),
 AZURE:mediaRef('azure',ringImage('azure')),
 TERRACE:mediaRef('terrace',ringImage('terrace')),
 CALLS:mediaSet('calls',[
  ...Array.from({length:17},(_,i)=>fs.readFileSync(path.join(root,'src/ring/voices',String(i).padStart(3,'0')+'.mp3')).toString('base64')),
  ...['three','two','one','go','perfect','bravo','ready'].map(id=>fs.readFileSync(path.join(root,'src/silk/audio',id+'.mp3')).toString('base64'))
 ]),
 WALTZ:mediaRef('music-waltz',fs.readFileSync(path.join(root,'src/silk/audio/waltz.mp3')).toString('base64')),
 SILKROUND:mediaRef('music-round',fs.readFileSync(path.join(root,'src/silk/audio/round.mp3')).toString('base64')),
 NOVA:JSON.stringify(heroes).replace(/</g,'\\u003c'),
 PREPHTML:JSON.stringify(r('prep.html')),PREPCSS:JSON.stringify(stylesheet('prep')+'\n'+stylesheet('bank-scroll')+'\n'+stylesheet('chemistry')),
 EXAMPLEBANK:JSON.stringify(exampleBank).replace(/</g,'\\u003c'),
 DECKS:r('decks.json'),QUESTIONS:r('questions.json'),AUDIO:mediaSet('words',JSON.parse(r('clips.json'))),MANDARIN:mediaSet('mandarin',JSON.parse(r('ring/voices/mandarin.json'))),
 IGNITE:mediaRef('music-ignite',fs.readFileSync(path.join(root,'src/ignite.mp3')).toString('base64')),
 SKYWARD:mediaRef('music-skyward',fs.readFileSync(path.join(root,'src/skyward.mp3')).toString('base64'))
};
const modules=[
 'bridge-adapter','resources','visuals','app','picture-store','reward-settings','portable','mode-info','modes','draw','decks','heroes','lesson-setup','voice','teams','fx',
 'download','illustrated-workbook','workbook','workbook-art','chem-formula','chemistry','chem-input','rich','rich-editor','bank-scroll','library','banks','collections','pack','websave','goals','lobby','typography','battle','variants',
 'report','history','leaderboard','reward','relay','fun','results','whiteboard','batches','rotation','party','boss-lobby','boss','flower-art','flower-audio','bomb','expedition','chronicle','voyage-rules','voyage-art','voyage-setup','voyage-duo','voyage-flags','voyage-results','voyage','cover','scene','spells','pairs','soundtrack','motion','classroom','lecture','actors','storm.min','storm-worker','cinema','rally','hero-motion','arcade','wardrobe','awakening','firefox','cinder','prism','choreography','ensemble','rigs-real/workshop-rig','rigs-real/techniques','real-cast','skill-effects','duelist','ring','theatre','trial','highlights','class-play','roster','prep','silk-gate','boot'
];
const used=new Set();
// The launcher uses a loopback service. Normal HTML previews stay self-contained.
const folderCode=sourceEdition?[
 require('../desktop/classroom-format.cjs').toString(),
 r('source-files.js'),r('source.js')
].join('\n'):'';
const {checkedFixedGroups,checkedRewards}=require('../desktop/classroom-format.cjs')();
const rosterFormat=[checkedFixedGroups,checkedRewards].join('\n').replace(/\r\n/g,'\n');
const renderModule=name=>(name==='portable'?rosterFormat+'\n':'')+r(name+'.js').replace(/@([A-Z]+)@/g,(_,id)=>{
 if(!Object.hasOwn(resources,id))throw Error('Unknown resource '+id+' in '+name);
 used.add(id);return resources[id];
});
const engine=folderCode+'\n'+modules.map(renderModule).join('\n');
for(const id of Object.keys(resources))if(!used.has(id))throw Error('Unused resource '+id);
const sheet=r('xlsx.full.min.js').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,x=>'\\x'+x.charCodeAt(0).toString(16).padStart(2,'0'));
const license=name=>readText(path.join(root,'licenses',name+'.txt')).replace(/--/g,'—');
const connectPolicy=sourceEdition||site?"'self'":"'none'";
const head=`<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#101a39">
<meta name="description" content="${gameTitle}。答题有力量，换装有星光。共用一份题库和班级名单，体验英雄对战、双人同行、分组夺旗和星穹衣橱。支持离线同屏答题。">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; font-src data:; connect-src ${connectPolicy}; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>${gameTitle}</title>
<link rel="icon" href="${uri('image/png',fs.readFileSync(path.join(root,'desktop','icon.png')))}">
<style>${css}</style>
<style id="portraitStyles"></style>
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
// No game handlers, roster reads or artwork initialization before authentication.
function pageHTML(pageHead,tag,source,teacher=false,includeSheet=true){
 const external=!teacher&&(site||!includeSheet);
 if(external)pageHead=pageHead.replace('img-src data:',"img-src 'self' data:");
 const clothes=teacher?'':external?silk.external(site?'site':'desktop'):silk.inline();
 const guard=teacher?"if(!window.starDuelPages){document.getElementById('app').textContent='请双击「启动星穹对决」，再点「教师工作台」。';return;}\n":'';
 const program='(()=>{\n"use strict";\nconst shell='+JSON.stringify(dom)+';\n'+guard+r('silk-media.js')+'\n'+r('startup-lock.js')+'\n'+r('startup-screen.js')+
  '\nstartWithPassword(function runGame(startupGate){\n'+source+'\n});\n})();';
 const early=teacher?'':'<template id="lobbyMedia">'+lobbyMedia.join('')+'</template>\n';
 const media=teacher?'':'<template id="battleMedia">'+battleMedia.join('')+clothes+'</template>\n';
 const html=pageHead+'\n'+tag+'\n'+dom+'\n<script id="pack" type="application/json">null</script>\n'+early+
  '<script id="engine">\n'+program+'\n</script>\n'+media+
  (includeSheet?'<script id="sheet" type="text/plain">\n'+sheet+'\n</script>\n':'')+'</body>\n</html>';
 new Function(program);
 if((html.match(/<\/script/ig)||[]).length!==(includeSheet?3:2))throw Error('Unexpected script tag');
 return html;
}
new Function(sheet);
const html=pageHTML(head,body,engine);
const output=site?'dist/site/index.html':preview?'dist/index.html':'index.html';
fs.mkdirSync(path.dirname(path.join(root,output)),{recursive:true});
fs.writeFileSync(path.join(root,output),html);
publisher?.finish();
console.log('Built',output,Buffer.byteLength(html),'bytes');

if(process.argv.includes('--split')){
 if(!preview||sourceEdition)throw Error('Use --preview --split for the two-page desktop trial');
 const out=path.join(root,'dist','desktop');
 fs.mkdirSync(out,{recursive:true});
 const management=new Set(['workbook','workbook-art','rich-editor','library','banks','collections','pack','websave','history','roster','prep']);
 const game=modules.filter(id=>!management.has(id)&&id!=='boot').concat('desktop-switch','desktop-game','boot');
 const teacher=['visuals','app','picture-store','reward-settings','portable','mode-info','draw','decks','heroes','lesson-setup','download','illustrated-workbook',
  'workbook','workbook-art','chem-formula','chemistry','chem-input','rich','rich-editor','bank-scroll','library','banks','collections','pack','websave','class-play','roster',
  'report','lecture','history','leaderboard','prep','desktop-switch','workbench'];
 resources.TEACHERART=JSON.stringify(artwork.nova05);
 // Review cards, practice buttons and classroom grids share the game's
 // dialog styles. No battle code or character sprite sheets are needed.
 const teacherCSS=['style','lobby','battle','responsive','variants','party','bank-scroll','banks','classroom','aurora','dialogs','startup','rich','leaderboard','chemistry'].map(stylesheet).join('\n')
  .replace('@TITLE@',asset('title.woff2','font/woff2'))+
  '\nbody[data-view=prep] #stars,body[data-view=prep] #landscape{display:none}body[data-view=prep]{background:#0c1630}';
 const teacherHead=head.replace(css,()=>teacherCSS).replace('</title>',' · 教师工作台</title>');
 const both=html=>html.replace('</style>',()=>stylesheet('desktop-switch')+'</style>');
 const gameHTML=pageHTML(both(head),body,game.map(renderModule).join('\n'),false,false);
 const workbench=pageHTML(both(teacherHead),'<body data-teacher>',teacher.map(renderModule).join('\n'),true);
 const editorOnly=['function mountPreparation','function sheetAPI','function loadCourse','function rosterPreview',
  'function wireRich','function packDialog','function chooseRemovals','id="sheet" type="text/plain"'];
 if(!['.classGrid{display:grid','.reviewList{display:grid','.practiceGrid{display:grid'].every(s=>teacherCSS.includes(s)))throw Error('Missing workbench dialog styles');
 if(editorOnly.some(code=>gameHTML.includes(code)||!workbench.includes(code))||workbench.includes('function startBattle')||
    workbench.includes(artwork.nova00)||workbench.includes('id="battleMedia"'))throw Error('Page modules mixed');
 fs.writeFileSync(path.join(out,'index.html'),gameHTML);
 fs.writeFileSync(path.join(out,'workbench.html'),workbench);
 // Only read on a teacher's explicit export, never on a page transition.
 fs.writeFileSync(path.join(out,'course.html.gz'),require('node:zlib').gzipSync(html,{level:1}));
 console.log('Desktop game / workbench',Buffer.byteLength(gameHTML),Buffer.byteLength(workbench));
}
