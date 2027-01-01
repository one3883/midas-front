// 새 보스의 필드 도트를 게임 크기로 줄이고 숨쉬는 네 장면을 만든다. 바탕은 분홍 배경으로 뽑은 원본(art/bosses/<이름>-dot.png).
//   node scripts/build-boss-dot.mjs [이름]
// 결과는 art/bosses/<이름>-idle.png (장면 넷을 가로로). 발끝·머리·얼굴 자리는 render/bossArt.ts에 적는다.
// 네 보스 모두 한 장면이 128점이다 (2026-12-30 사용자 결정). 활 기사만 망토와 꼬리가 따로 흔들린다.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

/**
 * size: 한 장면의 한 변. 원본의 점 하나가 게임의 점 하나가 되게 고른다.
 * seams: 숨을 들이쉴 때 몸이 늘어나는 줄 둘 (아래, 위). 아래 줄 밑은 움직이지 않고, 위 줄 위는 한 점 더 오른다.
 * drop: 숨을 들이쉬어도 머리가 잘리지 않게 그림을 내리는 점 수.
 * cape: 붉은 망토가 든 네모 [x0, x1, y0, y1], tail: 꼬리 [이 x부터 오른쪽, y0, y1]
 */
const BOSSES = {
  'bone-hunter': { size: 128, seams: [88, 62], drop: 2 },
  'ochre-mason': { size: 128, seams: [93, 66] },
  'glass-fingers': { size: 128, seams: [92, 56] },
  'obsidian-knight-bow': {
    size: 128, seams: [90, 72],
    over: 'obsidian-knight-armor-over', // 새 갑옷 (build-obsidian-dot.mjs)
    cape: [72, 100, 57, 81], tail: [109, 75, 94],
  },
};
const COLORS = 28, LIFTS = [0, 1, 2, 1];
const isBg = (r, g, b) => Math.min(r, b) - g > 70;

/** 색을 나눠 가며 줄인다 (가장 넓게 퍼진 묶음을 반으로) → 평균으로 다듬는다 */
function palette(px) {
  const boxes = [px];
  while (boxes.length < COLORS) {
    let best = -1, bi = 0, ch = 0;
    boxes.forEach((b, i) => { for (let j = 0; j < 3; j++) {
      let lo = 255, hi = 0;
      for (const p of b) { lo = Math.min(lo, p[j]); hi = Math.max(hi, p[j]); }
      const r = (hi - lo) * Math.sqrt(b.length);
      if (r > best) [best, bi, ch] = [r, i, j];
    } });
    const b = boxes[bi].sort((p, q) => p[ch] - q[ch]);
    boxes.splice(bi, 1, b.slice(0, b.length >> 1), b.slice(b.length >> 1));
  }
  let cen = boxes.map((b) => [0, 1, 2].map((j) => b.reduce((t, p) => t + p[j], 0) / b.length));
  for (let t = 0; t < 8; t++) {
    const sum = cen.map(() => [0, 0, 0, 0]);
    for (const p of px) { const q = sum[nearest(cen, p)]; for (let j = 0; j < 3; j++) q[j] += p[j]; q[3]++; }
    cen = cen.map((c, i) => (sum[i][3] ? [0, 1, 2].map((j) => sum[i][j] / sum[i][3]) : c));
  }
  // 배경의 분홍이 섞인 어두운 윤곽은 먹빛으로 되돌린다
  return cen.map((c) => (Math.min(c[0], c[2]) - c[1] > 22 && c[1] < 50 ? [30, 24, 34] : c.map(Math.round)));
}
function nearest(cen, c) {
  let m = Infinity, r = 0;
  for (let i = 0; i < cen.length; i++) { const q = cen[i], e = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (e < m) { m = e; r = i; } }
  return r;
}
/** 게임 점 하나마다 그 자리에서 가장 넓은 색을 고른다 (섞지 않는다). 떨어진 부스러기는 지운다 */
function shrink(src, N, drop) {
  const W = src.width, d = src.data, px = [], out = Buffer.alloc(N * N * 4), S = W / N;
  for (let y = 2; y < W; y += 4) for (let x = 2; x < W; x += 4) { const c = d.subarray((y * W + x) * 4, (y * W + x) * 4 + 3); if (!isBg(...c)) px.push([...c]); }
  const cen = palette(px), map = new Int8Array(W * W);
  for (let i = 0; i < W * W; i++) { const c = d.subarray(i * 4, i * 4 + 3); map[i] = isBg(...c) ? -1 : nearest(cen, c); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = new Map();
    for (let v = Math.floor(y * S); v < (y + 1) * S; v++) for (let u = Math.floor(x * S); u < (x + 1) * S; u++) { const m = map[v * W + u]; n.set(m, (n.get(m) ?? 0) + 1); }
    const m = [...n].sort((a, b) => b[1] - a[1])[0][0];
    if (m >= 0) out.set([...cen[m], 255], (y * N + x) * 4);
  }
  const seen = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    if (seen[i] || !out[i * 4 + 3]) continue;
    const q = [i];
    seen[i] = 1;
    for (let k = 0; k < q.length; k++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const a = (q[k] % N) + dx, b = Math.floor(q[k] / N) + dy, j = b * N + a;
      if (a >= 0 && b >= 0 && a < N && b < N && !seen[j] && out[j * 4 + 3]) { seen[j] = 1; q.push(j); }
    }
    if (q.length < 12) for (const j of q) out.fill(0, j * 4, j * 4 + 4);
  }
  return drop ? Buffer.concat([Buffer.alloc(drop * N * 4), out.subarray(0, (N - drop) * N * 4)]) : out;
}

