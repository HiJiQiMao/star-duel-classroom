// 娱乐模式子模式切换（三子连线 / 五子棋 / 知识消消乐）+ 觉醒乱斗配置入口
function funModeSwitcherMarkup() {
  if (mode === 'chaos') {
    const cfg = getChaosCfg();
    const activeCount = activeChaosPool().length;
    const freqText = cfg.intervalSec > 0 ? `每 ${cfg.intervalSec} 秒补给` : '仅开局抽';
    return `<div class="draftOptions chaosCfgQuick">${btn('editChaosCfg', icon('gear') + `配置异能（${activeCount} 种 · ${freqText}）`, 'selected')}</div>`;
  }
  if (!['grid', 'gomoku', 'pairs', 'bomb'].includes(mode)) return '';
  return `<div class="draftOptions funModeTabs" aria-label="娱乐模式子玩法">
    ${btn('switchFunMode', '三子连线', mode === 'grid' ? 'selected' : '', 'grid', `aria-pressed="${mode === 'grid'}"`)}
    ${btn('switchFunMode', '五子棋', mode === 'gomoku' ? 'selected' : '', 'gomoku', `aria-pressed="${mode === 'gomoku'}"`)}
    ${btn('switchFunMode', '知识消消乐', mode === 'pairs' ? 'selected' : '', 'pairs', `aria-pressed="${mode === 'pairs'}"`)}
    ${btn('switchFunMode', '击鼓传花', '', 'bomb')}
  </div>`;
}

act.switchFunMode = v => {
  if (!['grid', 'gomoku', 'pairs', 'bomb'].includes(v) || mode === v) return;
  mode = v;
  playCue('switch', v === 'pairs' ? 2 : v === 'gomoku' ? 1 : 0);
  home();
};

// ===================== 五子棋 (9×9) =====================
const GOMOKU_N = 9, GOMOKU_SIZE = GOMOKU_N * GOMOKU_N;
const gomokuStars = new Set([20, 24, 40, 56, 60]);

function gomokuLine(cells) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let i = 0; i < GOMOKU_SIZE; i++) {
    const side = cells[i];
    if (side == null) continue;
    const r = Math.floor(i / GOMOKU_N), c = i % GOMOKU_N;
    for (let d = 0; d < 4; d++) {
      const dr = dirs[d][0], dc = dirs[d][1];
      const er = r + dr * 4, ec = c + dc * 4;
      if (er < 0 || er >= GOMOKU_N || ec < 0 || ec >= GOMOKU_N) continue;
      const step = dr * GOMOKU_N + dc;
      const p1 = i + step, p2 = p1 + step, p3 = p2 + step, p4 = p3 + step;
      if (cells[p1] === side && cells[p2] === side && cells[p3] === side && cells[p4] === side) {
        return [i, p1, p2, p3, p4];
      }
    }
  }
  return null;
}

function gomokuObjective(g) {
  const l0 = g.sides[0]?.log || [], l1 = g.sides[1]?.log || [];
  const last0 = l0[l0.length - 1], last1 = l1[l1.length - 1];
  const key = `${l0.length}:${last0?.cells || last0?.cell}:${l1.length}:${last1?.cells || last1?.cell}`;
  if (g._gomokuCache && g._gomokuCache.key === key) return g._gomokuCache.val;
  const cells = Array(GOMOKU_SIZE).fill(null);
  for (const p of g.sides) {
    for (const q of p.log) {
      if (Array.isArray(q.cells)) {
        for (const pos of q.cells) if (pos != null) cells[pos] = p.i;
      } else if (q.cell != null) {
        cells[q.cell] = p.i;
      }
    }
  }
  const line = gomokuLine(cells);
  const count = [0, 0];
  for (const side of cells) if (side != null) count[side]++;
  const val = { cells, line, count };
  if (line) val.finish = '五子连珠';
  else if (count[0] + count[1] >= GOMOKU_SIZE) val.finish = '棋盘已满';
  g._gomokuCache = { key, val };
  return val;
}

function gomokuTurn(g) {
  g.phase = 'answer';
  g.extraPlace = 0;
  $('#board' + g.turn)?.classList.remove('gomokuSide');
  showQuestion(g.sides[g.turn]);
  drawGomoku(g);
}

function lastGomokuDrop(g) {
  const ends = g.sides.map(p => p.log.length);
  for (let i = (g.moves?.length || 0) - 1; i >= 0; i--) {
    const side = g.moves[i], item = g.sides[side].log[--ends[side]];
    const pos = item?.cells?.[item.cells.length - 1] ?? item?.cell;
    if (pos != null) return pos;
  }
  return -1;
}

function drawGomoku(g) {
  const o = gomokuObjective(g), panel = $('#board' + (1 - g.turn));
  if (!panel) return;
  const place = g.phase === 'place' && !o.finish, label = sideLabel[g.turn];
  const leftDrops = (g.extraPlace || 0) + 1;
  let grid = panel.querySelector('.gomokuGrid');
  if (!grid) {
    panel.className = `board c${1 - g.turn} chessSide gomokuSide`;
    panel.setAttribute('aria-label', '五子棋棋盘');
    panel.innerHTML = `<div class="gridTitle"><strong class="c${g.turn}" aria-live="polite"></strong><span></span></div>
      <div class="gomokuWrap"><div class="gomokuGrid">${o.cells.map((_, j) =>
        `<button data-do="placeGomoku" data-v="${j}"></button>`).join('')}</div></div>
      <div class="chessHint"></div>`;
    grid = panel.querySelector('.gomokuGrid');
  }
  const last = lastGomokuDrop(g);
  const title = place ? `${label}落子 · 还可落 ${leftDrops} 子` : g.phase === 'wait' ? '回合结束' : `等待${label}答题`;
  panel.querySelector('.gridTitle strong').textContent = o.finish || title;
  panel.querySelector('.gridTitle span').textContent = `红 ${o.count[0]}　蓝 ${o.count[1]}`;
  panel.querySelector('.chessHint').textContent = o.line ? `${label}连成五子，获胜！` : place ? '点击交叉点落子，横、竖、斜连成五子获胜' : '答对落一子，每答对 3 题可连落两子';
  grid.classList.toggle('selecting', place);
  o.cells.forEach((side, j) => {
    const cell = grid.children[j];
    const star = gomokuStars.has(j) ? ' starPt' : '';
    const mark = o.line?.includes(j) ? ' aligned' : j === last ? ' latest' : '';
    const name = `gCell${star}${mark} ${side == null ? 'vacant' : 'c' + side}`;
    if (cell.className !== name) {
      cell.className = name;
      cell.setAttribute('aria-label', `第 ${Math.floor(j / GOMOKU_N) + 1} 行，第 ${j % GOMOKU_N + 1} 列，${side == null ? '空位' : sideLabel[side]}${j === last ? '，上一手' : ''}`);
      cell.innerHTML = side == null ? '' : `<i class="stone s${side}"></i>`;
    }
    const disabled = !place || side != null;
    if (cell.disabled !== disabled) cell.disabled = disabled;
  });
  $('#board' + g.turn).setAttribute('aria-label', label + '答题区');
}

