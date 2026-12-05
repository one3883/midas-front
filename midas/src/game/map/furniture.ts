// 가구 배치. 이 파일도 import되는 순간 한 번 실행된다.
// 침대 위치(beds)는 사람들이 잠자러 가는 자리이자 플레이어 시작 위치라서, 사람보다 먼저 놓아야 한다.

import { I, W, H, familyHouse, offset, guardH, hideout, houses, pillarH, school } from './map';

/** 칸마다 가구 종류 (0 = 없음) */
export const furn = new Uint8Array(W * H);

export const F_BED = 1;
export const F_STOVE = 2;
export const F_TABLE = 3;
export const F_DESK = 4;
export const F_BIGBED = 5;
export const F_RACK = 6;
export const F_COT = 7;
export const F_SHELF = 8;
export const F_CHAIR = 9;

/** 집마다 이불 색 */
const BLANKETS = [[150, 60, 50], [60, 90, 140], [90, 120, 60], [140, 110, 60], [110, 70, 120], [60, 110, 110], [150, 120, 90], [100, 100, 100], [130, 80, 60], [80, 60, 90]];

// 흙벽돌 집: 위쪽 두 칸에 침대, 그다음 화로, 식탁
houses.forEach((h, k) => {
  const f = h.floors.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  h.beds = [f[0], f[1]];
  furn[I(...f[0])] = F_BED;
  furn[I(...f[1])] = F_BED;
  furn[I(...f[2])] = F_STOVE;
  furn[I(...f[3])] = F_TABLE;
  h.blanket = BLANKETS[k];
});

// 광장 서쪽 집의 작업대, 책상, 식탁과 잠자리. 가운데 한 줄은 출입 통로다.
for (const dy of [-7,-4,-1]) {
  for (const dx of [-4,1]) furn[I(...offset(familyHouse.door, dx, dy))] = F_COT;
}
for (const [x,y,item] of [[-2,-8,F_TABLE],[3,-8,F_STOVE],[-2,-5,F_TABLE],[3,-5,F_SHELF],[-2,-2,F_DESK],[3,-2,F_DESK]]) {
  furn[I(...offset(familyHouse.door,x,y))] = item;
}

// 버려진 움막 (프롤로그 6장 숨을 곳): 거적 하나
hideout.beds = [offset(hideout.door, 0, -2)];
furn[I(...offset(hideout.door, 0, -2))] = F_COT;
hideout.blanket = [90, 80, 60];

// 기둥의 집
pillarH.beds = [offset(pillarH.door, -3, -4), offset(pillarH.door, -2, -4)];
for (const [x, y] of pillarH.beds) furn[I(x, y)] = F_BIGBED;
furn[I(...offset(pillarH.door, -3, -1))] = F_STOVE;
furn[I(...offset(pillarH.door, 0, -3))] = F_TABLE;
furn[I(...offset(pillarH.door, 1, -3))] = F_TABLE;
furn[I(...offset(pillarH.door, -1, -3))] = F_CHAIR;
furn[I(...offset(pillarH.door, 2, -3))] = F_CHAIR;
furn[I(...offset(pillarH.door, 3, -4))] = F_SHELF;
furn[I(...offset(pillarH.door, 3, -3))] = F_SHELF;
pillarH.blanket = [70, 140, 80];

// 학교: 책상 여섯
school.desks = [];
for (const dy of [-2, -1]) {
  for (const dx of [-2, 0, 2]) {
    const pos = offset(school.door, dx, dy);
    furn[I(...pos)] = F_DESK;
    school.desks.push(pos);
  }
}
furn[I(...offset(school.door, 0, -3))] = F_TABLE;
furn[I(...offset(school.door, 3, -3))] = F_SHELF;

// 경비 초소
furn[I(...offset(guardH.door, -1, -3))] = F_RACK;
furn[I(...offset(guardH.door, 1, -2))] = F_COT;
guardH.beds = [offset(guardH.door, 1, -2)];

/** 가구를 눌렀을 때 설명 */
export const FURN_D: Record<number, string> = {
  1: '침대. 이 집 식구가 잠드는 자리.',
  2: '보온석 화로. 겨울밤마다 돌을 넣어 추위를 버틴다.',
  3: '식탁.',
  4: '학생 책상. 손끝 감각을 익히는 아이들이 앉는다.',
  5: '기둥의 큰 침대.',
  6: '경비대 창걸이.',
  7: '경비병의 간이 침상.',
  8: '선반.',
  9: '의자.',
};
