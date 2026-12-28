function relayGroup(side) {
  ensureClassroomMeta();
  const key = side === 0 ? 'relayLeft' : 'relayRight';
  const left = side === 1 ? relayGroup(0) : null;
  const found = S.groups.find(g => g.id === S.rules[key] && g !== left);
  if (found) return found;
  const fallback = S.groups.find(g => g !== left);
  S.rules[key] = fallback.id;
  return fallback;
}

function relayTeams(){
  return (typeof matchTeams!=='undefined'&&matchTeams||[relayGroup(0),relayGroup(1)]).map(presentGroup);
}
function pickRelayRunners(group, count) {
  const played = new Set(group.played);
  const fresh = [], used = [];
  for (const name of group.members) (played.has(name) ? used : fresh).push(name);
  return fresh.concat(used).slice(0, count ?? group.members.length);
}

// Only consume the places of players who actually fought, and only at settlement.
function finishRelayRotation(group, active) {
  if (!active.length) return;
  const present = new Set(presentGroup(group).members);
  const seen = new Set(group.played.filter(name => present.has(name)));
  for (const runner of active) {
    if (!present.has(runner.name)) continue;
    if (seen.size >= present.size) seen.clear();
    seen.add(runner.name);
  }
  group.played = Array.from(seen);
}

function relayLimit(groups) {
  const setting = Number(S.rules.relaySize ?? 3);
  const limit = [0,2,3,5].includes(setting) ? setting : 3;
  return Math.min(limit || Infinity, ...groups.map(g => g.members.length));
}

// Selections belong to this lineup, never to the teacher's saved team heroes.
// Rebuild by name so a rematch can rotate the runners without moving their picks.
let relayDraft = null;
const relayPicks = new Map();
function personalRelay() {
  return mode === 'relay' && S.rules.relayRule === 'hp';
}
function makeRelayDraft(groups) {
  const limit = relayLimit(groups);
  const draft = groups.map((group, i) => ({
    selected: 0,
    runners: pickRelayRunners(group, limit).map((name, index) => {
      const key = JSON.stringify([group.classId, group.id, name]);
      const saved = relayPicks.get(key);
      const hero = saved ? heroOf({hero:saved}, i).id : index === 0 ? heroOf(S.teams[i],i).id : null;
      return {key, name, hero};
    })
  }));
  const used = new Set(draft.flatMap(side => side.runners.map(r => r.hero)));
  for (let index = 0; index < limit; index++) {
    for (const [i, side] of draft.entries()) {
      const runner = side.runners[index];
      if (runner.hero) continue;
      runner.hero = (starters.find(h => !used.has(h.id)) || starters[(index * 2 + i) % starters.length]).id;
      used.add(runner.hero);
    }
  }
  if (distinctPick() && !separateRelayHeroes(draft, draftFirst)) {
    // A previously free lineup can use the entire roster. Reserve the last
    // hero for the opponent when entering turn-based selection or replaying.
    const last = starters[starters.length - 1].id;
    for (const runner of draft[draftFirst].runners) {
      if (runner.hero === last) runner.hero = starters[0].id;
    }
    separateRelayHeroes(draft, draftFirst);
  }
  return draft;
}

function useRelayDraft(groups) {
  relayDraft = makeRelayDraft(groups);
  // Also remember automatic picks. Changing only the lead hero must not
  // reshuffle untouched substitutes between the preview and the actual match.
  for (const side of relayDraft) rememberRelayPicks(side);
}
function rememberRelayPicks(side) {
  for (const runner of side.runners) relayPicks.set(runner.key, runner.hero);
}

// Each team locks its whole lineup in turn. A large team can reuse a hero.
function separateRelayHeroes(draft, first) {
  const reserved = new Set(draft[first].runners.map(r => r.hero));
  const other = draft[1-first].runners;
  const pool = starters.filter(h => !reserved.has(h.id));
  if (!pool.length) return false;
  const used = new Set(other.map(r => r.hero));
  for (const runner of other) {
    if (!reserved.has(runner.hero)) continue;
    runner.hero = (pool.find(h => !used.has(h.id)) || pool[0]).id;
    used.add(runner.hero);
  }
  return true;
}