act.placeGomoku = v => {
  const g = game, j = Number(v);
  if (!g || g.state !== 'play' || modal.open || g.mode !== 'gomoku' || g.phase !== 'place' || !Number.isInteger(j) || j < 0 || j >= GOMOKU_SIZE) return;
  if (gomokuObjective(g).cells[j] != null) return;
  g.elapsed = performance.now() - g.start;
  if (g.elapsed >= g.limit) return closeRound('时间到');

  const log = g.sides[g.turn].log;
  const last = log[log.length - 1];
  if (!last?.right) return;
  if (!Array.isArray(last.cells)) last.cells = [];
  last.cells.push(j);
  play('join');

  const o = gomokuObjective(g);
  if (o.finish) {
    g.phase = 'wait';
    drawGomoku(g);
    updateMission(g);
    if (o.line && !lowFX()) burst($$('.gCell')[j], g.turn, 26);
    return closeRound(o.finish);
  }
  if (g.extraPlace > 0) {
    g.extraPlace--;
    drawGomoku(g);
    const st = $('#board' + g.turn + ' .status');
    if (st) st.textContent = '请再落 1 子';
    return;
  }
  g.phase = 'wait';
  g.advanceAt = g.elapsed + 560 * S.rules.pace;
  wakeClock(g);
  const st = $('#board' + g.turn + ' .status');
  if (st) st.textContent = '已落子';
  drawGomoku(g);
  updateMission(g);
  if (queuesDone(g)) closeRound(completedLabel(g));
};

function speakSkill(key,priority=4,text='') {
  if (S.hype && S.sound && typeof rally !== 'undefined') rally.cue(key,priority,text);
}

// 觉醒乱斗
const CHAOS_SKILLS = [
  { id: 'freeze', ico: '❄️', name: '绝对零度', tag: '控制', cat: 'ctrl', desc: '冻结对方 3 秒，暂停答题和使用技能' },
  { id: 'flip', ico: '🎭', name: '镜像颠倒', tag: '干扰', cat: 'prank', desc: '将对方的题目和选项倒转 3 秒' },
  { id: 'fog', ico: '🌫️', name: '迷雾环绕', tag: '干扰', cat: 'prank', desc: '让对方的题目和选项模糊 3 秒' },
  { id: 'eye', ico: '👁️', name: '天眼排错', tag: '辅助', cat: 'buff', desc: '排除本题最多 2 个错误选项' },
  { id: 'thunder', ico: '⚡', name: '天降神雷', tag: '扣分', cat: 'atk', desc: '对方最多扣 20 分，最低为 0 分' },
  { id: 'steal', ico: '💰', name: '偷天换日', tag: '转移', cat: 'atk', desc: '将对方最多 20 分转给己方' },
  { id: 'double', ico: '🔥', name: '双倍得分', tag: '增益', cat: 'buff', desc: '8 秒内答对，基础分翻倍' },
  { id: 'swap', ico: '🔄', name: '乾坤互换', tag: 'SSR', cat: 'ssr', desc: '交换双方当前的总分' },
  { id: 'shield', ico: '🛡️', name: '反伤护盾', tag: '防御', cat: 'buff', desc: '抵挡 1 次攻击，反弹冰冻 3 秒' },
  { id: 'skipWin', ico: '⏱️', name: '极速秒过', tag: '直通', cat: 'buff', desc: '本题直接算答对，固定得 10 分' },
  { id: 'bless', ico: '✨', name: '圣光赐福', tag: '加分', cat: 'buff', desc: '己方立即加 15 分' },
  { id: 'shuffle', ico: '🌀', name: '选项乱序', tag: '干扰', cat: 'prank', desc: '打乱对方当前单选题的选项顺序' },
  { id: 'charge', ico: '💫', name: '能量满溢', tag: '加分', cat: 'buff', desc: '下次答对额外加 10 分' },
  { id: 'magnet', ico: '🧲', name: '积分磁铁', tag: '加分', cat: 'buff', desc: '8 秒内对方每答对 1 题，己方加 5 分' },
  { id: 'guide', ico: '🎯', name: '精准制导', tag: 'SSR', cat: 'ssr', desc: '高亮正确选项，适用于单选和判断题' },
  { id: 'quake', ico: '🌪️', name: '狂风乱舞', tag: '干扰', cat: 'prank', desc: '让对方的答题区晃动 3 秒' },
  { id:'trade', ico:'🪄', name:'移花接木', tag:'换题', cat:'prank', desc:'交换双方尚未作答的题目，题图、答案和解析一起交换' },
  { id:'frost', ico:'💎', name:'冰晶封印', tag:'干扰', cat:'ctrl', desc:'随机冰封对方一个选项 3 秒，点一下破冰，再点作答' }
];

// English is an optional voice layer. Keep the visual skill cards Chinese,
// while giving the announcer a real English phrase when the teacher selects it.
const chaosSkillEnglish = sk => ({
  freeze: 'Absolute Zero', flip: 'Mirror Flip', fog: 'Veil of Mist', eye: 'True Sight',
  thunder: 'Sky Thunder', steal: 'Score Shift', double: 'Double Score', swap: 'Fate Exchange',
  shield: 'Shield Counter', skipWin: 'Instant Pass', bless: 'Holy Blessing', shuffle: 'Chaos Shuffle',
  charge: 'Energy Overflow', magnet: 'Score Magnet', guide: 'Precision Guidance', quake: 'Gale Dance', trade: 'Question Swap', frost: 'Crystal Seal'
}[sk?.id] || 'Special Skill');

function defaultChaosCfg() {
  return {
    opening: true,
    intervalSec: 25,
    maxHand: 2,
    disabled: [],
    customText: ''
  };
}

function getChaosCfg() {
  const cfg = S.chaosCfg || {};
  const intervalSec = [0, 15, 25, 40].includes(cfg.intervalSec) ? cfg.intervalSec : 25;
  return {
    intervalSec,
    opening: !intervalSec || cfg.opening !== false,
    maxHand: [1, 2, 3].includes(cfg.maxHand) ? cfg.maxHand : 2,
    disabled: Array.isArray(cfg.disabled) ? cfg.disabled : [],
    customText: typeof cfg.customText === 'string' ? cfg.customText : ''
  };
}

