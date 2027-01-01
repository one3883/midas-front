// 철의 기사의 2단계 수업 (2026-12-28 사용자 결정, docs/knight-school-request.md 2단계).
//
//   가르치는 사람  한 번에 한 사람이고 처음에는 철의 기사다. 죽거나 마을에 없으면 수업도 없고, 연방이 새 교사를 보내면 다시 연다 (2027-01-01 사용자 결정, vacancies.ts)
//   배우는 길 셋   war  기사 재질(불·강철·전기·폭약)은 형편과 상관없이 무료
//                 paid 집 돈 500닢을 철의 기사 집에 낸다. 그만두게 되어도 돌려받지 못한다
//                 bond 노예계약. 돈은 없지만 스스로 계산이 선 사람(units/residentMats.ts plan). 다 배운 뒤에도 매여 있다
//   수업          이틀에 하루 8~14시. 그날 낮에 둘 다 학교 안에 있으면 한 번으로 치고, 120번이면 2단계다
//
// 누가 배우는지는 재질·집 돈·재질표·성향만 보고 정하고 난수를 쓰지 않는다. 배우는 사람을 늘리려고 수업료나 날 수를 만지지 않는다.
// 계약한 사람과 철의 기사의 의뢰 싸움은 knightTrip.ts. 파일 맨 바깥에서는 다른 모듈의 값을 읽지 않는다 (comingOfAge.ts와 서로 부른다)

import { J } from '../core/korean';
import { G } from '../core/state';
import { calOf, dayOf } from '../core/time';
import type { KnightTrip, Npc, Plan, Pos, Schooling } from '../core/types';
import { B, I, VISIT, bidA, houses, lordH, school } from '../map/map';
import { P, pMonster } from '../player/player';
import { plainMat } from '../rules/materials';
import { log } from '../ui/log';
import { isDowned, lostParts } from '../units/body';
import { family, syncFighterBody } from '../units/people';
import { residentMat } from '../units/residentMats';
import { awareOf } from './awareness';
import { addChronicle } from './chronicle';
import { fieldTripOf } from './fieldTrips';
import { WAR } from './judgment';
import { addLifeEvent, recordMutualAction } from './lifeStories';
import { TRIP_START, isPartyMember } from './questParty';
import { emitWitnessedRumor } from './rumor';
import { thankTeacher } from './traces';

export const SCHOOL_FEE = 500, LESSONS = 120;
const LESSON_FROM = 8, LESSON_TO = 14;
/** 새로 배울 사람이 정해지는 때 (그날 몇 분째) */
const SIGN_UP_AT = 7 * 60;
/** 연방이 앉힌 자리. 이 사람들은 돈을 내거나 계약하지 않는다 */
const FEDERAL = new Set(['영주', '세금 실무자', '경비대장', '교사', '기사']);

export const isLessonDay = (d: number) => d % 2 === 1;
export const isWarMat = (mat: string | undefined) => !!mat && WAR.some(([m]) => m === plainMat(mat));
const trained = (n: Npc) => /\([23]단계\)/.test(n.mat);
/** 2단계를 가르치는 사람. 마을에 없으면 undefined */
export const teacherOf = (): Npc | undefined => G.npcs.find((n) => n.job === '교사' && !n.outsider);
/** 글에 적는 이름. 새로 임명된 교사는 제 이름으로 부른다 */
export const teacherLabel = () => { const n = teacherOf(); return n?.filled ? n.name : '철의 기사'; };
export const isBonded = (n: Npc) => n.school?.kind === 'bond';

/** 배울 수 있는 처지인가 (어느 길이든) */
function ready(n: Npc): boolean {
  return n.age >= 20 && fit(n);
}
/** 나이만 빼고 본다. 심판을 마친 열아홉은 해가 바뀌면 배운다 */
function fit(n: Npc): boolean {
  return !n.school && !trained(n) && !n.mat.startsWith('아직') && !FEDERAL.has(n.job) &&
    !n.outsider && !isPartyMember(n) && !n.fugitive && !n.leaving && !n.nomad && !n.scholar && !n.roadRole && !n.transforming &&
    n.backDay === undefined && !(n.jailedUntil && G.mins < n.jailedUntil) && !isDowned(n.body) &&
    !(n.plannedClassmate && P.story === 'ch6');
}
/** 돈을 내거나 계약하려면 마을에 집이 있고 그 집이 굶지 않아야 한다. 마을 회관 돈은 금고라 쓰지 못한다 */
const settled = (n: Npc) => n.home !== VISIT && n.home !== lordH && !n.lodger && n.home.hunger === 0;

