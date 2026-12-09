// 등잔주 성곽 마을 지도(tmx)를 새로 만든다. 사용: node scripts/build-walled-town.mjs [--preview]
//
// 원본: 깃 커밋 BASE_REV의 옛 광장마을 tmx(304×252). 옛 건물 45채의 그림·문, 광장·장터·비행선 승강장 덩어리,
// 흙길·경작지·강의 자동 타일 규칙을 거기서 읽어 온다. 그 위에 다음을 새로 깐다.
//   - 지도 320×240. 가운데 돌 성벽(모서리 망루·4대 성문, Medieval City 성벽 조각). 성 크기는 TOWN_W·TOWN_H(환경 변수 TW·TH로 바꿔 볼 수 있다)
//   - 성 안: 영주 저택(Castles & Strongholds)·마법사 저택(Wizards Academy)·바이킹·서부·현대·중세 구역
//   - 성 밖(민가 없음): 남문 밖 밭, 철도(서쪽 터널 → 남문 건널목 → 동쪽 기차역 → 강 철교),
//            북서 단풍 숲·폭포·거석 성소·호수, 북쪽 산악 요새·던전 입구, 북동 비행선 승강장,
//            서쪽 사막 유적, 남서 단풍 숲·거석 성소(무덤 터)·숲속 돌 가마(소각로), 강 건너 변이 지대·감시탑
// 프리메이드 그림은 8×8 조각으로 잘라 같은 조각을 하나로 합친 아틀라스 4장(Minifantasy-as/_midas_map/)으로 만든다.
//   지형(걸을 수 있음, '초지') · 구조물(막힘, '건물과 풍차') · 소품(막힘, '울타리·우물·장터') · 장식(걸을 수 있음, '작물')
// 끝나면: remove-overlapping-trees → place-signposts → place-shop-hours → build-paper-map 순서로 돌린다.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = dirname(fileURLToPath(import.meta.url));
const REPO = join(here, '..', '..');
const TMX = join(REPO, '등잔주-Tiled', '등잔주-광장마을.tmx');
const ART = join(REPO, 'Minifantasy-as');
const GEN_DIR = '_midas_map';
const BASE_REV = 'b7ab70c';
const W = 320, H = 240, T = 8, PW = W * T, PH = H * T;
const I = (x, y) => y * W + x;
/** 칸·픽셀 좌표 해시 (0~1): 흩뿌리기·경계 섞기에 쓴다 */
const h01 = (a, b, c) => { let v = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); v ^= v >>> 16; return (v >>> 0) / 4294967296; };
const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

// ───────────────────────── 옛 지도 읽기 ─────────────────────────
const oldSrc = execSync(`git -C "${REPO}" show ${BASE_REV}:등잔주-Tiled/등잔주-광장마을.tmx`, { encoding: 'utf8', maxBuffer: 64 << 20 });
const W0 = Number(oldSrc.match(/<map\b[^>]*\bwidth="(\d+)"/)[1]), H0 = Number(oldSrc.match(/<map\b[^>]*\bheight="(\d+)"/)[1]);
const I0 = (x, y) => y * W0 + x;
const tilesetXml = [...oldSrc.matchAll(/<tileset\b[^>]*>\s*<image\b[^>]*\/>\s*<\/tileset>/g)].map((m) => m[0]);
const oldSets = tilesetXml.map((x) => ({
  firstgid: Number(x.match(/firstgid="(\d+)"/)[1]), name: x.match(/name="([^"]+)"/)[1],
  tilecount: Number(x.match(/tilecount="(\d+)"/)[1]), columns: Number(x.match(/columns="(\d+)"/)[1]),
}));
const setGid = (name) => oldSets.find((s) => s.name === name).firstgid;
const layerDefs = [...oldSrc.matchAll(/<layer id="(\d+)" name="([^"]+)" width="\d+" height="\d+"([^>]*)>\s*<data encoding="csv">([^<]*)<\/data>/g)]
  .map((m) => ({ id: m[1], name: m[2], extra: m[3], old: m[4].trim().split(/[^0-9]+/).map(Number) }));
const OL = Object.fromEntries(layerDefs.map((l) => [l.name, l.old]));
const oldObjects = [...oldSrc.matchAll(/<object id="(\d+)" name="([^"]*)" type="([^"]*)" x="([\d.]+)" y="([\d.]+)"/g)]
  .map((m) => ({ name: m[2], type: m[3], px: +m[4], py: +m[5], x: Math.floor(+m[4] / T), y: Math.floor(+m[5] / T) }));
const oldObj = (name) => oldObjects.find((o) => o.name === name);

// 새 레이어(이름·순서·id는 옛 지도 그대로)
const L = Object.fromEntries(layerDefs.map((l) => [l.name, new Uint32Array(W * H)]));
const LAYER = {
  grass: '초지', water: '미다스 강과 강기슭', dirt: '흙길', court: '광장과 뜰', field: '경작지', crop: '작물',
  shadow: '나무 그림자', flora: '나무와 들꽃', back: '숲 뒤줄', mid: '숲 가운데줄', front: '숲 앞줄',
  struct: '건물과 풍차', prop: '울타리·우물·장터', block: '충돌',
};

// ───────────────────────── 그림 불러오기 ─────────────────────────
const imgCache = new Map();
function img(rel, down = 1) {
  const key = rel + '@' + down;
  if (imgCache.has(key)) return imgCache.get(key);
  let im = PNG.sync.read(readFileSync(join(ART, rel)));
  if (down > 1) {
    const w = Math.floor(im.width / down), h = Math.floor(im.height / down), o = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = ((y * down + (down >> 1)) * im.width + x * down + (down >> 1)) * 4, b = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) o.data[b + c] = im.data[a + c];
    }
    im = o;
  }
  imgCache.set(key, im);
  return im;
}
/** 여러 분리 레이어를 아래에서 위로 겹친 그림 */
function stack(dir, files, down = 1) {
  const key = 'stack:' + dir + files.join('|') + down;
  if (imgCache.has(key)) return imgCache.get(key);
  let o = null;
  for (const f of files) {
    const im = img(join(dir, f), down);
    if (!o) o = new PNG({ width: im.width, height: im.height });
    over(o, im, 0, 0, im.width, im.height, 0, 0);
  }
  imgCache.set(key, o);
  return o;
}
function over(dst, src, sx, sy, sw, sh, dx, dy, keep = () => true) {
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const X = sx + x, Y = sy + y, DX = dx + x, DY = dy + y;
    if (X < 0 || Y < 0 || X >= src.width || Y >= src.height || DX < 0 || DY < 0 || DX >= dst.width || DY >= dst.height) continue;
    const s = (Y * src.width + X) * 4, a = src.data[s + 3] / 255;
    if (!a || !keep(src.data[s], src.data[s + 1], src.data[s + 2], DX, DY)) continue;
    const d = (DY * dst.width + DX) * 4, oa = dst.data[d + 3] / 255, na = a + oa * (1 - a);
    for (let c = 0; c < 3; c++) dst.data[d + c] = Math.round((src.data[s + c] * a + dst.data[d + c] * oa * (1 - a)) / na);
    dst.data[d + 3] = Math.round(na * 255);
  }
}

// ───────────────────────── 화폭 4장 ─────────────────────────
const canvas = () => new PNG({ width: PW, height: PH });
const C = { ground: canvas(), solid: canvas(), prop: canvas(), decor: canvas() };
/** 칸 단위 강제 표시: 그림이 비어도 막아야 하는 칸(건물 안 구멍·물가) */
const forceSolid = new Uint8Array(W * H), forceProp = new Uint8Array(W * H);
/** 칸이 이미 쓰였는지 (나무·길 배치 때 피한다) */
const used = new Uint8Array(W * H);
const mark = (x, y, w, h, v = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inMap(x + i, y + j)) used[I(x + i, y + j)] = v; };
function paint(layer, src, r, tx, ty, opt = {}) {
  over(C[layer], src, r.x, r.y, r.w, r.h, tx * T + (opt.px ?? 0), ty * T + (opt.py ?? 0), opt.keep);
}
function tilePaint(layer, src, r, x0, y0, w, h) { // r를 반복해 (x0,y0) w×h 칸을 채운다
  for (let y = 0; y < h * T; y += r.h) for (let x = 0; x < w * T; x += r.w) {
    over(C[layer], src, r.x, r.y, Math.min(r.w, w * T - x), Math.min(r.h, h * T - y), x0 * T + x, y0 * T + y);
  }
}
function movePixels(from, to, x, y, w, h) { // 칸 영역의 그림을 다른 화폭으로 옮긴다 (성문 통로)
  for (let py = y * T; py < (y + h) * T; py++) for (let px = x * T; px < (x + w) * T; px++) {
    const k = (py * PW + px) * 4;
    if (!C[from].data[k + 3]) continue;
    const tmp = new PNG({ width: 1, height: 1 });
    for (let c = 0; c < 4; c++) tmp.data[c] = C[from].data[k + c];
    over(C[to], tmp, 0, 0, 1, 1, px, py);
    C[from].data[k + 3] = 0;
  }
}

// ───────────────────────── 자동 타일 규칙(옛 지도에서 배운다) ─────────────────────────
const NB = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const FH = 0x80000000, FV = 0x40000000, FD = 0x20000000;
const XF = [ // [이웃 좌표 변환, tiled 뒤집기 깃발] (깃발 순서: 대각선 → 가로 → 세로)
  [(x, y) => [x, y], 0], [(x, y) => [-x, y], FH], [(x, y) => [x, -y], FV], [(x, y) => [-x, -y], FH | FV],
  [(x, y) => [y, x], FD], [(x, y) => [-y, x], FD | FH], [(x, y) => [y, -x], FD | FV], [(x, y) => [-y, -x], FD | FH | FV],
];
const maskOf = (has, x, y) => NB.reduce((m, [dx, dy], k) => m | (has(x + dx, y + dy) ? 1 << k : 0), 0);
function xfMask(m, f) {
  let r = 0;
  NB.forEach(([dx, dy], k) => { if (m & (1 << k)) { const [nx, ny] = f(dx, dy); r |= 1 << NB.findIndex(([a, b]) => a === nx && b === ny); } });
  return r;
}
function learn(name, pick = () => true) {
  const data = OL[name], count = new Map();
  const has = (x, y) => x < 0 || y < 0 || x >= W0 || y >= H0 ? true : data[I0(x, y)] > 0 && pick(x, y);
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
    const g = data[I0(x, y)];
    if (!g || !pick(x, y)) continue;
    const m = maskOf(has, x, y);
    if (!count.has(m)) count.set(m, new Map());
    const c = count.get(m); c.set(g, (c.get(g) ?? 0) + 1);
  }
  const table = new Map(); // 대상 모양 → [gid, 깃발, 원래 모양]
  for (const [fi, [f, flag]] of XF.entries()) {
    for (const [m, c] of count) {
      const best = [...c].sort((a, b) => b[1] - a[1]);
      const target = xfMask(m, f);
      if (table.has(target) && table.get(target)[3] <= fi) continue;
      // 같은 모양 칸이 여러 그림이면 그중 둘을 번갈아 쓴다(밋밋함 방지)
      table.set(target, [best.map((b) => b[0]), flag, m, fi]);
    }
  }
  return table;
}
const W8 = [4, 1, 4, 1, 4, 1, 4, 1];
function apply(name, table, cells, layerName = name) {
  const set = new Set(cells.map(([x, y]) => I(x, y)));
  const has = (x, y) => !inMap(x, y) || set.has(I(x, y));
  const keys = [...table.keys()];
  for (const i of set) {
    const x = i % W, y = (i / W) | 0, m = maskOf(has, x, y);
    let hit = table.get(m);
    if (!hit) {
      let bd = 1e9;
      for (const k of keys) {
        let d = 0;
        for (let b = 0; b < 8; b++) if (((k ^ m) >> b) & 1) d += W8[b];
        if (d < bd) { bd = d; hit = table.get(k); }
      }
    }
    const gids = hit[0];
    L[layerName][i] = (gids[(x * 7 + y * 13) % Math.min(gids.length, 2)] | hit[1]) >>> 0;
  }
}
const oldShore = new Int32Array(H0);
for (let y = 0; y < H0; y++) { let b = W0; while (b && OL[LAYER.water][I0(b - 1, y)]) b--; oldShore[y] = b; }
const T_DIRT = learn(LAYER.dirt, (x, y) => !OL[LAYER.court][I0(x, y)]);
const T_FIELD = learn(LAYER.field);
const T_RIVER = learn(LAYER.water, (x, y) => x >= oldShore[y]);
const T_COURT = learn(LAYER.court);

// ───────────────────────── 옛 지도 덩어리 옮기기 ─────────────────────────
function compAt(data, x, y, W_ = W0, H_ = H0) { // 4방향 연결 덩어리 칸 목록
  const start = y * W_ + x;
  if (!data[start]) return [];
  const seen = new Set([start]), q = [start];
  for (let h = 0; h < q.length; h++) {
    const c = q[h], cx = c % W_, cy = (c / W_) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, n = ny * W_ + nx;
      if (nx >= 0 && ny >= 0 && nx < W_ && ny < H_ && data[n] && !seen.has(n)) { seen.add(n); q.push(n); }
    }
  }
  return q;
}
const bboxOf = (cells, W_ = W0) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (const c of cells) { const x = c % W_, y = (c / W_) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
};
// 옛 건물 덩어리 (문 → 덩어리)
const oldStruct = OL[LAYER.struct];
const doorComp = new Map(), doorCompCells = new Set();
for (const o of oldObjects.filter((o) => o.type === 'door')) {
  let cells = [];
  for (let dy = 0; dy <= 2 && !cells.length; dy++) cells = compAt(oldStruct, o.x, o.y - dy);
  doorComp.set(o.name, cells);
  cells.forEach((c) => doorCompCells.add(c));
}
const FOREST_GID0 = setGid('숲과 꽃밭');
const isTallFlora = (g) => { const t = (g & 0x1fffffff) - FOREST_GID0; return t >= 0 && t < 62 * 34 && Math.floor(t / 62) >= 15; };
/** 옛 지도 사각형을 새 자리로 옮긴다 (건물 덩어리·키 큰 나무는 빼고) */
function copyOldRect(r, nx, ny, layers = [LAYER.court, LAYER.dirt, LAYER.prop, LAYER.flora, LAYER.crop, LAYER.struct, LAYER.grass]) {
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const o = I0(r.x + x, r.y + y), n = I(nx + x, ny + y);
    if (!inMap(nx + x, ny + y)) continue;
    for (const name of layers) {
      const g = OL[name][o];
      if (!g) continue;
      if (name === LAYER.struct && doorCompCells.has(o)) continue;
      if (name === LAYER.flora && isTallFlora(g)) continue;
      L[name][n] = g;
    }
    used[n] = 1;
  }
}

// ───────────────────────── 건물 ─────────────────────────
/** 옛 건물 도장: 그림 칸과 문 위치(덩어리 왼쪽 위 기준) */
function oldBuilding(name) {
  const cells = doorComp.get(name);
  if (!cells?.length) throw new Error('옛 건물 확인: ' + name);
  const b = bboxOf(cells), d = oldObj(name);
  return { name, w: b.w, h: b.h, door: [d.x - b.x, d.y - b.y], sub: [d.px % T, d.py % T], kind: 'old', old: b,
    stamp(ox, oy) { for (const c of cells) { const x = c % W0, y = (c / W0) | 0; L[LAYER.struct][I(ox + x - b.x, oy + y - b.y)] = oldStruct[c]; } } };
}
/** 그림 r 안에서 본체와 이어지지 않은 작은 조각(가장 큰 덩어리의 15% 미만)을 지운 새 그림. 사각 범위에 딸려 온 남의 굴뚝·돌 조각이 홀로 떠 보이지 않게 한다 */
function mainPart(im, r) {
  const out = new PNG({ width: r.w, height: r.h }), lab = new Int32Array(r.w * r.h).fill(-1), sizes = [];
  const A = (x, y) => im.data[((r.y + y) * im.width + r.x + x) * 4 + 3] > 40;
  for (let i = 0; i < r.w * r.h; i++) {
    if (lab[i] >= 0 || !A(i % r.w, (i / r.w) | 0)) continue;
    const id = sizes.length, q = [i]; lab[i] = id;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], x = c % r.w, y = (c / r.w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, n = ny * r.w + nx;
        if (nx >= 0 && ny >= 0 && nx < r.w && ny < r.h && lab[n] < 0 && A(nx, ny)) { lab[n] = id; q.push(n); }
      }
    }
    sizes.push(q.length);
  }
  const big = Math.max(0, ...sizes) * 0.15;
  for (let i = 0; i < r.w * r.h; i++) if (lab[i] >= 0 && sizes[lab[i]] >= big) {
    const s = ((r.y + ((i / r.w) | 0)) * im.width + r.x + (i % r.w)) * 4;
    for (let c = 0; c < 4; c++) out.data[i * 4 + c] = im.data[s + c];
  }
  return out;
}
/** 그림 건물: 그림의 불투명 칸이 건물 덩어리가 되고, 아래 줄 가운데가 문이다 */
function artBuilding(name, im0, r0, opt = {}) {
  const im = mainPart(im0, r0), r = { x: 0, y: 0, w: r0.w, h: r0.h };
  const w = Math.ceil(r.w / T), h = Math.ceil(r.h / T);
  const solid = new Uint8Array(w * h);
  for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
    let n = 0;
    for (let y = cy * T; y < cy * T + T && y < r.h; y++) for (let x = cx * T; x < cx * T + T && x < r.w; x++) if (im.data[((r.y + y) * im.width + r.x + x) * 4 + 3] > 40) n++;
    solid[cy * w + cx] = n >= (opt.minPx ?? 14) ? 1 : 0;
  }
  // 바깥과 이어지지 않는 빈 칸(구멍)은 막는다
  const out = new Uint8Array(w * h), q = [];
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) if (!solid[y * w + x]) { out[y * w + x] = 1; q.push(y * w + x); }
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) if (!solid[y * w + x] && !out[y * w + x]) { out[y * w + x] = 1; q.push(y * w + x); }
  for (let k = 0; k < q.length; k++) {
    const c = q[k], x = c % w, y = (c / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, n = ny * w + nx;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && !solid[n] && !out[n]) { out[n] = 1; q.push(n); }
    }
  }
  for (let k = 0; k < w * h; k++) if (!out[k]) solid[k] = 1;
  // 문: 가장 아래 줄에서 가운데에 가장 가까운 칸 (오른쪽·왼쪽·위 칸이 모두 건물이어야 안쪽이 생긴다)
  let door = null;
  for (let y = h - 1; y >= 2 && !door; y--) {
    const xs = [];
    for (let x = 1; x < w - 1; x++) if (solid[y * w + x] && solid[(y - 1) * w + x] && solid[(y - 1) * w + x - 1] && solid[(y - 1) * w + x + 1] && solid[(y - 2) * w + x]) xs.push(x);
    if (xs.length) {
      const want = opt.doorX ?? (w - 1) / 2;
      const x = xs.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
      if (Math.abs(x - want) > (opt.doorTol ?? Infinity)) continue; // 가운데 현관에서 먼 곁채 문은 건너뛴다
      door = [x, y];
      for (let yy = y + 1; yy < h; yy++) solid[yy * w + x] = 0; // 문 아래 칸은 비운다
    }
  }
  if (!door) throw new Error('그림 건물 문 자리 없음: ' + name);
  return { name, w, h, door, sub: [4, 4], kind: 'art',
    stamp(ox, oy) {
      paint('solid', im, r, ox, oy);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid[y * w + x]) forceSolid[I(ox + x, oy + y)] = 1;
    } };
}
/** 장식용 그림 덩어리(문 없음): 불투명 칸을 막는다 */
function artBlock(layer, im, r, tx, ty, minPx = 14) {
  paint(layer, im, r, tx, ty);
  const w = Math.ceil(r.w / T), h = Math.ceil(r.h / T);
  for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
    let n = 0;
    for (let y = cy * T; y < cy * T + T && y < r.h; y++) for (let x = cx * T; x < cx * T + T && x < r.w; x++) if (im.data[((r.y + y) * im.width + r.x + x) * 4 + 3] > 40) n++;
    if (n >= minPx && (layer === 'solid' || layer === 'prop')) (layer === 'solid' ? forceSolid : forceProp)[I(tx + cx, ty + cy)] = 1;
    if (n) used[I(tx + cx, ty + cy)] = 1;
  }
}
/** 그림에서 투명한 곳 없이 꽉 찬 size×size 조각을 찾는다 (바닥 반복용) */
function patch(im, size = 64, near = [im.width / 2, im.height / 2]) {
  let best = null, bd = 1e18;
  for (let y = 0; y + size <= im.height; y += 4) for (let x = 0; x + size <= im.width; x += 4) {
    let ok = true;
    for (let j = 0; j < size && ok; j += 2) for (let i = 0; i < size; i += 2) if (im.data[((y + j) * im.width + x + i) * 4 + 3] < 255) { ok = false; break; }
    const d = (x - near[0]) ** 2 + (y - near[1]) ** 2;
    if (ok && d < bd) { bd = d; best = { x, y, w: size, h: size }; }
  }
  if (!best) throw new Error('꽉 찬 바닥 조각이 없다');
  return best;
}
/** 그림에서 떨어진 덩어리(건물 하나하나)를 찾는다 */
function blobs(im, minW = 40, minH = 40) {
  const S = 4, w = Math.ceil(im.width / S), h = Math.ceil(im.height / S), on = new Uint8Array(w * h);
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 40) on[((y / S) | 0) * w + ((x / S) | 0)] = 1;
  const seen = new Uint8Array(w * h), out = [];
  for (let i = 0; i < w * h; i++) {
    if (!on[i] || seen[i]) continue;
    const q = [i]; seen[i] = 1; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], x = c % w, y = (c / w) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, n = ny * w + nx;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && on[n] && !seen[n]) { seen[n] = 1; q.push(n); }
      }
    }
    const r = { x: x0 * S, y: y0 * S, w: (x1 - x0 + 1) * S, h: (y1 - y0 + 1) * S };
    if (r.w >= minW && r.h >= minH) out.push(r);
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

