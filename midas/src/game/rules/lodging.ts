// 정거장 숙소 방값 규칙 (순수 함수, 상태를 바꾸지 않는다).
// 묵는 사람은 마을 밖에서 온 사람뿐이다: 무역주 상인·기사·징세관·외지 헌터·점술사, 그리고 집 지을 돈이 없는 이주민.
// 마을 사람은 제 집이 있으니 묵지 않는다. 실제로 돈을 받고 재우는 일은 village/lodging.ts가 한다.

import { lot01 } from '../core/lot';

/** 하룻밤 방값 (한 사람, 닢) */
export const LODGE_NIGHT = 3;
/** 이주민 어른이 낮 품일(흙 나르기·밭 거들기)로 하루에 버는 닢. 방값보다 적어서 가진 돈이 조금씩 준다 */
export const LODGER_WAGE = 2;
/** 밤에 방을 잡는 외지인 직업. 상단 호위는 밤새 짐수레를 지키므로 묵지 않는다 */
export const LODGE_GUEST_JOBS = ['무역주 상인', '기사', '징세관', '헌터', '점술사'];

/** 영주 소유 빈집 한 채 값 (닢). 새로 짓는 값(construction.ts HOUSE_BUILD_COST 60)보다 싸다. 식구 지갑을 모아 낸다 */
export const LORD_HOUSE_PRICE = 24;

/** 이주민 식구가 처음 들고 오는 돈 (어른 한 사람, 닢). seed는 0..1 */
export const migrantPurse = (seed: number) => 4 + Math.floor(seed * 17);

/** 이주민이 오는 간격: 3~5일. 마을이 심심하다고 보는 날 수도 같은 식이다 (village/storyteller.ts) */
const SETTLER_GAP = 3;
export const settlerGap = (d: number) => SETTLER_GAP + Math.floor(lot01(d, SETTLER_GAP, 1753) * SETTLER_GAP);

/** 식구 전체가 오늘 밤 방값을 낼 수 있는가 */
export function canPayNight(purses: number[], fees: number[]) {
  const have = purses.reduce((a, b) => a + b, 0);
  const need = fees.reduce((a, b) => a + b, 0);
  return have >= need;
}
