// 등잔주 16가구(어른 43명 + 학생 16명 = 59명, 주인공 포함) 설계 표. 목수네와 의수상점은 people.ts가 따로 만든다.
// 지도 건물 매핑, 빈부 등급, 배정 밭 칸 수, 가축, 초기 자금·식량 일수를 한곳에서 관리한다.

import type { Building, Gender, LivestockKind, WealthTier } from '../core/types';

export interface AdultSpec {
  job: string;
  gender?: Gender;
  shift?: 'dawn' | 'day' | 'night';
  item?: string;
  culprit?: boolean;
  captain?: boolean;
}

export interface HouseholdSpec {
  /** 지도 건물 이름 (map.ts houses 배열의 building.name) */
  buildingName: string;
  /** 가구 별칭 */
  label: string;
  /** 가구 형편 등급 */
  tier: WealthTier;
  /** 배정할 경작지 칸 수 (0이면 밭 없음) */
  plotSize: number;
  /** 시작 자금 (닢) */
  initialMoney: number;
  /** 시작 곳간 식량 목표 일수 */
  foodDays: number;
  /** 보유 가축 수 */
  livestock: Partial<Record<LivestockKind, number>>;
  /** 어른 구성원 목록 */
  adults: AdultSpec[];
  /** 주인공 본인이 이 집의 학생(1명)인지 여부 */
  playerAsStudent?: boolean;
}

export const LIVESTOCK_LABELS: Record<LivestockKind, string> = {
  cow: '소',
  sheep: '양',
  chicken: '닭',
};

/** 16가구 정의 (어른 43명 + NPC 학생 15명 + 주인공 1명 = 59명) */
export const HOUSEHOLDS: HouseholdSpec[] = [
  {
    buildingName: '과수원지기 집',
    label: '대농 집',
    tier: '상',
    plotSize: 48,
    initialMoney: 45,
    foodDays: 8,
    livestock: {},
    adults: [{ job: '농부' }, { job: '농부' }, { job: '농부' }],
  },
  {
    buildingName: '주인공 집',
    label: '주인공이 얹혀사는 농가',
    tier: '중',
    plotSize: 24,
    initialMoney: 12,
    foodDays: 5,
    livestock: {},
    adults: [{ job: '농부' }, { job: '농부' }],
    playerAsStudent: true,
  },
  {
    buildingName: '농가',
    label: '방앗간 옆 농가',
    tier: '중',
    plotSize: 24,
    initialMoney: 16,
    foodDays: 5,
    livestock: {},
    adults: [{ job: '농부' }, { job: '농부' }, { job: '방앗간 일꾼' }],
  },
  {
    buildingName: '남문 농가',
    label: '개간농 집',
    tier: '중하',
    plotSize: 16,
    initialMoney: 14,
    foodDays: 5,
    livestock: {},
    adults: [{ job: '농부' }, { job: '농부' }, { job: '경비병', shift: 'day' }],
  },
  {
    buildingName: '강둑집',
    label: '강둑집',
    tier: '하',
    plotSize: 12,
    initialMoney: 6,
    foodDays: 5,
    livestock: {},
    adults: [{ job: '농부' }, { job: '농부' }, { job: '운반꾼' }],
  },
  {
    buildingName: '방앗간', // 가게 2층 살림방에 산다. 옛 재봉사 집은 영주 소유 빈집
    label: '방앗간 집',
    tier: '중상',
    plotSize: 12,
    initialMoney: 26,
    foodDays: 6,
    livestock: {},
    adults: [{ job: '방앗간 주인' }, { job: '농부' }],
  },
  {
    buildingName: '빵집', // 제빵사가 있는 여관 일가는 빵집 2층에 산다. 옛 남쪽 이층집은 영주 소유 빈집
    label: '남쪽 이층집 (여관 일가)',
    tier: '상',
    plotSize: 0,
    initialMoney: 38,
    foodDays: 7,
    // 마을 가축은 여관 일가가 축사 하나에 모아 기른다. 다른 집은 가축이 없다
    livestock: { cow: 3, sheep: 4, chicken: 6 },
    adults: [{ job: '여관 주인' }, { job: '조리사' }, { job: '제빵사' }],
  },
  {
    buildingName: '수레 공방',
    label: '장터 집',
    tier: '중상',
    plotSize: 0,
    initialMoney: 30,
    foodDays: 6,
    livestock: {},
    adults: [
      { job: '상인' },
      { job: '상인' },
      { job: '보온석 관리인', culprit: true },
    ],
  },
  {
    buildingName: '대장간', // 대장장이 일가는 대장간 2층 살림방에 산다(지하는 공방). 목수의 집에는 목수네 세 식구가 산다
    label: '대장간 집',
    tier: '중',
    plotSize: 12,
    initialMoney: 20,
    foodDays: 5,
    livestock: {},
    adults: [{ job: '대장장이' }, { job: '경비병', shift: 'night' }, { job: '농부' }],
  },
  {
    buildingName: '직물점', // 재봉사가 있는 집은 직물점 2층에 산다. 옛 골목 서쪽 집은 영주 소유 빈집
    label: '사냥·재봉 집',
    tier: '중',
    plotSize: 0,
    initialMoney: 18,
    foodDays: 5,
    livestock: {},
    adults: [{ job: '숲 사냥꾼' }, { job: '재봉사' }, { job: '운반꾼' }],
  },
  {
    buildingName: '의원', // 의원 일가는 의원 2층에 산다. 옛 약초꾼의 집은 영주 소유 빈집
    label: '의원 집',
    tier: '중하',
    plotSize: 0,
    initialMoney: 5000, // 약초를 날마다 사들인다 (2027-01-01 사용자 결정)
    foodDays: 5,
    livestock: {},
    adults: [{ job: '의원', gender: 'F' }, { job: '농사 품꾼' }],
  },
  {
    buildingName: '창고지기의 집',
    label: '흙꾼 집',
    tier: '하',
    plotSize: 0,
    initialMoney: 4,
    foodDays: 5,
    livestock: {},
    adults: [{ job: '흙꾼' }, { job: '흙꾼' }],
  },
  {
    buildingName: '골목 동쪽 집',
    label: '헌터 집',
    tier: '중',
    plotSize: 10,
    initialMoney: 22,
    foodDays: 5,
    livestock: {},
    adults: [{ job: '헌터', item: '바람통 팔찌' }, { job: '숲 사냥꾼' }, { job: '농부' }],
  },
  {
    buildingName: '마을 회관',
    label: '영주 집',
    tier: '최상',
    plotSize: 0,
    initialMoney: 280,
    foodDays: 10,
    livestock: {},
    adults: [{ job: '영주', gender: 'M' }, { job: '세금 실무자' }],
  },
  {
    buildingName: '철의 기사 집',
    label: '교사 집',
    tier: '중상',
    plotSize: 12,
    initialMoney: 24,
    foodDays: 6,
    livestock: {},
    adults: [{ job: '교사', gender: 'M' }, { job: '헌터' }, { job: '농부' }],
  },
  {
    buildingName: '경비 초소', // 정거장 숙소는 외지인 숙소가 되어 대장 식구는 초소에 산다
    label: '경비대장 집',
    tier: '중상',
    plotSize: 12,
    initialMoney: 26,
    foodDays: 6,
    livestock: {},
    adults: [{ job: '경비대장', captain: true }, { job: '농부' }, { job: '농부' }],
  },
];

