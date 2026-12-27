const renderTicket = new WeakMap();
// Retain only the current dyed body per stage slot, even when a new question
// replaces its canvas. No references to old DOM nodes or students are kept.
const linings = new Map();
function liningKey(canvas, l) {
  if (!l.dye || male(l) || tailoring(l) || !/^silk-(?:mirror|seat-[0-3])$/.test(canvas.id)) return '';
  return [
    canvas.width,
    canvas.height,
    l.person,
    l.suit,
    l.hair,
    l.skirt,
    l.dye,
    !!bodyMask(l),
    (l.skirt && l.footwear) || 0,
    !!l.skirt && l.gems === 4,
  ].join(':');
}
function copySurface(ctx, src) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(src, 0, 0);
  ctx.restore();
}

const canvasOf = (w = 1064, h = 1316) =>
  Object.assign(document.createElement('canvas'), { width: w, height: h });
const basekey = (l) => (l.person === 0 && l.hair ? 'styled' + (l.hair - 1) : 'p' + l.suit);
const bodyMask = (l) => wingFit[l.wings - 20] && nativeWingMasks[l.suit];
function drawPortrait(ctx, body, left, mask) {
  if (!mask) return ctx.drawImage(body, left, 0, 300, 450);
  ctx.save();
  ctx.translate(left, 0);
  ctx.scale(300 / body.width, 450 / body.height);
  ctx.clip(new Path2D(mask), 'evenodd');
  ctx.drawImage(body, 0, 0);
  ctx.restore();
}
const faceOffset = [
  [0, 0],
  [0, 0],
  [1, 1],
  [0, 0],
  [0, 1],
];
function drawAt(
  ctx,
  im,
  x,
  y,
  w,
  h = (w * im.height) / im.width,
  ang = 0,
  filter = 'none',
  flip = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  if (flip) ctx.scale(-1, 1);
  if (filter !== 'none') ctx.filter = filter;
  ctx.drawImage(im, -w / 2, -h / 2, w, h);
  ctx.restore();
}
// Both cape assets contain a closed front and a train. Keep only the clasp,
// embroidered shoulder edge and ties in front, with the drape behind the arms.
function wearCape(ctx, image, filter, neck, belt, short) {
  const scale = clamp((belt + 115) / 158, .92, 1.08),
    width = (short ? 125 : 192) * scale,
    height = (short ? 104 : 252) * scale,
    centre = short ? 176 : 221;
  ctx.save();
  ctx.translate(150, neck - 1);
  ctx.scale(width / (short ? 352 : 409), height / (short ? 424 : 592));
  ctx.translate(-centre, 0);
  const draw = () => ctx.drawImage(image, 0, 0, short ? 352 : 409, short ? 424 : 592);
  if (filter !== 'none') ctx.filter = filter;
  ctx.globalCompositeOperation = 'destination-over';
  draw();
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  if (short) {
    ctx.moveTo(0, 0); ctx.lineTo(116, 0); ctx.quadraticCurveTo(119, 20, 176, 51);
    ctx.quadraticCurveTo(231, 19, 234, 0); ctx.lineTo(352, 0); ctx.lineTo(352, 200);
    ctx.quadraticCurveTo(265, 186, 208, 108); ctx.lineTo(229, 174); ctx.lineTo(206, 170);
    ctx.lineTo(191, 197); ctx.lineTo(176, 109); ctx.lineTo(162, 197); ctx.lineTo(146, 171);
    ctx.lineTo(124, 174); ctx.lineTo(143, 108); ctx.quadraticCurveTo(85, 188, 0, 200);
  } else {
    ctx.moveTo(0, 0); ctx.lineTo(178, 0); ctx.quadraticCurveTo(182, 22, 221, 48);
    ctx.quadraticCurveTo(262, 19, 263, 0); ctx.lineTo(409, 0); ctx.lineTo(409, 116);
    ctx.quadraticCurveTo(275, 128, 230, 73);
    ctx.lineTo(224, 81); ctx.lineTo(228, 96); ctx.lineTo(223, 107);
    ctx.lineTo(223, 126); ctx.lineTo(230, 140); ctx.lineTo(221, 151);
    ctx.lineTo(212, 140); ctx.lineTo(219, 126); ctx.lineTo(219, 107);
    ctx.lineTo(214, 96); ctx.lineTo(218, 81); ctx.lineTo(211, 73); ctx.quadraticCurveTo(162, 128, 0, 116);
  }
  ctx.closePath();
  ctx.clip();
  draw();
  ctx.restore();
}
// The pastry dress has a bow, apron and whisk that extend well outside its waist.
// Trace the gap between those ribbons and the hands on both passes of the sleeves.
// The original drawing is centred at x=154. Keep that same correction in the
// base outfit, sleeves and formal colours so changing a skirt never moves her.
const pastryLeft = -4;
function pastrySilhouette(ctx) {
  ctx.save();
  ctx.translate(pastryLeft, 0);
  ctx.moveTo(0, 0); ctx.lineTo(300, 0); ctx.lineTo(300, 229);
  ctx.lineTo(232, 229); ctx.lineTo(224, 210); ctx.lineTo(211, 193);
  ctx.lineTo(213, 184); ctx.quadraticCurveTo(193, 164, 186, 146);
  ctx.lineTo(173.2, 146); ctx.lineTo(172.5, 150); ctx.lineTo(174, 158);
  ctx.lineTo(171, 163); ctx.lineTo(137, 163); ctx.lineTo(134, 158);
  ctx.lineTo(135.8, 150); ctx.lineTo(135, 146);
  ctx.lineTo(116, 146); ctx.quadraticCurveTo(104, 170, 89, 185);
  ctx.lineTo(91, 192); ctx.lineTo(78, 205); ctx.lineTo(64, 229); ctx.lineTo(0, 229);
  ctx.closePath();
  ctx.restore();
}
// Follow the pastry jacket's actual seams. Keep the lace, candy buttons, hands and
// neck clear of the satin colour. The normal dye tool takes priority over this pairing.
const pastryColours = {
  34: ['#cc9460', '#fee2a5', '#fff8de', '#bd7957'],
  35: ['#ae4d51', '#df7d72', '#ffd2b9', '#c56958'],
  36: ['#483141', '#892e48', '#b34d64', '#533644'],
  37: ['#643c74', '#905d99', '#e2b4e1', '#73518a'],
  38: ['#87aa92', '#bde8c5', '#f9fff5', '#9fc6a8'],
  39: ['#29345b', '#51639b', '#9aacdf', '#475085'],
  40: ['#e5a6ad', '#ffdade', '#fffcf0', '#ffa1af'],
  41: ['#8b9ecb', '#c3d9ff', '#f4faff', '#9baacb'],
  99: ['#70a592', '#a8d3bc', '#e8fff4', '#79a792'],
};
function pastryBodice(ctx, skirt) {
  ctx.save();
  ctx.translate(60 + pastryLeft, 65);
  ctx.scale(.25, .25);
  const [edge, mid, centre, trim] = pastryColours[skirt];
  ctx.globalCompositeOperation = 'multiply';
  const satin = ctx.createLinearGradient(263, 0, 498, 0);
  const colours = [edge, mid, centre, mid, edge];
  colours.forEach((c,i) => satin.addColorStop(i/4,c));
  ctx.fillStyle = satin;
  const cloth = new Path2D('M266 210 Q282 197 302 203 Q335 209 384 228 Q431 208 464 203 Q480 198 494 210 Q504 248 469 269 Q443 337 455 364 L452 383 H300 L296 364 Q313 332 283 266 Q257 248 266 210 Z');
  for (const [x, y] of [[346,251],[423,251],[353,301],[416,301],[357,349],[411,349]]) {
    cloth.moveTo(x + 13, y);
    cloth.arc(x,y,13,0,Math.PI*2);
  }
  ctx.fill(cloth, 'evenodd');
  ctx.fillStyle = trim;
  ctx.fill(new Path2D('M284 267 Q301 277 323 277 Q335 315 332 369 H297 Q312 335 284 267 M468 271 Q461 276 445 277 Q433 315 435 369 H454 Q445 332 468 271 M336 92 L363 96 L361 111 L339 120 Z M390 96 L417 92 L414 120 L391 112 Z M355 116 L370 119 L358 146 L342 135 Z M383 118 L397 116 L411 135 L395 146 Z'));
  ctx.restore();
}
// Thumb web (x, y) and palm depth in the finished 300 × 450 portraits. These
// points follow the painted fingers, independently of the sleeve cuts in FIT.
// A character's other dresses, hairstyles and school shirts share her hands.
const staffGrips = [
  [79.3, 205.7, 6.5], [62.7, 197, 5.5], [67, 205, 6.3], [55.3, 193, 4.6], [72, 209.7, 7.2],
  [66.7, 189.7, 5.7], [61.3, 196, 5.7], [65.7, 198.3, 5.8], [71.7, 205.7, 6.4], [60.3, 205.3, 5.6],
  [55.3, 206.7, 5.2], [63, 209, 6.4], [74.3, 204.7, 7], [60.7, 198, 5.8], [73.7, 203.7, 5.6],
  [57.7, 194.7, 5.3], [58.7, 209.7, 6.5], [69.7, 207.3, 7.1], [67.7, 204, 5.5], [70.7, 201.3, 5.4],
  [68.7, 197.3, 7], [68, 204, 6], [67.3, 196.7, 6.7], [67.7, 200, 6.4], [64, 202, 5.1],
  [59.3, 185.3, 6], [63.3, 197, 6.2], [67.3, 194, 5.5], [68, 208.3, 7], [65.3, 205, 6],
];
function holdStaff(ctx, person, item) {
  const [x, y, depth] = staffGrips[person];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.62);
  // The diagonal shaft crosses the thumb at (65, 401) in the 210 × 546
  // texture. Hide only the shaft behind the palm, leaving the ribbon intact.
  ctx.beginPath();
  ctx.rect(-30, -100, 70, 150);
  ctx.rect(-2, -depth, 6, depth);
  ctx.clip('evenodd');
  item('gems', 8, -30, 42, 128);
  ctx.restore();
}
// The small moving studio companion and the static photo share one anchor.
function companionBox(l) {
  const fit = petFit[l.pet - 20];
  if (fit) return flightCompanion(l, fit);
  return male(l) ? [285, 399, 74, 72] : [[1, 4].includes(l.pet) ? 260 : 254, 393, 90, 87];
}
async function paint(canvas, l, width = canvas.width, livePet = false) {
  l = { ...l };
  if (male(l) && [5, 8].includes(l.gems)) l.gems = 0;
  const token = {}, mounted = canvas.isConnected;
  const stale = () => renderTicket.get(canvas) !== token || (mounted && !canvas.isConnected);
  renderTicket.set(canvas, token);
  const [eyes, neck, waistLine, belt, hx, hy, ears, cy, cx = 150] = fitFor(l),
    school = tailoring(l) && schoolParts(l),
    seam = l.skirt && !school && !male(l) && garmentSeam(l),
    waist = school?.waist ?? seam?.[0] ?? (l.person === 16 && l.skirt ? waistLine - 2.5 : waistLine),
    items = {};
  const need = new Set(school ? school.assets : [basekey(l)]);
  for (const k of ['skirt', 'cape', 'head', 'gems', 'wings', 'pet'])
    if (l[k]) {
      const it = selected(k, l);
      items[k] = it;
      if (k !== 'pet' || !livePet) need.add(it.asset);
    }
  if (l.skirt) {
    need.add('bow');
    const foot = selected('footwear', l);
    items.foot = foot;
    if (['pumps', 'flats'].includes(foot.asset)) {
      need.add('lace');
      need.add(foot.asset + 'wear');
    } else need.add(foot.asset);
  }
  if (l.face && l.person === 0) need.add('exp' + (l.face - 1));
  if (!male(l) && l.gems === 7) need.add('ear');
  const ims = {};
  try {
    await Promise.all([...need].map(async (k) => {
      ims[k] = await pic(k);
    }));
  } catch (error) {
    if (stale()) return false;
    throw error;
  }
  // Posters and screenshots intentionally use canvases that were never mounted.
  if (stale()) return false;
  // Setting width clears the previous frame. Keep it until every layer is
  // decoded, then resize and draw synchronously before the next screen paint.
  if (canvas.width !== width) {
    canvas.width = width;
    canvas.height = width * 47 / 38;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const s = canvas.width / 380;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(s, 0, 0, s, 40 * s, 10 * s);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const piece = (key, ...args) => drawAt(ctx, ims[key], ...args);
  const item = (key, x, y, w, h, ang = 0, flip = false) =>
    drawAt(ctx, ims[items[key].asset], x, y, w, h, ang, items[key].filter, flip);
  // Body and fitted overskirt. The small inset below the sash accommodates different bodice widths.
  const key = liningKey(canvas, l), lining = linings.get(canvas.id);
  if (key && key === lining?.key) {
    copySurface(ctx, lining.surface);
  } else {
    const body = !school && ims[basekey(l)],
      left = l.person === 16 ? pastryLeft : l.person === 0 ? 1.5 : 0;
    if (school) modelSchool(l, ims, ctx, school);
    else if (l.skirt) {
      const cut = seam && garmentSilhouette(seam);
      const clipBody = () => {
        ctx.save();
        if (cut) ctx.clip(cut);
        else {
          ctx.beginPath();
          pastrySilhouette(ctx);
          ctx.clip();
        }
      };
      clipBody();
      drawPortrait(ctx, body, left, bodyMask(l));
      ctx.restore();
      if (l.person === 16 && !l.dye && pastryColours[l.skirt]) pastryBodice(ctx, l.skirt);
      const shoe = items.foot.asset;
      if (shoe === 'pumps' || shoe === 'flats') {
        lineInstep(ctx, shoe);
        piece('lace', 150.7, 348, 81, 184);
      }
      const [shoeW, shoeH] = { pumps: [63, 56], flats: [60, 56], heels: [69, 65], boots: [63, 87] }[
        shoe
      ];
      piece(
        ['pumps', 'flats'].includes(shoe) ? shoe + 'wear' : shoe,
        150,
        449 - shoeH / 2,
        shoeW,
        shoeH,
        0,
        items.foot.filter,
      );
      const sh = 425 - waist;
      if (l.skirt === 99) {
        // The mint skirt tapers to a narrow, off-centre waist. Extend the
        // fabric behind it from the sash to the first full pleat on each side.
        const silk = ims[items.skirt.asset];
        ctx.save();
        const inset = Math.max(49, belt + (l.gems === 4 ? 12 : 7)) * .41;
        ctx.beginPath();
        ctx.moveTo(150 - inset, waist);
        ctx.lineTo(150 + inset, waist);
        ctx.quadraticCurveTo(149 + inset, waist + 12, 176, waist + 33);
        ctx.lineTo(171, waist + 49);
        ctx.lineTo(115, waist + 66);
        ctx.quadraticCurveTo(144 - inset, waist + 28, 150 - inset, waist);
        ctx.clip();
        ctx.drawImage(silk, 94, 106, 72, 132, 114, waist, 72, 67);
        ctx.restore();
        ctx.save();
        // Anchor the meeting edges at the waist and between both shoes.
        ctx.fillStyle = '#79978b';
        ctx.fillRect(146, waist + sh * 0.2, 8, sh * 0.55);
        ctx.drawImage(silk, 0, 0, 131, silk.height, 58.5, waist, 92.2, sh);
        ctx.drawImage(silk, 130, 0, 152, silk.height, 150, waist, 91.5, sh);
        ctx.restore();
      } else {
        // The outer skirts are cropped a little off their waistband centres.
        const shift = l.skirt === 37 ? 1.9 : 0.9;
        item('skirt', 150 + shift, waist + sh / 2, 310, sh);
      }
      // Redraw the cuffs and hands above voluminous gowns, without hiding the centre of the new skirt.
      clipBody();
      ctx.beginPath();
      for (let m of [-1, 1]) {
        const side = (x, y) => ctx.lineTo(150 + m * x, y);
        ctx.moveTo(150 + m * (belt * 0.57), waist - 8);
        side(45, waist - 4);
        side(121, waist - 4);
        side(132, hy + 17);
        side(150 - hx - 6, hy + 16);
        side(150 - hx - 20, hy - 8);
        side(45, waist + 20);
        ctx.closePath();
      }
      ctx.clip();
      drawPortrait(ctx, body, left, bodyMask(l));
      ctx.restore();
      if (l.gems !== 4) {
        // The knot sits 7% to the right of the ribbon texture's centre.
        const bowWidth = Math.max(49, belt + 7);
        piece(
          'bow',
          150 - bowWidth * 0.07,
          waist + 11,
          bowWidth,
          30,
          0,
          {
            34: 'hue-rotate(58deg) saturate(1.65)',
            35: 'hue-rotate(23deg) saturate(2.4) brightness(.93)',
            36: 'hue-rotate(12deg) saturate(2.8) brightness(.48) contrast(1.22)',
            37: 'hue-rotate(-50deg) saturate(1.75) brightness(.9)',
            38: 'hue-rotate(148deg) saturate(1.24)',
            39: 'hue-rotate(-103deg) saturate(2.4) brightness(.87)',
            40: 'saturate(1.43)',
            41: 'hue-rotate(-90deg) saturate(.7)',
            99: 'hue-rotate(155deg) saturate(1.1)',
          }[l.skirt],
        );
      }
    } else drawPortrait(ctx, body, left, bodyMask(l));
    if (l.dye && !tailoring(l) && !male(l)) dyeClothes(ctx, l, s, neck, waist);
    if (key) {
      const surface = lining?.surface || canvasOf(canvas.width, canvas.height);
      if (surface.width !== canvas.width || surface.height !== canvas.height) {
        surface.width = canvas.width;
        surface.height = canvas.height;
      }
      copySurface(surface.getContext('2d', { willReadFrequently: true }), canvas);
      linings.set(canvas.id, { key, surface });
    } else if (lining) {
      lining.surface.width = 0;
      linings.delete(canvas.id);
    }
  }
  if (male(l)) {
    // These are complete portraits, not paper dolls. Paint every additional
    // ornament behind the whole silhouette to preserve headwear, arms and collars.
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    if (l.head) item('head', cx, Math.max(58, eyes + 23), 140, 140);
    if (l.gems) {
      for (const dir of [-1, 1]) item('gems', 150 + dir * 126, waist - 13, 74, 138, 0, dir < 0);
    }
    if (l.cape) {
      const y = neck + 6, length = (l.cape % 2 ? 393 : 427) - y;
      // Keep the shoulder pivot fixed. A flying companion needs room below
      // the cape's outer scallop, especially beside the two extra-long coats.
      const scale = petFit[l.pet - 20] ? (longTrains.has(l.suit) ? .76 : .87) : 1;
      const h = length * scale;
      item('cape', 150, y + h / 2, 335 * scale, h);
    }
    ctx.restore();
  }
  if (l.wings) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    const [x, y, w, h] = wingBox(l);
    item('wings', x, y, w, h);
    ctx.restore();
  }
  if (l.person === 0 && l.face) {
    const [dx, dy] = faceOffset[l.hair];
    piece('exp' + (l.face - 1), 150 + dx, 39 + dy, 76, 76);
  }
  if (!male(l) && l.cape) {
    wearCape(ctx, ims[items.cape.asset], items.cape.filter, neck, belt, l.cape % 2);
  }
  if (!male(l) && l.gems) {
    switch (l.gems) {
      case 1:
      case 7:
        item('gems', 150, neck + 20, 37, 25);
        if (l.gems === 1) break;
      case 2:
        for (const m of [-1, 1])
          piece('ear', 150 + m * ears * 0.52, eyes + 15, 9.6, 22, 0, items.gems.filter, m === 1);
        break;
      case 3:
        // The top arc belongs behind the waist. Leave the front row and pendant
        // on the fabric, scaled to this portrait rather than a fixed-width oval.
        ctx.save();
        ctx.beginPath();
        ctx.rect(104, waist - 4, 92, 22);
        ctx.clip();
        item('gems', 150, waist, belt + 13, 27);
        ctx.restore();
        break;
      case 4:
        item('gems', 150 - (belt + 12) * 0.07, waist + 21, belt + 12, 55);
        break;
      case 5:
      case 8:
        holdStaff(ctx, l.person, item);
        break;
      case 6:
        item('gems', 173, neck + 20, 25, 32, 0.15);
        break;
    }
  }
  if (!male(l) && l.head) {
    const id = l.head;
    if ([1, 4, 6].includes(id)) item('head', 149, 13 + cy, 49, 29);
    else if (id === 3 || id === 8) item('head', 171, cy + 19, 31, 31, 0.58);
    else {
      item('head', 128, cy + 23, 26, 34, -0.26);
      if (id === 5) item('head', 173, cy + 23, 25, 33, 0.26, true);
    }
  }
  if (l.pet) {
    const [x, y, w, h, shadow, floor] = companionBox(l);
    ctx.save();
    if (shadow == null) {
      ctx.fillStyle = '#33214938';
      ctx.beginPath();
      ctx.ellipse(x, 434, 42, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.translate(x + shadow, floor);
      ctx.scale(w * .4, 7);
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, y < 350 ? '#40204422' : '#40204455');
      gradient.addColorStop(1, '#40204400');
      ctx.fillStyle = gradient;
      ctx.fillRect(-1, -1, 2, 2);
    }
    ctx.restore();
    if (!livePet) {
      ctx.save();
      if (shadow != null) {
        ctx.shadowColor = '#442354a8';
        ctx.shadowBlur = 2.8 * s;
        ctx.shadowOffsetY = 1.3 * s;
      }
      item('pet', x, y, w, h);
      ctx.restore();
    }
  }
  return true;
}