function parseCustomChaosSkills(text) {
  const list = [];
  for (const raw of (text || '').split('\n')) {
    const parts = raw.split('|').map(clean);
    if (parts.length >= 2 && parts[0]) {
      const name = parts[0].slice(0, 10);
      const kind = parts[1];
      const val = parts.slice(2).join('|');
      const map = { '加分': 'cAdd', '扣分': 'cSub', '冰冻': 'cFreeze', '迷雾': 'cFog', '颠倒': 'cFlip', '公告': 'cNote' };
      const effect = Object.prototype.hasOwnProperty.call(map, kind) ? map[kind] : 'cNote';
      const rawNum = val && Number.isInteger(Number(val)) ? Number(val) : (effect === 'cAdd' || effect === 'cSub' ? 15 : 5);
      const num = (effect === 'cAdd' || effect === 'cSub') ? Math.max(1, Math.min(100, rawNum)) : Math.max(1, Math.min(15, rawNum));
      const desc = effect === 'cAdd' ? `自定义：直接为己方 +${num} 分！`
        : effect === 'cSub' ? `自定义：直接扣除对方 ${num} 分！`
        : effect === 'cFreeze' ? `自定义：冰冻对方 ${num} 秒！`
        : effect === 'cFog' ? `自定义：迷雾干扰对方 ${num} 秒！`
        : effect === 'cFlip' ? `自定义：上下颠倒对方 ${num} 秒！`
        : (val || parts[1]);
      list.push({ id: 'custom_' + list.length, ico: '✨', name, tag: '自定', desc, customEffect: effect, customVal: num, customMsg: val || parts[1] });
    }
  }
  return list;
}

function activeChaosPool() {
  const cfg = getChaosCfg();
  const off = new Set(cfg.disabled);
  const built = CHAOS_SKILLS.filter(s => !off.has(s.id));
  const custom = parseCustomChaosSkills(cfg.customText);
  const pool = [...built, ...custom];
  return pool.length >= 1 ? pool : [CHAOS_SKILLS[0]];
}

// Separate icons keep the settings panel consistent across Windows and mobile fonts.
const chaosGlyphs={
 trade:'M3 5h7v9H3zM14 10h7v9h-7zM13 4h6v3m-3-1 3 1 2-3M11 20H5v-3m-2 3 2-3 3 1',
 frost:'M3 8l4-5h10l4 5-9 13zM3 8h18M8 8l4 13 4-13-4-5z',
 freeze:'M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 4l3 3 3-3M9 20l3-3 3 3M4 11l3-1-1-4m12 0-1 4 3 1M4 13l3 1-1 4m12 0-1-4 3-1',
 flip:'M12 3v18M3 6l6 3v9l-6 3zM21 6l-6 3v9l6 3z',
 fog:'M3 8h11a3 3 0 1 0-3-3M5 12h14a2 2 0 1 0-2-2M2 16h12a3 3 0 1 1-3 3M18 16h3',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 thunder:'M14 2 4 14h7l-1 8 10-13h-8Z',
 steal:'M14 5H5l3-3M5 5l3 3M10 19h9l-3-3M19 19l-3 3M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 10v4m-2-2h4',
 double:'M3 5l7 7-7 7M12 5l7 7-7 7',
 swap:'M4 10a8 8 0 0 1 14-3l2 3m-5 0h5V5M20 14a8 8 0 0 1-14 3l-2-3m5 0H4v5',
 shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
 skipWin:'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0M9 2h6M12 2v4M12 14l4-4M19 7l2-2',
 bless:'M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9M19 2v6m-3-3h6M18 17v4m-2-2h4',
 shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3',
 charge:'M12 2 4 13h7l-1 9L21 9h-8zM3 4h3m-1.5-1.5v3M18 19h4m-2-2v4',
 magnet:'M4 4v10a8 8 0 0 0 16 0V4h-5v10a3 3 0 0 1-6 0V4zM4 9h5m6 0h5',
 guide:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5M12 12l9-9m-4 1v3h3',
 quake:'M3 5h18M5 9h14M9 13h12M6 17h10m-7 4h4'
};
const chaosShort=['冻结对手 3 秒','倒转题目和选项 3 秒','模糊题目和选项 3 秒','排除最多 2 个错项',
 '对方最多扣 20 分','转走对方最多 20 分','8 秒内基础分翻倍','交换双方总分',
 '挡一次攻击，反冻 3 秒','本题直接得 10 分','立即加 15 分','打乱对方单选题的选项',
 '下次答对多得 10 分','8 秒内对手每答对一题，己方加 5 分','高亮正确选项','晃动对方答题区 3 秒','双方交换当前题目','随机冻一项，点一下破冰'];