function relaySelection(i) {
  const side = relayDraft?.[i];
  return side?.runners[side.selected] || S.teams[i];
}

function relayFighter(i) {
  const t = game?.relay?.teams[i];
  if (t) return t.runners[t.idx]?.hero ? t.runners[t.idx] : S.teams[i];
  return S.rules.relayRule === 'hp' ? relaySelection(i) : S.teams[i];
}

function relayRuleButtons() {
  const choices = [['hp','个人选将 · 比血量'],['classic','原玩法']];
  return `<div class="draftOptions relayRules" aria-label="车轮战规则">${choices.map(([id,label]) =>
    btn('relayRule', label, S.rules.relayRule === id ? 'selected' : '', id, `aria-pressed="${S.rules.relayRule === id}"`)
  ).join('')}</div>`;
}
act.relayRule = value => {
  if (mode !== 'relay' || !['hp','classic'].includes(value) || S.rules.relayRule === value) return;
  S.rules.relayRule = value;
  save();
  home();
};

// Show a bounded number of seats even when a whole class is on the bench.
function relaySeats(i) {
  const {selected, runners} = relayDraft[i];
  if (!runners.length) return '<div class="relaySeats">请选择有在场成员的队伍</div>';
  const first = Math.floor(selected / 3) * 3;
  const disabled = locked[i] || waitingPick(i);
  const arrow = (index, label, dir) => `<button class="relayPage ${dir}" data-do="relaySeat" data-v="${i}:${index}" aria-label="${sideLabel[i]}${label}" ${disabled || index < 0 || index >= runners.length ? 'disabled' : ''}>${icon('right')}</button>`;
  const cells = runners.slice(first, first + 3).map((runner, offset) => {
    const index = first + offset, hero = heroOf(runner,i);
    const order = index === 0 ? '首发' : `第 ${index + 1} 棒`;
    const title = esc(`${order} · ${runner.name} · ${hero.name}`);
    return `<button data-do="relaySeat" data-v="${i}:${index}" aria-pressed="${selected === index}" aria-label="${title}" title="${title}" ${disabled ? 'disabled' : ''}>
      <b>${esc(runner.name)}</b><small><span>${order} · </span>${esc(hero.name)}</small></button>`;
  }).join('');
  return `<div class="relaySeats" role="group" aria-label="${sideLabel[i]}点队员选英雄">${runners.length > 3 ? arrow(first - 1, '前一组队员', 'prev') : ''}${cells}${runners.length > 3 ? arrow(first + 3, '后一组队员', 'next') : ''}</div>`;
}

function refreshRelaySeat(i) {
  const side = $(`.camp.c${i}`), runner = relaySelection(i);
  clearCaster(i);
  rosterPage[i] = heroOf(runner,i).group ?? rosterPage[i];
  previewStamp[i] = -1000;
  side.querySelector('.relaySeats').outerHTML = relaySeats(i);
  side.querySelector('.onstage').innerHTML = displayHero(i,runner);
  side.querySelector('.rosterBar').innerHTML = barMarkup(i);
}
act.relaySeat = value => {
  const [i,index] = value.split(':').map(Number);
  if (screen !== 'home' || !personalRelay() || locked[i] || waitingPick(i)) return;
  if (!relayDraft[i].runners[index] || relayDraft[i].selected === index) return;
  relayDraft[i].selected = index;
  refreshRelaySeat(i);
  playCue('page',i);
};

const RELAY_CHEST_FIRST_MS = 20000;
const RELAY_CHEST_INTERVAL_MS = 30000;

function initRelay(g) {
  ensureClassroomMeta();
  const groups = relayTeams();
  const limit = relayLimit(groups);
  const byHealth = S.rules.relayRule === 'hp';
  if (byHealth) useRelayDraft(groups);
  const maxHp = limit > 5 ? 1 : 3;

  g.relay = {
    maxHp, byHealth, totalHp: maxHp * limit,
    fastMode: maxHp === 1,
    finish: '',
    winner: -1,
    teams: groups.map((grp, side) => ({
      id: grp.id,
      name: grp.name, classId: grp.classId,
      idx: 0,
      hp: maxHp,
      streak: 0,
      bounty: 0,
      helpLeft: S.rules.relayHelp !== false ? 1 : 0,
      chestReady: false,
      chestNextAt: S.rules.relayChest !== false ? RELAY_CHEST_FIRST_MS : Infinity,
      lastStand: false,
      boostNext: false,
      shield: 0,
      runners: (byHealth ? relayDraft[side].runners : pickRelayRunners(grp, limit).map(name => ({name})))
        .map(({name,hero}) => ({ name, hero, played: false, answered: false, retired: false, out: false, wins: 0, bounty: 0 }))
    }))
  };
}

