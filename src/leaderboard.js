const DEFAULT_GROUPS = () => [
  { id: 'g1', name: '1组', members: ['1组-1号', '1组-2号', '1组-3号', '1组-4号'], played: [] },
  { id: 'g2', name: '2组', members: ['2组-1号', '2组-2号', '2组-3号', '2组-4号'], played: [] },
  { id: 'g3', name: '3组', members: ['3组-1号', '3组-2号', '3组-3号', '3组-4号'], played: [] },
  { id: 'g4', name: '4组', members: ['4组-1号', '4组-2号', '4组-3号', '4组-4号'], played: [] }
];

const HONOR_TIERS = [
  { min: 280, id: 'king', ico: '👑', name: '最强王者' },
  { min: 180, id: 'diamond', ico: '🔮', name: '永恒钻石' },
  { min: 100, id: 'platinum', ico: '💎', name: '尊贵铂金' },
  { min: 50, id: 'gold', ico: '🥇', name: '荣耀黄金' },
  { min: 20, id: 'silver', ico: '🥈', name: '秩序白银' },
  { min: 0, id: 'bronze', ico: '🥉', name: '倔强青铜' }
];

function tierOf(score) {
  const s = Math.max(0, Number(score) || 0);
  for (let i = 0; i < HONOR_TIERS.length; i++) {
    if (s >= HONOR_TIERS[i].min) {
      const cur = HONOR_TIERS[i];
      const next = i > 0 ? HONOR_TIERS[i - 1] : null;
      return { ...cur, next, need: next ? Math.max(0, next.min - s) : 0 };
    }
  }
  return { ...HONOR_TIERS[HONOR_TIERS.length - 1], next: HONOR_TIERS[HONOR_TIERS.length - 2], need: 20 };
}

function classInfo(c, idx = 0) {
  const name = clean(c?.label || c?.title || '') || ('班级' + (idx + 1));
  const raw = Array.isArray(c?.people) ? c.people : (Array.isArray(c?.students) ? c.students : []);
  const people = raw.map(x => clean(typeof x === 'string' ? x : x?.name)).filter(Boolean);
  return { id: c?.id || ('cls' + idx), name, people };
}
// Filter a live class without editing the saved groups or their rotation.
// Members and class lists are replaced on save. A turn can reuse this result.
const attendanceCache=new WeakMap();
// Numbered groups and range settings are replaced when the teacher saves.
// Resolve all teams once per change. Empty teams stay selectable for editing
// but cannot be drawn, picked to play or silently replaced by another team.
let numberAttendance;
function currentNumberGroup(g){
 const set=S.groups,range=S.numberRange,roll=range?null:S.roll,legacy=range?null:S.bossNumbers;
 const prev=numberAttendance;
 if(!prev||prev.set!==set||prev.range!==range||prev.roll!==roll||prev.legacy!==legacy){
  const live=presentNumberGroups(set,numberRange());
  const allowed=live&&new Map(live.map(team=>[team.id,team.members]));
  const teams=new Map();
  if(allowed)for(const t of set){
   const members=allowed.get(t.id)||[];
   teams.set(t,members.length===t.members.length?t:{...t,members});
  }
  numberAttendance={set,range,roll,legacy,teams};
 }
 const live=numberAttendance.teams.get(g);
 return live&&live!==g?{...live,played:g.played}:g;
}
function presentGroup(g){
 if(g.classId==='')return currentNumberGroup(g);
 const c=g.classId&&S.classes?.find(x=>x.id===g.classId);
 if(!Array.isArray(c?.people))return g;
 const absent=classAbsences(c);
 let entry=attendanceCache.get(g);
 if(!entry||entry.people!==c.people||entry.source!==g.members||entry.absent!==absent){
  const allowed=new Set(presentNames(c));
  entry={people:c.people,source:g.members,absent,members:g.members.filter(n=>allowed.has(n))};
  attendanceCache.set(g,entry);
 }
 return entry.members.length===g.members.length?g:{...g,members:entry.members};
}
// Imported classes have stable ids. Free-text names retain their original keys.
function honorKey(name, classId, series) {
  if (!name || (!classId&&!series)) return name;
  const labels = S.points.classLabels;
  if (classId&&!labels[classId]) labels[classId] = S.classes?.find(c=>c.id===classId)?.label || '原班级';
  if (series) return '@class:' + JSON.stringify([classId||'',name,series]);
  return '@class:' + JSON.stringify([classId, name]);
}
function honorLabel(key) {
  if (!key.startsWith('@class:')) return key;
  try {
    const [id,name,series] = JSON.parse(key.slice(7));
    const label = S.points.classLabels[id];
    if(series)return name+' · 临时 #'+series+(label?' · '+label:'');
    return label ? name+' · '+label : key;
  } catch { return key; }
}
function normRecord(raw) {
  const count = n => Number.isFinite(+n) ? Math.max(0, Math.trunc(+n)) : 0;
  return {
    score: count(typeof raw === 'number' ? raw : raw?.score),
    wins: count(raw?.wins), losses: count(raw?.losses), draws: count(raw?.draws),
    streak: count(raw?.streak), best: Math.max(count(raw?.best), count(raw?.streak))
  };
}

