import type { Person } from "./person";

/** 세계의 날짜. 1턴 = 1개월 */
export interface GameDate {
  year: number; // 미다스 연도
  month: number; // 1~12
}

/** 한 달 뒤의 날짜를 돌려준다 */
export function nextMonth(date: GameDate): GameDate {
  if (date.month === 12) {
    return { year: date.year + 1, month: 1 };
  }
  return { year: date.year, month: date.month + 1 };
}

/** 그 날짜 기준 인물의 나이 */
export function getAge(person: Person, date: GameDate): number {
  // 연습 문제: 지금은 연도만 빼서, 생일이 아직 안 지난 아이도 한 살 많게 나온다.
  // 생일이 아직 안 지났으면(태어난 달 > 지금 달) 1을 빼도록 고쳐 보세요.
  const age = date.year - person.birthYear;
  return age;
}