function relayActiveRunner(side) {
  const t = game?.relay?.teams?.[side];
  if (!t) return '';
  return t.runners[t.idx]?.name || t.name;
}

function relayTeamName(side) {
  if (game?.mode === 'relay' && game.relay?.teams?.[side]) return game.relay.teams[side].name;
  return (matchTeams?.[side]||relayGroup(side)).name;
}

function relayAliveCount(t) {
  const cur = t.runners[t.idx];
  return Math.max(0, t.runners.length - t.idx - (cur?.out || cur?.retired ? 1 : 0));
}

function relayHealth(r, t) {
  const alive = relayAliveCount(t);
  return alive ? t.hp + (alive - 1) * r.maxHp : 0;
}

function relayObjective(g) {
  if (!g.relay) return {};
  const r = g.relay;
  const leftAlive = r.teams.map(relayAliveCount);
  return {
    finish: r.finish || '',
    winner: r.winner,
    leftAlive,
    relayRule: r.byHealth ? 'hp' : 'classic',
    left: r.teams.map(t => relayHealth(r, t)),
    max: r.totalHp,
    relaySummary: {
      teams: r.teams.map(t => ({
        id: t.id, name: t.name, classId: t.classId,
        bounty: t.bounty,
        runners: t.runners.map(x => ({ name: x.name, hero: x.hero, played: !!x.played, answered: x.answered, wins: x.wins, bounty: x.bounty }))
      }))
    }
  };
}

function relayMissionMarkup(g) {
  const r = g.relay;
  if (!r) return '';
  return `<div class="relayHud">
    <div class="relaySide c0" id="relaySide0"></div>
    <div class="relayCenter">
      <span class="relayRuleTip">${r.byHealth ? '全队血量' : r.fastMode ? '极速接力' : '车轮战'}</span>
    </div>
    <div class="relaySide c1" id="relaySide1"></div>
  </div>`;
}

// Per-side action buttons placed right inside each team's own quiz board header (.qTop)
function relayBoardToolsMarkup(side) {
  if (mode !== 'relay' || !game?.relay) return '';
  const t = game.relay.teams[side];
  if (!t) return '';
  const helpBtn = S.rules.relayHelp !== false
    ? `<button class="relayBoardBtn relayHelpBtn" data-do="relayHelp" data-v="${side}" ${t.helpLeft <= 0 || game.state !== 'play' ? 'disabled' : ''}>求助 ×${t.helpLeft}</button>`
    : '';
  const chestBtn = S.rules.relayChest !== false
    ? `<button class="relayBoardBtn relayChestBtn" data-do="openRelayChest" data-v="${side}" ${t.chestReady ? '' : 'hidden'}>领宝箱</button>`
    : '';
  if (!helpBtn && !chestBtn) return '';
  return `<span class="relayBoardTools" id="relayTools${side}">${chestBtn}${helpBtn}</span>`;
}

function syncRelayBoardTools(g) {
  if (!g?.relay) return;
  g.relay.teams.forEach((t, side) => {
    const wrap = $('#relayTools' + side);
    if (!wrap) return;
    const h = wrap.querySelector('.relayHelpBtn');
    if (h) {
      const text='求助 ×'+t.helpLeft;
      if(h.textContent!==text)h.textContent=text;
      const p=g.sides[side];
      const disabled=t.helpLeft<=0||g.state!=='play'||p.until!=null||p.log.length>=p.questions.length;
      if(h.disabled!==disabled)h.disabled=disabled;
    }
    const c = wrap.querySelector('.relayChestBtn');
    if (c && c.hidden===t.chestReady) c.hidden = !t.chestReady;
  });
}

