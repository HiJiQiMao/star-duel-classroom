const DEFAULT_REWARDS = () => ({
  win: [
    '星穹积分 +10 分',
    '免写一次小作业 / 抄写券',
    '老师小印章 / 贴纸兑换券',
    '小零食 / 神秘小礼物',
    '优先选座权一次',
    '点一首课间音乐特权'
  ],
  lose: [
    '起立为胜方鼓掌 5 秒',
    '模仿本局英雄胜利动作 3 秒',
    '大声朗读本课重点 1 遍',
    '讲一个冷笑话或绕口令',
    '比一个超帅的耶拍照',
    '给同桌夸一句真心话'
  ]
});

function ensureRewards() {
  if (!S.rewards || typeof S.rewards !== 'object' || Array.isArray(S.rewards)) S.rewards = {};
  for (const kind of ['win', 'lose']) {
    const items = S.rewards[kind];
    const valid = Array.isArray(items) && items.map(clean).filter(Boolean);
    S.rewards[kind] = valid.length ? valid : DEFAULT_REWARDS()[kind];
  }
}

const luckyState = {
  kind: 'win', sources: [], source: '', target: '',
  spinning: false, timer: null, angle: 0, history: []
};

function numberSource() {
  const {first,last,absent,list} = numberRange();
  const range = first===last ? String(first) : first+'–'+last;
  // Keep overlapping numbers when the teacher adds a student or edits attendance.
  if (!luckyState.used) luckyState.used = new Set();
  if (luckyState.range !== range) {
    luckyState.range = range;
    for(const name of luckyState.used){
      const n=parseInt(name,10);
      if(n<first||n>last)luckyState.used.delete(name);
    }
  }
  return {id:'numbers',label:'按学号 · '+range+' 号', first,last,absent,
    candidates:list, people:new Map(list.map(name=>[name,{name,number:true,bucket:null}]))};
}

function luckySources(report) {
  const sources = [];
  const add = (id, label, bucket, rows) => {
    const people = new Map();
    for (const row of rows) {
      const name = clean(row.name);
      if (!name) continue;
      let display = name;
      if (people.has(display)) display += ' · ' + (people.size + 1) + '号';
      while (people.has(display)) display += '号';
      people.set(display, {name:row.key || name, classId:row.classId, series:row.series, bucket});
    }
    if (people.size) sources.push({id, label, bucket, people, candidates:[...people.keys()]});
  };
  if (report?.sides?.length && !noScore(report)) {
    const winner = outcome(report);
    const individual = individualReport(report);
    const bucket = report.temporary&&!report.tempSeries ? null : individual ? 'students' : 'groups';
    const sides = ['solo','boss'].includes(report.mode) ? report.sides.slice(0,1) : report.sides;
    const teams = report.objective?.relaySummary?.teams;
    const rows = sides.map((s,i) => {
      const t = teams?.[i] || s;
      const duplicate = sides.some((other,j)=>i!==j && (teams?.[j]||other).name===t.name);
      const label = duplicate && S.classes?.find(c=>c.id===t.classId)?.label;
      return {name:duplicate?t.name+' · '+(label||((i+1)+'号位')):t.name,
        classId:t.classId, series:report.tempSeries, key:report.mode==='boss'?'全班远征':t.name};
    });
    const tied = winner === -1;
    const leaders = tied && rows.length > 2 ? new Set(rankings(report).filter(r=>r.rank===1).map(r=>r.i)) : null;
    const won = i => leaders ? leaders.has(i) : winner === 'all' || winner === i;
    const active = i => !sides[i].inactive;
    if (!tied || leaders) {
      add('result:win', leaders?'并列第一':'本局胜方', bucket, rows.filter((_,i)=>active(i)&&won(i)));
      add('result:lose', rows.length>2?'其余选手':'本局败方', bucket, rows.filter((_,i)=>active(i)&&!won(i)));
    }
    if (tied || rows.length>2) add('result:all','本局参赛者',bucket,rows.filter((_,i)=>active(i)));
  }
  (S.classes || []).forEach((c,i)=>{
    const info = classInfo(c,i);
    add('class:'+i, '班级 · '+info.name, 'students', presentNames({...info,progress:c.progress}).map(name=>({name,classId:info.id})));
  });
  sources.push(numberSource());
  const groups=S.groups.map(presentGroup);
  add('group','按整组抽取','groups',groups.filter(g=>g.members.length));
  groups.forEach((g,i)=>add('group:'+i,g.name+' · 组内成员','students',g.members.map(name=>({name,classId:g.classId}))));
  return sources;
}

