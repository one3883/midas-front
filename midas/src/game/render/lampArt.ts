// 촛불과 등잔 (Mana Seed Animated Candles 팩): 종류마다 그림 자리와 빛, 방마다 어울리는 종류. 순수 자료만 둔다 (scripts/pack-mana.mjs가 게임 없이 읽는다).
// 시트마다 첫 열이 꺼진 모습이고 나머지 네 열이 일렁이는 불꽃이다. 불꽃은 모두 주황이다: 몸을 바꿀 때 나는 빛과 헷갈리지 않게 보라·초록·파랑 불꽃은 쓰지 않는다.

/** 쇠·은·구리·금: 팩의 v01~v04 */
export const LAMP_METALS = ['iron', 'silver', 'copper', 'gold'] as const;
export type LampMetal = (typeof LAMP_METALS)[number];
/** 불꽃 장 수 (꺼진 한 장은 빼고) */
export const LAMP_FRAMES = 4;

export interface LampKind {
  /** 시트 크기와 시트 안의 줄(칸), 그림 높이(칸) */
  sheet: '16x16' | '16x32' | '16x48'; row: number; h: number;
  /** 그림 안의 불꽃 자리 (점) */
  flame: readonly [x: number, y: number];
  /** 빛이 닿는 거리(칸), 가운데 밝기 0~1, 일렁이는 폭 0~1. 유리나 갓에 든 불은 덜 흔들린다 */
  r: number; peak: number; sway: number;
}
export const LAMP_KINDS = {
  wallPlate: { sheet: '16x16', row: 0, h: 1, flame: [8, 6], r: 5, peak: 0.9, sway: 0.08 }, // 벽에 거는 둥근 접시 촛대
  glassLamp: { sheet: '16x16', row: 1, h: 1, flame: [8, 8], r: 5, peak: 0.92, sway: 0.03 }, // 유리 등잔
  chamberstick: { sheet: '16x16', row: 2, h: 1, flame: [6, 4], r: 4.5, peak: 0.88, sway: 0.09 }, // 손잡이 촛대
  skull: { sheet: '16x16', row: 3, h: 1, flame: [7, 4], r: 4.5, peak: 0.88, sway: 0.1 }, // 해골 위의 초
  lantern: { sheet: '16x16', row: 4, h: 1, flame: [8, 10], r: 5.5, peak: 0.92, sway: 0.03 }, // 들고 다니는 각등
  oilLamp: { sheet: '16x16', row: 5, h: 1, flame: [2, 4], r: 4.5, peak: 0.9, sway: 0.08 }, // 주둥이 달린 기름등잔
  sconce: { sheet: '16x32', row: 0, h: 2, flame: [8, 9], r: 5, peak: 0.9, sway: 0.08 }, // 벽 촛대
  sconce3: { sheet: '16x32', row: 2, h: 2, flame: [8, 7], r: 6.5, peak: 0.96, sway: 0.08 }, // 세 갈래 벽 촛대
  candelabra: { sheet: '16x32', row: 4, h: 2, flame: [8, 9], r: 6.5, peak: 0.96, sway: 0.08 }, // 세 갈래 촛대
  candlestick: { sheet: '16x32', row: 6, h: 2, flame: [8, 9], r: 5, peak: 0.9, sway: 0.08 }, // 긴 촛대
  standLow: { sheet: '16x32', row: 8, h: 2, flame: [8, 6], r: 5.5, peak: 0.92, sway: 0.08 }, // 바닥에 세우는 낮은 촛대
  brazier: { sheet: '16x32', row: 10, h: 2, flame: [8, 10], r: 7.5, peak: 1, sway: 0.12 }, // 낮은 화로
  candleStand: { sheet: '16x48', row: 0, h: 3, flame: [8, 6], r: 5.5, peak: 0.92, sway: 0.08 }, // 바닥에 세우는 높은 촛대
  brazierTall: { sheet: '16x48', row: 3, h: 3, flame: [8, 10], r: 8, peak: 1, sway: 0.12 }, // 다리 긴 화로
} as const satisfies Record<string, LampKind>;
export type LampName = keyof typeof LAMP_KINDS;

