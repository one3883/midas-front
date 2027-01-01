// 남서 지역(네 계절 땅): 지도 칸과 그림 자료, 돌문·경고판, 나무다리, 동굴, 떠도는 것이 사는 칸 (docs/southwest.md)
import { PLAYER_ID } from '../src/game/units/thoughts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { rockPainter } from './southwest-rocks.mjs';
import type { PartName } from '../src/game/core/types';
import { CAVE_RECTS, caveFront, caveRoomAt, pitAt } from '../src/game/map/caves';
import { initVillage } from '../src/game/initVillage';
import { G } from '../src/game/core/state';
import { OUTING_SPOTS } from '../src/game/combat/outing';
import { B, BIG_TREES, EXIT_W, H, I, LOGGING_TREES, ORE_NODES, W, epass, forestT, outdoorSpot, pass, roomSight, swHuntT, tile, wasteT, wildT } from '../src/game/map/map';
import { bfs, cheb } from '../src/game/map/path';
import { CAVES, CAVE_PAIRS, DECKS, STONE_GATES, SW_TOP, inSouthwest } from '../src/game/map/southwestPlan';
import { GRAVE, ROAD } from '../src/game/map/tiles';
import { places } from '../src/game/map/town';
import { digGrave, graveSpot, graves } from '../src/game/map/traces';
import { caveDir, deckStep, deckUnder, playerPath } from '../src/game/player/deck';
import { move } from '../src/game/player/actions';
import { P } from '../src/game/player/player';
import { gatherTargetAt } from '../src/game/rules/gathering';
import { loadGame, saveGame } from '../src/game/save';
import { buildWild } from '../src/game/render/manaWild';
import { SW_CUTS, SW_GROUND, SW_STAND } from '../src/game/render/southwestArt';
import { dialogKey, dialogOpen } from '../src/game/ui/choice';
import { spawnWildlife, swBearDen, updateFoe } from '../src/game/units/foes';
import { FOREST_KING_ANCHOR } from '../src/game/units/forestKing';
import { attitudeOf, checkDiscovery } from '../src/game/units/awareness';
import { duelPack, duelTarget } from '../src/game/combat/duel';
import { jobNow } from '../src/game/rules/relicArms';
import { foeOf, heroOf, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { FOES as ROW_FOES, LOOKS } from '../src/game/battle-dd/monsters';
import { autoAct, mkUnit, newBattle, shellUp } from '../src/game/battle-dd/engine';
import { ITEM_NAMES } from '../src/game/player/inventory';
import { ETERNAL_POSTS } from '../src/game/map/eternalPosts';
import { POSTS, POST_FIBERS, POST_FLOWERS, POST_HERBS, POST_ORES } from '../src/game/map/southwestPosts';
import { postFoeStep } from '../src/game/units/postFoes';
import { postCells, postRoused, postSpec } from '../src/game/units/postZones';
import { makePostFoe, postManned, southwestPostsTurn, watchFoes } from '../src/game/village/southwestPosts';
import { gateHeld, southwestHint, southwestThingAt, southwestTurn, touchSouthwest } from '../src/game/village/southwest';
import { BOSS_LOOKS, bossFrame, bossOf, bossReach } from '../src/game/render/bossArt';

const rows = readFileSync('scripts/southwest-cells.txt', 'utf8').replace(/\r/g, '').split('\n').filter((r) => r.length);
const SOUTH_GATE = [137, 190] as const;
// 유료 시트 없이도 경사 양끝의 높이와 굴 위의 흙 덮개를 확인한다.
{
  const tops = [4, 5, 7, 6, 6];
  const marks = Array.from({ length: 10 }, () => Array(5).fill('.'));
  const strokes: number[][] = [];
  const rocks = rockPainter({
    wall: (x: number, y: number) => y === tops[x] || y === tops[x] + 1,
    run: (x: number) => ({ t: tops[x], b: tops[x] + 1, top: 1, low: 0 }),
    grassy: () => false, mk: marks, F: null,
    put: (_: unknown, ...stroke: number[]) => strokes.push(stroke),
  });
  for (let x = 0; x < 4; x++) assert.ok(rocks.slope(x, tops[x]));
  const caps = strokes.filter(([, sy, , h]) => sy === 160 && h === 16);
  assert.equal(caps.length, 64);
  for (let i = 1; i < caps.length; i++) assert.ok(Math.abs(caps[i][5] - caps[i - 1][5]) <= 2);
  marks[5][1] = 's';
  assert.equal(rocks.slope(1, 5), false);
  strokes.length = 0;
  rocks.cave(2, 7);
  assert.ok(strokes.some(([, sy, , , dx, dy]) => sy === 160 && dx === 40 && dy === 96));
  assert.ok(strokes.every(([, , , h, , dy]) => dy + h <= 9 * 16));
  strokes.length = 0;
  rocks.cave(2, 8);
  assert.ok(strokes.every(([, sy]) => sy < 64));
}
const flood = (x: number, y: number, ok: (x: number, y: number) => boolean) => {
  const seen = new Set([I(x, y)]);
  for (const i of seen) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = (i % W) + dx, ny = Math.floor(i / W) + dy;
    if (nx >= 0 && nx < W && ny >= 0 && ny < 240 && ok(nx, ny)) seen.add(I(nx, ny));
  }
  return seen;
};
const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
let clock = 1000;
performance.now = () => (clock += 1000); // 걸음 박자를 기다리지 않는다
initVillage();
G.paused = false;

// 서쪽 지름길 어귀는 나무가 가리지 않고, 경고판 위 숲에는 들어갈 틈이 없다 (2026-12-30 사용자 요청)
{
  for (let y = 205; y <= 213; y++) for (let x = 10; x <= 17; x++) {
    assert.equal(rows[y - SW_TOP][x], '.', `지름길 ${x},${y}`);
    for (const [cut, px, py, z] of SW_STAND) {
      const [, , w, h] = SW_CUTS[cut];
      // 앞에 선 큰 나무의 그림이 길 가운데(x 11~14)에 선 사람을 덮지 않는다
      if (x >= 11 && x <= 14 && w >= 32 && h >= 80 && z > y + 1) assert.ok(!(px < x * 16 + 16 && px + w > x * 16 && py < y * 16 + 16 && py + h > y * 16), `길을 덮는 나무 ${px / 16},${py / 16}`);
    }
  }
  for (let y = 206; y <= 213; y++) for (let x = 19; x <= 34; x++) assert.equal(rows[y - SW_TOP][x], 'T', `숲의 틈 ${x},${y}`);
}

