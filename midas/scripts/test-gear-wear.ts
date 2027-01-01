// 유물 무기와 모든 장비의 내구도 (rules/gearWear.ts, rules/relicArms.ts, docs/combat.md 19장)
import { setGrowth } from './growth-kit';
import assert from 'node:assert/strict';
import { act, actor, armLeft, autoAct, damageRange, skillsOf, targetsOf, whyNot, type Battle, type Unit } from '../src/game/battle-dd/engine';
import { applyRow, makeRowDuel } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import type { BodyGrade, Foe, RelicArm, RelicSoul, RelicWhy } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { addItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { relicDurLabel, wornOutRelics } from '../src/game/player/relicUse';
import { armorRankNow, expLevel, kitBlock, mendWithKit, repairGear, repairable, temperWeapon, weaponRank, weaponRankNow } from '../src/game/rules/experience';
import { GAME_RELICS, SCYTHE, gameRelic, receiveGameRelic } from '../src/game/rules/gameRelics';
import { ARMOR, gearDur } from '../src/game/rules/gearWear';
import { ARM_KINDS, armDur, PLATE, rollArmRank } from '../src/game/rules/relicArms';
import { relicDur } from '../src/game/rules/relicWear';
import { craft } from '../src/game/rules/recipes';
import { BARN_ROOM, CABINS, LIBRARY, MANOR_DUNGEON, W, gateT, innH, inTown, lordH } from '../src/game/map/map';
import { CAVE_RECTS } from '../src/game/map/caves';
import { buyGear, equipGear, unequipGear } from '../src/game/rules/weapons';
import { loadGame, saveGame } from '../src/game/save';
import { dialogKey } from '../src/game/ui/choice';
import { openWornSlot } from '../src/game/ui/gearPanel';
import { closeStore, storeSnapshot } from '../src/game/ui/storePanel';
import { forgeEntries, gearEntries, openArtisanStore, openHunterStore } from '../src/game/village/npcStores';
import { forgeForPlayer, mendForPlayer, usesOf } from '../src/game/village/relicTrade';

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); }, removeItem: (k: string) => { storage.delete(k); } };
initVillage();
P.story = 'free'; P.arm = null; P.stress = 0; G.foes = []; G.money = 5000;
setGrowth(6, 4);
const smith = G.npcs.find((n) => n.job === '대장장이')!;
const tw = (): Foe => ({ kind: 'tw', name: '뒤틀린 자', mat: '화강암', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, desc: '', tr: {} } as unknown as Foe);
const dog = (): Foe => ({ kind: 'dog', name: '들개', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 9, desc: '' });
const raw = (key: string, body: BodyGrade, seed = 1) => { (G.storeRelics ??= []).push({ key, seed, body, state: { kind: 'raw', at: G.mins, owner: -1, spot: [P.x, P.y] } }); return key; };
/** 주인공 차례까지 넘긴다 */
const mine = (b: Battle, u: Unit) => { for (let i = 0; i < 500 && !b.outcome && actor(b) !== u; i++) autoAct(b); return actor(b) === u; };
const blow = (b: Battle, u: Unit) => skillsOf(u).find((s) => s.side === 'enemy' && s.dmg > -100 && !s.item && !whyNot(b, u, s) && targetsOf(b, u, s).length)!;