// ───────────────────────── 그림 출처 ─────────────────────────
const MC = 'Minifantasy_Medieval_City_v1.1/Minifantasy_Medieval_City_Assets/Premade/Premade_Exterior/Separate_Layers';
const MCW = stack(MC, ['Premade_Exterior_e-city_walls.png', 'Premade_Exterior_d-props_on_city_walls.png']);
const MC_HOUSES = stack(MC, ['Premade_Exterior_m-walls_1.png', 'Premade_Exterior_l-stairs_and_terraces_1.png',
  'Premade_Exterior_k-walls_2.png', 'Premade_Exterior_j-stairs_and_terraces_2.png', 'Premade_Exterior_h-roof.png', 'Premade_Exterior_g-turrets_and_annexes.png',
  'Premade_Exterior_f-chimneys.png']);
const MC_GROUND = img(join(MC, 'Premade_Exterior_o-floor.png'));
// 성 밖: Forgotten Plains 갈라진 암반 바닥·돌기둥 폐허, 나무 부두(낚시 잔교), 채석장 용광로
const FPA = 'Minifantasy_ForgottenPlains_v3.6_Commercial_Version/Minifantasy_ForgottenPlains_Assets';
const FP_TILES = img(join(FPA, 'Tileset/Minifantasy_ForgottenPlainsTiles.png'));
const FP_MOCK = img(join(FPA, 'Minifantasy_ForgottenPlainsMockup.png'), 10);
const DOCKS = img('Minifantasy_Ships And Docks v1.1/Minifantasy_ShipsAndDocks_Assets/Tileset/Docks/Docks.png');
const FURNACE = img('Minifantasy_CraftingAndProfessions_v1.0/Minifantasy_CraftingAndProfessions_Assets/Crafting_Professions/Blacksmith/Furnace/Minifantasy_CraftingAndProfessionsFurnaceWorking.png');
/** 풀빛(초록이 가장 센) 픽셀을 빼고 옮긴다: 모형도(mockup)에서 폐허만 오려 낼 때 */
const notGrass = (r, g, b) => !(g > r + 12 && g > b + 12);
function cutout(src, r, keep) {
  const o = new PNG({ width: r.w, height: r.h });
  over(o, src, r.x, r.y, r.w, r.h, 0, 0, (R, G, B) => keep(R, G, B));
  return o;
}
const WZ = 'Minifantasy_Wizards_Academy_v1.0/Minifantasy_Wizards_Academy_Assets/Premade/Premade_Exterior/Separate_Layers';
const WZ_HOUSE = stack(WZ, ['c-wall_shadows.png', 'j-walls.png', 'i-roof.png', 'h-doors.png', 'g-railing.png', 'e-props_1.png', 'd-props_2.png']);
const CS = 'Minifantasy_CastlesAndStrongholds_v.2.0/Minifantasy_CastlesAndStrongholds_Assets/Premades/Outdoor/Separate Layers';
const CS_ALL = stack(CS, ['Premades_a-shadows.png', 'Premades_g-walls b.png', 'Premades_f-towersb.png', 'Premades_e-homagetower.png', 'Premades_d-walls.png', 'Premades_c-towers f.png', 'Premades_b-stairs.png']);
const MS = 'Minifantasy_Mountain_Stronghold_v1.0/Minifantasy_Mountain_Stronghold_Assets/Premade/Premade_Exterior/_Separate_Layers';
const MS_GROUND = stack(MS, ['Premade_Exterior_l-bg.png', 'Premade_Exterior_a-shadows.png', 'Premade_Exterior_c-stairs.png', 'Premade_Exterior_g-bridges.png']);
const MS_SOLID = stack(MS, ['Premade_Exterior_k-jagged_cliffs.png', 'Premade_Exterior_j-snow_1.png', 'Premade_Exterior_i-structures_built_into_cliffs.png',
  'Premade_Exterior_f-battlements_and_rooftops.png', 'Premade_Exterior_e-snow_2.png', 'Premade_Exterior_d-doors_windows.png']);
const MS_PROPS = img(join(MS, 'Premade_Exterior_h-props.png'));
// 북쪽 눈 지대 (초안: 눈 덮인 바위산·채석장): Icy Wilderness 눈 바닥·눈 덮인 소나무·바위
const ICY = 'Minifantasy_IcyWilderness_v1.0/Minifantasy_IcyWilderness_Assets';
const ICY_TILES = img(join(ICY, 'Tileset/Minifantasy_IcyWildernessAllTiles.png'));
const ICY_PINES = stack(join(ICY, 'Props/Pine_Trees'), ['Minifantasy_IcyWildernessPineTreesShadows.png', 'Minifantasy_IcyWildernessPineTrees.png']);
const ICY_PROPS = stack(join(ICY, 'Props'), ['Minifantasy_IcyWildernessPropsShadows.png', 'Minifantasy_IcyWildernessProps.png']);
/** 풀빛(초록) 픽셀을 밝기에 맞춰 눈빛으로 바꾼 새 그림. 바위·성벽·나무 기둥은 그대로 */
function snowify(im) {
  const o = new PNG({ width: im.width, height: im.height });
  im.data.copy(o.data);
  for (let i = 0; i < o.data.length; i += 4) {
    const r = o.data[i], gg = o.data[i + 1], b = o.data[i + 2];
    if (!o.data[i + 3] || !(gg > r + 10 && gg > b + 6)) continue;
    const l = Math.min(1, (r * 0.3 + gg * 0.59 + b * 0.11) / 170);
    o.data[i] = Math.round(196 + 52 * l); o.data[i + 1] = Math.round(214 + 38 * l); o.data[i + 2] = Math.round(226 + 28 * l);
  }
  return o;
}
// 요새 아래 검은 낭떠러지는 초안처럼 물길로 채운다 (Icy Wilderness 물 타일)
const ICY_WATER = patch(ICY_TILES, 16, [190, 36]);
function voidToWater(im) {
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    const i = (y * im.width + x) * 4;
    if (!im.data[i + 3] || im.data[i] + im.data[i + 1] + im.data[i + 2] > 30) continue;
    const s = ((ICY_WATER.y + (y % ICY_WATER.h)) * ICY_TILES.width + ICY_WATER.x + (x % ICY_WATER.w)) * 4;
    for (let c = 0; c < 4; c++) im.data[i + c] = ICY_TILES.data[s + c];
  }
  return im;
}
function blackToClear(im) { for (let i = 0; i < im.data.length; i += 4) if (im.data[i] + im.data[i + 1] + im.data[i + 2] <= 30) im.data[i + 3] = 0; return im; }
const MS_GROUND_S = blackToClear(snowify(MS_GROUND)), MS_SOLID_S = voidToWater(snowify(MS_SOLID)), MS_PROPS_S = snowify(MS_PROPS);
const TW = img('Minifantasy_Towers_v1.0/Towers/Meadow_Towers_Mockup.png', 10);
const RAIL = img('Minifantasy_Trains_v1.0/Minifantasy_Trains_Assets/_Railways/Railway/Railway.png');
const TRAIN = img('Minifantasy_Trains_v1.0/Minifantasy_Trains_Assets/Steam Trains/__Premades/Premades.png');
const WARP = 'Minifantasy_Warp_Lands_v1.0/Minifantasy_ Warp_Lands_Assets/Premade/_Separate_Layers';
const WARP_PROPS = stack(WARP, ['Premade_i-rifts.png', 'Premade_d-props.png'], img(join(WARP, 'Premade_d-props.png')).width > 3000 ? 10 : 1);

// ───────────────────────── 1. 바탕 풀밭 ─────────────────────────
const grassCount = new Map();
for (const g of OL[LAYER.grass]) if (g) grassCount.set(g, (grassCount.get(g) ?? 0) + 1);
const grassTop = [...grassCount].sort((a, b) => b[1] - a[1]);
const grassTotal = grassTop.reduce((a, b) => a + b[1], 0);
const GRASS = []; { let acc = 0; for (const [g, n] of grassTop) { if (acc > grassTotal * 0.85) break; GRASS.push(...Array(Math.max(1, Math.round(n / grassTop[0][1] * 8))).fill(g)); acc += n; } }
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const ox = 12 + ((x * 7 + (y >> 3) * 31) % (W0 - 24)), oy = 6 + ((y * 5 + (x >> 3) * 17) % (H0 - 12));
  L[LAYER.grass][I(x, y)] = GRASS[(((x * 73856093) ^ (y * 19349663)) >>> 0) % GRASS.length]; void ox; void oy;
}

// ───────────────────────── 2. 성곽 (팔각형) ─────────────────────────
// 모서리 K칸을 비스듬히 잘라낸 팔각형. 대각선 성벽 조각이 없으므로 가로 성벽 토막을 계단처럼 엇갈려 잇는다.
// 성 크기(성벽 바깥 테두리). 북쪽 절반(영주 성 38칸 + 광장 윗변)은 줄일 수 없어 남쪽과 양옆을 줄인다
const TOWN_W = Number(process.env.TW ?? 168), TOWN_H = Number(process.env.TH ?? 160);
const CX = Number(process.env.CX ?? 150); // 성 가운데 x (영주 성·광장·남문이 이 줄에 선다)
const WL = Number(process.env.WL ?? 76), WR = TOWN_W - WL; // 가운데 줄에서 서쪽·동쪽 성벽까지 (동쪽에 장터가 붙어 더 넓다)
const TOWN = { x0: CX - WL, x1: CX + WR, top: 44, bottom: 44 + TOWN_H }; // 성벽 바깥 테두리
const IN = { x0: TOWN.x0 + 5, x1: TOWN.x1 - 4, y0: TOWN.top + 9, y1: TOWN.bottom - 2 }; // 성 안 (x1·y1 미포함)
const K = 16, STEP = 4; // 모서리를 잘라낸 길이, 계단 한 칸
const P_HSEG = { x: 64, y: 424, w: 16, h: 64 }, P_HSEG2 = { x: 112, y: 424, w: 16, h: 64 };
const P_CTOWER = { x: 24, y: 416, w: 40, h: 80 }, P_GATE = { x: 280, y: 376, w: 128, h: 120 };
const P_VSEG = { x: 32, y: 96, w: 24, h: 16 }, P_STOWER = { x: 24, y: 128, w: 40, h: 80 };
const GATE_N = { x: CX - 40 }, GATE_S = { x: CX - 8 }, GATE_SIDE_Y = TOWN.top + 76; // 옆 성문 틈: GATE_SIDE_Y..+8
/** 성 안(팔각형) 칸인가. 모서리 대각선과 성벽 두께를 뺀다 */
function inTown(x, y) {
  if (x < IN.x0 || x >= IN.x1 || y < IN.y0 || y >= IN.y1) return false;
  const l = x - TOWN.x0, r = TOWN.x1 - x, t = y - TOWN.top, b = TOWN.bottom - y;
  return l + t >= K + 10 && r + t >= K + 10 && l + b >= K + 4 && r + b >= K + 4;
}
function hSeg(x, y) { artBlock('solid', MCW, (x / 2) % 5 === 0 ? P_HSEG2 : P_HSEG, x, y); }
function hWall(topY, gateX) {
  for (let x = TOWN.x0 + K; x < TOWN.x1 - K; x += 2) {
    if (x + 2 > gateX && x < gateX + 16) continue;
    hSeg(x, topY);
  }
  artBlock('solid', MCW, P_GATE, gateX, topY - 6);
  const pass = gateX + 6;
  for (let y = topY - 6; y < topY + 9; y++) for (let x = pass; x < pass + 3; x++) { forceSolid[I(x, y)] = 0; }
  movePixels('solid', 'decor', pass, topY - 6, 3, 15);
  for (const tx of [TOWN.x0 + K + 22, TOWN.x1 - K - 26]) if (Math.abs(tx - gateX) > 18) artBlock('solid', MCW, P_CTOWER, tx, topY - 1);
  return pass;
}
function vWall(x) {
  for (let y = TOWN.top + K - 2; y < TOWN.bottom - K + 4; y += 2) {
    if (y + 2 > GATE_SIDE_Y && y < GATE_SIDE_Y + 9) continue;
    artBlock('solid', MCW, P_VSEG, x + 1, y);
  }
  for (const ty of [GATE_SIDE_Y - 10, GATE_SIDE_Y + 9, TOWN.top + K + 14, TOWN.bottom - K - 18]) artBlock('solid', MCW, P_STOWER, x, ty);
}
/** 모서리 계단 성벽. dx·dy = 모서리 쪽 방향(-1 왼쪽/위, +1 오른쪽/아래) */
function diagWall(dx, dy) {
  const n = K / STEP;
  for (let s = 0; s < n; s++) {
    const x = dx < 0 ? TOWN.x0 + s * STEP : TOWN.x1 - (s + 1) * STEP;
    const y = dy < 0 ? TOWN.top + K - (s + 1) * STEP : TOWN.bottom - K + s * STEP;
    for (let k = 0; k < STEP; k += 2) hSeg(x + k, y);
  }
  // 꺾이는 자리마다 망루
  const tx = dx < 0 ? TOWN.x0 + K - 3 : TOWN.x1 - K - 2, ty = dy < 0 ? TOWN.top - 1 : TOWN.bottom - 1;
  artBlock('solid', MCW, P_CTOWER, tx, ty);
  artBlock('solid', MCW, P_CTOWER, dx < 0 ? TOWN.x0 : TOWN.x1 - 4, dy < 0 ? TOWN.top + K - 9 : TOWN.bottom - K - 5);
}
vWall(TOWN.x0); vWall(TOWN.x1 - 4);
for (const dx of [-1, 1]) for (const dy of [-1, 1]) diagWall(dx, dy);
const passN = hWall(TOWN.top, GATE_N.x), passS = hWall(TOWN.bottom, GATE_S.x);
// 성벽 둘레와 잘려 나간 모서리 바깥은 아무것도 놓지 않는다
for (let y = TOWN.top - 6; y < TOWN.bottom + 9; y++) for (let x = TOWN.x0; x <= TOWN.x1; x++) if (!inTown(x, y)) used[I(x, y)] = 1;

// ───────────────────────── 3. 성 안 ─────────────────────────
const objects = []; // {name,type,x,y,(w,h)} 픽셀 좌표
const obj = (name, type, tx, ty, sub = [4, 4]) => objects.push({ name, type, x: tx * T + sub[0], y: ty * T + sub[1] });
const roadCells = new Set(), courtCells = new Set(), fieldCells = new Set(), waterCells = new Set();
/** 흙길이 초록 풀 테두리 없이 가운데 그림만 쓰는 바닥 구역 (눈 지대) */
const snowZones = [];
const road = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inMap(x + i, y + j)) roadCells.add(I(x + i, y + j)); };
/** 성 안 길: 그 구역 바닥 그림(돌길·흙·아스팔트)을 깔고, 굽고 나서 '광장과 뜰'에 같은 조각을 얹어 길(ROAD)로 만든다 */
const streetCells = new Set();
/** 큰길(돌길). 집 문에서 큰길로 잇는 골목은 streetCells에만 들어가 흙길로 깐다 (초안: 큰길은 돌, 집 앞 골목은 흙) */
const mainStreet = new Set();
const street = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inMap(x + i, y + j)) { streetCells.add(I(x + i, y + j)); mainStreet.add(I(x + i, y + j)); } };
/** 건물·축사 터·새터·밭이 실제로 차지한 칸 (골목 찾기에서 피한다) */
const occ = new Uint8Array(W * H);
const occupy = (x, y, w, h, v = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inMap(x + i, y + j)) occ[I(x + i, y + j)] = v; };
const doorFronts = [];
const placedAt = {}; // 건물 이름 → 놓인 자리 (대장간 앞 용광로·모루 자리 찾기용)
function placeBuilding(b, ox, oy) {
  placedAt[b.name] = { x: ox, y: oy, w: b.w, h: b.h };
  if (process.env.PLACES) console.log('놓음', b.name, ox, oy, `${b.w}×${b.h}`, '문', ox + b.door[0], oy + b.door[1]);
  b.stamp(ox, oy);
  mark(ox - 1, oy - 1, b.w + 2, b.h + 2);
  occupy(ox, oy, b.w, b.h);
  const dx = ox + b.door[0], dy = oy + b.door[1];
  obj(b.name, 'door', dx, dy, b.sub);
  doorFronts.push([dx, dy + 1]);
  if (!inTown(dx, dy + 1)) road(dx, dy + 1, 1, 2);
  return { x: ox, y: oy, dx, dy };
}

