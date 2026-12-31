// 경험과 무기 벼리기 (rules/experience.ts, docs/growth-plan.md)
import assert from 'node:assert/strict';
import { grown } from '../src/game/battle-dd/growth';
import { HEROES } from '../src/game/battle-dd/roster';
import { duelOpen, startDuel } from '../src/game/combat/duel';
import { makeRowDuel, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import { dayOf } from '../src/game/core/time';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { addItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { SCYTHE } from '../src/game/rules/gameRelics';
import { TEMPER, carryOldGrowth, expLevel, expLine, expNeed, gainExp, gradeLine, levelForRank, temperBlock, temperWeapon, temperable, weaponRank } from '../src/game/rules/experience';
import { GEAR, buyGear, equipGear } from '../src/game/rules/weapons';
import { loadGame, saveGame } from '../src/game/save';
import { temperEntries } from '../src/game/village/npcStores';
import { TERMS, collectPay, questWon, withClaim } from '../src/game/village/questBoard';

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); }, removeItem: (k: string) => { storage.delete(k); } };
initVillage();
P.story = 'free';
P.arm = null;
G.paused = false;
const smith = G.npcs.find((n) => n.job === '대장장이')!;
const dog = (): Foe => ({ kind: 'dog', name: '들개', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 9, desc: '' });
const hero = () => makeRowDuel(dog(), [], [], null).hero.profile;
const at = (level: number) => { P.exp = { level, have: 0 }; };

// 1. 경험: 단계마다 4 × 다음 단계, 쉬운 상대와 심부름은 세지 않고, 남은 것은 다음 단계로 넘어간다
assert.deepEqual(P.exp, { level: 0, have: 0 });
assert.deepEqual([0, 1, 2, 3, 4, 5].map(expNeed), [4, 8, 12, 16, 20, 24]);
assert.equal(gainExp(P, 0), null);
gainExp(P, 2);
assert.deepEqual(P.exp, { level: 0, have: 2 });
assert.ok(gainExp(P, 5)?.includes('1단계 3/8'));
gainExp(P, 1);
at(3);
assert.equal(gainExp(P, 2), null);
assert.deepEqual(P.exp, { level: 3, have: 0 });
P.exp = { level: 5, have: 23 };
gainExp(P, 5);
assert.deepEqual([P.exp, expLine(P), gainExp(P, 5)], [{ level: 6, have: 0 }, '6단계', null]);

// 2. 산 무기는 1등급이고, 경험과 주괴와 닢이 있어야 벼린다
at(0);
G.money = 5000;
assert.ok(buyGear(P, smith, 'greatsword').ok && equipGear(P, 'greatsword').ok);
assert.equal(weaponRank(P, 'greatsword'), 0);
const base = HEROES.find((h) => h.key === 'smith')!;
assert.deepEqual([hero().dmg, hero().hp], [base.dmg, base.hp], '산 대검은 갓 나선 대장장이의 세기다');
assert.deepEqual(TEMPER.map((t, i) => [t.ingot, t.fee, levelForRank(i + 1)]), [['ingotCopper', 100, 1], ['ingotCopper', 200, 2], ['ingotIron', 400, 3], ['ingotIron', 700, 5]]);
assert.ok(temperBlock(P, 'greatsword')?.includes('경험 1단계'));
assert.ok(!temperWeapon(P, smith, 'greatsword').ok);
at(1);
assert.ok(temperBlock(P, 'greatsword')?.includes('5개'));
addItem(P.inv, 'ingotCopper', 5);
G.money = 99;
assert.ok(temperBlock(P, 'greatsword')?.includes('100닢'));
G.money = 100;
const till = smith.home.money;
assert.ok(temperEntries(smith).find((e) => e.key === 'temper:greatsword')!.onTrade(1).ok);
assert.deepEqual([G.money, smith.home.money, countItem(P.inv, 'ingotCopper'), weaponRank(P, 'greatsword')], [0, till + 100, 0, 1]);
assert.deepEqual(hero().dmg, grown(base, { level: 1, weapon: 1, armor: 0, skill: 1 }).dmg);
for (const [level, ingot, fee] of [[2, 'ingotCopper', 200], [3, 'ingotIron', 400], [5, 'ingotIron', 700]] as const) {
  at(level);
  addItem(P.inv, ingot, 5);
  G.money = fee;
  assert.ok(temperWeapon(P, smith, 'greatsword').ok);
}
assert.ok(weaponRank(P, 'greatsword') === 4 && temperBlock(P, 'greatsword')?.includes('더 벼릴'));

// 3. 등급은 그 무기에 붙는다. 다른 무기는 1등급이고, 잃고 새로 사면 처음부터다. 상자에 넣어 두면 또 사지 못한다
G.money = 5000;
assert.ok(buyGear(P, smith, 'spear').ok);
assert.deepEqual([weaponRank(P, 'spear'), weaponRank(P, 'greatsword')], [0, 4]);
P.gear = {};
P.home.chest ??= { money: 0, items: {} } as NonNullable<typeof P.home.chest>;
P.home.chest.items.greatsword = 1;
assert.ok(!buyGear(P, smith, 'greatsword').ok);
delete P.home.chest.items.greatsword;
assert.ok(buyGear(P, smith, 'greatsword').ok && weaponRank(P, 'greatsword') === 0);

