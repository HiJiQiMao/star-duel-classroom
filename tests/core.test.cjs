'use strict';
// Test the actual bundled engine without a remote service or a browser dependency.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const XLSX=require(path.join(root,'src/xlsx.full.min.js'));
const sourcePreview=process.env.STAR_DUEL_PREVIEW==='1';
const html=fs.readFileSync(path.join(root,sourcePreview?'dist/index.html':'index.html'),'utf8');
const sourceBuild=/<body data-classroom="[a-f0-9-]+">/.test(html);
if(sourcePreview)assert.equal(sourceBuild,false,'Daily preview should open directly without the launcher');
const source=html.split('<script id="engine">')[1].split('</script>')[0];
const idle=()=>{};
const mock={textContent:'null',getContext:()=>({}),addEventListener:idle};
const context={window:{addEventListener:idle},document:{querySelector:()=>mock,addEventListener:idle},localStorage:{getItem:()=>null},XLSX,TextDecoder};
const mediaNodes=new Map(Array.from(html.matchAll(/<i id="(art-[a-z0-9-]+)">([^<]+)<\/i>/g),m=>[m[1],{textContent:m[2]}]));
context.document.getElementById=id=>id==='battleMedia'?{content:{getElementById:key=>mediaNodes.get(key)}}:null;
// Exercise the game module separately from the asynchronous password gate.
const api=vm.runInNewContext('(()=>{"use strict";'+source.slice(source.indexOf('function runGame(startupGate){')+'function runGame(startupGate){'.length,source.indexOf('const instant=new Set('))+`
 return {chemistry,optionKey,questionKinds,canTradeTasks,tradeTasks,selectRosterGroups,installRoster,moveCells,resultPrizes,
  skipForTest(p){
   const view=scoreView;
   try{scoreView=()=>{};appendSkip(p)}finally{scoreView=view}
  },courseBanks,lifeLimit,lifeStrike,lifeLeft,lifeEnabled,duelPreferences,sequenceMarkup,bindBankScroll,preparationSheets,pictureFile,checkLessonPictures,questionHeader,prepPictureColumn,soloCompoundAnswer,prepareStandings,afterAnswer,undoAnswer,prepImportKind,checkPictureNames,protectedLesson,pausedFinish,bossCallButtons,misses,courseRules,pickInput,chosenText,bossMax,bossStrike,bossNumberClass,bossClass,bossRoster,bossDraw,bossDeal,bossBeats,bossCandidates,bossCommit,bossObjective,arcade,heroMotion,S,prepareDigits,attachImages,mixedExamples,mixedColumns,typeset,isRight,pageLinks,subjectIcon,introLength,beatLength,detectRoster,rosterPreview,rally,defaultRules,ringStage,viewCombat,actors,sampleNames,matchingRows,reportRows,workbookFile,fitLabels,classroomJSON,recordAnswer,reportIndex,teachingList,starSigns,indexOfDeck,planFor,starts,parseGoal,questionProgress,validGoal,applyDeckChange,availableDecks,changeQuestion,withoutQuestions,scene,SOLO_BOSS,musicLevel,units,drawQuestions,questionCount,drawPairs,waveSize,pairPool,pairIssue,seatCount,clips,clipIndex,norm,prepareRows,parseText,asText,readLocalFile,columns,examples,csvItem,getScores,esc,fmtTime,clockValue,partySetup,starters,kits,rankings,realmHeroes,spellOf,partyCount,canRace,modes,objective,outcome,boardLine,pullLimit,drawNames,nextPair,rollStatus,attempts,defaultRoll,scoreFor,canAnswer,resultTitle,resultDetail};})();`,context);
const json=value=>JSON.parse(JSON.stringify(value));
const {units,drawQuestions,questionCount,norm,prepareRows,parseText,asText,clips,clipIndex,kits}=api;
test('Preparation reads reading-comprehension sheets, excludes instructions and respects the question header',()=>{
 const rows=[['题目','正确答案','干扰项1'],['apple','苹果','梨子'],['name','姓名','国家']];
 for(const label of ['说明文阅读','学习指南阅读','说明','题库'])assert.equal(api.prepImportKind([[],...rows],label),'q');
 assert.equal(api.prepImportKind(rows.slice(1),'英语'),'q');
 assert.equal(api.prepImportKind([['题型','填写方法']],'填写说明'),'');
 assert.equal(api.prepImportKind([['待修改表行号','原表行号']],'检查说明'),'');
 assert.equal(api.prepImportKind([['学号','姓名'],['01','示例同学']]),'c');
 assert.equal(api.prepImportKind([[],['']]),'');
});
test('A missing answer stays a single rejected field, including quoted punctuation or a bad first row',()=>{
 const prompt='如果今天下雨，应该带什么？';
 for(const [text,line,question] of [
  ['题目,正确答案\n'+prompt+'\n问题二,甲\n问题三,乙',2,prompt],
  ['题目\t正确答案\n'+prompt+'\n问题二\t甲\n问题三\t乙',2,prompt],
  ['题目,正确答案\n"甲,乙"\n问题二,甲\n问题三,乙',2,'甲,乙'],
  [prompt+'\n问题二,甲\n问题三,乙',1,prompt]
 ]){
  const review={issues:[]},result=prepareRows(parseText(text),true,true,review);
  assert.deepEqual(json(result.list.map(r=>r[0])),['问题二','问题三']);
  assert.equal(review.issues.length,1);assert.equal(review.issues[0].line,line);
  assert.deepEqual(json(review.issues[0].row),[question]);
 }
 assert.equal(prepareRows(parseText('一，甲\n二，乙')).list.length,2);
});
test('Batch picture matching checks normalized names before modifying any bank',()=>{
 const file=name=>({name}),embedded=new Map([['题图.png','image']]);
 assert.throws(()=>api.checkPictureNames([file('Map.PNG'),file('map.png')],embedded),/重名/);
 assert.throws(()=>api.checkPictureNames([file('题图.PNG')],embedded),/重名/);
 assert.doesNotThrow(()=>api.checkPictureNames([file('map.png'),file('map2.png')],embedded));
 assert.equal(embedded.size,1);
});
test('Password copies use independent class and team choices and omit old data by default',()=>{
 const {S}=api,old={teams:S.teams,classes:S.classes};
 try{
  S.teams=old.teams.map((t,i)=>({...t,name:'专属队'+i,members:[{name:'阵容同学'+i,face:0}]}));
  S.classes=[{id:'class1',label:'示例班',people:['班级同学'],progress:{used:['班级同学']}}];
  const plain=api.protectedLesson(false);
  assert.doesNotMatch(plain,/专属队|阵容同学|班级同学|示例班/);
  const roster=api.protectedLesson(true);
  assert.match(roster,/班级同学/);assert.doesNotMatch(roster,/专属队|阵容同学|progress/);
  const teams=api.protectedLesson(false,true);
  assert.match(teams,/阵容同学/);assert.doesNotMatch(teams,/班级同学/);
  assert.deepEqual(JSON.parse(plain).library.decks,json(S.decks));
 }finally{Object.assign(S,old)}
});
test('Material questions survive editor, text, drawing and portable storage at the same limits',()=>{
 const a='甲'.repeat(500),b='乙'.repeat(500),c='丙'.repeat(500),d='丁'.repeat(500);
 const rows=[['题'.repeat(2000),a,b,c,d,'析'.repeat(3000)],['顺序',[a,b,c,d].join('、'),'','','','','排序题','']];
 const {list}=prepareRows(rows);
 assert.deepEqual(json(prepareRows(parseText(asText(list))).list),rows);
 const bank={id:'long',name:'长材料',list};
 assert.deepEqual(json(api.changeQuestion(bank,0,rows[0]).list),rows);
 assert.equal(drawQuestions(bank,1).flat().find(q=>q.kind==='排序题').options.length,4);
 const verify=()=>require('../desktop/classroom-format.cjs')().banksOnly({decks:[bank],current:'long',unitChanges:{}});
 assert.deepEqual(json(verify().decks[0].list),rows);
 for(const [i,j] of [[0,0],[0,1],[0,3],[0,5],[1,1]]){
  const old=list[i][j];list[i][j]+='长';
  assert.throws(()=>prepareRows(list,false),/超出 1 个/);
  assert.throws(verify);list[i][j]=old;
 }
});
test('Imported numbered ABCD questions keep the answer column and report spreadsheet coordinates',()=>{
 const header=['序号','题目','A选项','B选项','C选项','D选项','答案（正确选项）','解析'];
 const rows=[header,['1','题甲','甲','乙','丙','丁','C','解析甲'],['2','题乙','甲','乙','丙','丁','B'],['3','题丙','甲','乙','【Excel 公式未计算】','丁','B']];
 const review={issues:[]},got=prepareRows(rows,true,true,review);
 assert.equal(got.list.length,2);
 assert.deepEqual(json(got.list[0]),['题甲','丙','甲','乙','丁','解析甲']);
 assert.equal(got.list[1][1],'乙');
 assert.match(review.issues[0].message,/第 4 行 · E 列公式/);
 assert.deepEqual(review.issues[0].row,rows[3]);assert.deepEqual(review.header,header);
 assert.equal(api.prepImportKind([['student','学生'],['name','姓名'],['water','水']]),'q');
 assert.equal(api.prepImportKind([['apple','苹果'],['student','学生']]),'q');
});
test('Excel cached results work. Uncomputed and error cells go to review without losing valid rows',()=>{
 const book=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([api.columns,['题甲','6','3'],['题乙','7','2'],['题丙','9','8'],['题丁','3','4']]);
 ws.B2={t:'n',f:'SQRT(16)+2',v:6};ws.C3={t:'n',f:'8+9'};ws.B4={t:'e',v:7,f:'1/0'};
 XLSX.utils.book_append_sheet(book,ws,'题库');
 const bytes=new Uint8Array(XLSX.write(book,{type:'array',bookType:'xlsx'}));
 const review={issues:[]},got=prepareRows(api.readLocalFile({name:'公式.xlsx'},bytes),true,true,review);
 assert.deepEqual(json(got.list.map(r=>r.slice(0,2))),[['题甲','6'],['题丁','3']]);
 assert.deepEqual(review.issues.map(x=>x.line),[3,4]);
 assert.match(api.typeset('\\dfrac{\\sqrt{16}}{x^10}'),/mFrac.*mRoot.*<sup>10<\/sup>/);
});
test('An A answer and B distractor stay data through Excel import, editing and save',()=>{
 const rows=[['第一个字母','A','B','C','D','A'],['第二个字母','B','A','C','D','B'],['第三个字母','C','B','A','D','C']];
 const workbook=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([api.columns,...rows]),'字母题');
 const bytes=XLSX.write(workbook,{type:'array',bookType:'xlsx'});
 const review={issues:[]},imported=prepareRows(api.readLocalFile({name:'字母.xlsx'},new Uint8Array(bytes)),true,true,review);
 assert.equal(review.issues.length,0);
 assert.deepEqual(json(imported.list),rows);
 assert.deepEqual(json(prepareRows(parseText(asText(imported.list))).list),rows);
 const plain=rows.map(row=>[...row.slice(0,5),'']);
 assert.deepEqual(json(prepareRows(plain).list),plain);
 const append={issues:[],existing:plain.slice(1)};
 const accepted=prepareRows([[],plain[0],['缺答案',''],plain[2]],true,true,append);
 assert.equal(append.header,null);assert.equal(append.issues[0].line,3);
 assert.equal(accepted.skipped,1);assert.deepEqual(json(accepted.list),[plain[0]]);
});
test('Only labelled answer columns switch a letter-choice header into keyed mode',()=>{
 const header=['题干','选项 A','选项 B','选项 C','选项 D','正确答案','解析'];
 const rows=[['字母一','A','B','C','D','A','提示'],['字母二','A','B','C','D','B','']];
 const review={issues:[]},converted=prepareRows([[],header,...rows],true,true,review).list;
 assert.equal(review.header,header);
 assert.deepEqual(json(converted),[['字母一','A','B','C','D','提示'],['字母二','B','A','C','D','']]);
 assert.deepEqual(json(prepareRows(parseText(asText(converted))).list),json(converted));
 assert.equal(prepareRows([['题干','A','B','C','D','A'],...converted]).list.length,3);
});
test('File review preserves original spreadsheet lines, columns and rejected records without silently discarding them',()=>{
 const head=['题目','A','B','C','D','答案','解析'];
 const demo=['案例','甲','乙','丙','丁','B','说明'];
 const rows=[head,[],demo,[],[],[],[],['案例二','甲','乙','丙'.repeat(501),'丁','D','说明'],['案例三','甲','乙','丙','丁','A','析'.repeat(3020)]];
 assert.throws(()=>prepareRows(rows),/第 8 行 · D 列「选项 C」.*超出 1 个/);
 const review={issues:[]},result=prepareRows(rows,true,false,review);
 assert.equal(result.list.length,1);assert.equal(result.list[0][1],'乙');
 assert.equal(review.header,head);assert.equal(review.issues[0].row,rows[7]);
 assert.match(review.issues[1].message,/第 9 行 · G 列「解析」.*超出 20 个/);
 const more={issues:[],existing:result.list};
 const append=prepareRows([['案例','另一答案'],['新题','新答案'],['新题','新答案']],true,true,more);
 assert.equal(more.issues.length,1);assert.equal(append.list.length,1);assert.equal(append.skipped,1);
});

test('Question pagination is bounded and keeps the current page, its neighbours and both ends',()=>{
 for(const count of [1,2,4,5,6,7,157]){
  for(let page=0;page<count;page++){
   const links=api.pageLinks(page,count);
   const buttons=Array.from(links.matchAll(/<button[^>]*data-v="(\d+)"[^>]*>/g));
   const ids=buttons.map(m=>+m[1]);
   assert(ids.length<=5);
   assert.deepEqual(ids,[...new Set(ids)].sort((a,b)=>a-b));
   assert.equal(ids[0],0);assert.equal(ids.at(-1),count-1);
   for(const neighbour of [page-1,page+1])if(neighbour>=0&&neighbour<count)assert(ids.includes(neighbour));
   assert.deepEqual(buttons.filter(m=>m[0].includes('aria-current="page"')).map(m=>+m[1]),[page]);
   assert(links.includes('>'+String(page+1)+' / '+count+'<'));
  }
 }
});
test('Library uses known subject icons for the built-ins and a generic one for user banks',()=>{
 assert.deepEqual(json(units.map(api.subjectIcon)),['layers','layers','book','math','letter','flask','globe','temple','letter','letter','letter']);
 assert.equal(api.subjectIcon({id:'new-bank'}),'folder');
});

