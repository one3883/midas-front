// 팩에 없는 마을 그림을 점으로 새로 찍는다: 저택 앞 마법진과 점술사 천막.
// '@magicCircle' 같은 이름의 시트가 되어 render/manaDeco.ts와 manaTown.ts가 쓴다. pack-mana.mjs가 부른다.
import pngjs from 'pngjs';
const { PNG } = pngjs;
const T = 16;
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
  for (const [name, png] of [['magicCircle', magicCircle(read('Alchemy Gear 2.0/alchemy symbols 16x16'))], ['tellerTent', tellerTent(read("Traveler's Camp 2.0/travelers camp tent 64x64"))]]) sheets.set(`@${name}`, png);
}
