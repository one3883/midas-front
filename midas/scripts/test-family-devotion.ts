import { TWISTED_BODY } from '../src/game/units/twistedBody';
import assert from 'node:assert/strict';
import { armsOf } from '../src/game/rules/relicArms';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { FamilyRelic, Foe, Npc, Thought } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { B, houses, lordH, parentsH, smithyH, wizardH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { talk } from '../src/game/player/actions';
import { setupPrologue } from '../src/game/prologue/ch4';
import { relicsOf } from '../src/game/rules/relicLore';
import { loadGame, saveGame } from '../src/game/save';
import { dialogKey, dialogOpen, frontChoiceLabels, frontText, pickChoice } from '../src/game/ui/choice';
import { logLines } from '../src/game/ui/log';
import { isCrafted } from '../src/game/units/crafted';
import { family } from '../src/game/units/people';
import { NO_TARGET, PLAYER_ID, THOUGHT_VALUES, thoughtsAbout } from '../src/game/units/thoughts';
import { pleaLine } from '../src/game/village/askNews';
import { beginTransform, finishTransform } from '../src/game/village/economy';
import { canComfortToday, comfort } from '../src/game/village/comfort';
import { stepFamilyDevotion, wholeGlow } from '../src/game/village/familyDevotion';
import { craftRelics, settleRelics } from '../src/game/village/relicTrade';
import { teacherOf } from '../src/game/village/knightSchool';
import { ensureNpcRel, getNpcRelScore } from '../src/game/village/lifeStories';
import { stepTradeEconomy } from '../src/game/village/tradeEconomy';
import { isRoamer } from '../src/game/village/venture';

const memory = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k),
} });
/** 식구가 그 가게까지 들고 온 것으로 친다. 걸어가는 길은 test-body-haul이 본다 */
const bring = (r: FamilyRelic, shop = smithyH) => { if (r.state.kind === 'body') [r.state.x, r.state.y] = shop.floors[0]; };
const at = (d: number, t = 23 * 60) => { G.mins = d * 1440 + t; };
const cash = () => G.money + B.reduce((sum, h) => sum + h.money, 0) + G.npcs.reduce((sum, n) => sum + (n.purse ?? 0), 0);
const thought = (kind: Thought['kind'], targetId: number, day: number): Thought => {
  const [strength, days] = THOUGHT_VALUES[kind];
  return { targetId, kind, day, strength, expires: day + days };
};
const placeAtHome = (n: Npc) => { [n.x, n.y] = n.home.floors[0]; };
const hardship = (n: Npc, d: number) => { n.thoughts = [thought('grief', NO_TARGET, d)]; };
seedEvents(412);
initVillage();
setupPrologue();
P.story = 'main';
G.paused = false;
saveGame();
const base = memory.get('midas-deungjan-v16')!;

function setup(pair = true) {
  seedEvents(412);
  memory.set('midas-deungjan-v16', base);
  loadGame();
  P.story = 'main';
  P.gone = true;
  G.paused = false;
  G.foes = [];
  G.familyRelics = []; // 사무엘의 검은 test-family-arms가 본다
  const h = houses.find((b) => b.name === '창고지기의 집')!;
  const folk = family(h).filter((n) => n !== G.culprit && n.job !== '학생' && !isCrafted(n));
  assert.ok(folk.length >= 2);
  const [person, presser] = folk;
  G.npcs = G.npcs.filter((n) => n.home !== h || n === person || (pair && n === presser));
  for (const n of [person, presser]) {
    n.mat = '이끼 낀 돌';
    delete n.school;
    n.purse = 0;
    n.tr = { 자기보호: 20, 야망: n === presser ? 90 : 10, 의리: n === person ? 90 : 10, 인정: 10, 사교성: 10, 연방신뢰: 70 };
    placeAtHome(n);
  }
  hardship(person, 4);
  h.money = 0;
  h.hunger = 4;
  at(4);
  logLines.length = 0;
  return { h, person, presser, smith: G.npcs.find((n) => n.job === '대장장이')! };
}

