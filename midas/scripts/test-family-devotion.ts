import { TWISTED_BODY } from '../src/game/units/twistedBody';
import assert from 'node:assert/strict';
import { eventRandom, hash01, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { FamilyRelic, Foe, Npc, Thought } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { B, houses, lordH, parentsH, wizardH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { setupPrologue } from '../src/game/prologue/ch4';
import { relicsOf } from '../src/game/rules/relicLore';
import { loadGame, saveGame } from '../src/game/save';
import { logLines } from '../src/game/ui/log';
import { family } from '../src/game/units/people';
import { NO_TARGET, THOUGHT_VALUES } from '../src/game/units/thoughts';
import { pleaLine } from '../src/game/village/askNews';
import { beginTransform, DESPERATE_TWIST_CHANCE, finishTransform } from '../src/game/village/economy';
import { craftFamilyRelics, stepFamilyDevotion, tradeFamilyRelics } from '../src/game/village/familyDevotion';
import { SCHOOL_FEE, teacherOf } from '../src/game/village/knightSchool';
import { ensureNpcRel, getNpcRelScore } from '../src/game/village/lifeStories';
import { stepTradeEconomy } from '../src/game/village/tradeEconomy';
import { isRoamer } from '../src/game/village/venture';

const memory = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k),
} });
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
  const folk = family(h).filter((n) => n !== G.culprit && n.job !== '학생');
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
  return { h, person, presser, smith: G.npcs.find((n) => n.job === '대장장이')!, broker: G.npcs.find((n) => n.job === '상인' && n.home.name === '수레 공방')! };
}

function chooseSeed(n: Npc, d: number, fail: boolean) {
  G.gameSeed = Array.from({ length: 100 }, (_, i) => i).find((seed) => (hash01(n.id, d, seed) < DESPERATE_TWIST_CHANCE) === fail);
  assert.notEqual(G.gameSeed, undefined);
}

function begin(person: Npc, fail = false) {
  stepFamilyDevotion(4, true);
  assert.equal(G.wholePressure[person.home.id]?.personId, person.id);
  person.home.hunger = 6;
  at(6);
  chooseSeed(person, 6, fail);
  stepFamilyDevotion(6, false);
  assert.ok(person.transforming?.wholeBody);
  assert.equal(person.transforming.fail, fail);
}

function finish(n: Npc) {
  G.mins = n.transforming!.until;
  finishTransform(n);
  return G.familyRelics.find((r) => r.origin.id === n.id);
}

// 4일째 조짐은 기존 부탁에 붙고, 먹을 것을 받거나 돈이 생기면 그만둔다.
{
  const { h, person } = setup();
  stepFamilyDevotion(4, true);
  assert.ok(pleaLine(person, 'food').text.includes('온몸'));
  h.hunger = 5;
  at(5);
  stepFamilyDevotion(5, false);
  assert.ok(!person.transforming);
  h.hunger = 4;
  stepFamilyDevotion(5, false);
  assert.equal(G.wholePressure[h.id], undefined);
  assert.ok(!pleaLine(person, 'food').text.includes('온몸'));
  stepFamilyDevotion(5, true);
  h.money = 6;
  stepFamilyDevotion(5, false);
  assert.equal(G.wholePressure[h.id], undefined);
  assert.equal(G.familyRelics.length, 0);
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
  assert.ok(G.wholePressure[h.id].refused);
  assert.ok(!person.transforming && !presser.transforming);
  assert.equal(getNpcRelScore(person, presser.id), 1);
  assert.ok(person.thoughts!.some((t) => t.kind === 'refused' && t.targetId === presser.id));
  stepFamilyDevotion(6, false);
  assert.equal(getNpcRelScore(person, presser.id), 1);
}

