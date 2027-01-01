// 외곽을 도는 주민들과 라그나 (2026-12-28 사용자 결정, docs/village-plan.md 5단계). 주민 파티는 마을 어른 전체에서 짠다 (2026-12-31 사용자 결정).
//
//   08:30  토벌대와 철의 기사 일행이 고른 다음, 주민 파티 하나(둘~넷)와 라그나(혼자)가 남은 의뢰에서 한 장씩 든다
//   닿으면·돌아설 때  crewTrip.ts. 숨이 끊어지면 정말 죽는다
//   18:00  이긴 품삯을 자리에 닿아 싸운 사람 수로 똑같이 나눈다. 죽은 사람 몫은 그 집에 간다. 나누고 남은 닢은 금고로 돌아간다
//
// 나갈 마음은 이미 있는 상태로만 정한다: 집이 위태롭거나(rules/hardship.ts), 야망에 함께 갈 사람과의 사이를 더한 것이 겁(자기보호)만큼은 되거나.
// 확률과 승률 조절은 없다. 주인공이 부를 때만 서민은 인연 0부터 겁과 상관없이 응하고, 고정 주민은 친한 사이부터 겁을 따진다.
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { KnightTrip, Npc } from '../core/types';
import { B, lordH, parentsH } from '../map/map';
import { P } from '../player/player';
import { hardUp } from '../rules/hardship';
import { FRIEND_BOND } from '../units/relations';
import { departCrew, fightThere, refundTrip, settleTrip } from './crewTrip';
import { addNpcLog } from './farmEconomy';
import { festivalOf } from './festival';
import { fieldTripOf } from './fieldTrips';
import { isBonded, isLessonDay } from './knightSchool';
import { getNpcRelScore } from './lifeStories';
import { gambleTurn, lonerOf } from './loner';
import { TRIP_HOME, TRIP_START } from './questParty';
import { payShare } from './questRewards';
import { fit } from './questTrip';

/** 처음부터 외곽을 돌던 사람 (docs/residents.md "외곽을 도는 사람") */
export const ROAMERS: ReadonlySet<string> = new Set(['모이라', '브루노', '아리안', '노라', '사이러스', '칼렙', '벨라', '엘로이즈', '브로디', '갈리아', '사무엘']);
/** 외곽을 도는 사람: 처음부터 돌던 이와, 한 번이라도 의뢰나 주인공을 따라 나갔다 온 이. 유물을 사고 지닌다 */
export const isRoamer = (n: Npc) => (ROAMERS.has(n.name) || !!n.roamed) && n.job !== '학생' && !n.outsider;
/** 자리를 비우지 못하는 사람: 연방이 앉힌 자리, 쓰러진 사람을 일으키는 의원, 저택에 숨어 사는 마법사, 아버지가 성 밖으로 내보내지 않는 셀린, 대신할 사람이 없는 학자 */
const STAYS = new Set(['영주', '경비대장', '교사', '의원', '마법사', '현자', '영주의 딸', '당주', '학자']);
const canLeaveForVenture = (n: Npc, forPlayer: boolean) => !n.outsider && !n.partyRole && !n.loner
  && (!n.home.visitor || (forPlayer && n.common === true)) && !STAYS.has(n.job) && n.home !== P.home && n.home !== parentsH;
/** 스스로 외곽에 나설 수 있는 마을 사람 */
export const canVenture = (n: Npc) => n.job !== '학생' && canLeaveForVenture(n, false);
/** 주인공은 숙소에 묵거나 집을 구하는 서민 이주민도 부를 수 있다 */
export const canRecruitVenture = (n: Npc, asClassmate = false) => (asClassmate || n.job !== '학생') && canLeaveForVenture(n, true);
/** 대열이 네 칸이다 */
const CREW_MAX = 4;
const DIED = '의뢰를 나갔다가';

/** 함께 갈 사람과의 사이가 tie일 때 겁을 누르고 나설 마음이 있나 */
export const daring = (n: Npc, tie = 0) => hardUp(n.home) || n.tr.야망 + tie >= n.tr.자기보호;

/** 그날 주인공이나 다른 일에 매였나 */
const engaged = (n: Npc, d: number) => !!n.follow || n.mateDay === d || n.ventureDay === d || isBonded(n) || !!fieldTripOf(n)
  || (!!n.school && !n.school.done && isLessonDay(d)) || (!!G.expedition && G.expedition.day === d && !G.expedition.done && G.expedition.members.includes(n.id))
  || !!n.fugitive || !!n.leaving || !!n.transforming || !!n.plead || G.artisanMood?.npcId === n.id;

