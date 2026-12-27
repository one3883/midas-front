// 남서 지역(네 계절 땅): 지도 칸과 그림 자료, 돌문·경고판, 나무다리, 동굴, 떠도는 것이 사는 칸 (docs/southwest.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { PartName } from '../src/game/core/types';
import { CAVE_RECTS, caveFront, caveRoomAt, pitAt } from '../src/game/map/caves';
import { initVillage } from '../src/game/initVillage';
import { G } from '../src/game/core/state';
import { OUTING_SPOTS } from '../src/game/combat/outing';
import { B, BIG_TREES, EXIT_W, H, I, ORE_NODES, W, epass, forestT, houses, outdoorSpot, pass, roomSight, swHuntT, tile, wasteT, wildT } from '../src/game/map/map';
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
import { swBearDen } from '../src/game/units/foes';
import { FOREST_KING_ANCHOR } from '../src/game/units/forestKing';
import { gateHeld, southwestHint, southwestThingAt, southwestTurn, touchSouthwest } from '../src/game/village/southwest';

const rows = readFileSync('scripts/southwest-cells.txt', 'utf8').replace(/\r/g, '').split('\n').filter((r) => r.length);
const SOUTH_GATE = [137, 190] as const;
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

// 없앤 것: 집터·나무꾼 집·고원 나무집. 번호 자리는 남는다
{
  assert.ok(!places.some((p) => p.type === 'lot' || p.name.startsWith('나무꾼 집') || p.name.startsWith('고원 나무집')));
  const gone = B.filter((b) => b.gone);
  assert.deepEqual(gone.map((b) => b.name), ['나무꾼 집', '고원 나무집']);
  for (const b of gone) assert.ok(!houses.includes(b) && !b.floors.length && !b.warp);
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
  assert.ok(den && open.has(I(...den)), '곰 굴이 있다');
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
  const near = (x: number, y: number) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => open.has(I(x + dx, y + dy)));
  for (const t of maples) assert.ok(near(t.base!.x, t.base!.y), `단풍나무 ${t.base!.x},${t.base!.y}`);
  for (const o of ORE_NODES) if (inSouthwest(o.x, o.y)) assert.ok(near(o.x, o.y), `광맥 ${o.x},${o.y}`);
}

// 새 무덤은 남문 서쪽 길가의 무덤 터 둘레에 묻힌다
{
  const yard = places.find((p) => p.name === '무덤 터')!, at = graveSpot();
  assert.ok(Math.hypot(at[0] - Number(yard.x) / 8, at[1] - Number(yard.y) / 8) <= 4, `무덤 자리 ${at}`);
  digGrave('시험', at);
  assert.equal(tile[I(...at)], GRAVE);
  graves.delete(I(...at));
}
console.log('남서 지역 테스트 통과');