/** 마을이 심심하면 몸을 바꾸다 뒤틀린다 (storyteller.ts dullTown) */
const boredom = (bored: boolean) => { G.teller = { day: bored ? 0 : 99 }; };

function begin(person: Npc, fail = false) {
  stepFamilyDevotion(4, true);
  assert.equal(G.wholePressure[person.home.id]?.personId, person.id);
  person.home.hunger = 6;
  at(6);
  boredom(fail);
  stepFamilyDevotion(6, false);
  assert.ok(person.transforming?.wholeBody);
  assert.equal(person.transforming.fail, fail);
  assert.ok(wholeGlow(person), '바꾸는 동안에도 빛난다');
}

function finish(n: Npc) {
  G.mins = n.transforming!.until;
  finishTransform(n);
  return G.familyRelics.find((r) => r.origin.id === n.id);
}

// 4일째 조짐은 기존 부탁에 붙고, 먹을 것을 받거나 돈이 생기면 그만둔다.
{
  const { h, person } = setup();
  const heard = G.rumorFeed.length;
  assert.ok(!G.npcs.some(wholeGlow));
  stepFamilyDevotion(4, true);
  assert.deepEqual(G.npcs.filter((n) => n.home === h && wholeGlow(n)), [person], '마음먹은 사람만 몸에서 빛이 난다');
  assert.ok(G.chronicle.some((e) => e.kind === 'wholePressure') && G.rumorFeed.length === heard, '소문은 돌지 않는다');
  assert.ok(pleaLine(person, 'food').text.includes('온몸'));
  h.hunger = 5;
  at(5);
  stepFamilyDevotion(5, false);
  assert.ok(!person.transforming);
  h.hunger = 4;
  stepFamilyDevotion(5, false);
  assert.equal(G.wholePressure[h.id], undefined);
  assert.ok(!wholeGlow(person), '먹을 것이 닿아 그만두면 꺼진다');
  assert.ok(!pleaLine(person, 'food').text.includes('온몸'));
  stepFamilyDevotion(5, true);
  h.money = 6;
  person.thoughts = [];
  h.hunger = 0;
  stepFamilyDevotion(5, false);
  assert.equal(G.wholePressure[h.id], undefined);
  assert.equal(G.familyRelics.length, 0);
}

// 돈이 없거나, 사흘 굶었거나, 마음이 무너졌거나: 하나만 해당돼도 이틀 뒤에 바꾼다. 아무것도 아니면 바꾸지 않는다.
// 직접 만든 주민은 셋이 다 겹쳐도 바꾸지 않는다 (2026-12-29 사용자 결정)
for (const [why, money, hunger, sad, crafted, changes] of [
  ['돈', 0, 0, false, false, true], ['굶주림', 50, 3, false, false, true], ['이틀 굶음', 50, 2, false, false, false],
  ['마음', 50, 0, true, false, true], ['없음', 50, 0, false, false, false], ['직접 만든 주민', 0, 6, true, true, false],
] as const) {
  const { h, person } = setup(false);
  if (crafted) { person.name = '미라'; delete person.common; } // 서민은 재질표에 있어도 바꾼다
  assert.equal(isCrafted(person), crafted);
  h.money = money;
  h.hunger = hunger;
  person.thoughts = [];
  if (sad) hardship(person, 4);
  stepFamilyDevotion(4, true);
  at(5);
  stepFamilyDevotion(5, false);
  assert.ok(!person.transforming, '하루는 손쓸 틈이 있다');
  at(6);
  stepFamilyDevotion(6, false);
  assert.equal(!!person.transforming?.wholeBody, changes, why);
}

