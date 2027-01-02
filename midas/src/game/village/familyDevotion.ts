import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Building, FamilyRelic, Npc, RelicSoul, RelicWhy, WholePressure } from '../core/types';
import { houses, indoor, lordH, parentsH, wizardH, insideHome } from '../map/map';
import { layAt, liftBody, lyingBodies } from '../player/bodyCarry';
import { P } from '../player/player';
import { isClara } from '../prologue/appearance';
import { armAccepts, COLD, rollArmRank } from '../rules/relicArms';
import { DIRE_HUNGER, HARD_HUNGER } from '../rules/hardship';
import { shownPlace } from '../rules/shownNames';
import { choose } from '../ui/choice';
import { log, quietly } from '../ui/log';
import { isDowned } from '../units/body';
import { BREAK_DISTRESS } from '../units/coping';
import { isCrafted } from '../units/crafted';
import { family, mournDeath, removeNpc } from '../units/people';
import { addThought, distressOf, PLAYER_ID, thoughtsAbout, THOUGHT_VALUES } from '../units/thoughts';
import { awareOf } from './awareness';
import { addChronicle, findHouseChronicle } from './chronicle';
import { beginTransform, DESPERATE_AGGRESSION, DESPERATE_CASH, twistNpc } from './economy';
import { addNpcLog } from './farmEconomy';
import { hasSchoolRoute, isBonded, teacherOf } from './knightSchool';
import { ensureNpcRel, getNpcRelScore, REFUSAL_RELATION_LOSS } from './lifeStories';
import { isPartyMember } from './questParty';
import { rumor } from './rumor';
import { REVENGE_THRESHOLD } from './socialDrama';
import { lostOnMyWatch } from './traces';
import { isRoamer } from './venture';

/** 마음먹고 나서 몸을 바꾸기까지의 날. 그 사이 돈·끼니·위로가 닿으면 그만둔다 */
const TALK_DAYS = 2;
/** 돈이 없거나, 굶었거나, 마음이 무너졌거나. 하나만 해당돼도 온몸을 바꾸려 든다 (2026-12-29 사용자 결정) */
const atEnd = (n: Npc, d: number, hungry: number) =>
  n.home.hunger >= hungry || n.home.money < DESPERATE_CASH || distressOf(n.thoughts, d) >= BREAK_DISTRESS;
const familyHouse = (h: Building) => h !== P.home && h !== parentsH && h !== lordH && h !== wizardH;

export function participant(n: Npc): boolean {
  return familyHouse(n.home) && n !== G.culprit && n.id !== P.tutorialMate?.id && !isClara(n) && !isPartyMember(n) && !n.loner &&
    !n.outsider && !n.home.visitor && !n.lodger && !n.fugitive && !n.leaving && !n.leavingWest && !n.scholar &&
    n.backDay === undefined && !isDowned(n.body) && !(n.jailedUntil && G.mins < n.jailedUntil);
}

/** 마을 회관과 마법사 저택 사람들. 떠민 사람이 없는 원한은 이들에게 간다 */
export const upperFolk = () => G.npcs.filter((m) => m.home === lordH || m.home === wizardH).map((m) => m.id);
/** 마을 사람이 아닌 이의 번호. 주민 번호와 -1(주인공)·-2(상대 없음)를 피한다 */
const MOTHER_ID = -100;
export const NO_ONE = -101;
const feelings = (n: Npc, id: number, d: number) => thoughtsAbout(n.thoughts ?? [], id, d);

function harshTeacher(n: Npc, teacher: Npc | undefined, d: number): Npc | undefined {
  return teacher && isBonded(n) && feelings(n, teacher.id, d).sum <= REVENGE_THRESHOLD ? teacher : undefined;
}

export function note(h: Building, spot: { x: number; y: number }, kind: string, text: string, heard: string | null, who: number[], causeId?: number) {
  const witnessed = awareOf(spot.x, spot.y, 'sight') === 'seen';
  const entry = addChronicle({ kind, text, who, houses: [h.id], witnessed, causeId });
  if (witnessed) quietly(() => log(text));
  else if (heard !== null) rumor(heard, h.id, heard === text ? entry.id : undefined); // 이름 없는 소문이 연대기의 이름까지 밝히지 않는다
  return entry;
}

