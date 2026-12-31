import assert from 'node:assert/strict';
import { act, actor, damageRange, skillsOf } from '../src/game/battle-dd/engine';
import { attacksOf } from '../src/game/combat/attacks';
import { CB, endCombat, hit, startCombat } from '../src/game/combat/combat';
import { makeRowDuel } from '../src/game/combat/rowDuel';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { I, generalStore, homePlot, lordH, prostheticH, tile } from '../src/game/map/map';
import { HOME_FIELD } from '../src/game/map/tiles';
import { BODY_SALE_PRICE, bodySaleIssue } from '../src/game/player/bodySale';
import { armWorkMul, legStepMul } from '../src/game/player/limbLoss';
import { breakLimbAt, gainLimb, takeOffLimb, wearDown, wearLimb, wornOn } from '../src/game/player/limbs';
import { P } from '../src/game/player/player';
import { startChapter6 } from '../src/game/prologue/ch6';
import { applyFarm } from '../src/game/rules/farming';
import { loadGame, saveGame } from '../src/game/save';
import { pickChoice } from '../src/game/ui/choice';
import { buyPickedLimb, closeLimbShop, limbShopPicked, limbShopStep, openLimbShop } from '../src/game/ui/limbShop';
import { closeStore, executeEntryTrade, openStore, storeSnapshot } from '../src/game/ui/storePanel';

const storage = new Map<string, string>();
Object.assign(globalThis, { localStorage: { setItem: (k: string, v: string) => storage.set(k, v), getItem: (k: string) => storage.get(k) ?? null, removeItem: (k: string) => storage.delete(k) } });

const samples = [7, 19, 23, 42, 412, 413, 777, 9001].map((seed) => {
  seedEvents(seed);
  G.gameSeed = seed;
  initVillage();
  startChapter6();
  return { seed, vault: generalStore.money, lord: lordH.money };
});
// 잡화점 금고(60닢)로는 못 치르지만 값은 영주가 내므로 시작하자마자 팔 수 있다
assert.ok(samples.every((s) => s.vault < BODY_SALE_PRICE && s.lord >= BODY_SALE_PRICE), JSON.stringify(samples));

const keeper = G.npcs.find((n) => n.home === generalStore)!;
[keeper.x, keeper.y] = [P.x, P.y] = generalStore.floors[0];
const beginSale = (part: string) => {
  openStore(keeper, '시험', 'body');
  const entry = storeSnapshot().entries.find((e) => e.name === part)!;
  assert.ok(entry);
  executeEntryTrade(entry, 1);
};
const storeVault = generalStore.money, lordVault = lordH.money;
lordH.money = BODY_SALE_PRICE - 1;
beginSale('왼팔');
assert.match(storeSnapshot().msg, /치를 돈이 없다/);
assert.equal(G.money, 0);
assert.deepEqual([generalStore.money, lordH.money], [storeVault, BODY_SALE_PRICE - 1]);
assert.ok(P.body.왼팔.hp > 0);

lordH.money = lordVault;
const before = { body: JSON.stringify(P.body), rumors: JSON.stringify(G.rumorFeed), wallet: G.money, vault: lordH.money };
beginSale('왼팔');
assert.ok(pickChoice('그만둔다'));
assert.deepEqual([JSON.stringify(P.body), JSON.stringify(G.rumorFeed), G.money, lordH.money], [before.body, before.rumors, before.wallet, before.vault]);
P.body.trans.왼팔 = true;
assert.match(bodySaleIssue(keeper, '왼팔')!, /굳은/);
P.body.trans.왼팔 = false;
assert.ok(bodySaleIssue(keeper, '오른팔' as '왼팔'));

beginSale('왼팔');
assert.ok(pickChoice('팔기로 한다'));
assert.equal(P.body.왼팔.hp, 0);
assert.equal(P.body.왼팔.max > 0, true);
assert.equal(P.body.lostBy?.왼팔?.how, 'sale');
assert.equal(P.body.lostBy?.왼팔?.mat, '금');
assert.equal(JSON.stringify(G.rumorFeed), before.rumors);
assert.deepEqual([G.money, lordH.money, generalStore.money], [150, lordVault - 150, storeVault]);
assert.equal(P.arm?.name, '클라라');
assert.equal(armWorkMul(P), 3);
assert.match(bodySaleIssue(keeper, '왼팔')!, /잃었거나/);
closeStore();