// Normalize old profiles once. Applying one result must not rescan the whole class per student.
let loadedPoints, loadedGroups, loadedClasses;
const countedReports = new WeakSet();
function ensureClassroomMeta() {
  if (!S.points || typeof S.points !== 'object' || Array.isArray(S.points)) S.points = {};
  const p = S.points;
  if (loadedPoints !== p) {
    for (const bucket of ['groups','students']) {
      const records = Object.create(null);
      for (const [name, raw] of Object.entries(p[bucket] || {})) records[name] = normRecord(raw);
      p[bucket] = records;
    }
    p.classLabels = Object.assign(Object.create(null), p.classLabels);
    if (!Array.isArray(p.recent)) p.recent = [];
    if (!Array.isArray(p.ids)) p.ids = [];
    if (!Number.isSafeInteger(p.season) || p.season < 1) p.season = 1;
    if (!Number.isSafeInteger(p.matches) || p.matches < 0) {
      p.matches = p.recent.length;
      p.partial = p.matches >= 10;
    }
    loadedPoints = p;
    loadedClasses = null;
    loadedGroups = null;
  }
  if (loadedClasses!==S.classes) {
    for(const c of S.classes||[])if(p.classLabels[c.id])p.classLabels[c.id]=c.label;
    loadedClasses=S.classes;
  }
  if(!Array.isArray(S.groups)||S.groups.length<2)S.groups=DEFAULT_GROUPS();
  if (loadedGroups === S.groups) return;
  if(S.groups.some(g=>!g||typeof g!=='object'||!clean(g.name))){
    S.groups=S.groups.filter(g=>g&&typeof g==='object'&&clean(g.name));
    if(S.groups.length<2)S.groups=DEFAULT_GROUPS();
  }
  if(!Array.isArray(S.groupSets)&&S.groupSets!=null)S.groupSets=[];
  const ids=new Set();
  for (const g of S.groups) {
    if(typeof g.id!=='string'||!g.id||ids.has(g.id)){
      let id='g'+(ids.size+1);while(ids.has(id))id+='x';
      g.id=id;
    }
    ids.add(g.id);
    if (!Array.isArray(g.members) || !g.members.length) g.members = [g.name + '-1号', g.name + '-2号'];
    if (!Array.isArray(g.played)) g.played = [];
    const key=honorKey(g.name,g.classId);
    if (!p.groups[key]) p.groups[key] = normRecord(0);
  }
  loadedGroups = S.groups;
}

function updateStat(bucket, name, delta, outcomeFlag = null) {
  ensureClassroomMeta();
  if (!name || !Number.isFinite(delta)) return;
  const rec = S.points[bucket][name] || (S.points[bucket][name] = normRecord(0));
  const oldScore = rec.score;
  rec.score = Math.max(0, rec.score + delta);
  if (outcomeFlag === 'win') {
    rec.wins++;
    rec.best = Math.max(rec.best, ++rec.streak);
  } else if (outcomeFlag === 'loss' || outcomeFlag === 'draw') {
    if (outcomeFlag === 'loss') rec.losses++;
    else rec.draws++;
    rec.streak = 0;
  }
  if (delta > 0 && HONOR_TIERS.some(t => t.min > oldScore && t.min <= rec.score)) {
    const tier = tierOf(rec.score);
    say(`恭喜【${honorLabel(name)}】晋级 ${tier.ico} ${tier.name}！`);
  }
}
function addGroupPoint(name, delta, flag) { updateStat('groups', name, delta, flag); }
function addStudentPoint(name, delta, flag) { updateStat('students', name, delta, flag); }

function hasCompetitionActivity(report) {
  if (['bomb','duo','flags'].includes(report.mode)||noScore(report)) return false;
  // A teacher can skip the whole deck, or stop solo after only the AI answered.
  return report.sides.some((s,i) => !(i && (report.mode==='solo'||report.mode==='boss')) && participated(s));
}

function recordLeaderboard(report) {
  if (!report || (report.temporary&&!report.tempSeries) || !Array.isArray(report.sides) || countedReports.has(report)) return;
  if(typeof starBridge!=='undefined'&&starBridge)starBridge.beforeScoring();
  const ranked = hasCompetitionActivity(report);
  const relay = report.mode==='relay' && report.objective?.relaySummary;
  if (!ranked && !(relay && report.unranked)) return;
  ensureClassroomMeta();
  const points = S.points;
  if (report.id && points.ids.includes(report.id)) return;
  const w = outcome(report);
  if(report.mode==='silk'&&report.classLabel&&report.sides[0]?.classId?.startsWith('@silk-number:'))points.classLabels[report.sides[0].classId]=report.classLabel;
  const leaders = w === -1 && report.sides.length > 2
    ? new Set(rankings(report).filter(x => x.rank === 1).map(x => x.i)) : null;
  const result = i => w === -1 && (!leaders || leaders.has(i)) ? 'draw' : w === i || w === 'all' ? 'win' : 'loss';
  if (relay) {
    relay.teams.forEach((t, i) => {
      const active = t.runners.filter(r => r.played);
      const group = !report.temporary&&S.groups.find(grp => grp.id === t.id);
      if (group) finishRelayRotation(group, active);
      if (!ranked) return;
      const flag = result(i), won = flag === 'win';
      addGroupPoint(honorKey(t.name,t.classId,report.tempSeries), 10 + (won ? 15 : 0) + (t.bounty || 0) * 5, flag);
      for (const r of active) {
        if (report.objective.relayRule==='hp' && !r.answered) continue;
        addStudentPoint(honorKey(r.name,t.classId), 5 + (r.wins || 0) * 10 + (won ? 10 : 0) + (r.bounty || 0) * 5, flag);
      }
    });
  } else {
    report.sides.forEach((s, i) => {
      if (s.inactive || ((report.mode === 'solo' || report.mode === 'boss') && i !== 0)) return;
      const flag = result(i);
      const delta = 5 + (flag === 'win' ? 15 : 0) + Math.min(20, Math.max(0, Math.floor((Number(s.score) || 0) / 10)));
      if (individualReport(report)) addStudentPoint(honorKey(s.name,s.classId), delta, flag);
      else addGroupPoint(honorKey(report.mode === 'boss' ? '全班远征' : s.name,s.classId,report.tempSeries), delta, flag);
    });
  }
  countedReports.add(report);
  if (!ranked) return;
  if (report.id) {
    points.ids.unshift(report.id);
    if (points.ids.length > 30) points.ids.length = 30;
  }
  points.matches++;
  points.recent.unshift({ mode: modeInfo(report.mode).name, text: resultTitle(report), at: Date.now() });
  if (points.recent.length > 10) points.recent.length = 10;
}