function relayTick(g) {
  if (!g || g.mode !== 'relay' || !g.relay || g.state !== 'play' || S.rules.relayChest === false) return;
  let changed = false;
  g.relay.teams.forEach(t => {
    if (!t.chestReady && g.elapsed >= t.chestNextAt) {
      t.chestReady = true;
      changed = true;
    }
  });
  if (changed) {
    syncRelayBoardTools(g);
    const sides=g.relay.teams.map((t,i)=>t.chestReady?t.name:null).filter(Boolean);
    say(sides.length===2?'双方宝箱已就绪，点击答题区的宝箱领取':sides[0]+' 的宝箱已就绪');
    speakSkill('宝箱就绪',2);
  }
}

function updateRelayMission(g) {
  const r = g.relay;
  if (!r) return {};
  r.teams.forEach((t, side) => {
    const el = $('#relaySide' + side);
    if (!el) return;
    const alive = relayAliveCount(t);
    const cur = t.runners[t.idx] || t.runners[t.runners.length - 1];
    const sig = `${cur?.name}|${t.hp}|${alive}|${t.streak}|${t.lastStand?1:0}|${t.boostNext?1:0}|${t.shield}`;
    if (t._hudSig !== sig) {
      t._hudSig = sig;
      const hearts = Array.from({length:r.maxHp},(_,i)=>i<t.hp?'<i class="on"></i>':'<i></i>').join('');
      const streak = t.streak >= 2 ? `<em class="relayStreak">${t.streak} 连胜</em>` : '';
      const stand = t.lastStand ? `<em class="relayStand">背水一战</em>` : '';
      const boost = (t.shield ? '<em class="relayBoost">护盾×'+t.shield+'</em>' : '') + (t.boostNext ? '<em class="relayBoost">双倍</em>' : '');
      const name = esc(cur?.name || t.name);
      el.innerHTML = `<span class="relayRunner"><b title="${name}">${name}</b>${streak}${stand}${boost}</span><span class="relayHp" aria-label="剩余 ${t.hp} 点生命">${hearts}</span><small>${alive} / ${t.runners.length} 人</small>`;
      if (r.byHealth) {
        ringStage.syncLife(side, relayHealth(r,t), r.totalHp, t.loss, t.ultimate);
        t.loss = 0;
      }
    }
  });
  syncRelayBoardTools(g);
  return {finish:r.finish, winner:r.winner};
}

function enterRelayFighter(p) {
  theatre.replace(p.i, p.nextFighter);
  p.nextFighter = null;
  theatre.restoreAttacks(p.i, p.hits - Math.floor(p.hits / 3));
  theatre.ready(p.i, p.hits % 3 === 2);
}

function replaceRelayFighter(g, i, outgoing, finishMove = false) {
  const t = g.relay.teams[i], runner = t.runners[t.idx];
  if (!runner.hero) return;
  const p = g.sides[i];
  p.nextFighter = heroOf(runner,i);
  if (runner.hero !== outgoing.hero) {
    $(`.duelist.c${i} .matchFace`).innerHTML = portrait(p.nextFighter);
  }
  // The outgoing attacker can finish a three-win move during answer feedback.
  // Revealing the next question also completes the swap after a pause.
  if (!finishMove) enterRelayFighter(p);
}

// Retire the old board immediately. Even a second finger landing in the
// same touch batch must wait for the new runner's own, freshly stamped input.
function relayHandoff(g, answered) {
  g.relay.teams.forEach((team,i) => {
    const before = g.roundReview.relay[i];
    if (team.idx === before.idx) return;
    const p = g.sides[i];
    replaceRelayFighter(g, i, before.runner, p === answered && !lowFX());
    p.stamp++;
    p.picks = [];
    p.tilePage = 0;
    p.pad = null;
    if (String(i) === speakingSide) stopVoice();
    // Submitted answers keep their original player's name through feedback.
    if (p === answered || !p.questions[p.log.length]) return;
    const readyAt = g.elapsed + 320;
    if (p.until != null) {
      p.until = Math.max(p.until, readyAt);
      return;
    }
    const board = $('#board' + i);
    board.stationViewer?.close();
    if (board.classList.contains('reading')) board.scrollTop = 0;
    board.classList.remove('reading','readingOpen','passage','hasArt','isMixed');
    board.innerHTML = `<div class="complete" role="status"><h2>${esc(team.runners[team.idx].name)} 接棒</h2></div>`;
    p.until = readyAt;
  });
}