// 압박한 사람은 바뀌지 않는다. 저장 전·후의 몸, 가공, 수출은 거래를 한 번만 기록한다.
{
  const { person, presser, h, smith, broker } = setup();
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
  assert.equal(made.habit, 'loyal');
  assert.deepEqual(made.relation, { kind: 'grudge', targets: [presser.id] });
  assert.deepEqual(made.grudges, [presser.id]);
  assert.ok(!G.npcs.some((n) => n.id === personId));
  assert.ok(G.npcs.some((n) => n.id === presser.id));
  assert.ok(!logLines.some((line) => line.t.includes('온몸을 바꾸')));
  assert.ok(G.chronicle.some((entry) => entry.kind === 'wholeBody' && !entry.playerWitnessed && entry.vars?.habit === 'loyal'));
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
  const beforeForge = cash();
  craftFamilyRelics(currentSmith);
  assert.equal(cash(), beforeForge);
  assert.equal(G.familyRelics[0].state.kind, 'home');
  saveGame();
  loadGame();
  const currentBroker = G.npcs.find((n) => n.id === broker.id)!;
  const beforeSale = cash(), homeBeforeSale = h.money, exported = G.econStats.exported;
  tradeFamilyRelics();
  assert.equal(cash(), beforeSale);
  tradeFamilyRelics(currentBroker);
  assert.equal(cash(), beforeSale + SCHOOL_FEE);
  assert.equal(h.money, homeBeforeSale + SCHOOL_FEE);
  assert.equal(G.econStats.exported, exported + SCHOOL_FEE);
  saveGame();
  loadGame();
  const afterLoad = cash();
  tradeFamilyRelics(G.npcs.find((n) => n.id === broker.id)!);
  assert.equal(cash(), afterLoad);
  assert.equal(G.familyRelics[0].state.kind, 'sold');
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
  assert.ok(G.npcs.includes(presser));
  assert.equal(G.familyRelics.length, 0);
}

// 거래 시간 진입점은 상단이 실제로 들어온 날에만 판다.
{
  const { person, presser, smith, broker } = setup(); // 몰아붙인 식구가 남아야 값을 받을 집이 있다
  begin(person);
  const item = finish(person)!;
  assert.ok(item.grudges.includes(presser.id));
  craftFamilyRelics(smith);
  const caravan: Npc = { ...broker, id: G.nextId++, job: '무역주 상인', outsider: true };
  G.npcs.push(caravan);
  G.weather = '맑음';
  at(7, 17 * 60 + 30);
  G.lastCaravan = 6;
  stepTradeEconomy(7, 17 * 60 + 30);
  assert.equal(item.state.kind, 'home');
  G.lastCaravan = 7;
  stepTradeEconomy(7, 17 * 60 + 30);
  assert.deepEqual(item.state, { kind: 'sold', makerId: smith.id, day: 7, brokerId: broker.id });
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
  const { h, person, smith, broker } = setup(false);
  const helper = G.npcs.find((n) => n.home !== h && isRoamer(n))!;
  person.thoughts!.push(thought('helped', helper.id, 6));
  begin(person);
  const item = finish(person)!;
  assert.equal(item.grievance, 'blocked');
  assert.deepEqual(item.grudges, G.npcs.filter((n) => n.home === wizardH || n.home === lordH).map((n) => n.id));
  assert.ok(!item.grudges.includes(teacherOf()!.id));
  assert.deepEqual(item.relation, { kind: 'gratitude', targets: [helper.id] });
  helper.home = h;
  craftFamilyRelics(smith);
  assert.deepEqual(item.state, { kind: 'held', makerId: smith.id, holderId: helper.id });
  const whole = cash();
  tradeFamilyRelics(broker);
  assert.equal(cash(), whole);
  assert.equal(relicsOf(helper).filter((r) => r.grade === '영웅').length, 1);
  assert.equal(G.npcs.flatMap(relicsOf).filter((r) => r.grade === '영웅').length, 1);
}

// 성격표 전부와 강한 짝사랑, 계약 상대의 원한. 재질이 바뀌어도 같은 사람·날이면 같은 물건이다.
{
  const presets: [Partial<Npc['tr']>, FamilyRelic['habit']][] = [
    [{ 자기보호: 98 }, 'cautious'], [{ 야망: 98 }, 'ambitious'], [{ 의리: 98 }, 'loyal'],
    [{ 의리: 2 }, 'unloyal'], [{ 인정: 98 }, 'kind'], [{ 사교성: 98 }, 'sociable'],
  ];
  const forms = new Set<string>();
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
    assert.deepEqual(relic.relation, { kind: 'love', targets: [loved.id] });
    forms.add(relic.form);
  }
  assert.equal(forms.size, 1);
  const { person } = setup(false);
  const teacher = teacherOf()!;
  person.school = { kind: 'bond', n: 3, since: 1 };
  person.thoughts!.push(thought('injury', teacher.id, 4), thought('brawl', teacher.id, 5));
  begin(person);
  const relic = finish(person)!;
  assert.equal(relic.grievance, 'contract');
  assert.deepEqual(relic.grudges, [teacher.id]);
  assert.deepEqual(relic.relation, { kind: 'grudge', targets: [teacher.id] });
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
console.log('온몸 바꾸기: 형편·거절·보호 대상·버릇·뒤틀림·가공·소유·수출·저장 확인');
