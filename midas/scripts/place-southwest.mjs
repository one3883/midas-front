// 남서 지역(네 계절 땅)을 광장마을 tmx에 새긴다. 사용: node scripts/place-southwest.mjs [--dry]
//
// 칸 종류는 scripts/southwest-cells.txt(확정한 밑그림에서 뽑은 자료, docs/southwest.md)가 정한다. 왼쪽 위 칸이 (0, 102)이다.
//   . 걷는 땅   = 길   T 숲   # 절벽·돌벽   D 잠긴 돌문   o 바위·기둥·팻말   빈칸 = 성벽 마을 자리(건드리지 않는다)
// 화면은 render/southwest.ts가 따로 그리므로 여기 찍는 타일은 칸 종류만 뜻한다.
// 옛 구릉의 단풍나무 군락·그늘·집터·고원 나무집·남문 밖 나무꾼 집(안쪽 방까지)은 지우고, 채집물은 가까운 빈자리로 옮긴다. 단풍나무는 여섯 그루만 옮겨 심는다.
// 여러 번 돌려도 결과가 같다. 순서: … → place-mana-town → place-southwest → build-paper-map
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAVES, STONE_GATES } from '../src/game/map/southwestPlan.ts';

const here = dirname(fileURLToPath(import.meta.url));
const TMX = join(here, '..', '..', '등잔주-Tiled', '등잔주-광장마을.tmx');
const dry = process.argv.includes('--dry');
let src = readFileSync(TMX, 'utf8');
const W = Number(src.match(/<map\b[^>]*\bwidth="(\d+)"/)[1]), Y0 = 102, OUTDOOR = 240;
const rows = readFileSync(join(here, 'southwest-cells.txt'), 'utf8').replace(/\r/g, '').split('\n').filter((r) => r.length);
if (rows.length !== OUTDOOR - Y0 || rows.some((r) => r.length !== 179)) throw new Error('southwest-cells.txt의 크기가 179×138이 아니다');
/** 성벽 바로 밑 띠: 옛 집터와 길 조각을 걷어내고 풀밭으로 둔다 */
const STRIPS = [[73, 184, 26, 4], [104, 184, 24, 4], [147, 184, 28, 4]];
const within = ([ax, ay, w, h], x, y) => x >= ax && y >= ay && x < ax + w && y < ay + h;
/** 새로 새기는 칸의 글자. 남의 자리면 null */
const cell = (x, y) => (STRIPS.some((r) => within(r, x, y)) ? '.' : y >= Y0 && y < OUTDOOR && x >= 0 && x < 179 && rows[y - Y0][x] !== ' ' ? rows[y - Y0][x] : null);