function luckyCandidates() {
  return luckyState.sources.find(s => s.id === luckyState.source)?.candidates || [];
}

function startLuckyDraw(kind, report = null, fromRank = false) {
  if (luckyState.spinning) return;
  luckyState.fromRank = fromRank;
  luckyState.history = [];
  ensureClassroomMeta();
  const sources = luckyState.sources = luckySources(report);
  const activeClass = 'class:' + (S.classes || []).findIndex(c => c.id === S.lastClass);
  const preferred = report ? 'result:' + kind : activeClass;
  luckyState.source = (sources.find(s => s.id === preferred) || sources[0]).id;
  luckyState.target = '';
  openLuckyDraw(kind);
}

act.luckyRange = () => {
  if (luckyState.spinning || luckyState.source!=='numbers') return;
  const back=()=>openLuckyDraw(luckyState.kind);
  editNumberRange('抽奖',()=>{
    // Refresh groups as well as individual numbers without losing the match snapshot.
    const result=luckyState.sources.filter(s=>s.id.startsWith('result:'));
    luckyState.sources=result.concat(luckySources());
    luckyState.target='';
    if(screen==='draw'&&S.roll?.type==='id')drawRoom();
    back();
  },back,'抽完一轮再重复，指定学号可以重复。');
};

function randomLuckyNumber() {
  const all=luckyCandidates(), left=all.filter(name=>!luckyState.used.has(name));
  const pool=left.length ? left : all.filter(name=>name!==luckyState.lastNumber);
  return anyName(pool.length?pool:all);
}

function luckyTargetLabel() {
  if(luckyState.target)return luckyState.target;
  const left=luckyCandidates().filter(name=>!luckyState.used.has(name)).length;
  return left?'随机 · 剩 '+left+' 人':'随机 · 新一轮';
}

const WHEEL_COLORS_WIN = ['#993855','#364aa1','#107976','#a43e43','#6043aa','#146393'];
const WHEEL_COLORS_LOSE = ['#7142ae','#2358a0','#a0356d','#413e9e','#146686','#89398e'];
const luckyBonus = prize => Number(/^星穹积分 *[+＋] *([1-9]\d?) *分$/.exec(prize)?.[1] || 0);
const rewardListIsPublic = () => S.rewardPublic !== false;

function buildWheelHtml(pool, isWin) {
  const canCredit = isWin && !!luckyState.sources.find(s=>s.id===luckyState.source)?.bucket;
  const publicList = rewardListIsPublic();
  const colors = isWin ? WHEEL_COLORS_WIN : WHEEL_COLORS_LOSE;
  const n = pool.length, step = 360 / n;
  const color = i => i && i===n-1 && !(i%colors.length) ? colors[2] : colors[i % colors.length];
  const stops = pool.map((_, i) => `${color(i)} ${i * step}deg ${(i + 1) * step}deg`).join(',');
  const background = n === 1 ? color(0) : `conic-gradient(from ${-step / 2}deg,${stops})`;
  const symbols = isWin ? ['star','book','gem','trophy','flag','sound'] : ['spark','hero','book','sound','bolt','heart'];
  const labels = n > 36 ? '' : pool.map((_,i) =>
    `<span class="rwSegLabel" style="--deg:${i * step}deg"><b>${i+1}</b>${n<=10?icon(symbols[i%6]):''}</span>`).join('');
  const entries = pool.map((prize,i) =>
    `<li id="rwPrize${i}"><b style="--tile:${color(i)}">${i+1}</b><span>${publicList?esc(prize):'神秘奖品 '+(i+1)}</span>${publicList&&canCredit&&luckyBonus(prize)?'<small>可入榜</small>':''}</li>`).join('');
  return `<div class="rwLayout">
    <div class="rwStage">
      <div class="rwWheelWrap">
        <div class="rwPointer" aria-hidden="true"></div>
        <div class="rwWheel${n>20?' tiny':n>10?' dense':''}" aria-hidden="true" id="rwWheel" style="background:${background};--step:${step}deg">${labels}</div>
        <button class="rwHub" id="rwSpinBtn" data-do="spinLuckyWheel" aria-label="开始抽取">${icon(isWin?'trophy':'bolt')}<b>开始</b></button>
      </div>
    </div>
    <div class="rwPrizes">
      <h3>${publicList?(isWin?'奖励清单':'趣味挑战'):'神秘奖品'}<small>${publicList?`${n} 项 · 每项等概率`:`${n} 项 · 抽中后揭晓`}</small></h3>
      <ol id="rwList">${entries}</ol>
    </div>
    <div class="rwPop3D" id="rwPop3D" hidden>
      <div class="rwPopCard">
        ${ib('luckyDismissResult','close','收起本次结果')}
        <div class="rwPopIco">${icon(isWin?'trophy':'bolt')}</div>
        <div role="status"><div class="rwPopTag" id="rwPopTag"></div><div class="rwPopText" id="rwPopText"></div></div>
        <div class="rwPopBtns">
          <button id="rwCredit" class="btn primary" data-do="luckyCredit" hidden></button>
          ${btn('spinLuckyAgain',luckyState.source==='numbers'?'同一人再抽':'再抽一次')}
          ${luckyCandidates().length>1?btn('luckyRandNext',luckyState.source==='numbers'?'随机下一位':'换一个再抽'):''}
        </div>
      </div>
    </div>
  </div>`;
}

