const male = (v) => (typeof v === 'number' ? v : v?.person) >= 30;
const boySuits = (i) => [2000 + (i - 30) * 2, 2001 + (i - 30) * 2];
const maleTabs = () => ['suit', 'cape', 'head', 'gems', 'wings', 'pet'];
const starTags = ['华丽 浪漫', '星辉 优雅', '清新 甜美', '华丽 星辉', '清新 优雅', '优雅 华丽'];
// x of the face, y of eyes, y of sash, in 300 x 450 display units. Pairs are
// intentional: a character can stand differently in their second outfit.
const postAnchors = [
  [146, 29, 144],
  [147, 29, 145],
  [150, 29, 150],
  [150, 29, 149],
  [149, 30, 165],
  [150, 30, 164],
  [151, 38, 162],
  [150, 39, 161],
  [148, 29, 154],
  [148, 29, 153],
  [150, 36, 155],
  [150, 34, 155],
  [149, 30, 147],
  [150, 30, 152],
  [149, 30, 153],
  [150, 30, 149],
  [149, 30, 152],
  [149, 30, 156],
  [149, 32, 149],
  [149, 32, 152],
  [150, 33, 163],
  [151, 32, 163],
  [145, 31, 143],
  [145, 31, 148],
  [148, 28, 152],
  [148, 28, 153],
  [147, 30, 148],
  [147, 30, 148],
  [150, 32, 160],
  [150, 32, 160],
  [148, 29, 164],
  [148, 29, 165],
  [150, 34, 154],
  [147, 33, 155],
  [151, 42, 149],
  [151, 42, 147],
  [150, 31, 156],
  [149, 31, 159],
  [149, 31, 146],
  [149, 31, 151],
  [150, 27, 158],
  [150, 27, 159],
  [144, 34, 154],
  [145, 34, 149],
  [149, 28, 151],
  [150, 28, 152],
  [147, 29, 150],
  [148, 29, 151],
  [151, 37, 146],
  [151, 37, 146],
  [145, 31, 160],
  [145, 31, 160],
  [148, 32, 154],
  [148, 32, 152],
  [149, 33, 149],
  [149, 33, 147],
  [150, 30, 158],
  [150, 30, 159],
  [149, 33, 174],
  [149, 33, 167],
];
function fitFor(l) {
  if (!male(l)) return FIT[l.person];
  const [cx, eyes, waist] = postAnchors[l.suit - 2000];
  return [eyes, eyes + 26, waist, 61, 88, 222, 32, 0, cx];
}
function maleCatalog(k, l) {
  if (k !== 'suit') return maleTabs().includes(k) ? null : [];
  const p = PEOPLE[l.person];
  return boySuits(l.person).map((id, j) => ({
    id,
    name: p.outfits[j],
    asset: 'p' + id,
    tags: (j
      ? ['清新 甜美', '优雅 浪漫', '星辉 华丽', '清新 优雅', '华丽 浪漫', '甜美 星辉'][(l.person-30) % 6]
      : starTags[(l.person-30) % 6]
    ).split(' '),
    filter: 'none',
  }));
}