/** 돈을 내면 배울 수 있지만 다른 길은 없는 사람. 바라는 것이 여기서 나온다 (village/wants.ts) */
export const canStudyForPay = (n: Npc) => !!teacherOf() && ready(n) && !isWarMat(n.mat) && n.home !== VISIT && n.home !== lordH && !n.lodger;
/** 낼 수 있는 돈: 제가 모은 돈과 집 돈 */
const means = (n: Npc) => (n.purse ?? 0) + n.home.money;

/** 스스로 계산이 선 사람. 표에 적힌 재질 그대로일 때만 본다 */
const reckons = (n: Npc) => {
  const spec = residentMat(n.name);
  return !!spec?.plan && spec.mat === plainMat(n.mat);
};

/** 굶주림에서 벗어난 뒤에도 실제로 지원할 길이 있는 사람인가 */
export function hasSchoolRoute(n: Npc): boolean {
  if (trained(n) || FEDERAL.has(n.job)) return true;
  if (!teacherOf()) return false;
  if (n.school) return true;
  if (!fit(n)) return false;
  return isWarMat(n.mat) || means(n) >= SCHOOL_FEE || (reckons(n) && !lostParts(n.body).length);
}

/** 배우기 시작한다. 주인공이 못 본 일은 소문으로만 남는다 */
export function joinSchool(n: Npc, kind: Schooling['kind']) {
  const teacher = teacherOf();
  if (!teacher) return;
  if (kind === 'paid') {
    const own = Math.min(SCHOOL_FEE, n.purse ?? 0); // 제가 모은 돈부터 낸다
    if (own) n.purse! -= own;
    n.home.money -= SCHOOL_FEE - own;
    n.home.dailySpent = (n.home.dailySpent ?? 0) + SCHOOL_FEE - own;
    earn(teacher, SCHOOL_FEE);
  }
  n.school = { kind, n: 0, since: dayOf() };
  const text = {
    war: `${J(n.name, '이', '가')} 기사 재질이라 무상 학교에서 2단계를 배우기 시작했다.`,
    paid: `${J(n.name, '이', '가')} ${SCHOOL_FEE}닢을 내고 무상 학교에서 2단계를 배우기 시작했다.`,
    bond: `${J(n.name, '이', '가')} 돈 대신 몸을 걸고 ${J(teacherLabel(), '과', '와')} 계약했다. 불구가 되거나 죽을 때까지 따라다녀야 한다.`,
  }[kind];
  note(n, kind === 'bond' ? 'bondSigned' : 'schoolJoined', text, {
    war: `${J(n.name, '이', '가')} ${teacherLabel()}한테 2단계를 배운대. 기사 재질은 공짜라잖아.`,
    paid: `${n.name}네가 500닢을 냈대. 2단계를 배운다나 봐.`,
    bond: `${J(n.name, '이', '가')} ${teacherLabel()}하고 계약했대. 죽을 때까지 끌려다닌다던데.`,
  }[kind], teacher);
}

const earn = (teacher: Npc, coins: number) => {
  teacher.home.money += coins;
  teacher.home.dailyEarned = (teacher.home.dailyEarned ?? 0) + coins;
};

function note(n: Npc, kind: string, text: string, said: string, other?: Npc) {
  addLifeEvent(n, text, 'school');
  addChronicle({ kind, text, who: other ? [n.id, other.id] : [n.id], houses: [B.indexOf(n.home)] });
  if (n.home === P.home || awareOf(n.x, n.y, 'sight') === 'seen') log(text);
  else emitWitnessedRumor({ x: n.x, y: n.y, topic: 'other', actorId: n.id, houseIdx: B.indexOf(n.home), seedIds: family(n.home).map((m) => m.id), t: said });
}

/** 다 배웠다. 기사 재질은 기사가 되고, 나머지는 하던 일 그대로다. 계약은 끝나지 않는다 */
function graduate(n: Npc) {
  const { kind } = n.school!, teacher = teacherOf();
  if (kind !== 'paid' && teacher) thankTeacher(n, teacher.id);
  n.mat = `${n.mat} (2단계)`;
  if (kind === 'war') {
    n.job = '기사';
    if (G.students.includes(n)) {
      n.lookJob = '학생';
      n.adultPath = calOf(dayOf()).year;
    }
    syncFighterBody(n);
  }
  if (kind === 'bond') n.school!.done = true;
  else delete n.school;
  const text = kind === 'war' ? `${J(n.name, '이', '가')} 2단계를 익히고 기사가 되었다.` : `${J(n.name, '이', '가')} 2단계를 익혔다.`;
  note(n, 'schoolDone', text, kind === 'war' ? `${J(n.name, '이', '가')} 2단계를 떼고 기사가 됐대.` : `${J(n.name, '이', '가')} 2단계를 뗐대.`);
}

