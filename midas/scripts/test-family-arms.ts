// 유물 무기의 버릇, 유물 갑옷, 주민과 주인공이 들고 나가는 법, 옛 저장 (docs/gear-village-plan.md 5단계)
import { setGrowth } from './growth-kit';
import assert from 'node:assert/strict';
import { act, actor, armLeft, damageRange, mkUnit, newBattle, whyNot, type Battle, type Unit } from '../src/game/battle-dd/engine';
import { QUIRK_SAY, type Heirloom } from '../src/game/battle-dd/heirloom';
import { FOES } from '../src/game/battle-dd/monsters';
import { HEROES, type Profile } from '../src/game/battle-dd/roster';
import { grown } from '../src/game/battle-dd/growth';
import { heldForge, recruitSheet } from '../src/game/combat/recruitSheet';
import { armUses, wearHeld } from '../src/game/combat/familyArms';
import { applyRow, foeOf, makeRowDuel, fightKey, levelOf, mateProfile, playerJobs } from '../src/game/combat/rowDuel';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { RELIC_ARM_WEAR, RELIC_MAX, RELIC_WEAR } from '../src/game/rules/relicWear';
import { G } from '../src/game/core/state';
import type { FamilyRelic, Npc, RelicArm } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { lordH, houses, smithyH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { addItem } from '../src/game/player/inventory';
import { armDur, armsOf, COLD, holdRelic, npcArm, PLATE, relicWorn } from '../src/game/rules/relicArms';
import { stageName } from '../src/game/rules/gearStages';
import { armorStats, weaponStats } from '../src/game/rules/gearStats';
import { armorBonus, equipGear } from '../src/game/rules/weapons';
import { armorPower, heldPower } from '../src/game/rules/experience';
import { GAME_RELICS, gameRelic, receiveGameRelic, wearGameRelic } from '../src/game/rules/gameRelics';
import { relicsOf } from '../src/game/rules/relicLore';
import { loadGame, saveGame } from '../src/game/save';
import { isCrafted } from '../src/game/units/crafted';
import { family } from '../src/game/units/people';
import { NO_TARGET, PLAYER_ID } from '../src/game/units/thoughts';
import { simulateCrew } from '../src/game/village/crewTrip';
import { desperate, finishTransform } from '../src/game/village/economy';
import { stepFamilyDevotion } from '../src/game/village/familyDevotion';
import { craftRelics, relicsFor, settleRelics } from '../src/game/village/relicTrade';
import { hasSchoolRoute } from '../src/game/village/knightSchool';
import { buildQuestFoes } from '../src/game/village/questBattle';

const memory = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k),
} });
seedEvents(412);
initVillage();
P.story = 'free';
G.paused = false;
G.foes = [];

const swordOf = (n: Npc) => armsOf(n).find((x) => x.of === 'longsword')!;
// 새 판의 사무엘은 어머니였던 검을 쥐고 있다. 제 보통 검과 둘을 들고 나가 골라 쥔다
const samuel = G.npcs.find((n) => n.name === '사무엘')!;
const relicSword = G.familyRelics[0], sword = swordOf(samuel);
assert.deepEqual([fightKey(samuel), sword.soul!.habit, sword.grade, relicSword.origin.name, relicSword.gear === sword], ['knight', 'loyal', '영웅', '사무엘의 어머니', true]);
assert.ok(sword.rank >= 2, '영웅 몸은 3등급부터');
assert.ok(relicsOf(samuel).some((r) => r.grade === '영웅' && r.origin.includes('어머니')));
{
  const [own, relic] = mateProfile(samuel).arms!;
  assert.deepEqual([own.fresh.heirloom, own.wear], [undefined, 0], '주민의 보통 무기는 닳지 않는다');
  assert.deepEqual([relic.fresh.heirloom!.habit, relic.uses], ['loyal', RELIC_MAX / RELIC_ARM_WEAR]);
}