const LAYER = /(<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">)([^]*?)(<\/data>)/g;
const L = {};
for (const m of src.matchAll(LAYER)) L[m[2]] = m[3].trim().split(/[^0-9]+/).map(Number);
const I = (x, y) => y * W + x;
const GRASS = 70105, MARK = 36469;
const GROUND = '초지', WATER = '미다스 강과 강기슭', DIRT = '흙길', COURT = '광장과 뜰', FIELD = '경작지', BUILDING = '건물과 풍차', PROP = '울타리·우물·장터', TRUNK = '충돌';
const LAYER_OF = { '=': DIRT, T: TRUNK, '#': BUILDING, D: BUILDING, o: PROP };

// ───────── 표식 ─────────
const GROUP = /(<objectgroup id="11" name="장소와 출입구"[^>]*>)([^]*?)(<\/objectgroup>)/;
const objects = src.match(GROUP)[2].split(/\r?\n/).filter((l) => l.includes('<object ')).map((line) => {
  const [, id, name, type, x, y] = line.match(/<object id="([0-9]+)" name="([^"]*)" type="([^"]*)" x="([0-9.]+)" y="([0-9.]+)"/);
  return { line, id: +id, name, type, x: Math.floor(+x / 8), y: Math.floor(+y / 8) };
});
const rectOf = (o) => { const [, w, h] = o.line.match(/width="([0-9.]+)" height="([0-9.]+)"/); return { w: +w / 8, h: +h / 8 }; };
const NODES = new Set(['loggingTree', 'oreNode', 'herbNode', 'flowerNode', 'fiberNode']);
const MAPLES = 6;
/** 자리를 옮기는 표식 */
const MOVED = { '서쪽 교역로': [0, 218], '남쪽 농지길': [162, 239], '무덤 터': [122, 191] };
/** 길 팻말을 다시 세울 곳 (가장 가까운 빈자리에 선다) */
const SIGN_AT = { '갈림길 팻말 2': [16, 213], '갈림길 팻말 3': [31, 105] };

const bases = new Map(objects.filter((o) => o.type === 'bigTreeBase').map((o) => [o.name, o]));
const crownId = (o) => o.name.split(':')[3];
const inHere = (o) => cell(o.x, o.y) !== null;
const maples = objects.filter((o) => o.type === 'bigTree' && o.name.startsWith('maple') && bases.has(crownId(o))).sort((a, b) => +crownId(a) - +crownId(b));
const keepTree = new Set(maples.slice(0, MAPLES).map(crownId));
const allMaple = new Set(objects.filter((o) => o.type === 'bigTree' && o.name.startsWith('maple')).map(crownId));
/** 없앤 집: 문·지붕 그늘·실내 방 표식을 모두 지운다 */
const goneHouse = (o) => o.name.startsWith('나무꾼 집') || o.name.startsWith('고원 나무집');
const HUT = [186, 201, 11, 8];
const kept = [], moving = [], trees = [];
let gone = 0;
for (const o of objects) {
  if (o.type === 'lot') gone++;
  else if (o.type === 'bigTree' || o.type === 'bigTreeBase') {
    const id = o.type === 'bigTree' ? crownId(o) : o.name;
    if (keepTree.has(id)) { kept.push(o); if (o.type === 'bigTreeBase') trees.push(o); }
    else if (allMaple.has(id) || inHere(o)) gone++;
    else kept.push(o);
  } else if ((o.type === 'walk' && inHere(o)) || goneHouse(o)) gone++;
  else { kept.push(o); if (NODES.has(o.type) && inHere(o)) moving.push(o); }
}
const shift = (o, x, y) => {
  o.line = o.line.replace(/ x="([0-9.]+)" y="([0-9.]+)"/, (_, a, b) => ` x="${+a + (x - o.x) * 8}" y="${+b + (y - o.y) * 8}"`);
  [o.x, o.y] = [x, y];
};
// 구역 밖에 선 단풍나무 밑동도 비운다 (군락은 통째로 없앴다)
for (const o of objects) if (o.type === 'bigTreeBase' && allMaple.has(o.name)) { const { w, h } = rectOf(o); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const n of [PROP, BUILDING, TRUNK]) L[n][I(o.x + x, o.y + y)] = 0; }

// ───────── 땅 새기기 ─────────
for (const o of objects) if (o.type === 'warp' && goneHouse(o)) { const { w, h } = rectOf(o); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const n in L) L[n][I(o.x + x, o.y + y)] = 0; }
if (objects.some((o) => o.type === 'door' && o.name === '나무꾼 집')) for (let y = 0; y < HUT[3]; y++) for (let x = 0; x < HUT[2]; x++) {
  for (const n in L) L[n][I(HUT[0] + x, HUT[1] + y)] = 0;
  L[GROUND][I(HUT[0] + x, HUT[1] + y)] = GRASS;
}
for (let y = Y0; y < OUTDOOR; y++) for (let x = 0; x < 179; x++) {
  const c = cell(x, y);
  if (c === null) continue;
  for (const n in L) L[n][I(x, y)] = 0;
  L[GROUND][I(x, y)] = GRASS;
  if (LAYER_OF[c]) L[LAYER_OF[c]][I(x, y)] = MARK;
}

// ───────── 잠긴 문을 지나지 않고 걸어 닿는 곳 ─────────
const walks = new Set();
for (const o of kept) if (o.type === 'walk') { const { w, h } = rectOf(o); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) walks.add(I(o.x + x, o.y + y)); }
const open = (i) => !L[WATER][i] && ((!L[BUILDING][i] && !L[PROP][i]) || walks.has(i)) && !L[TRUNK][i];
const reach = new Set([I(137, 190)]);
for (const i of reach) for (const n of [i + 1, i - 1, i + W, i - W]) if (n >= 0 && n < OUTDOOR * W && Math.abs((n % W) - (i % W)) < 2 && open(n)) reach.add(n);
for (const [name, x, y] of [['서쪽 출구', 0, 218], ['남쪽 출구', 162, 239], ['북서 길', 26, 101], ['북서 길', 42, 101], ['동쪽 길', 180, 215], ['남문 안', 137, 176]]) if (!reach.has(I(x, y))) throw new Error(`${name} (${x}, ${y})에 남문에서 걸어서 닿지 못한다`);

// ───────── 옮기기 ─────────
const noise = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const spots = [];
/** 벌목 나무가 (x, y)에 서면 잎이 동굴·돌문·경고판을 가리거나 문 앞을 막는가. 나무 그림은 밑동에서 위로 여섯 칸, 옆으로 두 칸이다 */
const hides = (x, y) => CAVES.some(([cx, cy]) => x >= cx - 3 && x <= cx + 3 && y >= cy && y <= cy + 7)
  || STONE_GATES.some(({ gate: [gx, gy], sign: [sx, sy] }) => (x >= gx - 3 && x <= gx + 6 && y >= gy - 5 && y <= gy + 6) || (x >= sx - 3 && x <= sx + 5 && y >= sy && y <= sy + 6));
