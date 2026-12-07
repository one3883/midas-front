// 광장마을 바깥(생활권 밖)에 밭을 넓히고 탐험 구역 세 곳을 깐다. 사용: node scripts/build-outskirts.mjs [--dry]
//
// 1) 밭: 생활권 테두리(서쪽·남쪽·동남쪽)의 빈 풀밭에 8×5 밭 덩어리를 2칸씩 띄워 `경작지`에 깐다.
//    건물·문·축사 터·집 앞 밭·버려진 밭·남쪽 새터 부지와 그 둘레는 건드리지 않는다.
// 2) 북쪽 바위언덕 '지하 균전 동굴': 아랫단 언덕(돌계단) → 윗단 바위 절벽의 동굴 입구 → 방 다섯 개 동굴.
//    방 사이 통로가 한 바퀴 도는 지름길이 되고, 동쪽 방은 막다른 곳이다.
// 3) 서쪽~남서쪽 '갈라진 황무지 폐허': 갈라진 땅, 부서진 돌기둥, 무너진 옛 초소. 소각로 앞마당에서 서쪽 길을 따라 이어진다.
// 4) 북동쪽 '안개 습지 유적': 늪 풀밭과 물웅덩이, 옛 돌바닥과 돌기둥. 승강장 동쪽 길에서 북쪽 늪길로 닿는다.
// 새 지형을 까는 칸의 나무(숲 네 레이어·그림자)와 `충돌` 밑동은 통째로 지워 보이지 않는 벽이 남지 않게 한다.
// 바위·절벽·물웅덩이는 `충돌`에 막는 칸을 새로 적는다(map.ts가 TREE로 읽어 지나가지 못한다).
// 레이어 이름은 바꾸지 않는다. 한 번만 돌린다(새 타일셋 '동굴'이 이미 있으면 멈춘다).
// 끝나면: remove-overlapping-trees → place-signposts → build-paper-map → npm run assets
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { BARN_LOTS, HIDEOUT_FALLOW } from './village-reserves.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const TMX = join(repo, '등잔주-Tiled', '등잔주-광장마을.tmx');
const ART = join(repo, 'Minifantasy-as');
const dry = process.argv.includes('--dry');
let src = readFileSync(TMX, 'utf8');
if (/<tileset firstgid="[0-9]+" name="동굴"/.test(src)) {
  console.log('이미 바깥 지형을 깔았다(타일셋 "동굴"이 있다). 다시 깔려면 tmx를 되돌린 뒤 돌린다.');
  process.exit(0);
}
const [W, H] = src.match(/<map\b[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/).slice(1).map(Number);
const I = (x, y) => y * W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const L = {};
for (const m of src.matchAll(/<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">([^]*?)<\/data>/g)) {
  L[m[1]] = m[2].trim().split(/[^0-9]+/).map(Number);
}
const GROUND = L['초지'], WATER = L['미다스 강과 강기슭'], DIRT = L['흙길'], COURT = L['광장과 뜰'], FIELD = L['경작지'];
const STRUCT = L['건물과 풍차'], PROPS = L['울타리·우물·장터'], COLL = L['충돌'], SHADOW = L['나무 그림자'];
const TREE_LAYERS = ['나무와 들꽃', '숲 뒤줄', '숲 가운데줄', '숲 앞줄'];
const firstgid = (name) => Number(src.match(new RegExp(`<tileset firstgid="([0-9]+)" name="${name}"`))[1]);

// ───────── 새 타일셋 ─────────
const NEW_SETS = [
  { name: '동굴', file: 'Minifantasy_DeepCaves_v2.0/Minifantasy_DeepCaves_Assets/Tileset/CavesTileset.png' },
  { name: '동굴 입구', file: 'Minifantasy_DeepCaves_v2.0/Minifantasy_DeepCaves_Assets/Tileset/Cave Entrances/Minifantasy_DeepCavesEntrances.png' },
  { name: '늪', file: 'Minifantasy_SilentSwamp_v1.0/Minifantasy_SilentSwamp_Assets/Tileset/Minifantasy - Swamp All Tiles.png' },
];
{
  const last = [...src.matchAll(/<tileset firstgid="([0-9]+)"[^>]*tilecount="([0-9]+)"/g)].at(-1);
  let next = Number(last[1]) + Number(last[2]);
  let xml = '';
  for (const s of NEW_SETS) {
    const img = PNG.sync.read(readFileSync(join(ART, s.file)));
    s.cols = img.width / 8;
    s.first = next;
    const count = s.cols * (img.height / 8);
    xml += `<tileset firstgid="${next}" name="${s.name}" tilewidth="8" tileheight="8" tilecount="${count}" columns="${s.cols}">`
      + `<image source="../Minifantasy-as/${s.file.replaceAll('&', '&amp;')}" width="${img.width}" height="${img.height}"/></tileset>\n`;
    next += count;
  }
  const endOfLast = src.indexOf('</tileset>', src.lastIndexOf('<tileset ')) + '</tileset>'.length;
  const nl = src[endOfLast] === '\r' ? 2 : src[endOfLast] === '\n' ? 1 : 0;
  src = src.slice(0, endOfLast + nl) + xml + src.slice(endOfLast + nl);
}
const FP = (c, r) => firstgid('Minifantasy_ForgottenPlainsTiles') + r * 69 + c;
const DES = (c, r) => firstgid('Minifantasy_DesolateDesertTiles') + r * 28 + c;
const CAVE = (c, r) => NEW_SETS[0].first + r * NEW_SETS[0].cols + c;
const ENTR = (c, r) => NEW_SETS[1].first + r * NEW_SETS[1].cols + c;
const SWAMP = (c, r) => NEW_SETS[2].first + r * NEW_SETS[2].cols + c;
const FIELD_GID = 7905; // 기존 밭과 같은 갈아 놓은 흙 (Minifantasy_FarmTileset c6 r6)
const DIRT_GID = 285; // 기존 흙길 가운데 칸
const BLOCK = 209; // 충돌 레이어에 적는 막는 칸 (기존 나무 밑동과 같은 번호)

// 같은 지도면 늘 같은 값
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ───────── 나무 그림 틀 (remove-overlapping-trees.mjs와 같다) ─────────
const png = (p) => PNG.sync.read(readFileSync(join(ART, p)));
const plains = png('Minifantasy_Plants_&_Foliage_v1.0/Minifantasy_Plants_&_Foliage_Assets/Plains_And_Forests/Forgotten_Plains.png');
const alpha = (img, cols, tile, px, py) => img.data[(((Math.floor(tile / cols) * 8 + py) * img.width) + (tile % cols) * 8 + px) * 4 + 3] > 0;
const filled = (img, cols, tile) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (alpha(img, cols, tile, x, y)) return true; return false; };
const FG = firstgid('숲과 꽃밭'), PG = firstgid('Minifantasy_ForgottenPlainsProps');
const TEMPLATES = [];
for (const [r0, r1] of [[15, 25], [26, 33]]) for (const [x0, x1] of [[0, 17], [18, 29], [30, 37], [38, 45]]) {
  const tiles = [];
  for (let y = r0; y <= r1; y++) for (let x = x0; x <= x1; x++) if (filled(plains, 62, y * 62 + x)) tiles.push(y * 62 + x);
  TEMPLATES.push({ cols: 62, first: FG, tiles });
}
TEMPLATES.push({ cols: 22, first: PG, tiles: [19, 20, 21, 41, 42, 43, 63, 64, 65, 86, 87] });
const owner = new Map();
TEMPLATES.forEach((t, i) => t.tiles.forEach((tile) => owner.set(t.first + tile, i)));
const trees = [];
{
  const byKey = new Map();
  for (const layer of TREE_LAYERS) L[layer].forEach((g, cell) => {
    const ti = owner.get(g);
    if (ti === undefined) return;
    const t = TEMPLATES[ti], tile = g - t.first;
    const key = `${layer}|${ti}|${(cell % W) - (tile % t.cols)},${Math.floor(cell / W) - Math.floor(tile / t.cols)}`;
    if (!byKey.has(key)) { byKey.set(key, trees.length); trees.push({ layer, cells: [] }); }
    trees[byKey.get(key)].cells.push(cell);
  });
}
const treeAt = new Map();
trees.forEach((tr, k) => tr.cells.forEach((c) => { if (!treeAt.has(c)) treeAt.set(c, []); treeAt.get(c).push(k); }));
/** cells와 겹치는 나무를 통째로(그림자·밑동 포함) 지우고, cells 안의 남은 나무·그림자·충돌 조각도 지운다 */
function clearTrees(cells) {
  for (const c of cells) for (const k of treeAt.get(c) ?? []) {
    const tr = trees[k];
    if (tr.gone) continue;
    tr.gone = true;
    for (const t of tr.cells) {
      L[tr.layer][t] = 0;
      SHADOW[t] = 0;
      if (COLL[t]) COLL[t] = 0;
      // 밑동 충돌은 그림 아래 한두 칸에 있을 수 있다
      for (const d of [W, 2 * W]) {
        const below = t + d;
        if (below < W * H && COLL[below] && !TREE_LAYERS.some((n) => L[n][below])) COLL[below] = 0;
      }
    }
  }
  for (const c of cells) {
    for (const n of TREE_LAYERS) L[n][c] = 0;
    SHADOW[c] = 0;
    COLL[c] = 0;
  }
}

// ───────── 건드리지 않을 곳 ─────────
const objects = [...src.matchAll(/<object id="([0-9]+)" name="([^"]*)" type="([^"]*)" x="([0-9.]+)" y="([0-9.]+)"/g)]
  .map((m) => ({ name: m[2], type: m[3], x: Math.floor(+m[4] / 8), y: Math.floor(+m[5] / 8) }));
// keep: 어떤 지형도 깔지 않는 곳. soft: 밭만 피하는 곳(소품·팻말 둘레)
const keep = new Uint8Array(W * H), soft = new Uint8Array(W * H);
const keepRect = (x0, y0, x1, y1, m = keep) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inMap(x, y)) m[I(x, y)] = 1; };
// 건물 둘레 3칸, 문·광장·장터·승강장·우물·안내판 둘레 3칸, 가게 영업시간 팻말 둘레 1칸
for (let i = 0; i < W * H; i++) if (STRUCT[i]) keepRect((i % W) - 3, ((i / W) | 0) - 3, (i % W) + 3, ((i / W) | 0) + 3);
for (const o of objects) {
  const r = { door: 3, square: 3, market: 3, landing: 3, well: 3, board: 3, hours: 1 }[o.type];
  if (r !== undefined) keepRect(o.x - r, o.y - r, o.x + r, o.y + r);
}
for (let i = 0; i < W * H; i++) if (PROPS[i]) keepRect((i % W) - 3, ((i / W) | 0) - 3, (i % W) + 3, ((i / W) | 0) + 3, soft);
// 축사 터 8곳과 나무꾼 집 묵은 밭 자리(scripts/compact-village.mjs가 비워 둔 곳) + 둘레 2칸
for (const [x0, y0, x1, y1] of [...BARN_LOTS, HIDEOUT_FALLOW]) keepRect(x0 - 2, y0 - 2, x1 + 2, y1 + 2);
// 집 앞 밭(119,135 근처)과 기존 밭 둘레, 남쪽 새터 부지(map.ts SOUTH_BUILD_LOTS) 둘레
for (let i = 0; i < W * H; i++) if (FIELD[i]) keepRect((i % W) - 2, ((i / W) | 0) - 2, (i % W) + 2, ((i / W) | 0) + 2);
keepRect(116, 218, 191, 242);
// 무덤(12,21)·소각로(11,25)·앞마당(11,26)
keepRect(9, 18, 15, 26);
const kept = (x, y) => !inMap(x, y) || keep[I(x, y)] === 1;