// ── 버릇 ──
const lent = mateProfile(samuel).arms![1].fresh.heirloom!;
assert.ok(lent.brace.buff!.prot! > 0 && lent.wound.n! > 0);
const base: Profile = { ...mateProfile(samuel).arms![1].fresh, arms: undefined };
const plain = HEROES.find((h) => h.key === 'guard')!;
const cutthroat = FOES.brigand_cutthroat_A;
const still: Profile = { ...cutthroat, prot: 0, dodge: 0, spd: -50, skills: cutthroat.skills.map((s) => ({ ...s, ranks: [1, 2, 3, 4], acc: 999, sure: true, range: [0, 0] as [number, number], fx: [] })) };
const holder = (habit: Heirloom['habit'], hates?: number[], i = 0) => mkUnit({ ...base, heirloom: { ...lent, habit, hates } }, 'hero', i);
const mate = (i: number) => mkUnit({ ...plain, spd: 0 }, 'hero', i, plain.skills.slice(0, 4));
const blow = (b: Battle, u: Unit) => u.skills.find((s) => s.side === 'enemy' && s.dmg > -100 && !whyNot(b, u, s))!;
const blows = (b: Battle, u: Unit) => b.events.filter((e) => e.t === 'strike' && e.actor === u.id).length;
const says = (b: Battle, text: string) => b.events.filter((e) => e.t === 'say' && e.text === text).length;
const pass = (b: Battle, n: number) => { for (let i = 0; i < n && !b.outcome && actor(b); i++) act(b, { kind: 'pass' }); };
const QUIET = { surprise: false };