const names = {
  0: '素绢初梦',
  34: '朝阳织金',
  35: '朱砂流霞',
  36: '幽夜蔷薇',
  37: '紫藤学园',
  38: '薄荷晴风',
  39: '星河晚宴',
  40: '玫瑰之约',
  41: '初雪来信',
  47: '绯红花火',
  48: '狐影夜歌',
  49: '金秋颂歌',
  50: '雏菊花园',
  52: '薰衣草茶',
  53: '银月舞会',
};
const looks = [
  [40, 39, 34, 38, 41, 36, 35, 37, 0],
  [1, 53, 52],
  [2, 50, 49],
  [3, 47, 48],
];
const dresses = (i) => (male(i) ? boySuits(i) : looks[i] || [i]);
const TABS = {
  suit: ['套装', 'dress'],
  skirt: ['裙装', 'skirt'],
  footwear: ['配鞋', 'heart'],
  cape: ['披肩', 'coat'],
  head: ['头饰', 'crown'],
  gems: ['珠宝', 'neck'],
  wings: ['翅膀', 'wing'],
  pet: ['伙伴', 'pet'],
  dye: ['染色', 'dye'],
  hair: ['发型', 'hair'],
  face: ['表情', 'person'],
  shirt: ['上衣', 'coat'],
  bottom: ['下装', 'skirt'],
  stock: ['袜子', 'spark'],
  shoes: ['鞋履', 'heart'],
};
// Indices are saved wardrobe IDs. Keep the original ten swatches in order.
const dyePalette = [
  ['原本色彩', '', ''],
  ['绯樱', '#f49cb5', '浪漫 甜美'],
  ['海盐', '#81baf2', '星辉 优雅'],
  ['青瓷', '#7bdabc', '清新 甜美'],
  ['紫藤', '#d1a0ec', '优雅 浪漫'],
  ['蜂蜜', '#fdc978', '华丽 星辉'],
  ['石榴', '#a4355b', '浪漫 华丽'],
  ['夜幕', '#585078', '优雅 星辉'],
  ['冰雾', '#a4bddd', '清新 优雅'],
  ['湖光', '#78bccb', '星辉 清新'],
  ['朱砂', '#c84038', '华丽 浪漫'],
  ['晚霞', '#ef7659', '甜美 浪漫'],
  ['杏仁', '#ffdfb5', '甜美 清新'],
  ['可可', '#855442', '优雅 甜美'],
  ['银杏', '#e5b435', '华丽 星辉'],
  ['青柠', '#c0d548', '清新 甜美'],
  ['松针', '#306b4d', '清新 优雅'],
  ['孔雀石', '#1e9187', '华丽 清新'],
  ['靛蓝', '#28427a', '星辉 优雅'],
  ['蓝铃', '#5b79df', '星辉 清新'],
  ['鸢尾', '#7c46be', '优雅 浪漫'],
  ['桑葚', '#732951', '浪漫 华丽'],
  ['蔷薇', '#da538a', '浪漫 甜美'],
  ['月白', '#d6e9ed', '优雅 星辉'],
];
const SWATCH = dyePalette.map(([, hex]) => hex);
const dressTags = {
  0: '清新 优雅',
  34: '华丽 星辉',
  35: '浪漫 华丽',
  36: '优雅 华丽',
  37: '优雅 星辉',
  38: '甜美 清新',
  39: '星辉 优雅',
  40: '浪漫 甜美',
  41: '优雅 清新',
  47: '浪漫 华丽',
  48: '华丽 优雅',
  49: '优雅 华丽',
  50: '甜美 清新',
  52: '星辉 甜美',
  53: '星辉 优雅',
};
const defaults = (i = 0) => ({
  person: i,
  suit: i === 0 ? 0 : dresses(i)[0],
  skirt: 0,
  cape: 0,
  head: 0,
  gems: 0,
  wings: 0,
  pet: 0,
  dye: 0,
  hair: 0,
  face: 0,
  school: 0,
  shirt: 0,
  bottom: 0,
  stock: 0,
  shoes: 0,
  footwear: 0,
});
const tintStyle = (h = 0, s = 1) => (h || s !== 1 ? `hue-rotate(${h}deg) saturate(${s})` : 'none');
const none = (name = '取下') => ({ id: 0, name, asset: '', tags: [], filter: 'none' });
// Only suits vary per character. All other catalogues are shared within a collection.
const catalogCache = new Map();
function catalog(k, l) {
  const key = k === 'suit' ? k + ':' + l.person : (male(l) ? 'post:' : 'base:') + k;
  if (!catalogCache.has(key)) {
    const items = buildCatalog(k, l);
    for (const item of items) {
      Object.freeze(item.tags);
      Object.freeze(item);
    }
    catalogCache.set(key, Object.freeze(items));
  }
  return catalogCache.get(key);
}
function buildCatalog(k, l) {
  if (male(l)) {
    const list = maleCatalog(k, l);
    if (list) return list;
  }
  if (schoolTabs.includes(k)) return schoolCatalog(k);
  const list = [],
    add = (id, name, asset, tags, h = 0, s = 1) =>
      list.push({ id, name, asset, tags: tags.split(' '), filter: tintStyle(h, s) });
  switch (k) {
    case 'footwear':
      return schoolCatalog('shoes');
    case 'suit':
      for (const n of dresses(l.person))
        add(
          n,
          names[n] || PEOPLE[l.person].signature_outfit,
          'p' + n,
          dressTags[n] ||
            ['浪漫 甜美', '星辉 优雅', '清新 甜美', '浪漫 华丽', '华丽 星辉', '清新 优雅'][
              l.person % 6
            ],
        );
      break;
    case 'skirt':
      list.push(none('原装裙摆'));
      for (const n of [39, 40, 38, 34, 36, 41, 35, 37]) add(n, names[n], 'sk' + n, dressTags[n]);
      add(99, '薄荷长裙', 'mintskirt', '清新 优雅');
      break;
    case 'cape':
      list.push(none());
      for (let i = 0; i < 6; i++)
        add(
          i + 1,
          ['花苞短斗篷', '夜空轻纱', '薄荷花结', '晨曦披风', '藤萝晚风', '碧海星沙'][i],
          i % 2 ? 'bluecape' : 'cape',
          ['甜美 浪漫', '星辉 优雅', '清新 甜美', '华丽 浪漫', '优雅 浪漫', '星辉 清新'][i],
          [0, 0, 155, 177, -62, -46][i],
          i > 1 ? 1.12 : 1,
        );
      // Odd and even cape IDs select different drapes in the renderer.
      add(7, '琥珀花苞', 'cape', '甜美 华丽', 50, 1.55);
      add(8, '紫霞轻纱', 'bluecape', '浪漫 优雅', 61, 1.4);
      add(9, '雨后晴空', 'cape', '星辉 清新', -133, 1.5);
      add(10, '松林晚风', 'bluecape', '清新 优雅', -88, 1.35);
      add(11, '云朵棉糖', 'cape', '甜美 浪漫', 12, 0.5);
      add(12, '金秋长风', 'bluecape', '华丽 星辉', -174, 1.7);
      break;
    case 'head':
      list.push(none());
      [
        '水晶王冠',
        '玫瑰发簪',
        '蜜糖蝴蝶结',
        '海蓝冠冕',
        '芙蓉双花',
        '流金冠冕',
        '紫堇花语',
        '薄荷花结',
      ].forEach((n, j) =>
        add(
          j + 1,
          n,
          ['crown', 'rose', 'bow', 'crown', 'rose', 'crown', 'rose', 'bow'][j],
          [
            '优雅 星辉',
            '甜美 浪漫',
            '甜美 甜美',
            '清新 星辉',
            '华丽 浪漫',
            '华丽 星辉',
            '优雅 浪漫',
            '清新 甜美',
          ][j],
          [0, 0, 0, -72, 5, 106, -70, 164][j],
          j > 2 ? 1.65 : 1.15,
        ),
      );
      break;
    case 'gems':
      list.push(none());
      [
        '星钻项链',
        '银月耳坠',
        '珍珠腰链',
        '绸缎腰封',
        '星光权杖',
        '花语胸针',
        '蓝晶套链',
        '晨星礼杖',
      ].forEach((n, j) =>
        add(
          j + 1,
          n,
          ['neck', 'ear', 'band', 'bow', 'staff', 'rose', 'neck', 'staff'][j],
          [
            '星辉 优雅',
            '优雅 星辉',
            '浪漫 优雅',
            '甜美 浪漫',
            '华丽 星辉',
            '清新 甜美',
            '清新 星辉',
            '华丽 浪漫',
          ][j],
          j === 6 ? -75 : j === 7 ? 113 : 0,
          j > 5 ? 1.8 : 1.1,
        ),
      );
      break;
    case 'wings':
      list.push(none());
      ['琉璃蝶翼', '流萤蓝羽', '朝霞金翅', '蔷薇梦蝶', '翠羽精灵', '暮紫幻翼'].forEach((n, j) =>
        add(
          j + 1,
          n,
          'wing',
          ['星辉 优雅', '星辉 清新', '华丽 星辉', '甜美 浪漫', '清新 甜美', '浪漫 华丽'][j],
          [0, -67, 104, 43, -137, -25][j],
          j ? 1.76 : 1.16,
        ),
      );
      add(7, '琥珀萤光', 'wing', '甜美 华丽', 71, 2.55);
      add(8, '暮海蓝蝶', 'wing', '星辉 优雅', -105, 2.45);
      add(9, '霜白羽衣', 'wing', '清新 优雅', 0, 0.18);
      add(10, '春山碧影', 'wing', '清新 甜美', 151, 2.62);
      add(11, '绛雪蝶梦', 'wing', '浪漫 华丽', 13, 2.8);
      add(12, '丁香幻羽', 'wing', '优雅 浪漫', -43, 2.75);
      break;
    case 'pet':
      list.push(none('独自出镜'));
      add(1, '月团兔', 'bunny', '优雅 星辉');
      add(2, '桃心喵', 'kitten', '浪漫 甜美');
      add(3, '薄荷喵', 'kitten', '清新 甜美', 154);
      add(4, '日光兔', 'bunny', '华丽 浪漫', 130, 1.4);
      add(5, '星云喵', 'kitten', '华丽 星辉', -90);
      add(6, '苔绿兔', 'bunny', '清新 优雅', -110, 1.6);
      add(7, '蜜橙喵', 'kitten', '华丽 甜美', 53, 1.6);
      add(8, '紫糖兔', 'bunny', '浪漫 甜美', 61, 1.5);
      add(9, '海盐喵', 'kitten', '星辉 清新', -133, 1.5);
      add(10, '雪团兔', 'bunny', '星辉 优雅', 12, 0.23);
      add(11, '丁香喵', 'kitten', '优雅 浪漫', -52, 1.55);
      break;
    case 'dye':
      dyePalette.forEach(([name, , tags], id) => add(id, name, '', tags));
      break;
    case 'hair':
      list.push(none('原装发型'));
      ['云粉长卷', '银雪双尾', '星蓝波浪', '栗色短发'].forEach((n, i) =>
        add(i + 1, n, 'hair' + i, ['甜美 浪漫', '星辉 华丽', '优雅 星辉', '清新 甜美'][i]),
      );
      break;
    case 'face':
      list.push(none('原本神情'));
      ['温柔', '开怀', '眨眼', '惊喜', '委屈', '沉思'].forEach((n, i) =>
        add(i + 1, n, 'exp' + i, '甜美 优雅'),
      );
      break;
  }
  if (airCollection[k]) {
    airCollection[k].forEach(([name, , , tags], i) => add(20 + i, name, `air-${k}-${i}`, tags));
  }
  if (male(l) && postParts[k]) {
    return list
      .filter((t) => !t.id || postParts[k][t.id - 1])
      .map((t) =>
        !t.id
          ? t
          : {
              ...t,
              name: postParts[k][t.id - 1],
              asset: 'post-' + k + '-' + t.id,
              filter: 'none',
            },
      );
  }
  return list;
}
function selected(k, l) {
  const items = catalog(k, l);
  return items.find((x) => x.id === l[k]) || items[0];
}