// 지도 칸 = 확정한 배치. 심은 나무·광맥·팻말만 더 막는다
{
  let walk = 0, extra = 0;
  for (let y = SW_TOP; y < 240; y++) for (let x = 0; x < 179; x++) {
    const c = rows[y - SW_TOP][x];
    assert.equal(c !== ' ', inSouthwest(x, y), `남서 구역의 칸 ${x},${y}`);
    if (c === ' ') continue;
    if ('T#Do'.includes(c)) assert.ok(!pass(x, y), `막힌 칸 ${x},${y} (${c})`);
    else if (pass(x, y)) walk++;
    else extra++;
    if (c === '=' && pass(x, y)) assert.equal(tile[I(x, y)], ROAD, `길 ${x},${y}`);
  }
  assert.ok(walk > 8000 && extra < 120, `걷는 칸 ${walk}, 더 막힌 칸 ${extra}`);
}

// 그림과 충돌: 동굴 그림이 덮는 칸은 밟지 못하고 앞 두 칸은 비어 있다. 턱은 계단으로만 오른다
{
  CAVES.forEach(([x, y], k) => {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) assert.ok(!pass(x + i, y + j), `${k + 1}번 동굴 그림 위 ${x + i},${y + j}`);
    assert.ok(pass(x, y + 2) && pass(x + 1, y + 2), `${k + 1}번 동굴 앞`);
  });
  // 벌목 나무의 잎(위로 여섯 칸, 옆으로 두 칸)이 동굴과 돌문을 가리지 않는다
  for (const t of LOGGING_TREES) {
    CAVES.forEach(([x, y], k) => assert.ok(t.x < x - 3 || t.x > x + 3 || t.y < y || t.y > y + 7, `${k + 1}번 동굴을 가린 나무 ${t.x},${t.y}`));
    for (const { name, gate: [x, y], sign: [sx, sy] } of STONE_GATES) assert.ok((t.x < sx - 3 || t.x > sx + 5 || t.y < sy || t.y > sy + 6) && (t.x < x - 3 || t.x > x + 6 || t.y < y - 5 || t.y > y + 6), `${name} 문 앞의 나무 ${t.x},${t.y}`);
  }
  // 동굴 곁의 돌계단 둘과, 두 칸을 같은 줄에 맞춘 돌계단 셋
  for (const [x, y, h] of [[7, 174, 2], [48, 174, 4], [20, 128, 2], [52, 150, 2], [58, 158, 2]]) for (let j = -1; j <= h; j++) for (const i of [0, 1]) assert.ok(pass(x + i, y + j), `돌계단 ${x + i},${y + j}`);
  // 석탑 터 뒤쪽 턱은 북쪽 숲길에서 바로 오르지 못한다
  for (let x = 21; x <= 31; x++) assert.ok(!pass(x, 112), `석탑 터 북쪽 턱 ${x}`);
  // 크레이터 턱: 문 양옆의 세 줄 돌계단으로만 오른다. 계단을 막으면 앞길에서 닿지 않는다
  for (const [x, d] of [[23, 1], [30, -1]]) for (let y = 219; y <= 221; y++) for (const i of [-1, 0, 1, 2]) assert.ok(pass(x + d * i, y), `크레이터 돌계단 ${x + d * i},${y}`);
  const near = (x: number, y: number) => pass(x, y) && x >= 12 && x <= 46 && y >= 214 && y <= 221;
  assert.ok(flood(26, 216, near).has(I(35, 220)) && flood(26, 216, near).has(I(19, 221)), '계단으로 양쪽 턱에 오른다');
  const shut = flood(26, 216, (x, y) => near(x, y) && !((x === 23 || x === 30) && y >= 219));
  assert.ok(!shut.has(I(35, 220)) && !shut.has(I(19, 221)), '계단 말고는 턱에 오르지 못한다');
}

// 그림 자료: 칸마다 바탕이 하나씩 있고, 서 있는 것의 조각이 다 있다. 숲을 저절로 세우는 옛 그리기는 이 땅에 손대지 않는다
{
  assert.equal(SW_GROUND.length, 240 - SW_TOP);
  assert.ok(SW_GROUND.every((r) => r.length === 179 * 2));
  assert.ok(SW_STAND.length > 100 && SW_STAND.every(([cut]) => SW_CUTS[cut]));
  // 자리는 지도 전체에서 센 점이다: 그림의 맨 아랫줄이 앞뒤를 가리는 줄과 맞고, 문과 경고판이 제 칸에 선다
  for (const [cut, , y, z] of SW_STAND) assert.ok(Math.abs((y + SW_CUTS[cut][3]) / 16 - 1 - z) <= 2.5, `그림 ${cut} 밑동 ${y}, 줄 ${z}`);
  const stands = (x: number, y: number) => SW_STAND.some(([cut, px, py]) => { const [, , w, h] = SW_CUTS[cut]; return w === 48 && px / 16 <= x && (px + w) / 16 > x && py / 16 <= y && (py + h) / 16 > y; });
  for (const g of STONE_GATES) assert.ok(stands(...g.sign), `${g.name} 경고판 그림이 제자리에 선다`);
  const wild = buildWild();
  assert.ok(wild.props.every((p) => !inSouthwest(p.x, p.y)), '남서 땅에는 저절로 세우는 나무·바위가 없다');
}

// 없앤 것: 집터·나무꾼 집·고원 나무집. 번호 자리는 성 안 새 빈집 둘이 이어받았다 (2026-12-28)
{
  assert.ok(!places.some((p) => p.type === 'lot' || p.name.startsWith('나무꾼 집') || p.name.startsWith('고원 나무집')));
  assert.ok(!B.some((b) => b.gone));
  B.forEach((b, i) => assert.equal(b.id, i));
}

