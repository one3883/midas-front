// 엠버리 성벽 마을을 광장마을 tmx에 새긴다. 사용: node scripts/place-mana-town.mjs [--dry]
//
// 배치는 src/game/map/townPlan.ts, 건물 그림은 src/game/render/manaTown.ts와 mana-seed/place/*.png(먼저 npm run mana)가 정한다.
// 새 성벽 둘레(townPlan.ts PLAN_AREA)의 모든 층과 표식을 비우고 다시 쓴다. 화면은 Mana Seed가 그리므로 여기 찍는 타일은 칸 종류(벽·길·물)만 뜻한다.
// 막는 칸 = 그림이 절반 넘게 덮은 칸. 걸어서 닿지 못하는 작은 틈도 막는다.
// 성 밖 것(벌목 나무·광맥·약초·꽃·섬유·큰 나무)이 새 성벽 자리에 있으면 같은 지대의 가까운 빈자리로 옮긴다.
// 여러 번 돌려도 결과가 같다. 순서: build-walled-town → remove-overlapping-trees → place-signposts → place-shop-hours → place-mana-town → build-paper-map
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import {
  CLIFF_H, CLIFF_SIDE, OTHER_DOORS, PIER, PLAN_AREA, PLAN_CLIFFS, PLAN_DISTRICT, PLAN_FIELDS, PLAN_GATEWAY, PLAN_HOURS, PLAN_HOUSES, PLAN_LIBRARY, PLAN_MARKS, PLAN_NODES, PLAN_RECTS, PLAN_STEPS, PLAN_WALLS,
  STONE_BRIDGE, planRoad, planWater,
} from '../src/game/map/townPlan.ts';
import { NEW_ROOMS, solidCells } from '../src/game/map/roomPlan.ts';
import { ROOM_CUTS } from '../src/game/render/manaRooms.ts';
import { propCells } from '../src/game/map/townProps.ts';
import { BIGS, bigFile, MANA_HOUSES } from '../src/game/render/manaTown.ts';

const here = dirname(fileURLToPath(import.meta.url));
const TMX = join(here, '..', '..', '등잔주-Tiled', '등잔주-광장마을.tmx'), ART = join(here, '..', 'mana-seed', 'place');
const dry = process.argv.includes('--dry');
let src = readFileSync(TMX, 'utf8');
const W = Number(src.match(/<map\b[^>]*\bwidth="(\d+)"/)[1]), OUTDOOR = 240, OLD_TOWN = [100, 68, 104, 100];
const LAYER = /(<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">)([^]*?)(<\/data>)/g;
const L = {};
for (const m of src.matchAll(LAYER)) L[m[2]] = m[3].trim().split(/[^0-9]+/).map(Number);
const I = (x, y) => y * W + x;
const within = ([ax, ay, w, h], x, y) => x >= ax && y >= ay && x < ax + w && y < ay + h;
const inArea = (x, y) => PLAN_AREA.some((r) => within(r, x, y));
/** 칸 종류를 뜻하는 타일: 풀밭과, 성곽마을 지형 시트의 첫 칸 */
const GRASS = 70105, MARK = 36469;
const GROUND = '초지', WATER = '미다스 강과 강기슭', DIRT = '흙길', COURT = '광장과 뜰', FIELD = '경작지', BUILDING = '건물과 풍차', PROP = '울타리·우물·장터', TRUNK = '충돌';

// ───────── 표식 읽기 ─────────
const GROUP = /(<objectgroup id="11" name="장소와 출입구"[^>]*>)([^]*?)(<\/objectgroup>)/;
const objects = src.match(GROUP)[2].split(/\r?\n/).filter((l) => l.includes('<object ')).map((line) => {
  const [, id, name, type, x, y] = line.match(/<object id="([0-9]+)" name="([^"]*)" type="([^"]*)" x="([0-9.]+)" y="([0-9.]+)"/);
  return { line, id: +id, name, type, x: Math.floor(+x / 8), y: Math.floor(+y / 8) };
});
const WILD_NODES = new Set(['loggingTree', 'oreNode', 'herbNode', 'flowerNode', 'berryNode', 'fiberNode', 'bigTree', 'bigTreeBase']);
const OURS = new Set([...PLAN_MARKS.filter(([, t]) => t !== 'sign' && t !== 'lake').map(([, t]) => t), 'hours', 'boulder', 'grassNode', 'berryNode', ...PLAN_RECTS.map(([, t]) => t)]);
const planted = new Set(PLAN_NODES.flatMap(([t, n, at]) => at.map(([x, y]) => `${t}:${n}:${x},${y}`)));
const doorNames = new Set([...PLAN_HOUSES.map((h) => h.name), ...OTHER_DOORS.map(([n]) => n)]);
const rectOf = (o) => { const [, w, h] = o.line.match(/width="([0-9.]+)" height="([0-9.]+)"/); return { w: +w, h: +h }; };
// 남문 밖 새 길을 덮는 큰 나무는 그늘까지 통째로 옮겨 심는다 [수관 네모(칸), 나무 번호]
const onRoad = objects.filter((o) => o.type === 'bigTree' && o.y >= 180 && o.y < 200).map((o) => ({ r: [o.x, o.y, rectOf(o).w / 8, Math.ceil(rectOf(o).h / 8)], id: o.name.split(':')[3] }))
  .filter(({ r }) => { for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) if (planRoad(x, y)) return true; return false; });