/** (fx, fy)에서 가까운, 둘레 한 칸까지 비어 있는 w칸 너비 빈자리. 둘레가 비어 있으므로 무엇을 세워도 길이 끊기지 않는다 */
function nearest(fx, fy, w, gap, loose, wall = false, tree = false) {
  const fits = (x, y) => {
    if (tree && hides(x, y)) return false;
    if (cell(x, y) !== '.' || spots.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) < gap)) return false;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= w; a++) if (cell(x + a, y + b) !== '.' || !reach.has(I(x + a, y + b))) return false;
    // 광맥은 절벽 밑이나 바위 곁에 드러난다
    return !wall || [[-2, 0], [w + 1, 0], [0, -2], [0, 2]].some(([a, b]) => cell(x + a, y + b) === '#');
  };
  let best = fits(fx, fy) ? [fx, fy] : null, bestD = best ? 0 : Infinity; // 이미 맞는 자리면 그대로 둔다 (다시 돌려도 같은 결과)
  for (let y = Y0 + 1; y < OUTDOOR - 2 && bestD > 0; y++) for (let x = 1; x < 177; x++) {
    const d = Math.hypot(x - fx, y - fy) + noise(x, y) * loose;
    if (d < bestD && fits(x, y)) { best = [x, y]; bestD = d; }
  }
  if (!best) throw new Error(`(${fx}, ${fy}) 가까이에 빈자리가 없다`);
  spots.push(best);
  return best;
}
for (const o of kept) if (MOVED[o.name] && ['exit', 'grave'].includes(o.type)) { shift(o, ...MOVED[o.name]); spots.push(MOVED[o.name]); }
for (const o of kept) if (o.type === 'sign' && inHere(o)) {
  if (SIGN_AT[o.name]) shift(o, ...nearest(...SIGN_AT[o.name], 2, 1, 0));
  spots.push([o.x, o.y], [o.x + 1, o.y]);
  for (const a of [0, 1]) { if (cell(o.x + a, o.y) !== '.') throw new Error(`${o.name}이 빈 땅에 서 있지 않다`); L[PROP][I(o.x + a, o.y)] = MARK; }
}
// 단풍나무: 너른 풀밭에 흩어 심는다. 표식의 밑동 네모를 두 칸으로 맞춘다
const GROVE = [[112, 206], [148, 196], [58, 224], [104, 193], [172, 199], [20, 107]];
trees.forEach((o, k) => {
  const crown = kept.find((c) => c.type === 'bigTree' && crownId(c) === o.name), { h } = rectOf(crown), [x, y] = nearest(...GROVE[k], 2, 5, 4);
  shift(o, x, y);
  o.line = o.line.replace(/ x="[0-9.]+" y="[0-9.]+" width="[0-9.]+" height="[0-9.]+"/, ` x="${x * 8}" y="${y * 8}" width="16" height="8"`);
  crown.line = crown.line.replace(/ x="[0-9.]+" y="[0-9.]+"/, ` x="${x * 8 - 4}" y="${(y + 1 - h) * 8}"`);
  for (const a of [0, 1]) L[TRUNK][I(x + a, y)] = MARK;
});
const count = {};
for (const o of moving.sort((a, b) => a.id - b.id)) {
  shift(o, ...nearest(o.x, o.y, 1, 4, 12, o.type === 'oreNode', o.type === 'loggingTree'));
  if (o.type === 'loggingTree' || o.type === 'oreNode') L[TRUNK][I(o.x, o.y)] = MARK;
  count[`${o.type} ${o.name}`] = (count[`${o.type} ${o.name}`] ?? 0) + 1;
}
console.log(`남문에서 닿는 야외 ${reach.size}칸, 지운 표식 ${gone}개, 단풍나무 ${trees.length}그루, 옮긴 것 ${JSON.stringify(count)}`);
if (dry) process.exit(0);

const eol = src.includes('\r\n') ? '\r\n' : '\n';
src = src.replace(GROUP, (_, head, __, close) => `${head}${eol}${kept.map((o) => o.line).join(eol)}${eol}${close}`);
src = src.replace(LAYER, (_, head, name, body, close) => { let k = 0; return head + body.replace(/[0-9]+/g, () => String(L[name][k++])) + close; });
writeFileSync(TMX, src);
console.log('저장했다.');