function showChaosCfg(cfg){
 const off=new Set(cfg.disabled);
 const cards=CHAOS_SKILLS.map((sk,i)=>`<label class="chaosChk cat-${sk.cat}" title="${esc(sk.desc)}">
  <input type="checkbox" data-csk="${sk.id}" aria-label="${esc(sk.name+'，'+sk.desc)}" ${off.has(sk.id)?'':'checked'}>
  <span class="ccTile"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${chaosGlyphs[sk.id]}"/></svg></i>
  <span class="ccTitle"><b>${sk.name}</b><em>${sk.tag}</em></span><small>${chaosShort[i]}</small>
  <span class="ccMark">${icon('check')}</span></span></label>`).join('');
 const choices=(id,label,value,items)=>`<fieldset class="ccSetting"><legend>${label}</legend><div>${items.map(([v,t])=>`<label><input type="radio" name="${id}" value="${v}" ${value===v?'checked':''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
 const body=`<div class="ccSetup">
  ${choices('ccInterval','补给间隔',cfg.intervalSec,[[15,'15 秒'],[25,'25 秒'],[40,'40 秒'],[0,'仅开局']])}
  ${choices('ccHand','手牌上限',cfg.maxHand,[[1,'1 张'],[2,'2 张'],[3,'3 张']])}
  <label class="ccOpen">开局选卡<input id="ccOpening" type="checkbox" role="switch" ${cfg.opening?'checked':''}><i></i></label>
 </div>
 <div class="ccNav"><div>${btn('ccPage','内置异能 <span id="ccCount"></span>','','pool')}${btn('ccPage','自定义 <span id="ccExtra"></span>','','custom')}</div>
 <div id="ccActions">${btn('chaosChkAll','全选','sm subtle','1')}${btn('chaosChkAll','清空选择','sm subtle','0')}</div></div>
 <div id="ccPool" class="chaosChkGrid">${cards}</div>
 <div id="ccTools" hidden>
  <div class="ccBuilder">
   <label>技能名<input id="ccName" maxlength="10" placeholder="例如 知识之星"></label>
   <label>效果<select id="ccKind">${['加分','扣分','冰冻','迷雾','颠倒','公告'].map(k=>'<option>'+k+'</option>').join('')}</select></label>
   <label><span id="ccUnit">分值（1–100）</span><input id="ccValue" inputmode="numeric" value="15"></label>
   ${btn('ccAdd',icon('plus')+'添加异能','sm')}
  </div>
  <label for="ccCustom">自定义清单</label>
  <p class="note">上方添加，或在这里批量粘贴。每行一个，按「技能名 | 效果 | 数值或公告」填写。删除整行即可移除。</p>
  <textarea id="ccCustom" aria-label="自定义异能" rows="5" placeholder="知识之星 | 加分 | 15&#10;合作加油 | 公告 | 为对方的精彩表现鼓掌！">${esc(cfg.customText)}</textarea>
  <small class="note">加分、扣分可填 1–100 分，冰冻、迷雾、颠倒可填 1–15 秒。</small>
 </div>`;
 panel(icon('bolt')+'觉醒乱斗 · 配置异能',body,
  btn('resetChaosCfg',icon('restore')+'恢复默认','subtle')+'<i class="fill"></i><span id="ccTotal" aria-live="polite"></span>'+btn('close','取消')+btn('saveChaosCfg','保存配置','primary'),
  {size:'wide chaosWindow'});
 const opening=$('#ccOpening'),custom=$('#ccCustom'),kind=$('#ccKind'),value=$('#ccValue');
 let allowOpening=cfg.opening;
 function sync(){
  opening.disabled=ccSetting('ccInterval')===0;
  opening.checked=opening.disabled||allowOpening;
  opening.parentElement.title=opening.disabled?'仅开局补给时，必须开启选卡':'开局由双方各选一张卡';
 }
 opening.onchange=()=>allowOpening=opening.checked;
 $$('input[name=ccInterval]').forEach(r=>r.onchange=sync);
 $$('[data-csk]').forEach(el=>el.onchange=ccTotals);
 custom.oninput=ccTotals;
 kind.onchange=()=>{
  const note=kind.value==='公告',points=['加分','扣分'].includes(kind.value);
  $('#ccUnit').textContent=note?'公告内容':points?'分值（1–100）':'秒数（1–15）';
  value.inputMode=note?'text':'numeric';value.value=note?'':points?'15':'3';
 };
 sync();ccTotals();act.ccPage('pool');
}
function ccSetting(id){return Number($('input[name="'+id+'"]:checked').value)}
function ccTotals(){
 const count=$$('[data-csk]:checked').length,n=$('#ccCustom').value.split('\n').filter(s=>s.trim()).length;
 $('#ccCount').textContent=count+' / '+CHAOS_SKILLS.length;
 $('#ccExtra').textContent=n;
 $('#ccTotal').textContent='已选 '+(count+n)+' 种异能';
}
act.ccPage=id=>{
 const custom=id==='custom';
 $('#ccPool').hidden=$('#ccActions').hidden=custom;
 $('#ccTools').hidden=!custom;
 $$('[data-do=ccPage]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.v===id)));
};
act.ccAdd=()=>{
 const field=$('#ccName'),name=clean(field.value),kind=$('#ccKind').value,val=clean($('#ccValue').value);
 if(!name||name.includes('|'))return say('请填写技能名，名称中不能包含 |');
 const max=['加分','扣分'].includes(kind)?100:15;
 if(kind==='公告'?!val:(!Number.isInteger(+val)||+val<1||+val>max))return say(kind==='公告'?'请填写公告内容':'请填写 1–'+max+' 的整数');
 const box=$('#ccCustom');
 box.value=(box.value.trimEnd()+'\n'+[name,kind,val].join(' | ')).trimStart();
 box.scrollTop=box.scrollHeight;field.value='';ccTotals();field.focus();
};
act.editChaosCfg=()=>showChaosCfg(getChaosCfg());
act.chaosChkAll=v=>{$$('[data-csk]').forEach(el=>el.checked=v==='1');ccTotals()};
act.resetChaosCfg=()=>showChaosCfg(defaultChaosCfg());

act.saveChaosCfg = () => {
  if(clean($('#ccName').value)) {act.ccPage('custom');$('#ccName').focus();return say('请先添加这张异能卡，或清空技能名');}
  const disabled = $$('[data-csk]').filter(el => !el.checked).map(el => el.dataset.csk);
  const customText = $('#ccCustom')?.value || '';
  const rows = customText.split('\n');
  const invalid=(i,message)=>{
    act.ccPage('custom');
    const box=$('#ccCustom'),start=rows.slice(0,i).join('\n').length+(i?1:0);
    box.focus();box.setSelectionRange(start,start+rows[i].length);
    say(message);
  };
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i].trim()) continue;
    const [name, kind, ...rest] = rows[i].split('|').map(clean);
    const max = ['加分', '扣分'].includes(kind) ? 100 : ['冰冻', '迷雾', '颠倒'].includes(kind) ? 15 : 0;
    const n = Number(rest.join('|'));
    if (!name || name.length > 10 || !(max || kind === '公告')) return invalid(i,`请检查第 ${i + 1} 行的技能名（1–10 个字）和类型`);
    if (max && (!Number.isInteger(n) || n < 1 || n > max)) return invalid(i,`第 ${i + 1} 行的${kind}请填 1–${max} 的整数`);
    if (!max && !rest.join('|')) return invalid(i,`请填写第 ${i + 1} 行的公告内容`);
  }
  const kept = CHAOS_SKILLS.length - disabled.length + parseCustomChaosSkills(customText).length;
  if (kept < 1) return say('请至少启用 1 种内置或自定义异能');
  const intervalSec = ccSetting('ccInterval');
  const opening = !intervalSec || $('#ccOpening').checked;
  if (!opening && S.rules.timer && intervalSec >= S.rules.timer) return say('首次抽卡时间超过本局时长，请缩短间隔或开启开局选卡');
  const previous = S.chaosCfg;
  S.chaosCfg = {
    opening, intervalSec,
    maxHand: ccSetting('ccHand'),
    disabled,
    customText
  };
  if (!save(true)) {
    S.chaosCfg = previous;
    return say('技能设置未保存，请检查本机存储空间');
  }
  dismiss();
  if (screen === 'home' && mode === 'chaos') {
    const quick=$('.chaosCfgQuick'),hint=$('.draftBar>span');
    if(quick)quick.outerHTML=funModeSwitcherMarkup();
    if(hint)hint.textContent=modeHint();
  }
  say(`觉醒配置已保存（共 ${kept} 种异能）`);
};

function initChaos(g) {
  const cfg = getChaosCfg();
  const intervalMs = cfg.intervalSec > 0 ? cfg.intervalSec * 1000 : Infinity;
  g.chaos = {
    pool: activeChaosPool(),
    intervalMs,
    maxHand: cfg.maxHand,
    opening: cfg.opening,
    openingActive: false,
    openingElapsed: 0,
    openingLimit: 6000,
    sides: [0, 1].map(() => ({
      hand: [], drafting: null, draftDeadline: 0, waitingOther: false,
      redraftReady: false, nextRedraftAt: intervalMs,
      frozenUntil: 0, fogUntil: 0, flipUntil: 0, quakeUntil: 0,
      doubleUntil: 0, magnetUntil: 0, chargeNext: false, shield: 0
    }))
  };
}