{ // 겁쟁이: 더 큰 적이 겨누면 다음 차례를 써서 한 칸 물러나 막는다. 한 싸움에 한 번
  const u = holder('cautious');
  const b = newBattle(1, [u, mate(1)], [{ ...still, hp: 900, size: 1 }], QUIET);
  // 앞사람만 치게 해서 유물을 쥔 사람을 겨눈다
  b.foes[0].skills = b.foes[0].skills.map((s) => ({ ...s, ranks: [1] }));
  pass(b, 8);
  assert.equal(says(b, QUIRK_SAY.cautious), 1);
  assert.equal(u.quirk, 'done');
  assert.equal(b.heroes.indexOf(u), 1, '한 칸 물러났다');
  const flinch = b.events.find((e) => e.t === 'say' && e.text === QUIRK_SAY.cautious)!;
  assert.ok(b.events[b.events.indexOf(flinch) - 1].t === 'turn', '제 차례에 일어난다');
  const small = holder('cautious');
  const c = newBattle(1, [small, mate(1)], [{ ...still, hp: 5 }], QUIET);
  c.foes[0].skills = c.foes[0].skills.map((s) => ({ ...s, ranks: [1] }));
  pass(c, 8);
  assert.ok(!small.quirk, '작은 적이 겨누는 것은 무섭지 않다');
  const other = holder('ambitious');
  const d = newBattle(1, [other, mate(1)], [{ ...still, hp: 900 }], QUIET);
  pass(d, 8);
  assert.ok(!other.quirk);
}
{ // 자리를 찍히면 작은 적이라도 물러난다. 막는 힘은 이때 걸린다
  const u = holder('cautious');
  const p: Profile = { ...still, hp: 5, skills: still.skills.map((s) => ({ ...s, ranks: [1], fx: [{ to: 'it' as const, do: 'aim' as const, always: true }] })) };
  const b = newBattle(1, [u, mate(1)], [p], QUIET);
  for (let i = 0; i < 8 && u.quirk !== 'done' && actor(b); i++) act(b, { kind: 'pass' });
  assert.equal(u.quirk, 'done');
  assert.ok(u.buffs.some((x) => x.buff.prot === lent.brace.buff!.prot));
}
{ // 욕심쟁이: 체력이 4분의 1 밑인 적을 제 차례 앞에 한 번 친다. 차례는 남는다
  const u = holder('ambitious');
  const b = newBattle(3, [u], [{ ...still, hp: 1000 }, { ...still, hp: 1000 }], { ...QUIET, foeHp: [1, 0.2] });
  assert.equal(blows(b, u), 1, '유물 무기로 친다');
  assert.equal(actor(b), u, '차례를 쓰지 않는다');
  assert.equal(b.foes[0].hp, 1000, '성한 적은 건드리지 않는다');
  pass(b, 6);
  assert.equal(blows(b, u), 1, '한 싸움에 한 번');
  assert.equal(says(b, QUIRK_SAY.ambitious), 1);
  const calm = holder('ambitious');
  newBattle(3, [calm], [{ ...still, hp: 1000 }], { ...QUIET, foeHp: [0.25] });
  assert.ok(!calm.quirk, '딱 4분의 1이면 뛰쳐나가지 않는다');
}
{ // 원한: 원한 상대를 유물로 칠 때만 피를 낸다
  const bled = (person: number, habit: Heirloom['habit'] = 'grudge') => Array.from({ length: 30 }, (_, seed) => {
    const u = holder(habit, [77]);
    const b = newBattle(seed + 1, [u], [{ ...still, hp: 5000, person, res: { ...still.res, bleed: 0 } }], QUIET);
    act(b, { kind: 'skill', skill: blow(b, u).id, target: b.foes[0].id });
    return b.foes[0].dots.some((d) => d.kind === 'bleed' && d.n === lent.wound.n);
  }).filter(Boolean).length;
  assert.ok(bled(77) > 10);
  assert.equal(bled(78), 0);
  assert.equal(bled(77, 'loyal'), 0);
}
{ // 헌신: 동료가 쓰러질 한 방을 한 번 대신 맞고, 무기가 조금 더 닳는다 (2027-01-02 사용자 결정)
  const killer: Profile = { ...still, prot: 80, foe: { ...still.foe!, shell: true }, hp: 5000, skills: still.skills.map((s) => ({ ...s, ranks: [2], range: [30, 30] as [number, number], crit: -999 })) };
  const u = holder('loyal'), weak = mate(1);
  weak.hp = 5;
  const spare = { ...u.profile, heirloom: undefined, power: undefined };
  const arm = { id: 'relic', item: 'longsword', name: '유물', dur: RELIC_MAX, wear: RELIC_ARM_WEAR, uses: 40, fresh: { profile: u.profile, skills: u.skills } };
  u.arms = [{ ...arm, id: 'own', wear: 0, uses: 9999, fresh: { profile: spare, skills: u.skills } }, arm];
  u.arm = 1;
  const b = newBattle(1, [u, weak], [killer], QUIET);
  const full = u.hp, s = blow(b, u), before = damageRange(u, b.foes[0], s)[1];
  for (let i = 0; i < 6 && !u.quirk && actor(b); i++) act(b, { kind: 'pass' });
  assert.equal(u.quirk, 'done');
  assert.deepEqual([weak.hp, weak.door], [5, false], '동료는 다치지 않는다');
  assert.ok(u.hp < full, '쥔 사람이 맞는다');
  assert.equal(says(b, QUIRK_SAY.loyal), 1);
  assert.equal(damageRange(u, b.foes[0], s)[1], before, '그 싸움 동안에도 재질 갑옷을 계속 뚫는다');
  assert.equal(armLeft(u, arm), RELIC_MAX - RELIC_WEAR, '대신 맞은 만큼 닳는다');
  pass(b, 6);
  assert.ok(weak.door || !b.heroes.includes(weak), '두 번은 막지 않는다');
  const hale = holder('loyal'), strong = mate(1);
  const c = newBattle(1, [hale, strong], [{ ...killer, skills: killer.skills.map((s) => ({ ...s, range: [1, 1] as [number, number] })) }], QUIET);
  pass(c, 6);
  assert.ok(!hale.quirk && strong.hp < strong.max, '쓰러지지 않을 상처에는 나서지 않는다');
}