test('Full release version is consistent across game, launchers and included guides',()=>{
 const version=require('../package.json').version;
 assert.match(version,/^\d+\.\d+\.\d+$/);
 assert.equal(require('../desktop/package.json').version,version);
 const title='星穹对决 '+version+' · 星装觉醒';
 assert.ok(html.startsWith('<!DOCTYPE html>') && html.slice(0,1800).includes('<title>'+title+'</title>'));
 assert.ok(source.includes('<strong>NOVA '+version+'</strong>'));
 for(const file of ['desktop/Launcher.cs','scripts/source-launcher.cs']){
  const code=fs.readFileSync(path.join(root,file),'utf8');
  for(const field of ['AssemblyVersion','AssemblyFileVersion'])assert.ok(code.includes(field+'("'+version+'.0")'),file+' '+field);
 }
 for(const file of ['README.md','使用说明.txt','desktop/workbench-guide.txt']){
  assert.ok(fs.readFileSync(path.join(root,file),'utf8').split('\n')[0].includes(title),file);
 }
});
test('The versioned teacher guide offers the same templates and examples as the game',()=>{
 const version=require('../package.json').version;
 const guide=fs.readFileSync(path.join(root,'使用手册.html'),'utf8');
 const tasks=['aiGet','aiMove','aiImport','aiBank','aiExam','aiLesson','aiImages','aiClass','aiFix','aiTrouble','aiReview','aiMobile'];
 assert.deepEqual([...guide.matchAll(/data-copy="(ai\w+)Text"/g)].map(m=>m[1]),tasks);
 for(const id of tasks){
  const card=guide.split(`<article id="${id}">`)[1]?.split('</article>')[0];
  assert.ok(card?.includes(`data-copy="${id}Text"`)&&card.includes(`id="${id}Text"`),id);
 }
 const move=guide.split('id="aiMoveText">')[1].split('</pre>')[0];
 for(const phrase of ['你是本机文件迁移助手','旧版位置 = 自动查找','新版来源 = 自动查找本机已下载的 '+version,'随身题库.json.bak','随身班级.json','SHA-256','私人备份','关闭后再打开','0xc000007b'])assert.ok(move.includes(phrase),phrase);
 assert.ok(guide.includes('href="https://hijiqimao.github.io/"'));
 for(const qr of ['homeQR','contactQR','wechatPayQR','alipayQR'])assert.ok(guide.includes(`id="${qr}" src="data:image/`),qr);
 for(const asset of ['Windows-x64.zip','Win7.zip','Android.apk','Offline.html'])assert.ok(guide.includes('/releases/download/v'+version+'/StarDuel-'+asset),asset);
 for(const text of ['NOVA '+version,'击鼓传花','远征地图 2.0','单词拼写','分组管理'])assert.ok(guide.includes(text),text);
 for(const name of ['混合题库模板.xlsx','通用题库模板.xlsx','学生名单模板.xlsx']){
  const copies=guide.split('download="'+name+'"').slice(1);
  assert.ok(copies.length,name);
  const original=fs.readFileSync(path.join(root,name));
  for(const copy of copies){
   const encoded=copy.match(/^\s+href="data:[^"]*?;base64,([^"]+)"/);
   assert.ok(encoded&&Buffer.from(encoded[1],'base64').equals(original),name);
  }
 }
 const sample=guide.match(/<pre[^>]* id="example">([^<]+)<\/pre>/)[1];
 const rows=api.parseText(sample);
 const expected=json(api.prepareRows(rows).list);
 assert.ok(expected.some(r=>r[6]==='单词拼写'&&r[1]==='doctor'));
 assert.ok(expected.some(r=>r[6]==='排序题'&&r[1].split('、').length>4));
 const start=guide.indexOf('const clean=v=>'),end=guide.indexOf("let task='own'",start);
 assert.ok(start>=0&&end>start);
 const checker=vm.runInNewContext(guide.slice(start,end)+'\n({parseText,prepareRows})');
 assert.deepEqual(json(checker.prepareRows(checker.parseText(sample)).list),expected);
 const fills='题目,正确答案,题型\nfēn fēn,纷纷,填空题\n画蛇添（ ）,足,填空题\n12＋8,20,填空题\n苹果的英文,apple,填空题';
 assert.deepEqual(json(checker.prepareRows(checker.parseText(fills)).list),json(prepareRows(parseText(fills)).list));
 for(const parser of [api,checker]){
  const cases=[["US","美国"],["us","我们"],["CO","一氧化碳"],["Co","钴"],["原式","2²","22"],["字母","A","a"]];
  assert.deepEqual(json(parser.prepareRows(cases).list.map(r=>r.slice(0,2))),cases.map(r=>r.slice(0,2)));
  assert.throws(()=>parser.prepareRows([["原式","2²","","","","","填空题"]],false,true),/填空/);
  const photoRow=['','B','','','','','整题截图','周长.png'];
  assert.equal(parser.prepareRows([photoRow],false,true).list[0][0],'看图作答');
  assert.throws(()=>parser.prepareRows([[...photoRow.slice(0,7),'']],false,true));
 }
 const pictureExample=guide.match(/download="整题截图配图示例.xlsx"\s+href="data:[^"]*?;base64,([^"]+)"/);
 assert.ok(pictureExample);
 const pictureBytes=Buffer.from(pictureExample[1],'base64');
 const lesson=XLSX.read(pictureBytes,{type:'buffer',bookFiles:true});
 const rowsWithArt=XLSX.utils.sheet_to_json(lesson.Sheets[lesson.SheetNames[0]],{header:1,defval:''});
 assert.deepEqual(rowsWithArt.map(r=>[r[0],r[1],r[6]]),[['题目','正确答案','题型'],['看图求面积','C','整题截图'],['','B','整题截图']]);
 const pictures=Object.keys(lesson.files).filter(f=>/^xl\/media\/[^/]+\.png$/i.test(f));
 assert.equal(pictures.length,2);
 for(const name of ['长方形.png','周长.png']){
  const inline=guide.split('download="'+name+'"')[1].match(/^\s+href="data:image\/png;base64,([^"]+)"/);
  assert.ok(pictures.some(k=>Buffer.from(lesson.files[k].content).equals(Buffer.from(inline[1],'base64'))),name);
 }
 const pages=[...guide.matchAll(/<section(?: hidden)? id="([a-zA-Z0-9-]+)"/g)].map(m=>m[1]);
 const nav=guide.match(/<nav aria-label="教程目录">([\s\S]*?)<\/nav>/)[1];
 assert.deepEqual([...nav.matchAll(/href="#([a-zA-Z0-9-]+)"/g)].map(m=>m[1]),pages);
 for(const id of ['standing','low','rotation','lookup','duo','flags','atlas','excelArt','saveArt'])assert.ok(guide.includes('id="'+id+'"'),id);
 const screens=JSON.parse(guide.match(/<script id="screens" type="application\/json">([^<]+)<\/script>/)[1]);
 for(const m of guide.matchAll(/data-shot="([a-zA-Z0-9-]+)"/g))assert.ok(screens[m[1]]?.startsWith('data:image/'),m[1]);
 for(const length of [2,6,16,17]){
  for(const kind of ['单词拼写','排序题']){
   const value=kind==='单词拼写'?'a'.repeat(length):Array(length).fill('5').join('、');
   const row=['长度测试',value,'','','','',kind,''];
   for(const parser of [api,checker]){
    if(length>16)assert.throws(()=>parser.prepareRows([row],false,true));
    else assert.equal(parser.prepareRows([row],false,true).list[0][1],value);
   }
  }
 }
});
test('Standalone document contains 30 playable NOVA heroes and no external resources',()=>{
 assert.equal(api.starters.length,30);
 assert.deepEqual(json(api.realmHeroes.map(a=>a.length)),[10,10,10]);
 for(const key of ['name','id','spell'])assert.equal(new Set(api.starters.map(h=>h[key])).size,30);
 for(const h of api.starters)assert.equal(api.spellOf(h).name,h.spell);
 assert.equal(new Set(kits.map(s=>s.name)).size,6);
 for(const h of api.starters){
  assert.ok(kits[h.kit]);
  const image=fs.readFileSync(path.join(root,'src/art',h.id+'.webp')).toString('base64');
  const id='art-portrait-'+(api.starters.indexOf(h)+1);
  assert.ok(mediaNodes.get(id)?.textContent==='data:image/webp;base64,'+image);
  assert.ok(source.includes('"'+h.id+'":"'+id.slice(4)+'"'));
 }
 assert.equal((html.match(/<\/script>/gi)||[]).length,3);
 assert.doesNotMatch(html,/<(?:script|img|link)\b[^>]+(?:src|href)=["']https?:/i);
 assert.ok(html.includes('connect-src '+(sourceBuild?"'self'":"'none'")));assert.ok(html.includes('id="pack" type="application/json">null</script>'));
});
test('Large combat images stay outside the executable script and remain part of the offline export',()=>{
 assert.ok(html.includes('<template id="battleMedia">'));
 assert.ok(source.includes("document.getElementById('battleMedia').outerHTML"));
 assert.ok(!/[A-Za-z0-9+/]{50000}/.test(source));
 const sheets=['idle','twin','iron','roots','pulse','jade','harbor','aureate','river','petal','fire','breeze','gate','dusk'];
 const sheetIds=JSON.parse(source.match(/const sheets = mediaEntries\((\{[^;]*?\})\);/)[1]);
 for(const [i,name] of sheets.entries()){
  const expected=fs.readFileSync(path.join(root,'src/rigs-real/sheets',name+'.webp')).toString('base64');
  const key=i<2?name:String(i-2);
  assert.ok(mediaNodes.get('art-'+sheetIds[key])?.textContent==='data:image/webp;base64,'+expected,name);
 }
});
test('The eight mode cards use distinct portraits and solo shows the actual guardian',()=>{
 const posters=api.modes.map(m=>api.scene(m.id).match(/nova\d\d/g)||[]);
 assert.ok(posters.every(ids=>ids.length>0));
 assert.equal(new Set(posters.flat()).size,posters.flat().length);
 assert.deepEqual(api.scene('solo').match(/nova\d\d/g),[api.SOLO_BOSS]);
 assert.equal(api.scene('multi').match(/teamSlice/g).length,3);
});
test('Music stays embedded and leaves room for answers and spoken words',()=>{
 const song=fs.readFileSync(path.join(root,'src/skyward.mp3'));
 assert.ok(song.length>10000&&html.includes(song.toString('base64')));
 assert.ok(api.musicLevel('cover',false)>api.musicLevel('arena',false));
 assert.ok(api.musicLevel('arena',false)>api.musicLevel('arena',true));
 assert.ok(api.musicLevel('arena',true)>0);
});
test('458 distinct real questions, 220 in mixed play, 234 matching audio clips',()=>{
 const all=units.slice(1).flatMap(d=>d.list.map(r=>norm(r[0])));
 assert.equal(all.length,458);assert.equal(new Set(all).size,all.length);
 assert.equal(units[0].list.length,220);assert.equal(new Set(units[0].subjects).size,6);
 assert.equal(clips.length,234);assert.equal(clipIndex.size,clips.length);
 for(const d of units){
  const parsed=prepareRows(d.list);assert.equal(parsed.skipped,0);assert.equal(parsed.list.length,d.list.length);
  if(d.tag==='英语')for(const [word] of d.list){const buf=Buffer.from(clips[clipIndex.get(norm(word))],'base64');assert.ok(buf.length>500,word)}
 }
});
test('All generated arithmetic answers are exact',()=>{
 for(const [prompt,value] of units.find(d=>d.id==='math').list){
  const [x,op,y]=prompt.split(' ');const a=Number(x),b=Number(y);
  assert.equal(Number(value),({'+':a+b,'−':a-b,'×':a*b,'÷':a/b})[op]);
 }
});
function verifyQuestion(q){
 let right,wrong;
 if(q.chem){
  right=api.chemistry.computer(q,true);wrong=api.chemistry.computer(q,false);
  assert.ok(right.products.every(p=>q.options.includes(p)));
  assert.ok(q.chem.menu.includes(right.condition));
 }else if(q.kind==='多选题'){
  right=q.answer.split('、').reverse();wrong=right.slice(1);
  assert.ok(right.every(x=>q.options.includes(x)));assert.ok(q.options.length>right.length);
 }else if(q.kind==='数字填空'||q.kind==='填空题'&&!q.options.length){
  right=String(Number(q.answer));wrong=String(Number(q.answer)+1);assert.equal(q.options.length,0);
 }else if(['排序题','单词拼写','填空题'].includes(q.kind)){
  const pool=[...q.options],parts=q.kind==='排序题'?q.answer.split('、'):[...q.answer];
  for(const part of parts){const i=pool.indexOf(part);assert.ok(i>=0,q.prompt);pool.splice(i,1)}
  right=q.answer;wrong=right.slice(0,-1);
 }else{
  assert.ok(q.options.length>=2&&q.options.length<=4,q.prompt);assert.equal(new Set(q.options.map(norm)).size,q.options.length);
  assert.equal(q.options.filter(o=>o===q.answer).length,1);
  right=q.answer;wrong=q.options.find(x=>x!==right);
 }
 assert.equal(api.isRight(q,right),true,q.prompt);assert.equal(api.isRight(q,wrong),false,q.prompt);
}
test('Built-in example bank covers the nine editors, keeps all labels and pictures and makes every answer playable',()=>{
 const d=units.find(d=>d.id==='quiz-samples');assert.equal(d.name,'多学科题型示例');
 assert.equal(d.list.length,64);assert.equal(d.subjects.length,64);assert.equal(new Set(d.subjects).size,8);
 for(const tag of new Set(d.subjects))assert.equal(d.subjects.filter(t=>t===tag).length,8);
 assert.deepEqual([...new Set(d.list.slice(0,9).map(r=>r[6]||'单选题'))].sort(),[...api.questionKinds].sort());
 assert.ok(d.list.every(r=>r[5]&&r[5].trim()));
 const imgs=d.list.map(r=>r[7]).filter(Boolean);assert.equal(imgs.length,2);assert.deepEqual(Object.keys(d.images).sort(),[...imgs].sort());
 for(const name of imgs)assert.ok(d.images[name].startsWith('data:image/png;base64,iVBOR'));
 const copy=api.courseBanks({deck:json(d)}).decks[0];
 for(const key of ['list','images','subjects'])assert.deepEqual(json(copy[key]),json(d[key]));
 assert.deepEqual(json(prepareRows(parseText(asText(d.list))).list),json(d.list));
 assert.deepEqual(json(api.matchingRows(d,'','排序题')),[...d.list].flatMap((r,i)=>r[6]==='排序题'?[i]:[]));
 assert.deepEqual(json(api.matchingRows(d,'数学','排序题')),[16]);
 assert.equal(api.matchingRows(d,'数学').length,8);assert.equal(api.matchingRows(d,'单选题').length,11);
 for(const kind of api.questionKinds){const a=api.matchingRows(d,'',kind);assert.ok(a.length);assert.ok(a.every(i=>(d.list[i][6]||'单选题')===kind))}
 const old=api.S.rules;
 try{
  for(const chemLevel of ['basic','standard','challenge'])for(const chemBoard of ['short','full']){
   api.S.rules={...old,chemLevel,chemBoard};
   for(const [mode,n] of [['classic',2],['rush',1],['randomOne',1],['multi',12],['boss',1],['bomb',1],['flags',1]]){
    const goal=Math.floor(64/n),hands=drawQuestions(d,goal,mode,n);
    assert.equal(hands.length,mode==='rush'?2:n);assert.ok(hands.every(h=>h.length===goal));
    if(mode==='rush')assert.deepEqual(hands[0],hands[1]);
    assert.equal(new Set(hands.flat().map(q=>q.prompt)).size,n*goal);
    for(const q of hands.flat())verifyQuestion(q);
   }
  }
 }finally{api.S.rules=old}
});
test('Every built-in round has disjoint prompts, paired subjects and playable answers',()=>{
 for(const d of units)for(const goal of [4,6,8,10,12,20,200]){
  const n=questionCount(d,{goal});assert.equal(n,Math.min(Math.floor(d.list.length/2),goal));
  const [a,b]=drawQuestions(d,n);assert.equal(a.length,n);assert.equal(b.length,n);
  assert.deepEqual(a.map(q=>q.tag),b.map(q=>q.tag));
  const seen=new Set();for(const q of [...a,...b]){
   assert.ok(!seen.has(norm(q.prompt)),q.prompt);seen.add(norm(q.prompt));
   verifyQuestion(q);
  }
 }
});
test('2-column, true/false, letter-key, TSV and CSV imports round-trip',()=>{
 const t='\ufeff题目,正确答案,干扰项1,干扰项2,干扰项3,解析\r\n"甲,乙",人名,颜色,,,"阅读提示，选""人名"""\r\n2 + 3,5,4,3,2,\r\n地球是恒星吗,否,是,,,\r\n';
 const {list}=prepareRows(parseText(t));assert.equal(list.length,3);assert.equal(list[0][5],'阅读提示，选"人名"');assert.deepEqual(prepareRows(parseText(asText(list))).list,list);
 const rows=prepareRows(parseText('题目\tA\tB\tC\tD\t答案\t解析\n一加一\t0\t1\t2\t3\tＣ\t算术\n夏天冷吗\t对\t错\t\t\t错\t气温')).list;
 assert.equal(rows[0][1],'2');assert.equal(rows[0][5],'算术');assert.equal(rows[1][1],'错');
 assert.equal(prepareRows(parseText('apple,苹果\r\nmoon,月亮\r\nAPPLE,苹果')).skipped,0);
 const odd=prepareRows(parseText('甲,红\n乙,蓝\n丙,白\n丁,黑\n戊,绿')).list;
 const d={list:odd,subjects:['a','b','b','c','d']};assert.equal(questionCount(d,{goal:8}),2);
 for(const q of drawQuestions(d,2).flat())assert.ok(q.options.length>=2);
});
test('Preparation merges only visible sheets, keeps sheet indices and flags formulas without results',()=>{
 const book=XLSX.utils.book_new();
 for(const [label,rows] of [['说明',[['填写帮助']]],['隐藏表',[['不能导入','内容']]],['题库',[['题目','答案'],['一','甲'],['二','乙'],['三','丙']]]]){
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(rows),label);
 }
 XLSX.utils.book_set_sheet_visibility(book,1,1);
 book.Sheets['题库'].B4={t:'n',f:'1/0'};
 const bytes=XLSX.write(book,{type:'array',bookType:'xlsx'});
 const result=api.preparationSheets(XLSX,new Uint8Array(bytes),true);
 assert.deepEqual(json(result.sheets.map(s=>[s.index,s.label])),[[0,'说明'],[2,'题库']]);
 assert.equal(result.art.size,0);
 const rows=result.sheets[1].rows,review={issues:[]};
 assert.equal(api.questionHeader(rows[0]),'standard');
 assert.equal(prepareRows(rows,true,true,review).list.length,2);
 assert.equal(review.issues[0].line,4);assert.match(review.issues[0].message,/公式/);
});
test('The preparation reader rejects a truncated or oversized worksheet before collecting media',()=>{
 const read=ref=>api.preparationSheets({read:()=>({SheetNames:['题库'],Sheets:{题库:{'!ref':'A1:B8','!fullref':ref}}}),utils:XLSX.utils},null,true);
 assert.throws(()=>read('A1:B5002'),/5000/);
});
test('UTF-16 spreadsheets retain non-ASCII text and leading empty cells are never shifted',()=>{
 const text='\ufeff题目\t答案\r\n医生\tdoctor\r\n苹果\tapple';
 for(const bytes of [Buffer.from(text,'utf16le'),Buffer.from(text,'utf16le').swap16(),Buffer.from(text,'utf8')]){
  const rows=api.readLocalFile({name:'题库.tsv'},bytes);
  assert.deepEqual(json(prepareRows(rows).list.map(r=>r.slice(0,2))),[['医生','doctor'],['苹果','apple']]);
 }
 const review={issues:[]};
 const {list}=prepareRows(parseText('\t答案\t干扰项\n甲\t1\n乙\t2'),true,true,review);
 assert.equal(list.length,2);assert.equal(review.issues[0].line,1);
 assert.equal(api.pictureFile({name:'题图.JPEG',type:''}),true);
 assert.equal(api.pictureFile({name:'题图.png',type:'text/plain'}),false);
 assert.equal(api.pictureFile({name:'练习.xlsx',type:''}),false);
});
test('Lesson pictures are decoded once per import and interrupted or damaged imports cannot continue silently',async()=>{
 const decoded=[];
 context.Image=class{
  async decode(){decoded.push(this.src);if(this.src==='broken')throw Error('decode failed')}
  removeAttribute(){}
 };
 try{
  const bank={images:{'图.png':'shared','图二.png':'shared'}};
  await api.checkLessonPictures([bank,bank,null],[{name:'自选',img:'hero'}],()=>true);
  assert.deepEqual(decoded,['shared','hero']);
  await api.checkLessonPictures([bank],[],()=>false);assert.equal(decoded.length,2);
  await assert.rejects(api.checkLessonPictures([{images:{'题图.png':'broken'}}],[],()=>true),/题图.png/);
  await assert.rejects(api.checkLessonPictures([],[{name:'火',img:'broken'}],()=>true),/英雄图片/);
 }finally{delete context.Image}
});
test('The Excel reader accepts XLSX and XLS, using only the first sheet',()=>{
 const workbook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([api.columns,...api.examples]),'题库');
 XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([['无关内容']]),'第二张表');
 for(const ext of ['xls','xlsx']){
  const arr=XLSX.write(workbook,{type:'array',bookType:ext});
  const parsed=prepareRows(api.readLocalFile({name:'课堂.'+ext},new Uint8Array(arr)));
  assert.deepEqual(json(parsed.list),json(api.examples));
 }
});
test('Bad imports fail early. Formula-looking answers export as text',()=>{
 for(const txt of ['a,b','a,1\na,2','q,1,1\nw,2','abc,1\ndef,1','a,b\n"bad,c','a,b\nx,1,2,3,4,5,6'])assert.throws(()=>prepareRows(parseText(txt)));
 assert.throws(()=>prepareRows(Array.from({length:5001},(_,i)=>[String(i),String(i)])),/5000/);
 assert.equal(api.csvItem('=3*5'),'"\'=3*5"');assert.equal(api.esc('<img>'), '&lt;img&gt;');
});
test('Wrong answers retain energy, undo restores points, chain and best streak',()=>{
 const p={log:[{right:true,gain:10},{right:false,gain:0},{right:true,gain:10},{right:true,gain:20}]};
 api.getScores(p);assert.deepEqual([p.hits,p.score,p.chain,p.best],[3,40,2,2]);
 p.log.pop();api.getScores(p);assert.deepEqual([p.hits,p.score,p.chain,p.best],[2,20,1,1]);
 assert.equal(api.fmtTime(90),'01:30');assert.equal(api.fmtTime(Infinity),'∞');
});
test('Classroom CSV template imports with eight usable questions and four per team',()=>{
 const bytes=fs.readFileSync(path.join(root,'题库模板.csv'));
 const {list,skipped}=prepareRows(api.readLocalFile({name:'题库模板.csv'},bytes));
 assert.equal(skipped,0);assert.equal(list.length,8);
 const d={list,tag:'课堂'};assert.equal(questionCount(d,{goal:8}),4);
 const sides=drawQuestions(d,4);assert.deepEqual(json(sides.map(s=>s.length)),[4,4]);
 assert.equal(new Set(sides.flat().map(q=>q.prompt)).size,8);
 for(const q of sides.flat()) assert.equal(q.options.filter(x=>x===q.answer).length,1);
});
test('Desktop materials include an importable class and three-player lesson without personal data',()=>{
 const read=name=>fs.readFileSync(path.join(root,name));
 for(const name of ['使用说明.txt','desktop/workbench-guide.txt'])assert.match(read(name).toString(),/演武场/);
 assert.equal(read('在线游戏二维码.png').subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 const name='学生名单模板.xlsx',rows=api.readLocalFile({name},read(name));
 const roster=api.rosterPreview(rows,api.detectRoster(rows));
 assert.equal(roster.issues.length,0);assert.equal(roster.people.length,6);
 assert.equal(new Set(roster.people).size,6);
 assert.deepEqual(json(roster.fixedGroups),[
  {name:'晨星组',members:['顾言·01','陈墨']},{name:'月光组',members:['许知夏','林云']},{name:'银河组',members:['叶青','顾言·06']}
 ]);
 const data=JSON.parse(read('三人竞速-桌面课件.json'));
 assert.equal(data.roster,undefined);assert.equal(data.library,undefined);
 assert.ok(data.teams.every(t=>t.members.every(m=>!m.name)));
 assert.equal(data.startMode,'multi');assert.equal(data.rules.partySize,3);
 assert.equal(data.rules.finish,'first');
 const {list}=prepareRows(data.deck.list,false);
 assert.equal(list.length,data.deck.list.length);assert.ok(list.length>=3*data.rules.goal);
});
test('3–12 independent seats get the same number of disjoint questions',()=>{
 assert.equal(api.partyCount({}),3);assert.equal(api.partyCount({partySize:50}),12);
 assert.ok(api.modes.some(m=>m.id==='multi'));assert.ok(!api.modes.some(m=>m.id==='raid'));
 for(let n=3;n<=12;n++)for(const d of units){
  const goal=questionCount(d,{goal:20,partySize:n},'multi');
  assert.equal(goal,Math.min(20,Math.floor(d.list.length/n)));
  const sides=drawQuestions(d,goal,'multi',n);assert.equal(sides.length,n);assert.ok(sides.every(s=>s.length===goal));
  assert.equal(new Set(sides.flat().map(q=>norm(q.prompt))).size,n*goal);
  for(const q of sides.flat())verifyQuestion(q);
 }
 assert.equal(questionCount({list:[1,2]},{goal:8,partySize:3},'multi'),0);
});
test('Random student selection honors absences, joins one guest and ends the cycle',()=>{
 const r={...api.defaultRoll(),first:8,last:15,absent:'9、12-13'};
 assert.deepEqual(json(api.drawNames(r).list),['8 号','10 号','11 号','14 号','15 号']);
 for(let i=0;i<2;i++){
  const pair=api.nextPair(r);assert.equal(new Set(pair).size,2);
  assert.ok(pair.every(n=>!r.used.includes(n)));r.used.push(...pair);
 }
 const last=api.nextPair(r);assert.equal(last.filter(n=>r.used.includes(n)).length,1);
 assert.ok(api.rollStatus(r).guest);r.used.push(...last);assert.equal(api.nextPair(r),null);
 assert.throws(()=>api.drawNames({...r,last:210}));assert.throws(()=>api.drawNames({...r,absent:'8-14'}));
 const roster={...r,type:'names',names:'林一，周二\n王三、王三',absent:'周二'};
 assert.deepEqual(json(api.drawNames(roster)),{list:['林一','王三'],skipped:1});
 assert.throws(()=>api.drawNames({...roster,absent:'不在名单'}));
});
test('Matching deals unique cards, shares short decks fairly and avoids trivial final waves',()=>{
 assert.equal(api.modes.find(m=>m.id==='pairs').name,'知识消消乐');
 assert.equal(api.seatCount({},'pairs'),2);
 for(let n=2;n<=20;n++){
  let left=n,waves=0;while(left){const group=api.waveSize(left);assert.ok(group>=2&&group<=4);left-=group;waves++}
  assert.equal(waves,Math.ceil(n/4));
 }
 for(const d of units)for(const size of [1,2,3,4]){
  const count=questionCount(d,{goal:8},'pairs'),hands=api.drawPairs(d,count,size);
  assert.equal(hands.length,size);
  for(const h of hands){
   assert.equal(h.length,count);
   for(const key of ['prompt','answer'])assert.equal(new Set(h.map(q=>api.optionKey(q[key]))).size,count);
  }
  const unique=api.pairPool(d).length;
  for(const n of [api.waveSize(count),count])if(unique>=n*size)assert.equal(new Set(hands.flatMap(h=>h.slice(0,n).map(q=>api.optionKey(q.answer)))).size,n*size);
 }
 const short={list:[['a','Ａ'],['b','a'],['c','B'],['d','B'],['c','D']]};
 assert.equal(questionCount(short,{goal:8},'pairs'),3);
 assert.equal(questionCount({list:short.list.slice(0,2)},{goal:8},'pairs'),2);
 assert.equal(api.drawPairs(short,2,4).length,4);
 const custom={list:[['哪个词语写法正确？','我'],['题目二','你']]};
 assert.equal(api.pairPool(custom)[0][0].prompt,custom.list[0][0]);
});
test('Matching ranks clears before errors, allows ties and handles solo timeout',()=>{
 const sides=[[3,3],[2,0],[3,1],[3,1]].map(([hits,errors])=>({hits,score:10*hits,log:Array(hits+errors).fill({})}));
 const r={mode:'pairs',first:null,finish:'pairs',sides};
 assert.deepEqual(json(api.rankings(r).map(x=>[x.i,x.rank])),[[2,1],[3,1],[0,3],[1,4]]);
 assert.equal(api.outcome(r),-1);r.sides=sides.slice(0,3);assert.equal(api.outcome(r),2);
 r.sides=[sides[0]];assert.equal(api.outcome(r),'none');r.first=0;assert.equal(api.outcome(r),'all');
});
test('Rush mode copies every prompt and choice, suppresses the first wrong side only',()=>{
 assert.equal(new Set(api.modes.map(m=>m.id)).size,8);
 const d=units[0],n=questionCount(d,{goal:300},'rush'),[a,b]=drawQuestions(d,n,'rush');
 assert.equal(n,220);assert.deepEqual(json(a),json(b));assert.equal(new Set(a.map(q=>q.prompt)).size,n);
 assert.notEqual(a[0].options,b[0].options);
 const g={phase:'answer',mode:'rush',rushPending:0},p={until:null,i:0,log:[{right:true,gain:10},{missed:true},{right:true,gain:10}]};
 assert.equal(api.canAnswer(g,p),false);assert.equal(api.canAnswer(g,{...p,i:1}),true);
 api.getScores(p);assert.equal(api.attempts(p),2);assert.equal(p.chain,2);assert.equal(p.score,20);
});
function battleFor(mode,a,b){
 const sides=[a,b].map((n,i)=>({i,log:Array.from({length:n},(_,k)=>({right:true,gain:api.scoreFor(k+1)}))}));
 sides.forEach(api.getScores);return {mode,goal:8,sides};
}
function lifeMatch(mode='classic',goal=8){
 const sides=[0,1].map(i=>({i,name:i?'蓝':'红',log:[],score:0,dealt:0,hits:0,chain:0,best:0,unclaimed:0}));
 const g={sides,mode,goal,first:null,finish:'hp',hpMax:api.lifeLimit(goal),date:0};
 const play=(i,seq)=>{
  const p=sides[i];
  for(const mark of seq){
   const right=mark==='Y',missed=mark==='-';
   const q={right,chosen:missed||mark==='/'?'':mark,missed,gain:right?api.scoreFor(p.hits+1):0,...api.lifeStrike(g,p,right)};
   api.recordAnswer(p,q);
  }
  g.objective=api.objective(g);
 };
 return {g,play};
}
test('HP is isolated by mode and old course preferences survive import',()=>{
 const modes=['classic','random','rush','solo'];
 for(const id of modes)assert.equal(api.lifeEnabled(id,api.defaultRules),true);
 for(const id of ['multi','randomOne','silk','relay','tug','boss','flags','duo','pairs','bomb','grid','gomoku','chaos'])assert.equal(api.lifeEnabled(id,api.defaultRules),false,id);
 assert.deepEqual(json(api.duelPreferences({finish:'first'})),{duelFinish:'first',rushFinish:'hp',soloFinish:'hp'});
 const prev=api.courseRules({finish:'score'});for(const id of modes)assert.equal(api.lifeEnabled(id,prev),false);
 assert.equal(api.courseRules({finish:'first'}).duelFinish,'first');
 const fresh=api.courseRules({duelFinish:'hp',rushFinish:'score',soloFinish:'hp',finish:'first'});
 assert.deepEqual(modes.map(id=>api.lifeEnabled(id,fresh)),[true,true,false,true]);
 assert.equal(fresh.finish,'first');assert.equal(api.courseRules({duelFinish:'invalid',rushFinish:'first'}).rushFinish,'score');
 assert.equal(api.lifeStrike({finish:'score'},{},true),null);
});
test('HP uses real harm, never negative, even on a one-question bank and the last partial blow',()=>{
 for(const n of [1,2,3,4,5,6,7,8,9,20,100,4999,5000]){
  const {g}=lifeMatch('classic',n);
  let hit=0;
  while(g.sides[0].dealt<g.hpMax&&hit<n){
   const p=g.sides[0],q=api.lifeStrike(g,p,true);
   assert.equal(q.power,hit%3===2?20:hit?15:10);
   assert.ok(q.damage>0&&q.damage<=q.power);
   api.recordAnswer(p,{right:true,gain:api.scoreFor(++hit),chosen:'Y',...q});
  }
  assert.equal(g.sides[0].dealt,g.hpMax);
  assert.deepEqual(json(api.objective(g)),{max:g.hpMax,left:[g.hpMax,0]});
  assert.equal(api.lifeStrike(g,g.sides[0],true).damage,0);
 }
 const {g,play}=lifeMatch();play(1,'YYYYYYY');
 assert.equal(g.hpMax,100);assert.deepEqual(g.sides[1].log.map(q=>q.damage),[10,15,20,15,15,20,5]);
 assert.equal(g.sides[1].score,90);assert.equal(api.outcome(g),1);
});
test('An unanswered rush is neutral, a mistake breaks the chain, and undo restores both HP and charge',()=>{
 const {g,play}=lifeMatch('rush');play(0,'Y-YNYNYY');
 const p=g.sides[0];assert.deepEqual(p.log.map(q=>q.damage),[10,0,15,0,20,0,10,15]);
 assert.equal(api.attempts(p),7);assert.equal(p.dealt,70);assert.equal(p.chain,2);
 api.undoAnswer(p);assert.equal(p.dealt,55);assert.equal(p.chain,1);
 api.undoAnswer(p);assert.equal(p.dealt,45);assert.equal(p.chain,0);
 assert.equal(api.lifeLeft(g,1),55);assert.equal(api.lifeLeft(g,0),100);
 play(0,'Y/');assert.equal(p.dealt,55);assert.equal(p.hits,4);assert.equal(p.chain,0);
 assert.equal(api.lifeStrike(g,p,true).power,10);
});
test('All eight-question rush outcomes preserve HP, score and combo across both players’ undos',()=>{
 // Derive the answer from a marked paper independently of the game log.
 // The same paper occurs against many opponents, so score it just once.
 const memo=new Map();
 const expected=paper=>{
  if(memo.has(paper))return memo.get(paper);
  const runs=paper.replaceAll('-','').split('N');
  let damage=0,hits=0;
  for(const run of runs)for(let j=0;j<run.length;j++){
   hits++;damage+=hits%3===0?20:j===0?10:15;
  }
  const row=[Math.min(100,damage),10*(hits+Math.floor(hits/3)),hits,runs.at(-1).length,Math.max(...runs.map(run=>run.length)),runs.join('N').length];
  memo.set(paper,row);return row;
 };
 const state=p=>[p.dealt,p.score,p.hits,p.chain,p.best,api.attempts(p)];
 const {g,play}=lifeMatch('rush'),[red,blue]=g.sides;
 let leaves=0,early=0;
 function visit(a,b){
  const ra=expected(a),rb=expected(b);
  assert.deepEqual(state(red),ra);assert.deepEqual(state(blue),rb);
  assert.equal(api.lifeLeft(g,0),100-rb[0]);assert.equal(api.lifeLeft(g,1),100-ra[0]);
  if(a.length===8||ra[0]===100||rb[0]===100){
   assert.equal(api.outcome(g),ra[0]===rb[0]?-1:ra[0]>rb[0]?0:1);
   leaves++;if(a.length<8)early++;return;
  }
  // A first correct tap, a correction by the rival, or two wrong answers.
  for(const [x,y] of ['Y-','-Y','YN','NY','NN']){
   play(0,x);play(1,y);visit(a+x,b+y);
   api.undoAnswer(red);api.undoAnswer(blue);
  }
  assert.deepEqual(state(red),ra);assert.deepEqual(state(blue),rb);
 }
 visit('','');
 // Seven consecutive hits can end an eight-question match, on either side.
 assert.equal(early,2*2**7);assert.equal(leaves,5**8-early*4);
});
test('HP decides the winner, including a lower-score win, a points tie and a life tie. CSV and history agree',()=>{
 for(const mode of ['classic','random','rush','solo']){
  const {g,play}=lifeMatch(mode,16);
  play(0,'YNYNYNYNYNYNYNYN');play(1,mode==='rush'?'-Y-Y-Y-Y-Y-Y-Y-N':'YYYYYYYNNNNNNNNN');api.prepareStandings(g);
  assert.equal(g.sides[0].score,100);assert.equal(g.sides[1].score,90);
  assert.deepEqual(json(g.objective.left),[100,110]);assert.equal(api.outcome(g),1);assert.equal(api.resultTitle(g),'蓝胜利');
  assert.match(api.resultDetail(g),/100 ∶ 110/);assert.deepEqual(json(api.rankings(g).map(t=>t.i)),[1,0]);
  const rows=Array.from(api.reportRows(g));assert.equal(rows[1][12],2);assert.equal(rows[2][12],1);
  assert.equal(rows[2][13],'血量对战');assert.deepEqual(json(rows[2].slice(14,17)),[210,110,110]);
  assert.deepEqual(json(rows[4].slice(-2)),['出招','实际扣血']);assert.deepEqual(json(rows[5].slice(-2)),['命中',10]);
  const saved=json(g);saved.finish='score';assert.equal(api.outcome(saved),0);
  const equal=lifeMatch(mode);equal.play(0,'YNYN');equal.play(1,'-Y-Y');assert.equal(api.outcome(equal.g),1);
  equal.play(0,'YN');equal.play(1,'-Y');assert.equal(api.outcome(equal.g),1);
  const blank=lifeMatch(mode);blank.play(0,'N/');blank.play(1,'--');api.prepareStandings(blank.g);
  assert.ok(blank.g.unranked);assert.equal(api.outcome(blank.g),-1);assert.equal(blank.g.sides[1].inactive,true);
 }
 const draw=lifeMatch('classic',12);draw.play(0,'YYYY');draw.play(1,'YNYNYNYNYN');
 assert.notEqual(draw.g.sides[0].score,draw.g.sides[1].score);assert.equal(api.outcome(draw.g),-1);
 assert.deepEqual(json(api.rankings(draw.g).map(t=>t.rank)),[1,1]);
});
function pointsMatch(mode,goal,perfectWin=true){
 const sides=Array.from({length:mode==='multi'?3:2},(_,i)=>({
  i,name:'P'+i,log:[],questions:Array(goal).fill({}),score:0,hits:0,chain:0,best:0,until:null
 }));
 const g={mode,goal,perfectWin,sides,first:null,finish:'score',elapsed:0,phase:'answer',date:0};
 function answer(i,right){
  const p=sides[i];
  assert.ok(p.log.length<goal);
  api.recordAnswer(p,{right,gain:right?api.scoreFor(p.hits+1):0,chosen:'A'});
  api.afterAnswer(g,p,right,800);
 }
 return {g,answer};
}
test('Submitting every answer does not win unless every answer is correct',()=>{
 for(const mode of ['classic','random','multi']){
  const {g,answer}=pointsMatch(mode,3);
  answer(0,false);answer(0,false);answer(0,true);
  assert.equal(g.first,null);
  assert.equal(g.sides[0].questions.length,3);
  assert.equal(g.sides[0].score,10);
  assert.equal(api.canAnswer(g,g.sides[1]),true);
  answer(1,true);answer(1,true);answer(1,true);
  assert.equal(g.first,1);assert.equal(api.outcome(g),1);
  assert.equal(g.sides[1].score,40);
  assert.equal(Array.from(api.reportRows(g))[2][13],'比总分 · 满分即胜');
 }
});
test('A one-question miss cannot win and a teacher undo restores eligibility',()=>{
 const {g,answer}=pointsMatch('classic',1);
 answer(0,false);assert.equal(g.first,null);
 api.undoAnswer(g.sides[0]);assert.equal(g.sides[0].log.length,0);
 answer(0,true);assert.equal(g.first,0);
});
test('With early finish off, two perfect scores tie regardless of submission order',()=>{
 const {g,answer}=pointsMatch('classic',1,false);
 answer(0,true);assert.equal(g.first,null);
 answer(1,true);assert.equal(g.first,null);
 assert.equal(api.outcome(g),-1);
 assert.equal(api.resultTitle(g),'平局');
});
test('With no perfect score, only points count at completion, timeout or teacher stop',()=>{
 const {g,answer}=pointsMatch('multi',3);
 answer(0,false);answer(0,false);answer(0,false);
 answer(1,true);answer(1,false);answer(2,true);
 for(const reason of ['老师结算','时间到']){
  const r={...g,reason};
  assert.deepEqual(json(api.rankings(r).map(t=>[t.i,t.rank])),[[1,1],[2,1],[0,3]]);
  assert.equal(api.outcome(r),-1);
  const rows=Array.from(api.reportRows(r));
  assert.deepEqual([rows[1][12],rows[2][12],rows[3][12]],[3,1,1]);
 }
 answer(1,false);answer(2,true);answer(2,false);
 assert.equal(g.first,null);assert.equal(api.outcome(g),2);
});
test('Scoreless matches keep their review without awarding a first place',()=>{
 for(const perfect of [true,false]){
  const {g,answer}=pointsMatch('multi',1,perfect);
  answer(0,false);answer(1,false);answer(2,false);
  assert.equal(api.outcome(g),-1);assert.equal(api.resultTitle(g),'本局无人得分');
  assert.ok(api.rankings(g).every(r=>r.rank===null));
  assert.equal(Array.from(api.reportRows(g))[1][12],'');
  assert.equal(api.misses(g).length,3);
 }
});
test('No matches cleared means no winners, even when some seats made fewer mistakes',()=>{
 const {g,answer}=pointsMatch('pairs',2);
 g.finish='pairs';delete g.perfectWin;
 answer(1,false);api.prepareStandings(g);
 assert.equal(api.resultTitle(g),'本局无人消除');
 assert.equal(api.outcome(g),-1);
 assert.deepEqual(json(api.rankings(g).map(x=>[x.i,x.rank])),[[0,null],[1,null]]);
 const rows=Array.from(api.reportRows(g));
 assert.equal(rows[1][11],'未作答');assert.equal(rows[1][12],'');assert.equal(rows[2][12],'');
 const solo={mode:'pairs',sides:[g.sides[1]],goal:2,first:null};
 api.prepareStandings(solo);assert.equal(api.resultTitle(solo),'挑战未完成');
});
test('Inactive seats have no rank in the result or CSV and cannot outrank an actual attempt',()=>{
 for(const mode of ['pairs','multi']){
  const {g,answer}=pointsMatch('multi',3);
  answer(1,false);answer(2,true);
  if(mode==='pairs'){g.mode=mode;g.finish='pairs';delete g.perfectWin}
  api.prepareStandings(g);
  assert.deepEqual(json(api.rankings(g).map(x=>[x.i,x.rank])),[[2,1],[1,2],[0,null]]);
  const rows=Array.from(api.reportRows(g));
  assert.equal(rows[1][11],'未作答');assert.equal(rows[1][12],'');
  assert.equal(rows[2][12],2);assert.equal(rows[3][12],1);
  assert.equal(api.outcome(g),2);
 }
});
test('An actual move decides board games and an actual answer enables chaos skill scoring',()=>{
 for(const mode of ['grid','gomoku','chaos']){
  const sides=[{score:15,hits:0},{score:0,hits:0}];
  const r={mode,sides,objective:{count:[0,0]}};
  api.prepareStandings(r);
  assert.equal(api.outcome(r),-1);
  assert.equal(api.resultTitle(r),mode==='chaos'?'本局无人答对':'本局无人落子');
  const next={mode,sides:[sides[0],{score:10,hits:1}],objective:{count:[0,1]}};
  api.prepareStandings(next);
  assert.equal(api.outcome(next),mode==='chaos'?0:1);
 }
});
test('Relay knockouts and a surviving runner advantage still count without points',()=>{
 for(const o of [{winner:0,leftAlive:[1,0]},{winner:-1,leftAlive:[1,2]}]){
  const r={mode:'relay',objective:o,sides:[{score:0},{score:0}]};
  api.prepareStandings(r);assert.equal(r.unranked,undefined);
  assert.equal(api.outcome(r),o.winner===0?0:1);
 }
});
test('Relay result, ranks and CSV follow the saved rule even when the higher score loses',()=>{
 const sides=['红队','蓝队'].map((name,i)=>({
  name,score:i?40:50,hits:i?3:4,best:3,
  log:[{player:name+'首发',chosen:'甲',answer:'甲',right:true,heroName:'甲将',damage:1,gain:10},
       {player:name+'替补',chosen:'乙',answer:'甲',right:false,heroName:'乙将',damage:1,gain:0}]
 }));
 for(const [rule,left,expected] of [['hp',[1,2],1],['hp',[2,2],-1],['hp',[1,0],0],['classic',[1,2],0],[undefined,undefined,0]]){
  const objective={relayRule:rule,left,max:6,leftAlive:[1,1],winner:-1};
  const r={mode:'relay',finish:'score',reason:'时间到',objective,sides};
  api.prepareStandings(r);
  assert.equal(api.outcome(r),expected);
  const rows=Array.from(api.reportRows(r));
  assert.deepEqual(json(api.rankings(r).map(s=>s.rank)),expected<0?[1,1]:[1,2]);
  for(const i of [0,1]){
   assert.equal(rows[i+1][rows[0].indexOf('名次')],expected<0||i===expected?1:2);
   assert.equal(rows[i+1].length,rows[0].length);
   assert.equal(rows[i+1][rows[0].indexOf('剩余血量')],left?.[i]??'');
  }
  if(rule==='hp'){
   assert.match(api.resultDetail(r),/全队剩余血量/);
   assert.deepEqual(json(rows[5].slice(-3)),['甲将',1,0]);
   assert.deepEqual(json(rows[6].slice(-3)),['乙将',0,1]);
  }else assert.match(api.resultDetail(r),/先比人数/);
 }
});
test('HP relays count wrong answers, ignore skips and do not rank an empty round',()=>{
 for(const [a,b,expected] of [[0,0,'本局无人作答'],[1,1,'平局'],[2,1,'蓝队胜利'],[0,1,'红队胜利']]){
  const sides=[a,b].map((n,i)=>({name:i?'蓝队':'红队',score:0,hits:0,
   log:[{chosen:''},...Array.from({length:n},()=>({chosen:'乙',right:false}))]}));
  const r={mode:'relay',finish:'score',objective:{relayRule:'hp',left:[6-a,6-b],leftAlive:[2,2]},sides};
  api.prepareStandings(r);
  assert.equal(api.resultTitle(r),expected);
  if(!a&&!b)assert.deepEqual(json(api.rankings(r).map(row=>row.rank)),[null,null]);
 }
});
test('Previously saved races preserve the original winner and competition ranks',()=>{
 const sides=[[3,40],[4,10],[3,40],[2,20]].map(([n,score])=>({score,log:Array.from({length:n},()=>({}))}));
 const r={mode:'multi',goal:4,sides,first:1,finish:'first'};
 assert.equal(Array.from(api.reportRows(r))[1][13],'先答完获胜');
 assert.equal(api.outcome(r),1);assert.deepEqual(json(api.rankings(r).map(t=>[t.i,t.rank])),[[1,1],[0,2],[2,2],[3,4]]);
 r.finish='score';assert.equal(api.outcome(r),-1);assert.deepEqual(json(api.rankings(r).map(t=>t.rank)),[1,1,3,4]);
 r.first=null;r.finish='first';r.goal=6;assert.equal(api.outcome(r),1);
 r.sides[1].log.pop();assert.equal(api.outcome(r),-1);
 for(const mode of ['classic','random','multi'])assert.equal(api.canRace(mode),true);
 for(const mode of ['rush','tug','grid'])assert.equal(api.canRace(mode),false);
 const race={mode:'classic',goal:3,first:1,finish:'first',sides:[sides[0],sides[1]]};assert.equal(api.outcome(race),1);
 race.first=null;assert.equal(api.outcome(race),0);
});
test('Unlimited races count up from zero, while timed races keep a hard deadline',()=>{
 const g={finish:'score',perfectWin:true,limit:Infinity,elapsed:0};assert.equal(api.fmtTime(api.clockValue(g)),'00:00');
 g.elapsed=65123;assert.equal(api.fmtTime(api.clockValue(g)),'01:05');
 g.perfectWin=false;assert.equal(api.fmtTime(api.clockValue(g)),'∞');
 g.perfectWin=true;g.limit=90000;assert.equal(api.fmtTime(api.clockValue(g)),'00:25');g.elapsed=90123;assert.equal(api.clockValue(g),0);
});
test('Party lessons carry only playable heroes and reset names and locks',()=>{
 const seats=api.partySetup(['nova09','custom1','missing'],[{id:'custom1'}]);
 assert.equal(seats.length,12);assert.equal(seats[0].hero,'nova09');assert.equal(seats[1].hero,'custom1');assert.equal(seats[2].hero,'nova21');assert(seats.every(s=>!s.name&&!s.locked));
});
test('Tug rechecks the finish line after each undo while paused, for either team',()=>{
 for(const winner of [0,1]){
  const g=battleFor('tug',winner?1:3,winner?3:1);
  const undo=p=>{p.log.pop();api.getScores(p)};
  assert.ok(!api.pausedFinish(g));
  undo(g.sides[1-winner]);
  assert.equal(api.pausedFinish(g),'旗帜到达终点');
  assert.equal(api.outcome(g),winner);
  undo(g.sides[winner]);
  assert.ok(!api.pausedFinish(g));
 }
 assert.ok(!api.pausedFinish(battleFor('classic',3,0)));
});
test('Tug respects ultimate distance, grid respects lines over points, classic can draw',()=>{
 const g=battleFor('tug',0,3);assert.equal(api.objective(g).pull,-4);assert.equal(api.outcome(g),1);
 assert.equal(api.objective(g).finish,'旗帜到达终点');assert.equal(api.outcome(battleFor('classic',2,2)),-1);
 const h=battleFor('grid',3,4);
 h.sides[0].log.forEach((q,j)=>q.cell=j*4);h.sides[1].log.forEach((q,j)=>q.cell=[1,3,5,7][j]);
 const objective=api.objective(h);assert.deepEqual(json(objective.line),[0,4,8]);
 assert.equal(api.outcome({...h,objective}),0);assert.equal(api.boardLine(Array(9).fill(null)),null);
});

test('Single random draw uses one name, never a standby, and honors exclusions and existing progress',()=>{
 const r={...api.defaultRoll(),single:true,first:3,last:6,absent:'4',used:['3 号']};
 const draw=api.nextPair(r);
 assert.equal(draw.length,1);assert.ok(['5 号','6 号'].includes(draw[0]));
 r.used.push(...draw);
 assert.equal(api.rollStatus(r).guest,false);
 const last=api.nextPair(r);assert.equal(last.length,1);assert.ok(!r.used.includes(last[0]));
 r.used.push(...last);assert.equal(api.nextPair(r),null);
 assert.deepEqual(json(api.nextPair({...api.defaultRoll(),single:true,first:9,last:9})),['9 号']);
 const names={...api.defaultRoll(),single:true,type:'names',names:'一一、阿文、阿文',absent:'一一'};
 assert.deepEqual(json(api.nextPair(names)),['阿文']);
 assert.throws(()=>api.nextPair({...names,single:false}));
 assert.throws(()=>api.nextPair({...names,absent:'一一、阿文'}));
});
test('Single draw supports one question or the entire available deck and has no rankings',()=>{
 const d={list:units[0].list.slice(0,5)},r={goal:8,finish:'first',singleGoal:6},m='randomOne';
 assert.equal(api.seatCount(r,m),1);assert.equal(api.canRace(m),false);
 assert.equal(questionCount(d,{goal:8},m),1);assert.equal(questionCount(d,r,m),5);
 assert.equal(questionCount(d,r,'random'),2);
 const hands=drawQuestions(d,5,m);assert.equal(hands.length,1);assert.equal(new Set(hands[0].map(q=>q.prompt)).size,5);
 const report={mode:m,goal:1,sides:[{hits:1,score:10,log:[{right:true}]}]};
 assert.deepEqual(json(api.objective(report)),{});assert.equal(api.outcome(report),'all');
 assert.match(api.resultTitle(report),/全部答对/);assert.match(api.resultDetail(report),/10 分/);
 report.sides[0].hits=0;assert.equal(api.resultTitle(report),'答题完成');
 report.sides[0].log=[];assert.equal(api.resultTitle(report),'本次成绩');
});
test('A two-column bank accepts 2 through 5000 different questions plus a heading',()=>{
 const rows=[['题目','正确答案'],...Array.from({length:5000},(_,i)=>['题目'+i,'解答'+i])];
 assert.equal(prepareRows(rows).list.length,5000);
 assert.throws(()=>prepareRows([...rows,['再加一道','答案']]),/5000/);
 assert.equal(prepareRows(rows.slice(0,3)).list.length,2);
 assert.throws(()=>prepareRows(rows.slice(0,2)),/两道/);
});

test('Editing and deleting mixed rows keeps subject labels aligned without changing source units',()=>{
 const d=units[0],original=json(d);
 const edited=api.changeQuestion(d,0,['新题','正确答案','甲','乙','丙','提示'],'国学');
 assert.equal(edited.subjects[0],'国学');
 assert.equal(edited.list[0][5],'提示');
 const copy=api.changeQuestion(edited,edited.list.length,['末题','末答案','','','',''],'地理');
 assert.equal(copy.subjects.at(-1),'地理');
 const indices=new Set([0,33,91]);
 const cut=api.withoutQuestions(copy,indices);
 assert.deepEqual(json(cut.subjects),json(copy.subjects.filter((_,i)=>!indices.has(i))));
 assert.deepEqual(json(cut.list),json(copy.list.filter((_,i)=>!indices.has(i))));
 assert.deepEqual(json(d),original);
 assert.throws(()=>api.changeQuestion(d,0,d.list[1]),/相同题目/);
 assert.throws(()=>api.changeQuestion(d,0,['新题','答案','答案']),/重复选项/);
 assert.throws(()=>api.changeQuestion(d,0,['新题',' ']),/正确答案/);
});
test('Bank removal handles the current bank, the last bank, restoration and a previous local profile',()=>{
 const custom={id:'my_deck',name:'我的试题',list:units[0].list.slice(0,2)};
 const s={decks:[custom],current:custom.id,history:[{score:50}]};
 const {applyDeckChange:change,availableDecks:read}=api;
 assert.equal(read(s).length,units.length+1);
 assert.throws(()=>api.changeQuestion(custom,1,null),/2 道题/);
 const modified={...units[0],name:'新名称'};
 change('mix',modified,s);assert.equal(read(s)[1],modified);
 change(custom.id,null,s);assert.equal(s.current,'mix');
 change('mix',null,s);assert.equal(s.current,units[1].id);
 assert.ok(!read(json(s)).some(d=>d.id==='mix'));
 for(const d of units.slice(1))change(d.id,null,s);
 assert.equal(s.current,'');assert.equal(read(s).length,0);
 change('mix',undefined,s);assert.equal(read(s)[0],units[0]);assert.equal(s.current,'mix');
 assert.deepEqual(s.history,[{score:50}]);
});

test('Custom goal accepts whole numbers, respects pair minimum, and rejects out of range values',()=>{
 for(const v of ['',0,'1.5','-7','4e2','0x20','3题',5001])assert.equal(api.parseGoal(v,'classic'),null);
 assert.equal(api.parseGoal(' １５ ','multi'),15);
 assert.equal(api.parseGoal(1,'pairs'),null);assert.equal(api.parseGoal(2,'pairs'),2);
 assert.equal(api.parseGoal('5000','randomOne'),5000);
 assert.equal(api.validGoal('20'),false);
 const d={list:units[0].list.slice(0,30)},r={goal:15,singleGoal:7,partySize:3};
 for(const mode of ['classic','random','solo','tug','grid'])assert.equal(questionCount(d,r,mode),15);
 assert.equal(questionCount(d,r,'multi'),10);assert.equal(questionCount(d,r,'randomOne'),7);
 assert.equal(questionCount(d,{...r,goal:1},'classic'),1);
 assert.equal(questionCount(d,{...r,goal:1},'pairs'),2);
 assert.equal(questionCount(d,{...r,goal:29},'rush'),29);
 assert.equal(questionCount(d,{...r,goal:35},'pairs'),api.pairPool(d).length);
});
test('Large two-column lessons provide distinct choices and a bounded progress display',()=>{
 const d={list:Array.from({length:5000},(_,i)=>['题干'+i,'答案'+i])};
 const [questions]=drawQuestions(d,questionCount(d,{singleGoal:5000},'randomOne'),'randomOne');
 assert.equal(questions.length,5000);assert.equal(new Set(questions.map(q=>q.prompt)).size,5000);
 for(const q of questions){assert.equal(new Set(q.options).size,4);assert.ok(q.options.includes(q.answer))}
 const long=api.questionProgress(5000,Array(4999));
 assert.equal(long.match(/<i /g).length,3);assert.match(long,/now/);
 assert.equal(api.questionProgress(15,[]).match(/<i /g).length,15);
});

test('NOVA keeps a separate vector emblem and spell for each of the thirty heroes',()=>{
 assert.equal(api.starSigns.length,30);
 assert.equal(new Set(api.starSigns).size,30);
 for(const sign of api.starSigns)assert.ok(source.includes("case '"+sign+"'")||['sprout','bloom'].includes(sign));
});
test('Every shortcut uses the real question limit without changing settings on preview',()=>{
 const source=units[0];
 const previews=api.starts.map(s=>api.planFor({...s,bank:source.id}));
 assert.deepEqual(json(previews.map(p=>p.actual)),[1,4,4,6]);
 assert.equal(previews[1].rules.finish,'score');
 assert.equal(api.planFor({id:'multi',bank:source.id,n:999,size:12}).actual,Math.floor(source.list.length/12));
 for(const n of [0,1,'1.2','1e3',5001,''])assert.equal(api.planFor({id:'pairs',bank:source.id,n}).actual,0);
 assert.equal(api.planFor({id:'multi',bank:'removed',n:5}).actual,0);
});
test('Quick start and old saved shortcuts respect separate pair and multi rules',()=>{
 const previous=api.S.rules;
 try{
  for(const finish of ['first','score'])for(const duelFinish of ['hp','first','score']){
   api.S.rules={...previous,finish,duelFinish};
   for(const id of ['multi','random','classic']){
    const plan=api.planFor({...api.starts[1],id,bank:units[0].id,first:finish!=='first'});
    const selected=id==='multi'?finish:duelFinish;
    assert.equal(plan.rules.finish,finish);
    assert.equal(plan.rules.duelFinish,duelFinish);
    assert.equal(plan.condition.includes('满分'),selected==='first');
    assert.equal(plan.condition.includes('血量'),selected==='hp');
    assert.equal(api.S.rules.finish,finish);
   }
  }
 }finally{api.S.rules=previous}
});
test('Incremental scores match an independent history replay after mistakes, misses and undo',()=>{
 const p={log:[],score:0,chain:0,hits:0,best:0};
 for(let n=1;n<=5000;n++){
  const right=n%8!==1,missed=n%18===5;
  api.recordAnswer(p,{right,missed,gain:right?api.scoreFor(p.hits+1):0});
  if(n%113===0){p.log.pop();api.getScores(p)}
  if(n%97===0||n===5000){
   let hits=0,chain=0,best=0;
   for(const event of p.log)if(!event.missed){if(event.right){hits++;chain++;best=Math.max(best,chain)}else chain=0}
   assert.equal(p.hits,hits);assert.equal(p.chain,chain);assert.equal(p.best,best);
   assert.equal(p.score,(hits+Math.floor(hits/3))*10);
  }
 }
});
test('Sampling never mutates the teacher bank, repeats a question, or keeps an edited card',()=>{
 const list=Array.from({length:5000},(_,i)=>['题'+i,'解'+i]),d={list,tag:'自选'};
 const before=JSON.stringify(list);
 for(const n of [3,6,12,4,7,3]){
  const hands=drawQuestions(d,Math.floor(5000/n),'multi',n),all=hands.flat();
  assert.equal(new Set(all.map(q=>q.prompt)).size,all.length);
  for(const q of all)assert.equal(new Set(q.options).size,4);
 }
 assert.equal(before,JSON.stringify(list));assert.equal(api.pairPool(d),api.pairPool(d));
 const next=api.changeQuestion(d,0,['新题','新答案','','','',''],'自选');
 assert.equal(api.pairPool(next)[0][0].answer,'新答案');
 assert.equal(api.pairPool(d)[0][0].answer,'解0');
 assert.equal(drawQuestions(next,5000,'randomOne')[0].find(q=>q.prompt==='新题').answer,'新答案');
});
test('Solo practice excludes AI mistakes while full review and dual-player practice retain them',()=>{
 const correct={prompt:'学生答对',right:true},wrong={prompt:'对手答错',right:false};
 const solo={mode:'solo',sides:[{log:[correct]},{log:[wrong]}]};
 const index=api.reportIndex(solo);
 assert.equal(index.all.length,2);assert.equal(index.studentErrors,0);
 assert.equal(index.wrong.length,0);assert.equal(api.misses(solo).length,0);
 assert.equal(api.teachingList(solo).length,0);
 const student={prompt:'学生答错',right:false};
 const mixed={mode:'solo',sides:[{log:[correct,student]},solo.sides[1]]};
 assert.deepEqual(json(api.misses(mixed)),[student]);
 assert.deepEqual(json(api.misses({...mixed,mode:'classic'})),[student,wrong]);
});
test('Teacher review merges repeated wrong answers without leaking names or including the AI',()=>{
 const w={prompt:'作者',answer:'甲',chosen:'乙',player:'测试学员',options:['甲','乙','丙','丁']},v={...w,prompt:'新题'};
 const r={mode:'solo',sides:[{log:[v,w,{...w,chosen:'丙'},{...w,missed:true},{...w,right:true}]},{log:[v]}]};
 assert.equal(api.reportIndex(r).studentErrors,3);assert.equal(api.reportIndex(r).all.length,5);
 const data=api.teachingList(r);
 assert.equal(data.length,2);assert.equal(data[0].count,2);assert.deepEqual(Array.from(data[0].choices),['乙','丙']);
 assert.doesNotMatch(JSON.stringify(data),/测试学员/);
});
test('Save format survives changes, deck replacement, undo and new reports using one key',()=>{
 const s={decks:[],unitChanges:{},history:[],teams:[{},{}],rules:{goal:2},current:'mix',music:false};
 const check=()=>assert.deepEqual(JSON.parse(api.classroomJSON(s)),json(s));
 check();
 s.decks.unshift({id:'local',name:'多行"题库',list:[['题一','答案'],['题二','答案二']]});
 s.history.unshift({log:[{prompt:'题一'}]});check();
 s.rules.goal=15;s.teams[0].hero='nova03';s.history.unshift({log:[{prompt:'题二'}]});check();
 const d=s.decks[0];api.applyDeckChange('local',{...d,name:'新版'},s);check();
 api.applyDeckChange('local',d,s);api.applyDeckChange('mix',null,s);check();
 api.applyDeckChange('mix',undefined,s);s.history=[];check();
});

test('Workbook code is inert at startup and supports only Excel filename suffixes',()=>{
 assert.match(html,/<script id="sheet" type="text\/plain">/);
 assert.match(html,/worker-src blob:/);
 assert.ok(html.includes('connect-src '+(sourceBuild?"'self'":"'none'")));
 for(const ext of ['.xls','.XLSX','.Xls'])assert(api.workbookFile('练习题'+ext));
 for(const name of ['x.csv','xlsx.csv','xxlsx','x.xlsx.json'])assert(!api.workbookFile(name));
});

test('Refined searches retain row numbers across pagination, reset and bank replacement',()=>{
 const list=Array.from({length:5000},(_,i)=>['复习第'+i+'题','知识点 '+i]);
 const d={list},subset=api.matchingRows(d,'复习第49');
 assert.equal(subset.length,111);
 assert.equal(api.matchingRows(d,'复习第49'),subset);
 assert.deepEqual(json(api.matchingRows(d,'复习第4999')),[4999]);
 assert.equal(api.matchingRows(d,'复习第49').length,111);
 assert.equal(api.matchingRows(d,''),null);
 assert.deepEqual(json(api.matchingRows(d,'知识点 4960')),[4960]);
 const changed={list:d.list.slice()};changed.list[4960]=['复习第4960题','新答案'];
 assert.deepEqual(json(api.matchingRows(changed,'知识点 4960')),[]);
 assert.deepEqual(json(api.matchingRows(changed,'新答案')),[4960]);
});

test('Matching only samples the required prefix and never mutates original cards',()=>{
 const d={list:Array.from({length:5000},(_,i)=>['问题'+i,'答案'+i])};
 const pool=api.pairPool(d),saved=pool.slice();
 for(const n of [1,2,3,4]){
  const all=api.drawPairs(d,6,n).flat();
  assert.equal(new Set(all.map(q=>q.answer)).size,n*6);
 }
 assert(pool.every((group,i)=>group===saved[i]));
 const small={list:d.list.slice(0,5)};
 for(const hand of api.drawPairs(small,4,4))assert.equal(new Set(hand.map(q=>q.answer)).size,4);
 const changed={list:[['甲','A'],['乙','B']]};
 assert.deepEqual(api.drawPairs(changed,2,1)[0].map(q=>q.answer).sort().join(','),'A,B');
});

test('Rapid roll animation samples one or two different names without altering attendance',()=>{
 const names=Object.freeze(['甲','乙','丙','丁']);
 for(let i=0;i<90;i++){
  const pair=api.sampleNames(names,2);
  assert.equal(pair.length,2);assert.notEqual(pair[0],pair[1]);
  assert(pair.every(x=>names.includes(x)));
  assert.equal(api.sampleNames(names,1).length,1);
 }
});

test('Rush attempt counter survives undo and agrees with legacy logs',()=>{
 const p={log:[],unclaimed:0,hits:0,score:0,chain:0,best:0};
 for(const q of [{right:true,gain:10},{missed:true},{right:false,gain:0},{missed:true}]){
  api.recordAnswer(p,q);
  assert.equal(api.attempts(p),api.attempts({log:p.log}));
 }
 p.log.pop();api.getScores(p);assert.equal(p.unclaimed,1);assert.equal(api.attempts(p),2);
 p.log.splice(1);api.getScores(p);assert.equal(p.unclaimed,0);assert.equal(api.attempts(p),1);
});

test('Export includes every page, skips lost races and retains student and team columns',()=>{
 const log=Array.from({length:600},(_,i)=>({right:true,prompt:'题'+i,chosen:'正确',answer:'正确',gain:10,player:'同学甲',missed:i===14}));
 const side={log,name:'甲队',hits:599,best:598,score:5990};
 const r={mode:'randomOne',name:'课堂',seconds:12,date:1,goal:600,sides:[side],objective:{}};
 const rows=Array.from(api.reportRows(r));
 assert.equal(rows[0].length,12);assert.equal(rows[1].length,12);
 assert.equal(rows[3].length,9);assert.equal(rows.length,603);assert.equal(rows.at(-1)[3],'题599');
 assert.equal(rows[4][0],'同学甲');assert(!rows.some(row=>row.includes('题14')));
 r.mode='pairs';r.sides.push({...side,name:'乙队'});r.first=1;r.finish='pairs';
 const multi=Array.from(api.reportRows(r));
 assert.equal(multi[0].at(-1),'配错次数');assert.equal(multi[1].at(-1),0);
 assert.equal(multi[1].length,15);assert.equal(multi.at(-1)[0],'乙队');
 assert.equal(multi.length,5+599*2);
});

test('Bulk validation handles duplicate prompts, normalised answers and incomplete choices',()=>{
 const {list,skipped}=api.prepareRows([['Ａ','一'],['a','一'],['B','二'],['A','一']]);
 assert.equal(list.length,3);assert.equal(skipped,1);
 assert.throws(()=>api.prepareRows([['Ａ','一'],['A','二']]),/同名题/);
 assert.throws(()=>api.prepareRows([['甲','B','Ｂ'],['乙','A']]),/重复选项/);
 assert.throws(()=>api.prepareRows([['甲','Ａ'],['乙','A','b']]),/答案全部相同/);
 assert.equal(api.prepareRows([['甲','Ａ'],['乙','a','b']]).list.length,2);
 assert.equal(api.prepareRows([['甲','Ａ','b'],['乙','a','c']]).list.length,2);
});

test('Full-body costumes resolve every real hero and all six uploaded hero types',()=>{
 const {actors,starters}=api;
 const cast=starters.map(actors.design);
 assert.deepEqual(json(cast.map(d=>d.id)),Array.from({length:30},(_,i)=>i));
 assert.equal(new Set(cast.map(d=>d.gear+d.coat+d.hair)).size,30);
 for(const d of cast)assert.equal(d.k.name,starters[d.id].spell);
 for(let kit=0;kit<6;kit++)assert.equal(actors.design({img:'uploaded',kit}).k.name,kits[kit].name);
});

test('Arm and leg joints respect both bone lengths at rest and beyond reach',()=>{
 const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6);
 for(const [a,b] of [[33,32],[47,48]])for(const bend of [-1,1]){
  for(const [x,y] of [[0,-80],[100,0],[12,-78],[-35,10],[-90,-111],[0,0]]){
   const [elbowX,elbowY,tipX,tipY]=api.actors.joint(0,0,x,y,a,b,bend);
   near(Math.hypot(elbowX,elbowY),a);
   near(Math.hypot(elbowX-tipX,elbowY-tipY),b);
   if(Math.hypot(x,y)>2&&Math.hypot(x,y)<a+b-1){near(tipX,x);near(tipY,y)}
  }
 }
});