// 옛 광장(분수·수반·천막)과 장터 거리를 통째로 옮긴다
const sq = oldObj('심판과 축제 광장'), mk = oldObj('장터');
const sqBox = bboxOf(compAt(OL[LAYER.court], sq.x, sq.y)), mkBox = bboxOf(compAt(OL[LAYER.court], mk.x, mk.y));
const AVE_Y = GATE_SIDE_Y + 3;
const PLAZA = { x: CX - (sqBox.w >> 1), y: AVE_Y - 26 };
copyOldRect(sqBox, PLAZA.x, PLAZA.y);
occupy(PLAZA.x, PLAZA.y, sqBox.w, sqBox.h, 2);
// 옛 광장 사각형의 귀퉁이(여관 서쪽 등)는 풀밭과 옛 흙길뿐이다. 광장 바닥에서 2칸 넘게 떨어진 칸은 비워 건물 자리로 쓴다
{
  const floor = new Set(compAt(OL[LAYER.court], sq.x, sq.y).map((c) => I(PLAZA.x + (c % W0) - sqBox.x, PLAZA.y + ((c / W0) | 0) - sqBox.y)));
  for (let y = PLAZA.y; y < PLAZA.y + sqBox.h; y++) for (let x = PLAZA.x; x < PLAZA.x + sqBox.w; x++) {
    let near = false;
    for (let j = -2; j <= 2 && !near; j++) for (let i = -2; i <= 2; i++) if (floor.has(I(x + i, y + j))) { near = true; break; }
    if (near) continue;
    const n = I(x, y);
    for (const name of [LAYER.court, LAYER.dirt, LAYER.prop, LAYER.flora, LAYER.crop, LAYER.struct]) L[name][n] = 0;
    occ[n] = 0; used[n] = 0;
  }
}
obj('심판과 축제 광장', 'square', PLAZA.x + sq.x - sqBox.x, PLAZA.y + sq.y - sqBox.y);
const plazaR = { x: PLAZA.x, y: PLAZA.y, w: sqBox.w, h: sqBox.h };
console.log('광장', plazaR, '장터 거리', mkBox);
const MARKET = { x: plazaR.x + plazaR.w + 2, y: AVE_Y + 4 };
copyOldRect(mkBox, MARKET.x, MARKET.y);
occupy(MARKET.x, MARKET.y, mkBox.w, mkBox.h, 2);
// 옮겨 온 광장·장터 사각형 귀퉁이에 잘린 채 딸려 온 옛 흙길(바닥 뜰 밖)은 모서리가 뜯긴 깨진 바닥처럼 보이므로 지운다
for (const [box, nx, ny] of [[sqBox, PLAZA.x, PLAZA.y], [mkBox, MARKET.x, MARKET.y]]) {
  for (let y = ny; y < ny + box.h; y++) for (let x = nx; x < nx + box.w; x++) if (!L[LAYER.court][I(x, y)]) L[LAYER.dirt][I(x, y)] = 0;
}
obj('장터', 'market', MARKET.x + mk.x - mkBox.x, MARKET.y + mk.y - mkBox.y);
// 중앙 여관: 옛 지도처럼 광장 바로 아래(남쪽 변). 옮겨 온 광장 덩어리 안에 여관 자리와 앞마당 뜰이 그대로 남아 있으므로
// 옛 상대 위치에 놓으면 광장 ─ 여관 앞마당 ─ 남문 길이 한 허브로 이어진다
const innB = oldBuilding('중앙 여관');
const INN = { x: PLAZA.x + innB.old.x - sqBox.x, y: PLAZA.y + innB.old.y - sqBox.y };
placeBuilding(innB, INN.x, INN.y);

// 큰길: 서문 ─ 광장 ─ 동문(3칸), 북문 ─ 큰길, 광장 ─ 남문, 남쪽 가로길
street(IN.x0, AVE_Y, plazaR.x - IN.x0 + 1, 3);
street(plazaR.x + plazaR.w - 1, AVE_Y, IN.x1 - plazaR.x - plazaR.w + 1, 3);
road(TOWN.x0 - 1, AVE_Y, IN.x0 - TOWN.x0 + 1, 3); road(IN.x1, AVE_Y, TOWN.x1 - IN.x1 + 2, 3);
street(passN, IN.y0, 3, AVE_Y - IN.y0); road(passN, TOWN.top - 6, 3, IN.y0 - TOWN.top + 6);
street(passS, plazaR.y + plazaR.h - 1, 3, IN.y1 - plazaR.y - plazaR.h + 1); road(passS, IN.y1, 3, TOWN.bottom + 9 - IN.y1);
street(MARKET.x - 2, AVE_Y + 3, 2, mkBox.h + 1);
const PLAZA_B = plazaR.y + plazaR.h; // 광장(여관 앞마당 포함) 아래 변 바로 아래 줄
const SOUTH_Y = PLAZA_B + Number(process.env.SOUTH_GAP ?? 16); // 남쪽 가로길
street(IN.x0 + 6, SOUTH_Y, IN.x1 - IN.x0 - 12, 2);
// 여관 앞마당 동쪽 끝에서 남쪽 가로길 동편으로 내려가는 연결길 (중세 동편이 여관 앞마당을 거쳐 광장으로 간다)
const INN_LINK_X = INN.x + innB.w;
street(INN_LINK_X, PLAZA_B, 2, SOUTH_Y - PLAZA_B);
// 현대 거리를 서쪽으로 늘이고, 광장 동쪽 어귀로 곧장 내려오는 연결길을 낸다 (큰길 북쪽 가장자리는 아래에서 산울타리로 막는다)
// 현대 거리는 마법사 저택(35칸 높이) 아래를 비우고 지난다
const MODERN_LINK_X = plazaR.x + plazaR.w + 1, MODERN_Y = IN.y0 + 39;
street(MODERN_LINK_X, MODERN_Y, IN.x1 - MODERN_LINK_X, 2);
street(MODERN_LINK_X, MODERN_Y + 2, 2, AVE_Y - MODERN_Y - 2);
for (const i of streetCells) used[i] = 1;

// 구역 경계 줄: 예전엔 산울타리로 막았지만 지금은 그리지도 막지도 않는다. 건물이 이 줄을 피하는 배치만 남긴다.
// 서부·중세 서편·중세 동편·장터 동쪽 사이의 풀밭 틈과 성벽 안쪽 우회 길을 끊어, 구역을 건너는 걸음이
// 광장 ─ 여관 앞마당 ─ 남문 길 허브를 지나게 한다. 건물·새터·축사 터·골목보다 먼저 깔아 모두 이 줄을 피한다
const HEDGE = 5; // occ 값: 산울타리
function hedge(x0, y0, x1, y1) { // 가로 또는 세로 한 줄 (끝 칸 포함). 성벽 그림 칸만 건너뛴다
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    // 성벽 그림과 성 안(inTown) 사이에 한 칸짜리 빈 틈이 있어 그대로 두면 성벽을 따라 돌아가는 길이 된다. 성벽 칸까지 잇는다
    const i = I(x, y);
    if (x < TOWN.x0 || x > TOWN.x1 || y > TOWN.bottom || forceSolid[i]) continue;
    // 산울타리 그림·막힘은 없앴다(풀밭 그대로, 걸을 수 있음). 자리만 비워 두어 건물 배치는 예전과 같다
    streetCells.delete(i);
    occ[i] = HEDGE; used[i] = 1;
  }
}
const WEST_HEDGE_Y = PLAZA_B + 1, EAST_HEDGE_Y = PLAZA_B - 3;
hedge(TOWN.x0, WEST_HEDGE_Y, passS - 1, WEST_HEDGE_Y); // 서부 구역 | 중세 서편 (서쪽 성벽 ~ 남문 길 앞)
hedge(passS + 3, PLAZA_B, passS + 3, TOWN.bottom); // 남문 길 | 중세 동편 (남쪽 가로길 직통도 끊는다)
hedge(plazaR.x + plazaR.w, EAST_HEDGE_Y, TOWN.x1, EAST_HEDGE_Y); // 장터 동쪽 | 중세 동편 (동쪽 성벽까지)
// 동·서 큰길 양옆: 성문 쪽 가장자리를 막고 광장 어귀만 연다. 큰길을 가로질러 구역을 건너는 대신 광장 어귀로 모인다
hedge(TOWN.x0, AVE_Y - 1, passN - 1, AVE_Y - 1); // 바이킹 | 큰길 (바이킹 골목은 북문 길로 나간다)
hedge(passN + 3, TOWN.top, passN + 3, AVE_Y - 2); // 북문 길 | 영주 성 앞뜰 (바이킹 쪽이 성 앞뜰로 돌아 현대 구역으로 새지 않게)
hedge(passN + 3, AVE_Y - 1, plazaR.x - 1, AVE_Y - 1); // 성 앞뜰 서쪽 끝 | 큰길 (앞뜰은 광장 북쪽으로만 드나든다)
hedge(TOWN.x0, AVE_Y + 3, plazaR.x - 5, AVE_Y + 3); // 서부 윗줄 | 큰길 (광장 서쪽 어귀 4칸만 연다)
hedge(MODERN_LINK_X + 2, AVE_Y - 1, TOWN.x1, AVE_Y - 1); // 현대 | 큰길 (현대 연결길만 연다)
hedge(MARKET.x, AVE_Y + 3, TOWN.x1, AVE_Y + 3); // 장터·장터 동쪽 | 큰길 (장터 거리만 연다)

// 구역: 성 안은 모두 Medieval City 한 양식(풀밭에 돌길). 구역 사각형은 구역 이름·장식 뿌리기에만 쓴다
const westR = { x0: IN.x0, y0: AVE_Y + 3, x1: plazaR.x - 1, y1: WEST_HEDGE_Y };
const modernR = { x0: plazaR.x + plazaR.w - 2, y0: IN.y0, x1: IN.x1, y1: AVE_Y };

// 그림 건물 준비: 2층 반목조 연립주택(Medieval City) 조각. 1·2번(첨탑 큰 저택)은 너무 커서 쓰지 않는다
const mc = blobs(MC_HOUSES, 56, 40);
console.log('조각 수 — 중세', mc.length);
const pickBlob = (list, i) => list[i % list.length];
/** 중세 연립주택 그림 건물 (k = mc 조각 번호) */
const MCB = (name, k) => artBuilding(name, MC_HOUSES, pickBlob(mc, k));
const CS_PRE = img('Minifantasy_CastlesAndStrongholds_v.2.0/Minifantasy_CastlesAndStrongholds_Assets/Premades/Outdoor/Premades.png');
const castleR = blobs(CS_PRE, 200, 200).filter((r) => r.x < 340).sort((a, b) => b.w * b.h - a.w * a.h)[0];
const wizR = blobs(WZ_HOUSE, 120, 120).sort((a, b) => b.w * b.h - a.w * a.h)[0];
if (process.argv.includes('--blobs')) { for (const [n, l] of Object.entries({ mc })) console.log(n, l.map((r, i) => i + ':' + r.x + ',' + r.y + ' ' + r.w + 'x' + r.h).join('  ')); console.log('castle', castleR, 'wiz', wizR); process.exit(0); }

// 가축 있는 집은 오른쪽에 축사 터(9칸)를 비운다 (village/livestock.ts가 그 자리에 축사를 세운다)
const BARN_HOUSES = new Set(['과수원지기 집', '주인공 집', '농가', '남문 농가', '골목 서쪽 집', '남쪽 이층집', '재봉사 집']);
const lots = [];
/** (hx, hy) 근처에서 건물이 들어갈 가장 가까운 빈자리를 찾아 놓는다. 둘레 1칸과 문 앞 2칸까지 비어 있어야 한다 */
/** 건물·축사 터·새터 사이 최소 골목 폭 */
const GAP = 3;
/** 은신처(나무꾼 집)의 버려진 밭 자리: 게임(map.ts abandonedFields)이 문에서 (5,3)·(12,8) 떨어진 풀밭에 6×4·5×4 묵은 밭을 깐다.
 *  문 오른쪽 아래 15×12칸을 비워 두어 묵은 밭이 남의 문 앞 골목을 막지 않게 한다 */
const fallowOf = (b, x, y) => ({ x: x + b.door[0] + 4, y: y + b.door[1] + 2, w: 15, h: 12 });
function fit(b, hx, hy, extra = BARN_HOUSES.has(b.name) ? 9 : 0, gap = GAP, tight = false) {
  const ok = (x, y) => {
    if (b.fallow) {
      const r = fallowOf(b, x, y);
      for (let j = -1; j <= r.h; j++) for (let i = -1; i <= r.w; i++) {
        const X = r.x + i, Y = r.y + j;
        if (!inTown(X, Y) || occ[I(X, Y)] || streetCells.has(I(X, Y)) || used[I(X, Y)]) return false;
      }
    }
    for (let j = -gap; j < b.h + gap; j++) for (let i = -gap; i < b.w + extra + gap; i++) {
      const v = inMap(x + i, y + j) ? occ[I(x + i, y + j)] : 0;
      if (v === 1 || v === 3) return false;
    }
    for (let j = -1; j <= b.h + 1; j++) for (let i = -1; i <= b.w + extra; i++) {
      const X = x + i, Y = y + j;
      if (!inTown(X, Y) || occ[I(X, Y)]) return false;
      if (streetCells.has(I(X, Y)) && !(b.field ? j < 0 || j >= b.h || i < 0 || i >= b.w : j >= b.h && i >= 0 && i < b.w)) return false; // 길은 문 앞(아래)에서만 닿아도 된다
      if (used[I(X, Y)] && !streetCells.has(I(X, Y)) && !(tight && (j < 0 || j > b.h || i < 0 || i >= b.w + extra))) return false;
    }
    return true;
  };
  for (let r = 0; r < 60; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = hx + dx, y = hy + dy;
    if (!ok(x, y)) continue;
    if (b.lot) { lots.push({ x, y, w: b.w, h: b.h }); occupy(x, y, b.w, b.h, 3); mark(x, y, b.w, b.h); doorFronts.push([x + (b.w >> 1), y + b.h]); return; }
    if (b.field) { for (let j = b.top; j < b.h; j++) for (let i = 0; i < b.w; i++) fieldCells.add(I(x + i, y + j)); occupy(x, y, b.w, b.h, 4); mark(x - 1, y - 1, b.w + 2, b.h + 2); doorFronts.push([x + (b.w >> 1), y + b.h]); return; }
    placeBuilding(b, x, y);
    if (b.fallow) { const r = fallowOf(b, x, y); occupy(r.x, r.y, r.w, r.h, 3); mark(r.x, r.y, r.w, r.h); }
    if (extra) { occupy(x + b.w + 1, y + b.h - 6, extra - 2, 6, 3); mark(x + b.w + 1, y + b.h - 6, extra - 2, 6); }
    return;
  }
  if (process.env.SOFT) { console.log(`!! 자리 없음: ${b.name} (${b.w}×${b.h}) 근처 ${hx},${hy}`); return; }
  throw new Error(`자리 없음: ${b.name} (${b.w}×${b.h}) 근처 ${hx},${hy}`);
}
/** 옛 초가·풍차 건물 자리를 Medieval City 2층 반목조 연립주택으로 바꾼다. 옛 건물 너비에 가장 가까운 조각을 고르되,
 *  너비가 비슷한 조각(빨강·청록·보라 지붕)을 돌려 가며 써서 이웃집 지붕 색이 겹치지 않게 한다 */
const ROOF_K = [0, 3, 5, 9, 10, 11, 6, 7, 8];
let roofTurn = 0;
const O = (n) => {
  const o = oldBuilding(n);
  const tw = (k) => Math.ceil(pickBlob(mc, k).w / T);
  const best = Math.min(...ROOF_K.map((k) => Math.abs(tw(k) - o.w)));
  const near = ROOF_K.filter((k) => Math.abs(tw(k) - o.w) <= best + 1);
  const k = near[roofTurn++ % near.length];
  return MCB(n, n === '무상 학교' ? 6 : k); // 학교는 책상 여섯 개(문 위 두 줄 ±2칸)가 들어가는 11×10 조각
};
const lot = () => ({ lot: true, w: 7, h: 6, name: '새터 부지' });
/** 성안 밭. top칸만큼 윗줄은 풀밭으로 비워 둔다(집 문에서 내려온 길과 밭 사이 한 칸 띄우기) */
const field = (w, h, top = 0) => ({ field: true, w, h, top, name: '성안 밭' });

// 북쪽 가운데: 영주 성(Castles & Strongholds 완성 성채: 해자·안쪽 성벽·네 망루·본성) — 마을 회관
const keep = artBuilding('마을 회관', CS_PRE, castleR, { doorTol: 3 });
const keepX = CX - (keep.w >> 1), keepY = IN.y0;
const kp = placeBuilding(keep, keepX, keepY);
street(kp.dx - 1, kp.dy + 1, 3, plazaR.y - kp.dy);
for (let y = kp.dy + 1; y < plazaR.y; y++) for (let x = kp.dx - 1; x <= kp.dx + 1; x++) used[I(x, y)] = 1;
obj('영주 저택 지하 계단', 'stairs', kp.dx + 4, kp.dy - 7);
// 오른쪽: 보랏빛 첨탑의 마법사 저택
const wiz = artBuilding('마법사 저택', WZ_HOUSE, wizR, { doorTol: 3 });
fit(wiz, keepX + keep.w + 2, IN.y0, 0, 1); // 영주 성 바로 오른쪽에 붙인다
// 영주 성 | 마법사 저택·현대 거리: 성 앞뜰 풀밭이 동쪽 현대 연결길로 새지 않게 북쪽 성벽 ~ 광장 위 변까지 막는다
hedge(keepX + keep.w, TOWN.top, keepX + keep.w, plazaR.y - 1);