/**
 * 온몸을 바꾸기로 마음먹은 사람인가. 바꾸기까지 이틀 동안, 그리고 바꾸는 동안 몸에서 빛이 난다 (2027-01-02 사용자 결정, render/render.ts).
 * 소문으로는 알리지 않는다. 끼니·돈·위로가 닿아 그만두거나 거절하면 꺼진다
 */
export function wholeGlow(n: Npc): boolean {
  const pressure = G.wholePressure[n.home.id];
  return !!n.transforming?.wholeBody || (pressure?.personId === n.id && !pressure.refused);
}

/** 마음먹은 사람을 지금 붙들고 있는 까닭. 말을 걸면 까닭에 맞는 도움을 고른다 (player/actions.ts openHouseholdHelp) */
export function wholeReasons(n: Npc, d = dayOf()) {
  const mind = distressOf(n.thoughts, d) >= BREAK_DISTRESS;
  // 유물이 된 식구를 뒤따르려는 사람은 돈이나 끼니로 붙들지 못한다 (stepFollowing)
  if (G.wholePressure[n.home.id]?.after !== undefined) return { money: false, hunger: false, mind };
  return { money: n.home.money < DESPERATE_CASH, hunger: n.home.hunger >= HARD_HUNGER, mind };
}

/**
 * 주인공의 도움이 닿았다. 남은 까닭이 없으면 그 자리에서 그만두고 빛이 꺼진다. 끼니는 저녁을 먹은 뒤 stepFamilyDevotion이 본다.
 * soothed: 맞는 위로를 받아 오늘은 마음을 접는다. 괴로움이 그대로면 밤 11시에 다시 마음먹을 수 있고, 그때부터 또 이틀이다
 */
export function easeWhole(n: Npc, soothed = false): boolean {
  if (!wholeGlow(n) || n.transforming) return false;
  const pressure = G.wholePressure[n.home.id], d = dayOf(), left = wholeReasons(n, d);
  if (soothed) pressure.soothed = d;
  if (left.money || left.hunger || (left.mind && pressure.soothed !== d)) return false;
  delete G.wholePressure[n.home.id];
  return true;
}

/** 이 사람을 떠밀 식구들. 욕심이 의리보다 큰 사람이고, 앞사람이 가장 세게 떠민다 */
const pressingKin = (person: Npc, folk: Npc[], d: number) => folk.filter((n) => n !== person && n.tr.야망 > n.tr.의리)
  .sort((a, b) => (b.tr.야망 - b.tr.의리) - (a.tr.야망 - a.tr.의리) || lot01(a.id, person.id, d) - lot01(b.id, person.id, d));

/** 떠밀리면 거절할 사람인가 */
const wouldRefuse = (person: Npc, presser: Npc) => person.tr.의리 + getNpcRelScore(person, presser.id) < person.tr.자기보호;

function decidePressure(folk: Npc[], ready: Npc[], d: number): WholePressure | undefined {
  const proposals = ready.map((person) => {
    const pressers = pressingKin(person, folk, d);
    const primary = pressers[0];
    const score = person.tr.의리 + (primary ? getNpcRelScore(person, primary.id) : 0);
    return { person, pressers: pressers.map((n) => n.id), score, pushed: Number(!!primary) };
  });
  const seed = G.gameSeed ?? 0;
  proposals.sort((a, b) => b.pushed - a.pushed || b.score - a.score || hash01(a.person.id, d, seed) - hash01(b.person.id, d, seed));
  const chosen = proposals[0];
  return chosen && { personId: chosen.person.id, pressers: chosen.pressers };
}

function reject(person: Npc, presser: Npc, d: number) {
  const [strength, days] = THOUGHT_VALUES.refused;
  const rel = ensureNpcRel(person, presser.id, presser.name);
  if (rel) rel.score = Math.max(-100, rel.score - REFUSAL_RELATION_LOSS);
  person.thoughts = addThought(person.thoughts ?? [], { kind: 'refused', targetId: presser.id, day: d, expires: d + days, strength });
}