// 의리+관계가 낮으면 같은 상태에서 언제나 거절하고, 원한을 한 번만 남긴다.
{
  const { h, person, presser } = setup();
  person.tr.자기보호 = 85;
  person.tr.의리 = 20;
  ensureNpcRel(person, presser.id, presser.name)!.score = 5;
  stepFamilyDevotion(4, true);
  h.hunger = 6;
  at(6);
  stepFamilyDevotion(6, false);
  assert.ok(G.wholePressure[h.id].refused && !wholeGlow(person), '거절해도 꺼진다');
  assert.ok(!person.transforming && !presser.transforming);
  assert.equal(getNpcRelScore(person, presser.id), 1);
  assert.ok(person.thoughts!.some((t) => t.kind === 'refused' && t.targetId === presser.id));
  stepFamilyDevotion(6, false);
  assert.equal(getNpcRelScore(person, presser.id), 1);
}

// 압박한 사람은 바뀌지 않는다. 저장 전·후의 몸, 가공, 영주의 매입은 거래를 한 번만 기록한다.
{
  const { person, presser, h, smith } = setup();
  person.purse = 7;
  person.thoughts!.push(thought('brawl', presser.id, 6));
  seedEvents(9);
  const next = eventRandom();
  seedEvents(9);
  begin(person);
  assert.equal(eventRandom(), next);
  assert.ok(!presser.transforming);
  const personId = person.id;
  saveGame();
  loadGame();
  const restored = G.npcs.find((n) => n.id === personId)!;
  const total = cash();
  const made = finish(restored)!;
  assert.equal(cash(), total);
  assert.equal(made.state.kind, 'body');
  assert.equal(made.habit, 'grudge', '떠민 식구를 깊이 원망했다');
  assert.deepEqual(made.relation, { kind: 'grudge', targets: [presser.id] });
  assert.deepEqual(made.grudges, [presser.id]);
  assert.ok(!G.npcs.some((n) => n.id === personId));
  assert.ok(G.npcs.some((n) => n.id === presser.id));
  assert.ok(!logLines.some((line) => line.t.includes('온몸을 바꾸')));
  assert.ok(G.chronicle.some((entry) => entry.kind === 'wholeBody' && !entry.playerWitnessed && entry.vars?.habit === 'grudge'));
  assert.ok(G.rumorFeed.some((item) => item.t.includes('소식이 끊긴 식구') && item.heardBy.length === 0));
  assert.ok(!G.corpses.some((c) => c.look.id === personId));
  const body = structuredClone(made);
  saveGame();
  loadGame();
  assert.deepEqual(JSON.parse(JSON.stringify(G.familyRelics[0])), JSON.parse(JSON.stringify(body)));
  const currentSmith = G.npcs.find((n) => n.id === smith.id)!;
  G.npcs = G.npcs.filter((n) => n !== currentSmith);
  stepTradeEconomy(7, 13 * 60 + 30);
  assert.equal(G.familyRelics[0].state.kind, 'body');
  G.npcs.push(currentSmith);
  craftRelics(currentSmith);
  assert.equal(G.familyRelics[0].state.kind, 'body', '가공비를 치르지 않은 몸은 만들지 않는다');
  G.familyRelics[0].paid = true;
  bring(G.familyRelics[0]);
  saveGame();
  loadGame();
  const beforeSale = cash(), homeBeforeSale = h.money, exported = G.econStats.exported;
  h.hunger = 1;
  G.gameSeed = 3;
  craftRelics(G.npcs.find((n) => n.id === smith.id)!);
  assert.equal(G.familyRelics[0].grade, '영웅');
  assert.equal(cash(), beforeSale, '돈은 영주 금고에서 나온다');
  assert.equal(h.money, homeBeforeSale + 175);
  assert.equal(G.econStats.exported, exported, '상단에 내다 팔지 않는다');
  saveGame();
  loadGame();
  const afterLoad = cash();
  settleRelics();
  assert.equal(cash(), afterLoad);
  assert.equal(G.familyRelics[0].state.kind, 'shelf');
}

