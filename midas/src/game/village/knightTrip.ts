// 철의 기사가 계약한 사람들을 데리고 나가는 의뢰 (2026-12-28 사용자 결정, docs/knight-school-request.md 3단계).
//
//   08:30  수업이 없는 날, 철의 기사와 계약한 사람이 하나라도 성하면 게시판의 의뢰 하나를 들고 나선다 (셋까지)
//          토벌대나 주인공이 맡은 것, 걸어서 하루 안에 못 다녀올 자리는 뺀다. 쉬운 것을 골라 주지 않는다
//   닿으면  그 자리에 실제로 온 사람만 싸운다. 대열 전투를 날짜와 자리로 만든 시드로 한 번 끝까지 돌린다
//   돌아설 때  숨이 끊어진 사람은 정말 죽는다. 철의 기사도 같다 (죽지 않는 것은 토벌대 네 사람뿐이다). 산 사람은 잃은 만큼 다친다
//   자정  이긴 품삯은 모두 철의 기사 집으로 간다. 철의 기사는 다리가 하나라 걸음이 반이고, 저녁 6시까지는 어느 자리도
//          다녀오지 못한다. 그래서 돌아오는 때를 토벌대와 달리 그날이 끝나는 자정으로 잡는다. 졌거나 허탕이면 돌아설 때 영주 금고로 돌아간다
//
// 고르기·싸움·결과 옮기기는 주민 파티와 함께 쓰는 crewTrip.ts에 있다. 난수는 날짜 해시와 판의 시드뿐이다.
// 걷는 일과는 knightSchool.ts bondPlanFor (일과표가 무거운 전투 파일을 불러오지 않게 나눴다).
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { J } from '../core/korean';
import { houses, lordH } from '../map/map';
import { departCrew, fightThere, refundTrip, settleTrip, simulateCrew } from './crewTrip';
import { festivalOf } from './festival';
import { BOND_HOME, isBonded, isLessonDay, knightTripToday, teacherLabel, teacherOf } from './knightSchool';
import { TRIP_START } from './questParty';
import { fit } from './questTrip';
import { blame } from './traces';
import { resentShirker, shirks } from './wants';

/** 함께 나가는 계약한 사람 수 (대열이 네 칸이라 철의 기사와 셋) */
const MATES = 3;

/** 숨이 끊어진 까닭. `노라가 ○○ 죽었다`에 들어간다 */
const DIED = () => `${J(teacherLabel(), '을', '를')} 따라 의뢰를 나갔다가`, KNIGHT_DIED = '의뢰를 나갔다가';

export const simulateKnightBattle = simulateCrew;

function setOut(d: number) {
  const knight = teacherOf();
  if (!knight || isLessonDay(d) || G.weather === '폭풍' || G.weather === '눈' || festivalOf(d) || !fit(knight)) return;
  const able = G.npcs.filter((n) => isBonded(n) && fit(n)), hiding = able.filter((n) => shirks(n, knight, d));
  const mates = able.filter((n) => !hiding.includes(n))
    .map((n) => ({ n, k: lot01(d, n.id, 8839) })).sort((a, b) => a.k - b.k).slice(0, MATES).map(({ n }) => n);
  for (const n of hiding) resentShirker(n, [knight, ...mates], d);
  if (!mates.length) return; // 혼자서는 나가지 않는다
  G.knightTrip = departCrew(d, [knight, ...mates], 8837, BOND_HOME);
}

/** 이긴 품삯은 모두 철의 기사 집 몫이다. 노예계약이라 배우는 쪽은 받지 않는다 */
function pay() {
  const trip = G.knightTrip!;
  if (trip.result !== 'won' || !trip.pay) return;
  const home = teacherOf()?.home ?? houses.find((h) => h.name === '철의 기사 집')!; // 철의 기사가 그 싸움에서 죽었어도 그 집 몫이다
  home.money += trip.pay;
  home.dailyEarned = (home.dailyEarned ?? 0) + trip.pay;
  lordH.dailySpent = (lordH.dailySpent ?? 0) + trip.pay;
  trip.pay = 0;
  // 다치고도 한 닢 못 받은 사람은 철의 기사를 탓한다
  const knight = teacherOf();
  if (!knight) return;
  for (const c of trip.fight?.crew ?? []) {
    const n = c.after > 0 && c.after < c.from ? G.npcs.find((m) => m.id === c.id) : undefined;
    if (n && isBonded(n)) blame(n, knight.id);
  }
}

/** 정시 사건 (village/events.ts timedEvents, 토벌대 바로 뒤). d = 며칠째, t = 그날 몇 분째 */
export function knightTripEvents(d: number, t: number) {
  const old = G.knightTrip;
  if (old && d !== old.day) {
    if (old.result === 'won') pay();
    else if (old.pay) refundTrip(old); // 날을 건너뛴 판
    G.knightTrip = null;
  }
  if (t === TRIP_START && !G.knightTrip) setOut(d);
  const trip = knightTripToday();
  if (!trip) return;
  if (!trip.result && !trip.fight && t >= trip.arrive && t < trip.back) fightThere(trip, true);
  if (!trip.result && t >= trip.back) settleTrip(trip, (n) => (n.job === '교사' ? KNIGHT_DIED : DIED()));
}