/** 온몸을 바꾼 식구를 아직 슬퍼하고 있으면 그 유물 (가공했든 팔았든 같다) */
const lostKin = (n: Npc, d: number) => G.familyRelics.find((r) => r.deathId !== undefined && r.homeId === n.home.id &&
  n.thoughts?.some((t) => t.kind === 'grief' && t.causeId === r.deathId && t.expires > d));

/**
 * 식구가 유물이 된 것을 보고, 떠미는 사람이 없어도 뒤따르려는가.
 * 괴롭고 배울 길도 없는 사람 가운데 그 식구를 향한 마음이 제 몸 아끼는 마음보다 큰 사람뿐이다.
 * (떠밀린 사람이 거절하는 셈과 같은 식이다. 새 숫자는 없다)
 */
function followsKin(n: Npc, d: number, teacher: Npc | undefined): FamilyRelic | undefined {
  if (isCrafted(n) || n.mat.startsWith('아직') || distressOf(n.thoughts, d) < BREAK_DISTRESS) return undefined;
  if (hasSchoolRoute(n) && !harshTeacher(n, teacher, d)) return undefined;
  const lost = lostKin(n, d);
  return lost && n.tr.의리 + getNpcRelScore(n, lost.origin.id) >= n.tr.자기보호 ? lost : undefined;
}

/** 집에서 온몸을 바꾸기 시작할 수 있는 처지인가 */
export const readyAtHome = (n: Npc, folk: Npc[]) => indoor(n.x, n.y) && insideHome(n.home, n.x, n.y) && !n.theft && !n.carry &&
  n.carriedBy === undefined && n.rescueId === undefined && !folk.some((m) => m.transforming);

/** 이야기꾼이 부를 때 (village/storyBeat.ts): 온몸을 바꿀 수 있는 몸이고, 지금 집에 있나 */
export const couldBeWhole = (n: Npc, folk: Npc[]) => participant(n) && !isCrafted(n) && !n.mat.startsWith('아직') && readyAtHome(n, folk);
/** 이 사람을 떠민 식구들. 떠밀어도 거절할 사람이면 스스로 한 일이다 */
export function pressersOf(n: Npc, folk: Npc[], d: number): number[] {
  const kin = pressingKin(n, folk.filter(participant), d);
  return kin.length && !wouldRefuse(n, kin[0]) ? kin.map((m) => m.id) : [];
}

/** 온몸을 바꾸는 집은 마을에서 하루에 한 집이다. 겹친 집은 다음 날로 미룬다 (2026-12-29 사용자 결정) */
const homeTurn = (h: Building, d: number) => G.teller?.home?.day !== d || G.teller.home.id === h.id;

/** 뒤따르려는 사람을 살핀다. 이 집에서 그런 마음이 오가면 true (굶주림 쪽 압박은 보지 않는다) */
function stepFollowing(h: Building, d: number, reconsider: boolean, teacher: Npc | undefined): boolean {
  const pressure = G.wholePressure[h.id];
  if (pressure && pressure.after === undefined) return false;
  if (!pressure && !reconsider) return false;
  const folk = family(h).filter(participant);
  if (pressure) {
    const person = folk.find((n) => n.id === pressure.personId);
    if (!person || !followsKin(person, d, teacher) || h.hunger < (pressure.hunger ?? 0)) { // 돈·끼니·위로가 닿으면 그만둔다
      delete G.wholePressure[h.id];
      return false;
    }
    pressure.hunger = h.hunger;
    if (d - (pressure.since ?? d) < TALK_DAYS || !readyAtHome(person, folk) || !homeTurn(h, d)) return true;
    // 충격받은 식구가 함께 뒤따른다 (2026-12-29 사용자 결정)
    for (const n of folk.filter((m) => readyAtHome(m, []) && followsKin(m, d, teacher))) beginTransform(n, false, { pressers: [], teacherId: harshTeacher(n, teacher, d)?.id });
    delete G.wholePressure[h.id];
    return true;
  }
  if (folk.some((n) => n.transforming?.wholeBody)) return false;
  const next = folk.flatMap((n) => { const lost = followsKin(n, d, teacher); return lost ? [{ n, lost }] : []; })
    .sort((a, b) => distressOf(b.n.thoughts, d) - distressOf(a.n.thoughts, d) || lot01(a.n.id, d, 1) - lot01(b.n.id, d, 1))[0];
  if (!next) return false;
  G.wholePressure[h.id] = { personId: next.n.id, pressers: [], hunger: h.hunger, since: d, after: next.lost.origin.id };
  const text = `${shownPlace(h.name)}에서 식구 하나가 유물이 됐잖아. 남은 사람이 저도 온몸을 바꾸겠다고 했대.`;
  note(h, next.n, 'wholePressure', text, null, [next.n.id], next.lost.deathId);
  return true;
}