// 실패는 같은 난수열을 유지하며 기존 뒤틀린 자를 만든다. 식구를 강제로 공격하지 않는다.
{
  const { person, presser } = setup();
  begin(person, true);
  seedEvents(19);
  const next = eventRandom();
  seedEvents(19);
  finish(person);
  assert.equal(eventRandom(), next);
  const twisted = G.foes.find((f: Foe) => f.origin === person.name)!;
  assert.ok(twisted && twisted.kind === 'tw' && twisted.max === TWISTED_BODY.max);
  assert.ok(twisted.soul!.refuses.includes(presser.id), '떠민 사람은 뒤틀린 몸에서도 원한을 산다');
  assert.ok(G.npcs.includes(presser));
  assert.equal(G.familyRelics.length, 0);
}

// 교육을 받는 길은 집의 선택을 바꾼다. 옛 저장에는 새 상태가 없어도 된다.
{
  const { h, person } = setup(false);
  person.school = { kind: 'war', n: 0, since: 4 };
  stepFamilyDevotion(4, true);
  assert.equal(G.wholePressure[h.id], undefined);
  saveGame();
  const key = 'midas-deungjan-v16';
  const old = JSON.parse(memory.get(key)!);
  delete old.familyRelics;
  delete old.wholePressure;
  memory.set(key, JSON.stringify(old));
  loadGame();
  assert.deepEqual(G.familyRelics, []);
  assert.deepEqual(G.wholePressure, {});
}

// 혼자이면 스스로 하고 윗사람에게 향한다. 관계 버릇과 소유권은 유물 하나에만 붙는다.
{
  const { h, person, smith } = setup(false);
  const helper = G.npcs.find((n) => n.home !== h && isRoamer(n))!;
  person.thoughts!.push(thought('helped', helper.id, 6));
  begin(person);
  const item = finish(person)!;
  assert.equal(item.grievance, 'blocked');
  assert.deepEqual(item.grudges, G.npcs.filter((n) => n.home === wizardH || n.home === lordH).map((n) => n.id));
  assert.ok(!item.grudges.includes(teacherOf()!.id));
  assert.equal(item.relation, undefined, '고마움은 유물에 남지 않는다');
  helper.home = h;
  h.hunger = 0;
  h.money = 20;
  item.paid = true;
  bring(item);
  craftRelics(smith);
  assert.ok(item.state.kind === 'held' && item.state.holderId === helper.id);
  assert.ok(item.gear ? armsOf(helper).includes(item.gear) : helper.wornRelics?.includes(item.relicId!));
  const whole = cash();
  settleRelics();
  assert.equal(cash(), whole);
  assert.equal(relicsOf(helper).filter((r) => r.grade === '영웅').length, 1);
  assert.equal(G.npcs.flatMap(relicsOf).filter((r) => r.grade === '영웅').length, 1);
}

// 성격표 전부와 짝사랑(유물에 남지 않는다), 계약 상대의 원한. 재질이 바뀌어도 같은 사람·날이면 같은 물건이다.
{
  const presets: [Partial<Npc['tr']>, FamilyRelic['habit']][] = [
    [{ 자기보호: 98 }, 'cautious'], [{ 야망: 98 }, 'ambitious'], [{ 의리: 98 }, 'loyal'],
  ];
  for (const [traits, habit] of presets) {
    const { person } = setup(false);
    person.tr.의리 = 50;
    Object.assign(person.tr, traits);
    const loved = G.npcs.find((n) => n.home !== person.home && n !== G.culprit)!;
    person.life!.romance = { stage: '호감', score: 70, partnerId: loved.id, partnerName: loved.name };
    begin(person);
    person.mat = habit === 'loyal' ? '전기' : '점토';
    const relic = finish(person)!;
    assert.equal(relic.habit, habit);
    assert.equal(relic.relation, undefined);
  }
  const { person } = setup(false);
  const teacher = teacherOf()!;
  person.school = { kind: 'bond', n: 3, since: 1 };
  person.thoughts!.push(thought('injury', teacher.id, 4), thought('brawl', teacher.id, 5));
  begin(person);
  const relic = finish(person)!;
  assert.equal(relic.grievance, 'contract');
  assert.deepEqual(relic.grudges, [teacher.id]);
  assert.deepEqual(relic.relation, { kind: 'grudge', targets: [teacher.id] });
  assert.equal(relic.habit, 'grudge', '떠민 사람을 깊이 원망하면 성격보다 원한이 남는다');
}

