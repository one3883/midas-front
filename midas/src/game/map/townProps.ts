// 엠버리 성 안의 소품 자리 (2026-12-27 확정한 초안 22). 그림을 읽지 않는 순수 자료만 둔다. 좌표는 야외 지도 칸이다.
// scripts/place-mana-town.mjs가 막는 칸을 지도에 새기고, render/mana.ts가 같은 자료로 그린다. 그림 조각은 render/manaDeco.ts.
// 자리를 고치면 place-mana-town.mjs를 다시 돌린다. 길·문·밭과 겹치면 스크립트가 멈추고 알려 준다.

type Spot = readonly [x: number, y: number];
type Rect = readonly [x: number, y: number, w: number, h: number];

/** 소품 종류: 막는 너비 w와 깊이 d (칸). flat = 막지 않는 풀, rug = 막지 않고 사람 밑에 깔리는 것(flat과 함께 쓴다), road = 길 위에 놓을 수 있는 것, bloom = 겨울에 지는 것, depthOffset = 맨 아랫줄 기준 그리기 순서 보정 */
export interface PropKind { w: number; d: number; flat?: true; rug?: true; road?: true; bloom?: true; depthOffset?: number }
const k = (w: number, d = 1, more: Omit<PropKind, 'w' | 'd'> = {}): PropKind => ({ w, d, ...more });
const road = { road: true } as const, flat = { flat: true } as const, bloom = { bloom: true } as const;
export const PROP_KINDS = {
  // 광장
  tellerTent: k(4, 2, road), tellerRug: k(4, 4, { flat: true, rug: true, road: true }), tellerTable: k(2, 1, road), tallCandleL: k(1, 1, road), tallCandleR: k(1, 1, road),
  marbleBenchV: k(1, 3, { ...road, depthOffset: -2 }), lampRing: k(3, 1, road), topiary: k(1, 1, road), fruitCrate: k(1, 1, road), fishBarrel: k(1, 1, road), pumpkins: k(1, 1, road),
  oven: k(4, 2, road),
  // 쉬는 자리와 등불
  bench: k(2), lamp: k(1), sign1: k(1, 1, road), sign2: k(1, 1, road), sign3: k(1, 1, road),
  goldBush: k(2, 1, bloom), whiteBush: k(2), purpleBush: k(2, 1, bloom), redBush: k(2, 1, bloom), sunflower: k(1, 1, bloom),
  // 집집의 일감
  crate: k(1, 1, road), crates: k(1), openCrate: k(2), bigCrate: k(2), barrel: k(1, 1, road), barrels: k(1), rainBarrel: k(1), sacks: k(1), basket: k(1), pots: k(1), pot: k(1), cotton: k(1),
  firewood: k(2), chopStump: k(2), woodpile: k(2), planks: k(2), logs: k(3), sawhorse: k(1), wheel: k(2), cart: k(3), anvil: k(2), coal: k(1), weaponRack: k(1), armorStand: k(1), hay: k(3, 2),
  laundry1: k(4), fishRack: k(2), fishTrap: k(2), stones: k(1), trough: k(3),
  log: k(3), stump: k(3), oldStump: k(1),
  weed: k(1, 1, flat), tuft: k(3, 1, { flat: true, bloom: true }), lily: k(2, 1, flat),
  // 학교 닭장
  coop: k(3, 2),
  // 추모 뜰
  memorial: k(2, 2), candle: k(1), deadTree: k(1), dryGrass: k(1, 1, flat),
  // 과수원
  apple: k(1), apricot: k(1), plum: k(1), peach: k(1), ladder: k(1),
} satisfies Record<string, PropKind>;
export type PropName = keyof typeof PROP_KINDS;

/** 마주 보는 세로 벤치의 [왼쪽, 오른쪽] 기준 칸 */
export const MARBLE_BENCH_PAIRS = [
  [[132, 128], [135, 128]],
  [[146, 125], [149, 125]],
] as const satisfies readonly (readonly [Spot, Spot])[];

