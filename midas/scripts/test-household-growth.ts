import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { CROPS, WHEAT_ID } from '../src/game/map/crops';
import { houses, pass, roomSight } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { logLines } from '../src/game/ui/log';
import { loadGame, saveGame } from '../src/game/save';
import { finishWalkingTurn, stepNpc } from '../src/game/units/npcAI';
import { family, mk, usedNames } from '../src/game/units/people';
import { residentMat } from '../src/game/units/residentMats';
import { bedOf } from '../src/game/units/schedule';
import { dailyMealsOf, plotTilesOf } from '../src/game/village/farmEconomy';
import { EXTRA_ADULTS, householdOf } from '../src/game/village/households';
import { placeOf, tableOf } from '../src/game/village/supper';
import { newcomers } from '../src/game/village/visitors';

const house = (name: string) => houses.find((h) => h.name === name)!;
const counts = [
  ['창고지기의 집', 7, 4, 0], ['강둑집', 7, 6, 0], ['남문 농가', 5, 14, 16], ['농가', 5, 16, 24], ['중앙 여관 2층', 9, 4, 70],
] as const;
// 마을 재편(2026-12-31)이 바꾼 일. 되돌려 견주면 처음 사람들이 그대로인지 보인다
const OLD_JOBS: Record<string, string> = { 로렌스: '농부', 이사벨: '농부', 아리안: '농부', 디트릭: '농부', 노라: '운반꾼', 마르코: '농사 품꾼', 갈리아: '농부', 유디트: '농부', 오필리아: '농부', 엘라: '농부' };

seedEvents(412);
initVillage();
const originals = G.npcs.slice(0, 78);
const added = G.npcs.slice(78);
const newIds = new Set(added.map((n) => n.id));
assert.equal(added.length, 26, '품일꾼 스물과 약초꾼의 집 넷, 셀린, 멜키오르');
assert.equal(new Set(G.npcs.map((n) => n.name)).size, G.npcs.length);
assert.ok(added.every((n) => n.age > 20 && usedNames.has(n.name)));
assert.deepEqual([G.culprit.id, G.culprit.name, eventRandom()], [16, '이사벨', 0.20739025296643376]);
const originalRows = originals.map(({ id, name, job, gender, tr, mat, hair, skin }) => ({ id, name, job: OLD_JOBS[name] ?? job, gender, tr, mat, hair, skin }));
// 올리버는 2026-12-29에 금발로 정했다. 바뀐 것이 그 하나뿐인지 보려고 전 머리색으로 돌려 견준다
const oliver = originalRows.find((n) => n.name === '올리버')!;
assert.deepEqual(oliver.hair, [210, 175, 80]);
oliver.hair = [150, 156, 166];
// SHA-256 of the original 78 rows, captured before adding these households.
assert.equal(createHash('sha256').update(JSON.stringify(originalRows)).digest('hex'),
  '557c1a3705f41f9ff7bb8a9d48757195974d9a097b7c8ae532c0aabf010cd02c');

for (const [name, count, money, plot] of counts) {
  const h = house(name);
  const folk = family(h);
  assert.equal(folk.length, count, name);
  assert.equal(h.money, money, name);
  assert.equal(plotTilesOf(h).length, plot, name);
  const foodDays = householdOf(h)?.foodDays ?? 5;
  assert.ok(foodDays >= 5, `${name}: 어느 집이나 닷새 치는 있다`);
  assert.equal(h.pantry![WHEAT_ID], Math.ceil(dailyMealsOf(h) * foodDays / CROPS[WHEAT_ID].foodMeals), name);
  for (const [who, gender, job] of EXTRA_ADULTS[name]) {
    const n = folk.find((m) => m.name === who)!;
    assert.ok(n && newIds.has(n.id), who);
    assert.deepEqual([n.gender, n.job, residentMat(who)], [gender, job, { mat: n.mat, stage: 1, plan: false }], who);
    for (const m of folk.filter((mate) => mate !== n)) {
      assert.ok(n.life?.ties.some((t) => t.targetId === m.id && t.kind === '가족'), who);
      assert.ok(m.life?.ties.some((t) => t.targetId === n.id && t.kind === '가족'), m.name);
      assert.deepEqual([n.life?.rels?.[m.id].score, m.life?.rels?.[n.id].score], [35, 35]);
    }
  }
  const spots = folk.map((n) => bedOf(n)!);
  assert.equal(new Set(spots.map(String)).size, count, name);
  assert.ok(spots.every((p) => pass(...p) && roomSight(...p).rect === roomSight(...spots[0]).rect), name);
}

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
  removeItem: (key: string) => store.delete(key),
} });
G.paused = false;
saveGame();
const key = 'midas-deungjan-v16';
const saved = store.get(key)!;
G.npcs.length = 0;
loadGame();
assert.deepEqual(G.npcs.map((n) => n.id), [...originals, ...added].map((n) => n.id));
assert.equal(family(house('창고지기의 집')).length, 7);
assert.equal(G.npcs.find((n) => n.name === '오스카')?.life?.ties.filter((t) => t.kind === '가족').length, 6);

