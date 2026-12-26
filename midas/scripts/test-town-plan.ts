// 엠버리 새 마을 배치 테스트 (docs/town-move.md 1단계).
// 배치 자료(map/townPlan.ts)와 지도(tmx)가 같은지, 성벽·물·문·길이 제 몫을 하는지 확인한다.
// 자료를 고치고 scripts/place-mana-town.mjs를 돌리지 않으면 여기서 걸린다.
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { dayOf, seasonOf } from '../src/game/core/time';
import { initVillage } from '../src/game/initVillage';
import { OUTING_SPOTS } from '../src/game/combat/outing';
import { pass, B, BARN_LOTS, BERRY_NODES, EXIT_W, FLOWER_NODES, H, HERB_NODES, I, LOGGING_TREES, MINE, OUTDOOR_H, SOUTH_BUILD_LOTS, VILLAGE_BARN_SPOTS, W, bankT, epass, fieldT, homePlot, indoor, insideTownWalls, moatCells, tile } from '../src/game/map/map';
import { bfs } from '../src/game/map/path';
import { BANK, DOOR, FIELD, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS, HOME_FIELD, LAKE, RIVER, ROAD, WALL } from '../src/game/map/tiles';
import { GATE_YARD, HALL_COURT, OTHER_DOORS, PIER, PLAN_CLIFFS, PLAN_DISTRICT, PLAN_FIELDS, PLAN_GATEWAY, PLAN_HOUSES, PLAN_MARKS, PLAN_NODES, PLAN_RECTS, PLAN_STEPS, PLAN_WALLS, STONE_BRIDGE, planRoad, planWater, CLIFF_H } from '../src/game/map/townPlan';
import { fenceCells, JUDGE_STAGE, PLAN_FENCES, propCells, TOWN_PROPS, VIEW_DECK } from '../src/game/map/townProps';
import { DECO_ART, DECO_TURN, FENCE_ART } from '../src/game/render/manaDeco';
import { ATLAS } from '../src/game/render/manaPlace';
import { BIGS, FOUNTAIN } from '../src/game/render/manaTown';
import { lakeResidents } from '../src/game/render/lakeLook';
import { swimAt } from '../src/game/render/manaLake';
import { P } from '../src/game/player/player';
import { countItem } from '../src/game/player/inventory';
import { applyGather, GATHER_INFO, gatherTargetAt, isDepleted } from '../src/game/rules/gathering';
import { townLabels, type TownNow } from '../src/game/rules/townLabels';
import { eatFromBag } from '../src/game/ui/bagPanel';
import { barnBuilding } from '../src/game/village/livestock';

const cellsOf = ([x0, y0, w, h]: readonly [number, number, number, number]) => Array.from({ length: w * h }, (_, k): [number, number] => [x0 + (k % w), y0 + Math.floor(k / w)]);
/** 한 칸에서 걸어서 닿는 야외 칸 모두. shut = 막아 볼 칸 */
const walkFrom = (x: number, y: number, shut = new Set<number>()) => {
  const seen = new Set([I(x, y)]);
  for (const i of seen) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = (i % W) + dx, ny = Math.floor(i / W) + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= OUTDOOR_H) continue;
    if (!seen.has(I(nx, ny)) && !shut.has(I(nx, ny)) && epass(nx, ny)) seen.add(I(nx, ny));
  }
  return seen;
};
const [gx, gy, gw, gh] = PLAN_GATEWAY;
const outside: [number, number] = [gx + 1, gy + gh];
const reach = walkFrom(...outside);

// 건물: 자료의 문 칸이 지도의 문이고, 모든 문 앞에 남문 밖에서 걸어 닿는다
{
  const doors: [string, readonly [number, number]][] = [...PLAN_HOUSES.map((h): [string, readonly [number, number]] => [h.name, h.door]), ...OTHER_DOORS.map(([n, d]): [string, readonly [number, number]] => [n, d])];
  assert.equal(new Set(doors.map(([n]) => n)).size, doors.length, '건물 이름이 겹치지 않는다');
  for (const [name, [x, y]] of doors) {
    const b = B.find((q) => q.name === name) ?? B.find((q) => q.door[0] === x && q.door[1] === y);
    assert.ok(b, `${name}이 게임에 있다`);
    assert.deepEqual([b.door[0], b.door[1]], [x, y], `${name} 문 칸`);
    assert.equal(tile[I(x, y)], DOOR, `${name} 문`);
    assert.ok(reach.has(I(x, y + 1)), `${name} 문 앞에 걸어서 닿는다`);
  }
}

