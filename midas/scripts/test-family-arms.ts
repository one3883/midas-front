import assert from 'node:assert/strict';
import { act, actor, mkUnit, newBattle, whyNot, type Battle, type Unit } from '../src/game/battle-dd/engine';
import { HEIRLOOM, QUIRK_SAY, type Heirloom } from '../src/game/battle-dd/heirloom';
import { FOES } from '../src/game/battle-dd/monsters';
import { HEROES, type Profile } from '../src/game/battle-dd/roster';
import { heldFamilyRelic, relicCharges } from '../src/game/combat/familyArms';
import { applyRow, foeOf, makeRowDuel, mateProfile, pickSkills } from '../src/game/combat/rowDuel';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { familyDur, RELIC_MAX, RELIC_WEAR } from '../src/game/rules/relicWear';
import { G } from '../src/game/core/state';
import type { FamilyRelic, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { lordH, houses, smithyH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { COLD } from '../src/game/rules/familyRelics';
import { GAME_RELICS, receiveGameRelic, wearGameRelic } from '../src/game/rules/gameRelics';
import { relicsOf } from '../src/game/rules/relicLore';
import { loadGame, saveGame } from '../src/game/save';
import { isCrafted } from '../src/game/units/crafted';
import { family } from '../src/game/units/people';
import { NO_TARGET, PLAYER_ID } from '../src/game/units/thoughts';
import { WAND_CHARGES } from '../src/game/units/wand';
import { simulateCrew } from '../src/game/village/crewTrip';
import { desperate, finishTransform } from '../src/game/village/economy';
import { stepFamilyDevotion } from '../src/game/village/familyDevotion';
import { craftRelics, settleRelics } from '../src/game/village/relicTrade';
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
assert.deepEqual(mateProfile(samuel).skills.filter((s) => s.power).map((s) => s.id), [HEIRLOOM], '재질 갑옷을 뚫는 것은 유물 기술뿐이다');
for (const rank of [1, 2, 3, 4]) assert.ok(pickSkills(mateProfile(samuel), rank).some((s) => s.id === HEIRLOOM));

// ── 기벽 ──
const lent = mateProfile(samuel).heirloom!;
assert.deepEqual([lent.brace.buff, lent.wound.n], [{ prot: 26 }, 3], '막는 힘은 교관, 피는 경비병의 수치를 빌린다');
const base: Profile = mateProfile(samuel);
const plain = HEROES.find((h) => h.key === 'guard')!;
const cutthroat = FOES.brigand_cutthroat_A;
const still: Profile = { ...cutthroat, prot: 0, dodge: 0, spd: -50, skills: cutthroat.skills.map((s) => ({ ...s, ranks: [1, 2, 3, 4], acc: 999, sure: true, range: [0, 0] as [number, number], fx: [] })) };
const holder = (habit: Heirloom['habit'], hates?: number[], i = 0) => mkUnit({ ...base, heirloom: { ...lent, habit, hates } }, 'hero', i, pickSkills(base, 1));
const mate = (i: number) => mkUnit({ ...plain, spd: 0 }, 'hero', i, plain.skills.slice(0, 4));
const relicSkill = (u: Unit) => u.skills.find((s) => s.id === HEIRLOOM)!;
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
  assert.ok(u.buffs.some((x) => x.buff.prot === 26));
}
{ // 욕심쟁이: 체력이 4분의 1 밑인 적을 제 차례 앞에 한 번 친다. 차례는 남는다
  const u = holder('ambitious');
  const b = newBattle(3, [u], [{ ...still, hp: 1000 }, { ...still, hp: 1000 }], { ...QUIET, foeHp: [1, 0.2] });
  assert.equal(u.used[HEIRLOOM], 1);
  assert.equal(actor(b), u, '차례를 쓰지 않는다');
  assert.equal(b.foes[0].hp, 1000, '성한 적은 건드리지 않는다');
  pass(b, 6);
  assert.equal(u.used[HEIRLOOM], 1, '한 싸움에 한 번');
  assert.equal(says(b, QUIRK_SAY.ambitious), 1);
  const calm = holder('ambitious');
  newBattle(3, [calm], [{ ...still, hp: 1000 }], { ...QUIET, foeHp: [0.25] });
  assert.ok(!calm.quirk, '딱 4분의 1이면 뛰쳐나가지 않는다');
}
{ // 원한: 원한 상대를 유물로 칠 때만 피를 낸다
  const bled = (person: number, habit: Heirloom['habit'] = 'grudge') => Array.from({ length: 30 }, (_, seed) => {
    const u = holder(habit, [77]);
    const b = newBattle(seed + 1, [u], [{ ...still, hp: 5000, person, res: { ...still.res, bleed: 0 } }], QUIET);
    act(b, { kind: 'skill', skill: HEIRLOOM, target: b.foes[0].id });
    return b.foes[0].dots.some((d) => d.kind === 'bleed' && d.n === 3);
  }).filter(Boolean).length;
  assert.ok(bled(77) > 10);
  assert.equal(bled(78), 0);
  assert.equal(bled(77, 'loyal'), 0);
}
{ // 헌신: 동료가 쓰러질 한 방을 한 번 대신 맞고, 그 싸움 동안 힘이 꺼진다
  const killer: Profile = { ...still, hp: 5000, skills: still.skills.map((s) => ({ ...s, ranks: [2], range: [30, 30] as [number, number], crit: -999 })) };
  const u = holder('loyal'), weak = mate(1);
  weak.hp = 5;
  const b = newBattle(1, [u, weak], [killer], QUIET);
  const full = u.hp;
  for (let i = 0; i < 6 && !u.quirk && actor(b); i++) act(b, { kind: 'pass' });
  assert.equal(u.quirk, 'done');
  assert.deepEqual([weak.hp, weak.door], [5, false], '동료는 다치지 않는다');
  assert.ok(u.hp < full, '쥔 사람이 맞는다');
  assert.equal(says(b, QUIRK_SAY.loyal), 1);
  assert.equal(whyNot(b, u, relicSkill(u)), '유물이 잠잠하다');
  pass(b, 6);
  assert.ok(weak.door || !b.heroes.includes(weak), '두 번은 막지 않는다');
  const hale = holder('loyal'), strong = mate(1);
  const c = newBattle(1, [hale, strong], [{ ...killer, skills: killer.skills.map((s) => ({ ...s, range: [1, 1] as [number, number] })) }], QUIET);
  pass(c, 6);
  assert.ok(!hale.quirk && strong.hp < strong.max, '쓰러지지 않을 상처에는 나서지 않는다');
}

// 낫은 얼음 마법사의 끌어내기를 빌리되 냉기는 남지 않는다. 역할이 달라도 세기는 가장 센 무기의 등급이다
{
  const keep = sword.form;
  for (const [form, id] of [['shield', 'shove'], ['bow', undefined], ['scythe', 'shove']] as const) {
    sword.form = form;
    const s = skillOf(samuel)!;
    assert.equal(s.limit, WAND_CHARGES);
    assert.equal(s.el, undefined);
    if (id) assert.ok(s.fx.some((f) => f.do === id));
  }
  sword.form = keep;
}

// 주인공: 장신구 칸에 낀 식구 유물만 싸움에 나온다. 제 기술 넷은 그대로다
{
  const rocks = buildQuestFoes('rocks')!.foes[0].ref;
  const mine = (): Unit => makeRowDuel(rocks, [], [], null).hero;
  const id = GAME_RELICS.find((r) => r.grade === '영웅' && r.gear?.who === '')!.id;
  const relic: FamilyRelic = { ...structuredClone(sword), origin: { id: -300, name: '누군가', day: 0 }, form: 'scythe', habit: 'ambitious', relicId: id, state: { kind: 'held', makerId: 1, holderId: PLAYER_ID } };
  const before = mine().skills.length;
  G.familyRelics.push(relic);
  receiveGameRelic(P, id);
  assert.equal(mine().skills.length, before, '가방에 두면 힘을 내지 않는다');
  wearGameRelic(P, id, 0);
  assert.equal(mine().skills.length, before + 1);
  assert.equal(mine().profile.heirloom!.habit, 'ambitious');
  assert.ok(mine().gear.some((g) => g.id === id), '장신구 효과도 함께 낸다');
  relic.protectedKin = [samuel.id];
  assert.ok(!mine().profile.heirloom && mine().skills.length === before, '말려 준 식구만 따르는 유물은 잠잠하다');
  relic.protectedKin = [];
  relic.relation = { kind: 'gratitude', targets: [PLAYER_ID] };
  assert.equal(relicSkill(mine()).limit, WAND_CHARGES + 1);
  relic.form = 'bow';
  const arm = P.body.왼팔.hp;
  P.body.왼팔.hp = 0;
  assert.ok(!mine().profile.heirloom, '한 팔로는 활을 쓰지 못한다');
  P.body.왼팔.hp = arm;
  wearGameRelic(P, null, 0);
  P.relicBag = P.relicBag!.filter((x) => x !== id);
  G.familyRelics.pop();
}

// 달아난 판에서 썼어도 다음 싸움은 처음 횟수를 받는다.
{
  const row = makeRowDuel(buildQuestFoes('rocks')!.foes[0].ref, [], [samuel], null);
  row.mates[0].unit.used[HEIRLOOM] = WAND_CHARGES;
  row.battle.outcome = 'fled';
  applyRow(row);
  assert.equal(skillOf(samuel)?.limit, WAND_CHARGES);
}

// ── 세계에 남는 것 ──
// 마을 파티의 판: 세계를 고치지 않고, 같은 시드면 같고, 끝난 뒤에도 유물이 남는다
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
  assert.ok(fights.some((f) => f.crew[0].relic), '쓴 횟수를 적어 두었다가 돌아설 때 닳는다');
  assert.equal(sword.dur, RELIC_MAX - RELIC_WEAR * WAND_CHARGES, '판을 돌리는 것만으로는 닳지 않는다');
  assert.equal(mateProfile(samuel).skills.find((s) => s.id === HEIRLOOM)?.limit, WAND_CHARGES);
}
// 주인공 곁에서 싸운 판의 뒷정리
{
  const row = makeRowDuel(buildQuestFoes('rocks')!.foes[0].ref, [], [samuel], null);
  row.battle.outcome = 'win';
  row.mates[0].unit.used[HEIRLOOM] = 1;
  applyRow(row);
  assert.equal(sword.used, undefined);
  assert.equal(skillOf(samuel)!.limit, WAND_CHARGES, '다음 판에서 다시 처음 횟수를 쓴다');
  const was = familyDur(sword);
  assert.equal(was, RELIC_MAX - RELIC_WEAR * (WAND_CHARGES + 1), '달아난 판과 이긴 판에서 쓴 만큼 닳았다');
  // 거의 다 닳으면 남은 만큼만 쓰고, 다 닳으면 기술만 꺼진다. 기벽은 남는다
  sword.dur = RELIC_WEAR + 1;
  assert.equal(skillOf(samuel)!.limit, 2);
  sword.dur = 0;
  assert.ok(!skillOf(samuel) && mateProfile(samuel).heirloom);
  delete sword.dur;
}
sword.used = WAND_CHARGES;
sword.asleep = true;
for (const [habit, relation, now] of [['unloyal', undefined, 'loyal'], ['kind', 'gratitude', 'loyal'], ['sociable', 'grudge', 'grudge'], ['kind', 'love', 'loyal'], ['cautious', 'grudge', 'cautious']] as const) {
  Object.assign(G.familyRelics[0], { habit, relation: relation && { kind: relation, targets: [] } });
  saveGame();
  loadGame();
  assert.equal(G.familyRelics[0].habit, now, `옛 버릇 ${habit}`);
  assert.equal(G.familyRelics[0].relation?.kind, relation === 'love' ? undefined : relation);
  Object.assign(G.familyRelics[0], { habit: 'loyal', relation: undefined });
}
saveGame();
loadGame();
const again = G.npcs.find((n) => n.name === '사무엘')!;
assert.equal(heldFamilyRelic(again)!.used, WAND_CHARGES);
assert.ok(heldFamilyRelic(again)!.asleep, '옛 필드는 그대로 읽어 둔다');
assert.equal(skillOf(again)?.limit, WAND_CHARGES, '예전에 잠든 유물도 새 싸움에서는 쓴다');
assert.ok(foeOf(again).skills.some((s) => s.id === HEIRLOOM));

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
console.log('식구 유물: 기벽 넷·역할 넷·주인공·고마움·원한·저장·자동 전투와 7-1 수정 확인');