/** 기존 궁여지책이 돈 뒤에 생각한다. 하던 일을 마친 사람만 자기 몸을 바꾼다. */
export function stepFamilyDevotion(d: number, reconsider: boolean) {
  if (!reconsider && !Object.keys(G.wholePressure).length) return;
  const teacher = teacherOf();
  // 오래 기다린 집부터 본다
  const since = (h: Building) => G.wholePressure[h.id]?.since ?? Infinity;
  for (const h of [...houses].sort((a, b) => (since(a) < since(b) ? -1 : since(a) > since(b) ? 1 : 0))) {
    if (familyHouse(h) && stepFollowing(h, d, reconsider, teacher)) continue;
    // 아직 팔지도 쥐지도 못한 유물이 있으면 그 값을 기다린다. 또 몰아붙이지 않는다. 스스로 뒤따르는 것은 위에서 본다
    if (!familyHouse(h) || G.familyRelics.some((r) => (r.state.kind === 'body' && r.homeId === h.id) || (r.state.kind === 'home' && (r.state.homeId ?? r.homeId) === h.id))) {
      delete G.wholePressure[h.id];
      continue;
    }
    const pressure: WholePressure | undefined = G.wholePressure[h.id];
    if (!pressure && !reconsider) continue;
    const folk = family(h).filter(participant);
    const stuckInContract = folk.filter((n) => !!harshTeacher(n, teacher, d));
    const hasRoute = folk.some((n) => !stuckInContract.includes(n) && hasSchoolRoute(n));
    const candidates = (hasRoute ? stuckInContract : folk).filter((n) =>
      !isCrafted(n) && !n.mat.startsWith('아직') && atEnd(n, d, HARD_HUNGER));
    let person = pressure && candidates.find((n) => n.id === pressure.personId);
    if (pressure && (!person || h.hunger < (pressure.hunger ?? h.hunger))) {
      delete G.wholePressure[h.id];
      continue;
    }
    if (!pressure && reconsider) {
      if (folk.some((n) => n.transforming?.wholeBody)) continue;
      const chosen = decidePressure(folk, candidates, d);
      if (!chosen) continue;
      chosen.hunger = h.hunger;
      chosen.since = d;
      G.wholePressure[h.id] = chosen;
      person = candidates.find((n) => n.id === chosen.personId)!;
      const text = `${shownPlace(h.name)}에서 끼니를 잇지 못해 온몸을 바꾸자는 말까지 나왔대.`;
      note(h, person, 'wholePressure', text, null, [person.id], findHouseChronicle(h.id, 'hunger')?.id);
      continue; // 기존 부탁·이웃 도움으로 형편을 바꿀 수 있다
    }
    if (pressure) pressure.hunger = h.hunger;
    if (!pressure || !person || pressure.refused || !atEnd(person, d, DIRE_HUNGER) ||
        d - (pressure.since ?? d) < TALK_DAYS ||
        !readyAtHome(person, folk) || !homeTurn(h, d)) continue;

    const present = pressure.pressers.map((id) => folk.find((n) => n.id === id)).filter((n): n is Npc => !!n);
    const teacherId = harshTeacher(person, teacher, d)?.id;
    const primary = present[0] ?? (teacherId === undefined ? undefined : teacher);
    if (primary && wouldRefuse(person, primary)) {
      reject(person, primary, d);
      pressure.refused = true;
      continue;
    }
    beginTransform(person, false, { pressers: present.map((n) => n.id), teacherId });
    delete G.wholePressure[h.id];
  }
}