let honorTab = 'groups', honorQuery = '', honorPage = 0;
function sortedEntries(bucket) {
  ensureClassroomMeta();
  const active = r => Number(!!(r.score || r.wins || r.losses || r.draws));
  const compare = (a,b) => active(b)-active(a) || b.score-a.score || b.wins-a.wins || a.losses-b.losses;
  const list = Object.entries(S.points[bucket]).map(([key, rec]) => ({key, name:honorLabel(key), ...rec})).sort(compare);
  let rank = 0;
  list.forEach((row, i) => {
    if (!row.score && !row.wins && !row.losses && !row.draws) { row.rank = 0; return; }
    if (!i || compare(row, list[i-1])) rank = i+1;
    row.rank = rank;
  });
  return list;
}
function winRateText(r) {
  const total = r.wins + r.losses + r.draws;
  if (!total) return '暂未出战';
  return `${r.wins}胜 ${r.draws}平 ${r.losses}负 · ${Math.round(r.wins * 100 / total)}%`;
}

const PODIUM_HEROES = ['nova20', 'nova05', 'nova17', 'nova00', 'nova03', 'nova21', 'nova25', 'nova27'];
function honorAvatar(name) {
  let h = 0;
  for (let i = 0; i < (name || '').length; i++) h = (h * 31 + name.charCodeAt(i)) % PODIUM_HEROES.length;
  const heroId = PODIUM_HEROES[Math.abs(h) % PODIUM_HEROES.length];
  return `<span class="hkAvatar art ${heroId}" aria-hidden="true"></span>`;
}

function honorControls(item, adjDo) {
  return [5,1,-1].map(n => btn(adjDo, n>0?'+'+n:String(n),'sm subtle',item.key+':'+n)).join('');
}
function renderPodiumCard(item, rank, bucket) {
  const crown = rank === 1 ? '👑' : rank === 2 ? '🥈' : '🥉';
  const adjDo = bucket === 'groups' ? 'lbAdjG' : 'lbAdjS';
  if (!item) {
    return `<div class="hkPodium p${rank} empty"><div class="hkMedal">${crown}</div><div class="hkEmpty">虚位以待</div><div class="hkBase">NO.${rank}</div></div>`;
  }
  const t = tierOf(item.score);
  return `<div class="hkPodium p${rank} tier-${t.id}">
    <div class="hkCrown">${crown}</div>
    <div class="hkAvatarRing r${rank}">${honorAvatar(item.name)}</div>
    <div class="hkTierBadge tier-${t.id}">${t.ico} ${t.name}</div>
    <div class="hkPName" title="${esc(item.name)}">${esc(item.name)}</div>
    <div class="hkPScore"><strong>${item.score}</strong><span>星穹分</span></div>
    <div class="hkPStat">${winRateText(item)}${item.best >= 2 ? ` · 最高连胜 ${item.best}` : ''}</div>
    <div class="hkPOps">${honorControls(item, adjDo)}</div>
    <div class="hkBase">NO.${rank}</div>
  </div>`;
}