// 새로 칠한 칸 (서로 겹치지 않게)
const used = new Uint8Array(W * H);
const claim = (x, y) => { used[I(x, y)] = 1; };

// ───────── 칠하기 도구 ─────────
/** 탐험 구역 바닥을 깔기 전: 나무·그림자·충돌·뜰·소품을 비운다. 흙길은 남긴다 */
function clearGround(cells) {
  clearTrees(cells);
  for (const c of cells) { COURT[c] = 0; PROPS[c] = 0; }
}
const rectCells = (x0, y0, x1, y1) => {
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inMap(x, y)) out.push(I(x, y));
  return out;
};
function assertFree(cells, what) {
  for (const c of cells) {
    if (STRUCT[c] || WATER[c] || FIELD[c]) throw new Error(`${what}: (${c % W},${(c / W) | 0})에 건물·물·밭이 있다`);
    if (keep[c]) throw new Error(`${what}: (${c % W},${(c / W) | 0})는 건드리지 않을 곳이다`);
  }
}
/** 흙길(폭 w)을 a에서 b까지 ㄱ자로 긋는다. 먼저 세로, 다음 가로 */
function dirtPath(points, w = 2) {
  const cells = new Set();
  for (let k = 1; k < points.length; k++) {
    const [ax, ay] = points[k - 1], [bx, by] = points[k];
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) for (let d = 0; d < w; d++) cells.add(I(ax + d, y));
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx) + w - 1; x++) for (let d = 0; d < w; d++) cells.add(I(x, by + d));
  }
  const list = [...cells].filter((c) => !STRUCT[c] && !WATER[c] && !(c % W === 11 && [25, 26].includes((c / W) | 0)) && !(c === I(12, 21)));
  clearTrees(list);
  for (const c of list) { if (!COURT[c]) DIRT[c] = DIRT_GID; PROPS[c] = 0; used[c] = 1; }
  return list;
}
/** 지형 그림 한 덩어리를 찍는다: rows[r][c] = [시트열, 시트줄] 또는 null */
function stamp(layer, x0, y0, gidOf, cols, rows, block = false) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const g = gidOf(c, r);
    if (!g) continue;
    const i = I(x0 + c, y0 + r);
    L[layer][i] = g;
    if (block) COLL[i] = BLOCK;
    used[i] = 1;
  }
}
const deserted = {
  // 사막 돌기둥·돌덩이 (Minifantasy_DesolateDesertTiles): [열, 윗줄, 너비, 높이]
  P1: [1, 26, 1, 2], P2: [7, 25, 1, 3], P3: [13, 24, 1, 4], P4: [16, 18, 1, 3],
  B1: [3, 24, 3, 4], B2: [9, 23, 3, 5], B3: [15, 22, 3, 6], SL: [15, 16, 3, 1],
};
/** 돌기둥·돌덩이를 아래 칸(bx, by) 기준으로 세운다(울타리·우물·장터 레이어, 지나갈 수 없다) */
function ruin(kind, bx, by) {
  const [c0, r0, w, h] = deserted[kind];
  const x0 = bx, y0 = by - h + 1;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const i = I(x0 + c, y0 + r);
    clearTrees([i]);
    PROPS[i] = DES(c0 + c, r0 + r);
    used[i] = 1;
  }
}

