// 광장마을 건물 45채를 남쪽 중앙 생활권 안으로 모아 다시 놓는다. 사용: node scripts/compact-village.mjs [--dry]
//
// 왜: 건물이 지도 끝(호수·강변·북쪽 언덕·서쪽 공방거리)까지 흩어져 있어 동선이 길고 화면 밖으로 자주 나간다.
// 무엇을: 생활권(ZONE) 안에서 광장·장터·밭·중앙 여관·주인공 집은 그 자리에 두고(KEEP), 나머지 건물을
//   큰 것부터 광장 가까운 빈자리에 놓는다. 건물끼리는 3칸 이상 띄운다(골목 폭 3칸).
//   - 건물 그림(`건물과 풍차`)과 붙어 있는 소품(우물·울타리)을 통째로 옮기고, 문 점(`장소와 출입구` door)도 같은 만큼 옮긴다.
//   - 가축 집(households.ts livestock)은 옆에 7×6 축사 터를 비워 둔다(village/livestock.ts ensureBarnForHouse가 찾는 빈 풀밭).
//   - 나무꾼 집(6장 움막)은 문 남동쪽에 버려진 밭 터(map.ts abandonedFields)를 비워 둔다.
//   - 건물 둘레 2칸은 흙길로 깔고(문 앞 칸 포함), 떨어진 길 조각은 광장까지 흙길로 잇는다.
//   - 새 건물·길·축사 터와 겹친 나무는 통째로(그림자·밑동 포함) 지운다.
//   - 생활권 밖 빈 건물 자리(둘레 3칸)는 소품·뜰·나무·밑동을 걷어 빈 풀밭으로 남긴다.
//   - 서쪽 무덤(12, 21)과 외곽 소각로(11, 25)·앞마당(11, 26)은 생활권 밖이라 건드리지 않는다.
//   - 영업시간 팻말·갈림길 팻말 그림은 모두 지운다. 이어서 place-shop-hours.mjs·place-signposts.mjs로 다시 세운다.
// 레이어 이름·순서, 문 점의 순서(= 건물 ID 순서, map.ts)는 그대로 둔다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const TMX = join(repo, '등잔주-Tiled', '등잔주-광장마을.tmx');
const ART = join(repo, 'Minifantasy-as');
const dry = process.argv.includes('--dry');

