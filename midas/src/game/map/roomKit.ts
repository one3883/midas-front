// 새로 짠 실내 방 자료의 형식과 도구 (roomPlan.ts, homeRooms.ts). 순수 자료만 둔다.

/** 비스듬한 계단에서 벽 안으로 난 걷는 칸들. 좌우·위아래로 이어져 대각선으로 밀어도 미끄러지며 오른다 */
export const slopeFloor = ([x, y]: Spot): Box[] => [[x, y - 1, 1, 1], [x + 1, y - 2, 1, 2], [x + 2, y - 3, 1, 2], [x + 3, y - 4, 1, 2], [x + 4, y - 4, 1, 1]];
/** 비스듬한 계단이 막는 칸: 첫 단부터 dx 쪽으로 네 칸, 벽 앞 두 줄. 밟는 칸은 첫 단 하나다 */
export const stairCells = ([x, y]: Spot, dx: 1 | -1): Spot[] => [0, 1, 2, 3].flatMap((k): Spot[] => [[x + k * dx, y - 1], [x + k * dx, y]]).filter(([a, b]) => a !== x || b !== y);
/** 방에 놓는 것 하나. x·y = 맨 아랫줄 왼쪽 칸. flat = 사람이 겹쳐 서는 침대. z = 앞뒤를 가르는 줄(탁자 위 물건은 탁자의 줄). deep = 막는 줄 수(식탁은 2). free = 걸어서 지나갈 수 있는 칸에 세운 가구(의자). loot = 뒤져 볼 궤짝 번호 (dungeonPlan.ts) */
export interface Item { n: string; x: number; y: number; flat?: boolean; flip?: boolean; z?: number; deep?: number; free?: true; loot?: number }
export type Box = readonly [x: number, y: number, w: number, h: number];
export type Spot = readonly [x: number, y: number];

