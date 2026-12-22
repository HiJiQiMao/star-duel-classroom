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
  return fresh.concat(used).slice(0, count || group.members.length);
}

// Only consume the places of players who actually fought, and only at settlement.
function finishRelayRotation(group, active) {
  const seen = new Set(group.played);
  for (const runner of active) {
    if (seen.size >= group.members.length) seen.clear();
    seen.add(runner.name);
  }
  group.played = Array.from(seen);
}

const RELAY_CHEST_FIRST_MS = 20000;
const RELAY_CHEST_INTERVAL_MS = 30000;

function initRelay(g) {
  ensureClassroomMeta();
  const size = Number(S.rules.relaySize ?? 3);
  const [g0,g1] = relayTeams();
  const limit = Math.min(size || Infinity, g0.members.length, g1.members.length);
  const r0 = pickRelayRunners(g0, limit);
  const r1 = pickRelayRunners(g1, limit);
  const maxHp = limit > 5 ? 1 : 3;

  g.relay = {
    maxHp,
    fastMode: maxHp === 1,
    finish: '',
    winner: -1,
    teams: [g0, g1].map((grp, side) => ({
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
      runners: (side === 0 ? r0 : r1).map(name => ({ name, played: false, retired: false, out: false, wins: 0, bounty: 0 }))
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

function relayObjective(g) {
  if (!g.relay) return {};
  const r = g.relay;
  const leftAlive = r.teams.map(relayAliveCount);
  return {
    finish: r.finish || '',
    winner: r.winner,
    leftAlive,
    relaySummary: {
      teams: r.teams.map(t => ({
        id: t.id, name: t.name, classId: t.classId,
        bounty: t.bounty,
        runners: t.runners.map(x => ({ name: x.name, played: !!x.played, wins: x.wins, bounty: x.bounty }))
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
      <span class="relayRuleTip">${r.fastMode ? '极速接力' : '车轮战'}</span>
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
      el.innerHTML = `<span class="relayRunner"><b>${esc(cur?.name || t.name)}</b>${streak}${stand}${boost}</span><span class="relayHp" aria-label="剩余 ${t.hp} 点生命">${hearts}</span><small>${alive} / ${t.runners.length} 人</small>`;
    }
    const turnEl = $('#board' + side + ' .turn');
    if (turnEl && cur?.name && turnEl.textContent !== cur.name) turnEl.textContent = cur.name;
  });
  syncRelayBoardTools(g);
  return {finish:r.finish, winner:r.winner};
}

function resolveRelayHit(g, p, right, ultimate) {
  const r = g.relay;
  if (!r || r.finish) return;
  const side = p.i, foeSide = 1 - side;
  const atk = r.teams[side], def = r.teams[foeSide];
  const atkRunner = atk.runners[atk.idx];
  const defRunner = def.runners[def.idx];
  atkRunner.played = defRunner.played = true;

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
  const actual = Math.min(sz || Infinity,g0.members.length,g1.members.length);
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
      ${[[3,'3 人'],[5,'5 人'],[0,'不限']].map(([v,txt])=>btn('setRelaySize',txt,'sm',v,`aria-pressed="${sz===v}"`)).join('')}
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
act.setRelaySize = v => { if(![0,3,5].includes(+v)||S.rules.relaySize===+v)return; S.rules.relaySize = +v; save(); refreshRelaySetup(); };
act.toggleRelayOpt = v => { if(!['relayHelp','relayChest'].includes(v))return; S.rules[v] = S.rules[v]===false; save(); refreshRelaySetup(); };