/** 망토 끝과 꼬리 끝을 한 점씩 흔든다. phase는 장면마다 네 번에 한 바퀴 */
function sway(one, N, cape, tail, phase) {
  const b = Buffer.from(one), get = (x, y) => [...one.subarray((y * N + x) * 4, (y * N + x) * 4 + 4)], put = (x, y, c) => b.set(c, (y * N + x) * 4);
  const red = (c) => c[3] && c[0] > 70 && c[0] > c[2] * 1.7 && c[1] < 80;
  if (cape) for (let y = cape[2]; y < cape[3]; y++) {
    const xs = [];
    for (let x = cape[0]; x < cape[1]; x++) if (red(get(x, y))) xs.push(x);
    const l = xs[0], end = xs.at(-1) + 1, mid = (l + end) >> 1, k = Math.round(Math.min(1, (y - cape[2] + 3) / 13) * 1.2 * Math.sin(phase - (y - cape[2]) / 9));
    if (!k || !(end - l > 3)) continue;
    for (let x = mid; x <= end + Math.max(0, k); x++) put(x, y, get(Math.max(mid, Math.min(x - k, end)), y));
    if (k < 0) put(end, y, get(end + 1, y));
  }
  if (tail) for (let y = tail[1]; y < tail[2]; y++) {
    const k = Math.round(Math.min(1, (y - tail[1] + 3) / 14) * 1.3 * Math.sin(phase - 0.8 - (y - tail[1]) / 12));
    if (k) for (let x = tail[0]; x < N; x++) put(x, y, x - k < tail[0] ? get(tail[0], y) : x - k < N ? get(x - k, y) : [0, 0, 0, 0]);
  }
  return b;
}

for (const [name, { size: N, seams: [low, high], drop = 0, cape, tail, over }] of Object.entries(BOSSES)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const one = shrink(PNG.sync.read(readFileSync(`art/bosses/${name}-dot.png`)), N, drop), sheet = new PNG({ width: N * LIFTS.length, height: N });
  // 줄인 도트 위에 새로 그린 점을 덧씌운다. 분홍 점은 지운다
  if (over) PNG.sync.read(readFileSync(`art/bosses/${over}.png`)).data.forEach((_, i, d) => { if (i % 4 === 0 && d[i + 3]) one.set(isBg(d[i], d[i + 1], d[i + 2]) ? [0, 0, 0, 0] : d.subarray(i, i + 4), i); });
  LIFTS.forEach((lift, k) => { const body = sway(one, N, cape, tail, (k * Math.PI) / 2); for (let y = 0; y < N; y++) {
    const from = y >= low ? y : lift > 1 && y + 1 <= high ? Math.min(y + 2, high) : Math.min(y + (lift ? 1 : 0), low - 1);
    body.copy(sheet.data, (y * N * LIFTS.length + k * N) * 4, from * N * 4, (from + 1) * N * 4);
  } });
  writeFileSync(`art/bosses/${name}-idle.png`, PNG.sync.write(sheet));
  const box = [N, N, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (one[(y * N + x) * 4 + 3]) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }
  console.log(`${name}: ${N}점, 몸 x ${box[0]}~${box[2]}, y ${box[1]}~${box[3]}`);
}