// 특별 주민과 집을 걸러도 심판을 마친 학생은 포함한다.
{
  const { h, person } = setup(false);
  const excluded = G.npcs.filter((n) => n.home === P.home || n.home === parentsH || n.home === wizardH || n.home === lordH ||
    n.partyRole || n.loner || n === G.culprit);
  for (const n of excluded) {
    n.home.money = 0;
    n.home.hunger = 6;
    hardship(n, 4);
  }
  const clara = G.students[0];
  assert.equal(clara.name, '클라라');
  if (!G.npcs.includes(clara)) G.npcs.push(clara);
  clara.home = h;
  clara.mat = '이끼 낀 돌';
  hardship(clara, 4);
  person.job = '학생';
  delete person.school;
  stepFamilyDevotion(4, true);
  assert.equal(G.wholePressure[h.id].personId, person.id);
  assert.ok(Object.values(G.wholePressure).every((p) => p.personId !== clara.id && !excluded.some((n) => n.id === p.personId)));
  h.hunger = 6;
  at(6);
  stepFamilyDevotion(6, false);
  assert.ok(person.transforming?.wholeBody);
  assert.ok(!clara.transforming);
}

// 식구가 유물이 된 것을 보고 뒤따른다: 떠미는 사람도 굶주림도 없고, 유물이 아직 팔리지 않았어도 된다.
{
  const follow = (change: (kin: Npc, h: Npc['home']) => void = () => {}) => {
    const { h, person, presser } = setup();
    begin(person);
    presser.tr = { ...presser.tr, 야망: 10, 의리: 90, 자기보호: 20 };
    presser.thoughts = [];
    const first = finish(person)!;
    assert.equal(first.state.kind, 'body');
    h.hunger = 0;
    h.money = 0;
    change(presser, h);
    stepFamilyDevotion(6, true);
    return { h, kin: presser, first };
  };
  const { h, kin, first } = follow();
  assert.deepEqual(G.wholePressure[h.id], { personId: kin.id, pressers: [], hunger: 0, since: 6, after: first.origin.id });
  at(7);
  stepFamilyDevotion(7, true);
  assert.ok(!kin.transforming, '하루는 손쓸 틈이 있다');
  saveGame();
  loadGame();
  at(8);
  const again = G.npcs.find((n) => n.id === kin.id)!;
  placeAtHome(again);
  boredom(false);
  stepFamilyDevotion(8, false);
  assert.ok(again.transforming?.wholeBody);
  assert.deepEqual(again.transforming.wholeBody.pressers, []);
  const second = finish(again)!;
  assert.equal(second.grievance, 'blocked', '아무도 떠밀지 않았으니 윗사람을 원망한다');
  assert.equal(G.familyRelics.length, 2);

  // 제 몸을 더 아끼는 사람, 배울 길이 있는 사람, 슬픔이 없는 사람은 뒤따르지 않는다
  const never: ((kin: Npc, h: Npc['home']) => void)[] = [
    (n) => { n.tr.의리 = 10; n.tr.자기보호 = 95; },
    (n) => { n.school = { kind: 'war', n: 0, since: 4 }; }, (n) => { n.thoughts = []; },
  ];
  for (const change of never) assert.equal(G.wholePressure[follow(change).h.id], undefined);

  // 마음을 먹은 뒤에도 슬픔이 가시면 그만둔다. 돈으로는 막지 못한다
  const saved = follow();
  saved.h.money = 60;
  stepFamilyDevotion(7, false);
  assert.ok(G.wholePressure[saved.h.id]);
  saved.kin.thoughts = [];
  stepFamilyDevotion(7, false);
  assert.equal(G.wholePressure[saved.h.id], undefined);
}
// 하루에 한 집: 세 집이 겹치면 오래 기다린 집부터 하루씩 바꾼다. 충격받은 식구는 한날 함께 뒤따른다 (2026-12-29 사용자 결정)
{
  const { h } = setup();
  const waiting = houses.filter((b) => b !== h && family(b).filter((n) => !isCrafted(n) && n !== G.culprit && n.job !== '학생').length >= 2).slice(0, 2);
  const homes = [h, ...waiting];
  G.npcs = G.npcs.filter((n) => homes.includes(n.home) ? !isCrafted(n) && n !== G.culprit : n.job !== '이주민');
  for (const n of G.npcs) if (homes.includes(n.home)) {
    n.mat = '이끼 낀 돌'; delete n.school; n.job = '흙꾼';
    n.tr = { ...n.tr, 의리: 90, 야망: 10, 자기보호: 20 };
    n.thoughts = [];
    placeAtHome(n);
  }
  for (const b of houses) { b.money = homes.includes(b) ? 0 : 50; b.hunger = 0; }
  for (const n of G.npcs) if (!homes.includes(n.home)) n.thoughts = [];
  G.wholePressure = {};
  G.familyRelics = [];
  boredom(false);
  stepFamilyDevotion(4, true);
  assert.equal(Object.keys(G.wholePressure).length, 3);
  G.wholePressure[homes[2].id].since = 3; // 먼저 마음먹은 집
  const order: number[] = [];
  for (let d = 6; d < 9; d++) {
    at(d, 0);
    stepFamilyDevotion(d, false);
    stepFamilyDevotion(d, false);
    const now = G.npcs.filter((n) => n.transforming?.wholeBody);
    assert.equal(now.length, 1, `${d}일`);
    order.push(now[0].home.id);
    finish(now[0]);
  }
  assert.equal(order[0], homes[2].id);
  assert.deepEqual([...order].sort(), homes.map((b) => b.id).sort());
  // 첫 집의 남은 식구
  const kin = family(homes[2]), extra = G.npcs.find((n) => n.home === homes[1])!;
  extra.home = homes[2]; extra.thoughts = structuredClone(kin[0].thoughts); placeAtHome(extra);
  const both = family(homes[2]);
  assert.ok(both.length >= 2);
  at(9);
  G.wholePressure = {};
  stepFamilyDevotion(9, true);
  at(11, 0);
  for (const id of Object.keys(G.wholePressure)) if (Number(id) !== homes[2].id) delete G.wholePressure[Number(id)];
  stepFamilyDevotion(11, false);
  assert.ok(both.every((n) => n.transforming?.wholeBody), '식구가 함께 뒤따른다');
}