// ═════════ 1. 북쪽 바위언덕 '지하 균전 동굴' ═════════
const cave = { x0: 76, y0: 3, x1: 118, y1: 30 }; // 윗단 바위 절벽(동굴이 든 바위산)
const low = { x0: 72, y0: 31, x1: 121, y1: 39 }; // 아랫단 언덕
const stairsX = 107; // 아랫단 돌계단 (3칸)
const mouthX = 97; // 동굴 입구 그림 왼쪽 칸 (3칸, 가운데가 구멍)
{
  const area = rectCells(70, 2, 122, 43);
  assertFree(area.filter((c) => !DIRT[c]), '동굴 언덕');
  clearGround(area);
  for (const c of rectCells(cave.x0, cave.y0, low.x1, low.y1)) DIRT[c] = 0;
}
// 방(바닥 사각형)과 통로. 바닥 위로 바위벽 세 줄이 서므로 방 사이는 네 줄 이상 띄운다
const caveFloor = new Set();
const ROOMS = {
  R1: [93, 19, 103, 23], // 입구 홀
  R2: [80, 18, 88, 24], // 서쪽 방
  R3: [80, 8, 90, 13], // 북서쪽 방
  R4: [101, 8, 114, 14], // 북동쪽 큰 방 (균전 터)
  R5: [108, 19, 114, 24], // 동쪽 막다른 방
};
const PASSAGES = [
  [89, 20, 92, 22], // R1-R2
  [83, 14, 85, 17], // R2-R3
  [91, 9, 100, 11], // R3-R4
  [101, 15, 103, 18], // R4-R1 지름길 (한 바퀴 돈다)
  [104, 20, 107, 22], // R1-R5 (막다른 길)
  [98, 24, 98, 25], // R1-입구
];
for (const [x0, y0, x1, y1] of [...Object.values(ROOMS), ...PASSAGES]) for (const c of rectCells(x0, y0, x1, y1)) caveFloor.add(c);
const F = (x, y) => caveFloor.has(I(x, y));
const rockZone = (x, y) => x >= 79 && x <= 115 && y >= 5 && y <= 25;
// 절벽 판(9칸 나누기): 왼쪽·가운데·오른쪽 열, 윗줄·속·풀끝·벽면 줄
function plateau(b, cols, rowTop, rowMid, rowGrassEnd, faceRows) {
  const faceTop = b.y1 - faceRows.length + 1;
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
    const c = x === b.x0 ? cols[0] : x === b.x1 ? cols[2] : cols[1];
    const r = y === b.y0 ? rowTop : y >= faceTop ? faceRows[y - faceTop] : y === faceTop - 1 ? rowGrassEnd : rowMid;
    COURT[I(x, y)] = FP(c, r);
    used[I(x, y)] = 1;
  }
}
plateau(low, [24, 25, 26], 16, 17, 18, [19, 20]);
plateau(cave, [28, 29, 30], 15, 16, 17, [18, 19, 20]);
// 아랫단: 둘레 절벽은 막고, 윗단 절벽 발치 줄은 걸을 수 있다
for (let y = low.y0; y <= low.y1; y++) for (let x = low.x0; x <= low.x1; x++) {
  const edge = x === low.x0 || x === low.x1 || y >= low.y1 - 1 || (y === low.y0 && (x < cave.x0 || x > cave.x1));
  if (edge) COLL[I(x, y)] = BLOCK;
}
// 돌계단: 벽면 두 줄을 계단으로, 그 위 풀끝 줄은 계단 머리로
for (let k = 0; k < 3; k++) {
  COURT[I(stairsX + k, low.y1 - 2)] = FP(10 + k, 19);
  COURT[I(stairsX + k, low.y1 - 1)] = FP(10 + k, 20);
  COURT[I(stairsX + k, low.y1)] = FP(10 + k, 21);
  COLL[I(stairsX + k, low.y1 - 1)] = 0;
  COLL[I(stairsX + k, low.y1)] = 0;
}
// 윗단 바위산은 통째로 막고, 동굴 바닥과 입구 길만 연다
for (const c of rectCells(cave.x0, cave.y0, cave.x1, cave.y1)) COLL[c] = BLOCK;
// 동굴 바위 자동 타일: 바닥 위 세 줄은 바위벽(가시 끝·윗벽·아랫벽), 옆은 테두리, 아래는 밑 테두리, 나머지는 검은 바위
const wallCol = (x, row) => (!F(x - 1, row) ? 2 : !F(x + 1, row) ? 6 : 3 + (x % 3));
for (let y = 5; y <= 25; y++) for (let x = 79; x <= 115; x++) {
  const i = I(x, y);
  if (F(x, y)) {
    GROUND[i] = FP(7 + (hash(x, y, 1) * 3 | 0), 1);
    COURT[i] = 0;
    COLL[i] = 0;
    // 바닥 가장자리 테두리 그림
    if (!F(x, y + 1) && rockZone(x, y + 1)) COURT[i] = CAVE(wallCol(x, y), 5);
    continue;
  }
  let g;
  if (F(x, y + 1)) g = CAVE(wallCol(x, y + 1), 3);
  else if (F(x, y + 2) && !F(x, y + 1)) g = CAVE(wallCol(x, y + 2), 2);
  else if (F(x, y + 3) && !F(x, y + 2) && !F(x, y + 1)) g = CAVE(wallCol(x, y + 3), 1);
  else if (F(x + 1, y)) g = CAVE(1, 4);
  else if (F(x - 1, y)) g = CAVE(7, 4);
  else if (F(x, y - 1)) g = CAVE(wallCol(x, y - 1), 6);
  else g = CAVE(1, 1);
  COURT[i] = g;
}
// 동굴 입구: 윗단 벽면 세 줄 + 그 위 풀끝 줄에 입구 그림(3×4), 가운데 칸이 들어가는 길
for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) COURT[I(mouthX + k, cave.y1 - 3 + r)] = ENTR(7 + k, 1 + r);
for (let y = 24; y <= cave.y1; y++) COLL[I(mouthX + 1, y)] = 0;
// 계단 발치에서 북쪽 학교길까지 흙길
const caveRoad = dirtPath([[stairsX, low.y1 + 1], [stairsX, low.y1 + 2], [123, low.y1 + 2]], 3);
for (const c of caveRoad) keep[c] = 1;

