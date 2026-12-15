'use strict';
// Restrict discovery to this project's tests, even if release/ contains copies.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const tests=fs.readdirSync(path.join(root,'tests')).filter(f=>f.endsWith('.test.cjs')).map(f=>'tests/'+f);
if(!tests.length)throw Error('找不到项目测试。');
require('node:child_process').execFileSync(process.execPath,['--test',...tests],{cwd:root,stdio:'inherit'});