const gone = [], moving = [], kept = [];
for (const o of objects) {
  const ours = OURS.has(o.type) || o.name === 'homeTree' || (o.type === 'door' && doorNames.has(o.name)) || (o.type === 'cabinDoor' && o.name === PLAN_LIBRARY.name) || (o.type === 'lake' && o.name === '해자') || (o.type === 'sign' && o.name === '갈림길 팻말 1') || planted.has(`${o.type}:${o.name}:${o.x},${o.y}`);
  if (ours) gone.push(o);
  else if (o.type === 'crematorium') { // 성 밖 소각로는 보온석 창고 지하로 옮겼다 (2026-12-27). 돌 화덕이 막던 칸을 비운다
    gone.push(o);
    for (const n in L) if (n !== GROUND) for (let y = o.y - 4; y < o.y; y++) for (let x = o.x - 1; x <= o.x + 1; x++) L[n][I(x, y)] = 0;
  }
  else if (o.type === 'bigTreeBase' && onRoad.some((t) => t.id === o.name)) { moving.push(o); kept.push(o); }
  else if (o.type === 'walk' && o.name === '나무 그늘' && onRoad.some((t) => within(t.r, o.x, o.y))) gone.push(o);
  else if (o.y >= OUTDOOR || !inArea(o.x, o.y) || (o.type === 'bigTree')) kept.push(o);
  else if (WILD_NODES.has(o.type) && !(within(OLD_TOWN, o.x, o.y) && o.type !== 'bigTreeBase' && o.type !== 'oreNode')) { moving.push(o); kept.push(o); }
  else if (o.type === 'walk' || WILD_NODES.has(o.type)) gone.push(o);
  else throw new Error(`새 마을 자리에 모르는 표식이 있다: ${o.type} ${o.name} (${o.x}, ${o.y})`);
}
// 옛 팻말 그림(2×2)도 지운다: 갈림길 팻말 1
const oldSign = objects.find((o) => o.name === '갈림길 팻말 1');
for (let y = oldSign.y - 1; y <= oldSign.y; y++) for (let x = oldSign.x; x <= oldSign.x + 1; x++) L[PROP][I(x, y)] = 0;
// 큰 나무의 밑동 칸 타일은 옮겨 심으려고 적어 둔다
for (const o of moving) if (o.type === 'bigTreeBase') {
  const { w, h } = rectOf(o);
  o.cells = [];
  for (let y = 0; y < h / 8; y++) for (let x = 0; x < w / 8; x++) for (const n of [PROP, BUILDING, TRUNK]) { const g = L[n][I(o.x + x, o.y + y)]; if (g) o.cells.push([n, x, y, g]); }
}