function renderLeaderboardModal(keep = false) {
  ensureClassroomMeta();
  const list = sortedEntries(honorTab);
  const adjDo = honorTab === 'groups' ? 'lbAdjG' : 'lbAdjS';
  const banner = `<div class="hkBanner">
    <div class="hkBannerLeft"><span class="hkSeason">S${S.points.season} 星穹赛季</span><b>${S.points.partial ? '至少 ' : ''}${S.points.matches} 场对局</b></div>
    <div class="hkTabs">${[['groups','团队'], ['students','个人']].map(([id, title]) =>
      `<button class="hkTab ${honorTab===id?'on':''}" data-do="hkSwitch" data-v="${id}" aria-pressed="${honorTab===id}">${title}榜 <em>${Object.keys(S.points[id]).length}</em></button>`).join('')}${typeof act.silkCharm==='function'?`<button class="hkTab hkCharm" data-do="silkCharm" title="星穹衣橱 · 独立魅力榜">${icon('spark')}魅力榜</button>`:''}</div>
  </div>`;
  const podium = list[0]?.rank ? `<div class="hkPodiumRow">
    ${[1,0,2].map(i => renderPodiumCard(list[i]?.rank ? list[i] : null, list[i]?.rank || i+1, honorTab)).join('')}
  </div>` : '';
  const filter = `<div class="hkFilters"><input type="search" id="hkQuery" value="${esc(honorQuery)}" placeholder="${honorTab==='groups'?'查找队名':'查找姓名'}" aria-label="搜索榜单"><span>同分比胜场，再比少负，同战绩并列</span></div>`;
  const legend = `<div class="hkLegend">${HONOR_TIERS.slice().reverse().map(t => `<span class="hkTierPill tier-${t.id}">${t.ico}${t.name} ${t.min}+</span>`).join('')}</div>`;
  const foot = btn('luckyHub', '幸运抽奖', 'primary','ranking') + btn('lbExport', icon('download')+'导出榜单', 'subtle') +
    btn('lbClear', '开启新赛季', 'subtle') + '<i class="fill"></i>' + btn('close', '返回');
  const top = keep ? $('.hkList')?.scrollTop : 0;
  panel(icon('trophy')+'星穹荣耀总榜', banner+filter+podium+'<div id="hkRows"></div>'+legend, foot, { size:'wide', keep });

  function renderRows() {
    const query = honorQuery.trim().toLowerCase();
    const podiumEl = $('.hkPodiumRow');
    const rows = query ? list.filter(r => r.name.toLowerCase().includes(query)) : list;
    const pages = Math.max(1, Math.ceil(rows.length/20));
    honorPage = Math.min(pages-1, Math.max(0,honorPage));
    if (podiumEl) podiumEl.hidden = !!query || honorPage>0;
    const page = rows.slice(honorPage*20, honorPage*20+20);
    if (!query && !honorPage) page.splice(0, page.slice(0,3).filter(r => r.rank).length);
    const maxScore = Math.max(30,list[0]?.score||0);
    const nav = pages <= 1 ? '' : `<div class="hkNav">${btn('hkPage','上一页','sm','-1',honorPage?'':'disabled')}<span>${honorPage+1} / ${pages} 页 · 共 ${rows.length} 条</span>${btn('hkPage','下一页','sm','1',honorPage+1===pages?'disabled':'')}</div>`;
    const body = page.map(item => {
      const t = tierOf(item.score);
      return `<div class="hkRow">
        <span class="hkRank">${item.rank || '–'}</span>
        <span class="hkMiniAva">${honorAvatar(item.name)}</span>
        <span class="hkTierPill tier-${t.id}">${t.ico} ${t.name}</span>
        <span class="hkName"><b title="${esc(item.name)}">${esc(item.name)}</b><small>${winRateText(item)}${item.best>=2?' · 最高连胜 '+item.best:''}</small></span>
        <div class="hkBarWrap"><div class="hkBar"><i style="width:${Math.round(item.score*100/maxScore)}%"></i></div><small>${t.next?'距'+t.next.name+'差 '+t.need+' 分':'已达最高段位'}</small></div>
        <strong class="hkScore">${item.score}</strong>
        <span class="hkOps">${honorControls(item, adjDo)}</span>
      </div>`;
    }).join('');
    $('#hkRows').innerHTML = nav + (body ? `<div class="hkList">${body}</div>` : !rows.length ? `<p class="hkHint">${query?'没有找到匹配项':'完成个人对局或车轮战后，参赛同学会出现在这里。'}</p>` : '');
  }
  $('#hkQuery').oninput = e => { honorQuery=e.target.value; honorPage=0; renderRows(); };
  act.hkPage = v => { honorPage += Number(v); renderRows(); };
  renderRows();
  if (top && $('.hkList')) $('.hkList').scrollTop = top;
}

let groupDraft, groupReturn='';
const groupSource=groups=>groups?.[0]?.classId||'';
function storedGroups(classId){
 if(groupSource(S.groups)===classId)return S.groups;
 if(Array.isArray(S.groupSets))return S.groupSets.find(set=>groupSource(set)===classId);
}
function editGroupSet(groups){
 groupDraft=groups.map(g=>({...g,members:g.members.slice(),played:Array.isArray(g.played)?g.played.slice():[],original:g.name}));
}
function closeGroups(savedId){
 const back=groupReturn;
 groupReturn='';groupDraft=null;
 if(back==='pick'||back==='pickQuick')return teamPicker(back==='pickQuick');
 if(back==='quick')return renderLaunch();
 if(typeof back==='function')return back(savedId);
 dismiss();
}
function resetGroupDraft() {
  ensureClassroomMeta();
  editGroupSet(S.groups);
}
// Match the maximum size of an imported class or a student number range.
const maxGroupCount = 200;
function groupCountField(count){
  return `<label class="lbCountLabel">自定义<input id="lbCount" inputmode="numeric" aria-label="自定义组数" aria-describedby="lbCountHint" value="${esc(count)}" autocomplete="off">组</label>`;
}
function readGroupCount(raw=$('#lbCount').value){
  const text=String(raw).normalize('NFKC').trim();
  return /^\d+$/.test(text) && +text>=2 && +text<=maxGroupCount ? +text : null;
}
const groupCountError=`组数请填 2 至 ${maxGroupCount} 的整数`;
function groupCountIssue(count,total){
  if(!Number.isInteger(count)||count<2||count>maxGroupCount)return groupCountError;
  if(total<2)return '请至少输入 2 位同学';
  if(count>total)return `名单仅 ${total} 人，最多分 ${total} 组`;
  return '';
}
function groupCountHint(count,total){
  const issue=groupCountIssue(count,total);
  if(issue)return issue;
  const each=Math.floor(total/count),extra=total%count;
  const part=(n,size)=>`${n} 组${n===1?'':'各'} ${size} 人`;
  return `${total} 人分 ${count} 组 · `+(extra?`${part(extra,each+1)}，${part(count-extra,each)}`:`每组 ${each} 人`);
}
// Only regenerate the original numbered examples. Never drop individual names from a real roster.
function sampleGroups(set=groupDraft){
  return !groupSource(set) && set.every((g,i)=>g.members.length===4 &&
    g.members.every((n,k)=>n===`${i+1}组-${k+1}号`));
}
function bindGroupCount(start,paste=false){
  const field=$('#lbCount'),hint=$('#lbCountHint');
  field.value=String(start);
  field.onfocus=()=>field.select();
  field.oninput=()=>{
    const count=readGroupCount();
    if(paste){
      hint.textContent=groupCountHint(count,splitNames($('#lbPasteArea').value).length);
      return;
    }
    const total=groupDraft.reduce((sum,g)=>sum+g.members.length,0);
    const changed=count!==groupDraft.length;
    const roster=S.classes?.find(c=>c.id===groupSource(groupDraft));
    $('[data-do=lbExpand]').hidden=!(count>groupDraft.length)||count>(roster?.people?.length??maxGroupCount);
    const average=total/groupDraft.length;
    const balanced=groupDraft.every(g=>Math.abs(g.members.length-average)<1);
    hint.textContent=!count?groupCountError:sampleGroups()?'示例名单 · 每组 4 人':
      changed?'随机重分预览 · '+groupCountHint(count,total):
      balanced?groupCountHint(count,total):`已分 ${groupDraft.length} 组 · 共 ${total} 人`;
  };
  field.onkeydown=e=>{
    if(e.key!=='Enter'||e.isComposing)return;
    e.preventDefault();
    if(paste)act.lbDoPaste();else act.lbSplitN();
  };
  if(paste)$('#lbPasteArea').oninput=field.oninput;
  field.oninput();
}

