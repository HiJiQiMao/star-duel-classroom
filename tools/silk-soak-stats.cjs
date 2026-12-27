'use strict';
// node tools/silk-soak-stats.cjs dist/lesson.jsonl [dist/other.jsonl]
// Each input must be a single finished session. Never average percentiles
// across runs or substitute the JavaScript heap for process memory.
const fs=require('node:fs'),assert=require('node:assert/strict');
function distribution(input){
 if(!input.length)return null;
 assert.ok(input.every(Number.isFinite),'Non-numeric measurement');
 const a=[...input].sort((x,y)=>x-y),percent=p=>a[Math.ceil(a.length*p/100)-1];
 return {samples:a.length,min:a[0],p50:percent(50),p95:percent(95),p99:percent(99),max:a.at(-1)};
}
function summarize(file){
 const rows=fs.readFileSync(file,'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
 const start=rows[0],end=rows.at(-1),games=rows.filter(row=>row.event==='match');
 assert.equal(start.event,'start');assert.equal(end.event,'pass','Session did not finish successfully');
 assert.equal(start.sha,end.sha);assert.equal(end.errors,0);assert.ok(games.length);
 assert.ok(rows.every(r=>['start','match','slow-action','slow-close','pass'].includes(r.event)));
 for(const tag of ['start','pass'])assert.equal(rows.filter(row=>row.event===tag).length,1,'One run per file');
 const modes={},responses=[],gaps=[],long=[];
 const confirmed=[],skipped=[],expired=[],driver=[],inspection=[];
 const sound=start.sound||'off';
 assert.ok(['off','zh','en'].includes(sound));
 const audio={theme:0,combo:0,win:0};
 let attempts=0,cards=0;
 for(const [i,g] of games.entries()){
  modes[g.kind]=(modes[g.kind]||0)+1;
  assert.equal(g.round,i+1);assert.equal(g.attempts,g.total);assert.ok(g.total>attempts&&g.cards>=cards);
  if(sound!=='off')for(const key of Object.keys(audio)){
   const current=g.audio?.[key];
   assert.ok(Number.isSafeInteger(current)&&current>=audio[key],`Invalid ${key} count in game ${i+1}`);
   audio[key]=current;
  }
  if(g.responseMs){assert.equal(g.responseMs.length,g.total-attempts);responses.push(...g.responseMs)}
  if(g.fitting){
   const {clock,rack,ms,done,skip}=g.fitting;
   assert.equal(clock,'00:10');assert.equal(rack.reduce((sum,n)=>sum+n,0),g.cards-cards);
   assert.equal(done,i%6===2||i%6===3?0:rack.length);assert.equal(skip,i%6===2?1:0);
   assert.ok(ms>0&&(done||skip?ms<10000:ms>=9990&&ms<12000));
   (done?confirmed:skip?skipped:expired).push(ms);
   driver.push(g.driverGap);inspection.push(g.controllerMs[1]);
  }
  long.push(...g.long);gaps.push(...g.frames.map(frame=>frame[1]));attempts=g.total;cards=g.cards;
 }
 assert.equal(games.length,end.round);assert.equal(end.total,attempts);assert.equal(end.cards,cards);
 if(sound!=='off')assert.ok(audio.theme&&audio.combo&&(games.length===1||audio.win),'Missing audio evidence');
 if(responses.length)assert.equal(responses.length,attempts);
 if(driver.length)assert.equal(driver.length,games.length);
 const track=k=>{
  const values=games.map(g=>g[k]);
  return {...distribution(values),first20Median:distribution(values.slice(0,20)).p50,last20Median:distribution(values.slice(-20)).p50};
 };
 return {file,sha:start.sha,browser:start.channel,version:start.version,software:start.software,reduced:start.reduced,
  gcSamples:games.filter(g=>g.collected).length,seconds:end.seconds,games:games.length,modes,attempts,cards,
  sound,...(sound!=='off'?{audio}:{}),faults:end.errors,slowActions:rows.filter(r=>r.event.startsWith('slow-')).length,
  inputToFrameMs:distribution(responses),inputOver100ms:responses.filter(t=>t>100).length,
  ...(driver.length?{fittingMs:{confirmed:distribution(confirmed),skipped:distribution(skipped),
   expired:distribution(expired)},driverDelayMs:distribution(driver),slotInspectionMs:distribution(inspection)}:{}),
  gapsOver200ms:distribution(gaps),longTaskMs:distribution(long),heapMiB:track('heapMB'),
  backingMiB:track('nativeMB'),liveElements:track('live'),canvas:track('canvases')};
}
const files=process.argv.slice(2);
if(!files.length)throw Error('Supply at least one completed silk-soak.cjs JSONL file.');
console.log(JSON.stringify(files.map(summarize),null,2));