// ───────── 비우고 땅 깔기 ─────────
for (const [ax, ay, w, h] of PLAN_AREA) for (let y = ay; y < ay + h; y++) for (let x = ax; x < ax + w; x++) {
  for (const n in L) L[n][I(x, y)] = 0;
  L[GROUND][I(x, y)] = GRASS;
}
for (const { r: [ax, ay, w, h] } of onRoad) for (let y = ay; y < ay + h; y++) for (let x = ax; x < ax + w; x++) for (const n of [PROP, BUILDING, TRUNK]) L[n][I(x, y)] = 0;
for (let y = 60; y < 200; y++) for (let x = 68; x < 210; x++) { // 남문 밖 길은 비운 땅 바깥으로도 나간다
  const road = planRoad(x, y), i = I(x, y);
  if (road && y >= 184) L[PROP][i] = 0; // 길에 놓여 있던 덤불
  if (!road || (!inArea(x, y) && (L[WATER][i] || L[BUILDING][i] || L[PROP][i] || L[TRUNK][i]))) continue;
  L[road === 'stone' ? COURT : DIRT][i] = MARK;
}
for (const [ax, ay, w, h] of PLAN_FIELDS) for (let y = ay; y < ay + h; y++) for (let x = ax; x < ax + w; x++) { L[DIRT][I(x, y)] = L[COURT][I(x, y)] = 0; L[FIELD][I(x, y)] = MARK; }
const put = ([ax, ay, w, h], layer) => { for (let y = ay; y < ay + h; y++) for (let x = ax; x < ax + w; x++) L[layer][I(x, y)] = MARK; };
put(PLAN_GATEWAY, COURT);
for (const [x0, x1, y0] of PLAN_CLIFFS) for (let y = y0; y < y0 + CLIFF_H; y++) for (let x = x0; x < x1; x++) if (!planWater(x, y)) L[PROP][I(x, y)] = MARK;
put([CLIFF_SIDE[0], CLIFF_SIDE[1], 1, CLIFF_SIDE[2]], PROP);
for (const r of PLAN_STEPS) put(r, COURT);
for (let y = 60; y < 184; y++) for (let x = 68; x < 208; x++) if (planWater(x, y)) L[WATER][I(x, y)] = MARK;
put(STONE_BRIDGE, COURT);
put(PIER, DIRT);
for (const r of PLAN_WALLS) put(r, PROP);

// ───────── 건물: 그림이 절반 넘게 덮은 칸 ─────────
const WALLED = new Set(['northWall', 'southWest', 'southEast', 'sideTower', 'southTower', 'sideWall', 'gate']); // PLAN_WALLS가 막는다
const PROPS = /^(manor.|basin|garden)/;
const HOUSES = new Set([...PLAN_HOUSES, PLAN_LIBRARY, ...MANA_HOUSES].map((h) => h.name));
const owner = new Map(); // 칸 → 건물 번호
const built = [
  ...BIGS.filter((b) => b.depth !== 'floor' && !WALLED.has(b.name)).flatMap((b) => b.at.map(([x, y]) => ({ name: b.name, file: bigFile(b), x, y, open: b.open ?? [], door: b.door }))),
  ...MANA_HOUSES.map((h, k) => ({ name: h.name, file: `house${k}`, x: h.x - 0.5, bottom: h.y + 1, open: [], door: [h.x + h.door, h.y] })),
].filter((b) => b.name !== 'worldTree'); // 성 밖 큰 나무는 그대로 둔다
built.forEach((b, id) => {
  const file = join(ART, `${b.file}.png`);
  if (!existsSync(file)) throw new Error(`${b.file}.png가 없다. 먼저 npm run mana를 돌린다`);
  const img = PNG.sync.read(readFileSync(file)), top = b.y ?? b.bottom - img.height / 16;
  for (let y = Math.floor(top); y < top + img.height / 16; y++) for (let x = Math.floor(b.x); x < b.x + img.width / 16; x++) {
    if (b.open.some((r) => within(r, x - b.x, y - top)) || !inArea(x, y)) continue;
    let n = 0;
    for (let k = 0; k < 16; k++) {
      const px = Math.floor((x - b.x) * 16) + 2 + (k % 4) * 4, py = Math.floor((y - top) * 16) + 2 + (k >> 2) * 4;
      if (px >= 0 && py >= 0 && px < img.width && py < img.height && img.data[(py * img.width + px) * 4 + 3] > 99) n++;
    }
    // 뾰족한 지붕 꼭대기가 뒷길을 막지 않게, 집 그림 위 세 줄은 길 칸이면 막지 않는다. 지나는 사람은 지붕 뒤로 가린다
    if (HOUSES.has(b.name) && y < Math.floor(top) + 3 && planRoad(x, y)) continue;
    if (n >= 9 || (b.door && b.door[0] === x && b.door[1] === y)) owner.set(I(x, y), id);
  }
});
for (const [i, id] of owner) {
  // 게임은 이어진 구조물 덩어리를 한 건물로 묶으므로, 맞닿은 다른 건물과의 사이 칸은 소품으로 둔다
  const isDoor = built[id].door && I(...built[id].door) === i;
  const touches = [i + 1, i - 1, i + W, i - W].some((n) => owner.has(n) && owner.get(n) > id);
  L[PROPS.test(built[id].name) || (touches && !isDoor) ? PROP : BUILDING][i] = MARK;
  L[WATER][i] = 0;
}