// 4. 갑옷은 경험이 허락하는 만큼만 힘이 나고, 까닭을 적는다. 유물 낫은 벼리지 못하고 경험 한도만 받는다
at(0);
P.gear = { weapon: 'greatsword', head: 'plateHelm', body: 'plateArmor', feet: 'plateBoots' };
assert.equal(hero().hp, base.hp);
assert.ok(gradeLine(P).includes('갑옷 5등급 중 1등급 (경험 5단계 필요)'));
at(5);
assert.ok(hero().hp > base.hp && gradeLine(P).endsWith('갑옷 5등급'));
P.gear = { weapon: SCYTHE };
assert.ok(!temperable(P).includes(SCYTHE) && weaponRank(P, SCYTHE) === 3);
at(0);
assert.deepEqual(hero().dmg, HEROES.find((h) => h.key === 'guard')!.dmg);
// 몸 바꾸기 단계는 싸움의 경험이 되지 않는다
P.gear = {};
P.stage = 3;
assert.equal(makeRowDuel(dog(), [], [], null).hero.profile.res.stun, HEROES.find((h) => h.key === 'scout')!.res.stun);
P.stage = 1;

// 5. 의뢰는 품삯을 받을 때 난이도만큼, 한 번만 쌓인다
at(0);
G.questBoard = { taken: { id: 'altar', pay: 35, until: dayOf(), won: true } };
collectPay();
assert.deepEqual([P.exp!.have, TERMS.altar[1]], [3, 3]);
collectPay();
assert.equal(P.exp!.have, 3);
G.questBoard = { taken: { id: 'altar', pay: 35, until: dayOf() } };
assert.ok(questWon('altar') && P.exp!.have === 3 && !questWon('yard'));
G.questBoard = null;
// 라그나의 의뢰는 품삯을 받은 사람만 배운다
const lone = (killer: Npc | null) => {
  at(0);
  G.loneTrip = { day: dayOf(), id: 'altar', pay: 35 } as NonNullable<typeof G.loneTrip>;
  withClaim({ mates: [], loner: true, killer }, () => assert.ok(questWon('altar')));
  G.loneTrip = null;
  return P.exp!.have;
};
assert.deepEqual([lone(null), lone(smith)], [3, 0]);

// 6. 의뢰 없이 이긴 뒤틀린 자는 가장 센 몸의 등급만큼. 짐승과 진 싸움은 없다
let row!: RowDuel, done!: () => void;
setRowView((r, onDone) => { row = r; done = onDone; return { destroy() {} }; });
const fight = (foes: Foe[], won = true) => {
  at(0);
  G.foes = foes;
  startDuel(foes[0], null, foes.slice(1));
  assert.ok(duelOpen());
  for (const u of won ? [...row.battle.foes] : []) { row.battle.slain[u.id] = 'hero0'; u.hp = 0; }
  if (!won) row.battle.heroes = [];
  row.battle.outcome = won ? 'win' : 'lose';
  done();
  return P.exp!.have;
};
const twisted = (bodyGrade: Foe['bodyGrade']): Foe => ({ ...dog(), kind: 'tw', name: '뒤틀린 자', mat: '화강암', bodyGrade });
assert.equal(fight([dog()]), 0);
assert.equal(fight([twisted('희귀')]), 2);
assert.equal(fight([twisted('일반'), twisted('영웅')]), 3);
assert.equal(fight([twisted('희귀')], false), 0);
setRowView(null);

// 7. 저장: 새 판은 그대로 남고, 경험이 생기기 전의 저장은 하던 세기를 옮긴다
P.exp = { level: 2, have: 7 };
P.weaponTier = { spear: 1 };
saveGame();
P.exp = undefined;
P.weaponTier = undefined;
loadGame();
assert.deepEqual([P.exp, P.weaponTier], [{ level: 2, have: 7 }, { spear: 1 }]);
P.inv = P.inv.map((it) => (it.id in GEAR ? { id: '', n: 0 } : it));
const old = (gear: typeof P.gear, stage = 1) => {
  P.gear = gear;
  P.stage = stage as typeof P.stage;
  P.exp = undefined;
  P.weaponTier = undefined;
  saveGame();
  loadGame();
  return [expLevel(P), weaponRank(P, P.gear?.weapon)];
};
assert.deepEqual(old(undefined), [0, 0]);
assert.deepEqual(old({ weapon: 'staff' }), [1, 1]);
assert.deepEqual(old({ weapon: 'greatsword' }), [3, 3]);
assert.deepEqual(old({ weapon: 'greatsword', head: 'plateHelm', body: 'plateArmor', feet: 'plateBoots' }), [5, 3]);
assert.deepEqual(old(undefined, 3), [3, 0]);
P.gear = { weapon: 'staff' };
addItem(P.inv, 'longsword', 1);
carryOldGrowth(P);
assert.deepEqual([expLevel(P), P.weaponTier], [3, { staff: 1, longsword: 3 }], '가방에 있던 무기도 옮긴다');
console.log('경험과 무기 벼리기 통과');