// Separate Multi-Team / Group Manager (多队分组管理)
function renderGroupsModal(keep = false) {
  ensureClassroomMeta();
  if (!groupDraft) resetGroupDraft();
  const active=groupSource(groupDraft);
  const activeIndex=active?(S.classes||[]).findIndex((c,i)=>classInfo(c,i).id===active):-1;
  const classOpts = (S.classes || []).map((c, idx) => {
    const info = classInfo(c, idx);
    return `<option value="${idx}" ${info.id===active?'selected':''}>${esc(info.name)}（${info.people.length}人）${storedGroups(info.id)?' · 已分组':''}</option>`;
  }).join('');
  const splitBar = `<div class="lbSplitBar">
    <div class="lbSplitRow">
      ${classOpts ? `<label for="lbClassPick">当前班级</label>
      <select id="lbClassPick" class="lbSelect">${classOpts}
      ${active&&activeIndex<0?'<option value="-2" selected disabled>原班级（仅保留分组）</option>':''}
      ${storedGroups('')||!active?'<option value="-1" '+(!active?'selected':'')+'>自定义分组</option>':''}</select>
      ${activeIndex>=0?btn('lbSyncClass','同步最新名单','sm'):''}` : '<span>名单来源</span>'}
      ${btn('lbPasteSplit','粘贴名单分组','sm')}
      ${btn('lbNumbers','按学号分组','sm')}
    </div>
    <div class="lbSplitRow">
      <span>快速重分</span>
      ${[2,3,4,6,8,9].map(n=>btn('lbSplitN',n+' 组','sm '+(groupDraft.length===n?'primary':'subtle'),n)).join('')}
      <div class="lbCustom">${groupCountField(groupDraft.length)}${btn('lbSplitN','随机重分','sm')}${btn('lbExpand','只加空组','sm','','hidden')}</div>
    </div>
    <div class="lbSplitRow lbMoveRow">
      <span>名单调整</span>${btn('lbQuickMove','批量移动学生','sm primary')}
      <small>勾选多人后选择目标组，原有分组和题库不会被随机打乱</small>
    </div>
    <div id="lbCountHint" role="status"></div>
  </div>`;

  const cards = groupDraft.map((g, gi) => `<div class="lbGroupBox">
    <div class="lbGroupHead">
      <input class="lbGroupName" data-gname="${gi}" value="${esc(g.name)}" maxlength="10" aria-label="第${gi + 1}组名">
      <small>${g.members.length} 人（已轮 ${g.played.length}）</small>
    </div>
    <textarea class="lbGroupMems" data-gmems="${gi}" aria-label="第${gi + 1}组成员" rows="${Math.max(2,Math.min(g.members.length,7))}" placeholder="每行一位同学姓名">${esc(g.members.join('\n'))}</textarea>
  </div>`).join('');

  const jump=groupDraft.length<9?'':`<select id="lbJump" aria-label="定位小组"><option value="">定位小组</option>${groupDraft.map((g,i)=>`<option value="${i}">${esc(g.name)}</option>`).join('')}</select>`;
  panel(icon('layers') + '分组管理 · ' + groupDraft.length + ' 组',
    `${splitBar}<p class="note">调大组数可只加空组。随机重分会重置轮换，换班前请保存。团队对战和车轮战每局选两组。</p><div class="lbGroupGrid">${cards}</div>`,
    btn('lbResetPlayed', '重置轮换进度', 'subtle') + jump + '<i class="fill"></i>' + btn('lbSaveGroups', '保存分组', 'primary') + btn('close', '返回'),
    { size: 'wide groupWindow', keep, close:closeGroups });
  bindGroupCount(groupDraft.length);

  const picker=$('#lbClassPick');
  if(picker)picker.onchange=()=>{if(!act.lbImportClass())picker.value=String(active&&activeIndex<0?-2:activeIndex)};
  const locator=$('#lbJump');
  if(locator)locator.onchange=()=>{
    if(locator.value==='')return;
    focusGroup(+locator.value);
    locator.value='';
  };
  $$('[data-gname]').forEach(el => el.oninput = () => {
    const i=+el.dataset.gname;
    groupDraft[i].name=clean(el.value);
    if(locator)locator.options[i+1].textContent=groupDraft[i].name||`第 ${i+1} 组`;
  });
  $$('[data-gmems]').forEach(el => el.oninput = () => {
    const g = groupDraft[+el.dataset.gmems];
    g.members = splitNames(el.value);
    el.rows=Math.max(2,Math.min(g.members.length,7));
    $('#lbCount').oninput();
    el.closest('.lbGroupBox').querySelector('small').textContent = g.members.length + ' 人';
  });
}

