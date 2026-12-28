import assert from 'node:assert/strict';
import { act, actor, damageRange, mkUnit, newBattle, targetsOf, type Battle, type Unit } from '../src/game/battle-dd/engine';
import { HEIRLOOM, heirloomLeft, type Heirloom } from '../src/game/battle-dd/heirloom';
import { FOES } from '../src/game/battle-dd/monsters';
import { HEROES, type Profile } from '../src/game/battle-dd/roster';
import { heldFamilyRelic, relicCharges, relicSpent, spendFamilyRelic } from '../src/game/combat/familyArms';
import { applyRow, foeOf, makeRowDuel, mateProfile, pickSkills } from '../src/game/combat/rowDuel';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { FamilyRelic, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { houses } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { relicsOf } from '../src/game/rules/relicLore';
import { loadGame, saveGame } from '../src/game/save';
import { family } from '../src/game/units/people';
import { NO_TARGET } from '../src/game/units/thoughts';
import { WAND_CHARGES } from '../src/game/units/wand';
import { simulateCrew } from '../src/game/village/crewTrip';
import { desperate, finishTransform } from '../src/game/village/economy';
import { craftFamilyRelics, stepFamilyDevotion, tradeFamilyRelics } from '../src/game/village/familyDevotion';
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

// 새 판의 사무엘은 어머니였던 검을 쥐고 있다. 전투의 기술 하나로 나오고, 가장 센 무기 등급의 망치질을 빌린다
const samuel = G.npcs.find((n) => n.name === '사무엘')!;
const sword = heldFamilyRelic(samuel)!;
assert.deepEqual([sword.form, sword.habit, sword.grade, sword.origin.name], ['sword', 'loyal', '영웅', '사무엘의 어머니']);
assert.ok(relicsOf(samuel).some((r) => r.grade === '영웅'));
const skillOf = (n: Npc) => mateProfile(n).skills.find((s) => s.id === HEIRLOOM);
assert.deepEqual(skillOf(samuel)!.range, [12, 23]);
assert.equal(skillOf(samuel)!.limit, WAND_CHARGES);
for (const rank of [1, 2, 3, 4]) assert.ok(pickSkills(mateProfile(samuel), rank).some((s) => s.id === HEIRLOOM));

// ── 버릇 ──
const base: Profile = mateProfile(samuel);
const plain = HEROES.find((h) => h.key === 'guard')!;
const cutthroat = FOES.brigand_cutthroat_A;
const stand = (habit: Heirloom['habit'], foe: Profile, mates = 0, seed = 1, hates?: number[]): { b: Battle; u: Unit } => {
  const u = mkUnit({ ...base, heirloom: { habit, hates } }, 'hero', 0, pickSkills(base, 1));
  const b = newBattle(seed, [u, ...Array.from({ length: mates }, (_, i) => mkUnit(plain, 'hero', i + 1, plain.skills.slice(0, 4)))], [foe], { surprise: false });
  return { b, u };
};
const top = (x: { b: Battle; u: Unit }) => damageRange(x.u, x.b.foes[0], x.u.skills.find((s) => s.id === HEIRLOOM)!)[1];
const reach = (x: { b: Battle; u: Unit }) => targetsOf(x.b, x.u, x.u.skills.find((s) => s.id === HEIRLOOM)!).length;
const small: Profile = { ...cutthroat, hp: 5, prot: 0, kinds: ['beast'] };
const big: Profile = { ...small, hp: 200 };
const man: Profile = { ...small, kinds: ['man'] };
const usual = top(stand('unloyal', small));
const pct = (n: number) => Math.round((usual * (100 + n)) / 100);
assert.equal(top(stand('cautious', small)), pct(25), '겁 많은 유물은 약한 상대에게 세다');
assert.equal(reach(stand('cautious', big)), 0, '센 상대 앞에서는 잠잠하다');
assert.equal(reach(stand('unloyal', big)), 1);
assert.equal(reach(stand('sociable', small)), 0, '혼자 있으면 잠잠하다');
assert.ok(top(stand('sociable', small, 3)) > top(stand('sociable', small, 1)), '동료가 많을수록 세다');
assert.equal(top(stand('sociable', small, 3)), pct(25));
assert.equal(top(stand('kind', small, 1)), usual);
assert.equal(top(stand('kind', man, 1)), pct(-25), '사람 앞에서는 무뎌진다');
{
  const x = stand('kind', small, 1);
  x.u.at.near!.need = true;
  assert.equal(top(x), pct(25), '문턱에 선 동료가 있으면 세다');
}
assert.equal(top(stand('unloyal', { ...small, person: 77 }, 0, 1, [77])), pct(25), '원한을 산 사람에게 세다');
assert.equal(top(stand('unloyal', { ...small, person: 78 }, 0, 1, [77])), usual);
{ // 버릇은 유물에만 붙는다
  const x = stand('cautious', small), y = stand('unloyal', small), s = x.u.skills.find((k) => k.id !== HEIRLOOM && k.side === 'enemy')!;
  assert.deepEqual(damageRange(x.u, x.b.foes[0], s), damageRange(y.u, y.b.foes[0], s));
}

// 욕심 많은 유물은 시키지 않아도 차례마다 나가고, 힘을 다 쓰면 그친다. 다른 버릇은 저절로 나가지 않는다
for (const [habit, times] of [['ambitious', WAND_CHARGES], ['unloyal', 0]] as const) {
  const { b, u } = stand(habit, { ...big, hp: 5000, dmg: [0, 0] });
  for (let i = 0; i < 8 && !b.outcome && actor(b); i++) act(b, { kind: 'pass' });
  assert.equal(u.used[HEIRLOOM] ?? 0, times, habit);
}

// 의리 깊은 유물은 쥔 사람이 쓰러질 일격을 막고 힘을 하나 쓴다. 힘이 없으면 막지 못한다
const slayer: Profile = { ...big, dmg: [500, 500], spd: 100, skills: cutthroat.skills.map((s) => ({ ...s, acc: 999, sure: true, range: [500, 500] as [number, number] })) };
for (let seed = 1; seed <= 20; seed++) {
  const { b, u } = stand('loyal', slayer, 0, seed);
  if (!b.outcome && u.used[HEIRLOOM]) {
    assert.ok(!u.door && u.hp === u.max);
    for (let i = 0; i < 5 && actor(b); i++) act(b, { kind: 'pass' });
    assert.equal(heirloomLeft(u), 0);
    assert.ok(u.door || !b.heroes.includes(u), '힘이 떨어지면 쓰러진다');
  } else assert.ok(!u.door, `${seed}: 막지 않고 쓰러졌다`);
}
assert.ok(stand('unloyal', slayer).u.door, '다른 버릇은 막지 않는다');

// 동료를 두고 달아나면 꺼진다. 함께 달아나거나 이기면 쓴 만큼만 준다
{
  const { b, u } = stand('loyal', small, 1);
  b.outcome = 'fled';
  assert.equal(relicSpent(b, u, false), 0);
  assert.equal(relicSpent(b, u, true), WAND_CHARGES);
  b.outcome = 'win';
  assert.equal(relicSpent(b, u, true), 0);
}

// ── 세계에 남는 것 ──
// 마을 파티의 판: 세계를 고치지 않고, 같은 시드면 같고, 끝난 뒤에야 유물의 힘이 준다
{
  const foes = buildQuestFoes('rocks')!.foes;
  seedEvents(5);
  const next = eventRandom();
  seedEvents(5);
  const run = (seed: number) => simulateCrew(seed, [{ npc: samuel, from: 1 }], foes);
  const fights = Array.from({ length: 30 }, (_, s) => run(s + 1));
  assert.deepEqual(run(3), fights[2]);
  assert.equal(eventRandom(), next);
  assert.equal(sword.used, undefined);
  assert.ok(fights.some((f) => (f.crew[0].relic ?? 0) > 0), '자동 전투에서도 유물을 쓴다');
  assert.ok(fights.every((f) => f.crew[0].relic! <= WAND_CHARGES));
}
// 주인공 곁에서 싸운 판의 뒷정리
{
  const row = makeRowDuel(buildQuestFoes('rocks')!.foes[0].ref, [], [samuel], null);
  row.battle.outcome = 'win';
  row.mates[0].unit.used[HEIRLOOM] = 1;
  applyRow(row);
  assert.equal(sword.used, 1);
  assert.equal(skillOf(samuel)!.limit, WAND_CHARGES - 1, '쓴 힘은 다음 판에 돌아오지 않는다');
}
saveGame();
loadGame();
const again = G.npcs.find((n) => n.name === '사무엘')!;
assert.equal(heldFamilyRelic(again)!.used, 1);
spendFamilyRelic(again, 2);
assert.ok(heldFamilyRelic(again)!.asleep, '다 쓰면 잠든 채 손에 남는다');
assert.equal(skillOf(again), undefined);
assert.ok(foeOf(again).skills.every((s) => s.id !== HEIRLOOM));

// 고마움이 남은 유물은 그 사람 손에서만 더 오래 버틴다
{
  const r = { ...structuredClone(sword), relation: { kind: 'gratitude', targets: [again.id] } } as FamilyRelic;
  assert.equal(relicCharges(r, again.id), WAND_CHARGES + 1);
  assert.equal(relicCharges(r, again.id + 1), WAND_CHARGES);
}
// 원한을 산 사람이 쥐려 들면 손만 다치고 쥐지 못한다. 한 번만 겪는다
{
  const r = heldFamilyRelic(again)!;
  G.npcs = G.npcs.filter((n) => n.home !== again.home || n === again); // 대신 쥘 식구가 없는 집
  Object.assign(r, { grudges: [again.id], state: { kind: 'home', makerId: 1 } });
  const hp = () => again.body.오른팔.hp + again.body.왼팔.hp;
  const before = hp();
  tradeFamilyRelics();
  tradeFamilyRelics();
  assert.equal(hp(), before - 1);
  assert.equal(r.state.kind, 'home');
}

// ── 7-1 검토에서 고친 것 ──
G.familyRelics = [];
const h = houses.find((b) => b.name === '창고지기의 집')!;
const [a] = family(h).filter((n) => n !== G.culprit && n.job !== '학생');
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
  desperate(false);
  assert.equal(a.transforming, whole);
  assert.ok(!a.theft);
}
whole.fail = false;
finishTransform(a);
assert.ok((lover.trauma ?? 0) > trauma && lover.thoughts!.some((t) => t.kind === 'grief'), '다른 집의 연인도 슬퍼한다');
craftFamilyRelics(G.npcs.find((n) => n.job === '대장장이')!);
tradeFamilyRelics(G.npcs.find((n) => n.job === '상인')!);
assert.equal(h.money, 0, '빈집에는 돈이 들어가지 않는다');
assert.equal(G.familyRelics[0].state.kind, 'home');
{ // 아직 못 판 유물이 있으면 다음 식구를 몰아붙이지 않는다
  const next = G.npcs.find((n) => n.home !== h && n.job === '흙꾼' && n !== G.culprit) ?? lover;
  next.home = h;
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
console.log('영웅 유물: 버릇·막기·잠듦·고마움·원한·저장·자동 전투와 7-1 수정 확인');
