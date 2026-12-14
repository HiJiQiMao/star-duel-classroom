// Optional only when editing the shader module. Normal builds use the checked-in bundle.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const {buildSync}=require('esbuild');
const lib=buildSync({entryPoints:[path.join(root,'src/storm.mjs')],nodePaths:(process.env.NODE_PATH||'').split(path.delimiter).filter(Boolean),minify:true,write:false,format:'iife',globalName:'stormModule',bundle:true,platform:'browser',target:'es2020',legalComments:'none'}).outputFiles[0].text;
fs.writeFileSync(path.join(root,'src/storm.min.js'),'// Three.js r180, MIT. See licenses/Three.txt\nfunction loadStorm(){\n'+lib+'\nreturn stormModule.createStorm;\n}\n');