act.leaderboard = () => { honorQuery=''; honorPage=0; renderLeaderboardModal(); };
act.hkSwitch = v => { honorTab = v; act.leaderboard(); };
act.manageGroups = v => { groupReturn=v;resetGroupDraft();renderGroupsModal(); };
function adjustHonor(bucket, v) {
  const i=v.lastIndexOf(':'), name=v.slice(0,i), delta=Number(v.slice(i+1));
  if (i<=0 || ![5,1,-1].includes(delta) || !S.points[bucket][name]) return;
  const rec=S.points[bucket][name], before=rec.score;
  updateStat(bucket,name,delta);
  if(!save(true)){
    rec.score=before;
    return say('积分未保存，请检查本机存储空间');
  }
  renderLeaderboardModal(true);
}
act.lbAdjG = v => adjustHonor('groups',v);
act.lbAdjS = v => adjustHonor('students',v);
act.lbExport = () => {
  ensureClassroomMeta();
  const {ids,...stats}=S.points;
  download(`星穹对决-S${stats.season}-荣耀总榜.json`,JSON.stringify(stats,null,2),'application/json');
};
act.lbClear = () => confirmBox('开启新赛季', '<p>将清空本赛季团队和个人榜单，保留分组名单和历史战报。请先导出需要保留的成绩。</p>', '确认清空', () => {
  const previous=S.points;
  S.points = { season:S.points.season+1, matches:0, ids:S.points.ids };
  ensureClassroomMeta();
  if(!save(true)){
    S.points=previous;
    renderLeaderboardModal();
    return say('新赛季未保存，已保留原榜单');
  }
  act.leaderboard();
}, () => renderLeaderboardModal(), 'bad');

function focusGroup(index,field='gmems'){
  const input=$(`[data-${field}="${index}"]`);
  input.closest('.lbGroupBox').scrollIntoView({block:'center'});
  input.focus({preventScroll:true});
}
function moveStudentRows(){
  return groupDraft.flatMap((g,gi)=>g.members.map((name,mi)=>({name,gi,mi,group:g.name||`${gi+1}组`})));
}
act.lbQuickMove=()=>{
  const rows=moveStudentRows();
  if(!rows.length)return say('当前分组还没有学生');
  const targets=groupDraft.map((g,i)=>`<option value="${i}">${esc(g.name||`${i+1}组`)}</option>`).join('');
  const list=rows.map(({name,gi,mi,group})=>`<label class="lbMoveStudent" data-move-label="${esc(norm(name))}"><input type="checkbox" data-move-id="${gi}:${mi}"><span>${esc(name)}</span><small>${esc(group)}</small></label>`).join('');
  panel(icon('swap')+'批量移动学生',`<p class="note">勾选学生后选择目标组。移动会清除这些学生在原组的轮换进度，避免换组后重复点名。</p>
    <div class="lbMoveTools"><input id="lbMoveSearch" type="search" placeholder="搜索姓名" aria-label="搜索姓名"><label>移动到<select id="lbMoveTarget" class="lbSelect">${targets}</select></label><button type="button" class="btn sm subtle" id="lbMoveAll">全选可见</button></div>
    <div id="lbMoveList" class="lbMoveList">${list}</div><p id="lbMoveHint" class="note" role="status">已选择 0 人</p>`,
    btn('close','返回','subtle')+btn('lbApplyMove','应用移动','primary'),{size:'small groupWindow',close:()=>renderGroupsModal(true)});
  const search=$('#lbMoveSearch'),all=$('#lbMoveAll'),hint=$('#lbMoveHint');
  const visible=()=>[...document.querySelectorAll('.lbMoveStudent')].filter(el=>!el.hidden);
  const update=()=>{
    const q=norm(search.value);
    $$('.lbMoveStudent').forEach(el=>{el.hidden=!!q&&!el.dataset.moveLabel.includes(q)});
    const count=$$('#lbMoveList input:checked').length;
    hint.textContent=`已选择 ${count} 人`;
  };
  search.oninput=update;
  $('#lbMoveList').onchange=update;
  all.onclick=()=>{for(const row of visible())row.querySelector('input').checked=true;update()};
  update();
};
act.lbApplyMove=()=>{
  const target=Number($('#lbMoveTarget')?.value);
  const checks=$$('#lbMoveList input[data-move-id]:checked');
  if(!Number.isInteger(target)||!checks.length)return say('请先选择学生和目标组');
  const selected=checks.map(input=>input.dataset.moveId.split(':').map(Number)).filter(([gi,mi])=>groupDraft[gi]?.members[mi]!=null);
  const moving=selected.filter(([gi])=>gi!==target);
  if(!moving.length)return say('所选学生已经在目标组');
  const byGroup=new Map();
  for(const [gi,mi] of moving){if(!byGroup.has(gi))byGroup.set(gi,[]);byGroup.get(gi).push(mi)}
  const names=[];
  for(const [gi,indexes] of byGroup){
    const g=groupDraft[gi];
    indexes.sort((a,b)=>b-a);
    for(const mi of indexes){const [name]=g.members.splice(mi,1);if(name)names.unshift(name)}
    g.played=g.played.filter(name=>!names.includes(name));
  }
  const targetNames=new Set(groupDraft[target].members);
  groupDraft[target].members.push(...names.filter(name=>!targetNames.has(name)));
  renderGroupsModal(true);
  say(`已移动 ${names.length} 人到「${groupDraft[target].name}」`);
};
function newGroup(index,classId){
  return {id:'g'+index,classId,name:index+'组',members:[],played:[]};
}
function distributeIntoNGroups(names,count,classId,retain=false,random=true){
  const issue=groupCountIssue(count,names.length);
  if(issue){say(issue);return false}
  if(new Set(names).size!==names.length){say('名单有重名，请加上学号区分');return false}
  const next=Array.from({length:count},(_,i)=>retain&&groupDraft[i]?
    {...groupDraft[i],members:[],played:[]}:newGroup(i+1,classId));
  (random?shuffle(names):names).forEach((name,idx)=>next[idx%count].members.push(name));
  groupDraft=next;
  return true;
}