test('The combat cue follows play and practice, with both tracks in the offline file',()=>{
 for(const v of ['arena','dojo'])assert.equal(api.viewCombat(v),true);
 for(const v of ['cover','modes','home','party','result'])assert.equal(api.viewCombat(v),false);
 for(const name of ['skyward','ignite']){
  const bytes=fs.readFileSync(path.join(root,'src',name+'.mp3'));
  assert.ok(bytes.length>10000&&html.includes(bytes.toString('base64')));
 }
});

test('Offline 3D effects are packaged once with the complete engine and license',()=>{
 const src=fs.readFileSync(path.join(root,'src/storm.min.js'),'utf8').replace(/\r\n/g,'\n');
 const bundled=source.replace(/\r\n/g,'\n');
 assert.ok(bundled.includes(src));assert.equal(bundled.indexOf(src),bundled.lastIndexOf(src));
 assert.ok(html.includes('2010-2025 three.js authors'));
});

test('Portrait warm-up shares CSS images, decodes one at a time and drops stale requests',async()=>{
 const idleJobs=[],images=[],rules=[],blobs=[];
 class Image{
  decode(){images.push(this);return images.length===1?Promise.reject(Error('decode')):Promise.resolve()}
 }
 const w={Image,requestIdleCallback:fn=>idleJobs.push(fn)};
 const document={styleSheets:[{cssRules:rules,insertRule:rule=>rules.push(rule)}]};
 const portraits=Object.fromEntries(['nova00','nova01','nova02'].map(id=>[id,'data:image/webp;base64,'+fs.readFileSync(path.join(root,'src/art',id+'.webp')).toString('base64')]));
 const code=fs.readFileSync(path.join(root,'src/resources.js'),'utf8').replace('@ARTWORK@',JSON.stringify(portraits));
 const URL={createObjectURL:blob=>{blobs.push(blob);return `blob:hero${rules.length}`}};
 const warm=vm.runInNewContext(code+'\ninstallArtwork();warmArtwork',{...w,window:w,document,atob,Blob,URL});
 warm(['nova00','nova01']);assert.equal(images.length,0);
 idleJobs.shift()();assert.equal(idleJobs.length,0);
 warm(['unknown','nova02','nova02']);
 await Promise.resolve();
 idleJobs.shift()();await Promise.resolve();
 assert.deepEqual(images.map(pic=>pic.src),['blob:hero0','blob:hero2']);
 assert.ok(images.every(pic=>pic.decoding==='async'&&rules.some(rule=>rule.includes(pic.src))));
 for(const [i,url] of Object.values(portraits).entries()){
  assert.equal(Buffer.from(await blobs[i].arrayBuffer()).toString('base64'),url.split(',')[1]);
 }
 assert.equal(idleJobs.length,1);idleJobs.shift()();assert.equal(idleJobs.length,0);
});

