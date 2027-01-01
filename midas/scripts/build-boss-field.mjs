// 보스의 전투 그림에서 필드 도트(숨 쉬는 네 장면, 한 장면 128점)를 뽑는다: node scripts/build-boss-field.mjs [이름]
// art/combat/twisted/<이름>.png → art/bosses/<이름>-idle.png. 자리표는 src/game/render/bossArt.ts.
// 줄일 때 한 점에 드는 칸의 색을 평균 내지 않고 색을 먼저 모은 뒤 가장 많은 색을 고른다. 평균을 내면 먹선이 회색으로 번진다.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const N = 128, FOOT = 124, TOP = 6, COLORS = 20, LIFTS = [0, 1, 2, 1];
/** high: 어깨 줄, low: 허리 줄 (숨 쉴 때 이 사이가 늘고 준다. 도트 좌표). tall: 키 */
const BOSSES = {
  'grave-caller': { seams: [80, 58] }, 'siege-bow': { seams: [92, 70] }, 'verdict-hand': { seams: [84, 62] },
  'eye-prophet': { seams: [84, 58], iris: [14, 25] }, 'siren-throat': { seams: [84, 62] }, captain: { seams: [90, 72] }, 'own-helm': { seams: [80, 56] },
  // 보스 곁에 서는 적. 보스보다 작고, 빈 갑옷은 전투 그림의 발밑 빈자리만큼 떠 있다
  'empty-armor-low': { seams: [104, 92], tall: 84 }, 'empty-armor-mid': { seams: [94, 80], tall: 84 }, 'empty-armor-tall': { seams: [90, 76], tall: 84 },
  'banner-squire': { seams: [102, 90], tall: 84 }, 'obsidian-hound': { seams: [98, 84], tall: 62 },
};
const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** 색을 k개로 모은다. 서로 가장 먼 색에서 시작하므로 늘 같은 결과다 */
function palette(px, k) {
  const c = [[12, 11, 20]];
  while (c.length < k) { let far = px[0], best = -1; for (const p of px) { const d = Math.min(...c.map((q) => dist(p, q))); if (d > best) { best = d; far = p; } } c.push([...far]); }
  for (let t = 0; t < 12; t++) {
    const sum = c.map(() => [0, 0, 0, 0]);
    for (const p of px) { let b = 0; for (let i = 1; i < k; i++) if (dist(p, c[i]) < dist(p, c[b])) b = i; const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
    sum.forEach((s, i) => { if (i && s[3]) c[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  return c.map((p) => p.map(Math.round));
}

for (const [name, { seams: [low, high], iris, tall = FOOT - TOP + 1 }] of Object.entries(BOSSES)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const src = PNG.sync.read(readFileSync(`art/combat/twisted/${name}.png`)), K = Math.max(src.height / tall, src.width / (N - 4));
  const w = Math.floor(src.width / K), h = Math.floor(src.height / K), x0 = Math.floor((N - w) / 2), y0 = FOOT + 1 - h;
  const cells = [], all = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const got = []; let n = 0;
    for (let v = Math.floor(y * K); v < (y + 1) * K && v < src.height; v++) for (let u = Math.floor(x * K); u < (x + 1) * K && u < src.width; u++) { n++; const o = (v * src.width + u) * 4; if (src.data[o + 3] > 127) got.push([src.data[o], src.data[o + 1], src.data[o + 2]]); }
    if (got.length < n * 0.42) continue;
    cells.push([x, y, got]); all.push(got[got.length >> 1]);
  }
  const pal = palette(all, COLORS), one = new PNG({ width: N, height: N });
  for (const [x, y, got] of cells) {
    const votes = pal.map(() => 0);
    for (const p of got) { let b = 0; for (let i = 1; i < COLORS; i++) if (dist(p, pal[i]) < dist(p, pal[b])) b = i; votes[b] += pal[b][0] + pal[b][1] + pal[b][2] < 120 ? 0.62 : 1; } // 먹이 많은 그림이라 먹은 조금 덜 친다
    one.data.set([...pal[votes.indexOf(Math.max(...votes))], 255], ((y + y0) * N + x + x0) * 4);
  }
  // 윤곽은 늘 먹선 한 점
  const solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && one.data[(y * N + x) * 4 + 3] > 0, rim = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (solid(x, y)) { if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) rim.push([x, y]); }
  for (const [x, y] of rim) { const o = (y * N + x) * 4; for (let c = 0; c < 3; c++) one.data[o + c] = Math.round(one.data[o + c] * 0.45 + [12, 11, 20][c] * 0.55); }
  // 줄이면 뭉개지는 눈동자는 직접 찍는다
  if (iris) ['.###.', '#ooo#', '#o##o', '#o##o', '#ooo#', '.###.'].forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') one.data.set(c === '#' ? [18, 16, 24, 255] : [92, 84, 92, 255], ((iris[1] + y) * N + iris[0] + x) * 4); }));
  const sheet = new PNG({ width: N * LIFTS.length, height: N });
  LIFTS.forEach((lift, k) => { for (let y = 0; y < N; y++) {
    const from = y >= low ? y : lift > 1 && y + 1 <= high ? y + 2 : Math.min(y + (lift ? 1 : 0), low - 1);
    one.data.copy(sheet.data, (y * N * LIFTS.length + k * N) * 4, from * N * 4, (from + 1) * N * 4);
  } });
  writeFileSync(`art/bosses/${name}-idle.png`, PNG.sync.write(sheet));
  console.log(`${name}: ${w}×${h}, x ${x0}~${x0 + w - 1}, y ${y0}~${FOOT}`);
}
