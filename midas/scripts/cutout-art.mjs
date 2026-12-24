// 흰 배경 일러스트를 투명 배경 PNG로 바꾸고 줄인다 (전투 화면용 일러스트, art/combat/).
//
//   node scripts/cutout-art.mjs <원본.png> <결과.png> [--height 900] [--hole 0.0015] [--trim] [--flip] [--preview 미리보기.png]
//   --trim: 투명한 둘레를 잘라 그림 크기를 사람에 딱 맞춘다(발이 그림 바닥에 닿게). --flip: 좌우를 뒤집는다(왼쪽을 보는 그림).
//   --scale 0.42: 키 대신 이 배율로 줄인다. --canvas 900: 결과 높이를 이 값으로 맞춘다(발을 바닥에 두고 위를 투명하게 채운다. 넘치면 맞을 만큼 더 줄인다).
//   --report: 자른 뒤 줄이기 전 크기를 {"w":..,"h":..}로 찍는다. 공격 그림을 대기 그림과 같은 배율로 줄일 때 쓴다(build-cast.mjs).
//   --hole: 그림 안에 갇힌 순백 구멍을 지울 최소 넓이(그림 전체 대비). 흰 옷이 먹히면 키우고, 흰 점이 남으면 줄인다.
//   --punch x,y;x,y: 원본에서 이 점이 든 갇힌 흰 칸만 콕 집어 지운다(머리카락 사이 틈처럼 옷보다 작은 구멍. --hole 1과 함께 쓴다).
//   --noseed x0,y0,x1,y1: 이 네모 안의 테두리 칸은 배경으로 보지 않는다(그림 끝에서 잘린 흰 칼날이 통째로 뚫리지 않게).
//
// 1) 가장자리에서 시작해 이어진 흰 칸을 배경으로 지운다 (먹선이 둘러싼 옷의 흰 부분은 남는다).
// 2) 그림 안에 갇힌 큰 흰 구멍(팔과 몸 사이 등)도 아주 흰 칸만이면 배경으로 지운다.
// 3) 배경과 맞닿은 1~2칸 테두리는 흰빛을 빼서 반투명으로 만든다 (흰 테 없이 어두운 배경에 얹히게).
// 4) 키를 --height로 줄인다 (투명도를 곱한 채로 평균 내서 가장자리가 하얗게 번지지 않게).
// --preview를 주면 어두운 바탕에 얹은 확인용 그림도 만든다.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
const [src, out] = args;
if (!src || !out) {
  console.error('쓰는 법: node scripts/cutout-art.mjs <원본.png> <결과.png> [--height 900] [--preview 미리보기.png]');
  process.exit(1);
}
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const targetH = Number(opt('--height', '900'));
const preview = opt('--preview', '');

const png = PNG.sync.read(readFileSync(src));
let { width: W, height: H } = png;
let d = png.data;
const N = W * H;

const minC = (i) => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
const maxC = (i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
/** 배경으로 볼 만큼 흰가 (조금 누렇거나 회색 끼어도 된다) */
const whitish = (i) => minC(i) >= 222 && maxC(i) - minC(i) <= 34;
/** 그림 안에 갇힌 구멍은 더 엄격하게: 거의 순백만 */
const pureWhite = (i) => minC(i) >= 244 && maxC(i) - minC(i) <= 14;

// 1) 가장자리에서 이어진 흰 칸
const bg = new Uint8Array(N);
const queue = new Int32Array(N);
let qh = 0;
let qt = 0;
const keepBox = opt('--noseed', '').split(',').map(Number);
const kept = (i) => keepBox.length === 4 && i % W >= keepBox[0] && i % W <= keepBox[2] && ((i / W) | 0) >= keepBox[1] && ((i / W) | 0) <= keepBox[3];
const seed = (i) => {
  if (!bg[i] && whitish(i) && !kept(i)) {
    bg[i] = 1;
    queue[qt++] = i;
  }
};
for (let x = 0; x < W; x++) {
  seed(x);
  seed((H - 1) * W + x);
}
for (let y = 0; y < H; y++) {
  seed(y * W);
  seed(y * W + W - 1);
}
while (qh < qt) {
  const i = queue[qh++];
  const x = i % W;
  if (x > 0) seed(i - 1);
  if (x < W - 1) seed(i + 1);
  if (i >= W) seed(i - W);
  if (i < N - W) seed(i + W);
}

// 2) 갇힌 순백 구멍: 넓이가 그림의 0.15% 이상인 것만
const seen = new Uint8Array(N);
const minHole = Math.round(N * Number(opt('--hole', '0.0015')));
let holes = 0;
for (let s = 0; s < N; s++) {
  if (bg[s] || seen[s] || !pureWhite(s)) continue;
  qh = 0;
  qt = 0;
  seen[s] = 1;
  queue[qt++] = s;
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (j < 0 || j >= N || seen[j] || bg[j] || !pureWhite(j)) continue;
      seen[j] = 1;
      queue[qt++] = j;
    }
  }
  if (qt >= minHole) {
    holes++;
    for (let k = 0; k < qt; k++) bg[queue[k]] = 1;
  }
}

