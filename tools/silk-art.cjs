// Browser visual regression pass using the public trial room only. Capture the
// actual canvas pixels for every model, a full outfit, and all new companions.
'use strict';
const launchBrowser=require('./silk-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const [input='dist/index.html',output='dist/silk-art',channel='chrome']=process.argv.slice(2);
fs.mkdirSync(output,{recursive:true});
async function projector(p){
 const tap=(id,v)=>p.locator(`[data-do="${id}"]`+(v===undefined?'':`[data-v="${v}"]`)).first().click();
 const refit=async(width,height)=>{
  await p.setViewportSize({width,height});await p.waitForTimeout(250);
  const ready=await p.waitForFunction(()=>{
   const models=[...document.querySelectorAll('.silkModel')];
   return models.length&&models.every(c=>{
    const px=Math.min(c.clientWidth,c.clientHeight*38/47)*Math.min(2.5,Math.max(2,devicePixelRatio*1.12));
    return c.dataset.ready&&c.width===38*Math.min(c.id==='silk-mirror'?34:28,Math.max(9,Math.ceil(px/38)));
   });
  },null,{timeout:6000});await ready.dispose();
 };
 const windows=[[390,844],[1280,720],[1024,600],[768,1024],[1920,1080]];
 const inspect=async group=>{
  const checks=[];
  for(const [width,height] of windows){
   await refit(width,height);
   const bounds=await p.locator('.silkModel').evaluateAll(canvases=>canvases.map(c=>{
    const w=c.width,h=c.height,pixels=c.getContext('2d').getImageData(0,0,w,h).data;
    const a=c.getBoundingClientRect(),seat=c.closest('.silkSeat,.silkLane,.silkFitting,.silkResultSeat,.silkStand');
    const b=(c.closest('.silkSeat,.silkLane,.silkFitting,.silkResultSeat')||seat).getBoundingClientRect();
    const scale=Math.min(a.width/w,a.height/h),start=a.left+(a.width-w*scale)/2;
    let x0=w,x1=0;
    for(let j=3;j<pixels.length;j+=4)if(pixels[j]>44){const x=(j>>2)%w;x0=Math.min(x,x0);x1=Math.max(x,x1)}
    return {role:Number(c.dataset.person),w,margin:Math.round(Math.min(start+x0*scale-b.left,b.right-start-x1*scale)),span:x1-x0};
   }));
   for(const item of bounds){
    assert.ok(item.span>0&&item.margin>=-2,`${group} ${width} × ${height} ${JSON.stringify(item)}`);
   }
   if(width===1280)await p.screenshot({path:path.join(output,group+'.jpg'),quality:88});
   checks.push({width,height,bounds});
  }
  return checks;
 };
 const mirror=await inspect('mirror');
 assert.ok(mirror[0].bounds[0].w<mirror.at(-1).bounds[0].w);
 assert.deepEqual([...new Set(mirror.map(s=>s.bounds[0].role))],[30]);
 await tap('silkCloseMirror');await p.locator('#modal .dialogTop [data-do="close"]').click();await tap('enterGame');await tap('silkSetup');
 await tap('silkKind','trio');const trio=await inspect('three');
 await tap('silkKind','quartet');const quartet=await inspect('four');
 for(let i=0;i<4;i++){
  await tap('silkMirror',i);
  for(const [part,id] of [['wings',20+i],['pet',22+i],['cape',1+i]]){
   await tap('silkTab',part);await tap('silkItem',part+':'+id);
  }
  await tap('silkSaveLook');
 }
 const wings=await inspect('wide');await tap('silkStart');await tap('silkGo');const lanes=await inspect('lanes');
 for(const group of [quartet,wings,lanes])for(const s of group)assert.deepEqual(s.bounds.map(v=>v.role),[0,48,14,42]);
 console.log('Projector resizing, consistent identities and no neighboring seat overlap',windows.length*5,'states');
 return {mirror,trio,quartet,wings,lanes};
}
async function run(){
 const browser=await launchBrowser(channel);
 const p=await launchBrowser.page(browser,{viewport:{width:1366,height:768},offline:true,reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('external request')});
 try{
  await p.goto(pathToFileURL(path.resolve(input)).href);
  await p.locator('[data-do=experience]').click();await p.locator('[data-do=silkTrial]').click();
  await p.waitForSelector('#silk-mirror[data-ready]');
  const report=[];
  for(let start=0;start<60;start+=10){
   const {results,preview}=await p.evaluate(async start=>{
    const mirror=document.getElementById('silk-mirror');
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    const click=(name,key)=>{
     const b=document.querySelector(`[data-do="silk${name}"]`+(key===undefined?'':`[data-v="${key}"]`));
     if(!b)throw Error('Missing '+name+' '+key);b.click();
    };
    const choose=(key,value)=>{click('Tab',key);click('Item',key+':'+value)};
    const results=[];
    const sheet=document.createElement('canvas');sheet.width=5*300;sheet.height=4*370;
    const ctx=sheet.getContext('2d');ctx.fillStyle='#f9edde';ctx.fillRect(0,0,sheet.width,sheet.height);
    const image=async(i,config)=>{
     let found=false;
     for(let j=0;j<220;j++){
      await frame();if(mirror.dataset.person===String(i)){found=true;break}
     }
     if(!found)throw Error('Failed to render '+i+' '+config+' '+document.querySelector('#toast').textContent);
     const {width:w,height:h}=mirror,data=mirror.getContext('2d').getImageData(0,0,w,h).data;
     let pixels=0,x1=w,y1=h,x2=0,y2=0,edge=0;
     for(let y=0,at=3;y<h;y++)for(let x=0;x<w;x++,at+=4){
      if(data[at]<45)continue;
      if(x===0||y===0||x===w-1||y===h-1)edge++;
      pixels++;x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y);
     }
     if(pixels<w*h*.09||y1>h*.16||y2<h*.8)throw Error('Missing body '+i+' '+config);
     results.push({i,config,w,h,pixels,edge,x1,y1,x2,y2});
     const left=(i%5)*300,top=370*((i-start>=5?2:0)+(config==='base'?0:1));
     if(config!=='base'){ctx.fillStyle='#dfebf5';ctx.fillRect(left,top,300,370)}
     ctx.drawImage(mirror,left,top,300,370);
     ctx.fillStyle='#512743';ctx.font='17px sans-serif';ctx.fillText(String(i),left+5,top+23);
    };
    for(let i=start;i<start+10;i++){
     click('Tab','roles');delete mirror.dataset.person;click('Role',i);click('ResetLook');await image(i,'base');
     delete mirror.dataset.person;
     if(i>=30)choose('suit',2001+(i-30)*2);
     else{
      choose('skirt',[99,34,35,36,37,38,39,40,41][i%9]);choose('footwear',1+i%5);choose('dye',1+i%8);
     }
     choose('head',1+i%8);choose('gems',i>=30?[1,2,3,4,6,7][i%6]:1+i%8);choose('cape',1+i%6);
     choose('wings',i%2===0?20+i%6:1+i%12);choose('pet',20+i%6);
     await image(i,'full');
    }
    return {results,preview:sheet.toDataURL('image/jpeg',.9).split(',')[1]};
   },start);
   report.push(...results);fs.writeFileSync(path.join(output,`looks-${start}.jpg`),Buffer.from(preview,'base64'));
   console.log('Rendered',start,'to',start+9);
  }
  const extras=await p.evaluate(async()=>{
   const canvas=document.getElementById('silk-mirror');
   const click=(name,v)=>document.querySelector(`[data-do="silk${name}"][data-v="${v}"]`).click();
   let changes=0;
   for(const i of [0,30]){
    click('Tab','roles');click('Role',i);
    for(const name of ['suit','head','cape','gems','pet','wings',...(i===0?['skirt','footwear','dye','face','hair','shirt','bottom','stock','shoes']:[])]){
     click('Tab',name);
     const ids=Array.from(document.querySelectorAll('[data-do=silkItem]'),n=>n.dataset.v).filter(k=>k.startsWith(name+':'));
     if(!ids.length)throw Error('Empty category '+name);
     for(const id of ids){
      delete canvas.dataset.person;click('Item',id);
      for(let j=0;j<150&&!canvas.dataset.person;j++)await new Promise(r=>requestAnimationFrame(r));
      if(canvas.dataset.person!==String(i))throw Error('Unpainted '+i+' '+id+' '+document.querySelector('#toast').textContent);
      changes++;
     }
    }
   }
   return changes;
  });
  const clipped=report.filter(r=>r.edge>0);
  console.log('Clipping',clipped.slice(0,6),'changes',extras,'errors',errors.slice(0,5));
  const sizes=await projector(p);
  fs.writeFileSync(path.join(output,'render.json'),JSON.stringify({report,clipped,extras,sizes,errors},null,2));
  assert.deepEqual(errors,[]);assert.equal(clipped.length,0,'An opaque pixel reaches the canvas boundary');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1});
