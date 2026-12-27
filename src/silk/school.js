const schoolTabs = ['shirt', 'bottom', 'stock', 'shoes'];
const tailoring = (l) => l.person === 0 && l.school === 1;
function schoolCatalog(k) {
  const g = {
    shirt: [
      ['月白衬衣', 'torso0', '优雅 清新'],
      ['海风水手服', 'shirt', '清新 甜美'],
      ['白雪花边衫', 'blouse', '优雅 浪漫'],
      ['奶茶毛衣', 'sweater', '浪漫 甜美'],
      ['深蓝领结', 'shirt', '星辉 优雅', -22],
      ['杏仁樱桃', 'sweater', '甜美 浪漫', -39],
    ],
    bottom: [
      ['樱花百褶', 'pleat', '浪漫 甜美'],
      ['蓝铃风琴', 'pleat1', '优雅 星辉'],
      ['青苹果派', 'pleat2', '清新 甜美'],
      ['莓果千层', 'pleat3', '华丽 浪漫'],
      ['暮紫琴声', 'pleat4', '星辉 优雅'],
      ['杏色书页', 'pleat5', '清新 优雅'],
      ['金扣阔腿裤', 'trouser', '华丽 优雅'],
    ],
    stock: [
      ['蕾丝长袜', 'lace', '优雅 浪漫'],
      ['银星长袜', 'stellar', '星辉 清新'],
      ['黑缎长袜', 'ebony', '华丽 优雅'],
      ['春日蝴蝶结', 'bowSocks', '甜美 浪漫'],
      ['薰衣草星屑', 'stellar', '星辉 浪漫', 48],
      ['青雾星屑', 'stellar', '清新 星辉', -63],
    ],
    shoes: [
      ['白茶蝴蝶', 'pumps', '优雅 浪漫'],
      ['青提玛丽珍', 'flats', '甜美 清新'],
      ['月夜长靴', 'boots', '星辉 华丽'],
      ['绯樱缎带', 'heels', '华丽 浪漫'],
      ['暮色长靴', 'boots', '优雅 星辉', 57],
      ['蜜桃玛丽珍', 'flats', '浪漫 甜美', -146],
    ],
  };
  return g[k].map(([name, asset, tags, hue = 0], id) => ({
    id,
    name,
    asset,
    tags: tags.split(' '),
    filter: tintStyle(hue, hue ? 1.35 : 1),
  }));
}
function scholar(l) {
  return {
    ...l,
    school: 1,
    suit: 0,
    skirt: 0,
    shirt: l.shirt || 0,
    bottom: l.bottom || 0,
    stock: l.stock || 0,
    shoes: l.shoes || 0,
    dye: 0,
  };
}
function schoolParts(l) {
  const kit = Object.fromEntries(schoolTabs.map((k) => [k, selected(k, l)]));
  const idx = Math.max(0, l.hair - 1);
  const assets = [kit.bottom.asset, 'torso' + idx];
  if (l.shirt) assets.push(kit.shirt.asset, 'hair' + idx);
  if (kit.shirt.asset === 'shirt') assets.push('blouse');
  if (l.bottom !== 6) {
    assets.push(kit.stock.asset);
    if (l.stock === 3) assets.push('lace');
  }
  assets.push(
    ['pumps', 'flats'].includes(kit.shoes.asset) ? kit.shoes.asset + 'wear' : kit.shoes.asset,
  );
  const bottomY = kit.shirt.asset === 'shirt' ? 137 : kit.shirt.asset === 'blouse' ? 132 : 127;
  // The long jumper lies over the waistband. Fasten jewellery at its ribbed hem.
  const waist = kit.shirt.asset === 'sweater' ? 159 : bottomY + 4;
  return { kit, assets, bottomY, waist };
}
// The torso cutouts include the white dress, its two long sleeves and narrow
// strips of skirt next to the wrists. Split at the actual seams in the art.
// Keep the loose curls behind the new sleeves. Each hairstyle includes
// different parts of the original shoulders, even at the same head size.
const schoolHair = [
  [79.3, .3, 141.5, 164.4, 'M0 0H300V180H0Z M131 129Q119 124 112 121L115 114Q108 110 106 104Q106 101 110 92L114 79Q116 73 121 73.5L126 74Q129 74 132 78L138 76H158L161 71Q168 77 179 73.7Q185 72.5 189 79L194 93Q198 101 198 104Q197 110 188 114L191 121L169 131L156 150H144Z'],
  [78.8, 0, 143, 160.5, 'M0 0H300V180H0Z M113 134Q119 127 117 116L115 109Q120 101 109 89Q110 77 118 74.6L125 74Q129 72 133 76H167Q170 72 175 74L181 74.7Q189 76 191 90Q180 101 184 112Q181 122 187 131L181 147H123Z'],
  [81.5, -.6, 136.5, 157, 'M0 0H300V180H0Z M125 130Q113 128 110 124L113 116L105 109Q117 100 109 92Q112 75 121 76.4L126 76.6Q130 81 134 79H170Q175 81 179 77.3Q187 76 191 92Q184 105 196 110L188 117L191 124L174 130L166 144H137Z'],
  [103.5, -.3, 94.3, 135.1, 'M0 0H300V74H170L166 90H134L130 74H0Z'],
];
// Compile only the seven fixed cuts on demand, when the school wardrobe opens.
const schoolCuts = new Map();
function schoolCut(d) {
  if (!schoolCuts.has(d)) schoolCuts.set(d, new Path2D(d));
  return schoolCuts.get(d);
}
const schoolCuffs = 'M50 181L92 176Q96 175 101 181L87 235H50Z M247 181L205 176Q200 175 195 181L212 235H247Z';
const schoolBlouse = 'M0 0H300V235H220L191 183Q181 182 181 173L172 138H126L117 174Q116 182 105 183L80 235H0Z';
const schoolSleeves = 'M79 186V151L103 116L118 119L123 186Z M221 186V151L197 116L182 119L177 186Z';
function schoolBody(ctx, torso, hair, idx) {
  ctx.save();
  if (hair) {
    const [x, y, w, h, clip] = schoolHair[idx];
    ctx.save();
    ctx.clip(schoolCut(clip), 'evenodd');
    ctx.drawImage(hair, x, y, w, h);
    ctx.restore();
  }
  ctx.translate(1.5, 0);
  ctx.clip(schoolCut(hair ? schoolCuffs : schoolBlouse));
  ctx.drawImage(torso, 0, 0, 300, 235);
  ctx.restore();
}
// Use the matching embroidered blouse as an undersleeve. Its two upper
// edges tuck inside the sailor cuffs and the lace ends over the wrists.
function sailorSleeves(ctx, blouse) {
  ctx.save();
  ctx.clip(schoolCut(schoolSleeves));
  drawAt(ctx, blouse, 150, 121, 138, 126);
  ctx.restore();
}
// The shoe overlays have transparent insteps. Line both openings even when
// trousers replace stockings, and keep the backing tucked inside each shoe.
function lineInstep(ctx, shoe) {
  const distance = shoe === 'pumps' ? 14.6 : 14.2;
  ctx.save();
  ctx.fillStyle = '#edd6d6';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(150 + dir * distance, 409, 10.2, 27, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function modelSchool(l, ims, ctx, { kit, bottomY }) {
  const layer = (k, x, y, w, h, filter = 'none') =>
    drawAt(ctx, ims[k], x, y + h / 2, w, h, 0, filter);
  const { shirt, bottom, stock, shoes } = kit;
  const k = shoes.asset,
    shoeKey = ['pumps', 'flats'].includes(k) ? k + 'wear' : k;
  if (k !== shoeKey) lineInstep(ctx, k);
  if (l.bottom !== 6) {
    ctx.save();
    // The heels are angled outwards. Straight stockings would otherwise show
    // behind the open arches. For boots stop at the solid tops of the shafts.
    if (k === 'heels' || k === 'boots') {
      ctx.beginPath();
      ctx.rect(0, 0, 300, k === 'boots' ? 376 : 404);
      ctx.clip();
    }
    const sock = l.stock === 3 ? 'lace' : stock.asset;
    layer(sock, sock === 'lace' ? 150.7 : 150, 221, l.stock === 2 ? 89 : 82, 221, stock.filter);
    if (l.stock === 3) layer(stock.asset, 150, 303, 77, 139);
    ctx.restore();
  }
  const [top, w, h] = {
    pumps: [394, 65, 55],
    flats: [392, 62, 57],
    heels: [386, 72, 63],
    boots: [367, 65, 82],
  }[k];
  layer(shoeKey, 150, top, w, h, shoes.filter);
  const idx = Math.max(0, l.hair - 1);
  schoolBody(ctx, ims['torso' + idx], l.shirt && ims['hair' + idx], idx);
  if (shirt.asset === 'shirt') {
    sailorSleeves(ctx, ims.blouse);
    layer('shirt', 149.6, 66, 111, 79, shirt.filter);
  }
  if (shirt.asset === 'blouse') layer('blouse', 150, 62, 138, 122);
  if (l.bottom === 6) layer('trouser', 150, bottomY, 101, 410 - bottomY);
  // The six pleated skirts share a waistband centred at x=177 of 347.
  else layer(bottom.asset, 148.6, bottomY, 145, 144, bottom.filter);
  if (shirt.asset === 'sweater') layer('sweater', 150, 63, 127, 121, shirt.filter);
}