// 2-1) 콕 집은 구멍: 그 점에서 이어진 흰 칸을 모두 지운다
for (const pt of opt('--punch', '').split(';').filter(Boolean)) {
  const [px, py] = pt.split(',').map(Number);
  qh = 0;
  qt = 0;
  seed(py * W + px);
  if (!qt) console.warn(`--punch ${pt}: 흰 칸이 아니거나 이미 배경이다`);
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % W;
    if (x > 0) seed(i - 1);
    if (x < W - 1) seed(i + 1);
    if (i >= W) seed(i - W);
    if (i < N - W) seed(i + W);
  }
  holes++;
}

// 3) 배경까지 거리(2칸까지)를 재서 테두리 칸만 흰빛을 뺀다
const near = new Uint8Array(N); // 0 = 멀다, 1 = 바로 옆, 2 = 두 칸
for (let i = 0; i < N; i++) {
  if (bg[i]) continue;
  const x = i % W;
  const y = (i / W) | 0;
  let best = 0;
  for (let dy = -2; dy <= 2 && best !== 1; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || !bg[ny * W + nx]) continue;
      const r = Math.max(Math.abs(dx), Math.abs(dy));
      if (!best || r < best) best = r;
    }
  }
  near[i] = best;
}
for (let i = 0; i < N; i++) {
  const p = i * 4;
  if (bg[i]) {
    d[p + 3] = 0;
    continue;
  }
  if (!near[i]) continue;
  // 흰색을 투명으로: 가장 어두운 채널이 얼마나 흰에서 멀어졌는지가 불투명도다
  const a = Math.max(255 - d[p], 255 - d[p + 1], 255 - d[p + 2]) / 255;
  const keep = near[i] === 1 ? a : Math.min(1, a * 1.6); // 두 칸째는 덜 깎는다
  if (keep >= 0.999) continue;
  if (keep <= 0.02) {
    d[p + 3] = 0;
    continue;
  }
  for (let c = 0; c < 3; c++) d[p + c] = Math.max(0, Math.min(255, Math.round(255 - (255 - d[p + c]) / keep)));
  d[p + 3] = Math.round(255 * keep);
}

// 3.5) 둘레 자르기·뒤집기
if (args.includes('--trim')) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (d[(y * W + x) * 4 + 3] <= 8) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 >= 0) {
    const nw = x1 - x0 + 1;
    const nh = y1 - y0 + 1;
    const nd = Buffer.alloc(nw * nh * 4);
    for (let y = 0; y < nh; y++) d.copy(nd, y * nw * 4, ((y + y0) * W + x0) * 4, ((y + y0) * W + x1 + 1) * 4);
    W = nw;
    H = nh;
    d = nd;
  }
}
if (args.includes('--flip')) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W >> 1; x++) {
    const a = (y * W + x) * 4;
    const b = (y * W + W - 1 - x) * 4;
    for (let c = 0; c < 4; c++) {
      const v = d[a + c];
      d[a + c] = d[b + c];
      d[b + c] = v;
    }
  }
}

if (args.includes('--report')) console.log(JSON.stringify({ w: W, h: H }));

// 4) 줄이기 (투명도를 곱한 평균)
const canvasH = Number(opt('--canvas', '0'));
let scale = Math.min(1, opt('--scale', '') ? Number(opt('--scale', '')) : targetH / H);
if (canvasH && H * scale > canvasH) scale = canvasH / H;
const OW = Math.max(1, Math.round(W * scale));
const OH = Math.max(1, Math.round(H * scale));
const padTop = canvasH ? canvasH - OH : 0;
const outPng = new PNG({ width: OW, height: OH + padTop });
const o = outPng.data;
for (let oy = 0; oy < OH; oy++) {
  const y0 = Math.floor(oy / scale);
  const y1 = Math.min(H, Math.max(y0 + 1, Math.floor((oy + 1) / scale)));
  for (let ox = 0; ox < OW; ox++) {
    const x0 = Math.floor(ox / scale);
    const x1 = Math.min(W, Math.max(x0 + 1, Math.floor((ox + 1) / scale)));
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    let n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * W + x) * 4;
        const al = d[p + 3];
        r += d[p] * al;
        g += d[p + 1] * al;
        b += d[p + 2] * al;
        a += al;
        n++;
      }
    }
    const q = ((oy + padTop) * OW + ox) * 4;
    if (a > 0) {
      o[q] = Math.round(r / a);
      o[q + 1] = Math.round(g / a);
      o[q + 2] = Math.round(b / a);
    }
    o[q + 3] = Math.round(a / n);
  }
}
writeFileSync(out, PNG.sync.write(outPng));

if (preview) {
  const pv = new PNG({ width: OW, height: OH + padTop });
  for (let i = 0; i < OW * (OH + padTop); i++) {
    const q = i * 4;
    const al = o[q + 3] / 255;
    const bgc = [38, 34, 40];
    for (let c = 0; c < 3; c++) pv.data[q + c] = Math.round(o[q + c] * al + bgc[c] * (1 - al));
    pv.data[q + 3] = 255;
  }
  writeFileSync(preview, PNG.sync.write(pv));
}
console.log(`${src} → ${out} (${W}×${H} → ${OW}×${OH}, 갇힌 구멍 ${holes}개 지움)`);
