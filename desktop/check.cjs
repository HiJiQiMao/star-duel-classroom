'use strict';
// --star-duel-check runs without a visible window, in a fresh temporary profile.
module.exports = async function check(win,split=false) {
  const page=win.webContents;
  const run=body=>page.executeJavaScript(`(async () => {
    const pick = (name, value) => {
      const el = document.querySelector('[data-do="'+name+'"]' + (value == null ? '' : '[data-v="'+value+'"]'));
      if(!el)throw Error('Missing control '+name+' '+(value??'')+' on '+document.body.dataset.view);
      el.click();
    };
    ${body}
  })()`);
  const navigate=async command=>{
    const ready=require('node:events').once(page,'did-finish-load');
    await run(command);
    await ready;
  };
  const state=await run(`
    if (document.querySelector('.dojoStage,.silkModel') || !document.querySelector('.cover [data-do="experience"]')) throw Error('practice entry');
    pick('experience');pick('dojo','experience');pick('leavePractice');
    pick('silkTrial');
    if(!document.querySelector('[data-do="silkItem"][data-v="suit:40"][aria-pressed=true]'))throw Error('default studio dress');
    pick('silkTab','roles');
    if(document.querySelectorAll('[data-do="silkRole"]').length!==60||document.querySelector('[data-do="silkWish"]'))throw Error('fitting room collection');
    pick('silkRole',30);
    for(let i=0;i<50&&!document.querySelector('#silk-mirror[data-person="30"]');i++)await new Promise(resolve=>setTimeout(resolve,50));
    if(!document.querySelector('#silk-mirror[data-ready][data-person="30"]'))throw Error('fitting room portrait');
    const mirror=document.querySelector('#silk-mirror');
    for(const [part,id,w,h] of [['wings',21,1416,1000],['pet',23,480,460]]){
      pick('silkTab',part);delete mirror.dataset.person;pick('silkItem',part+':'+id);
      const image=document.querySelector('.silkItems [aria-pressed=true] img');
      image.loading='eager';await image.decode();
      if(image.naturalWidth!==w||image.naturalHeight!==h)throw Error('painted '+part+' preview');
      for(let i=0;i<80&&mirror.dataset.person!=='30';i++)await new Promise(resolve=>setTimeout(resolve,50));
      if(mirror.dataset.person!=='30')throw Error('painted '+part+' on portrait');
    }
    const surface=document.createElement('canvas');surface.width=380;surface.height=470;
    const pen=surface.getContext('2d');pen.drawImage(mirror,0,0,380,470);
    const ink=(x,y,w,h)=>pen.getImageData(x,y,w,h).data.filter((c,i)=>i%4===3&&c>128).length;
    if(ink(0,0,70,230)<900||ink(310,0,70,230)<900||ink(300,300,80,165)<500)throw Error('missing wings or jet');
    pick('silkCloseMirror');pick('close');
    if (!document.querySelector('.cover') || document.querySelector('.portal')) throw Error('cover');
    if (document.querySelector('.pageLock,.pinScreen')) throw Error('password should default to off');
    if (typeof rally!=='undefined' && rally.lang()!=='en') throw Error('English should be default');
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
    document.querySelectorAll('.coverHero').forEach((b,i)=>b.preview?.());
    if (document.querySelectorAll('.coverHero.casting').length!==2 || document.querySelectorAll('.coverSide.previewing').length!==2 || document.querySelector('.spellPreview'))
      throw Error('cover skill preview');
    pick('album');
    if(document.querySelectorAll('.albumSlot').length!==10 || !document.querySelector('[data-do="albumDojo"]'))throw Error('hero stories');
    pick('close');pick('enterGame');pick('cover');pick('enterGame');
    if(document.querySelectorAll('.portal').length!==8||document.querySelectorAll('.journeyGate').length!==3)throw Error('mode lobby');
    pick('silkSetup');
    if(document.querySelectorAll('.silkSeat').length!==2||document.querySelectorAll('[data-do="silkKind"]').length!==6)throw Error('wardrobe setup');
    pick('silkChoose');
    if(document.querySelectorAll('.silkPeople button').length!==40)throw Error('no-roster number range');
    pick('close');pick('silkKind','awaken');pick('silkStart');pick('silkGo');
    if(document.querySelectorAll('.silkMagic').length!==6)throw Error('wardrobe card draft');
    pick('silkSelectCard','0:0');pick('silkSelectCard','1:0');
    if(document.querySelectorAll('.silkPower').length!==2)throw Error('wardrobe powers');
    pick('silkPause');pick('silkQuit');pick('yes');pick('silkKind','duel');pick('silkStart');
    if(document.querySelector('#silkBeat')?.textContent!=='3'||document.querySelector('.silkLane'))throw Error('wardrobe countdown');
    pick('silkGo');
    if(document.querySelectorAll('.silkLane[data-phase="answer"]').length!==2)throw Error('wardrobe independent seats');
    pick('silkPause');pick('silkQuit');pick('yes');pick('silkHall');
    pick('mode','duo');
    if(document.querySelectorAll('.vHeroSelect').length!==2||document.querySelectorAll('.vRoutes button').length!==3)throw Error('duo setup');
    pick('hall');pick('mode','flags');pick('vCount','9');
    if(document.querySelectorAll('.vTeam[aria-pressed="true"]').length!==9)throw Error('nine groups');
    pick('hall');
    const library=document.querySelector('.hallDock [data-do=library]');
    if(library?.textContent.trim()!=='题库'||!library.title.includes('当前题库'))throw Error('library label');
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
    const hp=()=>[...document.querySelectorAll('.duelist [role=meter]')].map(el=>Number(el.getAttribute('aria-valuenow')));
    const full=hp();
    if(full.length!==2||full[0]!==full[1]||!(full[0]>10))throw Error('initial duel health');
    for (const b of document.querySelectorAll('.board')) b.querySelector('.ans').click();
    if (document.querySelectorAll('.board .correct').length !== 2) throw Error('parallel answers');
    // Replay the revealed answer after undoing it. This works with shuffled
    // options, including the case where the first test tap was a miss.
    const leftAnswers=()=>[...document.querySelectorAll('#board0 .ans')];
    const correct=leftAnswers().findIndex(el=>el.classList.contains('correct'));
    const red=hp()[0];
    pick('pause');pick('undo',0);pick('resume');
    if(hp()[0]!==red||hp()[1]!==full[1])throw Error('undo restored the wrong health bar');
    leftAnswers()[correct].click();
    if(hp()[0]!==red||hp()[1]!==full[1]-10)throw Error('duel damage');
    pick('pause');pick('end');pick('yes');
    if (document.querySelectorAll('.results .cardStats').length !== 2 || !document.querySelector('.lifeResult')) throw Error('health report');
    pick('hall');pick('mode','multi');pick('partySize','4');
    const rowOf=(selector,n)=>{
      const row=[...document.querySelectorAll(selector)];
      if(row.length!==n||row.some((el,i)=>!el.offsetWidth||el.offsetTop!==row[0].offsetTop||
         i&&el.offsetLeft<row[i-1].offsetLeft+row[i-1].offsetWidth-1))throw Error('standing row '+selector);
    };
    rowOf('.stationGrid .partySlot',4);
    pick('partyStart');pick('startNow');rowOf('.stationGrid .partyLane',4);
    pick('pause');pick('setReach','low');
    if(!document.querySelector('.stationGrid.lowReach'))throw Error('low controls');
    pick('setReach','normal');pick('quit');pick('yes');pick('partySize','6');
    pick('partyBatches');rowOf('.batchLobby .partySlot',3);pick('leaveBatches');
    pick('rules');
    const finish=()=>[...document.querySelectorAll('[data-do="setRule"][data-v^="finish:"]')];
    const finishButton=value=>finish().find(b=>b.dataset.v==='finish:'+JSON.stringify(value));
    if(!finishButton('score')||finishButton('score').getAttribute('aria-pressed')!=='true')throw Error('default total score setting');
    finishButton('first').click();
    if(finishButton('first').getAttribute('aria-pressed')!=='true')throw Error('enable perfect score in settings');
    finishButton('score').click();
    if(finishButton('score').getAttribute('aria-pressed')!=='true')throw Error('restore total score in settings');
    pick('saveRules');pick('partyStart');pick('startNow');
    const lanes = [...document.querySelectorAll('.partyLane .questionText')];
    if(lanes.length!==6 || new Set(lanes.map(x=>x.textContent)).size!==6) throw Error('six independent seats');
    pick('pause');if(!document.querySelector('[data-do="skip"]')) throw Error('score should allow skip');pick('end');pick('yes');
    if(document.querySelectorAll('.rankRow').length!==6||document.querySelector('.rankRow.champ,[data-do="drawReward"]')) throw Error('empty leaderboard');
    pick('home');pick('partySize','3');pick('rules');
    const target=document.querySelector('#customGoal');
    target.value='15';target.dispatchEvent(new Event('input'));pick('stepGoal','1');
    pick('setRule','timer:0');pick('saveRules');
    if (!document.querySelector('.dock').textContent.includes('16 题')) throw Error('custom question count');
    pick('rules');pick('setRule','goal:8');pick('saveRules');
    return {actors:30,wardrobe:60,silkModes:6,studioDraft:true,standing:4,batches:true,cooperation:true,flagGroups:9,motionRestored:true,customGoal:true,questionBank:true,heroes:names, independentBoards:q.length, healthAndUndo:true, multi:lanes.length, pairs:true, report:true, firstFinisher:true};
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
      document.querySelector('#pasteClass').value=['示例甲','示例乙','示例丙','示例丁','示例戊','示例己','示例庚'].join(String.fromCharCode(10));
      pick('pasteClass');pick('saveClass');pick('close');
    `);
    await navigate("document.querySelector('#prepHost').shadowRoot.querySelector('[data-a=game]').click()");
    await run(`
      if(!document.querySelector('.hall [data-do=library]')?.title.includes('竞速自检'))throw Error('workbench sync');
      pick('library');
      if(!document.querySelector('.pickBankRow[aria-pressed=true]')?.textContent.includes('3 题'))throw Error('undo after switch');
      pick('close');pick('silkSetup');pick('silkChoose');pick('silkPickName',1);pick('silkPickName',4);pick('silkConfirm');
      if(!document.querySelector('.silkStage')?.innerText.includes('示例乙'))throw Error('shared wardrobe class');
      pick('silkMirror',0);pick('silkWish','flight');pick('silkSaveLook');
      if(document.querySelector('.silkSeat')?.dataset.wish!=='flight')throw Error('wardrobe preference not saved');
    `);
    const returnToGame="document.querySelector('#prepHost').shadowRoot.querySelector('[data-a=game]').click()";
    await navigate("pick('silkBank');pick('teacherSection','banks')");
    await run(`
      if(!document.querySelector('#vList')?.textContent.includes('甲'))throw Error('wrong wardrobe deck');
      pick('close');
    `);
    await navigate(returnToGame);
    await run(`
      const names=[...document.querySelectorAll('.silkPlaque b')].map(n=>n.textContent);
      if(names.join(',')!=='1P示例乙,2P示例戊')throw Error('lost seats after bank manager '+names);
      if(document.querySelector('.silkSeat')?.dataset.wish!=='flight')throw Error('lost preference after bank manager');
    `);
    await navigate("pick('silkClasses');pick('teacherSection','people')");
    await run(`
      pick('editClass');
      document.querySelector('#pasteClass').value=['示例甲','替补乙','示例丙','示例丁','示例戊','示例己','示例庚'].join(String.fromCharCode(10));
      pick('pasteClass');
      if(!document.querySelector('#rosterOutfitInfo p')?.textContent.includes('1 位同学'))throw Error('desk did not see previous wardrobe');
      pick('saveClass');pick('editClass');
      const input=document.querySelector('#pasteClass');input.value=input.value.replace('替补乙','示例乙');pick('pasteClass');
      const link=document.querySelector('#linkPrevious'),save=document.querySelector('[data-do=saveClass]');
      if(!link?.getClientRects().length||!save?.disabled||link.checked)throw Error('returning name auto-linked');
      link.click();if(save.disabled)throw Error('confirmed returning name blocked');
      pick('reviseNames');pick('close');pick('close');
    `);
    await navigate(returnToGame);
    await run(`
      const names=[...document.querySelectorAll('.silkPlaque b')].map(n=>n.textContent);
      if(names.join(',')!=='1P,2P')throw Error('removed student inherited a seat '+names);
      pick('silkChoose');
      if(!document.querySelector('.silkPeople')?.textContent.includes('替补乙'))throw Error('roster not refreshed');
      pick('silkPickName',1);pick('silkPickName',4);pick('silkConfirm');
      if(document.querySelector('.silkSeat')?.dataset.wish!=='auto')throw Error('replacement inherited an outfit');
      pick('silkHall');pick('classroomList','hall');pick('classUse','select');
      const label=document.querySelector('.rosterEntry b')?.textContent;
      pick('mode','random');
      if(!label||document.querySelector('.rollSetup b')?.textContent!==label)throw Error('wrong draw class');
      pick('hall');
      pick('mode','multi');pick('classroomList','seats');pick('rotateClass');pick('rotateOption','3');
      if(document.querySelectorAll('.rotateSet').length!==3||!document.querySelector('#rotationCount').textContent.includes('7 人 · 3 批'))throw Error('desktop rotation');
      pick('close');pick('close');
    `);
    state.workbench=true;state.classRotation=true;state.wardrobeReturn=true;
  }
  await run(`
    pick('rules');
    const finalFirst=[...document.querySelectorAll('[data-do="setRule"][data-v^="finish:"]')].find(b=>b.dataset.v==='finish:'+JSON.stringify('first'));
    if(finalFirst)finalFirst.click();
    pick('saveRules');
    pick('partyStart');pick('startNow');
    if(document.querySelector('#clock').textContent!=='00:00') throw Error('stopwatch');
    const choose=(i,text)=>[...document.querySelectorAll('#board'+i+' .ans')].find(b=>b.querySelector('span').textContent===text).click();
    choose(0,'误');
    if(document.querySelector('.firstFinish')||!document.querySelector('#board2 .ans:enabled'))throw Error('wrong answer ended match');
    choose(2,'正');
    if(document.querySelector('.ans:enabled') || !document.querySelector('#board2.firstFinish')) throw Error('finish lock');
    for(let i=0;i<60&&!document.querySelector('.rankRow');i++)await new Promise(resolve=>setTimeout(resolve,50));
    if(document.querySelector('.rankRow.champ')?.dataset.seat!=='2') throw Error('winner');
    if(!document.querySelector('.rankRow[data-seat="1"]')?.textContent.includes('未作答'))throw Error('unplayed seat');
  `);
  console.log('STAR_DUEL_OK', JSON.stringify(state));
};
