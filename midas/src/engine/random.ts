// 무작위 도구 모음.
// 엔진 곳곳에서 Math.random을 직접 부르지 않고 여기 함수만 쓰게 한다.
// 나중에 "같은 씨앗이면 같은 세계"가 나오게 바꿀 때 이 파일만 고치면 된다.

/** min 이상 max 이하의 정수 하나 (양 끝 포함) */
export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** 배열에서 원소 하나를 무작위로 골라 돌려준다 */
export function pick<T>(items: T[]): T {
  const lastIndex = items.length - 1; // 번호는 0부터라 마지막 번호는 길이 - 1
  const index = randInt(0, lastIndex); // 0 ~ 마지막 번호 중 하나
  return items[index]; // 그 번호의 원소
}