// 건물 자리: [건물, 바라는 왼쪽 위]. 큰 것부터 놓는다. 좌표는 옛 416×340 성(가운데 x 208, 큰길 y 157, 성 안 183×165칸) 기준이고
// at()이 새 성 크기에 맞춰 줄인다. 실제 자리는 fit()이 그 둘레에서 GAP을 지키는 가장 가까운 빈자리를 찾는다
const SX = (IN.x1 - IN.x0) / 183, SYN = (AVE_Y - IN.y0) / 70, SYS = (IN.y1 - AVE_Y) / 95;
const at = (x, y) => [CX + Math.round((x - 208) * SX), y < 157 ? AVE_Y + Math.round((y - 157) * SYN) : AVE_Y + Math.round((y - 157) * SYS)];
const plan = [
  // 북서 구역 + 학교 언덕 (북문 서쪽)
  [MCB('목욕탕', 4), 126, 104], [O('기둥의 집'), 146, 96], [MCB('낚시꾼의 집', 3), 160, 98],
  [O('철의 기사 집'), 146, 114], [O('서쪽 교실'), 158, 120], [O('경비 초소'), 179, 100],
  [Object.assign(MCB('나무꾼 집', 9), { fallow: true }), 121, 130], [MCB('약초꾼의 집', 10), 132, 132],
  // 북동 구역(옛 현대 거리 자리, 지금은 중세 연립주택)
  [O('무상 학교'), 233, 130], [O('학교 도서관'), 252, 136],
  [MCB('비행선 매표소', 5), 264, 92], [MCB('직물점', 8), 274, 96],
  [MCB('꽃집', 11), 284, 104], [O('정거장 창고'), 274, 126], [O('정거장 숙소'), 286, 128], [O('씨앗 가게'), 274, 141], [O('강둑집'), 288, 142],
];
// 서부·중세 구역은 새 성의 기준선에 맞춘 자리(새 좌표)를 직접 준다.
//   서부 윗줄: 큰길 산울타리 아래. 중세 A줄: 광장 아래 변 산울타리 아래 ~ 남쪽 가로길 위. 중세 B줄: 남쪽 가로길 아래
const WX = IN.x0 + 1, ROW_A = PLAZA_B + 3, ROW_B = SOUTH_Y + 3, EX0 = passS + 5, EX1 = IN.x1 - 1;
const heroB = O('주인공 집');
const placeNew = [
  // 서쪽 공방 거리: 공방 셋은 3칸 골목을 두고 앞벽(아래 줄)을 2칸씩 엇갈린다
  [MCB('대장간', 6), WX, AVE_Y + 5], [MCB('교역소', 0), WX + 13, AVE_Y + 7], [O('잡화점'), WX + 26, AVE_Y + 5],
  // 광장 남서 귀퉁이(여관 서쪽): 찻집과 약초 온실
  [O('호숫가 찻집'), PLAZA.x + 2, PLAZA_B - 22], [O('약초 온실'), PLAZA.x + 2, PLAZA_B - 11],
  // 중세 서편 A줄: 축사 있는 농가 셋 (주인공 집은 오른쪽 축사 터, 문 앞(아래) 가로길 건너 성안 밭)
  [heroB, WX, ROW_A], [field(14, 6, 1), WX + heroB.door[0] - 7, SOUTH_Y + 3], [O('과수원지기 집'), WX + 24, ROW_A], [O('농가'), WX + 48, ROW_A],
  // 중세 동편 A줄: 광장·여관 바로 아래 반목조 거리
  [O('골목 동쪽 집'), EX0, ROW_A], [MCB('의원', 7), INN_LINK_X + 3, ROW_A - 2], [MCB('빵집', 0), INN_LINK_X + 17, ROW_A - 2],
  [O('재봉사 집'), INN_LINK_X + 31, ROW_A - 2], [O('도자기점'), INN_LINK_X + 52, ROW_A - 2],
  // B줄 (남쪽 가로길 아래): 서편은 주인공 밭 · 공방 둘 · 목수 · 방앗간, 동편은 공동 식당 · 이층집 · 가게들
  [MCB('수레 공방', 9), WX + 18, ROW_B], [MCB('서쪽 공방', 10), WX + 31, ROW_B],
  [O('목수의 집'), WX + 44, ROW_B], [O('방앗간'), WX + 58, ROW_B],
  [MCB('공동 식당', 4), EX0, ROW_B], [MCB('남쪽 이층집', 8), EX0 + 16, ROW_B],
  [O('창고지기의 집'), EX0 + 40, ROW_B], [O('강변 식당'), EX0 + 52, ROW_B], [O('씨앗 저장고'), EX0 + 67, ROW_B], [O('보온석 창고'), EX1 - 9, ROW_A],
  [MCB('가죽 공방', 11), WX + 14, ROW_B + 17], [O('남문 농가'), WX + 26, ROW_B + 16], [O('골목 서쪽 집'), WX + 47, ROW_B + 16],
  // 새터 부지: 중세 동편 맨 아랫줄 여섯, 광장 남서 귀퉁이 하나, 중세 서편 아래 하나
  ...[0, 1, 2, 3, 4, 5].map((k) => [lot(), EX0 + k * 10, IN.y1 - 8]), [lot(), PLAZA.x + 2, PLAZA_B - 8], [lot(), WX + 4, IN.y1 - 10],
  [field(12, 5), EX1 - 14, ROW_B + 16], // 성안 밭 둘째 (남는 자리)
  // 약초 온실 바로 서쪽 틈(수레 공방과 온실 사이 11칸): 의수상점. 다른 건물 자리를 밀어내지 않게 맨 마지막에 놓고,
  // 양옆 골목을 1칸만 남기고 끼운다(gap 0, tight: 이웃 건물 둘레 여백 칸에 닿아도 된다)
  [MCB('의수상점', 3), PLAZA.x - 22, PLAZA_B + 3, 0, true],
];
for (const [b, hx, hy] of plan) fit(b, ...at(hx, hy));
for (const [b, hx, hy, gap, tight] of placeNew) fit(b, hx, hy, undefined, gap, tight);

// 문·새터·밭 앞에서 가장 가까운 길까지 골목을 낸다 (건물·축사 터·밭을 피해 가장 짧게)
const unreached = [];
function alley([sx, sy]) {
  if (occ[I(sx, sy)] === 2) return; // 광장·장터 뜰 위의 문(중앙 여관)은 이미 길 위다
  // 그림 아래쪽 투명 여백이 건물 칸으로 잡혀 문 앞을 덮으면, 여백을 벗어날 때까지 곧장 내려가며 길을 깐다
  while (inTown(sx, sy + 1) && occ[I(sx, sy + 1)] === 1 && occ[I(sx, sy)] === 1) {
    streetCells.add(I(sx, sy)); used[I(sx, sy)] = 1; sy++;
  }
  if (occ[I(sx, sy)] === 1 && inTown(sx, sy + 1) && !occ[I(sx, sy + 1)]) { streetCells.add(I(sx, sy)); used[I(sx, sy)] = 1; sy++; }
  const s = I(sx, sy);
  const prev = new Int32Array(W * H).fill(-1), q = [s];
  prev[s] = s;
  let hit = -1;
  for (let h = 0; h < q.length && hit < 0; h++) {
    const c = q[h], x = c % W, y = (c / W) | 0;
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const nx = x + dx, ny = y + dy, n = I(nx, ny);
      if (!inTown(nx, ny) || prev[n] >= 0 || occ[n]) continue;
      prev[n] = c;
      if (streetCells.has(n) && c !== s) { hit = n; break; }
      q.push(n);
    }
  }
  if (hit < 0) { console.log(`!! 길에 닿지 않는 문: ${sx},${sy}`); unreached.push([sx, sy]); return; }
  for (let c = prev[hit]; c !== s; c = prev[c]) { streetCells.add(c); used[c] = 1; }
  streetCells.add(s); used[s] = 1;
}
for (const d of doorFronts) if (inTown(...d)) alley(d);
if (unreached.length) throw new Error(`길에 닿지 않는 문 ${unreached.length}곳`);
// 옛 건물은 문 표식이 그림 아래로 1~2칸 떨어져 있고, 게임(map.ts room)은 문을 그 위 건물 그림 맨 아래 칸으로 올린다.
// 그 사이 칸도 길로 깔아 실제 문 바로 앞 한 칸이 늘 ROAD가 되게 한다 (골목을 다 낸 뒤라 골목 찾기에는 끼어들지 않는다)
for (const o of objects.filter((o) => o.type === 'door')) {
  const dx = Math.floor(o.x / T), dy = Math.floor(o.y / T);
  let top = dy;
  for (let k = 0; k <= 2; k++) if (L[LAYER.struct][I(dx, dy - k)] || forceSolid[I(dx, dy - k)]) { top = dy - k; break; }
  for (let y = top + 1; y <= dy + 1; y++) if (inTown(dx, y) && occ[I(dx, y)] !== 2) { streetCells.add(I(dx, y)); used[I(dx, y)] = 1; }
}
// 골목은 두 칸 폭으로 넓힌다 (빈 칸일 때만)
for (const i of [...streetCells]) {
  const x = i % W, y = (i / W) | 0;
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const n = I(x + dx, y + dy);
    if (inTown(x + dx, y + dy) && !occ[n] && !used[n]) { streetCells.add(n); used[n] = 1; }
  }
}

// 오른쪽·아래가 막혀 한 칸으로 남은 골목은 반대쪽으로라도 한 칸 더 넓힌다 (주인공 움막 앞 길 등).
// 건물 사이 여백(used)과 은신처 묵은 밭 예약 가장자리(occ 3, 게임은 그 안쪽 한 칸 뒤부터 밭을 깐다)는 써도 된다
for (const i of [...streetCells]) {
  const x = i % W, y = (i / W) | 0;
  const S_ = (X, Y) => streetCells.has(I(X, Y));
  const vert = (S_(x, y - 1) || S_(x, y + 1)) && !S_(x - 1, y) && !S_(x + 1, y);
  const horz = (S_(x - 1, y) || S_(x + 1, y)) && !S_(x, y - 1) && !S_(x, y + 1);
  const sides = vert ? [[-1, 0], [1, 0]] : horz ? [[0, -1], [0, 1]] : [];
  for (const [dx, dy] of sides) {
    const n = I(x + dx, y + dy);
    if (inTown(x + dx, y + dy) && (!occ[n] || occ[n] === 3) && !fieldCells.has(n)) { streetCells.add(n); used[n] = 1; break; }
  }
}

// 성 안 장식: 가로등·화분·통·수레(구역별 소품), 정원, 나무는 아래 숲 단계에서
const MC_IPROPS = img(join(MC, 'Premade_Exterior_i-props.png'));
const decorFree = (x, y) => inTown(x, y) && !used[I(x, y)] && !occ[I(x, y)] && !streetCells.has(I(x, y));
function sprinkle(src, list, r, n, sd, needStreet = true) {
  let q = sd;
  const rn = () => ((q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let k = 0; k < n * 30 && n > 0; k++) {
    const b = list[Math.floor(rn() * list.length)], w = Math.ceil(b.w / T), h = Math.ceil(b.h / T);
    const tx = Math.floor(r.x0 + rn() * (r.x1 - r.x0 - w)), ty = Math.floor(r.y0 + rn() * (r.y1 - r.y0 - h));
    let free = true, nearStreet = false;
    for (let y = -1; y <= h && free; y++) for (let x = -1; x <= w; x++) {
      const X = tx + x, Y = ty + y;
      if (y >= 0 && y < h && x >= 0 && x < w) { if (!decorFree(X, Y)) { free = false; break; } }
      else if (streetCells.has(I(X, Y))) nearStreet = true;
      if (fieldCells.has(I(X, Y))) { free = false; break; }
    }
    if (!free || (needStreet && !nearStreet)) continue;
    artBlock('prop', src, b, tx, ty, 6);
    // 기둥 달린 가로등(높이 24px 이상, 불빛 있음)은 맨 아랫줄(받침)만 막는다. 윗부분은 type walk 오브젝트로 적어
    // 게임(map.ts)이 지나갈 수 있는 칸으로 되돌린다. 그리기는 소품층 그대로라 뒤에 서면 가로등에 가려진다
    if (b.h >= 24 && hasLampLight(src, b)) {
      objects.push({ name: '가로등', type: 'walk', x: tx * T, y: ty * T, w: w * T, h: (h - 1) * T });
      // 맨 아랫줄도 받침 그림이 가장 많이 걸친 한 칸만 막는다 (12px 너비라 두 칸에 걸친다)
      const cnt = [...Array(w)].map((_, cx) => {
        let n = 0;
        for (let y = (h - 1) * T; y < b.h; y++) for (let x = cx * T; x < Math.min(b.w, cx * T + T); x++) if (src.data[((b.y + y) * src.width + b.x + x) * 4 + 3] > 40) n++;
        return n;
      });
      const keep = cnt.indexOf(Math.max(...cnt));
      for (let cx = 0; cx < w; cx++) if (cx !== keep) objects.push({ name: '가로등', type: 'walk', x: (tx + cx) * T, y: (ty + h - 1) * T, w: T, h: T });
    }
    mark(tx - 1, ty - 1, w + 2, h + 2);
    n--;
  }
}
/** 소품 조각 안에 가로등 불빛(밝은 노랑) 픽셀이 있는가 */
const hasLampLight = (im, r) => {
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
    const k = (y * im.width + x) * 4, d = im.data;
    if (d[k + 3] > 200 && d[k] > 230 && d[k + 1] > 140 && d[k + 1] < 190 && d[k + 2] < 40) return true; // 불빛 255,167,0 (꽃의 노랑보다 붉다)
  }
  return false;
};
// 벽에 거는 등(기둥 없이 머리와 받침 팔만 있는 12×16 조각)은 빈터에 세우면 기둥 없는 가로등처럼 보이므로 뺀다.
// 기둥 달린 가로등(12×32)과 화분·통·수레 등은 그대로 쓴다
// 8×8 이하 조각은 벽걸이 등에서 떨어진 받침 팔뿐이라 함께 뺀다
const mcProps = blobs(MC_IPROPS, 6, 6).filter((b) => b.w <= 32 && b.h <= 32 && !(b.w <= 8 && b.h <= 8) && !(b.h < 24 && hasLampLight(MC_IPROPS, b)));
console.log('소품 — 중세', mcProps.length);
// 산울타리 정원 (Medieval City 바닥 가운데의 네모 정원 넷)
const GARDEN = { x: 304, y: 212, w: 124, h: 124 };
const MC_GARDEN = stack(MC, ['Premade_Exterior_o-floor.png', 'Premade_Exterior_n-fences.png', 'Premade_Exterior_i-props.png']);
{
  const gw = Math.ceil(GARDEN.w / T), gh = Math.ceil(GARDEN.h / T);
  let spot = null;
  for (let r = 0; r < 30 && !spot; r++) for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r; dx++) {
    const [gx, gy] = at(190, 190), x = gx + dx, y = gy + dy;
    let ok = true;
    for (let j = -1; j <= gh && ok; j++) for (let i = -1; i <= gw; i++) if (!decorFree(x + i, y + j)) { ok = false; break; }
    if (ok) { spot = [x, y]; break; }
  }
  if (spot) { artBlock('prop', MC_GARDEN, GARDEN, spot[0], spot[1], 20); mark(spot[0] - 1, spot[1] - 1, gw + 2, gh + 2); console.log('정원', spot); }
}
// 서쪽 공방 거리 대장간: 옆마당에 용광로(4×4)와 모루(2×2). 문 앞·골목·남의 건물 둘레는 비우고, 건물 옆 가장 가까운 빈 풀밭에 둔다
{
  const sm = placedAt['대장간'];
  const ANVIL = img('Minifantasy_CraftingAndProfessions_v1.0/Minifantasy_CraftingAndProfessions_Assets/Crafting_Professions/Blacksmith/Anvil/Minifantasy_CraftingAndProfessionsAnvilWork.png');
  const free = (x0, y0, w, h) => {
    for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) {
      const i = I(x, y);
      if (!inTown(x, y) || occ[i] || used[i] || roadCells.has(i) || streetCells.has(i) || courtCells.has(i) || L[LAYER.court][i]) return false;
    }
    return true;
  };
  let spot = null;
  for (let r = 0; r < 8 && !spot; r++) for (const [x, y] of [[sm.x + sm.w + 1 + r, sm.y + sm.h - 4], [sm.x - 7 - r, sm.y + sm.h - 4], [sm.x + sm.w + 1 + r, sm.y + 1], [sm.x - 7 - r, sm.y + 1]]) {
    if (!spot && free(x, y, 6, 4)) spot = [x, y];
  }
  if (spot) {
    artBlock('solid', FURNACE, { x: 0, y: 0, w: 32, h: 32 }, spot[0], spot[1], 20);
    artBlock('solid', ANVIL, { x: 8, y: 10, w: 16, h: 16 }, spot[0] + 4, spot[1] + 2, 20);
    mark(spot[0] - 1, spot[1] - 1, 8, 6);
  }
  console.log('대장간 용광로·모루', spot);
}
sprinkle(MC_IPROPS, mcProps, westR, 22, 3);
sprinkle(MC_IPROPS, mcProps, { x0: IN.x0, y0: IN.y0, x1: passN, y1: AVE_Y }, 20, 5);
sprinkle(MC_IPROPS, mcProps, modernR, 24, 31);
sprinkle(MC_IPROPS, mcProps, { x0: IN.x0, y0: WEST_HEDGE_Y, x1: IN.x1, y1: IN.y1 }, 46, 17);
sprinkle(MC_IPROPS, mcProps, { x0: plazaR.x - 4, y0: IN.y0, x1: plazaR.x + plazaR.w, y1: AVE_Y + 30 }, 6, 21);