function luckyHistory() {
  return luckyState.history.length ? '本轮记录' + luckyState.history.slice(0, 4).map(h =>
    `<em>${esc(h.who)} · ${esc(h.prize)}${h.credited?' ✓':''}</em>`).join('') : '';
}

function cancelLuckySpin() {
  clearTimeout(luckyState.timer);
  luckyState.timer = null;
  luckyState.spinning = false;
}

function openLuckyDraw(kind, keep = false) {
  if(typeof rally!=='undefined')rally.stop();
  luckyState.award = null;
  cancelLuckySpin();
  ensureRewards();
  luckyState.kind = kind === 'lose' ? 'lose' : 'win';
  luckyState.angle = 0;
  const isWin = luckyState.kind === 'win';
  const publicList = rewardListIsPublic();
  const candidates = luckyCandidates();
  const byNumber = luckyState.source==='numbers';
  if (!candidates.includes(luckyState.target)) luckyState.target = byNumber ? '' : candidates[0] || '';
  const sources = luckyState.sources.map(s =>
    `<option value="${s.id}" ${s.id === luckyState.source ? 'selected' : ''}>${esc(s.label)}（${s.candidates.length}）</option>`).join('');
  const targets = candidates.map(name =>
    `<option value="${esc(name)}" ${name === luckyState.target ? 'selected' : ''}>${esc(name)}</option>`).join('');
  const topBar = `<div class="rwTopBar">
    <div class="rwTabs">
      <button aria-pressed="${isWin}" data-do="drawRewardSwitch" data-v="win">${icon("trophy")} 奖励</button>
      <button aria-pressed="${!isWin}" data-do="drawRewardSwitch" data-v="lose">${icon("bolt")} 趣味惩罚</button>
    </div>
    <div class="rwVisibility" role="group" aria-label="奖品可见性">
      <span>奖品</span>
      <button aria-pressed="${publicList}" data-do="rewardVisibility" data-v="public">公开清单</button>
      <button aria-pressed="${!publicList}" data-do="rewardVisibility" data-v="secret">抽中揭晓</button>
    </div>
    <div class="rwPicker">
      <select id="rwSrcSel" aria-label="名单来源">${sources}</select>
      <select id="rwTargetSel" aria-label="抽奖对象">${byNumber?'<option value="">随机学号</option>':''}${targets || '<option>暂无名单</option>'}</select>
      ${byNumber?btn('luckyRange',icon('gear')+'设置学号','sm'):btn('luckyPickRand', icon('swap')+'随机选取', 'sm', '', candidates.length < 2 ? 'disabled' : '')}
    </div>
  </div>`;

  panel(icon('spark') + '星穹幸运转盘',
    topBar + buildWheelHtml(S.rewards[luckyState.kind], isWin) + `<div class="rwHist" id="rwHist">${luckyHistory()}</div>`,
    btn('editRewards', icon('edit') + '编辑奖惩', 'subtle') + '<i class="fill"></i>' +
    '<span id="rwWho" class="rwWho">'+esc(luckyTargetLabel())+'</span>' + btn('spinLuckyWheel', '开始抽取', 'primary') + (luckyState.fromRank?btn('close','返回总榜'):''),
    { size: 'wide rwWindow' + (isWin ? '' : ' rwPenalty'), keep, close: () => { cancelLuckySpin(); if(typeof rally!=='undefined')rally.stop(); luckyState.award=null; if(luckyState.fromRank)renderLeaderboardModal();else dismiss(); } });

  $('#rwSrcSel').onchange = e => {
    if (luckyState.spinning) return;
    luckyState.source = e.target.value;
    luckyState.target = '';
    openLuckyDraw(luckyState.kind, true);
  };
  $('#rwTargetSel').onchange = e => {
    if (luckyState.spinning) return;
    luckyState.target = e.target.value;
    act.luckyDismissResult();
  };
  if (!candidates.length) for (const b of modal.querySelectorAll('[data-do="spinLuckyWheel"]')) b.disabled = true;
}