// 닿는 곳: 문·다리·동굴 없이 걸어서 두 출구와 외출 자리에 닿고, 세 돌문 안은 닿지 않는다
const open = flood(...SOUTH_GATE, pass);
{
  for (const [name, [x, y]] of [['서쪽 교역로', EXIT_W], ['숲의 왕', FOREST_KING_ANCHOR], ...OUTING_SPOTS.map((s) => [s.name, s.at])] as [string, [number, number]][]) assert.ok(open.has(I(x, y)), `${name}에 걸어서 닿는다`);
  assert.ok(open.has(I(12, 190)), '서쪽 출구에서 석탑 터로 가는 숲길이 열려 있다');
  for (const g of STONE_GATES) {
    const [x, y] = g.gate;
    for (let k = 0; k < 4; k++) assert.ok(!pass(x + k, y), `${g.name} 문은 막혀 있다`);
    assert.ok(!open.has(I(x + 1, y + g.into)) || g.id === 'rocks', `${g.name} 안쪽은 걸어서 닿지 않는다`);
    assert.ok(pass(x + 1, y + g.into) && pass(x + 1, y - g.into), `${g.name} 문 앞뒤에 설 수 있다`);
    assert.ok(open.has(I(x + 1, y - g.into)), `${g.name} 문 앞에 닿는다`);
  }
}

// 떠도는 것은 걸어 닿는 칸에만 산다
{
  for (const [name, list] of [['황무지', wasteT], ['들', wildT], ['숲가', forestT], ['사냥터', swHuntT]] as const) {
    const there = list.filter(([x, y]) => inSouthwest(x, y));
    assert.ok(there.length > 20, `${name} ${there.length}칸`);
    assert.ok(there.every(([x, y]) => open.has(I(x, y))), `${name} 칸은 모두 남문에서 걸어 닿는다`);
  }
  const den = swBearDen();
  assert.ok(den && open.has(I(...den)), '곰이 머물 자리가 있다');
  // 남서 곰은 날마다 다른 자리로 옮기고, 거기까지 스스로 걸어간다
  assert.ok(new Set(Array.from({ length: 10 }, (_, d) => String(swBearDen(d)))).size >= 6, '날마다 자리가 바뀐다');
  const saved = { mins: G.mins, foes: G.foes, npcs: G.npcs, gone: P.gone };
  G.foes = []; G.npcs = []; P.gone = true;
  spawnWildlife(true);
  const bear = G.foes.find((f) => f.kind === 'bear' && f.swWild)!;
  G.foes = [bear];
  for (let day = 0; day < 4; day++) {
    G.mins += 1440;
    const at = swBearDen()!;
    spawnWildlife(false);
    assert.deepEqual(bear.den, at, '아침에 머무는 자리가 옮겨진다');
    G.foes = [bear];
    for (let i = 0; i < 600 && cheb(bear, { x: at[0], y: at[1] }) > 10; i++) updateFoe(bear);
    assert.ok(cheb(bear, { x: at[0], y: at[1] }) <= 10, `곰이 ${at}까지 걸어간다 (지금 ${bear.x},${bear.y})`);
  }
  G.mins = saved.mins; G.foes = saved.foes; G.npcs = saved.npcs; P.gone = saved.gone;
}

// 돌문: 누르면 묻고, 들어가면 안쪽에 선다. 지키는 적이 살아 있으면 나오지 못한다
for (const g of STONE_GATES) {
  const [x, y] = g.gate, out = y - g.into, inside = y + g.into;
  [P.x, P.y] = [x + 1, out];
  P.onDeck = undefined;
  assert.ok(southwestHint().includes('돌문'));
  assert.ok(touchSouthwest() && dialogOpen());
  dialogKey('2');
  assert.deepEqual([P.x, P.y], [x + 1, out], '돌아서면 그 자리다');
  touchSouthwest();
  dialogKey('1');
  assert.deepEqual([P.x, P.y], [x + 1, inside], `${g.name} 안으로 들어선다`);
  const guard = { ...G.foes[0], kind: 'bear', gate: g.id, follow: undefined, x: 0, y: 0 } as unknown as typeof G.foes[number];
  G.foes.push(guard);
  assert.ok(gateHeld(g));
  touchSouthwest();
  dialogKey('1');
  assert.equal(P.y, inside, '지키는 적이 있으면 나오지 못한다');
  G.foes.splice(G.foes.indexOf(guard), 1);
  touchSouthwest();
  dialogKey('1');
  assert.equal(P.y, out, '적이 없으면 나온다');
  const board = southwestThingAt(g.sign[0], g.sign[1])!;
  assert.ok(open.has(I(...board.to)), `${g.name} 경고판 곁 ${board.to}에 걸어서 닿는다`);
  [P.x, P.y] = board.to;
  assert.ok(board.near());
  assert.ok(southwestHint().includes('경고판') && touchSouthwest() && dialogOpen());
  dialogKey('1');
  for (let k = 0; k < 5 && dialogOpen(); k++) dialogKey('Escape');
  assert.ok(southwestThingAt(x + 1, y) && southwestThingAt(g.sign[0], g.sign[1]) && !southwestThingAt(x + 1, y + 6 * g.into));
}

// 걷는 시험 동안 떠돌이 곰이 끼어들지 않게 치워 둔다 (자리가 판마다 달라 가끔 싸움이 난다)
const roaming = G.foes;
G.foes = [];

// 나무다리: 양 끝에서만 오르내리고, 위에서는 다리 두 줄을 벗어나지 못한다. 밑은 그대로 지나다닌다
for (const d of DECKS) {
  assert.ok(pass(d.x - 1, d.y) && pass(d.x + d.w, d.y), '다리 양 끝에 땅이 있다');
  let [x, y, on] = [d.x - 1, d.y, false];
  for (let k = 0; k <= d.w; k++) {
    const s = deckStep(x, y, on, 1, 0);
    assert.ok(s, `다리 ${d.x},${d.y} ${k}걸음째`);
    [x, y] = s.at; on = s.on;
    assert.equal(on, k < d.w);
  }
  assert.deepEqual([x, y], [d.x + d.w, d.y]);
  assert.equal(deckStep(d.x + 3, d.y, true, 0, -1), null, '난간 너머로 나가지 못한다');
  assert.equal(deckStep(d.x + 3, d.y - 1, false, 0, 1), undefined, '골짜기에서는 다리에 오르지 않는다');
  assert.ok(pass(d.x + 3, d.y) && deckUnder(d.x + 3, d.y) === d, '다리 밑을 지나다닌다');
  // 방향키로 건너고, 눌러서 걷는 길도 다리를 지난다
  [P.x, P.y] = [d.x - 1, d.y];
  for (let k = 0; k <= d.w; k++) move(1, 0);
  assert.deepEqual([P.x, P.y, !!P.onDeck], [d.x + d.w, d.y, false], '걸어서 건넌다');
  const way = playerPath(d.x - 1, d.y, d.x + d.w, d.y)!;
  assert.deepEqual(way, Array.from({ length: d.w + 1 }, (_, k) => I(d.x + k, d.y)), '눌러서 걷는 길이 다리를 지난다');
}