// 성벽: 네모 안은 모두 벽이고, 남문 세 칸을 막으면 성 안과 밖이 끊긴다
{
  for (const r of PLAN_WALLS) for (const [x, y] of cellsOf(r)) assert.equal(tile[I(x, y)], WALL, `성벽 ${x},${y}`);
  const gate = new Set(cellsOf(PLAN_GATEWAY).map(([x, y]) => I(x, y)));
  assert.equal(gate.size, gw * gh);
  for (const i of gate) assert.ok(reach.has(i), '남문 길은 뚫려 있다');
  const shut = walkFrom(outside[0], outside[1], gate);
  const leak = [...shut].filter((i) => insideTownWalls(i % W, Math.floor(i / W)) && i / W >= 78 && i / W < 173);
  assert.deepEqual(leak.slice(0, 3), [], '남문을 막으면 성 안에 들어갈 수 없다');
}

// 길·물·밭: 계산한 자리와 지도 칸이 같다
{
  const [dx, dy, dw, dh] = PLAN_DISTRICT;
  let roads = 0, water = 0;
  for (const [x, y] of cellsOf([dx, dy + 12, dw, dh - 14])) {
    const t = tile[I(x, y)];
    if (planWater(x, y)) { water++; assert.equal(t, LAKE, `물 ${x},${y}`); assert.ok(moatCells.has(I(x, y)), '성 안 물에서 낚시를 한다'); }
    else if (t === LAKE) assert.fail(`자료에 없는 물 ${x},${y}`);
    if (t === ROAD) { roads++; assert.ok(planRoad(x, y) || [STONE_BRIDGE, PIER, ...PLAN_STEPS].some(([a, b, w, h]) => x >= a && y >= b && x < a + w && y < b + h), `자료에 없는 길 ${x},${y}`); }
    assert.ok(t !== RIVER && t !== BANK, `성 안에는 미다스 강도 강가도 없다 ${x},${y}`);
  }
  assert.ok(roads > 1500 && water > 300, `길 ${roads}칸, 물 ${water}칸`);
  const soil = new Set([FIELD, HOME_FIELD, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS]);
  for (const r of PLAN_FIELDS) assert.ok(cellsOf(r).filter(([x, y]) => soil.has(tile[I(x, y)])).length >= r[2] * r[3] * 0.95, `밭 ${r}`);
  assert.ok(fieldT.length >= 200, '마을 밭');
  assert.deepEqual([homePlot![0] >= 154 && homePlot![1] === 170], [true], '우리 밭은 우리 집 앞이다');
  for (const [x, y] of bankT) assert.ok([-1, 0, 1, 2, 3, 4, 5, 6].some((d) => tile[I(x + 1, y + d)] === RIVER || tile[I(x + 1, y - d)] === RIVER), `강가 ${x},${y} 곁에 강이 있다`);
}