/** 놓인 소품 [종류, 자리들]. 자리 = 막는 네모의 왼쪽 아래 칸 */
export const TOWN_PROPS: readonly (readonly [name: PropName, at: readonly Spot[]])[] = [
  ['coop', [[98, 82]]],
  ['bench', [[97, 89], [122, 93], [126, 93], [176, 152], [176, 156], [195, 147], [119, 86], [126, 86]]],
  ['memorial', [[147, 84]]],
  ['candle', [[146, 85], [149, 85]]],
  ['deadTree', [[144, 84], [152, 84]]],
  ['trough', [[73, 114], [118, 118], [102, 82]]],
  ['apple', [[192, 164], [195, 164], [198, 164]]],
  ['apricot', [[192, 167], [195, 167], [198, 167]]],
  ['plum', [[192, 170], [195, 170], [198, 170]]],
  ['peach', [[192, 173], [198, 173]]],
  ['ladder', [[191, 173]]],
  ['dryGrass', [[143, 87], [151, 87], [143, 88], [151, 88], [143, 89], [151, 89], [144, 87], [152, 87], [144, 88], [152, 88], [144, 89], [152, 89], [145, 87], [153, 87], [145, 88], [153, 88], [145, 89], [153, 89]]],
  // 점술사 자리: 뒤에 천막, 양옆에 촛대, 앞에 천 덮은 탁자. 점술사는 [146,118]에 서고 [147,119]로 드나든다 (village/fortune.ts)
  ['tellerRug', [[145, 120]]],
  ['tellerTent', [[145, 117]]],
  ['tallCandleL', [[145, 118]]],
  ['tallCandleR', [[148, 118]]],
  ['tellerTable', [[145, 119]]],
  ['marbleBenchV', MARBLE_BENCH_PAIRS.flat()],
  ['fruitCrate', [[149, 118]]],
  ['fishBarrel', [[150, 118], [180, 140]]],
  ['pumpkins', [[151, 119]]],
  ['barrel', [[123, 124], [122, 112], [140, 112], [96, 130]]],
  ['topiary', [[123, 116], [131, 117], [102, 130], [123, 156], [76, 98]]],
  ['lampRing', [[126, 131], [155, 131]]],
  ['purpleBush', [[154, 115], [175, 148], [197, 109]]],
  ['redBush', [[155, 121], [190, 109]]],
  ['goldBush', [[156, 123]]],
  ['sunflower', [[157, 117], [157, 120], [109, 134], [96, 135], [88, 134], [197, 119], [195, 126], [174, 145], [154, 146], [161, 153]]],
  ['lamp', [[118, 86], [174, 152], [133, 157], [92, 99], [117, 92], [80, 112], [98, 129], [197, 130], [188, 145], [116, 152], [88, 152], [175, 170], [100, 168], [123, 173]]],
  ['whiteBush', [[180, 109], [116, 84], [130, 84]]],
  ['pot', [[149, 145], [123, 111], [194, 142], [100, 165], [161, 165], [76, 97]]],
  ['basket', [[150, 145], [75, 129], [144, 153], [75, 167], [129, 172], [110, 164], [188, 173]]],
  ['firewood', [[155, 145], [167, 141], [198, 142], [123, 154], [158, 160], [130, 168], [111, 164], [186, 173], [74, 96], [197, 126], [73, 147]]],
  ['anvil', [[149, 111]]],
  ['coal', [[147, 111]]],
  ['weaponRack', [[150, 110], [141, 171], [108, 90]]],
  ['crate', [[113, 112], [83, 148], [147, 171]]],
  ['pots', [[124, 111], [77, 97]]],
  ['crates', [[141, 111], [97, 130], [93, 147], [82, 148]]],
  ['sacks', [[104, 84], [167, 122], [159, 123], [145, 153], [76, 166], [130, 172]]],
  ['openCrate', [[161, 122]]],
  ['logs', [[158, 139]]],
  ['chopStump', [[158, 141]]],
  ['woodpile', [[110, 163], [160, 141], [171, 142], [103, 130], [114, 148], [74, 166], [160, 167], [106, 90]]],
  ['sawhorse', [[161, 140]]],
  ['barrels', [[95, 130], [98, 130], [122, 155]]],
  ['cart', [[91, 129], [93, 146], [113, 147], [149, 154]]],
  ['laundry1', [[84, 124]]],
  ['cotton', [[73, 128]]],
  ['fishTrap', [[179, 142]]],
  ['bigCrate', [[93, 148], [123, 155]]],
  ['wheel', [[114, 149]]],
  ['stones', [[89, 148], [202, 126], [74, 148], [151, 155], [113, 164], [197, 108], [197, 116], [201, 113], [80, 144], [123, 106], [158, 148], [79, 116], [186, 159], [87, 106], [134, 84], [80, 145], [186, 139], [103, 147], [86, 106], [82, 137], [184, 158]]],
  ['hay', [[74, 169], [102, 80]]],
  ['rainBarrel', [[146, 171]]],
  ['tuft', [[194, 129], [191, 129], [73, 146], [79, 146], [159, 156], [79, 174], [81, 175], [86, 176], [77, 172], [75, 174], [124, 174], [118, 176], [125, 173], [121, 176]]],
  ['weed', [[203, 125], [196, 126], [80, 147], [75, 147], [159, 155], [117, 164], [117, 165], [175, 173], [162, 78], [138, 134], [74, 128], [150, 148], [127, 176], [90, 142], [139, 134], [106, 127]]],
  ['oldStump', [[203, 124], [73, 148], [150, 155]]],
  ['sign1', [[141, 141]]],
  ['sign2', [[82, 134]]],
  ['sign3', [[178, 131]]],
  ['log', [[199, 116], [76, 114], [121, 174], [120, 175]]],
  ['stump', [[199, 115]]],
  ['lily', [[182, 157], [193, 149], [184, 150], [178, 154]]],
];

