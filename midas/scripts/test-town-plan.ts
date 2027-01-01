// 엠버리 새 마을 배치 테스트 (docs/town-move.md 1단계).
// 배치 자료(map/townPlan.ts)와 지도(tmx)가 같은지, 성벽·물·문·길이 제 몫을 하는지 확인한다.
// 자료를 고치고 scripts/place-mana-town.mjs를 돌리지 않으면 여기서 걸린다.
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { dayOf, seasonOf } from '../src/game/core/time';
import { initVillage } from '../src/game/initVillage';
import { OUTING_SPOTS } from '../src/game/combat/outing';
import { BASE_B_COUNT, cabinAt, houses, LIBRARY, NEW_HOMES, VIKING_CABINS, warpIn, warpOut, pass, B, BARN_LOTS, BERRY_NODES, EXIT_W, FLOWER_NODES, H, HERB_NODES, I, LOGGING_TREES, MINE, OUTDOOR_H, VILLAGE_BARN_SPOTS, W, bankT, epass, fieldT, homePlot, indoor, insideTownWalls, moatCells, tile, MANOR_DUNGEON, SKY } from '../src/game/map/map';
import { bfs } from '../src/game/map/path';
import { BANK, DOOR, FIELD, FIELD_ROCK, FIELD_STUMP, FIELD_WEEDS, HOME_FIELD, LAKE, RIVER, ROAD, WALL } from '../src/game/map/tiles';
import { GATE_YARD, HALL_COURT, OTHER_DOORS, PIER, PLAN_CLIFFS, PLAN_DISTRICT, PLAN_FIELDS, PLAN_GATEWAY, PLAN_HOUSES, PLAN_LIBRARY, PLAN_MARKS, PLAN_NODES, PLAN_RECTS, PLAN_STEPS, PLAN_WALLS, STONE_BRIDGE, planRoad, planWater, CLIFF_H } from '../src/game/map/townPlan';
import { syncHens } from '../src/game/render/schoolHens';
import { hensOut, onHenDuty } from '../src/game/rules/schoolCoop';
import { COOP_DOOR, COOP_YARD, fenceCells, JUDGE_STAGE, PLAN_FENCES, propCells, TOWN_PROPS, VIEW_DECK } from '../src/game/map/townProps';
import { DECO_ART, DECO_TURN, FENCE_ART } from '../src/game/render/manaDeco';
import { ATLAS } from '../src/game/render/manaPlace';
import { BIGS, FOUNTAIN } from '../src/game/render/manaTown';
import { SIGNPOSTS, signFront } from '../src/game/rules/wayfinding';
import { dialogKey, dialogOpen, frontText } from '../src/game/ui/choice';
import { HORSE_PRICE } from '../src/game/village/horses';
import { readSign } from '../src/game/village/wayfinding';
import { standSlices } from '../src/game/render/standRows';
import { MANA_ROOMS, ROOM_CUTS, wallRows } from '../src/game/render/manaRooms';
import { bedsIn, INN_BAR_SEATS, NEW_ROOMS, solidCells } from '../src/game/map/roomPlan';
import { moveSavedRooms, roomRects } from '../src/game/map/roomMoves';
import { lakeResidents } from '../src/game/render/lakeLook';
import { BEAST_CUTS, BEAST_LOOKS, BEAST_SHEET, beastDyed, beastFrame, beastTone, foeBeast } from '../src/game/render/manaBeast';
import { ICONS } from '../src/game/ui/manaUi';
import { swimAt } from '../src/game/render/manaLake';
import { P } from '../src/game/player/player';
import { countItem } from '../src/game/player/inventory';
import { applyGather, GATHER_INFO, gatherTargetAt, isDepleted } from '../src/game/rules/gathering';
import { townLabels, type TownNow } from '../src/game/rules/townLabels';
import { eatFromBag } from '../src/game/ui/bagPanel';
import { manaRooms } from '../src/game/render/mana';
import { houseCellAt } from '../src/game/ui/watchMode';
import { claimNewHomes } from '../src/game/units/people';
import { barnBuilding } from '../src/game/village/livestock';
import { JOY, joyDir, joyEnd, joyMove, joyStart } from '../src/game/ui/joystick';
import { retarget } from '../src/game/units/schedule';
import { guardH, homeFloors, jailSpot, jailT, lodgeH, lordH, publicFloors, school, teachSpot } from '../src/game/map/map';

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
  // 나무 밑동이 집이나 헛간 그림의 앞쪽 아홉 줄 안에 박히지 않는다 (그보다 위는 지붕 뒤에 선 나무다)
  for (const [type, name, at] of PLAN_NODES) if (type === 'loggingTree') for (const [x, y] of at) for (const b of BIGS.filter((b) => b.name === PLAN_LIBRARY.name || PLAN_HOUSES.some((h) => h.name === b.name))) for (const [bx, by] of b.at) assert.ok(x + 0.5 <= bx || x + 0.5 >= bx + b.w || y <= by + b.h - 10 || y >= by + b.h, `${name} ${x},${y}이 ${b.name} 그림에 박혀 있다`);
  for (const [list, type] of [[LOGGING_TREES, 'loggingTree'], [HERB_NODES, 'herbNode'], [FLOWER_NODES, 'flowerNode'], [BERRY_NODES, 'berryNode']] as const) {
    const want = PLAN_NODES.filter(([t]) => t === type).flatMap(([, , at]) => at.map(([x, y]) => I(x, y))).sort();
    assert.deepEqual(list.filter((n) => insideTownWalls(n.x, n.y)).map((n) => I(n.x, n.y)).sort(), want, `성 안 ${type}`);
  }
  assert.deepEqual([...BARN_LOTS, ...VILLAGE_BARN_SPOTS].map((r) => [r.x, r.y, r.w, r.h]), PLAN_RECTS.map(([, , r]) => [...r]), '축사 자리');
}

