// 흑요석 활 기사의 필드 도트에 새 갑옷을 그린다 (2027-01-01 사용자 요청). 얼굴·활·화살·시위·망토·발굽은 처음 도트 그대로다.
//   node scripts/build-obsidian-dot.mjs && node scripts/build-boss-dot.mjs obsidian-knight-bow
// 처음 도트(obsidian-knight-bow-dot.png, 한 점이 8픽셀)를 128점으로 읽어 새로 그린 점만 obsidian-knight-armor-over.png(128점)에 쓴다. 분홍 점은 지울 자리다. build-boss-dot.mjs가 줄인 도트 위에 덧씌운다.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const N = 128, K = 8, src = PNG.sync.read(readFileSync('art/bosses/obsidian-knight-bow-dot.png'));
const old = Array.from({ length: N * N }, (_, i) => { const o = ((Math.floor(i / N) * K + 4) * src.width + (i % N) * K + 4) * 4; return [src.data[o], src.data[o + 1], src.data[o + 2]]; });
/** 새로 그린 점. 비어 있으면 처음 도트를 그대로 둔다 */
const pic = Array(N * N).fill(null);
const INK = [15, 13, 27], DARK = [30, 28, 49], MID = [48, 46, 75], LIT = [78, 76, 110], EDGE = [124, 122, 148], BG = [255, 0, 255];
const isBg = (c) => Math.min(c[0], c[2]) - c[1] > 70, isRed = (c) => c[0] > 55 && c[0] > c[2] * 1.5 && c[1] < 80, isPale = (c) => c[1] > 105;
const get = (x, y) => old[y * N + x], put = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) pic[y * N + x] = c; };
const inside = (poly, x, y) => { let r = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const [xa, ya] = poly[a], [xb, yb] = poly[b]; if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) r = !r; } return r; };
const each = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f(x, y); };

/** 다각형 하나를 먹선·바탕으로 칠한다. tone(x, y)이 안쪽 색을 정한다 */
function shape(poly, tone) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), at = (x, y) => inside(poly, x + 0.5, y + 0.5);
  each(Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys)), Math.ceil(Math.max(...xs)), Math.ceil(Math.max(...ys)), (x, y) => {
    if (at(x, y)) put(x, y, at(x - 1, y) && at(x + 1, y) && at(x, y + 1) && at(x, y - 1) ? tone(x, y) : INK);
  });
}
/** 위가 좁고 끝이 찢긴 판 하나: 왼쪽 면이 밝고 끝 모서리가 닳아 옅다 */
function plate(x, y, w, h, lean = 0, dim = 0) {
  const k = (x * 7 + y * 13) % 5, tip = [0.3, 0.62, 0.45, 0.75, 0.25][k], tone = [MID, [39, 37, 62]][dim], lit = [LIT, [62, 60, 92]][dim], worn = [EDGE, [98, 96, 126]][dim];
  w += 1; h += [2, 4, 1, 3, 5][k]; lean += [-1, 1, 0, 1, -1][k];
  const notch = tip < 0.5 ? tip + 0.28 : tip - 0.28;
  const low = [[tip, 1], [notch, 0.74]].sort((a, b) => b[0] - a[0]).map(([a, b]) => [x + w * a + lean, y + h * b]);
  shape([[x, y], [x + w, y], [x + w + lean, y + h * 0.66], [x + w * 0.9 + lean, y + h * 0.84], ...low, [x + lean, y + h * 0.7]],
    (u, v) => { const t = (v - y) / h, q = (u - x - lean * t) / w; return t > 0.6 && q < 0.45 ? worn : q < 0.3 ? lit : q > 0.74 ? DARK : t > 0.72 ? lit : tone; });
}

// ── 말의 몸: 아래 줄부터 겹친다 ──
for (const [x, y, w, h, lean, dim] of [
  [66, 77, 8, 15, 0, 1], [73, 76, 8, 14, 0, 1], [80, 75, 8, 13, 0, 1], [87, 75, 8, 14, 0, 1], [94, 75, 8, 16, 1, 1], [100, 74, 7, 14, 1, 1],
  [68, 69, 8, 14, 0, 0], [76, 69, 8, 14, 0, 1], [84, 68, 8, 14, 0, 1], [91, 68, 8, 14, 0, 0], [98, 67, 8, 14, 1, 0],
  [88, 62, 8, 12, 0, 1], [95, 61, 8, 13, 1, 0], [100, 63, 6, 10, 1, 0],
  // 가슴 앞자락
  [49, 75, 7, 13, -1, 1], [54, 77, 7, 14, 0, 1], [61, 77, 7, 14, 0, 1],
  [49, 67, 7, 13, -1, 0], [65, 68, 7, 15, 1, 0],
  [51, 60, 7, 12, -1, 0], [65, 60, 8, 13, 1, 0],
]) plate(x, y, w, h, lean, dim);
// 한가운데 늘어진 골 진 판
shape([[56, 60], [66, 60], [67, 80], [64, 78], [62, 84], [60, 79], [57, 82], [55, 78]], (x) => [LIT, MID, DARK][(x - 56) % 3]);