// ═════════ 2. 서쪽~남서쪽 '갈라진 황무지 폐허' ═════════
const wasteIn = (x, y) => {
  if (x < 8) return false;
  const edge = (d) => d > 2 || hash(x, y, 3) < 0.25 + d * 0.25; // 가장자리는 들쭉날쭉
  if (y >= 190 && y <= 247 && x <= 70) return edge(Math.min(x - 8, 70 - x, y - 190, 247 - y)) || (y >= 216 && x <= 66);
  if (y >= 132 && y <= 196 && x <= 34) return edge(Math.min(x - 8, 34 - x, y - 132, 196 - y));
  return false;
};
const wasteCells = [];
for (let y = 128; y < H; y++) for (let x = 0; x <= 72; x++) if (wasteIn(x, y) && !kept(x, y)) wasteCells.push(I(x, y));
clearGround(wasteCells);
for (const c of wasteCells) {
  const x = c % W, y = (c / W) | 0;
  GROUND[c] = hash(x, y, 4) < 0.78 ? DES(7 + (hash(x, y, 5) * 5 | 0), 3) : DES(1 + (hash(x, y, 6) * 4 | 0), 3);
  used[c] = 1;
}
// 무너진 옛 초소: 부서진 돌바닥과 무너진 벽
const post = { x0: 27, y0: 207, x1: 39, y1: 216 };
for (const c of rectCells(post.x0, post.y0, post.x1, post.y1)) {
  const x = c % W, y = (c / W) | 0;
  COURT[c] = hash(x, y, 10) < 0.55 ? FP(21, 4) : FP(12 + (x % 3), 1); // 깨진 돌바닥과 성한 돌바닥
}
// 북쪽 벽(문 자리 30~32는 비운다)·서쪽 벽·동쪽 벽·남쪽 벽
ruin('B2', 27, 206); ruin('P3', 33, 206); ruin('B1', 35, 206); ruin('P1', 38, 206);
ruin('P2', 26, 211); ruin('P1', 26, 216);
ruin('P3', 40, 211); ruin('B1', 38, 217);
ruin('P1', 28, 217); ruin('SL', 31, 218);
// 부서진 돌기둥: 옛 길을 따라 선 기둥 줄과 흩어진 기둥
for (const [k, x] of [14, 20, 26, 44, 50, 56, 62].entries()) ruin(['P2', 'P1', 'P4', 'P1', 'P3', 'P1', 'P2'][k], x, 199);
for (const [kind, x, y] of [['P1', 16, 150], ['P2', 24, 162], ['P1', 14, 176], ['P4', 28, 186], ['B1', 50, 228], ['P2', 18, 226],
  ['P1', 24, 238], ['P3', 58, 238], ['SL', 44, 242], ['P1', 62, 222], ['B3', 12, 214], ['SL', 47, 207],
  ['P2', 36, 228], ['P1', 40, 230], ['P4', 33, 233], ['P1', 54, 214], ['B2', 60, 210], ['P2', 16, 244], ['P1', 66, 244], ['P2', 20, 140]]) ruin(kind, x, y);