/** 계약이나 수업이 끝나는 때: 가르칠 사람이 없어졌거나, 계약한 사람이 팔다리를 잃었다. 죽은 사람은 G.npcs에서 빠지며 함께 끝난다 */
export function settleSchool() {
  const teacher = teacherOf();
  for (const n of G.npcs) {
    if (!n.school) continue;
    const maimed = isBonded(n) && lostParts(n.body).length > 0;
    if (teacher && !maimed) continue;
    const bond = isBonded(n);
    delete n.school;
    const text = bond ? `${n.name}의 계약이 끝났다. ${maimed ? '더는 싸울 수 없는 몸이다.' : '가르칠 사람이 없다.'}` : `가르칠 사람이 없어 ${n.name}의 2단계 수업이 끊겼다.`;
    note(n, bond ? 'bondEnded' : 'schoolStopped', text, bond ? `${J(n.name, '이', '가')} 계약에서 풀려났대.` : `${n.name}네 2단계 수업이 끊겼대.`);
  }
  if (P.school && !teacher) {
    delete P.school;
    log('가르칠 사람이 없다. 2단계 수업은 여기서 끊겼다. 낸 돈은 돌아오지 않는다.');
  }
}

function signUp() {
  if (!teacherOf()) return;
  for (const n of G.npcs) if (isWarMat(n.mat) && ready(n)) joinSchool(n, 'war');
  for (const h of houses) {
    const folk = family(h).filter((n) => ready(n) && settled(n) && !isWarMat(n.mat));
    if (!folk.length) continue;
    const payers = folk.filter((n) => means(n) >= SCHOOL_FEE);
    if (payers.length) {
      if (family(h).some((n) => n.school?.kind === 'paid')) continue; // 한 집에서 한 번에 한 사람
      const keen = (n: Npc) => (n.want?.kind === 'lesson' ? 1 : 0); // 오래 바라 온 사람이 먼저다
      const chosen = payers.sort((a, b) => keen(b) - keen(a) || (b.purse ?? 0) - (a.purse ?? 0) || b.tr.야망 - a.tr.야망 || a.id - b.id)[0];
      const fromHouse = SCHOOL_FEE > (chosen.purse ?? 0);
      joinSchool(chosen, 'paid');
      // 집 돈이 들어갔으면 같은 것을 바라던 식구는 제 차례를 빼앗긴 셈이다
      if (fromHouse) for (const n of folk) if (n !== chosen && keen(n)) recordMutualAction(chosen, n, {
        aText: `집 돈으로 ${n.name}보다 먼저 2단계를 배우러 갔다.`,
        bText: `집 돈은 ${chosen.name}의 수업료로 나갔다.`,
        tag: 'want', deltaA: -2, deltaB: -5,
      });
    } else for (const n of folk) if (reckons(n) && !lostParts(n.body).length) joinSchool(n, 'bond');
  }
}

const inSchool = (u: { x: number; y: number }) => bidA[I(u.x, u.y)] === school.id;

function teach(d: number) {
  const teacher = teacherOf();
  if (!teacher || !inSchool(teacher)) return;
  for (const n of G.npcs) {
    const s = n.school;
    if (!s || s.done || s.lastDay === d || !inSchool(n)) continue;
    s.lastDay = d;
    if (++s.n >= LESSONS) graduate(n);
  }
  const mine = P.school;
  if (!mine || mine.lastDay === d || P.gone || pMonster() || !inSchool(P)) return;
  mine.lastDay = d;
  if (++mine.n < LESSONS) return log(`${teacherLabel()}의 수업을 들었다. (${mine.n}/${LESSONS})`);
  delete P.school;
  P.stage = 2;
  P.title = '2단계 수료';
  log('마지막 수업이 끝났다. 2단계를 익혔다. 이제 1단계로 굳힌 부위를 되돌릴 수 있다.');
}

/** 매 턴 (world.ts, comingOfAgeTurn 앞). d = 며칠째, t = 그날 몇 분째 */
export function schoolTurn(d: number, t: number) {
  if (t % 60 === 0) settleSchool();
  if (t === SIGN_UP_AT) signUp();
  if (isLessonDay(d) && t >= LESSON_FROM * 60 && t < LESSON_TO * 60) teach(d);
}

