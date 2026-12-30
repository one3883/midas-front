// 이터널 던전: 층과 문, 받침대, 네 보스, 계절이 바뀔 때, 저장 (docs/southwest.md)
import { PLAYER_ID } from '../src/game/units/thoughts';
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { LOOKS } from '../src/game/battle-dd/monsters';
import { duelTension } from '../src/game/combat/duel';
import { duelBackdrop } from '../src/game/combat/duelBackdrop';
import { setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { ETERNAL_ENDS, ETERNAL_RECTS, ETERNAL_Y, SHRINE_FRONT, TOWER_FRONT, eternalAt } from '../src/game/map/eternal';
import type { EternalBoss, EternalWay } from '../src/game/map/eternalPlan';
import { ETERNAL_POSTS } from '../src/game/map/eternalPosts';
import { H, I, W, outdoorSpot, pass, roomSight } from '../src/game/map/map';
import { STONE_GATES } from '../src/game/map/southwestPlan';
import { bfs, cheb } from '../src/game/map/path';
import { move, playerAttack, throwDew } from '../src/game/player/actions';
import { playerPath } from '../src/game/player/deck';
import { ITEM_NAMES } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { ETERNAL_GROUND, ETERNAL_STANDS } from '../src/game/render/eternalArt';
import { loadGame, saveGame } from '../src/game/save';
import { attitudeOf, checkDiscovery } from '../src/game/units/awareness';
import { postFoeStep } from '../src/game/units/postFoes';
import { dormant, postCells } from '../src/game/units/postZones';
import { eternalHint, eternalOpen, eternalThingAt, eternalTurn, finalAwake, padPressed, touchEternal } from '../src/game/village/eternal';
import { southwestPostsTurn } from '../src/game/village/southwestPosts';
import { southwestTurn } from '../src/game/village/southwest';

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
let clock = 1000;
performance.now = () => (clock += 1000); // 걸음 박자를 기다리지 않는다
initVillage();
G.paused = false;
G.foes = [];
P.story = 'main';
P.stress = 0;
const DAY = 1440, SOUTH_GATE = [137, 190] as const;
G.mins = 40 * DAY + 12 * 60;
const go = (at: readonly [number, number]) => { [P.x, P.y] = at; P.onDeck = undefined; };
const [upper, middle, deep] = ETERNAL_RECTS;
const end = (way: EternalWay, k: 0 | 1) => ETERNAL_ENDS.get(way)![k];
const floodFrom = (x: number, y: number) => {
  const seen = new Set([I(x, y)]);
  for (const i of seen) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (pass((i % W) + dx, Math.floor(i / W) + dy)) seen.add(I((i % W) + dx, Math.floor(i / W) + dy));
  return seen;
};

// 자리: 지도 파일과 굴 방 아래에 겹치지 않게 놓인다. 그림 자료의 크기가 칸과 같다
ETERNAL_RECTS.forEach((r, n) => {
  assert.ok(r.y === ETERNAL_Y && r.x + r.w <= W && r.y + r.h <= H);
  if (n) assert.ok(r.x >= ETERNAL_RECTS[n - 1].x + ETERNAL_RECTS[n - 1].w);
  assert.ok(r.cells.length === r.h && r.cells.every((c) => c.length === r.w));
  assert.ok(ETERNAL_GROUND[n].length === r.h && ETERNAL_GROUND[n].every((c) => c.length === r.w * 2) && ETERNAL_STANDS[n].length > 10);
  assert.equal(roomSight(r.x + 9, r.y + 9).rect, r, '카메라를 층에 묶는다');
  assert.deepEqual(outdoorSpot(r.x + 9, r.y + 9), TOWER_FRONT, '지도에는 석탑 터로 표시한다');
  assert.equal(duelBackdrop(r.x + 9, r.y + 9), 'prison');
});
// 문: 이름마다 두 끝이 서로 다른 층이고 두 칸 모두 밟는다. 바깥 문까지 길이 있다
for (const [way, ends] of ETERNAL_ENDS) for (const [x, y] of ends) assert.ok(pass(x, y) && pass(x + 1, y) && !pass(x, y - 1), `${way} 문 앞 ${x},${y}`);
assert.ok(playerPath(...SOUTH_GATE, ...TOWER_FRONT), '석탑 터까지 길이 있다');
{ // 신전은 유적 안이라 황토 바위밭 돌문을 지나야 닿는다
  const g = STONE_GATES.find((o) => o.id === 'ochre')!;
  assert.ok(playerPath(g.gate[0] + 1, g.gate[1] + g.into, ...SHRINE_FRONT), '신전까지 길이 있다');
}
// 신전 방은 가운데층의 다른 곳과 걸어서 이어지지 않는다
{
  const shrine = floodFrom(...end('shrine', 1));
  for (const way of ['one', 'four'] as const) assert.ok(shrine.has(I(...end(way, 1))));
  for (const way of ['two', 'three'] as const) assert.ok(!shrine.has(I(...end(way, 1))));
}

const knock = (at: readonly [number, number]) => { go(at); move(0, -1); return [P.x, P.y]; };
const bosses = () => G.foes.filter((f) => f.gate === 'eternal');
const post = (boss: EternalBoss) => ETERNAL_POSTS.find((p) => p.boss === boss)!;
const troop = (boss: EternalBoss) => G.foes.filter((f) => f.post === post(boss).id);

// 처음에는 석탑 터로만 드나든다. 위층 → 가운데층 → 깊은 층은 보스를 잡지 않아도 이어진다
{
  for (const way of ['tower', 'two', 'three'] as const) for (const k of [0, 1] as const) for (const side of [0, 1]) {
    const from = end(way, k), to = end(way, k ? 0 : 1);
    go([from[0] + side, from[1]]);
    assert.ok(eternalHint().startsWith('위로 걸으면'), way);
    move(0, -1);
    assert.deepEqual([P.x, P.y], [to[0] + side, to[1]], `${way} 문`);
  }
  for (const way of ['shrine', 'one', 'four'] as const) {
    assert.ok(!eternalOpen(way));
    assert.deepEqual(knock(end(way, 0)), end(way, 0), `${way} 문은 닫혀 있다`);
    assert.equal(eternalHint(), '말 걸기: 닫힌 문');
    assert.ok(touchEternal());
    assert.ok(!eternalOpen(way), '닫힌 쪽에서는 열리지 않는다');
  }
  // 눌러서 걷기: 석탑 터에서 깊은 층까지 한 길로 이어지고, 닫힌 문 너머로는 길이 없다
  const [dx, dy] = end('four', 0);
  assert.ok(playerPath(...TOWER_FRONT, dx, dy), '깊은 층까지 길이 있다');
  assert.equal(playerPath(...TOWER_FRONT, ...end('shrine', 1)), null, '신전 방은 아직 닿지 못한다');
  assert.equal(bfs(...TOWER_FRONT, ...end('tower', 1), pass), null, '주민의 길찾기는 이 문을 모른다');
  go(TOWER_FRONT);
  const door = eternalThingAt(TOWER_FRONT[0], TOWER_FRONT[1] - 1)!;
  assert.ok(door.near());
  assert.deepEqual(door.go!(), [0, -1]);
  go(SHRINE_FRONT);
  assert.equal(eternalThingAt(SHRINE_FRONT[0], SHRINE_FRONT[1] - 1)!.go!(), undefined, '닫힌 문은 눌러도 넘어가지 않는다');
  assert.equal(eternalThingAt(137, 100), undefined);
}

// 보스 자료: 구역 안에 서고, 문과 받침대 앞은 구역 밖이다. 글 규칙
const padFront = (r: (typeof ETERNAL_RECTS)[number]): [number, number] => [r.x + Math.floor(r.pad.x), r.y + r.pad.y + 2];
for (const p of ETERNAL_POSTS) {
  const cells = postCells(p);
  assert.ok(cells.size > 60, `${p.name} 구역 ${cells.size}칸`);
  assert.equal(new Set(p.foes.map((f) => f.at.join())).size, p.foes.length);
  for (const f of p.foes) {
    assert.ok(cells.has(I(...(f.at as [number, number]))), f.name);
    assert.ok(LOOKS.has(f.row.slice(0, -2)), f.row);
    for (const [id] of f.loot.items ?? []) assert.ok(ITEM_NAMES[id], id);
    for (const text of [f.name, f.desc, p.open]) assert.ok(!/\[임시\]|변환|기둥/.test(text), text);
  }
  for (const [way, ends] of ETERNAL_ENDS) if (way !== 'four') for (const e of ends) assert.ok(!cells.has(I(...e)), `${p.name} 구역은 ${way} 문을 막지 않는다`);
}
for (const r of ETERNAL_RECTS) assert.ok(pass(...padFront(r)), `${r.name} 받침대 앞`);
// 위층·가운데층·깊은 층의 문 사이는 어느 보스의 구역도 밟지 않고 지난다
{
  const zones = new Set(ETERNAL_POSTS.flatMap((p) => [...postCells(p)])), quiet = (x: number, y: number) => pass(x, y) && !zones.has(I(x, y));
  assert.ok(bfs(...end('tower', 1), ...end('two', 0), quiet), '위층');
  assert.ok(bfs(...end('two', 1), ...end('three', 1), quiet), '가운데층');
}

let duel: RowDuel | undefined, done = () => {};
setRowView((row, onDone) => { duel = row; done = onDone; return { destroy() {} }; });
G.npcs = [];
/** 보스 구역에 들어서서 싸움이 날 때까지 기다린다 */
const meet = (boss: EternalBoss) => {
  const p = post(boss), foes = troop(boss), step = [...postCells(p)].find((c) => foes.every((f) => I(f.x, f.y) !== c) && foes.some((f) => cheb(f, { x: c % W, y: Math.floor(c / W) }) === 3))!;
  go([step % W, Math.floor(step / W)]);
  duel = undefined;
  for (let k = 0; k < 40 && !duel; k++) { G.tick++; for (const f of foes) if (!duel) postFoeStep(f); if (!duel) checkDiscovery(); }
  return duel as RowDuel | undefined;
};
const bodies = () => (G.storeRelics ?? []).filter((r) => r.body && r.state.kind === 'raw' && r.state.owner === PLAYER_ID).map((r) => r.body);
const win = (boss: EternalBoss) => {
  const row = meet(boss)!, p = post(boss), money = G.money, had = bodies().length;
  assert.ok(row, `${p.name} 싸움이 난다`);
  assert.deepEqual(row.foes.map((s) => (s.ref as (typeof G.foes)[number]).name), p.foes.map((f) => f.name), '앞줄부터 자료 차례대로 선다');
  assert.ok(row.battle.foes.reduce((n, u) => n + u.profile.size, 0) <= 4 && row.battle.foes.every((u) => u.profile.skills.every((s) => s.name)));
  assert.equal(duelTension(), true, '긴장 음악');
  for (const s of row.foes) row.battle.slain[s.unit.id] = 'hero0';
  row.hero.hp = row.hero.max; // 맨손이라 최종보스의 첫 공격에 쓰러져 있을 수 있다
  row.battle.outcome = 'win';
  done();
  assert.equal(troop(boss).length, 0);
  assert.deepEqual(bodies().slice(had), p.foes.filter((f) => f.loot.core).map((f) => (!f.boss ? '일반' : boss === 'final' ? '전설' : '영웅')), '강함 순서대로 굳은 몸이 나온다');
  assert.ok(G.money - money >= p.foes.reduce((n, f) => n + (f.loot.money?.[0] ?? 0), 0));
};

// 안에 있을 때만 적이 선다
{
  G.eternal = null;
  go(SOUTH_GATE);
  eternalTurn();
  assert.equal(G.eternal, null, '밖에서는 아무것도 적지 않는다');
  knock(TOWER_FRONT);
  assert.equal(eternalAt(P.x, P.y), upper);
  assert.equal(bosses().length, ETERNAL_POSTS.reduce((n, p) => n + p.foes.length, 0), '들어선 걸음에 선다');
  eternalTurn();
  southwestPostsTurn();
  assert.equal(bosses().length, ETERNAL_POSTS.reduce((n, p) => n + p.foes.length, 0), '두 번 세우지 않는다');
  knock(end('tower', 1));
  assert.deepEqual([P.x, P.y], TOWER_FRONT);
  assert.equal(bosses().length, 0, '나가면 거둔다');
}

// 잠든 최종보스: 다가가도, 쳐도, 이슬을 뿌려도 싸움이 나지 않는다. 받침대는 보스를 잡기 전에는 눌리지 않는다
{
  knock(TOWER_FRONT);
  const knight = troop('final')[0];
  assert.ok(dormant(knight) && troop('deep').every((f) => !dormant(f)));
  assert.equal(meet('final'), undefined);
  go([knight.x, knight.y + 1]);
  playerAttack(knight);
  assert.equal(duel, undefined);
  G.pdew = 1;
  throwDew();
  assert.deepEqual([G.pdew, knight.sleep], [1, 0]);
  G.pdew = 0;
  for (const r of ETERNAL_RECTS) {
    go(padFront(r));
    assert.equal(eternalHint(), '말 걸기: 받침대');
    assert.ok(touchEternal());
    assert.ok(!padPressed(r.key), `${r.name} 받침대는 아직 눌리지 않는다`);
    assert.ok(eternalThingAt(r.x + Math.floor(r.pad.x), r.y + r.pad.y)!.near(), '받침대를 눌러도 곁이면 쓴다');
  }
}

// 달아나면 보스는 성한 몸으로 남는다
{
  const row = meet('upper')!, boss = [...troop('upper')].sort((a, b) => b.max - a.max)[0];
  boss.hp = 40;
  row.battle.outcome = 'fled' as typeof row.battle.outcome;
  done();
  assert.ok(troop('upper').length === 3 && boss.hp === boss.max && G.eternal!.won.upper === undefined);
  for (const f of troop('upper')) f.sleep = 0;
}

// 셋을 잡고 받침대를 누르면 깨어난다. 순서는 상관없다
{
  (['deep', 'upper', 'middle'] as const).forEach((boss, k) => {
    win(boss);
    const r = ETERNAL_RECTS.find((f) => f.key === boss)!;
    go(padFront(r));
    touchEternal();
    assert.ok(padPressed(boss));
    assert.equal(finalAwake(), k === 2);
    assert.equal(dormant(troop('final')[0]), k !== 2);
  });
  assert.ok(!eternalOpen('four'));
}

// 최종보스를 잡으면 뒤의 문이 열리고, 신전 방에서 두 문을 안에서 연다
{
  win('final');
  eternalTurn();
  assert.ok(eternalOpen('four') && !eternalOpen('shrine') && !eternalOpen('one'));
  assert.deepEqual(knock(end('four', 0)), end('four', 1));
  for (const way of ['one', 'shrine'] as const) {
    go(end(way, 1));
    assert.equal(eternalHint(), '말 걸기: 빗장을 연다');
    touchEternal();
    assert.ok(eternalOpen(way));
    assert.deepEqual(knock(end(way, 1)), end(way, 0));
    assert.deepEqual(knock(end(way, 0)), end(way, 1), '반대쪽에서도 드나든다');
  }
  assert.ok(playerPath(...SHRINE_FRONT, ...end('four', 0)), '신전에서 깊은 층까지 지름길');
}

// 같은 계절에는 비어 있고, 저장하고 불러와도 문과 받침대가 그대로다
{
  go(SOUTH_GATE);
  eternalTurn();
  knock(TOWER_FRONT);
  assert.equal(bosses().length, 0, '이번 계절에는 다시 나오지 않는다');
  saveGame();
  initVillage();
  assert.ok(!eternalOpen('shrine') && knock(SHRINE_FRONT)[1] === SHRINE_FRONT[1], '새 게임에서는 다시 닫힌다');
  loadGame();
  G.paused = false;
  assert.equal(eternalAt(P.x, P.y), upper);
  assert.ok(eternalOpen('shrine') && finalAwake());
  assert.deepEqual(knock(SHRINE_FRONT), end('shrine', 1));
  // 이 던전을 모르는 옛 저장
  const key = [...store.keys()].find((k) => store.get(k)!.includes('"eternal"'))!, old = JSON.parse(store.get(key)!);
  const strip = (o: Record<string, unknown>) => { for (const [k, v] of Object.entries(o)) if (k === 'eternal') delete o[k]; else if (v && typeof v === 'object') strip(v as Record<string, unknown>); };
  strip(old);
  const kept = store.get(key)!;
  store.set(key, JSON.stringify(old));
  loadGame();
  assert.ok(G.eternal?.open.length !== 3 && !eternalOpen('shrine'), '옛 저장은 처음 상태로 읽는다');
  store.set(key, kept);
  loadGame();
  G.paused = false;
  G.npcs = [];
}

// 계절이 바뀌면 보스와 받침대는 처음으로, 문은 열린 채로. 안에 있는 동안 바뀌어도 같다
{
  knock(TOWER_FRONT);
  assert.equal(bosses().length, 0);
  G.mins += 30 * DAY;
  eternalTurn();
  assert.equal(bosses().length, ETERNAL_POSTS.reduce((n, p) => n + p.foes.length, 0));
  assert.ok(!finalAwake() && dormant(troop('final')[0]) && ETERNAL_RECTS.every((r) => !padPressed(r.key)));
  assert.ok((['shrine', 'one', 'four'] as const).every(eternalOpen));
  assert.equal(attitudeOf(troop('upper')[0]), '적대');
}

// 던전에서 헤어진 사람은 주인공이 멀어지면 남문 앞으로 내려온다
{
  initVillage();
  const n = G.npcs[0];
  [n.x, n.y] = [deep.x + deep.doors[0].at[0], deep.y + deep.doors[0].at[1]];
  n.follow = false;
  go(SOUTH_GATE);
  southwestTurn();
  assert.ok(cheb(n, { x: SOUTH_GATE[0], y: SOUTH_GATE[1] }) <= 2);
}
void middle;
console.log('이터널 던전 통과');