act.luckyDismissResult = () => {
  if (typeof rally !== 'undefined') rally.stop();
  luckyState.award = null;
  $('#rwWho').textContent = luckyTargetLabel();
  $('#rwPop3D').hidden = true;
  const selected = $('#rwList .picked');
  if (selected) selected.classList.remove('picked');
};

function pickLuckyTarget(excludeCurrent) {
  if (luckyState.spinning) return false;
  const candidates = luckyCandidates().filter(name => !excludeCurrent || name !== luckyState.target);
  if (!candidates.length) return false;
  act.luckyDismissResult();
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  $('#rwTargetSel').value = luckyState.target = pick;
  $('#rwWho').textContent = pick;
  play('join');
  return true;
}

act.luckyPickRand = () => pickLuckyTarget(false);
act.rewardVisibility = v => {
  if (luckyState.spinning || !['public','secret'].includes(v)) return;
  const next = v === 'public', previous = S.rewardPublic;
  if (rewardListIsPublic() === next) return;
  S.rewardPublic = next;
  if (!save(true)) {
    S.rewardPublic = previous;
    return say('奖品可见性未保存，请检查本机存储空间。');
  }
  openLuckyDraw(luckyState.kind, true);
  say(next ? '奖品清单已公开' : '奖品将在抽中后揭晓');
};
act.luckyRandNext = () => {
  if(luckyState.spinning)return;
  if(luckyState.source==='numbers'){
    $('#rwTargetSel').value=luckyState.target='';
    return act.spinLuckyWheel();
  }
  if (pickLuckyTarget(true)) act.spinLuckyWheel();
};

// Only a teacher's explicit confirmation credits this draw. No win/loss is recorded.
act.luckyCredit = () => {
  const draw = luckyState.award;
  if (!draw?.bonus || !draw.recipient.bucket || draw.credited || luckyState.spinning || !modal.open || $('#rwPop3D').hidden) return;
  const {bucket,name,classId} = draw.recipient;
  const key = honorKey(name,classId,draw.recipient.series), table = S.points[bucket], old = table[key];
  const score = old?.score || 0;
  draw.credited = true;
  updateStat(bucket,key,draw.bonus);
  if (!save(true)) {
    if (old) old.score = score;
    else delete table[key];
    draw.credited = false;
    return say('积分未保存，请检查本机存储空间后重试');
  }
  $('#rwCredit').disabled = true;
  $('#rwCredit').textContent = `已入榜 · 共 ${table[key].score} 分`;
  $('#rwHist').innerHTML = luckyHistory();
  play('join');
};

act.spinLuckyAgain = () => spinLuckyWheel(true);
act.spinLuckyWheel = () => spinLuckyWheel();
function spinLuckyWheel(repeat=false) {
  const wheel = $('#rwWheel');
  if (!wheel || !modal.open || luckyState.spinning) return;
  const random = luckyState.source==='numbers' && !repeat && !luckyState.target;
  const who = (repeat && luckyState.award?.who) || luckyState.target || (random && randomLuckyNumber());
  const recipient = luckyState.sources.find(s => s.id===luckyState.source)?.people.get(who);
  if (!recipient) return;
  act.luckyDismissResult();
  luckyState.spinning = true;
  const controls = modal.querySelectorAll('select:enabled,button:enabled:not([data-do="close"])');
  for (const el of controls) el.disabled = true;
  const hub = $('#rwSpinBtn b'), start = $('.dialogFoot [data-do="spinLuckyWheel"]');
  const hubText = hub.textContent;
  hub.textContent = '抽取中';
  start.textContent = '抽取中…';
  const isWin = luckyState.kind === 'win', pool = S.rewards[luckyState.kind];
  const index = Math.floor(Math.random() * pool.length), prize = pool[index];
  const step = 360 / pool.length;
  // The first sector is centred at twelve o'clock. The hub and pointer stay fixed.
  luckyState.angle += 5 * 360 + (360 - index * step - luckyState.angle % 360 + 360) % 360;
  const duration = lowFX() ? 0 : 3200;
  wheel.style.transition = `transform ${duration}ms cubic-bezier(.14,.78,.22,1)`;
  wheel.style.transform = `rotate(${luckyState.angle}deg)`;
  play('start');

  const timer = luckyState.timer = setTimeout(() => {
    if (luckyState.timer !== timer) return;
    cancelLuckySpin();
    if (!modal.open || $('#rwWheel') !== wheel) return;
    for (const el of controls) el.disabled = false;
    hub.textContent = hubText;
    start.textContent = '再抽一次';
    const draw = luckyState.award = {who,prize,recipient,bonus:isWin&&recipient.bucket?luckyBonus(prize):0,credited:false};
    const credit = $('#rwCredit');
    credit.hidden = !draw.bonus;
    credit.disabled = !draw.bonus;
    credit.textContent = draw.bonus ? `${recipient.bucket==='groups'?'团队榜':'个人榜'} +${draw.bonus} 分` : '';
    luckyState.history.unshift(draw);
    luckyState.history.length = Math.min(luckyState.history.length, 4);
    $('#rwHist').innerHTML = luckyHistory();
    const item = $('#rwPrize' + index), list = $('#rwList');
    item.classList.add('picked');
    list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.offsetHeight / 2;
    if(recipient.number){
      if(random&&luckyCandidates().every(name=>luckyState.used.has(name)))luckyState.used.clear();
      luckyState.used.add(who);
      luckyState.lastNumber=who;
      $('#rwWho').textContent=luckyTargetLabel();
    }
    $('#rwPopTag').textContent = `${who} · 抽中第 ${index + 1} 项`+(recipient.number?' · 学号不入榜':recipient.series?' · 临时 #'+recipient.series:recipient.bucket?'':' · 临时队不入榜');
    $('#rwPopText').textContent = prize;
    $('#rwPop3D').hidden = false;
    play(isWin ? 'win' : 'join');
    $('#rwPop3D').scrollTop=0;
    $('#rwPop3D').scrollIntoView?.({block:'nearest'});
    if (typeof rally !== 'undefined') rally.cue('抽取完成',7,S.announcer==='en'?'Reward unlocked':`${isWin ? '恭喜' : '请'}${who}，抽中${prize}`);
  }, duration + 60);
}