// Simulate both the idle queue and renderer disposal without real-time delays.
function graphicsFixture(){
 const jobs=new Map(),calls=[];
 let time=0;
 const schedule=(fn,delay=0)=>{const id={};jobs.set(id,{fn,at:time+delay});return id};
 const advance=ms=>{
  const end=time+ms;
  for(let i=0;i<30;i++){
   const next=[...jobs].sort((a,b)=>a[1].at-b[1].at)[0];
   if(!next||next[1].at>end){time=end;return}
   const [id,{fn,at}]=next;jobs.delete(id);time=at;fn({timeRemaining:()=>10});
  }
  assert.fail('warm-up kept rescheduling');
 };
 const canvas={addEventListener:idle,remove:idle,getContext:()=>({})};
 const w={WebGL2RenderingContext:true,requestIdleCallback:fn=>schedule(fn),setTimeout:schedule,clearTimeout:id=>jobs.delete(id)};
 const env={...w,window:w,document:{createElement:()=>canvas},screen:'home',S:{rules:{stageStyle:'ring'}},lowFX:()=>false,
  idxList:n=>Array.from({length:n},(_,i)=>i),
  loadStorm:()=>{calls.push('load');return ()=>({prepare:()=>calls.push('prepare'),dispose:()=>calls.push('dispose')})}};
 const cinema=vm.runInNewContext(fs.readFileSync(path.join(root,'src/cinema.js'),'utf8')+'\ncinema',env);
 const mount=()=>cinema.hardwareFor({root:{insertBefore:el=>assert.equal(el,canvas)},canvas:{}});
 return {env,cinema,mount,advance,calls};
}
test('The precompiled renderer survives mounting, then releases after the last match',()=>{
 const {cinema,mount,advance,calls}=graphicsFixture();
 cinema.warm();cinema.warm();assert.deepEqual(calls,[]);
 advance(5000);assert.deepEqual(calls,['load','prepare']);
 const ready=mount();assert.ok(ready);
 advance(30000);assert.equal(mount(),ready);assert.deepEqual(calls,['load','prepare']);
 cinema.detach();advance(30000);assert.deepEqual(calls,['load','prepare','dispose']);
});
test('Starting before idle work finishes still mounts the 3D renderer exactly once',()=>{
 const {cinema,mount,advance,calls}=graphicsFixture();
 cinema.warm();assert.ok(mount());advance(30000);
 assert.deepEqual(calls,['load','prepare']);
});
test('Leaving hero selection cancels pending GPU work without affecting a later match',()=>{
 const {env,cinema,mount,advance,calls}=graphicsFixture();
 cinema.warm();env.screen='party';advance(5000);assert.deepEqual(calls,[]);
 env.screen='arena';assert.ok(mount());assert.deepEqual(calls,['load','prepare']);
});
test('Missing idle scheduling still allows full 3D, while an unavailable GPU keeps the canvas fallback',()=>{
 const active=graphicsFixture();
 delete active.env.window.requestIdleCallback;
 active.cinema.warm();assert.ok(active.mount());assert.deepEqual(active.calls,['load','prepare']);
 const fallback=graphicsFixture();
 fallback.env.document.createElement=()=>({getContext:()=>null});
 fallback.cinema.warm();fallback.advance(5000);assert.equal(fallback.mount(),undefined);
 assert.ok(!fallback.calls.includes('prepare'));
});

