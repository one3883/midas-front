// 토벌대 말고 오늘 의뢰를 들고 나간 일행들: 철의 기사와 계약한 사람들(knightTrip.ts), 주민 파티와 라그나(venture.ts).
// 누가 나가 있는지만 읽는다. 일과표와 게시판이 무거운 전투 파일을 불러오지 않게 따로 둔다.
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { KnightTrip, Npc } from '../core/types';

export const fieldTrips = (day = dayOf()): KnightTrip[] => [G.knightTrip, G.crewTrip, G.loneTrip].filter((t): t is KnightTrip => t?.day === day);
/** 오늘 이 사람이 따라 나선 의뢰 */
export const fieldTripOf = (n: Npc): KnightTrip | undefined => fieldTrips().find((t) => t.crew.includes(n.id));