// ───────── 표식 새로 쓰기 ─────────
const add = [], dot = (name, type, [x, y]) => add.push({ name, type, at: `x="${x * 8 + 4}" y="${y * 8 + 4}"><point/></object>` }), box = (name, type, [x, y, w, h]) => add.push({ name, type, at: `x="${x * 8}" y="${y * 8}" width="${w * 8}" height="${h * 8}"/>` });
for (const h of PLAN_HOUSES) dot(h.name, 'door', h.door);
for (const [n, d] of OTHER_DOORS) dot(n, 'door', d);
dot(PLAN_LIBRARY.name, 'cabinDoor', PLAN_LIBRARY.door); // 건물 번호 없는 문 (map.ts LIBRARY)
for (const [n, t, at] of PLAN_MARKS) dot(n, t, at);
for (const [n, t, r] of PLAN_RECTS) box(n, t, r);
for (const [n, at] of PLAN_HOURS) dot(`${n} 영업시간`, 'hours', at);
// 두 칸 너비 팻말과 우물은 소품으로 막는다. 우물은 표식 바로 위 칸이다 (map.ts villageWells)
for (const [x, y] of [...PLAN_HOURS.map(([, at]) => at), ...PLAN_MARKS.filter(([, t]) => t === 'board' || t === 'stable').map(([, , at]) => at)]) put([x, y - 1, 2, 2], PROP);
for (const [, t, [x, y]] of PLAN_MARKS) { if (t === 'well') put([x, y - 1, 1, 1], PROP); if (t === 'sign') put([x, y, 2, 1], PROP); }
const wrong = [];
// 소품·울타리·텃밭 (map/townProps.ts)
const layered = (c, layers) => layers.filter((k) => L[k][c]);
for (const [what, x, y, road] of propCells()) {
  const i = I(x, y);
  for (const k of layered(i, [WATER, FIELD, BUILDING, PROP, ...(road ? [] : [DIRT, COURT])])) wrong.push(`${what} (${x}, ${y})이 ${k} 위에 있다`);
  L[PROP][i] = MARK;
}
for (const [t, n, at] of PLAN_NODES) for (const [x, y] of at) {
  const i = I(x, y), cells = t === 'boulder' ? [i, i + 1] : [i];
  for (const c of cells) for (const k of [WATER, DIRT, COURT, FIELD, BUILDING, PROP]) if (L[k][c]) wrong.push(`${n} (${x}, ${y})이 ${k} 위에 있다`);
  if (t === 'loggingTree' || t === 'boulder') for (const c of cells) L[TRUNK][c] = MARK;
  dot(n, t, [x, y]);
}
if (wrong.length) throw new Error(wrong.join('\n'));