// ── 주인공 ── 든 유물은 보통 장비보다 앞서고, 벗으면 보통 장비가 다시 나온다
{
  const rocks = buildQuestFoes('rocks')!.foes[0].ref;
  const mine = (): Unit => makeRowDuel(rocks, [], [], null).hero;
  setGrowth(6, 4);
  const made = (of: string, more: Partial<RelicArm> = {}): RelicArm => ({ key: `arm:${of}`, of, grade: '영웅', rank: 3, ...more });
  const spear = made('spear', { soul: { habit: 'ambitious', refuses: [PLAYER_ID] } }), bow = made('bow');
  P.relicArms = [spear, bow];
  assert.equal(holdRelic(P, spear), COLD, '원한이 남은 무기는 쥐지 못한다');
  spear.soul!.refuses = [];
  assert.equal(holdRelic(P, spear), null);
  assert.deepEqual([playerJobs()[0], mine().profile.heirloom!.habit], ['guard', 'ambitious']);
  addItem(P.inv, 'staff', 1);
  assert.ok(equipGear(P, 'staff').ok && !relicWorn(P, 'weapon'), '보통 무기를 들면 유물은 내려놓는다');
  assert.equal(mine().profile.heirloom, undefined);
  const arm = P.body.왼팔.hp;
  P.body.왼팔.hp = 0;
  assert.ok(holdRelic(P, bow), '한 팔로는 활을 쓰지 못한다');
  P.body.왼팔.hp = arm;

  // 장신구는 둘까지 함께 힘을 낸다 (2027-01-01 사용자 결정)
  const [a, b, c] = GAME_RELICS.filter((r) => r.grade === '일반' && r.gear?.who === '').map((r) => r.id);
  for (const id of [a, b, c]) receiveGameRelic(P, id);
  assert.ok(wearGameRelic(P, a, 0) && !wearGameRelic(P, a, 1), '같은 것을 두 번 끼우지 못한다');
  assert.ok(wearGameRelic(P, b, 1) && !wearGameRelic(P, c, 2), '세 번째 칸은 없다');
  assert.deepEqual(mine().gear.map((g) => g.id).filter((id) => [a, b, c].includes(id)).sort(), [a, b].sort());
  P.relicArms = P.relicWorn = P.wornRelics = P.relicBag = undefined;
}

// ── 경험 한도 ── 유물은 쥔 사람의 경험과 상관없이 제 등급의 힘을 내고, 보통 장비는 전처럼 한도에 걸린다 (2027-01-01 사용자 결정)
{
  const rocks = buildQuestFoes('rocks')!.foes[0].ref;
  const knight = (weapon: number, armor: number) => grown(HEROES.find((h) => h.key === 'knight')!, { level: 6, weapon, armor, skill: 0 });
  const sword5: RelicArm = { key: 'arm:five', of: 'longsword', grade: '영웅', rank: 4 };
  const power = (p: Profile) => [p.dmg, p.crit, p.hp, p.forge];
  const want = (weapon: number, armor: number) => { const k = knight(weapon, armor); return [k.dmg, k.crit, k.hp, [weapon + 1, armor + 1]]; };
  const mine = () => makeRowDuel(rocks, [], [], null).hero;
  const keep = { gear: P.gear, weaponTier: P.weaponTier, armorTier: P.armorTier };
  setGrowth(0);
  P.gear = { weapon: 'longsword' };
  P.armorTier = 4;
  P.weaponTier = { longsword: 4 };
  assert.deepEqual(power(mine().profile), want(0, 0), '보통 무기와 갑옷은 경험 한도에 걸린다');
  assert.equal(mine().arms![0].rank, 0);
  P.relicArms = [sword5];
  P.relicWorn = { weapon: sword5.key };
  assert.deepEqual(power(mine().profile), want(4, 0), '유물만 한도를 벗어난다');
  const skill = (p: Profile) => p.skills.find((s) => s.id === 'slash')!.acc;
  assert.equal(skill(mine().profile), skill(knight(0, 0)), '기술 등급은 그대로다');
  assert.deepEqual([heldPower(P), armorPower(P)], [weaponStats('knight', 4), `${armorStats('knight', 0)} (경험 5단계: ${armorStats('knight', 4)})`]);
  // 보통 무기로 바꿔 쥐면 그 무기는 다시 한도에 걸린다. 자동 전투가 견주는 등급도 실제로 내는 만큼이다
  const u = mine();
  assert.deepEqual(u.arms!.map((a) => [a.id, a.rank, a.fresh.profile.forge![0]]), [[sword5.key, 4, 5], ['longsword', 0, 1]]);
  sword5.dur = 0;
  assert.deepEqual([power(mine().profile), !!mine().profile.power, relicWorn(P)], [want(0, 0), false, undefined], '내구도가 다하면 쥐지 못하고 밑에 든 보통 무기로 싸운다');
  assert.ok(holdRelic(P, sword5)?.includes('잠잠하다'), '다시 들려고 하면 까닭을 말한다');
  assert.ok(!mine().arms!.some((a) => a.id === sword5.key));
  delete sword5.dur;
  P.relicArms = P.relicWorn = undefined;
  Object.assign(P, keep);

  // 주민도 같다
  const n = G.npcs.find((x) => x !== samuel && fightKey(x) === 'knight' && levelOf(x) === 0 && !x.relicArms)
    ?? Object.assign(G.npcs.find((x) => x.common && levelOf(x) === 0 && !armsOf(x).length)!, { fightJob: 'knight' });
  const held = () => mkUnit(mateProfile(n), 'hero', 0);
  assert.deepEqual(power(held().profile), want(0, 0));
  n.relicArms = [sword5];
  assert.deepEqual([held().arms![held().arm!].id, power(held().profile)], [sword5.key, want(4, 0)], '등급이 높은 유물을 쥐고 그 힘이 난다');
  assert.deepEqual(power(mkUnit(foeOf(n), 'foe', 0).profile), want(4, 0), '맞은편에 서도 같다');
  const sheet = recruitSheet(n);
  assert.deepEqual([sheet.worn.slice(0, 2).map((w) => w.name), sheet.stats.dmg, heldForge(n, mateProfile(n))], [['유물 롱소드', '가죽 갑옷'], knight(4, 0).dmg, [5, 1]]);
  sword5.dur = 0;
  assert.deepEqual([power(held().profile), npcArm(n, 'knight'), held().arms], [want(0, 0), undefined, undefined], '다한 유물 무기는 쥐지 못한다');
  const spare: RelicArm = { ...sword5, key: 'arm:spare', rank: 4, dur: undefined };
  n.relicArms.push(spare);
  assert.equal(npcArm(n, 'knight'), spare, '힘이 남은 유물을 고른다');
  n.relicArms = [{ ...sword5, rank: 0, dur: undefined }];
  assert.deepEqual([held().arms![held().arm!].id, recruitSheet(n).worn[0].name.includes('유물')], ['own', false], '등급이 같으면 제 무기를 쥐고, 모집 화면도 그렇게 적는다');
  n.relicArms = n.exp = undefined;
}