test('Relay lessons preserve both rules and team sizes, old lessons still use shared heroes',()=>{
 assert.equal(api.defaultRules.relayRule,'hp');
 assert.equal(api.courseRules({}).relayRule,'classic');
 assert.equal(api.courseRules({relayRule:'unknown'}).relayRule,'classic');
 for(const relayRule of ['hp','classic'])for(const relaySize of [0,2,3,5])for(const relayHelp of [false,true])for(const relayChest of [false,true]){
  const rules=api.courseRules({relayRule,relaySize,relayHelp,relayChest});
  assert.deepEqual([rules.relayRule,rules.relaySize,rules.relayHelp,rules.relayChest],[relayRule,relaySize,relayHelp,relayChest]);
 }
 const invalid=api.courseRules({relaySize:4,relayHelp:'false',relayChest:0});
 assert.deepEqual([invalid.relaySize,invalid.relayHelp,invalid.relayChest],[3,true,true]);
});
test('JSON lessons restore independent BOSS, team and single goals without changing local animation settings',()=>{
 const prev=api.S.motion;
 try{
  for(const motion of ['lite','full']){
   api.S.motion=motion;
   for(const bossLevel of [0,1,2]){
    const input={goal:13,singleGoal:3,bossGoal:21,bossLevel,partySize:12,timer:0,stageStyle:'legacy',effects:motion==='lite',cutin:false};
    const restored=api.courseRules(JSON.parse(JSON.stringify(input)));
    assert.equal(restored.bossLevel,bossLevel);
    assert.equal(restored.bossGoal,21);
    assert.equal(questionCount(units[0],restored,'boss'),21);
    assert.equal(questionCount({list:[1,2]},restored,'boss'),2);
    assert.equal(restored.goal,13);assert.equal(restored.singleGoal,3);
    assert.equal(restored.timer,0);assert.equal(restored.partySize,12);
    assert.equal(restored.stageStyle,'ring');assert.equal(restored.effects,motion==='full');
    assert.equal('cutin' in restored,false);
   }
  }
  for(const r of [{},{bossGoal:0,bossLevel:3},{bossGoal:5001,bossLevel:-1},{bossGoal:2.5,bossLevel:'2'}]){
   const rules=api.courseRules(r);
   assert.equal(rules.bossGoal,10);assert.equal(rules.bossLevel,1);
  }
 }finally{api.S.motion=prev}
});
test('A class expedition uses one queue, its own goal and a winnable boss at every difficulty',()=>{
 assert.equal(api.modes.length,8);assert.equal(api.canRace('boss'),false);
 assert.equal(questionCount(units[0],{goal:1},'boss'),10);
 for(const n of [1,2,3,4,5,8,10,15,29,63]){
  const d=units.find(d=>d.list.length>=n);
  const hands=drawQuestions(d,n,'boss');assert.equal(hands.length,1);assert.equal(hands[0].length,n);
  for(const level of [0,1,2]){
   const max=api.bossMax(n,level),b={max,left:max,hero:api.starters[0]};
   for(let j=0;j<n&&b.left;j++){
    const hit=api.bossStrike(b,j,true);
    assert.ok(hit.damage>0&&hit.damage<=b.left);b.left-=hit.damage;
   }
   assert.equal(b.left,0);
  }
 }
 const b={max:100,left:100,hero:api.starters[0]};
 assert.deepEqual([0,2,4,14].map(n=>api.bossStrike(b,n,true).action),['normal','ultimate','assist','assist']);
 assert.equal(api.bossStrike(b,2,false).action,'counter');
 assert.equal(api.bossStrike({...b,left:10},1,true).action,'finish');
 assert.equal(api.canAnswer({mode:'boss',phase:'think'},{until:null}),false);
});
test('Boss attendance persists between rounds, filters absences and restarts on roster edits',()=>{
 const state=api.S,prev={classes:state.classes,bossProgress:state.bossProgress};
 try{
  for(const n of [1,2,5,60,200]){
   const people=Array.from({length:n},(_,i)=>'成员'+i);
   const c={id:'test'+n,people,progress:{absent:n>2?people[1]:''}};
   state.classes=[c];state.bossProgress=[];
   const size=n>2?n-1:n,seen=new Set();
   for(let i=0;i<size;i++){
    const roll=api.bossRoster(c),pick=api.bossDraw(roll);
    if(n>2)assert.notEqual(pick,1);
    assert.ok(!seen.has(pick));seen.add(pick);
    if(n>1)assert.notEqual(api.bossDraw(roll,pick),pick);
    api.bossCommit({roll,pick});
   }
   const round=api.bossRoster(c),next=api.bossDraw(round);
   if(n>1)assert.notEqual(next,round.last);
   api.bossCommit({roll:round,pick:next});
   assert.equal(api.bossRoster(c).used.length,1);
   assert.ok(!JSON.stringify(state.bossProgress).includes('成员'));
   people[0]='转学生';assert.equal(api.bossRoster(c).used.length,0);
  }
  assert.equal(api.bossDraw(api.bossRoster(null)),-1);
 }finally{Object.assign(state,prev)}
});
test('Expedition card slots are distinct, contain no visible names, and shrink with the available pool',()=>{
 const c={id:'deck',people:['初一甲','初一乙','初一丙','缺席同学'],progress:{absent:'缺席同学'}};
 const roll=api.bossRoster(c,{}),original=json(roll.eligible);
 for(let n=3;n>0;n--){
  const cards=api.bossDeal(roll);
  assert.equal(cards.length,n);
  assert.equal(new Set(cards).size,n);
  const html=api.bossCallButtons({phase:'think',boss:{c,cards,roll}});
  assert.equal((html.match(/class="expCard"/g)||[]).length,n);
  assert.doesNotMatch(html,/初一|缺席同学/);
  assert.deepEqual(json(roll.eligible),original);
  roll.used.push(cards[0]);
 }
});
test('Boss draw slows down, stays within the current pool and never consumes a turn',()=>{
 const r={eligible:[0,2,3,4,5],used:[0],last:0},beats=api.bossBeats;
 const ms=beats.reduce((sum,d)=>sum+d,0);
 assert.ok(ms>=2000&&ms<=3000&&beats.at(-1)>beats[0]);
 assert.equal(api.canAnswer({mode:'boss',phase:'drawing'},{until:null}),false);
 for(let i=0;i<20;i++){
  const rows=api.bossDeal(r,3);
  assert.equal(rows.length,3);assert.equal(new Set(rows).size,3);
  assert.ok(rows.every((id,j)=>[2,4,5].includes(id)&&id!==rows[j-1]));
 }
 assert.deepEqual(r.used,[0]);
 assert.deepEqual(json(api.bossDeal({...r,used:[0,2,3,4]})),[5]);
 assert.deepEqual(json(api.bossDeal(api.bossRoster(null))),[]);
 assert.ok(!api.bossDeal({...r,used:r.eligible}).includes(0));
});
test('Expedition shares numeric attendance with PK, with independent turns and stable indices',()=>{
 const state={classes:[]};
 const basic=api.bossClass(state,'auto');
 assert.equal(basic.people.length,40);
 assert.equal(basic.people[0],'1 号');assert.equal(basic.people.at(-1),'40 号');
 state.roll={type:'id',first:2,last:3,used:['2 号']};
 const legacy=api.bossClass(state,'auto');
 assert.deepEqual(json(legacy.people),['2 号','3 号']);
 assert.deepEqual(json(api.bossRoster(legacy,state).used),[]);
 state.classes=[{id:'alpha',people:['同学甲'],label:'一班'}];
 assert.equal(api.bossClass(state,'auto').id,'alpha');
 assert.equal(api.bossClass(state,'manual'),null);
 state.numberRange={first:5,last:45,absent:'7、9、13-15'};
 const c=api.bossClass(state,'numbers'),roll=api.bossRoster(c,state);
 assert.equal(roll.absent,5);assert.equal(roll.eligible.length,36);
 assert.equal(c.people[40],'45 号');
 const rows=api.bossCandidates({c,roll,pick:-1});
 assert.equal(rows.at(-1).pick,40);assert.ok(!rows.some(r=>r.name==='7 号'));
 state.bossProgress=[{id:c.id,stamp:roll.stamp,used:[40],last:40}];
 state.numberRange.absent='';
 assert.deepEqual(json(api.bossRoster(api.bossClass(state,'numbers'),state).used),[40]);
 assert.equal(api.bossRoster(state.classes[0],state).used.length,0);
 for(const settings of [{first:1,last:201},{first:1,last:5,absent:'1-5'},{first:2,last:3,absent:'1'}]){
  assert.throws(()=>api.bossNumberClass(settings));
 }
 assert.equal(api.bossNumberClass({first:8,last:8}).people.length,1);
 assert.equal(api.bossNumberClass({first:1,last:200}).people.length,200);
});
test('Changing the numeric start or marking a pupil absent never transfers their expedition turn to another number',()=>{
 const state=api.S,prev=state.bossProgress;
 try{
  state.bossProgress=[];
  const roster=(first,absent='')=>api.bossRoster(api.bossNumberClass({first,last:16,absent}));
  api.bossCommit({roll:roster(5),pick:4});
  const shifted=roster(7);
  assert.deepEqual(json(shifted.used),[2]);
  assert.equal(shifted.last,2);
  const away=roster(7,'9');assert.deepEqual(json(away.used),[]);
  api.bossCommit({roll:away,pick:3});
  assert.deepEqual(json(roster(8).used).sort(),[1,2]);
  assert.deepEqual(json(roster(11).used),[]);
 }finally{state.bossProgress=prev}
});
test('Boss manual call disappears when answering and replacement requires a second student',()=>{
 const controls=(phase,c)=>api.bossCallButtons({phase,boss:{c,roll:api.bossRoster(c,{})}});
 assert.match(controls('think',null),/开始作答/);
 assert.equal(controls('answer',null),'');
 const c={id:'one',people:['甲','乙'],progress:{absent:'乙'}};
 assert.match(controls('think',c),/data-do="bossCall"/);
 assert.equal(controls('answer',c),'');
 const change=controls('answer',{...c,progress:{}});
 assert.match(change,/data-do="bossChange"/);assert.match(change,/data-do="bossChoose"/);
 assert.doesNotMatch(change,/data-do="bossCall"/);
});
test('Boss manual picks retain class positions and share the random attendance round',()=>{
 const state=api.S,prior={classes:state.classes,bossProgress:state.bossProgress};
 try{
  const c={id:'manual',people:['甲','乙','丙','丁'],progress:{absent:'乙'}};
  state.classes=[c];state.bossProgress=[];
  const roll=api.bossRoster(c,{classes:[c]}),b={c,roll,pick:2};
  assert.deepEqual(json(api.bossCandidates(b)),[
   {pick:0,name:'甲',tag:''},{pick:2,name:'丙',tag:'当前作答'},{pick:3,name:'丁',tag:''}
  ]);
  assert.equal(roll.used.length,0);
  api.bossCommit(b);api.bossCommit(b);
  b.pick=0;
  assert.equal(api.bossCandidates(b)[1].tag,'已上场');
  assert.deepEqual(json(roll.used),[2]);
  api.bossCommit(b);assert.equal(api.bossDraw(roll),3);
  b.pick=3;api.bossCommit(b);b.pick=-1;
  assert.ok(api.bossCandidates(b).every(row=>!row.tag));
  assert.deepEqual(json(api.bossCandidates({roll:api.bossRoster(null),c:null,pick:-1})),[]);
 }finally{Object.assign(state,prior)}
});
test('Class reports count actual specials, assists and unique players, and exclude skipped answers',()=>{
 const log=['normal','ultimate','assist','counter','finish'].map((action,i)=>({action,player:'P'+i%2,right:i!==3,damage:i===3?0:10,heroName:'深潜'}));
 log.push({missed:true});
 const side={name:'测试班',log,hits:4,unclaimed:1,best:3,score:40};
 const objective=api.bossObjective({boss:{max:40,left:0,level:1},sides:[side]});
 assert.deepEqual(json(objective),{max:40,left:0,level:1,combos:2,ults:1,participants:2});
 const report={mode:'boss',finish:'boss',date:0,objective,sides:[side]};
 assert.equal(api.outcome(report),'all');assert.equal(api.reportIndex(report).wrong.length,1);
 const csv=Array.from(api.reportRows(report));assert.equal(csv.length,9);assert.equal(csv[1][9],2);
 assert.equal(csv[4][8],'深潜');assert.equal(csv[7][9],'沧泷反击');
});
test('All 30 fighters have a distinct combined attack sequence and finite motion across both attacks',()=>{
 const sets=new Set();
 for(const h of api.starters){
  const a=api.arcade.build(h,0),sequence=[];a.attacks=1;
  for(const ult of [false,true]){
   a.move={ult,impact:ult?.647:.49};
   for(let j=0;j<=40;j++){
    a.p=j/40;a.y=240;a.drive=0;
    api.heroMotion.travel({floor:240,body:180},a);
    const id=api.arcade.frame(a);
    assert.ok(Number.isInteger(id)&&id>=0&&id<=12);
    assert.ok(Number.isFinite(a.y+a.drive));sequence.push(id);
   }
  }
  sets.add(sequence.join());
 }
 assert.equal(sets.size,30);
});

