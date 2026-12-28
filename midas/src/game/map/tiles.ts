// 지도 칸의 종류와 설명.
// 나중에 Minifantasy 에셋을 붙일 때 "칸 종류 → 그림" 연결을 여기 번호로 한다.

export const WILD = 0; // 황무지
export const SOIL = 1; // 기름진 흙
export const FIELD = 2; // 밭
export const ROAD = 3; // 흙길
export const WALL = 4; // 벽
export const DOOR = 5; // 문
export const FLOOR = 6; // 실내 바닥
export const RIVER = 7; // 미다스 강
export const BANK = 8; // 강가
export const STALL = 9; // 장터 좌판
export const STONE = 10; // 보온석 더미
export const ROCK = 11; // 바위
export const TREE = 12; // 마른 나무
export const GRAVE = 13; // 무덤

export const HOME_FIELD = 14; // 주인공네 밭
export const WELL = 15;
export const FIELD_ROCK = 16, FIELD_WEEDS = 17, FIELD_STUMP = 18;
export const LAKE = 19; // 서쪽 호수 (강물과 달리 위험하지 않다)

/** 버려진 밭 잔해. 돌은 곡괭이, 그루터기는 도끼, 잡초는 낫으로 치운다(2026-12-27 사용자 결정, 스타듀밸리 방식. 괭이는 땅만 간다). 걷어내면 item이 하나(unit) 나온다 (rules/farming.ts applyFarm) */
export const fieldDebris: Partial<Record<number, { tool: string; action: string; hint: string; item: string; unit: string; cleared: string }>> = {
  [FIELD_ROCK]: { tool: 'pickaxe', action: '돌 깨기', hint: '곡괭이로 박힌 돌을 들어낼 수 있다.', item: 'stone', unit: '개', cleared: '박힌 돌을 들어냈다.' },
  [FIELD_WEEDS]: { tool: 'sickle', action: '풀 베기', hint: '낫으로 엉킨 잡초를 벨 수 있다.', item: 'fiberGrass', unit: '줌', cleared: '엉킨 잡초를 베어 냈다.' },
  [FIELD_STUMP]: { tool: 'axe', action: '뿌리 뽑기', hint: '도끼로 그루터기를 뿌리째 뽑아낼 수 있다.', item: 'wood', unit: '개', cleared: '그루터기를 뿌리째 뽑아냈다.' },
};

/** 칸 종류별 정보. d = 지도에서 눌렀을 때 보여줄 설명 */
interface TileInfo {
  g: string[]; // 글자 그림 (예전 글자 지도용, 지금은 안 씀)
  c: number[] | null; // 대표 색
  o: number; // 바깥(야외)인지
  d: string;
}

export const TD: TileInfo[] = [];
TD[WILD] = { g: ['.', '.', '.', '`', ',', '.'], c: [184, 146, 90], o: 1, d: '갈라진 황무지. 마법사의 흙이 닿지 않은 땅이다.' };
TD[SOIL] = { g: [',', '.', ',', "'", ',', ','], c: [86, 140, 58], o: 1, d: '마법사가 만든 기름진 흙. 황무지 땅과 달리 무엇이든 잘 자란다.' };
TD[FIELD] = { g: ['"'], c: [120, 190, 70], o: 1, d: '기름진 흙을 깐 밭. 곡식이 자란다.' };
TD[HOME_FIELD] = { g: ['='], c: [140, 95, 63], o: 1, d: '일굴 수 있는 밭. 괭이로 갈고 우물물을 준다.' };
for (const kind of [FIELD_ROCK, FIELD_WEEDS, FIELD_STUMP]) {
  TD[kind] = { ...TD[HOME_FIELD], d: '흙이 깔린 채 버려진 밭. ' + fieldDebris[kind]!.hint };
}
TD[WELL] = { g: ['○'], c: [116, 140, 152], o: 1, d: '돌우물. 곁에서 물뿌리개에 물을 받는다.' };
TD[ROAD] = { g: ['·'], c: [170, 150, 120], o: 1, d: '다져진 흙길.' };
TD[WALL] = { g: ['#'], c: [150, 120, 95], o: 0, d: '흙벽돌 벽.' };
TD[DOOR] = { g: ['+'], c: [200, 150, 80], o: 0, d: '' };
TD[FLOOR] = { g: ['.'], c: [95, 80, 65], o: 0, d: '' };
TD[RIVER] = { g: ['≈'], c: null, o: 1, d: '미다스 강. 끝도 없이 넓다. 정제하지 않은 강물은 상처에 닿는 순간 사람을 터뜨린다.' };
TD[LAKE] = { g: ['≈'], c: null, o: 1, d: '맑은 호수. 물결 아래로 작은 물고기들이 헤엄친다.' };
TD[BANK] = { g: [':'], c: [120, 100, 80], o: 1, d: '강가의 진흙. 강꾼들이 돌손을 담그는 자리.' };
TD[STALL] = { g: ['Π'], c: [215, 175, 95], o: 1, d: '장터 좌판.' };
TD[STONE] = { g: ['◆'], c: [210, 95, 60], o: 0, d: '보온석 더미. 볕을 먹어 두었다가 겨울밤에 내뿜는다.' };
TD[ROCK] = { g: ['^'], c: [150, 120, 85], o: 1, d: '메마른 바위.' };
TD[GRAVE] = { g: ['†'], c: [160, 160, 150], o: 1, d: '무덤. 마법사의 흙에 묻혔다.' };
TD[TREE] = { g: ['♣'], c: [120, 105, 90], o: 1, d: '말라 죽은 나무. 미다스 이전부터 서 있었다고 한다.' };