// 소각로 앞마당 → 서쪽 길 → 황무지 → 옛 초소 문
const wasteRoad = dirtPath([[9, 27], [9, 188], [30, 188], [30, 205]], 2);
dirtPath([[10, 27], [11, 27]], 1);
dirtPath([[30, 189], [30, 183], [45, 183]], 2); // 기존 남서쪽 흙길(동쪽 마을 쪽)에 잇는다
for (const c of wasteRoad) keep[c] = 1;

// ═════════ 3. 북동쪽 '안개 습지 유적' ═════════
const swampIn = (x, y) => {
  if (x < 257 || x > 280 || y < 2 || y > 44) return false;
  const d = Math.min(x - 257, 280 - x, y - 2, 44 - y);
  return d > 2 || hash(x, y, 7) < 0.3 + d * 0.25;
};
const swampCells = [];
for (let y = 0; y <= 46; y++) for (let x = 250; x < W; x++) if (swampIn(x, y) && !WATER[I(x, y)] && !kept(x, y)) swampCells.push(I(x, y));
clearGround(swampCells);
for (const c of swampCells) {
  const x = c % W, y = (c / W) | 0;
  const base = hash(Math.floor(x / 4), Math.floor(y / 4), 8) < 0.5 ? 2 : 6; // 점 박힌 풀 / 맨 풀
  GROUND[c] = SWAMP(base + (x % 3), 7 + (y % 5));
  DIRT[c] = 0;
  used[c] = 1;
}
const swampSet = new Set(swampCells);
// 물웅덩이(늪물, 지나갈 수 없다)
for (const [x0, y0, x1, y1] of [[260, 5, 266, 9], [271, 10, 278, 15], [260, 31, 264, 36], [272, 34, 277, 40]]) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = I(x, y);
    if (!swampSet.has(i)) continue;
    GROUND[i] = SWAMP(x === x0 ? 2 : x === x1 ? 4 : 3, y === y0 ? 19 : y === y1 ? 21 : 20);
    COLL[i] = BLOCK;
  }
}
// 옛 돌바닥 광장과 돌기둥
const plaza = { x0: 262, y0: 19, x1: 273, y1: 28 };
for (const c of rectCells(plaza.x0, plaza.y0, plaza.x1, plaza.y1)) {
  const x = c % W, y = (c / W) | 0;
  COURT[c] = hash(x, y, 9) < 0.7 ? FP(12 + (x % 3), 1) : FP(21, 4);
}
for (const [kind, x, y] of [['P3', 262, 18], ['P2', 266, 18], ['P3', 270, 18], ['P1', 273, 18],
  ['P2', 261, 24], ['P4', 261, 28], ['P3', 274, 25], ['P1', 274, 28], ['B1', 266, 24],
  ['P1', 259, 14], ['P2', 268, 11], ['P1', 277, 30], ['SL', 269, 42], ['P4', 259, 40]]) ruin(kind, x, y);