// 동굴: 열두 곳이 굴 방 여섯으로 둘씩 이어진다. 앞 칸에서 위로 걸으면 방으로, 방에서 트인 쪽으로 걸으면 바깥 동굴 앞으로 나온다
const roomFlood = (r: (typeof CAVE_RECTS)[number], x: number, y: number) => {
  const seen = new Set([I(x, y)]);
  for (const i of seen) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = (i % W) + dx, ny = Math.floor(i / W) + dy;
    if (caveRoomAt(nx, ny) === r && pass(nx, ny)) seen.add(I(nx, ny));
  }
  return seen;
};
{
  assert.deepEqual(CAVE_PAIRS.flat().sort((a, b) => a - b), CAVES.map((_, k) => k + 1));
  assert.deepEqual(CAVE_RECTS.map((r) => [...new Set(r.doors.map((d) => d.cave))]).sort((a, b) => a[0] - b[0]), CAVE_PAIRS.map((p) => [...p]), '방마다 정한 짝을 잇는다');
  for (const r of CAVE_RECTS) {
    assert.ok(r.x >= 0 && r.x + r.w <= W && r.y + r.h <= H && r.y >= 432, `${r.name}은 지도 파일 아래에 있다`);
    assert.ok(r.cells.length === r.h && r.cells.every((c) => c.length === r.w));
    assert.deepEqual(roomSight(r.x + 5, r.y + 5).rect, r, '카메라를 방에 묶는다');
    assert.deepEqual(outdoorSpot(r.x + 5, r.y + 5), r.door, '지도에는 바깥 동굴 앞으로 표시한다');
    const [ia, ib] = r.doors.filter((d) => !d.out).map((d) => d.cells[0]), inside = roomFlood(r, r.x + ia[0], r.y + ia[1]);
    assert.ok(inside.has(I(r.x + ib[0], r.y + ib[1])), `${r.name}: 두 입구가 걸어서 이어진다`);
    for (const d of r.doors) d.cells.forEach(([cx, cy], k) => {
      const [fx, fy] = caveFront(d.cave);
      assert.ok(pass(fx + k, fy));
      if (!d.out) {
        [P.x, P.y] = [fx + k, fy];
        P.onDeck = undefined;
        assert.equal(southwestHint(), '위로 걸으면 동굴');
        move(0, 1);
        assert.ok(!caveRoomAt(P.x, P.y), '아래로 걸으면 들어가지 않는다');
        [P.x, P.y] = [fx + k, fy];
        move(0, -1);
        assert.deepEqual([P.x, P.y], [r.x + cx, r.y + cy], `${d.cave}번으로 들어간다`);
      } else [P.x, P.y] = [r.x + cx, r.y + cy];
      const dir = d.up ? -1 : 1;
      assert.equal(caveDir(P.x, P.y), dir);
      assert.equal(southwestHint(), dir < 0 ? '위로 걸으면 밖' : '아래로 걸으면 밖');
      move(0, dir);
      assert.deepEqual([P.x, P.y], [fx + k, fy], `${d.cave}번 앞으로 나온다`);
    });
    // 구덩이: 곧장 들어서면 떨어지고 두 다리만 조금 다친다. 비스듬히는 빠지지 않는다
    r.land.forEach(([lx, ly], k) => {
      let rim: [number, number, number, number] | undefined;
      for (let y = 0; y < r.h && !rim; y++) for (let x = 0; x < r.w && !rim; x++) {
        if (!inside.has(I(r.x + x, r.y + y))) continue;
        const go = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dy]) => r.cells[y + dy]?.[x + dx] === String(k));
        if (go) rim = [r.x + x, r.y + y, go[0], go[1]];
      }
      assert.ok(rim, `${r.name} ${k}번째 구덩이 가장자리에 걸어서 닿는다`);
      const [x, y, dx, dy] = rim, land: [number, number] = [r.x + lx, r.y + ly];
      assert.ok(!pass(x + dx, y + dy) && pitAt(x + dx, y + dy), '길찾기는 구덩이를 밟지 않는다');
      [P.x, P.y] = [x, y];
      assert.ok(southwestHint().startsWith('구덩이'));
      const before = structuredClone(P.body);
      move(dx, dy);
      assert.deepEqual([P.x, P.y], land, `${r.name} ${k}번째 구덩이`);
      for (const part of ['몸통', '머리', '왼팔', '오른팔', '왼다리', '오른다리'] as PartName[]) assert.equal(P.body[part].hp, before[part].hp - (part.includes('다리') ? 1 : 0), part);
      // 다친 다리로 떨어져도 다리를 잃지 않는다
      P.body.왼다리.hp = 1;
      [P.x, P.y] = [x, y];
      move(dx, dy);
      assert.equal(P.body.왼다리.hp, 1);
      P.body = before;
      // 구덩이를 누르면 가장자리까지 가서 들어선다
      [P.x, P.y] = [r.x + ia[0], r.y + ia[1]];
      const tap = southwestThingAt(x + dx, y + dy)!;
      [P.x, P.y] = tap.to;
      assert.ok(tap.near());
      move(...(tap.go!() as [number, number]));
      assert.deepEqual([P.x, P.y], land, '눌러서도 떨어진다');
      const [hx, hy] = land;
      const back = r.doors.some((d) => playerPath(hx, hy, ...caveFront(d.cave)));
      assert.ok(back, '떨어진 곳에서 밖으로 나가는 길이 있다');
    });
  }
  // 작은 굴의 물 건너 방은 걸어서 못 가고 구덩이로만 닿는다
  const small = CAVE_RECTS.find((r) => r.name === '작은 굴')!, [ax, ay] = small.doors[0].cells[0];
  assert.ok(!roomFlood(small, small.x + ax, small.y + ay).has(I(small.x + small.land[0][0], small.y + small.land[0][1])));
  // 바깥 입구를 눌러도 들어간다
  [P.x, P.y] = caveFront(1);
  const mouth = southwestThingAt(CAVES[0][0], CAVES[0][1] + 1)!;
  assert.ok(mouth.near());
  assert.deepEqual(mouth.go!(), [0, -1]);
  CAVES.forEach(([x, y], k) => assert.ok(playerPath(...SOUTH_GATE, x, y + 2), `${k + 1}번 동굴까지 길이 있다`));
}

