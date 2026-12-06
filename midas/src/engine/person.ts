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
  "가렌", "고드윈", "기데온", "다미안", "도리안", "라파엘", "레온", "로데릭", "로완", "루시안",
  "루카스", "마르코", "발렌", "브람", "세드릭", "소렌", "알릭", "에단", "오스윈", "테오",
  "토빈", "트리스탄", "페린", "하란", "휴고", "카엘", "카시안", "줄리안", "사이러스", "아르덴",
  "그레타", "나디아", "노라", "다프네", "레나", "로라", "로잘린", "루시아", "리디아", "리라",
  "마렌", "메이브", "미라", "밀라", "베라", "세린", "셀린", "실비아", "아델", "아리아",
  "아린", "아이리스", "엘라", "엘레나", "이사벨", "이솔데", "클라라", "타린", "프레야", "헬레나",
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