test('Ring costume anchors cover both atlases, including combo and reaction poses',()=>{
 for(const female of [false,true]){
  const frames=Array.from({length:13},()=>[0,0,0,0,0,0]);
  for(let id=0;id<frames.length;id++){
   const points=api.arcade.anchors({female,frames},id);
   assert.equal(points.length,20);
   assert.ok(points.every(Number.isFinite));
   for(const k of [10,14]){
    const distance=Math.hypot(points[k+2]-points[k],points[k+3]-points[k+1]);
    assert.ok(distance>9&&distance<90);
    if(id===0)assert.ok(points[k+3]>points[k+1]);
   }
  }
 }
});
test('Bamboo archer plants the bow before either release and keeps the grip through impact',()=>{
 const a=api.arcade.build(api.starters[24],0);
 for(const ult of [false,true]){
  a.move={ult};
  for(const p of (ult?[.275,.31,.647]:[.218,.49])){
   a.p=p;assert.equal(api.arcade.frame(a),3);
  }
  a.p=.99;assert.equal(api.arcade.frame(a),0);
 }
});

test('Ring melee reaches the opponent, ranged footwork stays local and both return to rest',()=>{
 for(const w of [410,1366,2560]){
  const stage={w,body:Math.min(230,w*.275),floor:330,base:w*.25};
  for(const hero of api.starters){
   const a=api.arcade.build(hero,0);
   for(const ult of [false,true]){
    if(ult&&[0,8,25].includes(a.d.id))continue;
    const h=ult?.647:.49;
    a.attacks=1;a.move={ult,impact:h};
    for(const p of [0,h,1]){
     a.p=p;api.heroMotion.travel(stage,a);
     if(p!==h){
      assert.ok(Math.abs(a.drive)<1e-8&&Math.abs(a.y-stage.floor)<1e-7);
     }else if(api.heroMotion.closeRange(a)){
      assert.equal(a.drive,1);
      if([4,20,22,26].includes(a.d.id))assert.equal(a.y,stage.floor);
     }else assert.ok(a.drive*(w-2*stage.base)<stage.body*.5);
    }
   }
  }
 }
});
test('Warm-up covers both attacks, the ultimate, guard and recovery without filling every atlas slot',()=>{
 let count=0;
 for(const hero of api.starters){
  const a=api.arcade.build(hero,0),plan=api.arcade.poses(a);
  count+=plan.length;
  assert.equal(plan[0],api.arcade.frame(a));
  assert.equal(new Set(plan).size,plan.length);
  for(const pose of [1,6,7,9])assert.ok(plan.includes(pose));
  for(const attacks of [1,2,3]){
   a.attacks=attacks;
   const ult=attacks===3;
   a.move={ult,impact:ult?.647:.49};
   for(let j=0;j<=100;j++){
    a.p=j/100;a.drive=0;
    api.heroMotion.travel({floor:240,body:180},a);
    assert.ok(plan.includes(api.arcade.frame(a)),hero.name+' '+api.arcade.frame(a));
   }
  }
 }
 assert.ok(count<api.starters.length*11);
});
test('Rivergate is the default and all full-resolution stage sheets are lossless and offline',()=>{
 assert.equal(api.defaultRules.stageStyle,'ring');
 assert.equal(typeof api.ringStage.paint,'function');
 for(const key of ['terrace','crimson','azure','duel','momentum']){
  const master=fs.readFileSync(path.join(root,'src/ring',key+'.png'));
  const data=fs.readFileSync(path.join(root,'src/ring',key+'.webp'));
  assert.ok(master.readUInt32BE(16)>=1200);
  assert.equal(data.toString('ascii',8,16),'WEBPVP8L');
  assert.equal((data.readUInt32LE(21)&16383)+1,master.readUInt32BE(16));
  assert.equal(((data.readUInt32LE(21)>>>14)&16383)+1,master.readUInt32BE(20));
  const token=data.toString('base64');
  assert.ok(html.includes('id="art-'+key+'">data:image/webp;base64,'+token));
  assert.equal(html.indexOf(token),html.lastIndexOf(token));assert.ok(!source.includes(token));
 }
});
test('All heroes keep their signature or rotate through different skills on the same side',()=>{
 const fixed=new Map([['nova00',1],['nova25',2],['nova08',3]]);
 const s={demo:false,units:[0,1].map(i=>({hero:api.starters[i],n:0,combo:{naturalWidth:1}}))};
 let at=0;
 const cast=(i,ult=true)=>{
  const m=s.units[i].move={at,life:1350,ult};
  api.ringStage.start(s,i,m);
  return m;
 };
 for(const h of api.starters){
  s.units[0].hero=h;
  let last=0;
  for(let n=0;n<12;n++){
   at+=2000;
   const move=cast(0);
   assert.equal(move.impact,.647);
   assert.ok([1,2,3].includes(move.style));
   if(fixed.has(h.id))assert.equal(move.style,fixed.get(h.id));
   else assert.notEqual(move.style,last);
   last=move.style;
  }
  const basic=cast(0,false);
  assert.equal(basic.style,undefined);assert.equal(basic.impact,.49);
 }
});
test('Simultaneous casts respect fixed moves in either order and avoid the preceding random move',()=>{
 const other=api.starters.find(h=>h.id==='nova03');
 for(const [id,style] of [['nova00',1],['nova25',2],['nova08',3]]){
  const s={demo:false,units:[other,api.starters.find(h=>h.id===id)].map(hero=>({hero,n:0}))};
  let last=0;
  for(let n=0;n<24;n++){
   for(const i of n%2?[0,1]:[1,0]){
    const m=s.units[i].move={at:2000*n,life:1350,ult:true};
    api.ringStage.start(s,i,m);
   }
   const [a,b]=s.units.map(u=>u.move.style);
   assert.equal(b,style);assert.notEqual(a,style);assert.notEqual(a,last);last=a;
  }
 }
 assert.ok(!source.includes('swapArena'));
 assert.ok(!source.includes("['art','原画']"));
});
test('Each streak maps to one local call and never indexes the results cue',()=>{
 assert.deepEqual([0,1,2,3,4,5,6,7,8,9,10,11,15].map(api.rally.streak),[0,1,2,3,4,5,6,7,8,9,10,6,10]);
 const dir=path.join(root,'src/ring/voices');
 for(let i=0;i<=16;i++){
  const data=fs.readFileSync(path.join(dir,String(i).padStart(3,'0')+'.mp3'));
  assert.ok(data.byteLength>4000);
  assert.ok(mediaNodes.get('art-calls-'+i)?.textContent===data.toString('base64'));
 }
});

