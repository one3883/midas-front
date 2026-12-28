// 판마다 갈리는 판단 (core/lot.ts). 사람은 그대로이고 그날의 선택만 달라진다. 정해진 첫 사건은 없다
import assert from 'node:assert/strict';
import { lot01 } from '../src/game/core/lot';
import { hash01, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { P } from '../src/game/player/player';
import { feelFor } from '../src/game/units/thoughts';
import { desperate } from '../src/game/village/economy';
import { tasteOf } from '../src/game/village/gifts';

// 1) 판 번호가 없는 옛 저장은 전과 같다. 같은 판이면 늘 같다
G.gameSeed = undefined;
for (let i = 0; i < 50; i++) assert.equal(lot01(i, 7, i * 3), hash01(i, 7, i * 3));
const row = (seed: number, from = 0) => { G.gameSeed = seed; return Array.from({ length: 200 }, (_, d) => lot01(5, 9, d + from)); };
assert.deepEqual(row(412), row(412));
// 2) 판이 다르면 갈리고, 이웃한 판이 하루 밀린 같은 판이 되지 않는다. 고르게 퍼진다
for (const other of [413, 7, 999_999]) for (const from of [-1, 0, 1]) {
  const a = row(412), b = row(other, from);
  assert.ok(a.filter((v, i) => (v < 0.5) !== (b[i] < 0.5)).length > 60);
}
const mean = row(777_777).reduce((s, v) => s + v, 0) / 200;
assert.ok(mean > 0.4 && mean < 0.6);

// 3) 취향은 판 번호와 상관없고, 같은 일을 겪은 마음은 갈릴 수 있다
seedEvents(1); initVillage();
const look = (seed: number) => {
  G.gameSeed = seed;
  return { taste: G.npcs.map((n) => tasteOf(n)), feels: G.npcs.map((n) => feelFor(n, { kind: 'brawl', targetId: 1, day: 5 })) };
};
const [one, two] = [look(1), look(2)];
assert.deepEqual(one.taste, two.taste);
assert.notDeepEqual(one.feels, two.feels);

// 4) 굶는 집이 없으면 사흘째 밤이라도 아무 일도 일어나지 않는다
P.gone = true;
G.mins = 3 * 1440 + 23 * 60;
assert.ok(G.npcs.every((n) => !n.home.hunger));
desperate();
assert.ok(G.npcs.every((n) => !n.transforming && !n.theft));
console.log('판마다 갈리는 판단 통과');
