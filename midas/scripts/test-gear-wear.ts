// 유물 무기의 내구도와, 닳지 않는 보통 장비 (rules/relicWear.ts, rules/relicArms.ts, docs/combat.md 19장)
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
import { armorRank, expLevel, weaponRank } from '../src/game/rules/experience';
import { GAME_RELICS, SCYTHE, gameRelic, receiveGameRelic } from '../src/game/rules/gameRelics';
import { ARM_KINDS, armDur, PLATE, rollArmRank } from '../src/game/rules/relicArms';
import { relicDur } from '../src/game/rules/relicWear';
import { ENDLESS } from '../src/game/combat/familyArms';
import { buyGear, equipGear } from '../src/game/rules/weapons';
import { loadGame, saveGame } from '../src/game/save';
import { dialogKey } from '../src/game/ui/choice';
import { openWornSlot } from '../src/game/ui/gearPanel';
import { closeStore, storeSnapshot } from '../src/game/ui/storePanel';
import { forgeEntries, openArtisanStore, openHunterStore } from '../src/game/village/npcStores';
import { firstArmEntry } from '../src/game/prologue/firstArm';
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
// 첫 유물 무기 안내: 길잡이를 마치고 맡길 수 있는 몸을 지녔을 때만 나오고, 무기를 만들면 사라진다
P.tutorial = 'done';
assert.equal(firstArmEntry(), null, '무기로 만들 수 없는 몸이면 안내하지 않는다');
soul.refuses = [];
assert.ok(firstArmEntry()!.next.includes('가공비가 없다'));
P.x += 20;
assert.ok(firstArmEntry(), '몸을 내려놓고 멀리 가도 목표는 남는다');
P.x -= 20;
P.tutorial = 'on';
assert.equal(firstArmEntry(), null, '길잡이 동안은 의뢰 목표만 보인다');
P.tutorial = undefined;
assert.equal(firstArmEntry(), null, '길잡이가 없는 옛 저장은 전과 같다');
assert.ok(buyGear(P, smith, 'longsword').ok && equipGear(P, 'longsword').ok);
const till = smith.home.money, purse = G.money;
G.money = 0;
assert.deepEqual([forgeEntries(smith, 'longsword')[0].price, forgeEntries(smith, 'trinket')[0].price, forgeEntries(smith, 'trinket')[0].maxQty], [0, 30, 0], '첫 무기만 가공비가 없고 장신구는 받는다');
assert.ok(forgeForPlayer(smith, key, 'longsword').ok);
const arm = P.relicArms![0];
assert.deepEqual([P.relicArms!.length, arm.of, arm.grade, armDur(arm), smith.home.money - till, G.money], [1, 'longsword', '영웅', 100, 0, 0], '빈손이어도 첫 무기는 만든다');
G.money = purse;
assert.deepEqual(arm.soul, soul);
delete arm.soul; // 아래는 버릇 없이 피해와 내구도만 본다
P.tutorial = 'done';
raw('twisted:next', '영웅');
assert.deepEqual([P.forgedArm, firstArmEntry()], [true, null], '한 번 만들면 다시 안내하지 않는다');
assert.equal(forgeEntries(smith, 'longsword')[0].price, 30, '두 번째 무기부터는 받는다');
G.storeRelics = G.storeRelics!.filter((r) => r.key !== 'twisted:next');
P.tutorial = undefined;
assert.ok(!G.storeRelics!.some((r) => r.key === key), '몸은 재료로 쓰여 없어진다');

// 3. 싸움 중에 차례를 쓰지 않고 바꿔 쥐고, 유물 무기만 재질 갑옷을 뚫는다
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
  assert.ok(relic[1] >= plain[1] * 3, `같은 등급이면 갑옷을 뚫는 만큼만 다르다: ${plain} → ${relic}`);
  assert.ok(!act(b, { kind: 'arm', arm: 2 }));
  assert.ok(act(b, { kind: 'skill', skill: s.id, target: foe.id }));
  assert.deepEqual(hero.arms!.map((a) => armLeft(hero, a)), [100, 97], '쥔 무기만 닳는다');
  b.outcome = 'fled';
  applyRow(row);
  assert.equal(armDur(arm), 97);
}