let src = readFileSync(TMX, 'utf8');
const [, mw, mh] = src.match(/<map\b[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/);
const W = Number(mw), H = Number(mh), T = 8;
const I = (x, y) => y * W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const L = {};
for (const m of src.matchAll(/<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">([^]*?)<\/data>/g)) {
  L[m[1]] = m[2].trim().split(/[^0-9]+/).map(Number);
}
const firstgid = (name) => Number(src.match(new RegExp(`<tileset firstgid="([0-9]+)" name="${name}"`))[1]);
const STRUCT = L['건물과 풍차'], PROPS = L['울타리·우물·장터'], DIRT = L['흙길'], COURT = L['광장과 뜰'];
const FIELDS = L['경작지'], WATER = L['미다스 강과 강기슭'], COLL = L['충돌'], SHADOW = L['나무 그림자'];
const TREE_LAYERS = ['숲 뒤줄', '숲 가운데줄', '숲 앞줄', '나무와 들꽃'];

// ───────── 설정 ─────────
/** 남쪽 중앙 생활권 (지도 304×252의 약 36%) */
const ZONE = { x0: 64, y0: 64, x1: 247, y1: 215 };
const inZone = (x, y) => x >= ZONE.x0 && x <= ZONE.x1 && y >= ZONE.y0 && y <= ZONE.y1;
/** 건물 사이 최소 골목 폭 */
const GAP = 3;
/** 생활권 중심 (광장과 중앙 여관 사이) */
const CENTER = [148, 122];
/** 그 자리에 둘 건물: 중앙 여관(광장 남쪽), 주인공 집(밭·집 앞 우물과 붙어 있다) */
const KEEP = new Set(['중앙 여관', '주인공 집']);
/** 가축 집 (village/households.ts livestock) */
const LIVESTOCK = new Set(['과수원지기 집', '주인공 집', '농가', '남문 농가', '골목 서쪽 집', '남쪽 이층집', '재봉사 집', '마을 회관']);
const BARN_W = 7, BARN_H = 6;
/** 나무꾼 집 문 기준 버려진 밭 터 (map.ts abandonedFields: 문+(5,3) 6×4, 문+(12,8) 5×4) */
const HIDEOUT = '나무꾼 집';
const FALLOW = { dx: 4, dy: 3, w: 16, h: 12 };

// 팻말 그림 (place-signposts.mjs, place-shop-hours.mjs)
const TOWN_PROPS = firstgid('Minifantasy_TownsProps');
const SIGN_GIDS = new Set([16 + 11 * 28, 17 + 11 * 28, 16 + 12 * 28, 17 + 12 * 28, 18 + 11 * 28, 19 + 11 * 28, 18 + 12 * 28, 19 + 12 * 28].map((t) => TOWN_PROPS + t));

// ───────── 문 점 ─────────
const objRe = /<object id="([0-9]+)" name="([^"]*)" type="([^"]*)" x="([0-9.]+)" y="([0-9.]+)"/g;
const objects = [...src.matchAll(objRe)].map((m) => ({ id: +m[1], name: m[2], type: m[3], px: +m[4], py: +m[5], x: Math.floor(+m[4] / T), y: Math.floor(+m[5] / T) }));
const doors = objects.filter((o) => o.type === 'door');

// ───────── 나무 그림 틀 (remove-overlapping-trees.mjs와 같다) ─────────
const png = (p) => PNG.sync.read(readFileSync(join(ART, p)));
const plains = png('Minifantasy_Plants_&_Foliage_v1.0/Minifantasy_Plants_&_Foliage_Assets/Plains_And_Forests/Forgotten_Plains.png');
const propsImg = png('Minifantasy_ForgottenPlains_v3.6_Commercial_Version/Minifantasy_ForgottenPlains_Assets/props/Minifantasy_ForgottenPlainsProps.png');
const alpha = (img, cols, tile, px, py) => img.data[(((Math.floor(tile / cols) * 8 + py) * img.width) + (tile % cols) * 8 + px) * 4 + 3] > 0;
const filled = (img, cols, tile) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (alpha(img, cols, tile, x, y)) return true; return false; };
const FG = firstgid('숲과 꽃밭'), PG = firstgid('Minifantasy_ForgottenPlainsProps'), SG = firstgid('나무 그림자');
const TEMPLATES = [];
const XR = [[0, 17], [18, 29], [30, 37], [38, 45]];
for (const [r0, r1] of [[15, 25], [26, 33]]) XR.forEach(([x0, x1]) => {
  const tiles = [];
  for (let y = r0; y <= r1; y++) for (let x = x0; x <= x1; x++) if (filled(plains, 62, y * 62 + x)) tiles.push(y * 62 + x);
  TEMPLATES.push({ cols: 62, first: FG, tiles, shadow: true });
});
TEMPLATES.push({ cols: 22, first: PG, tiles: [19, 20, 21, 41, 42, 43, 63, 64, 65, 86, 87], shadow: false });
const owner = new Map();
TEMPLATES.forEach((t, i) => t.tiles.forEach((tile) => owner.set(t.first + tile, i)));
const trees = [];
{
  const byKey = new Map();
  for (const layer of TREE_LAYERS) L[layer].forEach((g, cell) => {
    const ti = owner.get(g);
    if (ti === undefined) return;
    const t = TEMPLATES[ti], tile = g - t.first;
    const ox = (cell % W) - (tile % t.cols), oy = Math.floor(cell / W) - Math.floor(tile / t.cols);
    const key = `${layer}|${ti}|${ox},${oy}`;
    if (!byKey.has(key)) { byKey.set(key, trees.length); trees.push({ layer, ti, ox, oy, cells: [] }); }
    trees[byKey.get(key)].cells.push(cell);
  });
}
/** cells 집합과 한 칸이라도 겹치는 나무를 통째로 지운다 (그림자·밑동 포함). 틀에 없는 나무 칸은 그 칸만 지운다 */
function clearTrees(cells) {
  let n = 0;
  for (const tr of trees) {
    if (tr.gone || !tr.cells.some((c) => cells.has(c))) continue;
    tr.gone = true; n++;
    const t = TEMPLATES[tr.ti];
    for (const c of tr.cells) {
      L[tr.layer][c] = 0;
      if (t.shadow && SHADOW[c]) SHADOW[c] = 0;
      if (COLL[c]) COLL[c] = 0;
    }
    // 밑동 충돌은 그림 아래 한두 칸에 있을 수 있다
    for (const c of tr.cells) for (const d of [W, 2 * W]) {
      const below = c + d;
      if (below < W * H && COLL[below] && !TREE_LAYERS.some((n) => L[n][below])) COLL[below] = 0;
    }
  }
  for (const c of cells) {
    for (const layer of TREE_LAYERS) if (L[layer][c]) L[layer][c] = 0;
    if (COLL[c]) COLL[c] = 0;
  }
  return n;
}

// ───────── 덩어리 찾기 ─────────
function component(A, start, gap = 0, ok = (g) => g > 0) {
  const cells = [start], seen = new Set([start]);
  for (let k = 0; k < cells.length; k++) {
    const c = cells[k], cx = c % W, cy = (c / W) | 0;
    for (let dy = -1 - gap; dy <= 1 + gap; dy++) for (let dx = -1 - gap; dx <= 1 + gap; dx++) {
      if (gap === 0 && dx && dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (!inMap(nx, ny)) continue;
      const n = I(nx, ny);
      if (!seen.has(n) && ok(A[n])) { seen.add(n); cells.push(n); }
    }
  }
  return cells;
}
const bboxOf = (cells) => {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (const c of cells) { const x = c % W, y = (c / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1 };
};
const grow = (b, m) => ({ x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m });
const rectCells = (b) => { const out = []; for (let y = Math.max(0, b.y0); y <= Math.min(H - 1, b.y1); y++) for (let x = Math.max(0, b.x0); x <= Math.min(W - 1, b.x1); x++) out.push(I(x, y)); return out; };
const touches = (a, b) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

// 소품 덩어리 (팻말 그림 제외, 대각선 한 칸 틈까지 한 덩어리)
const propClusters = [];
{
  const seen = new Uint8Array(W * H);
  const isProp = (g) => g > 0 && !SIGN_GIDS.has(g);
  for (let i = 0; i < W * H; i++) {
    if (!isProp(PROPS[i]) || seen[i]) continue;
    const cells = component(PROPS, i, 1, isProp);
    for (const c of cells) seen[c] = 1;
    propClusters.push({ cells, box: bboxOf(cells) });
  }
}

// ───────── 그대로 두는 바닥: 광장·장터·밭 ─────────
const keepRects = [];
const square = objects.find((o) => o.type === 'square'), market = objects.find((o) => o.type === 'market');
const plazaCells = component(COURT, I(square.x, square.y));
const plazaBox = bboxOf(plazaCells);
keepRects.push({ kind: 'plaza', box: plazaBox });
// 장터: 장터 점 둘레의 광장 바닥 덩어리들
const marketBoxes = [];
{
  const seen = new Set();
  for (let y = market.y - 20; y <= market.y + 20; y++) for (let x = market.x - 22; x <= market.x + 34; x++) {
    const i = I(x, y);
    if (!inMap(x, y) || !COURT[i] || seen.has(i) || plazaCells.includes(i)) continue;
    const cells = component(COURT, i);
    cells.forEach((c) => seen.add(c));
    const box = bboxOf(cells);
    if (cells.length > 200) marketBoxes.push(box);
  }
}
for (const box of marketBoxes) keepRects.push({ kind: 'market', box });
// 밭과 밭 울타리
const fieldBoxes = [];
{
  const seen = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (!FIELDS[i] || seen[i]) continue;
    const cells = component(FIELDS, i, 1);
    cells.forEach((c) => (seen[c] = 1));
    let box = bboxOf(cells);
    for (const pc of propClusters) if (touches(pc.box, grow(box, 2))) box = { x0: Math.min(box.x0, pc.box.x0), y0: Math.min(box.y0, pc.box.y0), x1: Math.max(box.x1, pc.box.x1), y1: Math.max(box.y1, pc.box.y1) };
    fieldBoxes.push(box);
    keepRects.push({ kind: 'field', box });
  }
}
const inKeep = (x, y) => keepRects.some((k) => x >= k.box.x0 && x <= k.box.x1 && y >= k.box.y0 && y <= k.box.y1);
const inField = (x, y) => fieldBoxes.some((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);

// ───────── 건물 묶음 ─────────
const buildings = doors.map((o) => {
  let dy = o.y;
  for (let k = 0; k <= 2; k++) if (STRUCT[I(o.x, o.y - k)]) { dy = o.y - k; break; }
  const door = [o.x, dy];
  const cells = component(STRUCT, I(...door));
  const box = bboxOf(cells);
  // 건물에 바짝 붙은 소품(우물·울타리·통)은 같이 옮긴다
  const props = [];
  for (const pc of propClusters) {
    if (pc.taken || !touches(pc.box, grow(box, 1))) continue;
    const big = grow(box, 14);
    if (pc.box.x0 < big.x0 || pc.box.x1 > big.x1 || pc.box.y0 < big.y0 || pc.box.y1 > big.y1) continue;
    if (keepRects.some((k) => k.kind !== 'field' && touches(k.box, pc.box)) || fieldBoxes.some((f) => touches(f, pc.box))) continue;
    pc.taken = true;
    props.push(...pc.cells);
  }
  let fp = bboxOf([...cells, ...props]);
  if (o.name === '잡화점') fp = { ...fp, x0: Math.min(fp.x0, door[0] - 5), y0: Math.min(fp.y0, door[1] - 13) }; // Wild West Store 그림이 지붕 위로 솟는다 (render.ts)
  return { o, name: o.name, door, cells, props, box, fp, keep: KEEP.has(o.name) };
});
const extraObjects = { '주인공 집': objects.filter((o) => o.type === 'well') }; // 집 앞 우물 점은 집과 같이 움직인다

// ───────── 자리 잡기 ─────────
const blocked = new Uint8Array(W * H);
const mark = (b, v = 1) => { for (const c of rectCells(b)) blocked[c] = v; };
for (let i = 0; i < W * H; i++) if (WATER[i]) blocked[i] = 1;
for (const k of keepRects) mark(k.box);
const reserved = []; // { kind, box, b }
for (const b of buildings.filter((b) => b.keep)) { mark(b.fp); b.at = [0, 0]; reserved.push({ kind: 'house', box: b.fp, b }); }

let sum;
function rebuildSum() {
  sum = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += blocked[I(x, y)]; sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row; } }
}
const anyBlocked = (b) => {
  const x0 = Math.max(0, b.x0), y0 = Math.max(0, b.y0), x1 = Math.min(W - 1, b.x1), y1 = Math.min(H - 1, b.y1);
  if (x0 > x1 || y0 > y1) return false;
  const S = (x, y) => sum[y * (W + 1) + x];
  return S(x1 + 1, y1 + 1) - S(x0, y1 + 1) - S(x1 + 1, y0) + S(x0, y0) > 0;
};
const fits = (box) => box.x0 >= ZONE.x0 && box.y0 >= ZONE.y0 && box.x1 <= ZONE.x1 && box.y1 <= ZONE.y1 && !anyBlocked(grow(box, GAP));
const shift = (box, dx, dy) => ({ x0: box.x0 + dx, y0: box.y0 + dy, x1: box.x1 + dx, y1: box.y1 + dy });

/** 가축 집 문 가까이 축사 터 (7×6) */
function barnLotNear(door, houseBox) {
  let best = null, bestD = Infinity;
  for (let oy = -14; oy <= 14; oy++) for (let ox = -14; ox <= 14; ox++) {
    const lot = { x0: door[0] + ox, y0: door[1] + oy, x1: door[0] + ox + BARN_W - 1, y1: door[1] + oy + BARN_H - 1 };
    if (!fits(lot) || touches(grow(lot, GAP), houseBox)) continue;
    const d = Math.hypot(lot.x0 + BARN_W / 2 - door[0], lot.y0 + BARN_H / 2 - door[1]);
    if (d < bestD) { bestD = d; best = lot; }
  }
  return best;
}
// 주인공 집(그대로 둔다)의 축사 터
rebuildSum();
for (const b of buildings.filter((b) => b.keep && LIVESTOCK.has(b.name))) {
  const lot = barnLotNear(b.door, b.fp);
  if (!lot) throw new Error('축사 터 없음: ' + b.name);
  mark(lot); reserved.push({ kind: 'barn', box: lot, b }); rebuildSum();
}

const movers = buildings.filter((b) => !b.keep).sort((a, c) => {
  const area = (b) => (b.fp.x1 - b.fp.x0 + 1) * (b.fp.y1 - b.fp.y0 + 1);
  return area(c) - area(a) || a.o.id - c.o.id;
});
const failed = [];
for (const b of movers) {
  const w = b.fp.x1 - b.fp.x0, h = b.fp.y1 - b.fp.y0;
  const cand = [];
  for (let y = ZONE.y0; y + h <= ZONE.y1; y++) for (let x = ZONE.x0; x + w <= ZONE.x1; x++) {
    const box = { x0: x, y0: y, x1: x + w, y1: y + h };
    if (!fits(box)) continue;
    cand.push({ box, d: Math.hypot(x + w / 2 - CENTER[0], y + h / 2 - CENTER[1]) });
  }
  cand.sort((a, c) => a.d - c.d);
  let done = false;
  for (const { box } of cand) {
    const dx = box.x0 - b.fp.x0, dy = box.y0 - b.fp.y0;
    const door = [b.door[0] + dx, b.door[1] + dy];
    const extras = [];
    if (b.name === HIDEOUT) {
      const f = { x0: door[0] + FALLOW.dx, y0: door[1] + FALLOW.dy, x1: door[0] + FALLOW.dx + FALLOW.w - 1, y1: door[1] + FALLOW.dy + FALLOW.h - 1 };
      if (!(f.x0 >= ZONE.x0 && f.y0 >= ZONE.y0 && f.x1 <= ZONE.x1 && f.y1 <= ZONE.y1) || anyBlocked(grow(f, 1))) continue;
      extras.push({ kind: 'fallow', box: f });
    }
    if (LIVESTOCK.has(b.name)) {
      mark(box); rebuildSum();
      const lot = barnLotNear(door, box);
      mark(box, 0); rebuildSum();
      if (!lot) continue;
      extras.push({ kind: 'barn', box: lot });
    }
    b.at = [dx, dy];
    mark(box); reserved.push({ kind: 'house', box, b });
    for (const e of extras) { mark(e.box); reserved.push({ ...e, b }); }
    rebuildSum();
    done = true;
    break;
  }
  if (!done) failed.push(b.name);
}
console.log(`옮길 건물 ${movers.length}채, 자리 못 찾은 건물 ${failed.length}채${failed.length ? ': ' + failed.join(', ') : ''}`);
if (failed.length) process.exit(1);
for (const b of buildings) {
  const [dx, dy] = b.at;
  console.log(`  ${b.name.padEnd(8, ' ')} 문 (${b.door[0]},${b.door[1]}) → (${b.door[0] + dx},${b.door[1] + dy})${b.keep ? ' (그대로)' : ''}`);
}
for (const r of reserved.filter((r) => r.kind !== 'house')) console.log(`  ${r.kind === 'barn' ? '축사 터' : '버려진 밭 터'} ${r.b.name}: (${r.box.x0},${r.box.y0})~(${r.box.x1},${r.box.y1})`);
if (dry) process.exit(0);

// ───────── 지우기 ─────────
// 팻말 그림은 모두 지운다 (스크립트가 다시 세운다)
for (let i = 0; i < W * H; i++) if (SIGN_GIDS.has(PROPS[i])) PROPS[i] = 0;
// 옮길 건물의 옛 그림·소품
const saved = new Map();
for (const b of buildings.filter((b) => !b.keep)) {
  saved.set(b, { cells: b.cells.map((c) => [c, STRUCT[c]]), props: b.props.map((c) => [c, PROPS[c]]) });
  for (const c of b.cells) STRUCT[c] = 0;
  for (const c of b.props) PROPS[c] = 0;
}
// 생활권 밖 빈 건물 자리: 둘레 3칸까지 뜰·소품·나무·밑동을 걷는다
const vacated = new Set();
for (const b of buildings.filter((b) => !b.keep && !inZone(b.box.x0, b.box.y0))) {
  for (const c of rectCells(grow(b.fp, 3))) {
    const x = c % W, y = (c / W) | 0;
    if (inZone(x, y) || inKeep(x, y)) continue;
    vacated.add(c);
    COURT[c] = 0; PROPS[c] = 0; COLL[c] = 0; DIRT[c] = 0;
  }
}
const vacatedTrees = clearTrees(vacated);
// 생활권 안: 광장·장터·밭이 아닌 흙길·뜰은 다 걷고 새로 깐다
for (let y = ZONE.y0; y <= ZONE.y1; y++) for (let x = ZONE.x0; x <= ZONE.x1; x++) {
  if (inKeep(x, y)) continue;
  const i = I(x, y);
  if (KEEP_CELLS().has(i)) continue;
  DIRT[i] = 0; COURT[i] = 0;
}
function KEEP_CELLS() {
  if (!KEEP_CELLS.set) {
    KEEP_CELLS.set = new Set();
    for (const r of reserved.filter((r) => r.kind === 'house' && r.b.keep)) {
      // 그대로 둔 건물 바닥의 흙길·뜰(문 앞 마당)은 남긴다
      for (const c of rectCells(r.box)) if (!STRUCT[c]) KEEP_CELLS.set.add(c);
    }
  }
  return KEEP_CELLS.set;
}

// ───────── 놓기 ─────────
const footprint = new Set(), lots = new Set();
for (const r of reserved) {
  for (const c of rectCells(r.box)) (r.kind === 'house' ? footprint : lots).add(c);
}
for (const b of buildings.filter((b) => !b.keep)) {
  const [dx, dy] = b.at, s = saved.get(b);
  for (const c of rectCells(shift(b.fp, dx, dy))) { PROPS[c] = 0; DIRT[c] = 0; COURT[c] = 0; }
  for (const [c, g] of s.cells) STRUCT[I((c % W) + dx, ((c / W) | 0) + dy)] = g;
  for (const [c, g] of s.props) PROPS[I((c % W) + dx, ((c / W) | 0) + dy)] = g;
}
// 축사 터·버려진 밭 터는 빈 풀밭
for (const c of lots) { DIRT[c] = 0; COURT[c] = 0; PROPS[c] = 0; }

// ───────── 흙길 ─────────
const dirtHist = new Map();
for (const g of DIRT) if (g) dirtHist.set(g, (dirtHist.get(g) ?? 0) + 1);
const ROAD_GID = [...dirtHist].sort((a, b) => b[1] - a[1])[0][0];
const isWalkway = (i) => DIRT[i] > 0 || COURT[i] > 0;
const roadable = (x, y) => {
  if (!inMap(x, y)) return false;
  const i = I(x, y);
  return !WATER[i] && !STRUCT[i] && !footprint.has(i) && !lots.has(i) && !inField(x, y) && !(PROPS[i] && inKeep(x, y));
};
const paint = (x, y) => { const i = I(x, y); if (roadable(x, y) && !COURT[i]) { DIRT[i] = ROAD_GID; PROPS[i] = 0; } };
// 1) 건물 둘레 2칸 (문 앞 칸 포함), 축사 터 둘레 1칸
for (const r of reserved) {
  const m = r.kind === 'house' ? 2 : r.kind === 'barn' ? 1 : 0;
  if (!m) continue;
  for (const c of rectCells(grow(r.box, m))) { const x = c % W, y = (c / W) | 0; if (!inKeep(x, y)) paint(x, y); }
}
for (const b of buildings) { const [dx, dy] = b.at; paint(b.door[0] + dx, b.door[1] + dy + 1); }
// 2) 떨어진 길 조각을 광장까지 잇는다 (흙길 1, 풀밭 3의 값으로 가장 싼 길)
function connectAll() {
  for (let round = 0; round < 200; round++) {
    const comp = new Int32Array(W * H).fill(-1);
    let id = 0, mainId = -1;
    const sizes = [];
    for (let i = 0; i < W * H; i++) {
      if (!isWalkway(i) || comp[i] >= 0) continue;
      const q = [i]; comp[i] = id;
      for (let k = 0; k < q.length; k++) {
        const c = q[k], cx = c % W, cy = (c / W) | 0;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + ox, ny = cy + oy;
          if (!inMap(nx, ny)) continue;
          const n = I(nx, ny);
          if (comp[n] < 0 && isWalkway(n) && !STRUCT[n]) { comp[n] = id; q.push(n); }
        }
      }
      if (q.includes(I(square.x, square.y))) mainId = id;
      sizes.push(q.length);
      id++;
    }
    const orphans = sizes.map((s, k) => k).filter((k) => k !== mainId && sizes[k] >= 3);
    if (!orphans.length) return round;
    // 가장 가까운 조각 하나를 본줄기에 잇는다: 본줄기에서 다익스트라
    const dist = new Float64Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1);
    const heap = [];
    const push = (i, d) => { heap.push([d, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    for (let i = 0; i < W * H; i++) if (comp[i] === mainId) { dist[i] = 0; push(i, 0); }
    let hit = -1;
    while (heap.length) {
      const [d, c] = pop();
      if (d > dist[c]) continue;
      if (comp[c] >= 0 && comp[c] !== mainId && orphans.includes(comp[c])) { hit = c; break; }
      const cx = c % W, cy = (c / W) | 0;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ox, ny = cy + oy;
        if (!inMap(nx, ny)) continue;
        const n = I(nx, ny);
        const walk = isWalkway(n) && !STRUCT[n];
        if (!walk && !roadable(nx, ny)) continue;
        const nd = d + (walk ? 1 : 3) + (TREE_LAYERS.some((l) => L[l][n]) ? 2 : 0);
        if (nd < dist[n]) { dist[n] = nd; prev[n] = c; push(n, nd); }
      }
    }
    if (hit < 0) { console.log(`  길을 이을 수 없는 조각 ${orphans.length}개`); return round; }
    for (let c = prev[hit]; c >= 0 && comp[c] !== mainId; c = prev[c]) {
      const x = c % W, y = (c / W) | 0;
      paint(x, y);
      if (roadable(x + 1, y)) paint(x + 1, y); // 폭 2칸
    }
  }
  return -1;
}
const rounds = connectAll();

// ───────── 겹친 나무·소품 걷기 ─────────
const clearSet = new Set();
for (const r of reserved) for (const c of rectCells(grow(r.box, r.kind === 'house' ? GAP : 1))) clearSet.add(c);
for (let i = 0; i < W * H; i++) if (DIRT[i] && inZone(i % W, (i / W) | 0)) clearSet.add(i);
const zoneTrees = clearTrees(clearSet);
// 새 길·골목 위 소품(옮긴 건물 소품·광장·장터·밭 울타리 제외)
const movedProps = new Set();
for (const b of buildings.filter((b) => !b.keep)) { const [dx, dy] = b.at; for (const c of b.props) movedProps.add(I((c % W) + dx, ((c / W) | 0) + dy)); }
let propsCleared = 0;
for (const c of clearSet) {
  const x = c % W, y = (c / W) | 0;
  if (PROPS[c] && !movedProps.has(c) && !inKeep(x, y) && !KEEP_CELLS().has(c)) { PROPS[c] = 0; propsCleared++; }
}
// 문 점 옮기기
for (const b of buildings.filter((b) => !b.keep)) {
  const [dx, dy] = b.at;
  const list = [b.o, ...(extraObjects[b.name] ?? [])];
  for (const o of list) {
    src = src.replace(new RegExp(`(<object id="${o.id}" name="[^"]*" type="[^"]*" x=")([0-9.]+)(" y=")([0-9.]+)(")`), (_, a, x, c, y, e) => `${a}${+x + dx * T}${c}${+y + dy * T}${e}`);
  }
}

// ───────── 저장 ─────────
for (const name of Object.keys(L)) {
  const re = new RegExp(`(<layer id="[0-9]+" name="${name}"[^>]*><data encoding="csv">)([^]*?)(</data>)`);
  src = src.replace(re, (_, open, body, close) => { let i = 0; return open + body.replace(/[0-9]+/g, () => String(L[name][i++])) + close; });
}
writeFileSync(TMX, src);
console.log(`흙길 칸 그림 ${ROAD_GID}, 길 잇기 ${rounds}번, 나무 지움: 빈 자리 ${vacatedTrees}그루 · 생활권 ${zoneTrees}그루, 소품 ${propsCleared}칸 걷음`);
console.log('저장했다. 이어서: remove-overlapping-trees → place-shop-hours → place-signposts → build-paper-map');