// ── 주민 ── 쥔 유물만 닳는다
{
  const n = samuel, trinket = GAME_RELICS.find((r) => r.grade === '일반' && r.gear?.who === '')!.id;
  (n.relicBag ??= []).push(trinket);
  assert.ok(wearGameRelic(n, trinket, 1));
  const fight = () => makeRowDuel(buildQuestFoes('rocks')!.foes[0].ref, [], [n], null), alone = fight().mates[0].unit;
  assert.deepEqual([alone.arms![alone.arm!].id, !!alone.profile.power], ['own', true], '고정 주민은 제 기본 유물 무기가 더 세면 그것을 쥔다');
  n.common = true;
  const poor = fight().mates[0].unit;
  assert.deepEqual([poor.arms![poor.arm!].id, !!poor.profile.power], [sword.key, true], '서민은 뒤틀린 자와 붙으면 유물부터 쥐고 나선다');
  delete n.common;
  n.giftRelics = [sword.key];
  const row = fight(), u = row.mates[0].unit;
  assert.ok(u.gear.some((g) => g.id === trinket));
  assert.deepEqual([u.arms![u.arm!].id, !!u.profile.power], [sword.key, true], '주인공이 준 것이면 그것부터 쥔다');
  u.used[`arm:${sword.key}`] = 2;
  u.used['arm:own'] = 5;
  assert.equal(armUses(u), 2);
  row.battle.outcome = 'win';
  applyRow(row);
  assert.equal(armDur(sword), RELIC_MAX - RELIC_WEAR);
  sword.dur = 0;
  assert.equal(mateProfile(n).arms, undefined, '다 닳으면 제 보통 무기만 들고 나선다');
  wearHeld(n, 'knight', 3);
  assert.equal(sword.dur, 0);
  assert.equal(relicsFor(n).some((r) => r.key === sword.key), false);
  delete sword.dur;
  assert.ok(foeOf(n).arms?.length === 2, '맞은편에 서도 같은 무기를 든다');
  n.relicArms = n.relicBag = n.wornRelics = n.giftRelics = undefined;
}
// 마을 파티의 판: 세계를 고치지 않고, 같은 시드면 같다
{
  const foes = buildQuestFoes('pitMiddle')!.foes; // 짐승뿐인 자리
  seedEvents(5);
  const next = eventRandom();
  seedEvents(5);
  const run = (seed: number) => simulateCrew(seed, [{ npc: samuel, from: 1 }], foes);
  const fights = Array.from({ length: 30 }, (_, s) => run(s + 1));
  assert.deepEqual(run(3), fights[2]);
  assert.equal(eventRandom(), next);
  assert.ok(fights.every((f) => !f.crew[0].relic), '등급이 같으면 닳지 않는 제 무기를 쥔다');
  samuel.common = true; // 기본 유물 무기가 없는 사람으로 본다
  const tw = { kind: 'tw', name: '뒤틀린 자', mat: '화강암', x: 1, y: 1, hp: 60, max: 60, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, desc: '', tr: {} } as unknown as (typeof foes)[0]['ref'];
  const twisted = [{ slot: 0, ref: tw, from: 1 }];
  assert.ok(Array.from({ length: 10 }, (_, k) => simulateCrew(k + 1, [{ npc: samuel, from: 1 }], twisted)).some((f) => f.crew[0].relic), '뒤틀린 자 앞에서는 등급이 같아도 재질 갑옷을 뚫는 유물을 쥔다');
  delete samuel.common;
  const rank = sword.rank;
  sword.rank = 4;
  assert.ok(Array.from({ length: 10 }, (_, k) => simulateCrew(k + 1, [{ npc: samuel, from: 1 }], buildQuestFoes('rocks')!.foes)).some((f) => f.crew[0].relic), '유물이 한 등급 높으면 쓴 횟수를 적어 둔다');
  sword.rank = rank;
  assert.equal(armDur(sword), RELIC_MAX, '판을 돌리는 것만으로는 닳지 않는다');
}

