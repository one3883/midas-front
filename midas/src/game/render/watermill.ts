// 방앗간 물레바퀴가 도는 빠르기. 그림과 자리는 render/manaTown.ts WHEEL이다.
import { WHEEL } from './manaTown';

/** 바람이 세서 물레바퀴와 날리는 잎이 빨라지는 날 */
export const windyMill = (weather: string) => weather === '바람' || weather === '폭풍';

/** 지금 보일 장 번호. 바람 센 날은 두 배 빨리 돈다 */
export const wheelFrame = (now: number, windy: boolean) => Math.floor(now / (windy ? 90 : 180)) % WHEEL.frames;