const [hx, hy] = homePlot;
tile[I(hx, hy)] = HOME_FIELD;
[P.x, P.y] = [hx, hy + 1];
P.facing = [0, -1];
P.inv[0] = { id: 'hoe', n: 1 };
P.hand = 0;
const work = applyFarm(P, I(hx, hy), 'hoe');
assert.equal(work.status, 'done', `나무 팔 없이도 클라라로 손일을 한다: ${work.message}`);

const prosthetist = G.npcs.find((n) => n.home === prostheticH)!;
openLimbShop(prosthetist);
while (limbShopPicked() !== 'woodArm') limbShopStep(1);
assert.ok(buyPickedLimb().ok);
closeLimbShop();
assert.equal(G.money, 30);
const wood = P.limbs!.find((l) => l.id === 'woodArm')!;
assert.ok(wearLimb(wood, '오른팔'));
assert.equal(wearLimb(wood, '왼팔'), null);
assert.equal(armWorkMul(P), 1);

saveGame();
loadGame();
assert.equal(P.body.왼팔.hp, 0);
assert.equal(P.body.lostBy?.왼팔?.how, 'sale');
assert.equal(P.body.lostBy?.왼팔?.mat, '금');
assert.equal(wornOn('왼팔')?.id, 'woodArm');
assert.equal(armWorkMul(P), 1);
const loadedArm = wornOn('왼팔')!;

[keeper.x, keeper.y] = [P.x, P.y] = generalStore.floors[0];
const seller = G.npcs.find((n) => n.home === generalStore)!;
[seller.x, seller.y] = [P.x, P.y];
openStore(seller, '시험', 'body');
const leg = storeSnapshot().entries.find((e) => e.name === '왼다리')!;
executeEntryTrade(leg, 1);
assert.ok(pickChoice('팔기로 한다'));
closeStore();
assert.equal(legStepMul(P), 1.2);
assert.match(bodySaleIssue(seller, '오른다리')!, /남은 다리/);
assert.deepEqual([G.money, lordH.money, generalStore.money], [180, lordVault - 300, storeVault]);

const foe: Foe = { kind: 'bandit', name: '시험 도적', x: P.x + 1, y: P.y, hp: 100, max: 100, armor: 0, dmg: 1, hit: 0.5, sleep: 0, aggr: true, sight: 6, desc: '', facing: [-1, 0] };
const row = makeRowDuel(foe, [], [], null, {});
const { battle, hero } = row;
for (let n = 0; n < 10 && actor(battle) !== hero; n++) act(battle, { kind: 'pass' });
assert.equal(actor(battle), hero);
assert.ok(act(battle, { kind: 'skill', skill: 'wake', target: hero.id }));
assert.ok(hero.awake);
const jet = skillsOf(hero).find((s) => s.id === 'smash')!;
const target = battle.foes[0];
// 방어·버프와 무관하게 명확한 값을 비교한다.
const blow = { ...jet, dmg: -10, range: [100, 100] as [number, number], pierce: true };
const base = damageRange(hero, target, blow);
const reduced = base.map((n) => Math.round(n * 0.7));
takeOffLimb(loadedArm);
assert.deepEqual(damageRange(hero, target, blow), reduced);
assert.equal(wearLimb(loadedArm, '왼팔'), null);
wearDown(loadedArm, loadedArm.dur);
assert.deepEqual(damageRange(hero, target, blow), reduced);
loadedArm.dur = 100;
assert.deepEqual(damageRange(hero, target, blow), base);

G.foes = [foe];
startCombat([foe], '선제공격', {});
assert.ok(CB);
const fight = CB!;
const enemy = fight.fighters.find((f) => f.ref === foe)!;
assert.ok(attacksOf(fight.pc).some((a) => a.dmg[1] > 0));
const mapHit = () => {
  foe.hp = 100;
  seedEvents(412);
  hit(fight.pc, { n: '시험 공격', range: 1, dmg: [10, 10], acc: 1000, ignore: true }, enemy);
  return 100 - foe.hp;
};
const unhurt = mapHit();
assert.equal(unhurt, 10);
breakLimbAt('왼팔');
assert.equal(mapHit(), 7);
assert.equal(armWorkMul(P), 3);
assert.deepEqual(damageRange(hero, target, blow), reduced);
const foeSkill = target.skills.find((s) => s.side === 'enemy' && s.dmg > -100)!;
const foeBase = damageRange(target, hero, foeSkill);
loadedArm.broken = false;
assert.deepEqual(damageRange(target, hero, foeSkill), foeBase, '적 공격력에는 적용하지 않는다');
endCombat('fled');
console.log('신체 판매·나무 팔·저장·두 전투 공격력 통과');