// 승강장 동쪽 길에서 북쪽 늪길
const swampRoad = dirtPath([[266, 50], [266, 29]], 2);
for (const c of swampRoad) { keep[c] = 1; if (swampSet.has(c)) { GROUND[c] = SWAMP(7, 8); } }

// ═════════ 4. 생활권 테두리 밭 ═════════
const BANDS = [
  [44, 130, 72, 198], // 서쪽
  [72, 200, 117, 248], // 남서쪽
  [192, 200, 252, 248], // 남동쪽
  [226, 158, 262, 199], // 동남쪽
];
const PW = 8, PH = 5, GAP = 2;
const plots = [];
const freeForField = (x, y) => inMap(x, y) && !kept(x, y) && !soft[I(x, y)] && !used[I(x, y)] && !STRUCT[I(x, y)] && !WATER[I(x, y)]
  && !DIRT[I(x, y)] && !COURT[I(x, y)] && !FIELD[I(x, y)] && !PROPS[I(x, y)] && !wasteIn(x, y) && x >= 8;
for (const [bx0, by0, bx1, by1] of BANDS) {
  for (let y = by0; y + PH - 1 <= by1; y += PH + GAP) for (let x = bx0; x + PW - 1 <= bx1; x += PW + GAP) {
    let ok = true;
    for (let dy = -1; dy <= PH && ok; dy++) for (let dx = -1; dx <= PW; dx++) if (!freeForField(x + dx, y + dy)) { ok = false; break; }
    if (ok) plots.push([x, y]);
  }
}
// 광장에서 걸어서 닿는 밭만 남긴다 (나무를 지운 뒤 판단)
const plotCells = plots.map(([x, y]) => rectCells(x, y, x + PW - 1, y + PH - 1));
for (const cells of plotCells) clearTrees(cells);
const walk = (x, y) => {
  if (!inMap(x, y)) return false;
  const i = I(x, y);
  return !STRUCT[i] && !PROPS[i] && !COLL[i] && !WATER[i];
};
const sq = objects.find((o) => o.type === 'square');
const reach = new Uint8Array(W * H);
{
  const q = [I(sq.x, sq.y)];
  reach[q[0]] = 1;
  for (let k = 0; k < q.length; k++) {
    const c = q[k], cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (walk(nx, ny) && !reach[I(nx, ny)]) { reach[I(nx, ny)] = 1; q.push(I(nx, ny)); }
    }
  }
}
let fieldCount = 0, plotCount = 0;
plotCells.forEach((cells) => {
  if (!cells.some((c) => reach[c])) return;
  plotCount++;
  for (const c of cells) { FIELD[c] = FIELD_GID; fieldCount++; used[c] = 1; }
});