/** 점술사가 서는 칸과 그 뒤로 드나드는 칸. 장터를 거니는 사람은 여기 서지 않는다 (map.ts marketT) */
export const TELLER_SPOT: Spot = [146, 118];
export const TELLER_NOOK: readonly Spot[] = [TELLER_SPOT, [147, 118], [147, 119]];

/** 학교 닭장: 닭이 돌아다니고 모이 당번이 서는 마당(소품이 없는 네모)과, 닭이 드나드는 계단 끝 (칸, 소수) */
export const COOP_YARD: Rect = [97, 85, 8, 4];
export const COOP_DOOR = [99.5, 83.2] as const;

/** 가게 간판: 문 곁에 세운 기둥에 그림 간판이 걸린다 (icon = 마을 소품 16점 시트의 칸) */
export const SHOP_POSTS: readonly { shop: string; at: Spot; icon: Spot }[] = [
  { shop: '의수상점', at: [121, 112], icon: [10,1] },
  { shop: '의원', at: [125, 112], icon: [9,0] },
  { shop: '잡화점', at: [142, 112], icon: [14,0] },
  { shop: '대장간', at: [151, 112], icon: [1,0] },
  { shop: '빵집', at: [158, 123], icon: [0,1] },
  { shop: '목수의 집', at: [151, 145], icon: [9,1] },
  { shop: '중앙 여관', at: [97, 126], icon: [8,1] },
  { shop: '낚시꾼의 집', at: [179, 141], icon: [6,0] },
  { shop: '직물점', at: [74, 129], icon: [0,0] },
];