// The main clock sleeps between changes. Return an elapsed timestamp, never a delay
// from the last timer callback. Draft and effect deadlines can fall between seconds.
function nextChaosWake(g) {
  const c = g.chaos;
  if (!c || g.state !== 'play') return Infinity;
  const nextDigit = (end, now) => end - Math.max(0, Math.ceil((end - now) / 1000) - 1) * 1000;
  if (c.openingActive) return nextDigit(c.openingLimit, c.openingElapsed) - c.openingElapsed;
  let next = Infinity;
  for (const [i, cs] of c.sides.entries()) {
    if (!cs.redraftReady && !cs.drafting && g.sides[i].log.length < g.sides[i].questions.length) next = Math.min(next, cs.nextRedraftAt);
    if (cs.drafting) next = Math.min(next, nextDigit(cs.draftDeadline, g.elapsed));
    for (const end of [cs.frozenUntil, cs.doubleUntil, cs.magnetUntil,cs.seal?.end]) {
      if (end > g.elapsed) next = Math.min(next, nextDigit(end, g.elapsed));
    }
    for (const end of [cs.fogUntil, cs.flipUntil, cs.quakeUntil]) {
      if (end > g.elapsed) next = Math.min(next, end);
    }
  }
  return next;
}

function grantChaosDirect(g, side, sk) {
  if (typeof clearRoundReview === 'function') clearRoundReview(g);
  const cs = g.chaos.sides[side];
  if (cs.hand.length >= g.chaos.maxHand) cs.hand.shift();
  cs.hand.push(sk);
  cs.drafting = null;
  cs.draftDeadline = 0;
}

function startChaosOpening(g) {
  const c = g?.chaos;
  if (!c?.opening) return;
  if (c.pool.length === 1) {
    const sk = c.pool[0];
    for (const side of [0, 1]) grantChaosDirect(g, side, sk);
    syncChaosUI(g);
    say(`双方已获得「${sk.name}」，点击技能卡即可使用`);
    return;
  }
  c.openingActive = true;
  c.openingLastNow = performance.now();
  g.start = c.openingLastNow;
  g.elapsed = 0;
  for (const side of [0, 1]) openChaosDraft(g, side, true);
  syncChaosUI(g);
}

function finishChaosOpening(g, now) {
  const c = g.chaos;
  if (!c.openingActive) return;
  c.openingActive = false;
  c.sides.forEach((cs, side) => {
    if (cs.drafting) grantChaosDirect(g, side, cs.drafting[0]);
    cs.waitingOther = false;
    $('#board' + side)?.querySelector('.chaosDraftOverlay')?.remove();
  });
  g.start = now;
  g.elapsed = 0;
  g.last = -1;
  play('go');
  if (typeof rally !== 'undefined') rally.call(0,'开始答题');
  say('异能已就绪，点答题区上方的技能卡释放',2000);
  syncChaosUI(g);
  wakeClock(g);
}

function chaosOpeningTick(g, now) {
  const c = g?.chaos;
  if (!c?.openingActive) return;
  g.start = now;
  g.elapsed = 0;
  c.openingElapsed += Math.max(0, now - c.openingLastNow);
  c.openingLastNow = now;
  const remaining = c.openingLimit - c.openingElapsed;
  if (remaining <= 0) return finishChaosOpening(g, now);
  const seconds = Math.ceil(remaining / 1000);
  if (c._lastOpenSec === seconds) return;
  c._lastOpenSec = seconds;
  for (const side of [0, 1]) {
    const badge = $('#board' + side)?.querySelector('.chaosTimerBadge');
    if (badge) badge.textContent = seconds + '秒';
  }
}

// Read the real clock on input too. A delayed timer must not allow a late cast.
function chaosInput(g) {
  if (!g?.chaos || g.mode !== 'chaos' || g.state !== 'play' || modal.open) return false;
  const now = performance.now();
  if (g.chaos.openingActive) {
    chaosOpeningTick(g, now);
    return g.chaos.openingActive;
  }
  g.elapsed = Math.max(0, now - g.start);
  if (g.elapsed < g.limit) return true;
  closeRound('时间到');
  return false;
}

function openChaosDraft(g, side, isOpening = false) {
  const cs = g.chaos.sides[side], pool = g.chaos.pool;
  cs.redraftReady = false;
  cs.waitingOther = false;
  if (pool.length === 1) {
    grantChaosDirect(g, side, pool[0]);
    play('join');
    say(`${sideLabel[side]}获得「${pool[0].name}」`);
    return;
  }
  cs.drafting = shuffle(pool).slice(0, 3);
  cs.draftDeadline = isOpening ? 0 : g.elapsed + 5000;
  renderChaosDraftOnBoard(g, side, isOpening);
}

function renderChaosDraftOnBoard(g, side, isOpening) {
  const board = $('#board' + side);
  const cs = g.chaos.sides[side];
  if (!board || !cs.drafting) return;
  const n = cs.drafting.length;
  const cards = cs.drafting.map((sk, idx) =>
    `<button class="chaosPickCard ${sk.tag === 'SSR' ? 'ssr' : ''}" style="--ci:${idx}" data-do="pickChaosSkill" data-v="${side}:${idx}">
      <span class="cpKey">${keys[side][idx]}</span>
      <span class="cpTag">${sk.tag}</span>
      <span class="cpIco">${sk.ico}</span>
      <b>${esc(sk.name)}</b>
      <small>${esc(sk.desc)}</small>
    </button>`
  ).join('');
  const seconds = Math.ceil((isOpening ? g.chaos.openingLimit - g.chaos.openingElapsed : cs.draftDeadline - g.elapsed) / 1000);
  board.insertAdjacentHTML('beforeend',
    `<div class="chaosDraftOverlay">
      <div class="chaosDraftHead">${isOpening ? '开局觉醒' : '技能补给'} · ${n} 选 1 <em class="chaosTimerBadge">${seconds}秒</em></div>
      <div class="chaosDraftCards cols${n}">${cards}</div>
      <small class="chaosDraftHint">${isOpening ? '双方选好后开始计时' : '选卡期间对局继续计时'} · 超时自动选择第一张</small>
    </div>`);
}

function confirmChaosPick(g, side, idx) {
  const cs = g.chaos.sides[side], sk = cs.drafting[idx];
  if (!sk) return;
  grantChaosDirect(g, side, sk);
  play('join');
  const overlay = $('#board' + side)?.querySelector('.chaosDraftOverlay');
  if (g.chaos.openingActive) {
    if (!g.chaos.sides[1 - side].drafting) return finishChaosOpening(g, g.chaos.openingLastNow);
    cs.waitingOther = true;
    const seconds = Math.ceil((g.chaos.openingLimit - g.chaos.openingElapsed) / 1000);
    if (overlay) overlay.innerHTML = `<div class="chaosWaitBox"><span class="cpIco">${sk.ico}</span><b>已选择「${esc(sk.name)}」</b><small>等待对方选卡 <em class="chaosTimerBadge">${seconds}秒</em></small></div>`;
  } else {
    overlay?.remove();
    say(`${sideLabel[side]}获得「${sk.name}」，点击技能卡即可使用`);
  }
  syncChaosUI(g);
  wakeClock(g);
}

