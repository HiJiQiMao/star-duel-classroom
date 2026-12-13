'use strict';
// --star-duel-check runs without a visible window, in a fresh temporary profile.
module.exports = async function check(win) {
  const state = await win.webContents.executeJavaScript(`(async () => {
    const pick = (name, value) => document.querySelector('[data-do="'+name+'"]' + (value == null ? '' : '[data-v="'+value+'"]')).click();
    if (!document.querySelector('.cover') || document.querySelector('.portal')) throw Error('cover');
    pick('album');pick('close');pick('enterGame');pick('cover');pick('enterGame');
    if (document.querySelectorAll('.portal').length !== 7) throw Error('mode lobby');
    pick('mode','random');pick('rollSettings');
    if (document.querySelector('#last').value !== '40') throw Error('random PK');
    pick('close');pick('hall');pick('mode','classic');
    const names = [...document.querySelectorAll('.heroTitle')].map(n=>n.textContent);
    if (names.length !== 2 || document.querySelectorAll('.slot').length !== 20) throw Error('hero selection');
    pick('realm','0:1');pick('pick','0:nova10');pick('realm','1:-1');pick('pick','1:nova21');pick('lock',0);pick('lock',1);pick('startNow');
    const q = [...document.querySelectorAll('.questionText')].map(el=>el.textContent);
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
    pick('home');pick('partySize','3');pick('rules');pick('setRule','timer:0');pick('saveRules');
    pick('library');pick('newDeck');document.querySelector('#deckName').value='竞速自检';
    document.querySelector('#raw').value=['甲,正,误','乙,正,误','丙,正,误'].join(String.fromCharCode(10));pick('saveDeck');
    pick('partyStart');pick('startNow');
    if(document.querySelector('#clock').textContent!=='00:00') throw Error('stopwatch');
    document.querySelector('#board2 .ans').click();
    if(document.querySelector('.ans:enabled') || !document.querySelector('#board2.firstFinish')) throw Error('finish lock');
    for(let i=0;i<60&&!document.querySelector('.rankRow');i++)await new Promise(resolve=>setTimeout(resolve,50));
    if(document.querySelector('.rankRow.champ')?.dataset.seat!=='2') throw Error('winner');
    return {heroes:names, independentBoards:q.length, multi:lanes.length, report:true, firstFinisher:true};
  })()`);
  console.log('STAR_DUEL_OK', JSON.stringify(state));
};