// ───────── 닿지 못하는 틈 막기 ─────────
const walks = new Set();
for (const o of kept) if (o.type === 'walk') { const { w, h } = rectOf(o); for (let y = 0; y < h / 8; y++) for (let x = 0; x < w / 8; x++) walks.add(I(o.x + x, o.y + y)); }
const open = (i) => !L[WATER][i] && ((!L[BUILDING][i] && !L[PROP][i]) || walks.has(i)) && !L[TRUNK][i];
const reach = new Set([I(137, 176)]);
for (const i of reach) for (const n of [i + 1, i - 1, i + W, i - W]) if (n >= 0 && n < OUTDOOR * W && open(n)) reach.add(n);
let sealed = 0;
for (let y = 66; y < 184; y++) for (let x = 68; x < 208; x++) if (open(I(x, y)) && !reach.has(I(x, y))) { L[PROP][I(x, y)] = MARK; sealed++; }
for (const [n, [x, y]] of [...PLAN_HOUSES.map((h) => [h.name, h.door]), ...OTHER_DOORS, [PLAN_LIBRARY.name, PLAN_LIBRARY.door]]) if (!reach.has(I(x, y + 1))) throw new Error(`${n} 문 앞 (${x}, ${y + 1})에 걸어서 닿지 못한다`);

