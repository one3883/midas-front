// 침실: 살림방 오른쪽에 칸막이를 두고 덧붙인 방 (사람마다 침대 하나). 새 마을 옮기기 3단계.
// 지도 새기기(scripts/place-mana-town.mjs), 그림(render/manaRooms.ts), 잠자리(map/furniture.ts)가 모두 이 자료를 읽는다.
// 칸은 방 안에서 센 칸이다. 침실은 다섯 칸 너비라 침대 둘이 나란히 서고, 다섯 줄마다 한 쌍씩 아래로 놓인다. 쌍과 쌍 사이 한 줄은 다니는 길이다.

export interface HomeWing {
  /** 본채 바닥의 오른쪽 끝 칸과 맨 윗줄 */
  edge: number; top: number;
  /** 바닥 줄 수와 방 네모 높이 */
  rows: number; h: number;
  /** 침실에 놓는 침대 수 (본채 침대는 빼고) */
  beds: number;
}
const small = (beds: number): HomeWing => ({ edge: 11, top: 2, rows: 7, h: 11, beds });
const mid = (beds: number): HomeWing => ({ edge: 13, top: 2, rows: 8, h: 12, beds });
const large = (beds: number): HomeWing => ({ edge: 15, top: 2, rows: 9, h: 13, beds });
export const HOME_WINGS: Readonly<Record<string, HomeWing>> = {
  '골목 동쪽 집': small(3), 강둑집: small(3), '낚시꾼의 집': small(2), '부모님 집': small(1), '약초꾼의 집': small(3), '골목 서쪽 집': small(3), '의원 2층': small(2), '방앗간 2층': small(2),
  '수레 공방': mid(3), 농가: mid(3), '남문 농가': mid(3), '창고지기의 집': mid(2), '재봉사 집': mid(3), '목수의 집': mid(2), '빵집 2층': mid(3), '직물점 2층': mid(3), '대장간 2층': mid(3), '잡화점 2층': mid(2),
  '과수원지기 집': large(3), '철의 기사 집': large(3), '남쪽 이층집': large(3),
  '경비 초소': { edge: 9, top: 4, rows: 7, h: 13, beds: 3 }, 의수상점: { edge: 9, top: 4, rows: 7, h: 13, beds: 2 }, '마을 회관': { edge: 10, top: 9, rows: 7, h: 18, beds: 2 },
  // 손님방: 자기 집이 아니라 하룻밤 묵는 사람이 잔다 (village/lodging.ts guestBedOf)
  '정거장 숙소': { edge: 9, top: 5, rows: 12, h: 18, beds: 6 }, '중앙 여관': { edge: 14, top: 5, rows: 12, h: 18, beds: 6 },
};
export type Box = readonly [x: number, y: number, w: number, h: number];
/** 칸막이는 두 칸이다 (한 칸이면 벽 그림이 서지 않는다: render/mana.ts roomGrid) */
export const wingX = (w: HomeWing) => w.edge + 3;
export const WING_W = 5;
/** 방 네모의 새 너비 */
export const wingRoomW = (w: HomeWing) => wingX(w) + WING_W + 1;
/** 침실 바닥과, 칸막이를 지나는 문간 */
export const wingFloor = (w: HomeWing): Box[] => [[wingX(w), w.top, WING_W, w.rows], [w.edge + 1, w.top + 2, 2, 1]];
/** 자는 칸 (침대 왼쪽 칸. 침대는 두 칸 너비다) */
export const wingBeds = (w: HomeWing): [number, number][] => Array.from({ length: w.beds }, (_, k) => [wingX(w) + (k % 2) * 3, w.top + 5 * (k >> 1)]);
/** 막는 가구 [조각, x, y, 너비]. 침대가 없는 자리에는 장이나 서랍을 둔다 */
export function wingItems(w: HomeWing): [string, number, number, number][] {
  const x = wingX(w), out: [string, number, number, number][] = [['stoolPlain', x + 2, w.top, 1]];
  if (w.beds < 2) out.push(['robeOak', x + 3, w.top, 2]);
  if (w.beds < 3) out.push(['shelf2', x, w.top + 6, 2]);
  if (w.beds < 4) out.push(['drawers2', x + 3, w.top + 6, 2]);
  return out;
}
/** 마법사 저택 오른쪽 위 방: 지도에서 막혀 있던 곳을 열어 식구 침실로 쓴다 */
export const MANOR_BEDROOM = {
  floor: [[48, 7, 15, 7]] as Box[],
  beds: [[50, 7], [55, 7], [60, 7]] as [number, number][],
  items: [['nightGold', 53, 7, 1], ['nightGold', 58, 7, 1], ['drawersGold', 50, 11, 2], ['globe', 62, 11, 1]] as [string, number, number, number][],
};