/** 수업 날 낮의 일과 (units/schedule.ts plan). 하던 일보다 앞선다 */
export function lessonPlanFor(n: Npc, h: number): Plan | null {
  if ((!n.school || n.school.done) && n.job !== '교사') return null;
  if (!isLessonDay(dayOf()) || h < LESSON_FROM || h >= LESSON_TO) return null;
  if (n.job === '교사') return P.school || G.npcs.some((m) => m.school && !m.school.done) ? { key: 'teach', label: '학생들에게 2단계를 가르친다', zone: 'tdesk' } : null;
  return teacherOf() ? { key: 'study', label: '무상 학교에서 2단계를 배운다', zone: 'desk' } : null;
}

// ───────── 계약한 사람들의 의뢰 길 (고르기·싸움·품삯은 knightTrip.ts) ─────────

/** 철의 기사와 계약한 사람들이 오늘 나간 의뢰. 없으면 null */
export const knightTripToday = (): KnightTrip | null => (G.knightTrip?.day === dayOf() ? G.knightTrip : null);
/** 돌아오는 때 (그날 몇 분째). 하루 안에 다녀올 수 있으면 간다: 그날이 끝나는 자정 */
export const BOND_HOME = 24 * 60;
/** 오늘 의뢰를 따라 나선 사람의 일과 (주민 파티와 라그나도 같다). 집에 닿아 쉬는 것까지 그날 밤 일과다 */
export function bondPlanFor(n: Npc, h: number): Plan | null {
  const trip = fieldTripOf(n);
  if (!trip || h < TRIP_START / 60 || h * 60 >= (trip.home ?? BOND_HOME)) return null;
  if (h * 60 >= trip.back || trip.result) return { key: 'bondBack', label: '의뢰를 마치고 돌아온다', zone: n.loner ? 'inn' : 'home' };
  return h * 60 < trip.arrive ? { key: 'bondOut', label: '의뢰를 들고 남서쪽으로 걸어간다', zone: 'bondField' } : { key: 'bondFight', label: trip.fight?.crew.some((c) => c.id === n.id) ? '의뢰받은 자리에서 싸우고 있다' : '의뢰받은 자리에 서 있다', zone: 'bondField' };
}
/** 의뢰 자리에서 서는 칸 */
export const bondSpotOf = (n: Npc): Pos[] => {
  const trip = fieldTripOf(n), k = trip ? trip.crew.indexOf(n.id) : -1;
  return trip?.spots[k] ? [trip.spots[k]] : n.home.floors;
};
/** 지금 수업이나 의뢰에 매여 품일을 맡지 못하는가 (village/farmEconomy.ts) */
export const boundNow = (n: Npc, h: number) => !!bondPlanFor(n, h) || !!lessonPlanFor(n, h);

// ───────── 주인공 ─────────

/** 주인공이 돈을 내고 배울 수 없는 까닭. 배울 수 있으면 null */
export function cannotLearn(): string | null {
  if (pMonster()) return '뒤틀린 몸으로는 배울 수 없다';
  if (P.stage >= 2) return '이미 2단계를 익혔다';
  if (P.school) return `이미 배우고 있다. ${LESSONS - P.school.n}번 남았다`;
  if (!P.mat) return '심판을 받은 뒤에 배운다';
  return G.money < SCHOOL_FEE ? '돈이 모자란다' : null;
}
export function payToLearn(): boolean {
  const teacher = teacherOf();
  if (!teacher || cannotLearn()) return false;
  G.money -= SCHOOL_FEE;
  earn(teacher, SCHOOL_FEE);
  P.school = { n: 0 };
  log(`${teacherLabel()}에게 ${SCHOOL_FEE}닢을 냈다. 이틀에 하루, 아침 8시부터 낮 2시 사이에 학교로 가면 된다.`);
  return true;
}
/** [목표] 창의 서브 목표 (ui/objective.ts) */
export function schoolObjective(): { title: string; next: string; detail: string } | null {
  if (!P.school || P.gone) return null;
  const d = dayOf(), today = isLessonDay(d) && P.school.lastDay !== d && G.mins % 1440 < LESSON_TO * 60;
  return {
    title: '2단계 배우기',
    next: `무상 학교에서 수업 ${LESSONS - P.school.n}번 더 듣기 (${P.school.n}/${LESSONS})`,
    detail: `수업은 이틀에 하루 ${LESSON_FROM}시부터 ${LESSON_TO}시까지다. 다음 수업은 ${today ? '오늘' : isLessonDay(d) ? '모레' : '내일'}이다.`,
  };
}