// A v16 save with the original roster and without references to any of the new residents.
const old = JSON.parse(saved);
old.npcs = old.npcs.filter((n: { id: number }) => !newIds.has(n.id));
old.used = old.used.filter((name: string) => !added.some((n) => n.name === name));
old.nextId = added[0].id;
for (const n of old.npcs) {
  if (!n.life) continue;
  n.life.ties = n.life.ties.filter((t: { targetId: number }) => !newIds.has(t.targetId));
  for (const id of newIds) delete n.life.rels?.[id];
}
store.set(key, JSON.stringify(old));
loadGame();
assert.deepEqual(G.npcs.map((n) => n.id), originals.map((n) => n.id));
assert.equal(family(house('창고지기의 집')).length, 3);

// Both arrival paths run through the normal morning entry point with the same arrival roll.
for (const vacant of [true, false]) {
  store.set(key, saved);
  loadGame();
  P.gone = true;
  G.mins = 7 * 60;
  for (const h of houses) h.lordOwned = undefined;
  const empty = houses.find((h) => h.name === '재봉사 집')!;
  if (vacant) empty.lordOwned = true;
  for (const n of G.npcs.filter((m) => m.common).slice(0, 6)) delete n.common; // 서민 자리가 여섯 넘게 비어 있다
  const before = new Set(G.npcs.map((n) => n.id));
  seedEvents(7);
  G.nextSettlers = 0; // 이주민이 오는 날
  newcomers(0);
  const arrived = G.npcs.filter((n) => !before.has(n.id));
  if (vacant) {
    assert.ok([4, 5, 6].includes(arrived.length), String(arrived.length));
    assert.ok(arrived.every((n) => n.home === empty && !n.lodger && !n.nomad));
    assert.equal(new Set(arrived.map((n) => [n.x, n.y].join())).size, arrived.length);
  } else {
    assert.ok(arrived.length >= 1 && arrived.length <= 3, String(arrived.length));
    assert.ok(arrived.every((n) => n.lodger || n.nomad));
  }
}

// Drive the night schedule and force one supper past the existing eight places.
store.set(key, saved);
loadGame();
const home = house('창고지기의 집');
const folk = family(home);
G.foes = [];
P.gone = true;
G.mins = 23 * 60;
for (const n of folk) {
  [n.x, n.y] = bedOf(n)!;
  stepNpc(n, 23);
}
finishWalkingTurn();
assert.ok(folk.every((n) => n.key === 'sleep'));
assert.equal(new Set(folk.map((n) => [n.x, n.y].join())).size, 7);
const table = tableOf(home)!;
assert.equal(table.places.length, 8);
const eaters = [...folk, mk('흙꾼', home, 30), mk('흙꾼', home, 30)];
G.suppers = [{ houseId: home.id, day: 0, stage: 'table', who: eaters.map((n) => n.id), plates: [] }];
const places = eaters.map((n) => placeOf(n)!);
assert.equal(new Set(places.map((p) => String(p.pos))).size, eaters.length);
assert.ok(!places.at(-1)!.chair && places.every((p) => pass(...p.pos)));
console.log('서민 식구: 원래 주민·범인, 가구와 양방향 인연, v16 저장, 이주, 잠자리와 저녁상 통과');