G.foes = roaming;

// 구리 굴의 광맥: 네 칸 바위 어디를 쳐도 한 광맥이고, 곁에 설 자리가 있다
{
  const ores = ORE_NODES.filter((o) => caveRoomAt(o.x, o.y));
  assert.equal(ores.length, 5);
  const mine = CAVE_RECTS.find((r) => r.name === '구리 굴')!, inside = roomFlood(mine, mine.x + mine.doors[0].cells[0][0], mine.y + mine.doors[0].cells[0][1]);
  for (const o of ores) {
    const four = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => [o.x + dx, o.y + dy]);
    for (const [x, y] of four) assert.ok(gatherTargetAt(I(x, y))?.key === I(o.x, o.y) && gatherTargetAt(I(x, y))?.kind === 'copper' && !pass(x, y));
    assert.ok(four.some(([x, y]) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => inside.has(I(x + dx, y + dy)))), `광맥 ${o.x},${o.y} 곁에 선다`);
  }
}

// 굴에서 헤어진 사람은 주인공이 멀어지면 남문 앞으로 내려온다. 함께 다니는 사람과 쓰러진 사람은 그대로다
{
  const r = CAVE_RECTS[0], at: [number, number] = [r.x + r.land[0][0], r.y + r.land[0][1]], n = G.npcs[0], was = [n.x, n.y, n.follow] as const;
  [n.x, n.y] = at;
  n.follow = false;
  [P.x, P.y] = [at[0] + 1, at[1]];
  southwestTurn();
  assert.deepEqual([n.x, n.y], at, '곁에 있는 동안은 그대로다');
  [P.x, P.y] = SOUTH_GATE;
  n.follow = true;
  southwestTurn();
  assert.deepEqual([n.x, n.y], at);
  n.follow = false;
  southwestTurn();
  assert.ok(cheb(n, { x: SOUTH_GATE[0], y: SOUTH_GATE[1] }) <= 2, '남문 앞으로 내려온다');
  [n.x, n.y, n.follow] = [was[0], was[1], was[2]];
}

// 굴 안에서 저장하고 불러와도 그 자리다
{
  const r = CAVE_RECTS[4], [cx, cy] = r.doors[0].cells[0];
  [P.x, P.y] = [r.x + cx, r.y + cy];
  saveGame();
  [P.x, P.y] = SOUTH_GATE;
  loadGame();
  assert.deepEqual([P.x, P.y], [r.x + cx, r.y + cy]);
}

// 주민과 짐승의 길찾기는 동굴과 다리를 모른다
{
  const [a] = CAVE_PAIRS.map(([m, n]) => [CAVES[m - 1], CAVES[n - 1]]).filter(([m, n]) => !open.has(I(m[0], m[1] + 2)) !== !open.has(I(n[0], n[1] + 2)));
  if (a) assert.equal(bfs(a[0][0], a[0][1] + 2, a[1][0], a[1][1] + 2, epass), null);
}

// 채집물: 단풍나무와 구리 광맥이 남아 있고 모두 닿는다
{
  const maples = BIG_TREES.filter((t) => t.kind === 'maple');
  assert.equal(maples.length, 6);
  const beside = (cells: Set<number>) => (x: number, y: number) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => cells.has(I(x + dx, y + dy)));
  const near = beside(open), ochreGate = STONE_GATES.find((g) => g.id === 'ochre')!, inRuins = beside(flood(ochreGate.gate[0] + 1, ochreGate.gate[1] + 1, pass));
  for (const t of maples) assert.ok(near(t.base!.x, t.base!.y), `단풍나무 ${t.base!.x},${t.base!.y}`);
  for (const o of ORE_NODES) if (inSouthwest(o.x, o.y) && !POST_ORES.includes(o as (typeof POST_ORES)[number])) assert.ok(near(o.x, o.y), `광맥 ${o.x},${o.y}`);
  // 적이 지키는 자리의 광맥: 산의 웅덩이는 걸어서, 유적은 황토 바위밭 돌문을 지나 닿는다
  for (const o of POST_ORES) assert.ok(near(o.x, o.y) || inRuins(o.x, o.y), `광맥 ${o.x},${o.y}`);
}

