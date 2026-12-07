// 지도 스크립트가 함께 비워 두는 자리. scripts/compact-village.mjs가 건물을 옮기며 남긴 축사 터(7×6)와
// 나무꾼 집 묵은 밭 자리다. 게임은 이 자리에 축사(village/livestock.ts)와 버려진 밭(map/map.ts)을 세운다.
// [x0, y0, x1, y1] (끝 칸 포함)
export const BARN_LOTS = [
  [108, 149, 114, 154], // 주인공 집
  [179, 132, 185, 137], // 마을 회관
  [159, 72, 165, 77], // 남쪽 이층집
  [160, 187, 166, 192], // 과수원지기 집
  [212, 141, 218, 146], // 재봉사 집
  [144, 190, 150, 195], // 농가
  [203, 175, 209, 180], // 골목 서쪽 집
  [172, 194, 178, 199], // 남문 농가
];
export const HIDEOUT_FALLOW = [184, 181, 200, 196];
/** (x, y)가 비워 둔 자리 둘레 margin칸 안인가 */
export const inReserve = (x, y, margin = 0) => [...BARN_LOTS, HIDEOUT_FALLOW]
  .some(([x0, y0, x1, y1]) => x >= x0 - margin && x <= x1 + margin && y >= y0 - margin && y <= y1 + margin);