export interface NewRoom {
  /** 지도에서 방 왼쪽 위 칸, 방 네모 크기, 나가는 칸 */
  at: Spot; w: number; h: number; exit: Spot;
  /** 바닥 네모들 (나가는 칸은 빼고) */
  floor: readonly Box[];
  /** 옆방으로 가는 통로 [왼쪽 칸, 바닥 줄, 너비, 줄 수]: 양쪽에 나무 기둥과 문턱을 단다 (stone이면 돌 모서리) */
  doors: readonly Box[];
  /** 아래쪽 방으로 내려가는 세로 문 [왼쪽 칸, 첫 줄, 너비, 줄 수]. 줄 수는 벽 높이와 같고, 문 위 벽이 지나는 사람을 잠깐 가린다 */
  gates?: readonly Box[];
  /** 통로와 세로 문을 나무 대신 던전 팩의 돌 모서리와 돌 문틀로 마감한다 (dungeon 재료만) */
  stone?: true;
  /** 막는 가구와 침대. 침대는 beds에서 저절로 나온다 */
  items: readonly Item[];
  /** 침대: 자는 줄의 왼쪽 칸과 색 (빈 이름 = 한 사람 침대). 맨 앞이 집주인 자리다 */
  beds?: readonly BedSpot[];
  /** 저녁상: 왼쪽 의자 칸 (의자 – 세 칸 식탁 – 의자). back = 식탁 뒤 가운데에도 의자가 있다 */
  table?: { at: Spot; wood: 'Plain' | 'Oak' | 'Red'; back?: true };
  /** 벽난로 왼쪽 칸 (세 칸 너비). oven = 낮에도 때는 화덕 */
  hearth?: number; oven?: true;
  /** 곳간 자루와 금고 궤짝 자리 (식구가 사는 방에만) */
  sack?: Spot; chest?: Spot;
  /** 2층으로 오르는 비스듬한 계단의 첫 단. 뒷벽을 타고 옆으로 세 칸 더 오른다(보통 왼쪽 위, climbRight = 오른쪽 위). 벽 앞 두 줄을 막는다 (stairCells) */
  climb?: Spot; climbRight?: true;
  /** 나가는 칸이 방 안의 계단이다. down = 2층 바닥의 난간 두른 계단 구멍(왼쪽에서 들어가 오른쪽으로 내려간다), up·upRight = 지하에서 1층으로 오르는 비스듬한 계단의 첫 단 */
  stair?: 'down' | 'up' | 'upRight';
  /** 지하실로 내려가는 바닥 문: 뚜껑이 뒤로 열린 두 칸 네모 구멍의 오른쪽 아래 칸(사다리)이고, 나머지 세 칸은 막힌다 (cellarRooms.ts HATCHES) */
  hatch?: Spot;
  /** 오른쪽 위로 비스듬히 오르는 계단의 맨 아래 칸. 한 칸 옆마다 한 줄씩 올라 다섯째 칸에서 위층 난간 줄(다섯 줄 위)에 닿는다. 걷는 칸은 slopeFloor, 계단 밑 네 칸은 막힌다 (도서관) */
  slope?: Spot;
  /** 무언가를 숨기는 구석 칸 (cellars.ts hideSpot) */
  hide?: Spot;
  /** 바닥에 서서 늘 타는 큰 벽난로 [왼쪽 칸, 줄] (세 칸 너비) */
  fire?: Spot;
  /** 빵 굽는 돌 화덕의 불 칸. 낮에도 늘 탄다 (몸통은 items의 bakeOven) */
  bake?: Spot;
  /** 벽과 바닥 재료. 없으면 집 바깥과 같은 팩. 여관 둘은 벽이 네 줄, keep(성채)은 여섯 줄, manor(마법사 저택)는 다섯 줄, dungeon(지하실과 던전)은 네 줄이다 (render/manaRooms.ts) */
  pack?: 'inn' | 'innUp' | 'keep' | 'manor' | 'dungeon' | 'library';
  /** 한 칸 너비 창 [왼쪽 칸, 창 아래 바닥의 첫 줄] */
  glass: readonly Spot[];
  /** 두 칸 너비의 높은 창 [왼쪽 칸, 벽 맨 아랫줄] (manor) */
  gothic?: readonly Spot[];
  /** 벽걸이 [이름, x, 맨 아랫줄] */
  wall: readonly (readonly [string, number, number])[];
  rugs: readonly (readonly [string, number, number, number, number])[];
  /** 사는 사람이 없으면 부서진 세간과 거미줄로 그린다 (render/manaRooms.ts wornLook). 막는 칸은 그대로다 */
  worn?: true;
  /** 남이 드나드는 곳. 적으면 일과와 심부름이 나머지 방(침실·유치장)으로 가지 않는다 (map.ts publicFloors) */
  open?: readonly Box[];
  /** 갇힌 사람이 있는 칸 (map.ts jailT) */
  jail?: Box;
  /** 교실: 학생이 앉는 칸과 가르치는 사람이 서는 칸 */
  desks?: readonly Spot[]; teach?: Spot;
  /** 바닥 재질이 다른 곳 */
  zones?: readonly (readonly [string, number, number, number, number])[];
}
export type BedSpot = readonly [x: number, y: number, color: '' | 'Teal' | 'Red' | 'Blue' | 'Gold2' | 'Canopy' | 'Castle'];
export const at = (n: string, x: number, y: number): Item => ({ n, x, y });
/** 탁자(맨 아랫줄 y) 위에 늘어놓는 물건 */
export const onTop = (x: number, y: number, ...on: string[]): Item[] => on.map((n, k): Item => ({ n, x: x + k, y: y - 0.7, z: y }));

/** 걸어서 지나갈 수 있는 칸에 세운 것 */
export const free = (n: string, x: number, y: number, flip?: true): Item => ({ n, x, y, free: true, flip });
/** 한 줄에 나란한 것들 */
export const row = (y: number, ...list: (readonly [string, number])[]): Item[] => list.map(([n, x]) => at(n, x, y));
/** 부엌 한 줄: 서랍 탁자(두 칸)와 개수대. 탁자 위에 늘어놓는 것은 둘까지 */
export const kitchen = (x: number, ...on: string[]): Item[] => [at('drawers2', x, 2), ...onTop(x, 2, ...on), at('sink', x + 2, 2)];
/** 저녁상을 차리지 않는 집의 식탁 한 벌 (의자 – 세 칸 식탁 – 의자) */
export const idleTable = (x: number, y: number, wood: 'Plain' | 'Oak' | 'Red', ...on: string[]): Item[] => [
  free(`chair${wood}`, x, y), free(`chair${wood}`, x + 4, y, true), { ...at(`table${wood}`, x + 1, y + 1), deep: 2 }, ...on.map((n, k): Item => ({ n, x: x + 1 + k, y: y + 0.1 + (k % 2) * 0.15, z: y + 1 })),
];
/** 손님방 하나: 침대 둘 사이에 촛불 탁자 */
export const guestRoom = (x: number): Item[] => [at('side1P', x + 2, 2), at('side1P', x + 4, 2), ...onTop(x + 2, 2, 'candle'), at('chest', x, 5), at('stoolPlain', x + 6, 5)];
