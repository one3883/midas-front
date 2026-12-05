// 난수 도구.
//
// 난수가 두 종류다.
// - rnd(): 씨앗(412)이 정해진 난수. 지도·마을 사람·이름이 매번 똑같이 나오게 한다.
//   ※ 부르는 순서가 바뀌면 지도와 이름이 달라진다. 게임 시작 순서는 main.ts에 모아 두었다.
// - Math.random(): 매번 달라지는 난수. 사건과 전투에 쓴다.

/** 씨앗 하나로 0~1 사이 수를 계속 뽑아 주는 함수를 만든다 (mulberry32 알고리즘) */
export function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 씨앗이 정해진 난수 */
export const rnd = mulberry32(412);

/** 0 ~ n-1 정수 (씨앗 난수) */
export const R = (n: number) => Math.floor(rnd() * n);

/** 배열에서 하나 고르기 (씨앗 난수) */
export const pick = <T>(a: readonly T[]): T => a[R(a.length)];

export let eventRandom: () => number = Math.random;
export function seedEvents(seed: number) {
  eventRandom = mulberry32(seed);
}

/** 확률 p로 true (매번 다른 난수) */
export const chance = (p: number) => eventRandom() < p;

/** 배열에서 하나 고르기 (매번 다른 난수) */
export const rpick = <T>(a: readonly T[]): T => a[Math.floor(eventRandom() * a.length)];

/** a 이상 b 이하 정수 (매번 다른 난수) */
export const rint = (a: number, b: number) => a + Math.floor(eventRandom() * (b - a + 1));
