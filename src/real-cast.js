// Full 30-hero layered skeletal + WebGL2 mesh skinning driver for realistic mode.
// Integrates workshopRig (25 ensemble WebGL2/2D rigs + nova05 layered stance + nova06/nova07 2-bone IK).
// nova00 (焰尾) & nova03 (折光) continue using their native layered duel.png rigs in cinder.js / prism.js.
const realCast = (() => {
  const sheets = @REALSHEETS@;
  const sheetCache = new Map();
  const rigCache = new Map();
  let idlePromise = null, twinPromise = null;

  function heroNum(id) {
    const m = /^nova(\d{2})$/.exec(id || '');
    return m ? Number(m[1]) : -1;
  }
  function mode() {
    return S?.rules?.heroStyle === 'cartoon' ? 'cartoon' : 'real';
  }
  function enabled() {
    return mode() === 'real';
  }
  function has(id) {
    const h = heroNum(id);
    if (h < 0 || h === 0 || h === 3) return false;
    return h === 5 || h === 6 || h === 7 || workshopRig.specs.has(h);
  }
  function loadSheet(key) {
    if (sheetCache.has(key)) {
      const p = sheetCache.get(key);
      sheetCache.delete(key);
      sheetCache.set(key, p);
      return p;
    }
    const src = sheets[key];
    if (!src) return Promise.reject(new Error('Missing real sheet: ' + key));
    const im = new Image();
    setStageImage(im, src);
    const p = (im.decode ? im.decode().then(() => im) : new Promise((res, rej) => {
      if (im.complete && im.naturalWidth) res(im);
      else { im.onload = () => res(im); im.onerror = rej; }
    }));
    sheetCache.set(key, p);
    p.catch(() => { if (sheetCache.get(key) === p) sheetCache.delete(key); });
    if (sheetCache.size > 4) sheetCache.delete(sheetCache.keys().next().value);
    return p;
  }
  function retireRig(fig) {
    if (!fig) return;
    fig.rig?.dispose?.();
    if (fig.flat) for (const p of fig.flat) { p.cv.width = 0; p.cv.height = 0; }
  }
  // Prop tips are in the original atlas. Resolve a single effect origin per rig.
  const tips = {
    22:['extra0',455,306], 4:['extra0',560,429], 14:['extra0',393,246],
    25:['extra1',640,52], 20:['extra0',16,375], 19:['extra0',542,191],
    27:['extra0',490,184], 9:['extra2',499,245], 24:['extra0',510,154]
  };
  function ensureEnsembleRig(h, s) {
    if (rigCache.has(h)) {
      const entry = rigCache.get(h);
      rigCache.delete(h);
      rigCache.set(h, entry);
      return entry;
    }
    const model = workshopRig.specs.get(h);
    const key = workshopRig.score[h][2];
    const anchor = tips[h] || [key,model[key][3][0],model[key][3][1]];
    const halfW = Math.max(1,model.cx-workshopRig.shapeBoundary(model.left,220),
      workshopRig.shapeBoundary(model.right,220)-model.cx);
    const entry = { kind: 'ensemble', h, model, fig: null, anchor, halfW };
    rigCache.set(h, entry);
    // A party lane has a target point in place of the opposing actor.
    // All twelve seats can cast in the same frame. A boss fight needs six.
    const limit = s.units?.[1] && !s.units[1].hero ? 12 : 6;
    if (rigCache.size > limit) {
      const activeSet = new Set([...(s.units || []), ...(s.allies || [])].map(u => heroNum(u?.hero?.id)));
      for (const key of rigCache.keys()) {
        if (key === h || activeSet.has(key)) continue;
        const old = rigCache.get(key);
        rigCache.delete(key);
        retireRig(old.fig);
        old.fig = null;
        if (rigCache.size <= limit) break;
      }
    }
    // Build the exact same weighted mesh off the UI thread in duels and drafts too.
    const mesh = workshopRig.prepareMesh(model);
    entry.pending = Promise.all([loadSheet(String(model.sheet)), mesh]).then(([im, buffers]) => {
      if (rigCache.get(h) !== entry) return;
      entry.fig = workshopRig.equipSkin(model, im, buffers);
    });
    return entry;
  }
  function load(s, a) {
    const h = heroNum(a.hero.id);
    if (!has(a.hero.id)) return false;
    a.handDrawn = a.hero.id;
    a.costume = null;
    let pending;
    if (h === 5) {
      a.realRig = { kind: 'idle', h };
      if (!workshopRig.isIdleReady()) {
        if (!idlePromise) idlePromise = loadSheet('idle').then(im => workshopRig.bindIdle(im));
        pending = idlePromise;
      }
    } else if (h === 6 || h === 7) {
      a.realRig = { kind: 'twin', h, idx: h - 6 };
      if (!workshopRig.isTwinsReady()) {
        if (!twinPromise) twinPromise = loadSheet('twin').then(im => workshopRig.bindTwins(im));
        pending = twinPromise;
      }
    } else {
      a.realRig = ensureEnsembleRig(h, s);
      if (!a.realRig.fig) pending = a.realRig.pending;
    }
    const rig = a.realRig;
    if (pending) pending.then(s.wakeMaterial, () => {
      if (idlePromise === pending) idlePromise = null;
      if (twinPromise === pending) twinPromise = null;
      if (rigCache.get(h) === rig) rigCache.delete(h);
      if (s.detached || a.realRig !== rig) return;
      // Keep the same hero and skill list if its new sheet cannot be decoded.
      a.realRig = null;
      ensemble.load(s, a);
      s.wakeMaterial?.();
    });
    return true;
  }
  function ready(a) {
    const r = a.realRig;
    if (!r) return false;
    if (r.kind === 'idle') return workshopRig.isIdleReady();
    if (r.kind === 'twin') return workshopRig.isTwinsReady();
    return !!r.fig;
  }
  function paint(c, a, t, lite, b, s) {
    const r = a.realRig;
    if (!r || !ready(a)) return;
    workshopRig.setEnv(c, b, lite);
    // The shared rig library outlives each arena. A retained 2D context would
    // also keep its canvas and the entire detached stage reachable.
    try { drawRig(c, a, t, lite, b, s, r); }
    finally { workshopRig.setEnv(null, 0, false); }
  }
  function drawRig(c, a, t, lite, b, s, r) {
    const side = a.index || 0;
    const m = a.move;
    const p = m ? (a.p || 0) : 0;
    const recoil = a.recoil || 0;
    const W = s.w || 1000;

    // 1) nova05 (月汐): layered stance rig (hair, robe, sleeves, cuff, blinking eye, hand marker)
    if (r.kind === 'idle') {
      const impact = m?.impact || 0.53;
      const wind = m ? workshopRig.bell(p, 0, impact * 0.45, impact * 0.48, impact * 0.84) : 0;
      const drive = m ? workshopRig.bell(p, impact * 0.46, impact * 0.96, impact + 0.04, 0.98) : 0;
      const reach = m ? Math.sin(Math.PI * workshopRig.ease(p, impact * 0.42, impact + 0.14)) : 0;
      // Palm, sweeping arc, retreating step, lifted hand; 2 is the full dash.
      const j = a.brace ? 1 : m?.ult ? 2 : m?.skill === 1 ? 1 : m?.skill === 2 ? 3 : m?.skill === 3 ? 4 : 0;
      const proxy = {
        id: 0,
        x: a.x,
        y: a.y,
        dir: a.dir,
        side,
        recoil,
        flourish: lite ? 0 : workshopRig.bell((t + side * 1.4) % 5.6, 1.2, 1.9, 2.3, 3.2),
        move: m,
        pose: { wind, drive: drive + (a.brace || 0)*.47, reach, power: drive, j }
      };
      const hand = workshopRig.drawStance(proxy, lite ? 0 : t);
      if (hand) {
        a.joints.hand[0] = (hand[0] - a.x) * a.dir * 206 / Math.max(1, b);
        a.joints.hand[1] = (hand[1] - a.y) * 206 / Math.max(1, b);
      }
      return;
    }

    // Build choreography pose for twin & ensemble rigs
    // Preserve every choreographed pose while syncing its hit to the match
    // clock, including paired ultimates and the shorter classroom attacks.
    const hit = workshopRig.score[r.h][1], impact = m?.impact;
    const phase = impact > 0 && impact < 1
      ? (p < impact ? p * hit / impact : hit + (p - impact) * (1 - hit) / (1 - impact))
      : p;
    const proxy = { hero: r.h, side, dir: a.dir, move: m, p: phase, recoil };
    const z = techniques.basic(r.h, m, p, recoil) || workshopRig.solo(proxy);
    if (!m && a.brace) techniques.brace(r.h, z, a.brace);

    // 2) nova06 (赤翎) & nova07 (芽点): 2-bone IK twin-contrast rigs
    if (r.kind === 'twin') {
      const idx = r.idx;
      const g = workshopRig.guards[idx];
      const pose = workshopRig.motion(idx, lite ? 0 : t, z);
      const sc = (s.demo ? 1.03 : 0.98) * b / (idx ? 925 : 951);
      const alt = b * (z.alt || 0) * 0.65;
      const flip = (side === idx ? 1 : -1) * (a.dir === (side ? -1 : 1) ? 1 : -1);
      c.save();
      c.translate(a.x, a.y - alt);
      c.scale(sc * flip, sc);
      c.translate(-g.base[0], -g.base[1]);
      c.imageSmoothingEnabled = true;
      workshopRig.figure(idx, lite ? 0 : t, pose);
      c.restore();
      const pt = pose.drone || pose.chains['arm' + workshopRig.score[r.h][2]][2];
      const wx = a.x + (pt[0] - g.base[0]) * sc * flip;
      const wy = a.y - alt + (pt[1] - g.base[1]) * sc;
      a.joints.hand[0] = (wx - a.x) * a.dir * 206 / Math.max(1, b);
      a.joints.hand[1] = (wy - a.y) * 206 / Math.max(1, b);
      return;
    }

    // 3) 25 Ensemble heroes: WebGL2 weighted mesh skinning + Canvas 2D layered fallback
    const g = r.model, fig = r.fig;
    if (!workshopRig.hasGpu(fig)) z.weight *= 0.58;
    const pose = workshopRig.animateRig(g, lite ? 0 : t, side, z);
    const fit = (W * 0.25) / r.halfW;
    const sc = Math.min((g.scale || 1) * (s.demo ? 1.03 : 0.98) * b / g.height, fit);
    const alt = b * (z.alt || 0) * 0.68;

    const drawPass = (dx, alpha) => {
      c.save();
      c.globalAlpha *= alpha;
      c.translate(a.x + dx * a.dir, a.y - alt);
      c.scale(sc * g.dir * a.dir, sc);
      c.translate(-g.cx + pose.travel, -g.ground - pose.alt);
      c.imageSmoothingEnabled = true;
      workshopRig.drawSkin(fig, pose);
      if (!dx) workshopRig.detail(g, pose, lite ? 0 : t, proxy);
      c.restore();
    };
    if (!lite && m?.ult && (r.h === 26 || r.h === 23 || r.h === 19)) {
      const q = workshopRig.bell(phase, 0.21, 0.35, 0.69, 0.84);
      if (q > 0.01) {
        const spread = r.h === 23 ? 0.32 : 0.13;
        for (let i = 2; i >= 1; i--) drawPass(-b * i * spread * q, q * (0.24 - i * 0.058));
      }
    }
    drawPass(0, lite ? 1 : (z.opacity ?? 1));

    // Exact moving weapon/hand anchor in world coordinates -> theatre local coordinates
    const [key,x,y] = r.anchor, bm = pose.bonesMap[key] || pose.bonesMap.fixed;
    const wx = a.x + (bm[0]*x + bm[2]*y + bm[4] - g.cx + pose.travel)*sc*g.dir*a.dir;
    const wy = a.y - alt + (bm[1]*x + bm[3]*y + bm[5] - g.ground - pose.alt)*sc;
    a.joints.hand[0] = (wx - a.x) * a.dir * 206 / Math.max(1,b);
    a.joints.hand[1] = (wy - a.y) * 206 / Math.max(1,b);
  }
  return { mode, enabled, has, load, ready, paint };
})();

const HERO_STYLES = [
  ['real', '写实版'],
  ['cartoon', '卡通版']
];
