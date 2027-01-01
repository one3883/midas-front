// 마법사 저택: 3단계 마법사와 2단계 제자, 최상, 세금 없음 (docs/knight-school-request.md 4단계)
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import type { Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { houses, lordH, wizardH } from '../src/game/map/map';
import { loadGame, saveGame } from '../src/game/save';
import { family } from '../src/game/units/people';
import { isLightningMage } from '../src/game/units/lightningMage';
import { plan } from '../src/game/units/schedule';
import { isFreeForLabor } from '../src/game/village/farmEconomy';
import { collectTax } from '../src/game/village/federation';
import { assessHouseTax } from '../src/game/village/tradeEconomy';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
initVillage();
const h = wizardH!;
const mats = () => family(h).filter((n) => !n.partyRole).map((n) => [n.job, /\((\d)단계\)$/.exec(n.mat)?.[1]]).sort();
const want = [['당주', '3'], ['마법사 제자', '2'], ['마법사', '3'], ['마법사', '3']];
const maeve = () => G.npcs.find((n) => n.partyRole === 'blast')!.mat;
const was = maeve();
assert.deepEqual(mats(), want);
assert.equal(family(h).filter(isLightningMage).length, 1, '번개를 부르는 사람은 그대로');
assert.equal(h.tier, '최상');

// 세금은 이 집만 내지 않는다
assert.equal(assessHouseTax(h), 0);
const other = houses.find((x) => x !== h && x !== lordH && family(x).length)!;
h.money = other.money = 100;
collectTax();
assert.equal(h.money, 100);
assert.ok(other.money < 100);
h.money = 0;
const hunger = h.hunger;
collectTax();
assert.equal(h.hunger, hunger, '돈이 없어도 곡식을 빼앗기지 않는다');

// 품일도 심부름도 하지 않는다
for (const n of family(h).filter((m) => !m.partyRole)) for (let t = 0; t < 24; t++) {
  assert.notEqual(plan(n, t).key, 'errand');
  assert.ok(!isFreeForLabor(n, t, 3));
}

// 옛 저장: 단계가 적히지 않은 저택 사람에게 적고, 두 번 불러와도 겹치지 않는다. 메이브도 3단계다(2026-12-28 사용자 결정)
saveGame();
const KEY = [...store.keys()][0], old = JSON.parse(store.get(KEY)!);
for (const n of old.npcs as Npc[]) if (/^마법사( 제자)?$/.test(n.job) && !n.mat.startsWith('전기')) n.mat = n.mat.replace(/ \(.*/, '');
store.set(KEY, JSON.stringify(old));
loadGame();
assert.deepEqual(mats(), want);
saveGame(); loadGame();
assert.ok(G.npcs.every((n) => (n.mat.match(/단계\)/g) ?? []).length <= 1));
assert.equal(was, '터지는 빛가루 (3단계)');
assert.equal(maeve(), was);
console.log('마법사 저택 통과');