function relayAnswer(g, p, right, ultimate, status) {
  const r = g.relay;
  const target = r.teams[right ? 1 - p.i : p.i];
  const before = relayHealth(r, target);
  resolveRelayHit(g, p, right, ultimate);
  if (r.byHealth) {
    // Limit damage to this runner's remaining HP. Overkill never spills
    // onto a substitute and a blocked hit contributes no damage.
    const damage = before - relayHealth(r, target);
    const actor = g.roundReview.relay[p.i].runner;
    Object.assign(p.log[p.log.length - 1], {damage, heroName:heroOf(actor, p.i).name});
    target.loss = damage;
    target.ultimate = ultimate;
    if (!right) status.textContent = '答错 · 己方 −1';
    else if (!damage) status.textContent = '护盾抵挡';
    else status.textContent = (ultimate ? '大招' : '命中') + ` · 对方 −${damage}`;
  }
  relayHandoff(g, p);
}

function resolveRelayHit(g, p, right, ultimate) {
  const r = g.relay;
  if (!r || r.finish) return;
  const side = p.i, foeSide = 1 - side;
  const atk = r.teams[side], def = r.teams[foeSide];
  const atkRunner = atk.runners[atk.idx];
  const defRunner = def.runners[def.idx];
  atkRunner.played = defRunner.played = true;
  atkRunner.answered = true;

  if (right) {
    const dmg = (ultimate || atk.boostNext || atk.lastStand) ? 2 : 1;
    if (atk.boostNext) atk.boostNext = false;
    if (atk.lastStand) atk.lastStand = false;
    if (def.shield) { speakSkill('护盾抵挡'); def.shield--; say(def.name+' 的护盾抵挡了本次攻击'); return; }
    def.hp = Math.max(0, def.hp - dmg);

    if (def.hp <= 0) {
      if (defRunner) defRunner.out = true;
      atk.streak++;
      if (atkRunner) atkRunner.wins++;
      if (def.streak >= 2) {
        atk.bounty += 3;
        if (atkRunner) atkRunner.bounty += 3;
        say(`🔥 ${atkRunner?.name || atk.name} 终结连胜！额外 +3 赏金分！`);
        if (typeof speakSkill === 'function') speakSkill('终结连胜');
      }
      def.streak = 0;

      if (def.idx + 1 >= def.runners.length) {
        r.winner = side;
        r.finish = `${atk.name} 车轮全胜`;
        return;
      }

      def.idx++;
      def.hp = r.maxHp;
      def.lastStand = def.idx === def.runners.length - 1;
      const nextDef = def.runners[def.idx];

      if (r.fastMode && atk.streak >= 3 && atk.idx + 1 < atk.runners.length) {
        if (atkRunner) { atkRunner.bounty += 2; atkRunner.retired = true; }
        atk.bounty += 2;
        atk.idx++;
        atk.hp = r.maxHp;
        atk.streak = 0;
        speakSkill('双方换人',5);
        say(`👑 三连胜轮休 +2分！双方换棒：${atk.runners[atk.idx].name} vs ${nextDef.name}`);
      } else {
        atk.hp = Math.min(r.maxHp, atk.hp + 1);
        speakSkill(foeSide?'蓝方接棒':'红方接棒',5);
        say(`⚔️ ${nextDef.name} 登场迎战${def.lastStand ? '（🔥触发背水一战！）' : ''}`);
      }
      play('join');
    }
  } else {
    atk.hp = Math.max(0, atk.hp - 1);
    if (atk.hp <= 0) {
      if (atkRunner) atkRunner.out = true;
      atk.streak = 0;
      if (atk.idx + 1 >= atk.runners.length) {
        r.winner = foeSide;
        r.finish = `${def.name} 车轮全胜`;
        return;
      }
      atk.idx++;
      atk.hp = r.maxHp;
      atk.lastStand = atk.idx === atk.runners.length - 1;
      speakSkill(side?'蓝方接棒':'红方接棒',5);
      say(`⚔️ ${atk.runners[atk.idx].name} 接棒上场${atk.lastStand ? '（🔥触发背水一战！）' : ''}`);
      play('join');
    }
  }
}