// 4. 39번까지 쥐고 싸우고, 40번째 공격으로 닳으면 그 자리에서 보통 무기로 바꿔 쥔다. 되살리기 전에는 쥐지 못한다 (2027-01-02 사용자 결정)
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
  assert.deepEqual([armLeft(hero, weapon), hero.arm, hero.profile.forge![0], hero.profile.power], [0, 0, 1, undefined], '보통 무기로 바뀌고 갑옷을 뚫지 못한다');
  assert.ok(mine(b, hero) && !act(b, { kind: 'arm', arm: 1 }), '다시 쥘 수 없다');
  b.outcome = 'fled';
  applyRow(row);
  assert.equal(armDur(arm), 0);
}
arm.rank = 0;
assert.deepEqual(makeRowDuel(tw(), [], [], null).hero.arms!.map((a) => a.id), ['longsword'], '다음 싸움에는 들고 나가지 못한다');
assert.deepEqual(wornOutRelics().map((r) => [r.id, r.icon, r.dur]), [[arm.key, 'longsword', 0]]);
assert.ok(mendForPlayer(smith, arm.key, raw('twisted:small', '일반')).ok);
assert.equal(armDur(arm), 50);
assert.equal(makeRowDuel(tw(), [], [], null).hero.arms!.length, 2, '되살리면 다시 쥔다');
// 유물만 든 사람은 힘이 다하면 늘 지닌 단검으로 싸운다
{
  const gear = P.gear, was = { ...arm };
  P.gear = {};
  P.relicWorn = { weapon: arm.key };
  arm.dur = 2;
  const row = makeRowDuel(tw(), [], [], null), { battle: b, hero } = row;
  assert.deepEqual(hero.arms!.map((a) => [a.id, a.backup]), [[arm.key, undefined], ['dagger', true]]);
  assert.ok(mine(b, hero) && !act(b, { kind: 'arm', arm: 1 }), '힘이 남은 동안에는 바꿔 쥘 무기가 아니다');
  const body = [hero.hp, hero.max, hero.profile.hp];
  strikes(row, 1);
  assert.deepEqual([hero.hp, hero.max, hero.profile.hp], body, '무기가 바뀌어도 체력은 그대로다');
  assert.deepEqual([hero.arms![hero.arm!].id, hero.profile.key, hero.profile.power], ['dagger', 'scout', undefined]);
  strikes(row, 1);
  b.outcome = 'fled';
  applyRow(row);
  assert.equal(armDur(arm), 0);
  Object.assign(arm, was);
  P.gear = gear;
  P.relicWorn = undefined;
}

// 5. 보통 무기와 갑옷은 닳지 않는다 (2027-01-01 사용자 결정)
P.relicArms = [];
P.weaponTier = { longsword: 2 };
P.armorTier = 2;
{
  const row = makeRowDuel(dog(), [], [], null), blade = row.hero.arms![0], kept = JSON.stringify(P);
  assert.deepEqual([blade.wear, blade.uses, blade.rank], [0, ENDLESS, 2]);
  strikes(row, 60);
  assert.deepEqual([row.hero.arm, row.hero.profile.forge], [0, [3, 3]], '많이 때려도 등급이 그대로다');
  row.battle.outcome = 'fled';
  const was = JSON.parse(kept);
  applyRow(row);
  assert.deepEqual([P.weaponTier, P.armorTier, P.gear], [was.weaponTier, was.armorTier, was.gear]);
}

