// 팩에 없는 마을 그림을 점으로 새로 찍는다: 놀이터의 그네·미끄럼틀·시소·모래 상자와 저택 앞 마법진.
// '@swing' 같은 이름의 시트가 되어 render/manaDeco.ts와 manaTown.ts가 쓴다. pack-mana.mjs가 부른다.
import pngjs from 'pngjs';
const { PNG } = pngjs;
const T = 16;
const O = '#2b1d24', D = '#5a3322', M = '#7d4a2a', L = '#a8702f', HI = '#c99a4b', R1 = '#6e2430', R2 = '#a83a3a', R3 = '#d0604f', ROPE = '#d8c08a', ROPE2 = '#9a7b4e', S1 = '#5b6478', S2 = '#8e9ab0', S3 = '#c4cfdc';
const hex = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
/** w×h칸 빈 그림과, 그 위에 네모를 찍는 붓 (ox, oy만큼 옮긴다) */
function sheet(w, h, ox = 0, oy = 0) {
  const png = new PNG({ width: w * T, height: h * T });
  png.data.fill(0);
  const g = (x, y, a, b, color, alpha = 1) => {
    const c = hex(color);
    for (let j = Math.round(y + oy); j < Math.round(y + oy) + b; j++) for (let i = Math.round(x + ox); i < Math.round(x + ox) + a; i++) {
      if (i < 0 || j < 0 || i >= png.width || j >= png.height) continue;
      const k = (j * png.width + i) * 4, was = png.data[k + 3] / 255;
      for (let n = 0; n < 3; n++) png.data[k + n] = Math.round(c[n] * alpha + png.data[k + n] * (1 - alpha));
      png.data[k + 3] = Math.round(255 * (alpha + was * (1 - alpha)));
    }
  };
  return { png, g };
}