// 성 밖: 교역로·광산·외출 자리가 남문에서 이어진다
{
  for (const [name, [x, y]] of [['서쪽 교역로', EXIT_W], ...OUTING_SPOTS.map((s) => [s.name, s.at])] as [string, [number, number]][]) assert.ok(reach.has(I(x, y)), `${name} (${x},${y})에 걸어서 닿는다`);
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

// 마을 도서관: 옛 축사 자리. 건물 번호 없이 문과 방이 이어지고 광장에서 안까지 걸어 들어간다
{
  assert.deepEqual(LIBRARY.door, [...PLAN_LIBRARY.door]);
  assert.ok(!B.some((b) => b.name === LIBRARY.name) && !VIKING_CABINS.includes(LIBRARY), '건물 번호가 늘지 않는다');
  assert.deepEqual(warpIn.get(I(...LIBRARY.door)), LIBRARY.exit);
  assert.deepEqual(warpOut.get(I(...LIBRARY.exit)), LIBRARY.door);
  assert.equal(cabinAt(...LIBRARY.floors[0]), LIBRARY);
  const inside = new Set([I(...LIBRARY.exit)]), floor = new Set(LIBRARY.floors.map(([x, y]) => I(x, y)));
  for (const i of inside) for (const n of [i + 1, i - 1, i + W, i - W]) if (floor.has(n) && pass(n % W, Math.floor(n / W))) inside.add(n);
  assert.ok(LIBRARY.floors.every(([x, y]) => !pass(x, y) || inside.has(I(x, y))), '도서관 안에 갇힌 칸이 없다');
  // 2026-12-28에 방이 하늘섬과 넉 줄 겹쳐, 문간에 서면 하늘섬이 보였다
  for (const r of [LIBRARY, ...VIKING_CABINS]) assert.ok(r.x + r.w <= SKY!.x || SKY!.x + SKY!.w <= r.x || r.y + r.h <= SKY!.y || SKY!.y + SKY!.h <= r.y, `${r.name}이 하늘섬과 겹치지 않는다`);
  // 비스듬한 계단: 아래층에서 위층 복도까지 걸어 오른다
  const upper = I(LIBRARY.x + 3, LIBRARY.y + 4);
  assert.ok(pass(upper % W, Math.floor(upper / W)) && inside.has(upper), '계단으로 위층 복도에 오른다');
  assert.ok(inside.size > 100, `도서관이 넉넉하다 (${inside.size}칸)`);
  assert.ok(manaRooms().some((r) => r.name === LIBRARY.name && r.x === LIBRARY.x && r.y === LIBRARY.y), '도서관 방 그림');
  assert.deepEqual(houseCellAt(LIBRARY.door[0], LIBRARY.door[1] - 6), LIBRARY.exit, '관전에서 지붕을 눌러도 안이 보인다');
}
// 헛간 자리의 빈집 둘: 옛 번호 자리를 쓰고, 영주가 파는 빈집이고, 옛 저장을 불러와도 빈집으로 적힌다. 노란 지붕 헛간은 처음부터는 서 있지 않다
{
  assert.deepEqual(NEW_HOMES.map((h) => h.name), ['수레 마당 집', '개울가 집']);
  assert.equal(NEW_HOMES[1].id, BASE_B_COUNT - 1, '맨 끝 번호를 이어받는다');
  assert.ok(!BIGS.some((b) => b.art?.startsWith('st')) && !G.barns.some((b) => b.w === 15), '마구간 모양 건물이 없다');
  for (const h of NEW_HOMES) {
    assert.ok(houses.includes(h) && h.lordOwned && h.beds!.length === 4 && h.floors.length > 60, `${h.name}은 살 수 있는 영주 빈집이다`);
    assert.ok(bfs(outside[0], outside[1], h.door[0], h.door[1] + 1, epass), `${h.name} 문 앞에 닿는다`);
    Object.assign(h, { lordOwned: undefined, householdLabel: undefined });
  }
  claimNewHomes();
  assert.ok(NEW_HOMES.every((h) => h.lordOwned), '번호 자리만 있던 저장');
  Object.assign(NEW_HOMES[0], { lordOwned: undefined, householdLabel: '이주민 집' });
  claimNewHomes();
  assert.ok(!NEW_HOMES[0].lordOwned, '팔린 집은 건드리지 않는다');
  Object.assign(NEW_HOMES[0], { lordOwned: true, householdLabel: '영주 소유 빈집' });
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
  // 울타리 안으로 들어갈 수 있다: 말 우리, 학교 닭장, 과수원, 추모 뜰, 우리 집 마당. 무대와 전망대는 밟고 선다
  for (const [name, x, y] of [['말 우리', 118, 123], ['학교 닭장', 100, 86], ['과수원', 196, 169], ['추모 뜰', 147, 88], ['우리 집 마당', 160, 168], ['걷어 낸 울타리 자리', 155, 160]] as const) assert.ok(reach.has(I(x, y)), `${name}에 들어갈 수 있다`);
  for (const r of [JUDGE_STAGE, VIEW_DECK]) for (const [x, y] of cellsOf(r)) assert.ok(reach.has(I(x, y)) || seen.has(I(x, y)), `무대·전망대 ${x},${y}`);
}

// 학교 닭장: 마당은 비어 있고, 닭은 낮에만 나와 울타리 안에서 놀고, 저녁이면 모두 닭장에 든다. 당번 학생이 모이를 주러 온다
{
  const [cx, cy, cw, ch] = COOP_YARD;
  for (const [x, y] of cellsOf(COOP_YARD)) assert.ok(epass(x, y) && reach.has(I(x, y)), `닭장 마당 ${x},${y}에 설 수 있다`);
  let now = 1000;
  for (let k = 0; k < 600; k++) for (const b of syncHens(now += 200, true)) assert.ok(b.x >= cx && b.x < cx + cw && b.y >= COOP_DOOR[1] && b.y <= cy + ch, '닭은 울타리 밖으로 나가지 않는다');
  assert.ok(syncHens(now, true).every((b) => !b.inside), '낮에는 모두 마당에 있다');
  for (let k = 0; k < 150; k++) syncHens(now += 200, false);
  assert.ok(syncHens(now, false).every((b) => b.inside), '저녁에는 모두 닭장에 든다');
  for (let k = 0; k < 60; k++) syncHens(now += 200, true);
  assert.ok(syncHens(now, true).every((b) => !b.inside), '아침이면 다시 나온다');
  assert.ok(hensOut(12, '맑음') && !hensOut(20, '맑음') && !hensOut(12, '비'), '밤과 비 오는 날에는 나오지 않는다');
  for (let id = -3; id < 6; id++) assert.equal([0, 1, 2].filter((d) => onHenDuty(id, d, 14.5, '맑음')).length, 1, '당번은 사흘에 한 번이다');
  assert.ok(!onHenDuty(0, 0, 10, '맑음') && !onHenDuty(0, 0, 14.5, '눈'), '학교 시간과 눈 오는 날에는 가지 않는다');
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
  const renamed: Record<string, string> = { '기둥의 집': '내려온 마법사의 집', '수레 공방': '상인의 집', '주인공 집': '우리 집' };
  for (const h of PLAN_HOUSES) {
    if (h.lord) renamed[h.name] = '빈집';
    assert.ok(!h.art.startsWith('ruin'), `${h.name}은 멀쩡한 집이다`);
  }
  for (const name of doors) assert.ok(base.includes(renamed[name] ?? name), `${name} 이름표`);
  assert.equal(base.filter((t) => t === '빈집').length, 6);
  assert.ok(!base.some((t) => /기둥|현자/.test(t)), '화면에는 마법사로 적는다');
  const moved = texts({ residents: (h) => (h === '재봉사 집' ? [{ job: '농부' }] : []), forSale: (h) => h !== '재봉사 집' });
  assert.equal(moved.filter((t) => t === '빈집').length, 5);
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
  for (let x = 134; x < 141; x++) for (let y = GATE_YARD[1]; y < GATE_YARD[1] + GATE_YARD[3]; y++) assert.equal(tile[I(x, y)], y < PLAN_GATEWAY[1] || (x >= 136 && x < 139) ? ROAD : WALL, `남문 안뜰 ${x},${y}`);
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

// 새로 짠 실내 방(map/roomPlan.ts): 지도에 새긴 칸이 자료와 같고, 문에서 침대·의자까지 걸어가며, 방을 옮겨도 옛 저장이 따라온다
for (const [name, plan] of Object.entries(NEW_ROOMS)) {
  const [x0, y0] = plan.at, home = B.find((b) => b.warp && [b.name, `${b.name} 2층`, `${b.name} 지하`].includes(name))!, room = name === LIBRARY.name ? LIBRARY : name === '영주 저택 지하' ? MANOR_DUNGEON! : name.endsWith(' 2층') ? home.upper! : name.endsWith(' 지하') ? home.cellar! : home.warp!;
  assert.deepEqual([room.x, room.y, room.w, room.h, ...room.exit], [x0, y0, plan.w, plan.h, x0 + plan.exit[0], y0 + plan.exit[1]], `${name} 자리 (place-mana-town.mjs를 다시 돌린다)`);
  const floor = new Set(plan.floor.flatMap(cellsOf).map(([x, y]) => `${x},${y}`));
  const solid = new Set(solidCells(plan, (n) => ROOM_CUTS[`in|${n}`].at[2]).map(([x, y]) => `${x},${y}`));
  for (const k of solid) assert.ok(floor.has(k), `${name} 가구 ${k}가 바닥 위에 있다`);
  for (const t of plan.table ? [plan.table] : []) for (const x of [0, 4]) solid.delete(`${t.at[0] + x},${t.at[1]}`); // 의자에는 앉는다
  if (name === '중앙 여관') for (const [x, y] of INN_BAR_SEATS) solid.delete(`${x},${y}`); // 술청 걸상에도 앉는다
  for (const [x, y] of [plan.sack, plan.chest].filter((p) => p !== undefined)) solid.add(`${x},${y}`);
  for (let y = 0; y < plan.h; y++) for (let x = 0; x < plan.w; x++) if (x !== plan.exit[0] || y !== plan.exit[1]) assert.equal(pass(x0 + x, y0 + y), floor.has(`${x},${y}`) && !solid.has(`${x},${y}`), `${name} ${x},${y}`);
  const seen = new Set([`${plan.exit}`]);
  for (const k of seen) { const [x, y] = k.split(',').map(Number); for (const n of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].map(String)) if (floor.has(n) && !solid.has(n)) seen.add(n); }
  for (const k of floor) assert.ok(solid.has(k) || seen.has(k), `${name} ${k}까지 걸어간다`);
  for (const [x, y] of bedsIn(plan)) assert.ok(seen.has(`${x},${y}`), `${name} 침대 ${x},${y}`);
  // 침대마다 자는 칸이 하나씩 등록된다
  const beds = new Set(B.flatMap((b) => b.beds ?? []).map(String));
  for (const [x, y] of bedsIn(plan)) assert.ok(beds.has(`${x0 + x},${y0 + y}`), `${name} 잠자리 ${x},${y}`);
  for (const [cell, side] of [[plan.climb, home?.upper], [plan.hatch, home?.cellar]] as const) if (cell) assert.deepEqual(side!.stairs, [x0 + cell[0], y0 + cell[1]], `${name} 계단`);
}
{
  const { at: [x0, y0], w, h } = NEW_ROOMS['골목 동쪽 집'], within = (u: { x: number; y: number }) => u.x >= x0 && u.x < x0 + w && u.y >= y0 && u.y < y0 + h && pass(u.x, u.y);
  // 방 자리를 적지 않던 저장: 옛 방(282,339)의 침대 칸과 가구가 된 칸에 있던 사람·시신·물건
  const old = { px: 285, py: 342, npcs: [{ x: 300, y: 343 }, { x: 137, y: 140 }], captain: null, corpses: [{ x: 283, y: 341 }], items: [{ x: 290, y: 345 }], decals: [[I(284, 342), { k: 'blood' }], [I(137, 140), { k: 'blood' }]] };
  moveSavedRooms(old);
  assert.ok(within({ x: old.px, y: old.py }) && within(old.npcs[0]) && within(old.corpses[0]) && within(old.items[0]), '옛 방 안에 있던 것이 새 방 빈 바닥으로 온다');
  assert.deepEqual(old.npcs[1], { x: 137, y: 140 }, '방 밖에 있던 사람은 그대로다');
  assert.equal(old.decals[1][0], I(137, 140));
  // 여관과 가게도 같다: 옛 여관 홀, 옛 빵집 2층 침대에 있던 사람과 옛 대장간 지하의 물건
  const shops = { px: 140, py: 316, npcs: [{ x: 90, y: 342 }], items: [{ x: 12, y: 314 }] };
  moveSavedRooms(shops);
  for (const [name, u] of [['중앙 여관', { x: shops.px, y: shops.py }], ['빵집 2층', shops.npcs[0]], ['대장간 지하', shops.items[0]]] as const) {
    const r = NEW_ROOMS[name];
    assert.ok(u.x >= r.at[0] && u.x < r.at[0] + r.w && u.y >= r.at[1] && u.y < r.at[1] + r.h && pass(u.x, u.y), `${name}에 있던 것이 새 방 빈 바닥으로 온다`);
  }
  // 다른 자리에 있던 방: 적어 둔 네모에서 옮겨 온다. 지금 자리로 적힌 저장은 건드리지 않는다
  const far = { rooms: { '골목 동쪽 집': [100, 400, 24, 15] }, px: 105, py: 405, npcs: [{ x: 116, y: 402 }] };
  moveSavedRooms(far);
  assert.deepEqual([far.px, far.py, far.npcs[0].x, far.npcs[0].y], [x0 + 5, y0 + 5, x0 + 16, y0 + 2]);
  const same = { rooms: roomRects(), px: x0 + 6, py: y0 + 5, npcs: [] };
  moveSavedRooms(same);
  assert.deepEqual([same.px, same.py], [x0 + 6, y0 + 5]);
  // 자리는 그대로인데 새 가구나 지하실 바닥 문에 묻힌 사람은 곁의 빈 칸으로 비켜난다
  const [hx, hy] = NEW_ROOMS['골목 동쪽 집'].hatch!, stuck = { rooms: roomRects(), px: x0 + hx - 1, py: y0 + hy, npcs: [] };
  assert.ok(!pass(stuck.px, stuck.py));
  moveSavedRooms(stuck);
  assert.ok(within({ x: stuck.px, y: stuck.py }) && Math.hypot(stuck.px - x0 - hx + 1, stuck.py - y0 - hy) < 2, '바닥 문에 묻힌 사람이 비켜난다');
  // 주인공이 옛 집(31,368)에 놓은 상자 넷과 작업대 둘(세 칸): 새 집 빈 바닥으로 오고, 서로 겹치지 않고, 침대와 문 앞을 비운다. 집 밖에 놓은 것은 그대로다
  const mine = { px: 137, py: 140, npcs: [], placedChests: [[32, 371], [33, 371], [36, 373], [39, 370], [150, 150]].map(([x, y]) => ({ i: I(x, y) })), placedMachines: [{ i: I(34, 372), kind: 'workbench' }, { i: I(35, 373), kind: 'workbench' }] };
  moveSavedRooms(mine);
  const home = NEW_ROOMS['주인공 집'], used = [...mine.placedMachines.flatMap((m) => [m.i - 1, m.i, m.i + 1]), ...mine.placedChests.slice(0, 4).map((c) => c.i)];
  assert.equal(new Set(used).size, 10, '놓은 것끼리 겹치지 않는다');
  for (const i of used) {
    const x = (i % W) - home.at[0], y = Math.floor(i / W) - home.at[1];
    assert.ok(x >= 1 && x < home.w - 1 && y >= 2 && y < home.exit[1] && pass(i % W, Math.floor(i / W)), `놓은 것 ${x},${y}이 새 집 빈 바닥에 있다`);
    assert.ok(Math.abs(x - home.exit[0]) > 1 || y < home.exit[1] - 2, '문 앞을 막지 않는다');
  }
  assert.equal(mine.placedChests[4].i, I(150, 150));
}

// 공공건물(map/publicRooms.ts): 교실 자리, 유치장, 남이 드나드는 칸
{
  const desks = school.desks!, key = (p: readonly number[]) => p.join();
  assert.ok(desks.length === 24 && new Set(desks.map(key)).size === 24 && desks.every(([x, y]) => pass(x, y) && !pass(x, y - 1)), '걸상 24개는 저마다 책상 바로 아래 칸이다');
  assert.ok(desks[4][0] === desks[3][0] + 1 && desks[4][1] === desks[3][1], '이야기에서 주인공과 친구가 나란히 앉는다');
  assert.ok(pass(...teachSpot) && school.floors.some((p) => key(p) === key(teachSpot)), '교사는 교실 안에 선다');
  const pupils = G.npcs.slice(0, 20), kept = pupils.map((n) => [n.plan, n.anchor, n.path, n.x, n.y] as const);
  for (const n of pupils) { n.plan = { key: 'study', label: '', zone: 'desk' }; n.anchor = null; }
  for (const n of pupils) retarget(n, false);
  assert.equal(new Set(pupils.map((n) => key(n.anchor!))).size, 20, '학생 스물이 저마다 다른 걸상에 앉는다');
  pupils.forEach((n, i) => { [n.plan, n.anchor, n.path, n.x, n.y] = kept[i]; });
  const inJail = new Set(jailT.map(key));
  assert.ok(jailT.length > 8 && inJail.has(key(jailSpot())) && ![...publicFloors(guardH), ...homeFloors(guardH)].some((p) => inJail.has(key(p))), '유치장에는 갇힌 사람만 간다');
  for (const b of [lordH, guardH, lodgeH!]) assert.ok(publicFloors(b).length > 40 && !publicFloors(b).some((p) => b.beds!.some((q) => key(p) === key(q))), `${b.name} 일과는 침실 밖에서 한다`);
  // 옛 저장: 여섯 방에 있던 사람이 새 방으로 온다
  const old = { px: 12, py: 258, npcs: [[140, 254], [215, 258], [235, 318], [118, 347], [82, 258]].map(([x, y]) => ({ x, y })) };
  moveSavedRooms(old);
  [['마을 회관', { x: old.px, y: old.py }] as const, ...(['경비 초소', '무상 학교', '정거장 숙소', '보온석 창고', '마법사 저택'] as const).map((name, k) => [name, old.npcs[k]] as const)].forEach(([name, u]) => {
    const r = NEW_ROOMS[name];
    assert.ok(u.x >= r.at[0] && u.x < r.at[0] + r.w && u.y >= r.at[1] && u.y < r.at[1] + r.h && pass(u.x, u.y), `${name}에 있던 사람이 새 방 빈 바닥으로 온다`);
  });
}

// 십자 버튼(ui/joystick.ts): 팔은 네 방향, 팔 사이 모서리는 비스듬한 방향, 가운데는 멈춤, 누른 채 미끄러지면 바뀐다
{
  const press = (dx: number, dy: number) => { joyStart(1, JOY.cx + dx, JOY.cy + dy); const d = joyDir().join(); joyEnd(); return d; };
  assert.deepEqual([press(0, -15), press(15, 4), press(-3, 15), press(-15, 0), press(12, 12), press(-12, -11), press(1, 1)], ['0,-1', '1,0', '0,1', '-1,0', '1,1', '-1,-1', '0,0']);
  joyStart(1, JOY.cx, JOY.cy - 15);
  joyMove(JOY.cx + 15, JOY.cy);
  assert.equal(joyDir().join(), '1,0', '누른 채 오른쪽 팔로 미끄러진다');
  joyEnd();
  assert.equal(joyDir().join(), '0,0', '손을 떼면 멈춘다');
}

// 의원 오른쪽 길은 트여 있고, 말 우리 문 앞 팻말은 말 값을 알려 주며 문을 막지 않는다
{
  for (let y = 106; y <= 116; y++) for (let x = 135; x <= 139; x++) assert.ok(pass(x, y), `의원 오른쪽 길 ${x},${y}`);
  const post = SIGNPOSTS.find((s) => s.kind === 'stable')!;
  assert.ok(signFront(post), '팻말 앞에 설 수 있다');
  for (const x of [117, 118, 119]) assert.ok(pass(x, 128) && pass(x, 129), `말 우리 문 ${x}`);
  readSign(post);
  assert.ok(frontText().includes(`${HORSE_PRICE}닢`), '팻말에 파는 값이 적혀 있다');
  for (let i = 0; i < 40 && dialogOpen(); i++) dialogKey('Escape');
}
// 건물 앞뒤 순서(render/standRows.ts): 벽 옆과 앞에 붙어 선 사람은 다 보이고, 지붕 뒷길과 성문에서는 가린다
{
  // 5×5칸 건물: 1~3칸은 0~4줄이 벽, 4칸은 그림이 6점만 걸친 처마이고 밑동(막힌 칸)이 2줄에서 끝난다
  const im = { width: 80, height: 80, data: new Uint8Array(80 * 80 * 4) };
  const paint = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) im.data[(y * 80 + x) * 4 + 3] = 255; };
  paint(16, 0, 48, 80);
  paint(48, 0, 64, 48); // 3칸 벽은 2줄에서 끝난다
  paint(64, 16, 70, 48); // 4칸으로 6점 삐져나온 돌
  const walls = (x: number, y: number) => (x >= 1 && x <= 2 && y >= 1 && y <= 4) || (x === 3 && y >= 1 && y <= 2);
  const walk = (x: number, y: number) => !walls(x, y);
  const z = (x: number, y: number, open?: (x: number, y: number) => boolean) => standSlices(im, 0, 0, () => 4, walk, open).find((c) => c.x === x && c.y === y)?.z;
  assert.equal(z(3, 2), 2, '벽이 일찍 끝난 세로줄은 그 밑동이 기준이라, 바로 앞(3줄)에 선 사람의 윗몸을 가리지 않는다');
  assert.ok(z(4, 2)! < 2 && z(4, 1)! < 1, '옆에 삐져나온 돌은 붙어 선 사람 뒤로 간다');
  assert.equal(z(1, 0), 4, '걷는 칸을 절반 넘게 덮은 지붕은 뒤로 지나는 사람을 가린다');
  assert.equal(z(3, 2, () => true), 4, '일부러 연 칸(성문)은 전처럼 가린다');
  assert.equal(z(0, 0), undefined, '빈 칸은 그리지 않는다');
  // 소수 칸에 세운 그림도 겹치거나 빠지는 점 없이 칸대로 잘린다
  const whole = { width: 40, height: 24, data: new Uint8Array(40 * 24 * 4).fill(255) };
  const cut = standSlices(whole, 10.2, 3.5, () => 9, () => false);
  assert.equal(cut.reduce((n, c) => n + c.w * c.h, 0), 40 * 24, '조각을 더하면 그림 전체다');
  assert.ok(cut.every((c) => c.dx + c.w <= 16 && c.dy + c.h <= 16 && c.x * 16 + c.dx - c.sx === 163 && c.y * 16 + c.dy - c.sy === 56), '조각마다 제자리에 그린다');
}