act.relayHelp = v => {
  const g = game, side = Number(v);
  if (!g || g.mode !== 'relay' || !g.relay || g.state !== 'play') return;
  const t = g.relay.teams[side];
  if (!t || t.helpLeft <= 0) return;
  if (g.sides[side].until != null || g.sides[side].log.length >= g.sides[side].questions.length) return;
  g.elapsed = performance.now() - g.start;
  if (g.elapsed >= g.limit) return closeRound('时间到');
  clearRoundReview(g);
  t.helpLeft--;
  play('join');
  say(`📣 ${t.name} 发动「摇人求助」！请台下队友大声提示本题答案！`);
  if (typeof speakSkill === 'function') speakSkill(side?'蓝方求助':'红方求助');
  updateRelayMission(g);
};

act.openRelayChest = v => {
  const g = game, side = Number(v);
  if (!g || g.mode !== 'relay' || !g.relay || g.state !== 'play') return;
  const r = g.relay, t = r.teams[side], foe = r.teams[1 - side];
  if (!t || !t.chestReady) return;
  g.elapsed = performance.now() - g.start;
  if (g.elapsed >= g.limit) return closeRound('时间到');
  clearRoundReview(g);
  t.chestReady = false;
  t.chestNextAt = g.elapsed + RELAY_CHEST_INTERVAL_MS;
  const roll = Math.random();
  play('skill');
  wakeClock(g);
  const heal = roll < .35 && t.hp < r.maxHp;
  const boost = roll >= .35 && roll < .72 && !t.boostNext;
  const swap = roll >= .92 && t.hp !== foe.hp;
  if (r.fastMode || !(heal || boost || swap)) {
    speakSkill('获得护盾');
    if (!t.shield) {
      t.shield = 1;
      say(t.name+' 获得护盾，可抵挡对方下一次攻击');
    } else {
      t.shield++;
      say(t.name+' 护盾已叠加，可抵挡 '+t.shield+' 次攻击');
    }
  } else if (roll < .35) {
    t.hp = Math.min(r.maxHp, t.hp + 1);
    say(`🎁 ${t.name} 开启宝箱：【星穹治愈】当前选手回复 1 点血！`);
    if (typeof speakSkill === 'function') speakSkill('恢复生命');
  } else if (roll < .72) {
    t.boostNext = true;
    say(`🎁 ${t.name} 开启宝箱：【必杀充能】下一题答对直接双倍伤害！`);
    if (typeof speakSkill === 'function') speakSkill('必杀充能');
  } else {
    const tmp = t.hp; t.hp = foe.hp; foe.hp = tmp;
    say(`🎁 ${t.name} 触发超级彩蛋！【乾坤大挪移】双方血量瞬间对调！`);
    if (typeof speakSkill === 'function') speakSkill('血量互换');
  }
  updateRelayMission(g);
};

function teamModeSwitcherMarkup() {
  if (mode !== 'tug' && mode !== 'relay' && mode !== 'boss') return '';
  return `<div class="draftOptions teamModeTabs" aria-label="团队争霸子模式">
    ${btn('switchTeamMode', '车轮战', mode === 'relay' ? 'selected' : '', 'relay', `aria-pressed="${mode === 'relay'}"`)}
    ${btn('switchTeamMode', '能量拔河', mode === 'tug' ? 'selected' : '', 'tug', `aria-pressed="${mode === 'tug'}"`)}
    ${btn('switchTeamMode', '全班远征', mode === 'boss' ? 'selected' : '', 'boss', `aria-pressed="${mode === 'boss'}"`)}
  </div>`;
}