// 건너는 곳: 돌다리는 동서로 건너고, 부두는 호수 안쪽까지 걷는다. 언덕은 돌계단으로만 오른다
{
  for (const [x, y] of cellsOf([68, 184, 142, 16])) if (planRoad(x, y) && !indoor(x, y)) assert.ok(tile[I(x, y)] === ROAD || !insideTownWalls(x, y) && tile[I(x, y)] === WALL, `남문 밖 길 ${x},${y}가 뚫려 있다 (${tile[I(x, y)]})`);
  for (const r of [STONE_BRIDGE, PIER]) for (const [x, y] of cellsOf(r)) assert.ok(reach.has(I(x, y)), `다리·부두 ${x},${y}`);
  const [px, py, pw, ph] = PIER;
  assert.ok([[px - 1, py + ph - 1], [px + pw, py + ph - 1], [px, py + ph]].every(([x, y]) => tile[I(x, y)] === LAKE), '부두 끝은 세 쪽이 물이다');
  for (const [x0, x1, y0] of PLAN_CLIFFS) for (const [x, y] of cellsOf([x0, y0, x1 - x0, CLIFF_H])) assert.ok(!epass(x, y), `절벽 ${x},${y}`);
  for (const r of PLAN_STEPS) for (const [x, y] of cellsOf(r)) assert.ok(reach.has(I(x, y)), `돌계단 ${x},${y}`);
  const noSteps = walkFrom(...outside, new Set(PLAN_STEPS.flatMap((r) => cellsOf(r).map(([x, y]) => I(x, y)))));
  assert.ok(!noSteps.has(I(80, 97)) && !noSteps.has(I(137, 80)), '돌계단을 막으면 언덕에 오를 수 없다');
}

// 표식과 채집물: 자료대로 있고 걸어서 손이 닿는다
{
  const near = (x: number, y: number) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => reach.has(I(x + a, y + b))));
  for (const [name, type, [x, y]] of PLAN_MARKS) if (type !== 'lake') assert.ok(near(x, y), `${name}에 닿는다`);
  for (const [type, name, at] of PLAN_NODES) for (const [x, y] of at) assert.ok(near(x, y), `${type} ${name} ${x},${y}에 닿는다`);
  for (const [list, type] of [[LOGGING_TREES, 'loggingTree'], [HERB_NODES, 'herbNode'], [FLOWER_NODES, 'flowerNode'], [BERRY_NODES, 'berryNode']] as const) {
    const want = PLAN_NODES.filter(([t]) => t === type).flatMap(([, , at]) => at.map(([x, y]) => I(x, y))).sort();
    assert.deepEqual(list.filter((n) => insideTownWalls(n.x, n.y)).map((n) => I(n.x, n.y)).sort(), want, `성 안 ${type}`);
  }
  assert.deepEqual([...BARN_LOTS, ...VILLAGE_BARN_SPOTS].map((r) => [r.x, r.y, r.w, r.h]), PLAN_RECTS.map(([, , r]) => [...r]), '축사 자리');
}

// 성 밖: 교역로·광산·새터·외출 자리가 남문에서 이어진다
{
  for (const [name, [x, y]] of [['서쪽 교역로', EXIT_W], ...OUTING_SPOTS.map((s) => [s.name, s.at]), ...SOUTH_BUILD_LOTS.map((l, k) => [`새터 ${k + 1}`, [l.x + 3, l.y + l.h]])] as [string, [number, number]][]) assert.ok(reach.has(I(x, y)), `${name} (${x},${y})에 걸어서 닿는다`);
  assert.ok(cellsOf([MINE!.x, MINE!.y, MINE!.w, MINE!.h]).some(([x, y]) => reach.has(I(x, y))), '동쪽 광산에 들어갈 수 있다');
}

// 새 게임: 여관 일가의 축사가 표식 자리에 서고, 문 앞까지 걸어가며, 아무도 막힌 칸에 서지 않는다
{
  initVillage();
  const herd = G.barns.filter((b) => B[b.homeIdx].name === '빵집' || B[b.homeIdx].livestock);
  assert.ok(herd.length >= 1, '마을 축사가 선다');
  const spot = VILLAGE_BARN_SPOTS[0];
  assert.deepEqual([herd[0].x, herd[0].y, herd[0].w, herd[0].h], [spot.x, spot.y, spot.w, spot.h], '마을 축사는 표식 자리에 선다');
  const door = barnBuilding(herd[0])!.door;
  assert.ok(bfs(outside[0], outside[1], door[0], door[1] + 1, epass), '마을 축사 문 앞에 닿는다');
  for (const n of G.npcs) if (!n.home.visitor) assert.ok(n.y < H && (indoor(n.x, n.y) || epass(n.x, n.y)), `${n.name}이 막힌 칸 ${n.x},${n.y}에 서지 않는다`);
}