/** 새 판에서 원래 주민 뒤에 더하는 어른들 (이름·성별·직업). 재질은 residentMats.ts. */
export const EXTRA_ADULTS: Readonly<Record<string, readonly (readonly [string, Gender, string])[]>> = {
  '창고지기의 집': [['오스카', 'M', '흙꾼'], ['창고지기네 테레사', 'F', '흙꾼'], ['에릭', 'M', '흙꾼'], ['밀라', 'F', '흙꾼']],
  '강둑집': [['토마스', 'M', '운반꾼'], ['로사', 'F', '운반꾼'], ['이반', 'M', '운반꾼']],
  '남문 농가': [['한나', 'F', '농부'], ['노아', 'M', '농부']],
  '농가': [['시몬', 'M', '농부'], ['릴리', 'F', '농부']],
  // 가게 집들에 얹혀살던 아홉은 여관 2층에 살며 밭으로 출근하는 농부다 (2026-12-31·2027-01-01 사용자 결정)
  '중앙 여관 2층': [['아델', 'F', '농부'], ['루카', 'M', '농부'], ['소피아', 'F', '농부'], ['닐', 'M', '농부'], ['베른', 'M', '농부'],
    ['엘사', 'F', '농부'], ['카일', 'M', '농부'], ['모나', 'F', '농부'], ['에단', 'M', '농부']],
};

/** 약초꾼의 집 네 사람 (village/oddHouse.ts). 형편은 강둑집과 같다 */
const ODD_HOME: HouseholdSpec = {
  buildingName: '약초꾼의 집', label: '약초꾼의 집', tier: '하', plotSize: 0, initialMoney: 6, foodDays: 5, livestock: {}, adults: [],
};

/** 여관 2층 살림. 농부 없는 집들의 밭(plotSize)을 맡아 출근해 부친다 (farmEconomy.ts initEconomy). 학생이 없고 initPeople이 돌지 않게 따로 둔다. 돈과 먹을 것은 가장 가난한 창고지기의 집과 같다 */
const INN_LOFT_HOME: HouseholdSpec = {
  buildingName: '중앙 여관 2층', label: '여관 2층 농부들', tier: '하', plotSize: 0, initialMoney: 4, foodDays: 5, livestock: {}, adults: [],
};

/** 만드는 차례. 성향과 겉모습이 번호에서 나오므로, 사는 집을 옮겨도 차례는 그대로 둔다 */
export const EXTRA_ORDER: readonly string[] = ['시몬', '릴리', '아델', '루카', '토마스', '로사', '이반', '베른', '한나', '노아', '오스카', '창고지기네 테레사', '에릭', '밀라', '에단', '모나', '카일', '소피아', '닐', '엘사'];

/** 이주민의 식구 수를 고를 때 참조하는 서민 살림집. 가게나 관사는 제외한다. */
export const SETTLER_HOUSEHOLDS = HOUSEHOLDS.filter((h) =>
  ['창고지기의 집', '강둑집', '남문 농가', '농가'].includes(h.buildingName),
);

const BY_NAME = new Map<string, HouseholdSpec>([...HOUSEHOLDS, INN_LOFT_HOME, ODD_HOME].map((h) => [h.buildingName, h]));

/** 건물에 연결된 16가구 정의를 돌려준다 (없으면 undefined) */
export function householdOf(b: Building | null | undefined): HouseholdSpec | undefined {
  return b ? BY_NAME.get(b.name) : undefined;
}

/** 가구의 가축 보유 현황을 짧은 문자열로 반환한다 */
export function livestockSummary(b: Building | null | undefined): string {
  const stock = b?.livestock;
  if (!stock) return '없음';
  const parts = (Object.keys(LIVESTOCK_LABELS) as LivestockKind[])
    .filter((k) => (stock[k] ?? 0) > 0)
    .map((k) => `${LIVESTOCK_LABELS[k]} ${stock[k]}`);
  return parts.length ? parts.join(', ') : '없음';
}
