// 방앗간 풍차 그림의 자리와 도는 빠르기. 그림은 생성기(scripts/build-walled-town.mjs MILL)가 구운 여덟 장 시트다.

/** 한 장 크기(px)와 그림 속 문 칸(칸). 생성기가 방앗간을 놓은 자리와 같아야 몸통과 날개가 겹친다 */
export const WINDMILL = { w: 88, h: 104, frames: 8, doorX: 5, doorY: 11 } as const;

/** 바람이 세서 날개가 빨리 도는 날 */
export const windyMill = (weather: string) => weather === '바람' || weather === '폭풍';

/** 지금 보일 장 번호. 보통 날은 에셋 견본과 같은 0.2초에 한 장, 바람 센 날은 0.1초 */
export const windmillFrame = (now: number, windy: boolean) => Math.floor(now / (windy ? 100 : 200)) % WINDMILL.frames;
