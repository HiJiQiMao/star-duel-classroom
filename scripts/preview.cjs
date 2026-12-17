'use strict';
// Daily checks exercise the preview, leaving the last release and tracked HTML intact.
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const options={cwd:root,stdio:'inherit',env:{...process.env,STAR_DUEL_PREVIEW:'1'}};
execFileSync(process.execPath,['scripts/build.cjs','--preview',...(process.argv.includes('--split')?['--split']:[])],options);
execFileSync(process.execPath,['scripts/test.cjs'],options);
console.log('本地预览',path.join(root,'dist','index.html'));