// ───────── 성 밖 것 옮기기 ─────────
const districts = [...src.matchAll(/name="([^"]+)" type="district" x="([0-9.]+)" y="([0-9.]+)" width="([0-9.]+)" height="([0-9.]+)"/g)].map((m) => ({ name: m[1], r: m.slice(2, 6).map((v) => v / 8) }));
const zoneOf = (x, y) => districts.find((d) => d.name !== '성벽 마을' && within(d.r, x, y))?.name;
const spots = kept.filter((o) => WILD_NODES.has(o.type) && !moving.includes(o)).map((o) => [o.x, o.y]);
const reserved = kept.filter((o) => o.type === 'lot' || o.type === 'mine').map((o) => { const { w, h } = rectOf(o); return [o.x - 1, o.y - 1, w / 8 + 2, h / 8 + 2]; });
const vacant = (x, y) => { const i = I(x, y); return open(i) && reach.has(i) && !walks.has(i) && !L[DIRT][i] && !L[COURT][i] && !L[FIELD][i] && !inArea(x, y) && !reserved.some((r) => within(r, x, y)); };
const signs = [...PLAN_MARKS.filter(([, t]) => t === 'sign').map(([, , at]) => at), ...kept.filter((o) => o.type === 'sign').map((o) => [o.x, o.y])];
const noise = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
/** (fx, fy)에서 가장 가까운, 같은 지대의 w×h칸 빈자리 (둘레 한 칸도 비어 있고 다른 채집물과 gap칸 넘게 떨어진다) */
function nearestSpot(fx, fy, zone, w, h, gap, crown = [0, 0, 0, 0]) {
  let best = null, bestD = Infinity;
  for (let y = 2; y < OUTDOOR - 2; y++) for (let x = 8; x < W - 2; x++) {
    const d = Math.hypot(x - fx, y - fy) + noise(x, y) * 14; // 성벽을 따라 한 줄로 서지 않게 흩는다
    if (d >= bestD || zoneOf(x, y) !== zone || spots.some(([sx, sy]) => Math.max(Math.abs(sx - x), Math.abs(sy - y)) < gap)) continue;
    let ok = true;
    for (let b = -1; b <= h && ok; b++) for (let a = -1; a <= w && ok; a++) ok = vacant(x + a, y + b);
    for (let b = 0; b < crown[3] && ok; b++) for (let a = 0; a < crown[2] && ok; a++) ok = !planRoad(x + crown[0] + a, y + crown[1] + b) && !signs.some(([sx, sy]) => within([sx - 1, sy - 3, 4, 5], x + crown[0] + a, y + crown[1] + b)); // 큰 나무는 그늘도 길과 팻말을 덮지 않는다
    if (ok) { best = [x, y]; bestD = d; }
  }
  if (!best) throw new Error(`(${fx}, ${fy})에서 옮길 빈자리를 못 찾았다 (${zone})`);
  spots.push(best);
  return best;
}
/** 표식 한 줄의 자리를 dx·dy칸 옮긴다 */
const shift = (o, dx, dy) => { o.line = o.line.replace(/ x="([0-9.]+)" y="([0-9.]+)"/, (_, x, y) => ` x="${+x + dx * 8}" y="${+y + dy * 8}"`); };
const count = {};
for (const o of moving) {
  // 옛 회관 동쪽(요정 숲)과 옛 서쪽 길가의 것은 제 지대 안에서 옮긴다. 광산 곁 광맥도 같은 지대에 남는다
  const zone = zoneOf(o.x, o.y), base = o.type === 'bigTreeBase';
  const { w, h } = base ? rectOf(o) : { w: 8, h: 8 };
  const crown = base && kept.find((k) => k.type === 'bigTree' && k.name.split(':')[3] === o.name);
  const [nx, ny] = nearestSpot(o.x, o.y, zone, w / 8, h / 8, base ? 5 : 3, crown ? [crown.x - o.x, crown.y - o.y, rectOf(crown).w / 8, Math.ceil(rectOf(crown).h / 8)] : undefined);
  if (base) {
    for (const [n, a, b, g] of o.cells) L[n][I(nx + a, ny + b)] = g;
    shift(crown, nx - o.x, ny - o.y);
  } else if (o.type === 'loggingTree' || o.type === 'oreNode') L[TRUNK][I(nx, ny)] = MARK;
  shift(o, nx - o.x, ny - o.y);
  count[o.type] = (count[o.type] ?? 0) + 1;
}
// ───────── 실내 방 (map/roomPlan.ts) ─────────
const warps = kept.filter((o) => o.type === 'warp');
// ───────── 새로 짠 방 (map/roomPlan.ts): 옛 방 네모를 비우고 통째로 다시 새긴다 ─────────
const wide = (n) => { const c = ROOM_CUTS[`in|${n}`]; if (!c) throw new Error(`${n} 조각이 manaRooms.ts PIECES에 없다`); return c.at[2]; };
const dropped = new Set(); // 옛 방의 '실내 통로' 표식
/** 지도에 아직 없는 표식을 만든다 (새로 낸 방과 계단). 자리는 아래에서 옮긴다 */
const ids = new Set([...src.matchAll(/<object id="([0-9]+)"/g)].map((m) => +m[1]));
const mark = (name, type, [x, y], rect) => {
  const found = kept.find((o) => o.type === type && o.name === name);
  if (found) return found;
  let id = 1;
  while (ids.has(id)) id++;
  ids.add(id);
  const o = { id, name, type, x, y, line: `<object id="${id}" name="${name}" type="${type}" ${rect ? `x="${x * 8}" y="${y * 8}" width="8" height="8"/>` : `x="${x * 8 + 4}" y="${y * 8 + 4}"><point/></object>`}` };
  kept.push(o);
  if (rect) warps.push(o);
  return o;
};
/** 지도에는 현자의 집이 옛 이름으로 적혀 있다 */
const mapName = (name) => name.replace('현자의 집', '기둥의 집');
for (const [n, { at }] of Object.entries(NEW_ROOMS)) { mark(mapName(n), 'warp', at, true); mark(`${mapName(n)} 출구`, 'warpExit', at); }
// 옛 던전(생성기의 scripts/dungeon/manor.txt)의 방 표식. 새 던전은 map/dungeonPlan.ts가 방을 안다
for (const o of kept) if (o.type === 'dungeonRoom') dropped.add(o);
const newRooms = Object.entries(NEW_ROOMS).map(([name, plan]) => {
  const room = warps.find((o) => o.name === mapName(name)), exit = kept.find((o) => o.type === 'warpExit' && o.name === `${mapName(name)} 출구`);
  if (!room || !exit) throw new Error(`${name} 방이 지도에 없다`);
  return { name, plan, room, exit };
});
// 먼저 모든 방의 옛 자리를 비우고 새 자리로 옮긴 뒤에 하나씩 새긴다. 한 방의 새 자리가 다른 방의 옛 자리여도 된다
for (const { plan, room } of newRooms) {
  const { w, h } = rectOf(room), [x0, y0] = plan.at, old = [room.x, room.y, w / 8, h / 8], now = [x0, y0, plan.w, plan.h];
  for (const o of kept) if (o.type === 'walk' && (within(old, o.x, o.y) || within(now, o.x, o.y))) dropped.add(o);
  for (const [ax, ay, aw, ah] of [old, now]) for (let y = ay; y < ay + ah; y++) for (let x = ax; x < ax + aw; x++) for (const n in L) L[n][I(x, y)] = 0;
  shift(room, x0 - room.x, y0 - room.y);
  room.line = room.line.replace(/width="[0-9.]+" height="[0-9.]+"/, `width="${plan.w * 8}" height="${plan.h * 8}"`);
  [room.x, room.y] = plan.at;
}
for (const { name, plan, room, exit } of newRooms) {
  const [x0, y0] = plan.at;
  const hit = kept.find((o) => { if (o === room || (o.type !== 'warp' && o.type !== 'sky')) return false; const r = rectOf(o); return o.x < x0 + plan.w + 1 && o.x + r.w / 8 > x0 && o.y < y0 + plan.h + 2 && o.y + r.h / 8 + 2 > y0; });
  if (hit) throw new Error(`${name}이 ${hit.name}에 닿는다`);
  for (const [fx, fy, fw, fh] of [...plan.floor, [...plan.exit, 1, 1]]) for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) L[GROUND][I(x0 + fx + x, y0 + fy + y)] = GRASS;
  for (const [x, y] of solidCells(plan, wide)) L[PROP][I(x0 + x, y0 + y)] = MARK;
  shift(exit, x0 + plan.exit[0] - exit.x, y0 + plan.exit[1] - exit.y);
  for (const [cell, tag] of [[plan.climb, '2층 계단'], [plan.dive ?? plan.hatch, '지하 계단']]) if (cell) { const o = mark(`${mapName(name)} ${tag}`, 'warpExit', plan.at); shift(o, x0 + cell[0] - o.x, y0 + cell[1] - o.y); }
}
// 주인공 집에서 지하실로 내려갈 계단이 생길 칸 (homeRooms.ts 주인공 집의 빈 오른쪽 위)
{ const o = kept.find((k) => k.type === 'cellarStairs' && k.name === '우리 집 지하실 계단'), [x, y] = NEW_ROOMS['주인공 집'].at; shift(o, x + 12 - o.x, y + 2 - o.y); }