/** 원한이 깊으면 원한, 아니면 가장 두드러진 성격 */
function habitOf(n: Npc, d: number, relation: FamilyRelic['relation']): FamilyRelic['habit'] {
  if (relation?.kind === 'grudge') return 'grudge';
  const choices: { habit: FamilyRelic['habit']; score: number }[] = [
    { habit: 'cautious', score: n.tr.자기보호 }, { habit: 'ambitious', score: n.tr.야망 },
    { habit: 'loyal', score: n.tr.의리 },
  ];
  return choices.map((choice, i) => ({ ...choice, tie: hash01(n.id, d, i) }))
    .sort((a, b) => b.score - a.score || a.tie - b.tie)[0].habit;
}

function relationOf(n: Npc, grudges: number[], d: number): FamilyRelic['relation'] {
  const hated = grudges.filter((id) => feelings(n, id, d).sum <= REVENGE_THRESHOLD);
  return hated.length ? { kind: 'grudge', targets: hated } : undefined;
}

type Whole = NonNullable<NonNullable<Npc['transforming']>['wholeBody']>;
/** 몸을 바꾸는 순간의 성격과 관계. 떠민 사람이 있으면 그 사람들, 없으면 윗사람들이 원한을 산다 */
function lastSelf(n: Npc, whole: Whole | undefined, d: number) {
  const pressured = [...new Set([...(whole?.pressers ?? []), ...(whole?.teacherId === undefined ? [] : [whole.teacherId])])];
  const grudges = pressured.length ? pressured : upperFolk();
  const relation = relationOf(n, grudges, d);
  return { pressured, grudges, relation, habit: habitOf(n, d, relation) };
}
/** 뒤틀리는 사람의 버릇. 온몸을 바꾼 사람과 같은 규칙이다 (economy.ts twistNpc) */
export function twistedSoul(n: Npc, whole?: Whole): RelicSoul {
  const { habit, relation, grudges } = lastSelf(n, whole, dayOf());
  return { habit, ...(relation && { hates: relation.targets }), refuses: grudges };
}

/** 성향·관계를 읽는 마지막 순간. 가공 뒤에는 원래 주민의 값이 바뀌어도 그대로다. */
export function finishWholeBody(n: Npc, tf: NonNullable<Npc['transforming']>, whole: Whole) {
  if (!G.npcs.includes(n) || isDowned(n.body)) return;
  const d = dayOf();
  if (tf.fail) {
    twistNpc(n, { wholeBody: true, whole, aggr: hash01(d, n.id, G.gameSeed ?? 0) < DESPERATE_AGGRESSION });
    return;
  }

  const h = n.home;
  const kin = family(h).filter((m) => m !== n);
  const { pressured, grudges, relation, habit } = lastSelf(n, whole, d);
  const grievance = whole.teacherId !== undefined ? (whole.pressers.length ? 'familyAndContract' : 'contract') :
    whole.pressers.length ? 'family' : 'blocked';
  const cause = findHouseChronicle(h.id, 'wholePressure', 'hunger')?.id;
  const pressers = kin.filter((m) => whole.pressers.includes(m.id)).map((m) => m.name);
  const after = lostKin(n, d)?.origin.name;
  const why: RelicWhy = { name: n.name, job: n.job, house: h.name, day: d, hunger: h.hunger, ...(h.money < DESPERATE_CASH && { money: h.money }),
    ...(pressers.length && { pressers }), ...(whole.teacherId !== undefined && { contract: true as const }), ...(after && { after }) };
  const entry = note(h, n, 'wholeBody',
    `${J(n.name, '이', '가')} 온몸을 바꾸고 그 자리에 멎었다.`,
    `${shownPlace(h.name)}에서 빛이 샜고, 그 뒤로 소식이 끊긴 식구가 있대.`,
    [n.id, ...pressured], cause);
  entry.vars = { habit, grievance, grudges: grudges.join(','), relation: relation?.kind ?? '' };
  G.familyRelics.push({
    origin: { id: n.id, name: n.name, day: d }, homeId: h.id, grade: '영웅', habit, why,
    relation, grudges, grievance, deathId: entry.id, causeId: entry.id,
    state: { kind: 'body', x: n.x, y: n.y, look: { id: n.id, age: n.age, job: n.job, hair: n.hair, skin: n.skin, cloth: n.cloth } },
  });
  // 전신이 그 자리에 남으므로 매장 대상 시신을 따로 만들지 않는다.
  h.money += n.purse ?? 0;
  n.purse = 0;
  removeNpc(n);
  mournDeath(n, entry.id);
}