// 1. 굳은 몸의 등급이 무기 등급의 폭을 정한다
const rolls = (g: BodyGrade) => [...new Set(Array.from({ length: 300 }, (_, i) => rollArmRank(g, i, 3)))].sort();
assert.deepEqual([rolls('일반'), rolls('희귀'), rolls('영웅'), rolls('전설')], [[0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [2, 3, 4], [2, 3, 4]]);

// 2. 굳은 몸으로 무기 여덟과 장신구 가운데 하나를 고른다. 굳은 팔은 장신구만 된다. 몸은 없어진다
const key = raw('twisted:test', '영웅');
assert.deepEqual(usesOf(key).map((u) => u.use), ['trinket', ...ARM_KINDS]);
G.storeRelics!.push({ key: 'arm:0', seed: 2, state: { kind: 'raw', at: G.mins, owner: -1 } });
assert.deepEqual(usesOf('arm:0').map((u) => u.use), ['trinket']);
assert.ok(!forgeForPlayer(smith, 'arm:0', 'longsword').ok);
G.storeRelics = G.storeRelics!.filter((r) => r.key !== 'arm:0');
assert.deepEqual([forgeEntries(smith, 'bow'), forgeEntries(smith, 'trinket')].map((l) => l.map((e) => e.key)), [[`forge:bow:${key}`], [`forge:trinket:${key}`]], '몸 하나에 한 줄');
// 이웃이었던 몸은 버릇이 무기로 옮겨 가고, 원한을 산 손은 무기로 만들지도 못한다
const soul = { habit: 'grudge', hates: [7], refuses: [-1] } as RelicSoul;
Object.assign(G.storeRelics!.find((r) => r.key === key)!, { soul });
assert.deepEqual([forgeEntries(smith, 'bow')[0].maxQty, forgeEntries(smith, 'trinket')[0].maxQty], [0, 1], '손을 거부하는 몸은 무기 줄만 막힌다');
assert.ok(!forgeForPlayer(smith, key, 'longsword').ok && usesOf(key).filter((u) => u.blocked).length === ARM_KINDS.length);
soul.refuses = [];
assert.ok(buyGear(P, smith, 'longsword').ok && equipGear(P, 'longsword').ok);
const till = smith.home.money;
assert.ok(forgeForPlayer(smith, key, 'longsword').ok);
const arm = P.relicArms![0];
assert.deepEqual([P.relicArms!.length, arm.of, arm.grade, armDur(arm), smith.home.money - till], [1, 'longsword', '영웅', 100, 30]);
assert.deepEqual(arm.soul, soul);
delete arm.soul; // 아래는 버릇 없이 피해와 내구도만 본다
assert.ok(!G.storeRelics!.some((r) => r.key === key), '몸은 재료로 쓰여 없어진다');

// 3. 싸움 중에 차례를 쓰지 않고 바꿔 쥐고, 같은 등급이면 같은 피해를 준다
arm.rank = 0;
P.weaponTier = { longsword: 0 };
{
  const row = makeRowDuel(tw(), [], [], null), { battle: b, hero } = row;
  assert.ok(mine(b, hero));
  const s = blow(b, hero), foe = targetsOf(b, hero, s)[0], round = b.round;
  act(b, { kind: 'arm', arm: 0 });
  const plain = damageRange(hero, foe, blow(b, hero));
  assert.ok(act(b, { kind: 'arm', arm: 1 }));
  assert.equal(actor(b), hero, '바꿔 쥐어도 차례가 남는다');
  assert.equal(b.round, round);
  const relic = damageRange(hero, foe, skillsOf(hero).find((x) => x.id === s.id)!);
  assert.deepEqual(relic, plain);
  assert.ok(!act(b, { kind: 'arm', arm: 2 }));
  assert.ok(act(b, { kind: 'skill', skill: s.id, target: foe.id }));
  assert.deepEqual(hero.arms!.map((a) => armLeft(hero, a)), [100, 97], '쥔 무기만 닳는다');
  b.outcome = 'fled';
  applyRow(row);
  assert.deepEqual([gearDur(P, 'longsword'), armDur(arm)], [100, 97]);
}

// 4. 39번까지 제 등급이고, 40번째 공격으로 닳으면 즉시 한 등급 낮아진다
arm.rank = 2;
arm.dur = 100;
delete arm.halfWear;
const strikes = (row: ReturnType<typeof makeRowDuel>, count: number) => {
  const { battle: b, hero } = row, foe = b.foes[0];
  foe.hp = 10000;
  foe.skills = [];
  for (let i = 0; i < count; i++) {
    assert.ok(mine(b, hero));
    const s = blow(b, hero);
    assert.ok(act(b, { kind: 'skill', skill: s.id, target: foe.id }));
  }
};
{
  const row = makeRowDuel(tw(), [], [], null), { battle: b, hero } = row;
  assert.ok(mine(b, hero) && act(b, { kind: 'arm', arm: 1 }));
  const weapon = hero.arms![1];
  assert.equal(weapon.uses, 40);
  strikes(row, 39);
  assert.deepEqual([armLeft(hero, weapon), hero.profile.forge![0]], [2, 3]);
  strikes(row, 1);
  assert.deepEqual([armLeft(hero, weapon), hero.profile.forge![0]], [0, 2]);
  b.outcome = 'fled';
  applyRow(row);
  assert.equal(armDur(arm), 0);
}
arm.rank = 0;
assert.equal(makeRowDuel(tw(), [], [], null).hero.arms![1].spent.profile.forge![0], 1);
assert.deepEqual(wornOutRelics().map((r) => [r.id, r.icon, r.dur]), [[arm.key, 'longsword', 0]]);
assert.ok(mendForPlayer(smith, arm.key, raw('twisted:small', '일반')).ok);
assert.equal(armDur(arm), 50);

// 5. 보통 무기와 갑옷도 닳고, 0이면 한 등급 낮아지며, 주괴로 고친다
P.weaponTier = { longsword: 2 };
P.relicArms = [];
addItem(P.inv, 'plateArmor', 1);
assert.ok(equipGear(P, 'plateArmor').ok);
P.weaponTier = { longsword: 2, plateArmor: 2 };
{
  const row = makeRowDuel(dog(), [dog()], [], null), { battle: b, hero } = row;
  for (let i = 0; i < 2000 && !b.outcome; i++) autoAct(b);
  const hits = hero.used['arm:longsword'] ?? 0, knocks = hero.knocks!;
  assert.ok(hits > 0 && knocks > 0);
  applyRow(row);
  assert.deepEqual([gearDur(P, 'longsword'), gearDur(P, ARMOR)], [Math.max(0, 100 - 5 * hits), Math.max(0, 100 - 5 * knocks)]);
}
{
  P.gearDur = undefined;
  const row = makeRowDuel(dog(), [], [], null);
  const blade = row.hero.arms![0];
  assert.equal(blade.uses, 20);
  strikes(row, 19);
  assert.equal(armLeft(row.hero, blade), 5);
  strikes(row, 1);
  assert.deepEqual([armLeft(row.hero, blade), row.hero.profile.forge![0]], [0, 2]);
  row.battle.outcome = 'fled';
  applyRow(row);
  assert.equal(gearDur(P, 'longsword'), 0);
}
const forge = () => makeRowDuel(dog(), [], [], null).hero.profile.forge;
P.gearDur = { longsword: 5, [ARMOR]: 5 };
assert.deepEqual(forge(), [3, 3]);
P.gearDur = { longsword: 0, [ARMOR]: 0 };
assert.deepEqual([forge(), weaponRank(P, 'longsword'), weaponRankNow(P, 'longsword'), armorRankNow(P)], [[2, 2], 2, 1, 1], '벼린 등급은 그대로 남는다');
assert.deepEqual(repairable(P), ['longsword', ARMOR]);
assert.ok(!repairGear(P, smith, 'longsword').ok);
addItem(P.inv, 'ingotBronze', 2);
assert.ok(['longsword', PLATE].every((id) => gearEntries(smith, id).find((e) => e.key.startsWith('repair:'))!.onTrade(1).ok));
assert.deepEqual([gearDur(P, 'longsword'), gearDur(P, ARMOR), countItem(P.inv, 'ingotBronze'), forge()], [50, 50, 0, [3, 3]]);

// 6. 갈증의 낫도 40번 쓰고, 빗나가도 닳는다. 0이면 갈증이 멎고 한 등급 낮아진다
receiveGameRelic(P, SCYTHE);
assert.ok(equipGear(P, SCYTHE).ok);
{
  const row = makeRowDuel(dog(), [], [], null);
  const blade = row.hero.arms![0];
  assert.equal(blade.uses, 40);
  strikes(row, 1);
  assert.equal(armLeft(row.hero, blade), 97);
  row.battle.outcome = 'fled';
  applyRow(row);
  assert.equal(relicDurLabel(SCYTHE), '내구도 97/100');
}
G.mins = 40 * 1440 + 600;
G.paused = false;
saveGame();
delete P.scytheHalfWear;
loadGame();
{
  const row = makeRowDuel(dog(), [], [], null);
  const blade = row.hero.arms![0];
  assert.equal(blade.uses, 39);
  strikes(row, 38);
  assert.deepEqual([armLeft(row.hero, blade), row.hero.profile.thirst, row.hero.profile.forge![0]], [2, true, 4]);
  strikes(row, 1);
  assert.deepEqual([armLeft(row.hero, blade), row.hero.profile.thirst, row.hero.profile.forge![0]], [0, undefined, 3]);
  row.battle.outcome = 'fled';
  applyRow(row);
  assert.equal(relicDur(P, SCYTHE), 0);
}

// 7. 저장하고 불러와도 그대로다. 옛 저장에는 없어도 가득이다
P.relicArms = [{ key: 'arm:x', of: 'longsword', grade: '희귀', rank: 3, dur: 35 } satisfies RelicArm];
P.gearDur = { longsword: 40 };
P.relicDur = { [SCYTHE]: 41 };
G.mins = 40 * 1440 + 600;
G.paused = false; saveGame();
P.relicArms = undefined; P.gearDur = undefined; P.relicDur = undefined;
assert.equal(gearDur(P, 'longsword'), 100);
loadGame();
assert.deepEqual([P.relicArms?.[0].dur, gearDur(P, 'longsword'), relicDur(P, SCYTHE)], [35, 40, 41]);

// 8. 갑옷은 팔지 않고, 대장간에서 구리 흉갑(2등급)부터 만들어 무기처럼 단계를 올리고, 방패와 양손 무기를 따지지 않는다
P.gear = {}; P.weaponTier = undefined; P.gearDur = undefined; G.money = 5000;
P.inv = P.inv.map((it) => (it.id === 'plateArmor' || it.id === 'longsword' ? { id: '', n: 0 } : it));
P.gearDur = { [ARMOR]: 5 };
{
  const smithy = G.npcs.find((n) => n.job === '대장장이')!;
  assert.ok(!buyGear(P, smithy, 'plateArmor').ok);
  addItem(P.inv, 'ingotCopper', 5); addItem(P.inv, 'ingotBronze', 5); addItem(P.inv, 'ingotIron', 10);
  for (const [rank, fee] of [[1, 100], [2, 200], [3, 400], [4, 700]]) {
    const money = G.money, till = smithy.home.money;
    assert.ok(gearEntries(smithy, PLATE).find((e) => e.key === 'temper:plateArmor')!.onTrade(1).ok);
    if (rank === 1) assert.ok(equipGear(P, 'plateArmor').ok && gearDur(P, ARMOR) === 100, '새로 만든 갑옷은 닳지 않았다');
    assert.deepEqual([armorRankNow(P), money - G.money, smithy.home.money - till], [rank, fee, fee]);
  }
  assert.ok(!temperWeapon(P, smithy, 'plateArmor').ok && countItem(P.inv, 'ingotIron') === 0);
}

// 9. 옛 저장: 투구·장화·방패는 어디에 있든 산 값을 돌려주고, 갑옷이 등급을 이어받고, 장신구는 낀 그대로다. 다시 불러와도 한 번뿐이다
{
  const [a, b] = GAME_RELICS.filter((r) => r.gear).map((r) => r.id), n = G.npcs[0];
  const old = P as unknown as { gear: Record<string, string> };
  P.weaponTier = undefined; P.relicBag = [a, b]; P.wornRelics = ['', b];
  n.relicBag = [a, b]; n.wornRelics = [a, b];
  old.gear = { body: 'plateArmor', head: 'plateHelm', shield: 'plateShield' };
  addItem(P.inv, 'plateBoots', 1);
  (P.home.chest ??= { money: 0, items: {} } as NonNullable<typeof P.home.chest>).items.plateHelm = 1;
  G.placedChests = [{ i: 1, money: 0, items: { plateShield: 1 } }];
  const money = G.money, mate = n.id;
  for (let i = 0; i < 2; i++) {
    saveGame(); loadGame();
    assert.equal(G.money - money, 80 * 2 + 60 + 70 * 2);
    assert.deepEqual([P.gear, armorRankNow(P)], [{ body: 'plateArmor' }, 4]);
    assert.ok(!countItem(P.inv, 'plateBoots') && !P.home.chest!.items.plateHelm && !G.placedChests[0].items.plateShield);
    const m = G.npcs.find((x) => x.id === mate)!;
    assert.deepEqual([P.wornRelics, P.relicBag, m.wornRelics, m.relicBag], [['', b], [a, b], [a, b], [a, b]]);
  }
  // 갑옷 없이 투구만 쓰던 판은 값만 돌려받는다
  P.gear = undefined; P.weaponTier = undefined; old.gear = { head: 'plateHelm' };
  const was = G.money;
  saveGame(); loadGame();
  assert.deepEqual([G.money - was, armorRankNow(P), P.weaponTier?.plateArmor], [80, 0, undefined]);
}
// 10. 화면: 대장간 버튼은 넷이고, 무기는 종류부터 고르고, 굳은 몸이 없어도 유물 줄이 보인다. 장신구는 두 칸에 끼운다
{
  const smithy = G.npcs.find((n) => n.job === '대장장이')!, [a, b] = GAME_RELICS.filter((r) => r.gear?.who === '').map((r) => r.id);
  P.relicArms = P.relicWorn = P.wornRelics = undefined; P.relicBag = [a, b]; P.gear = undefined; G.money = 100; G.storeRelics = [];
  const body = raw('twisted:ui', '희귀');
  P.carryBody = body;
  openArtisanStore(smithy);
  assert.deepEqual([storeSnapshot().tab, storeSnapshot().kinds], ['weapon', [...ARM_KINDS]]);
  assert.deepEqual(storeSnapshot().entries.map((e) => e.key), ['smith:dagger', 'temper:dagger', 'repair:dagger', `forge:dagger:${body}`], '지금 든 단검부터 보인다');
  openArtisanStore(smithy, 'armor');
  assert.ok(!storeSnapshot().entries.some((e) => e.key.startsWith('forge:')), '유물 갑옷은 만들지 않는다');
  closeStore();
  // 장신구 칸은 둘이다
  P.relicBag = [a, b];
  openWornSlot(0); dialogKey('2'); openWornSlot(1); dialogKey('2');
  assert.deepEqual([...P.wornRelics!].sort(), [a, b].sort());
  saveGame(); loadGame();
  assert.deepEqual([...P.wornRelics!].sort(), [a, b].sort());
  openWornSlot(0); dialogKey('1'); // 벗기
  assert.equal(P.wornRelics!.filter(Boolean).length, 1);
  openArtisanStore(smithy);
  G.storeRelics = []; P.carryBody = undefined;
  const none = storeSnapshot().entries.find((e) => e.key === 'forge:dagger')!;
  assert.ok(none.maxQty === 0 && none.disabledReason?.includes('굳은 몸'), '몸이 없어도 줄은 보인다');
  closeStore();
}
// 11. 단검과 활: 단검은 대장간에서, 활은 대장간과 사냥꾼에게서 산다. 든 무기가 싸움 직업을 정하고, 산 단검만 벼리고 닳는다
{
  const smithy = G.npcs.find((n) => n.job === '대장장이')!, archer = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
  P.relicArms = P.relicWorn = P.gear = P.weaponTier = P.gearDur = undefined; G.money = 500;
  const job = () => { const p = makeRowDuel(dog(), [], [], null).hero; return [p.profile.key, p.arms?.length ?? 0]; };
  assert.deepEqual(job(), ['scout', 0]);
  assert.ok(buyGear(P, smithy, 'dagger').ok && equipGear(P, 'dagger').ok);
  assert.deepEqual(job(), ['scout', 1]);
  P.weaponTier = { bow: 3 };
  openHunterStore(archer);
  const till = archer.home.money;
  assert.ok(storeSnapshot().entries.find((e) => e.key === 'hunter:bow')!.onTrade(1).ok);
  assert.equal(storeSnapshot().entries.find((e) => e.key === 'hunter:bow')!.maxQty, 0);
  closeStore();
  assert.deepEqual([G.money, archer.home.money - till, weaponRank(P, 'bow')], [440, 30, 0], '새로 산 활은 1등급이다');
  assert.ok(equipGear(P, 'bow').ok);
  assert.deepEqual(job(), ['archer', 1]);
  assert.ok(buyGear(P, smithy, 'staff').ok && equipGear(P, 'staff').ok);
  assert.deepEqual(job(), ['physician', 1]);
}
// 12. 옛 저장의 전투 도끼는 어디에 있든 산 값과 벼린 수수료를 돌려받는다. 경험이 없던 판은 도끼의 세기로 경험을 받는다
{
  const old = P as unknown as { gear: Record<string, string> };
  old.gear = { weapon: 'battleAxe' }; P.weaponTier = { battleAxe: 2 }; P.gearDur = { battleAxe: 5 };
  const money = G.money;
  for (let i = 0; i < 2; i++) {
    saveGame(); loadGame();
    assert.deepEqual([G.money - money, P.gear?.weapon, P.weaponTier?.battleAxe, P.gearDur?.battleAxe], [210 + 300, undefined, undefined, undefined]);
  }
  old.gear = { weapon: 'battleAxe' }; P.weaponTier = P.jobGrowth = undefined;
  saveGame(); loadGame();
  assert.deepEqual([expLevel(P), P.weaponTier], [3, {}]);
}
// 13. 갑옷은 성 안에서만 바꾸고, 밖에서는 수리 도구로 고친다 (2026-12-31 사용자 결정)
{
  const smithy = G.npcs.find((n) => n.job === '대장장이')!, mid = (r: { x: number; y: number; w: number; h: number }) => [r.x + (r.w >> 1), r.y + (r.h >> 1)] as const;
  const viking = CABINS.find((c) => c !== LIBRARY)!;
  assert.ok([lordH.door, innH.upper!, BARN_ROOM!, LIBRARY, MANOR_DUNGEON!].every((r) => inTown(...(Array.isArray(r) ? r as [number, number] : 'floors' in r ? r.floors[0] as [number, number] : mid(r)))), '성 안 실내는 성 안이다');
  assert.ok(![gateT[0], viking.floors[0], mid(CAVE_RECTS[0])].some(([x, y]) => inTown(x, y)), '굴과 바이킹 집은 성 밖이다');
  const go = (at: readonly [number, number]) => { [P.x, P.y] = at; };
  const home = [P.x, P.y] as const, out = gateT[0], [a] = GAME_RELICS.filter((r) => r.gear?.who === '').map((r) => r.id);
  P.relicArms = P.relicWorn = P.wornRelics = P.weaponTier = P.gearDur = undefined; P.gear = {}; P.relicBag = [a]; G.money = 1000;
  P.inv = P.inv.map(() => ({ id: '', n: 0 }));
  addItem(P.inv, 'plateArmor', 1);
  assert.ok(inTown(...home) && buyGear(P, smithy, 'longsword').ok);
  go(out);
  assert.ok(!equipGear(P, 'plateArmor').ok && equipGear(P, 'longsword').ok && unequipGear(P, 'weapon').ok, '무기는 밖에서도 바꾼다');
  go(home); assert.ok(equipGear(P, 'plateArmor').ok);
  go(out); assert.ok(!unequipGear(P, 'body').ok && P.gear?.body === 'plateArmor');

  // 도구는 35닢에 사거나 작업대 곁에서 구리 주괴 하나로 만든다. 배우지 않아도 안다
  assert.ok(kitBlock(P)?.includes('없다'));
  openArtisanStore(smithy, 'armor');
  const till = smithy.home.money, money = G.money;
  assert.ok(storeSnapshot().entries.find((e) => e.key === 'smith:armorKit')!.onTrade(2).ok);
  closeStore();
  assert.deepEqual([money - G.money, smithy.home.money - till, countItem(P.inv, 'armorKit')], [70, 70, 2]);
  addItem(P.inv, 'ingotCopper', 1);
  assert.ok(!craft(P, 'armorKit').ok, '작업대가 있어야 한다');
  G.placedMachines.push({ i: P.y * W + P.x + 1, kind: 'workbench' } as (typeof G.placedMachines)[number]);
  assert.ok(craft(P, 'armorKit').ok);
  G.placedMachines.pop();
  assert.deepEqual([countItem(P.inv, 'armorKit'), countItem(P.inv, 'ingotCopper')], [3, 0]);

  // 밖에서 고친다. 싸움 중이거나 멀쩡하면 도구가 줄지 않는다
  assert.ok(!mendWithKit(P).ok);
  P.gearDur = { [ARMOR]: 20 };
  assert.ok(!mendWithKit(P, true).ok && countItem(P.inv, 'armorKit') === 3);
  assert.ok(mendWithKit(P).ok);
  assert.deepEqual([gearDur(P, ARMOR), countItem(P.inv, 'armorKit')], [70, 2]);
  go(home);
}
// 14. 유물 갑옷이 있던 저장: 같은 등급의 장신구가 되고, 갑옷에 끼웠던 것은 빈 칸으로 옮긴다. 다시 불러와도 한 번뿐이다 (2027-01-01 사용자 결정)
{
  const [a, b, c] = GAME_RELICS.filter((r) => r.grade === '일반' && r.gear?.who === '').map((r) => r.id), n = G.npcs.find((m) => m.job === '대장장이')!;
  const plate = (key: string, grade: BodyGrade, more: Partial<RelicArm> = {}): RelicArm => ({ key, of: PLATE, grade, rank: 2, dur: 0, ...more });
  const why = { name: '누구', job: '농부', house: '집', day: 1, hunger: 0 } as RelicWhy;
  P.relicBag = [a, b]; P.wornRelics = [a]; P.gear = { body: 'plateArmor' };
  P.relicArms = [plate('mine', '희귀', { trinket: b, why })];
  P.relicWorn = { body: 'mine' } as typeof P.relicWorn;
  n.relicBag = [c]; n.wornRelics = undefined; n.relicArms = [plate('gift', '영웅', { trinket: c })]; n.giftRelics = ['gift'];
  const body = { origin: { id: -77, name: '누구', day: 1 }, homeId: n.home.id, grade: '전설', habit: 'loyal', grudges: [], grievance: 'blocked' } as const;
  G.familyRelics = [
    { ...body, grudges: [], gear: plate('held', '전설'), state: { kind: 'held', makerId: 1, holderId: -1 } },
    { ...body, origin: { ...body.origin, id: -78 }, grudges: [], order: PLATE, paid: true, payer: -1, state: { kind: 'body', x: P.x, y: P.y, look: { id: 1, age: 20, job: '농부' } as never } },
  ];
  G.storeRelics = [{ key: 'shop', seed: 1, gear: plate('shop', '일반', { why }), state: { kind: 'shelf', at: G.mins } }];
  for (let i = 0; i < 2; i++) {
    saveGame(); loadGame();
    const m = G.npcs.find((x) => x.job === '대장장이')!, grade = (id?: string) => gameRelic(id ?? '')?.grade;
    const [held, made] = P.relicBag!.slice(2), got = m.relicBag![1], shop = G.storeRelics![0];
    assert.deepEqual([P.relicBag!.length, grade(held), grade(made), G.familyRelics[0].relicId], [4, '전설', '희귀', held]);
    assert.deepEqual([P.wornRelics, P.relicArms, P.relicWorn, P.gear?.body], [[a, b], [], {}, 'plateArmor'], '끼웠던 장신구가 빈 칸으로 가고 보통 갑옷이 남는다');
    assert.deepEqual([m.wornRelics, m.relicArms, grade(got), m.giftRelics], [[c, got], [], '영웅', [got]]);
    assert.deepEqual([shop.gear, grade(shop.relicId)], [undefined, '일반']);
    assert.deepEqual([G.relicOrigins[made].name, G.relicOrigins[shop.relicId!].name], ['누구', '누구'], '누구였는지 남는다');
    assert.deepEqual([G.familyRelics[0].gear, G.familyRelics[1].order], [undefined, 'trinket']);
  }
}
console.log('gear wear ok');
process.exit(0);