// 밑동 없이 그림만 있는 큰 나무가 새 마을에 걸치면 지운다
const crowns = new Set(kept.filter((o) => o.type === 'bigTreeBase').map((o) => o.name));
const lines = kept.filter((o) => !dropped.has(o) && !(o.type === 'bigTree' && !crowns.has(o.name.split(':')[3]) && inArea(o.x, o.y))).map((o) => o.line);
console.log(`건물 ${built.length}채 ${owner.size}칸, 막은 틈 ${sealed}칸, 표식 ${gone.length}개 지움 → ${add.length}개 새로, 옮긴 것 ${JSON.stringify(count)}`);
if (dry) process.exit(0);

// ───────── 쓰기 ─────────
// 게임은 이름으로 첫 표식을 찾으므로(map/town.ts place) 문은 같은 이름의 워프 방보다 앞에 적는다
const fresh = [];
const used = new Set([...src.matchAll(/<object id="([0-9]+)"/g)].map((m) => +m[1]));
for (const o of gone) used.delete(o.id);
for (const o of kept) used.add(o.id);
let id = 1;
for (const o of add) { while (used.has(id)) id++; used.add(id); fresh.push(`<object id="${id}" name="${o.name}" type="${o.type}" ${o.at}`); }
const eol = src.includes('\r\n') ? '\r\n' : '\n';
src = src.replace(GROUP, (_, head, __, close) => `${head}${eol}${[...fresh, ...lines].join(eol)}${eol}${close}`);
src = src.replace(/(name="성벽 마을" type="district") x="[0-9.]+" y="[0-9.]+" width="[0-9.]+" height="[0-9.]+"/, (_, h) => { const [x, y, w, hh] = PLAN_DISTRICT.map((v) => v * 8); return `${h} x="${x}" y="${y}" width="${w}" height="${hh}"`; });
src = src.replace(/nextobjectid="[0-9]+"/, `nextobjectid="${Math.max(...used) + 1}"`);
src = src.replace(LAYER, (_, head, name, body, close) => { let k = 0; return head + body.replace(/[0-9]+/g, () => String(L[name][k++])) + close; });
writeFileSync(TMX, src);
console.log('저장했다.');
