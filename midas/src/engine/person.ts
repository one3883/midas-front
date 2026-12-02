import { pick, randInt } from "./random";

// 성향 5종 (worldbuilding.md 부록). 0~100.
export interface Personality {
  indoctrination: number; // 세뇌도
  conscience: number; // 양심
  survival: number; // 생존 본능
  ambition: number; // 야망
  bond: number; // 유대
}

export interface Person {
  id: number;
  name: string;
  birthYear: number; // 미다스 연도
  birthMonth: number; // 1~12
  personality: Personality;
  alive: boolean;
}

const NAMES = [
  "하윤",
  "도겸",
  "서린",
  "무진",
  "가람",
  "이솔",
  "태오",
  "연우",
  "비아",
  "노을",
  "청하",
  "석우",
  "단비",
  "한결",
  "마루",
  "여름",
  "승준",
  "나연",
  "태완",
  "효주",
];

let nextId = 1;

export function createPerson(birthYear: number): Person {
  return {
    id: nextId++,
    name: pick(NAMES),
    birthYear,
    birthMonth: randInt(1, 12),
    personality: {
      indoctrination: randInt(0, 100),
      conscience: randInt(0, 100),
      survival: randInt(0, 100),
      ambition: randInt(0, 100),
      bond: randInt(0, 100),
    },
    alive: true,
  };
}
