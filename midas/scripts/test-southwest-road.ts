import assert from 'node:assert/strict';
import { canFlee } from '../src/game/battle-dd/engine';
import { FOES, LOOKS } from '../src/game/battle-dd/monsters';
import { combatSides } from '../src/game/combat/combat';
import { setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { hash01 } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { dayOf, SEASON_DAYS, seasonOf } from '../src/game/core/time';
import { initVillage } from '../src/game/initVillage';
import { I, W, epass } from '../src/game/map/map';
import { cheb, clearLine, D4 } from '../src/game/map/path';
import { POSTS } from '../src/game/map/southwestPosts';
import { ROAD_PACKS, roadPackById } from '../src/game/map/southwestRoadPacks';
import { countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { checkDiscovery } from '../src/game/units/awareness';
import { isThreatFoe, senseThreatsFor } from '../src/game/units/perception';
import { postFoeStep } from '../src/game/units/postFoes';
import { postById, postCells } from '../src/game/units/postZones';
import { partyFights } from '../src/game/units/questFight';
import { PLAYER_ID } from '../src/game/units/thoughts';
import { questOf, todaysPapers } from '../src/game/village/questBoard';
import { runQuestBattle } from '../src/game/village/questBattle';
import { southwestPostsTurn, watchFoes } from '../src/game/village/southwestPosts';

const expected = [
  { at: [106, 190], map: 'dog', slot: 0, rows: ['rabid_dog_A', 'rabid_dog_A', 'rabid_dog_A'] },
  { at: [74, 198], map: 'tw', slot: 0, rows: ['fungal_bloat_A', 'fungal_bloat_A', 'fungal_artillery_A'] },
  { at: [50, 214], map: 'dog', slot: 0, rows: ['rabid_dog_A', 'rabid_dog_A', 'rabid_dog_A', 'rabid_dog_A'] },
  { at: [22, 216], map: 'tw', slot: 2, rows: ['fungal_bloat_A', 'fungal_bloat_A', 'fungal_artillery_A', 'fungal_artillery_A'] },
] as const;
const pos = (i: number) => ({ x: i % W, y: Math.floor(i / W) });
const roadFoes = () => G.foes.filter((f) => roadPackById(f.post));
const onMap = (id: string) => roadFoes().filter((f) => f.post === id);
const autumn = Array.from({ length: 4 }, (_, i) => i * SEASON_DAYS).find((day) => seasonOf(day) === '가을')!;
const noon = (day: number) => day * 1440 + 12 * 60;
const bodies = () => (G.storeRelics ?? []).filter((r) => r.body && r.state.kind === 'raw' && r.state.owner === PLAYER_ID);
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, val: string) => store.set(key, val), removeItem: (key: string) => store.delete(key) } });
initVillage();
G.paused = false;
G.foes = [];
P.story = 'main';
P.tutorial = 'done';
P.gone = false;
P.onDeck = undefined;
G.mins = noon(autumn);

// 걷는 칸의 연결과 각 자리의 경계.
const used = new Set(POSTS.flatMap((p) => [...postCells(p)]));
for (const [i, pack] of ROAD_PACKS.entries()) {
  const { at: [x, y], slot, rows } = expected[i];
  assert.equal(postById(pack.id), pack);
  assert.deepEqual(pack.foes[slot].at, [x, y]);
  assert.deepEqual(pack.foes.map((f) => f.row), rows);
  assert.equal(pack.visible, slot);
  assert.ok(epass(x, y));
  const zone = postCells(pack);
  const visited = new Set([I(x, y)]);
  for (const c of visited) for (const [dx, dy] of D4) {
    const step = pos(c), next = I(step.x + dx, step.y + dy);
    if (zone.has(next)) visited.add(next);
  }
  assert.deepEqual(visited, zone);
  for (const c of zone) {
    const step = pos(c);
    assert.ok(epass(step.x, step.y));
    assert.ok(cheb(step, { x, y }) <= 10);
    assert.ok(!used.has(c), `겹치는 구역 ${pack.id} ${c}`);
    used.add(c);
  }
  assert.equal(questOf(pack.id), undefined);
  assert.equal(runQuestBattle(autumn, pack.id), null);
  if (expected[i].map === 'dog') {
    assert.deepEqual(pack.foes.flatMap((f) => f.loot.items ?? []), [['hide', 1]]);
  } else {
    const pit = POSTS.find((p) => p.id === 'pitBottom')!;
    for (const f of pack.foes) assert.deepEqual(f.loot, pit.foes.find((other) => other.row === f.row)!.loot);
  }
}
for (let day = autumn; day < autumn + SEASON_DAYS; day++) {
  assert.ok(todaysPapers(day).every((q) => !roadPackById(q.id)));
}