/** 울타리: 네모 둘레를 두르고 gaps 칸만 비운다. */
export interface PlanFence { kind: 'ranch' | 'picket' | 'iron'; at: Rect; gaps: readonly Rect[] }
export const PLAN_FENCES: readonly PlanFence[] = [
  { kind: 'ranch', at: [190, 160, 11, 15], gaps: [[193, 174, 4, 1]] }, // 과수원
  { kind: 'ranch', at: [86, 153, 13, 13], gaps: [[86, 165, 13, 1], [98, 158, 1, 3]] }, // 마을 밭 (서쪽)
  { kind: 'ranch', at: [89, 169, 26, 9], gaps: [[89, 177, 26, 1], [100, 169, 3, 1], [114, 171, 1, 3], [89, 172, 1, 3]] }, // 마을 밭 (남쪽)
  { kind: 'picket', at: [114, 116, 9, 13], gaps: [[117, 128, 3, 1]] }, // 여관 말 우리
  { kind: 'picket', at: [96, 78, 10, 13], gaps: [[100, 90, 3, 1]] }, // 학교 닭장
  { kind: 'iron', at: [142, 78, 23, 14], gaps: [[155, 78, 10, 13], [142, 91, 2, 1], [147, 91, 2, 1], [158, 91, 4, 1]] }, // 추모 뜰: 내려온 마법사의 집 앞까지
];
export interface FenceCell { x: number; y: number; side: 'top' | 'bottom' | 'left' | 'right'; /** 이어지는 쪽: 0 왼끝, 1 가운데, 2 오른끝, 3 홀로 */ part: 0 | 1 | 2 | 3 }
const within = ([ax, ay, w, h]: Rect, x: number, y: number) => x >= ax && y >= ay && x < ax + w && y < ay + h;
/** 울타리가 서는 칸들 */
export function fenceCells({ at: [x0, y0, w, h], gaps }: PlanFence): FenceCell[] {
  const has = (x: number, y: number) => within([x0, y0, w, h], x, y) && (x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1) && !gaps.some((g) => within(g, x, y));
  const out: FenceCell[] = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!has(x, y)) continue;
    const side = y === y0 ? 'top' : y === y0 + h - 1 ? 'bottom' : x === x0 ? 'left' : 'right';
    const l = has(x - 1, y), r = has(x + 1, y);
    out.push({ x, y, side, part: l && r ? 1 : r ? 0 : l ? 2 : 3 });
  }
  return out;
}

/** 집 곁의 울타리 두른 텃밭 (통째로 막는다). grows = 작물 id, 'herbs' 또는 'flowers' */
export const PLAN_PLOTS: readonly { at: Rect; grows: string }[] = [
  { at: [115, 172, 5, 4], grows: 'torchCorn' },
  { at: [140, 151, 4, 3], grows: 'basinPotato' },
  { at: [145, 138, 4, 4], grows: 'vineBean' },
  { at: [131, 159, 4, 3], grows: 'basinRadish' },
  { at: [84, 126, 4, 3], grows: 'flowers' },
];

/** 소품·울타리·텃밭·간판이 막는 칸들 [무엇, x, y] */
export const propCells = (): (readonly [what: string, x: number, y: number, road: boolean])[] => [
  ...TOWN_PROPS.flatMap(([name, at]) => { const kind: PropKind = PROP_KINDS[name]; return kind.flat ? [] : at.flatMap(([x, y]) => Array.from({ length: kind.w * kind.d }, (_, n) => [name, x + (n % kind.w), y - Math.floor(n / kind.w), !!kind.road] as const)); }),
  ...SHOP_POSTS.map(({ shop, at }) => [`${shop} 간판`, at[0], at[1], true] as const),
  ...PLAN_FENCES.flatMap((f) => fenceCells(f).map((c) => ['울타리', c.x, c.y, false] as const)),
  ...PLAN_PLOTS.flatMap(({ at: [x, y, w, h] }) => Array.from({ length: w * h }, (_, n) => ['텃밭', x + (n % w), y + Math.floor(n / w), true] as const)),
];

/** 사람 밑에 깔리는 바닥: 심판 무대, 언덕 끝 전망대, 저택 앞 마법진. 막지 않는다 */
export const JUDGE_STAGE: Rect = [124, 118, 6, 5];
export const VIEW_DECK: Rect = [120, 92, 10, 2];
export const MAGIC_CIRCLE = { x: 187, y: 116.5, r: 6.1 } as const;
/** 발길에 풀이 닳은 맨흙 (그림만, 타원 [가운데 x, y, 반지름 x, y]): 말 우리와 학교 닭장 */
export const WORN_EARTH: readonly (readonly [x: number, y: number, rx: number, ry: number])[] = [[118.8, 122.6, 2.8, 4.2], [118.6, 127.5, 1.4, 1.8], [99.6, 84, 1.3, 1.3], [100.8, 86.6, 3, 1.6], [101.6, 90, 1.4, 1.6]];
