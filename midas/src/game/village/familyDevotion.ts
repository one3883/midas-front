import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Building, FamilyRelic, Npc, WholePressure } from '../core/types';
import { B, I, bidA, houses, indoor, lordH, parentsH, roomSight, wizardH } from '../map/map';
import { P } from '../player/player';
import { isClara } from '../prologue/appearance';
import { DESPERATE_HUNGER, WASTING_HUNGER } from '../rules/hardship';
import { shownPlace } from '../rules/shownNames';
import { log, quietly } from '../ui/log';
import { canSee } from '../units/awareness';
import { isDowned } from '../units/body';
import { BREAK_DISTRESS } from '../units/coping';
import { family, mournDeath, removeNpc } from '../units/people';
import { addThought, distressOf, thoughtsAbout, THOUGHT_VALUES } from '../units/thoughts';
import { awareOf } from './awareness';
import { addChronicle, findHouseChronicle } from './chronicle';
import { beginTransform, DESPERATE_AGGRESSION, DESPERATE_CASH, DESPERATE_TWIST_CHANCE, twistNpc } from './economy';
import { addHouseLog } from './farmEconomy';
import { hasSchoolRoute, isBonded, SCHOOL_FEE, teacherOf } from './knightSchool';
import { ensureNpcRel, getNpcRelScore, REFUSAL_RELATION_LOSS, ROMANCE_COMMITMENT } from './lifeStories';
import { isPartyMember } from './questParty';
import { REPAY_THRESHOLD } from './repay';
import { rumor } from './rumor';
import { REVENGE_THRESHOLD } from './socialDrama';
import { isRoamer } from './venture';

const forms = ['sword', 'shield', 'bow'] as const;
const formNames: Record<FamilyRelic['form'], string> = { sword: '검', shield: '방패', bow: '활' };
const hardEnough = (h: Building) => h.hunger >= DESPERATE_HUNGER && h.money < DESPERATE_CASH;
const familyHouse = (h: Building) => h !== P.home && h !== parentsH && h !== lordH && h !== wizardH;

function participant(n: Npc): boolean {
  return familyHouse(n.home) && n !== G.culprit && !isClara(n) && !isPartyMember(n) && !n.loner &&
    !n.outsider && !n.home.visitor && !n.lodger && !n.fugitive && !n.leaving && !n.leavingWest && !n.scholar &&
    n.backDay === undefined && !isDowned(n.body) && !(n.jailedUntil && G.mins < n.jailedUntil);
}

const upperFolk = () => G.npcs.filter((m) => m.home === lordH || m.home === wizardH).map((m) => m.id);
/** 마을 사람이 아닌 이의 번호. 주민 번호와 -1(주인공)·-2(상대 없음)를 피한다 */
const MOTHER_ID = -100, NO_ONE = -101;
const feelings = (n: Npc, id: number, d: number) => thoughtsAbout(n.thoughts ?? [], id, d);

function harshTeacher(n: Npc, teacher: Npc | undefined, d: number): Npc | undefined {
  return teacher && isBonded(n) && feelings(n, teacher.id, d).sum <= REVENGE_THRESHOLD ? teacher : undefined;
}

function note(h: Building, spot: { x: number; y: number }, kind: string, text: string, heard: string, who: number[], causeId?: number) {
  const witnessed = awareOf(spot.x, spot.y, 'sight') === 'seen';
  const entry = addChronicle({ kind, text, who, houses: [h.id], witnessed, causeId });
  if (witnessed) quietly(() => log(text));
  else rumor(heard, h.id, heard === text ? entry.id : undefined); // 이름 없는 소문이 연대기의 이름까지 밝히지 않는다
  return entry;
}