const place = (at: readonly [number, number]) => { [P.x, P.y] = at; southwestPostsTurn(); };
const first = ROAD_PACKS[0];
place(first.foes[0].at);
assert.equal(onMap(first.id).length, 1);
P.tutorial = 'on';
southwestPostsTurn();
assert.equal(roadFoes().length, 0);
P.tutorial = 'done';
southwestPostsTurn();
assert.equal(onMap(first.id).length, 1);
for (const day of [autumn + 30, autumn + 60, autumn + 90]) {
  G.mins = noon(day);
  southwestPostsTurn();
  assert.equal(roadFoes().length, 0);
}

G.mins = noon(autumn);
P.spectator = P.gone = true;
southwestPostsTurn();
assert.deepEqual(watchFoes().filter((f) => roadPackById(f.post)).map((f) => [f.post, f.slot]),
  ROAD_PACKS.map((p) => [p.id, p.visible]));
assert.equal(roadFoes().length, 0);
G.mins = noon(autumn + SEASON_DAYS);
southwestPostsTurn();
assert.ok(watchFoes().every((f) => !roadPackById(f.post)));
P.spectator = P.gone = false;

G.mins = noon(autumn);
place(first.foes[0].at);
saveGame();
loadGame();
southwestPostsTurn();
assert.equal(onMap(first.id).length, 1);
const old = JSON.parse(store.get('midas-deungjan-v16')!);
delete old.swPosts;
old.foes = old.foes.filter((f: { post?: string }) => !roadPackById(f.post));
store.set('midas-deungjan-v16', JSON.stringify(old));
loadGame();
southwestPostsTurn();
assert.equal(onMap(first.id).length, 1);

let duel: { row: RowDuel; done: () => void } | undefined;
setRowView((row, done) => { duel = { row, done }; return { destroy() {} }; });
const guard = G.npcs.find((n) => n.job === '경비대장')!;
G.npcs = [guard];
G.foes = roadFoes();
const idle = onMap(first.id)[0];
P.y -= 11;
for (let turn = 0; turn < 100; turn++) {
  G.tick++;
  postFoeStep(idle);
  assert.ok(cheb(idle, { x: expected[0].at[0], y: expected[0].at[1] }) <= 3);
}

function encounter(i: number) {
  const pack = ROAD_PACKS[i];
  place(expected[i].at);
  // 다른 자리에서 동시에 시작하는 싸움은 이 시험에서 제외한다.
  G.foes = roadFoes();
  const live = onMap(pack.id);
  assert.equal(live.length, 1);
  const foe = live[0];
  const [x, y] = expected[i].at;
  [foe.x, foe.y] = [x, y];
  assert.equal(foe.kind, expected[i].map);
  assert.equal(foe.sight, 8);
  if (foe.kind === 'tw') assert.equal(foe.mat, '진흙');
  assert.ok(!isThreatFoe(foe) && !partyFights(foe));
  const target = [...postCells(pack)].map(pos).find((p) => cheb(foe, p) >= 4 && cheb(foe, p) <= 8 && clearLine(x, y, p.x, p.y))!;
  assert.ok(target, pack.id);
  Object.assign(P, target);
  Object.assign(guard, { x: x + 1, y });
  assert.equal(senseThreatsFor(guard, [foe]), undefined);
  assert.ok(!combatSides([foe]).allies.includes(guard));
  checkDiscovery();
  assert.equal(duel, undefined, '시야에 들어온 순간에는 싸움이 열리지 않는다');
  postFoeStep(foe);
  assert.notDeepEqual([foe.x, foe.y], [x, y]);
  assert.equal(duel, undefined);

  // 주인공이 구역 밖으로 나가면 걸어서 원래 자리까지 돌아간다.
  P.y = y - 11;
  for (let step = 0; step < 20 && (foe.x !== x || foe.y !== y); step++) {
    const before = { x: foe.x, y: foe.y };
    postFoeStep(foe);
    assert.equal(cheb(foe, before), 1);
    assert.ok(postCells(pack).has(I(foe.x, foe.y)));
  }
  assert.deepEqual([foe.x, foe.y], [x, y]);
  assert.equal(duel, undefined);
  postFoeStep(foe); // 자리에 돌아와 추격을 끝낸다
  Object.assign(P, target);
  for (let step = 0; step < 25 && !duel; step++) { postFoeStep(foe); checkDiscovery(); }
  const open = duel as { row: RowDuel; done: () => void } | undefined;
  assert.ok(open && cheb(foe, P) <= 1, '곁에 닿은 때에만 열린다');
  assert.deepEqual(onMap(pack.id), [foe]);
  assert.deepEqual(open.row.foes.filter((s) => G.foes.some((f) => f === s.ref)).map((s) => s.ref), [foe]);
  assert.deepEqual(open.row.foes.map((s) => s.unit.profile.key), expected[i].rows);
  for (const [slot, { unit }] of open.row.foes.entries()) {
    const original = FOES[expected[i].rows[slot]];
    const look = LOOKS.get(original.base)!;
    assert.deepEqual(unit.profile, { ...original, tint: look.tint, rung: unit.profile.rung });
    assert.equal(unit.hp, original.hp);
  }
  assert.ok(!open.row.battle.noRetreat);
  return open;
}