act.lbSplitN = v => {
  const n=readGroupCount(v||$('#lbCount').value);
  if(!n)return say(groupCountError);
  if(sampleGroups()){
    groupDraft=Array.from({length:n},(_,i)=>({...(groupDraft[i]||newGroup(i+1)),played:[],members:[1,2,3,4].map(k=>`${i+1}组-${k}号`)}));
  }else if(!distributeIntoNGroups(groupDraft.flatMap(g=>g.members),n,groupDraft[0].classId,true))return;
  renderGroupsModal(true);
  say(`已分成 ${n} 组，保存后生效`);
};

act.lbExpand = () => {
  const count=readGroupCount(),first=groupDraft.length;
  if(!count||count<=first)return;
  const roster=S.classes?.find(c=>c.id===groupSource(groupDraft));
  if(roster&&count>roster.people.length)return say(groupCountIssue(count,roster.people.length));
  while(groupDraft.length<count)groupDraft.push(newGroup(groupDraft.length+1,groupDraft[0].classId));
  renderGroupsModal(true);
  focusGroup(first);
  say('已保留原分组，请给新增的组填写成员');
};

act.lbNumbers = () => {
  const {list}=numberRange();
  if(!distributeIntoNGroups(list,readGroupCount(),''))return;
  renderGroupsModal(true);
  say('已按在场学号预分 '+list.length+' 人，保存后替换自定义分组。');
};

function loadGroupClass(info,count,explicit=false){
  const saved=storedGroups(info?.id||'');
  if(saved){
    editGroupSet(saved);
    renderGroupsModal();
    say('已载入原分组，点击保存分组后使用');
    return true;
  }
  if(!info?.people.length){say('该班级暂无学生名单');return false}
  if(info.people.length<2){say('本班只有 1 人，至少需要 2 人才能分组');return false}
  if(!distributeIntoNGroups(info.people,explicit?count:Math.min(count,info.people.length),info.id,false,false))return false;
  renderGroupsModal();
  say(`「${info.name}」还没有固定分组，当前按名单顺序预览 ${groupDraft.length} 组，保存后生效`,4500);
  return true;
}
function openClassGroups(cls,back=''){
  ensureClassroomMeta();
  if(cls){
    if(!loadGroupClass(classInfo(cls),4))return false;
  }else{
    // With no imported classes, reopen a customized roster or preview present numbers.
    const custom=storedGroups('');
    if(custom&&!sampleGroups(custom))loadGroupClass(null,4);
    else{
      const {list}=numberRange();
      if(list.length<2){say('请先在「设置学号」中保留至少 2 位同学');return false}
      if(!distributeIntoNGroups(list,Math.min(4,list.length),''))return false;
      renderGroupsModal();
      say('已按在场学号预分，保存后生效');
    }
  }
  groupReturn=back;
  return true;
}
act.lbImportClass = () => {
  const index=Number($('#lbClassPick').value),cls=S.classes?.[index];
  const count=readGroupCount();
  return loadGroupClass(cls?classInfo(cls,index):null,count,count!==groupDraft.length);
};

act.lbSyncClass = () => {
  const info=(S.classes||[]).map(classInfo).find(c=>c.id===groupSource(groupDraft));
  if(!info || info.people.length<2)return say('请先在班级名单中添加至少 2 位同学');
  const pending=new Set(info.people);
  if(pending.size!==info.people.length)return say('名单有重名，请加上学号区分');
  let removed=0;
  for(const g of groupDraft){
    const kept=g.members.filter(n=>pending.delete(n));
    removed+=g.members.length-kept.length;
    g.members=kept;
    g.played=g.played.filter(n=>kept.includes(n));
  }
  for(const n of pending){
    const smallest=groupDraft.reduce((a,b)=>a.members.length<=b.members.length?a:b);
    smallest.members.push(n);
  }
  renderGroupsModal(true);
  say(removed||pending.size?`新增 ${pending.size} 人，移出 ${removed} 人。请检查后保存分组`:'分组已与班级名单一致');
};