function swing() {
  const { png, g } = sheet(5, 4, 3, 14);
  const leg = (x, d) => { for (let i = 0; i < 42; i++) { const q = x + Math.round((d * i) / 6); g(q - 1, 6 + i, 6, 1, O); g(q, 6 + i, 4, 1, M); g(q, 6 + i, 1, 1, L); g(q + 3, 6 + i, 1, 1, D); } g(x + Math.round((d * 41) / 6) - 1, 48, 6, 1, O); };
  leg(8, 1); leg(60, -1); leg(8, -1); leg(60, 1);
  g(3, 2, 66, 8, O); g(4, 3, 64, 6, M); g(4, 3, 64, 2, L); g(4, 3, 64, 1, HI); g(4, 8, 64, 1, D);
  const seat = (x, y) => { for (const q of [x, x + 15]) { g(q - 1, 9, 4, y - 9, O); g(q, 9, 2, y - 9, ROPE); for (let i = 10; i < y - 1; i += 3) g(q, i, 2, 1, ROPE2); } g(x - 3, y - 1, 23, 5, O); g(x - 2, y, 21, 3, R2); g(x - 2, y, 21, 1, R3); };
  seat(18, 38); seat(41, 36);
  return png;
}
function slide() {
  const { png, g } = sheet(4, 4, 2, 4);
  for (const q of [3, 14]) { g(q, 2, 4, 54, O); g(q + 1, 3, 2, 52, M); g(q + 1, 3, 1, 52, L); }
  for (let y = 22; y < 54; y += 7) { g(6, y, 9, 4, O); g(6, y + 1, 9, 2, HI); }
  g(1, 16, 20, 6, O); g(2, 17, 18, 4, M); g(2, 17, 18, 1, HI);
  g(2, 6, 17, 4, O); g(3, 7, 15, 2, R2); g(3, 7, 15, 1, R3);
  g(34, 34, 4, 20, O); g(35, 34, 2, 19, M);
  for (let i = 0; i < 38; i++) { const y = 15 + Math.round(i < 30 ? i * 0.95 : 28.5 + (i - 30) * 0.3); g(19 + i, y - 1, 1, 15, O); g(19 + i, y, 1, 2, R3); g(19 + i, y + 2, 1, 1, R2); g(19 + i, y + 3, 1, 7, S2); g(19 + i, y + 4, 1, 3, S3); g(19 + i, y + 9, 1, 1, S1); g(19 + i, y + 10, 1, 1, R3); g(19 + i, y + 11, 1, 2, R1); }
  g(57, 44, 1, 15, O);
  return png;
}
function seesaw() {
  const { png, g } = sheet(5, 3, 2, 4);
  for (let i = 0; i < 13; i++) { const w = 6 + i; g(33 - (w >> 1) - 1, 30 + i, w + 2, 1, O); g(33 - (w >> 1), 30 + i, w, 1, i < 2 ? L : M); }
  g(23, 42, 20, 1, O);
  for (let i = 0; i < 64; i++) { const y = 35 - Math.round(i * 0.22); g(1 + i, y - 1, 1, 8, O); g(1 + i, y, 1, 3, i % 16 === 0 ? D : HI); g(1 + i, y + 3, 1, 1, L); g(1 + i, y + 4, 1, 2, D); }
  for (const [q, y] of [[17, 22], [48, 15]]) { g(q - 1, y, 3, 10, O); g(q, y + 1, 1, 8, S2); g(q - 4, y - 1, 9, 3, O); g(q - 3, y, 7, 1, S3); }
  return png;
}
function sandbox() {
  const { png, g } = sheet(4, 3, 3, 1);
  g(0, 0, 58, 46, O); g(1, 1, 56, 44, M); g(1, 1, 56, 1, HI); g(5, 5, 48, 34, '#b8935a'); g(5, 8, 48, 31, '#dcc58f');
  for (let i = 0; i < 46; i++) g(((i * 37) % 46) + 6, ((i * 23) % 28) + 9, 2, 1, i % 3 ? '#c9ae74' : '#f0deac');
  g(0, 38, 58, 8, O); g(1, 39, 56, 6, M); g(1, 39, 56, 2, L); g(1, 39, 56, 1, HI);
  for (const q of [19, 38]) g(q, 39, 1, 6, O);
  const castle = (x, y, w, h) => { g(x - 1, y - 1, w + 2, h + 2, '#8a6a3c'); g(x, y, w, h, '#e8d39c'); g(x + w - 2, y, 2, h, '#c3a266'); for (let i = 0; i < w; i += 4) g(x + i, y - 3, 2, 3, '#e8d39c'); };
  castle(12, 14, 14, 12); castle(9, 18, 6, 10); castle(23, 18, 6, 10);
  g(17, 20, 4, 6, '#8a6a3c'); g(18, 3, 1, 9, O); g(19, 3, 6, 4, R2); g(19, 3, 6, 1, R3);
  g(33, 29, 8, 8, O); g(34, 30, 6, 6, S2); g(34, 30, 2, 6, S3); g(34, 30, 6, 1, S1); g(47, 27, 1, 8, L); g(46, 34, 3, 3, S1);
  return png;
}
/** 저택 앞 마법진 13×13칸: 돌 테두리 안에 겹친 별과 연금술 기호 (기호는 Alchemy Gear 팩) */
function magicCircle(symbols) {
  const { png, g } = sheet(13, 13), C = 6.5 * T, dot = (x, y, c, a = 1) => g(Math.floor(x), Math.floor(y), 1, 1, c, a);
  const disc = (r, c, a = 1) => { const R = r * T; for (let y = Math.floor(C - R); y <= C + R; y++) for (let x = Math.floor(C - R); x <= C + R; x++) if (Math.hypot(x + 0.5 - C, y + 0.5 - C) <= R) dot(x, y, c, a); };
  const seen = new Set();
  const ring = (r, c) => { seen.clear(); for (let i = 0; i < 2400; i++) { const a = (i / 2400) * Math.PI * 2, x = Math.floor(C + Math.cos(a) * r * T), y = Math.floor(C + Math.sin(a) * r * T); if (!seen.has(y * 999 + x)) { seen.add(y * 999 + x); dot(x, y, c, 0.95); } } };
  const at = (deg, r) => [C + Math.sin((deg * Math.PI) / 180) * r * T, C - Math.cos((deg * Math.PI) / 180) * r * T];
  const seg = (a, b, c, alpha) => { const n = Math.ceil(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))); for (let i = 0; i < n; i++) dot(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, c, alpha); };
  disc(6.1, '#3b3230'); disc(5.98, '#9a9486');
  for (let i = 0; i < 36; i++) seg(at(i * 10 + 5, 5.3), at(i * 10 + 5, 5.98), '#5d584f', 1);
  disc(5.42, '#5d584f'); disc(5.3, '#20223a'); disc(2.4, '#7fb4ff', 0.18); disc(1.3, '#d5e9ff', 0.3);
  const white = '#cfe8ff', blue = '#6fa8ff';
  for (const r of [5, 4.94, 3.55, 3.49, 1.35]) ring(r, r === 4.94 || r === 3.49 ? blue : white);
  for (const o of [0, 60]) for (let i = 0; i < 3; i++) seg(at(o + i * 120, 3.5), at(o + (i + 1) * 120, 3.5), o ? blue : white, 0.9);
  const symbol = (sx, sy, [x, y]) => { for (let b = 0; b < T; b++) for (let a = 0; a < T; a++) { const k = ((sy * T + b) * symbols.width + sx * T + a) * 4; if (symbols.data[k + 3] > 99) symbols.data.copy(png.data, ((Math.round(y) - 8 + b) * png.width + Math.round(x) - 8 + a) * 4, k, k + 4); } };
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [0, 1], [1, 1], [2, 1], [3, 1]].forEach(([a, b], i) => symbol(a, b, at(i * 30, 4.24)));
  [[5, 2], [6, 2], [4, 2], [2, 2], [3, 3], [7, 2]].forEach(([a, b], i) => symbol(a, b, at(30 + i * 60, 2.35)));
  return png;
}
/** 점술사 천막: 야영 천막을 보라로 물들인다 */
const tellerTent = (src) => {
  const out = new PNG({ width: 64, height: 64 });
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const i = (y * src.width + x) * 4, o = (y * 64 + x) * 4, [r, g, b, a] = src.data.subarray(i, i + 4), lum = (r + g + b) / 3;
    out.data.set([0.78, 0.5, 1.05].map((k) => Math.min(255, Math.round(lum * k))).concat(a), o);
  }
  return out;
};
/** 새로 찍은 그림들을 시트 목록에 더한다 */
export function townArt(sheets, read) {
  for (const [name, png] of [['swing', swing()], ['slide', slide()], ['seesaw', seesaw()], ['sandbox', sandbox()], ['magicCircle', magicCircle(read('Alchemy Gear 2.0/alchemy symbols 16x16'))], ['tellerTent', tellerTent(read("Traveler's Camp 2.0/travelers camp tent 64x64"))]]) sheets.set(`@${name}`, png);
}