// 소품·울타리·텃밭 (map/townProps.ts): 자료가 막는 칸은 지도에서도 막히고, 서로 겹치지 않고, 그림이 모두 있다
{
  const cells = propCells(), seen = new Map<number, string>();
  for (const [what, x, y] of cells) {
    assert.ok(!epass(x, y), `${what} ${x},${y}이 막혀 있다`);
    assert.ok(!seen.has(I(x, y)), `${what}과 ${seen.get(I(x, y))}이 ${x},${y}에서 겹치지 않는다`);
    seen.set(I(x, y), what);
  }
  for (const [name] of TOWN_PROPS) assert.ok(DECO_ART[name] && ATLAS[`deco|${name}`], `${name} 그림`);
  for (const [name, turn] of Object.entries(DECO_TURN)) for (const [when, [, at]] of Object.entries(turn)) assert.deepEqual(at.slice(2), DECO_ART[name as keyof typeof DECO_ART][1].slice(2), `${name} ${when} 그림은 크기가 같다`);
  for (const f of PLAN_FENCES) for (const c of fenceCells(f)) assert.ok(FENCE_ART[`${f.kind}|${c.side}`], '울타리 그림');
  // 울타리 안으로 들어갈 수 있다: 말 우리, 놀이터, 과수원, 추모 뜰, 우리 집 마당. 무대와 전망대는 밟고 선다
  for (const [name, x, y] of [['말 우리', 118, 123], ['놀이터', 100, 84], ['과수원', 196, 169], ['추모 뜰', 147, 88], ['우리 집 마당', 160, 168], ['걷어 낸 울타리 자리', 155, 160]] as const) assert.ok(reach.has(I(x, y)), `${name}에 들어갈 수 있다`);
  for (const r of [JUDGE_STAGE, VIEW_DECK]) for (const [x, y] of cellsOf(r)) assert.ok(reach.has(I(x, y)) || seen.has(I(x, y)), `무대·전망대 ${x},${y}`);
}

