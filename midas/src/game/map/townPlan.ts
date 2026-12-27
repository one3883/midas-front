// 엠버리 성벽 마을의 배치 자료 (2026-12-27 확정한 초안 22). 그림도 지도 층도 읽지 않는 순수 자료와 계산만 둔다.
// 지도에 새기는 스크립트(scripts/place-mana-town.mjs)와 그림을 세우는 render/manaTown.ts가 함께 읽는다. 좌표는 모두 야외 지도 칸이다.
// 여기를 고치면 npm run mana → node scripts/place-mana-town.mjs → build-paper-map.mjs 차례로 다시 돌린다 (docs/town-move.md).

type Spot = readonly [x: number, y: number];
type Rect = readonly [x: number, y: number, w: number, h: number];

/** 견본 그림으로 세우는 집. art = 견본 이름(scripts/mana-samples.mjs), door = 문 칸, foot = 그림 맨 아랫줄 (없으면 문 줄), lord = 처음에 비어 있는 영주 소유 집 */
export interface PlanHouse { name: string; art: string; door: Spot; foot?: number; lord?: true }
export const PLAN_HOUSES: readonly PlanHouse[] = [
  { name: '무상 학교', art: 'h7v3', door: [80, 96] },
  { name: '철의 기사 집', art: 'h6v3', door: [110, 90] },
  { name: '기둥의 집', art: 'h6v1', door: [159, 90] },
  { name: '중앙 여관', art: 'h9v1', door: [100, 122], foot: 129 },
  { name: '의수상점', art: 'h5v4', door: [119, 111] },
  { name: '잡화점', art: 'h6v2', door: [145, 111] },
  { name: '빵집', art: 'h6v4', door: [164, 122] },
  { name: '방앗간', art: 'h1v4', door: [170, 122] },
  { name: '목수의 집', art: 'h3v4', door: [153, 142] },
  { name: '직물점', art: 'h5v3', door: [78, 128] },
  { name: '낚시꾼의 집', art: 'h3v2', door: [182, 140] },
  { name: '강둑집', art: 'h5v1', door: [196, 142] },
  { name: '보온석 창고', art: 'h4v1', door: [87, 148] },
  { name: '수레 공방', art: 'h5v2', door: [97, 147] },
  { name: '정거장 숙소', art: 'h6v4', door: [126, 154] },
  { name: '창고지기의 집', art: 'h2v2', door: [147, 153] },
  // 영주 소유 빈집 여섯. 망가진 집 그림(ruin-h2·h3·h4)은 북서쪽 도적 지역에 쓰려고 뺐다 (2026-12-27)
  { name: '약초꾼의 집', art: 'h2v4', door: [200, 126], lord: true },
  { name: '남쪽 이층집', art: 'h4v3', door: [77, 146], lord: true },
  { name: '골목 서쪽 집', art: 'h3v1', door: [155, 157], lord: true },
  { name: '재봉사 집', art: 'h2v1', door: [115, 164], lord: true },
  // 일터 헛간 둘을 헐고 그 자리에 지은 빈집 (2026-12-28)
  { name: '수레 마당 집', art: 'h4v4', door: [109, 148], lord: true },
  { name: '개울가 집', art: 'h3v3', door: [165, 141], lord: true },
];
/** 언덕 위 도서관 (2026-12-28, 옛 마을 축사 자리). 누구나 드나들고 아무도 살지 않는다. 바이킹 집처럼 건물 번호 없이 문과 방만 잇는다 (map.ts LIBRARY) */
export const PLAN_LIBRARY = { name: '마을 도서관', door: [123, 84] } as const satisfies { name: string; door: Spot };
/** 팩 조각으로 쌓은 집의 문 칸 (render/manaTown.ts MANA_HOUSES)과 큰 건물의 문 칸 */
export const OTHER_DOORS: readonly (readonly [name: string, door: Spot])[] = [
  ['마을 회관', [137, 66]], ['마법사 저택', [186, 108]],
  ['의원', [128, 111]], ['대장간', [154, 111]], ['골목 동쪽 집', [167, 156]], ['경비 초소', [144, 168]],
  ['농가', [78, 165]], ['남문 농가', [122, 169]], ['과수원지기 집', [183, 172]], ['부모님 집', [103, 164]], ['주인공 집', [156, 167]],
];