act.pickChaosSkill = v => {
  const [side, idx] = v.split(':').map(Number), g = game;
  if (!chaosInput(g)) return;
  const cs = g.chaos.sides[side];
  if (!cs?.drafting) return;
  confirmChaosPick(g, side, cs.draftDeadline && g.elapsed >= cs.draftDeadline ? 0 : idx);
};

window.addEventListener('keydown', e => {
  const g = game;
  if (!g?.chaos || g.state !== 'play' || modal.open || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = shortcuts.indexOf(e.code);
  if (k < 0) return;
  const side = k >> 2, idx = k % 4;
  if (!g.chaos.sides[side].drafting) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  act.pickChaosSkill(side + ':' + idx);
}, true);

act.openChaosRedraft = v => {
  const side = Number(v), g = game;
  if (!chaosInput(g) || g.chaos.openingActive) return;
  const cs = g.chaos.sides[side], p = g.sides[side];
  if (!cs?.redraftReady || !chaosCanAnswer(g, p) || p.until !== null || !p.questions[p.log.length]) return;
  if (typeof clearRoundReview === 'function') clearRoundReview(g);
  cs.nextRedraftAt = g.elapsed + g.chaos.intervalMs;
  openChaosDraft(g, side);
  syncChaosUI(g);
  wakeClock(g);
};

function chaosBoardToolsMarkup(side) {
  if (mode !== 'chaos' || !game?.chaos) return '';
  const cs = game.chaos.sides[side];
  cs._toolsSig = cs._fxSig = cs._buffSig = '';
  cs.choices = null;
  return `<span class="chaosTools" id="chaosTools${side}"><span class="chaosHand"></span><span class="chaosBuffs"></span></span>`;
}

function syncChaosUI(g) {
  if (!g?.chaos) return;
  const now = g.elapsed;
  const seconds = end => Math.max(0, Math.ceil((end - now) / 1000));
  g.chaos.sides.forEach((cs, side) => {
    const p = g.sides[side], done = p.log.length >= p.questions.length;
    const board = $('#board' + side);
    if (!board) return;
    if(cs.seal){
      if(done||p.until!=null||!sealAlive(cs.seal,p,now))cs.seal=null;
      drawSeal(board,cs.seal,p,now);
    }
    const frRem = done ? 0 : seconds(cs.frozenUntil);
    const locked = cs.drafting || cs.waitingOther || frRem > 0;
    const isFog = !done && cs.fogUntil > now, isFlip = !done && cs.flipUntil > now, isQuake = !done && cs.quakeUntil > now;
    const fxSig = `${frRem}|${isFog}|${isFlip}|${isQuake}|${!!locked}`;
    if (cs._fxSig !== fxSig) {
      cs._fxSig = fxSig;
      board.classList.toggle('chaosFog', isFog);
      board.classList.toggle('chaosFlip', isFlip);
      board.classList.toggle('chaosQuake', isQuake);
      board.classList.toggle('chaosLocked', !!locked);
      if (locked && board.classList.contains('reading')) board.scrollTop = 0;
      for (const el of board.querySelectorAll('.qTop,.question,.answers,.mixInput')) el.inert = !!locked;
      let ice = board.querySelector('.chaosIceMask');
      if (frRem > 0) {
        if (!ice) board.insertAdjacentHTML('beforeend', `<div class="chaosIceMask">❄️ 冰冻中 · ${frRem} 秒</div>`);
        else ice.textContent = `❄️ 冰冻中 · ${frRem} 秒`;
      } else ice?.remove();
    }
    if (cs.drafting && !board.querySelector('.chaosDraftOverlay')) renderChaosDraftOnBoard(g, side, g.chaos.openingActive);
    if (done) {
      const total = board.querySelector('.complete p');
      if (total) total.textContent = `答对 ${p.hits} / ${p.log.length} 题 · ${p.score} 分`;
    }
    const wrap = $('#chaosTools' + side);
    if (!wrap) return;
    const ready = cs.redraftReady && !cs.drafting && !done;
    const sig = `${cs.hand.map(s => s.id).join(',')}|${ready}|${done}`;
    if (cs._toolsSig !== sig) {
      cs._toolsSig = sig;
      const handHtml = done ? '' : cs.hand.map((sk, idx) =>
        `<button class="chaosSkillBtn ${sk.tag === 'SSR' ? 'ssr' : ''}" data-do="castChaos" data-v="${side}:${idx}" title="${esc(sk.desc)}" aria-label="使用${esc(sk.name)}，${esc(sk.desc)}">${sk.ico} ${esc(sk.name)}</button>`
      ).join('');
      const full = cs.hand.length >= g.chaos.maxHand;
      const redraftHtml = ready
        ? `<button class="chaosRedraftBtn" data-do="openChaosRedraft" data-v="${side}" title="${full ? '替换最早获得的卡牌' : '抽取新技能'}">${full ? '换首张' : '抽新技能'}</button>`
        : '';
      wrap.querySelector('.chaosHand').innerHTML = handHtml + redraftHtml;
    }
    const dbRem = seconds(cs.doubleUntil), mgRem = seconds(cs.magnetUntil);
    const buffSig = `${cs.shield}|${dbRem}|${mgRem}|${cs.chargeNext}`;
    if (cs._buffSig !== buffSig) {
      cs._buffSig = buffSig;
      wrap.querySelector('.chaosBuffs').innerHTML = [
        cs.shield > 0 ? `<em class="cBuff sh">🛡️×${cs.shield}</em>` : '',
        dbRem > 0 ? `<em class="cBuff db">×2 · ${dbRem}s</em>` : '',
        mgRem > 0 ? `<em class="cBuff mg">🧲 ${mgRem}s</em>` : '',
        cs.chargeNext ? '<em class="cBuff db">💫 +10</em>' : ''
      ].join('');
    }
  });
}

function chaosTick(g) {
  if (!g?.chaos || g.state !== 'play' || g.chaos.openingActive) return;
  const ready = [];
  g.chaos.sides.forEach((cs, side) => {
    const p = g.sides[side];
    if (cs.drafting) {
      const rem = cs.draftDeadline - g.elapsed;
      if (rem <= 0) confirmChaosPick(g, side, 0);
      else {
        const badge = $('#board' + side)?.querySelector('.chaosTimerBadge');
        const label = Math.ceil(rem / 1000) + '秒';
        if (badge && badge.textContent !== label) badge.textContent = label;
      }
    }
    if (p.log.length < p.questions.length && !cs.redraftReady && !cs.drafting && g.elapsed >= cs.nextRedraftAt) {
      cs.redraftReady = true;
      ready.push(sideLabel[side]);
    }
  });
  if (ready.length) say(`${ready.length === 2 ? '双方' : ready[0]}可以抽取新技能了`);
  syncChaosUI(g);
}

function chaosCanAnswer(g, p) {
  if (g.mode !== 'chaos' || !g.chaos) return true;
  const cs = g.chaos.sides[p.i];
  return !g.chaos.openingActive && !cs.drafting && !cs.waitingOther && cs.frozenUntil <= g.elapsed;
}

// The wardrobe tracks a live index. Hero players advance with their log.
const taskPosition=p=>p.index??p.log.length;
function sameTask(a,b){
 if((a.pic||'')!==(b.pic||''))return false;
 // A challenge can hide coefficients and show identical reactants for two
 // different equations. Match the original reaction, not its display text.
 if(a.chem||b.chem)return !!a.chem&&!!b.chem&&(a.chem.formula||a.answer)===(b.chem.formula||b.answer)&&a.chem.condition===b.chem.condition;
 return a.prompt===b.prompt;
}
function canTradeTasks(a,b){
 const x=a.questions[taskPosition(a)],y=b.questions[taskPosition(b)];
 if(!x||!y||a.picks?.length||b.picks?.length||a.pad||b.pad)return false;
 const seen=(p,q)=>p.questions.slice(0,taskPosition(p)+1).some(t=>sameTask(t,q));
 return !seen(a,y)&&!seen(b,x);
}
function tradeTasks(a,b){
 const x=a.questions[taskPosition(a)],y=b.questions[taskPosition(b)];
 // A short bank can include the incoming question later on the same side.
 // Put the outgoing question there so the pupil still sees it exactly once.
 for(const [p,incoming,outgoing] of [[a,y,x],[b,x,y]]){
  const i=taskPosition(p),later=p.questions.findIndex((q,j)=>j>i&&sameTask(q,incoming));
  if(later>=0)p.questions[later]={...outgoing,options:[...(outgoing.options||[])]};
  p.questions[i]=incoming;
 }
}
function sealOption(q,stamp,now,excluded){
 if(!q||compound(q)||q.kind==='整题截图')return;
 const candidates=q.options.map((_,i)=>i).filter(i=>!excluded?.has(i));
 if(candidates.length<2)return;
 // Draw independently of correctness. Any frozen tile can be opened
 // immediately. A tap to break the seal is never graded as an answer.
 return {index:candidates[Math.floor(Math.random()*candidates.length)],stamp,end:now+3000};
}
function sealAlive(seal,p,now){return !!seal&&seal.stamp===p.stamp&&seal.end>now}
function drawSeal(root,seal,p,now){
 const index=sealAlive(seal,p,now)?seal.index:-1;
 for(const b of root.querySelectorAll('.ans,.silkOption')){
  const on=Number(b.dataset.v.split(':')[1])===index;
  if(on){b.dataset.ice='点破冰 · '+Math.ceil((seal.end-now)/1000);b.setAttribute('aria-description','点击破冰后再选')}
  else if(b.dataset.ice){delete b.dataset.ice;b.removeAttribute('aria-description')}
 }
}
// Keep indices, since a teacher undo rebuilds the controls with a new stamp.
function chaosChoices(cs,p) {
  if(cs.choices?.stamp!==p.stamp)cs.choices={stamp:p.stamp,removed:new Set()};
  return cs.choices;
}

function chaosChoiceBlocked(g, p, j) {
  const cs=g.chaos?.sides[p.i],choices=cs?.choices;
  if(sealAlive(cs?.seal,p,g.elapsed)&&cs.seal.index===j){
    cs.seal=null;const board=$('#board'+p.i);if(board)drawSeal(board,null,p,g.elapsed);
    play('tap');say('已破冰，再点一下即可作答');return true;
  }
  return !!choices && choices.stamp===p.stamp && choices.removed.has(j);
}

function restoreChaosChoices(g,p,choices) {
  if(!choices)return;
  const wrap=$('#board'+p.i)?.querySelector('.answers');
  if(!wrap)return;
  const buttons=[...wrap.children];
  for(const j of choices.removed){
    buttons[j].disabled=true;
    buttons[j].classList.add('chaosEliminated');
  }
  if(choices.guided!=null)buttons[choices.guided].classList.add('chaosGuided');
  if(choices.order)wrap.append(...choices.order.map(j=>buttons[j]));
  g.chaos.sides[p.i].choices={...choices,stamp:p.stamp};
}

function chaosScoreGain(g, side, baseGain) {
  if (g.mode !== 'chaos' || !g.chaos || !baseGain) return baseGain;
  const cs = g.chaos.sides[side];
  let out = cs.doubleUntil > g.elapsed ? baseGain * 2 : baseGain;
  if (cs.chargeNext) { cs.chargeNext = false; out += 10; }
  return out;
}

function resolveChaosAnswer(g, p, right) {
  if (!g?.chaos) return;
  const other = 1 - p.i;
  if (right && g.chaos.sides[other].magnetUntil > g.elapsed) {
    const foe = g.sides[other];
    foe.score += 5;
    scoreView(foe, 5, false, false);
    say(`🧲 ${sideLabel[other]}的积分磁铁生效，加 5 分`);
  }
  syncChaosUI(g);
}

function chaosPass(g, p, q) {
  if (String(p.i) === speakingSide) stopVoice();
  const ultimate = (p.hits+1)%3===0;
  recordAnswer(p, { ...q, chosen: '极速秒过', right: true, gain: 10, player: player(p.i, p.log.length) });
  scoreView(p, 10, ultimate);
  const board = $('#board' + p.i);
  board.classList.add('success');
  board.querySelector('.status').textContent = '极速秒过 +10';
  if (compound(q)) lockInput(board, q, false);
  else for (const b of board.querySelectorAll('.ans')) {
    b.disabled = true;
    if (q.options[Number(b.dataset.v.split(':')[1])] === q.answer) b.classList.add('correct');
  }
  const marker = board.querySelector('.track .now');
  if (marker) marker.className = 'ok';
  highlights.score(g,p,10,ultimate);
  reward(board,p.i,ultimate);
  theatre.strikeAt(p.i,ultimate);
  resolveChaosAnswer(g,p,true);
  afterAnswer(g, p, true, (ultimate&&!g.perfectWin?1390:820) * S.rules.pace);
}

act.castChaos = v => {
  const [side, idx] = v.split(':').map(Number), g = game;
  if (!chaosInput(g) || g.chaos.openingActive) return;
  const me = g.chaos.sides[side], foeSide = 1 - side, foe = g.chaos.sides[foeSide];
  const sk = me?.hand[idx];
  const pMe = g.sides[side], pFoe = g.sides[foeSide];
  if (!sk || !chaosCanAnswer(g, pMe)) return;
  const q = pMe.questions[pMe.log.length], target = pFoe.questions[pFoe.log.length];
  if (!q || pMe.until !== null) return say('请在答题时使用技能');
  const id = sk.customEffect || sk.id;
  const timed = { freeze: 'frozenUntil', cFreeze: 'frozenUntil', fog: 'fogUntil', cFog: 'fogUntil', flip: 'flipUntil', cFlip: 'flipUntil', quake: 'quakeUntil' }[id];
  const offensive = timed || ['shuffle', 'thunder', 'steal', 'swap', 'cSub','trade','frost'].includes(id);
  const label = sideLabel[side], other = sideLabel[foeSide];
  const amount = sk.customVal;
  const blocked = offensive && foe.shield > 0;
  if (!blocked && ['steal','thunder','cSub'].includes(id) && pFoe.score<=0)
    return say('对方还没有得分，技能已保留');
  if (!blocked && id==='swap' && pFoe.score===pMe.score)
    return say('双方分数相同，技能已保留');
  // Validate every target before removing the card. A stale answer or unsuitable
  // question should leave the player's hand intact.
  if (timed || ['shuffle','trade','frost'].includes(id)) {
    if (!target || pFoe.until !== null || foe.drafting) return say('请等对方进入答题状态后再使用');
    if (timed && foe[timed] > g.elapsed) return say('对方已受该技能影响，请稍后再使用');
  }
  if (id === 'charge' && me.chargeNext) return say('能量已满，下次答对额外加 10 分');
  if (id === 'magnet' && !target) return say('对方已答完，无法再获得跟随加分');
  if ((id === 'double' && me.doubleUntil > g.elapsed) || (id === 'magnet' && me.magnetUntil > g.elapsed)) return say('该技能仍在生效');
  let answerButtons, correct, wrong, wrap;
  const index = b => Number(b.dataset.v.split(':')[1]);
  if (id === 'eye' || id === 'guide') {
    if (compound(q)) return say('仅适用于单选题或判断题，已保留技能');
    answerButtons = [...$('#board' + side).querySelectorAll('.ans')];
    correct = answerButtons.find(b => q.options[index(b)] === q.answer);
    wrong = answerButtons.filter(b => !b.disabled && q.options[index(b)] !== q.answer);
    if (!correct || correct.classList.contains('chaosGuided') || !wrong.length) return say('本题已提示答案，请保留技能给下一题');
  }
  if (id === 'shuffle') {
    wrap = $('#board' + foeSide)?.querySelector('.answers');
    if (!wrap || wrap.children.length < 2 || compound(target)) return say('请等对方进入单选题或判断题再使用');
  }
  let seal;
  if(id==='trade'&&(!chaosCanAnswer(g,pFoe)||!canTradeTasks(pMe,pFoe)||me.choices||foe.choices||
     sealAlive(me.seal,pMe,g.elapsed)||sealAlive(foe.seal,pFoe,g.elapsed)))
    return say('双方需在未作答、未提示的不同题目上换题，卡片已保留');
  if(id==='frost'){
    if(!chaosCanAnswer(g,pFoe)||sealAlive(foe.seal,pFoe,g.elapsed))return say('对方仍在冰冻，卡片已保留');
    seal=sealOption(target,pFoe.stamp,g.elapsed,foe.choices?.removed);
    if(!seal)return say('对方需要有两个可选的单选或判断选项，卡片已保留');
  }
  me.hand.splice(idx, 1);
  if (typeof clearRoundReview === 'function') clearRoundReview(g);
  if (blocked) {
    foe.shield--;
    me.frozenUntil = g.elapsed + 3000;
    play('wrong');
    if (!lowFX()) theatre.flinch(side);
    say(`🛡️ ${other}的护盾挡住「${sk.name}」，${label}冰冻 3 秒`);
    speakSkill('护盾反击',4,S.announcer==='en'?'Shield Counter':'');
  } else {
    play('skill');
    speakSkill(sk.name,4,S.announcer==='en'?chaosSkillEnglish(sk):sk.customEffect?sk.name:'');
    const notice = text => say(`${sk.ico} ${label}使用「${sk.name}」 · ${text}`);
    if(id==='trade'){
      stopVoice();tradeTasks(pMe,pFoe);showBatch(g.sides);
      notice('双方已换题，答题进度不变');
    }else if(id==='frost'){
      foe.seal=seal;notice(other+'点一下破冰，再点作答');
    }else if (timed) {
      const seconds = amount || 3;
      foe[timed] = g.elapsed + seconds * 1000;
      if (!lowFX()) {
        if (timed === 'frozenUntil') theatre.strikeAt(side, true);
        else theatre.flinch(foeSide);
      }
      const effect = { frozenUntil: '冰冻', fogUntil: '迷雾', flipUntil: '颠倒', quakeUntil: '晃动' }[timed];
      notice(`${other}${effect} ${seconds} 秒`);
    } else if (id === 'thunder' || id === 'cSub' || id === 'steal') {
      const points = Math.min(amount || 20, pFoe.score);
      pFoe.score -= points;
      scoreView(pFoe);
      if (id === 'steal') {
        pMe.score += points;
        scoreView(pMe, points, false, false);
      } else if (!lowFX()) theatre.strikeAt(side, true);
      notice(`${other}扣 ${points} 分${id === 'steal' ? '，' + label + '加 ' + points + ' 分' : ''}`);
    } else if (id === 'double') {
      me.doubleUntil = g.elapsed + 8000;
      notice('8 秒内答对，基础分翻倍');
    } else if (id === 'swap') {
      [pMe.score, pFoe.score] = [pFoe.score, pMe.score];
      scoreView(pMe); scoreView(pFoe);
      if (!lowFX()) victoryShower(28);
      notice('双方总分已交换');
    } else if (id === 'shield') {
      me.shield++;
      notice('可抵挡 1 次攻击，反弹冰冻 3 秒');
    } else if (id === 'eye') {
      const removed = shuffle(wrong).slice(0, 2);
      const choices=chaosChoices(me,pMe);
      for (const b of removed) {
        choices.removed.add(index(b));
        b.disabled = true;
        b.classList.add('chaosEliminated');
      }
      if(me.seal&&choices.removed.has(me.seal.index)){
        me.seal=null;const board=$('#board'+side);if(board)drawSeal(board,null,pMe,g.elapsed);
      }
      notice(`已排除 ${removed.length} 个错误选项`);
    } else if (id === 'magnet') {
      me.magnetUntil = g.elapsed + 8000;
      notice('8 秒内对方每答对 1 题，己方加 5 分');
    } else if (id === 'bless' || id === 'cAdd') {
      const points = amount || 15;
      pMe.score += points;
      scoreView(pMe, points, false, false);
      notice(`己方加 ${points} 分`);
    } else if (id === 'shuffle') {
      const buttons = [...wrap.children], shuffled = shuffle(buttons);
      if (shuffled.every((b, i) => buttons[i] === b)) shuffled.push(shuffled.shift());
      chaosChoices(foe,pFoe).order=shuffled.map(index);
      wrap.append(...shuffled);
      notice(`${other}的选项已重新排列，按键随选项移动`);
    } else if (id === 'charge') {
      me.chargeNext = true;
      notice('下次答对额外加 10 分');
    } else if (id === 'guide') {
      chaosChoices(me,pMe).guided=index(correct);
      correct.classList.add('chaosGuided');
      notice('正确选项已高亮');
    } else if (id === 'skipWin') {
      chaosPass(g, pMe, q);
      notice('本题加 10 分');
      return wakeClock(g);
    } else if (id === 'cNote') {
      notice(sk.customMsg);
    }
  }
  syncChaosUI(g);
  wakeClock(g);
};
