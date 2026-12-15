'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=fs.readFileSync(path.join(__dirname,'../src/soundtrack.js'),'utf8');

function mixer(){
 const silent=()=>{},notes=[],groups=[],S={sound:true,music:false},document={hidden:false,addEventListener:silent};
 const audio={currentTime:1,state:'running',createOscillator(){
  const note={connect:silent,disconnect:silent,frequency:{
   setValueAtTime(f){note.startHz=f},exponentialRampToValueAtTime(f){note.endHz=f}
  },start(){notes.push(note)},stop(){}};
  return note;
 },createGain(){
  const gain={setValueAtTime:silent,linearRampToValueAtTime:silent,exponentialRampToValueAtTime:silent,
   setTargetAtTime(v){this.target=v}};
  return {gain,connect(bus){if(bus===effects)groups.push(gain)},disconnect:silent};
 }};
 const effects={};
 const cues=vm.runInNewContext(script+'\nac=audio;effectBus=effects;({play,playCue,read:()=>readingAloud=true})',
  {audio,effects,S,act:{},document});
 return {...cues,S,document,audio,notes,groups};
}
test('Miss feedback descends, combines simultaneous events and adds impact in hype mode',()=>{
 const m=mixer();m.play('wrong');
 const regular=m.notes.length;
 assert.ok(regular>0&&m.notes[0].startHz>m.notes[0].endHz);
 m.play('wrong');assert.equal(m.groups.length,1);
 m.S.hype=true;m.audio.currentTime+=.25;m.play('wrong');
 assert.ok(m.notes.length>regular*2);assert.equal(m.groups[0].target,0);
});
test('Menu cues respect mute, hidden pages and reading aloud, with quieter miss feedback during speech',()=>{
 const m=mixer();
 m.S.sound=false;m.play('wrong');m.playCue('mode');
 m.S.sound=true;m.document.hidden=true;m.play('wrong');m.playCue('hero');
 m.document.hidden=false;m.read();m.playCue('lock');assert.equal(m.notes.length,0);
 m.play('wrong');assert.ok(m.groups[0].value>0&&m.groups[0].value<1);
});
test('Hype toggles, rule switches and hero selection all schedule distinct cues',()=>{
 const m=mixer(),fingerprints=new Set();
 for(const cue of ['hypeOn','hypeOff','mode','switch','hero','page','random','lock','release']){
  const start=m.notes.length;m.playCue(cue,1);
  assert.ok(m.notes.length>start,cue);
  const signature=m.notes.slice(start).map(n=>n.startHz).join('/');
  assert.ok(!fingerprints.has(signature),cue);fingerprints.add(signature);
 }
});