/** 주인공이 반 친구나 주민을 부를 때 필요한 인연 */
export const requiredRecruitBond = (n: Npc) => n.common ? 0 : FRIEND_BOND;

/** 약속한 뒤에도 확인하는 몸과 의뢰 상태 */
export function ventureBlock(n: Npc): 'bound' | 'tired' | null {
  if (isBonded(n)) return 'bound';
  if (!fit(n) || fieldTripOf(n)) return 'tired';
  return null;
}

/** 주인공이 내일 같이 가자고 했을 때 거절하는 까닭. 응하면 null */
export function refusal(n: Npc): 'bound' | 'tired' | 'stranger' | 'afraid' | null {
  const block = ventureBlock(n);
  if (block) return block;
  const bond = n.bond ?? 0;
  if (bond < requiredRecruitBond(n)) return 'stranger';
  return n.common || daring(n, bond) ? null : 'afraid';
}

/** 오늘 나갈 주민 파티. 욕심이 겁을 가장 크게 누른 사람이 앞장서고, 그와 가까운 순서로 셋까지 붙는다 */
export function gatherCrew(d: number): Npc[] {
  const pool = G.npcs.filter((n) => canVenture(n) && fit(n) && !engaged(n, d));
  const lead = pool.filter((n) => daring(n)).sort((a, b) => (b.tr.야망 - b.tr.자기보호) - (a.tr.야망 - a.tr.자기보호) || a.id - b.id)[0];
  if (!lead) return [];
  const tie = (n: Npc) => getNpcRelScore(n, lead.id);
  // 받아 낼 값이 있는 상대 밑으로는 들어가지 않는다 (village/wants.ts)
  const others = pool.filter((n) => n !== lead && !(n.want?.kind === 'due' && n.want.who === lead.id) && daring(n, tie(n))).sort((a, b) => tie(b) - tie(a) || a.id - b.id);
  return others.length ? [lead, ...others.slice(0, CREW_MAX - 1)] : []; // 혼자서는 파티가 아니다
}

function depart(d: number, crew: readonly Npc[], salt: number): KnightTrip | null {
  const trip = crew.length ? departCrew(d, crew, salt, TRIP_HOME) : null;
  if (trip) for (const n of crew) if (!n.loner) n.roamed = true;
  return trip && { ...trip, home: TRIP_HOME, homes: crew.map((n) => B.indexOf(n.home)) };
}

/** 이긴 품삯을 싸운 사람 수로 똑같이 나눈다 */
function pay(trip: KnightTrip) {
  const fought = trip.fight?.crew ?? [], share = trip.result === 'won' && fought.length ? Math.floor(trip.pay / fought.length) : 0;
  for (const { id } of fought) {
    if (!share) break;
    payShare(id, trip.homes?.[trip.crew.indexOf(id)] ?? -1, share);
    const n = G.npcs.find((m) => m.id === id);
    if (n) addNpcLog(n, `의뢰 품삯 ${share}닢을 받았다`);
  }
  trip.pay -= share * fought.length;
  lordH.dailySpent = (lordH.dailySpent ?? 0) + share * fought.length;
  refundTrip(trip);
}

function step(trip: KnightTrip | null, d: number, t: number): KnightTrip | null {
  if (!trip) return null;
  if (trip.day !== d) { // 날을 건너뛴 판
    if (trip.pay) pay(trip);
    return null;
  }
  if (!trip.result && !trip.fight && t >= trip.arrive && t < trip.back) fightThere(trip, false);
  if (!trip.result && t >= trip.back) settleTrip(trip, () => DIED);
  if (trip.result && trip.pay && t >= TRIP_HOME) pay(trip);
  return trip;
}

/** 정시 사건 (village/events.ts timedEvents, 철의 기사 쪽 바로 뒤). d = 며칠째, t = 그날 몇 분째 */
export function ventureEvents(d: number, t: number) {
  G.crewTrip = step(G.crewTrip, d, t);
  G.loneTrip = step(G.loneTrip, d, t);
  gambleTurn(t);
  if (t !== TRIP_START || G.weather === '폭풍' || G.weather === '눈' || festivalOf(dayOf())) return;
  G.crewTrip ??= depart(d, gatherCrew(d), 8863);
  const loner = lonerOf();
  if (loner && fit(loner)) G.loneTrip ??= depart(d, [loner], 8867);
}