// ───────── 장소와 구역 등록 ─────────
let nextId = Number(src.match(/<map\b[^>]*\bnextobjectid="([0-9]+)"/)[1]);
const point = (name, x, y) => `<object id="${nextId++}" name="${name}" type="dungeon" x="${x * 8 + 4}" y="${y * 8 + 4}"><point/></object>\n`;
const box = (name, x0, y0, x1, y1) => `<object id="${nextId++}" name="${name}" type="district" x="${x0 * 8}" y="${y0 * 8}" width="${(x1 - x0 + 1) * 8}" height="${(y1 - y0 + 1) * 8}"/>\n`;
const dungeonPoints = point('지하 균전 동굴', mouthX + 1, low.y0 + 1) + point('갈라진 황무지 폐허', 31, 205) + point('안개 습지 유적', 267, 30);
// 구역은 마을 구역 맨 앞에 넣는다: 겹치는 큰 구역보다 먼저 찾히도록 (rules/wayfinding.ts districtOf)
const districts = box('지하 균전 동굴', 70, 0, 122, 43) + box('갈라진 황무지 폐허', 0, 132, 63, 251) + box('안개 습지 유적', 256, 0, 281, 46);
src = src.replace(/(<objectgroup id="[0-9]+" name="장소와 출입구"[^>]*>\r?\n?)/, `$1${dungeonPoints}`);
src = src.replace(/(<objectgroup id="[0-9]+" name="마을 구역"[^>]*>\r?\n?)/, `$1${districts}`);
src = src.replace(/(<map\b[^>]*\bnextobjectid=")[0-9]+"/, `$1${nextId}"`);

// ───────── 쓰기 ─────────
for (const name of Object.keys(L)) {
  const re = new RegExp(`(<layer id="[0-9]+" name="${name}"[^>]*><data encoding="csv">)([^]*?)(</data>)`);
  src = src.replace(re, (_, open, body, close) => {
    let i = 0;
    return open + body.replace(/[0-9]+/g, () => String(L[name][i++])) + close;
  });
}
console.log(`밭 ${plotCount}덩어리 ${fieldCount}칸 · 황무지 ${wasteCells.length}칸 · 늪 ${swampCells.length}칸 · 동굴 바닥 ${caveFloor.size}칸`);
if (dry) { console.log('--dry: 저장하지 않았다'); process.exit(0); }
writeFileSync(TMX, src);
console.log('저장했다. 이어서: remove-overlapping-trees → place-signposts → build-paper-map → npm run assets');
