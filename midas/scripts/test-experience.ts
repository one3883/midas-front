// 경험과 무기 벼리기 (rules/experience.ts, docs/growth-plan.md)
import assert from 'node:assert/strict';
import { setGrowth } from './growth-kit';
import { grown } from '../src/game/battle-dd/growth';
import { HEROES } from '../src/game/battle-dd/roster';
import { duelOpen, startDuel } from '../src/game/combat/duel';
import { levelOf, makeRowDuel, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import { dayOf } from '../src/game/core/time';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { addItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { sleepRunTick, sleepRunning } from '../src/game/player/sleepRun';
import { TRAIN_MINS, startTraining, trainingBlock, trainingOptions } from '../src/game/player/training';
import { SCYTHE } from '../src/game/rules/gameRelics';
import { armorStats, weaponStats } from '../src/game/rules/gearStats';
import { ARM_JOB, TEMPER, TRAIN_FEES, carryOldGrowth, expLevel, expLine, expNeed, gainExp, armorPower, heldPower, jobGrowth, levelForRank, skillRank, temperBlock, temperWeapon, temperable, weaponRank } from '../src/game/rules/experience';
import { GEAR, buyGear, equipGear } from '../src/game/rules/weapons';
import { loadGame, saveGame } from '../src/game/save';
import { armorBlock } from '../src/game/village/armorer';
import { gearEntries } from '../src/game/village/npcStores';
import { isPartyMember } from '../src/game/village/questParty';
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
const at = (level: number) => setGrowth(level);
const mine = () => { const { level, have } = jobGrowth(P); return { level, have }; };

// 1. 경험: 단계마다 4 × 다음 단계, 쉬운 상대와 심부름은 세지 않고, 남은 것은 다음 단계로 넘어간다
assert.deepEqual(mine(), { level: 0, have: 0 });
assert.deepEqual([0, 1, 2, 3, 4, 5].map(expNeed), [4, 8, 12, 16, 20, 24]);
assert.equal(gainExp(P, 0), null);
gainExp(P, 2);
assert.deepEqual(mine(), { level: 0, have: 2 });
assert.ok(gainExp(P, 5)?.includes('1단계 3/8'));
gainExp(P, 1);
at(3);
assert.equal(gainExp(P, 2), null);
assert.deepEqual(mine(), { level: 3, have: 0 });
setGrowth(5, 0, 23);
gainExp(P, 5);
assert.deepEqual([mine(), expLine(mine()), gainExp(P, 5)], [{ level: 6, have: 0 }, '6단계', null]);

// 경험과 기술 등급은 직업마다 따로다. 무기를 바꾸면 그 직업은 0부터이고, 돌아오면 그대로 있다 (2027-01-01)
P.jobGrowth = {};
P.gear = { weapon: 'longsword' };
assert.ok(gainExp(P, 5)?.startsWith('기사 경험 +5 · 1단계 1/8'));
P.gear = { weapon: 'spear' };
assert.deepEqual([expLevel(P), expLevel(P, 'knight')], [0, 1]);
assert.ok(temperBlock(P, 'longsword')?.includes('지니고'));
// 의뢰의 경험은 이길 때 쥔 무기의 직업이 배운다
G.questBoard = { taken: { id: 'altar', pay: 35, until: dayOf() } };
assert.ok(questWon('altar'));
P.gear = { weapon: 'longsword' };
collectPay();
assert.deepEqual([P.jobGrowth!.guard?.have, P.jobGrowth!.knight.have], [3, 1]);
// 무기는 그 무기의 직업 경험으로 만든다. 갑옷은 test-armorer.ts
P.gear = { weapon: 'spear' };
addItem(P.inv, 'longsword', 1);
addItem(P.inv, 'ingotCopper', 5);
G.money = 100;
assert.deepEqual([temperBlock(P, 'spear'), temperBlock(P, 'longsword')], ['경비병 경험 1단계가 되어야 한다', null]);
P.inv = P.inv.map((it) => (it.id === 'longsword' || it.id === 'ingotCopper' ? { id: '', n: 0 } : it));
P.gear = {};

// 2. 산 무기는 1등급이고, 경험과 주괴와 닢이 있어야 벼린다
at(0);
G.money = 5000;
assert.ok(buyGear(P, smith, 'greatsword').ok && equipGear(P, 'greatsword').ok);
assert.equal(weaponRank(P, 'greatsword'), 0);
const base = HEROES.find((h) => h.key === 'smith')!;
assert.deepEqual([hero().dmg, hero().hp], [base.dmg, base.hp], '산 대검은 갓 나선 대장장이의 세기다');
assert.deepEqual(TEMPER.map((t, i) => [t.ingot, t.fee, levelForRank(i + 1)]), [['ingotCopper', 100, 1], ['ingotBronze', 200, 2], ['ingotIron', 400, 3], ['ingotIron', 700, 5]]);
assert.ok(temperBlock(P, 'greatsword')?.includes('경험 1단계'));
assert.ok(!temperWeapon(P, smith, 'greatsword').ok);
at(1);
assert.ok(temperBlock(P, 'greatsword')?.includes('5개'));
addItem(P.inv, 'ingotCopper', 5);
G.money = 99;
assert.ok(temperBlock(P, 'greatsword')?.includes('100닢'));
G.money = 100;
const till = smith.home.money;
assert.ok(gearEntries(smith, 'greatsword').find((e) => e.key === 'temper:greatsword')!.onTrade(1).ok);
assert.deepEqual([G.money, smith.home.money, countItem(P.inv, 'ingotCopper'), weaponRank(P, 'greatsword')], [0, till + 100, 0, 1]);
assert.deepEqual(hero().dmg, grown(base, { level: 1, weapon: 1, armor: 0, skill: 0 }).dmg);
for (const [level, ingot, fee] of [[2, 'ingotBronze', 200], [3, 'ingotIron', 400], [5, 'ingotIron', 700]] as const) {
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

// 4. 갑옷은 경험이 허락하는 만큼만 힘이 나고, 까닭을 적는다. 유물 낫은 벼리지 못하고, 경험 한도도 받지 않는다 (2027-01-01 사용자 결정)
at(0);
P.gear = { weapon: 'greatsword' };
P.armorTier = 4;
assert.equal(hero().hp, base.hp);
assert.ok(armorPower(P) === `${armorStats('smith', 0)} (경험 5단계: ${armorStats('smith', 4)})`);
at(5);
assert.ok(hero().hp > base.hp && armorPower(P) === armorStats('smith', 4));
P.gear = { weapon: SCYTHE };
P.armorTier = 0;
assert.ok(!temperable(P).includes(SCYTHE) && weaponRank(P, SCYTHE) === 3);
at(0);
const guardAt = (weapon: number) => grown(HEROES.find((h) => h.key === 'guard')!, { level: 6, weapon, armor: 0, skill: 0 }).dmg;
assert.deepEqual([hero().dmg, heldPower(P)], [guardAt(3), weaponStats('guard', 3)]);
P.relicDur = { [SCYTHE]: 0 };
assert.deepEqual([hero().key, heldPower(P), armorPower(P)], ['scout', weaponStats('scout', 0), armorStats('scout', 0)], '내구도가 다한 낫은 쥐지 못하고 늘 지닌 단검으로 싸운다');
P.relicDur = undefined;
// 몸 바꾸기 단계는 싸움의 경험이 되지 않는다
P.gear = {};
P.stage = 3;
assert.equal(makeRowDuel(dog(), [], [], null).hero.profile.res.stun, HEROES.find((h) => h.key === 'scout')!.res.stun);
P.stage = 1;

// 5. 의뢰는 품삯을 받을 때 난이도만큼, 한 번만 쌓인다
at(0);
G.questBoard = { taken: { id: 'altar', pay: 35, until: dayOf(), won: true } };
collectPay();
assert.deepEqual([mine().have, TERMS.altar[1]], [3, 3]);
collectPay();
assert.equal(mine().have, 3);
G.questBoard = { taken: { id: 'altar', pay: 35, until: dayOf() } };
assert.ok(questWon('altar') && mine().have === 3 && !questWon('yard'));
// 오른팔을 깨워 이기면 쥔 무기의 직업과 오른팔이 함께 배운다. 깨우지 않았으면 무기만 배운다 (2027-01-02)
for (const arm of [false, true]) {
  at(0);
  assert.equal(expLevel(P, ARM_JOB), 0);
  G.questBoard = { taken: { id: 'altar', pay: 35, until: dayOf() } };
  withClaim({ mates: [], loner: false, killer: null, arm }, () => questWon('altar'));
  collectPay();
  assert.deepEqual([mine().have, P.jobGrowth![ARM_JOB]?.have], [3, arm ? 3 : undefined]);
}
assert.equal(gainExp(P, 4, ARM_JOB), '오른팔 경험 +4 · 1단계 3/8', '오른팔은 새 기술을 배우지 않는다');
P.jobGrowth![ARM_JOB].level = 6;
G.money = 5000;
P.armorTier = 0;
assert.ok(armorBlock(P)?.includes('경험 1단계'), '오른팔의 경험으로 갑옷을 올리지 못한다');
G.questBoard = null;
// 라그나의 의뢰는 품삯을 받은 사람만 배운다
const lone = (killer: Npc | null) => {
  at(0);
  G.loneTrip = { day: dayOf(), id: 'altar', pay: 35 } as NonNullable<typeof G.loneTrip>;
  withClaim({ mates: [], loner: true, killer }, () => assert.ok(questWon('altar')));
  G.loneTrip = null;
  return mine().have;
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
  return mine().have;
};
const twisted = (bodyGrade: Foe['bodyGrade']): Foe => ({ ...dog(), kind: 'tw', name: '뒤틀린 자', mat: '화강암', bodyGrade });
assert.equal(fight([dog()]), 0);
assert.equal(fight([twisted('희귀')]), 2);
assert.equal(fight([twisted('일반'), twisted('영웅')]), 3);
assert.equal(fight([twisted('희귀')], false), 0);
// 깨어난 오른팔의 기술을 쓴 싸움이면 오른팔도 배운다. 깨우거나 달래기만 한 싸움은 세지 않는다 (2027-01-02)
P.arm = { name: '클라라' };
for (const [used, have] of [['hold', undefined], ['wake', undefined], ['smash', 2]] as const) {
  at(0);
  const foe = twisted('희귀');
  G.foes = [foe];
  P.full = 90;
  startDuel(foe, null);
  row.hero.used[used] = 1;
  for (const u of [...row.battle.foes]) { row.battle.slain[u.id] = 'hero0'; u.hp = 0; }
  row.battle.outcome = 'win';
  done();
  assert.deepEqual([mine().have, P.jobGrowth![ARM_JOB]?.have], [2, have], used);
}
P.arm = null;

// 7. 함께 싸운 주민도 배운다: 제 직업 단계에서 시작하고, 정해 둔 세기의 사람은 그대로다
const guard = G.npcs.find((n) => n.job === '경비병')!, farmer = G.npcs.find((n) => n.job === '농부')!, captain = G.captain!, ace = G.npcs.find((n) => isPartyMember(n))!;
const teamFight = (foes: Foe[], mates: Npc[], won = true) => {
  at(0);
  G.foes = foes;
  startDuel(foes[0], mates[0], foes.slice(1), undefined, undefined, null, mates.slice(1));
  for (const u of won ? [...row.battle.foes] : []) { row.battle.slain[u.id] = 'hero0'; u.hp = 0; }
  row.battle.outcome = won ? 'win' : 'lose';
  done();
};
const exp = (n: Npc) => n.exp && [n.exp.level, n.exp.have];
teamFight([dog()], [guard, farmer]);
assert.deepEqual([exp(guard), exp(farmer)], [[3, 0], [2, 0]]); // 새 판부터 시작 경험이 있다 (village/townRoles.ts)
for (const n of [guard, farmer]) delete n.exp; // 시작 경험이 없는 사람(외지인·옛 저장)은 직업 단계에서 시작한다
teamFight([twisted('희귀')], [guard, farmer, captain]);
assert.deepEqual([exp(guard), exp(farmer), exp(captain), levelOf(captain)], [[1, 2], [0, 2], undefined, 5]);
teamFight([twisted('희귀')], [farmer, ace]);
assert.deepEqual([exp(farmer), exp(ace), levelOf(farmer)], [[1, 0], undefined, 1]);
// 의뢰는 이긴 자리에서 난이도만큼 한 번만. 라그나가 낀 의뢰는 마지막 숨통을 끊은 사람만
const post = (id: string): Foe => ({ ...twisted('전설'), post: id } as Foe);
G.questBoard = { taken: { id: 'altar', pay: 35, until: dayOf() } };
teamFight([post('altar')], [guard]);
assert.deepEqual([exp(guard), mine().have, G.questBoard?.taken?.won], [[1, 5], 0, true]);
collectPay();
assert.deepEqual([exp(guard), mine().have], [[1, 5], 3]);
const ragna = G.npcs.find((n) => n.loner);
if (ragna) {
  G.questBoard = { taken: { id: 'altar', pay: 35, until: dayOf() } };
  teamFight([post('altar')], [ragna, farmer, guard]);
  assert.deepEqual([exp(guard), exp(farmer), exp(ragna)], [[1, 5], [1, 0], undefined], '주인공이 끊었다');
}
G.questBoard = null;
setRowView(null);

G.paused = true; // 진 싸움 뒤의 의원 밤을 끊는다
sleepRunTick();
// 8. 훈련: 경험과 돈이 있어야 하고, 여섯 시간이 지난 뒤에 돈을 내고 한 등급 오른다
G.foes = [];
G.paused = false;
P.arm = null;
P.gear = { weapon: 'greatsword' };
P.weaponTier = {};
setGrowth(0);
P.full = 90;
assert.deepEqual(TRAIN_FEES, [50, 100, 200, 350]);
const clockTo = (h: number) => { G.mins = dayOf() * 1440 + h * 60; };
G.mins += 3 * 1440; // 심판 날을 피한다
clockTo(9);
G.money = 50;
at(0);
assert.ok(trainingBlock()?.includes('경험 1단계'));
at(1);
G.money = 49;
assert.ok(trainingBlock()?.includes('돈'));
G.money = 50;
clockTo(13);
assert.ok(trainingBlock()?.includes('아침 7시'));
clockTo(9);
assert.equal(trainingBlock(), null);
assert.ok(!startTraining(guard) && !trainingOptions(guard).length, '경비병은 가르치지 않는다');
assert.ok(trainingOptions(captain)[0].label.includes('50닢') && !trainingOptions(captain)[0].disabled);
const plain = hero().dmg, from = G.mins;
let purse = captain.home.money;
assert.ok(startTraining(captain) && sleepRunning() && !startTraining(captain));
assert.ok(G.money === 50 && skillRank(P) === 0);
G.paused = true; // 싸움이나 대화로 끊기면 돈을 내지 않는다
sleepRunTick();
G.paused = false;
assert.deepEqual([sleepRunning(), G.money, skillRank(P)], [false, 50, 0]);
assert.ok(startTraining(captain));
while (sleepRunTick()) { G.paused = false; if (!sleepRunning()) break; purse = captain.home.money; }
assert.deepEqual([G.mins - from, skillRank(P), G.money], [TRAIN_MINS, 1, 0]);
assert.equal(captain.home.money, purse + 50);
assert.deepEqual(hero().dmg, plain, '무기 등급은 그대로다');
assert.deepEqual(hero().skills, grown(base, { level: 1, weapon: 0, armor: 0, skill: 1 }).skills.filter((x) => hero().skills.some((y) => y.id === x.id)));
setGrowth(1, 4);
assert.ok(!trainingOptions(captain).length);
setGrowth(0);

// 9. 저장: 새 판은 그대로 남고, 경험이 생기기 전의 저장은 하던 세기를 옮긴다
const kept = { guard: { level: 2, have: 7, skill: 1 }, knight: { level: 0, have: 3, skill: 0 } };
P.jobGrowth = kept;
P.weaponTier = { spear: 1 };
guard.exp = { level: 2, have: 3 };
saveGame();
P.jobGrowth = undefined;
P.weaponTier = undefined;
loadGame();
assert.deepEqual([P.jobGrowth, P.weaponTier], [kept, { spear: 1 }]);
// 경험이 직업을 가리지 않던 저장: 쥔 무기의 직업이 이어받고 다른 직업은 0부터다
P.jobGrowth = undefined;
P.gear = { weapon: 'greatsword' };
P.exp = { level: 2, have: 7 };
P.skillTier = 1;
saveGame();
loadGame();
assert.deepEqual([P.jobGrowth, P.exp, P.skillTier], [{ smith: { level: 2, have: 7, skill: 1 } }, undefined, undefined]);
assert.deepEqual(G.npcs.find((n) => n.id === guard.id)!.exp, { level: 2, have: 3 });
// 훈련이 생기기 전의 저장은 경험이 허락하던 기술 등급을 그대로 갖는다
P.jobGrowth = undefined;
P.exp = { level: 2, have: 7 };
saveGame();
loadGame();
assert.equal(skillRank(P), 2);
P.inv = P.inv.map((it) => (it.id in GEAR ? { id: '', n: 0 } : it));
const old = (gear: typeof P.gear, stage = 1) => {
  P.gear = gear;
  P.stage = stage as typeof P.stage;
  P.jobGrowth = undefined;
  P.weaponTier = undefined;
  saveGame();
  loadGame();
  return [expLevel(P), weaponRank(P, P.gear?.weapon)];
};
assert.deepEqual(old(undefined), [0, 0]);
assert.deepEqual(old({ weapon: 'staff' }), [1, 1]);
assert.deepEqual(old({ weapon: 'greatsword' }), [3, 3]);
assert.deepEqual(old({ weapon: 'greatsword', head: 'plateHelm', body: 'plateArmor', feet: 'plateBoots' } as typeof P.gear), [5, 3]);
assert.deepEqual([P.gear, P.weaponTier?.plateArmor, P.armorTier], [{ weapon: 'greatsword' }, undefined, 4]);
P.armorTier = undefined;
assert.deepEqual(old(undefined, 3), [3, 0]);
P.gear = { weapon: 'staff' };
addItem(P.inv, 'longsword', 1);
P.jobGrowth = undefined;
carryOldGrowth(P);
assert.deepEqual([expLevel(P), P.weaponTier], [3, { staff: 1, longsword: 3 }], '가방에 있던 무기도 옮긴다');
assert.equal(skillRank(P), 3, '옛 저장의 기술 등급');
console.log('경험·무기 벼리기·훈련·동료 성장 통과');