// ───────── 땅 ─────────
/** 길: 꺾은 점들을 이은 너비 w칸의 띠. dirt = 흙길, 아니면 돌길 */
export interface PlanRoad { w: number; dirt?: true; at: readonly Spot[] }
export const PLAN_ROADS: readonly PlanRoad[] = [
  { w: 5, at: [[133.5, 133], [134, 143], [137.6, 152], [137.4, 160], [137.3, 168], [137.5, 187]] }, // 광장에서 남문까지
  { w: 2.6, at: [[77.6, 130.6], [90, 132], [102, 132.4], [120, 131]] },
  { w: 2.6, at: [[156, 126.6], [179, 126.6]] },
  { w: 2.4, at: [[134.5, 143.4], [150, 143.6], [166.6, 143.2]] },
  { w: 2.2, at: [[100.8, 124.4], [100.8, 131.6]] },
  { w: 1.8, at: [[148, 85.5], [148, 92.6]] },
  { w: 2.2, dirt: true, at: [[80.6, 98.6], [89, 97.6], [94, 93.2], [98, 92.6], [108, 92.5], [116, 91], [122, 90], [136, 90]] },
  { w: 2.2, dirt: true, at: [[139, 91], [144, 92.8], [160, 92.9]] },
  { w: 2, dirt: true, at: [[80.6, 98], [80.8, 106], [83.3, 113], [83.5, 122], [83.2, 130.6]] },
  { w: 2.2, dirt: true, at: [[178, 126.6], [186, 127], [200.4, 128.4]] },
  { w: 2.2, dirt: true, at: [[186.4, 111], [187, 118], [187, 126.6]] },
  { w: 2, dirt: true, at: [[187.6, 127], [188.2, 136], [188.4, 143], [182.4, 142.4]] },
  { w: 2, dirt: true, at: [[188.4, 143.4], [196.6, 144.2]] },
  { w: 2.2, dirt: true, at: [[118.6, 132], [117.4, 144], [117, 150.6], [106, 151.2], [98, 149.6], [86, 151], [76, 149]] },
  { w: 2.2, dirt: true, at: [[126.6, 155.8], [137, 156]] },
  { w: 2.2, dirt: true, at: [[139, 155.2], [147, 155.2], [150.6, 157.2], [154, 158.2], [170, 158], [175.6, 158], [177.9, 160.6], [177.7, 171], [179.4, 174.4], [184, 174.4], [189, 175.8], [196, 176]] },
  { w: 1.3, dirt: true, at: [[171, 158], [175.4, 155], [175.4, 150], [172.4, 146.6], [169.6, 143.8]] },
  { w: 2.2, dirt: true, at: [[83, 151], [84.6, 159], [85, 167.4]] },
  { w: 2.2, dirt: true, at: [[78, 167.4], [90, 167.6], [103, 166.4], [116, 166.6], [117, 171], [128, 171.2], [136, 170]] },
  { w: 2.2, dirt: true, at: [[139, 170], [146, 170], [151, 168.8]] },
  { w: 1.7, dirt: true, at: [[150, 168.7], [174, 168.6]] },
  { w: 1.6, dirt: true, at: [[123.5, 85.4], [123.5, 90]] },
];
/** 회관 앞뜰 */
export const HALL_COURT: Rect = [125, 67, 25, 11];
/** 남문 안뜰 */
export const GATE_YARD: Rect = [128, 173, 19, 8];
/** 광장, 회관 앞 돌길 */
export const PLAN_PLAZA: Rect = [118, 112, 40, 21];
/** 광장 안의 잔디: 서쪽(여관 말 우리가 걸친다)과 동쪽 */
export const PLAN_LAWNS: readonly Rect[] = [[118, 114, 5, 15], [154, 114, 4, 10]];
export const PLAN_PAVED: readonly Rect[] = [PLAN_PLAZA, [135, 77, 5, 35], HALL_COURT, GATE_YARD];
/** 마을 밭 둘과 우리 밭 */
export const PLAN_FIELDS: readonly Rect[] = [[87, 154, 11, 11], [90, 170, 24, 7], [154, 170, 20, 7]];
/** 언덕 끝: 네 줄 높이로 선 절벽 [왼칸, 오른칸(빼고), 윗줄]. 빈 사이가 돌계단이다 */
export const PLAN_CLIFFS: readonly (readonly [x0: number, x1: number, y: number])[] = [[72, 79, 100], [82, 96, 100], [96, 134, 94], [140, 165, 94], [170, 172, 94]];
export const CLIFF_H = 4;
/** 높이가 다른 두 절벽을 잇는 옆면 (x, 윗줄, 줄 수) */
export const CLIFF_SIDE = [95, 94, 6] as const;
export const PLAN_STEPS: readonly Rect[] = [[79, 100, 3, 4], [134, 94, 6, 4]];
/** 개울이 언덕에서 떨어지는 폭포 (왼칸, 윗줄)와 너비 */
export const WATERFALL: Spot = [165, 94];
export const FALL_W = 5;
/** 언덕 위 개울과 폭포 밑 웅덩이: 폭포와 같은 너비로 곧게 흘러, 떨어지는 물이 양옆에서 끊기지 않는다 */
const UPPER_BROOK: Rect = [WATERFALL[0], 76, FALL_W, 26];