/** 방에 어울리는 등불. table = 방 자료에 'candle'로 적힌 탁자 위 촛불, wall = 빈 벽에 거는 것, metal = 쇠붙이 색 (탁자 것만 다르면 tableMetal).
 * 탁자 촛불은 한 칸 높이만 쓴다. 두 칸짜리 촛대는 작은 책상에서 너무 커 보인다 (2026-12-30 사용자 결정). 넓은 연회 식탁에만 방 자료에 이름을 적어 놓는다 */
export interface LampStyle { table: LampName; wall: LampName; metal: LampMetal; tableMetal: LampMetal }
const style = (table: LampName, wall: LampName, metal: LampMetal, tableMetal = metal): LampStyle => ({ table, wall, metal, tableMetal });
/** 서민 살림집: 들고 다니는 손잡이 촛대와 쇠 벽 촛대 */
const HOME = style('chamberstick', 'sconce', 'iron');
const STYLES: Readonly<Record<string, LampStyle>> = {
  '중앙 여관': style('chamberstick', 'sconce3', 'copper', 'iron'), '중앙 여관 2층': style('chamberstick', 'sconce', 'copper', 'iron'), '정거장 숙소': style('chamberstick', 'wallPlate', 'iron'),
  // 가게와 일터. 밀가루와 짚과 천은 불이 잘 붙으므로 갓을 씌운 등만 쓴다
  잡화점: style('lantern', 'wallPlate', 'copper'), 의원: style('glassLamp', 'wallPlate', 'silver'), 빵집: style('lantern', 'lantern', 'copper'), 방앗간: style('lantern', 'lantern', 'iron'), 직물점: style('glassLamp', 'glassLamp', 'copper'),
  의수상점: style('lantern', 'sconce', 'silver'), 대장간: style('lantern', 'sconce', 'iron'), '대장간 지하': style('lantern', 'sconce', 'iron'), '목수의 집': style('lantern', 'lantern', 'iron'), '수레 공방': style('lantern', 'lantern', 'iron'), 축사: style('lantern', 'lantern', 'iron'),
  '보온석 창고': style('lantern', 'lantern', 'iron'), '경비 초소': style('lantern', 'sconce', 'iron'), '무상 학교': style('chamberstick', 'sconce', 'copper'), '마을 도서관': style('glassLamp', 'glassLamp', 'gold'), '낚시꾼의 집': style('lantern', 'wallPlate', 'iron'),
  // 있는 집
  '부모님 집': style('chamberstick', 'sconce', 'copper'), '재봉사 집': style('glassLamp', 'wallPlate', 'copper'), '남쪽 이층집': style('chamberstick', 'sconce', 'copper'), '과수원지기 집': style('chamberstick', 'sconce', 'copper'),
  '철의 기사 집': style('chamberstick', 'sconce', 'silver'), '현자의 집': style('oilLamp', 'sconce3', 'silver'),
  '마을 회관': style('chamberstick', 'sconce3', 'gold'), '마법사 저택': style('chamberstick', 'sconce3', 'gold'),
  // 땅속
  '영주 저택 지하': style('skull', 'sconce', 'iron'), '보온석 창고 지하': style('chamberstick', 'wallPlate', 'iron'), '마법사 저택 지하': style('skull', 'sconce', 'gold'), '중앙 여관 지하': style('lantern', 'wallPlate', 'copper'),
};
const CELLAR = style('lantern', 'wallPlate', 'iron');
export const lampStyle = (room: string): LampStyle => STYLES[room] ?? (room.endsWith(' 지하') ? CELLAR : HOME);

export const lampCut = (kind: LampName, metal: LampMetal) => `lamp|${kind}|${metal}`;
/** place.png에 함께 묶는 조각: 꺼진 한 장과 불꽃 네 장이 옆으로 붙는다. 해골은 주황 불꽃(v01)만 쓴다 */
export const LAMP_CUTS: Readonly<Record<string, { file: string; at: readonly [number, number, number, number] }>> = Object.fromEntries(
  Object.entries(LAMP_KINDS).flatMap(([kind, { sheet, row, h }]) => LAMP_METALS.map((metal, v) => [
    lampCut(kind as LampName, metal), { file: `Animated Candles 4.1/animated candles anim ${sheet} v0${kind === 'skull' ? 1 : v + 1}`, at: [0, row, 1 + LAMP_FRAMES, h] },
  ] as const)));