// 광장 축제 장터 (Medieval Carnival 모형 장면의 천막·좌판·진열 상자): 광장 윗변 양쪽과 네 귀퉁이에 앉힌다.
// 성에서 내려오는 가운데 길(분수 세로줄 ±4칸)과 분수 둘레, 축제 때 쓰는 천막 자리(render/festivalProps.ts)는 비운다
{
  const CDIR = 'Minifantasy_Medieval_Carnival_v1.1/Minifantasy_Medieval_Carnival_Assets/_Premade Scene/Separate Layers';
  const CARN = stack(CDIR, ['Premade_h-shadows.png', 'Premade_b-attractions.png', 'Premade_c-props.png', 'Premade_d-tents.png', 'Premade_g-propsintents.png']);
  const R = { // 모형 장면 속 그림 자리 (픽셀)
    redTent: { x: 135, y: 72, w: 30, h: 33 }, blueTent: { x: 215, y: 88, w: 26, h: 33 }, sunTent: { x: 167, y: 120, w: 27, h: 33 },
    redStall: { x: 33, y: 81, w: 23, h: 29 }, greenStall: { x: 65, y: 89, w: 31, h: 29 }, lilacStall: { x: 353, y: 74, w: 22, h: 28 },
    skyStall: { x: 105, y: 161, w: 37, h: 32 }, orangeStall: { x: 58, y: 168, w: 37, h: 32 },
    shelf: { x: 36, y: 36, w: 47, h: 45 }, crates1: { x: 269, y: 189, w: 29, h: 12 }, crates2: { x: 301, y: 189, w: 29, h: 12 }, crates3: { x: 333, y: 189, w: 29, h: 12 },
  };
  const fx = plazaR.x + Math.floor(plazaR.w / 2) - 1; // 분수 세로줄
  const hasPx = (tx, ty) => ['prop', 'solid'].some((l) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (C[l].data[((ty * T + y) * PW + tx * T + x) * 4 + 3]) return true; return false; });
  const ok = (tx, ty, w, h) => {
    for (let y = 0; y <= h; y++) for (let x = 0; x < w; x++) { // 아랫줄 한 칸은 비워 앞으로 지나갈 수 있게
      const X = tx + x, Y = ty + y, i = I(X, Y);
      if (!L[LAYER.court][i] || L[LAYER.prop][i] || L[LAYER.struct][i] || hasPx(X, Y) || forceProp[i] || forceSolid[i]) return false;
      if (Math.abs(X - fx) <= 4 || (Y >= AVE_Y - 4 && Y < AVE_Y + 3)) return false; // 가운데 길·큰길 어귀
      if (Math.abs(X - fx) <= 9 && Y >= plazaR.y + 12 && Y <= plazaR.y + 27) return false; // 분수 둘레·축제 천막 자리
    }
    return true;
  };
  const place = (b, x0, y0, x1, y1) => { // (x0,y0)부터 x1 쪽으로, 다음 줄로 훑어 처음 맞는 자리
    const w = Math.ceil(b.w / T), h = Math.ceil(b.h / T), sx = Math.sign(x1 - x0) || 1, sy = Math.sign(y1 - y0) || 1;
    for (let y = y0; sy > 0 ? y <= y1 : y >= y1; y += sy) for (let x = x0; sx > 0 ? x <= x1 : x >= x1; x += sx) if (ok(x, y, w, h)) {
      artBlock('prop', CARN, b, x, y, 12); return [x, y];
    }
    return null;
  };
  const top = plazaR.y + 1, L0 = plazaR.x + 6, R0 = plazaR.x + plazaR.w - 7;
  const P = plazaR, cy = P.y + 18; // 분수 줄
  // 심판 무대(Carnival 타일셋의 나무 무대 72×48)와 윗변 가로질러 건 색 깃발 줄. 깃발은 장식층(걸을 수 있음)이라 길을 막지 않는다
  const CTS = img('Minifantasy_Medieval_Carnival_v1.1/Minifantasy_Medieval_Carnival_Assets/Tileset, Tents And Stalls/Tileset.png');
  const STAGE = { x: 72, y: 56, w: 72, h: 48 };
  const stageAt = (() => { for (let y = top; y <= top + 3; y++) for (let x = fx - 5 - 9; x >= L0; x--) if (ok(x, y, 9, 6)) { artBlock('prop', CTS, STAGE, x, y, 12); return [x, y]; } return null; })();
  for (let x = P.x + 1, k = 0; x + 3 <= P.x + P.w - 1; x += 3, k++) paint('decor', CTS, { x: 56, y: 152 + (k % 6) * 16, w: 24, h: 12 }, x, P.y);
  console.log('심판 무대', stageAt);
  const placed = [
    // 윗변: 왼쪽 붉은 줄무늬 둥근 천막·초록 좌판·붉은 좌판, 오른쪽 푸른 둥근 천막·점술 천막·보라 좌판
    place(R.redTent, fx - 5, top, L0, top + 2), place(R.greenStall, fx - 5, top, L0, top + 3), place(R.redStall, fx - 5, top, L0, top + 3),
    place(R.blueTent, fx + 5, top, R0, top + 2), place(R.lilacStall, fx + 5, top, R0, top + 3),
    // 분수 북쪽 대각선 양옆: 진열 상자
    place(R.crates1, fx - 8, P.y + 9, P.x + 4, P.y + 11), place(R.crates2, fx + 5, P.y + 9, R0, P.y + 11),
    // 양옆 가운데: 왼쪽 나무 진열대·하늘색 긴 좌판, 오른쪽 해무늬 둥근 천막·주황 좌판
    place(R.shelf, P.x + 2, P.y + 9, fx - 10, cy), place(R.skyStall, P.x + 2, P.y + 9, fx - 10, cy + 2),
    place(R.sunTent, P.x + P.w - 6, P.y + 9, fx + 10, cy), place(R.orangeStall, P.x + P.w - 7, P.y + 9, fx + 10, cy + 2),
    place(R.crates3, P.x + 2, cy - 2, fx - 10, cy + 2),
  ];
  console.log('광장 축제 소품', placed.map((p) => p ? p.join(',') : '자리없음').join(' '));
}

objects.push({ name: '영주 성과 마법사 저택', type: 'district', x: keepX * T, y: IN.y0 * T, w: (keep.w + wiz.w + 2) * T, h: (plazaR.y - IN.y0) * T });
objects.push({ name: '북서 구역', type: 'district', x: IN.x0 * T, y: IN.y0 * T, w: (passN - IN.x0) * T, h: (AVE_Y - IN.y0) * T });
objects.push({ name: '북동 구역', type: 'district', x: modernR.x0 * T, y: modernR.y0 * T, w: (modernR.x1 - modernR.x0) * T, h: (modernR.y1 - modernR.y0) * T });
objects.push({ name: '서쪽 공방 거리', type: 'district', x: westR.x0 * T, y: westR.y0 * T, w: (westR.x1 - westR.x0) * T, h: (westR.y1 - westR.y0) * T });
objects.push({ name: '축제 광장 동쪽', type: 'district', x: MARKET.x * T, y: AVE_Y * T, w: (IN.x1 - MARKET.x) * T, h: 26 * T });
objects.push({ name: '중세 구역 서편', type: 'district', x: IN.x0 * T, y: WEST_HEDGE_Y * T, w: (passS - IN.x0) * T, h: (IN.y1 - WEST_HEDGE_Y) * T });
objects.push({ name: '중세 구역 동편', type: 'district', x: (passS + 3) * T, y: EAST_HEDGE_Y * T, w: (IN.x1 - passS - 3) * T, h: (IN.y1 - EAST_HEDGE_Y) * T });


// ───────────────────────── 4. 성 밖 (민가 없음) ─────────────────────────
// 남문 밖 밭: 남문 바로 바깥. 철길은 밭 아래(지도 남쪽 끝)로 돌아간다
const RAIL_Y = H - 5;
const FIELDS = { x0: CX - 62, y0: TOWN.bottom + 11, x1: CX + 64, y1: RAIL_Y - 3 };
for (let fy = FIELDS.y0; fy + 7 <= FIELDS.y1; fy += 9) for (let fx = FIELDS.x0; fx + 16 <= FIELDS.x1; fx += 19) {
  if (Math.abs(fx + 8 - (passS + 1)) < 12) continue;
  for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) fieldCells.add(I(fx + x, fy + y));
  mark(fx - 1, fy - 1, 18, 9);
}
// 밭 사이 3칸 둑에 짚단·볏단(Farm 소품)을 세운다. 둑은 길이 아니라 원래 비어 있던 풀 줄이다
{ const FARM_P = img('Minifantasy_Farm_v3.0/Minifantasy_Farm_Assets/Props/Minifantasy_FarmProps.png');
  const HAY = [{ x: 80, y: 12, w: 24, h: 28 }, { x: 56, y: 8, w: 16, h: 24 }];
  let k = 0;
  for (let fy = FIELDS.y0; fy + 7 <= FIELDS.y1; fy += 9) for (let fx = FIELDS.x0; fx + 16 + 19 <= FIELDS.x1; fx += 19) {
    if (Math.abs(fx + 8 - (passS + 1)) < 12 || Math.abs(fx + 27 - (passS + 1)) < 12) continue;
    const r = HAY[k++ % 2];
    artBlock('prop', FARM_P, r, fx + 16 + (r.w === 16 ? 1 : 0), fy + 1 + (k % 3), 20);
  } }
road(passS, TOWN.bottom + 9, 3, H - TOWN.bottom - 9);
road(FIELDS.x0 - 2, FIELDS.y0 - 2, FIELDS.x1 - FIELDS.x0 + 4, 2);
for (let fy = FIELDS.y0 + 7; fy + 7 <= FIELDS.y1; fy += 9) road(FIELDS.x0 - 2, fy, FIELDS.x1 - FIELDS.x0 + 4, 2);
// 우물(게임은 오브젝트 한 칸 위를 우물 칸으로 쓴다)은 남문 문루 서쪽, 성벽 아래 풀밭 줄에 둔다. 밭 위 길에 바로 붙는다.
// (passS - 4는 문루 그림 안이라 농부가 물 길으러 가지 못하고 길찾기를 매 틱 되풀이했다)
const WELL_AT = [passS - 7, FIELDS.y0 - 2];
obj('집 앞 우물', 'well', ...WELL_AT);
obj('남쪽 농지길', 'exit', passS + 1, H - 1);
objects.push({ name: '남문 밖 밭', type: 'district', x: FIELDS.x0 * T, y: (TOWN.bottom + 9) * T, w: (FIELDS.x1 - FIELDS.x0) * T, h: (RAIL_Y - TOWN.bottom - 9) * T });

// 강: 북동 끝에서 들어와 동쪽 성벽 바로 바깥(철길·기차역 너비만 남기고)을 따라 남쪽으로 흐른다
const RIVER_TOP = 40, RIVER_BEND = 56; // 이 줄들 사이는 동쪽 끝까지 강이다
const riverX0 = (y) => Math.round(TOWN.x1 + 18 + 2 * Math.sin(y / 23));
const riverX1 = (y) => riverX0(y) + 16 + Math.round(3 * Math.sin(y / 17));
const BRIDGE_Y = AVE_Y - 1; // 철교 4칸
for (let y = RIVER_TOP; y < H; y++) {
  const x0 = riverX0(y), x1 = y < RIVER_BEND ? W : riverX1(y);
  for (let x = x0; x < x1; x++) if (y < BRIDGE_Y || y > BRIDGE_Y + 3) waterCells.add(I(x, y));
}
for (let y = RIVER_TOP; y < RIVER_BEND; y++) for (let x = riverX0(y); x < W; x++) mark(x, y, 1, 1);
const eastX = (y) => (y < RIVER_BEND ? W : riverX1(y));
const RX = TOWN.x1 + 13; // 동쪽 철길 (성벽과 강 사이)
// 낚시 잔교 둘: 동문 철교 북쪽, 기차역 앞. 서쪽 기슭에서 강 위로 6칸, 나무 부두(Ships & Docks) 3칸 폭
const DOCK = { x: 48, y: 35, w: 16, h: 24 };
const piers = [];
function pier(name, py, len = 6) {
  const x0 = Math.min(riverX0(py), riverX0(py + 1), riverX0(py + 2)) - 1;
  for (let y = py; y < py + 3; y++) for (let x = x0; x < x0 + len; x++) { waterCells.delete(I(x, y)); courtCells.add(I(x, y)); }
  tilePaint('decor', DOCKS, DOCK, x0, py, len, 3);
  mark(x0, py, len, 3);
  obj(name, 'pier', x0 + len - 1, py + 1);
  piers.push({ x0, y: py, len });
  return x0;
}
const p1 = pier('동문 낚시 잔교', BRIDGE_Y - 9);
road(RX + 2, BRIDGE_Y - 8, p1 - RX - 2, 2); road(RX + 2, BRIDGE_Y - 8, 2, AVE_Y - BRIDGE_Y + 8);
for (const i of waterCells) used[i] = 1;

// 북쪽 산악 요새 (Mountain Stronghold 성채만 잘라 쓴다) + 던전 입구
const MS_CUT = { x: 0, y: 300, w: 488, h: 180 }, MSX = passN - 30, MSY = 0;
artBlock('ground', MS_GROUND_S, MS_CUT, MSX, MSY);
artBlock('solid', MS_SOLID_S, MS_CUT, MSX, MSY);
artBlock('prop', MS_PROPS_S, MS_CUT, MSX, MSY);
objects.push({ name: '산악 요새', type: 'district', x: MSX * T, y: 0, w: 61 * T, h: 36 * T });
obj('북쪽 학교길', 'exit', passN + 1, 0);
road(passN, 0, 3, TOWN.top);
for (let y = 0; y < TOWN.top - 6; y++) for (let x = passN - 1; x < passN + 4; x++) { forceSolid[I(x, y)] = 0; forceProp[I(x, y)] = 0; }
movePixels('solid', 'decor', passN - 1, 0, 5, TOWN.top - 6);
movePixels('prop', 'decor', passN - 1, 0, 5, TOWN.top - 6);
// 성채 아래 아치문(그림 262,398px) 앞에 던전 입구를 두고 북문 길에서 잇는다
const DUNGEON = [MSX + 32, MSY + Math.floor((398 - MS_CUT.y) / T) + 2];
obj('산악 요새 던전 입구', 'dungeon', DUNGEON[0], DUNGEON[1]);
// 북문 초소: 성벽 북문 바로 바깥. 바깥 지대로 나가는 원정대가 모이는 자리 (village/expedition.ts)
obj('북문 초소', 'outpost', passN + 1, TOWN.top - 3);

// 북서: 계단식 절벽 채석장. 갈라진 암반 바닥, 세 단의 바위 턱(경사로로 오르내림), 광차 레일, 용광로
const QUARRY = { x: 0, y: 0, w: MSX, h: TOWN.top + 14 };
const FP_CRACK = { x: 160, y: 48, w: 24, h: 16 }, FP_STONE = { x: 104, y: 56, w: 8, h: 8 }; // 갈라진 황토 암반, 맨 돌바닥
void FP_STONE;
// 눈 바닥: Icy Wilderness 눈 덮인 바위 턱의 윗면(꽉 찬 눈)을 칸 좌표 그대로 이어 붙인다. 산악 요새 그림 자리는 건너뛴다
const SNOW = patch(ICY_TILES, 16, [336, 244]);
const SNOW_X1 = 196, SNOW_Y1 = TOWN.top - 2; // 눈 띠의 동쪽 끝·남쪽 끝
const inFort = (x, y) => x >= MSX && x < MSX + Math.ceil(MS_CUT.w / T) && y >= MSY && y < MSY + Math.ceil(MS_CUT.h / T);
const snowAt = (px, py, w, h) => over(C.ground, ICY_TILES, SNOW.x + (px % SNOW.w), SNOW.y + (py % SNOW.h), w, h, px, py);
for (let y = 0; y < SNOW_Y1 + 4; y++) for (let x = 0; x < SNOW_X1 + 12; x++) {
  const ex = Math.max(0, x - (SNOW_X1 - 6)) / 18, ey = Math.max(0, y - (SNOW_Y1 - 5)) / 9; // 경계 쪽으로 갈수록 듬성듬성
  if (ex <= 0 && ey <= 0) { snowAt(x * T, y * T, T, T); continue; }
  for (let py = y * T; py < y * T + T; py += 2) for (let px = x * T; px < x * T + T; px += 2) {
    const n = h01(px >> 1, py >> 1, 71) * 0.2 + h01(px >> 3, py >> 3, 73) * 0.3 + h01(px >> 5, py >> 5, 72) * 0.5; // 큰 덩이 위주로 (알갱이 소금 무늬가 되지 않게)
    if (n > 1 - Math.max(ex, ey)) continue;
    snowAt(px, py, 2, 2);
  }
}
snowZones.push({ x0: 0, y0: 0, x1: SNOW_X1 + 12, y1: SNOW_Y1 + 4 });
const MS_SOLID_C = blackToClear(snowify(MS_SOLID)); // 바위 턱용: 아래 검은 틈은 물이 아니라 투명으로
const LEDGE_BAND = { x: 8, y: 418, w: 344, h: 38 }; // 바위 절벽 턱 띠 (43×5칸, Mountain Stronghold 아랫단 벼랑 면. 오른쪽 망루 앞에서 자른다)
const H_RAIL = { x: 88, y: 104, w: 16, h: 16 }, V_RAIL = { x: 104, y: 88, w: 16, h: 16 };
const QROAD_Y = TOWN.top - 4; // 채석장 아랫길 (북문 길에서 서쪽으로)
road(4, QROAD_Y, passN - 4, 2);
[[6, 0], [20, 1], [34, 0]].forEach(([ty, k]) => { // 단마다 경사로 자리를 엇갈린다
  const rampX = k ? 10 : QUARRY.w - 16;
  // 바위 턱: Mountain Stronghold 아랫단의 들쭉날쭉한 긴 벼랑 띠(43칸)를 단마다 다른 자리부터 이어 붙인다(짧은 조각 반복 무늬가 보이지 않게)
  const BW = LEDGE_BAND.w / T, runs = [[2, rampX - 1], [rampX + 4, QUARRY.w - 2]];
  for (const [r0, r1] of runs) for (let x = r0; x < r1;) {
    const off = (x + ty * 7 + k * 13) % BW, n = Math.min(BW - off, r1 - x);
    artBlock('solid', MS_SOLID_C, { x: LEDGE_BAND.x + off * T, y: LEDGE_BAND.y, w: n * T, h: LEDGE_BAND.h }, x, ty - 2);
    x += n;
  }
  road(rampX, ty, 3, 4); // 경사로
  for (let x = 2; x < QUARRY.w - 2; x += 2) if (x + 2 <= rampX || x >= rampX + 3) paint('decor', RAIL, H_RAIL, x, ty + 5); // 광차 레일 (단 아래 바닥)
  mark(2, ty + 5, QUARRY.w - 4, 2);
});
for (let y = 12; y < QROAD_Y; y += 2) paint('decor', RAIL, V_RAIL, QUARRY.w - 6, y); // 단을 잇는 세로 레일
mark(QUARRY.w - 6, 12, 2, QROAD_Y - 12);
// 바위 턱 벽에 뚫린 갱도 입구 둘 (Deep Caves 돌 동굴 입구 24×32)
{ const ENT = img('Minifantasy_DeepCaves_v2.0/Minifantasy_DeepCaves_Assets/Tileset/Cave Entrances/Minifantasy_DeepCavesEntrances.png');
  for (const [x, ty] of [[36, 20], [58, 6]]) artBlock('solid', ENT, { x: 88, y: 8, w: 24, h: 32 }, x, ty - 1, 4); }
