// 학교 닭장 규칙 (2026-12-28 사용자 결정: 놀이터를 없애고 학생들이 닭을 기른다). 자리는 map/townProps.ts, 그림은 render/schoolHens.ts.
// 닭은 보이기만 한다. 달걀이 나오지 않고 저장되지 않으며, 여관 일가의 가축(village/livestock.ts)과 상관없다.

/** 닭이 마당에 나와 있는 시각. 비·폭풍·눈이 오면 닭장에서 나오지 않는다 */
export const hensOut = (hour: number, weather: string) => hour >= 6.5 && hour < 18.5 && !['비', '폭풍', '눈'].includes(weather);
/** 모이 당번: 학교가 끝난 뒤 두 시간(걸어가는 시간까지), 사흘에 한 번씩 돌아온다 */
const DUTY_EVERY = 3;
export const onHenDuty = (id: number, day: number, hour: number, weather: string) =>
  hour >= 14 && hour < 16 && (((id + day) % DUTY_EVERY) + DUTY_EVERY) % DUTY_EVERY === 0 && hensOut(hour, weather);