test('Preassigned groups follow row order, including duplicate names with different numbers',()=>{
 for(const header of ['小组','组别','队名','分组','小组（选填）','所属小组','Group','Team']){
  const data=[['三年级'],['姓名',header,'学号'],['林','蓝','03'],['林','红','01'],['何','蓝','02'],['何','蓝','02']];
  const cols=api.detectRoster(data),r=api.rosterPreview(data,cols);
  assert.equal(cols.group,1);assert.equal(r.duplicates,1);assert.deepEqual(json(r.issues),[]);
  assert.deepEqual(json(r.fixedGroups),[{name:'蓝',members:['林·03','何']},{name:'红',members:['林·01']}]);
  assert.equal(api.rosterPreview(data,{...cols,group:-1}).fixedGroups,undefined);
 }
});
test('Empty group columns are optional. Conflicting or incomplete assignments point to the source row',()=>{
 const scan=names=>{const rows=[['姓名','小组'],...names];return api.rosterPreview(rows,api.detectRoster(rows))};
 assert.equal(scan([['甲',''],['乙','']]).fixedGroups,undefined);
 assert.match(scan([['甲','蓝'],['乙','']]).issues[0],/第 3 行缺少小组/);
 assert.match(scan([['甲','蓝'],['乙','红'],['甲','红']]).issues[0],/第 4 行.*不同组/);
 assert.match(scan([['甲','蓝'],['乙','红'.repeat(11)]]).issues[0],/第 3 行.*小组名称/);
 assert.match(scan([['甲','蓝'],['乙','蓝']]).issues[0],/至少需要 2/);
 assert.equal(scan(Array.from({length:200},(_,i)=>['同学'+i,String(i)])).fixedGroups.length,200);
});
test('Student columns can follow title rows, unrelated columns and leading zero IDs',()=>{
 const data=[['四年级'],[],['班级','电话','其他','','','','学号（选填）','学生姓名'],['甲','123','','','','','005','清风'],['甲','456','','','','','001','清风'],[],['一','','','','','','3','嘉禾'],['一','','','','','','3','嘉禾']];
 const cols=api.detectRoster(data),group=api.rosterPreview(data,cols);
 assert.equal(cols.name,7);assert.equal(cols.num,6);assert.equal(cols.head,2);
 assert.deepEqual(json(group.people),['清风·005','清风·001','嘉禾']);assert.equal(group.duplicates,1);
 assert.equal(group.issues.length,0);assert.equal(group.empty,1);
 const numbered=api.rosterPreview(data,{...cols,showNumbers:true});
 assert.deepEqual(json(numbered.people),['清风·005','清风·001','嘉禾·3']);assert.equal(numbered.duplicates,1);
 const extra=[['姓名','学号'],['小明',''],['小乔','001'],['小林','123456789010']];
 const custom=api.rosterPreview(extra,{...api.detectRoster(extra),showNumbers:true});
 assert.deepEqual(json(custom.people),['小明','小乔·001']);assert.equal(custom.issues.length,1);
});
test('Names without headers, duplicate warnings and one-person or full classes',()=>{
 const scan=rows=>api.rosterPreview(rows,api.detectRoster(rows));
 assert.deepEqual(json(scan([['小北']]).people),['小北']);
 assert.ok(scan([['姓名','学号'],['小北','8'],['小北','']]).issues.length);
 assert.equal(scan([['名字'],['小北'],['小北']]).duplicates,1);
 const names=Array.from({length:201},(_,i)=>['同学'+i]);
 assert.equal(scan(names.slice(0,200)).issues.length,0);
 assert.ok(scan(names).issues.length);assert.ok(scan([['小北，明月']]).issues.length);
});
test('Ultimates leave the arena visible and both extended move sets are offline',()=>{
 assert.equal(api.defaultRules.cutin,undefined);
 assert.ok(!source.includes('奥义释放'));
 assert.ok(!source.includes("row('cutin'"));
 assert.ok(!source.includes('lanePortrait('));
 const token=fs.readFileSync(path.join(root,'src/ring/momentum.webp')).toString('base64');
 assert.ok(html.includes('id="art-momentum">data:image/webp;base64,'+token));
 assert.equal(html.indexOf(token),html.lastIndexOf(token));assert.ok(!source.includes(token));
});

test('Three voiced beats and the final cue fit inside the original unscored countdown',()=>{
 assert.equal(api.introLength,3000);assert.equal(api.introLength-3*api.beatLength,420);
 for(let n=1;n<=150;n++)assert.ok(api.rally.streak(n)<=10);
});

test('A named type column accepts whole answers without reinterpreting older third-column distractors',()=>{
 const header=['题目','正确答案','题型'];
 const rows=[['fēn fēn','纷纷'],['画蛇添（ ）','足'],['12＋8',20],['苹果的英文','apple']].map(r=>[...r,'填空题']);
 const {list}=prepareRows([header,...rows]);
 assert.deepEqual(json(list),rows.map(([q,a])=>[q,String(a),'','','','','填空题','']));
 assert.deepEqual(prepareRows(parseText(asText(list))).list,list);
 assert.deepEqual(prepareRows([api.mixedColumns,...list]).list,list);
 assert.deepEqual(prepareRows([['序号',...header],...rows.map((r,i)=>[i+1,...r])]).list,list);
 assert.deepEqual(prepareRows(parseText([header,...rows].map(r=>r.join(',')).join('\n'))).list,list);
 for(const input of [rows,[['题目','正确答案','干扰项1'],...rows]]){
  const original=prepareRows(input).list;
  assert.equal(original[0][2],'填空题');assert.equal(original[0][6],undefined);
 }
 const review={issues:[]};
 const good=prepareRows([header,['组词','纷、纷','填空题'],['数字','－０.５','填空题'],['混合','a1','填空题'],
  ['不认识','词','填空提'],['多列','词','填空题','说明'],['过长','文'.repeat(17),'填空题'],['错误数字','1.2.3','填空题']],true,true,review);
 assert.deepEqual(json(good.list.map(r=>r[1])),['纷纷','-0.5']);
 assert.deepEqual(review.issues.map(e=>e.line),[4,5,6,7,8]);
 assert.throws(()=>prepareRows([['词','纷纷','','','','','数字填空']],false,true),/数字/);
 assert.throws(()=>prepareRows([['词','纷纷','纷','','','','填空题']],false,true),/重复/);
 assert.throws(()=>prepareRows([['词','apple','拼','','','','填空题']],false,true),/同类/);
});
test('Smart fills generate playable tiles for one and repeated characters and grade on the final pick',()=>{
 const answers=['纷纷','足','20','apple','A','𠮷野','中华人民共和国','abcdefghijklmnop','-0.5','0','12.30'];
 const {list}=prepareRows(answers.map((a,i)=>['第'+i+'题',a,'','','','','填空题']));
 const [left,right]=drawQuestions({list},list.length,'rush');
 assert.deepEqual(left,right);assert.notEqual(left[0].options,right[0].options);
 assert.equal(api.pairPool({list}).length,list.length);
 const root={querySelector:()=>({isConnected:false,nextElementSibling:{}}),querySelectorAll:()=>[]};
 for(const q of left){
  const {answer,options}=q,player={picks:[]},digits=!options.length;
  assert.equal(digits,/^-?\d/.test(answer));
  const expected=[...answer],available=[...options];
  if(!digits)assert.ok(options.length<=16&&options.length>=Math.min(16,expected.length+1));
  for(const [i,ch] of expected.entries()){
   const index=available.indexOf(ch);
   if(!digits){assert.ok(index>=0);available[index]=null}
   const value=api.pickInput(q,player,digits?ch:String(index),root);
   assert.equal(value,i===expected.length-1?answer:undefined,answer+' at '+i);
  }
  assert.ok(api.isRight(q,answer));assert.equal(api.isRight(q,api.soloCompoundAnswer(q,false)),false);
  const wrong=available.filter(Boolean);
  assert.ok(wrong.every(v=>!answer.toLowerCase().includes(v.toLowerCase())));
  assert.equal(new Set(wrong).size,wrong.length);
 }
 const n=left.find(q=>q.answer==='20'),p={picks:[]};
 assert.equal(api.pickInput(n,p,'2',root),undefined);
 assert.equal(api.pickInput(n,p,'1',root),'21');assert.equal(api.isRight(n,'21'),false);
 assert.ok(api.isRight(n,'20.0'));
 const neg=left.find(q=>q.answer==='-0.5'),np={picks:[]};
 assert.equal(api.pickInput(neg,np,'0',root),undefined);
 assert.equal(api.pickInput(neg,np,'.',root),undefined);
 assert.equal(api.pickInput(neg,np,'5',root),undefined);
 assert.equal(api.pickInput(neg,np,'-',root),'-0.5');
 assert.equal(api.isRight({kind:'填空题',answer:'a'.repeat(16),options:Array(16).fill('a')},api.soloCompoundAnswer({kind:'填空题',answer:'a'.repeat(16),options:Array(16).fill('a')},false)),false);
 assert.equal(api.pickInput({...n,kind:'数字填空'},{picks:['2']},'0',root),undefined);
 for(const kind of ['单词拼写','排序题'])assert.equal(api.pickInput({kind,answer:kind==='排序题'?'a、b':'ab',options:['a','b']},{picks:[0]},'1',root),undefined);
});

test('Mixed banks round trip all question kinds, shuffle fairly and grade without leaking the key',()=>{
 const input=[api.mixedColumns,...api.mixedExamples,['试卷','b','','','','','整题截图','图.png']];
 const {list}=prepareRows(input);
 assert.deepEqual(prepareRows(parseText(asText(list))).list,list);
 const [a,b]=drawQuestions({list},list.length,'rush');
 for(const [i,x] of a.entries()){
  assert.deepEqual(x,b[i]);assert.notEqual(x.options,b[i].options);
  assert.ok(api.isRight(x,x.answer));
 }
 const find=kind=>a.find(v=>v.kind===kind);
 const m=find('多选题'),order=find('排序题'),n=find('数字填空');
 assert.ok(api.isRight(m,'4、2'));assert.ok(!api.isRight(m,'2、2'));assert.ok(!api.isRight(m,'2'));
 assert.ok(!api.isRight(order,'3、1、5、7'));assert.notEqual(order.options.join('、'),order.answer);
 assert.ok(api.isRight(n,'4.50'));assert.ok(!api.isRight(n,'4.51'));assert.ok(!api.isRight({...n,answer:'0'},''));
 assert.deepEqual(json(find('整题截图').options),['A','B','C','D']);
 assert.deepEqual(json(find('判断题').options),['对','错']);
 const simple=list.filter(r=>r[6]!=='单词拼写');
 assert.equal(api.pairPool({list:simple}).length,2);
 const pairs=api.pairPool({list});assert.equal(pairs.length,4);
 assert.deepEqual(json(pairs.flat().map(q=>q.answer)),['7','错','doctor','banana']);
});
test('Matching supports whole spelling words, identifies exclusions and keeps the original letter exercise intact',()=>{
 const {list}=prepareRows([api.mixedColumns,...api.mixedExamples.slice(5)]),d={list};
 const before=JSON.stringify(d);assert.equal(api.pairIssue(d),'');
 for(const hand of api.drawPairs(d,2,4)){
  assert.deepEqual(json(hand.map(q=>[q.prompt,q.answer]).sort()),[['医生','doctor'],['香蕉','banana']]);
 }
 assert.equal(JSON.stringify(d),before);
 const word=drawQuestions(d,list.length,'randomOne')[0].find(q=>q.answer==='doctor');
 assert.equal(word.kind,'单词拼写');assert.equal(word.options.filter(c=>c==='o').length,2);
 const issue=rows=>api.pairIssue({list:rows});
 assert.match(issue([['图','A','','','','','','图.jpg']]),/配图/);
 assert.match(issue([['一','12','','','','','数字填空']]),/无图/);
 assert.match(issue([['一','甲']]),/1 道/);
 assert.match(issue([['一','甲'],['一','乙']]),/题目内容重复/);
 assert.equal(issue([['一','abc'],['二','ABC']]),'');
 assert.match(issue([['一','abc'],['二','ａｂｃ']]),/答案只有 1 种/);
});
test('Multi-select grades whole options and preserves a compound distractor in reports and mistake decks',()=>{
 const submit=(q,picks)=>api.pickInput(q,{picks},'ok');
 for(const separator of ['、','|','｜']){
  const distractor='2'+separator+'3';
  const row=['选择质数','2、3',distractor,'6','','','多选题',''];
  const {list}=prepareRows([row,...api.mixedExamples]);
  const q=drawQuestions({list},list.length,'rush')[0].find(x=>x.prompt===row[0]);
  const select=(...options)=>submit(q,options.map(x=>q.options.indexOf(x)));
  const single=select(distractor);
  assert.deepEqual(json(single),[distractor]);
  assert.equal(api.isRight(q,single),false);
  assert.equal(api.isRight(q,select('2')),false);
  assert.equal(api.isRight(q,select('2',distractor)),false);
  assert.equal(api.isRight(q,select('2','3','6')),false);
  assert.equal(api.isRight(q,select('3','2')),true);
  assert.equal(api.chosenText(select('3','2')),'3、2');
  const chosen=api.chosenText(single);
  assert.equal(chosen,'「'+distractor+'」');
  const report={mode:'classic',sides:[{log:[{...q,chosen,right:false}]}]};
  const [lesson]=api.teachingList(report);
  assert.ok(lesson.choices.has(chosen));
  assert.deepEqual(json(lesson.options).sort(),[distractor,'6'].sort());
  const retry={...q,options:[distractor,'6','3','2']};
  assert.equal(api.isRight(q,submit(retry,[0])),false);
  assert.equal(api.isRight(q,submit(retry,[2,3])),true);
 }
 assert.equal(submit({kind:'排序题',options:['乙','甲']},[1,0]),'甲、乙');
 assert.equal(submit({kind:'数字填空'},['-','2','.','3']),'-2.3');
});
test('Spelling and long sequences round-trip, preserve duplicates and consume each tile once',()=>{
 const input=[['医生','doctor','','','','','单词拼写'],['香蕉','banana','e','','','','拼写题'],
  ['从小到大','3、5、5、9、12、18','4','','','','排序题'],['顺序','a、a、b','','','','','排序题']];
 const {list}=prepareRows(input);
 assert.deepEqual(prepareRows(parseText(asText(list))).list,list);
 assert.equal(list[1][6],'单词拼写');
 const [all]=drawQuestions({list},list.length,'rush');
 for(const q of all){
  const letters=q.kind==='单词拼写',target=letters?[...q.answer]:q.answer.split('、');
  assert.notDeepEqual(json(q.options.slice(0,target.length)),target);
  const spare=Array.from(q.options);
  const picks=target.map(x=>{const i=spare.lastIndexOf(x);assert.ok(i>=0);spare[i]=null;return i});
  const result=api.pickInput(q,{picks},'ok');
  assert.equal(result,q.answer);assert.ok(api.isRight(q,result));
  const wrong=[...picks];[wrong[0],wrong[wrong.length-1]]=[wrong.at(-1),wrong[0]];
  assert.equal(api.isRight(q,api.pickInput(q,{picks:wrong},'ok')),false);
  const [lesson]=api.teachingList({mode:'classic',sides:[{log:[{...q,right:false,chosen:'wrong'}]}]});
  assert.deepEqual(json(lesson.options),spare.filter(Boolean));
 }
 const q=all.find(x=>x.answer==='doctor');
 assert.equal(q.options.filter(x=>x==='o').length,2);
 const p={picks:[]},out={},tiles=q.options.map(()=>({firstElementChild:{dataset:{hint:'A'}},classList:{toggle(){}},setAttribute(){}}));
 const root={querySelector:()=>out,querySelectorAll:()=>tiles};
 const use=k=>api.pickInput(q,p,String(k),root),a=q.options.indexOf('o'),b=q.options.lastIndexOf('o');
 use(a);use(b);assert.deepEqual(p.picks,[a,b]);use('undo');assert.deepEqual(p.picks,[a]);
 use(a);assert.deepEqual(p.picks,[]);use(b);use('clear');assert.equal(p.picks.length,0);
});
test('Ordering keeps the count outside the answer and updates it on undo, repeat and clear',()=>{
 const q={kind:'排序题',answer:'3、5、5、9、12、18',options:['5','3','9','18','12','5','4']};
 const markup=api.sequenceMarkup(q.kind,[],q.options,6);
 assert.match(markup,/按顺序点选<\/output><small class="orderCount">已选 0\/6<\/small>/);
 assert.doesNotMatch(api.sequenceMarkup('单词拼写',[],['o','o'],2),/orderCount/);
 const p={picks:[]},out={nextElementSibling:{}},root={querySelector:()=>out,querySelectorAll:()=>[]};
 const use=k=>api.pickInput(q,p,String(k),root);
 for(const key of [0,1,2,3,4,5])use(key);
 assert.equal(out.textContent,'5 → 3 → 9 → 18 → 12 → 5');
 assert.equal(out.nextElementSibling.textContent,'已选 6/6');
 use('undo');assert.equal(out.nextElementSibling.textContent,'已选 5/6');
 use(0);assert.equal(out.textContent,'3 → 9 → 18 → 12');
 use('clear');assert.equal(out.textContent,'按顺序点选');assert.equal(out.nextElementSibling.textContent,'已选 0/6');
});
test('Hidden system scrollbars do not prevent paging, dragging or restoring the bank list',()=>{
 const up={},down={},thumb={style:{},getBoundingClientRect:()=>({top:0,height:36})};
 const track={clientHeight:200,firstElementChild:thumb,setPointerCapture(){},setAttribute(k,v){this[k]=v}};
 const rail={querySelector:()=>track,querySelectorAll:()=>[up,down]};
 const menu={classList:{toggle(){}},nextElementSibling:rail,clientHeight:300,scrollHeight:2100};
 let top=900;const c=api.bindBankScroll(menu,v=>top=v,top);
 assert.equal(rail.hidden,false);assert.equal(track['aria-valuenow'],'50');assert.equal(top,900);
 down.onclick();menu.onscroll();assert.ok(top>900);up.onclick();menu.onscroll();assert.equal(top,900);
 track.onkeydown({key:'Home',preventDefault(){}});menu.onscroll();assert.equal(up.disabled,true);
 track.onpointerdown({button:0,isPrimary:true,pointerId:7,clientY:0,target:thumb});
 track.onpointermove({pointerId:7,clientY:164});menu.onscroll();assert.equal(top,1800);assert.equal(down.disabled,true);
 track.onlostpointercapture();menu.scrollHeight=300;c.refresh();assert.equal(rail.hidden,true);c.dispose();
});
test('Embedded pictures follow the same optional number column as the imported questions',()=>{
 const row=['医生','doctor','','','','','单词拼写','题图.png'];
 assert.equal(api.prepPictureColumn([row]),7);
 assert.equal(api.prepPictureColumn([api.mixedColumns,row]),7);
 assert.equal(api.prepPictureColumn([['题目','A','B','C','D','答案','解析']]),-1);
 for(const heading of ['序号','题号','编号']){
  const rows=[[],[heading,...api.mixedColumns],['1',...row]];
  assert.equal(api.prepPictureColumn(rows),8);
  assert.deepEqual(json(prepareRows(rows,true,true).list[0]),row);
 }
});
test('Sort questions from saved decks and reviews accept the correct tile order for all separators',()=>{
 for(const sep of ['、','|','｜']){
  const answer=['甲','乙','乙'].join(sep),row=['顺序',answer,'丙','','','','排序题'];
  const q=drawQuestions({list:[row]},1,'rush')[0][0];
  const picks=[q.options.indexOf('甲'),q.options.indexOf('乙'),q.options.lastIndexOf('乙')];
  assert.equal(api.isRight(q,api.pickInput(q,{picks},'ok')),true);
  assert.equal(api.isRight(q,api.pickInput(q,{picks:picks.reverse()},'ok')),false);
  assert.equal(api.isRight(q,'甲、乙'),false);
  assert.equal(row[1],answer);
 }
});
test('Solo AI records a full playable sequence on a miss and respects the target length',()=>{
 const {list}=prepareRows([['医生','doctor','x','','','','单词拼写'],['排序','红、蓝、蓝、黄','绿','','','','排序题']]);
 const [hand]=drawQuestions({list},list.length,'rush');
 for(const q of hand){
  const hit=api.soloCompoundAnswer(q,true),miss=api.soloCompoundAnswer(q,false);
  const parts=v=>q.kind==='单词拼写'?[...v]:v.split('、');
  assert.equal(hit,q.answer);assert.equal(api.isRight(q,miss),false);
  assert.deepEqual(parts(miss),json(q.options.slice(0,parts(hit).length)));
 }
 assert.equal(api.soloCompoundAnswer({kind:'数字填空',answer:'0'},false),'1');
 assert.deepEqual(json(api.soloCompoundAnswer({kind:'多选题',answer:'a、b'},true)),['a','b']);
});
test('Sequence limits are independent of multiple choice, including optional extra letters',()=>{
 const row=(answer,extra='',kind='排序题')=>['顺序',answer,extra,'','','',kind];
 const validate=r=>prepareRows([r],false,true).list[0];
 const long=Array.from({length:16},(_,i)=>String(i).repeat(200));
 assert.equal(validate(row(long.join('、')))[1],long.join('、'));
 assert.equal(validate(row('abcdefghijklmnop','','单词拼写'))[1].length,16);
 assert.equal(validate(row('1、2','3'))[2],'3');
 for(const r of [row('a'),row('a、、b'),row(long.join('、'),'x'),row('a、b','x、y'),row('1、2、3、4','5','多选题'),
  ...['abc123','d、o、c','a','abcdefghijklmnopq','go home'].map(x=>row(x,'','单词拼写')),
  row('doctor','o','单词拼写'),row('doctor','xx','单词拼写'),row('abcdefghijklmnop','x','单词拼写')])assert.throws(()=>validate(r));
 assert.equal(validate(row('doctor','O','单词拼写'))[2],'O');
});
test('Reject malformed compound questions and missing pictures, and drop unused image data',()=>{
 const bad=[['1、1','3','多选题'],['1、2','2','多选题'],['0.0.1','','数字填空'],['1、2','2','排序题'],['B','','整题截图'],['X','','判断题']];
 for(const [answer,distractor,kind] of bad)assert.throws(()=>prepareRows([['测',answer,distractor,'','','',kind],...api.mixedExamples]));
 const list=prepareRows([['看图','A','','','','','整题截图','图.png'],['看图','C','','','','','整题截图','图2.png'],...api.mixedExamples]).list;
 const src='data:image/png;base64,AAAA',images={'图.png':src,'图2.png':src,'图3.png':src};
 const d=api.attachImages({id:'art',name:'地图',list},images);
 assert.equal(Object.keys(d.images).length,2);
 assert.throws(()=>api.attachImages({list},{}),/缺少/);
 assert.throws(()=>api.attachImages({list},{...images,'图.png':'data:text/html;base64,AAAA'}));
 const format=require('../desktop/classroom-format.cjs')();
 const copy=JSON.parse(JSON.stringify(format.banksOnly({decks:[d],current:'art',unitChanges:{}})));
 assert.deepEqual(copy.decks[0].images,json(d.images));assert.deepEqual(copy.decks[0].list,json(list));
 const pruned=api.withoutQuestions(d,new Set([0,1]));assert.equal(pruned.images,undefined);
 assert.equal(Object.keys(d.images).length,2);
});
test('Formula markup escapes input, supports nested roots and fractions, and fails closed',()=>{
 assert.match(api.typeset('x^2 + H_2O'),/<sup>2<\/sup>.*<sub>2<\/sub>/);
 assert.match(api.typeset('\\frac{\\sqrt{4}}{2}'),/mFrac.*mRoot/);
 assert.ok(!api.typeset('\\frac{<script>}{2}').includes('<script>'));
 assert.equal(api.typeset('\\sqrt{abc'),'\\sqrt{abc');
 assert.equal(api.prepareDigits()([[[10,10],[10,92]]]),'1');
});

