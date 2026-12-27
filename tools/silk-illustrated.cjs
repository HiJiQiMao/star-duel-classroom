// Real XLSX with an in-cell photo, two anchored drawings and a repeated
// image. Build the source independently of the game's own workbook writer.
// Requires Python 3 with xlsxwriter and Playwright. No data leaves the PC.
// node tools/silk-illustrated.cjs index.html dist/silk-pictures chrome
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const launchBrowser=require('./silk-browser.cjs');
const [input='dist/index.html',out='dist/silk-pictures',channel='chrome']=process.argv.slice(2);
const file=name=>path.resolve(out,name),address=pathToFileURL(path.resolve(input)).href;
fs.mkdirSync(out,{recursive:true});
const columns=['题目','正确答案','干扰项1','干扰项2','干扰项3','解析','题型','配图'];
const rows=[
 ['看图作答','C','','','','三个三角形','整题截图'],
 ['看图，数一数方块。','4','2','3','5','一共有四个方块','单选题'],
 ['三角形的个数是 3。','对','','','','再数一次','判断题'],
 ['找出圆形的个数。','2','','','','两个圆','数字填空'],
 ['以下哪些是偶数？','2、4','1','3','','选两个偶数','多选题'],
 ['按时间排列','春、夏、秋、冬','','','','四季顺序','排序题'],
 ['拼出英文单词「苹果」','apple','','','','两个 p','单词拼写'],
];
const mappings=[0,1,0,2,null,null,null];
const writeSheet=`
import base64, io, json, sys, xlsxwriter
data=json.loads(sys.stdin.buffer.read().decode('utf-8'))
with xlsxwriter.Workbook(sys.argv[1]) as book:
    sheet=book.add_worksheet('题库')
    sheet.set_column('H:H', 28)
    sheet.set_column('A:A', 42)
    sheet.write_row(0,0,data['columns'])
    for i,row in enumerate(data['rows'],1):
        sheet.write_row(i,0,row)
        n=data['mappings'][i-1]
        if n is None: continue
        sheet.set_row(i,92)
        raw=base64.b64decode(data['art'][n].split(',')[1])
        options={'image_data':io.BytesIO(raw)}
        if i in (1,3):
            sheet.embed_image(i,7,f'picture{n}.png',options)
        else:
            sheet.insert_image(i,7,f'picture{n}.png',dict(options,x_scale=.24,y_scale=.24))
`;
const control=(p,id)=>p.locator('[data-do="'+id+'"]').first();
const tap=(p,id)=>control(p,id).click();
const wait=(p,sel)=>p.locator(sel).first().waitFor();
const issues=[];
async function drawImages(p){
 return p.evaluate(()=>[3,4,2].map((count,i)=>{
  const canvas=document.createElement('canvas');canvas.width=600+60*i;canvas.height=320;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fffdf5';ctx.fillRect(0,0,canvas.width,320);
  ctx.fillStyle='#26365c';ctx.textAlign='center';ctx.font='bold 34px sans-serif';
  ctx.fillText(['图中有几个三角形？','数一数方块','数一数圆形'][i],canvas.width/2,52);
  ctx.fillStyle=['#b64061','#0b668f','#117760'][i];
  for(let j=0;j<count;j++){
   const x=canvas.width/2+(j-(count-1)/2)*145;
   if(i===1)ctx.fillRect(x-44,103,88,88);
   else{
    ctx.beginPath();
    if(i===0){ctx.moveTo(x-54,196);ctx.lineTo(x,96);ctx.lineTo(x+54,196);ctx.closePath()}
    else ctx.arc(x,150,54,0,2*Math.PI);
    ctx.fill();
   }
  }
  if(i===0){ctx.fillStyle='#26365c';ctx.fillText('A. 1      B. 2      C. 3      D. 4',300,270)}
  return canvas.toDataURL('image/png');
 }));
}
async function addSheet(p,name,source,art){
 await tap(p,'silkBank');await tap(p,'newDeck');await p.setInputFiles('#file',source);
 await p.locator('#validation').filter({hasText:/7/}).waitFor();
 await p.fill('#deckName',name);await tap(p,'saveDeck');await wait(p,'#modal.htmlReminder[open]');
 await p.locator('#modal .dialogFoot [data-do="close"]').click();await wait(p,'.silkSetup');
 const d=await p.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('starDuel.constellation.v1.local'));
  return s.decks.find(entry=>entry.id===s.current);
 });
 assert.equal(d.name,name);assert.equal(d.list.length,rows.length);
 for(const [i,row] of d.list.entries()){
  const label='row '+(i+2);assert.equal(row[0],rows[i][0],label);
  assert.equal(row[1],rows[i][1],label);assert.equal(row[6]||'单选题',rows[i][6],label);
  if(mappings[i]===null)assert.ok(!row[7],label);
  else assert.ok(d.images[row[7]]===art[mappings[i]],'Unchanged original image at '+label);
 }
 console.log(name,'7 rows, 4 original picture references, 3 distinct images');
}
async function run(){
 const b=await launchBrowser(channel);let p;
 async function open(){
  if(p)await p.context().close();
  p=await launchBrowser.page(b,{offline:true,viewport:{width:1280,height:720},reducedMotion:'reduce',acceptDownloads:true});
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>issues.push(e.message.slice(0,260)));
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,150))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url().slice(0,120))});
  await p.goto(address);await tap(p,'enterGame');await tap(p,'silkSetup');
 }
 try{
  await open();const art=await drawImages(p);
  execFileSync(process.env.PYTHON|| (process.platform==='win32'?'python':'python3'),['-B','-X','utf8','-c',writeSheet,file('mixed.xlsx')],
   {input:JSON.stringify({columns,rows,art,mappings}),windowsHide:true});
  await addSheet(p,'混合配图',file('mixed.xlsx'),art);await tap(p,'silkBank');
  const download=p.waitForEvent('download',{timeout:50000});await tap(p,'deckCSV');const x=await download;
  assert.match(x.suggestedFilename(),/\.xlsx$/);await x.saveAs(file('export.xlsx'));await x.delete();
  await open();await addSheet(p,'配图重新导入',file('export.xlsx'),art);
  await tap(p,'silkSettings');await p.fill('#silk-goal','2');await p.check('[data-silk-rule="order"]');await tap(p,'silkApply');
  await tap(p,'silkStart');await wait(p,'.silkLane .silkPicture');
  const current=async()=>p.locator('.silkPicture img').evaluateAll(async images=>{
   await Promise.all(images.map(img=>img.decode()));return images.map(img=>img.naturalWidth);
  });
  assert.deepEqual(await current(),[600,600]);
  await p.locator('#silkLane0 .silkPicture').click();await wait(p,'.silkReadTask img');
  assert.equal(await p.locator('.silkReadTask img').getAttribute('src')===art[0],true);
  const time=await p.locator('#silkClock').innerText();await p.waitForTimeout(1200);assert.equal(await p.locator('#silkClock').innerText(),time);
  await tap(p,'silkResume');
  await p.locator('#silkLane0 .silkOption span').filter({hasText:/^C$/}).click();
  await p.locator('#silkLane1 .silkOption span').filter({hasText:/^对$/}).click();
  await wait(p,'#silkLane0 .silkQuestion');await wait(p,'#silkLane1 .silkQuestion');assert.deepEqual(await current(),[660,720]);
  await p.screenshot({path:file('imported.jpg'),quality:88});
  await p.locator('#silkLane0 .silkOption span').filter({hasText:/^4$/}).click();
  await p.locator('#silkLane1 [data-do=silkKey][data-v*=":2:"]').click();await p.locator('#silkLane1 .mixOK').click();
  await wait(p,'.silkResult');assert.deepEqual(await p.locator('.silkStat strong').allTextContents(),['20 分','20 分']);
  assert.deepEqual(issues,[]);console.log('Both XLSX image types, Excel export, clean reimport, zoom, pause and two scores passed');
 }catch(e){
  console.error(issues.slice(0,4));if(p&&!p.isClosed()){
   console.error((await p.locator('body').innerText({timeout:2000}).catch(()=>'' )).slice(-380));
   await p.screenshot({path:file('failed.jpg'),quality:86,timeout:3000}).catch(()=>{});
  }throw e;
 }finally{await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1});