// 새 무덤은 남문 서쪽 길가의 무덤 터 둘레에 묻힌다
{
  const yard = places.find((p) => p.name === '무덤 터')!, at = graveSpot();
  assert.ok(Math.hypot(at[0] - Number(yard.x) / 8, at[1] - Number(yard.y) / 8) <= 4, `무덤 자리 ${at}`);
  digGrave('시험', at);
  assert.equal(tile[I(...at)], GRAVE);
  graves.delete(I(...at));
}
// 구역을 지키는 적: 대열, 구역 안에서만 움직임, 들어와야 싸움, 전리품과 다시 나타남, 지름길의 절반
{
  const DAY = 1440, everywhere = new Set<number>();
  for (const p of POSTS) {
    const cells = postCells(p);
    for (const f of p.foes) {
      assert.ok(cells.has(I(...(f.at as [number, number]))), `${p.name} ${f.name} 자리는 구역 안의 걷는 칸이다`);
      assert.ok(LOOKS.has(f.row.slice(0, -2)), f.row);
      for (const [id] of f.loot.items ?? []) assert.ok(ITEM_NAMES[id], `전리품 ${id}`);
      for (const text of [f.name, f.desc, p.open]) assert.ok(!/\[임시\]|변환|기둥/.test(text), text);
    }
    assert.equal(new Set(p.foes.map((f) => f.at.join())).size, p.foes.length);
    for (const c of cells) { assert.ok(!everywhere.has(c), '구역끼리 겹치지 않는다'); everywhere.add(c); }
  }
  for (const id of ['pitTop', 'pitMiddle', 'pitBottom', 'altar', 'yard']) {
    const [x0, y0, x1, y1] = POSTS.find((p) => p.id === id)!.rect;
    const close = [...POST_ORES, ...POST_HERBS, ...POST_FIBERS].filter((o) => o.x >= x0 - 7 && o.x <= x1 + 7 && o.y >= y0 - 3 && o.y <= y1 + 3);
    assert.ok(close.length >= 4, `${id} 둘레에 재료가 있다`);
  }
  for (const o of POST_ORES) {
    assert.ok(gatherTargetAt(I(o.x, o.y)) && !pass(o.x, o.y), `광맥 ${o.x},${o.y}`);
    assert.ok('.='.includes(rows[o.y - SW_TOP][o.x]), `광맥은 빈 땅에 놓는다 ${o.x},${o.y}`);
    assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => pass(o.x + dx, o.y + dy)), `광맥 ${o.x},${o.y} 곁에 설 수 있다`);
  }
  for (const h of [...POST_HERBS, ...POST_FLOWERS, ...POST_FIBERS]) assert.ok(pass(h.x, h.y), `풀 ${h.x},${h.y}`);

  let duel: RowDuel | undefined, done = () => {};
  setRowView((row, onDone) => { duel = row; done = onDone; return { destroy() {} }; });
  const crowd = G.npcs;
  G.npcs = [];
  G.foes = []; // 지나가던 곰이 먼저 덤비면 구역 적을 볼 수 없다
  P.story = 'main';
  P.onDeck = undefined;
  P.stress = 0;
  G.mins = 40 * DAY + 12 * 60;
  const mine = (id: string) => G.foes.filter((f) => f.post === id);
  const leave = () => { [P.x, P.y] = [137, 100]; southwestPostsTurn(); };
  // 실내 방은 지도 아래쪽(y 248부터)에 붙어 있다. 방 안에 있을 때 바로 위의 마당을 '가깝다'고 치지 않는다
  G.swPosts = null;
  [P.x, P.y] = [146, 250];
  southwestPostsTurn();
  assert.ok(!G.foes.some((f) => f.post), '실내에서는 구역의 적을 세우지 않는다');
  leave();
  assert.ok(!G.foes.some((f) => f.post), '멀리 있으면 아무도 없다');
  for (const p of POSTS) {
    leave();
    for (const part of Object.values(P.body!)) if (part && typeof part === 'object' && 'max' in part) part.hp = part.max; // 앞 구역에서 다친 몸으로 들어서면 첫 라운드에 죽을 수 있다
    if (p.id === 'crater') P.jobGrowth = { ...P.jobGrowth, [jobNow(P)]: { level: 6, have: 0, skill: 4 } }; // 원작 D단계라 경험 없는 혼자는 첫 차례도 못 받고 쓰러진다
    G.swPosts = null;
    while (!postManned(p)) G.mins += DAY;
    const [x0, , , y1] = p.rect, cells = postCells(p);
    [P.x, P.y] = [x0 - 12, y1];
    southwestPostsTurn();
    const foes = mine(p.id);
    assert.equal(foes.length, p.foes.length, `${p.name} 적이 선다`);
    southwestPostsTurn();
    assert.equal(mine(p.id).length, foes.length, '두 번 세우지 않는다');
    // 구역 밖에서는 서성이기만 하고 덤비지 않는다
    for (let k = 0; k < 200; k++) {
      G.tick++;
      for (const f of foes) postFoeStep(f);
      checkDiscovery();
      assert.ok(foes.every((f) => cells.has(I(f.x, f.y))), `${p.name} 구역을 나가지 않는다`);
    }
    assert.ok(!duel && foes.every((f) => !postRoused(f)), `${p.name} 밖에서는 싸움이 나지 않는다`);
    if (!p.gate) assert.ok(foes.some((f) => f.x !== p.foes[f.slot!].at[0] || f.y !== p.foes[f.slot!].at[1]), '제자리 둘레를 서성인다');
    // 들어서면 다가와 싸움이 난다. 적은 자료에 적힌 차례대로 선다
    const step = [...cells].find((c) => !foes.some((f) => I(f.x, f.y) === c) && foes.some((f) => cheb(f, { x: c % W, y: Math.floor(c / W) }) <= 4))!;
    [P.x, P.y] = [step % W, Math.floor(step / W)];
    for (let k = 0; k < 40 && !duel; k++) { G.tick++; for (const f of foes) if (!duel) postFoeStep(f); if (!duel) checkDiscovery(); }
    assert.ok(duel, `${p.name} 들어서면 싸움이 난다`);
    const row = duel as RowDuel;
    assert.deepEqual(row.foes.map((s) => (s.ref as typeof G.foes[number]).name), p.foes.map((f) => f.name), `${p.name} 대열`);
    assert.ok(row.battle.foes.reduce((n, u) => n + u.profile.size, 0) <= 4);
    assert.ok(row.battle.foes.every((u) => u.profile.skills.every((s) => s.name)));
    // 이긴다
    const bodies = () => (G.storeRelics ?? []).filter((r) => r.body && r.state.kind === 'raw' && r.state.owner === PLAYER_ID);
    const cash = G.money, cores = bodies().length;
    for (const s of row.foes) row.battle.slain[s.unit.id] = 'hero0';
    row.battle.outcome = 'win';
    G.questBoard = { taken: { id: p.id, pay: 1, until: 999 } };
    duel = undefined;
    done();
    assert.ok(G.questBoard.taken!.won, `${p.name} 이기면 맡은 의뢰가 끝난다`);
    G.questBoard = null;
    assert.equal(mine(p.id).length, 0, `${p.name} 비었다`);
    // 보통 구역의 굳은 몸은 날마다 다시 나오는 만큼 드물다. 보스(확률 1)는 늘 나온다 (확률은 test-quest-party 17번)
    const got = bodies().length - cores, sure = p.foes.filter((f) => f.loot.core === 1).length;
    assert.ok(got >= sure && got <= p.foes.filter((f) => f.loot.core).length, `굳은 몸 ${got}`);
    assert.ok(bodies().slice(cores).every((r) => r.body === (p.foes.some((f) => f.boss) ? '영웅' : '일반')), '보통 적은 일반, 보스는 영웅');
    assert.ok(G.money - cash >= p.foes.reduce((n, f) => n + (f.loot.money?.[0] ?? 0), 0), '닢');
    assert.equal(G.swPosts!.won[p.id], Math.floor(G.mins / DAY));
    leave();
    [P.x, P.y] = [x0 - 12, y1];
    southwestPostsTurn();
    assert.equal(mine(p.id).length, 0, '그날은 다시 나오지 않는다');
    leave();
    G.mins += p.days * DAY;
    while (!postManned(p)) G.mins += DAY;
    [P.x, P.y] = [x0 - 12, y1];
    southwestPostsTurn();
    assert.equal(mine(p.id).length, p.foes.length, `${p.days}일 뒤 다시 나온다`);
  }
  // 관전: 어디를 비추든 구역 적과 보스가 다 보이고, 세계(G.foes)에는 섞이지 않는다
  leave();
  G.swPosts = null;
  assert.equal(watchFoes().length, 0, '본편에는 보기만 하는 적이 없다');
  P.gone = P.spectator = true;
  const world = JSON.stringify(G.foes), due = POSTS.filter((p) => postManned(p));
  for (let k = 0; k < 200; k++) { G.tick++; southwestPostsTurn(); }
  assert.equal(watchFoes().length, due.reduce((n, p) => n + p.foes.length, 0));
  for (const id of ['rocks', 'ochre', 'crater']) assert.ok(watchFoes().some((f) => f.post === id && postSpec(f)?.boss), `${id} 보스가 보인다`);
  assert.ok(watchFoes().every((f) => postCells(POSTS.find((p) => p.id === f.post)!).has(I(f.x, f.y))), '제 구역 안에 있다');
  assert.equal(new Set(watchFoes().map((f) => I(f.x, f.y))).size, watchFoes().length, '겹쳐 서지 않는다');
  assert.equal(JSON.stringify(G.foes), world, '세계에는 섞이지 않는다');
  G.partyTrip = { day: Math.floor(G.mins / DAY), id: 'altar', pay: 0, spots: [], arrive: 700, back: 900, result: 'won' };
  southwestPostsTurn();
  assert.ok(!watchFoes().some((f) => f.post === 'altar'), '토벌대가 이긴 자리는 그날 빈다');
  G.partyTrip = null;
  P.gone = false;
  delete P.spectator;
  // 달아나면 적은 성한 몸으로 남고, 숨을 고르는 동안 돌문으로 빠져나온다
  const ochre = POSTS.find((p) => p.id === 'ochre')!, gate = STONE_GATES.find((g) => g.id === 'ochre')!;
  leave();
  [P.x, P.y] = [77, 217];
  southwestPostsTurn();
  assert.ok(gateHeld(gate) && mine('ochre').every((f) => attitudeOf(f) === '적대'));
  const lead = duelTarget(mine('ochre'))!, pack = duelPack(lead, { enemies: [...mine('crater'), ...mine('ochre')] });
  assert.deepEqual(pack.map((f) => f.name), ['깃발 든 종자'], '다른 자리의 적은 끼지 않는다');
  for (let k = 0; k < 10 && !duel; k++) checkDiscovery();
  const row = duel as unknown as RowDuel;
  assert.ok(row, '황토 바위밭의 싸움');
  row.battle.foes[0].hp = 30;
  row.battle.outcome = 'fled';
  duel = undefined;
  done();
  assert.equal(mine('ochre').length, ochre.foes.length);
  assert.ok(mine('ochre').every((f) => f.hp === f.max) && !gateHeld(gate), '달아난 뒤에는 문이 열린다');
  // 저장
  const saved = JSON.stringify(G.swPosts);
  saveGame();
  G.swPosts = null;
  loadGame();
  assert.equal(JSON.stringify(G.swPosts), saved);
  const old = JSON.parse(store.get('midas-deungjan-v16')!);
  delete old.swPosts;
  store.set('midas-deungjan-v16', JSON.stringify(old));
  loadGame();
  assert.equal(G.swPosts, null, '옛 저장도 불러온다');
  // 숲길 길목은 절반쯤의 날에만 도적이 있고, 돌아다니는 독사는 남서에 없다
  const cut = POSTS.find((p) => p.id === 'shortcut')!;
  G.swPosts = null;
  const days = Array.from({ length: 400 }, (_, d) => postManned(cut, d)).filter(Boolean).length;
  assert.ok(days > 170 && days < 230, `도적이 있는 날 ${days}/400`);
  assert.ok(!G.foes.some((f) => f.kind === 'snake' && f.swWild));
  setRowView(null);
  if (!G.npcs.length) G.npcs = crowd;
}