// 가축과 들짐승의 16점 그림: 묶은 시트 안에서 겹치지 않고, 게임에 나오는 짐승은 빠짐없이 새 그림이 있다
{
  const boxes = Object.values(BEAST_LOOKS).map(({ at: [x, y], w, h }) => ({ x, y, w: w * 3, h: h * 4 }));
  assert.equal(boxes.length, BEAST_CUTS.length);
  boxes.forEach((a, k) => {
    assert.ok(a.x + a.w <= BEAST_SHEET.w && a.y + a.h <= BEAST_SHEET.h, '시트 안에 든다');
    for (const b of boxes.slice(k + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, '겹치지 않는다');
  });
  for (const kind of ['cow', 'sheep', 'chicken', 'dog', 'beast', 'sixleg', 'bear', 'snake', 'moose', 'fox', 'badger', 'squirrel']) assert.ok(foeBeast(kind), `${kind} 그림`);
  for (const mat of [undefined, '', '물', '불', '전기', '뼈', '화강암', '모래', '심판관도 몰랐다는 무언가', '처음 보는 재질']) assert.ok(foeBeast('tw', mat), `뒤틀린 자 ${mat}`);
  assert.notEqual(foeBeast('tw', '화강암'), foeBeast('tw', '모래'), '단단한 몸과 무른 몸이 갈린다');
  assert.deepEqual([foeBeast('tw', '진흙', 'fungal_bloat_A'), foeBeast('tw', '진흙', 'fungal_artillery_A'), foeBeast('dog', undefined, 'rabid_dog_A')], ['mushroomTurtle', 'purpleMushroom', 'dog'], '큰길의 버섯 적은 제 그림, 들개는 그대로');
  assert.equal(foeBeast('tw', '진흙'), 'twEarth', '다른 곳의 진흙 뒤틀린 자는 흙 형상 그대로');
  assert.ok(!beastDyed('mushroomTurtle') && !beastDyed('purpleMushroom'), '버섯 적은 물들이지 않는다');
  for (const name of ['chicken', 'sheep', 'cow'] as const) { // 나중에 더한 그림이 가축 아이콘의 점 자리를 밀지 않는다
    const [, x, y] = ICONS[name], { at, w, h } = BEAST_LOOKS[name];
    assert.ok(Number(x) >= at[0] && Number(x) < at[0] + w * 3 && Number(y) >= at[1] && Number(y) < at[1] + h * 4, `${name} 아이콘 자리`);
  }
  assert.ok(!beastDyed('bear') && !beastDyed('cow') && beastDyed('twEarth'), '털빛이 있는 짐승은 물들이지 않는다');
  assert.equal(beastTone(40, 50, 70, [255, 0, 0]), null, '테두리와 그림자는 물들이지 않는다');
  assert.deepEqual([0, 160, 320, 480].map((t) => beastFrame(true, t, 0)), [0, 1, 2, 1]);
  assert.equal(beastFrame(false, 320, 0), 1, '서 있으면 가운데 장면이다');
}

{ // 회관 던전과 지하실의 통로는 벽과 같은 팩의 돌로 마감한다 (2026-12-30)
  const stone = Object.entries(MANA_ROOMS).filter(([, r]) => r.stone);
  const passed = Object.entries(MANA_ROOMS).filter(([, r]) => r.pack === 'dungeon' && r.doors?.length);
  assert.deepEqual(stone.map(([name]) => name), passed.map(([name]) => name), '던전 재료로 지은 방의 통로는 모두 돌이다');
  assert.equal(stone.length, 25, '회관 던전과 지하실 24곳');
  for (const [, r] of stone) {
    assert.equal(r.pack, 'dungeon');
    assert.ok(r.doors!.every(([, y, w]) => w >= 2 && y >= wallRows('dungeon')), '벽 끝 모서리가 설 자리');
    assert.ok((r.gates ?? []).every(([x, , w, h]) => x % 2 === 0 && w === 2 && h === wallRows('dungeon')), '돌 문틀은 두 칸 너비, 벽 높이다');
  }
  for (const n of ['stoneEndL', 'stoneEndR', 'stoneDoor']) assert.deepEqual([ROOM_CUTS[`in|${n}`].file, ROOM_CUTS[`in|${n}`].at[3]], [ROOM_CUTS['in|wall|dungeon'].file, wallRows('dungeon')], `${n}: 벽과 같은 팩, 같은 높이`);
  assert.equal(ROOM_CUTS['in|stonePost'].file, ROOM_CUTS['in|wall|dungeon'].file, '지하실 돌기둥도 벽과 같은 팩');
}
console.log('새 마을 배치 테스트 통과');