// 빛나는 사람에게 말을 걸면 까닭에 맞는 도움과 지나치기가 나란히 뜬다 (2027-01-02 사용자 결정)
{
  const closeAll = () => { for (let i = 0; dialogOpen() && i < 20; i++) dialogKey(frontChoiceLabels().length ? String(frontChoiceLabels().length) : 'Enter'); };
  const pick = (part: string) => assert.ok(pickChoice(part), `${part}: ${frontChoiceLabels().join(' | ')}`);
  const meet = (money: number, hunger: number, sad: boolean) => {
    closeAll();
    const made = setup(false);
    P.gone = false; P.form = 'human'; P.wantedLevel = 0;
    Object.assign(made.h, { money, hunger, noStone: false });
    made.person.thoughts = [];
    if (sad) hardship(made.person, 4);
    made.person.key = 'work';
    [P.x, P.y] = [made.person.x, made.person.y];
    G.sel = made.person;
    G.money = 100;
    G.playerLife = [];
    stepFamilyDevotion(4, true);
    assert.ok(wholeGlow(made.person));
    talk();
    return made;
  };

  // 돈: 굶지 않아도 20닢을 보탤 수 있고, 그 자리에서 빛이 꺼진다. 돈은 늘거나 줄지 않는다
  let { h, person } = meet(0, 0, false);
  assert.deepEqual(frontChoiceLabels(), ['20닢을 쥐여준다', '다른 이야기를 한다', '지나친다']);
  const sum = cash();
  pick('20닢');
  assert.deepEqual([wholeGlow(person), h.money, cash()], [false, 20, sum]);
  assert.ok(logLines.some((l) => l.t.includes('빛이 꺼졌다')));
  closeAll(); talk();
  assert.ok(!frontChoiceLabels().includes('지나친다'), '빛이 꺼지면 여느 대화다');

  // 지나치면 아무것도 바뀌지 않고, 인생 연대기에만 남는다
  ({ h, person } = meet(0, 0, false));
  pick('지나친다');
  assert.deepEqual([wholeGlow(person), G.money, person.thoughts], [true, 100, []], '서운함은 남지 않는다');
  assert.deepEqual(G.playerLife.map((m) => [m.kind, m.causeId]), [['refuse', G.chronicle.find((e) => e.kind === 'wholePressure')!.id]]);
  at(6);
  stepFamilyDevotion(6, false);
  assert.ok(person.transforming?.wholeBody, '그대로 두면 바꾼다');

  // 끼니: 20닢만으로는 꺼지지 않고, 저녁을 먹어 굶은 날이 줄면 꺼진다
  ({ h, person } = meet(0, 3, false));
  pick('20닢');
  assert.ok(wholeGlow(person));
  h.hunger = 0;
  stepFamilyDevotion(4, false);
  assert.ok(!wholeGlow(person));

  // 마음: 트라우마가 낮아도 위로할 수 있다. 맞는 위로여야 접고, 20닢은 나오지 않는다
  ({ h, person } = meet(50, 0, true));
  assert.ok(!person.trauma && canComfortToday(person));
  assert.deepEqual(frontChoiceLabels(), ['위로한다', '다른 이야기를 한다', '지나친다']);
  pick('위로한다');
  pick('일을 거든다'); // 화로 터뜨리는 사람에게는 맞지 않는다
  assert.ok(wholeGlow(person) && !canComfortToday(person));
  closeAll(); talk();
  assert.deepEqual(frontChoiceLabels(), ['다른 이야기를 한다', '지나친다'], '위로는 하루 한 번');
  ({ h, person } = meet(50, 0, true));
  pick('위로한다');
  pick('이야기를 들어');
  assert.ok(!wholeGlow(person) && thoughtsAbout(person.thoughts!, PLAYER_ID, 4).helped > 0);
  assert.equal(person.home.money, 50);
  // 괴로움이 남아 있으면 밤에 다시 마음먹는다. 날마다 곁을 지키면 고마움이 쌓여 더는 마음먹지 않는다
  const nights: boolean[] = [];
  for (let d = 4; d < 9; d++) {
    at(d, 12 * 60);
    if (canComfortToday(person)) assert.ok(comfort(person, 'listen').matched);
    at(d);
    stepFamilyDevotion(d, true);
    assert.ok(!person.transforming);
    nights.push(wholeGlow(person));
  }
  assert.ok(nights[0] && !nights[4], nights.join());

  // 까닭이 둘이면 하나만 풀어서는 꺼지지 않는다
  ({ h, person } = meet(0, 0, true));
  pick('위로한다');
  pick('이야기를 들어');
  assert.ok(wholeGlow(person), '돈이 아직 없다');
  closeAll(); talk();
  assert.ok(frontText().includes('빛'));
  pick('20닢');
  assert.ok(!wholeGlow(person), '같은 날 둘 다 풀면 순서와 상관없이 꺼진다');
  closeAll();
}
console.log('온몸 바꾸기: 형편·거절·보호 대상·버릇·뒤틀림·가공·소유·수출·저장 확인');