// 6. 갈증의 낫도 40번 쓰고, 빗나가도 닳는다. 0이면 갈증이 멎고 단검으로 바뀐다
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
  assert.deepEqual([armLeft(row.hero, blade), row.hero.profile.thirst, row.hero.profile.key], [0, undefined, 'scout']);
  row.battle.outcome = 'fled';
  applyRow(row);
  assert.equal(relicDur(P, SCYTHE), 0);
  assert.ok(!equipGear(P, SCYTHE).ok, '되살리기 전에는 들 수 없다');
}

// 7. 저장하고 불러와도 그대로다. 옛 저장에는 없어도 가득이다
P.relicArms = [{ key: 'arm:x', of: 'longsword', grade: '희귀', rank: 3, dur: 35 } satisfies RelicArm];
P.relicDur = { [SCYTHE]: 41 };
G.mins = 40 * 1440 + 600;
G.paused = false; saveGame();
P.relicArms = undefined; P.relicDur = undefined;
loadGame();
assert.deepEqual([P.relicArms?.[0].dur, relicDur(P, SCYTHE)], [35, 41]);

// 9. 옛 저장: 투구·장화·방패는 어디에 있든 산 값을 돌려주고, 갑옷은 거두어 몸의 단계가 되고, 장신구는 낀 그대로다. 다시 불러와도 한 번뿐이다
{
  const [a, b] = GAME_RELICS.filter((r) => r.gear).map((r) => r.id), n = G.npcs[0];
  const old = P as unknown as { gear: Record<string, string> };
  P.gear = {}; P.weaponTier = P.armorTier = undefined; G.money = 5000; P.relicBag = [a, b]; P.wornRelics = ['', b];
  P.inv = P.inv.map((it) => (it.id === 'longsword' ? { id: '', n: 0 } : it));
  n.relicBag = [a, b]; n.wornRelics = [a, b];
  old.gear = { body: 'plateArmor', head: 'plateHelm', shield: 'plateShield' };
  addItem(P.inv, 'plateBoots', 1);
  (P.home.chest ??= { money: 0, items: {} } as NonNullable<typeof P.home.chest>).items.plateHelm = 1;
  G.placedChests = [{ i: 1, money: 0, items: { plateShield: 1 } }];
  const money = G.money, mate = n.id;
  for (let i = 0; i < 2; i++) {
    saveGame(); loadGame();
    assert.equal(G.money - money, 80 * 2 + 60 + 70 * 2);
    assert.deepEqual([P.gear, armorRank(P), P.weaponTier?.plateArmor], [{}, 4, undefined]);
    assert.ok(!countItem(P.inv, 'plateBoots') && !P.home.chest!.items.plateHelm && !G.placedChests[0].items.plateShield);
    const m = G.npcs.find((x) => x.id === mate)!;
    assert.deepEqual([P.wornRelics, P.relicBag, m.wornRelics, m.relicBag], [['', b], [a, b], [a, b], [a, b]]);
  }
  // 갑옷 없이 투구만 쓰던 판은 값만 돌려받는다
  P.weaponTier = P.armorTier = undefined; old.gear = { head: 'plateHelm' };
  const was = G.money;
  saveGame(); loadGame();
  assert.deepEqual([G.money - was, armorRank(P)], [80, 0]);
}
// 10. 화면: 대장간 버튼은 넷이고, 무기는 종류부터 고르고, 굳은 몸이 없어도 유물 줄이 보인다. 장신구는 두 칸에 끼운다
{
  const smithy = G.npcs.find((n) => n.job === '대장장이')!, [a, b] = GAME_RELICS.filter((r) => r.gear?.who === '').map((r) => r.id);
  P.relicArms = P.relicWorn = P.wornRelics = undefined; P.relicBag = [a, b]; P.gear = undefined; G.money = 100; G.storeRelics = [];
  const body = raw('twisted:ui', '희귀');
  P.carryBody = body;
  openArtisanStore(smithy);
  assert.deepEqual([storeSnapshot().tab, storeSnapshot().kinds], ['weapon', [...ARM_KINDS]]);
  assert.deepEqual(storeSnapshot().entries.map((e) => e.key), ['smith:dagger', 'temper:dagger', `forge:dagger:${body}`], '지금 든 단검부터 보인다');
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
// 11. 단검과 활: 단검은 대장간에서, 활은 대장간과 사냥꾼에게서 산다. 든 무기가 싸움 직업을 정하고, 산 단검만 벼린다
{
  const smithy = G.npcs.find((n) => n.job === '대장장이')!, archer = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
  P.relicArms = P.relicWorn = P.gear = P.weaponTier = undefined; G.money = 500;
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
  old.gear = { weapon: 'battleAxe' }; P.weaponTier = { battleAxe: 2 };
  const money = G.money;
  for (let i = 0; i < 2; i++) {
    saveGame(); loadGame();
    assert.deepEqual([G.money - money, P.gear?.weapon, P.weaponTier?.battleAxe], [210 + 300, undefined, undefined]);
  }
  old.gear = { weapon: 'battleAxe' }; P.weaponTier = P.jobGrowth = undefined;
  saveGame(); loadGame();
  assert.deepEqual([expLevel(P), P.weaponTier], [3, {}]);
}
// 13. 모든 장비가 닳던 저장: 내구도를 지운다. 낫만 남고, 수리 도구는 산 값을 돌려받는다. 다시 불러와도 한 번뿐이다
{
  const trinket = GAME_RELICS.find((r) => r.gear?.who === '')!.id, mate = G.npcs[0].id, money = G.money;
  Object.assign(P, { gearDur: { longsword: 0, armor: 5 }, relicDur: { wand: 0, [trinket]: 0, [SCYTHE]: 41 } });
  Object.assign(G.npcs[0], { relicDur: { [trinket]: 0 } });
  addItem(P.inv, 'armorKit', 2);
  for (let i = 0; i < 2; i++) {
    saveGame(); loadGame();
    assert.deepEqual([P.relicDur, 'gearDur' in P, 'relicDur' in G.npcs.find((n) => n.id === mate)!], [{ [SCYTHE]: 41 }, false, false]);
    assert.deepEqual([G.money - money, countItem(P.inv, 'armorKit')], [70, 0]);
  }
  P.relicDur = undefined;
}
// 14. 유물 갑옷이 있던 저장: 같은 등급의 장신구가 되고, 갑옷에 끼웠던 것은 빈 칸으로 옮긴다. 다시 불러와도 한 번뿐이다 (2027-01-01 사용자 결정)
{
  const [a, b, c] = GAME_RELICS.filter((r) => r.grade === '일반' && r.gear?.who === '').map((r) => r.id), n = G.npcs.find((m) => m.job === '대장장이')!;
  const plate = (key: string, grade: BodyGrade, more: Partial<RelicArm> = {}): RelicArm => ({ key, of: PLATE, grade, rank: 2, dur: 0, ...more });
  const why = { name: '누구', job: '농부', house: '집', day: 1, hunger: 0 } as RelicWhy;
  P.relicBag = [a, b]; P.wornRelics = [a]; P.armorTier = undefined; P.gear = { body: 'plateArmor' } as typeof P.gear; // 가려져 있던 보통 갑옷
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
    assert.deepEqual([P.wornRelics, P.relicArms, P.relicWorn, P.armorTier], [[a, b], [], {}, 2], '끼웠던 장신구가 빈 칸으로 가고 보통 갑옷은 몸의 단계가 된다');
    assert.deepEqual([m.wornRelics, m.relicArms, grade(got), m.giftRelics], [[c, got], [], '영웅', [got]]);
    assert.deepEqual([shop.gear, grade(shop.relicId)], [undefined, '일반']);
    assert.deepEqual([G.relicOrigins[made].name, G.relicOrigins[shop.relicId!].name], ['누구', '누구'], '누구였는지 남는다');
    assert.deepEqual([G.familyRelics[0].gear, G.familyRelics[1].order], [undefined, 'trinket']);
  }
}
console.log('gear wear ok');
process.exit(0);
