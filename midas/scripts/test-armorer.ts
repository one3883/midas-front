// 대장간에서 주인공이나 동료를 골라 돈만 내고 갑옷 단계를 올린다 (village/armorer.ts, 2027-01-01 사용자 결정)
import assert from 'node:assert/strict';
import { setGrowth } from './growth-kit';
import { isCompanion } from '../src/game/combat/combat';
import { armorOf, levelOf, makeRowDuel, mateProfile } from '../src/game/combat/rowDuel';
import { recruitSheet } from '../src/game/combat/recruitSheet';
import { G } from '../src/game/core/state';
import { dayOf } from '../src/game/core/time';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { addItem } from '../src/game/player/inventory';
import { P, pname } from '../src/game/player/player';
import { armorStats } from '../src/game/rules/gearStats';
import { jobNow } from '../src/game/rules/relicArms';
import { armorRank, gainMateExp, armorPower } from '../src/game/rules/experience';
import { loadGame, saveGame } from '../src/game/save';
import { closeStore, storeSnapshot } from '../src/game/ui/storePanel';
import { armorTier, upArmor, wearers } from '../src/game/village/armorer';
import { openArtisanStore } from '../src/game/village/npcStores';

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); }, removeItem: (k: string) => { storage.delete(k); } };
initVillage();
P.story = 'free'; P.arm = null; G.foes = []; G.paused = false; G.mins = 40 * 1440 + 600;
const smith = G.npcs.find((n) => n.job === '대장장이')!;
const mate = G.npcs.find((n) => n.common && levelOf(n) === 0 && !n.relicArms?.length)!;
const dog = (): Foe => ({ kind: 'dog', name: '들개', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 9, desc: '' });
const lines = () => { openArtisanStore(smith, 'armor'); const l = storeSnapshot().entries; closeStore(); return l; };
const line = (who: string) => lines().find((e) => e.key === `armor:${who}`)!;

// 1. 고를 수 있는 사람은 주인공과 지금 데리고 다니는 동료뿐이다
assert.deepEqual(lines().map((e) => e.key), ['armor:me']);
Object.assign(mate, { mateDay: dayOf(), follow: true, attitude: '우호' });
assert.ok(isCompanion(mate));
assert.deepEqual([lines().map((e) => e.key), wearers().length], [['armor:me', `armor:${mate.id}`], 2]);
assert.ok(line('me').name.includes(pname()) && line(`${mate.id}`).name.includes(mate.name));

// 2. 주인공: 경험이 한도이고, 돈만 든다. 네 번이면 끝이고 값은 대장장이 집으로 간다
G.money = 5000;
setGrowth(0);
assert.deepEqual([line('me').maxQty, line('me').disabledReason], [0, '경험 1단계가 되어야 한다']);
setGrowth(6);
const hp = () => makeRowDuel(dog(), [], [], null).hero.max;
for (const [rank, fee] of [[1, 100], [2, 200], [3, 400], [4, 700]]) {
  const money = G.money, till = smith.home.money, was = hp(), pack = JSON.stringify(P.inv);
  G.money = fee - 1;
  assert.ok(line('me').disabledReason?.includes('돈이') && !upArmor(smith, P).ok);
  G.money = money;
  assert.ok(line('me').price === fee && line('me').onTrade(1).ok);
  assert.deepEqual([armorRank(P), money - G.money, smith.home.money - till, JSON.stringify(P.inv)], [rank, fee, fee, pack]);
  assert.ok(hp() > was, '단계가 오르면 체력이 오른다');
}
assert.ok(!upArmor(smith, P).ok && line('me').maxQty === 0 && armorPower(P) === armorStats(jobNow(P), 4));

// 3. 동료: 경험이 올라도 갑옷은 그대로이고, 돈을 내면 그 사람 것만 오른다
const forge = () => mateProfile(mate).forge![1], level = levelOf(mate);
assert.deepEqual([armorOf(mate), forge(), line(`${mate.id}`).maxQty], [0, 1, 0]);
for (let i = 0; i < 200 && levelOf(mate) < 2; i++) gainMateExp(mate, levelOf(mate), 1);
assert.ok(levelOf(mate) === 2 && level === 0);
assert.deepEqual([armorOf(mate), forge(), mateProfile(mate).forge![0]], [0, 1, 3], '무기는 경험을 따르고 갑옷은 그대로다');
const money = G.money;
assert.ok(line(`${mate.id}`).onTrade(1).ok);
assert.deepEqual([armorOf(mate), forge(), money - G.money, armorRank(P)], [1, 2, 100, 4]);
assert.ok(recruitSheet(mate).worn.some((w) => w.name === '구리 흉갑'));
assert.ok(upArmor(smith, mate).ok && !upArmor(smith, mate).ok, '경험 2단계면 3등급까지다');

// 4. 저장해도 남는다. 단계가 적히지 않은 옛 주민은 경험만큼 입고 있다
const veteran = G.npcs.find((n) => n !== mate && levelOf(n) >= 2)!;
assert.ok(veteran.armorTier === undefined && armorTier(veteran) > 0);
saveGame(); loadGame();
const back = (n: Npc) => G.npcs.find((x) => x.id === n.id)!;
assert.deepEqual([armorRank(P), armorOf(back(mate)), back(veteran).armorTier], [4, 2, undefined]);

// 5. 갑옷이 물건이던 저장: 입었든 가방에 있든 몸의 단계가 되고 물건은 없어진다. 다시 불러와도 그대로다
for (const [tier, want] of [[3, 3], [undefined, 2]] as const) {
  P.armorTier = undefined;
  P.weaponTier = tier === undefined ? {} : { plateArmor: tier };
  addItem(P.inv, 'plateArmor', 1);
  const cash = G.money;
  for (let i = 0; i < 2; i++) {
    saveGame(); loadGame();
    assert.deepEqual([armorRank(P), P.inv.some((it) => it.id === 'plateArmor'), P.weaponTier?.plateArmor, G.money], [want, false, undefined, cash]);
  }
}
console.log('갑옷 올리기 통과');
process.exit(0);