// 둘째 단 아래 작업 마당: 눈을 걷어낸 흙바닥(Medieval City 흙 마당 그림)에 용광로 둘. 가장자리는 덩이 무늬로 눈과 섞는다
const YARD = { x0: 4, y0: 27, x1: 44, y1: 33 }, YARD_DIRT = { x: 448, y: 248, w: 32, h: 32 };
for (let y = YARD.y0 - 2; y <= YARD.y1 + 1; y++) for (let x = YARD.x0 - 3; x <= YARD.x1 + 3; x++) {
  const e = Math.max((YARD.x0 - x) / 3, (x - YARD.x1) / 3, (YARD.y0 - y) / 2, (y - YARD.y1) / 1.5, 0);
  for (let py = y * T; py < y * T + T; py += 2) for (let px = x * T; px < x * T + T; px += 2) {
    if (e > 0 && h01(px >> 2, py >> 2, 91) * 0.4 + h01(px >> 4, py >> 4, 93) * 0.6 < e) continue;
    over(C.ground, MC_GROUND, YARD_DIRT.x + (px % YARD_DIRT.w), YARD_DIRT.y + (py % YARD_DIRT.h), 2, 2, px, py);
  }
}
mark(YARD.x0, YARD.y0, YARD.x1 - YARD.x0 + 1, YARD.y1 - YARD.y0 + 1); // 마당엔 소나무·바위를 심지 않는다
for (const [fx, fy] of [[QUARRY.w - 12, 28], [10, 28], [18, 28]]) artBlock('solid', FURNACE, { x: 0, y: 0, w: 32, h: 32 }, fx, fy, 20); // 용광로
// 눈 덮인 소나무와 바위를 단 사이 빈 눈밭과 요새 동쪽 눈 띠에 심는다
const PINES = [0, 1, 2].map((k) => ({ x: 72, y: 4 + k * 40, w: 24, h: 40 })).concat([0, 1, 2].map((k) => ({ x: 40, y: 4 + k * 40, w: 24, h: 40 })));
const SNOW_ROCKS = [{ x: 84, y: 32, w: 22, h: 16 }, { x: 108, y: 24, w: 22, h: 24 }, { x: 52, y: 32, w: 12, h: 16 }];
const GREY_ROCKS = recolor(ICY_PROPS, 230, 300, () => 215, 0.12, 0.05); // 보랏빛 바위를 잿빛으로 (벼랑 돌과 맞춘다)
const ICY_GREY = recolor(ICY_TILES, 230, 300, () => 215, 0.12, 0.05);
const MOUNTS = [{ x: 136, y: 176, w: 104, h: 32 }, { x: 56, y: 184, w: 72, h: 24 }, { x: 136, y: 176, w: 104, h: 32 }, { x: 8, y: 192, w: 40, h: 16 }]; // 눈 덮인 산등성이 (세모꼴)
const RIDGE = { x: 0, y: 140, w: 488, h: 44 }; // 눈 덮인 바위 벼랑 띠 (6칸)
for (let x = 0; x < QUARRY.w; x += 61) artBlock('solid', MS_SOLID_S, { ...RIDGE, w: Math.min(RIDGE.w, (QUARRY.w - x) * T) }, x, 0, 12); // 채석장 위 산줄기
scatter('prop', ICY_PINES, PINES, { x0: 1, y0: 1, x1: QUARRY.w - 1, y1: QROAD_Y - 1 }, 40, 401, 0);
scatter('prop', GREY_ROCKS, SNOW_ROCKS, { x0: 1, y0: 1, x1: QUARRY.w - 1, y1: QROAD_Y - 1 }, 14, 409, 0);
mark(QUARRY.x, QUARRY.y, QUARRY.w, QUARRY.h);
objects.push({ name: '북쪽 채석장', type: 'district', x: 0, y: 0, w: QUARRY.w * T, h: QUARRY.h * T });

{ // 산악 요새 동쪽 눈밭: 눈 덮인 소나무가 듬성듬성, 동쪽으로 갈수록 초록 소나무
  const r = { x0: MSX + Math.ceil(MS_CUT.w / T) + 1, y0: 1, x1: SNOW_X1 - 2, y1: TOWN.top - 10 };
  for (let x = r.x0 - 1; x < SNOW_X1 - 14; x += 61) artBlock('solid', MS_SOLID_S, { x: 0, y: 110, w: Math.min(488, (SNOW_X1 - 14 - x) * T), h: 76 }, x, 0, 12); // 요새 동쪽 산줄기
  scatter('solid', ICY_GREY, MOUNTS, { x0: r.x0, y0: 11, x1: r.x1 - 10, y1: 24 }, 5, 431, 1); // 눈 덮인 산등성이
  scatter('prop', ICY_PINES, PINES.slice(0, 3), r, 22, 433, 1);
  scatter('prop', GREY_ROCKS, SNOW_ROCKS, r, 10, 437, 1);
  scatter('prop', ICY_PINES, [0, 1, 2].map((k) => ({ x: 8, y: 4 + k * 40, w: 24, h: 40 })), { x0: SNOW_X1 - 4, y0: 1, x1: SNOW_X1 + 10, y1: TOWN.top - 10 }, 6, 441, 1);
}
{ // 산악 요새 아래 눈밭(요새 그림을 y 480에서 자른 아래): 눈 덮인 소나무·바위·산등성이로 채운다
  const r = { x0: MSX + 1, y0: MSY + Math.ceil(MS_CUT.h / T) + 1, x1: MSX + Math.ceil(MS_CUT.w / T) - 1, y1: TOWN.top - 6 };
  scatter('solid', ICY_GREY, MOUNTS, { ...r, y1: r.y1 - 4 }, 4, 451, 1);
  scatter('prop', ICY_PINES, PINES, r, 26, 453, 1);
  scatter('prop', GREY_ROCKS, SNOW_ROCKS, r, 10, 457, 1);
}
// 북동: 비행선 승강장 (옛 지도 덩어리)
{ const lo = oldObj('비행선 승강장'), r = { x: 205, y: 12, w: 50, h: 36 }, ax = W - r.w - 4, ay = 1;
  copyOldRect(r, ax, ay); mark(ax - 1, ay - 1, r.w + 2, r.h + 2); obj('비행선 승강장', 'landing', ax + lo.x - r.x, ay + lo.y - r.y);
  road(passN + 3, TOWN.top - 8, ax + 20 - passN - 1, 2); road(ax + 20, ay + r.h, 2, TOWN.top - 8 - ay - r.h); }

// 서쪽: Forgotten Plains 갈라진 황토 암반 + 무너진 석조 신전 + 돌기둥 폐허
const RUINS = { x: 0, y: QUARRY.h + 2, w: TOWN.x0 - 6, h: 90 };
void FP_CRACK; // 갈라진 암반 타일 한 장을 반복하면 무늬가 도드라져서 풀밭(바탕 타일) 그대로 둔다
const TS = 'Minifantasy_Temples_And_Shrines_v1.0/Minifantasy_Temples_And_Shrines_Assets/Premade Temples And Shrines/Premades Layers';
const TS_GROUND = stack(TS, ['Premades_k-platform.png', 'Premades_j-floor.png', 'Premades_d-shadows.png']);
const TS_SOLID = stack(TS, ['Premades_i-walls.png', 'Premades_h-props3.png', 'Premades_g-props2.png', 'Premades_e-auxiliary wall.png', 'Premades_c-rooftops.png', 'Premades_b-props 1.png']);
const SHRINE = { x: 8, y: 96, w: 88, h: 124 }, shrineX = 24, shrineY = RUINS.y + 6;
artBlock('ground', TS_GROUND, SHRINE, shrineX, shrineY);
artBlock('solid', TS_SOLID, SHRINE, shrineX, shrineY, 20);
// 돌기둥·무너진 벽 폐허: Forgotten Plains 모형도에서 풀빛을 빼고 오린다
const RUIN_A = cutout(FP_MOCK, { x: 5, y: 0, w: 64, h: 56 }, notGrass), RUIN_B = cutout(FP_MOCK, { x: 166, y: 130, w: 72, h: 80 }, notGrass);
for (const [im, tx, ty] of [[RUIN_A, 4, RUINS.y + 26], [RUIN_B, 46, RUINS.y + 4], [RUIN_A, 40, RUINS.y + 66], [RUIN_B, 4, RUINS.y + 70]])
  if (ty + im.height / T < AVE_Y - 1 || ty > AVE_Y + 3) artBlock('solid', im, { x: 0, y: 0, w: im.width, h: im.height }, tx, ty, 20);
{ // 서쪽 들판 (초안: 초록 들판에 흙길·돌무더기·선돌 몇 개)
  const MOSP = stack('Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Props', ['Props_Shadows.png', 'Props.png']), S = 112 - 224; // 가을 줄(y 236~)에서 여름 줄로
  const at = (r) => ({ ...r, y: r.y + S });
  road(shrineX + 5, QUARRY.h - 18, 2, shrineY - QUARRY.h + 18); // 채석장 아랫길 ─ 신전
  road(8, RUINS.y + 52, shrineX + 5 - 8, 2); road(8, RUINS.y + 52, 2, AVE_Y - RUINS.y - 52); // 들판 고리 흙길
  const R = { x0: 1, y0: RUINS.y + 1, x1: RUINS.w - 1, y1: AVE_Y - 1 };
  scatter('prop', MOSP, [at({ x: 232, y: 264, w: 52, h: 24 })], R, 5, 503, 1); // 돌무더기
  scatter('prop', MOSP, [at({ x: 56, y: 260, w: 16, h: 28 }), at({ x: 80, y: 260, w: 16, h: 28 }), at({ x: 104, y: 260, w: 16, h: 28 })], R, 7, 509, 1); // 선돌
  scatter('prop', MOSP, [at({ x: 208, y: 276, w: 16, h: 12 }), at({ x: 416, y: 268, w: 16, h: 20 }), at({ x: 448, y: 272, w: 16, h: 16 })], R, 26, 521, 0); // 바위·그루터기
  const TUFT = [0, 1, 2, 3].map((k) => at({ x: 560 + k * 16, y: 236, w: 16, h: 16 }));
  for (let y = R.y0; y < R.y1; y++) for (let x = R.x0; x < R.x1; x++) { // 풀 포기
    const i = I(x, y);
    if (roadCells.has(i) || used[i] || h01(x, y, 91) > 0.08) continue;
    paint('decor', MOSP, TUFT[Math.floor(h01(x, y, 93) * TUFT.length)], x, y, { px: -4, py: -6 });
  }
}
// 서쪽 들판은 통째로 막지 않는다 (숲 띠·들판 나무를 심는다). 신전·폐허·바위는 그림 칸이 이미 쓰였다
objects.push({ name: '서쪽 폐허', type: 'district', x: RUINS.x * T, y: RUINS.y * T, w: RUINS.w * T, h: RUINS.h * T });
obj('서쪽 교역로', 'exit', 0, AVE_Y + 1);
road(0, AVE_Y, TOWN.x0 + 1, 3);
for (let x = 0; x <= TOWN.x0; x++) for (let y = AVE_Y; y < AVE_Y + 3; y++) { forceSolid[I(x, y)] = 0; forceProp[I(x, y)] = 0; }
road(shrineX + 5, shrineY + 16, 2, AVE_Y - shrineY - 16); // 신전 앞 ─ 서쪽 교역로

// 남서: 단풍 숲 + 거석 성소(선돌 무리 안이 무덤 터) + 숲속 돌 가마(외곽 소각로)
/** 색상(hue)이 [h0, h1]도 안이고 채도가 minS 이상인 픽셀만 골라 색을 바꾼 새 그림. to(h) = 새 색상, satMul = 채도 배율 (흙·돌·줄기는 그대로) */
function recolor(im, h0, h1, to, satMul = 1, minS = 0.12) {
  const o = new PNG({ width: im.width, height: im.height });
  im.data.copy(o.data);
  for (let i = 0; i < im.data.length; i += 4) {
    const r = im.data[i] / 255, g = im.data[i + 1] / 255, b = im.data[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) continue;
    let s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
    if (h < 0) h += 360;
    if (h < h0 || h > h1 || s < minS) continue;
    h = to(h); s = Math.min(1, s * satMul);
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = ((t % 360) + 360) % 360 / 360; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    o.data[i] = Math.round(f(h + 120) * 255); o.data[i + 1] = Math.round(f(h) * 255); o.data[i + 2] = Math.round(f(h - 120) * 255);
  }
  return o;
}
const GLOOM = { x: 0, y: RUINS.y + RUINS.h, w: TOWN.x0 - 4, h: H - RUINS.y - RUINS.h };
const MOS = 'Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons';
const MOS_PROPS = stack(join(MOS, 'Props'), ['Props_Shadows.png', 'Props.png']);
// 바닥: Meadow of Seasons 가을 모형(Premade_1 왼쪽 아래 4분면)의 띠무늬 풀밭. 물이 없는 232×168px을 칸 좌표 그대로 이어 붙여 이음매가 없다
const MOS_GROUND = img(join(MOS, 'Premade/Premade_1/_Separate_Layers/e-ground.png'));
const AUTUMN_FLOOR = { x: 8, y: 260, w: 232, h: 168 };
const autumnTile = (x, y) => over(C.ground, MOS_GROUND, AUTUMN_FLOOR.x + ((x * T) % AUTUMN_FLOOR.w), AUTUMN_FLOOR.y + ((y * T) % AUTUMN_FLOOR.h), T, T, x * T, y * T);
const BLEND = 4; // 경계 안쪽 몇 칸도 섞는다 (바깥 풀밭이 숲 안으로 조금 스며든다)
for (let y = GLOOM.y; y < H; y++) for (let x = 0; x < GLOOM.w - BLEND; x++) autumnTile(x, y);
// 동쪽 가장자리는 몇 칸에 걸쳐 풀밭과 섞이게 칸을 듬성듬성 칠한다 (성 아래쪽은 더 멀리 번진다)
for (let y = GLOOM.y; y < H; y++) {
  const x0 = GLOOM.w - BLEND, reach = BLEND + (y > TOWN.bottom + 1 ? 9 : Math.max(0, TOWN.x0 - 1 - GLOOM.w));
  for (let py = y * T; py < y * T + T; py += 2) for (let px = x0 * T; px < (x0 + reach) * T; px += 2) { // 2픽셀 알갱이로 흩뿌려 칸 모서리가 드러나지 않게
    const k = (px - x0 * T) / (reach * T);
    if (h01(px >> 1, py >> 1, 5) * 0.6 + h01(px >> 4, py >> 4, 6) * 0.4 > 1 - k) continue;
    over(C.ground, MOS_GROUND, AUTUMN_FLOOR.x + (px % AUTUMN_FLOOR.w), AUTUMN_FLOOR.y + (py % AUTUMN_FLOOR.h), 2, 2, px, py);
  }
}
const CEM = { x: 20, y: GLOOM.y + 46 };
obj('무덤 터', 'grave', CEM.x, CEM.y);
obj('외곽 소각로', 'crematorium', CEM.x + 22, CEM.y - 4);
// 거석 성소: 무덤 터 둘레에 Meadow of Seasons 가을 선돌(키 큰 돌 셋·낮은 돌 넷)을 번갈아 둥글게 세우고,
// 남쪽 입구 양옆에는 가는 돌기둥을 세운다
const TALL_STONES = [{ x: 56, y: 260, w: 16, h: 28 }, { x: 80, y: 260, w: 16, h: 28 }, { x: 104, y: 260, w: 16, h: 28 }];
const LOW_STONES = [0, 1, 2, 3].map((k) => ({ x: 128 + k * 16, y: 268, w: 16, h: 20 }));
const PILLAR = { x: 296, y: 240, w: 8, h: 48 };
const RING = { rx: 12, ry: 9 };
for (let k = 0; k < 16; k++) {
  const a = (k / 16) * Math.PI * 2; // 0 = 동쪽, π/2 = 남쪽
  if (Math.abs(a - Math.PI / 2) < 0.5) continue; // 남쪽 입구 (묘지 길)
  const [im, r] = [MOS_PROPS, k % 2 ? LOW_STONES[(k >> 1) % LOW_STONES.length] : TALL_STONES[(k >> 1) % TALL_STONES.length]];
  const bx = Math.round(CEM.x + Math.cos(a) * RING.rx) - (Math.ceil(r.w / T) >> 1), by = Math.round(CEM.y + Math.sin(a) * RING.ry);
  artBlock('solid', im, r, bx, by - Math.ceil(r.h / T) + 1, 12);
}
for (const dx of [-3, 2]) artBlock('solid', MOS_PROPS, PILLAR, CEM.x + dx, CEM.y + RING.ry - 4, 12);
mark(CEM.x - 14, CEM.y - 16, 29, 28); // 선돌 안쪽과 둘레 길은 무덤 자리로 비워 둔다 (나무 없음)
// 숲속 돌 가마: 소각로 오브젝트 바로 뒤(북쪽)에 앉힌다
artBlock('solid', FURNACE, { x: 0, y: 0, w: 32, h: 32 }, CEM.x + 21, CEM.y - 8, 20);
road(CEM.x + 2, CEM.y + 18, TOWN.x0 - CEM.x - 2, 2);
road(TOWN.x0 - 12, AVE_Y, 2, CEM.y + 18 - AVE_Y);
road(CEM.x + 22, CEM.y - 3, 2, 21); // 소각로 앞마당 ─ 묘지 남쪽 길
// 거석 둘레 흙길(두 칸 폭 타원)과, 그 북쪽 머리에서 서쪽 폐허로 올라가는 오솔길
for (let k = 0; k < 160; k++) {
  const a = (k / 160) * Math.PI * 2, x = Math.round(CEM.x + Math.cos(a) * (RING.rx + 3)), y = Math.round(CEM.y + Math.sin(a) * (RING.ry + 3));
  if (x >= 0) road(x, y, 2, 1);
}
road(CEM.x - 1, GLOOM.y, 2, CEM.y - RING.ry - 3 - GLOOM.y);
// 소각로 앞마당: 가마 뒤(북쪽)와 동쪽에 낮은 돌담(바위 줄), 가마 양옆에 장작더미, 뒤에 그루터기
const yard = { x: CEM.x + 21, y: CEM.y - 8 }; // 가마 왼쪽 위 칸
const ROCK_ROW = { x: 356, y: 272, w: 52, h: 16 };
artBlock('prop', MOS_PROPS, ROCK_ROW, yard.x - 3, yard.y - 3, 10);
artBlock('prop', MOS_PROPS, ROCK_ROW, yard.x + 4, yard.y - 3, 10);
artBlock('prop', MOS_PROPS, ROCK_ROW, yard.x + 7, yard.y + 1, 10);
const LOGS = [0, 1, 2, 3, 4].map((k) => ({ x: 472 + k * 16, y: 280, w: 8, h: 8 }));
[[yard.x - 3, yard.y + 4], [yard.x - 2, yard.y + 5], [yard.x + 5, yard.y + 4], [yard.x + 6, yard.y + 5], [yard.x - 3, yard.y + 7], [yard.x + 5, yard.y + 7]]
  .forEach(([x, y], k) => { paint('decor', MOS_PROPS, LOGS[k % LOGS.length], x, y); paint('decor', MOS_PROPS, LOGS[(k + 2) % LOGS.length], x, y, { px: 4, py: 3 }); });