test('Repeated handwriting confirmation ignores a second tap until there is a new stroke',()=>{
 const q={kind:'数字填空',answer:'6'},p={picks:[]};
 let commits=0;
 p.pad={writing:true,commit(){commits++;this.writing=false;p.picks.push('6');return true}};
 api.pickInput(q,p,'write');api.pickInput(q,p,'write');
 assert.equal(commits,1);assert.equal(api.pickInput(q,p,'ok'),'6');
});

test('A screenshot can carry the whole question. Other question kinds and blank answers still require text',()=>{
 const first=['','A','','','','','整题截图','第一页.png'];
 const next=['','b','','','','','截图题','第二页.png'];
 const {list}=prepareRows([first,next]);
 assert.deepEqual(json(list.map(r=>[r[0],r[1],r[7]])),[['看图作答','A','第一页.png'],['看图作答','B','第二页.png']]);
 assert.throws(()=>prepareRows([['','C','','','','','单选题','第三页.png'],first]),/缺少/);
 assert.throws(()=>prepareRows([['','','','','','','整题截图','第三页.png'],first]),/缺少/);
 assert.throws(()=>prepareRows([['','C','','','','','整题截图','第一页.png'],first]),/同名题答案不同/);
});

test('Single-letter scripts and braced labels work in answers and order tiles',()=>{
 assert.equal(api.typeset('F_x + a_n + x^α + F_{net}'),'F<sub>x</sub> + a<sub>n</sub> + x<sup>α</sup> + F<sub>net</sub>');
 for(const v of ['a_b_c','first_name','A_B.png','test_a','_f','a_nice'])assert.equal(api.typeset(v),v);
 assert.match(api.sequenceMarkup('排序题',[0],['F_x'],1),/F<sub>x<\/sub>/);
 assert.ok(!api.typeset('F_{<i>}').includes('<i>'));
});


test('Password export keeps weighted secret prizes and escapes custom strings without adding draw history',()=>{
 const {S}=api,previous={rewards:S.rewards,rewardPublic:S.rewardPublic};
 try{
  S.rewards={win:['</script> & 中奖','</script> & 中奖'],lose:['朗读'],drawn:['不随课件']};S.rewardPublic=false;
  const text=api.protectedLesson(false);
  assert.doesNotMatch(text,/<\/script>|不随课件/);
  const data=JSON.parse(text);
  assert.deepEqual(data.rewards,{win:S.rewards.win,lose:S.rewards.lose});
  assert.equal(data.rewardPublic,false);assert.equal(data.roster,undefined);
 }finally{Object.assign(S,previous)}
});


test('Rush mode marks a zero-attempt opponent inactive and silk CSV exports ranks',()=>{
 const rushReport={mode:'rush',finish:'score',goal:3,seconds:10,date:Date.now(),name:'测试',reason:'答题结束',
  sides:[
   {name:'甲',score:10,hits:1,best:1,log:[{prompt:'1',answer:'a',chosen:'a',right:true,gain:10}]},
   {name:'乙',score:0,hits:0,best:0,log:[{prompt:'1',answer:'a',chosen:'',right:false,gain:0,missed:true}]}
  ]};
 api.prepareStandings(rushReport);
 assert.equal(rushReport.sides[0].inactive,undefined);
 assert.equal(rushReport.sides[1].inactive,true);
 const rushRows=[...api.reportRows(rushReport)];
 assert.equal(rushRows[1][12],1);assert.equal(rushRows[2][12],'');
 const silkReport={mode:'silk',goal:2,seconds:20,date:Date.now(),name:'衣橱',reason:'答题结束',
  sides:[
   {name:'甲',score:20,hits:2,best:2,shows:1,log:[{prompt:'1',answer:'a',chosen:'a',right:true,gain:10}]},
   {name:'乙',score:10,hits:1,best:1,shows:0,log:[{prompt:'1',answer:'a',chosen:'a',right:true,gain:10}]}
  ]};
 const rows=[...api.reportRows(silkReport)];
 assert.equal(rows[0][12],'名次');
 assert.equal(rows[1][12],1);
 assert.equal(rows[2][12],2);
});

test('Custom banks keep case across paste, Excel, append, edit, generated options and quiz lookup',()=>{
 const raw=[['CO','一氧化碳'],['Co','钴'],['US','美国'],['us','我们'],['apple','苹果'],['APPLE','苹果'],['2²','平方'],['22','二十二']];
 const sheet=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(sheet,XLSX.utils.aoa_to_sheet([['题目','答案'],...raw]),'大小写');
 const bytes=XLSX.write(sheet,{type:'array',bookType:'xlsx'});
 const imported=api.readLocalFile({name:'大小写.xlsx'},new Uint8Array(bytes));
 for(const rows of [imported,parseText(asText(raw))]){
  const got=prepareRows(rows);
  assert.equal(got.skipped,0);assert.deepEqual(json(got.list.map(r=>r.slice(0,2))),raw);
 }
 const base=prepareRows([raw[0],raw[2]]).list,review={issues:[],existing:base};
 const append=prepareRows(raw,false,true,review);
 assert.equal(review.issues.length,0);assert.equal(append.skipped,2);assert.equal(append.list.length,6);
 const changed=api.changeQuestion({list:base},2,raw[1]);
 assert.equal(changed.list.length,3);
 assert.deepEqual(json(api.matchingRows(changed,'co','')),[0,2]);
 const d={list:prepareRows([['大写','A'],['小写','a']]).list};
 for(const [q] of drawQuestions(d,1,'classic')){
  assert.deepEqual([...q.options].sort(),['A','a']);
  assert.equal(api.isRight(q,q.answer==='A'?'a':'A'),false);
 }
});

test('Import only skips identical rows and flags conflicting choices and notes for review',()=>{
 const original=['找字母','A','a','B','b','说明'];
 const data=[original,original,['找字母','A','a','B','b','另外的解析'],['找字母','A','x','B','b','说明'],['找字母','a','A','B','b','说明']];
 const review={issues:[]},got=prepareRows(data,false,true,review);
 assert.equal(got.list.length,1);assert.equal(got.skipped,1);
 assert.deepEqual(review.issues.map(x=>x.row),data.slice(2));
 const head=['题目','A','B','C','D','正确答案'];
 const letters=['找小写','A','a','X','x','a'];
 assert.equal(prepareRows([head,letters],true,true).list[0][1],'a');
 const ambiguous=['第三项','x','y','A','z','A'];
 assert.throws(()=>prepareRows([head,ambiguous],true,true),/选项序号/);
 assert.equal(prepareRows([head,[...ambiguous.slice(0,5),'选项C']],true,true).list[0][1],'A');
 assert.equal(prepareRows([[...head.slice(0,5),'正确选项'],letters],true,true).list[0][1],'A');
});

test('Indexed answer text distinguishes element case and exponents, while accepting full-width letters',()=>{
 const header=['题目','A','B','C','D','正确答案'];
 const rows=[['一氧化碳','Co','CO','O₂','Fe','ＣＯ'],['平方','22','2²','4','32','2²']];
 const {list}=prepareRows([header,...rows]);
 assert.deepEqual(json(list.map(r=>r[1])),['CO','2²']);
 assert.throws(()=>prepareRows([header,['一氧化碳','Co','Ca','O₂','Fe','CO']],true,true),/选项原文/);
 assert.throws(()=>prepareRows([header,['平方','22','23','31','32','2²']],true,true),/选项原文/);
 for(const kind of ['填空题','数字填空']){
  assert.throws(()=>prepareRows([['平方','2²','','','','',kind]],false,true),/填空/);
  assert.equal(prepareRows([['负数','－４．５','','','','',kind]],false,true).list[0][1],'-4.5');
 }
 const d={list:prepareRows([['2²','CO'],['22','Co']]).list};
 assert.equal(api.changeQuestion(d,0,['2²','4','5']).list[0][1],'4');
 for(const [q] of drawQuestions(d,1,'classic'))assert.deepEqual([...q.options].sort(),['CO','Co']);
});

test('A teacher skip advances without a wrong answer, retry item or broken streak',()=>{
 const p={i:0,name:'小明',questions:[{prompt:'题1'},{prompt:'题2'},{prompt:'题3'}],log:[],hits:0,chain:0,best:0,score:0};
 const answer=n=>api.recordAnswer(p,{...p.questions[n],chosen:'A',right:true,gain:10});
 answer(0);api.skipForTest(p);answer(2);
 const r={mode:'randomOne',name:'课堂',sides:[p],date:1,goal:3,seconds:3};
 assert.equal(p.log[1].missed,true);assert.equal(api.attempts(p),2);assert.equal(p.best,2);
 assert.equal(api.misses(r).length,0);assert.equal(api.reportIndex(r).all.length,2);
 assert.equal([...api.reportRows(r)].flat().includes('题2'),false);
 p.log.length=1;api.getScores(p);assert.equal(api.attempts(p),1);
});

test('Stopping after one player moves excludes idle opponents from penalties and preserves a real miss',()=>{
 for(const mode of ['tug','chaos','grid','gomoku']){
  const row={mode,goal:2,finish:'score',sides:[
   {name:'甲',score:10,hits:1,log:[{right:true,chosen:'A'}]},{name:'乙',score:0,hits:0,log:[]}
  ],objective:{count:[1,0]}};
  api.prepareStandings(row);
  assert.equal(row.sides[1].inactive,true,mode);
  assert.doesNotMatch(api.resultPrizes(row),/drawPenalty/);
  row.sides[1]={name:'乙',score:0,hits:0,log:[{right:false,chosen:'B'}]};
  api.prepareStandings(row);assert.match(api.resultPrizes(row),/drawPenalty/);
 }
 assert.equal(api.moveCells({cells:[0,12]}),'1、13');assert.equal(api.moveCells({cell:0}),1);
});

test('Selecting an ungrouped class parks other fixed groups, including after a folder reload',()=>{
 const classes=['a','b','c'].map(id=>({id,label:id,people:['甲','乙'],
  ...(id==='b'?{}:{fixedGroups:[{name:id+'一',members:['甲']},{name:id+'二',members:['乙']}]})}));
 const s={};
 api.installRoster(s,{classes,lastClass:'b'});
 assert.equal(s.useGroups,false);assert.equal(s.groups?.[0]?.classId,undefined);
 api.selectRosterGroups(s,'c');assert.equal(s.groups[0].name,'c一');
 api.selectRosterGroups(s,'b');assert.equal(s.useGroups,false);assert.ok(!s.groups[0].classId);
 api.selectRosterGroups(s,'a');assert.equal(s.groups[0].name,'a一');
 api.selectRosterGroups(s,'c');assert.equal(s.groups[0].name,'c一');
});

test('换题 · 旧化学挑战同题干不同生成物，乱斗和衣橱都只换对应反应',()=>{
 const question=equation=>api.chemistry.question([equation,''],'化学',{chemLevel:'challenge'});
 const make=()=>{
  const water=question('2H2+O2=2H2O'),lime=question('Ca(OH)2+CO2=CaCO3↓+H2O'),excess=question('Ca(OH)2+2CO2=Ca(HCO3)2');
  // Historical tasks did not include the gas quantity cue.
  lime.prompt=excess.prompt='Ca(OH)₂ + CO₂ ＝ ？';
  return [water,excess,lime];
 };
 for(const position of [{log:[]},{index:0}]){
  const a={...position,questions:make()},b={...position,questions:make().reverse()};
  const ids=p=>p.questions.map(q=>q.chem.formula).sort(),expected=ids(a);
  assert.ok(api.canTradeTasks(a,b));api.tradeTasks(a,b);
  assert.deepEqual(ids(a),expected);assert.deepEqual(ids(b),expected);
  assert.equal(a.questions[0].chem.formula,make()[2].chem.formula);
  assert.equal(b.questions[0].chem.formula,make()[0].chem.formula);
 }
});
