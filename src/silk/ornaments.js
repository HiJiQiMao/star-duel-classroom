// All Starpost outfits include their own collars, hair and waist. A back piece
// must never replace those pixels, including during a classroom preview.
const postParts = {
  cape: ['蔷薇绒幕', '银河夜行', '林间翠羽', '绯金余晖', '月下紫罗', '远海轻帆'],
  head: [
    '银月轨道',
    '玫瑰星冕',
    '桃色晨星',
    '深海星盘',
    '焰光日轮',
    '金曜星环',
    '紫夜圆舞',
    '薄荷星轨',
  ],
  gems: ['星河双曜', '霜月星砂', '紫藤流光', '玫瑰之泪', null, '翠羽微光', '蓝晶星雨'],
};
function postDecoration(key) {
  const [, part, code] = key.split('-'),
    id = Number(code);
  const palette = {
    rose: ['#561737', '#af365b', '#ed91a2', '#ffe6ac'],
    navy: ['#101d4d', '#384989', '#9faade', '#fff0c1'],
    green: ['#073939', '#167262', '#8edbb0', '#ffe4a2'],
    red: ['#50141a', '#992519', '#f67a41', '#ffdb82'],
    violet: ['#321242', '#714492', '#cda7de', '#ffe5be'],
    sea: ['#153658', '#28669a', '#78d9eb', '#ecfaff'],
    ice: ['#314772', '#81a1cc', '#e6f8ff', '#fff9db'],
    honey: ['#783d19', '#cb802d', '#f5c275', '#fff2b5'],
  };
  const colors = {
    cape: ['rose', 'navy', 'green', 'red', 'violet', 'sea'],
    head: ['ice', 'rose', 'rose', 'sea', 'red', 'honey', 'violet', 'green'],
    gems: ['navy', 'ice', 'violet', 'rose', null, 'green', 'sea'],
  };
  const [dark, mid, light, gold] = palette[colors[part][id - 1]];
  const svg = (
    w,
    h,
    body,
  ) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${h * 3}" viewBox="0 0 ${w} ${h}"><defs>
    <linearGradient id="metal" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fffbea"/><stop offset=".3" stop-color="${gold}"/><stop offset=".54" stop-color="#ba8445"/><stop offset=".8" stop-color="${gold}"/><stop offset="1" stop-color="#fff9d7"/></linearGradient>
    <linearGradient id="silk" x1="0" y1=".4" x2="1" y2=".6"><stop stop-color="${dark}"/><stop offset=".24" stop-color="${mid}"/><stop offset=".48" stop-color="${dark}"/><stop offset=".65" stop-color="${mid}"/><stop offset=".74" stop-color="${light}"/><stop offset=".91" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#fffde0"/><stop offset=".36" stop-color="${light}" stop-opacity=".88"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
    </defs>${body}</svg>`;
  const star = (x, y, r) =>
    `<g transform="translate(${x} ${y}) scale(${r / 10})"><circle r="19" fill="url(#glow)" opacity=".65"/><path d="M0 -11Q1 -1 8 0Q1 1 0 11Q-1 1 -8 0Q-1 -1 0 -11" fill="#fffbe0" stroke="${gold}" stroke-width=".7"/></g>`;
  const both = (body) => `<g>${body}</g><g transform="scale(-1 1)">${body}</g>`;
  const crystal = (x, y, r) =>
    `<g transform="translate(${x} ${y}) scale(${r / 10})"><path d="M0 -16L10 0L0 16L-10 0Z" fill="${dark}" stroke="url(#metal)" stroke-width="2.3"/><path d="M0 -13L-7 0L0 11L7 0Z" fill="${light}"/><path d="M0 -13L7 0L0 4Z" fill="${mid}"/><path d="M-7 0L0 11L0 4Z" fill="${mid}"/><path d="M-7 0L0 4L0 -13Z" fill="white" opacity=".56"/></g>`;
  if (part === 'cape') {
    const scallop =
      id % 2
        ? 'C144 304 144 329 118 333Q95 353 78 335Q32 367 0 339'
        : 'C147 312 145 340 117 351Q90 335 73 350Q36 365 0 345';
    const edge = 'M0 5Q41 2 54 24C79 69 61 139 108 208C139 256 174 272 165 307';
    const stitch =
      'M48 23C73 74 54 142 101 212C131 258 163 277 156 306Q129 319 114 328Q89 341 77 328Q48 349 0 340';
    const motif = idxList(id % 2 ? 4 : 6)
      .map((j) => star(92 + j * 10, 229 + j * 14, 2 + (j % 3)))
      .join('');
    return svg(
      340,
      364,
      `<g transform="translate(170 0)">${both(`
      <path d="${edge}${scallop}Z" fill="url(#silk)" stroke="url(#metal)" stroke-width="1.5"/>
      <path d="M54 51C87 182 76 228 155 300Q127 294 122 272C148 342 81 256 54 51" fill="${dark}" opacity=".5"/>
      <path d="M56 43C65 158 131 236 161 300C123 256 55 198 56 43" fill="${light}" opacity=".27"/>
      <path d="M39 31C43 139 58 267 96 331Q81 298 77 270Q57 153 39 31Z" fill="${gold}" opacity=".24"/>
      <path d="M54 32Q48 196 105 315Q73 233 54 32" fill="${dark}" opacity=".37"/>
      <path d="M90 266Q102 272 100 287Q90 281 90 266M88 277Q90 290 102 292Q100 282 88 277M128 281Q128 293 135 296Q138 292 128 281M131 275Q133 265 123 261Q122 270 131 275" fill="url(#metal)"/>
      <path d="M36 20C45 136 32 197 119 332Q90 350 75 335Q48 254 36 20Z" fill="${dark}" opacity=".64"/>
      <path d="M50 32C55 113 45 221 123 321Q84 255 69 177Q58 113 50 32" fill="${light}" opacity=".38"/>
      <path d="M20 2Q32 234 73 335L37 345Q4 214 20 2" fill="${light}" opacity=".18"/>
      <path d="${stitch}" fill="none" stroke="${gold}" stroke-width="1.2"/>
      <path d="${stitch}" transform="translate(-3 -2)" fill="none" stroke="${gold}" stroke-dasharray=".7 2.8" stroke-width="1.4"/>
      <path d="M85 274Q97 308 135 304Q124 302 119 281Q114 301 102 292Q110 309 128 313Q94 318 85 274" fill="url(#metal)" opacity=".88"/>
      ${crystal(119, 303, 4.6)}${motif}
    `)}</g>`,
    );
  }
  if (part === 'head') {
    const n = [12, 10, 8, 14, 16, 12, 8, 10][id - 1];
    const rays = idxList(n)
      .map(
        (j) => `<g transform="rotate(${(360 * j) / n})">
      <path d="M-6 -42L0 -${j % 2 ? 50 : 55}L6 -42L0 -38Z" fill="${mid}" fill-opacity=".68" stroke="url(#metal)" stroke-width="1"/>
      ${j % 2 ? '<circle cy="-46" r="2.3" fill="' + gold + '"/>' : star(0, -49, 4.2)}</g>`,
      )
      .join('');
    return svg(
      124,
      124,
      `<g transform="translate(62,62)"><circle r="59" fill="url(#glow)" opacity=".48"/>
      <circle r="42" fill="none" stroke="${dark}" stroke-width="3.4" opacity=".68"/>
      <g fill="none" stroke="url(#metal)"><circle r="42" stroke-width="2.2"/><circle r="36.5" stroke-width="1.2"/><circle r="49" stroke-dasharray="1 3" stroke-width="1.4"/></g>
      ${rays}${both(crystal(42, 0, 4))}</g>`,
    );
  }
  const n = id % 2 ? 6 : 8;
  const points = idxList(n)
    .map(
      (i) =>
        `<g transform="rotate(${(360 * i) / n})">${i % 2 ? crystal(0, -22, 3) : star(0, -22, 5)}</g>`,
    )
    .join('');
  return svg(
    88,
    164,
    `<g transform="translate(44,82)">
     <circle r="43" fill="url(#glow)" opacity=".63"/>
     <circle r="22" stroke="${dark}" fill="${mid}" fill-opacity=".21" stroke-opacity=".5" stroke-width="3"/>
     <circle r="22" stroke="url(#metal)" fill="none" stroke-width="1.6"/>
     <ellipse rx="30" ry="10" stroke="url(#metal)" stroke-width="1.3" fill="none" transform="rotate(-38)"/>
     <ellipse rx="30" ry="10" stroke="${gold}" stroke-dasharray="2 3" fill="none" transform="rotate(38)"/>
     ${points}${crystal(0, 0, 10)}${star(5, -6, 6)}${star(-18, 30, 5)}${star(13, -36, 6)}
     ${star(-2, -55, 4)}${star(-29, -15, 4)}${star(7, 47, 4)}${star(-9, 62, 3)}
  </g>`,
  );
}