artBlock('prop', MOS_PROPS, { x: 448, y: 272, w: 16, h: 16 }, yard.x - 4, yard.y, 10); // 그루터기
mark(yard.x - 5, yard.y - 4, 20, 13);
// 무덤 터 ─ 안쪽 울타리 문 ─ 묘지 남쪽 길: 문 칸에 걸린 울타리 그림 조각이 길을 막지 않게 비운다
for (let y = CEM.y + 1; y < CEM.y + 18; y++) { const i = I(CEM.x, y); roadCells.add(i); forceProp[i] = 0; forceSolid[i] = 0; used[i] = 1; }
movePixels('prop', 'decor', CEM.x, CEM.y + 1, 1, 17);
movePixels('solid', 'decor', CEM.x, CEM.y + 1, 1, 17);
objects.push({ name: '단풍 거석 성소', type: 'district', x: GLOOM.x * T, y: GLOOM.y * T, w: GLOOM.w * T, h: GLOOM.h * T });
// 단풍나무: Ancient Forests 가을 숲 소품(황금빛 원본 + 붉게 물든 변종)과 Meadow of Seasons 가을 나무
const AF_AUTUMN = stack('Minifantasy_Ancient_Forests/Minifantasy_Ancient_Forests_Assets/Autumn Forest/Props', ['Props_shadows.png', 'Props_autumn.png']);
// 잎은 색상 15~41도·채도 0.34 이상, 줄기는 채도 0.2 언저리라 채도 0.3으로 가른다
const AF_GOLD = recolor(AF_AUTUMN, 10, 45, (h) => 36 + (h - 28) * 0.6, 1.5, 0.3), AF_RED = recolor(AF_AUTUMN, 10, 45, (h) => h - 24, 1.45, 0.3);
const autumnTrees = blobs(AF_AUTUMN, 24, 40).filter((b) => b.y < 90); // 첫 줄(잎 달린 단풍)만. 둘째 줄은 잎 없는 나무
const MOS_TREES = [{ x: 16, y: 264, w: 24, h: 28 }, { x: 20, y: 296, w: 24, h: 36 }];

function scatter(layer, src, list, r, n, sd, gap = 1) {
  let q = sd;
  const rn = () => ((q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let k = 0; k < n * 4 && n > 0; k++) {
    const b = list[Math.floor(rn() * list.length)], w = Math.ceil(b.w / T), h = Math.ceil(b.h / T);
    const tx = Math.floor(r.x0 + rn() * (r.x1 - r.x0 - w)), ty = Math.floor(r.y0 + rn() * (r.y1 - r.y0 - h));
    let free = true;
    for (let y = -gap; y < h + gap && free; y++) for (let x = -gap; x < w + gap; x++) if (!inMap(tx + x, ty + y) || used[I(tx + x, ty + y)] || roadCells.has(I(tx + x, ty + y)) || waterCells.has(I(tx + x, ty + y))) { free = false; break; }
    if (!free) continue;
    artBlock(layer, src, b, tx, ty, 20);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) used[I(tx + x, ty + y)] = 2;
    n--;
  }
}
const AUTUMN_R = { x0: 0, y0: GLOOM.y + 1, x1: GLOOM.w, y1: RAIL_Y - 1 };
// 흙길 둘레를 몇 픽셀 흙빛으로 번지게 해 가을 바닥과 길 그림의 경계를 무른다 (길 칸 그림은 6. 타일 깔기에서 가운데 그림만 쓴다)
for (let y = GLOOM.y; y < H; y++) for (let x = 0; x < TOWN.x0 - 1; x++) {
  if (roadCells.has(I(x, y))) continue;
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => roadCells.has(I(x + dx, y + dy)));
  for (const [dx, dy] of near) for (let k = 0; k < T; k++) for (let d = 0; d < 4; d++) {
    if (h01(x * T + k, y * T + d, dx * 3 + dy + 9) > 0.75 - d * 0.18) continue;
    const px = dx ? (dx > 0 ? x * T + T - 1 - d : x * T + d) : x * T + k, py = dy ? (dy > 0 ? y * T + T - 1 - d : y * T + d) : y * T + k;
    const o = (py * PW + px) * 4;
    C.ground.data[o] = (C.ground.data[o] + 122) >> 1; C.ground.data[o + 1] = (C.ground.data[o + 1] + 84) >> 1; C.ground.data[o + 2] = (C.ground.data[o + 2] + 52) >> 1;
  }
}
for (let k = 0; k < 16; k++) { // 황금빛·붉은·주황 단풍을 번갈아 촘촘히 심어 한쪽이 자리를 다 차지하지 않게 한다
  scatter('prop', AF_GOLD, autumnTrees, AUTUMN_R, 12, 11 + k * 7, 0);
  scatter('prop', AF_RED, autumnTrees, AUTUMN_R, 10, 13 + k * 7, 0);
  scatter('prop', MOS_PROPS, MOS_TREES, AUTUMN_R, 10, 17 + k * 7, 0);
}
// 바닥 장식(걸을 수 있다): 마른 풀·붉은 풀 포기, 잔돌. 길과 막힌 칸은 피한다
{
  const TUFTS = [0, 1, 2, 3, 4].flatMap((k) => [{ x: 560 + k * 16, y: 236, w: 16, h: 20 }, { x: 560 + k * 16, y: 292, w: 16, h: 20 }, { x: 648 + k * 16, y: 292, w: 16, h: 20 }]);
  const STONES = [{ x: 320, y: 280, w: 32, h: 8 }, { x: 196, y: 272, w: 8, h: 16 }, { x: 208, y: 276, w: 16, h: 12 }];
  for (let y = GLOOM.y; y < RAIL_Y - 1; y++) for (let x = 0; x < GLOOM.w; x++) {
    const i = I(x, y), v = h01(x, y, 41);
    if (roadCells.has(i) || used[i] || v > 0.14) continue;
    const pick = v < 0.03 ? STONES[Math.floor(h01(x, y, 43) * STONES.length)] : TUFTS[Math.floor(h01(x, y, 47) * TUFTS.length)];
    paint('decor', MOS_PROPS, { ...pick, w: Math.min(pick.w, 16), h: Math.min(pick.h, 16), y: pick.y + Math.max(0, pick.h - 16) }, x, y, { px: -4, py: -6 });
  }
}

// 강 건너: 변이 지대(Warp Lands) + 경비 망루
const WP = 'Minifantasy_Warp_Lands_v1.0/Minifantasy_ Warp_Lands_Assets/Premade/_Separate_Layers';
const WARP_GROUND = stack(WP, ['Premade_k-background.png', 'Premade_j-ground.png']), WARP_PATCH = patch(WARP_GROUND, 64);
const WARP_SOLID = stack(WP, ['Premade_h-cliffs.png', 'Premade_g-cliff_rifts.png', 'Premade_e-walls.png']);
const WARP_X = riverX1(RIVER_BEND) + 4;
if (process.argv.includes('--measure')) {
  const sheets = { MC_HOUSES, MC_GROUND, MC_IPROPS, WZ_HOUSE, CS_ALL, MS_SOLID, MS_GROUND, MS_PROPS, FP_MOCK, FP_TILES, DOCKS, FURNACE, RAIL, TRAIN, TW, WARP_GROUND, WARP_SOLID, WARP_PROPS, TS_GROUND, TS_SOLID, ICY_TILES, ICY_PINES, ICY_PROPS };
  for (const [name, im] of Object.entries(sheets)) {
    // 불투명(alpha>40) 영역의 전체 테두리와, 4픽셀 격자로 이은 덩어리(가로·세로 8px 이상) 목록
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const list = blobs(im, 8, 8);
    console.log(`${name} ${im.width}×${im.height} 불투명 ${x0},${y0} ${x1 - x0 + 1}×${y1 - y0 + 1} 덩어리 ${list.length}: ` + list.slice(0, 60).map((r) => `{x:${r.x},y:${r.y},w:${r.w},h:${r.h}}`).join(' '));
  }
  process.exit(0);
}
for (let y = RIVER_BEND; y < H; y++) for (let x = eastX(y); x < W; x++) used[I(x, y)] = 1;
// 바닥: 완성 장면의 새까만 배경을 짙은 보랏빛으로 물들여 깐다 (검은 구멍처럼 보이지 않게)
const WARP_GROUND_V = new PNG({ width: WARP_GROUND.width, height: WARP_GROUND.height });
for (let i = 0; i < WARP_GROUND.data.length; i += 4) {
  const r = WARP_GROUND.data[i], g = WARP_GROUND.data[i + 1], b = WARP_GROUND.data[i + 2];
  const dark = Math.max(r, g, b) < 24;
  WARP_GROUND_V.data[i] = dark ? 30 : r; WARP_GROUND_V.data[i + 1] = dark ? 16 : g; WARP_GROUND_V.data[i + 2] = dark ? 44 : b; WARP_GROUND_V.data[i + 3] = 255;
}
const WARP_PATCH_V = patch(WARP_GROUND_V, 64);
for (let y = RIVER_BEND; y < H; y++) { const x0 = eastX(y) + 1; tilePaint('ground', WARP_GROUND_V, WARP_PATCH_V, x0, y, W - x0, 1); }
// 벼랑·벽·균열·빛나는 웅덩이: 완성 장면(1016×624)을 세 토막으로 잘라 강 건너 전체를 위에서 아래로 채운다.
// 왼쪽 위 미니맵 그림(0~210, 0~140)은 피하고, 철교 끝·망루 둘레는 비워 걸어 들어갈 자리를 남긴다
const WARP_W = (W - WARP_X) * T;
const warpClear = (x, y) => x <= eastX(BRIDGE_Y) + 12 && y >= BRIDGE_Y - 24 && y <= BRIDGE_Y + 7;
function warpCut(im, r, tx, ty) {
  const h = Math.min(r.h, (H - ty) * T), out = new PNG({ width: r.w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < r.w; x++) {
    const X = tx + ((x / T) | 0), Y = ty + ((y / T) | 0);
    if (warpClear(X, Y) || X <= eastX(Y)) continue;
    const s0 = ((r.y + y) * im.width + r.x + x) * 4, d = (y * r.w + x) * 4;
    for (let c = 0; c < 4; c++) out.data[d + c] = im.data[s0 + c];
    // 벽·벼랑 속을 채운 새까만 칸도 바닥과 같은 보랏빛으로
    if (out.data[d + 3] > 40 && Math.max(out.data[d], out.data[d + 1], out.data[d + 2]) < 24) { out.data[d] = 30; out.data[d + 1] = 16; out.data[d + 2] = 44; }
  }
  return out;
}
for (const [cut, ty] of [[{ x: 640, y: 0, w: WARP_W, h: 624 }, RIVER_BEND], [{ x: 300, y: 0, w: WARP_W, h: 624 }, RIVER_BEND + 78], [{ x: 560, y: 300, w: WARP_W, h: 324 }, RIVER_BEND + 156]]) {
  if (ty >= H) continue;
  const sol = warpCut(WARP_SOLID, cut, WARP_X, ty), pr = warpCut(WARP_PROPS, cut, WARP_X, ty);
  artBlock('solid', sol, { x: 0, y: 0, w: sol.width, h: sol.height }, WARP_X, ty);
  artBlock('prop', pr, { x: 0, y: 0, w: pr.width, h: pr.height }, WARP_X, ty);
}
const towerR = { x: 16, y: 120, w: 72, h: 200 };
// 망루 그림에 딸린 풀밭은 지우고 탑만 보랏빛 땅 위에 세운다
const TW_BARE = new PNG({ width: towerR.w, height: towerR.h });
for (let y = 0; y < towerR.h; y++) for (let x = 0; x < towerR.w; x++) {
  const s0 = ((towerR.y + y) * TW.width + towerR.x + x) * 4, d = (y * towerR.w + x) * 4;
  const r = TW.data[s0], g = TW.data[s0 + 1], bl = TW.data[s0 + 2];
  if (g > r + 18 && g > bl + 18) continue;
  for (let c = 0; c < 4; c++) TW_BARE.data[d + c] = TW.data[s0 + c];
}
artBlock('solid', TW_BARE, { x: 0, y: 0, w: towerR.w, h: towerR.h }, eastX(BRIDGE_Y) + 2, BRIDGE_Y - 23);
obj('동쪽 철교', 'exit', eastX(BRIDGE_Y) + 1, BRIDGE_Y + 2);
road(eastX(BRIDGE_Y), BRIDGE_Y, 3, 4);
objects.push({ name: '변이 지대', type: 'district', x: WARP_X * T, y: RIVER_BEND * T, w: (W - WARP_X) * T, h: (H - RIVER_BEND) * T });
objects.push({ name: '미다스 강변', type: 'district', x: (TOWN.x1 + 1) * T, y: RIVER_TOP * T, w: (W - TOWN.x1 - 1) * T, h: (H - RIVER_TOP) * T });

// 철도 (끊김 없이 성벽 밖으로만): 서쪽 암벽 터널 → 남쪽 밭 아래 우회 선로 → 동쪽 성벽 밖 기차역 → 강 철교
for (let x = 0; x < RX + 2; x += 2) paint('decor', RAIL, H_RAIL, x, RAIL_Y);
for (let y = BRIDGE_Y + 1; y < RAIL_Y + 2; y += 2) paint('decor', RAIL, V_RAIL, RX, y);
for (let x = RX; x < eastX(BRIDGE_Y) + 4; x += 2) paint('decor', RAIL, H_RAIL, x, BRIDGE_Y + 1);
mark(0, RAIL_Y, RX + 2, 2); mark(RX, BRIDGE_Y + 1, 2, RAIL_Y - BRIDGE_Y + 1);
for (let x = riverX0(BRIDGE_Y) - 1; x < eastX(BRIDGE_Y) + 1; x++) for (let y = BRIDGE_Y; y < BRIDGE_Y + 4; y++) { courtCells.add(I(x, y)); used[I(x, y)] = 1; }
road(TOWN.x1, AVE_Y, riverX0(AVE_Y) - TOWN.x1, 3);
artBlock('solid', TRAIN, { x: 0, y: 56, w: Math.min(350, TRAIN.width), h: 44 }, RX - 46, RAIL_Y - 4); // 증기 기관차
// 기차역: 동쪽 성벽과 선로 사이의 중세 역사 + 선로 옆 승강장(뜰)
const stB = pickBlob(mc, 3), ST_Y = AVE_Y + 8, stW = Math.ceil(stB.w / T), stH = Math.ceil(stB.h / T);
artBlock('solid', MC_HOUSES, stB, RX - 1 - stW, ST_Y);
for (let y = ST_Y; y < ST_Y + stH + 3; y++) { courtCells.add(I(RX - 1, y)); used[I(RX - 1, y)] = 1; }
road(RX - 1 - stW, ST_Y + stH, stW, 2); road(TOWN.x1 + 1, AVE_Y + 3, 2, ST_Y + stH - AVE_Y - 3);
const p2 = pier('기차역 낚시 잔교', ST_Y + stH + 1);
road(RX, ST_Y + stH + 2, p2 - RX, 1);
objects.push({ name: '동쪽 기차역', type: 'district', x: TOWN.x1 * T, y: (AVE_Y - 10) * T, w: (riverX0(AVE_Y) - TOWN.x1) * T, h: (RAIL_Y - AVE_Y + 6) * T });
// 서쪽 암벽 철도 터널 어귀: 큰 잿빛 바위 더미(Mountain Stronghold 소품) 앞에 풀 덮인 돌 동굴 입구(Deep Caves)를 세운다
{
  const CAVE_ENT = img('Minifantasy_DeepCaves_v2.0/Minifantasy_DeepCaves_Assets/Tileset/Cave Entrances/Minifantasy_DeepCavesEntrances.png');
  artBlock('solid', MS_PROPS, { x: 356, y: 520, w: 64, h: 56 }, 0, RAIL_Y - 9, 20); // 큰 바위 더미
  artBlock('solid', MS_PROPS, { x: 444, y: 544, w: 36, h: 40 }, 7, RAIL_Y - 7, 20);
  artBlock('solid', CAVE_ENT, { x: 56, y: 8, w: 24, h: 32 }, 0, RAIL_Y - 2, 4); // 동굴 입구 (아래 두 줄로 레일이 들어간다)
}
for (let x = 0; x < 8; x++) for (let y = RAIL_Y; y < RAIL_Y + 2; y++) forceSolid[I(x, y)] = 1; // 터널 안은 들어가지 못한다

// ───────────────────────── 5. 숲 (나무 도장) ─────────────────────────
const plains = img('Minifantasy_Plants_&_Foliage_v1.0/Minifantasy_Plants_&_Foliage_Assets/Plains_And_Forests/Forgotten_Plains.png');
const SG = setGid('나무 그림자');
const filled = (tile) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (plains.data[(((Math.floor(tile / 62) * 8 + y) * plains.width) + (tile % 62) * 8 + x) * 4 + 3] > 0) return true; return false; };
const XR = [[0, 17], [18, 29], [30, 37], [38, 45]];
const TRUNKS = [[[9, 23, 210]], [[23, 21, 209], [24, 21, 209], [23, 22, 209], [24, 22, 209]], [[33, 22, 209], [34, 22, 209]], [[40, 22, 209]]];
const TEMPL = [];
for (const [r0, r1] of [[15, 25], [26, 33]]) XR.forEach(([x0, x1], k) => {
  const cells = [];
  for (let y = r0; y <= r1; y++) for (let x = x0; x <= x1; x++) if (filled(y * 62 + x)) cells.push([x - x0, y - r0, y * 62 + x]);
  const trunk = TRUNKS[k].map(([c, r, g]) => [c - x0, r - r0 + (r0 === 26 ? 0 : 0), g]);
  TEMPL.push({ cells, trunk: r0 === 15 ? trunk : TRUNKS[k].map(([c, r, g]) => [c - x0, r + 10 - r0, g]), w: x1 - x0 + 1, h: r1 - r0 + 1, size: k, dry: r0 === 26 });
});
const treeUsed = new Uint8Array(W * H);
const TREE_LAYERS = [LAYER.back, LAYER.mid, LAYER.front, LAYER.flora];
let treeN = 0;
function plantTree(t, ax, ay) {
  for (const [cx, cy] of t.cells) {
    const x = ax + cx, y = ay + cy;
    if (!inMap(x, y) || used[I(x, y)] || treeUsed[I(x, y)] || roadCells.has(I(x, y))) return false;
  }
  const layer = L[TREE_LAYERS[treeN++ % 3]];
  for (const [cx, cy, g] of t.cells) {
    const i = I(ax + cx, ay + cy);
    layer[i] = FOREST_GID0 + g; L[LAYER.shadow][i] = SG + g; treeUsed[i] = 1;
  }
  for (const [cx, cy, g] of t.trunk) L[LAYER.block][I(ax + cx, ay + cy)] = g;
  return true;
}
let seed = 412;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
// 원정 야영지 (RTS Orcs 사냥꾼 야영지: 천막·모닥불·통나무 + Medieval City 짐수레·통): 북문 초소 옆 산악 요새 들머리에 헌터 야영지,
// 동쪽 기차역 아래 철교 쪽 풀밭에 경비대 야영지. 원정대가 모이고 돌아오는 자리(village/expedition.ts)를 그림으로 보여 준다
{
  const CAMP = stack('Minifantasy_RTS_Orcs_v1.0/RTS_Orcs/Buildings/Hunters_Camp', ['Hunters_Camp_shadow.png', 'Hunters_Camp_hunters_camp.png']);
  const CART = { x: 440, y: 264, w: 36, h: 24 }, BARRELS = { x: 596, y: 288, w: 24, h: 24 };
  const anyPx = (tx, ty) => ['prop', 'solid'].some((l) => { for (let y = 0; y < T; y += 2) for (let x = 0; x < T; x += 2) if (C[l].data[((ty * T + y) * PW + tx * T + x) * 4 + 3]) return true; return false; });
  const free = (tx, ty, w, h, allowUsed) => { for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) { const X = tx + x, Y = ty + y, i = I(X, Y);
    if (!inMap(X, Y) || (used[i] && !allowUsed) || roadCells.has(i) || streetCells.has(i) || courtCells.has(i) || fieldCells.has(i) || waterCells.has(i) || L[LAYER.struct][i] || L[LAYER.prop][i] || anyPx(X, Y)) return false; } return true; };
  /** parts = [그림, 자리, 칸 dx, 칸 dy]: 묶음 전체가 들어갈 빈자리 가운데 near에 가장 가까운 곳에 앉힌다 */
  const camp = (name, parts, r, near, allowUsed = false) => {
    const w = Math.max(...parts.map(([, b, dx]) => dx + Math.ceil(b.w / T))), h = Math.max(...parts.map(([, b, , dy]) => dy + Math.ceil(b.h / T)));
    let best = null, bd = 1e9;
    for (let y = r.y0; y <= r.y1 - h; y++) for (let x = r.x0; x <= r.x1 - w; x++) {
      const d = Math.abs(x + w / 2 - near[0]) + Math.abs(y + h / 2 - near[1]);
      if (d < bd && free(x, y, w, h, allowUsed)) { bd = d; best = [x, y]; }
    }
    if (!best) { console.log(name, '자리 없음'); return; }
    for (const [im, b, dx, dy] of parts) artBlock('prop', im, b, best[0] + dx, best[1] + dy, 12);
    mark(best[0] - 1, best[1] - 1, w + 2, h + 2);
    console.log(name, best);
  };
  // 헌터 야영지: 성벽 바깥 띠가 6칸뿐이라 야영지 그림의 윗부분(천막 둘·모닥불)만 쓴다
  camp('헌터 야영지', [[CAMP, { x: 1872, y: 44, w: 40, h: 33 }, 0, 0], [MC_IPROPS, BARRELS, 5, 2], [MC_IPROPS, CART, 8, 2]],
    { x0: passN + 4, y0: TOWN.top - 8, x1: passN + 40, y1: TOWN.top }, [passN + 10, TOWN.top - 4], true);
  camp('경비대 야영지', [[CAMP, { x: 432, y: 44, w: 48, h: 52 }, 0, 0], [MC_IPROPS, CART, 0, 7], [MC_IPROPS, BARRELS, 5, 7]],
    { x0: TOWN.x1 + 2, y0: AVE_Y + 12, x1: riverX0(AVE_Y + 30) - 2, y1: AVE_Y + 45 }, [TOWN.x1 + 12, AVE_Y + 24]);
}
function forest(r, density, sizes, dryRate = 0) {
  const tries = Math.round(((r.x1 - r.x0) * (r.y1 - r.y0)) * density);
  for (let k = 0; k < tries; k++) {
    const dry = rnd() < dryRate;
    const t = TEMPL[(dry ? 4 : 0) + sizes[Math.floor(rnd() * sizes.length)]];
    plantTree(t, Math.floor(r.x0 + rnd() * (r.x1 - r.x0 - t.w)), Math.floor(r.y0 + rnd() * (r.y1 - r.y0 - t.h)));
  }
}
forest({ x0: 0, y0: RUINS.y, x1: 10, y1: RUINS.y + RUINS.h }, 0.45, [1, 2, 3]); // 서쪽 끝 숲 띠
forest({ x0: 10, y0: RUINS.y, x1: RUINS.w, y1: RUINS.y + RUINS.h }, 0.04, [1, 2, 3]); // 들판 나무
forest({ x0: RUINS.w, y0: RUINS.y, x1: TOWN.x0, y1: TOWN.bottom }, 0.06, [1, 2, 3]); // 서쪽 성벽 밖
// 산 동편: 요새 바로 동쪽(x 147~204)은 승강장 길 둘레의 빈 풀밭으로 남긴다 (test-gameplay.ts의 시험터 TX·TY)
forest({ x0: 205, y0: 0, x1: W - 56, y1: TOWN.top - 9 }, 0.1, [1, 2, 3]); // 산 동편
forest({ x0: GLOOM.w, y0: TOWN.bottom + 14, x1: FIELDS.x0 - 2, y1: RAIL_Y }, 0.1, [1, 2, 3]); // 남서 밭 바깥
forest({ x0: FIELDS.x1 + 2, y0: TOWN.bottom + 14, x1: riverX0(H - 1) - 1, y1: RAIL_Y }, 0.1, [1, 2, 3]); // 남동
forest({ x0: TOWN.x1 + 1, y0: TOWN.top - 6, x1: riverX0(60) - 1, y1: AVE_Y - 12 }, 0.07, [1, 2, 3]); // 동쪽 성벽 밖 북편
forest({ x0: IN.x0, y0: IN.y0, x1: IN.x1, y1: IN.y1 }, 0.15, [2, 2, 3, 1]); // 성 안 빈터의 나무 (초안처럼 집 사이 빈터를 나무로 채운다)
{ // 성 안 빈 풀밭: 여름 풀 포기·들꽃(Meadow Of Seasons 여름 줄)을 듬성듬성 깐다. 장식층이라 걸을 수 있고, 길·마당·건물 둘레는 피한다
  const MOSP = stack('Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Props', ['Props_Shadows.png', 'Props.png']);
  const GRASS = [0, 1, 2, 3].map((k) => ({ x: 560 + k * 16, y: 124, w: 16, h: 16 }));
  for (let y = IN.y0; y <= IN.y1; y++) for (let x = IN.x0; x <= IN.x1; x++) {
    const i = I(x, y);
    if (!inTown(x, y) || used[i] || occ[i] || roadCells.has(i) || streetCells.has(i) || courtCells.has(i) || fieldCells.has(i) || L[LAYER.court][i]) continue;
    if (h01(x, y, 131) > 0.07) continue;
    paint('decor', MOSP, GRASS[Math.floor(h01(x, y, 137) * GRASS.length)], x, y, { px: -4, py: -6 });
  }
}