function relayConfigBarMarkup() {
  if (mode !== 'relay') return '';
  ensureClassroomMeta();
  const [g0,g1]=relayTeams();
  const groups=S.groups.map(presentGroup);
  const opts = curId => groups.map(g => `<option value="${esc(g.id)}" ${g.id === curId ? 'selected' : ''}>${esc(g.name)} (${g.members.length}人)</option>`).join('');
  const sz = Number(S.rules.relaySize ?? 3);
  const actual = relayLimit([g0,g1]);
  const helpOn = S.rules.relayHelp !== false;
  const chestOn = S.rules.relayChest !== false;
  return `<div class="relaySetupBar">
    <div class="relayMatch">
      ${matchTeams?btn('lineTeams','切回固定队','sm')+'<span>'+tempHint(matchTeams)+'</span>':`<label><i>1P</i><select id="relayLeftSel" aria-label="左队">${opts(g0.id)}</select></label>
      <span>VS</span>
      <label><i>2P</i><select id="relayRightSel" aria-label="右队">${opts(g1.id)}</select></label>
      ${S.groups.length > 2 ? ib('randomRelayPair','swap','随机抽取两队','','sm') : ''}`}
    </div>
    <div class="relaySizePills">
      <span>每队上限</span>
      ${[[2,'2 人'],[3,'3 人'],[5,'5 人'],[0,'不限']].map(([v,txt])=>btn('setRelaySize',txt,'sm',v,`aria-pressed="${sz===v}"`)).join('')}
      <strong>上场 ${actual} 人</strong>
    </div>
    <div class="relayToggles">
      ${btn('toggleRelayOpt','求助','sm','relayHelp',`aria-pressed="${helpOn}"`)}
      ${btn('toggleRelayOpt','宝箱','sm','relayChest',`aria-pressed="${chestOn}"`)}
      ${btn('tempTeams',matchTeams?'调整临时队':'临时组队','sm')}
      ${btn('manageGroups', icon('people') + '管理分组','sm')}
    </div>
  </div>`;
}

// A team setting must not remount both hero portraits or clear a player's lock.
function refreshRelaySetup(){
  const bar=$('.relaySetupBar');
  if(mode!=='relay'||!bar)return home();
  if (personalRelay()) {
    const next = makeRelayDraft(relayTeams());
    if (next.some(({runners},i) => runners.length !== relayDraft[i].runners.length ||
      runners.some((runner,j) => runner.key !== relayDraft[i].runners[j].key))) return home();
  }
  bar.outerHTML=relayConfigBarMarkup();
  bindRelaySetupBar();
  for(const i of [0,1]){
    const label=$('.camp.c'+i+' .teamSign b');
    if(label)label.textContent=relayTeamName(i);
  }
  const hint=$('.draftBar>span');
  if(hint)hint.textContent=modeHint();
}

function bindRelaySetupBar() {
  if (mode !== 'relay') return;
  const l = $('#relayLeftSel'), r = $('#relayRightSel');
  function select(key, other, value) {
    if (S.rules[other] === value) S.rules[other] = S.rules[key];
    S.rules[key] = value;
    save(); refreshRelaySetup();
  }
  if (l) l.onchange = () => select('relayLeft', 'relayRight', l.value);
  if (r) r.onchange = () => select('relayRight', 'relayLeft', r.value);
}

act.randomRelayPair = () => {
  ensureClassroomMeta();
  const pool = S.groups.filter(g => presentGroup(g).members.length);
  if (pool.length < 2) return say('在场队伍不足两队，请调整分组');
  const pair = shuffle(pool).slice(0, 2);
  S.rules.relayLeft = pair[0].id;
  S.rules.relayRight = pair[1].id;
  save();
  say(`已随机抽取：${pair[0].name} vs ${pair[1].name}`);
  refreshRelaySetup();
};
act.switchTeamMode = v => {
  if (!['tug', 'relay', 'boss'].includes(v) || mode === v) return;
  mode = v;
  playCue('switch', v === 'relay' ? 1 : v === 'boss' ? 2 : 0);
  home();
};
act.setRelaySize = v => { if(![0,2,3,5].includes(+v)||S.rules.relaySize===+v)return; S.rules.relaySize = +v; save(); refreshRelaySetup(); };
act.toggleRelayOpt = v => { if(!['relayHelp','relayChest'].includes(v))return; S.rules[v] = S.rules[v]===false; save(); refreshRelaySetup(); };
