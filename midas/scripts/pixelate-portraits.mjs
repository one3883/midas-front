// 미드저니로 뽑은 '픽셀처럼 보이는' 초상화를 진짜 픽셀 그림으로 정리한다.
//   node scripts/pixelate-portraits.mjs [입력 폴더] [출력 폴더]
//   기본: art/portraits/src → art/portraits/out
//
// 미드저니 그림은 1024×1024에 픽셀 덩어리 크기가 들쭉날쭉하고, 경계에 번진 색이 수천 가지다.
// 1) 80×80 칸으로 나눠 칸마다 가장 많이 나온 색 하나로 칠한다 (평균을 내면 경계가 흐려진다)
// 2) 색을 32가지로 줄인다
// 3) 가장자리와 이어진 배경을 기준 그림(01)의 청록 배경 한 가지로 바꾼다
// 결과: out/NN.png(80×80, 게임용), out/preview.png(4배로 키운 모아 보기)
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

const root = join(import.meta.dirname, '..');
const inDir = process.argv[2] ?? join(root, 'art/portraits/src');
const outDir = process.argv[3] ?? join(root, 'art/portraits/out');

const SIZE = 80; // 기준 그림의 실제 해상도
const COLORS = 32;
const BG = [70, 107, 122]; // 기준 그림의 배경 청록
const BG_TOL = 24; // 배경 견본 색과 이만큼 가까우면 배경

/** 칸 하나에서 가장 많이 나온 색 (8단계로 묶어서 센다) */
function modeColor(img, x0, y0, x1, y1) {
  const count = new Map();
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * img.width + x) * 4;
      const key = ((img.data[i] >> 3) << 10) | ((img.data[i + 1] >> 3) << 5) | (img.data[i + 2] >> 3);
      const c = count.get(key);
      if (c) { c.n++; c.r += img.data[i]; c.g += img.data[i + 1]; c.b += img.data[i + 2]; }
      else count.set(key, { n: 1, r: img.data[i], g: img.data[i + 1], b: img.data[i + 2] });
    }
  }
  let best;
  for (const c of count.values()) if (!best || c.n > best.n) best = c;
  return [best.r / best.n, best.g / best.n, best.b / best.n];
}

const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** k-평균으로 색을 k가지로 줄인다 */
function quantize(px, k) {
  // 시작점: 서로 멀리 떨어진 색부터 고른다
  const centers = [px[0]];
  while (centers.length < k) {
    let far = px[0], farD = -1;
    for (const p of px) {
      let d = Infinity;
      for (const c of centers) d = Math.min(d, dist2(p, c));
      if (d > farD) { farD = d; far = p; }
    }
    if (farD <= 0) break;
    centers.push(far);
  }
  const label = new Array(px.length).fill(0);
  for (let it = 0; it < 12; it++) {
    for (let i = 0; i < px.length; i++) {
      let bi = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = dist2(px[i], centers[c]);
        if (d < bd) { bd = d; bi = c; }
      }
      label[i] = bi;
    }
    const sum = centers.map(() => [0, 0, 0, 0]);
    px.forEach((p, i) => { const s = sum[label[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
    sum.forEach((s, c) => { if (s[3]) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  return px.map((_, i) => centers[label[i]].map(Math.round));
}

/**
 * 배경 칸을 찾는다.
 * 견본은 위쪽 두 모서리(12×12)만 쓴다. 아랫변은 대개 옷이고, 윗변 가운데는 머리카락이 닿기도 한다.
 * 견본에서 자주 나온 색과 직접 비교한다. 이웃끼리 비교하며 번지면 비슷한 옷·머리까지 먹는다.
 */
function backgroundMask(px) {
  const samples = [];
  const C = 12;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) samples.push(px[y * SIZE + x], px[y * SIZE + SIZE - 1 - x]);
  const freq = new Map();
  for (const p of samples) {
    const key = ((p[0] >> 4) << 8) | ((p[1] >> 4) << 4) | (p[2] >> 4);
    const f = freq.get(key);
    if (f) { f.n++; f.c[0] += p[0]; f.c[1] += p[1]; f.c[2] += p[2]; }
    else freq.set(key, { n: 1, c: [...p] });
  }
  const bgColors = [...freq.values()].filter((f) => f.n >= samples.length * 0.06).map((f) => f.c.map((v) => v / f.n));

  const isBg = (i) => !isOutline(px[i]) && bgColors.some((b) => dist2(px[i], b) < BG_TOL * BG_TOL);
  const mask = new Uint8Array(px.length);
  const stack = [];
  for (let i = 0; i < SIZE; i++) for (const j of [i, i * SIZE, i * SIZE + SIZE - 1]) if (isBg(j)) stack.push(j);
  while (stack.length) {
    const i = stack.pop();
    if (mask[i]) continue;
    mask[i] = 1;
    const x = i % SIZE, y = (i / SIZE) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      const j = ny * SIZE + nx;
      if (!mask[j] && isBg(j)) stack.push(j);
    }
  }
  return mask;
}
/** 거의 검은 테두리 선은 배경으로 먹히지 않게 막는다 */
const isOutline = (p) => p[0] + p[1] + p[2] < 90;

function processOne(file) {
  const img = PNG.sync.read(readFileSync(join(inDir, file)));
  const px = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const x0 = Math.floor((x * img.width) / SIZE), x1 = Math.floor(((x + 1) * img.width) / SIZE);
      const y0 = Math.floor((y * img.height) / SIZE), y1 = Math.floor(((y + 1) * img.height) / SIZE);
      px.push(modeColor(img, x0, y0, x1, y1));
    }
  }
  const mask = backgroundMask(px);
  const q = quantize(px, COLORS);
  const out = new PNG({ width: SIZE, height: SIZE });
  q.forEach((c, i) => {
    const o = mask[i] ? BG : c;
    out.data.set([o[0], o[1], o[2], 255], i * 4);
  });
  return out;
}

mkdirSync(outDir, { recursive: true });
const files = readdirSync(inDir).filter((f) => f.toLowerCase().endsWith('.png')).sort();
const results = files.map((f) => {
  const png = processOne(f);
  writeFileSync(join(outDir, f), PNG.sync.write(png));
  return png;
});

// 모아 보기: 4배, 한 줄에 6장
const S = 4, COLS = 6, GAP = 8;
const rows = Math.ceil(results.length / COLS);
const W = COLS * (SIZE * S + GAP) + GAP, H = rows * (SIZE * S + GAP) + GAP;
const sheet = new PNG({ width: W, height: H });
sheet.data.fill(24);
for (let i = 3; i < sheet.data.length; i += 4) sheet.data[i] = 255;
results.forEach((png, n) => {
  const ox = GAP + (n % COLS) * (SIZE * S + GAP), oy = GAP + Math.floor(n / COLS) * (SIZE * S + GAP);
  for (let y = 0; y < SIZE * S; y++) {
    for (let x = 0; x < SIZE * S; x++) {
      const si = (((y / S) | 0) * SIZE + ((x / S) | 0)) * 4;
      const di = ((oy + y) * W + ox + x) * 4;
      sheet.data.set(png.data.subarray(si, si + 4), di);
    }
  }
});
writeFileSync(join(outDir, 'preview.png'), PNG.sync.write(sheet));
console.log(`${results.length}장 → ${outDir} (${SIZE}×${SIZE}, ${COLORS}색), 모아 보기: preview.png`);