// ── 허리: 층층이 겹친 띠 셋 ──
for (const [y, x0, x1] of [[59, 53, 71], [56, 55, 70], [53, 57, 69]]) for (let x = x0; x <= x1; x++) {
  const sag = Math.round(2.4 * (1 - Math.abs(x - 62) / 9)); // 가운데가 처진다
  put(x, y + sag - 1, x < 62 ? LIT : MID); put(x, y + sag, x < 60 ? EDGE : LIT); put(x, y + sag + 1, INK);
}
// ── 가슴: 세로 골 ──
each(57, 36, 68, 52, (x, y) => { const c = get(x, y); if (!isBg(c) && !isPale(c) && !isRed(c)) put(x, y, [LIT, MID, INK][(x + (y > 46 ? 1 : 0)) % 3]); });

// ── 어깨: 옛 가시를 지우고 날개처럼 휜 판을 얹는다 ──
each(72, 25, 90, 41, (x, y) => { const c = get(x, y); if (!isPale(c) && !isRed(c) && !(x < 80 && y < 31)) put(x, y, x > 79 || y < 30 ? BG : DARK); });
each(48, 28, 56, 41, (x, y) => { const c = get(x, y); if (!isPale(c) && x + y * 0.2 < 62) put(x, y, x < 53 ? BG : DARK); });
const wing = (base) => (x, y) => { const t = (y - base + Math.floor(x / 4)) % 4; return t === 0 ? INK : t === 1 ? LIT : MID; };
shape([[72, 41], [72, 34], [76, 30], [81, 28], [87, 24], [86, 29], [92, 30], [88, 34], [91, 38], [86, 39], [85, 43], [78, 42]], wing(24));
for (const [x, y] of [[86, 26], [85, 27], [90, 31], [89, 32], [88, 31], [74, 33], [75, 32], [76, 31], [78, 30], [80, 29]]) put(x, y, EDGE);
shape([[56, 41], [56, 33], [53, 30], [50, 28], [51, 33], [46, 34], [50, 38], [47, 42], [52, 42]], wing(28));
for (const [x, y] of [[51, 30], [52, 32], [48, 35], [49, 36]]) put(x, y, EDGE);

// ── 시위를 당기는 팔: 마디 진 팔갑옷 ──
each(75, 43, 87, 50, (x, y) => { const c = get(x, y); if (!isBg(c) && !isRed(c) && !isPale(c)) put(x, y, (x + (y >> 2)) % 4 === 0 ? INK : y < 45 ? LIT : y < 48 ? MID : DARK); });

// ── 네 다리: 마디마다 아래가 벌어진 판. 발굽은 그대로다 ──
for (const [x0, x1, y0, y1, far] of [[54, 62, 91, 111, 0], [70, 79, 89, 114, 0], [84, 92, 90, 104, 1], [99, 108, 88, 106, 1]]) for (let y = y0; y <= y1; y++) {
  const xs = []; for (let x = x0; x <= x1; x++) if (!isBg(get(x, y))) xs.push(x);
  if (!xs.length) continue;
  const l = xs[0], r = xs.at(-1), step = (y - y0) % 5;
  for (const x of xs) { const s = (x - l) / (r - l || 1); put(x, y, x === l || x === r || step === 4 ? INK : step === 3 ? (s < 0.55 ? (far ? LIT : EDGE) : LIT) : s < 0.4 ? (far ? MID : LIT) : s < 0.75 ? (far ? DARK : MID) : DARK); }
  if (step === 3) { put(l - 1, y, INK); put(r + 1, y, INK); }
}

// ── 꼬리: 머리카락과 같은 옅은 색 ──
const TAIL = [[102, 62], [109, 62], [118, 74], [119, 95], [108, 93], [107, 84], [107, 74], [104, 67]], HAIR = [[88, 86, 80], [150, 146, 130], [196, 190, 170], [226, 221, 203]];
each(100, 60, 119, 95, (x, y) => {
  const c = get(x, y);
  if (!inside(TAIL, x + 0.5, y + 0.5) || isBg(c)) return;
  const rim = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => isBg(get(Math.min(N - 1, x + a), y + b)));
  put(x, y, rim ? HAIR[0] : HAIR[1 + ((x * 2 + (y >> 2)) % 5 < 2 ? 0 : c[0] + c[1] > 90 ? 2 : 1)]);
});

// ── 맨 앞에 있는 것은 처음 도트 그대로 되돌린다: 활, 화살 셋과 두 손, 활 쥔 팔, 머리카락과 얼굴, 망토 ──
const FRONT = [[0, 0], [30, 0], [44, 41], [52, 43], [60, 43], [66, 40], [75, 41], [75, 48], [68, 49], [60, 51], [50, 56], [48, 62], [43, 74], [50, 86], [55, 92], [62, 99], [66, 112], [62, 110], [54, 100], [44, 99], [0, 99]];
each(0, 0, N - 1, N - 1, (x, y) => { const c = get(x, y); if (!isBg(c) && (inside(FRONT, x + 0.5, y + 0.5) || isRed(c) || (y < 43 && isPale(c)))) pic[y * N + x] = null; });
/** 시위는 반 점 너비라 새 갑옷 위에서 끊긴다. 갑옷에 덮인 자리만 한 점 너비로 다시 긋는다 */
for (const [[x0, y0], [x1, y1]] of [[[30, 10], [67, 41]], [[69, 47], [62, 101]]]) { const n = Math.max(Math.abs(x1 - x0), y1 - y0); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n); if (y0 > 40 || pic[y * N + x]) put(x, y, [134, 126, 142]); } }

const out = new PNG({ width: N, height: N });
pic.forEach((c, i) => { if (c) out.data.set([...c, 255], i * 4); });
writeFileSync('art/bosses/obsidian-knight-armor-over.png', PNG.sync.write(out));