function decidePressure(folk: Npc[], ready: Npc[], d: number): WholePressure | undefined {
  const proposals = ready.map((person) => {
    const pressers = folk.filter((n) => n !== person && n.tr.야망 > n.tr.의리)
      .sort((a, b) => (b.tr.야망 - b.tr.의리) - (a.tr.야망 - a.tr.의리) || lot01(a.id, person.id, d) - lot01(b.id, person.id, d));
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

/** 기존 궁여지책이 돈 뒤에 생각한다. 하던 일을 마친 사람만 자기 몸을 바꾼다. */
export function stepFamilyDevotion(d: number, reconsider: boolean) {
  if (!reconsider && !Object.keys(G.wholePressure).length) return;
  const teacher = teacherOf();
  for (const h of houses) {
    // 아직 팔지도 쥐지도 못한 유물이 있으면 그 값을 기다린다. 또 몰아붙이지 않는다
    if (!familyHouse(h) || !hardEnough(h) || G.familyRelics.some((r) => r.homeId === h.id && (r.state.kind === 'body' || r.state.kind === 'home'))) {
      delete G.wholePressure[h.id];
      continue;
    }
    const pressure: WholePressure | undefined = G.wholePressure[h.id];
    if (!pressure && !reconsider) continue;
    const folk = family(h).filter(participant);
    const stuckInContract = folk.filter((n) => !!harshTeacher(n, teacher, d));
    const hasRoute = folk.some((n) => !stuckInContract.includes(n) && hasSchoolRoute(n));
    const candidates = (hasRoute ? stuckInContract : folk).filter((n) =>
      !n.mat.startsWith('아직') && distressOf(n.thoughts, d) >= BREAK_DISTRESS);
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
      note(h, person, 'wholePressure', text, text, [person.id], findHouseChronicle(h.id, 'hunger')?.id);
      continue; // 기존 부탁·이웃 도움으로 형편을 바꿀 수 있다
    }
    if (pressure) pressure.hunger = h.hunger;
    if (!pressure || !person || pressure.refused || h.hunger < WASTING_HUNGER ||
        d - (pressure.since ?? d) < WASTING_HUNGER - DESPERATE_HUNGER ||
        !indoor(person.x, person.y) || bidA[I(person.x, person.y)] !== h.id || person.theft || person.carry ||
        person.carriedBy !== undefined || person.rescueId !== undefined ||
        folk.some((n) => n.transforming)) continue;

    const present = pressure.pressers.map((id) => folk.find((n) => n.id === id)).filter((n): n is Npc => !!n);
    const teacherId = harshTeacher(person, teacher, d)?.id;
    const primary = present[0] ?? (teacherId === undefined ? undefined : teacher);
    if (primary && person.tr.의리 + getNpcRelScore(person, primary.id) < person.tr.자기보호) {
      reject(person, primary, d);
      pressure.refused = true;
      continue;
    }
    beginTransform(person, hash01(person.id, d, G.gameSeed ?? 0) < DESPERATE_TWIST_CHANCE, false, { pressers: present.map((n) => n.id), teacherId });
    delete G.wholePressure[h.id];
  }
}

function habitOf(n: Npc, d: number): FamilyRelic['habit'] {
  const choices: { habit: FamilyRelic['habit']; score: number }[] = [
    { habit: 'cautious', score: n.tr.자기보호 }, { habit: 'ambitious', score: n.tr.야망 },
    { habit: 'loyal', score: n.tr.의리 }, { habit: 'unloyal', score: 100 - n.tr.의리 },
    { habit: 'kind', score: n.tr.인정 }, { habit: 'sociable', score: n.tr.사교성 },
  ];
  return choices.map((choice, i) => ({ ...choice, tie: hash01(n.id, d, i) }))
    .sort((a, b) => b.score - a.score || a.tie - b.tie)[0].habit;
}

function relationOf(n: Npc, grudges: number[], d: number): FamilyRelic['relation'] {
  const hated = grudges.filter((id) => feelings(n, id, d).sum <= REVENGE_THRESHOLD);
  if (hated.length) return { kind: 'grudge', targets: hated };
  const love = n.life?.romance;
  const loved = love && G.npcs.find((o) => o.id === love.partnerId);
  if (love && (love.stage === '호감' || love.stage === '연인') && loved &&
      Math.max(love.score, getNpcRelScore(n, loved.id)) >= ROMANCE_COMMITMENT &&
      (loved.life?.romance.partnerId !== n.id || loved.life.romance.stage === '결별')) {
    return { kind: 'love', targets: [loved.id] };
  }
  const helpers = [...new Set((n.thoughts ?? []).filter((t) => t.kind === 'helped').map((t) => t.targetId))]
    .filter((id) => feelings(n, id, d).helped >= REPAY_THRESHOLD);
  return helpers.length ? { kind: 'gratitude', targets: helpers } : undefined;
}

/** 성향·관계를 읽는 마지막 순간. 가공 뒤에는 원래 주민의 값이 바뀌어도 그대로다. */
export function finishWholeBody(n: Npc, tf: NonNullable<Npc['transforming']>, whole: NonNullable<NonNullable<Npc['transforming']>['wholeBody']>) {
  if (!G.npcs.includes(n) || isDowned(n.body)) return;
  const d = dayOf();
  if (tf.fail) {
    twistNpc(n, { wholeBody: true, aggr: hash01(d, n.id, G.gameSeed ?? 0) < DESPERATE_AGGRESSION });
    return;
  }

  const h = n.home;
  const kin = family(h).filter((m) => m !== n);
  const pressured = [...new Set([...whole.pressers, ...(whole.teacherId === undefined ? [] : [whole.teacherId])])];
  const grudges = pressured.length ? pressured : upperFolk();
  const grievance = whole.teacherId !== undefined ? (whole.pressers.length ? 'familyAndContract' : 'contract') :
    whole.pressers.length ? 'family' : 'blocked';
  const protectedKin = whole.pressers.length
    ? kin.filter((m) => !grudges.includes(m.id) && feelings(n, m.id, d).helped >= REPAY_THRESHOLD).map((m) => m.id)
    : [];
  const room = roomSight(n.x, n.y);
  const silentKin = kin.filter((m) => {
    const same = roomSight(m.x, m.y);
    return !grudges.includes(m.id) && !protectedKin.includes(m.id) && room.bid === same.bid && room.rect === same.rect && canSee(m, n);
  }).map((m) => m.id);
  const form = forms[Math.floor(hash01(G.gameSeed ?? 0, n.id, d) * forms.length)];
  const habit = habitOf(n, d);
  const relation = relationOf(n, grudges, d);
  const cause = findHouseChronicle(h.id, 'wholePressure', 'hunger')?.id;
  const entry = note(h, n, 'wholeBody',
    `${J(n.name, '이', '가')} 온몸을 바꾸고 그 자리에 멎었다.`,
    `${shownPlace(h.name)}에서 빛이 샜고, 그 뒤로 소식이 끊긴 식구가 있대.`,
    [n.id, ...pressured], cause);
  entry.vars = { habit, form, grievance, grudges: grudges.join(','), relation: relation?.kind ?? '' };
  G.familyRelics.push({
    origin: { id: n.id, name: n.name, day: d }, homeId: h.id, grade: '영웅', form, habit,
    relation, grudges, grievance, protectedKin, silentKin, causeId: entry.id,
    state: { kind: 'body', x: n.x, y: n.y, look: { id: n.id, age: n.age, job: n.job, hair: n.hair, skin: n.skin, cloth: n.cloth } },
  });
  // 전신이 그 자리에 남으므로 매장 대상 시신을 따로 만들지 않는다.
  h.money += n.purse ?? 0;
  n.purse = 0;
  removeNpc(n);
  mournDeath(n, entry.id);
}

function mayHold(n: Npc, relic: FamilyRelic): boolean {
  if (!isRoamer(n) || isDowned(n.body) || relic.grudges.includes(n.id)) return false;
  if (relic.habit !== 'unloyal' && relic.silentKin.includes(n.id)) return false; // 의리 없는 유물은 누가 쥐어도 힘을 낸다
  if (relic.protectedKin.length && !relic.protectedKin.includes(n.id)) return false;
  if (relic.relation?.kind === 'love' && !relic.relation.targets.includes(n.id)) return false;
  const arms = (['왼팔', '오른팔'] as const).filter((arm) => n.body[arm].hp > 0 && !n.body.trans?.[arm]);
  return relic.form === 'bow' ? arms.length === 2 : arms.length > 0;
}

/** 원한을 산 식구가 쥐려 들면 힘을 내지 않고 손을 다치게 한다. 한 사람이 한 번만 겪는다 */
function burnHands(relic: FamilyRelic, folk: Npc[]) {
  for (const n of folk) {
    if (!isRoamer(n) || isDowned(n.body) || !relic.grudges.includes(n.id) || relic.burned?.includes(n.id)) continue;
    const arm = (['오른팔', '왼팔'] as const).find((a) => n.body[a].hp > 1 && !n.body.trans?.[a]);
    if (!arm) continue;
    n.body[arm].hp--; // 가장 작은 상처 한 점
    (relic.burned ??= []).push(n.id);
  }
}

function assignHolder(relic: FamilyRelic) {
  if (relic.state.kind !== 'home') return;
  const h = B[relic.homeId];
  burnHands(relic, family(h));
  const holders = family(h).filter((n) => mayHold(n, relic) &&
    !G.familyRelics.some((item) => item.state.kind === 'held' && item.state.holderId === n.id));
  const holder = holders.sort((a, b) => b.tr.의리 - a.tr.의리 ||
    hash01(a.id, relic.origin.id, relic.origin.day) - hash01(b.id, relic.origin.id, relic.origin.day))[0];
  if (holder) relic.state = { kind: 'held', makerId: relic.state.makerId, holderId: holder.id };
}

/** 사무엘의 검: 게임이 시작하기 전에 어머니가 스스로 온몸을 바꿨다. 아무도 떠밀지 않았으니 원한은 윗사람에게 있다 (initVillage.ts) */
const SAMUEL = '사무엘';
export function addSamuelSword() {
  const n = G.npcs.find((m) => m.name === SAMUEL && isRoamer(m));
  if (!n) return;
  G.familyRelics.push({
    origin: { id: MOTHER_ID, name: `${SAMUEL}의 어머니`, day: 0 }, homeId: n.home.id, grade: '영웅', form: 'sword', habit: 'loyal',
    grudges: upperFolk(), grievance: 'blocked', protectedKin: [], silentKin: [],
    state: { kind: 'held', makerId: NO_ONE, holderId: n.id },
  });
}

export function craftFamilyRelics(smith: Npc) {
  for (const relic of G.familyRelics) {
    if (relic.state.kind !== 'body') continue;
    const h = B[relic.homeId];
    relic.state = { kind: 'home', makerId: smith.id };
    assignHolder(relic);
    const entry = note(h, smith, 'familyRelicMade',
      `대장장이가 온몸을 바꾼 ${relic.origin.name}의 몸을 영웅 유물 ${J(formNames[relic.form], '으로', '로')} 가공했다.`,
      `대장간에서 ${formNames[relic.form]} 하나를 내왔다더라.`, [smith.id, relic.origin.id], relic.causeId);
    relic.causeId = entry.id;
  }
}

export function tradeFamilyRelics(broker?: Npc) {
  for (const relic of G.familyRelics) {
    if (relic.state.kind === 'held') {
      const holderId = relic.state.holderId;
      if (G.npcs.some((n) => n.id === holderId)) continue;
      relic.state = { kind: 'home', makerId: relic.state.makerId };
    }
    assignHolder(relic);
    if (!broker || relic.state.kind !== 'home') continue;
    const h = B[relic.homeId];
    if (!family(h).length) continue; // 아무도 남지 않은 집의 유물은 그대로 남는다
    relic.state = { kind: 'sold', makerId: relic.state.makerId, brokerId: broker.id, day: dayOf() };
    h.money += SCHOOL_FEE;
    h.dailyEarned = (h.dailyEarned ?? 0) + SCHOOL_FEE;
    G.econStats.exported += SCHOOL_FEE;
    addHouseLog(h, `상단에 유물 수출 (+${SCHOOL_FEE}닢)`);
    note(h, broker, 'familyRelicSold',
      `${J(broker.name, '이', '가')} ${shownPlace(h.name)}의 유물을 무역주 상단에 팔아 ${SCHOOL_FEE}닢을 그 집에 건넸다.`,
      `무역주 상단이 유물 하나를 실어 갔대.`, [broker.id, relic.origin.id], relic.causeId);
  }
}