/**
 * 주인공을 따라나선 사람이 싸우다 온몸을 바쳤다 (2027-01-02 사용자 결정, combat/rowDuel.ts applyRow). 고정 인물도 정말 죽는다.
 * 몸은 주인공 것으로 그 자리에 놓인다. 들지 않으면 그대로 남아 나중에 찾으러 갈 수 있다. 버릇은 늘 헌신이고, 윗사람들의 손만 거부한다.
 */
export function devoteCompanion(n: Npc): FamilyRelic {
  const d = dayOf(), h = n.home;
  const text = `${J(n.name, '이', '가')} 온몸을 바꾸고 그 자리에 멎었다.`;
  removeNpc(n);
  const entry = addChronicle({ kind: 'wholeBody', text, who: [n.id], houses: [h.id], witnessed: true });
  log(text);
  const relic: FamilyRelic = {
    origin: { id: n.id, name: n.name, day: d }, homeId: h.id, grade: '영웅', habit: 'loyal', grudges: upperFolk(), grievance: 'blocked', causeId: entry.id,
    why: { name: n.name, job: n.job, house: h.name, day: d, hunger: h.hunger, beside: true, ...(h.money < DESPERATE_CASH && { money: h.money }) },
    state: { kind: 'raw', at: G.mins, owner: PLAYER_ID },
  };
  G.familyRelics.push(relic);
  layAt(relic, n);
  mournDeath(n, entry.id);
  lostOnMyWatch(n);
  return relic;
}
/** 이긴 자리에서 그 몸을 바로 들지 고른다 */
export function offerBody(r: FamilyRelic) {
  choose(`${r.origin.name}의 굳은 몸.`, [
    { label: '가져간다', fn: () => { if (lyingBodies().some((b) => b.r === r)) liftBody(r); } },
    { label: '두고 간다', fn: () => {} },
  ], '나레이션');
}

/** 원한을 산 식구가 유물 무기를 쥐려 들면 힘을 내지 않고 손을 다치게 한다. 한 사람이 한 번만 겪는다 */
export function burnHands(relic: FamilyRelic, folk: Npc[]) {
  const { gear } = relic;
  if (!gear) return;
  for (const n of folk) {
    if (!isRoamer(n) || isDowned(n.body) || armAccepts(gear, n.id) || relic.burned?.includes(n.id)) continue;
    const arm = (['오른팔', '왼팔'] as const).find((a) => n.body[a].hp > 1 && !n.body.trans?.[a]);
    if (!arm) continue;
    n.body[arm].hp--; // 가장 작은 상처 한 점
    (relic.burned ??= []).push(n.id);
    addNpcLog(n, COLD);
  }
}

/** 사무엘의 검: 게임이 시작하기 전에 어머니가 스스로 온몸을 바꿨다. 아무도 떠밀지 않았으니 원한은 윗사람에게 있다 (initVillage.ts) */
const SAMUEL = '사무엘';
export function addSamuelSword() {
  const n = G.npcs.find((m) => m.name === SAMUEL && isRoamer(m));
  if (!n) return;
  G.familyRelics.push({
    origin: { id: MOTHER_ID, name: `${SAMUEL}의 어머니`, day: 0 }, homeId: n.home.id, grade: '영웅', habit: 'loyal', grudges: upperFolk(), grievance: 'blocked',
    gear: { key: `arm:body:${MOTHER_ID}`, of: 'longsword', grade: '영웅', rank: rollArmRank('영웅', MOTHER_ID, 0), soul: { habit: 'loyal', refuses: upperFolk() } },
    state: { kind: 'held', makerId: NO_ONE, holderId: n.id },
  });
}