// ── 크레이터 보스: 겉모습은 활 기사이고 수치는 재질 갑옷 말고는 원작 그대로다 ──
{
  const crater = POSTS.find((p) => p.id === 'crater')!;
  assert.deepEqual(crater.foes.map((f) => [f.name, f.row, f.hp, !!f.boss]), [['흑요석 사냥개', 'errant_flesh_dog_D', 34, false], ['흑요석 사냥개', 'errant_flesh_dog_D', 34, false], ['흑요석 활 기사', 'templar_ranged_mb_D', 105, true]]);
  const plain = (x: ReturnType<typeof foeOf>) => JSON.stringify({ ...x, name: 0, art: 0, tint: 0, skills: x.skills.map((s) => ({ ...s, name: 0 })) });
  crater.foes.forEach((spec, slot) => {
    const p = foeOf(makePostFoe(crater, slot)), base = ROW_FOES[spec.row];
    assert.equal(p.art, spec.boss ? 'twisted/obsidian-knight' : 'twisted/obsidian-hound');
    assert.equal(plain(p), plain(shellUp(base)), '재질 갑옷 말고는 체력까지 원작 그대로다');
    assert.ok(p.skills.every((s, i) => s.name !== base.skills[i].name), '기술 이름은 모두 바꿨다');
  });
  // 자리의 적이 바뀌기 전 저장: 옛 보스가 첫 자리에 혼자 있으면 지금 자리표대로 다시 세운다
  const foes = G.foes, posts = G.swPosts, was: [number, number] = [P.x, P.y];
  G.foes = [{ ...makePostFoe(crater, 2), slot: 0, hp: 140, max: 140 }]; G.swPosts = { near: ['crater'], won: {} }; [P.x, P.y] = [30, 224];
  southwestPostsTurn();
  assert.deepEqual(G.foes.filter((f) => f.post === 'crater').map((f) => [f.name, f.slot, f.hp]), [['흑요석 사냥개', 0, 34], ['흑요석 사냥개', 1, 34], ['흑요석 활 기사', 2, 105]]);
  G.foes = foes; G.swPosts = posts; [P.x, P.y] = was;
}

// ── 뒤틀린 자는 따져서 고르고, 보스 자리와 짐승·도적은 원작 두뇌 그대로다 (2026-12-31 사용자 결정) ──
for (const post of [...POSTS, ...ETERNAL_POSTS]) post.foes.forEach((spec, i) => {
  assert.equal(!!foeOf(makePostFoe(post, i)).foe!.wise, spec.kind === 'tw' && !post.foes.some((x) => x.boss), `${post.name} ${spec.name}`);
});