// ───────────────────────── 6. 타일 깔기 ─────────────────────────
for (const i of courtCells) roadCells.delete(i);
apply(LAYER.dirt, T_DIRT, [...roadCells].map((i) => [i % W, (i / W) | 0]));
{ // 단풍 숲 흙길: 가장자리 그림의 초록 풀 테두리가 가을 바닥과 어긋나므로 가운데(사방이 길) 그림만 쓴다
  const mid = T_DIRT.get(255)?.[0][0];
  if (mid) for (const i of roadCells) {
    const x = i % W, y = (i / W) | 0;
    if ((x < TOWN.x0 - 1 && y >= GLOOM.y) || snowZones.some((z) => x >= z.x0 && x < z.x1 && y >= z.y0 && y < z.y1)) L[LAYER.dirt][i] = mid;
  }
}
for (const i of courtCells) if (!L[LAYER.court][i]) L[LAYER.court][i] = 0; // 아래에서 채운다
apply(LAYER.court, T_COURT, [...courtCells].filter((i) => !L[LAYER.court][i]).map((i) => [i % W, (i / W) | 0]));
apply(LAYER.field, T_FIELD, [...fieldCells].map((i) => [i % W, (i / W) | 0]));
apply(LAYER.water, T_RIVER, [...waterCells].map((i) => [i % W, (i / W) | 0]));
// 길·밭·물 위의 나무 밑동은 지운다
for (let i = 0; i < W * H; i++) if (roadCells.has(i) || courtCells.has(i) || fieldCells.has(i) || waterCells.has(i)) {
  for (const n of [...TREE_LAYERS, LAYER.shadow, LAYER.block]) L[n][i] = 0;
}

// 성 안 길: Medieval City 돌길 바닥을 깐다
// 배수로(밝은 띠)가 없는 민 돌길 조각. 64px 조각을 쓰면 밝은 띠가 깨진 칸처럼 되풀이된다
const COBBLE = { x: 96, y: 208, w: 32, h: 24 }, LANE = { x: 448, y: 248, w: 32, h: 32 }; // 골목 흙길 (Medieval City 바닥의 흙 마당)
for (const i of streetCells) {
  const x = i % W, y = (i / W) | 0;
  const r = mainStreet.has(i) ? COBBLE : LANE;
  over(C.ground, MC_GROUND, r.x + ((x * T) % r.w), r.y + ((y * T) % r.h), T, T, x * T, y * T);
}
for (const i of streetCells) for (const n of [...TREE_LAYERS, LAYER.shadow, LAYER.block]) L[n][i] = 0;

// 화폭 → 아틀라스
const LAST_GID = Math.max(...oldSets.map((s) => s.firstgid + s.tilecount));
const atlases = [];
function bake(key, title, layerName, minPx, force) {
  const tiles = [], index = new Map();
  const blank = Buffer.alloc(T * T * 4);
  tiles.push(blank); index.set(blank.toString('base64'), 0); // 0번 = 투명(보이지 않는 벽)
  const cellGid = new Int32Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const buf = Buffer.alloc(T * T * 4); let n = 0;
    for (let py = 0; py < T; py++) {
      const k = ((y * T + py) * PW + x * T) * 4;
      C[key].data.copy(buf, py * T * 4, k, k + T * 4);
      for (let px = 0; px < T; px++) if (buf[(py * T + px) * 4 + 3] > 40) n++;
    }
    if (n < minPx && !(force && force[I(x, y)])) continue;
    const h = buf.toString('base64');
    let id = index.get(h);
    if (id === undefined) { id = tiles.length; tiles.push(buf); index.set(h, id); }
    cellGid[I(x, y)] = id;
  }
  const cols = 64, rows = Math.ceil(tiles.length / cols);
  const out = new PNG({ width: cols * T, height: rows * T });
  tiles.forEach((buf, id) => {
    for (let py = 0; py < T; py++) buf.copy(out.data, (((Math.floor(id / cols) * T + py) * cols * T) + (id % cols) * T) * 4, py * T * 4, py * T * 4 + T * 4);
  });
  const file = `${GEN_DIR}/${key}.png`;
  mkdirSync(join(ART, GEN_DIR), { recursive: true });
  writeFileSync(join(ART, file), PNG.sync.write(out));
  const firstgid = atlases.length ? atlases.at(-1).firstgid + atlases.at(-1).tilecount : LAST_GID;
  const set = { firstgid, name: title, tilecount: cols * rows, columns: cols, file, width: cols * T, height: rows * T };
  atlases.push(set);
  for (let i = 0; i < W * H; i++) if (cellGid[i] >= 0) L[layerName][i] = firstgid + cellGid[i];
  console.log(`아틀라스 ${title}: 조각 ${tiles.length}`);
}
// 구조물·소품 화폭에서 픽셀이 너무 적어 막는 칸이 되지 못하는 조각(가로등 기둥·지붕 끝·굴뚝 끝 등)은 버리지 않고
// 걸을 수 있는 장식 화폭으로 옮긴다. 예전에는 이런 조각을 버려서 가로등 기둥이 끊기고 그림 가장자리가 깨져 보였다
for (const [key, minPx, force] of [['prop', 10, forceProp], ['solid', 10, forceSolid]]) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (force[I(x, y)]) continue;
    let n = 0;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (C[key].data[((y * T + py) * PW + x * T + px) * 4 + 3] > 40) n++;
    if (n && n < minPx) movePixels(key, 'decor', x, y, 1, 1);
  }
}
// 바닥 화폭이 칸의 일부만 덮은 곳(눈·단풍 경계의 알갱이)은 빈 픽셀이 검게 비친다.
// 바닥 조각이 그 칸의 풀 타일을 대신하므로, 빈 픽셀에 원래 풀 타일 그림을 깔아 채운다
{
  const srcs = tilesetXml.map((x) => x.match(/source="([^"]+)"/)[1].replace(/^\.\.\/Minifantasy-as\//, ''));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (C.ground.data[((y * T + py) * PW + x * T + px) * 4 + 3] === 255) n++;
    if (!n || n === T * T) continue;
    const gid = L[LAYER.grass][I(x, y)] & 0x1fffffff;
    let k = -1;
    for (let s = 0; s < oldSets.length; s++) if (oldSets[s].firstgid <= gid) k = s;
    if (k < 0 || !gid) continue;
    const im = img(srcs[k]), local = gid - oldSets[k].firstgid, sx = (local % oldSets[k].columns) * T, sy = Math.floor(local / oldSets[k].columns) * T;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const d = ((y * T + py) * PW + x * T + px) * 4, s = ((sy + py) * im.width + sx + px) * 4, a = C.ground.data[d + 3] / 255;
      for (let c = 0; c < 3; c++) C.ground.data[d + c] = Math.round(C.ground.data[d + c] * a + im.data[s + c] * (1 - a));
      C.ground.data[d + 3] = 255;
    }
  }
}
bake('ground', '성곽마을 지형', LAYER.grass, 1);
bake('decor', '성곽마을 장식', LAYER.crop, 1);
bake('prop', '성곽마을 소품', LAYER.prop, 10, forceProp);
bake('solid', '성곽마을 구조물', LAYER.struct, 10, forceSolid);
// 성 안 길은 바닥 조각을 '광장과 뜰'에도 얹어 길로 만든다
for (const i of streetCells) if (!L[LAYER.court][i]) L[LAYER.court][i] = L[LAYER.grass][i];
// 막지 않아야 할 칸(성문 통로·길)의 구조물·소품은 장식으로 옮겨졌다. 길 위에 남은 막힘은 지운다
for (const i of [...roadCells, ...courtCells, ...streetCells]) {
  const x = i % W, y = (i / W) | 0;
  if (L[LAYER.struct][i] && !forceSolid[i] && !(x >= TOWN.x0 && x <= TOWN.x1 + 1 && (Math.abs(y - TOWN.top) < 10 || Math.abs(y - TOWN.bottom) < 10))) L[LAYER.struct][i] = 0;
}
// 우물 칸(오브젝트 한 칸 위)은 성벽·건물·소품에 막히지 않은 땅이어야 농부가 물을 길으러 간다
{
  const i = I(WELL_AT[0], WELL_AT[1] - 1);
  if (L[LAYER.struct][i] || L[LAYER.prop][i] || roadCells.has(i)) throw new Error(`집 앞 우물이 막힌 칸에 있다: ${WELL_AT[0]},${WELL_AT[1] - 1}`);
}
// 문 앞 한 칸은 무조건 길
for (const o of objects.filter((o) => o.type === 'door')) {
  const x = Math.floor(o.x / T), y = Math.floor(o.y / T) + 1, i = I(x, y);
  for (const n of [LAYER.struct, LAYER.prop, LAYER.block, ...TREE_LAYERS]) L[n][i] = 0;
}

// ───────────────────────── 7. 새터 부지·내보내기 ─────────────────────────
for (const [k, l] of lots.entries()) objects.push({ name: `새터 부지 ${k + 1}`, type: 'lot', x: l.x * T, y: l.y * T, w: l.w * T, h: l.h * T });
const esc = (s) => s.replaceAll('&', '&amp;');
let nextId = 1;
const objXml = (o) => `<object id="${nextId++}" name="${esc(o.name)}" type="${o.type}" x="${o.x}" y="${o.y}"${o.w ? ` width="${o.w}" height="${o.h}"/>` : '><point/></object>'}`;
const places = objects.filter((o) => o.type !== 'district'), districts = objects.filter((o) => o.type === 'district');
const csvOf = (data) => Array.from({ length: H }, (_, y) => Array.from(data.subarray(y * W, y * W + W)).join(',')).join(',\n');
const tsXml = [...tilesetXml, ...atlases.map((a) => `<tileset firstgid="${a.firstgid}" name="${a.name}" tilewidth="8" tileheight="8" tilecount="${a.tilecount}" columns="${a.columns}"><image source="../Minifantasy-as/${a.file}" width="${a.width}" height="${a.height}"/></tileset>`)];
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  `<map version="1.10" tiledversion="1.11.0" orientation="orthogonal" renderorder="right-down" width="${W}" height="${H}" tilewidth="8" tileheight="8" infinite="0" nextlayerid="17" nextobjectid="${objects.length + 1}">`,
  ...tsXml,
  ...layerDefs.map((l) => `<layer id="${l.id}" name="${l.name}" width="${W}" height="${H}"${l.extra}><data encoding="csv">\n${csvOf(L[l.name])}\n</data>\n </layer>`),
  `<objectgroup id="11" name="장소와 출입구" visible="0">`, ...places.map(objXml), `</objectgroup><objectgroup id="12" name="마을 구역" visible="0">`, ...districts.map(objXml), '</objectgroup></map>', '',
].join('\n');
writeFileSync(TMX, xml);
console.log(`지도 ${W}×${H}, 건물 ${places.filter((o) => o.type === 'door').length}채, 새터 부지 ${lots.length}, 나무 ${treeN}`);
if (!existsSync(TMX)) process.exit(1);

// --preview: 방금 쓴 tmx를 레이어 순서대로 겹쳐 전체 지도 그림(2560×1920)을 만든다. 검은 공백·반복 무늬·잘린 지붕을 눈으로 찾는 용도
if (process.argv.includes('--preview')) {
  const sets = tsXml.map((x) => ({ first: Number(x.match(/firstgid="(\d+)"/)[1]), cols: Number(x.match(/columns="(\d+)"/)[1]),
    im: img(x.match(/source="([^"]+)"/)[1].replace(/^\.\.\/Minifantasy-as\//, '').replaceAll('&amp;', '&')) })).sort((a, b) => a.first - b.first);
  const out = new PNG({ width: PW, height: PH });
  for (const l of layerDefs) {
    if (/visible="0"/.test(l.extra)) continue;
    const op = Number(l.extra.match(/opacity="([\d.]+)"/)?.[1] ?? 1);
    const data = L[l.name];
    for (let i = 0; i < W * H; i++) {
      const raw = data[i] >>> 0;
      if (!raw) continue;
      const fh = raw & 0x80000000, fv = raw & 0x40000000, fd = raw & 0x20000000, gid = raw & 0x1fffffff;
      let s = null; for (const t of sets) if (t.first <= gid) s = t;
      if (!s) continue;
      const id = gid - s.first, sx = (id % s.cols) * T, sy = Math.floor(id / s.cols) * T, ox = (i % W) * T, oy = Math.floor(i / W) * T;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        let u = x, v = y;
        if (fd) [u, v] = [v, u];
        if (fh) u = T - 1 - u;
        if (fv) v = T - 1 - v;
        const a = ((sy + v) * s.im.width + sx + u) * 4, al = (s.im.data[a + 3] / 255) * op;
        if (!al) continue;
        const d = ((oy + y) * PW + ox + x) * 4, oa = out.data[d + 3] / 255, na = al + oa * (1 - al);
        for (let c = 0; c < 3; c++) out.data[d + c] = Math.round((s.im.data[a + c] * al + out.data[d + c] * oa * (1 - al)) / na);
        out.data[d + 3] = Math.round(na * 255);
      }
    }
  }
  const file = join(ART, GEN_DIR, 'preview.png');
  writeFileSync(file, PNG.sync.write(out));
  console.log('미리보기:', file);
}