act.luckyHub = v => startLuckyDraw('win', null, v==='ranking');
act.drawReward = () => startLuckyDraw('win', lastReport);
act.drawPenalty = () => startLuckyDraw('lose', lastReport);
act.drawRewardSwitch = kind => {
  if (luckyState.spinning || kind === luckyState.kind) return;
  if (kind==='lose' && luckyState.source==='result:win' && !luckyState.sources.some(s=>s.id==='result:lose')) {
    return say('本局没有可抽取的败方');
  }
  if (luckyState.source.startsWith('result:') && luckyState.sources.some(s => s.id === 'result:' + kind)) {
    luckyState.source = 'result:' + kind;
    luckyState.target = '';
  }
  openLuckyDraw(kind, true);
};

act.editRewards = from => {
  if (luckyState.spinning) return;
  if(typeof rally!=='undefined')rally.stop();
  luckyState.award=null;
  ensureRewards();
  panel(icon('edit') + '编辑奖励与趣味惩罚',
    `<p class="note">每行一项，空行会自动跳过。重复填写可增加抽中概率。奖励写成「星穹积分 +10 分」（1–99 分），抽中后可手动加分。抽奖界面可选择公开奖池，或抽中后再揭晓。按学号抽奖只展示结果，不入榜。</p>
    <div class="rwEditor"${from==='bomb'?' data-from="bomb"':''}>
      <label>奖励<textarea id="rwWinText" rows="8">${esc(S.rewards.win.join('\n'))}</textarea></label>
      <label>趣味惩罚<textarea id="rwLoseText" rows="8">${esc(S.rewards.lose.join('\n'))}</textarea></label>
    </div>`,
    btn('resetRewards', '恢复默认', 'subtle') + '<i class="fill"></i>' + btn('close', '取消') + btn('saveRewards', '保存', 'primary'),
    { size: 'wide rwWindow', close: () => from==='bomb'?dismiss():openLuckyDraw(luckyState.kind) });
};

act.resetRewards = () => {
  const defaults = DEFAULT_REWARDS();
  $('#rwWinText').value = defaults.win.join('\n');
  $('#rwLoseText').value = defaults.lose.join('\n');
  say('默认内容已填入，保存后生效');
};

act.saveRewards = () => {
  const read = id => $(id).value.split(/\r?\n/).map(clean).filter(Boolean);
  const win = read('#rwWinText'), lose = read('#rwLoseText');
  if (!win.length || !lose.length) return say('奖励和惩罚请至少各保留一项');
  const previous = S.rewards;
  S.rewards = { win, lose };
  if (!save(true)) {
    S.rewards = previous;
    return say('本次修改未保存，请检查本机存储空间。');
  }
  if($('.rwEditor')?.dataset?.from==='bomb'){dismiss();bombLobby()}else openLuckyDraw(luckyState.kind);
  say('奖励与惩罚已保存');
};