for (const i of [0, 3, 2, 1]) {
  const pack = ROAD_PACKS[i];
  if (i === 3) {
    // 평소라면 첫 적이 굳은 몸을 남기는 날이어도 도주 뒤에는 받지 않는다.
    const day = Array.from({ length: SEASON_DAYS - 1 }, (_, n) => autumn + n).find((d) =>
      hash01(d, 0, pack.rect[1] + 77) < pack.foes[0].loot.core!);
    assert.notEqual(day, undefined);
    G.mins = noon(day!);
  }
  const { row, done } = encounter(i);
  const hide = countItem(P.inv, 'hide');
  const cores = bodies().length;
  const cash = G.money;
  const [down, ...rest] = row.foes;
  row.battle.slain[down.unit.id] = row.hero.id;
  for (const s of rest) s.unit.hp = 1;
  if (i === 0 || i === 3) {
    assert.ok(canFlee(row.battle) || row.battle.surprised === 'hero');
    row.battle.outcome = 'fled';
  } else if (i === 1) {
    row.battle.outcome = 'lose';
    row.battle.heroes = [];
  } else {
    row.battle.outcome = 'win';
    for (const s of rest) row.battle.left[s.unit.id] = 'subdued';
  }
  duel = undefined;
  done();
  assert.equal(G.money, cash, `${pack.id} 닢`);
  assert.equal(bodies().length, cores, `${pack.id} 핵`);
  if (i !== 2) {
    assert.equal(countItem(P.inv, 'hide'), hide);
    assert.equal(G.swPosts?.won[pack.id], undefined);
    assert.equal(onMap(pack.id).length, 1);
    const [foe] = onMap(pack.id);
    assert.deepEqual([foe.x, foe.y, foe.hp, foe.sleep], [...expected[i].at, foe.max, 0]);
    if (i !== 1) {
      // 달아난 날에는 곁에 있어도, 멀리 갔다 오거나 불러와도 먼저 오지 않는다. 다가가 닿으면 싸운다.
      const [hx, hy] = expected[i].at;
      const still = (f: typeof foe) => {
        Object.assign(P, [...postCells(pack)].map(pos).find((p) => cheb(p, { x: hx, y: hy }) === 2 && clearLine(hx, hy, p.x, p.y))!);
        for (let turn = 0; turn < 40; turn++) { G.tick++; postFoeStep(f); checkDiscovery(); }
        assert.equal(duel, undefined, `${pack.id} 달아난 날`);
        assert.deepEqual([f.x, f.y], [hx, hy]);
      };
      still(foe);
      place([137, 100]);
      assert.equal(onMap(pack.id).length, 0);
      place([hx, hy]);
      G.foes = onMap(pack.id);
      still(G.foes[0]);
      saveGame();
      loadGame();
      G.npcs = [guard];
      G.foes = onMap(pack.id);
      still(G.foes[0]);
      const today = G.mins;
      G.mins += 1440;
      for (let turn = 0; turn < 5 && !duel; turn++) { G.tick++; postFoeStep(G.foes[0]); checkDiscovery(); }
      assert.ok(duel, '다음 날에는 다시 쫓는다');
      (duel as { row: RowDuel; done: () => void }).row.battle.outcome = 'fled';
      const again = duel as { done: () => void };
      duel = undefined;
      again.done();
      G.mins = today;
      G.swPosts!.fled![pack.id] = dayOf();
      const near = [...postCells(pack)].map(pos).find((p) => cheb(p, onMap(pack.id)[0]) === 1)!;
      Object.assign(P, near);
      checkDiscovery();
      assert.ok(duel, '다가가 닿으면 싸운다');
      const last = duel as { row: RowDuel; done: () => void };
      last.row.battle.outcome = 'fled';
      duel = undefined;
      last.done();
      // 다음 자리를 시험할 수 있게 치워 둔 다른 무리를 다시 세운다
      G.foes = [];
      G.swPosts!.near = [];
    } else assert.equal(G.swPosts?.fled?.[pack.id], undefined, '진 것은 달아난 것이 아니다');
  } else {
    assert.equal(countItem(P.inv, 'hide'), hide + 1);
    assert.equal(G.swPosts?.won[pack.id], dayOf());
    southwestPostsTurn();
    assert.equal(onMap(pack.id).length, 0);
    G.mins += 1440;
    southwestPostsTurn();
    assert.equal(onMap(pack.id).length, 1);
    const sleep = encounter(i);
    for (const s of sleep.row.foes) sleep.row.battle.left[s.unit.id] = 'subdued';
    sleep.row.battle.outcome = 'win';
    duel = undefined;
    sleep.done();
    assert.equal(countItem(P.inv, 'hide'), hide + 1);
    assert.equal(onMap(pack.id).length, 0);
  }
}
setRowView(null);
console.log('서쪽 가는 길 가을 무리 테스트 통과');