act.lbPasteSplit = () => {
  const cur=sampleGroups()?'':groupDraft.flatMap(g=>g.members).join('\n');
  const count=$('#lbCount').value;
  panel(icon('people')+'粘贴名单分组',`<p class="note">每行一位同学，也可用逗号、顿号分隔。保存后替换自定义分组。</p>
    <textarea id="lbPasteArea" aria-label="学生名单" rows="8" placeholder="林晓雨&#10;陈星&#10;周一帆&#10;李乐">${esc(cur)}</textarea>
    ${groupCountField(count)}<div id="lbCountHint" role="status"></div>`,
    btn('close','返回')+btn('lbDoPaste','随机分组','primary'),{size:'small groupWindow',close:()=>renderGroupsModal()});
  bindGroupCount(count,true);
};
act.lbDoPaste = () => {
  const names=splitNames($('#lbPasteArea').value);
  if(!distributeIntoNGroups(names,readGroupCount()))return;
  renderGroupsModal();
  say(`已将 ${names.length} 人随机分成 ${groupDraft.length} 组`);
};

act.lbResetPlayed = () => {
  for (const g of groupDraft) g.played = [];
  say('保存后将重置轮换进度'); renderGroupsModal(true);
};
act.lbSaveGroups = () => {
  const count=readGroupCount();
  if(!count)return say(groupCountError);
  if(count!==groupDraft.length)return say('组数尚未应用，请先按新组数分组，或改回 '+groupDraft.length+' 组');
  const names=new Set(),people=new Map();
  const source=groupSource(groupDraft),cls=S.classes?.find(c=>c.id===source);
  const allowed=cls&&new Set([...cls.people,...(storedGroups(source)||[]).flatMap(g=>g.members)]);
  for (const [i,g] of groupDraft.entries()) {
    if (!g.name || names.has(g.name)) {focusGroup(i,'gname');return say('组名不能为空或重复')}
    if (!g.members.length) {focusGroup(i);return say(g.name+' 还没有成员')}
    names.add(g.name);
    for (const n of g.members) {
      if (people.has(n)) {focusGroup(i);return say(`${n} 重复出现（${people.get(n)}、${g.name}），请只保留一次`)}
      if (allowed&&!allowed.has(n)) {focusGroup(i);return say(n+' 不在本班名单中，请核对姓名或先更新班级名单')}
      people.set(n,g.name);
    }
  }
  const previous = {groups:S.groups,sets:S.groupSets,use:S.useGroups,lastClass:S.lastClass,scores:S.points.groups,left:S.rules.relayLeft,right:S.rules.relayRight};
  const scores = Object.assign(Object.create(null), previous.scores);
  const changed = groupDraft.filter(g => g.original && g.name !== g.original);
  const from = new Set(changed.map(g=>honorKey(g.original,g.classId)));
  for (const g of changed) {
    const key=honorKey(g.name,g.classId),r=scores[key];
    if (r && !from.has(key) && (r.wins || r.losses || r.draws || r.score)) return say(g.name+' 已有其他队伍的成绩，请换个组名');
  }
  const transfers = changed.map(g => [honorKey(g.name,g.classId), scores[honorKey(g.original,g.classId)]]);
  for (const key of from) delete scores[key];
  for (const [name,rec] of transfers) scores[name]=rec;
  S.points.groups=scores;
  if(cls)S.lastClass=source;
  if(source!==groupSource(S.groups)){
    S.groupSets=[...(S.groupSets||[]).filter(set=>groupSource(set)!==source&&groupSource(set)!==groupSource(S.groups)),S.groups];
  }
  S.useGroups=true;
  S.groups=groupDraft.map(({original,...g}) => {
    const members=new Set(g.members);
    return {...g,played:g.played.filter(n=>members.has(n))};
  });
  ensureClassroomMeta();
  if (!S.groups.some(g=>g.id===S.rules.relayLeft)) S.rules.relayLeft=S.groups[0].id;
  if (!S.groups.some(g=>g.id===S.rules.relayRight && g.id!==S.rules.relayLeft)) S.rules.relayRight=S.groups.find(g=>g.id!==S.rules.relayLeft).id;
  if(!save(true)){
    S.groups=previous.groups;S.points.groups=previous.scores;
    S.lastClass=previous.lastClass;
    if(previous.sets===undefined)delete S.groupSets;else S.groupSets=previous.sets;
    if(previous.use===undefined)delete S.useGroups;else S.useGroups=previous.use;
    S.rules.relayLeft=previous.left;S.rules.relayRight=previous.right;
    return say('分组未保存，已保留编辑内容，请检查本机存储空间');
  }
  const origin=groupReturn;
  if(typeof duelPlayers!=='undefined'){duelPlayers=null;matchTeams=null}
  if((origin==='pickQuick'||origin==='quick')&&setup){delete setup.line;delete setup.temp}
  closeGroups(source);
  if (screen==='home'){
    if(mode==='relay')refreshRelaySetup();
    else if(typeof refreshLineup==='function')refreshLineup();
  }
  if(!cls)return say('自定义分组已保存在本机');
  if(typeof portableClasses!=='undefined'&&portableClasses){
    const issue=portableClasses.status().warning;
    return say(issue||'分组已保存到随身班级，换电脑请复制整个游戏文件夹',issue?7000:4000);
  }
  if(typeof sourceData!=='undefined'&&sourceData)return say(sourceData.status(),4000);
  say(typeof webSave!=='undefined'&&webSave.handle?'分组已保存，正在更新所选 HTML':'分组已保存。换电脑请导出课件并勾选「包含班级名单和固定分组」',4800);
};
