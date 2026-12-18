'use strict';
// --star-duel-check runs without a visible window, in a fresh temporary profile.
module.exports = async function check(win,split=false) {
  const page=win.webContents;
  const run=body=>page.executeJavaScript(`(async () => {
    const pick = (name, value) => document.querySelector('[data-do="'+name+'"]' + (value == null ? '' : '[data-v="'+value+'"]')).click();
    ${body}
  })()`);
  const navigate=async command=>{
    const ready=require('node:events').once(page,'did-finish-load');
    await run(command);
    await ready;
  };
  const state=await run(`
    if (document.querySelector('.dojoStage') || !document.querySelector('.cover [data-do="dojo"]')) throw Error('practice entry');
    pick('dojo');pick('leavePractice');
    if (!document.querySelector('.cover') || document.querySelector('.portal')) throw Error('cover');
    if (document.querySelector('.pageLock,.pinScreen')) throw Error('password should default to off');
    for(const toggle of ['music','sound']){
      const button=()=>document.querySelector('[data-do="'+toggle+'"]');
      if(button().getAttribute('aria-pressed')!=='true')throw Error(toggle+' initial state');
      pick(toggle);if(button().getAttribute('aria-pressed')!=='false')throw Error(toggle+' off');
      pick(toggle);
    }
    // Verify both choices in the settings panel and their effect on practice.
    pick('enterGame');pick('rules');
    if (!document.querySelector('#modal .passwordEntry') || document.querySelector('.pageLock')) throw Error('password settings');
    const motions = () => [...document.querySelectorAll('[data-do="setRule"][data-v^="motion:"]')];
    const motion = value => motions().find(b=>b.dataset.v==='motion:'+JSON.stringify(value));
    if(motions().length!==2||motion('full')?.getAttribute('aria-pressed')!=='true'||document.body.classList.contains('lite'))throw Error('motion default');
    motion('lite').click();pick('practiceSettings');
    if(!document.body.classList.contains('lite'))throw Error('motion lite');
    pick('trial','4');
    if(document.querySelector('.ashCloud')||!document.querySelector('#shout0').textContent)throw Error('lightweight feedback');
    pick('leavePractice');pick('rules');
    if(motion('lite')?.getAttribute('aria-pressed')!=='true')throw Error('motion preference');
    motion('full').click();pick('practiceSettings');
    if(document.body.classList.contains('lite')||!document.querySelector('.dojoStage.ringZone #dojoLive')?.width||!document.querySelector('.ashCloud'))throw Error('motion restore');
    pick('actorList',0);
    if(document.querySelectorAll('.actorShelf .illustratedPick').length!==30)throw Error('practice roster');
    pick('selectActor','0:4');pick('trial','4');
    if(!document.querySelector('#dojoLive')?.clientWidth || !document.querySelector('#shout0').textContent)throw Error('practice stage');
    pick('leavePractice');pick('cover');
    if(document.querySelector('#dojoLive'))throw Error('practice cleanup');
    pick('launch'); pick('preset',1);
    if(document.querySelector('#fastMode').value!=='multi'||document.querySelector('#fastN').value!=='4')throw Error('teacher preset');
    pick('close');
    pick('coverCast',0);pick('coverCast',1);
    if (document.querySelectorAll('.coverHero.casting').length!==2 || document.querySelectorAll('.coverSide.previewing').length!==2)
      throw Error('cover skill preview');
    pick('album');pick('close');pick('enterGame');pick('cover');pick('enterGame');
    if (document.querySelectorAll('.portal').length !== 8) throw Error('mode lobby');
    pick('mode','grid');pick('switchFunMode','pairs');pick('pairSize','1');pick('partyStart');pick('startNow');
    if (document.querySelectorAll('.pairTile').length !== 8) throw Error('pair board');
    const card = document.querySelector('.pairTile');card.click();
    if (card.getAttribute('aria-pressed') !== 'true') throw Error('pair selection');
    card.click();pick('pause');pick('quit');pick('yes');pick('hall');
    pick('mode','random');pick('rollSettings');
    if (document.querySelector('#last').value !== '40') throw Error('random PK');
    pick('close');pick('rollSize','1');
    if (document.querySelectorAll('.drawCard').length !== 1 || document.querySelector('.drawCards .cross')) throw Error('single draw');
    pick('rollSize','2');pick('hall');pick('mode','classic');
    const names = [...document.querySelectorAll('.heroTitle')].map(n=>n.textContent);
    if (names.length !== 2 || document.querySelectorAll('.slot').length !== 20) throw Error('hero selection');
    pick('trySkill',1);
    const label=()=>document.querySelector('.trial-note')?.textContent;
    const first=label();
    if(!first||!document.querySelector('.trialStage.ringZone #dojoLive')?.width)throw Error('trial stage');
    // Replay keeps the same hero and skill. Verify the arena announces it again.
    const shout=document.querySelector('.trialStage #shout1');
    const skill=shout.textContent;
    shout.textContent='';
    pick('repeatCast');
    if(!skill||shout.textContent!==skill||label()!==first)throw Error('trial replay');
    pick('previewCast',2);
    if(!label()?.includes('×'))throw Error('dual preview');
    pick('close');
    if(document.querySelector('#dojoLive')||document.querySelector('dialog[open]'))throw Error('trial cleanup');
    pick('realm','0:1');pick('pick','0:nova10');pick('realm','1:-1');pick('pick','1:nova21');pick('lock',0);pick('lock',1);pick('startNow');
    const q = [...document.querySelectorAll('.questionText')].map(el=>el.textContent);
    if (!document.querySelector('.kinetic #dojoLive')?.width) throw Error('classroom actors');
    if (q.length !== 2 || !q[0] || !q[1] || q[0] === q[1]) throw Error('separate decks');
    for (const b of document.querySelectorAll('.board')) b.querySelector('.ans').click();
    if (document.querySelectorAll('.board .correct').length !== 2) throw Error('parallel answers');
    pick('pause');pick('undo',0);pick('resume');pick('pause');pick('end');pick('yes');
    if (document.querySelectorAll('.results .cardStats').length !== 2) throw Error('report');
    pick('hall');pick('mode','multi');pick('partySize','6');pick('finishMode','first');pick('partyStart');pick('startNow');
    const lanes = [...document.querySelectorAll('.partyLane .questionText')];
    if(lanes.length!==6 || new Set(lanes.map(x=>x.textContent)).size!==6) throw Error('six independent seats');
    pick('pause');if(document.querySelector('[data-do="skip"]')) throw Error('race skip');pick('end');pick('yes');
    if(document.querySelectorAll('.rankRow').length!==6) throw Error('leaderboard');
    pick('home');pick('partySize','3');pick('rules');
    const target=document.querySelector('#customGoal');
    target.value='15';target.dispatchEvent(new Event('input'));pick('stepGoal','1');
    pick('setRule','timer:0');pick('saveRules');
    if (!document.querySelector('.dock').textContent.includes('16 题')) throw Error('custom question count');
    pick('rules');pick('setRule','goal:8');pick('saveRules');
    return {actors:30,motionRestored:true,customGoal:true,questionBank:true,heroes:names, independentBoards:q.length, multi:lanes.length, pairs:true, report:true, firstFinisher:true};
  `);
  if(split){
    await run(`
      if(document.querySelector('#sheet,[data-do="packQuick"],[data-do="history"]'))throw Error('management in game');
      pick('library');
      if(!document.querySelector('.pickBankRow')||document.querySelector('[data-do="editQuestion"]'))throw Error('bank picker');
      pick('close');pick('hall');
    `);
    await navigate("pick('prepare')");
    await run(`
      const room=document.querySelector('#prepHost').shadowRoot;
      room.querySelector('[data-a=banks]').click();
      room.querySelector('[data-a=manager]').click();
    `);
  }else await run("pick('library')");
  await run(`
    pick('editQuestion',0);
    document.querySelector('#qField0').value='桌面版编辑自检';pick('saveQuestion');
    if(!document.querySelector('#vList').textContent.includes('桌面版编辑自检'))throw Error('question edit');
    pick('removeQuestion',0);pick('yes');
    if(document.querySelector('#vList').textContent.includes('桌面版编辑自检'))throw Error('question removal');
    pick('undoBank');pick('restoreBanks');pick('restoreBank','mix');pick('yes');
    if(document.querySelector('#vList').textContent.includes('桌面版编辑自检'))throw Error('built-in recovery');
    pick('newDeck');document.querySelector('#deckName').value='竞速自检';
    document.querySelector('#raw').value=['甲,正,误','乙,正,误','丙,正,误'].join(String.fromCharCode(10));pick('saveDeck');
  `);
  if(split){
    await run(`
      if(document.querySelector('#modal').open)pick('close');
      const room=document.querySelector('#prepHost').shadowRoot;
      const prep=key=>room.querySelector('[data-a='+key+']').click();
      const count=()=>JSON.parse(starDuelBanks.load().data).decks.find(d=>d.name==='竞速自检').list.length;
      prep('more');prep('del');prep('commit');
      if(count()!==2)throw Error('delete was not saved');
      prep('undo');if(count()!==3)throw Error('undo was not saved');
      prep('people');pick('newClass');
      document.querySelector('#pasteClass').value=['示例甲','示例乙','示例丙'].join(String.fromCharCode(10));
      pick('pasteClass');pick('saveClass');pick('close');
    `);
    await navigate("document.querySelector('#prepHost').shadowRoot.querySelector('[data-a=game]').click()");
    await run(`
      if(!document.querySelector('.hall')?.textContent.includes('竞速自检'))throw Error('workbench sync');
      pick('library');
      if(!document.querySelector('.pickBankRow[aria-pressed=true]')?.textContent.includes('3 题'))throw Error('undo after switch');
      pick('close');pick('classroomList','hall');pick('classUse','select');
      const label=document.querySelector('.rosterEntry b')?.textContent;
      pick('mode','random');
      if(!label||document.querySelector('.rollSetup b')?.textContent!==label)throw Error('wrong draw class');
      pick('hall');
      pick('mode','multi');
    `);
    state.workbench=true;
  }
  await run(`
    pick('partyStart');pick('startNow');
    if(document.querySelector('#clock').textContent!=='00:00') throw Error('stopwatch');
    document.querySelector('#board2 .ans').click();
    if(document.querySelector('.ans:enabled') || !document.querySelector('#board2.firstFinish')) throw Error('finish lock');
    for(let i=0;i<60&&!document.querySelector('.rankRow');i++)await new Promise(resolve=>setTimeout(resolve,50));
    if(document.querySelector('.rankRow.champ')?.dataset.seat!=='2') throw Error('winner');
  `);
  console.log('STAR_DUEL_OK', JSON.stringify(state));
};