// ── 옛 저장 ── 모양이 무기가 되고(방패는 장신구),  함께 있던 장신구는 가방에 남는다. 다시 불러와도 한 번뿐이다
const FORMS = [['sword', 'longsword'], ['bow', 'bow'], ['scythe', 'spear'], ['shield', PLATE]] as const;
const HABITS = [['unloyal', undefined, 'loyal'], ['kind', 'gratitude', 'loyal'], ['sociable', 'grudge', 'grudge'], ['cautious', 'grudge', 'cautious']] as const;
{
  const id = GAME_RELICS.find((r) => r.grade === '영웅' && r.gear?.who === '')!.id, kept = structuredClone(relicSword);
  FORMS.forEach(([form, of], i) => {
    const [habit, relation, now] = HABITS[i];
    G.familyRelics = [{ ...structuredClone(kept), gear: undefined, form, dur: 35, habit, relationship: undefined, relation: relation && { kind: relation, targets: [7] }, relicId: id } as unknown as FamilyRelic];
    G.npcs.find((n) => n.id === samuel.id)!.relicBag = [id];
    for (let k = 0; k < 2; k++) {
      saveGame();
      loadGame();
      const [r] = G.familyRelics, hates = relation === 'grudge' ? [7] : undefined;
      if (of === PLATE) {
        const bag = G.npcs.find((n) => n.id === samuel.id)!.relicBag!;
        assert.deepEqual([r.form, r.gear, gameRelic(r.relicId!)?.grade, bag], [undefined, undefined, '영웅', [id, r.relicId]], '방패는 같은 등급의 장신구가 된다');
        continue;
      }
      assert.deepEqual([r.form, r.relicId, r.gear!.of, r.gear!.rank, r.gear!.dur], [undefined, undefined, of, 3, 35]);
      assert.deepEqual(r.gear!.soul, { habit: now, ...(hates && { hates }), refuses: r.grudges });
      assert.deepEqual(G.npcs.find((n) => n.id === samuel.id)!.relicBag, [id]);
    }
  });
  G.familyRelics = [kept];
  G.npcs.find((n) => n.id === samuel.id)!.relicBag = undefined;
}
const again = G.npcs.find((n) => n.name === '사무엘')!;
// 원한을 산 사람이 쥐려 들면 손만 다치고 쥐지 못한다. 한 번만 겪는다
{
  const r = G.familyRelics[0];
  G.npcs = G.npcs.filter((n) => n.home !== again.home || n === again); // 대신 쥘 식구가 없는 집
  Object.assign(r, { gear: { ...r.gear!, soul: { habit: 'loyal', refuses: [again.id] } }, state: { kind: 'home', makerId: 1 } });
  const hp = () => again.body.오른팔.hp + again.body.왼팔.hp;
  assert.equal(npcArm(again, 'knight'), undefined);
  const before = hp();
  lordH.money = 0; // 영주가 살 수 없으면 집에 남는다
  settleRelics();
  settleRelics();
  assert.equal(hp(), before - 1);
  assert.equal(again.todayLog!.filter((l) => l === COLD).length, 1);
  assert.equal(r.state.kind, 'home');
}

