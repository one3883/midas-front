// 등잔주 성곽 마을 지도(tmx)를 midas-map.png 구도 + 워프 실내(Premade_Interior) 구조로 새로 만든다.
// 사용: node scripts/build-walled-town.mjs [--preview | --preview-all]
//
// 지도 크기: 320×420칸 (한 칸 8×8px)
//   - 바깥 세계(0..319, 0..239): 2560×1920px (midas-map.png와 동일한 4:3 구도)
//       · 북서: Viking Village + 남북 강 + 나무 다리 2개 + 낚시 잔교
//       · 북동: Fae Depths 보라 숲 + 연못(호수)·폭포 + 빛줄기
//       · 남서: Meadow of Seasons 가을 고원 + 바위 절벽 + 오솔길 + 단풍나무
//       · 남동: Ancient Forests 가을 고목 숲 + 무덤 터 + 외곽 소각로
//       · 중앙: Medieval City 직사각형 성벽 + 영주 성(북쪽 성벽) + 마법사 저택 + 광장(분수)·정원 + 중세 주택들
//   - 여백 경계(240..247): 빈 검은 띠
//   - 워프 실내(248..419): 각 건물 문에서 들어가는 Premade_Interior 분리 레이어 방들
// 끝나면: remove-overlapping-trees → place-signposts → place-shop-hours → build-paper-map 순서로 돌린다.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = dirname(fileURLToPath(import.meta.url));
const REPO = join(here, '..', '..');
const TMX = join(REPO, '등잔주-Tiled', '등잔주-광장마을.tmx');
const ART = join(REPO, 'Minifantasy-as');
const GEN_DIR = '_midas_map';
const TILESET_DIR = GEN_DIR + '/farm-hut';
const BASE_REV = 'b7ab70c';
const W = 320, OUTDOOR_H = 240, H = 432, T = 8, PW = W * T, PH = H * T;
const WARP_Y0 = 248;
const I = (x, y) => y * W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const inOut = (x, y) => x >= 0 && y >= 0 && x < W && y < OUTDOOR_H;
const h01 = (a, b, c) => {
  let v = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  v = Math.imul(v ^ (v >>> 13), 1274126177);
  v ^= v >>> 16;
  return (v >>> 0) / 4294967296;
};

// ───────────────────────── 옛 지도에서 타일셋·자동타일 규칙·분수 읽기 ─────────────────────────
const oldSrc = execFileSync('git', ['-C', REPO, 'show', `${BASE_REV}:등잔주-Tiled/등잔주-광장마을.tmx`], { encoding: 'utf8', maxBuffer: 64 << 20 });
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

const L = Object.fromEntries(layerDefs.map((l) => [l.name, new Uint32Array(W * H)]));
const LAYER = {
  grass: '초지', water: '미다스 강과 강기슭', dirt: '흙길', court: '광장과 뜰', field: '경작지', crop: '작물',
  shadow: '나무 그림자', flora: '나무와 들꽃', back: '숲 뒤줄', mid: '숲 가운데줄', front: '숲 앞줄',
  struct: '건물과 풍차', prop: '울타리·우물·장터', block: '충돌',
};

// ───────────────────────── 그림 유틸 ─────────────────────────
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
function stack(dir, files, down = 1) {
  const key = 'stack:' + dir + '|' + files.join('|') + '@' + down;
  if (imgCache.has(key)) return imgCache.get(key);
  let o = null;
  for (const f of files) {
    const p = join(dir, f);
    if (!existsSync(join(ART, p))) continue;
    const im = img(p, down);
    if (!o) o = new PNG({ width: im.width, height: im.height });
    over(o, im, 0, 0, im.width, im.height, 0, 0);
  }
  imgCache.set(key, o);
  return o;
}
function outerBlackToClear(im) {
  const o = new PNG({ width: im.width, height: im.height });
  im.data.copy(o.data);
  const W0 = im.width, H0 = im.height, seen = new Uint8Array(W0 * H0), q = [];
  const dark = (i) => o.data[i * 4 + 3] > 0 && (o.data[i * 4] + o.data[i * 4 + 1] + o.data[i * 4 + 2] <= 24);
  for (let x = 0; x < W0; x++) {
    for (const y of [0, H0 - 1]) {
      const i = y * W0 + x;
      if (dark(i) && !seen[i]) { seen[i] = 1; q.push(i); }
    }
  }
  for (let y = 0; y < H0; y++) {
    for (const x of [0, W0 - 1]) {
      const i = y * W0 + x;
      if (dark(i) && !seen[i]) { seen[i] = 1; q.push(i); }
    }
  }
  for (let k = 0; k < q.length; k++) {
    const c = q[k], x = c % W0, y = (c / W0) | 0;
    o.data[c * 4 + 3] = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W0 || ny >= H0) continue;
      const ni = ny * W0 + nx;
      if (!seen[ni] && dark(ni)) { seen[ni] = 1; q.push(ni); }
    }
  }
  return o;
}

const canvas = () => new PNG({ width: PW, height: PH });
const C = { ground: canvas(), solid: canvas(), prop: canvas(), decor: canvas() };
const forceSolid = new Uint8Array(W * H), forceProp = new Uint8Array(W * H);
const used = new Uint8Array(W * H);
const mark = (x, y, w, h, v = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inMap(x + i, y + j)) used[I(x + i, y + j)] = v; };
// 워프 실내 방 그림을 통째로 몇 px 옆으로 밀어 그릴 때 쓴다(TPL.px). 방 템플릿 draw() 동안만 0이 아니다
let DRAW_PX = 0;
function paint(layer, src, r, tx, ty, opt = {}) {
  over(C[layer], src, r.x, r.y, r.w, r.h, tx * T + (opt.px ?? 0) + DRAW_PX, ty * T + (opt.py ?? 0), opt.keep);
}
function tilePaint(layer, src, r, x0, y0, w, h) {
  for (let y = 0; y < h * T; y += r.h) for (let x = 0; x < w * T; x += r.w) {
    over(C[layer], src, r.x, r.y, Math.min(r.w, w * T - x), Math.min(r.h, h * T - y), x0 * T + x, y0 * T + y);
  }
}
function movePixels(from, to, x, y, w, h) {
  for (let py = y * T; py < (y + h) * T; py++) for (let px = x * T; px < (x + w) * T; px++) {
    if (px < 0 || py < 0 || px >= PW || py >= PH) continue;
    const k = (py * PW + px) * 4;
    if (!C[from].data[k + 3]) continue;
    const da = C[to].data[k + 3] / 255, sa = C[from].data[k + 3] / 255, na = sa + da * (1 - sa);
    for (let c = 0; c < 3; c++) C[to].data[k + c] = Math.round((C[from].data[k + c] * sa + C[to].data[k + c] * da * (1 - sa)) / na);
    C[to].data[k + 3] = Math.round(na * 255);
    C[from].data[k + 3] = 0;
  }
}
function clearPixels(layer, x, y, w, h) {
  for (let py = y * T; py < (y + h) * T; py++) for (let px = x * T; px < (x + w) * T; px++) {
    if (px < 0 || py < 0 || px >= PW || py >= PH) continue;
    C[layer].data[(py * PW + px) * 4 + 3] = 0;
  }
}
function artBlock(layer, im, r, tx, ty, minPx = 14, markUsed = true) {
  paint(layer, im, r, tx, ty);
  const h = Math.ceil(r.h / T), cx0 = Math.floor(DRAW_PX / T), cx1 = Math.ceil((r.w + DRAW_PX) / T);
  for (let cy = 0; cy < h; cy++) for (let cx = cx0; cx < cx1; cx++) {
    if (!inMap(tx + cx, ty + cy)) continue;
    let n = 0;
    for (let y = cy * T; y < cy * T + T && y < r.h; y++) for (let X = cx * T; X < cx * T + T; X++) {
      const x = X - DRAW_PX;
      if (x >= 0 && x < r.w && im.data[((r.y + y) * im.width + r.x + x) * 4 + 3] > 40) n++;
    }
    if (n >= minPx && (layer === 'solid' || layer === 'prop')) (layer === 'solid' ? forceSolid : forceProp)[I(tx + cx, ty + cy)] = 1;
    if (n && markUsed) used[I(tx + cx, ty + cy)] = 1;
  }
}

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

// ───────────────────────── 자동 타일 규칙 (옛 지도에서 배운다) ─────────────────────────
const NB = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const FH = 0x80000000, FV = 0x40000000, FD = 0x20000000;
const XF = [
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
  const table = new Map();
  for (const [fi, [f, flag]] of XF.entries()) {
    for (const [m, c] of count) {
      const best = [...c].sort((a, b) => b[1] - a[1]);
      const target = xfMask(m, f);
      if (table.has(target) && table.get(target)[3] <= fi) continue;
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

// ───────────────────────── 에셋 원본 ─────────────────────────
const MC = 'Minifantasy_Medieval_City_v1.1/Minifantasy_Medieval_City_Assets/Premade/Premade_Exterior/Separate_Layers';
const MCW = stack(MC, ['Premade_Exterior_e-city_walls.png', 'Premade_Exterior_d-props_on_city_walls.png']);
const MC_HOUSES = stack(MC, ['Premade_Exterior_n-fences.png', 'Premade_Exterior_m-walls_1.png', 'Premade_Exterior_l-stairs_and_terraces_1.png',
  'Premade_Exterior_k-walls_2.png', 'Premade_Exterior_j-stairs_and_terraces_2.png', 'Premade_Exterior_h-roof.png', 'Premade_Exterior_g-turrets_and_annexes.png',
  'Premade_Exterior_f-chimneys.png']);
// 집 벽 레이어만(문은 여기 그려져 있다). 울타리·덤불·뾰족탑 없이 나무문을 찾을 때 쓴다
const MC_WALLS_ONLY = stack(MC, ['Premade_Exterior_m-walls_1.png', 'Premade_Exterior_k-walls_2.png']);
// 집 모서리 덤불 기둥·울타리 층. 이 층만 걸친 칸은 지나간다 (artBuilding opt.passLayer)
const MC_FENCES = img(join(MC, 'Premade_Exterior_n-fences.png'));
const MC_ROOF_LAYER = img(join(MC, 'Premade_Exterior_h-roof.png'));
const MC_GROUND = img(join(MC, 'Premade_Exterior_o-floor.png'));
const MC_IPROPS = img(join(MC, 'Premade_Exterior_i-props.png'));
const MC_GARDEN = stack(MC, ['Premade_Exterior_o-floor.png', 'Premade_Exterior_n-fences.png', 'Premade_Exterior_i-props.png']);

const WZ = 'Minifantasy_Wizards_Academy_v1.0/Minifantasy_Wizards_Academy_Assets/Premade/Premade_Exterior/Separate_Layers';
const WZ_HOUSE = stack(WZ, ['c-wall_shadows.png', 'j-walls.png', 'i-roof.png', 'h-doors.png', 'g-railing.png', 'e-props_1.png', 'd-props_2.png', 'a-magic_circles.png']);
const CS_PRE = img('Minifantasy_CastlesAndStrongholds_v.2.0/Minifantasy_CastlesAndStrongholds_Assets/Premades/Outdoor/Premades.png');

const VK = 'Minifantasy_Viking_Village_v1.0/Viking_Village/Premade/Premade_Exterior/_Separate_Layers';
const VK_GROUND = img(join(VK, 'Premade_Exterior_k-ground.png'));
const VK_PLAT = img(join(VK, 'Premade_Exterior_j-stone_platform.png'));
const VK_STAIRS = img(join(VK, 'Premade_Exterior_f-stairs.png'));
const VK_SOLID = stack(VK, ['Premade_Exterior_i-walls.png', 'Premade_Exterior_g-roof.png', 'Premade_Exterior_e-wall_2nd_floor.png', 'Premade_Exterior_d-roof_2nd_floor.png']);
const VK_PROPS = img(join(VK, 'Premade_Exterior_h-props.png'));
const VK_DECOR = img(join(VK, 'Premade_Exterior_c-shadows.png'));
const VK_TILES = img('Minifantasy_Viking_Village_v1.0/Viking_Village/Tileset/Tileset.png');

const FD_DIR = 'Minifantasy_Fae_Depths_v1.0/Fae_Depths/Premade/_Separate_Layers';
const FD_GROUND = stack(FD_DIR, ['Premade_p-bg.png', 'Premade_o-ground.png', 'Premade_l-unevenness_terrain.png']);
const FD_WATER = stack(FD_DIR, ['Premade_n-pond.png', 'Premade_m-water_reflections.png']);
const FD_SOLID = stack(FD_DIR, ['Premade_j-tree_wall.png', 'Premade_k-waterfal.png', 'Premade_h-rocks.png']);
const FD_PROP = stack(FD_DIR, ['Premade_e-trees.png', 'Premade_f-treewall_tops.png']);
// 작은 풀·늘어진 덩굴은 걸어서 지나갈 수 있게 장식층에 둔다 (소품층에 두면 호숫가 바닥이 잘게 막힌다)
const FD_DECOR = stack(FD_DIR, ['Premade_i-hanging_plants.png', 'Premade_d-plants.png', 'Premade_c-shadows.png', 'Premade_b-fae_dust.png', 'Premade_a-sun_rays.png']);

const MS_PRE2 = 'Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Premade/Premade_2/_Separate_Layers';
const MS_PRE3 = 'Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Premade/Premade_3/_Separate_Layers';
const MS_PRE1 = 'Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Premade/Premade_1/_Separate_Layers';
const MS_P2_GND = img(join(MS_PRE2, 'e-ground.png'));
const MS_P2_HILLS = img(join(MS_PRE2, 'd-hills.png'));
const MS_P2_TREES = img(join(MS_PRE2, 'c-forest.png'));
const MS_P2_PROPS = stack(MS_PRE2, ['a-shadows.png', 'b-props.png']);
const MS_P3_GND = img(join(MS_PRE3, 'e-ground.png'));
const MS_P3_CLIFFS = img(join(MS_PRE3, 'd-cliffs.png'));
const MS_P3_TREES = img(join(MS_PRE3, 'c-forest.png'));
const MS_P3_PROPS = stack(MS_PRE3, ['a-shadows.png', 'b-props.png']);
const MS_P1_CLIFFS = img(join(MS_PRE1, 'd-cliffs.png'));
const MS_P1_TREES = img(join(MS_PRE1, 'c-forest.png'));
const MS_P1_PROPS = stack(MS_PRE1, ['a-shadows.png', 'b-props.png']);
// 봄 타일셋: 게임이 봄 팔레트를 기준으로 계절 색을 바꾼다(render/seasons.ts)
const MS_SPRING = img('Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Tileset/Meadow_Of_Seasons/Meadow_Spring_Tileset.png');
const MS_AUTUMN = img('Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Tileset/Meadow_Of_Seasons/Meadow_Autumn_Tileset.png');
const FP_AUTUMN = img('Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Tileset/Forgotten_Plains_Of_Seasons/FP_Autumn_Tileset.png');
const MOS_PROPS = stack('Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons/Props', ['Props_Shadows.png', 'Props.png']);
const FPA = 'Minifantasy_ForgottenPlains_v3.6_Commercial_Version/Minifantasy_ForgottenPlains_Assets';
const FP_TILES = img(join(FPA, 'Tileset/Minifantasy_ForgottenPlainsTiles.png'));

const AF_DIR = 'Minifantasy_Ancient_Forests/Minifantasy_Ancient_Forests_Assets';
const AF_PRE_FLOOR = img(join(AF_DIR, '_Premade Scene/Separate Layers/Premade_e-2-autum floor.png'));
const AF_PRE_FOREST = img(join(AF_DIR, '_Premade Scene/Separate Layers/Premade_c-2-autum forest.png'));
const AF_PRE_SHADOW = stack(join(AF_DIR, '_Premade Scene/Separate Layers'), ['Premade_a-shadows_1.png', 'Premade_d-shadows_2.png']);
const AF_GROUND_T = img(join(AF_DIR, 'Autumn Forest/Tileset/Ground_autumn.png'));
const AF_PROPS = stack(join(AF_DIR, 'Autumn Forest/Props'), ['Props_shadows.png', 'Props_autumn.png']);

const DOCKS = img('Minifantasy_Ships And Docks v1.1/Minifantasy_ShipsAndDocks_Assets/Tileset/Docks/Docks.png');
const FURNACE = img('Minifantasy_CraftingAndProfessions_v1.0/Minifantasy_CraftingAndProfessions_Assets/Crafting_Professions/Blacksmith/Furnace/Minifantasy_CraftingAndProfessionsFurnaceWorking.png');
const ANVIL = img('Minifantasy_CraftingAndProfessions_v1.0/Minifantasy_CraftingAndProfessions_Assets/Crafting_Professions/Blacksmith/Anvil/Minifantasy_CraftingAndProfessionsAnvilWork.png');

// ───────────────────────── 1. 바탕 풀밭 (0..239) ─────────────────────────
const grassCount = new Map();
for (const g of OL[LAYER.grass]) if (g) grassCount.set(g, (grassCount.get(g) ?? 0) + 1);
const grassTop = [...grassCount].sort((a, b) => b[1] - a[1]);
const grassTotal = grassTop.reduce((a, b) => a + b[1], 0);
const GRASS = [];
{ let acc = 0; for (const [g, n] of grassTop) { if (acc > grassTotal * 0.85) break; GRASS.push(...Array(Math.max(1, Math.round(n / grassTop[0][1] * 8))).fill(g)); acc += n; } }
for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
  L[LAYER.grass][I(x, y)] = GRASS[(((x * 73856093) ^ (y * 19349663)) >>> 0) % GRASS.length];
}

const objects = [];
const obj = (name, type, tx, ty, sub = [4, 4]) => objects.push({ name, type, x: tx * T + sub[0], y: ty * T + sub[1] });
const roadCells = new Set(), courtCells = new Set(), fieldCells = new Set(), waterCells = new Set(), lakeCells = new Set();
const streetCells = new Set(), mainStreet = new Set();
const road = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inOut(x + i, y + j)) roadCells.add(I(x + i, y + j)); };
const street = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inOut(x + i, y + j)) { streetCells.add(I(x + i, y + j)); mainStreet.add(I(x + i, y + j)); } };
const occ = new Uint8Array(W * H);
const occupy = (x, y, w, h, v = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inMap(x + i, y + j)) occ[I(x + i, y + j)] = v; };

// ───────────────────────── 2. 외곽 4개 구역 (midas-map.png 구도) ─────────────────────────
const CX = 152, TOWN = { x0: 100, x1: 204, top: 68, bottom: 168 }; // 104×100칸 (성 안이 midas-map.png 비율로 꽉 차도록 조정)
const IN = { x0: TOWN.x0 + 4, x1: TOWN.x1 - 4, y0: TOWN.top + 8, y1: TOWN.bottom - 2 }; // 성 안 (104..199, 76..165)
const inCastleOrTown = (x, y) => (x >= TOWN.x0 + 2 && x < TOWN.x1 - 2 && y >= TOWN.top + 4 && y <= TOWN.bottom) || (x >= 134 && x < 170 && y >= 50 && y < 74);
const biomeRoadCells = new Set(), vkPathCells = new Set(), swPathCells = new Set(), sePathCells = new Set();

// 매끄러운 곡선 경계(2×2 점 디더링 체크무늬 제거)
const swTopY = (x) => 112 + Math.round(4 * Math.sin(x / 10));
const faeLeftX = (y) => 140 + Math.round(4 * Math.sin(y / 9));
const faeBotY = (x) => 117 + Math.round(3 * Math.cos(x / 11));
const seLeftX = (y) => 152 + Math.round(4 * Math.sin(y / 10));

// 구역별 단색 바탕(격자 %w/%h 이음새 제거 + 미세 1타일 랜덤 변주만 얹기)
for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
  if (inCastleOrTown(x, y)) continue;
  const h = h01(x, y, 71);
  if (y < swTopY(x) && x < faeLeftX(y)) {
    // 북서 바이킹 초지
    const sx = h < 0.15 ? 8 : 0, sy = h < 0.08 ? 8 : 0;
    over(C.ground, VK_GROUND, sx, sy, T, T, x * T, y * T);
  } else if (x >= faeLeftX(y) && y < faeBotY(x)) {
    // 북동 요정의 심연 남색 땅
    const sx = 744 + (h < 0.2 ? 8 : 0), sy = 104 + (h < 0.1 ? 8 : 0);
    over(C.ground, FD_GROUND, sx, sy, T, T, x * T, y * T);
  } else if (x < seLeftX(y)) {
    // 남서 가을빛 황금 들판
    over(C.ground, MS_AUTUMN, 120, 48, T, T, x * T, y * T);
  } else {
    // 남동 고대 단풍 숲 붉은 땅 (순수 단색 8,8 바탕 + 드문 낙엽 질감)
    const sx = h < 0.16 ? 8 : 8, sy = h < 0.16 ? 24 : 8;
    over(C.ground, AF_GROUND_T, sx, sy, T, T, x * T, y * T);
  }
}

// 16×16 레일 격자 없는 매끄러운 자연 오솔길 그리기(내부는 순수 단색+1px 미세 질감, 바깥 2px 테두리만 4이웃 따라 자연스럽게 스며듦)
function renderFeatheredPaths(set, rgb, sprinkleRgb) {
  const has = (x, y) => inOut(x, y) && set.has(I(x, y));
  for (const idx of set) {
    const x = idx % W, y = (idx / W) | 0;
    const u = has(x, y - 1), d = has(x, y + 1), l = has(x - 1, y), r = has(x + 1, y);
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const gx = x * T + px, gy = y * T + py;
      let edgeD = 9;
      if (!u) edgeD = Math.min(edgeD, py);
      if (!d) edgeD = Math.min(edgeD, T - 1 - py);
      if (!l) edgeD = Math.min(edgeD, px);
      if (!r) edgeD = Math.min(edgeD, T - 1 - px);
      const grain = h01(gx, gy, 93);
      if (edgeD === 0 && grain < 0.7) continue;
      if (edgeD === 1 && grain < 0.3) continue;
      const col = grain < 0.12 ? sprinkleRgb : rgb;
      const jitter = Math.round((h01(gx, gy, 94) - 0.5) * 10);
      const k = (gy * PW + gx) * 4;
      for (let c = 0; c < 3; c++) C.ground.data[k + c] = Math.max(0, Math.min(255, col[c] + jitter));
      C.ground.data[k + 3] = 255;
    }
  }
}

// [북서] 바이킹 마을 (1..83, 1..70) + 곡선 강 + 나무 다리 2개
const VK_X = 1, VK_Y = 1;
// 바이킹 영지 완성본은 통째로 4px 오른쪽으로 밀어 그린다: 바이킹 회관 둥근 쌍문 가운데가 문 칸 가운데에 오게 한다
DRAW_PX = 4;
paint('ground', VK_GROUND, { x: 0, y: 0, w: VK_GROUND.width, h: VK_GROUND.height }, VK_X, VK_Y);
paint('ground', VK_PLAT, { x: 0, y: 0, w: VK_PLAT.width, h: VK_PLAT.height }, VK_X, VK_Y);
paint('ground', VK_STAIRS, { x: 0, y: 0, w: VK_STAIRS.width, h: VK_STAIRS.height }, VK_X, VK_Y);
artBlock('solid', VK_SOLID, { x: 0, y: 0, w: VK_SOLID.width, h: VK_SOLID.height }, VK_X, VK_Y, 18);
artBlock('prop', VK_PROPS, { x: 0, y: 0, w: VK_PROPS.width, h: VK_PROPS.height }, VK_X, VK_Y, 14);
paint('decor', VK_DECOR, { x: 0, y: 0, w: VK_DECOR.width, h: VK_DECOR.height }, VK_X, VK_Y);
DRAW_PX = 0;
// 바이킹 영지 남쪽 울타리 문: 그림은 그대로(사람 위 Y-정렬) 두고 아치 구멍 3칸만 연다. 양옆 문기둥은 막는다
for (let y = VK_Y + 60; y <= VK_Y + 70; y++) for (let x = VK_X + 40; x <= VK_X + 42; x++) {
  forceSolid[I(x, y)] = 0; forceProp[I(x, y)] = 0;
}
objects.push({ name: '바이킹 남쪽 문 통로', type: 'walk', x: (VK_X + 40) * T, y: (VK_Y + 60) * T, w: 3 * T, h: 11 * T });
for (let y = VK_Y + 35; y <= VK_Y + 38; y++) for (let x = VK_X + 75; x <= VK_X + 83; x++) {
  forceSolid[I(x, y)] = 0; forceProp[I(x, y)] = 0;
  clearPixels('solid', x, y, 1, 1);
  clearPixels('prop', x, y, 1, 1);
}
// 바이킹 집 지붕 통과: 지붕 층(1·2층 지붕) 픽셀이 칸의 절반 넘게 덮은 칸부터 위로 연다 (roofWalk). 그림은 4px 밀려 있다
{
  const VK_ROOF = stack(VK, ['Premade_Exterior_g-roof.png', 'Premade_Exterior_d-roof_2nd_floor.png']);
  const cw = Math.ceil((VK_SOLID.width + 4) / T), ch = Math.ceil(VK_SOLID.height / T);
  const roofAt = (cx, cy) => {
    let n = 0, roof = 0;
    for (let y = cy * T; y < cy * T + T && y < VK_SOLID.height; y++) for (let X = cx * T; X < cx * T + T; X++) {
      const x = X - 4;
      if (x < 0 || x >= VK_SOLID.width || VK_SOLID.data[(y * VK_SOLID.width + x) * 4 + 3] <= 40) continue;
      n++;
      if (VK_ROOF.data[(y * VK_ROOF.width + x) * 4 + 3] > 40) roof++;
    }
    return roof >= 14 && roof * 2 >= n;
  };
  roofWalk('바이킹 집', VK_X, VK_Y, cw, ch, (x, y) => !!forceSolid[I(VK_X + x, VK_Y + y)], roofAt);
}
const VIKING_HALL_DOOR = [VK_X + 51, VK_Y + 27];
forceSolid[I(VIKING_HALL_DOOR[0], VIKING_HALL_DOOR[1])] = 0;
forceProp[I(VIKING_HALL_DOOR[0], VIKING_HALL_DOOR[1])] = 0;
obj('바이킹 회관', 'door', VIKING_HALL_DOOR[0], VIKING_HALL_DOOR[1]);

// 북서 곡선 강 (y=0..68): 아래쪽 끝을 둥글게 오므려 수평 절단선 없이 마감
const NW_RIVER_X0 = (y) => 85 + Math.round(4 * Math.sin(y / 14) + Math.max(0, (y - 46) * 0.4));
const NW_RIVER_X1 = (y) => NW_RIVER_X0(y) + Math.max(3, 9 + Math.round(2 * Math.cos(y / 12)) - Math.max(0, y - 62));
const BRIDGES_Y = [22, 46];
for (let y = 0; y < 68; y++) {
  const x0 = NW_RIVER_X0(y) + (y >= 64 ? (y - 63) : 0), x1 = NW_RIVER_X1(y);
  for (let x = x0; x < x1; x++) {
    if (inCastleOrTown(x, y)) continue;
    const onBridge = BRIDGES_Y.some((by) => y >= by && y <= by + 2);
    if (!onBridge) { waterCells.add(I(x, y)); used[I(x, y)] = 1; }
  }
}
for (const by of BRIDGES_Y) {
  const bx0 = Math.min(NW_RIVER_X0(by), NW_RIVER_X0(by + 2)) - 2;
  const bx1 = Math.max(NW_RIVER_X1(by), NW_RIVER_X1(by + 2)) + 2;
  tilePaint('decor', DOCKS, { x: 48, y: 35, w: 16, h: 24 }, bx0, by, bx1 - bx0, 3);
  for (let y = by; y < by + 3; y++) for (let x = bx0; x < bx1; x++) { courtCells.add(I(x, y)); used[I(x, y)] = 1; }
}
const addVkTrail = (x0, y0, w, h) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inOut(x, y) || waterCells.has(I(x, y)) || inCastleOrTown(x, y)) continue;
    vkPathCells.add(I(x, y)); biomeRoadCells.add(I(x, y)); roadCells.add(I(x, y));
  }
};
addVkTrail(VK_X + 75, VK_Y + 36, 12, 3);
addVkTrail(82, 23, 28, 2);
addVkTrail(82, 47, 26, 2);
addVkTrail(81, 23, 3, 26);
addVkTrail(106, 23, 3, 44);
{
  const py = 34, x0 = NW_RIVER_X1(py) - 4;
  for (let y = py; y < py + 3; y++) for (let x = x0; x < x0 + 5; x++) { waterCells.delete(I(x, y)); courtCells.add(I(x, y)); }
  tilePaint('decor', DOCKS, { x: 48, y: 35, w: 16, h: 24 }, x0, py, 5, 3);
  obj('강변 낚시 잔교', 'pier', x0, py + 1);
  addVkTrail(x0 + 5, py + 1, 5, 2);
}
for (let y = 70; y < 114; y++) {
  const cx = Math.round(42 - 8 * Math.sin((y - 70) / 14));
  addVkTrail(cx - 1, y, 3, 1);
}
{
  const plains = img('Minifantasy_Plants_&_Foliage_v1.0/Minifantasy_Plants_&_Foliage_Assets/Plains_And_Forests/Forgotten_Plains.png');
  const TREE_RS = [{ x: 0, y: 120, w: 144, h: 88 }, { x: 144, y: 120, w: 96, h: 88 }, { x: 240, y: 120, w: 64, h: 88 }];
  for (let k = 0; k < 28; k++) {
    const r = TREE_RS[k % TREE_RS.length], tw = Math.ceil(r.w / T), th = Math.ceil(r.h / T);
    const tx = Math.floor(2 + h01(k, 1, 77) * (88 - tw));
    const ty = Math.floor(73 + h01(k, 2, 77) * (108 - 73 - th));
    let free = true;
    for (let y = 0; y < th && free; y++) for (let x = 0; x < tw; x++) {
      const X = tx + x, Y = ty + y;
      if (roadCells.has(I(X, Y)) || waterCells.has(I(X, Y)) || inCastleOrTown(X, Y)) { free = false; break; }
    }
    if (free) artBlock('prop', plains, r, tx, ty, 16);
  }
  // 덤불: 시트 왼쪽 위 초록 덤불(작은 것·큰 것)과 가끔 붉은 꽃 덤불. 예전 자리(352..448 × 160)는 풀밭 바닥 타일 조각이라 연두 네모로 찍혔다
  const BUSH_RS = [{ x: 10, y: 48, w: 20, h: 16 }, { x: 42, y: 48, w: 28, h: 16 }, { x: 42, y: 48, w: 28, h: 16 }, { x: 354, y: 47, w: 28, h: 18 }];
  for (let k = 0; k < 36; k++) {
    const r = BUSH_RS[k % BUSH_RS.length];
    const tx = Math.floor(3 + h01(k, 3, 79) * 86), ty = Math.floor(73 + h01(k, 4, 79) * 34);
    let free = true; // 덤불이 덮는 칸 모두(둘레 1칸 포함)가 길·물·다른 소품에 닿지 않아야 한다
    for (let y = -1; y <= Math.ceil(r.h / T) && free; y++) for (let x = -1; x <= Math.ceil(r.w / T); x++) {
      const j = I(tx + x, ty + y);
      if (roadCells.has(j) || forceProp[j] || waterCells.has(j) || inCastleOrTown(tx + x, ty + y)) { free = false; break; }
    }
    if (free) {
      artBlock('prop', plains, r, tx, ty, 12);
    }
  }
}

// [북동] Fae Depths 완성본(Premade)을 통째로 붙인다 (x: 187..319, y: 0..122).
//   - 완성본 바깥은 같은 완성본의 보라 캐노피 질감 + 큰 보라 나무로 빽빽한 숲(막힌 칸)을 채운다 (midas-map.png 북동처럼 숲이 꽉 찬 모습)
//   - 완성본 숲 벽 안쪽의 검은 칠(treewall_tops)은 같은 캐노피 질감으로 메워 검은 띠를 없앤다
//   - 완성본은 숲 벽으로 닫혀 있으므로 동쪽 쪽문·북문 초소에서 안쪽 공터로 숲길을 뚫고, 호수가 있는 오른쪽 공터도 잇는다 (호숫가·던전 입구에 걸어서 닿게)
const FD_TOPS = img(join(FD_DIR, 'Premade_f-treewall_tops.png'));
// 캐노피만으로 꽉 찬 32px 정사각형들 (바깥 숲 질감과 검은 칠 메우기에 쓴다)
const canopySquares = (() => {
  const w = FD_TOPS.width, h = FD_TOPS.height, dp = new Uint16Array(w * h), out = [];
  const ok = (i) => FD_TOPS.data[i * 4 + 3] > 250 && FD_TOPS.data[i * 4] + FD_TOPS.data[i * 4 + 1] + FD_TOPS.data[i * 4 + 2] > 24;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (ok(i)) dp[i] = x && y ? 1 + Math.min(dp[i - 1], dp[i - w], dp[i - w - 1]) : 1;
    if (dp[i] >= 32) {
      const sx = x - 31, sy = y - 31;
      if (!out.some((q) => Math.abs(q.x - sx) < 32 && Math.abs(q.y - sy) < 32)) out.push({ x: sx, y: sy });
    }
  }
  return out;
})();
const darkToShade = (im) => {
  const o = outerBlackToClear(im), sq = canopySquares[0];
  for (let i = 0; i < o.data.length; i += 4) {
    if (!o.data[i + 3] || o.data[i] + o.data[i + 1] + o.data[i + 2] > 24) continue;
    const p = i >> 2, x = p % o.width, y = (p / o.width) | 0;
    const k = ((sq.y + (y & 31)) * FD_TOPS.width + sq.x + (x & 31)) * 4;
    for (let c = 0; c < 3; c++) o.data[i + c] = FD_TOPS.data[k + c];
  }
  return o;
};
const FD_SOLID_C = darkToShade(FD_SOLID);
const FD_PROP_C = darkToShade(FD_PROP);
const FD_FLOOR = stack(FD_DIR, ['Premade_o-ground.png', 'Premade_l-unevenness_terrain.png']);
const clipTown = (_r, _g, _b, dx, dy) => !inCastleOrTown((dx / T) | 0, (dy / T) | 0);
const FD_X = 187, FD_Y = 0;
const inFaeZone = (x, y) => inOut(x, y) && x >= faeLeftX(y) && y < faeBotY(x) && !inCastleOrTown(x, y);
// 완성본 칸별 덮임: 바닥(o-ground) 또는 숲 벽·나무 그림이 칸의 절반 이상이면 완성본 안쪽
const fdCount = (im, x, y) => {
  let n = 0;
  for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
    const sx = (x - FD_X) * T + px, sy = (y - FD_Y) * T + py;
    if (sx < 0 || sy < 0 || sx >= im.width || sy >= im.height) continue;
    if (im.data[(sy * im.width + sx) * 4 + 3] > 40) n++;
  }
  return n;
};
const fdCover = (x, y) => fdCount(FD_FLOOR, x, y) >= 32 || fdCount(FD_PROP_C, x, y) >= 32 || fdCount(FD_SOLID_C, x, y) >= 32;
// 걸을 수 있는 완성본 안쪽 공터: 바닥이 깔려 있고 숲 벽·나무·물이 거의 없는 칸
const fdOpen = (x, y) => fdCount(FD_FLOOR, x, y) >= 56 && fdCount(FD_PROP_C, x, y) < 10 && fdCount(FD_SOLID_C, x, y) < 10 && fdCount(FD_WATER, x, y) < 10;

// 숲길: 시작점에서 한 방향으로 나아가다 막힌 칸을 지난 뒤 완성본 안쪽 공터에 두 칸 연달아 들어서면 멈춘다
// 자로 그은 띠가 되지 않게 off(k)만큼 옆으로 휜다. 먼저 휘지 않은 길로 길이(len)를 재고, 휨을 sin(π·k/len)으로 감싸
// 양 끝(출발점과 도착 공터)에서는 원래 자리 그대로 닿게 한다(길이 휘어 공터 옆 나무에 막히면 공터가 끊긴다).
// 한 걸음에 1칸 넘게 옆으로 움직이지 않아 길이 끊기지 않는다. 폭은 3칸이 기본이고 군데군데 4칸(넓어지는 줄은 -1쪽: 가로 길은 위, 세로 길은 왼쪽)
const faePathCells = new Set();
function faeTrail(x0, y0, dx, dy, max, off = () => 0) {
  const walk = (lenFor, add) => {
    let x = x0, y = y0, openRun = 0, crossed = false, k = 0;
    for (; k < max && openRun < 2; k++, x += dx, y += dy) {
      let open = true;
      const o = lenFor ? Math.round(off(k) * Math.sin(Math.PI * Math.min(k, lenFor) / lenFor)) : 0;
      const wide = lenFor && Math.sin(k / 8 + x0 + y0) > 0.55;
      for (let w = wide ? -1 : 0; w < 3; w++) {
        const X = dx ? x : x + o + w, Y = dx ? y + o + w : y;
        if (!inOut(X, Y) || inCastleOrTown(X, Y)) continue;
        if (add) faePathCells.add(I(X, Y));
        if (!fdOpen(X, Y)) open = false;
      }
      if (!open) crossed = true;
      openRun = open && crossed ? openRun + 1 : 0;
    }
    return k;
  };
  walk(walk(0, false), true);
}
faeTrail(206, 121, 0, -1, 40, (k) => 2 * Math.sin(k / 7)); // 동쪽 성벽 앞 → 북쪽 아래 덩어리 공터
// 북문 초소 → 동쪽 위 덩어리 공터. 영주 성 꼭대기(y=46)에 걸리지 않게 43..45줄에서 위로만 휜다(넓어지는 줄도 위쪽)
faeTrail(118, 43, 1, 0, 110, () => -3);
faeTrail(258, 52, 1, 0, 30, (k) => 1.5 * Math.sin(k / 6)); // 가운데 공터 → 오른쪽
faeTrail(276, 46, 1, 0, 24, (k) => 1.5 * Math.sin(k / 6)); // → 호수가 있는 오른쪽 공터

// 완성본 붙이기
paint('ground', FD_GROUND, { x: 0, y: 0, w: FD_GROUND.width, h: FD_GROUND.height }, FD_X, FD_Y, { keep: (r, g, b, dx, dy) => (r + g + b > 18) && clipTown(r, g, b, dx, dy) });
paint('ground', FD_WATER, { x: 0, y: 0, w: FD_WATER.width, h: FD_WATER.height }, FD_X, FD_Y, { keep: clipTown });
for (const [layer, src, minPx] of [['solid', FD_SOLID_C, 16], ['prop', FD_PROP_C, 16]]) {
  const tmp = new PNG({ width: src.width, height: src.height });
  over(tmp, src, 0, 0, src.width, src.height, 0, 0, (r, g, b, dx, dy) => clipTown(r, g, b, FD_X * T + dx, FD_Y * T + dy));
  artBlock(layer, tmp, { x: 0, y: 0, w: src.width, h: src.height }, FD_X, FD_Y, minPx);
}
paint('decor', FD_DECOR, { x: 0, y: 0, w: FD_DECOR.width, h: FD_DECOR.height }, FD_X, FD_Y, { keep: clipTown });

// 완성본 바깥 숲: 캐노피만으로 꽉 찬 정사각형들에서 8칸 단위로 질감을 떠 와 깐다
// 성채 북쪽 숲가 빈터는 숲을 채우지 않는다 (테스트의 빈 풀밭 시험터 TX=116,TY=6 기준 46칸이 여기에 걸친다)
const inFaeGlade = (x, y) => x < 166 && y < 48;
const forestCells = [];
for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
  if (!inFaeZone(x, y) || fdCover(x, y) || faePathCells.has(I(x, y)) || inFaeGlade(x, y)) continue;
  const s = canopySquares[Math.floor(h01(x, y, 131) * canopySquares.length)];
  const ox = Math.floor(h01(x, y, 132) * 4) * T, oy = Math.floor(h01(x, y, 133) * 4) * T;
  over(C.ground, FD_TOPS, s.x + ox, s.y + oy, T, T, x * T, y * T);
  forestCells.push(I(x, y));
  forceProp[I(x, y)] = 1; used[I(x, y)] = 1;
}
// 캐노피 위에 큰 보라 나무·캐노피 덩어리를 찍어 평평한 질감을 깬다 (숲 칸 밖으로는 그리지 않는다)
{
  const forestSet = new Set(forestCells);
  const keepForest = (_r, _g, _b, dx, dy) => forestSet.has(I((dx / T) | 0, (dy / T) | 0));
  const FD_TREES_ONLY = outerBlackToClear(img(join(FD_DIR, 'Premade_e-trees.png')));
  const trees = blobs(FD_TREES_ONLY, 60, 60);
  const tops = blobs(darkToShade(FD_TOPS), 24, 24).filter((b) => b.w <= 72 && b.h <= 72);
  const pieces = [...trees.map((r) => [FD_TREES_ONLY, r]), ...tops.map((r) => [darkToShade(FD_TOPS), r])];
  for (let gy = -4; gy < 124; gy += 6) for (let gx = 136; gx < W; gx += 7) {
    const k = gx * 131 + gy;
    const [src, r] = pieces[Math.floor(h01(k, 1, 134) * pieces.length)];
    const px = gx + Math.floor(h01(k, 2, 134) * 5) - 2, py = gy + Math.floor(h01(k, 3, 134) * 4) - 2;
    const cx = px + (r.w >> 4), cy = py + (r.h >> 4);
    if (!forestSet.has(I(Math.min(W - 1, Math.max(0, cx)), Math.min(OUTDOOR_H - 1, Math.max(0, cy))))) continue;
    over(C.prop, src, r.x, r.y, r.w, r.h, px * T, py * T, keepForest);
  }
  paint('decor', FD_DECOR, { x: 240, y: 40, w: 320, h: 320 }, 144, 0, { keep: (r, g, b, dx, dy) => keepForest(r, g, b, dx, dy) });
}
// 숲길 뚫기: 숲 벽·나무 그림을 지우고 완성본 바닥 질감을 깐 뒤 남색 흙길로 칠한다
for (const i of [...faePathCells]) {
  const x = i % W, y = (i / W) | 0;
  forceSolid[i] = 0; forceProp[i] = 0;
  clearPixels('solid', x, y, 1, 1); clearPixels('prop', x, y, 1, 1);
  if (inFaeZone(x, y)) over(C.ground, FD_GROUND, 744, 104, T, T, x * T, y * T);
  else { faePathCells.delete(i); vkPathCells.add(i); } // 바이킹 초지 쪽 구간은 바이킹 흙길로 그린다
  biomeRoadCells.add(i); roadCells.add(i); used[i] = 1;
}
// Fae Depths 연못(호수) 칸 기록 (고유 어두운 인디고 물 색 보존)
for (let y = 0; y < Math.floor(FD_WATER.height / T); y++) for (let x = 0; x < Math.floor(FD_WATER.width / T); x++) {
  let n = 0;
  for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (FD_WATER.data[((y * T + py) * FD_WATER.width + x * T + px) * 4 + 3] > 180) n++;
  if (n >= 40 && inOut(FD_X + x, FD_Y + y) && !inCastleOrTown(FD_X + x, FD_Y + y)) {
    const mx = FD_X + x, my = FD_Y + y;
    waterCells.add(I(mx, my)); lakeCells.add(I(mx, my));
    forceSolid[I(mx, my)] = 0; clearPixels('solid', mx, my, 1, 1);
  }
}
for (const i of lakeCells) { obj('호수', 'lake', i % W, (i / W) | 0); break; }

// [남서] Meadow of Seasons 가을 고원 (x: 0..151, y: 112..239) — 완전 폐쇄형 3D 입체 구릉 + 큰 단풍나무 + 매끄러운 모래 오솔길
// 남서 곡선 모래 오솔길 먼저 등록
for (let x = 0; x <= 148; x++) {
  const cy = Math.round(150 + 38 * Math.sin((x / 148) * Math.PI * 0.72) + 8 * Math.sin(x / 11));
  for (let dy = -1; dy <= 1; dy++) {
    const X = x, Y = cy + dy;
    if (inOut(X, Y) && !inCastleOrTown(X, Y)) { swPathCells.add(I(X, Y)); biomeRoadCells.add(I(X, Y)); roadCells.add(I(X, Y)); }
  }
}
for (let y = 112; y <= 176; y++) {
  const cx = Math.round(35 + Math.sin(y / 9) * 3);
  for (let dx = -1; dx <= 1; dx++) {
    const X = cx + dx, Y = y;
    if (inOut(X, Y) && !inCastleOrTown(X, Y)) { swPathCells.add(I(X, Y)); biomeRoadCells.add(I(X, Y)); roadCells.add(I(X, Y)); }
  }
}
// 부드러운 값 노이즈(풀밭 얼룩용)와 4×4 점묘 표. 남서 들판과 성 안 풀밭이 같이 쓴다
const townNoise = (x, y, s, seed) => {
  const gx = x / s, gy = y / s, x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), v = (a, b) => h01(a, b, seed);
  return (v(x0, y0) * (1 - ux) + v(x0 + 1, y0) * ux) * (1 - uy) + (v(x0, y0 + 1) * (1 - ux) + v(x0 + 1, y0 + 1) * ux) * uy;
};
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 그림 한 조각을 s배로 키운 새 그림 (픽셀을 그대로 늘린다) */
const scaledArt = (im, r, s) => {
  const o = new PNG({ width: r.w * s, height: r.h * s });
  for (let y = 0; y < r.h * s; y++) for (let x = 0; x < r.w * s; x++) {
    const i = ((r.y + ((y / s) | 0)) * im.width + r.x + ((x / s) | 0)) * 4, j = (y * r.w * s + x) * 4;
    for (let c = 0; c < 4; c++) o.data[j + c] = im.data[i + c];
  }
  return o;
};
const inSWZone = (x, y) => inOut(x, y) && !inCastleOrTown(x, y) && !(y < swTopY(x) && x < faeLeftX(y)) && !(x >= faeLeftX(y) && y < faeBotY(x)) && x < seLeftX(y);
// 서쪽 교역로 출구(0,150) 둘레, 뒤에서 그리는 길 자리(남문 길, 서쪽 쪽문 길과 북쪽으로 올라가는 길)와 서쪽 성벽 밑은 비워 둔다
const swKeep = (x, y) => (x < 24 && Math.abs(y - 150) <= 6) || (x >= 143 && y >= 166) || (x >= 74 && x <= 101 && y >= 104 && y <= 128) || (x >= 96 && y < 178);
const swNearRoad = (x, y, m = 1) => {
  for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) if (inOut(x + dx, y + dy) && roadCells.has(I(x + dx, y + dy))) return true;
  return false;
};

// 바닥: Meadow 가을 타일셋 풀 타일(8px)을 원래 크기로 깐다(예전엔 Premade 그림을 3배로 키워 픽셀이 굵었다).
// 성 안 풀밭과 같은 방식: 넓은 얼룩 노이즈가 밝기 띠 네 단계(72·64·56·48줄)를 픽셀마다 고르고 경계는 4×4 점묘로 흐린다.
// 무늬 열(120·176, +8)은 칸마다 고른다. 들판이 넓어 성 안보다 얼룩을 조금 크게(9칸) 잡는다
for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
  if (!inSWZone(x, y)) continue;
  const col = (h01(x, y, 151) < 0.5 ? 120 : 176) + (h01(x, y, 158) < 0.5 ? 0 : 8);
  for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
    const fx = x + px / T, fy = y + py / T;
    const n = townNoise(fx * 0.4, fy, 9, 155) * 0.72 + townNoise(fx, fy, 5, 156) * 0.28 + (BAYER4[(py & 3) * 4 + (px & 3)] / 16 - 0.47) * 0.16;
    const row = n < 0.42 ? 72 : n < 0.52 ? 64 : n < 0.66 ? 56 : 48;
    const k = ((row + py) * MS_AUTUMN.width + col + px) * 4, d = ((y * T + py) * PW + x * T + px) * 4;
    for (let c = 0; c < 3; c++) C.ground.data[d + c] = MS_AUTUMN.data[k + c];
    C.ground.data[d + 3] = 255;
  }
}

// 계절 그림 묶음: 칸마다(층마다) 1 = 남서, 2 = 남동, 3 = 나무집. 이 칸들은 따로 굽고 계절마다 그림 파일 4장을 만든다.
// 게임은 계절이 바뀌면 그 그림 파일만 갈아 끼운다(render/stage.ts). 가을이 기본 그림이다
const SEASON_GROUP = { ground: new Uint8Array(W * H), decor: new Uint8Array(W * H), prop: new Uint8Array(W * H), solid: new Uint8Array(W * H) };
const SEASON_NAMES = ['봄', '여름', '가을', '겨울'];
// Elven Kingdom 큰 나무집(168×304px, 21×38칸). 같은 그림이 색만 다르게 들어 있어 계절마다 한 벌씩 쓴다: 봄 초록·붉은 나무판, 여름 초록·옅은 갈색, 가을 주황 잎·흰 나무판, 겨울 청록·갈색
const ELF_DIR = 'Minifantasy_ElvenKingdom_v.1.0/Minifantasy_ElvenKingdom_Assets';
const ELF_PRE = img(join(ELF_DIR, 'Premades/Premades.png'));
const ELF_VAR = [[341, 8], [901, 8], [341, 672], [901, 344]].map(([x, y]) => ({ x, y, w: 168, h: 304 }));
const ELF_HOUSE = { w: 21, h: 38, door: [8, 37], baseRow: 31 }; // 문 = 밑동 왼쪽 아래 구멍. 31줄부터 아래(마루·밑동)는 막는다
const elfCellPx = (cx, cy) => { // 네 벌을 겹친 그림이 이 칸에 몇 px 찼나
  let n = 0;
  for (let y = cy * T; y < cy * T + T; y++) for (let x = cx * T; x < cx * T + T; x++) {
    if (ELF_VAR.some((r) => ELF_PRE.data[((r.y + y) * ELF_PRE.width + r.x + x) * 4 + 3] > 40)) n++;
  }
  return n;
};
const ELF_BASE = new Set(); // 나무집 안쪽 좌표 "x,y" 중 막는 칸
for (let cy = ELF_HOUSE.baseRow; cy < ELF_HOUSE.h; cy++) for (let cx = 0; cx < ELF_HOUSE.w; cx++) if (elfCellPx(cx, cy) >= 16) ELF_BASE.add(cx + ',' + cy);
let elfAt = null; // 나무집 왼쪽 위 칸 [x, y]

// 바위고원: Premade_1 가을 절벽 덩어리(본 고원 + 왼쪽 작은 바위산)를 3배로 키워 바닥층에 통째로 그린다. 짐승 굴 없는 빈 사냥터다.
// 칸 구분: 절벽 벽·뒤쪽 테두리는 막고(충돌 층), 꼭대기 풀밭은 걷는다. 앞쪽 아래 벽에 계단 하나를 새로 붙여 입구로 쓴다.
// 맨 윗단에는 큰 나무집('고원 나무집')이 선다. 여기서는 자리만 비우고, 건물은 집 배치 맨 끝에서 세운다(집 번호를 밀지 않게)
const swCliffBlock = new Set(); // 굽고 나서 충돌 층에 적는다
const swPlateau = new Uint8Array(W * H);
{
  const R = { x: 20, y: 284, w: 160, h: 128 }; // d-cliffs 가을 사분면의 불투명 테두리 (실측 24..175 × 288..407)
  const src = new PNG({ width: R.w, height: R.h });
  PNG.bitblt(MS_P1_CLIFFS, src, R.x, R.y, R.w, R.h, 0, 0);
  // 입구 계단: 작은 바위산 앞 계단(40..47 × 357..376)을 본 고원 맨 아래 벽(97..135 × 396..407) 가운데에 덧붙인다
  const STAIR = { x: 40, y: 357, w: 8, h: 20 }, ENT = { x: 112, y: 392 };
  for (let y = 0; y < STAIR.h; y++) for (let x = 0; x < STAIR.w; x++) {
    const k = ((STAIR.y + y) * MS_P1_CLIFFS.width + STAIR.x + x) * 4;
    if (MS_P1_CLIFFS.data[k + 3] < 40) continue;
    const X = ENT.x - R.x + x, Y = ENT.y - R.y + y;
    if (X < 0 || Y < 0 || X >= R.w || Y >= R.h) continue;
    MS_P1_CLIFFS.data.copy(src.data, (Y * R.w + X) * 4, k, k + 4);
  }
  // 걸어 오르는 계단·비탈 (원본 좌표): 입구, 작은 바위산 계단, 윗단 계단, 가운데 비탈 둘
  const STAIRS = [
    { x: ENT.x, y: ENT.y, w: 8, h: 20 }, { x: 40, y: 357, w: 8, h: 20 }, { x: 96, y: 320, w: 8, h: 17 },
    { x: 101, y: 368, w: 11, h: 17 }, { x: 135, y: 376, w: 10, h: 21 },
  ];
  const SC = 3;
  // 계단을 칸에 맞춘다(건물 문 doorDelta와 같은 생각): 3배로 키우면 계단 그림이 칸 금에 반 칸 걸친다(입구 계단 34.5칸).
  // 고원 그림 전체를 SHX·SHY px 밀어 입구 계단 가운데가 칸 가운데에, 계단 윗끝이 칸 금에 오게 한다.
  // 윗단 계단·작은 바위산 계단도 원본에서 같은 8px 격자에 있어 함께 맞는다
  const SHX = ((T / 2 - ((STAIRS[0].x - R.x + STAIRS[0].w / 2) * SC) % T) + T) % T;
  const SHY = (T - ((STAIRS[0].y - R.y) * SC) % T) % T;
  const raw = scaledArt(src, { x: 0, y: 0, w: R.w, h: R.h }, SC);
  const big = new PNG({ width: raw.width + T, height: raw.height + T }); // 민 만큼 한 칸 넓힌다
  PNG.bitblt(raw, big, 0, 0, raw.width, raw.height, SHX, SHY);
  const cw = big.width / T, ch = big.height / T; // 61×49칸
  const S = [];
  for (let cy = 0; cy < ch; cy++) {
    S.push([]);
    for (let cx = 0; cx < cw; cx++) {
      let n = 0, top = 0, dark = 0;
      for (let y = cy * T; y < cy * T + T; y++) for (let x = cx * T; x < cx * T + T; x++) {
        const k = (y * big.width + x) * 4;
        if (big.data[k + 3] < 40) continue;
        n++;
        const r = big.data[k], g = big.data[k + 1], b = big.data[k + 2];
        if (r > 170 && g > 100 && b < 110 && r - b > 90) top++;
        if (r + g + b < 150) dark++;
      }
      S[cy].push({ n, top, dark });
    }
  }
  const stairIn = (r, cx, cy) => { const sx = R.x + (cx * T + 4 - SHX) / SC, sy = R.y + (cy * T + 4 - SHY) / SC; return sx >= r.x && sx < r.x + r.w && sy >= r.y && sy < r.y + r.h; };
  // 곧은 계단 셋(입구·작은 바위산·윗단)은 네모 안이 다 계단이다
  const stairAt = (cx, cy) => STAIRS.slice(0, 3).some((r) => stairIn(r, cx, cy));
  // 비탈 둘은 대각선이라 네모로 열면 옆 절벽 면까지 밟힌다. 네모 안에서도 그림 픽셀로 고른다:
  // 칸이 거의 다 그림으로 차 있고(48/64px) 검은 윤곽선(비탈 가장자리·절벽 모서리 금)이 거의 없는 칸만 비탈 면이다
  const rampAt = (cx, cy) => STAIRS.slice(3).some((r) => stairIn(r, cx, cy)) && S[cy][cx].n >= 48 && S[cy][cx].dark < 8;
  const climbAt = (cx, cy) => stairAt(cx, cy) || rampAt(cx, cy);
  // 윗단 계단 맨 윗칸 바로 위 줄 = 윗단 앞줄. 나무집 문(맨 아랫줄)은 그 바로 위, 집은 윗단 가운데에 선다
  let stairTop = 1e9;
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) if (stairIn(STAIRS[2], cx, cy)) stairTop = Math.min(stairTop, cy);
  const frontRow = stairTop - 1;
  const hOff = [Math.round(((72.5 + 111.7) / 2 - R.x) * SC / T + SHX / T - ELF_HOUSE.w / 2) - 2, frontRow - ELF_HOUSE.h]; // -2: 고원 가운데로 조금 왼쪽
  const fits = (gx, gy) => {
    for (let cy = -1; cy <= ch; cy++) for (let cx = -1; cx <= cw; cx++) {
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = cx + dx, Y = cy + dy;
        if (X >= 0 && Y >= 0 && X < cw && Y < ch && S[Y][X].n) { near = true; break; }
      }
      if (!near) continue;
      const X = gx + cx, Y = gy + cy;
      if (!inSWZone(X, Y) || swKeep(X, Y) || roadCells.has(I(X, Y)) || used[I(X, Y)]) return false;
    }
    // 나무집: 구역 안이어야 하고 밑동은 길에 닿지 않는다(위쪽 잎 덩어리는 길 위로 드리워도 된다)
    for (let y = 0; y < ELF_HOUSE.h; y++) for (let x = 0; x < ELF_HOUSE.w; x++) {
      const X = gx + hOff[0] + x, Y = gy + hOff[1] + y;
      if (!inSWZone(X, Y) || swKeep(X, Y) || used[I(X, Y)]) return false;
      if (y >= ELF_HOUSE.baseRow - 2 && roadCells.has(I(X, Y))) return false;
    }
    return true;
  };
  let at = null;
  for (let gy = OUTDOOR_H - ch - 1; gy >= 100 && !at; gy--) for (let gx = 1; gx + cw < 150; gx++) if (fits(gx, gy)) { at = [gx, gy]; break; }
  if (!at) throw new Error('남서 바위고원·나무집 자리가 없다');
  const [gx, gy] = at;
  elfAt = [gx + hOff[0], gy + hOff[1]];
  over(C.ground, big, 0, 0, big.width, big.height, gx * T, gy * T);
  const sparse = (cx, cy) => cx < 0 || cy < 0 || cx >= cw || cy >= ch || S[cy][cx].n < 32;
  const underHouse = (cx, cy) => ELF_BASE.has((gx + cx - elfAt[0]) + ',' + (gy + cy - elfAt[1]));
  const walk = new Uint8Array(cw * ch);
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const { n, top, dark } = S[cy][cx], i = I(gx + cx, gy + cy);
    if (!n) continue;
    swPlateau[i] = 1; used[i] = 1;
    if (underHouse(cx, cy)) continue; // 나무집 밑동이 막는다
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => sparse(cx + dx, cy + dy));
    // 곧은 계단 윗끝 바로 위 칸(층계참)과 윗단 앞줄(나무집 문 앞 길)은 절벽 윗가장자리 금이 걸려도 연다.
    // 계단을 칸에 맞춰 밀면 이 줄이 풀밭 끝 금 위에 놓인다
    if (climbAt(cx, cy) || ((cy === frontRow || (cy + 1 < ch && stairAt(cx, cy + 1))) && n >= 32 && !edge)) walk[cy * cw + cx] = 1;
    else if (top >= 24 && dark < 8 && !edge) walk[cy * cw + cx] = 1;
    else if (n >= 12) swCliffBlock.add(i);
    else walk[cy * cw + cx] = 1;
  }
  // 입구 계단으로 닿지 않는 꼭대기 칸은 막는다 (뒤쪽·옆쪽으로 기어오르지 못하게)
  const seen = new Uint8Array(cw * ch), q = [];
  const outside = (cx, cy) => cx < 0 || cy < 0 || cx >= cw || cy >= ch || !S[cy][cx].n;
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    if (walk[cy * cw + cx] && climbAt(cx, cy) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => outside(cx + dx, cy + dy))) { seen[cy * cw + cx] = 1; q.push(cy * cw + cx); }
  }
  for (let k = 0; k < q.length; k++) {
    const cx = q[k] % cw, cy = (q[k] / cw) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, n = ny * cw + nx;
      if (nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[n] && walk[n] && S[ny][nx].n) { seen[n] = 1; q.push(n); }
    }
  }
  let up = 0, shut = 0;
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const n = cy * cw + cx;
    if (!walk[n] || !S[cy][cx].n) continue;
    if (seen[n]) up++;
    else if (!sparse(cx, cy)) { swCliffBlock.add(I(gx + cx, gy + cy)); shut++; }
  }
  const dfx = elfAt[0] + ELF_HOUSE.door[0] - gx, dfy = elfAt[1] + ELF_HOUSE.door[1] + 1 - gy; // 나무집 문 앞 칸 (고원 안쪽 좌표)
  const doorOk = dfx >= 0 && dfy >= 0 && dfx < cw && dfy < ch && seen[dfy * cw + dfx];
  if (process.env.PLATEAU_DEBUG) for (let cy = 0; cy < ch; cy++) console.log(String(cy).padStart(2), [...Array(cw)].map((_, cx) => { const n = cy * cw + cx; return cx === dfx && cy === dfy ? 'D' : !S[cy][cx].n ? ' ' : seen[n] ? (climbAt(cx, cy) ? 'S' : 'o') : walk[n] ? (STAIRS.slice(3).some((r) => stairIn(r, cx, cy)) ? 'r' : 'w') : STAIRS.slice(3).some((r) => stairIn(r, cx, cy)) ? 'x' : '#'; }).join(''));
  if (!doorOk) throw new Error(`고원 나무집 문 앞(${dfx},${dfy})이 입구 계단에서 닿지 않는다`);
  // 나무집 자리는 비워 둔다 (큰 나무·돌이 들어오지 않게)
  mark(elfAt[0], elfAt[1], ELF_HOUSE.w, ELF_HOUSE.h);
  console.log(`남서 바위고원 (${gx},${gy}) ${cw}×${ch}칸: 오르는 칸 ${up}, 벽 ${swCliffBlock.size}칸 (닿지 않는 꼭대기 ${shut}칸 막음), 나무집 자리 (${elfAt[0]},${elfAt[1]})`);
}

// 벨 수 있는 큰 나무 (남서 단풍나무·남동 고목). 지도 그림에 굽지 않고 목록으로 남긴다:
// 게임이 계절마다 따로 그린 나무 그림(big_trees*.png)에서 잘라 그리고(render/loggingTrees.ts), 밑동 칸으로 베기를 받는다(rules/logging.ts).
// 칸 막기(밑동은 막고 그늘은 지나간다)는 그림을 굽던 때와 같다
const BIG_TREE_ART = []; // { kind, im, group } 그림 한 벌. group = 계절 색 대응(1 남서, 2 남동)
const bigTrees = []; // { art, px, py, base: [칸...] }
const bigArtId = (kind, im, group) => {
  let k = BIG_TREE_ART.findIndex((a) => a.im === im);
  if (k < 0) { k = BIG_TREE_ART.length; BIG_TREE_ART.push({ kind, im, group }); }
  return k;
};

// 큰 가을 나무 (Meadow 소품 단풍나무 둘을 원본 1배로): 밑동 줄만 막는다. 나머지 칸은 나무 그늘로 지나간다. 그림은 게임이 그린다(bigTrees)
// 밑동 칸은 성 밖 소품(STALL)이라 게임이 숲가(forestT)로 친다 → 숲 사냥꾼·들짐승 자리
const swWalk = new Set(), swBase = new Set();
const placeSW = (im, gx, gy, minPx = 16) => {
  const cw = Math.ceil(im.width / T), ch = Math.ceil(im.height / T);
  const cnt = (cx, cy) => {
    let n = 0;
    for (let y = cy * T; y < cy * T + T && y < im.height; y++) for (let x = cx * T; x < cx * T + T && x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 40) n++;
    return n;
  };
  // 한 칸 띄운 둘레까지 비어 있어야 한다 (소품 Y-정렬 기준 줄이 이웃 나무와 섞이지 않게)
  for (let cy = -1; cy <= ch; cy++) for (let cx = -1; cx <= cw; cx++) {
    const X = gx + cx, Y = gy + cy;
    if (!inSWZone(X, Y) || swKeep(X, Y)) return false;
    const i = I(X, Y);
    if (used[i] || forceProp[i] || forceSolid[i] || swPlateau[i]) return false;
  }
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) if (cnt(cx, cy) && swNearRoad(gx + cx, gy + cy)) return false;
  const tree = { art: bigArtId('maple', im, 1), px: gx * T + DRAW_PX, py: gy * T, base: [] };
  bigTrees.push(tree);
  let lastY = 0;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 40) { lastY = y; break; }
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const n = cnt(cx, cy);
    if (!n) continue;
    const i = I(gx + cx, gy + cy);
    used[i] = 1; forceProp[i] = 1;
    // 1배 단풍나무(24×28·24×36)는 맨 아래 줄기 줄(2×1)만 밑동으로 막고, 위 수관은 그늘로 지나간다
    if (cy * T + T > lastY - 3 && n >= minPx) { swBase.add(i); tree.base.push(i); }
    else swWalk.add(i);
  }
  mark(gx - 1, gy - 1, cw + 2, ch + 2);
  return true;
};
{
  const TREES1 = [{ x: 16, y: 264, w: 24, h: 28 }, { x: 20, y: 296, w: 24, h: 36 }].map((r) => scaledArt(MOS_PROPS, r, 1));
  let n = 0;
  for (let k = 0; k < 20000 && n < 110; k++) {
    const im = TREES1[h01(k, 3, 57) < 0.7 ? 0 : 1];
    const tx = Math.floor(h01(k, 1, 57) * 150), ty = Math.floor(108 + h01(k, 2, 57) * (OUTDOOR_H - 108));
    // 낮은 주파수 얼룩으로 군락과 빈터를 나눈다 (빈터에는 드문드문만)
    const gx = tx / 28, gy = ty / 28, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0, v = (a, b) => h01(a, b, 559);
    const dense = (v(x0, y0) * (1 - fx) + v(x0 + 1, y0) * fx) * (1 - fy) + (v(x0, y0 + 1) * (1 - fx) + v(x0 + 1, y0 + 1) * fx) * fy;
    if (dense < 0.5 && h01(k, 4, 57) > 0.1) continue;
    if (placeSW(im, tx, ty)) n++;
  }
  console.log(`남서 큰 단풍나무 ${n}그루, 나무 그늘 ${swWalk.size}칸, 밑동 ${swBase.size}칸`);
}
// 돌기둥·돌무더기(가을, 1배)는 드물게, 낙엽 풀포기는 바닥 장식으로
{
  const TUFTS = [0, 1, 2, 3, 4].flatMap((k) => [{ x: 560 + k * 16, y: 236, w: 16, h: 16 }, { x: 560 + k * 16, y: 256, w: 16, h: 16 }]);
  const ROCKS = [{ x: 208, y: 276, w: 16, h: 12 }, { x: 416, y: 268, w: 16, h: 20 }, { x: 448, y: 272, w: 16, h: 16 }, { x: 56, y: 258, w: 12, h: 30 }, { x: 128, y: 270, w: 16, h: 18 }];
  for (let y = 110; y < OUTDOOR_H - 2; y++) for (let x = 1; x < 150; x++) {
    if (!inSWZone(x, y) || swKeep(x, y)) continue;
    const i = I(x, y), v = h01(x, y, 41);
    if (roadCells.has(i) || used[i] || forceSolid[i] || forceProp[i] || swPlateau[i]) continue;
    if (v < 0.006) {
      const r = ROCKS[Math.floor(h01(x, y, 42) * ROCKS.length)];
      let ok = true;
      for (let dy = -1; dy <= Math.ceil(r.h / T); dy++) for (let dx = -1; dx <= Math.ceil(r.w / T); dx++) {
        const j = I(x + dx, y + dy);
        if (!inSWZone(x + dx, y + dy) || roadCells.has(j) || used[j] || forceProp[j] || swPlateau[j]) ok = false;
      }
      if (ok) artBlock('prop', MOS_PROPS, r, x, y, 12);
    } else if (v < 0.09) paint('decor', MOS_PROPS, TUFTS[Math.floor(h01(x, y, 43) * TUFTS.length)], x, y, { px: -4, py: -4 });
  }
}
{
  let runs = 0;
  for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
    if (!swWalk.has(I(x, y)) || (x > 0 && swWalk.has(I(x - 1, y)))) continue;
    let n = 1;
    while (x + n < W && swWalk.has(I(x + n, y))) n++;
    objects.push({ name: '나무 그늘', type: 'walk', x: x * T, y: y * T, w: n * T, h: T });
    runs++;
  }
}

// [남동] Ancient Forests 가을 고목 숲 (x: 152..319, y: 122..239) — outdoor-map-study/미리보기.png 시안 구도
// 시안처럼 Ancient Forests 그림을 3배(거대 수관)·2배(고목·잔가지)로 키워서 빽빽한 숲을 만든다. 바닥도 3배 질감이다.
// 던전 같은 숲이라 길은 그리지 않는다. sePathCells는 그림 없는 통로로만 남아, 동문·동쪽 철교·무덤 터·나무꾼 집으로 가는 줄을 나무 밑동이 막지 않게 한다.
// 거대 수관과 고목은 구조물 층(Y-정렬 전경)에 그리고 맨 아래 밑동 줄만 막는다. 나머지 칸은 walk로 열어 나무 그늘 밑을 걷는다(사람은 수관 뒤에 가려진다).
// 무덤 터·외곽 소각로 좌표는 예전 그대로 둔다. 나무꾼 집·새터 부지·남문 길 자리는 비워 둔다.
const addSePath = (x0, y0, w, h) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inOut(x, y) || inCastleOrTown(x, y)) continue;
    sePathCells.add(I(x, y)); used[I(x, y)] = 1;
  }
};
for (let x = 152; x < W; x++) {
  const cy = Math.round(196 + 7 * Math.sin((x - 152) / 14));
  addSePath(x, cy - 1, 1, 3);
}
for (let y = 122; y <= 198; y++) {
  const cx = Math.round(248 + 5 * Math.cos(y / 10));
  addSePath(cx - 1, y, 3, 1);
}
addSePath(204, 122, 48, 3);

const inSEZone = (x, y) => inOut(x, y) && !inCastleOrTown(x, y) && !(y < swTopY(x) && x < faeLeftX(y)) && !(x >= faeLeftX(y) && y < faeBotY(x)) && x >= seLeftX(y);

// 바닥: 붉은 흙 타일을 원래 크기(8px)로 칸마다 깐다(예전엔 3배로 키워 3×3칸 덩어리에 한 장씩 깔아 픽셀이 굵었다).
// 단색(1,1)과 잔점(1,5·2,5)은 거의 같은 색이라 바탕으로 섞고, 주황 점박이(1,3·2,3·1,4·2,4)는 칸마다 섞으면 바둑판이 되므로
// 부드러운 얼룩 노이즈 자리에만 모은다(가장자리는 칸마다 흔들어 흐린다). 낙엽(6,20·7,20·6,21, 투명 조각)은 다른 얼룩 자리에 위로 덧그린다
const tileAt = (pairs) => pairs.map(([tx, ty]) => ({ x: tx * T, y: ty * T }));
const SE_BASE = tileAt([[1, 1], [1, 5], [2, 5], [1, 5], [2, 5]]);
const SE_SPECK = tileAt([[1, 3], [2, 3], [1, 4], [2, 4]]);
const SE_LEAVES = tileAt([[6, 20], [7, 20], [6, 21]]);
const pick = (set, x, y, seed) => set[Math.floor(h01(x, y, seed) * set.length)];
const seFloorAt = (x, y) => {
  const jit = (h01(x, y, 884) - 0.5) * 0.12;
  const speck = townNoise(x, y, 7, 885) * 0.7 + townNoise(x, y, 3, 886) * 0.3 + jit > 0.62;
  const t = pick(speck ? SE_SPECK : SE_BASE, x, y, 883);
  over(C.ground, AF_GROUND_T, t.x, t.y, T, T, x * T, y * T);
  if (townNoise(x, y, 11, 881) + jit > 0.66 && h01(x, y, 882) < 0.75) {
    const l = pick(SE_LEAVES, x, y, 887);
    over(C.ground, AF_GROUND_T, l.x, l.y, T, T, x * T, y * T);
  }
};
for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) if (inSEZone(x, y)) seFloorAt(x, y);

// 동쪽 광산 (노천 채석장): 성벽 동남쪽 모서리 바로 옆, 남동 거대 수관 아래. 바위로 둘러 판 구덩이처럼 보이게 하고 안에 철·구리 광맥을 둔다.
// 지대마다 한 광석이라는 개성을 지키려고 광맥은 적게 둔다(다시 드러나는 날·조우는 게임 rules/gathering.ts MINE_RULES).
// 남문에서 동쪽으로 가는 통로(y≈190)에서 북쪽으로 올라오는 짧은 통로(gateX..gateX+2)로 들어간다. 숫자는 이 표 한 곳에서 고친다
const MINE = { name: '동쪽 광산', x: 208, y: 155, w: 16, h: 14, gateX: 214, ores: [['iron', 3], ['copper', 3]] };
const inMine = (x, y, pad = 0) => x >= MINE.x - pad && x < MINE.x + MINE.w + pad && y >= MINE.y - pad && y < MINE.y + MINE.h + pad;
// 비워 둘 자리: 나무꾼 집과 집 앞 길, 무덤 터·소각로 공터, 새터 부지, 남문에서 내려가는 길, 성벽 밑, 동쪽 광산
const SE_KEEP = [
  { x: 183, y: 195, w: 23, h: 25 }, // 나무꾼 집 (185..203 × 198..214) + 집 앞 길 (192..193 × 208..218)
  { x: 221, y: 169, w: 35, h: 29 }, // 무덤 터·외곽 소각로 공터 (224..251 × 172..192)
  { x: 156, y: 182, w: 21, h: 20 }, // 새터 부지 4곳 (158..174 × 184..199)
  { x: 144, y: 166, w: 15, h: 74 }, // 남문 길
  { x: MINE.x - 1, y: MINE.y - 1, w: MINE.w + 2, h: MINE.h + 2 }, // 동쪽 광산
];
// 광산 들머리 통로: 광산 아래 문턱에서 남쪽으로 내려가 남문 동서 통로에 닿을 때까지
for (let y = MINE.y + MINE.h - 1; y < OUTDOOR_H && !sePathCells.has(I(MINE.gateX + 1, y)); y++) addSePath(MINE.gateX, y, 3, 1);
objects.push({ name: MINE.name, type: 'mine', x: MINE.x * T, y: MINE.y * T, w: MINE.w * T, h: MINE.h * T });
// 구덩이 둘레 바위 (Meadow Of Seasons 가을 줄 둥근 바위 셋, 2×2칸 남짓). 아래 문턱(gateX..gateX+2)만 비운다. 바위는 소품 층이라 칸을 막는다
{
  const RIM = [{ x: 130, y: 268, w: 11, h: 17 }, { x: 147, y: 272, w: 11, h: 13 }, { x: 162, y: 272, w: 11, h: 13 }];
  const spots = [];
  for (let x = MINE.x; x <= MINE.x + MINE.w - 2; x += 2) spots.push([x, MINE.y], [x, MINE.y + MINE.h - 2]);
  for (let y = MINE.y + 2; y <= MINE.y + MINE.h - 4; y += 2) spots.push([MINE.x, y], [MINE.x + MINE.w - 2, y]);
  let rocks = 0;
  for (const [x, y] of spots) {
    if (y === MINE.y + MINE.h - 2 && x + 1 >= MINE.gateX && x <= MINE.gateX + 2) continue; // 들머리
    artBlock('prop', MOS_PROPS, RIM[(x + y * 3) % RIM.length], x, y, 12);
    rocks++;
  }
  console.log(`${MINE.name}: (${MINE.x},${MINE.y}) ${MINE.w}×${MINE.h}칸, 둘레 바위 ${rocks}개`);
}
const keepCell = (x, y) => SE_KEEP.some((k) => x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h)
  || (x < 207 && y < 171); // 성벽과 모서리 탑 둘레
const nearPath = (x, y) => {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const i = I(x + dx, y + dy);
    if (inOut(x + dx, y + dy) && (sePathCells.has(i) || roadCells.has(i))) return true;
  }
  return false;
};
const seBig = new Uint8Array(W * H); // 거대 수관이 덮은 칸 (고목이 겹치지 않게)
const seWalk = new Set(), seBase = new Set(); // 나무 그늘 밑으로 걷는 칸 / 막는 밑동 칸
/** 그림 im을 (gx, gy)에 놓을 수 있으면 놓는다. 그림이 지도 오른쪽·아래로 넘치는 것은 괜찮다(시안처럼 가장자리에서 잘린다) */
const placeSE = (im, gx, gy, { minPx = 18, big = false, avoidBig = false, bigKind = '' } = {}) => {
  const cw = Math.ceil(im.width / T), ch = Math.ceil(im.height / T);
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const X = gx + cx, Y = gy + cy;
    if (X >= W || Y >= OUTDOOR_H) continue;
    let n = 0;
    for (let y = cy * T; y < cy * T + T && y < im.height; y++) for (let x = cx * T; x < cx * T + T && x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 40) n++;
    if (!n) continue;
    if (!inSEZone(X, Y) || keepCell(X, Y) || nearPath(X, Y) || (avoidBig && seBig[I(X, Y)])) return false;
  }
  // 벨 수 있는 고목(bigKind)은 굽지 않고 목록에 남긴다. 거대 수관 숲 덩어리는 그대로 굽는다
  const tree = bigKind ? { art: bigArtId(bigKind, im, 2), px: gx * T + DRAW_PX, py: gy * T, base: [] } : null;
  if (tree) bigTrees.push(tree);
  else paint('solid', im, { x: 0, y: 0, w: im.width, h: im.height }, gx, gy);
  let lastY = 0; // 그림의 맨 아래 불투명 줄 = 밑동이 땅에 닿는 줄
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 40) { lastY = y; break; }
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const X = gx + cx, Y = gy + cy;
    if (!inOut(X, Y)) continue;
    let n = 0;
    for (let y = cy * T; y < cy * T + T && y < im.height; y++) for (let x = cx * T; x < cx * T + T && x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 40) n++;
    if (!n) continue;
    const i = I(X, Y);
    used[i] = 1; forceSolid[i] = 1; SEASON_GROUP.solid[i] = 2;
    // 밑동 줄(맨 아래 12px에 걸친 칸)에서 그림이 minPx 넘게 찬 칸만 막고, 나머지는 지나간다
    if (cy * T + T > lastY - 12 && n >= minPx) { seBase.add(i); seWalk.delete(i); if (tree) tree.base.push(i); }
    else if (!seBase.has(i)) seWalk.add(i);
  }
  if (big) for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) if (inOut(gx + cx, gy + cy)) seBig[I(gx + cx, gy + cy)] = 1;
  return true;
};

const whiteToClear = (im) => {
  const o = new PNG({ width: im.width, height: im.height });
  im.data.copy(o.data);
  for (let i = 0; i < o.data.length; i += 4) if (o.data[i] > 240 && o.data[i + 1] > 240 && o.data[i + 2] > 240) o.data[i + 3] = 0;
  return o;
};
const AF_FOREST_C = whiteToClear(AF_PRE_FOREST);
// 프리메이드 숲의 거대 수관 세 가지 (실측: 평평한 수관 / 층진 수관 / 넓은 수관)
const CANOPY = [
  { x: 12, y: 2, w: 120, h: 102 },
  { x: 140, y: 18, w: 137, h: 122 },
  { x: 268, y: 155, w: 137, h: 101 },
];
const canopy = (k, s) => scaledArt(AF_FOREST_C, CANOPY[k], s);
// 위에서 아래로 놓아야 아래 수관이 위 수관 밑동을 덮는다
for (const [k, s, gx, gy] of [
  [0, 2, 208, 128], // 동문 길 아래, 성벽 옆 평평한 수관
  [1, 3, 270, 121], // 동쪽 위 큰 층진 수관 (오른쪽 가장자리에서 잘림)
  [2, 2, 288, 159],
  [0, 2, 256, 163],
  [0, 3, 206, 206], // 동서 길 아래 큰 수관들 (아래 가장자리에서 잘림)
  [1, 3, 256, 207],
  [2, 2, 300, 212],
]) {
  if (!placeSE(canopy(k, s), gx, gy, { big: true })) console.warn(`남동 거대 수관 ${k}×${s} (${gx},${gy}) 자리가 막혀 건너뜀`);
}

// 고목·잎 달린 나무·마른 나무 (Props_autumn 실측 덩어리, 2배)
// 잎 달린 나무(시트 윗줄)를 주로, 마른 나무(아랫줄)는 다섯 그루에 하나꼴로
const AF_TREE_SRC = blobs(AF_PROPS, 28, 32);
const AF_LEAFY2 = AF_TREE_SRC.filter((b) => b.y < 95).map((b) => scaledArt(AF_PROPS, b, 2));
const AF_DEAD2 = AF_TREE_SRC.filter((b) => b.y >= 95).map((b) => scaledArt(AF_PROPS, b, 2));
const seTreeCells = new Uint8Array(W * H); // 고목끼리 겹치지 않게 (한 칸 띄움)
let seTrees = 0;
for (let k = 0; k < 4000 && seTrees < 40; k++) {
  const pool = h01(k, 6, 23) < 0.2 ? AF_DEAD2 : AF_LEAFY2;
  const im = pool[Math.floor(h01(k, 7, 23) * pool.length)];
  const tx = Math.floor(152 + h01(k, 8, 23) * (W - 152 - 4));
  const ty = Math.floor(121 + h01(k, 9, 23) * (OUTDOOR_H - 121 - 4));
  const cw = Math.ceil(im.width / T), ch = Math.ceil(im.height / T);
  let clash = false;
  for (let y = 0; y < ch && !clash; y++) for (let x = 0; x < cw; x++) if (inOut(tx + x, ty + y) && seTreeCells[I(tx + x, ty + y)]) { clash = true; break; }
  if (clash || !placeSE(im, tx, ty, { minPx: 16, avoidBig: true, bigKind: pool === AF_DEAD2 ? 'deadwood' : 'ancient' })) continue;
  seTrees++;
  mark(tx, ty, cw, ch);
  for (let y = -1; y <= ch; y++) for (let x = -1; x <= cw; x++) if (inOut(tx + x, ty + y)) seTreeCells[I(tx + x, ty + y)] = 1;
}
console.log(`남동 고목 ${seTrees}그루`);
// 땅에 떨어진 잔가지·돌 (2배, 막지 않는 장식층)
const AF_BITS2 = blobs(AF_PROPS, 10, 10).filter((b) => b.h <= 22).map((b) => scaledArt(AF_PROPS, b, 2));
for (let k = 0; k < 260; k++) {
  const im = AF_BITS2[k % AF_BITS2.length];
  const tx = Math.floor(152 + h01(k, 9, 31) * (W - 152 - 4)), ty = Math.floor(121 + h01(k, 10, 31) * (OUTDOOR_H - 121 - 3));
  const cw = Math.ceil(im.width / T), ch = Math.ceil(im.height / T);
  let ok = true;
  for (let y = 0; y < ch && ok; y++) for (let x = 0; x < cw; x++) {
    const X = tx + x, Y = ty + y;
    if (!inSEZone(X, Y) || keepCell(X, Y) || seBig[I(X, Y)] || used[I(X, Y)] || sePathCells.has(I(X, Y)) || roadCells.has(I(X, Y))) { ok = false; break; }
  }
  if (ok) paint('decor', im, { x: 0, y: 0, w: im.width, h: im.height }, tx, ty);
}

// 나무 그늘 칸을 줄 단위 walk 오브젝트로 적는다
{
  let runs = 0;
  for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
    if (!seWalk.has(I(x, y)) || (x > 0 && seWalk.has(I(x - 1, y)))) continue;
    let n = 1;
    while (x + n < W && seWalk.has(I(x + n, y))) n++;
    objects.push({ name: '나무 그늘', type: 'walk', x: x * T, y: y * T, w: n * T, h: T });
    runs++;
  }
  console.log(`남동 나무 그늘 ${seWalk.size}칸(${runs}줄), 밑동 ${seBase.size}칸`);
}

// 묘지·외곽 소각로 공터 (x: 224..250, y: 172..192)
for (let y = 172; y < 193; y++) for (let x = 224; x < 252; x++) {
  forceSolid[I(x, y)] = 0; forceProp[I(x, y)] = 0;
  clearPixels('solid', x, y, 1, 1); clearPixels('prop', x, y, 1, 1);
  seFloorAt(x, y);
  used[I(x, y)] = 1;
}
obj('무덤 터', 'grave', 232, 184);
obj('외곽 소각로', 'crematorium', 244, 182);
artBlock('solid', FURNACE, { x: 0, y: 0, w: 32, h: 32 }, 243, 178, 20);
addSePath(232, 185, 2, 12);
addSePath(244, 183, 2, 12);

// ───────────────────────── 3. 중앙 직사각형 성벽 마을 (Medieval City) ─────────────────────────
const P_HSEG = { x: 64, y: 424, w: 16, h: 64 }, P_HSEG2 = { x: 112, y: 424, w: 16, h: 64 };
const P_CTOWER = { x: 24, y: 416, w: 40, h: 80 }, P_STOWER = { x: 24, y: 128, w: 40, h: 80 };
const P_VSEG = { x: 32, y: 96, w: 24, h: 16 }, P_GATE = { x: 280, y: 376, w: 128, h: 120 };
const GATE_S_X = CX - 8;
const inTown = (x, y) => x >= IN.x0 && x < IN.x1 && y >= IN.y0 && y < IN.y1;

// 성 안쪽 바닥은 Meadow of Seasons 봄 풀밭(기본 바닥 줄 팔레트 1, 무늬 2·3의 8칸)을 깔고, 큰길·광장·골목만 Medieval City 돌바닥(HUB_STONE)으로 포장한다 (포장은 건물을 다 놓은 뒤 paveTownRoads에서)
// 풀밭은 SOIL, 포장한 칸만 ROAD가 되어 NPC 길찾기(map/path.ts roadPath)가 포장길을 따라 걷는다
const HUB_STONE = { x: 256, y: 192, w: 48, h: 48 };
const MS_TOWN_GRASS = [[120, 48], [128, 48], [120, 56], [128, 56], [176, 48], [184, 48], [176, 56], [184, 56]];
const inTownFloor = (x, y) => x >= TOWN.x0 + 2 && x < TOWN.x1 - 2 && y >= TOWN.top + 4 && y < TOWN.bottom;
// 성 안 풀밭 결: 한 띠만 깔면 한 장짜리 색판이 된다. 남서 들판처럼 진한 땅(72줄)과 연한 땅(56·48줄)이 큰 덩어리로 나뉘게
// 넓은 얼룩(값 노이즈 두 겹)으로 밝기 띠 네 단계(72·64·56·48줄)를 고른다.
// 칸 단위로 바꾸면 네모 무늬가 되므로 픽셀마다 고르고, 경계는 4×4 체크 점묘(디더링)로 흐린다
// (townNoise·BAYER4는 남서 들판도 같이 쓰므로 위쪽 scaledArt 앞에 둔다)
// 성 안 풀은 가을 타일셋(봄과 같은 배치)으로 깔고 계절 묶음 4(계절 성 안 풀밭)에 넣는다. 묶음 4는 남서 구릉과 같은 색 대응표로
// 봄·여름·겨울 그림을 구우므로 계절이 바뀌면 성 안 풀도 남서와 함께 바뀐다(예전엔 봄 풀 그대로 굽혀 늘 초록이었다).
// 나중에 포장·밭 등으로 완전히 덮인 칸은 굽기 직전에 픽셀 색으로 걸러 낸다(TOWN_GRASS_RGB 색이 하나도 없으면 뺀다)
const townGrassCells = new Set(), TOWN_GRASS_RGB = new Set();
function paintTownGrass(x, y) {
  const col = (h01(x, y, 141) < 0.5 ? 120 : 176) + (h01(x, y, 148) < 0.5 ? 0 : 8); // 무늬는 칸마다 (타일 안 결은 그대로)
  for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
    const fx = x + px / T, fy = y + py / T;
    // 남서 들판처럼 진한 띠와 연한 띠가 가로로 길게 번갈아 나오게: 가로 18칸·세로 7칸으로 늘린 큰 얼룩 + 5칸 얼룩으로 가장자리를 울퉁불퉁하게
    const n = townNoise(fx * 0.4, fy, 7, 145) * 0.72 + townNoise(fx, fy, 5, 146) * 0.28 + (BAYER4[(py & 3) * 4 + (px & 3)] / 16 - 0.47) * 0.16;
    const row = n < 0.42 ? 72 : n < 0.52 ? 64 : n < 0.66 ? 56 : 48;
    const k = ((row + py) * MS_AUTUMN.width + col + px) * 4, d = ((y * T + py) * PW + x * T + px) * 4;
    for (let c = 0; c < 3; c++) C.ground.data[d + c] = MS_AUTUMN.data[k + c];
    C.ground.data[d + 3] = 255;
    TOWN_GRASS_RGB.add((MS_AUTUMN.data[k] << 16) | (MS_AUTUMN.data[k + 1] << 8) | MS_AUTUMN.data[k + 2]);
  }
  townGrassCells.add(I(x, y));
}
for (let y = TOWN.top + 4; y < TOWN.bottom; y++) for (let x = TOWN.x0 + 2; x < TOWN.x1 - 2; x++) paintTownGrass(x, y);
// 영주 성은 Castle 자체 푸른 해자·녹지 테두리만 쓰고 인위적 초록 박스 덧칠을 하지 않는다
// 직사각형 성벽 그리기
for (let x = TOWN.x0 + 2; x < TOWN.x1 - 2; x += 2) {
  artBlock('solid', MCW, (x / 2) % 5 === 0 ? P_HSEG2 : P_HSEG, x, TOWN.top);
}
for (let x = TOWN.x0 + 2; x < TOWN.x1 - 2; x += 2) {
  if (x + 2 > GATE_S_X && x < GATE_S_X + 16) continue;
  artBlock('solid', MCW, (x / 2) % 5 === 0 ? P_HSEG2 : P_HSEG, x, TOWN.bottom);
}
for (let y = TOWN.top + 8; y < TOWN.bottom; y += 2) {
  artBlock('solid', MCW, P_VSEG, TOWN.x0 + 1, y);
  artBlock('solid', MCW, P_VSEG, TOWN.x1 - 4, y);
}
for (const tx of [TOWN.x0, TOWN.x0 + 26, TOWN.x1 - 31, TOWN.x1 - 5]) artBlock('solid', MCW, P_CTOWER, tx, TOWN.top - 1);
for (const tx of [TOWN.x0, TOWN.x0 + 26, TOWN.x1 - 31, TOWN.x1 - 5]) artBlock('solid', MCW, P_CTOWER, tx, TOWN.bottom - 1);
for (const ty of [TOWN.top + 30, TOWN.top + 66]) {
  artBlock('solid', MCW, P_STOWER, TOWN.x0, ty);
  artBlock('solid', MCW, P_STOWER, TOWN.x1 - 5, ty);
}
artBlock('solid', MCW, P_GATE, GATE_S_X, TOWN.bottom - 6);
// 남쪽 성벽 안쪽 띠: 성벽 그림 윗부분이 비어 있어 바깥 지대 바닥(남서 가을 들판·남동 붉은 땅)과 낙엽·덤불이 비쳐 보였다.
// 성벽 줄(TOWN.bottom..+7)에 뿌려진 바깥 지대 장식·소품을 지우고, 성벽 그림 아래 바닥을 성 안 풀밭으로 덮는다.
// 남문 서쪽에서 성벽 그림이 거의 없는 띠 칸은 마을 농가 밭으로 쓴다 (TOWN_FIELDS처럼 농부 집마다 나눠 준다)
const WALL_BAND_FIELD = [];
for (let y = TOWN.bottom; y < TOWN.bottom + 8; y++) for (let x = TOWN.x0; x < TOWN.x1; x++) {
  const i = I(x, y);
  clearPixels('decor', x, y, 1, 1);
  if (forceProp[i]) { forceProp[i] = 0; clearPixels('prop', x, y, 1, 1); }
  if (x < TOWN.x0 + 2 || x >= TOWN.x1 - 2 || y > TOWN.bottom + 4) continue;
  paintTownGrass(x, y);
  let n = 0;
  for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (C.solid.data[((y * T + py) * PW + x * T + px) * 4 + 3] > 40) n++;
  if (!forceSolid[i] && n < 10 && x >= IN.x0 && x < GATE_S_X) WALL_BAND_FIELD.push(i);
}
const passS = GATE_S_X + 6;
// 성문 통로: 성문 그림은 구조물 층(사람보다 위, Y-정렬)에 그대로 두고 칸만 walk로 연다.
// 예전에는 그림을 바닥 장식 층으로 옮겨서 사람이 성문 꼭대기 위를 걸어 넘는 것처럼 보였다.
// 이제는 문루 아래를 지나는 동안 사람이 성문 그림 뒤에 가려지고, 아치 문(내리닫이 쇠창살)으로 나온다
for (let y = TOWN.bottom - 6; y < TOWN.bottom + 10; y++) for (let x = passS; x < passS + 3; x++) {
  forceSolid[I(x, y)] = 0;
  streetCells.add(I(x, y));
}
objects.push({ name: '남문 통로', type: 'walk', x: passS * T, y: (TOWN.bottom - 6) * T, w: 3 * T, h: 16 * T });
// 남문 기둥: 아치 양옆의 가는 기둥 두 줄도 지나간다(사람은 기둥 그림 뒤에 가려진다). 그 바깥은 탑 몸통이라 막힌 채로 둔다
for (const x of [passS - 1, passS + 3]) objects.push({ name: '남문 기둥', type: 'walk', x: x * T, y: (TOWN.bottom - 6) * T, w: T, h: 16 * T });
// 남문 탑 지붕: 성벽 줄 위로(성 안쪽) 솟은 두 탑 꼭대기는 그림만 있고 땅이 아니다. 지붕처럼 그 뒤로 지나간다
for (let y = TOWN.bottom - 6; y < TOWN.bottom; y++) objects.push({ name: '남문 탑 지붕', type: 'walk', x: GATE_S_X * T, y: y * T, w: 16 * T, h: T });
// 동·서 쪽문은 없앴다(2026-12-11): 성벽을 그대로 두고, 성 안 큰길은 성벽 앞에서 끝난다. 성 밖 들길도 성벽까지 잇지 않는다.
// 남문 아래로 지도 끝까지 곧게 뻗던 길도 없앴다(남문 앞 길과 남서 길은 그대로)
const SIDE_Y = 122;
for (let y = 66; y <= SIDE_Y; y++) {
  const cx = 84 + Math.round(6 * Math.sin(y / 14));
  for (let dx = 0; dx < 3; dx++) {
    const X = cx + dx;
    if (!inOut(X, y) || waterCells.has(I(X, y)) || inCastleOrTown(X, y)) continue;
    (y >= swTopY(X) ? swPathCells : vkPathCells).add(I(X, y));
    biomeRoadCells.add(I(X, y)); roadCells.add(I(X, y));
  }
}
// 바이킹 영지에서 내려온 들길은 서쪽 성벽 밑을 따라 남서 큰 오솔길까지 잇는다(쪽문이 없어져 끊기지 않게)
{
  const mainY = (x) => Math.round(150 + 38 * Math.sin((x / 148) * Math.PI * 0.72) + 8 * Math.sin(x / 11));
  const sx = 84 + Math.round(6 * Math.sin(SIDE_Y / 14));
  for (let y = SIDE_Y; y <= mainY(97) + 1; y++) {
    const cx = Math.round(sx + (97 - sx) * Math.min(1, (y - SIDE_Y) / 14));
    for (let dx = 0; dx < 3; dx++) {
      const X = cx + dx;
      if (!inOut(X, y) || inCastleOrTown(X, y)) continue;
      swPathCells.add(I(X, y)); biomeRoadCells.add(I(X, y)); roadCells.add(I(X, y));
    }
  }
}
addSePath(206, SIDE_Y, 44, 3);

// 광장 분수
const sq = oldObj('심판과 축제 광장');
const PLAZA_CX = 152, PLAZA_CY = 97;
for (let dy = -5; dy <= 0; dy++) for (let dx = -2; dx <= 1; dx++) {
  const og = OL[LAYER.prop][I0(sq.x + dx, sq.y + dy)];
  if (og) L[LAYER.prop][I(PLAZA_CX + dx, PLAZA_CY + dy)] = og;
  const oc = OL[LAYER.court][I0(sq.x + dx, sq.y + dy)];
  if (oc && (oc & 0x1fffffff) > 360) L[LAYER.court][I(PLAZA_CX + dx, PLAZA_CY + dy)] = oc;
}
// 분수대 받침 돌 4×3 가운데 왼쪽 아래 한 칸은 옛 지도에서 다른 바닥(290)이라 빠져 있었다. 오른쪽처럼 옆 칸과 같은 받침 돌로 채운다
L[LAYER.court][I(PLAZA_CX - 2, PLAZA_CY)] = L[LAYER.court][I(PLAZA_CX - 1, PLAZA_CY)];
obj('심판과 축제 광장', 'square', PLAZA_CX, PLAZA_CY + 3);
obj('장터', 'market', PLAZA_CX + 6, PLAZA_CY);

// 4분면 정원 (mid-right, midas-map.png와 동일한 위치 비율)
const GARDEN = { x: 304, y: 212, w: 124, h: 124 };
artBlock('prop', MC_GARDEN, GARDEN, 184, 126, 20);
mark(184, 126, 16, 16);

// ───────────────────────── 4. 건물 배치 (15종 지붕 개별 분리, 성벽 안 꽉 채움) + 워프 실내 ─────────────────────────
function extractRoofHouses() {
  const seen = new Uint8Array(MC_ROOF_LAYER.width * MC_ROOF_LAYER.height), out = [];
  const rw = MC_ROOF_LAYER.width, rh = MC_ROOF_LAYER.height;
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
    const idx = y * rw + x;
    if (seen[idx] || MC_ROOF_LAYER.data[idx * 4 + 3] < 20) continue;
    let q = [idx], x0 = x, x1 = x, y0 = y, y1 = y; seen[idx] = 1;
    for (let i = 0; i < q.length; i++) {
      const c = q[i], cx = c % rw, cy = (c / rw) | 0;
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= rw || ny >= rh) continue;
        const ni = ny * rw + nx;
        if (!seen[ni] && MC_ROOF_LAYER.data[ni * 4 + 3] >= 20) { seen[ni] = 1; q.push(ni); }
      }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (bw < 32 || bh < 20) continue;
    let by1 = y1;
    for (let yy = y1 + 1; yy < rh; yy++) {
      let rowPx = 0;
      for (let xx = Math.max(0, x0 - 10); xx <= Math.min(rw - 1, x1 + 10); xx++) {
        if (MC_ROOF_LAYER.data[(yy * rw + xx) * 4 + 3] >= 20) { rowPx = -1; break; }
        if (MC_HOUSES.data[(yy * rw + xx) * 4 + 3] >= 20) rowPx++;
      }
      if (rowPx <= 0) break;
      by1 = yy;
    }
    const cx0 = Math.max(0, x0 - 4), cy0 = Math.max(0, y0 - 8);
    out.push({ x: cx0, y: cy0, w: Math.min(rw, x1 + 5) - cx0, h: by1 - cy0 + 1 });
  }
  return out;
}
const mc = extractRoofHouses();
// 큰 빨간 쌍첨탑 저택(idx 6)은 아래 이웃 건물(idx 9) 지붕과 겹치지 않도록 148px로 자른다
mc[6] = { ...mc[6], h: Math.min(mc[6].h, 148) };
// 초록 지붕 집(idx 1) 조각은 아래 이웃 건물의 빨간 뾰족탑이 오른쪽 아래 모서리에 붙어 함께 잘려 들어온다(골목 동쪽 집 옆 외딴 기둥). 집 몸체 바닥(80px)에서 자른다
mc[1] = { ...mc[1], h: Math.min(mc[1].h, 80) };
// 빨간 쌍첨탑 여관(idx 8, 중앙 여관): 지붕 층 크기로 자르면 뾰족탑 꼭대기(지붕보다 20px 위)가 잘린다. 위로 24px 늘리되,
// 늘린 줄은 바로 위 초록 집 벽·꽃 상자와 겹치므로 그 줄에서는 뾰족탑 층 픽셀만 남긴 그림(MC_HOUSES_INN)을 쓴다
const INN_TOP = 24;
const MC_HOUSES_INN = (() => {
  const tur = img(join(MC, 'Premade_Exterior_g-turrets_and_annexes.png'));
  const o = new PNG({ width: MC_HOUSES.width, height: MC_HOUSES.height });
  MC_HOUSES.data.copy(o.data);
  const r = mc[8];
  for (let y = r.y - INN_TOP; y < r.y; y++) for (let x = r.x; x < r.x + r.w; x++) {
    const k = (y * o.width + x) * 4;
    for (let c = 0; c < 4; c++) o.data[k + c] = tur.data[k + 3] > 20 ? tur.data[k + c] : 0;
  }
  return o;
})();
mc[8] = { ...mc[8], y: mc[8].y - INN_TOP, h: mc[8].h + INN_TOP };
const castleR = blobs(CS_PRE, 200, 200).filter((r) => r.x < 340).sort((a, b) => b.w * b.h - a.w * a.h)[0];
const wizR = { x: 48, y: 16, w: 224, h: 264 }; // Wizards Academy 본관 28×33칸(빈 풀밭 테두리 제거)

function artBuilding(name, im0, r0, opt = {}) {
  const im = mainPart(im0, r0), r = { x: 0, y: 0, w: r0.w, h: r0.h };
  const w = Math.ceil(r.w / T), h = Math.ceil(r.h / T);
  const solid = new Uint8Array(w * h);
  for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
    let n = 0;
    for (let y = cy * T; y < cy * T + T && y < r.h; y++) for (let x = cx * T; x < cx * T + T && x < r.w; x++) if (im.data[(y * im.width + x) * 4 + 3] > 40) n++;
    solid[cy * w + cx] = n >= 14 ? 1 : 0;
  }
  let door = null;
  // 중세 집 그림(opt.findDoor = 벽 레이어 그림)은 그림 속 나무문을 찾는다. 조각에 담장 덤불·옆 건물 뾰족탑이 함께 잘려 들어오므로
  // 맨 아랫줄이 아니라 '아래에서부터 올라가며 나무문 픽셀(두 줄 16px 창에 16개 이상)이 처음 나오는 줄'을 문 줄로 삼는다.
  // 나무문 색: 갈색(G가 R의 45~70%). 지붕·뾰족탑의 빨강은 G가 더 낮아 빠지고, 창틀은 땅에 닿지 않아 적게 잡힌다
  if (opt.findDoor) {
    const wood = (cx, y) => {
      let n = 0;
      for (let py = (y - 1) * T; py < (y + 1) * T && py < r.h; py++) for (let px = cx * T; px < cx * T + T && px < r.w; px++) {
        const d = opt.findDoor.data, i = ((r0.y + py) * opt.findDoor.width + r0.x + px) * 4, R = d[i], G = d[i + 1], Bc = d[i + 2];
        if (d[i + 3] > 40 && R >= 0x60 && R <= 0xb0 && G >= R * 0.45 && G <= R * 0.7 && Bc <= G * 1.05) n++;
      }
      return n;
    };
    for (let y = h - 1; y >= 2 && !door; y--) {
      const best = [];
      for (let x = 1; x < w - 1; x++) if (solid[y * w + x] && solid[(y - 1) * w + x]) best.push([x, wood(x, y)]);
      best.sort((a, b) => b[1] - a[1]);
      if (best.length && best[0][1] >= 16) door = [best[0][0], y];
    }
  }
  for (let y = h - 1; y >= 2 && !door; y--) {
    const xs = [];
    for (let x = 1; x < w - 1; x++) if (solid[y * w + x] && solid[(y - 1) * w + x]) xs.push(x);
    if (xs.length) {
      const want = opt.doorX ?? (w - 1) / 2;
      door = [xs.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0], y];
    }
  }
  if (!door) throw new Error('문 자리 없음: ' + name);
  // 그림 속 문짝 하나가 타일 한 칸에 겹치도록 건물 그림을 가로로 몇 픽셀(0~7) 민다.
  // opt.doorDelta = 찾은 문 칸 왼쪽 끝에서 그림 속 문짝 가운데까지의 픽셀(그림마다 확대해서 잰 값, DOOR_ART 표).
  // 문짝 가운데가 칸 가운데에 오도록 밀면, 8px 문은 칸과 꼭 겹치고 더 넓은 문은 가운데가 그 칸에 온다
  if (opt.doorRow) door = [door[0], door[1] + opt.doorRow];
  let shift = 0, sw = w, sSolid = solid, lead = 0, sWalk = null;
  if (opt.doorDelta !== undefined) {
    const c = door[0] * T + opt.doorDelta;
    shift = (((Math.round(T / 2 - c) % T) + T) % T);
    sw = Math.ceil((r.w + shift) / T);
    sSolid = new Uint8Array(sw * h);
    // opt.passLayer(울타리·덤불 기둥 층)만 걸친 칸은 막지 않고 지나가게 한다(walk 오브젝트). 집 벽·지붕 픽셀이 14px 넘는 칸만 막는다
    const P = opt.passLayer;
    if (P) sWalk = new Uint8Array(sw * h);
    for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < sw; cx++) {
      let n = 0, body = 0;
      for (let y = cy * T; y < cy * T + T && y < r.h; y++) for (let X = cx * T; X < cx * T + T; X++) {
        const x = X - shift;
        if (x >= 0 && x < r.w && im.data[(y * im.width + x) * 4 + 3] > 40) {
          n++;
          if (!P || P.data[((r0.y + y) * P.width + r0.x + x) * 4 + 3] <= 40) body++;
        }
      }
      sSolid[cy * sw + cx] = (P ? body : n) >= 14 ? 1 : 0;
      if (P && n >= 14 && body < 14) sWalk[cy * sw + cx] = 1;
    }
    door = [Math.floor((c + shift) / T), door[1]];
    // opt.preferLeft: 반 칸 넘게 오른쪽으로 밀어야 하면 대신 왼쪽으로 민다(한 칸 왼쪽에서 오른쪽으로 민 것과 같다). 집이 제자리에 가깝게 남는다
    if (opt.preferLeft && shift >= T / 2) { lead = -1; door = [door[0] - 1, door[1]]; }
    if (process.env.DOOR_DEBUG) console.log(`문 맞춤 ${name}: ${lead ? `${T - shift}px 왼쪽으로` : `${shift}px`} 밀어 ${door[0]}번째 칸`);
  }
  // opt.roofLayer(지붕 층 그림): 칸 픽셀의 절반 넘게, 14px 넘게 지붕이면 지붕 칸이다 (roofWalk가 쓴다)
  const sRoof = new Uint8Array(sw * h);
  if (opt.roofLayer) {
    const R = opt.roofLayer;
    for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < sw; cx++) {
      let n = 0, roof = 0;
      for (let y = cy * T; y < cy * T + T && y < r.h; y++) for (let X = cx * T; X < cx * T + T; X++) {
        const x = X - shift;
        if (x < 0 || x >= r.w || im.data[(y * im.width + x) * 4 + 3] <= 40) continue;
        n++;
        if (R.data[((r0.y + y) * R.width + r0.x + x) * 4 + 3] > 40) roof++;
      }
      sRoof[cy * sw + cx] = roof >= 14 && roof * 2 >= n ? 1 : 0;
    }
  }
  if (process.env.DOOR_DEBUG) {
      // 확인용: 문 둘레를 8배로 키우고 타일 칸 금(흰 줄)·문 칸(빨간 테)을 그린 그림
      const Z = 8, cx0 = door[0] - 3, cy0 = door[1] - 3, cw = 7, ch = 5, o = new PNG({ width: cw * T * Z, height: ch * T * Z });
      for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) {
        const X = cx0 * T + Math.floor(x / Z) - shift - lead * T, Y = cy0 * T + Math.floor(y / Z), d = (y * o.width + x) * 4;
        const inArt = X >= 0 && Y >= 0 && X < r.w && Y < r.h, si = (Y * im.width + X) * 4;
        const gridL = x % (T * Z) === 0 || y % (T * Z) === 0;
        const doorBox = Math.floor(x / (T * Z)) === 3 && Math.floor(y / (T * Z)) === 3 && (x % (T * Z) < 3 || x % (T * Z) > T * Z - 4 || y % (T * Z) < 3 || y % (T * Z) > T * Z - 4);
        const a = inArt ? im.data[si + 3] / 255 : 0;
        for (let c = 0; c < 3; c++) o.data[d + c] = doorBox ? (c === 0 ? 255 : 0) : gridL ? 255 : Math.round((inArt ? im.data[si + c] : 0) * a + 40 * (1 - a));
        o.data[d + 3] = 255;
      }
      writeFileSync(join(process.env.DOOR_DEBUG, `${name}.png`), PNG.sync.write(o));
    }
  return {
    name, w: sw, h, door, shift, lead, tpl: opt.tpl ?? 'MC_L',
    stamp(ox, oy) {
      paint('solid', im, r, ox + lead, oy, { px: shift });
      // 다른 구조물(성벽 등)이 이미 막고 있던 칸은 지붕이라도 열지 않는다
      const before = new Set();
      for (let y = 0; y < h; y++) for (let x = 0; x < sw; x++) if (forceSolid[I(ox + lead + x, oy + y)]) before.add(I(ox + lead + x, oy + y));
      for (let y = 0; y < h; y++) for (let x = 0; x < sw; x++) if (sSolid[y * sw + x]) forceSolid[I(ox + lead + x, oy + y)] = 1;
      if (opt.roofLayer) roofWalk(name, ox + lead, oy, sw, h, (x, y) => !!sSolid[y * sw + x], (x, y) => !!sRoof[y * sw + x], (X, Y) => !before.has(I(X, Y)));
      if (sWalk) for (let y = 0; y < h; y++) for (let x = 0; x < sw; x++) if (sWalk[y * sw + x]) objects.push({ name: `${name} 기둥`, type: 'walk', x: (ox + lead + x) * T, y: (oy + y) * T, w: T, h: T });
    },
  };
}
// 지붕 통과: 칸마다 아래에서 위로 훑어 '막힌 칸이 이어지는 동안 지붕 칸을 만난 뒤'의 칸(지붕 칸 포함)을 walk로 연다.
// 앞벽·문·창이 있는 아랫줄은 그대로 막고, 지붕(과 그 위 굴뚝·뾰족탑)은 지나간다. 구조물 층은 Y-정렬 전경이라
// 지붕 칸에 선 사람은 건물 뒤에 가려진다(render/overhead.ts baseY = 그 열 맨 아래 칸)
function roofWalk(name, x0, y0, w, h, solidAt, roofAt, allow = () => true) {
  for (let x = 0; x < w; x++) {
    let above = false;
    for (let y = h - 1; y >= 0; y--) {
      if (!solidAt(x, y)) { above = false; continue; }
      if (roofAt(x, y)) above = true;
      if (above && allow(x0 + x, y0 + y)) objects.push({ name: `${name} 지붕`, type: 'walk', x: (x0 + x) * T, y: (y0 + y) * T, w: T, h: T });
    }
  }
}
// 중세 집 그림별 문짝 가운데(찾은 문 칸 왼쪽 끝에서 픽셀). 돌벽 뾰족 나무문(3·4·5·12)은 나무문이 오른쪽으로 4px 밀려 있고,
// 회벽 테두리 문(0·1·2·9·13·14)은 문짝 8px이 오른쪽으로 6px 밀려 있고, 10은 아치 통로다. 8(빨간 쌍첨탑 여관)은 아치 나무문이 오른쪽으로 4px 밀려 있다. 7·11(바깥 계단 집)은 찾은 문 칸이 계단 받침 벽이라 1층 나무문(오른쪽 40px, 한 줄 위)으로 옮긴다
const MC_DOOR = { 0: 10, 1: 10, 2: 16, 3: 8, 4: 8, 5: 8, 7: 40, 8: 8, 9: 10, 10: 12, 11: 40, 12: 8, 13: 10, 14: 10 };
const MC_DOOR_ROW = { 7: -1, 11: -1 };
// 집 이름 → 조각 묶음·크기(s 13×11, m 15×12, l 17×13)·침대 수. sparse = 아무도 살지 않는 빈 움막
const HOME_ROOMS = {
  '과수원지기 집': { kit: 'brick', size: 'l', beds: 4 },
  '남쪽 이층집': { kit: 'plaster', size: 'l', beds: 4 },
  '철의 기사 집': { kit: 'brickTeal', size: 'l', beds: 3 },
  '기둥의 집': { kit: 'stucco', size: 'l', beds: 3 },
  '목수의 집': { kit: 'plaster2', size: 'm', beds: 3 },
  '수레 공방': { kit: 'stucco', size: 'm', beds: 3 },
  '농가': { kit: 'plaster2', size: 'm', beds: 3 },
  '남문 농가': { kit: 'stucco', size: 'm', beds: 3 },
  '재봉사 집': { kit: 'brick', size: 'm', beds: 3 },
  '창고지기의 집': { kit: 'plaster', size: 'm', beds: 3 },
  '골목 서쪽 집': { kit: 'plaster', size: 's', beds: 2 },
  '약초꾼의 집': { kit: 'brickTeal', size: 's', beds: 2 },
  '골목 동쪽 집': { kit: 'stucco', size: 's', beds: 2 },
  '강둑집': { kit: 'plaster2', size: 's', beds: 2 },
  '낚시꾼의 집': { kit: 'plaster', size: 's', beds: 3 },
  '부모님 집': { kit: 'brick', size: 's', beds: 2 },
  // 주인공 집(초가): 가장 작은 살림방. 프롤로그 앞부분엔 부모와 셋이 살아 침대 둘(넓은 침대 하나 + 하나)
  '주인공 집': { kit: 'plaster2', size: 'xs', beds: 2 },
  // 가게(사는 사람 없음): 침대 대신 가게 가구(SHOP_LAYOUT). 윗벽 따라 진열장, 한쪽에 나무 계산대, 반대쪽에 진열대 줄
  // upstairs = 가게 일가가 사는 2층 살림방. 가게 왼쪽 위 구석 계단(1,3)에서 위로 걸으면 오른다
  '빵집': { kit: 'plaster', size: 'm', beds: 0, shop: 'bakery', upstairs: { kit: 'plaster2', size: 'm', beds: 4 } },
  '의원': { kit: 'brick', size: 'm', beds: 0, shop: 'clinic', upstairs: { kit: 'brick', size: 's', beds: 3 } },
  '방앗간': { kit: 'stucco', size: 'l', beds: 0, shop: 'mill', upstairs: { kit: 'stucco', size: 's', beds: 3 } },
  '직물점': { kit: 'brickTeal', size: 'm', beds: 0, shop: 'cloth', upstairs: { kit: 'brickTeal', size: 'm', beds: 4 } },
};
const MCB = (name, k, tpl) => artBuilding(name, k === 8 ? MC_HOUSES_INN : MC_HOUSES, mc[k % mc.length], { tpl: HOME_ROOMS[name] ? 'HOME:' + name : tpl, findDoor: MC_WALLS_ONLY, doorDelta: MC_DOOR[k % mc.length], doorRow: MC_DOOR_ROW[k % mc.length], preferLeft: true, passLayer: MC_FENCES, roofLayer: MC_ROOF_LAYER });

// Wild West Town 상점 4채 (바깥 완성본 그대로 + 짝이 맞는 Wild West 실내 워프 방).
// 건물 몸체(벽·문창·틀·현관·난간·지붕·정면·간판)는 구조물층, 둘레 판자 보도와 계단은 바닥층(걸을 수 있음)에 깐다
const WW_EX = 'Minifantasy_Wild_West_Town_v1.0/Minifantasy_Wild_West_Town_Assets/Premade/Premade_Exterior/Separate_Layers';
const WW_BODY = stack(WW_EX, ['Premade_Exterior_k-walls.png', 'Premade_Exterior_j-doors_windows.png', 'Premade_Exterior_i-props.png', 'Premade_Exterior_h-frame.png',
  'Premade_Exterior_f-porch.png', 'Premade_Exterior_e-railing.png', 'Premade_Exterior_d-roof.png', 'Premade_Exterior_c-facade.png', 'Premade_Exterior_b-signs.png']);
const WW_ROOF = img(join(WW_EX, 'Premade_Exterior_d-roof.png'));
const WW_WALK = stack(WW_EX, ['Premade_Exterior_m-walkway.png', 'Premade_Exterior_l-floor.png']);
// 건물 몸체 덩어리(px)와 문 칸(몸체 왼쪽에서 센 칸). 문은 HOTEL·BARBER가 오른쪽, STORE가 가운데다. (살롱은 중앙 여관을 쌍첨탑 돌집으로 바꾸며 뺐다)
// doorDelta: 찾은 문 칸 왼쪽 끝에서 문짝 가운데까지 픽셀. 이발소 문은 8px, 잡화점 덧문 사이 12px, 호텔 쌍문 18px.
// doorRow: 호텔은 문이 현관 바닥보다 한 줄 위에 있다
const WW_SHOP = {
  HOTEL: { r: { x: 70, y: 40, w: 76, h: 122 }, doorX: 7, doorDelta: 10, doorRow: -1 },
  STORE: { r: { x: 166, y: 56, w: 76, h: 106 }, doorX: 5, doorDelta: -2 },
  BARBER: { r: { x: 358, y: 64, w: 76, h: 96 }, doorX: 7, doorDelta: 4 },
};
const wwWalks = [];
// 원래 자리의 아랫단(bottom)에 맞춰 위로 세운다. 판자 보도는 도로 포장 뒤에 다시 깔도록 기록해 둔다
function putWW(name, kind, tpl, ox, bottom) {
  const { r, doorX, doorDelta, doorRow } = WW_SHOP[kind];
  const b = artBuilding(name, WW_BODY, r, { tpl, doorX, doorDelta, doorRow, roofLayer: WW_ROOF });
  const oy = bottom - b.h + 1;
  const pos = putB(b, ox, oy);
  const wr = { x: r.x - 8, y: r.y, w: r.w + 16, h: r.h + 16 };
  // 판자 보도도 건물 그림과 같은 픽셀만큼 민다 (문짝을 타일 칸에 맞춘 만큼)
  wwWalks.push({ wr, ox: ox - 1, oy, px: b.shift });
  for (let y = 0; y < wr.h / T; y++) for (let x = 0; x <= wr.w / T; x++) {
    let n = 0;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const sx = x * T + px - b.shift;
      if (sx >= 0 && sx < wr.w && WW_WALK.data[((wr.y + y * T + py) * WW_WALK.width + wr.x + sx) * 4 + 3] > 40) n++;
    }
    const i = I(ox - 1 + x, oy + y);
    if (n >= 32 && !forceSolid[i]) streetCells.add(i);
  }
  return pos;
}

const buildings = [];
function putB(b, ox, oy) {
  b.stamp(ox, oy);
  occupy(ox + (b.lead ?? 0), oy, b.w, b.h);
  mark(ox + (b.lead ?? 0), oy, b.w, b.h);
  const dx = ox + b.door[0], dy = oy + b.door[1];
  obj(b.name, 'door', dx, dy);
  forceSolid[I(dx, dy + 1)] = 0;
  streetCells.add(I(dx, dy + 1));
  buildings.push({ ...b, ox, oy, dx, dy });
  return { ox, oy, dx, dy };
}

// 영주 성 (북쪽 성벽 중앙) + 마법사 저택 (북동 성 안, 본관만 깔끔히)
putB(artBuilding('마을 회관', CS_PRE, castleR, { tpl: 'CASTLE', doorDelta: 8, preferLeft: true }), CX - (Math.ceil(castleR.w / T) >> 1), TOWN.top - 22);
// 성 오른쪽 탑은 성 터(y >= 50)보다 위로 솟아 요정의 심연 숲 칸에 걸린다. 숲 나무 그림은 소품 층이라 성(구조물 층)을 덮어
// 탑 가운데가 뚫려 보였다. 성 그림이 있는 숲 칸에서는 나무 그림을 걷어 낸다
{
  const cb = buildings.find((b) => b.name === '마을 회관');
  for (let y = cb.oy; y < cb.oy + Math.ceil(castleR.h / T); y++) for (let x = cb.ox; x < cb.ox + Math.ceil(castleR.w / T); x++) {
    if (!inFaeZone(x, y)) continue;
    let n = 0;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (C.solid.data[((y * T + py) * PW + x * T + px) * 4 + 3] > 40) n++;
    if (!n) continue;
    clearPixels('prop', x, y, 1, 1);
    forceProp[I(x, y)] = 0;
  }
}
// 해자: 영주 성 완성본에서 푸른 물이 반 칸 넘게 찬 칸을 진짜 물(호수와 같은 물)로 바꾼다. 북쪽 탑 사이 물길도 포함한다.
// 다리 칸은 파랗지 않아 그대로 건넌다. 게임은 '해자' 오브젝트에서 물을 채워 호수 생물·헤엄·낚시를 그대로 쓰고,
// 그림은 성 완성본의 해자 그대로 둔다(map.ts moatCells). 성 지하 비밀 던전으로 가는 물길이 될 자리다
const moatCells = new Set();
{
  const cb = buildings.find((b) => b.name === '마을 회관');
  const cw = Math.ceil(castleR.w / T), chh = Math.ceil(castleR.h / T), d = C.solid.data;
  for (let y = cb.oy; y < cb.oy + chh; y++) for (let x = cb.ox; x < cb.ox + cw; x++) {
    let n = 0;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const k = ((y * T + py) * PW + x * T + px) * 4;
      if (d[k + 3] > 200 && d[k + 2] > 150 && d[k + 2] > d[k] + 60 && d[k + 2] > d[k + 1] + 25) n++;
    }
    if (n < 32) continue;
    const i = I(x, y);
    movePixels('solid', 'ground', x, y, 1, 1);
    forceSolid[i] = 0;
    waterCells.add(i); lakeCells.add(i); moatCells.add(i);
  }
  // 다리와 탑이 물길을 끊으므로 이어진 물 덩어리마다 '해자' 오브젝트를 하나씩 둔다 (게임은 오브젝트마다 물을 채운다)
  const seen = new Set();
  let parts = 0;
  for (const c of [...moatCells].sort((p, q) => p - q)) {
    if (seen.has(c)) continue;
    obj('해자', 'lake', c % W, (c / W) | 0);
    parts++;
    const q = [c];
    seen.add(c);
    for (let k = 0; k < q.length; k++) for (const n of [q[k] + 1, q[k] - 1, q[k] + W, q[k] - W]) if (moatCells.has(n) && !seen.has(n)) { seen.add(n); q.push(n); }
  }
  console.log(`해자 물 ${moatCells.size}칸, 물 덩어리 ${parts}`);
}
putB(artBuilding('마법사 저택', WZ_HOUSE, wizR, { tpl: 'WIZARD', doorDelta: 8, preferLeft: true, roofLayer: img(join(WZ, 'i-roof.png')) }), 173, 74);

// 성 안 북서 (영주 성 왼쪽, y=75..106)
putB(MCB('기둥의 집', 4, 'MC_L'), 104, 75);
putB(MCB('경비 초소', 3, 'SHERIFF'), 117, 76);
putB(MCB('의원', 2, 'MC_L'), 104, 86);
putB(MCB('무상 학교', 13, 'SCHOOL'), 117, 86);
// 방앗간: Towns2 나무 널 풍차집(88×104px 여덟 장). 지도에는 날개를 뺀 몸통만 굽고(벽·종이 지도용), 날개가 도는 여덟 장은
// 그림자까지 합쳐 windmill.png로 따로 구워 게임이 몸통 위에 그린다(render/windmill.ts). 네모 11×12칸은 날개가 도는 자리까지라 나무·소품이 들어오지 않는다.
// 그림 속 문짝이 5번째 칸·11번째 줄에 꼭 맞는다. 날개 끝이 의원 앞길(94줄)을 가리지 않게 문을 106줄에 둔다
const MILL = (() => {
  const dir = 'Minifantasy_Towns2_v1.5/Minifantasy_Towns2_Assets/Structures/Wooden Plank Windmill/Outdoor/Minifantasy_TownsIIWindmill';
  const F = img(dir + 'Frames.png'), BS = img(dir + 'BladesShadow.png'), GS = img(dir + 'BuildingShadow.png');
  const fw = 88, fh = 104, n = 8;
  const at = (im, f, x, y) => (y * im.width + f * fw + x) * 4;
  const rgb = (f, x, y) => { const i = at(F, f, x, y); return F.data[i + 3] ? (F.data[i] << 16) | (F.data[i + 1] << 8) | F.data[i + 2] : -1; };
  // 몸통 = 여덟 장에서 날개가 비킨 순간의 색. 날개 색은 몸통이 닿지 않는 바깥 열에서 모은다. 한 장이라도 비면 몸통이 아니다
  const blade = new Set();
  for (let f = 0; f < n; f++) for (let y = 0; y < fh; y++) for (const x of [...Array(22).keys(), ...Array.from({ length: 22 }, (_, k) => 66 + k)]) blade.add(rgb(f, x, y));
  const body = new PNG({ width: fw, height: fh }), wall = new PNG({ width: fw, height: fh });
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    const seen = new Map();
    for (let f = 0; f < n; f++) seen.set(rgb(f, x, y), (seen.get(rgb(f, x, y)) ?? 0) + 1);
    if (seen.has(-1)) continue;
    const by = [...seen].sort((a, b) => b[1] - a[1]);
    const c = (by.find(([k]) => !blade.has(k)) ?? by[0])[0], i = (y * fw + x) * 4;
    body.data.set([c >> 16, (c >> 8) & 255, c & 255, 255], i);
    if (y < fh - 4 * T) wall.data[i + 3] = 255; // 아래 세 줄만 막고 그 위 탑은 지붕처럼 뒤로 지나간다
  }
  const sheet = new PNG({ width: fw * n, height: fh });
  for (let f = 0; f < n; f++) {
    over(sheet, GS, f * fw, 0, fw, fh, f * fw, 0);
    over(sheet, F, f * fw, 0, fw, fh, f * fw, 0);
    // 날개 그림자는 몸통에만 진다 (날개 픽셀은 건너뛴다)
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const i = (y * fw + x) * 4, s = at(BS, f, x, y), a = BS.data[s + 3] / 255;
      if (!a || !body.data[i + 3] || rgb(f, x, y) !== ((body.data[i] << 16) | (body.data[i + 1] << 8) | body.data[i + 2])) continue;
      for (let c = 0; c < 3; c++) sheet.data[at(sheet, f, x, y) + c] = Math.round(sheet.data[at(sheet, f, x, y) + c] * (1 - a) + BS.data[s + c] * a);
    }
  }
  return { body, wall, sheet };
})();
putB(artBuilding('방앗간', MILL.body, { x: 0, y: 0, w: 88, h: 96 }, { tpl: 'HOME:방앗간', doorX: 5, roofLayer: MILL.wall }), 103, 95);
const smPos = putB(MCB('대장간', 5, 'SMITHY'), 117, 97);
// 지붕 위에 얹던 화로 그림은 뺐다 (집 위에 화로가 떠 있는 것처럼 보였다)
artBlock('solid', ANVIL, { x: 8, y: 10, w: 16, h: 16 }, smPos.ox + 12, smPos.oy + 4, 20);

// 중앙 광장 아래 중추 대저택 & 상점 (y=107..128)
putB(MCB('직물점', 0, 'MC_L'), 104, 108);
putB(MCB('철의 기사 집', 7, 'MC_R'), 119, 107); // 보라 큰 첨탑 저택
// 중앙 여관: 빨간 쌍첨탑 돌집(mc[8]) + 넓힌 돌집 술집 홀(TAVERN). 아랫단은 옛 살롱과 같은 124줄에 맞춘다
putB(MCB('중앙 여관', 8, 'TAVERN'), 136, 124 - Math.ceil(mc[8].h / T) + 1);
putWW('잡화점', 'STORE', 'STORE', 152, 120);
putWW('의수상점', 'BARBER', 'BARBER', 168, 121);
putWW('정거장 숙소', 'HOTEL', 'INN', 184, 123);

// 중하단부 & 정원 왼쪽 (y=121..145)
putB(MCB('목수의 집', 2, 'MC_L'), 104, 120);
putB(MCB('수레 공방', 3, 'MC_L'), 118, 124);
putB(MCB('과수원지기 집', 11, 'MC_R'), 134, 128); // 보라 계단 저택
putB(MCB('남쪽 이층집', 10, 'MC_R'), 151, 124); // 초록 발코니 저택
putB(MCB('빵집', 13, 'MC_R'), 167, 124);
putB(MCB('보온석 창고', 0, 'BANK'), 167, 134);

// 남쪽 성벽 위 두 줄 빼곡한 살림집 (y=132..166)
putB(MCB('골목 서쪽 집', 5, 'MC_L'), 104, 145);
putB(MCB('약초꾼의 집', 4, 'MC_L'), 104, 156);
putB(MCB('농가', 14, 'MC_L'), 119, 136);
putB(MCB('남문 농가', 2, 'MC_L'), 119, 148);
putB(MCB('재봉사 집', 3, 'MC_L'), 133, 145);
putB(MCB('창고지기의 집', 9, 'MC_L'), 133, 156);
putB(MCB('골목 동쪽 집', 1, 'MC_L'), 156, 142);
putB(MCB('강둑집', 14, 'MC_L'), 156, 156);

// 주인공 집 + 집 앞 밭 (성 안 남동쪽 빈터, 4분면 정원 아래).
// 밭은 예전 넓은 밭(28×11)의 4분의 1인 14×6칸이다. 밭 전체를 FIELD로 깔면 게임(map.ts)이 문에서 가장 가까운 4×3칸만
// 일궈진 주인공 고랑(HOME_FIELD)으로 두고, 나머지는 돌·잡초·그루터기가 덮인 버려진 밭으로 바꾼다. 주인공이 하나씩 걷어내며 넓힌다
// 주인공 집은 짚지붕 초가다: Towns2 회벽 집 견본(맨 왼쪽 초가 86×48px)에서 왼쪽 창 한 칸(16px, 지붕 무늬 한 주기)을
// 잘라 내어 70×48px(9×6칸)로 줄인다. 실내는 작은 살림방(HOME_ROOMS '주인공 집', 10×8칸)이다
const HUT_IM = (() => {
  const src = img('Minifantasy_Towns2_v1.5/Minifantasy_Towns2_Assets/Buildings/Stucco_Building/Outdoor/Minifantasy_TownsIIStuccoBuildingSamples.png');
  const o = new PNG({ width: 70, height: 48 });
  PNG.bitblt(src, o, 17, 56, 19, 48, 0, 0); // 왼쪽 끝 벽과 첫 기둥
  PNG.bitblt(src, o, 52, 56, 51, 48, 19, 0); // 문·오른쪽 창·오른쪽 끝
  return o;
})();
putB(artBuilding('주인공 집', HUT_IM, { x: 0, y: 0, w: 70, h: 48 }, { tpl: 'HOME:주인공 집', doorX: 3, doorDelta: 3 }), 177, 148);
// 주인공 집 왼쪽 축사 터(7×6). 처음엔 빈터이고, 목수에게 값을 치르면 여기에 주인공 축사가 선다(village/livestock.ts orderPlayerBarn).
// 골목·소품이 지나가지 않게 비워 둔다. 마을 축사는 이 터와 주인공 집 둘레에 서지 않는다(livestock.ts spotFitsBarn)
const BARN_LOT = { x: 169, y: 144, w: 7, h: 6 };
occupy(BARN_LOT.x, BARN_LOT.y, BARN_LOT.w, BARN_LOT.h);
objects.push({ name: '축사 터', type: 'barnLot', x: BARN_LOT.x * T, y: BARN_LOT.y * T, w: BARN_LOT.w * T, h: BARN_LOT.h * T });
// 오른쪽 축사 터(7×6): 왼쪽 터와 주인공 집을 사이에 두고 대칭(집과 1칸 간격). 목수에게 맡기면 두 번째 외양간이 선다.
// 게임은 BARN_LOTS[0]을 왼쪽 터로 읽으므로 왼쪽 터 바로 뒤에 둔다(village/homeWorks.ts)
const BARN_LOT_R = { x: 187, y: 144, w: 7, h: 6 };
occupy(BARN_LOT_R.x, BARN_LOT_R.y, BARN_LOT_R.w, BARN_LOT_R.h);
objects.push({ name: '오른쪽 축사 터', type: 'barnLot', x: BARN_LOT_R.x * T, y: BARN_LOT_R.y * T, w: BARN_LOT_R.w * T, h: BARN_LOT_R.h * T });
const HOME_FARMS = [{ x: 173, y: 155, w: 14, h: 6 }];
for (const f of HOME_FARMS) for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) fieldCells.add(I(x, y));
const WELL_AT = [189, 157];
// 밭 아래 풀밭: 목수가 밭을 아래로 넓힐 자리(1차 y 161~162, 2차 y 163~166, x 173~186)와 집 아래 채집거리(HOME_GATHER).
// 골목이 이 안을 지나지 않게 한다(paveTownRoads). 낚시꾼의 집을 우물 오른쪽으로 옮기자 그 골목이 y=162 줄로 났었다
const HOME_YARD = { x: 170, y: 161, w: 32, h: 7 };

// 낚시꾼의 집: 성 안 주인공 집 남동쪽, 우물 오른쪽 빈터. 낚시꾼 식구는 해자에서 고기를 잡는다 (성 밖은 위험하다)
// 예전에는 주인공 집 바로 오른쪽(190,141)에 있었으나, 그 자리를 오른쪽 축사 터로 비우려고 아래로 옮겼다(2026-12-18).
// 건물 ID 순서와 실내 방 자리를 지키려고 바이킹 회관 다음, 나무꾼 집 앞에 그대로 둔다
buildings.push({ name: '바이킹 회관', dx: VIKING_HALL_DOOR[0], dy: VIKING_HALL_DOOR[1], tpl: 'VIKING' });
putB(MCB('낚시꾼의 집', 3, 'MC_L'), 191, 151);
{
  const hb = MCB('나무꾼 집', 12, 'MC_L');
  for (let y = 198; y < 214; y++) for (let x = 185; x < 203; x++) {
    forceSolid[I(x, y)] = 0; forceProp[I(x, y)] = 0; clearPixels('solid', x, y, 1, 1); clearPixels('prop', x, y, 1, 1);
  }
  putB(hb, 187, 200);
  addSePath(192, 208, 2, 10);
}
// 부모님 집: 6장부터 부모가 옮겨 가 사는 작은 집 (성 안 서쪽, 목수의 집과 골목 서쪽 집 사이). 주인공 집과 같은 모양
putB(MCB('부모님 집', 12, 'MC_L'), 105, 130);
// 고원 나무집: 남서 바위고원 맨 윗단의 Elven Kingdom 큰 나무집 (아직 빈 집). 구조물층(Y-정렬)에 가을 그림을 그리고,
// 마루·밑동 줄만 막고 위쪽 잎 덩어리는 뒤로 지나간다. 계절마다 네 벌 중 하나로 바뀐다 (SEASON_GROUP 3)
const ELF_SWAP = []; // { layer, x0, y0, w, h, ims: 계절 4벌 그림 } — 굽기에서 칸마다 계절 그림을 잘라 쓴다
const cropPng = (im, r) => { const o = new PNG({ width: r.w, height: r.h }); PNG.bitblt(im, o, r.x, r.y, r.w, r.h, 0, 0); return o; };
putB({
  name: '고원 나무집', w: ELF_HOUSE.w, h: ELF_HOUSE.h, door: ELF_HOUSE.door, shift: 0, lead: 0, tpl: 'ELF',
  stamp(ox, oy) {
    paint('solid', ELF_PRE, ELF_VAR[2], ox, oy);
    for (let cy = 0; cy < ELF_HOUSE.h; cy++) for (let cx = 0; cx < ELF_HOUSE.w; cx++) {
      if (!elfCellPx(cx, cy)) continue;
      const i = I(ox + cx, oy + cy);
      forceSolid[i] = 1; SEASON_GROUP.solid[i] = 3;
      const door = cx === ELF_HOUSE.door[0] && cy === ELF_HOUSE.door[1];
      if (!ELF_BASE.has(cx + ',' + cy) && !door) objects.push({ name: '고원 나무집 잎', type: 'walk', x: (ox + cx) * T, y: (oy + cy) * T, w: T, h: T });
    }
    ELF_SWAP.push({ layer: 'solid', x0: ox, y0: oy, w: ELF_HOUSE.w, h: ELF_HOUSE.h, ims: ELF_VAR.map((r) => cropPng(ELF_PRE, r)) });
  },
}, elfAt[0], elfAt[1]);

// 마을 밭 (성 안 남서쪽 빈터 두 곳). 성 밖은 위험해서 농가는 모두 성 안에서 짓는다.
// 게임(village/farmEconomy.ts)은 농부 집마다 가까운 밭 칸을 나눠 준다. 주인공 집 앞 밭과는 이어지지 않는다
const TOWN_FIELDS = [
  { x: 116, y: 157, w: 15, h: 9 }, // 남문 농가 아래 (약초꾼의 집과 창고지기의 집 사이)
  { x: 104, y: 140, w: 11, h: 3 }, // 부모님 집 아래
];
for (const r of TOWN_FIELDS) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) fieldCells.add(I(x, y));
for (const i of WALL_BAND_FIELD) fieldCells.add(i); // 남문 서쪽 성벽 안쪽 띠
// 마을 우물: 남서쪽 마을 밭 왼쪽 아래 (약초꾼의 집과 밭 사이). 우물 그림은 게임이 그린다(map.ts villageWells: 오브젝트 바로 위 칸)
const VILLAGE_WELL_AT = [115, 166];
occupy(VILLAGE_WELL_AT[0], VILLAGE_WELL_AT[1] - 1, 1, 1);
obj('마을 우물', 'well', ...VILLAGE_WELL_AT);
// 집 앞 우물 + 새터 부지
obj('집 앞 우물', 'well', ...WELL_AT);
const lots = [
  { x: 158, y: 184, w: 7, h: 6 },
  { x: 168, y: 184, w: 7, h: 6 },
  { x: 158, y: 194, w: 7, h: 6 },
  { x: 168, y: 194, w: 7, h: 6 },
];
for (const [k, l] of lots.entries()) objects.push({ name: `새터 부지 ${k + 1}`, type: 'lot', x: l.x * T, y: l.y * T, w: l.w * T, h: l.h * T });

// 출구·초소·던전
obj('서쪽 교역로', 'exit', 0, 150);
obj('동쪽 철교', 'exit', W - 1, 196);
obj('북쪽 학교길', 'exit', 110, 0);
obj('남쪽 농지길', 'exit', passS + 1, OUTDOOR_H - 1);
obj('북문 초소', 'outpost', 116, 46);
obj('산악 요새 던전 입구', 'dungeon', 220, 72); // 요정의 심연 완성본의 요정 문(아치) 바로 앞

// 구역 오브젝트
objects.push({ name: '바이킹 영지', type: 'district', x: 0, y: 0, w: 136 * T, h: 112 * T });
objects.push({ name: '요정의 심연', type: 'district', x: 142 * T, y: 0, w: (W - 142) * T, h: 124 * T });
objects.push({ name: '가을빛 구릉', type: 'district', x: 0, y: 112 * T, w: 150 * T, h: (OUTDOOR_H - 112) * T });
objects.push({ name: '고대 단풍 숲', type: 'district', x: 150 * T, y: 120 * T, w: (W - 150) * T, h: (OUTDOOR_H - 120) * T });
objects.push({ name: '성벽 마을', type: 'district', x: TOWN.x0 * T, y: TOWN.top * T, w: (TOWN.x1 - TOWN.x0) * T, h: (TOWN.bottom - TOWN.top) * T });

// 성 안 포장길: 광장을 돌로 깔고, 광장에서 남문·서문·동문까지 큰길(3칸 폭)을, 집 문마다 가장 가까운 포장길까지 골목(1칸 폭)을 잇는다
function paveTownRoads() {
  const inRect = (x, y) => x >= TOWN.x0 - 2 && x < TOWN.x1 + 2 && y >= TOWN.top + 4 && y <= TOWN.bottom + 2;
  const blocked = (x, y) => {
    if (!inRect(x, y)) return true;
    const i = I(x, y);
    return !!(occ[i] || forceSolid[i] || forceProp[i] || fieldCells.has(i)) || (x === WELL_AT[0] && y === WELL_AT[1] - 1);
  };
  const nearWall = (x, y) => blocked(x - 1, y) || blocked(x + 1, y) || blocked(x, y - 1) || blocked(x, y + 1);
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // 방향 상태를 둔 다익스트라: 꺾을 때 비용을 더해 곧게 뻗은 길을 고르고, 건물 벽에 붙은 칸은 꺼린다
  function route(from, isGoal, avoid = () => false) {
    const N = W * H * 4, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), heap = [];
    const push = (d, s) => { heap.push([d, s]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    for (let d = 0; d < 4; d++) { const s = I(...from) * 4 + d; dist[s] = 0; push(0, s); }
    while (heap.length) {
      const [d, s] = pop();
      if (d > dist[s]) continue;
      const c = s >> 2, dir = s & 3, x = c % W, y = (c / W) | 0;
      if (isGoal(x, y)) {
        const path = [];
        for (let t = s; t >= 0; t = prev[t]) path.push(t >> 2);
        return path;
      }
      for (let nd = 0; nd < 4; nd++) {
        const nx = x + DIRS[nd][0], ny = y + DIRS[nd][1];
        if (blocked(nx, ny) || avoid(nx, ny)) continue;
        const ns = I(nx, ny) * 4 + nd, cost = d + 1 + (nd !== dir ? 3 : 0) + (nearWall(nx, ny) ? 2 : 0) - (streetCells.has(I(nx, ny)) ? 0.5 : 0);
        if (cost < dist[ns]) { dist[ns] = cost; prev[ns] = s; push(cost, ns); }
      }
    }
    return [];
  }
  const main = new Set();
  // 광장: 영주 성 문 앞부터 여관·잡화점 지붕 위까지 비어 있는 칸을 모두 포장
  for (let y = 85; y <= 105; y++) for (let x = 130; x <= 171; x++) if (!blocked(x, y)) main.add(I(x, y));
  const PLAZA = [PLAZA_CX, PLAZA_CY + 4];
  const gates = [
    (x, y) => x >= passS && x < passS + 3 && y >= TOWN.bottom - 2, // 남문
    (x, y) => x <= TOWN.x0 + 4 && y >= SIDE_Y && y < SIDE_Y + 3, // 서쪽 쪽문
    (x, y) => x >= TOWN.x1 - 5 && y >= SIDE_Y && y < SIDE_Y + 3, // 동쪽 쪽문
  ];
  for (const g of gates) for (const c of route(PLAZA, g)) main.add(c);
  // 동서 쪽문을 곧게 잇는 길
  for (const c of route([TOWN.x0 + 3, SIDE_Y + 1], gates[2])) main.add(c);
  // 큰길은 3칸 폭으로 넓힌다
  for (const c of [...main]) {
    const x = c % W, y = (c / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!blocked(x + dx, y + dy) && inTownFloor(x + dx, y + dy)) main.add(I(x + dx, y + dy));
  }
  for (const c of main) streetCells.add(c);
  // 골목: 성 안 집 문 앞에서 가장 가까운 포장길까지. 주인공 밭을 넓힐 자리와 집 아래 채집거리(HOME_YARD)는 지나가지 않는다
  const inHomeYard = (x, y) => x >= HOME_YARD.x && x < HOME_YARD.x + HOME_YARD.w && y >= HOME_YARD.y && y < HOME_YARD.y + HOME_YARD.h;
  for (const b of buildings) {
    if (!b.w || !inTownFloor(b.dx, b.dy + 1)) continue;
    for (const c of route([b.dx, b.dy + 1], (x, y) => main.has(I(x, y)), inHomeYard)) { main.add(c); streetCells.add(c); }
  }
  // 포장: 성 안 바닥에서 길로 잡힌 칸(성문 통로·문 앞 포함)만 돌을 깐다
  let n = 0;
  for (const c of streetCells) {
    const x = c % W, y = (c / W) | 0;
    if (!inTownFloor(x, y)) continue;
    over(C.ground, MC_GROUND, HUB_STONE.x + ((x * T) % HUB_STONE.w), HUB_STONE.y + ((y * T) % HUB_STONE.h), T, T, x * T, y * T);
    n++;
  }
  console.log(`성 안 포장길 ${n}칸`);
  for (const w of wwWalks) paint('ground', WW_WALK, w.wr, w.ox, w.oy, { px: w.px });
}
paveTownRoads();

// 성 안 가로등·작은 소품
const mcLamp = { x: 264, y: 152, w: 12, h: 32 };
for (const [lx, ly] of [[146, 92], [156, 92], [146, 102], [156, 102], [115, 96], [176, 108], [164, 134]]) {
  if (!occ[I(lx, ly)] && !forceSolid[I(lx, ly)] && !forceProp[I(lx, ly)]) {
    artBlock('prop', MC_IPROPS, mcLamp, lx, ly, 6);
    objects.push({ name: '가로등', type: 'walk', x: lx * T, y: ly * T, w: 2 * T, h: 3 * T });
  }
}
const mcSmallProps = blobs(MC_IPROPS, 8, 8).filter((b) => b.w <= 20 && b.h <= 20);
for (let k = 0; k < 22; k++) {
  const b = mcSmallProps[k % mcSmallProps.length], tw = Math.ceil(b.w / T), th = Math.ceil(b.h / T);
  const px = Math.floor(IN.x0 + 2 + h01(k, 1, 91) * (IN.x1 - IN.x0 - 6));
  const py = Math.floor(IN.y0 + 2 + h01(k, 2, 91) * (IN.y1 - IN.y0 - 6));
  let ok = true;
  for (let y = -1; y <= th && ok; y++) for (let x = -1; x <= tw; x++) {
    const i = I(px + x, py + y);
    if (!inTown(px + x, py + y) || occ[i] || forceSolid[i] || forceProp[i] || roadCells.has(i) || streetCells.has(i) || fieldCells.has(i) || L[LAYER.prop][i]) ok = false;
  }
  if (ok) artBlock('prop', MC_IPROPS, b, px, py, 8);
}

// ───────────────────────── 5. 워프 실내 (y: 248..431) ─────────────────────────
// Premade_Interior 분리 레이어 불러오기
const VK_I = 'Minifantasy_Viking_Village_v1.0/Viking_Village/Premade/Premade_Interior/Separate_Layers';
const VKI_G = stack(VK_I, ['Premade_Interior_i-floor_1st_floor.png', 'Premade_Interior_f-wooden_platform.png', 'Premade_Interior_d-stairs.png']);
const VKI_W = img(join(VK_I, 'Premade_Interior_g-walls.png'));
const VKI_P = img(join(VK_I, 'Premade_Interior_e-props.png'));
const VKI_F2 = img(join(VK_I, 'Premade_Interior_h-floor_2nd_floor.png'));
// 완성본을 원본 층 순서 그대로 겹친 한 장(에셋의 Mockup_Interior.png와 같은 그림). 방을 다 놓은 뒤 이 색으로 맞춘다(matchVikingArt)
const VKI_FULL = stack(VK_I, ['j-bg', 'i-floor_1st_floor', 'h-floor_2nd_floor', 'g-walls', 'f-wooden_platform', 'e-props', 'd-stairs', 'c-shadows',
  'b-light_effect_1', 'a-light_effect_2'].map((n) => `Premade_Interior_${n}.png`));
/** 바이킹 회관 1층의 2층 계단 칸 (방 왼쪽 위 기준) */
const VIKING_STAIRS = [24, 7];
const VKI_D = stack(VK_I, ['Premade_Interior_c-shadows.png', 'Premade_Interior_b-light_effect_1.png', 'Premade_Interior_a-light_effect_2.png']);

const MC_I = 'Minifantasy_Medieval_City_v1.1/Minifantasy_Medieval_City_Assets/Premade/Premade_Interior/Separate_Layers';
const MCI_G = stack(MC_I, ['Premade_Interior_f-floor.png', 'Premade_Interior_c-stairs.png']);
const MCI_W = img(join(MC_I, 'Premade_Interior_e-walls.png'));
const MCI_DR = img(join(MC_I, 'Premade_Interior_d-doors.png'));
const MCI_P = img(join(MC_I, 'Premade_Interior_b-props.png'));
const MCI_D = img(join(MC_I, 'Premade_Interior_a-shadows.png'));
const MC_PROPS = img('Minifantasy_Medieval_City_v1.1/Minifantasy_Medieval_City_Assets/Props/Props.png');

const WZ_I = 'Minifantasy_Wizards_Academy_v1.0/Minifantasy_Wizards_Academy_Assets/Premade/Premade_Interior/Separate_Layers';
const WZI_G = stack(WZ_I, ['m-floor.png', 'l-rugs.png', 'k-rug_shadows.png']);
const WZI_W = img(join(WZ_I, 'j-walls.png'));
const WZI_DR = img(join(WZ_I, 'i-doors.png'));
const WZI_P = stack(WZ_I, ['h-props_1.png', 'g-props_2.png']);
const WZI_D = stack(WZ_I, ['e-prop_shadows.png', 'd-wall_shadows.png', 'c-candles.png', 'b-darkness_effect_2.png']);

const CS_I = 'Minifantasy_CastlesAndStrongholds_v.2.0/Minifantasy_CastlesAndStrongholds_Assets/Premades/Indoor/Separate Layers';
const CSI_G = img(join(CS_I, 'CastleIndoor_e-ground.png'));
const CSI_W = img(join(CS_I, 'CastleIndoor_c-wall.png'));
const CSI_P = stack(CS_I, ['CastleIndoor_b-props1.png', 'CastleIndoor_d-props2.png']);
const CSI_D = img(join(CS_I, 'CastleIndoor_a-shadows.png'));

const WW_I = 'Minifantasy_Wild_West_Town_v1.0/Minifantasy_Wild_West_Town_Assets/Premade/Premade_Interior/Separate_Layers';
const WWI_G = stack(WW_I, ['Premade_Interior_g-floor.png', 'Premade_Interior_b-stairs.png']);
const WWI_W = stack(WW_I, ['Premade_Interior_f-walls.png', 'Premade_Interior_e-wall interior.png']);
const WWI_DR = img(join(WW_I, 'Premade_Interior_d-doors_windows.png'));
const WWI_P = img(join(WW_I, 'Premade_Interior_c-props.png'));
const WWI_D = img(join(WW_I, 'Premade_Interior_a-shadows.png'));
// 서부 실내의 문·창문(d-doors_windows)은 장식층(작물 층)에 그리는데, 장식층은 벽(구조물 층)보다 아래라 벽에 덮인다.
// 출구 통로를 비울 때 벽을 장식층으로 내리는 것도 문 위에 벽을 덮는다. 그래서 방을 다 그린 뒤(걷는 칸 계산 뒤)
// 문·창문 그림을 장식층 맨 위에 한 번 더 얹고, 벽 픽셀이 남은 자리는 구조물 층 벽 위에도 얹는다(applyWWOverlay)
// { ox, oy, r: 원본 자르는 자리, px: 방 그림을 민 픽셀, extra: 덧붙일 문 [{ sx, sy, w, h, dx, dy(방 왼쪽 위 기준 px) }] }
const WW_OVERLAY = [];

// 고원 나무집 실내: IndoorMockup1(10배 확대) 방 다섯 개 중 계절에 맞는 넷을 1배로 줄여 쓴다. 방 하나 56×88px = 7×11칸.
// 봄 붉은 방(0), 여름 옅은 갈색 방(1), 가을 흰 방(4), 겨울 장밋빛 방(3). 계절마다 방이 통째로 바뀐다
const ELF_MOCK = img(join(ELF_DIR, 'IndoorMockup1.png'));
const ELF_EXIT = [3, 8]; // 방 안쪽 좌표. 출구는 앞쪽 턱(8줄)의 두 그루터기 사이 틈이다
const elfMockAt = (k, x, y) => (((y * 10) + 5) * ELF_MOCK.width + (8 + 80 * k + x) * 10 + 5) * 4;
// 앞쪽 턱 72px 줄에서 밝은 그루터기 두 덩이를 찾아 그 사이 틈 가운데를 잰다(계절마다 색만 달라 밝기 80으로 가른다).
// 틈 가운데가 출구 칸 가운데에 오도록 방 그림을 옆으로 미는 px를 돌려준다(그림 x = 원본 x + 민 px)
const elfExitShift = (k) => {
  const bright = (x) => { const s = elfMockAt(k, x, 72); return (ELF_MOCK.data[s] * 3 + ELF_MOCK.data[s + 1] * 6 + ELF_MOCK.data[s + 2]) / 10 >= 80; };
  const runs = [];
  for (let x = 8; x < 48; x++) if (bright(x)) { if (runs.length && runs.at(-1)[1] === x - 1) runs.at(-1)[1] = x; else runs.push([x, x]); }
  if (runs.length !== 2) throw new Error(`나무집 방 ${k}: 앞 턱 그루터기를 둘 찾지 못했다 (${JSON.stringify(runs)})`);
  const gap = (runs[0][1] + 1 + runs[1][0]) / 2; // 틈 [run0 끝+1, run1 시작) 가운데
  return Math.round(ELF_EXIT[0] * T + T / 2 - gap);
};
const ELF_SHIFT = (() => {
  const s = [0, 1, 4, 3].map(elfExitShift);
  if (new Set(s).size !== 1) throw new Error(`나무집 방마다 출구 틈 자리가 다르다: ${s}`);
  console.log(`고원 나무집 방: 그루터기 사이 틈을 출구 칸에 맞춰 ${s[0]}px 민다`);
  return s[0];
})();
const ELF_ROOMS = [0, 1, 4, 3].map((k) => {
  const o = new PNG({ width: 56, height: 88 });
  for (let y = 0; y < 88; y++) for (let x = 0; x < 56; x++) {
    const sx = x - ELF_SHIFT;
    if (sx < 0 || sx >= 58) continue; // 원본 방 둘레 밖(왼쪽 끝)은 비워 둔다. 오른쪽 58까지는 방 사이 검은 여백이다
    const sk = elfMockAt(k, sx, y);
    ELF_MOCK.data.copy(o.data, (y * 56 + x) * 4, sk, sk + 4);
  }
  return o;
});
// 바닥 = 1..5 × 4..7, 출구 = (3, 8). 계절마다 가구가 놓인 칸(방 안쪽 좌표). 게임이 계절에 맞춰 막는다(map.ts applySeasonRooms)
const ELF_FURN = [
  [[1, 4], [2, 4], [3, 4], [4, 4], [1, 6]], // 봄: 침대 앞 초록 천막, 탁자
  [[3, 4], [3, 5], [3, 6]], // 여름: 화분, 둥근 탁자
  [[1, 4], [4, 6]], // 가을: 작은 탁자, 방석 가운데 돌
  [[3, 4], [3, 5], [3, 6], [1, 6], [5, 6]], // 겨울: 화분, 둥근 탁자, 푸른 구슬 둘
];
// 주인공 축사 실내: Farm 팩 MockupIndoor(10배 확대)를 1배로 줄인 224×104px = 28×13칸 헛간.
// 그림에 박힌 사람·염소·돼지는 옆 바닥 무늬로 덮어 지운다(가축은 게임이 그린다)
const FARM_DIR = 'Minifantasy_Farm_v3.0/Minifantasy_Farm_Assets';
const BARN_ROOM_IM = (() => {
  const src = img(join(FARM_DIR, 'MockupIndoor.png'), 10);
  const o = new PNG({ width: src.width, height: src.height });
  src.data.copy(o.data);
  const ERASE = [[91, 49, 11, 11], [177, 33, 18, 11], [173, 69, 13, 10], [184, 66, 13, 10], [199, 67, 13, 10], [188, 75, 13, 10]];
  const inErase = (x, y) => ERASE.some(([ex, ey, ew, eh]) => x >= ex && x < ex + ew && y >= ey && y < ey + eh);
  const SHIFTS = [[-40, 0], [16, 0], [-16, 0], [24, 0], [-24, 0], [32, 0], [-32, 0]];
  for (const [ex, ey, ew, eh] of ERASE) for (let y = ey; y < ey + eh; y++) for (let x = ex; x < ex + ew; x++) {
    const sh = ew > 15 ? [[-40, 0]] : SHIFTS; // 염소: 같은 줄 왼쪽 바닥
    const [sx, sy] = sh.map(([dx, dy]) => [x + dx, y + dy]).find(([qx, qy]) => !inErase(qx, qy)) ?? [x - 40, y];
    src.data.copy(o.data, (y * o.width + x) * 4, (sy * src.width + sx) * 4, (sy * src.width + sx) * 4 + 4);
  }
  return o;
})();
// 축사 바닥 칸(방 안쪽 좌표, 그림을 오른쪽으로 4px 민 뒤). 건초더미·기둥 둘·오른쪽 우리와 구석·벽은 막는다. 출구 = (14, 11)
const BARN_FLOOR = new Set();
for (const [y, runs] of [
  [4, [[6, 6], [8, 20]]], [5, [[6, 6], [8, 20]]],
  [6, [[6, 8], [10, 19]]], [7, [[6, 8], [10, 19]]], [8, [[6, 8], [10, 19]]],
  [9, [[4, 20]]], [10, [[14, 14]]],
]) for (const [a, b] of runs) for (let x = a; x <= b; x++) BARN_FLOOR.add(y * 100 + x);

// 대장간 실내: Dwarven Workshop 완성본의 붉은 돌 큰 공방(셋째 줄 오른쪽, 152×152px = 19×19칸).
// 화로·증기관·모루 작업대·연장 선반이 다 들어 있다. 출구는 아래 가운데 통로(8..10열)의 맨 아래 칸이다
const DW_I = 'Minifantasy_Dwarven_Workshop_v1.0/Minifantasy_Dwarven_Workshop_Assets/Premades/Premade_Workshops/Separate_Layers/Interior';
const DWI_G = stack(DW_I, ['Premade_Interior_j-floor.png', 'Premade_Interior_i-stairs.png']);
const DWI_W = stack(DW_I, ['Premade_Interior_h-walls.png', 'Premade_Interior_g-chimneys.png']);
const DWI_P = stack(DW_I, ['Premade_Interior_f-props_1.png', 'Premade_Interior_e-props_2.png']);
const DWI_D = stack(DW_I, ['Premade_Interior_d-shadows.png', 'Premade_Interior_c-prop_shadows_and_lights.png']);

// ── 살림집 방: Towns 1(옛 실내 조각)·Towns 2(회벽·벽돌 실내 조각)로 짜 맞춘다 ──
// 조각 묶음(kit)마다 3×5칸짜리 작은 방 조각(nine: 왼쪽 위 px)이 있다: 0·1줄 윗벽, 2줄 옆벽+바닥, 3·4줄 아랫벽.
// 이 조각을 가장자리·가운데로 나눠 늘려 방 틀을 그리고(9조각 늘리기), 바닥은 바닥 조각(floor) 8×8을 되풀이해 깐다.
// 창(windows, 8×16)은 윗벽에 얹는다. 가구는 집 이름으로 정한 난수로 골라 놓아 집마다 배치가 다르다
const T1I = 'Minifantasy_Towns_v3.0/_Legacy_Assets/(legacy2.1)Tileset/(Legacy2.1)Indoor';
const T2B = 'Minifantasy_Towns2_v1.5/Minifantasy_Towns2_Assets/Buildings';
const T1P = img('Minifantasy_Towns_v3.0/Minifantasy_Towns_Assets/Props/Minifantasy_TownsProps.png');
const T2P = img('Minifantasy_Towns2_v1.5/Minifantasy_Towns2_Assets/Props/Minifantasy_TownsIIProps.png');
const T1_WIN = [[0, 104], [8, 104], [16, 104], [24, 104], [32, 104]];
const T1_HOUSE1 = img(join(T1I, '(Legacy2.1)Minifantasy_TownsIndoorHouse1.png'));
// 벽돌 묶음은 바닥 조각이 체크무늬뿐이라 살림집에 튄다. 바닥만 회벽 집 나무 바닥(floorIm)을 깐다
const HOME_KITS = {
  plaster: { im: T1_HOUSE1, nine: [8, 0], floor: [16, 16], windows: T1_WIN },
  plaster2: { im: img(join(T1I, '(Legacy2.1)Minifantasy_TownsIndoorHouse2.png')), nine: [8, 0], floor: [16, 16], windows: T1_WIN },
  stucco: { im: img(join(T2B, 'Stucco_Building/Indoor/Minifantasy_TownsIIStuccoBuildingIndoorTileset.png')), nine: [32, 8], floor: [40, 24], windows: [[24, 136], [40, 136], [56, 136], [64, 136]] },
  brick: { im: img(join(T2B, 'Brick_Building/Indoor/Minifantasy_TownsIIBrickBuildingIndoorTileset.png')), nine: [24, 8], floor: [16, 16], floorIm: T1_HOUSE1, windows: [[16, 112]] },
  brickTeal: { im: img(join(T2B, 'Brick_Building/Indoor/Minifantasy_TownsIIBrickBuildingIndoorTileset.png')), nine: [168, 8], floor: [16, 16], floorIm: T1_HOUSE1, windows: [[160, 112]] },
};
// 가구 조각 [그림, x, y, w, h]
const HP = {
  bed: [[T1P, 8, 361, 11, 15], [T1P, 24, 361, 11, 15], [T1P, 45, 361, 11, 15], [T1P, 61, 361, 11, 15]],
  bedWide: [[T1P, 80, 361, 15, 13], [T1P, 97, 361, 15, 13]],
  wardrobe: [[T1P, 34, 244, 11, 15], [T1P, 50, 244, 11, 15], [T1P, 66, 244, 11, 15], [T1P, 82, 244, 11, 15], [T1P, 98, 244, 11, 15]],
  shelf: [[T1P, 40, 317, 8, 14], [T1P, 88, 317, 8, 14], [T1P, 136, 316, 8, 15], [T1P, 24, 320, 8, 11], [T1P, 72, 320, 8, 11], [T1P, 120, 320, 8, 11]],
  shelfWide: [[T1P, 56, 341, 16, 14], [T1P, 128, 340, 16, 15], [T1P, 200, 340, 16, 15], [T1P, 32, 344, 16, 11], [T1P, 176, 344, 16, 11], [T1P, 104, 343, 16, 12]],
  low: [[T1P, 8, 347, 16, 8], [T1P, 80, 347, 16, 8], [T1P, 152, 346, 16, 9]],
  table: [[T1P, 24, 215, 16, 9], [T1P, 64, 215, 16, 9], [T1P, 104, 215, 16, 9], [T2P, 80, 40, 16, 16]],
  painting: [[T1P, 10, 184, 12, 7], [T1P, 31, 184, 9, 8], [T1P, 48, 184, 8, 8], [T1P, 64, 184, 8, 8], [T1P, 10, 192, 12, 7], [T1P, 10, 200, 12, 7]],
  sofa: [[T2P, 10, 27, 19, 9], [T2P, 10, 43, 12, 9]],
  rug: [[T2P, 124, 4, 16, 16], [T2P, 124, 28, 16, 16], [T2P, 124, 52, 16, 16], [T2P, 124, 76, 16, 16], [T2P, 124, 100, 16, 16]],
};
// 가게 가구 [그림, x, y, w, h]. top = 윗벽 따라(왼쪽부터), mid = 계산대 반대편 진열대 줄, corner = 아래 구석
const MCP = (x, y, w, h) => [MC_PROPS, x, y, w, h];
const T1 = (x, y, w, h) => [T1P, x, y, w, h];
const CRATE = [MCP(16, 56, 8, 7), MCP(32, 56, 8, 7)], CRATE_W = [MCP(17, 64, 14, 8), MCP(33, 64, 14, 8)], SACK = MCP(48, 56, 8, 8);
const SHOP_LAYOUT = {
  // 빵집: 돌 화덕 둘·빵 선반, 흰 보 덮은 진열 탁자
  bakery: {
    top: [T1(35, 120, 18, 24), T1(35, 120, 18, 24), T1(104, 343, 16, 12), T1(66, 244, 11, 15), CRATE[0]],
    mid: [T1(91, 227, 11, 11), T1(107, 227, 11, 11), T1(123, 227, 11, 11), T1(75, 227, 11, 11)],
    corner: [CRATE_W[0], SACK],
  },
  // 의원: 약장·약병 선반·약병 탁자
  clinic: {
    top: [T1(98, 244, 11, 15), T1(128, 340, 16, 15), T1(88, 317, 8, 14), T1(82, 244, 11, 15), T1(136, 316, 8, 15)],
    mid: [T1(144, 212, 16, 12), T1(128, 208, 8, 16), T1(48, 210, 8, 14)],
    corner: [T1(176, 344, 16, 11)],
  },
  // 방앗간: 곡식 자루와 상자 더미
  mill: {
    top: [CRATE_W[0], SACK, CRATE[0], CRATE_W[1], SACK, CRATE[1], CRATE_W[0]],
    mid: [CRATE_W[1], SACK, CRATE[0], CRATE_W[0], SACK],
    corner: [CRATE_W[1], CRATE[1]],
  },
  // 직물점: 옷장·붉은 천 선반, 천 펼친 탁자
  cloth: {
    top: [T1(34, 244, 11, 15), T1(200, 340, 16, 15), T1(50, 244, 11, 15), T1(152, 346, 16, 9)],
    mid: [T1(104, 215, 16, 9), T1(88, 210, 8, 14), T1(64, 215, 16, 9)],
    corner: [T1(32, 344, 16, 11)],
  },
};
const MC_STAIRS = img('Minifantasy_Medieval_City_v1.1/Minifantasy_Medieval_City_Assets/Premade/Premade_Interior/Separate_Layers/Premade_Interior_c-stairs.png');
// 1층 → 2층 계단: Medieval City 실내의 긴 벽 계단(200,75 9×21). 윗벽까지 올라가 보이게 구조물 층에 그린다
const UP_STAIRS = [MC_STAIRS, 200, 75, 9, 21];
// 2층 → 1층 계단: Viking Village 실내의 바닥에 뚫린 계단 구멍(166,52 21×15). 2층 방 아래쪽 가운데 바닥에 깐다
const DOWN_STAIRS = [img('Minifantasy_Viking_Village_v1.0/Viking_Village/Premade/Premade_Interior/Separate_Layers/Premade_Interior_d-stairs.png'), 166, 52, 21, 15];
// 서부 상점(잡화점) 1층 → 2층 계단: 같은 팩 Wild West 실내 벽 계단(13,169 8×23)
const WW_UP_STAIRS = [img(join(WW_I, 'Premade_Interior_b-stairs.png')), 13, 169, 8, 23];
// 잡화점·대장간 2층 살림방 (가게 넷의 HOME_ROOMS upstairs와 같은 틀)
const STORE_UP = () => homeTemplate('잡화점 2층', { kit: 'plaster2', size: 'm', beds: 3, stairsDown: true });
const SMITHY_UP = () => homeTemplate('대장간 2층', { kit: 'brick', size: 'm', beds: 3, stairsDown: true });
const COUNTER_TABLE = T1(24, 215, 16, 9); // 나무 탁자를 나란히 붙여 계산대로 쓴다
const HOME_SIZE = { xs: [10, 8], s: [13, 11], m: [15, 12], l: [17, 13] };
function nameSeed(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function homeTemplate(name, spec) {
  const [w, h] = HOME_SIZE[spec.size];
  const kit = HOME_KITS[spec.kit];
  // stairsDown(2층 살림방): 아랫벽을 트지 않고, 아래쪽 가운데 바닥의 계단 구멍(ex, h-3)이 출구다. 거기서 아래로 걸으면 1층 계단 칸으로 내려간다
  const ex = w >> 1, ey = spec.stairsDown ? h - 3 : h - 2;
  const up = spec.upstairs ? homeTemplate(name + ' 2층', { ...spec.upstairs, stairsDown: true }) : null;
  return {
    w, h, exit: [ex, ey],
    ...(up ? { extras: [{ tpl: up, suffix: '2층', stairs: [1, 3] }] } : {}),
    draw(ox, oy) {
      const rnd = seeded(nameSeed(name));
      const pick = (a) => a[Math.floor(rnd() * a.length)];
      const X0 = ox * T, Y0 = oy * T;
      const copyPx = (layer, im, sx, sy, dx, dy) => {
        const s = (sy * im.width + sx) * 4;
        if (im.data[s + 3] < 10) return;
        const d = (dy * PW + dx) * 4;
        for (let c = 0; c < 4; c++) C[layer].data[d + c] = im.data[s + c];
      };
      const put = (p, px, py, layer = 'prop') => over(C[layer], p[0], p[1], p[2], p[3], p[4], X0 + px, Y0 + py);
      // 1) 바닥: 옆벽 칸까지 깐다(옆벽 그림은 얇아서 그 아래가 비어 보이지 않게). 출구 칸도 바닥
      const floorCell = (cx, cy) => {
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) copyPx('ground', kit.floorIm ?? kit.im, kit.floor[0] + x, kit.floor[1] + y, X0 + cx * T + x, Y0 + cy * T + y);
      };
      for (let cy = 2; cy <= h - 3; cy++) for (let cx = 0; cx < w; cx++) floorCell(cx, cy);
      floorCell(ex, ey);
      // 2) 방 틀(9조각 늘리기): 조각 열 0/1/2 = 왼쪽/가운데/오른쪽, 조각 줄 0·1 = 윗벽, 2 = 가운데, 3·4 = 아랫벽
      for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
        const col = cx === 0 ? 0 : cx === w - 1 ? 2 : 1;
        const row = cy <= 1 ? cy : cy >= h - 2 ? 3 + cy - (h - 2) : 2;
        if (col === 1 && row === 2) continue; // 바닥 자리
        if (cx === ex && cy === ey) continue; // 출구는 벽을 트였다
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) copyPx('solid', kit.im, kit.nine[0] + col * T + x, kit.nine[1] + row * T + y, X0 + cx * T + x, Y0 + cy * T + y);
      }
      // 3) 벽 막기: 윗벽 두 줄·아랫벽(출구 빼고)·옆벽 열. 옆벽 칸은 바닥이 깔려 있으니 실내 통로 판정에서도 뺀다
      for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
        const edge = cy <= 1 || cy >= h - 2 || cx === 0 || cx === w - 1;
        if (!edge || (cx === ex && cy === ey)) continue;
        forceSolid[I(ox + cx, oy + cy)] = 1;
        NO_WALK.add(I(ox + cx, oy + cy));
      }
      // 4) 윗벽 창과 그림: 2칸 이상 띄워 창을 얹고, 사이사이에 액자를 건다
      const win = pick(kit.windows);
      const winCols = new Set();
      for (let cx = 2 + Math.floor(rnd() * 2); cx <= w - 3; cx += 3 + Math.floor(rnd() * 2)) {
        winCols.add(cx);
        for (let y = 0; y < 16; y++) for (let x = 0; x < T; x++) copyPx('solid', kit.im, win[0] + x, win[1] + y, X0 + cx * T + x, Y0 + y);
      }
      // 5) 윗벽 따라 가구: 침대(넓은 침대 하나는 두 사람 몫)·옷장·선반을 섞어 왼쪽부터 늘어놓는다. 가운데 출구 열 앞은 비운다
      const items = [];
      let bedsLeft = spec.beds;
      if (bedsLeft >= 2 && !spec.sparse && rnd() < 0.6) { items.push(['bed', pick(HP.bedWide)]); bedsLeft -= 2; }
      while (bedsLeft-- > 0) items.push(['bed', pick(HP.bed)]);
      if (spec.shop) for (const p of SHOP_LAYOUT[spec.shop].top) items.push(['furn', p]);
      else if (!spec.sparse) {
        items.push(['furn', pick(HP.wardrobe)]);
        items.push(['furn', rnd() < 0.5 ? pick(HP.shelfWide) : pick(HP.shelf)]);
        if (spec.size !== 's') items.push(['furn', pick(HP.shelf)]);
      }
      // 침대 무리와 가구 무리 가운데 어느 쪽을 왼쪽에 둘지
      const beds = items.filter((i) => i[0] === 'bed'), furn = items.filter((i) => i[0] !== 'bed');
      const row = spec.shop ? furn : rnd() < 0.5 ? [...beds, ...furn] : [...furn, ...beds];
      const gapL = (ex - 1) * T, gapR = (ex + 2) * T; // 출구 열 위(ex-1..ex+1)는 비워 위아래로 다닌다
      // 2층 계단: 왼쪽 위 구석(1열)에 Medieval_City 긴 벽 계단을 윗벽까지 걸쳐 그린다. 아랫단(1,3)만 밟고 윗단(1,2)은 막는다
      if (up) {
        // 아랫단 칸(3줄)은 바닥층에 그려야 걷는 칸으로 남는다. 그 위(벽에 걸친 부분)만 구조물 층에 한 번 더 얹는다
        const [sim, sx, sy, sw, sh] = UP_STAIRS, top = 4 * T - sh;
        over(C.ground, sim, sx, sy, sw, sh, X0 + T, Y0 + top);
        over(C.solid, sim, sx, sy, sw, 3 * T - top, X0 + T, Y0 + top);
        forceProp[I(ox + 1, oy + 2)] = 1; NO_WALK.add(I(ox + 1, oy + 2));
      }
      // 2층 방: 아래쪽 가운데 바닥에 내려가는 계단 구멍. 가운데 칸(출구)만 밟고 양옆 칸은 막는다
      if (spec.stairsDown) {
        put(DOWN_STAIRS, ex * T + (T >> 1) - (DOWN_STAIRS[3] >> 1), (h - 2) * T - DOWN_STAIRS[4], 'ground');
        for (const dx of [-1, 1]) { forceProp[I(ox + ex + dx, oy + ey)] = 1; NO_WALK.add(I(ox + ex + dx, oy + ey)); }
      }
      let x = up ? 2 * T + 2 : T + 1;
      const usedTop = up ? [[T, 2 * T]] : []; // 계단 위 윗벽에는 액자를 걸지 않는다
      for (const [kind, p] of row) {
        const pw = p[3];
        if (x < gapR && x + pw > gapL) x = gapR + 1;
        if (x + pw > (w - 1) * T - 1) break;
        const bottom = kind === 'bed' ? 4 * T - 1 : 3 * T + 2; // 침대는 2·3줄, 옷장·선반은 벽에 붙여 2줄에 선다
        put(p, x, bottom - p[4]);
        if (kind !== 'bed') usedTop.push([x, x + pw]); // 옷장·선반은 윗벽까지 올라오니 그 앞에 액자를 걸지 않는다
        // 화덕처럼 윗벽을 가리는 키 큰 가구 뒤의 창은 빼고 그 열을 맨 벽으로 다시 칠한다
        if (p[4] >= 20) for (let cx = Math.floor(x / T); cx <= Math.floor((x + pw - 1) / T); cx++) {
          if (!winCols.delete(cx)) continue;
          for (let row = 0; row <= 1; row++) for (let y = 0; y < T; y++) for (let xx = 0; xx < T; xx++) copyPx('solid', kit.im, kit.nine[0] + T + xx, kit.nine[1] + row * T + y, X0 + cx * T + xx, Y0 + row * T + y);
        }
        x += pw + 2 + Math.floor(rnd() * 3);
      }
      // 침대·가구가 없는 윗벽 칸에 액자 (창 칸은 피한다)
      for (let cx = 1; cx <= w - 2; cx++) {
        if (winCols.has(cx) || winCols.has(cx - 1) || winCols.has(cx + 1) || rnd() < 0.55) continue;
        if (usedTop.some(([a, b]) => cx * T + T > a - 2 && cx * T < b + 2)) continue;
        const p = pick(HP.painting);
        put(p, cx * T + ((T - p[3]) >> 1), T + 1, 'solid');
        cx += 2;
      }
      if (spec.sparse) {
        put(pick(HP.low), (w - 4) * T, (h - 3) * T);
        return;
      }
      if (spec.shop) {
        const L = SHOP_LAYOUT[spec.shop];
        // 계산대: 출구 왼쪽 또는 오른쪽 한 줄에 나무 탁자를 붙여 놓는다. 벽 쪽 끝 한 칸과 출구 쪽 한 칸은 비워 안쪽으로 드나든다
        const side = rnd() < 0.5 ? -1 : 1;
        const cy = 5 + (spec.size === 'l' ? 1 : 0);
        const [c0, c1] = side < 0 ? [2, ex - 2] : [ex + 2, w - 3];
        for (let cx = c0; cx + 1 <= c1; cx += 2) put(COUNTER_TABLE, cx * T, (cy + 1) * T - 1 - COUNTER_TABLE[4]);
        // 반대편: 진열대를 3칸 간격 줄로 (사이 줄·열은 비워 다닌다)
        const [m0, m1] = side < 0 ? [ex + 2, w - 2] : [1, ex - 2];
        let k = 0;
        for (let ry = cy; ry <= h - 4; ry += 3) for (let cx = m0; cx + 1 <= m1; cx += 3) {
          const p = L.mid[k++ % L.mid.length];
          put(p, cx * T + ((2 * T - p[3]) >> 1), (ry + 1) * T - 1 - p[4]);
        }
        // 계산대 쪽 아래 구석
        let cxp = side < 0 ? T + 2 : (w - 1) * T - 2;
        for (const p of L.corner) {
          if (side > 0) cxp -= p[3];
          put(p, cxp, (h - 2) * T - 1 - p[4]);
          if (side < 0) cxp += p[3] + 2; else cxp -= 2;
        }
        return;
      }
      // 6) 탁자 자리: 출구 열 왼쪽이나 오른쪽 가운데. 양탄자를 깔고 탁자와 의자 둘
      const side = rnd() < 0.5 ? -1 : 1;
      const tcx = ex + side * (spec.size === 's' ? 3 : 4), tcy = 5 + (spec.size === 'l' ? 1 : 0);
      const tx = tcx * T - 4, ty = tcy * T;
      const rug = pick(HP.rug), RW = 40, RH = 24, rx = tx - 12, ry = ty - 6;
      for (let yy = 0; yy < RH; yy++) for (let xx = 0; xx < RW; xx++) {
        const sx = xx < 5 ? xx : xx >= RW - 5 ? 16 - (RW - xx) : 5 + ((xx - 5) % 6);
        const sy = yy < 5 ? yy : yy >= RH - 5 ? 16 - (RH - yy) : 5 + ((yy - 5) % 6);
        copyPx('ground', rug[0], rug[1] + sx, rug[2] + sy, X0 + rx + xx, Y0 + ry + yy);
      }
      const table = pick(HP.table);
      put(table, tx, ty + 9 - Math.min(table[4], 12));
      put([MC_PROPS, 201, 176, 6, 8], tx - 7, ty + 1);
      put([MC_PROPS, 209, 176, 6, 8], tx + table[3] + 1, ty + 1);
      // 7) 반대편 아래 구석: 긴 의자나 소파, 낮은 장
      const ox2 = side < 0 ? (w - 1) * T - 22 : T + 2;
      put(rnd() < 0.5 ? pick(HP.sofa) : pick(HP.low), ox2, (h - 3) * T - 1);
      if (spec.size !== 's') put(pick(HP.shelf), side < 0 ? T + 1 : (w - 2) * T, (h - 4) * T);
    },
  };
}

// 실내 방 템플릿 정의: 각 방의 원형 픽셀 + 통로/출구 문 위치
const TPL = {
  SMITHY: {
    w: 19, h: 19, exit: [9, 18], // 지하(9,6)·2층(1,9) 계단 칸은 TPL 정의 뒤 extras에 적는다
    draw(ox, oy) {
      const r = { x: 256, y: 488, w: 152, h: 152 };
      paint('ground', DWI_G, r, ox, oy);
      artBlock('solid', DWI_W, r, ox, oy, 12, false);
      artBlock('prop', DWI_P, r, ox, oy, 16, false);
      paint('decor', DWI_D, r, ox, oy);
      // 아래 가운데 통로(8..10열, 14..18줄)는 출구까지 비운다. 14줄은 문 위 벽 윗면이라 사람을 가리는 층으로 올린다
      for (let y = 14; y <= 18; y++) for (let x = 8; x <= 10; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
      // 위 가운데 계단 굴(8..10열, 4..6줄): 계단 아랫단 가운데(9,6)만 밟는 칸으로 두고 나머지는 막는다. 그 칸에서 위로 가면 지하로 내려간다
      for (let y = 4; y <= 6; y++) for (let x = 8; x <= 10; x++) {
        if (x === 9 && y === 6) { forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0; continue; }
        forceProp[I(ox + x, oy + y)] = 1; NO_WALK.add(I(ox + x, oy + y));
      }
    },
  },
  // 대장간 지하: 같은 팩 붉은 돌 작은 공방(원본 128,520 88×112px, 11×14칸). 작업대 둘·화덕·양옆 계단.
  // 아래 가운데 통로(4..6열, 9..13줄)가 출구이고, 출구에서 아래로 걸으면 대장간 계단 칸으로 올라간다
  SMITHY_CELLAR: {
    w: 11, h: 14, exit: [5, 13],
    draw(ox, oy) {
      const r = { x: 128, y: 520, w: 88, h: 112 };
      paint('ground', DWI_G, r, ox, oy);
      artBlock('solid', DWI_W, r, ox, oy, 12, false);
      artBlock('prop', DWI_P, r, ox, oy, 16, false);
      paint('decor', DWI_D, r, ox, oy);
      for (let y = 9; y <= 13; y++) for (let x = 4; x <= 6; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
    },
  },
  BARN: {
    w: 28, h: 13, exit: [14, 11], px: 4,
    draw(ox, oy) {
      paint('ground', BARN_ROOM_IM, { x: 0, y: 0, w: 224, h: 104 }, ox, oy);
      for (let y = 0; y < 13; y++) for (let x = 0; x < 28; x++) {
        if (!BARN_FLOOR.has(y * 100 + x) && !(x === 14 && y === 11)) forceProp[I(ox + x, oy + y)] = 1;
      }
    },
  },
  ELF: {
    w: 7, h: 11, exit: ELF_EXIT,
    draw(ox, oy) {
      over(C.ground, ELF_ROOMS[2], 0, 0, 56, 88, ox * T, oy * T);
      for (let y = 0; y < 11; y++) for (let x = 0; x < 7; x++) {
        const i = I(ox + x, oy + y), floor = x >= 1 && x <= 5 && y >= 4 && y <= 7;
        SEASON_GROUP.ground[i] = 3;
        if (!floor && !(x === ELF_EXIT[0] && y === ELF_EXIT[1])) forceProp[i] = 1; // 벽: 빈 소품 칸으로 막는다
      }
      ELF_SWAP.push({ layer: 'ground', x0: ox, y0: oy, w: 7, h: 11, ims: ELF_ROOMS });
      ELF_FURN.forEach((cells, si) => { for (const [x, y] of cells) obj(SEASON_NAMES[si], 'seasonBlock', ox + x, oy + y); });
    },
  },
  // px: 방 그림을 옆으로 미는 픽셀. 출구 문 그림 가운데가 출구 칸 가운데에 오게 한다
  WIZARD: {
    w: 67, h: 46, exit: [33, 44], px: -4,
    draw(ox, oy) {
      paint('ground', WZI_G, { x: 0, y: 0, w: 536, h: 368 }, ox, oy);
      artBlock('solid', WZI_W, { x: 0, y: 0, w: 536, h: 368 }, ox, oy, 12, false);
      artBlock('prop', WZI_P, { x: 0, y: 0, w: 536, h: 368 }, ox, oy, 16, false);
      paint('decor', WZI_DR, { x: 0, y: 0, w: 536, h: 368 }, ox, oy);
      paint('decor', WZI_D, { x: 0, y: 0, w: 536, h: 368 }, ox, oy);
      // 내부 문/출구 통과 보장
      for (const [rx, ry, rw, rh] of [
        [32, 40, 4, 6], [9, 14, 6, 4], [25, 14, 2, 4], [32, 14, 4, 4], [41, 14, 2, 4], [54, 14, 4, 4],
        [10, 19, 4, 5], [31, 19, 6, 8], [53, 19, 6, 5], [32, 30, 4, 8],
      ]) {
        for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
          forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
          movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
          movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
        }
      }
    },
  },
  VIKING: {
    w: 32, h: 24, exit: [15, 21], px: -4,
    draw(ox, oy) {
      // 2층으로 오르는 계단: 아랫단 한 칸(VIKING_STAIRS)만 밟고, 층계참과 난간은 막는다
      for (let y = 4; y <= 7; y++) for (let x = 21; x <= 25; x++) {
        if ((x === VIKING_STAIRS[0] && y === VIKING_STAIRS[1]) || (x < 23 && y === 7)) continue;
        forceProp[I(ox + x, oy + y)] = 1; NO_WALK.add(I(ox + x, oy + y));
      }
      const r = { x: 0, y: 192, w: 256, h: 192 };
      paint('ground', VKI_G, r, ox, oy);
      artBlock('solid', VKI_W, r, ox, oy, 12, false);
      artBlock('prop', VKI_P, r, ox, oy, 16, false);
      paint('decor', VKI_D, r, ox, oy);
      for (let y = 12; y <= 21; y++) for (let x = 14; x <= 17; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
    },
  },
  CASTLE: {
    w: 14, h: 18, exit: [6, 16], px: -4,
    draw(ox, oy) {
      const r = { x: 0, y: 0, w: 112, h: 144 };
      paint('ground', CSI_G, r, ox, oy);
      artBlock('solid', CSI_W, r, ox, oy, 12, false);
      artBlock('prop', CSI_P, r, ox, oy, 16, false);
      paint('decor', CSI_D, r, ox, oy);
      // 계단 중앙(5..8, 7..10)과 남쪽 출구(5..8, 14..16) 통행 확보
      for (const [rx, ry, rw, rh] of [[5, 7, 4, 4], [5, 13, 4, 4]]) {
        for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
          forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
          movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
          movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
        }
      }
    },
  },
  MC_L: {
    w: 17, h: 17, exit: [11, 15], px: -4, // 출구는 아래 벽 나무문 칸
    draw(ox, oy) {
      const r = { x: 0, y: 0, w: 136, h: 136 };
      paint('ground', MCI_G, r, ox, oy);
      artBlock('solid', MCI_W, r, ox, oy, 12, false);
      artBlock('prop', MCI_P, r, ox, oy, 16, false);
      paint('decor', MCI_DR, r, ox, oy);
      paint('decor', MCI_D, r, ox, oy);
      // 남쪽 현관(10..12,12..15)
      for (const [rx, ry, rw, rh] of [[10, 12, 3, 4]]) {
        for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
          forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
          movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
          movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
        }
      }
      // 윗방↔아랫방 두 문: 4열·11열의 7..10줄, 문틀 안쪽 한 칸만 지난다(옆 칸은 베이지 벽이라 막아 둔다).
      // 8줄 벽 윗면과 9줄 문 윗부분은 건물 층에 그대로 두고 walk로만 연다: 그 열의 기준 y가 9가 되어,
      // 벽 윗면(8줄)을 지나는 동안에는 사람이 벽 뒤에 가려지고 문 안(9·10줄)에 들어서야 보인다. 10줄만 바닥 장식으로 내린다
      for (const dx of [4, 11]) {
        for (let y = 7; y <= 10; y++) { forceSolid[I(ox + dx, oy + y)] = 0; forceProp[I(ox + dx, oy + y)] = 0; }
        movePixels('solid', 'decor', ox + dx, oy + 10, 1, 1);
        movePixels('prop', 'decor', ox + dx, oy + 10, 1, 1);
        objects.push({ name: '실내 통로', type: 'walk', x: (ox + dx) * T, y: (oy + 8) * T, w: T, h: 2 * T });
      }
      // 윗방 벽난로 앞(7·8열 4줄)과 둥근 탁자 몸통(7·8열 6·7줄)은 밟지 못한다. 탁자 윗부분(5줄)은 뒤로 지나간다
      for (const [x, y] of [[7, 4], [8, 4], [7, 6], [8, 6], [7, 7], [8, 7]]) { forceProp[I(ox + x, oy + y)] = 1; NO_WALK.add(I(ox + x, oy + y)); }
    },
  },
  MC_R: {
    w: 17, h: 17, exit: [8, 15], // 출구는 아래 벽 나무문 칸
    draw(ox, oy) {
      const r = { x: 144, y: 0, w: 136, h: 136 };
      paint('ground', MCI_G, r, ox, oy);
      artBlock('solid', MCI_W, r, ox, oy, 12, false);
      artBlock('prop', MCI_P, r, ox, oy, 16, false);
      paint('decor', MCI_DR, r, ox, oy);
      paint('decor', MCI_D, r, ox, oy);
      // 윗방↔아랫방 두 아치 통로(3..4, 12..13 열의 7..11줄: 윗방 아래 띠벽과 아치까지) + 가운데 복도 출구(7..9,12..15)
      for (const [rx, ry, rw, rh] of [[3, 7, 2, 5], [12, 7, 2, 5], [11, 7, 1, 1], [7, 12, 3, 4]]) { // (11,7): 오른쪽 아치 바로 위를 탁자가 막아 옆으로 돌아 들어간다
        for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
          forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
          movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
          movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
        }
      }
    },
  },
  // 중앙 여관: 바깥(빨간 쌍첨탑 돌집, mc[8])과 같은 Medieval_City 돌집 실내(MC_R)에서 아래 두 작은 방과 복도 칸막이를 걷어
  // 위 홀과 이어진 넓은 술집 홀로 만든다. 걷어 낸 자리는 위 홀 바닥 무늬로 메우고, 같은 팩 소품(Props.png)의
  // 둥근 탁자·네모 탁자·의자·긴 의자를 놓는다. 가운데 복도(7..9열)는 출구에서 위 홀까지 비워 둔다
  TAVERN: {
    w: 17, h: 17, exit: [8, 15],
    draw(ox, oy) {
      const r = { x: 144, y: 0, w: 136, h: 136 };
      // 걷어 낼 칸막이 자리(방 안쪽 칸): 2..14열 × 7..12줄
      const HX0 = 2, HX1 = 14, HY0 = 7, HY1 = 12;
      const inHall = (DX, DY) => {
        const cx = Math.floor(DX / T) - ox, cy = Math.floor(DY / T) - oy;
        return cx >= HX0 && cx <= HX1 && cy >= HY0 && cy <= HY1;
      };
      const outside = (_r, _g, _b, DX, DY) => !inHall(DX, DY);
      paint('ground', MCI_G, r, ox, oy);
      // 바닥 메우기: 위 홀의 깨끗한 바닥 16×16px(방 안 24,40)을 되풀이해 깐다
      for (let py = HY0 * T; py <= HY1 * T + T - 1; py++) for (let px = HX0 * T; px <= HX1 * T + T - 1; px++) {
        const s = ((r.y + 40 + (py % 16)) * MCI_G.width + r.x + 24 + (px % 16)) * 4;
        const d = ((oy * T + py) * PW + ox * T + px) * 4;
        for (let c = 0; c < 4; c++) C.ground.data[d + c] = MCI_G.data[s + c];
      }
      paint('solid', MCI_W, r, ox, oy, { keep: outside });
      paint('prop', MCI_P, r, ox, oy, { keep: outside });
      paint('decor', MCI_DR, r, ox, oy, { keep: outside });
      paint('decor', MCI_D, r, ox, oy, { keep: outside });
      // 벽 칸 막기: 남은 벽 그림으로 정한다(걷어 낸 자리는 그림이 없어 열린다)
      for (let cy = 0; cy < 17; cy++) for (let cx = 0; cx < 17; cx++) {
        let n = 0;
        for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (C.solid.data[(((oy + cy) * T + py) * PW + (ox + cx) * T + px) * 4 + 3] > 40) n++;
        if (n >= 12) forceSolid[I(ox + cx, oy + cy)] = 1;
      }
      // 가운데 복도 출구(7..9, 12..15)는 MC_R과 같이 비운다
      for (let y = 12; y <= 15; y++) for (let x = 7; x <= 9; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
      // 소품: [Props.png 사각형, 방 안 px 좌표(왼쪽 위)]
      const ROUND = { x: 320, y: 168, w: 16, h: 17 }, SQUARE = { x: 272, y: 168, w: 16, h: 16 }, BENCH = { x: 232, y: 176, w: 16, h: 8 };
      const CHAIR_R = { x: 201, y: 176, w: 6, h: 8 }, CHAIR_L = { x: 209, y: 176, w: 6, h: 8 }, CHAIR_F = { x: 185, y: 175, w: 6, h: 9 };
      const put = (rc, px, py) => over(C.prop, MC_PROPS, rc.x, rc.y, rc.w, rc.h, ox * T + px, oy * T + py);
      for (const tx of [24, 96]) {
        // 위쪽 둥근 탁자(7..9줄)와 양옆 의자, 아래쪽 네모 탁자(11..12줄)와 양옆 의자. 사이 한 줄은 지나다닌다
        put(ROUND, tx, 58);
        put(CHAIR_R, tx - 7, 63);
        put(CHAIR_L, tx + 17, 63);
        put(SQUARE, tx, 86);
        put(CHAIR_R, tx - 7, 90);
        put(CHAIR_L, tx + 17, 90);
      }
      // 위 홀 계단 아래 빈 벽가에 긴 의자, 출구 앞 양옆에 손님 의자
      put(BENCH, 28, 44);
      put(CHAIR_F, 50, 100);
      put(CHAIR_F, 80, 100);
    },
  },
  SCHOOL: {
    w: 20, h: 17, exit: [10, 14],
    draw(ox, oy) {
      // Wizards Academy 교실부(왼쪽 아래)
      const r = { x: 0, y: 160, w: 160, h: 136 };
      paint('ground', WZI_G, r, ox, oy);
      artBlock('solid', WZI_W, r, ox, oy, 12, false);
      artBlock('prop', WZI_P, r, ox, oy, 16, false);
      paint('decor', WZI_DR, r, ox, oy);
      paint('decor', WZI_D, r, ox, oy);
      for (let y = 13; y <= 16; y++) for (let x = 9; x <= 11; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
    },
  },
  BANK: {
    w: 14, h: 15, exit: [6, 13],
    draw(ox, oy) {
      const r = { x: 24, y: 8, w: 112, h: 120 };
      paint('ground', WWI_G, r, ox, oy);
      artBlock('solid', WWI_W, r, ox, oy, 12, false);
      artBlock('prop', WWI_P, r, ox, oy, 16, false);
      paint('decor', WWI_DR, r, ox, oy);
      WW_OVERLAY.push({ ox, oy, r, px: DRAW_PX, extra: [] });
      paint('decor', WWI_D, r, ox, oy);
      for (let y = 11; y <= 14; y++) for (let x = 5; x <= 8; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
    },
  },
  INN: {
    w: 12, h: 14, exit: [5, 12],
    draw(ox, oy) {
      const r = { x: 88, y: 120, w: 96, h: 112 };
      paint('ground', WWI_G, r, ox, oy);
      artBlock('solid', WWI_W, r, ox, oy, 12, false);
      artBlock('prop', WWI_P, r, ox, oy, 16, false);
      paint('decor', WWI_DR, r, ox, oy);
      WW_OVERLAY.push({ ox, oy, r, px: DRAW_PX, extra: [] });
      paint('decor', WWI_D, r, ox, oy);
      for (const [rx, ry, rw, rh] of [[2, 5, 8, 4], [4, 10, 4, 4]]) {
        for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
          forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
          movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
          movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
        }
      }
      // 호텔 실내 그림에는 출입문이 없다(아래 벽에 창문만 셋). 같은 팩의 검은 겹문(81,102 14×16)을 출구 칸(5열) 가운데에,
      // 아래 끝을 12줄 바닥에 맞춰 붙인다. 가운데 창문 자리는 출구 통로라 벽째 장식층으로 내려가 문 밑에 가린다
      WW_OVERLAY.at(-1).extra.push({ sx: 81, sy: 102, w: 14, h: 16, dx: 5 * T + 4 - 7, dy: 13 * T - 16 });
    },
  },
  SHERIFF: {
    w: 12, h: 13, exit: [4, 11],
    draw(ox, oy) {
      const r = { x: 176, y: 120, w: 96, h: 104 };
      paint('ground', WWI_G, r, ox, oy);
      artBlock('solid', WWI_W, r, ox, oy, 12, false);
      artBlock('prop', WWI_P, r, ox, oy, 16, false);
      paint('decor', WWI_DR, r, ox, oy);
      WW_OVERLAY.push({ ox, oy, r, px: DRAW_PX, extra: [] });
      paint('decor', WWI_D, r, ox, oy);
      for (let y = 9; y <= 12; y++) for (let x = 3; x <= 6; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
    },
  },
  STORE: {
    w: 12, h: 13, exit: [5, 11],
    draw(ox, oy) {
      const r = { x: 48, y: 224, w: 96, h: 104 };
      paint('ground', WWI_G, r, ox, oy);
      artBlock('solid', WWI_W, r, ox, oy, 12, false);
      artBlock('prop', WWI_P, r, ox, oy, 16, false);
      paint('decor', WWI_DR, r, ox, oy);
      WW_OVERLAY.push({ ox, oy, r, px: DRAW_PX, extra: [] });
      paint('decor', WWI_D, r, ox, oy);
      for (let y = 7; y <= 12; y++) for (let x = 4; x <= 7; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
      // 2층 계단: 오른쪽 선반 왼쪽 끝 8열. 아랫단(8,4)에서 위로 걸으면 2층 살림방으로 오른다 (extras).
      // 선반·화분 그림(소품 층)이 그 자리를 덮으므로 계단 너비만큼 소품 층을 비우고, 아랫단 칸(4줄)은 바닥층, 그 위 선반 자리는 소품 층에 그린다
      const [sim, sx, sy, sw, sh] = WW_UP_STAIRS;
      const X = (ox + 8) * T, top = 5 * T - sh;
      for (let y = oy * T + top; y < (oy + 5) * T; y++) for (let x = X; x < X + sw; x++) C.prop.data[(y * PW + x) * 4 + 3] = 0;
      over(C.ground, sim, sx, sy, sw, sh, X, oy * T + top);
      over(C.prop, sim, sx, sy, sw, 4 * T - top, X, oy * T + top);
    },
  },
  BARBER: {
    w: 12, h: 13, exit: [3, 11],
    draw(ox, oy) {
      const r = { x: 136, y: 224, w: 96, h: 104 };
      paint('ground', WWI_G, r, ox, oy);
      artBlock('solid', WWI_W, r, ox, oy, 12, false);
      artBlock('prop', WWI_P, r, ox, oy, 16, false);
      paint('decor', WWI_DR, r, ox, oy);
      WW_OVERLAY.push({ ox, oy, r, px: DRAW_PX, extra: [] });
      paint('decor', WWI_D, r, ox, oy);
      for (let y = 9; y <= 12; y++) for (let x = 2; x <= 5; x++) {
        forceSolid[I(ox + x, oy + y)] = 0; forceProp[I(ox + x, oy + y)] = 0;
        movePixels('solid', 'decor', ox + x, oy + y, 1, 1);
        movePixels('prop', 'decor', ox + x, oy + y, 1, 1);
      }
    },
  },
};

// 실내에서 서 있는 물건(벽 기둥·칸막이 끝·탁자·화분 등)은 바닥에 닿는 맨 아랫줄(받침)만 막는다(그림이 얇아도 막는다).
// 그림이 한 칸에 조금만 걸쳐도(12~16px) 막힌 칸이 되던 탓에 방이 둘로 갈라지거나 옆방으로 못 가던 것을 푼다.
// 그 위로 겹친 칸은 바닥이 깔려 있으면 type walk 오브젝트로 적어, 게임(map/map.ts)이 지나갈 수 있는 바닥으로 잇는다
/** 받침 위로 지나가는 칸(walk)을 만들지 않는 칸: 방 템플릿이 직접 막은 가구 */
const NO_WALK = new Set();
let roomFeet = 0, roomFeetKept = 0;
/** passage: 벽 그림 뒤로 지나가게 여는 칸 [x, y] 목록 (바이킹 회관 2층의 아치문·작은 문) */
function roomWalkCells(rx, ry, w, h, ex, ey, passage = []) {
  const alphaAt = (layer, px, py) => C[layer].data[(py * PW + px) * 4 + 3] > 40;
  const count = (layer, cx, cy, y0 = 0, y1 = T) => {
    let n = 0;
    for (let py = cy * T + y0; py < cy * T + y1; py++) for (let px = cx * T; px < cx * T + T; px++) if (alphaAt(layer, px, py)) n++;
    return n;
  };
  const walkSet = new Set(passage.map(([x, y]) => I(x, y))), feet = [];
  for (let y = ry; y < ry + h; y++) for (let x = rx; x < rx + w; x++) {
    const i = I(x, y);
    const inRoom = !NO_WALK.has(i) && !walkSet.has(i) && count('ground', x, y) >= 32 && count('solid', x, y) < 24;
    if (!inRoom) continue;
    // 소품 받침 = 가구 덩어리의 그 열 맨 아랫줄: 이 칸에 소품 그림이 조금이라도(4px) 있고 아래 칸에는 없다.
    // 다리 달린 탁자·의자처럼 아랫줄 그림이 얇아도 막는다(예전엔 아래 3줄이 꽉 차야 받침으로 봐서 탁자를 통째로 지나갔다)
    if (count('prop', x, y) >= 4 && count('prop', x, y + 1) < 4) feet.push(i);
    // 받침 위로 겹친 칸(벽 모서리에 몇 픽셀 걸친 칸·가구 윗부분)은 뒤로 지나간다. 벽이 반 칸 넘게 찬 칸은 그대로 막는다
    else if (count('solid', x, y) + count('prop', x, y) >= 10) walkSet.add(i);
  }
  // 받침을 막아 방이 갈라지면 안 된다(좁은 통로 옆 의자·문틀 소품 등). 게임(map.ts warpRoomFloors)과 같은 규칙으로
  // 출구 위 칸에서 닿는 바닥을 세어 두고, 받침을 하나씩 막아 보며 닿는 바닥이 그 칸 말고도 줄면 그 받침은 열어 둔다
  const feetSet = new Set(feet), blocked = new Set();
  const open = (x, y) => {
    if (x < rx || y < ry || x >= rx + w || y >= ry + h) return false;
    const i = I(x, y);
    if (blocked.has(i) || !count('ground', x, y)) return false;
    if ((x === ex && (y === ey || y === ey - 1)) || walkSet.has(i) || feetSet.has(i)) return true;
    return !(forceSolid[i] || count('solid', x, y) >= 10) && !(forceProp[i] || count('prop', x, y) >= 10);
  };
  const reach = () => {
    const seen = new Set([I(ex, ey - 1)]), q = [[ex, ey - 1]];
    for (let k = 0; k < q.length; k++) {
      const [x, y] = q[k];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy, i = I(X, Y);
        if (!seen.has(i) && !(X === ex && Y === ey) && open(X, Y)) { seen.add(i); q.push([X, Y]); }
      }
    }
    return seen.size;
  };
  let cur = reach();
  for (const i of feet) {
    blocked.add(i);
    const r = reach();
    if (r < cur - 1) blocked.delete(i); else cur = r;
  }
  for (const i of feet) {
    if (blocked.has(i)) { forceProp[i] = 1; roomFeet++; } // 얇은 그림이라 소품 칸이 안 생기는 자리도 있어 강제로 막는다
    else { walkSet.add(i); roomFeetKept++; }
  }
  const runs = [];
  for (let y = ry; y < ry + h; y++) {
    let start = -1;
    for (let x = rx; x <= rx + w; x++) {
      const walk = x < rx + w && walkSet.has(I(x, y));
      if (walk && start < 0) start = x;
      if (!walk && start >= 0) { runs.push([start, y, x - start]); start = -1; }
    }
  }
  for (const [x, y, n] of runs) objects.push({ name: '실내 통로', type: 'walk', x: x * T, y: y * T, w: n * T, h: T });
  return runs.reduce((a, r) => a + r[2], 0);
}

// 대장간: 위 가운데 계단 굴(9,6)은 지하 공방으로, 왼쪽 벽 계단 꼭대기(1,9)는 대장장이 일가가 사는 2층 살림방으로 이어진다.
// 잡화점: 오른쪽 위 계단(8,4)에서 잡화점 식구 셋이 사는 2층 살림방으로 오른다
TPL.SMITHY.extras = [{ tpl: TPL.SMITHY_CELLAR, suffix: '지하', stairs: [9, 6] }, { tpl: SMITHY_UP(), suffix: '2층', stairs: [1, 9] }];
TPL.STORE.extras = [{ tpl: STORE_UP(), suffix: '2층', stairs: [8, 4] }];
// 살림집 방 틀 (HOME_ROOMS → homeTemplate)
for (const [name, spec] of Object.entries(HOME_ROOMS)) TPL['HOME:' + name] = homeTemplate(name, spec);

// 워프 방들을 y >= 248 영역에 빈틈없이(각 방 사이 ROOM_GAP칸 검은 여백) 배치. 가게 2층·대장간 2층이 늘어 16칸 여백으로는 하늘섬 자리가 모자라 10칸으로 줄였다
const ROOM_GAP = 10;
// 지도 남쪽 끝 큰 나무 수관 등 야외 그림이 OUTDOOR_H 아래(워프 실내 구역)로 늘어져 첫 줄 방에 겹친다. 방을 그리기 전에 지운다
for (const layer of Object.values(C)) layer.data.fill(0, OUTDOOR_H * T * PW * 4);
let rx = 8, ry = WARP_Y0, rowH = 0, roomWalked = 0;
for (const b of buildings) {
  const t = TPL[b.tpl] ?? TPL.MC_L;
  // 초가 실내만 줄인다. 뒤에 놓인 방의 좌표는 기존 저장과 맞아야 한다.
  const slot = b.name === '주인공 집' ? TPL.MC_L : t;
  if (rx + slot.w + 8 > W) {
    rx = 8;
    ry += rowH + 14;
    rowH = 0;
  }
  if (ry + t.h >= H) throw new Error(`워프 실내 공간 부족: ${b.name} ry=${ry} h=${t.h} H=${H}`);
  DRAW_PX = t.px ?? 0;
  t.draw(rx, ry);
  DRAW_PX = 0;
  roomWalked += roomWalkCells(rx, ry, t.w, t.h, rx + t.exit[0], ry + t.exit[1]);
  const ex = rx + t.exit[0], ey = ry + t.exit[1];
  forceSolid[I(ex, ey)] = 0; forceProp[I(ex, ey)] = 0;
  forceSolid[I(ex, ey - 1)] = 0; forceProp[I(ex, ey - 1)] = 0;
  objects.push({ name: b.name, type: 'warp', x: rx * T, y: ry * T, w: t.w * T, h: t.h * T });
  obj(`${b.name} 출구`, 'warpExit', ex, ey);
  const extras = t.extras ?? [];
  for (const e of extras) obj(`${b.name} ${e.suffix} 계단`, 'warpExit', rx + e.stairs[0], ry + e.stairs[1]);
  rx += slot.w + ROOM_GAP;
  rowH = Math.max(rowH, slot.h);
  // 지하·2층이 있는 방(대장간 지하·2층, 가게 2층 살림방)은 바로 뒤에 그 방을 놓는다. 게임(map.ts)이 같은 건물의 딸린 방으로 잇는다
  for (const { tpl: c, suffix } of extras) {
    if (rx + c.w + 8 > W) { rx = 8; ry += rowH + 14; rowH = 0; }
    c.draw(rx, ry);
    roomWalked += roomWalkCells(rx, ry, c.w, c.h, rx + c.exit[0], ry + c.exit[1]);
    const cx = rx + c.exit[0], cy = ry + c.exit[1];
    forceSolid[I(cx, cy)] = 0; forceProp[I(cx, cy)] = 0;
    forceSolid[I(cx, cy - 1)] = 0; forceProp[I(cx, cy - 1)] = 0;
    objects.push({ name: `${b.name} ${suffix}`, type: 'warp', x: rx * T, y: ry * T, w: c.w * T, h: c.h * T });
    obj(`${b.name} ${suffix} 출구`, 'warpExit', cx, cy);
    rx += c.w + ROOM_GAP;
    rowH = Math.max(rowH, c.h);
  }
}
// 서부 실내 문·창문을 벽 위로 (WW_OVERLAY 설명 참고). 걷는 칸은 이미 정해졌으므로 그림만 바뀐다
function applyWWOverlay({ ox, oy, r, px, extra }) {
  const put = (sx, sy, dx, dy) => {
    if (sx < 0 || sy < 0 || sx >= WWI_DR.width || sy >= WWI_DR.height || dx < 0 || dy < 0 || dx >= PW || dy >= PH) return;
    const s = (sy * WWI_DR.width + sx) * 4, a = WWI_DR.data[s + 3] / 255;
    if (!a) return;
    const d = (dy * PW + dx) * 4;
    for (const layer of ['decor', 'solid']) {
      const D = C[layer].data, da = D[d + 3] / 255;
      if (layer === 'solid' && !da) continue; // 벽이 없는 자리는 장식층만
      const na = a + da * (1 - a);
      for (let c = 0; c < 3; c++) D[d + c] = Math.round((WWI_DR.data[s + c] * a + D[d + c] * da * (1 - a)) / na);
      D[d + 3] = Math.round(na * 255);
    }
  };
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) put(r.x + x, r.y + y, ox * T + px + x, oy * T + y);
  for (const e of extra) for (let y = 0; y < e.h; y++) for (let x = 0; x < e.w; x++) put(e.sx + x, e.sy + y, ox * T + px + e.dx + x, oy * T + e.dy + y);
}
WW_OVERLAY.forEach(applyWWOverlay);
// 축사 실내: 바깥 건물은 없다(게임이 축사 자리에 세운다, village/livestock.ts).
// 같은 Farm 헛간 방을 주인공 몫 하나와 마을 몫 여분 셋으로 미리 만들어 두고, 게임이 축사를 세울 때 문과 방을 잇는다
for (const name of ['주인공 축사', '마을 축사 1', '마을 축사 2', '마을 축사 3']) {
  const t = TPL.BARN;
  if (rx + t.w + 8 > W) { rx = 8; ry += rowH + 14; rowH = 0; }
  if (ry + t.h >= H) throw new Error(`워프 실내 공간 부족: ${name} ry=${ry}`);
  DRAW_PX = t.px;
  t.draw(rx, ry);
  DRAW_PX = 0;
  const ex = rx + t.exit[0], ey = ry + t.exit[1];
  objects.push({ name, type: 'warp', x: rx * T, y: ry * T, w: t.w * T, h: t.h * T });
  obj(name + ' 출구', 'warpExit', ex, ey);
  rx += t.w + ROOM_GAP;
  rowH = Math.max(rowH, t.h);
}

// ── 우리 집 늘리기 방(2026-12-18, docs/homestead-upgrade-request.md) ──
// 위 방들을 흐름대로 놓은 뒤 남은 빈자리에 좌표를 정해 넣는다(rx·ry를 건드리지 않아 하늘섬 자리가 그대로다).
// 모두 처음부터 지도에 있지만 게임이 공사가 끝날 때 문을 잇기 전에는 아무도 들어가지 못한다.
//   주인공 축사 오른쪽: 오른쪽 축사 터에 서는 두 번째 외양간의 기본 방(주인공 축사와 같은 그림)
//   주인공 큰 축사 왼쪽·오른쪽: 외양간을 증축하면 옮겨 가는 큰 방(56×20). 1차 증축은 '… 1차'(type roomPart) 안만 열고, 2차에서 다 연다
//   우리 집 지하실: 목수가 파 주는 주인공 집 지하(30×18). 처음엔 '… 1차' 안만 열고, 증축하면 다 연다.
//     '주인공 집 지하'라는 이름을 쓰면 게임(map.ts room)이 시작부터 계단을 이어 버리므로 다른 이름을 쓴다.
//     1층 계단이 생길 칸은 '우리 집 지하실 계단'(type cellarStairs) 점이다
// 큰 축사: 주인공 축사 그림(28×13)을 9조각 늘리기로 56×20으로 키운다. 가로는 아래 문과 오른쪽 기둥 사이의 깨끗한 2칸 띠(16..17열,
// 창·기둥·문이 없다)를 14번 되풀이하고, 세로는 기둥 위 바닥 한 줄(7줄)을 7번 되풀이한다. 바닥 칸도 같은 대응으로 BARN_FLOOR에서 옮긴다
const BIG_BARN = (() => {
  const SRC_COL = (bx) => (bx < 18 ? bx : bx < 46 ? 16 + ((bx - 18) % 2) : bx - 28);
  const SRC_ROW = (by) => (by < 7 ? by : by < 14 ? 7 : by - 7);
  const w = 56, h = 20;
  const im = new PNG({ width: w * T, height: h * T });
  for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) {
    const sx = SRC_COL(bx) * T, sy = SRC_ROW(by) * T;
    for (let y = 0; y < T; y++) BARN_ROOM_IM.data.copy(im.data, ((by * T + y) * im.width + bx * T) * 4, ((sy + y) * BARN_ROOM_IM.width + sx) * 4, ((sy + y) * BARN_ROOM_IM.width + sx + T) * 4);
  }
  const floor = new Set();
  for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) if (BARN_FLOOR.has(SRC_ROW(by) * 100 + SRC_COL(bx))) floor.add(by * 100 + bx);
  return { w, h, im, floor, exit: [14, 18], part1: 32 }; // part1: 1차 증축 때 여는 왼쪽 열 수(출구 쪽)
})();
TPL.BIG_BARN = {
  w: BIG_BARN.w, h: BIG_BARN.h, exit: BIG_BARN.exit, px: 4,
  draw(ox, oy) {
    paint('ground', BIG_BARN.im, { x: 0, y: 0, w: BIG_BARN.w * T, h: BIG_BARN.h * T }, ox, oy);
    for (let y = 0; y < BIG_BARN.h; y++) for (let x = 0; x < BIG_BARN.w; x++) {
      if (!BIG_BARN.floor.has(y * 100 + x) && !(x === BIG_BARN.exit[0] && y === BIG_BARN.exit[1])) forceProp[I(ox + x, oy + y)] = 1;
    }
  },
};
// 지하실: 바닥은 대장간 지하와 같은 Dwarven Workshop 회색 돌바닥(160,568 한 칸)을 깔고, 벽은 벽돌 묶음(brick)의 붉은 벽돌 아랫벽 조각
// (9조각 3·4줄)을 윗벽·아랫벽에 같이 쓴다. 옆벽은 그 묶음의 가는 테두리 조각이다. 왼쪽 위에 굴뚝 구멍(Dwarven Workshop 회색 굴뚝)을 세워
// 용광로 연기가 빠지는 곳을 보인다. 출구는 아랫벽 (7,16): 거기서 아래로 걸으면 1층 계단 칸으로 올라간다. 처음엔 왼쪽 15열만 연다
const CHIMNEY_IM = img(join(DW_I, 'Premade_Interior_g-chimneys.png'));
TPL.CELLAR = {
  w: 30, h: 18, exit: [7, 16], part1: 15, chimney: 3,
  draw(ox, oy) {
    const { w, h, exit: [ex, ey] } = TPL.CELLAR, kit = HOME_KITS.brick, X0 = ox * T, Y0 = oy * T;
    const floor = (cx, cy) => over(C.ground, DWI_G, 160, 568, T, T, X0 + cx * T, Y0 + cy * T);
    const wall = (col, row, cx, cy) => over(C.solid, kit.im, kit.nine[0] + col * T, kit.nine[1] + row * T, T, T, X0 + cx * T, Y0 + cy * T);
    for (let cy = 2; cy <= h - 3; cy++) for (let cx = 0; cx < w; cx++) floor(cx, cy);
    floor(ex, ey);
    for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
      const top = cy <= 1, bottom = cy >= h - 2, side = cx === 0 || cx === w - 1;
      if (!(top || bottom || side) || (cx === ex && cy === ey)) continue;
      const col = cx === 0 ? 0 : cx === w - 1 ? 2 : 1;
      if (top) wall(col, 3 + cy, cx, cy);
      else if (bottom) wall(col, 3 + cy - (h - 2), cx, cy);
      else wall(col, 2, cx, cy);
      forceSolid[I(ox + cx, oy + cy)] = 1; NO_WALK.add(I(ox + cx, oy + cy));
    }
    // 굴뚝: 윗벽 두 줄 + 바닥 첫 줄(24px)에 굴뚝 그림 아래 24px(몸통과 아래 입구)만 얹는다. 바닥 첫 줄 세 칸은 막는다
    const cx0 = TPL.CELLAR.chimney;
    over(C.solid, CHIMNEY_IM, 160, 104 + 16, 24, 24, X0 + cx0 * T, Y0);
    for (let dx = 0; dx < 3; dx++) { forceProp[I(ox + cx0 + dx, oy + 2)] = 1; NO_WALK.add(I(ox + cx0 + dx, oy + 2)); }
  },
};
const HOMESTEAD_ROOMS = [
  { name: '주인공 축사 오른쪽', tpl: TPL.BARN, at: [281, 277] },
  { name: '주인공 큰 축사 왼쪽', tpl: TPL.BIG_BARN, at: [109, 271], part1: BIG_BARN.part1 },
  { name: '주인공 큰 축사 오른쪽', tpl: TPL.BIG_BARN, at: [175, 275], part1: BIG_BARN.part1 },
  { name: '우리 집 지하실', tpl: TPL.CELLAR, at: [241, 271], part1: TPL.CELLAR.part1 },
];
{
  const rooms = objects.filter((o) => o.type === 'warp').map((o) => ({ x: o.x / T, y: o.y / T, w: o.w / T, h: o.h / T, name: o.name }));
  for (const { name, tpl: t, at: [ox, oy], part1 } of HOMESTEAD_ROOMS) {
    if (oy < WARP_Y0 || ox + t.w + 8 > W || oy + t.h >= H) throw new Error(`${name} 자리가 실내 구역 밖이다`);
    const hit = rooms.find((r) => ox < r.x + r.w + ROOM_GAP && r.x < ox + t.w + ROOM_GAP && oy < r.y + r.h + ROOM_GAP && r.y < oy + t.h + ROOM_GAP);
    if (hit) throw new Error(`${name} (${ox},${oy})이 ${hit.name} 방과 ${ROOM_GAP}칸 안에 붙는다`);
    DRAW_PX = t.px ?? 0;
    t.draw(ox, oy);
    DRAW_PX = 0;
    const [ex, ey] = [ox + t.exit[0], oy + t.exit[1]];
    forceSolid[I(ex, ey)] = 0; forceProp[I(ex, ey)] = 0;
    objects.push({ name, type: 'warp', x: ox * T, y: oy * T, w: t.w * T, h: t.h * T });
    obj(name + ' 출구', 'warpExit', ex, ey);
    if (part1) objects.push({ name: name + ' 1차', type: 'roomPart', x: ox * T, y: oy * T, w: part1 * T, h: t.h * T });
    rooms.push({ x: ox, y: oy, w: t.w, h: t.h, name });
  }
  // 1층 계단이 생길 칸: 주인공 집 방(10×8) 바닥 맨 윗줄 가운데. 두 창 사이 벽 아래이고, 침대(왼쪽·오른쪽 위)와 겹치지 않는다
  const home = objects.find((o) => o.type === 'warp' && o.name === '주인공 집');
  const st = [home.x / T + 4, home.y / T + 2];
  if (forceSolid[I(...st)] || forceProp[I(...st)] || forceProp[I(st[0], st[1] + 1)]) throw new Error(`지하실 계단 칸 (${st})이 막혀 있다`);
  obj('우리 집 지하실 계단', 'cellarStairs', ...st);
  console.log(`우리 집 늘리기 방: ${HOMESTEAD_ROOMS.map((r) => `${r.name}(${r.at})`).join(', ')}, 지하실 계단 (${st})`);
}

// 바이킹 방 그림 맞추기: 장식층은 벽·가구보다 아래라 조명 그늘과 계단이 벽에 덮이고, 얇은 소품 픽셀은 구울 때 버려진다.
// 막는 칸이 다 정해진 뒤, 픽셀마다 맨 위에 보이는 층에 colorAt(px, py)의 색을 넣는다. 막는 칸은 바뀌지 않는다
function matchVikingArt(x0, y0, rw, rh, colorAt) {
  const cellPx = (layer, cx, cy) => {
    let n = 0;
    for (let py = cy * T; py < cy * T + T; py++) for (let px = cx * T; px < cx * T + T; px++) if (C[layer].data[(py * PW + px) * 4 + 3] > 40) n++;
    return n;
  };
  for (let cy = y0; cy < y0 + rh; cy++) for (let cx = x0; cx < x0 + rw; cx++) {
    // bake()가 굽는 칸(10픽셀 이상이거나 강제로 막은 칸)만 그 층에 남는다
    const kept = { prop: forceProp[I(cx, cy)] || cellPx('prop', cx, cy) >= 10, solid: forceSolid[I(cx, cy)] || cellPx('solid', cx, cy) >= 10 };
    for (let py = cy * T; py < cy * T + T; py++) for (let px = cx * T; px < cx * T + T; px++) {
      const d = (py * PW + px) * 4, rgb = colorAt(px, py);
      let top = 'decor';
      for (const layer of ['solid', 'prop']) {
        if (kept[layer] && C[layer].data[d + 3] > 40) top = layer;
        else C[layer].data[d + 3] = 0;
      }
      for (let c = 0; c < 3; c++) C[top].data[d + c] = Math.round(rgb[c]);
      C[top].data[d + 3] = 255;
    }
  }
}
// 바이킹 회관 2층 (Viking Village Premade_Interior 위쪽 절반, 32×19칸). 1층 계단에서 올라와 바닥의 계단 구멍으로 내려간다.
// TPL.extras로 1층 뒤에 끼우면 뒤 방들이 밀려 옛 저장 좌표가 깨지므로, 우리 집 늘리기 방처럼 빈자리에 고정한다
{
  const w = 32, h = 19, [ox, oy] = [276, 397], r = { x: 0, y: 0, w: w * T, h: h * T };
  const rooms = objects.filter((o) => o.type === 'warp').map((o) => ({ x: o.x / T, y: o.y / T, w: o.w / T, h: o.h / T, name: o.name }));
  if (ox + w + 8 > W || oy + h >= H) throw new Error('바이킹 회관 2층 자리가 실내 구역 밖이다');
  const hit = rooms.find((q) => ox < q.x + q.w + ROOM_GAP && q.x < ox + w + ROOM_GAP && oy < q.y + q.h + ROOM_GAP && q.y < oy + h + ROOM_GAP);
  if (hit) throw new Error(`바이킹 회관 2층이 ${hit.name} 방과 ${ROOM_GAP}칸 안에 붙는다`);
  const hall = rooms.find((q) => q.name === '바이킹 회관');
  DRAW_PX = -4;
  paint('ground', VKI_F2, r, ox, oy);
  artBlock('solid', VKI_W, r, ox, oy, 12, false);
  artBlock('prop', VKI_P, r, ox, oy, 16, false);
  DRAW_PX = 0;
  // 계단 구멍: 디딤판이 있는 왼쪽에서 들어서 가운데 칸(출구)에서 내려간다. 난간 쪽 오른쪽 칸은 막는다
  const [ex, ey] = [ox + 21, oy + 7];
  forceProp[I(ex + 1, ey)] = 1; NO_WALK.add(I(ex + 1, ey));
  forceSolid[I(ex, ey)] = 0; forceProp[I(ex, ey)] = 0;
  const passage = [[ex, ey - 1], [ex - 1, ey - 1], [ex, ey], [ex - 1, ey]]; // 게임은 출구 위 칸에서 방 바닥을 세므로, 거기서 왼쪽으로 돌아 복도에 닿게 연다
  // 계단 복도와 오른쪽 의자 방은 벽으로 막혀 있고 아래 복도의 아치문(15열)·작은 문(26열)으로 이어진다. 벽 뒤로 지나가게 연다
  for (const dx of [15, 26]) for (let y = 7; y <= 12; y++) passage.push([ox + dx, oy + y]);
  // 아치 바로 위 칸(10줄)에 선 사람이 벽에 가려지게, 벽 기둥을 아치 구멍 첫 줄까지 잇는다(게임은 이어진 벽의 맨 아래 줄로 앞뒤를 가른다)
  forceSolid[I(ox + 15, oy + 11)] = 1;
  for (const [x, y] of passage) {
    // 벽 밑에는 바닥 그림이 없다. 게임은 바닥이 깔린 칸만 걷는 칸으로 보므로 마루를 깐다 (벽 그림에 가려 보이지 않는다)
    if (!C.ground.data[((y * T + 4) * PW + x * T + 4) * 4 + 3]) over(C.ground, VKI_F2, 40, 104, T, T, x * T, y * T);
  }
  roomWalked += roomWalkCells(ox, oy, w, h, ex, ey, passage);
  objects.push({ name: '바이킹 회관 2층', type: 'warp', x: ox * T, y: oy * T, w: w * T, h: h * T });
  obj('바이킹 회관 2층 출구', 'warpExit', ex, ey);
  obj('바이킹 회관 2층 계단', 'warpExit', hall.x + VIKING_STAIRS[0], hall.y + VIKING_STAIRS[1]);
  const mockup = (x0, y0, sy0) => (px, py) => {
    const s = ((sy0 + py - y0 * T) * VKI_FULL.width + Math.min(VKI_FULL.width - 1, px - x0 * T + 4)) * 4;
    return [VKI_FULL.data[s], VKI_FULL.data[s + 1], VKI_FULL.data[s + 2]];
  };
  matchVikingArt(hall.x, hall.y, hall.w, hall.h, mockup(hall.x, hall.y, 192));
  matchVikingArt(ox, oy, w, h, mockup(ox, oy, 0));
  console.log(`바이킹 회관 2층: (${ox}, ${oy}) ${w}×${h}칸`);
}

// 바이킹 영지의 나머지 집 5채. 팩에 실내 완성본이 없어 같은 팩의 벽 틀(기둥 간격 40px)·바닥·소품으로 짠다.
// 게임은 건물 번호 없이 문(type cabinDoor)과 방만 잇는다(map.ts VIKING_CABINS): 건물이 늘면 옛 저장의 집 번호가 밀린다
{
  const PR = img('Minifantasy_Viking_Village_v1.0/Viking_Village/Props/Props.png');
  const PR_SH = img('Minifantasy_Viking_Village_v1.0/Viking_Village/Props/Props_Shadows.png');
  const TORCH = img('Minifantasy_Viking_Village_v1.0/Viking_Village/Props/Animated_Props/Torches/Torches.png');
  const FIRE = img('Minifantasy_Viking_Village_v1.0/Viking_Village/Props/Animated_Props/Fire_Pit/Indoor_Horizontal.png');
  // Props.png 자리 [x, y, w, h]. 여백을 넉넉히 잡고 그림 테두리로 줄인다
  const RAW = {
    throne: [196, 19, 17, 23], chest: [273, 27, 14, 13], chestOpen: [297, 23, 14, 17], stool: [231, 32, 10, 8],
    bedV: [438, 120, 12, 17], bedH: [412, 107, 16, 14],
    benchV: [194, 68, 6, 21], tableV: [247, 66, 10, 23], tableV2: [279, 66, 18, 23],
    benchH: [194, 114, 20, 6], tableH: [242, 119, 20, 12],
    shelfS: [228, 167, 24, 28], shelf: [316, 167, 32, 28], shelfEmpty: [268, 167, 32, 28],
    closet: [399, 172, 18, 23], closetClothes: [427, 204, 26, 24], closetPots: [467, 204, 26, 24],
    logsS: [42, 65, 13, 15], logs: [99, 63, 27, 17], axe: [18, 70, 14, 11], rack: [64, 121, 17, 14], rackHide: [64, 145, 17, 14],
    shield1: [166, 270, 12, 12], shield2: [190, 270, 12, 12], shield3: [214, 270, 12, 12], shield4: [238, 270, 12, 12],
    cross1: [267, 267, 18, 17], cross2: [291, 267, 18, 17], cross3: [315, 267, 18, 17],
  };
  const box = ([x0, y0, w, h]) => {
    let a = 1e9, b = 1e9, c = -1, d = -1;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (PR.data[(y * PR.width + x) * 4 + 3] > 40) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    return { x: a, y: b, w: c - a + 1, h: d - b + 1 };
  };
  const ART = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, box(v)]));
  const NIGHT = [8, 0, 16]; // 회관 완성본의 방 바깥 색
  // at: 방 왼쪽 위 칸, bays: 벽 칸 수(하나 40px), door: 바깥 문 칸, doorBay: 문이 난 아래 벽 칸, windows: [윗벽 창, 아랫벽 창]
  // wall: 벽에 거는 것 [이름, x, y], props: 가구 [이름, x, 바닥 y] (px, 방 왼쪽 위 기준), platform: 마루 단 [x, y, w, h]
  const CABINS = [
    { name: '바이킹 이층집', at: [2, 276], bays: 3, door: [21, 27], doorBay: 1, windows: [[1], [0, 2]], floor: 'earth',
      platform: [[13, 32, 30, 20], [96, 48, 28, 28]], torches: [[45, 7], [85, 7]], fire: [40, 46],
      wall: [['cross1', 20, 8], ['shield2', 104, 4]],
      props: [['bedV', 15, 47], ['bedV', 29, 47], ['chest', 47, 37], ['closetClothes', 98, 39], ['benchV', 98, 72], ['tableV2', 103, 74], ['benchV', 120, 72], ['logsS', 14, 74]] },
    { name: '바이킹 작은 초가', at: [305, 324], bays: 2, door: [32, 40], doorBay: 0, windows: [[1], [1]], floor: 'earth',
      platform: [], torches: [[53, 7]], fire: null, wall: [['shield3', 16, 10]],
      props: [['bedV', 15, 47], ['shelfS', 28, 37], ['chest', 68, 37], ['rackHide', 66, 60], ['rack', 66, 77], ['axe', 48, 76]] },
    { name: '바이킹 긴 초가', at: [305, 348], bays: 2, door: [21, 56], doorBay: 0, windows: [[], [1]], floor: 'plank',
      platform: [], torches: [[45, 7]], fire: null, wall: [],
      props: [['shelf', 13, 38], ['shelfEmpty', 53, 38], ['chestOpen', 14, 60], ['tableH', 48, 62], ['stool', 53, 71], ['logsS', 71, 60], ['logsS', 71, 77]] },
    { name: '바이킹 돌지붕 집', at: [304, 372], bays: 2, door: [35, 60], doorBay: 1, windows: [[1], [0]], floor: 'plank',
      platform: [], torches: [[45, 7]], fire: null, wall: [['shield4', 21, 4]],
      props: [['bedV', 72, 47], ['closetPots', 14, 39], ['chest', 41, 37], ['benchH', 22, 55], ['tableH', 22, 66], ['benchH', 22, 73]] },
    { name: '바이킹 십자집', at: [299, 300], bays: 3, door: [68, 53], doorBay: 1, windows: [[], [0, 2]], floor: 'earth',
      platform: [[15, 46, 34, 29], [87, 46, 34, 29]], torches: [[45, 7], [85, 7]], fire: null,
      wall: [['cross2', 60, 7], ['shield1', 23, 8], ['shield4', 107, 5]],
      props: [['throne', 60, 45], ['benchV', 18, 70], ['tableV', 23, 71], ['benchV', 32, 70], ['tableV', 38, 71], ['benchV', 91, 70], ['tableV', 96, 71], ['benchV', 105, 70], ['tableV', 111, 71],
        ['logs', 14, 39], ['closet', 104, 38], ['chest', 88, 37]] },
  ];
  const rooms = objects.filter((o) => o.type === 'warp').map((o) => ({ x: o.x / T, y: o.y / T, w: o.w / T, h: o.h / T, name: o.name }));
  for (const c of CABINS) {
    const [ox, oy] = c.at, w = c.bays * 5 + 2, h = 14, X0 = ox * T, Y0 = oy * T, PX = X0 + 4, right = c.bays * 40; // 문 가운데가 칸 가운데에 오게 4px 민다
    if (oy < WARP_Y0 || ox + w > W || oy + h >= H) throw new Error(`${c.name} 자리가 실내 구역 밖이다`);
    const hit = rooms.find((q) => ox < q.x + q.w + ROOM_GAP && q.x < ox + w + ROOM_GAP && oy < q.y + q.h + ROOM_GAP && q.y < oy + h + ROOM_GAP);
    if (hit) throw new Error(`${c.name} (${ox},${oy})이 ${hit.name} 방과 ${ROOM_GAP}칸 안에 붙는다`);
    // 바닥: 윗벽 밑에서 아랫벽 끝까지 (문 구멍으로도 바닥이 보인다)
    const plank = (x, y, pw, ph) => { for (let j = 0; j < ph; j += 8) for (let i = 0; i < pw; i += 32) over(C.ground, VK_TILES, 72, [1160, 1176, 1192, 1208][(j / 8) % 4], Math.min(32, pw - i), Math.min(8, ph - j), x + i, y + j); };
    if (c.floor === 'plank') plank(PX + 4, Y0 + 27, right, 85);
    else for (let y = 0; y < 85; y += 8) for (let x = 0; x < right; x += 24) over(C.ground, VK_TILES, 24, 1160, Math.min(24, right - x), Math.min(8, 85 - y), PX + 4 + x, Y0 + 27 + y);
    const fill = (x, y, fw, fh, rgb) => { for (let py = y; py < y + fh; py++) for (let px = x; px < x + fw; px++) { const d = (py * PW + px) * 4; rgb.forEach((v, k) => { C.ground.data[d + k] = v; }); C.ground.data[d + 3] = 255; } };
    for (const [x, y, pw, ph] of c.platform) { fill(X0 + x, Y0 + y, pw, ph, [0, 0, 0]); plank(X0 + x + 1, Y0 + y + 1, pw - 2, ph - 2); }
    // 벽: 틀의 윗줄·아랫줄과 옆 기둥. 창과 문은 벽 한 칸(32px)을 통째로 바꿔 끼운다
    const wall = (sx, sy, sw, sh, x, y) => over(C.solid, VK_TILES, sx, sy, sw, sh, PX + x, Y0 + y);
    const erase = (x, y, ew, eh) => { for (let py = Y0 + y; py < Y0 + y + eh; py++) for (let px = PX + x; px < PX + x + ew; px++) C.solid.data[(py * PW + px) * 4 + 3] = 0; };
    for (let b = 0; b < c.bays; b++) {
      const x = b * 40 + 8;
      wall(432, 760, 32, 30, x, 0);
      if (c.windows[0].includes(b)) { erase(x + 4, 0, 24, 30); wall(696, 760, 24, 30, x + 4, 0); }
      if (b === c.doorBay) wall(608, 840, 32, 32, x, 80);
      else if (c.windows[1].includes(b)) { fill(PX + x, Y0 + 90, 32, 20, NIGHT); wall(704, 840, 32, 32, x, 80); }
      else wall(432, 840, 32, 32, x, 80);
    }
    for (let b = 1; b < c.bays; b++) { wall(464, 760, 8, 30, b * 40, 0); wall(464, 840, 8, 32, b * 40, 80); }
    wall(424, 760, 8, 112, 0, 0); wall(504, 760, 8, 112, right, 0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let n = 0;
      for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (C.solid.data[(((oy + y) * T + py) * PW + (ox + x) * T + px) * 4 + 3] > 40) n++;
      if (n >= 12) forceSolid[I(ox + x, oy + y)] = 1;
      // 옆 기둥은 칸의 반만 차지해 드문드문 열린다. 기둥에 겹쳐 서지 않게 그 줄을 모두 막는다
      if (y >= 3 && y <= 10 && (x === 1 || x === w - 2)) { forceSolid[I(ox + x, oy + y)] = 1; NO_WALK.add(I(ox + x, oy + y)); }
    }
    // 가구: 그림자는 바닥에, 그림은 소품 층에. 받침 칸은 roomWalkCells가 막는다
    for (const [k, x, bottom] of c.props) {
      const a = ART[k], y = Y0 + bottom - a.h;
      over(C.ground, PR_SH, a.x - 1, a.y - 1, a.w + 4, a.h + 3, X0 + x - 1, y - 1);
      over(C.prop, PR, a.x, a.y, a.w, a.h, X0 + x, y);
    }
    if (c.fire) over(C.prop, FIRE, 0, 0, 56, 24, X0 + c.fire[0], Y0 + c.fire[1]);
    const doorX = ox + c.doorBay * 5 + 3, ex = doorX, ey = oy + 12;
    // 문 구멍: 벽 윗부분(10·11줄) 뒤로 걸어 구멍(12줄)에서 나간다. 빈 벽 칸을 잇는 까닭은 바이킹 회관 2층 아치문과 같다
    forceSolid[I(ex, ey)] = 1;
    const passage = [[ex, ey], [ex, ey - 1], [ex, ey - 2]];
    roomWalked += roomWalkCells(ox, oy, w, h, ex, ey, passage);
    // 벽걸이와 횃불은 막는 칸이 정해진 뒤 벽 위에 얹는다
    for (const [k, x, y] of c.wall) { const a = ART[k]; over(C.solid, PR, a.x, a.y, a.w, a.h, X0 + x, Y0 + y); }
    for (const [x, y] of c.torches) over(C.solid, TORCH, 0, 32, 7, 16, X0 + x, Y0 + y);
    // 조명: 횃불·불구덩이에서 멀수록 세 단계로 어두워진다 (회관 완성본의 빛 테두리처럼 끊어 그린다)
    const lights = [...c.torches.map(([x, y]) => [X0 + x + 3, Y0 + y + 20, 1]), ...(c.fire ? [[X0 + c.fire[0] + 28, Y0 + c.fire[1] + 14, 1.15]] : [])];
    const flat = new Uint8ClampedArray(w * T * h * T * 3);
    for (let y = 0; y < h * T; y++) for (let x = 0; x < w * T; x++) {
      const d = ((Y0 + y) * PW + X0 + x) * 4, near = Math.min(...lights.map(([lx, ly, r]) => Math.hypot(X0 + x - lx, Y0 + y - ly) / r));
      const dark = near < 34 ? 0 : near < 50 ? 0.2 : near < 68 ? 0.36 : 0.48;
      let rgb = NIGHT, drawn = false;
      for (const layer of ['ground', 'solid', 'prop']) { const a = C[layer].data[d + 3] / 255; if (a) { drawn = true; rgb = rgb.map((v, k) => v * (1 - a) + C[layer].data[d + k] * a); } }
      if (drawn) rgb = rgb.map((v, k) => v * (1 - dark) + NIGHT[k] * dark);
      for (let k = 0; k < 3; k++) flat[(y * w * T + x) * 3 + k] = rgb[k];
    }
    matchVikingArt(ox, oy, w, h, (px, py) => { const s = ((py - Y0) * w * T + px - X0) * 3; return [flat[s], flat[s + 1], flat[s + 2]]; });
    objects.push({ name: c.name, type: 'warp', x: X0, y: Y0, w: w * T, h: h * T });
    obj(`${c.name} 출구`, 'warpExit', ex, ey);
    obj(c.name, 'cabinDoor', ...c.door);
    rooms.push({ x: ox, y: oy, w, h, name: c.name });
  }
  console.log(`바이킹 집 실내: ${CABINS.map((c) => `${c.name}(${c.at})`).join(', ')}`);
}

console.log(`실내 통로(받침 위로 지나가는 칸) ${roomWalked}칸, 막은 가구 받침 ${roomFeet}칸 (막으면 방이 갈라져 열어 둔 받침 ${roomFeetKept}칸)`);

// 하늘섬: 다 자란 하늘줄기를 타고 오르면 닿는 곳 (게임 player/skyIsland.ts). 아직 아무것도 없다.
// 워프 방들 뒤 빈자리에 하늘빛 바탕을 깔고, 가운데에 봄 풀밭 섬 하나를 띄운다. 섬 땅만 walk로 연다
{
  const SW = 36, SH = 22;
  let sx = rx, sy = ry;
  if (sx + SW + 8 > W) { sx = 8; sy = ry + rowH + 14; }
  if (sy + SH >= H) throw new Error(`하늘섬 자리 부족: sy=${sy}`);
  // 바탕: 위는 짙고 아래는 옅은 하늘, 군데군데 구름
  for (let py = sy * T; py < (sy + SH) * T; py++) for (let px = sx * T; px < (sx + SW) * T; px++) {
    const k = (py * PW + px) * 4, f = (py - sy * T) / (SH * T);
    const cloud = h01(Math.floor(px / 12), Math.floor(py / 6), 977) > 0.93;
    const [r, g, b] = cloud ? [236, 242, 252] : [Math.round(96 + 90 * f), Math.round(150 + 70 * f), Math.round(222 + 26 * f)];
    C.ground.data[k] = r; C.ground.data[k + 1] = g; C.ground.data[k + 2] = b; C.ground.data[k + 3] = 255;
  }
  const cx = sx + SW / 2, cy = sy + SH / 2 - 1;
  const onIsland = (x, y) => ((x + 0.5 - cx) / 13) ** 2 + ((y + 0.5 - cy) / 6.5) ** 2 + (h01(x, y, 981) - 0.5) * 0.18 <= 1;
  const runs = [];
  for (let y = sy; y < sy + SH; y++) {
    let start = -1;
    for (let x = sx; x <= sx + SW; x++) {
      const land = x < sx + SW && onIsland(x, y);
      if (land) {
        const [gx, gy] = MS_TOWN_GRASS[Math.floor(h01(x, y, 983) * MS_TOWN_GRASS.length)];
        over(C.ground, MS_SPRING, gx, gy, T, T, x * T, y * T);
        if (start < 0) start = x;
      } else {
        // 섬 밑동: 땅 바로 아래 두 칸은 흙과 돌이 드러난 절벽 (걷지 못한다)
        const under = onIsland(x, y - 1) ? 1 : onIsland(x, y - 2) ? 2 : 0;
        if (under && x < sx + SW) for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
          const k = ((y * T + py) * PW + x * T + px) * 4, dark = under === 2 ? 0.7 : 1, rock = h01(x * T + px, y * T + py, 985) > 0.85;
          const fade = under === 2 && py > 4 ? 0.6 : 1;
          C.ground.data[k] = Math.round((rock ? 120 : 110) * dark * fade + (1 - fade) * 200);
          C.ground.data[k + 1] = Math.round((rock ? 112 : 78) * dark * fade + (1 - fade) * 220);
          C.ground.data[k + 2] = Math.round((rock ? 104 : 52) * dark * fade + (1 - fade) * 246);
        }
        if (start >= 0) { runs.push([start, y, x - start]); start = -1; }
      }
    }
  }
  for (const [x, y, n] of runs) objects.push({ name: '하늘섬 땅', type: 'walk', x: x * T, y: y * T, w: n * T, h: T });
  objects.push({ name: '하늘섬', type: 'sky', x: sx * T, y: sy * T, w: SW * T, h: SH * T });
  obj('하늘섬 도착', 'skyLand', Math.floor(cx), Math.floor(cy) + 2);
  console.log(`하늘섬: (${sx}, ${sy}) ${SW}×${SH}칸, 땅 ${runs.reduce((a, r) => a + r[2], 0)}칸`);
}

// 영주 저택 지하 던전 (docs/manor-dungeon-request.md). 1단계 방 모양(벽·바닥·출구) + 2단계 팩 섞기·소품.
// 배치도는 scripts/dungeon/manor.txt 글자 격자다. a~l = 1~12번 방 바닥, '.' = 복도 바닥, 'E' = 출구(아래로 나가면 해자),
// 공백 = 바위. 글자만 고치면 방 모양이 바뀐다. 바깥 건물은 없고 축사 방처럼 게임(map.ts MANOR_DUNGEON)이 바닥만 읽는다.
// 그림은 Minifantasy Dungeon 타일셋. 벽 칸마다 이웃을 보고 앞면·윗면·옆벽·모서리·바깥 앞면을 고른다(아래 cls).
{
  const DG = img('Minifantasy_Dungeon_v2.3_Commercial_Version/Minifantasy_Dungeon_Assets/Tileset/Tileset.png');
  const rows = readFileSync(join(here, 'dungeon', 'manor.txt'), 'utf8').replace(/\r/g, '').split('\n');
  while (rows.length && !rows[rows.length - 1].trim()) rows.pop();
  // 오른쪽 옆벽 한 칸, 아래 벽 윗면·바깥 앞면 두 줄이 들어갈 여유
  const DW = Math.max(...rows.map((r) => r.length)) + 1, DH = rows.length + 2;
  const sky = objects.find((o) => o.type === 'sky');
  const ox = sky.x / T + sky.w / T + ROOM_GAP, oy = sky.y / T;
  if (ox + DW + 1 > W || oy + DH > H) throw new Error(`던전 자리 부족: (${ox}, ${oy}) ${DW}×${DH}`);
  const ch = (x, y) => (y >= 0 && x >= 0 ? (rows[y] ?? '')[x] ?? ' ' : ' ');
  const isFloor = (x, y) => { const c = ch(x, y); return c === '.' || (c >= 'a' && c <= 'l'); };
  // 벽 칸 분류. 출구 E는 바깥 벽으로 치고 그 위에 쇠창살만 그린다(벽 줄이 끊기지 않게)
  const FACE = 1, CAP = 2, BCAP = 3, SIDE = 4, CORNER = 5, BCORNER = 6, OUT = 7;
  const cls = new Uint8Array(DW * DH), at = (x, y) => (x >= 0 && y >= 0 && x < DW && y < DH ? cls[y * DW + x] : 0);
  const wallAt = (x, y) => !isFloor(x, y);
  const pass = (fn) => { for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) if (wallAt(x, y) && !cls[y * DW + x]) { const k = fn(x, y); if (k) cls[y * DW + x] = k; } };
  pass((x, y) => (isFloor(x, y + 1) ? FACE : 0));
  pass((x, y) => (at(x, y + 1) === FACE ? CAP : isFloor(x, y - 1) ? BCAP : 0));
  pass((x, y) => (isFloor(x - 1, y) || isFloor(x + 1, y) || [FACE].includes(at(x - 1, y)) || [FACE].includes(at(x + 1, y)) ? SIDE : 0));
  pass((x, y) => (at(x, y + 1) === SIDE && (at(x - 1, y) === CAP || at(x + 1, y) === CAP) ? CORNER : 0));
  pass((x, y) => (at(x, y - 1) === SIDE && (at(x - 1, y) === BCAP || at(x + 1, y) === BCAP) ? BCORNER : 0));
  pass((x, y) => ([BCAP, BCORNER].includes(at(x, y - 1)) ? OUT : 0));
  // 타일 고르기 (Dungeon Tileset.png 8×8칸 좌표)
  const put = (tx, ty, x, y) => over(C.ground, DG, tx * T, ty * T, T, T, (ox + x) * T, (oy + y) * T);
  // 구역: 물길(1~4번 방과 5번 방 앞 복도) A, 지하 창고(5번) B, 감옥(6~8번) C, 저택 깊은 곳(9~12번) D. 배치도 x로 가른다
  const zone = (x) => (x < 52 ? 'A' : x < 73 ? 'B' : x < 122 ? 'C' : 'D');
  const SW_T = img('Minifantasy_Sewers_v1.0/Minifantasy_Sewers_Assets/Tileset/Tileset.png');
  const SW_WATER = img('Minifantasy_Sewers_v1.0/Minifantasy_Sewers_Assets/Tileset/Animated_Water_Tiles/Water.png');
  const DW_FLOOR = img('Minifantasy_Dwarven_Workshop_v1.0/Minifantasy_Dwarven_Workshop_Assets/Premades/Premade_Workshops/Separate_Layers/Interior/Premade_Interior_j-floor.png');
  // 벽은 모두 Dungeon 틀(8px 칸에 맞는 한 칸 높이 앞면)로 그리고, 구역 색만 입힌다. Sewers·Dwarven 벽은 두 칸 높이에 칸이 어긋나 배치도에 맞지 않는다
  const TINT = { A: [0.72, 0.9, 0.66], B: [1.0, 0.86, 0.7], C: [1, 1, 1], D: [1.04, 0.9, 0.8] };
  const tint = (x, y, z) => {
    const [mr, mg, mb] = TINT[z];
    if (mr === 1 && mg === 1 && mb === 1) return;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const d = (((oy + y) * T + py) * PW + (ox + x) * T + px) * 4;
      C.ground.data[d] = Math.min(255, C.ground.data[d] * mr); C.ground.data[d + 1] = Math.min(255, C.ground.data[d + 1] * mg); C.ground.data[d + 2] = Math.min(255, C.ground.data[d + 2] * mb);
    }
  };
  const alt = (x, y, a, b) => (h01(ox + x, oy + y, 1201) < 0.5 ? a : b);
  const FLOORS = [[15, 2], [16, 2], [17, 2], [18, 2]];
  let floors = 0;
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
    const gx = ox + x, gy = oy + y, i = I(gx, gy), k = at(x, y);
    // 바위와 벽 뒤는 검게 칠한다(바닥 층이 비면 다른 층이 비쳐 보인다)
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const d = ((gy * T + py) * PW + gx * T + px) * 4;
      C.ground.data[d] = 0; C.ground.data[d + 1] = 0; C.ground.data[d + 2] = 0; C.ground.data[d + 3] = 255;
    }
    if (isFloor(x, y)) {
      const r = h01(gx, gy, 1203), z = zone(x);
      if (z === 'A') { // 물길: Sewers 이끼 낀 돌바닥
        const [fx, fy] = r < 0.12 ? [8 + 8 * Math.floor(r / 0.04), 448 + 8 * Math.floor(h01(gx, gy, 1204) * 3)] : [8 + 8 * Math.floor(h01(gx, gy, 1205) * 3), 416 + 8 * Math.floor(h01(gx, gy, 1206) * 3)];
        over(C.ground, SW_T, fx, fy, T, T, gx * T, gy * T);
      } else if (z === 'B') { // 지하 창고: Dwarven Workshop 붉은 벽돌 바닥
        over(C.ground, DW_FLOOR, r < 0.5 ? 152 : 176, r < 0.5 ? 176 : 136, T, T, gx * T, gy * T);
      } else if (z === 'D') { // 저택 깊은 곳: Dungeon 무늬 판석
        put(r < 0.06 ? 14 + Math.floor(r / 0.015) : 13, 3, x, y);
      } else if (r < 0.08) put(...FLOORS[Math.floor(r / 0.02)], x, y);
      else put(alt(x, y, 13, 14), 2, x, y);
      floors++;
      continue;
    }
    forceProp[i] = 1;
    const l = at(x - 1, y), r = at(x + 1, y);
    if (k === FACE) {
      if (l !== FACE && r !== FACE && !isFloor(x - 1, y) && !isFloor(x + 1, y)) put(1, 3, x, y);
      else put(alt(x, y, 5, 6), 6, x, y);
    } else if (k === CAP) {
      if (l !== CAP && r !== CAP && l !== CORNER && r !== CORNER) put(1, 2, x, y);
      else put(alt(x, y, 5, 6), 5, x, y);
    } else if (k === BCAP) put(alt(x, y, 5, 6), 11, x, y);
    else if (k === SIDE) put(4, 7, x, y);
    else if (k === CORNER) put(l === CAP && r === CAP ? 7 : r === CAP ? 4 : 10, 5, x, y);
    else if (k === BCORNER) put(l === BCAP && r === BCAP ? 7 : r === BCAP ? 4 : 10, 11, x, y);
    else if (k === OUT) put(at(x - 1, y) !== OUT && at(x - 1, y) !== 0 ? 4 : at(x + 1, y) !== OUT && at(x + 1, y) !== 0 ? 10 : alt(x, y, 5, 6), 12, x, y);
    if (k) tint(x, y, zone(x));
  }
  // 출구: 아래 벽의 쇠창살 칸. 밟을 수 있게 열고, 바로 위 바닥에서 들어선다
  let exit = null;
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) if (ch(x, y) === 'E') exit = [x, y];
  if (!exit || !isFloor(exit[0], exit[1] - 1)) throw new Error('던전 출구(E)는 바닥 바로 아래에 하나 있어야 한다');
  put(19, 2, ...exit);
  forceProp[I(ox + exit[0], oy + exit[1])] = 0;
  // 2단계: 구역마다 팩을 섞어 꾸민다(docs/manor-dungeon-request.md 4장 3번).
  // A 물길(1~4번 방) = Sewers 바닥·물·점액·쓰레기·거미줄, B 지하 창고(5번) = Dwarven Kingdom 술통·Workshop 바닥,
  // C 감옥(6~8번) = Dungeon 그대로, D 저택 깊은 곳(9~12번) = Dungeon 무늬 판석 + Dwarven Kingdom 깔개·탁자·단지.
  // 난쟁이 석상·룬 기둥·문장 깃발은 쓰지 않는다(이 세계에 난쟁이는 없다).
  // 막는 소품은 '울타리·우물·장터' 층(C.prop, 칸을 막는다), 밟고 지나가는 자잘한 것은 '작물' 층(C.decor)에 그린다.
  // 막을 때마다 출구에서 모든 바닥이 아직 걸어 닿는지 확인하고, 길을 끊는 자리는 건너뛴다.
  const blocked = new Uint8Array(DW * DH);
  const walk = (x, y) => isFloor(x, y) && !blocked[y * DW + x];
  const start = [exit[0], exit[1] - 1];
  const connected = () => {
    let total = 0;
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) if (walk(x, y)) total++;
    const seen = new Uint8Array(DW * DH), q = [start];
    seen[start[1] * DW + start[0]] = 1;
    for (let k = 0; k < q.length; k++) {
      const [x, y] = q[k];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (walk(nx, ny) && !seen[ny * DW + nx]) { seen[ny * DW + nx] = 1; q.push([nx, ny]); }
      }
    }
    return q.length === total;
  };
  const tryBlock = (cells) => {
    if (cells.some(([x, y]) => !walk(x, y) || (x === start[0] && y === start[1]))) return false;
    for (const [x, y] of cells) blocked[y * DW + x] = 1;
    if (connected()) { for (const [x, y] of cells) forceProp[I(ox + x, oy + y)] = 1; return true; }
    for (const [x, y] of cells) blocked[y * DW + x] = 0;
    return false;
  };
  const roomAt = (x, y) => { const c = ch(x, y); return c >= 'a' && c <= 'l' ? c.charCodeAt(0) - 96 : 0; };
  // 막는 소품: 칸 (x, y)를 왼쪽 위로 w×h칸 발자리를 막고, 그림은 발자리 가운데 아래에 맞춘다
  const block = (src, r, x, y) => {
    const fw = Math.ceil(r.w / T), fh = Math.ceil(r.h / T), cells = [];
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) cells.push([x + i, y + j]);
    if (cells.some(([cx, cy]) => roomAt(cx, cy) !== roomAt(x, y))) return false; // 복도·옆 방으로 삐져나가지 않게
    if (!tryBlock(cells)) return false;
    over(C.prop, src, r.x, r.y, r.w, r.h, (ox + x) * T + ((fw * T - r.w) >> 1), (oy + y) * T + fh * T - r.h);
    return true;
  };
  const flat = (src, r, x, y, dx = 0, dy = 0) => over(C.decor, src, r.x, r.y, r.w, r.h, (ox + x) * T + dx, (oy + y) * T + dy);
  const R = (x, y, w, h) => ({ x, y, w, h });
  const SP = img('Minifantasy_Sewers_v1.0/Minifantasy_Sewers_Assets/Props/Props.png');
  const KP = img('Minifantasy_DwarvenKingdom_v1.0/Minifantasy_DwarvenKingdom_Assets/Props/Decoration/Props.png');
  const GP = img('Minifantasy_Dungeon_v2.3_Commercial_Version/Minifantasy_Dungeon_Assets/Props/Props.png');
  const GT = img('Minifantasy_Dungeon_v2.3_Commercial_Version/Minifantasy_Dungeon_Assets/Props/Animated_Props/Torch.png');
  const pick = (list, x, y, salt) => list[Math.floor(h01(ox + x, oy + y, salt) * list.length)];

  // 물: 1번 방 구석 웅덩이, 2번 방 아래 웅덩이, 3번 배수로 윗줄 물길, 4번 깊은 수로 위아래 물길(가운데 세 줄이 건너는 길)
  const wet = new Uint8Array(DW * DH);
  const pool = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (isFloor(x, y)) wet[y * DW + x] = 1; };
  pool(1, 9, 3, 2); pool(19, 18, 2, 4); pool(33, 3, 10, 1); pool(32, 13, 12, 2); pool(32, 18, 12, 2);
  const isWet = (x, y) => x >= 0 && y >= 0 && x < DW && y < DH && wet[y * DW + x] === 1;
  const wetCells = [];
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) if (isWet(x, y)) wetCells.push([x, y]);
  if (!tryBlock(wetCells)) throw new Error('던전 물이 길을 끊는다');
  for (const [x, y] of wetCells) {
    const wx = !isWet(x - 1, y) ? 8 : !isWet(x + 1, y) ? 24 : 16, wy = !isWet(x, y - 1) ? 8 : !isWet(x, y + 1) ? 24 : 16;
    over(C.ground, SW_WATER, wx, wy, T, T, (ox + x) * T, (oy + y) * T);
  }

  const wallAbove = (x, y) => isFloor(x, y) && at(x, y - 1) === FACE;
  // 벽 장식: 앞면 칸마다 구역에 맞는 것을 드문드문
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
    if (at(x, y) !== FACE || !isFloor(x, y + 1)) continue;
    const z = zone(x), r = h01(ox + x, oy + y, 1301);
    if (z === 'A') {
      if (r < 0.14) flat(SP, pick([R(25, 10, 6, 13), R(33, 10, 6, 11), R(25, 34, 6, 20), R(42, 11, 11, 12)], x, y, 1302), x, y, 1, 0);
      else if (r < 0.2) { flat(SP, R(156, 115, 8, 11), x, y, 0, -3); flat(SP, R(204, 120, 8, 11), x, y + 1, 0, -1); }
    } else if (z === 'C' || z === 'D') {
      if (r < (z === 'D' ? 0.1 : 0.07)) flat(GT, R(6, 4, 3, 10), x, y, 3, -3);
      else if (z === 'C' && r < 0.2) put(13 + Math.floor(h01(ox + x, oy + y, 1303) * 3), h01(ox + x, oy + y, 1304) < 0.6 ? 9 : 11, x, y);
    }
  }
  // 막는 소품: 방마다 윗벽에 붙여 늘어놓고, 몇 개는 옆벽에도
  const ZONE_PROPS = {
    A: { p: 0.16, list: [R(385, 12, 14, 12), R(409, 12, 13, 12), R(384, 32, 8, 8), R(384, 51, 8, 11)], src: SP },
    B: { p: 0.45, list: [R(96, 8, 8, 8), R(96, 18, 16, 12), R(96, 33, 16, 13), R(96, 49, 16, 15), R(120, 8, 16, 24), R(35, 130, 13, 10), R(56, 130, 13, 10)], src: KP },
    C: { p: 0.12, list: [R(200, 24, 8, 8), R(216, 24, 8, 8), R(104, 8, 8, 8), R(80, 8, 16, 8), R(202, 43, 12, 11)], src: GP },
    D: { p: 0.14, list: [R(8, 123, 15, 21), R(8, 147, 15, 21), R(96, 8, 8, 8), R(178, 10, 12, 13)], src: KP },
  };
  // 손으로 꾸미는 방부터(먼저 놓아야 자리를 잡는다)
  const room = (n) => { const c = String.fromCharCode(96 + n); let x0 = DW, y0 = DH, x1 = -1, y1 = -1; for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) if (ch(x, y) === c) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x0, y0, x1, y1 }; };
  {
    // 5번 술·곡물 창고: 큰 술통 더미와 술통을 윗벽·아랫벽에 줄지어
    const e = room(5);
    block(KP, R(120, 34, 32, 28), e.x0 + 1, e.y0);
    for (let x = e.x0 + 6; x <= e.x1 - 1; x += 2) block(KP, R(120, 8, 16, 24), x, e.y0);
    for (let x = e.x0 + 1; x <= e.x1 - 1; x += 3) block(KP, R(96, 49, 16, 15), x, e.y1 - 1);
    // 7번 무너진 옛 통로: 돌 무더기
    const g = room(7);
    for (const [dx, dy] of [[1, 0], [4, 1], [7, 0], [2, 5], [8, 6], [5, 4]]) block(GP, R(119, 10, 9, 5), g.x0 + dx, g.y0 + dy);
    // 8번 감방 구역: 우리를 양옆 벽에 줄지어
    const h = room(8);
    for (let y = h.y0 + 1; y <= h.y1 - 1; y += 2) { block(GP, R(200, 24, 8, 8), h.x0, y); block(GP, R(216, 24, 8, 8), h.x1, y); }
    // 9번 영주 서고: 윗벽에 책장, 가운데 탁자
    const i = room(9);
    for (let x = i.x0; x <= i.x1 - 1; x += 2) block(GP, R(8, 24, 16, 16), x, i.y0);
    block(KP, R(239, 46, 25, 26), i.x0 + 4, i.y0 + 3);
    // 10번 큰 홀: 붉은 깔개를 길게, 양쪽에 긴 탁자
    const j = room(10);
    for (let x = j.x0 + 2; x <= j.x1 - 4; x += 3) flat(KP, R(88, 168, 24, 24), x, j.y0 + 3);
    block(KP, R(239, 46, 25, 26), j.x0 + 2, j.y0 + 5);
    block(KP, R(239, 46, 25, 26), j.x1 - 5, j.y0 + 5);
    // 11번 대기실: 탁자와 의자, 등잔
    const k = room(11);
    block(GP, R(56, 8, 16, 8), k.x0 + 3, k.y0 + 2);
    block(GP, R(8, 8, 8, 8), k.x0 + 2, k.y0 + 2);
    block(GP, R(40, 8, 8, 8), k.x0 + 5, k.y0 + 2);
    block(KP, R(8, 123, 15, 21), k.x1 - 1, k.y0);
    flat(GP, R(217, 9, 5, 7), k.x0 + 4, k.y0 + 2, 2, -4);
    // 12번 유물 방: 가운데 청록 깔개 위 받침대, 둘레에 초
    const l = room(12), cx = (l.x0 + l.x1) >> 1, cy = (l.y0 + l.y1) >> 1;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) flat(KP, R(136, 168, 24, 24), cx + dx * 3 - 1, cy + dy * 3 - 1);
    block(KP, R(96, 140, 8, 17), cx, cy - 1);
    for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) flat(GP, R(217, 9, 5, 7), cx + dx, cy + dy, 2, 0);
  }
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
    if (!roomAt(x, y) || !walk(x, y)) continue;
    const z = ZONE_PROPS[zone(x)], r = h01(ox + x, oy + y, 1321);
    const side = !isFloor(x - 1, y) || !isFloor(x + 1, y);
    if (wallAbove(x, y) ? r < z.p : side && r < z.p * 0.4) block(z.src, pick(z.list, x, y, 1322), x, y);
  }
  // 밟고 지나가는 자잘한 것: 물길은 쓰레기·거미줄, 감옥은 돌 조각, 저택은 초
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
    if (!walk(x, y)) continue;
    const z = zone(x), r = h01(ox + x, oy + y, 1331);
    if (z === 'A') {
      if (!isFloor(x - 1, y) && !isFloor(x, y - 1)) flat(SP, R(24, 115, 10, 10), x, y);
      else if (!isFloor(x + 1, y) && !isFloor(x, y - 1)) flat(SP, R(54, 115, 10, 10), x, y, -2, 0);
      else if (r < 0.05) flat(SP, pick([R(168, 55, 16, 8), R(169, 89, 6, 5), R(180, 89, 8, 5), R(216, 89, 8, 5), R(168, 10, 14, 14)], x, y, 1332), x, y);
    } else if (z === 'C' && r < 0.03) flat(GP, R(119, 10, 9, 5), x, y, 0, 2);
    else if (z === 'B' && r < 0.03) flat(KP, R(56, 130, 13, 10), x, y);
  }
  objects.push({ name: '영주 저택 지하', type: 'warp', x: ox * T, y: oy * T, w: DW * T, h: DH * T });
  obj('영주 저택 지하 출구', 'warpExit', ox + exit[0], oy + exit[1]);
  // 방마다 사각형을 남긴다(이름 '지하 N'). 게임이 방 종류·힌트를 붙일 때 쓴다
  for (let n = 0; n < 12; n++) {
    const c = String.fromCharCode(97 + n);
    let x0 = DW, y0 = DH, x1 = -1, y1 = -1;
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) if (ch(x, y) === c) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 < 0) throw new Error(`던전 배치도에 ${n + 1}번 방(${c})이 없다`);
    objects.push({ name: `지하 ${n + 1}`, type: 'dungeonRoom', x: (ox + x0) * T, y: (oy + y0) * T, w: (x1 - x0 + 1) * T, h: (y1 - y0 + 1) * T });
  }
  console.log(`영주 저택 지하: (${ox}, ${oy}) ${DW}×${DH}칸, 바닥 ${floors}칸, 방 12개`);
}

// ───────────────────────── 6. 타일 깔기 & 화폭 → 아틀라스 ─────────────────────────
renderFeatheredPaths(vkPathCells, [96, 72, 60], [78, 58, 48]);
renderFeatheredPaths(swPathCells, [214, 178, 122], [186, 148, 98]); // 가을 땅 위에서 보이도록 옅은 모래빛
renderFeatheredPaths(faePathCells, [46, 66, 116], [34, 52, 100]);
// 숲길 가장자리 깎기: 숲을 칸 단위로 지운 자리는 칼로 자른 직선이 된다.
// 숲(벽)과 맞닿은 길 칸 안쪽으로 캐노피 질감을 둥근 혹 모양으로 조금(최대 6px) 덮어 덩어리 윤곽을 만들고, 그 경계에 검은 윤곽선을 1px 두른다.
// 그림만 바꾼다. 길 칸(걷는 칸)은 그대로다
{
  const forestSet = new Set(forestCells);
  const cellPx = (x, y) => {
    let n = 0;
    for (const im of [C.solid, C.prop]) for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (im.data[((y * T + py) * PW + x * T + px) * 4 + 3] > 40) n++;
    return n;
  };
  const wallMemo = new Map();
  const wall = (x, y) => {
    const i = I(x, y);
    if (!inFaeZone(x, y) || faePathCells.has(i)) return false;
    if (!wallMemo.has(i)) wallMemo.set(i, forestSet.has(i) || cellPx(x, y) >= 24);
    return wallMemo.get(i);
  };
  // 경계를 따라 9px 간격으로 놓인 반지름 4~8px 원들의 윗부분 = 캐노피 덩어리처럼 둥근 혹
  const bump = (t, side) => {
    let d = 0;
    const k0 = Math.floor(t / 9);
    for (let k = k0 - 1; k <= k0 + 1; k++) {
      const c = k * 9 + h01(k, side, 701) * 5, R = 4 + h01(k, side, 702) * 4, u = t - c;
      if (Math.abs(u) < R) d = Math.max(d, Math.sqrt(R * R - u * u) - R * 0.25);
    }
    return Math.min(6, d);
  };
  const sq = (x, y) => canopySquares[Math.floor(h01(x, y, 131) * canopySquares.length)];
  const cover = new Set(); // 캐노피로 덮을 픽셀 (화폭 픽셀 번호)
  for (const i of faePathCells) {
    const x = i % W, y = (i / W) | 0;
    const u = wall(x, y - 1), d = wall(x, y + 1), l = wall(x - 1, y), r = wall(x + 1, y);
    if (!u && !d && !l && !r) continue;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const gx = x * T + px, gy = y * T + py;
      if ((u && py < bump(gx, 1)) || (d && T - 1 - py < bump(gx, 2)) || (l && px < bump(gy, 3)) || (r && T - 1 - px < bump(gy, 4))) cover.add(gy * PW + gx);
    }
  }
  for (const p of cover) {
    const gx = p % PW, gy = (p / PW) | 0, s = sq((gx / T) | 0, (gy / T) | 0);
    const k = ((s.y + (gy & 31)) * FD_TOPS.width + s.x + (gx & 31)) * 4, d = p * 4;
    for (let c = 0; c < 3; c++) C.ground.data[d + c] = FD_TOPS.data[k + c];
    C.ground.data[d + 3] = 255;
  }
  // 덮인 픽셀과 맞닿은 길 픽셀에 윤곽선
  for (const p of cover) {
    for (const q of [p - 1, p + 1, p - PW, p + PW]) {
      if (cover.has(q)) continue;
      const qx = q % PW, qy = (q / PW) | 0;
      if (!faePathCells.has(I((qx / T) | 0, (qy / T) | 0))) continue;
      const d = q * 4;
      C.ground.data[d] = 14; C.ground.data[d + 1] = 10; C.ground.data[d + 2] = 28; C.ground.data[d + 3] = 255;
    }
  }
  console.log(`숲길 가장자리: 캐노피 ${cover.size}px 덮음`);
}

for (const i of courtCells) roadCells.delete(i);
apply(LAYER.dirt, T_DIRT, [...roadCells].filter((i) => !biomeRoadCells.has(i)).map((i) => [i % W, (i / W) | 0]));
apply(LAYER.court, T_COURT, [...courtCells].filter((i) => !L[LAYER.court][i]).map((i) => [i % W, (i / W) | 0]));
apply(LAYER.field, T_FIELD, [...fieldCells].map((i) => [i % W, (i / W) | 0]));
apply(LAYER.water, T_RIVER, [...waterCells].filter((i) => !lakeCells.has(i)).map((i) => [i % W, (i / W) | 0]));

const LANE = { x: 448, y: 248, w: 32, h: 32 };
for (const i of streetCells) {
  const x = i % W, y = (i / W) | 0;
  if (L[LAYER.court][i]) continue;
  let hasGround = false;
  for (let py = 0; py < T && !hasGround; py++) for (let px = 0; px < T; px++) if (C.ground.data[((y * T + py) * PW + x * T + px) * 4 + 3] > 200) hasGround = true;
  if (!hasGround) over(C.ground, MC_GROUND, LANE.x + ((x * T) % LANE.w), LANE.y + ((y * T) % LANE.h), T, T, x * T, y * T);
}

// 구조물·소품 화폭의 자투리 조각(<10px)은 장식으로 옮기고, 바닥의 빈 픽셀은 초지 타일로 채움
for (const [key, minPx, force] of [['prop', 10, forceProp], ['solid', 10, forceSolid]]) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (force[I(x, y)]) continue;
    let n = 0;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (C[key].data[((y * T + py) * PW + x * T + px) * 4 + 3] > 40) n++;
    if (n && n < minPx) movePixels(key, 'decor', x, y, 1, 1);
  }
}
{
  const srcs = tilesetXml.map((x) => x.match(/source="([^"]+)"/)[1].replace(/^\.\.\/Minifantasy-as\//, ''));
  for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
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

// 미다스 강: 강 타일 그림을 바닥 화폭에 옮겨 그리며 물빛을 무지개로 바꾼다(밝기는 그대로, 흐름 따라 색이 돈다).
// 물 층에는 투명 표시 타일만 남겨 칸의 성질(RIVER)은 그대로다. 호수와 해자는 푸른 물 그대로 둔다
const riverCells = [...waterCells].filter((i) => !lakeCells.has(i) && L[LAYER.water][i]);
{
  const srcs = tilesetXml.map((x) => x.match(/source="([^"]+)"/)[1].replace(/^\.\.\/Minifantasy-as\//, ''));
  const hsl2rgb = (h, s, l) => {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
  };
  for (const i of riverCells) {
    const x = i % W, y = (i / W) | 0, raw = L[LAYER.water][i] >>> 0, gid = raw & 0x1fffffff;
    const fh = raw & 0x80000000, fv = raw & 0x40000000, fd = raw & 0x20000000;
    let k = -1;
    for (let s2 = 0; s2 < oldSets.length; s2++) if (oldSets[s2].firstgid <= gid) k = s2;
    if (k < 0) continue;
    const im = img(srcs[k]), local = gid - oldSets[k].firstgid, sx = (local % oldSets[k].columns) * T, sy = Math.floor(local / oldSets[k].columns) * T;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      let u = px, v = py;
      if (fd) [u, v] = [v, u];
      if (fh) u = T - 1 - u;
      if (fv) v = T - 1 - v;
      const sk = ((sy + v) * im.width + sx + u) * 4, a = im.data[sk + 3] / 255;
      if (!a) continue;
      let [r, g, b] = [im.data[sk], im.data[sk + 1], im.data[sk + 2]];
      if (b > r + 20 && b >= g) { // 물빛 픽셀만 (기슭 모래·풀은 그대로)
        const wx = x * T + px, wy = y * T + py;
        const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
        const hue = ((wy * 0.9 + wx * 0.35 + 18 * Math.sin(wx / 23)) % 360) / 360;
        const ripple = 0.07 * Math.sin(wx * 0.9 + wy * 0.35) * Math.sin(wy * 0.5 - wx * 0.2) + (h01(wx, wy, 977) < 0.03 ? 0.12 : 0);
        [r, g, b] = hsl2rgb(hue, 0.5, Math.max(0.15, Math.min(0.8, 0.22 + l * 0.75 + ripple)));
      }
      const d = ((y * T + py) * PW + x * T + px) * 4, da = C.ground.data[d + 3] / 255, na = a + da * (1 - a);
      C.ground.data[d] = Math.round((r * a + C.ground.data[d] * da * (1 - a)) / na);
      C.ground.data[d + 1] = Math.round((g * a + C.ground.data[d + 1] * da * (1 - a)) / na);
      C.ground.data[d + 2] = Math.round((b * a + C.ground.data[d + 2] * da * (1 - a)) / na);
      C.ground.data[d + 3] = Math.round(na * 255);
    }
  }
  console.log(`무지개 미다스 강 ${riverCells.length}칸`);
}

const LAST_GID = Math.max(...oldSets.map((s) => s.firstgid + s.tilecount));
const atlases = [];
// ── 계절 그림 묶음 굽기 ──
// 색 대응표: 같은 그림이 계절마다 색만 다르게 들어 있는 에셋끼리 같은 자리 픽셀을 맞대어 "가을 색 → 그 계절 색"을 센다(가장 많이 짝지어진 색).
// 표에 없는 색(그림자·길 가장자리처럼 섞인 색)은 밝기를 뺀 색감이 가장 가까운 표의 색을 찾아 같은 비율로 옮긴다. 너무 다르면 그대로 둔다
const MSD = 'Minifantasy_Meadow_Of_Seasons_v1.0/Meadow_Of_Seasons';
const S4 = ['Spring', 'Summer', 'Autumn', 'Winter'];
const full4 = (ims) => ({ ims, at: [[0, 0], [0, 0], [0, 0], [0, 0]], w: ims[2].width, h: ims[2].height });
const SW_PAIRS = [
  full4(S4.map((k) => img(`${MSD}/Tileset/Meadow_Of_Seasons/Meadow_${k}_Tileset.png`))),
  full4(S4.map((k) => img(`${MSD}/Tileset/Forgotten_Plains_Of_Seasons/FP_${k}_Tileset.png`))),
  // Premade_1 네 사분면: 왼쪽 위 봄, 오른쪽 위 여름, 왼쪽 아래 가을, 오른쪽 아래 겨울
  ...['a-shadows', 'b-props', 'c-forest', 'd-cliffs', 'e-ground'].map((k) => { const im = img(join(MS_PRE1, k + '.png')); return { ims: [im, im, im, im], at: [[8, 8], [256, 8], [8, 256], [256, 256]], w: 240, h: 240 }; }),
  // 소품: 봄 32, 여름 144, 가을 256, 겨울 368줄부터 같은 배치
  ...['Props.png', 'Props_Shadows.png'].map((k) => { const im = img(`${MSD}/Props/${k}`); return { ims: [im, im, im, im], at: [[0, 32], [0, 144], [0, 256], [0, 368]], w: im.width, h: 96 }; }),
];
function seasonLut(pairs, tweak = [], near = 0.03) {
  const votes = new Map(); // 가을 색 → 계절별 Map(색 → 횟수)
  for (const p of pairs) {
    const A = p.ims[2], [ax, ay] = p.at[2];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      if (ay + y >= A.height || ax + x >= A.width) continue;
      const ka = ((ay + y) * A.width + ax + x) * 4;
      if (A.data[ka + 3] < 200) continue;
      const c = (A.data[ka] << 16) | (A.data[ka + 1] << 8) | A.data[ka + 2];
      let v = votes.get(c);
      if (!v) votes.set(c, v = [new Map(), new Map(), null, new Map()]);
      for (const si of [0, 1, 3]) {
        const B = p.ims[si], [bx, by] = p.at[si];
        if (by + y >= B.height || bx + x >= B.width) continue;
        const kb = ((by + y) * B.width + bx + x) * 4;
        if (B.data[kb + 3] < 200) continue;
        const t = (B.data[kb] << 16) | (B.data[kb + 1] << 8) | B.data[kb + 2];
        v[si].set(t, (v[si].get(t) ?? 0) + 1);
      }
    }
  }
  const direct = new Map(); // 색 → [봄, 여름, 가을, 겨울] (색 정수)
  for (const [c, v] of votes) {
    const out = [c, c, c, c];
    for (const si of [0, 1, 3]) {
      let best = -1, bn = 0;
      for (const [t, n] of v[si]) if (n > bn) { bn = n; best = t; }
      if (best >= 0) out[si] = best;
    }
    direct.set(c, out);
  }
  const keys = [...direct.keys()].map((c) => { const r = c >> 16, g = (c >> 8) & 255, b = c & 255, l = r + g + b + 1; return { c, l, cr: r / l, cg: g / l }; });
  const cache = new Map();
  const tw = (si, rgb) => (tweak[si] ? tweak[si](rgb) : rgb);
  return (r, g, b, si) => {
    const c = (r << 16) | (g << 8) | b;
    let out = cache.get(c);
    if (!out) {
      const d = direct.get(c);
      if (d) out = [0, 1, 2, 3].map((k) => [d[k] >> 16, (d[k] >> 8) & 255, d[k] & 255]);
      else {
        const l = r + g + b + 1, cr = r / l, cg = g / l;
        let bk = null, bd = 1e9;
        for (const k of keys) {
          const ratio = l / k.l;
          if (ratio < 0.3 || ratio > 1.6) continue;
          const dd = (cr - k.cr) ** 2 + (cg - k.cg) ** 2;
          if (dd < bd) { bd = dd; bk = k; }
        }
        if (!bk || bd > near ** 2) out = [[r, g, b], [r, g, b], [r, g, b], [r, g, b]];
        else {
          const d2 = direct.get(bk.c), f = l / bk.l;
          out = [0, 1, 2, 3].map((k) => k === 2 ? [r, g, b] : [d2[k] >> 16, (d2[k] >> 8) & 255, d2[k] & 255].map((v) => Math.min(255, Math.round(v * f))));
        }
      }
      out = out.map((rgb, k) => (k === 2 ? rgb : tw(k, rgb)));
      cache.set(c, out);
    }
    return out[si];
  };
}
// 남동 Ancient Forests: 팩의 세 테마(Green·Autumn·Dark Forest)는 같은 배치에 색만 다르다.
// 남서처럼 같은 자리 픽셀을 맞대어 색 대응표를 만든다. 봄·여름 = 초록 숲, 가을 = 단풍 숲(원본), 겨울 = 어두운 숲
const AF_THEMES = ['Green', 'Green', 'Autumn', 'Dark']; // 봄·여름·가을·겨울
const AF_PRE_C = { Green: 'c-3-green forest', Autumn: 'c-2-autum forest', Dark: 'c-1-darkforest' };
const AF_PRE_E = { Green: 'e-3-green floor', Autumn: 'e-2-autum floor', Dark: 'e-1-darkfloor' };
const af4 = (path) => full4(AF_THEMES.map((t) => img(join(AF_DIR, path(t)))));
const SE_PAIRS = [
  af4((t) => `${t} Forest/Tileset/Ground_${t.toLowerCase()}.png`),
  af4((t) => `${t} Forest/Tileset/TreeWall_${t.toLowerCase()}.png`),
  af4((t) => `${t} Forest/Tileset/TreeWall_stackable_treetop_${t.toLowerCase()}.png`),
  af4((t) => `${t} Forest/Props/Props_${t.toLowerCase()}.png`),
  af4((t) => `_Premade Scene/Separate Layers/Premade_${AF_PRE_C[t]}.png`),
  af4((t) => `_Premade Scene/Separate Layers/Premade_${AF_PRE_E[t]}.png`),
];
const SEASON_DEFS = {
  1: { key: 'season_sw', title: '계절 남서 구릉', lut: seasonLut(SW_PAIRS) },
  2: { key: 'season_se', title: '계절 남동 숲', lut: seasonLut(SE_PAIRS) },
  3: { key: 'season_elf', title: '계절 나무집' },
};
// 4 = 성 안 풀밭: 남서와 같은 색 대응표를 쓰되 성 안 풀 색(TOWN_GRASS_RGB)만 바꾸고 나머지 픽셀은 그대로 둔다.
// 그래서 서부 상점 바닥 둘레처럼 풀과 다른 그림이 한 칸에 섞인 칸도 풀만 계절 색으로 바뀐다
SEASON_DEFS[4] = {
  key: 'season_town', title: '계절 성 안 풀밭',
  lut: (r, g, b, si) => (TOWN_GRASS_RGB.has((r << 16) | (g << 8) | b) ? SEASON_DEFS[1].lut(r, g, b, si) : [r, g, b]),
};
const seasonBuilt = { 1: { tiles: [], index: new Map(), put: [] }, 2: { tiles: [], index: new Map(), put: [] }, 3: { tiles: [], index: new Map(), put: [] }, 4: { tiles: [], index: new Map(), put: [] } };
/** 나무집 칸: 계절 네 벌 그림에서 이 칸 8×8을 잘라 낸다 */
const elfBufs = (key, x, y) => {
  const e = ELF_SWAP.find((q) => q.layer === key && x >= q.x0 && x < q.x0 + q.w && y >= q.y0 && y < q.y0 + q.h);
  if (!e) return null;
  return e.ims.map((im) => {
    const buf = Buffer.alloc(T * T * 4);
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const sx = (x - e.x0) * T + px, sy = (y - e.y0) * T + py;
      if (sx < im.width && sy < im.height) im.data.copy(buf, (py * T + px) * 4, (sy * im.width + sx) * 4, (sy * im.width + sx) * 4 + 4);
    }
    return buf;
  });
};
function bake(key, title, layerName, minPx, force) {
  const tiles = [], index = new Map();
  const blank = Buffer.alloc(T * T * 4);
  tiles.push(blank); index.set(blank.toString('base64'), 0);
  const cellGid = new Int32Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const buf = Buffer.alloc(T * T * 4); let n = 0;
    for (let py = 0; py < T; py++) {
      const k = ((y * T + py) * PW + x * T) * 4;
      C[key].data.copy(buf, py * T * 4, k, k + T * 4);
      for (let px = 0; px < T; px++) if (buf[(py * T + px) * 4 + 3] > 40) n++;
    }
    if (n < minPx && !(force && force[I(x, y)])) continue;
    const g = SEASON_GROUP[key][I(x, y)];
    if (g === 3) {
      const bufs = elfBufs(key, x, y);
      if (bufs) {
        const sb = seasonBuilt[3], hk = bufs.map((b) => b.toString('base64')).join('|');
        let id = sb.index.get(hk);
        if (id === undefined) { id = sb.tiles.length; sb.tiles.push(bufs); sb.index.set(hk, id); }
        sb.put.push([layerName, I(x, y), id]);
        continue;
      }
    } else if (g) {
      const sb = seasonBuilt[g], hk = buf.toString('base64');
      let id = sb.index.get(hk);
      if (id === undefined) { id = sb.tiles.length; sb.tiles.push(buf); sb.index.set(hk, id); }
      sb.put.push([layerName, I(x, y), id]);
      continue;
    }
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
  const file = `${TILESET_DIR}/${key}.png`;
  mkdirSync(join(ART, TILESET_DIR), { recursive: true });
  writeFileSync(join(ART, file), PNG.sync.write(out));
  const firstgid = atlases.length ? atlases.at(-1).firstgid + atlases.at(-1).tilecount : LAST_GID;
  const set = { firstgid, name: title, tilecount: cols * rows, columns: cols, file, width: cols * T, height: rows * T };
  atlases.push(set);
  for (let i = 0; i < W * H; i++) if (cellGid[i] >= 0) L[layerName][i] = firstgid + cellGid[i];
  console.log(`아틀라스 ${title}: 조각 ${tiles.length}`);
}

// 남서·남동 칸을 계절 묶음에 넣는다(나무집 3은 이미 적혀 있다). 남쪽 성벽 밑 띠(성 안 풀밭·성문)는 넣지 않는다
for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
  const i = I(x, y);
  const band = x >= 102 && x <= 201 && y >= 166 && y <= 172; // 남쪽 성벽 안쪽에 깐 성 안 풀밭 줄
  if (inSWZone(x, y) && !band) for (const k of ['ground', 'decor', 'prop']) SEASON_GROUP[k][i] ||= 1;
  if (inSEZone(x, y) && !band) {
    SEASON_GROUP.ground[i] ||= 2;
    if (!keepCell(x, y)) SEASON_GROUP.decor[i] ||= 2;
  }
}
// 성 안 풀밭(성벽 안쪽 띠 포함): 바닥 그림에 성 안 풀 픽셀이 하나라도 남은 칸을 계절 묶음 4에 넣는다.
// 묶음 4는 풀 색만 바꾸므로 포장 돌·상점 바닥이 섞인 칸도 그대로 넣어도 된다
{
  let n = 0;
  for (const i of townGrassCells) {
    const x = i % W, y = (i / W) | 0;
    let g = 0;
    for (let py = 0; py < T && !g; py++) for (let px = 0; px < T; px++) {
      const d = ((y * T + py) * PW + x * T + px) * 4;
      if (C.ground.data[d + 3] === 255 && TOWN_GRASS_RGB.has((C.ground.data[d] << 16) | (C.ground.data[d + 1] << 8) | C.ground.data[d + 2])) { g = 1; break; }
    }
    if (g) { SEASON_GROUP.ground[i] = 4; n++; }
  }
  console.log(`성 안 풀밭 계절 칸 ${n} / ${townGrassCells.size}`);
}
bake('ground', '성곽마을 지형', LAYER.grass, 1);
bake('decor', '성곽마을 장식', LAYER.crop, 1);
bake('prop', '성곽마을 소품', LAYER.prop, 10, forceProp);
bake('solid', '성곽마을 구조물', LAYER.struct, 10, forceSolid);
// 계절 묶음 아틀라스: 가을 그림을 기본 파일로, 봄·여름·겨울은 -spring/-summer/-winter 파일로 같은 칸 배치에 굽는다
for (const g of [1, 2, 3, 4]) {
  const def = SEASON_DEFS[g], sb = seasonBuilt[g];
  if (!sb.tiles.length) continue;
  const cols = 64, rows = Math.ceil(sb.tiles.length / cols);
  const files = {};
  for (const [si, suffix] of [[2, ''], [0, '-spring'], [1, '-summer'], [3, '-winter']]) {
    const out = new PNG({ width: cols * T, height: rows * T });
    sb.tiles.forEach((t, id) => {
      let buf = g === 3 ? t[si] : t;
      if (g !== 3 && si !== 2) {
        buf = Buffer.from(t);
        for (let k = 0; k < buf.length; k += 4) {
          if (!buf[k + 3]) continue;
          const [r, gg, b] = def.lut(buf[k], buf[k + 1], buf[k + 2], si);
          buf[k] = r; buf[k + 1] = gg; buf[k + 2] = b;
        }
      }
      for (let py = 0; py < T; py++) buf.copy(out.data, (((Math.floor(id / cols) * T + py) * cols * T) + (id % cols) * T) * 4, py * T * 4, py * T * 4 + T * 4);
    });
    files[si] = `${TILESET_DIR}/${def.key}${suffix}.png`;
    writeFileSync(join(ART, files[si]), PNG.sync.write(out));
  }
  const firstgid = atlases.at(-1).firstgid + atlases.at(-1).tilecount;
  atlases.push({ firstgid, name: def.title, tilecount: cols * rows, columns: cols, file: files[2], width: cols * T, height: rows * T });
  for (const [layerName, i, id] of sb.put) L[layerName][i] = firstgid + id;
  console.log(`계절 아틀라스 ${def.title}: 조각 ${sb.tiles.length}, 칸 ${sb.put.length}`);
}

const T_CLEAR = atlases[0].firstgid;
// 외곽 자연 오솔길과 요정의 심연 호수에는 투명이되 논리 판정이 살아 있는 마커 GID를 써서 원색 아트를 가리지 않는다
for (const i of biomeRoadCells) L[LAYER.dirt][i] = T_CLEAR;
for (const i of lakeCells) L[LAYER.water][i] = T_CLEAR;
for (const i of riverCells) L[LAYER.water][i] = T_CLEAR;
// 성 안 길 바닥을 '광장과 뜰'에도 얹어 포장도로(ROAD)로 만든다
for (const i of streetCells) if (!L[LAYER.court][i] && L[LAYER.grass][i]) L[LAYER.court][i] = L[LAYER.grass][i];
for (const i of [...roadCells, ...courtCells]) {
  if (L[LAYER.struct][i] && !forceSolid[i]) L[LAYER.struct][i] = 0;
}
// 남서 바위고원 절벽 벽 (바닥층 그림이라 충돌 층으로 막는다)
for (const i of swCliffBlock) L[LAYER.block][i] = T_CLEAR;
// 요정의 심연 완성본 안에서 숲길로 이어지지 않는 외딴 빈칸(호숫가 위쪽 틈 등)은 나무 충돌로 막는다.
// 막지 않으면 걸어서 못 가는 호숫가가 낚시·호수 생물 자리로 뽑힌다
{
  const open = (i) => !L[LAYER.struct][i] && !L[LAYER.prop][i] && !L[LAYER.water][i] && !L[LAYER.block][i];
  const seen = new Uint8Array(W * H), q = [...faePathCells].filter(open);
  for (const i of q) seen[i] = 1;
  for (let k = 0; k < q.length; k++) {
    const x = q[k] % W, y = (q[k] / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, n = I(nx, ny);
      if (inFaeZone(nx, ny) && !seen[n] && open(n)) { seen[n] = 1; q.push(n); }
    }
  }
  let sealed = 0;
  for (let y = 0; y < OUTDOOR_H; y++) for (let x = 0; x < W; x++) {
    const i = I(x, y);
    if (inFaeZone(x, y) && !seen[i] && open(i)) { L[LAYER.block][i] = T_CLEAR; sealed++; }
  }
  console.log(`요정의 심연: 숲길 ${faePathCells.size}칸, 외딴 빈칸 ${sealed}칸 막음`);
}

// 벌목 나무 (Crafting And Professions Logging 나무 5종). 지도 그림에 굽지 않고 '벌목 나무'(type loggingTree) 점으로만 남긴다.
// 게임이 계절 색으로 따로 그리고(render/loggingTrees.ts), 밑동 한 칸만 충돌로 막는다. 지역마다 나는 나무가 다르다:
// 바이킹 영지 소나무·참나무, 요정의 심연 버드나무·히코리, 가을빛 구릉 자작나무·히코리, 고대 단풍 숲 참나무·히코리
const LOG_TREE_ART = { // 시트 조각 [x, y, 폭, 높이]와 밑동 가운데(조각 왼쪽에서 px). 게임 render/loggingTrees.ts와 같게 둔다
  oak: [13, 38, 21, 25, 10.5], hickory: [49, 32, 30, 31, 14.5], pine: [93, 24, 22, 39, 10.5],
  willow: [128, 21, 40, 42, 21.5], birch: [177, 9, 30, 54, 15],
};
const LOG_TREE_IM = img('Minifantasy_CraftingAndProfessions_v1.0/Minifantasy_CraftingAndProfessions_Assets/Gathering_Professions/Logging/Minifantasy_CraftingAndProfessionsLogging.png');
const logTrees = [];
const oreNodes = []; // 광맥 { x, y, ore }
const herbNodes = []; // 맨손 채집물 { x, y, herb, type }: 약초(herbNode), 꽃(flowerNode), 섬유 식물(fiberNode)
const HERB_IM = img('Minifantasy_CraftingAndProfessions_v1.0/Minifantasy_CraftingAndProfessions_Assets/Gathering_Professions/Harvesting/Minifantasy_CraftingAndProfessionsPotionHerbs.png');
const HERB_X = { mandrake: 8, mushroom: 24, henbane: 40, belladonna: 56, poppy: 72 }; // 시트 맨 윗줄 다 자란 약초(8×8)의 x. 게임 render/loggingTrees.ts HERB_ART_X와 같게 둔다
const FIBER_IM = img('Minifantasy_CraftingAndProfessions_v1.0/Minifantasy_CraftingAndProfessions_Assets/Gathering_Professions/Harvesting/Minifantasy_CraftingAndProfessionsFibresPlants.png');
const FIBER_X = { linen: 8, cotton: 24, hemp: 40, ramie: 56, agave: 72 }; // 시트 맨 윗줄 다 자란 섬유 식물(8×8)의 x. 게임 render/loggingTrees.ts FIBER_ART_X와 같게 둔다
const FLOWER_IM = img('Minifantasy_Plants_&_Foliage_v1.0/Minifantasy_Plants_&_Foliage_Assets/Plains_And_Forests/Green_Forest.png');
// 꽃 덤불(8×8, y=32)의 x: 파랑 수레국화, 분홍 패랭이꽃, 빨강 들장미, 노랑 금잔화. 게임 render/loggingTrees.ts FLOWER_ART_X와 같게 둔다
const FLOWER_X = { cornflower: 120, pink: 224, briar: 328, marigold: 432 };
const ORE_IM = img('Minifantasy_CraftingAndProfessions_v1.0/Minifantasy_CraftingAndProfessions_Assets/Gathering_Professions/Mining/Minifantasy_CraftingAndProfessionsMining.png');
const ORE_X = { coal: 24, tin: 40, iron: 56, copper: 72 }; // 시트 맨 윗줄 광맥 바위(8×8)의 x. 게임 render/loggingTrees.ts ORE_ART_X와 같게 둔다
// 돌 광맥은 Mining 시트에 남는 바위가 없어(맨 회색 바위는 주석이 쓴다) 사막 소품의 둥근 바위(15×13)로 그린다. 집 아래 큰 바위와 같은 그림이다. 게임 render/ground.ts boulderImg와 같게 둔다
const STONE_IM = img('Minifantasy_DesolateDesert_v2.0/Minifantasy_DesolateDesert_Assets/Props/Minifantasy_DesolateDesertProps.png');
{
  const inVikingZone = (x, y) => inOut(x, y) && !inCastleOrTown(x, y) && y < swTopY(x) && x < faeLeftX(y);
  const ZONES = [
    { name: '바이킹 영지', inZone: inVikingZone, kinds: [['pine', 0.7], ['oak', 0.3]], n: 14, seed: 701 },
    { name: '요정의 심연', inZone: inFaeZone, kinds: [['willow', 0.6], ['hickory', 0.4]], n: 12, seed: 702 },
    { name: '가을빛 구릉', inZone: inSWZone, kinds: [['birch', 0.6], ['hickory', 0.4]], n: 14, seed: 703 },
    { name: '고대 단풍 숲', inZone: inSEZone, kinds: [['oak', 0.7], ['hickory', 0.3]], n: 12, seed: 704 },
    // 성 안 풀밭(스타듀밸리 마을처럼 가까이서 조금씩 줍는 곳). 성 밖보다 적고 흔한 것만 둔다. 축사 터 둘은 비워 둔다.
    // 자리는 고정 목록(TOWN_PIN)을 쓴다(아래 설명)
    { name: '성벽 마을', inZone: (x, y) => inTown(x, y) && ![BARN_LOT, BARN_LOT_R].some((l) => x >= l.x - 1 && x < l.x + l.w + 1 && y >= l.y - 1 && y < l.y + l.h + 1), kinds: [['oak', 0.5], ['birch', 0.5]], n: 6, seed: 705, alternate: true, pinned: true },
  ];
  // 성 안 채집 자리 고정 목록: 2026-12-17 지도(small-farm-hut 5b7f8e4)에서 해시 순서로 골랐던 자리 그대로다.
  // 해시 순서로 첫 빈자리를 고르는 방식이라, 낚시꾼의 집을 옮기자(2026-12-18) 비거나 찬 칸 때문에 성 안 나무·꽃이 줄줄이 밀렸다.
  // 저장된 채집 기록(G.depleted, 칸 번호 열쇠)이 어긋나지 않게 자리를 고정하고, 새 건물·길에 걸린 것만 같은 규칙으로 16칸 안에서 다시 고른다
  const TOWN_PIN = {
    trees: [[191, 161, 'oak'], [181, 163, 'birch'], [117, 111, 'oak'], [197, 160, 'birch'], [144, 150, 'oak'], [113, 145, 'birch']],
    hand: {
      henbane: [[109, 144], [110, 145], [108, 145], [142, 110], [143, 111], [141, 111]],
      mushroom: [[180, 80], [181, 81], [179, 81], [190, 107], [192, 107]],
      cornflower: [[152, 108], [146, 157]],
      pink: [[110, 156], [112, 156], [185, 152], [186, 153], [187, 152]],
      marigold: [[117, 116], [118, 117], [118, 114], [155, 142], [156, 143], [154, 143]],
      briar: [[196, 120], [197, 121], [195, 161], [196, 162]],
    },
  };
  const PIN_NEAR = 16;
  // 다시 고를 때는 새 낚시꾼의 집 둘레 한 칸(그림 지붕 위에 꽃이 앉지 않게)을 빼고, 나무는 밭 넓힐 자리(HOME_YARD 안 x 173~186)와
  // 집 앞 나무(HOME_TREES, 아래 HOME_GATHER) 6칸 안도 뺀다(잎이 겹친다)
  const FISH_AT = buildings.find((b) => b.name === '낚시꾼의 집');
  const nearFishHouse = (x, y) => x >= FISH_AT.ox + (FISH_AT.lead ?? 0) - 1 && x <= FISH_AT.ox + (FISH_AT.lead ?? 0) + FISH_AT.w && y >= FISH_AT.oy - 1 && y <= FISH_AT.oy + FISH_AT.h;
  const HOME_TREES = [[166, 167], [184, 167], [199, 166]];
  const treeReloc = (x, y) => !(x >= 172 && x <= 187 && y >= HOME_YARD.y - 1 && y < HOME_YARD.y + HOME_YARD.h)
    && !HOME_TREES.some(([hx, hy]) => Math.max(Math.abs(hx - x), Math.abs(hy - y)) < 6);
  const pathy = (i) => !!(L[LAYER.dirt][i] || L[LAYER.court][i] || L[LAYER.water][i] || roadCells.has(i) || streetCells.has(i)
    || faePathCells.has(i) || swPathCells.has(i) || sePathCells.has(i) || vkPathCells.has(i) || fieldCells.has(i));
  const solid = (i) => !!(L[LAYER.struct][i] || L[LAYER.prop][i] || L[LAYER.block][i]);
  const doors = objects.filter((o) => o.type === 'door' || o.type === 'warpExit').map((o) => [Math.floor(o.x / T), Math.floor(o.y / T)]);
  // 돌바닥(채도가 낮은 땅)이나 이미 그림(건물·소품·장식)이 그려진 칸에는 세우지 않는다
  const busyCell = (cx, cy) => {
    let grey = 0, drawn = 0;
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const k = ((cy * T + py) * W * T + cx * T + px) * 4, g = C.ground.data;
      if (Math.max(g[k], g[k + 1], g[k + 2]) - Math.min(g[k], g[k + 1], g[k + 2]) < 25) grey++;
      if (C.solid.data[k + 3] || C.prop.data[k + 3] || C.decor.data[k + 3]) drawn++;
    }
    return grey > T * T / 2 || drawn > 6;
  };
  const fits = (x, y, kind, inZone) => {
    if (inMine(x, y, 2)) return false; // 동쪽 광산 구덩이에는 광맥만 둔다
    // 밑동 둘레 2칸에 길·물·밭이 없고, 둘레 1칸은 비어 있어야 한다(좁은 길을 막지 않게)
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy, n = I(nx, ny);
      if (!inOut(nx, ny) || !inZone(nx, ny) || pathy(n)) return false;
      if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (solid(n) || !L[LAYER.grass][n] || busyCell(nx, ny))) return false;
    }
    if (doors.some(([dx, dy]) => Math.max(Math.abs(dx - x), Math.abs(dy - y)) <= 4)) return false;
    // 잎 덩어리가 덮는 칸에 건물·소품·다른 나무 그림이 없어야 한다
    const [, , w, h, ax] = LOG_TREE_ART[kind];
    const left = x * T + 4 - ax, top = (y + 1) * T - h;
    for (let cy = Math.floor(top / T); cy <= y; cy++) for (let cx = Math.floor(left / T); cx <= Math.floor((left + w - 1) / T); cx++) {
      const n = I(cx, cy);
      if (!inOut(cx, cy) || L[LAYER.struct][n] || L[LAYER.prop][n] || L[LAYER.water][n] || busyCell(cx, cy)) return false;
    }
    return !logTrees.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) < 6);
  };
  for (const z of ZONES) {
    const cand = [];
    for (let y = 2; y < OUTDOOR_H - 2; y++) for (let x = 2; x < W - 2; x++) if (z.inZone(x, y)) cand.push([x, y, h01(x, y, z.seed)]);
    cand.sort((a, b) => a[2] - b[2]);
    let placed = 0;
    if (z.pinned) {
      const plant = (x, y, kind) => { logTrees.push({ x, y, kind }); L[LAYER.block][I(x, y)] = T_CLEAR; obj(kind, 'loggingTree', x, y); placed++; };
      const lost = [];
      for (const [x, y, kind] of TOWN_PIN.trees) if (fits(x, y, kind, z.inZone)) plant(x, y, kind); else lost.push([x, y, kind]);
      for (const [ox, oy, kind] of lost) {
        // 가까이에 자리가 없으면(성 안은 나무끼리 6칸을 띄워야 해서 빽빽하다) 처음 규칙대로 성 안 어디서든 고른다
        const ok = ([x, y]) => !nearFishHouse(x, y) && treeReloc(x, y) && fits(x, y, kind, z.inZone);
        const c = cand.find((p) => Math.max(Math.abs(p[0] - ox), Math.abs(p[1] - oy)) <= PIN_NEAR && ok(p)) ?? cand.find(ok);
        if (!c) throw new Error(`성 안 나무 ${kind} (${ox},${oy})를 옮길 자리가 없다`);
        plant(c[0], c[1], kind);
        console.log(`성 안 나무 ${kind} (${ox},${oy}) → (${c[0]},${c[1]})`);
      }
      console.log(`벌목 나무 ${z.name}: ${placed}그루 (고정 목록)`);
      continue;
    }
    for (const [x, y, r] of cand) {
      if (placed >= z.n) break;
      let acc = 0, kind = z.kinds[0][0];
      for (const [k, p] of z.kinds) { acc += p; if (r * 997 % 1 < acc) { kind = k; break; } }
      // 그루 수가 적은 곳(성 안)은 확률로 고르면 한 종만 나오기 쉬워서 번갈아 심는다
      if (z.alternate) kind = z.kinds[placed % z.kinds.length][0];
      if (!fits(x, y, kind, z.inZone)) continue;
      logTrees.push({ x, y, kind });
      L[LAYER.block][I(x, y)] = T_CLEAR; // 밑동 칸 (게임: map.ts trunkAt → TREE)
      obj(kind, 'loggingTree', x, y);
      placed++;
    }
    console.log(`벌목 나무 ${z.name}: ${placed}그루`);
  }
  // 광맥 (Crafting And Professions Mining 바위, 한 칸). 지역마다 그 지역에서만 나는 광석 하나:
  // 바이킹 영지 철, 요정의 심연 주석, 가을빛 구릉 구리, 고대 단풍 숲 석탄. 금·은·보석은 사람 몸에서 나는 재질이라 캐지 않는다. 예외로 동쪽 광산(MINE) 안에 철·구리를 3개씩 따로 놓는다(아래).
  // '광맥'(type oreNode, 이름 = 광석) 점으로 남기고 그 칸을 막는다. 그림은 게임이 그린다(render/render.ts)
  const ORE_ZONES = [['iron', ZONES[0]], ['tin', ZONES[1]], ['copper', ZONES[2]], ['coal', ZONES[3]]];
  const ores = [];
  const oreFits = (x, y, inZone) => {
    if (inMine(x, y, 2)) return false; // 지대 광맥은 광산 밖에만 (광산은 아래에서 따로 채운다)
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy, n = I(nx, ny);
      if (!inOut(nx, ny) || !inZone(nx, ny) || pathy(n) || solid(n) || !L[LAYER.grass][n] || busyCell(nx, ny)) return false;
    }
    if (doors.some(([dx, dy]) => Math.max(Math.abs(dx - x), Math.abs(dy - y)) <= 4)) return false;
    if (logTrees.some((t) => Math.abs(t.x - x) <= 3 && y - t.y >= -6 && y - t.y <= 1)) return false; // 나무 잎 밑에 숨지 않게
    return !ores.some((o) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < 5);
  };
  for (const [ore, z] of ORE_ZONES) {
    const cand = [];
    for (let y = 2; y < OUTDOOR_H - 2; y++) for (let x = 2; x < W - 2; x++) if (z.inZone(x, y)) cand.push([x, y, h01(x, y, z.seed + 50)]);
    cand.sort((p, q) => p[2] - q[2]);
    let placed = 0;
    for (const [x, y] of cand) {
      if (placed >= 12) break;
      if (!oreFits(x, y, z.inZone)) continue;
      ores.push({ x, y, ore });
      L[LAYER.block][I(x, y)] = T_CLEAR;
      obj(ore, 'oreNode', x, y);
      placed++;
    }
    console.log(`광맥 ${z.name} ${ore}: ${placed}곳`);
  }
  // 동쪽 광산: 둘레 바위 안쪽(가장자리 2칸 띄움)에서 철·구리를 번갈아 놓는다. 들머리 줄과 그 위 한 칸은 비워 길을 막지 않는다
  {
    const cand = [];
    for (let y = MINE.y + 2; y < MINE.y + MINE.h - 2; y++) for (let x = MINE.x + 2; x < MINE.x + MINE.w - 2; x++) {
      if (x >= MINE.gateX - 1 && x <= MINE.gateX + 3 && y >= MINE.y + MINE.h - 4) continue;
      cand.push([x, y, h01(x, y, 951)]);
    }
    cand.sort((p, q) => p[2] - q[2]);
    // 철·구리·철·구리… 순서로 번갈아 (한쪽 광석이 한구석에 몰리지 않게)
    const want = [];
    for (let k = 0; want.length < MINE.ores.reduce((s, [, n]) => s + n, 0); k++) for (const [ore, n] of MINE.ores) if (k < n) want.push(ore);
    const mineOres = [];
    for (const [x, y] of cand) {
      if (mineOres.length >= want.length) break;
      const n = I(x, y);
      if (solid(n) || ores.some((o) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < 3)) continue;
      const o = { x, y, ore: want[mineOres.length] };
      ores.push(o); mineOres.push(o);
      L[LAYER.block][n] = T_CLEAR;
      obj(o.ore, 'oreNode', x, y);
    }
    if (mineOres.length < want.length) throw new Error(`${MINE.name} 광맥 자리가 모자라다: ${mineOres.length}/${want.length}`);
    console.log(`광맥 ${MINE.name}: ${mineOres.map((o) => o.ore).join('·')}`);
  }
  oreNodes.push(...ores);
  // 맨손으로 뜯는 것. 작은 풀이라 칸을 막지 않는다. 군락을 잡고 둘레에 2~3포기씩 뭉쳐 심는다.
  //   약초 (Crafting And Professions Potion Herbs, type herbNode): 바이킹 사리풀, 요정 심연 버섯·벨라돈나, 남서 양귀비, 남동 만드라고라. 군락 6곳(벨라돈나 4곳)
  //   꽃 (Plants & Foliage Green_Forest 꽃 덤불, type flowerNode): 바이킹 수레국화, 요정 심연 패랭이꽃, 남서 금잔화, 남동 들장미. 군락 5곳
  //   섬유 식물 (Crafting And Professions Fibres Plants, type fiberNode): 바이킹 아마·대마, 요정 심연 모시풀, 남서 목화, 남동 용설란. 군락 5곳(바이킹 둘은 3곳씩)
  const HAND_GROUPS = [
    { type: 'herbNode', label: '약초', clusters: 6, salt: 90, zones: [['henbane', ZONES[0]], ['mushroom', ZONES[1]], ['poppy', ZONES[2]], ['mandrake', ZONES[3]], ['belladonna', ZONES[1], { salt: 23, clusters: 4 }],
      ['henbane', ZONES[4], { clusters: 2 }], ['mushroom', ZONES[4], { salt: 5, clusters: 2 }]] },
    { type: 'flowerNode', label: '꽃', clusters: 5, salt: 130, zones: [['cornflower', ZONES[0]], ['pink', ZONES[1]], ['marigold', ZONES[2]], ['briar', ZONES[3]],
      // 성 안에는 네 색이 모두 조금씩 핀다 (사람들이 심어 둔 꽃). 좋아하는 꽃을 멀리 가지 않고 구할 수 있다
      ['cornflower', ZONES[4], { clusters: 2 }], ['pink', ZONES[4], { salt: 3, clusters: 2 }], ['marigold', ZONES[4], { salt: 7, clusters: 2 }], ['briar', ZONES[4], { salt: 9, clusters: 2 }]] },
    { type: 'fiberNode', label: '섬유', clusters: 5, salt: 170, zones: [['linen', ZONES[0], { clusters: 3 }], ['hemp', ZONES[0], { salt: 11, clusters: 3 }], ['ramie', ZONES[1]], ['cotton', ZONES[2]], ['agave', ZONES[3]]] },
  ];
  const herbFits = (x, y, inZone) => {
    if (inMine(x, y, 1)) return false;
    const n = I(x, y);
    if (!inOut(x, y) || !inZone(x, y) || pathy(n) || solid(n) || !L[LAYER.grass][n] || busyCell(x, y)) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (pathy(I(x + dx, y + dy))) return false;
    if (doors.some(([dx, dy]) => Math.max(Math.abs(dx - x), Math.abs(dy - y)) <= 3)) return false;
    if (logTrees.some((t) => Math.abs(t.x - x) <= 2 && y - t.y >= -5 && y - t.y <= 0)) return false;
    if (ores.some((o) => Math.abs(o.x - x) <= 1 && Math.abs(o.y - y) <= 1)) return false;
    return !herbNodes.some((h) => Math.abs(h.x - x) <= (h.type === kindType ? 0 : 1) && Math.abs(h.y - y) <= (h.type === kindType ? 0 : 1));
  };
  let kindType = '';
  // 항목 셋째 칸 { salt, clusters }: 같은 지역 둘째 약초는 다른 자리에서 고르고 군락 수를 따로 둔다
  for (const g of HAND_GROUPS) for (const [herb, z, opt = {}] of g.zones) {
    kindType = g.type; // 같은 종류끼리는 붙어도 되고, 약초와 꽃은 한 칸 띄운다
    const cand = [];
    for (let y = 2; y < OUTDOOR_H - 2; y++) for (let x = 2; x < W - 2; x++) if (z.inZone(x, y)) cand.push([x, y, h01(x, y, z.seed + g.salt + (opt.salt ?? 0))]);
    cand.sort((p, q) => p[2] - q[2]);
    const centers = [];
    let placed = 0;
    if (z.pinned) {
      const put = (x, y) => { herbNodes.push({ x, y, herb, type: g.type }); obj(herb, g.type, x, y); placed++; };
      const lost = [];
      for (const [x, y] of TOWN_PIN.hand[herb] ?? []) if (herbFits(x, y, z.inZone)) put(x, y); else lost.push([x, y]);
      if (lost.length) {
        // 걸린 포기들은 한 군락으로 보고, 그 둘레 16칸 안에서 같은 규칙(해시 순서·군락 모양)으로 새 군락을 잡는다
        const [ox, oy] = lost[0];
        const OFFS = [[0, 0], [1, 1], [-1, 1], [2, 0], [-2, -1], [1, -2], [-1, 2]];
        const c = cand.find(([x, y]) => Math.max(Math.abs(x - ox), Math.abs(y - oy)) <= PIN_NEAR && !nearFishHouse(x, y) && herbFits(x, y, z.inZone)
          && OFFS.filter(([dx, dy]) => !nearFishHouse(x + dx, y + dy) && herbFits(x + dx, y + dy, z.inZone)).length >= lost.length);
        if (!c) throw new Error(`성 안 ${herb} (${ox},${oy}) 둘레 ${PIN_NEAR}칸에 옮길 자리가 없다`);
        let k = 0;
        for (const [dx, dy] of OFFS) {
          if (k >= lost.length) break;
          if (nearFishHouse(c[0] + dx, c[1] + dy) || !herbFits(c[0] + dx, c[1] + dy, z.inZone)) continue;
          put(c[0] + dx, c[1] + dy);
          k++;
        }
        console.log(`성 안 ${herb} ${lost.map(([x, y]) => `(${x},${y})`).join('')} → 군락 (${c[0]},${c[1]})`);
      }
      console.log(`${g.label} ${z.name} ${herb}: ${placed}포기 (고정 목록)`);
      continue;
    }
    for (const [x, y] of cand) {
      if (centers.length >= (opt.clusters ?? g.clusters)) break;
      if (!herbFits(x, y, z.inZone) || centers.some(([cx, cy]) => Math.max(Math.abs(cx - x), Math.abs(cy - y)) < 10)) continue;
      centers.push([x, y]);
      // 군락: 가운데와 둘레 두 칸 안 빈 풀밭에 2~3포기
      const want = 2 + (h01(x, y, 97) < 0.5 ? 1 : 0);
      let k = 0;
      for (const [dx, dy] of [[0, 0], [1, 1], [-1, 1], [2, 0], [-2, -1], [1, -2], [-1, 2]]) {
        if (k >= want) break;
        if (!herbFits(x + dx, y + dy, z.inZone)) continue;
        herbNodes.push({ x: x + dx, y: y + dy, herb, type: g.type });
        obj(herb, g.type, x + dx, y + dy);
        k++;
      }
      placed += k;
    }
    console.log(`${g.label} ${z.name} ${herb}: 군락 ${centers.length}곳, ${placed}포기`);
  }
  // 주인공 집 아래 채집거리 (스타듀밸리처럼 집 둘레에 나무·큰 바위·풀을 흩어 둔다). 밭 아래·오른쪽 풀밭에 손으로 고른 자리이고,
  // 위에서 뽑은 성 안 나무·약초 자리를 흔들지 않게 맨 뒤에 둔다. 길·밭·우물·건물·다른 채집 대상에 걸리면 멈춘다.
  //   집 앞 나무(type loggingTree, 이름 homeTree, 참나무 그림): 도끼로 베면 '나무'(잡목). 밑동 한 칸을 막는다
  //   큰 바위(type boulder, 점은 왼쪽 칸): 2칸을 막는다. 곡괭이로만 깬다(rules/gathering.ts)
  //   풀(type grassNode): 맨손이나 낫으로 뜯는다. 칸을 막지 않는다
  // 낚시꾼의 집을 우물 오른쪽으로 옮기며 그 자리에 있던 풀 두 포기((196,152), (193,153))를 근처 풀밭으로 옮겼다(2026-12-18)
  const GRASS_MOVED = [[200, 154], [189, 152]];
  const HOME_GATHER = [
    ...HOME_TREES.map(([x, y]) => ['homeTree', 'loggingTree', x, y]),
    ['boulder', 'boulder', 181, 165], ['boulder', 'boulder', 194, 162],
    ['grass', 'grassNode', 176, 164], ['grass', 'grassNode', 179, 167], ['grass', 'grassNode', 187, 167], ['grass', 'grassNode', 188, 165],
    ['grass', 'grassNode', 196, 167], ['grass', 'grassNode', GRASS_MOVED[0][0], GRASS_MOVED[0][1]], ['grass', 'grassNode', GRASS_MOVED[1][0], GRASS_MOVED[1][1]],
  ];
  const homeBusy = (x, y) => {
    const n = I(x, y);
    if (!inTownFloor(x, y)) return '성 밖';
    if (pathy(n)) return '길·밭';
    if (solid(n)) return '건물·소품';
    if (!L[LAYER.grass][n] || busyCell(x, y)) return '풀밭이 아님';
    if (Math.max(Math.abs(x - WELL_AT[0]), Math.abs(y - WELL_AT[1])) <= 2) return '우물 곁';
    if (logTrees.some((t) => t.x === x && t.y === y) || ores.some((o) => o.x === x && o.y === y) || herbNodes.some((h) => h.x === x && h.y === y)) return '다른 채집 대상';
    return '';
  };
  for (const [name, type, x, y] of HOME_GATHER) {
    const cells = type === 'boulder' ? [[x, y], [x + 1, y]] : [[x, y]];
    const bad = cells.find(([cx, cy]) => homeBusy(cx, cy));
    if (bad) throw new Error(`집 아래 채집거리 ${name} (${x},${y}) 자리가 막혀 있다: (${bad[0]},${bad[1]}) ${homeBusy(...bad)}`);
    if (type === 'loggingTree') {
      // 참나무 잎이 덮는 칸에 건물·소품이 없어야 한다
      for (let cy = y - 3; cy <= y; cy++) for (let cx = x - 1; cx <= x + 1; cx++) {
        const n = I(cx, cy);
        if (L[LAYER.struct][n] || L[LAYER.prop][n]) throw new Error(`집 앞 나무 (${x},${y}) 잎이 (${cx},${cy}) 그림을 가린다`);
      }
      logTrees.push({ x, y, kind: 'oak' });
    }
    if (type !== 'grassNode') for (const [cx, cy] of cells) L[LAYER.block][I(cx, cy)] = T_CLEAR;
    else herbNodes.push({ x, y, herb: name, type });
    obj(name, type, x, y);
  }
  console.log(`집 아래 채집거리: ${HOME_GATHER.length}개`);
  // 돌 광맥 (type oreNode, 이름 stone): 성 밖 네 지대에 여섯 곳씩. 먼저 놓은 광맥·약초·꽃·섬유 자리가 하나도 밀리지 않게 맨 뒤에 놓는다.
  // 저장된 채집 기록(G.depleted)이 칸 번호를 열쇠로 쓰기 때문이다. 간격은 다른 광맥과 같고(oreFits), 동쪽 광산 안은 비운다
  const STONES_PER_ZONE = 6;
  for (const [, z] of ORE_ZONES) {
    const cand = [];
    for (let y = 2; y < OUTDOOR_H - 2; y++) for (let x = 2; x < W - 2; x++) if (z.inZone(x, y)) cand.push([x, y, h01(x, y, z.seed + 310)]);
    cand.sort((p, q) => p[2] - q[2]);
    let placed = 0;
    for (const [x, y] of cand) {
      if (placed >= STONES_PER_ZONE) break;
      if (!oreFits(x, y, z.inZone) || herbNodes.some((h) => Math.abs(h.x - x) <= 1 && Math.abs(h.y - y) <= 1)) continue;
      const o = { x, y, ore: 'stone' };
      ores.push(o); oreNodes.push(o);
      L[LAYER.block][I(x, y)] = T_CLEAR;
      obj('stone', 'oreNode', x, y);
      placed++;
    }
    if (placed < STONES_PER_ZONE) throw new Error(`돌 광맥 ${z.name} 자리가 모자라다: ${placed}/${STONES_PER_ZONE}`);
    console.log(`돌 광맥 ${z.name}: ${placed}곳`);
  }
}
// 벨 수 있는 큰 나무 그림: 한 벌씩 가로로 늘어놓은 시트를 계절마다 한 장(가을이 원본, -spring/-summer/-winter).
// 색은 그 나무가 있던 계절 아틀라스와 같은 대응표(남서 SEASON_DEFS[1], 남동 SEASON_DEFS[2])로 바꾼다.
// 지도에는 'bigTree'(이름 '종류:시트x:시트y:번호', 그림 자리·크기)와 'bigTreeBase'(이름 '번호', 밑동 칸을 감싼 네모)를 남긴다
const BIG_SHEETS = [];
{
  let sx = 0;
  const at = BIG_TREE_ART.map((a) => { const r = sx; sx += a.im.width + 1; return r; });
  const sw = Math.max(1, sx), sh = Math.max(1, ...BIG_TREE_ART.map((a) => a.im.height));
  for (const [si, suffix] of [[2, ''], [0, '-spring'], [1, '-summer'], [3, '-winter']]) {
    const out = new PNG({ width: sw, height: sh });
    BIG_TREE_ART.forEach((a, k) => {
      for (let y = 0; y < a.im.height; y++) for (let x = 0; x < a.im.width; x++) {
        const s0 = (y * a.im.width + x) * 4, d = (y * sw + at[k] + x) * 4;
        if (!a.im.data[s0 + 3]) continue;
        const [r, g, b] = si === 2 ? [a.im.data[s0], a.im.data[s0 + 1], a.im.data[s0 + 2]] : SEASON_DEFS[a.group].lut(a.im.data[s0], a.im.data[s0 + 1], a.im.data[s0 + 2], si);
        out.data[d] = r; out.data[d + 1] = g; out.data[d + 2] = b; out.data[d + 3] = a.im.data[s0 + 3];
      }
    });
    BIG_SHEETS[si] = out;
    writeFileSync(join(ART, GEN_DIR, `big_trees${suffix}.png`), PNG.sync.write(out));
  }
  writeFileSync(join(ART, GEN_DIR, 'windmill.png'), PNG.sync.write(MILL.sheet)); // 방앗간 날개 여덟 장
  bigTrees.forEach((t, n) => {
    const a = BIG_TREE_ART[t.art];
    objects.push({ name: `${a.kind}:${at[t.art]}:0:${n}`, type: 'bigTree', x: t.px, y: t.py, w: a.im.width, h: a.im.height });
    if (!t.base.length) return;
    const xs = t.base.map((i) => i % W), ys = t.base.map((i) => (i / W) | 0);
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    objects.push({ name: String(n), type: 'bigTreeBase', x: x0 * T, y: y0 * T, w: (Math.max(...xs) - x0 + 1) * T, h: (Math.max(...ys) - y0 + 1) * T });
  });
  const cnt = (k) => bigTrees.filter((t) => BIG_TREE_ART[t.art].kind === k).length;
  console.log(`벨 수 있는 큰 나무: 단풍나무 ${cnt('maple')}, 고목 ${cnt('ancient')}, 마른 고목 ${cnt('deadwood')} (그림 ${BIG_TREE_ART.length}벌, 시트 ${sw}×${sh})`);
}
for (const b of buildings) {
  const i = I(b.dx, b.dy + 1);
  for (const n of [LAYER.struct, LAYER.prop, LAYER.block]) L[n][i] = 0;
}

// 확인용(EXIT_DEBUG=<폴더>): 바깥 문 칸과 실내 출구 칸 둘레를 완성된 그림으로 8배 확대해 남긴다(흰 줄 = 타일 금, 빨간 테 = 문·출구 칸)
if (process.env.EXIT_DEBUG) {
  const walkDbg = new Set();
  for (const o of objects) if (o.type === 'walk') for (let y = 0; y < o.h / T; y++) for (let x = 0; x < o.w / T; x++) walkDbg.add(I(o.x / T + x, o.y / T + y));
  const blockedDbg = (x, y) => { const i = I(x, y); return !!(L[LAYER.struct][i] || L[LAYER.prop][i] || L[LAYER.block][i]) && !walkDbg.has(i); };
  const shot = (file, cx, cy, cw = 9, ch = 7, x0 = cx - 4, y0 = cy - 4, Z = 8, tint = false) => {
    const o = new PNG({ width: cw * T * Z, height: ch * T * Z });
    for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) {
      const X = x0 * T + Math.floor(x / Z), Y = y0 * T + Math.floor(y / Z), d = (y * o.width + x) * 4;
      let rgb = [40, 40, 40];
      if (X >= 0 && Y >= 0 && X < PW && Y < PH) for (const l of ['ground', 'solid', 'prop', 'decor']) {
        const si = (Y * PW + X) * 4, a = C[l].data[si + 3] / 255;
        rgb = rgb.map((v, c) => v * (1 - a) + C[l].data[si + c] * a);
      }
      const tx = Math.floor(x / (T * Z)), ty = Math.floor(y / (T * Z)), mx = x % (T * Z), my = y % (T * Z);
      const box = tx === cx - x0 && ty === cy - y0 && (mx < 3 || mx > T * Z - 4 || my < 3 || my > T * Z - 4);
      const grid = mx === 0 || my === 0;
      if (tint && blockedDbg(x0 + tx, y0 + ty) && (mx + my) % 6 < 2) rgb = [0, 160, 255];
      for (let c = 0; c < 3; c++) o.data[d + c] = box ? (c === 0 ? 255 : 0) : grid ? 255 : Math.round(rgb[c]);
      o.data[d + 3] = 255;
    }
    writeFileSync(join(process.env.EXIT_DEBUG, file), PNG.sync.write(o));
  };
  // 막힌 칸을 붉게 칠한 확인 그림: 남문, 성 안 건물 몇 채
  shot('block_남문.png', -1, -1, 22, 20, GATE_S_X - 3, TOWN.bottom - 8, 4, true);
  shot('block_바이킹 남쪽 통로.png', -1, -1, 20, 20, VK_X + 32, VK_Y + 54, 4, true);
  for (const o of objects) if (o.type === 'door') { const cx = Math.floor(o.x / T), cy = Math.floor(o.y / T); shot(`block_${o.name}.png`, cx, cy, 25, 19, cx - 12, cy - 15, 3, true); }
  for (const o of objects) {
    const cx = Math.floor(o.x / T), cy = Math.floor(o.y / T);
    if (o.type === 'warpExit') shot(`in_${o.name.replace(/ 출구$/, '')}.png`, cx, cy);
    if (o.type === 'warp') shot(`room_${o.name}.png`, -1, -1, Math.round(o.w / T) + 2, Math.round(o.h / T) + 2, Math.floor(o.x / T) - 1, Math.floor(o.y / T) - 1, 4);
    else if (o.type === 'door') shot(`out_${o.name}.png`, cx, cy);
    if (o.type === 'door') shot(`wide_${o.name}.png`, cx, cy, 25, 19, cx - 12, cy - 13, 3);
  }
}

// 확인용(LEAK_CHECK=1): 성문·쪽문 통로를 막고 성 한가운데서 걸어 퍼졌을 때 성 밖(남문 아래)에 닿는지 본다
if (process.env.LEAK_CHECK) {
  const walk = new Set();
  for (const o of objects) if (o.type === 'walk') for (let y = o.y / T; y < (o.y + o.h) / T; y++) for (let x = o.x / T; x < (o.x + o.w) / T; x++) walk.add(I(x, y));
  const shut = (x, y) => (x >= passS - 1 && x < passS + 4 && y >= TOWN.bottom - 6) || (y >= SIDE_Y && y < SIDE_Y + 3 && (x < TOWN.x0 + 6 || x >= TOWN.x1 - 6));
  const open = (x, y) => { const i = I(x, y); return inOut(x, y) && !shut(x, y) && !L[LAYER.water][i] && (!(L[LAYER.struct][i] || L[LAYER.prop][i] || L[LAYER.block][i]) || walk.has(i)); };
  const seen = new Uint8Array(W * H), q = [I(CX, 120)];
  seen[q[0]] = 1;
  let out = null;
  for (let k = 0; k < q.length && !out; k++) {
    const x = q[k] % W, y = (q[k] / W) | 0;
    if (y > TOWN.bottom + 9) out = [x, y]; // 성벽 두께(남문 그림 아래 끝 +8) 너머
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (open(nx, ny) && !seen[I(nx, ny)]) { seen[I(nx, ny)] = 1; q.push(I(nx, ny)); }
    }
  }
  console.log(out ? `성 밖으로 새는 길 있음: ${out}` : `성 밖으로 새는 길 없음 (성 안 ${q.length}칸)`);
  if (process.env.LEAK_CHECK === 'map') for (let y = TOWN.bottom - 8; y < TOWN.bottom + 6; y++) {
    let row = '';
    for (let x = GATE_S_X - 4; x < GATE_S_X + 20; x++) { const i = I(x, y); row += seen[i] ? '.' : walk.has(i) ? 'w' : open(x, y) ? 'o' : '#'; }
    console.log(String(y).padStart(3), row);
  }
}

// ───────────────────────── 7. TMX 내보내기 & 미리보기 ─────────────────────────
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
console.log(`지도 ${W}×${H} (외곽 ${W}×${OUTDOOR_H}), 건물 ${buildings.length}채, 새터 부지 ${lots.length}, 워프 실내 ${buildings.length}개`);

// 미리보기: --preview는 원본 그림 그대로 preview.png 한 장(성 안 봄 풀 + 남서·남동 가을 원본이 섞여 계절 비교용이 아니다).
// --preview-seasons는 게임과 같은 방식으로 계절마다 한 장씩 preview-spring/summer/autumn/winter.png를 그린다:
//   '계절 ' 아틀라스는 짝 파일(-spring 등)로 갈아 끼우고(render/stage.ts SWAP_PREFIX),
//   게임이 그때그때 다시 칠하는 타일셋(stage.ts SEASONAL_SETS)은 render/seasons.ts의 색 대응표를 그대로 읽어 칠한다.
// --preview-all은 워프 실내(y >= 248)까지 그린다
const PREVIEW_SEASONS = [['spring', '-spring'], ['summer', '-summer'], ['autumn', ''], ['winter', '-winter']];
// stage.ts SEASONAL_SETS·SEASONAL_FULL_ENV와 같게 둔다 (호수 시트는 게임이 따로 붙여 지도 타일셋에 없다)
const RUNTIME_SEASONAL = new Set(['Minifantasy_ForgottenPlainsTiles', 'Minifantasy_ForgottenPlainsProps', '숲과 꽃밭', 'Minifantasy_FarmTileset']);
const RUNTIME_FULL_ENV = new Set(['Minifantasy_ForgottenPlainsTiles']);
function runtimeSeasonMaps() {
  const src = readFileSync(join(here, '..', 'src', 'game', 'render', 'seasons.ts'), 'utf8');
  const entries = (name) => {
    const at = src.indexOf(`const ${name}`), from = src.indexOf('= [', at) + 2, to = src.indexOf('\n];', from) + 2;
    return Function(`return ${src.slice(from, to).replace(/\/\/[^\n]*/g, '')}`)();
  };
  const fol = entries('FOL_LUT_ENTRIES'), env = entries('ENV_LUT_ENTRIES');
  const build = (list) => [0, 1, 2, 3].map((si) => new Map(list.map(([c, q]) => [(c[0] << 16) | (c[1] << 8) | c[2], q[si]])));
  return { fol: build(fol), env: build([...fol, ...env]) };
}
function renderPreview(PREV_H, season, file) {
  const maps = season ? runtimeSeasonMaps() : null;
  const si = season ? PREVIEW_SEASONS.findIndex(([n]) => n === season) : -1;
  const sets = tsXml.map((x) => {
    const name = x.match(/name="([^"]+)"/)[1];
    let rel = x.match(/source="([^"]+)"/)[1].replace(/^\.\.\/Minifantasy-as\//, '').replaceAll('&amp;', '&');
    if (season && name.startsWith('계절 ')) rel = rel.replace(/\.png$/, `${PREVIEW_SEASONS[si][1]}.png`);
    let im = img(rel);
    if (season && RUNTIME_SEASONAL.has(name)) {
      const lut = (RUNTIME_FULL_ENV.has(name) ? maps.env : maps.fol)[si];
      const o = new PNG({ width: im.width, height: im.height });
      im.data.copy(o.data);
      for (let k = 0; k < o.data.length; k += 4) {
        if (!o.data[k + 3]) continue;
        const hit = lut.get((o.data[k] << 16) | (o.data[k + 1] << 8) | o.data[k + 2]);
        if (hit) [o.data[k], o.data[k + 1], o.data[k + 2]] = hit;
      }
      im = o;
    }
    return { first: Number(x.match(/firstgid="(\d+)"/)[1]), cols: Number(x.match(/columns="(\d+)"/)[1]), im };
  }).sort((a, b) => a.first - b.first);
  const out = new PNG({ width: PW, height: PREV_H * T });
  for (const l of layerDefs) {
    if (/visible="0"/.test(l.extra)) continue;
    const op = Number(l.extra.match(/opacity="([\d.]+)"/)?.[1] ?? 1);
    const data = L[l.name];
    for (let y0 = 0; y0 < PREV_H; y0++) for (let x0 = 0; x0 < W; x0++) {
      const i = y0 * W + x0;
      const raw = data[i] >>> 0;
      if (!raw) continue;
      const fh = raw & 0x80000000, fv = raw & 0x40000000, fd = raw & 0x20000000, gid = raw & 0x1fffffff;
      let s = null; for (const t of sets) if (t.first <= gid) s = t;
      if (!s) continue;
      const id = gid - s.first, sx = (id % s.cols) * T, sy = Math.floor(id / s.cols) * T, ox = x0 * T, oy = y0 * T;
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
  // 벌목 나무와 벨 수 있는 큰 나무는 지도 그림에 없으므로(게임이 그린다) 미리보기에 얹는다. 큰 나무는 그 계절 시트에서 자른다
  const bigSheet = BIG_SHEETS[si >= 0 ? si : 2];
  const draws = [
    ...logTrees.map((t) => ({ y: (t.y + 1) * T, fn: () => { const [sx, sy, w, h, ax] = LOG_TREE_ART[t.kind]; over(out, LOG_TREE_IM, sx, sy, w, h, Math.round(t.x * T + 4 - ax), (t.y + 1) * T - h); } })),
    ...herbNodes.map((o) => ({ y: (o.y + 1) * T - 1, fn: () => (o.type === 'flowerNode' ? over(out, FLOWER_IM, FLOWER_X[o.herb], 32, 8, 8, o.x * T, o.y * T) : o.type === 'fiberNode' ? over(out, FIBER_IM, FIBER_X[o.herb], 8, 8, 8, o.x * T, o.y * T) : over(out, HERB_IM, HERB_X[o.herb], 8, 8, 8, o.x * T, o.y * T)) })),
    ...oreNodes.map((o) => ({ y: (o.y + 1) * T, fn: () => (o.ore === 'stone' ? over(out, STONE_IM, 8, 59, 15, 13, o.x * T - 4, (o.y + 1) * T - 13) : over(out, ORE_IM, ORE_X[o.ore], 8, 8, 8, o.x * T, o.y * T)) })),
    ...objects.filter((o) => o.type === 'bigTree').map((o) => ({ y: o.y + o.h, fn: () => over(out, bigSheet, Number(o.name.split(':')[1]), 0, o.w, o.h, o.x, o.y) })),
  ].sort((a, b) => a.y - b.y);
  for (const d of draws) if (d.y <= PREV_H * T + 64) d.fn();
  writeFileSync(file, PNG.sync.write(out));
  console.log('미리보기:', file);
}
{
  const PREV_H = process.argv.includes('--preview-all') ? H : OUTDOOR_H;
  if (process.argv.includes('--preview') || process.argv.includes('--preview-all')) renderPreview(PREV_H, null, join(ART, GEN_DIR, 'preview.png'));
  if (process.argv.includes('--preview-seasons')) for (const [name] of PREVIEW_SEASONS) renderPreview(PREV_H, name, join(ART, GEN_DIR, `preview-${name}.png`));
}