// ── 뒤틀린 자는 남서와 이터널에서도, 보스도 모두 재질 갑옷이다. 짐승과 도적은 아니다 (2027-01-02 사용자 결정으로 되살림) ──
for (const post of [...POSTS, ...ETERNAL_POSTS]) post.foes.forEach((spec, i) => {
  const p = foeOf(makePostFoe(post, i));
  assert.deepEqual([!!p.foe!.shell, p.prot], spec.kind === 'tw' ? [true, 80] : [false, ROW_FOES[spec.row].prot], `${post.name} ${spec.name} 재질 갑옷`);
});
{ // 뒤틀린 자가 불러낸 것은 뒤틀린 자일 때만 재질 갑옷이다
  const called = new Map<string, boolean>();
  for (const id of ['eternalUpper', 'eternalMiddle', 'eternalDeep']) for (let seed = 0; seed < 12; seed++) {
    const post = [...POSTS, ...ETERNAL_POSTS].find((p) => p.id === id)!;
    const foes = post.foes.map((_, i) => foeOf(makePostFoe(post, i))), b = newBattle(seed, ['guard', 'guard', 'physician', 'physician'].map((k, i) => mkUnit(heroOf(k, 0, k, undefined), 'hero', i)), foes, { light: 100 });
    const first = new Set(b.foes.map((u) => u.id));
    for (let n = 0; n < 300 && !b.outcome; n++) { autoAct(b); for (const u of b.foes) if (!u.corpse && !first.has(u.id)) called.set(u.profile.art, !!u.profile.foe!.shell); }
  }
  assert.ok([...called.keys()].some((art) => !art.startsWith('twisted/')));
  for (const [art, shell] of called) assert.equal(shell, art.startsWith('twisted/'), `${art} 재질 갑옷`);
  console.log('불러낸 것', [...called].map(([art, shell]) => `${art}${shell ? '(갑옷)' : ''}`).join(' '));
}

// ── 새 그림을 입은 세 보스: 이름·그림·기술 이름·재질 갑옷만 바뀌고 나머지 수치는 원작 그대로다 (체력은 자리표의 값) ──
for (const [post, slot, row, art, hp] of [[POSTS.find((p) => p.id === 'rocks')!, 3, 'prophet_A', 'eye-prophet', 105], [POSTS.find((p) => p.id === 'ochre')!, 0, 'swine_prince_A', 'verdict-hand', 132], [ETERNAL_POSTS.find((p) => p.id === 'eternalUpper')!, 2, 'necromancer_A', 'glass-fingers', 200]] as const) {
  const p = foeOf(makePostFoe(post, slot)), base = ROW_FOES[row];
  assert.deepEqual([p.art, p.hp, post.foes[slot].kind], [`twisted/${art}`, hp, 'tw']);
  const plain = (x: typeof p) => JSON.stringify({ ...x, name: 0, art: 0, tint: 0, hp: 0, skills: x.skills.map((s) => ({ ...s, name: 0 })) });
  assert.equal(plain(p), plain(shellUp(base)), `${p.name} 수치`);
  assert.ok(p.skills.every((s, i) => s.name !== base.skills[i].name), `${p.name} 기술 이름`);
}

// ── 새로 그린 보스 그림 (render/bossArt.ts) ──
{
  assert.equal(bossOf({ post: 'crater', slot: 2 }), 'obsidianKnight', '크레이터 보스는 활 기사 그림이다');
  assert.deepEqual([bossOf({ post: 'rocks', slot: 3 }), bossOf({ post: 'ochre', slot: 0 }), bossOf({ post: 'eternalUpper', slot: 2 })], ['eyeProphet', 'verdictHand', 'glassFingers']);
  assert.deepEqual([0, 1, 2].map((slot) => bossOf({ post: 'rocks', slot })), ['armorLow', 'armorMid', 'armorTall']);
  assert.deepEqual([bossOf({ post: 'ochre', slot: 1 }), bossOf({ post: 'crater', slot: 0 }), bossOf({ post: 'crater', slot: 1 })], ['bannerSquire', 'obsidianHound', 'obsidianHound']);
  for (const f of [{ post: 'eternalUpper', slot: 0 }, { post: 'eternalFinal', slot: 0 }, { post: 'altar', slot: 0 }, {}]) assert.equal(bossOf(f), null, '다른 적은 전 그림 그대로다');
  // 테스트는 임시 폴더에서 돌아 꾸러미를 못 찾는다. 이 폴더를 기준으로 부른다
  const { PNG } = createRequire(`${process.cwd()}/package.json`)('pngjs');
  const look = BOSS_LOOKS.obsidianKnight;
  for (const [name, file] of [['obsidianKnight', 'obsidian-knight-bow'], ['eyeProphet', 'eye-prophet'], ['verdictHand', 'verdict-hand'], ['glassFingers', 'glass-fingers'], ['bannerSquire', 'banner-squire'], ['obsidianHound', 'obsidian-hound'], ['armorLow', 'empty-armor-low'], ['armorMid', 'empty-armor-mid'], ['armorTall', 'empty-armor-tall']] as const) {
    const look = BOSS_LOOKS[name], sheet = PNG.sync.read(readFileSync(`art/bosses/${file}-idle.png`));
  assert.deepEqual([sheet.width, sheet.height], [look.size * look.frames, look.size]);
  for (let k = 0; k < look.frames; k++) { // 네 장면 모두 발끝이 같은 줄이고 머리가 잘리지 않는다
    const rows = Array.from({ length: look.size }, (_, y) => y).filter((y) => Array.from({ length: look.size }, (_, x) => sheet.data[(y * sheet.width + k * look.size + x) * 4 + 3]).some((v) => v > 0));
    if (name.startsWith('armor')) assert.ok(rows.at(-1)! < look.foot - 2, `${name} 떠 있다`);
    else assert.equal(rows.at(-1), look.foot, `${name} ${k + 1}번째 장면 발끝`);
    assert.ok(rows[0] >= look.top - 1 && rows[0] > 0, `${name} ${k + 1}번째 장면 머리 ${rows[0]}`);
  }
  }
  assert.deepEqual([0, 250, 500, 750, 1000].map((t) => bossFrame(look, t, false)), [0, 1, 2, 3, 0]);
  assert.equal(bossFrame(look, 500, true), 0, '멈춘 그림');
  assert.deepEqual(bossReach(look), { side: 5, up: 8 });
}
console.log('남서 지역 테스트 통과');