// ── 7-1 검토에서 고친 것 ──
G.familyRelics = [];
const h = houses.find((b) => b.name === '창고지기의 집')!;
const [a] = family(h).filter((n) => n !== G.culprit && n.job !== '학생' && !isCrafted(n));
G.npcs = G.npcs.filter((n) => n.home !== h || n === a);
a.mat = '이끼 낀 돌';
delete a.school;
[a.x, a.y] = h.floors[0];
a.thoughts = [{ kind: 'grief', targetId: NO_TARGET, day: 4, strength: -60, expires: 24 }];
h.money = 0;
h.hunger = 4;
G.mins = 4 * 1440 + 1380;
const lover = G.npcs.find((n) => n.home !== h && n.life)!;
lover.life!.romance = { ...lover.life!.romance, stage: '연인', partnerId: a.id, partnerName: a.name };
const trauma = lover.trauma ?? 0;
stepFamilyDevotion(4, true);
h.hunger = 6;
G.mins = 6 * 1440 + 1370;
G.gameSeed = 3;
stepFamilyDevotion(6, false);
const whole = a.transforming!;
assert.ok(whole.wholeBody);
for (let s = 0; s < 40; s++) { // 바꾸는 도중에 팔을 팔거나 훔치러 나서지 않는다
  seedEvents(s);
  desperate();
  assert.equal(a.transforming, whole);
  assert.ok(!a.theft);
}
whole.fail = false;
finishTransform(a);
assert.ok((lover.trauma ?? 0) > trauma && lover.thoughts!.some((t) => t.kind === 'grief'), '다른 집의 연인도 슬퍼한다');
G.familyRelics[0].paid = true;
if (G.familyRelics[0].state.kind === 'body') [G.familyRelics[0].state.x, G.familyRelics[0].state.y] = smithyH.floors[0];
craftRelics(G.npcs.find((n) => n.job === '대장장이')!);
settleRelics();
assert.equal(h.money, 0, '빈집에는 돈이 들어가지 않는다');
assert.equal(G.familyRelics[0].state.kind, 'home');
{ // 아직 못 판 유물이 있으면 다음 식구를 몰아붙이지 않는다
  const next = G.npcs.find((n) => n.home !== h && n.job === '흙꾼' && n !== G.culprit) ?? lover;
  next.home = h;
  next.name = '품일꾼'; // 직접 만든 주민은 유물이 되지 않는다
  next.mat = '이끼 낀 돌';
  next.thoughts = [{ kind: 'grief', targetId: NO_TARGET, day: 6, strength: -60, expires: 26 }];
  delete next.school;
  stepFamilyDevotion(6, true);
  assert.equal(G.wholePressure[h.id], undefined);
  G.familyRelics[0].state = { kind: 'sold', makerId: 1, brokerId: 1, day: 6 };
  stepFamilyDevotion(6, true);
  assert.ok(G.wholePressure[h.id]);
}
{ // 해가 바뀌면 무료로 배울 열아홉 살은 길이 있다
  const kid = G.students.find((n) => G.npcs.includes(n) && !n.plannedClassmate && !n.fugitive)!;
  kid.mat = '전기';
  kid.age = 19;
  assert.ok(hasSchoolRoute(kid));
}
console.log('유물 무기와 갑옷: 버릇 넷·주인공·주민·원한·옛 저장·자동 전투와 7-1 수정 확인');