const BROOK: readonly Spot[] = [[167, 75], [166.8, 90], [168.2, 100], [168.7, 107.9], [174.4, 114], [175.2, 121], [174.8, 133], [174.8, 143], [181, 149]];
const OUTLET: readonly Spot[] = [[194.6, 156.4], [200.4, 156.2], [202.6, 159], [202.6, 179]];
const lakeAt = (x: number, y: number) => ((x - 188.4) / 9.6) ** 2 + ((y - 152.4) / 6.8) ** 2 + 0.09 * Math.sin((x + 14) * 1.1 + y * 0.5) <= 1;
/** 남문을 나선 첫 줄. 여기부터 아래는 남서 지역이다 */
const SOUTHWEST_Y = 188;
/** 꺾은 선에서 (x, y)까지의 거리 */
function gap(line: readonly Spot[], x: number, y: number) {
  let best = Infinity;
  for (let k = 1; k < line.length; k++) {
    const [ax, ay] = line[k - 1], dx = line[k][0] - ax, dy = line[k][1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
const within = ([ax, ay, w, h]: Rect, x: number, y: number) => x >= ax && y >= ay && x < ax + w && y < ay + h;
/** 돌다리(동서로 건넌다)와 호수의 나무 부두에서 걷는 칸 */
export const STONE_BRIDGE: Rect = [171, 125, 8, 3];
export const PIER: Rect = [182, 143, 2, 6];
/** 성 안 물: 개울, 호수, 나가는 물 */
export const planWater = (x: number, y: number) => y >= 76 && y <= 176 && x >= 72 && x <= 203 && !within(STONE_BRIDGE, x, y) && !within(PIER, x, y)
  && (within(UPPER_BROOK, x, y) || lakeAt(x + 0.5, y + 0.5) || gap(BROOK, x + 0.5, y + 0.5) < 2 || gap(OUTLET, x + 0.5, y + 0.5) < 1.4);
/** 돌다리·부두 밑으로 이어지는 물 (그림만. 걷는 칸이다) */
export const waterUnder = (x: number, y: number) => (within(STONE_BRIDGE, x, y) || within(PIER, x, y)) && (lakeAt(x + 0.5, y + 0.5) || gap(BROOK, x + 0.5, y + 0.5) < 2);
/** 칸 (x, y)에 깔리는 길. 돌길이 흙길보다 먼저다 */
export const planRoad = (x: number, y: number): 'stone' | 'dirt' | null => {
  if (y >= SOUTHWEST_Y) return null; // 남문 밖은 남서 지역이 정한다 (scripts/place-southwest.mjs)
  if (PLAN_LAWNS.some((r) => within(r, x, y))) return null;
  if (PLAN_PAVED.some((r) => within(r, x, y))) return 'stone';
  const on = PLAN_ROADS.filter((r) => gap(r.at, x + 0.5, y + 0.5) <= r.w / 2);
  return on.length ? (on.some((r) => !r.dirt) ? 'stone' : 'dirt') : null;
};

/** 두꺼운 성벽이 막는 네모 (map.ts THICK_WALLS): 북쪽 둘, 남쪽 둘, 모서리 탑까지 이은 서쪽·동쪽, 앞으로 나온 남쪽 탑 */
export const PLAN_WALLS: readonly Rect[] = [
  [72, 67, 41, 9], [163, 67, 41, 9], [72, 177, 56, 7], [147, 177, 57, 7], [69, 67, 3, 118], [204, 67, 3, 118], [100, 175, 3, 11], [176, 175, 3, 11],
  // 남문: 안뜰 양옆 탑과 문루 (가운데 세 칸이 문길이다)
  [128, 174, 6, 7], [141, 174, 6, 7], [128, 181, 8, 7], [139, 181, 8, 7],
  // 두 탑 사이 성벽 윗길 밑
  [134, 176, 2, 5], [139, 176, 2, 5],
];
/** 남문 문루 아래 길 */
export const PLAN_GATEWAY: Rect = [136, 176, 3, 12];

// ───────── 게임이 쓰는 자리 (지도의 '장소와 출입구' 표식) ─────────
/** 성벽 마을 구역: 북쪽·남쪽 성벽 사이와 성 앞뜰 */
export const PLAN_DISTRICT: Rect = [69, 66, 138, 111];
/** 비우고 새로 짜는 땅: 새 성벽 둘레와 옛 회관 자리 */
export const PLAN_AREA: readonly Rect[] = [[68, 67, 140, 117], [120, 46, 52, 21], [128, 184, 19, 4], [68, 184, 5, 2], [203, 184, 5, 2], [99, 184, 5, 2], [175, 184, 5, 2]];
/** 점 표식 [이름, type, 칸] */
export const PLAN_MARKS: readonly (readonly [name: string, type: string, at: Spot])[] = [
  ['심판과 축제 광장', 'square', [138, 127]], ['장터', 'market', [147, 121]], ['광장 안내판', 'board', [137, 131]],
  ['말 우리 팻말', 'stable', [120, 130]], // 말 파는 값 (village/wayfinding.ts readSign)
  ['마을 우물', 'well', [86, 173]], ['집 앞 우물', 'well', [152, 166]],
  ['해자', 'lake', [166, 84]], ['해자', 'lake', [175, 135]], // 새 호수와 개울이 옛 해자의 낚시를 이어받는다. 헤엄은 못 친다 (map.ts moatCells)
  ['갈림길 팻말 1', 'sign', [142, 192]],
];
/** 네모 표식: 우리 축사 터 둘 ([0] = 왼쪽, 닭장)과 마을 축사 자리(학교 언덕 아래 풀밭, 너비 7칸 닭장 그림). 너비 15칸은 마구간이다 (render/manaTown.ts BARN_ART).
 *  마구간 지붕은 네모보다 네 줄 더 높이 솟는다. 네모 위쪽 길은 지붕 뒤로 지나다닌다 */
export const PLAN_RECTS: readonly (readonly [name: string, type: string, at: Rect])[] = [
  ['축사 터', 'barnLot', [148, 170, 5, 6]], ['오른쪽 축사 터', 'barnLot', [162, 159, 15, 9]], ['마을 축사 자리', 'villageBarn', [73, 108, 7, 5]],
];
/** 가게 영업시간 팻말의 왼쪽 아래 칸 */
export const PLAN_HOURS: readonly (readonly [shop: string, at: Spot])[] = [
  ['잡화점', [148, 113]], ['빵집', [161, 124]], ['직물점', [80, 129]], ['대장간', [157, 113]], ['의수상점', [115, 113]], ['의원', [131, 113]], ['방앗간', [167, 124]], ['낚시꾼의 집', [184, 141]], ['중앙 여관', [103, 125]],
];
/** 성 안에서 줍고 베는 것 (초안 22). 산딸기는 성 안에만 있다 [type, 이름, 칸들] */
export const PLAN_NODES: readonly (readonly [type: string, name: string, at: readonly Spot[]])[] = [
  ['loggingTree', 'oak', [[80, 116], [199, 152], [73, 104], [73, 134], [85, 137], [132, 164], [93, 82], [76, 176]]],
  ['loggingTree', 'birch', [[93, 78], [129, 139], [77, 104], [87, 135], [74, 173], [131, 152], [142, 137], [139, 138], [201, 152]]],
  ['loggingTree', 'homeTree', [[152, 161], [175, 172], [175, 176]]],
  ['boulder', 'boulder', [[155, 159], [151, 176]]], ['grassNode', 'grass', [[161, 163], [157, 160], [153, 171], [153, 173], [174, 173], [174, 175], [174, 170]]],
  ['herbNode', 'henbane', [[78, 78], [74, 82], [75, 78], [132, 146], [133, 148], [131, 148], [127, 138], [121, 146], [174, 154], [176, 154], [123, 141]]],
  ['herbNode', 'mushroom', [[79, 106], [78, 106], [74, 106], [201, 111], [202, 112], [198, 112], [197, 114], [199, 110], [72, 107], [76, 106], [115, 129], [104, 126], [118, 155]]],
  ['berryNode', 'berry', [[132, 81], [132, 84], [132, 87], [114, 78], [89, 78], [94, 80], [200, 143], [201, 131], [200, 146], [198, 146]]],
  ['flowerNode', 'cornflower', [[106, 135], [181, 120], [183, 122], [197, 117], [89, 138]]],
  ['flowerNode', 'pink', [[127, 135], [128, 136], [193, 119], [194, 118], [176, 153], [177, 149], [156, 146], [101, 137]]],
  ['flowerNode', 'marigold', [[88, 137], [89, 136], [90, 137], [105, 168], [108, 168], [106, 168], [180, 145], [162, 145]]],
  ['flowerNode', 'briar', [[200, 133], [201, 134], [160, 148], [161, 149], [110, 153], [119, 156]]],
];