// 산딸기: 성 안 열 군데. 맨손으로 따서 먹고, 나흘 뒤 다시 열리고, 겨울에는 따지 못한다
{
  assert.equal(BERRY_NODES.length, 10);
  const bush = BERRY_NODES.find((b) => epass(b.x, b.y) && epass(b.x, b.y + 1))!, cell = I(bush.x, bush.y);
  assert.deepEqual(gatherTargetAt(cell), { key: cell, kind: 'berry' });
  const was = { x: P.x, y: P.y, facing: P.facing, mins: G.mins, full: P.full };
  [P.x, P.y, P.facing] = [bush.x, bush.y + 1, [0, -1]];
  P.stamina = 100;
  const got = applyGather(P, cell);
  assert.equal(got.status, 'done', got.message);
  assert.equal(countItem(P.inv, 'wildBerry'), GATHER_INFO.berry.n);
  assert.equal(applyGather(P, cell).status, 'failed', '딴 자리는 비어 있다');
  P.full = 10;
  eatFromBag({ id: 'wildBerry', name: '산딸기' });
  assert.ok(P.full > 10 && countItem(P.inv, 'wildBerry') === GATHER_INFO.berry.n - 1, '한 줌을 먹으면 배가 찬다');
  G.mins += GATHER_INFO.berry.regrow * 1440;
  assert.ok(!isDepleted(cell), '나흘 뒤 다시 열린다');
  while (seasonOf(dayOf()) !== '겨울') G.mins += 1440;
  assert.equal(applyGather(P, cell).status, 'failed', '겨울에는 열리지 않는다');
  delete G.depleted[cell];
  Object.assign(P, { x: was.x, y: was.y, facing: was.facing, full: was.full });
  G.mins = was.mins;
}
// 메뉴 [지도]의 성 안 보기: 문이 있는 건물마다 이름표가 하나씩 있고, 빈집은 사람이 들면 이름이 바뀐다
{
  const now: TownNow = { myHome: '주인공 집', parentsHome: '부모님 집', residents: () => [], forSale: () => true, barns: [false, false], villageBarn: true, wagon: false };
  const texts = (more: Partial<TownNow> = {}) => townLabels({ ...now, ...more }).map((l) => l.text);
  const doors = [...PLAN_HOUSES.map((h) => h.name), ...OTHER_DOORS.map(([n]) => n)];
  const base = texts();
  const renamed: Record<string, string> = { '기둥의 집': '현자의 집', '수레 공방': '상인의 집', '주인공 집': '우리 집' };
  for (const h of PLAN_HOUSES) if (h.art.startsWith('ruin')) renamed[h.name] = '빈집';
  for (const name of doors) assert.ok(base.includes(renamed[name] ?? name), `${name} 이름표`);
  assert.equal(base.filter((t) => t === '빈집').length, 4);
  assert.ok(!base.some((t) => t.includes('기둥')), '화면에는 현자로 적는다');
  const moved = texts({ residents: (h) => (h === '재봉사 집' ? [{ job: '농부' }] : []), forSale: (h) => h !== '재봉사 집' });
  assert.equal(moved.filter((t) => t === '빈집').length, 3);
  assert.ok(moved.includes('농부의 집'), '이주민이 든 집');
  assert.ok(!base.includes('다른 주 상인') && texts({ wagon: true }).includes('다른 주 상인'), '상인은 온 날에만');
  assert.ok(!base.includes('우리 축사 1') && texts({ barns: [true, false] }).includes('우리 축사 1'), '축사는 지은 뒤에만');
  for (const l of townLabels({ ...now, wagon: true })) assert.ok(l.at[0] > 69 && l.at[0] < 207 && l.at[1] > 46 && l.at[1] < 190, `${l.text} 자리`);
}
// 회관 앞뜰은 보통 돌길이고, 분수 물줄기는 못 그림보다 앞에 선다
{
  const [x0, y0, w, h] = HALL_COURT;
  for (let x = x0; x < x0 + w; x++) assert.equal(tile[I(x, y0 + h - 1)], ROAD, `앞뜰 ${x}`);
  assert.ok(!LOGGING_TREES.some((t) => t.x >= x0 && t.x < x0 + w && t.y >= y0 && t.y < y0 + h), '앞뜰에 나무가 없다');
  for (let x = 134; x < 141; x++) for (let y = GATE_YARD[1]; y < GATE_YARD[1] + GATE_YARD[3]; y++) assert.equal(tile[I(x, y)], ROAD, `남문 안뜰 ${x},${y}`);
  // 여관 지붕 꼭대기 뒤의 언덕길을 지나갈 수 있다
  for (const x of [104, 105, 106, 107, 108]) assert.ok([91, 92, 93].every((y) => pass(x, y)), `여관 뒤 길 ${x}`);
  const pool = BIGS.find((b) => b.name === 'basin')!;
  assert.equal(FOUNTAIN.base, pool.at[0][1] + pool.h - 1, '못의 맨 아랫줄');
}
// 호수에 떠다니는 것들: 두 호수에 모두 있고, 언제 보아도 물 위에 있으며, 물가에 앉은 것은 물을 막지 않는 풀밭에 있다
{
  const { swimmers, sitters } = lakeResidents();
  for (const town of [true, false]) {
    const here = swimmers.filter((s) => moatCells.has(I(Math.floor(s.cx), Math.floor(s.cy))) === town);
    assert.ok(here.some((s) => s.kind.startsWith('fish')) && here.some((s) => s.kind === 'mallard'), `${town ? '성 안' : '성 밖'} 호수에 물고기와 오리가 있다`);
  }
  for (const s of swimmers) for (let t = 0; t < 60; t++) { const { x, y } = swimAt(s, t * 1000); assert.equal(tile[I(Math.floor(x), Math.floor(y))], LAKE, `${s.kind}는 물에만 있다: ${x},${y}`); }
  assert.ok(sitters.length >= 6 && sitters.every((s) => tile[I(s.x, s.y)] !== LAKE), '개구리와 거북은 물가 뭍에 앉는다');
  console.log('호수', swimmers.length, '마리, 물가', sitters.length, '마리');
}

console.log('새 마을 배치 테스트 통과');
