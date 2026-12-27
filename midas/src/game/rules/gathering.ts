// 채집 규칙: 나무 베기(도끼), 광석 캐기(곡괭이), 약초 뜯기·꽃 꺾기·섬유 뜯기(맨손). 몇 번 치면 쓰러지거나 부서지고(약초는 한 번에 뽑힌다), 그 대상의 재료가 나온다.
// 대상은 여섯 가지다:
//   - 벌목 나무(map.ts LOGGING_TREES): 지역마다 심은 Crafting 나무 5종. 밑동 한 칸
//   - 큰 나무(map.ts BIG_TREES): 남서 가을빛 구릉 단풍나무, 남동 고대 단풍 숲 고목·마른 고목. 밑동이 여러 칸이다
//   - 광맥(map.ts ORE_NODES): 바이킹 철, 요정 주석, 남서 구리, 남동 석탄. 지역마다 그 지역에서만 난다. 돌 광맥은 네 지역에 여섯 곳씩 있다.
//     예외로 성벽 동남쪽 옆 동쪽 광산(map.ts MINE)에 철·구리가 조금 있다. 가깝지만 대가가 있다(MINE_RULES: 적고, 뒤틀린 자가 잦다).
//     금·은·보석은 사람 몸에서 나는 재질(금광인)이라 땅에서 캐지 않는다
//   - 약초(map.ts HERB_NODES): 바이킹 사리풀, 요정 버섯·벨라돈나, 남서 양귀비, 남동 만드라고라. 칸을 막지 않고, 겨울에는 시들어 뜯지 못한다
//   - 꽃 덤불(map.ts FLOWER_NODES): 바이킹 수레국화, 요정 패랭이꽃, 남서 금잔화, 남동 들장미. 약초와 같이 맨손으로 꺾고 겨울엔 시든다.
//     팔지 않고 선물로 쓴다(village/gifts.ts: 사람마다 좋아하는 꽃이 하나 있다)
//   - 섬유 식물(map.ts FIBER_NODES): 바이킹 아마·대마, 요정 모시풀, 남서 목화, 남동 용설란. 맨손으로 뜯고 겨울엔 시든다. 재봉사가 사 준다
//   - 산딸기(map.ts BERRY_NODES): 성 안 풀밭 덤불. 맨손으로 따서 먹는다. 팔 데는 없고 겨울엔 시든다
//   - 주인공 집 아래(스타듀밸리처럼 집 둘레에서 줍는 것): 나무(LOGGING_TREES의 homeTree, 잡목 '나무'), 큰 바위(map.ts BOULDERS, 2칸, 곡괭이로만 깨고
//     돌이 많이 나온다. 가끔 석탄), 풀(map.ts GRASS_NODES, 맨손이나 낫, 겨울에도 뜯는다). 나무·돌은 목수, 풀은 재봉사가 사 준다
// 다 치고 나면 그루터기·빈 바위가 남고(G.depleted: 대상 열쇠 칸 → 친 날), 대상마다 정한 날이 지나면 되살아난다.
// 그루터기·빈 바위도 지나가지 못한다(타일은 그대로). 약초 자리는 원래 지나다닐 수 있다.
// 플레이어 쪽 흐름(0.5초 동작, 소리, 턴, 사고팔기)은 player/gathering.ts가 맡는다. 여기서는 할 수 있는지 보고 결과를 한 번 바꾼다

import { G } from '../core/state';
import { J } from '../core/korean';
import { dayOf, seasonOf } from '../core/time';
import type { Player } from '../core/types';
import { hash01 } from '../core/random';
import { BERRY_NODES, BIG_TREES, BOULDERS, FIBER_NODES, FLOWER_NODES, GRASS_NODES, HERB_NODES, I, LOGGING_TREES, ORE_NODES, type BigTreeKind, type FiberKind, type FlowerKind, type HerbKind, type LogTreeKind, type OreKind } from '../map/map';
import { CAVE_ORES } from '../map/caves';
import { addItem, BAG_FULL_MSG, countItem, hasRoom, holding, ITEM_NAMES } from '../player/inventory';
import { farmTarget } from './farming';
import { WORK_COST, canSpendStamina, trySpendStamina } from './stamina';
import { TOOL_TIERS, toolTier, type ToolTier } from './tools';

export type GatherKind = LogTreeKind | BigTreeKind | OreKind | HerbKind | FlowerKind | FiberKind | 'boulder' | 'grass' | 'berry';
/** 사서 쓰는 도구 */
export type GatherTool = 'axe' | 'pickaxe';
/** 채집하는 손: 도구 또는 맨손(약초) */
export type GatherHand = GatherTool | 'hand';

/** 한 번 칠 때 드는 기력 */
const STAMINA: Record<GatherHand, number> = { axe: WORK_COST.axe, pickaxe: WORK_COST.pickaxe, hand: WORK_COST.hand };

/**
 * 대상마다 이름, 다 치기까지의 횟수, 나오는 재료(아이템·개수), 되살아나는 날 수(한 계절이 30일), 쓰는 도구.
 * 큰 나무는 오래 찍어야 하고 통나무가 많이 나오는 대신 늦게 자란다. 광맥은 모두 사흘이면 다시 드러난다(사용자 결정).
 * minTier = 캘 수 있는 가장 낮은 연장 단계(없으면 처음 주는 도구로 된다). 쇠 곡괭이로 돌·구리·철, 구리 곡괭이부터 석탄·주석(사용자 결정)
 * nMax가 있으면 n~nMax개 사이에서 대상 칸과 날로 정한다(hash01, 난수를 새로 뽑지 않는다)
 */
export const GATHER_INFO: Record<GatherKind, { name: string; hits: number; item: string; n: number; nMax?: number; regrow: number; tool: GatherHand; minTier?: ToolTier }> = {
  // 주인공 집 아래: 나무는 잡목 2~3개, 큰 바위는 돌 4~6개(셋 중 하나는 석탄 1개 더)에 두 계절 뒤 다시 생긴다, 풀은 1~2줌에 사흘
  homeTree: { name: '나무', hits: 3, item: 'wood', n: 2, nMax: 3, regrow: 20, tool: 'axe' },
  boulder: { name: '큰 바위', hits: 5, item: 'stone', n: 4, nMax: 6, regrow: 60, tool: 'pickaxe' },
  grass: { name: '풀', hits: 1, item: 'fiberGrass', n: 1, nMax: 2, regrow: 3, tool: 'hand' },
  berry: { name: '산딸기', hits: 1, item: 'wildBerry', n: 2, regrow: 4, tool: 'hand' },
  oak: { name: '참나무', hits: 3, item: 'logOak', n: 2, regrow: 20, tool: 'axe' },
  hickory: { name: '히코리', hits: 4, item: 'logHickory', n: 3, regrow: 20, tool: 'axe' },
  pine: { name: '소나무', hits: 4, item: 'logPine', n: 3, regrow: 20, tool: 'axe' },
  willow: { name: '버드나무', hits: 5, item: 'logWillow', n: 4, regrow: 20, tool: 'axe' },
  birch: { name: '자작나무', hits: 4, item: 'logBirch', n: 3, regrow: 20, tool: 'axe' },
  maple: { name: '단풍나무', hits: 6, item: 'logMaple', n: 5, regrow: 30, tool: 'axe' },
  ancient: { name: '고목', hits: 8, item: 'logAncient', n: 6, regrow: 40, tool: 'axe' },
  deadwood: { name: '마른 고목', hits: 5, item: 'logAncient', n: 3, regrow: 40, tool: 'axe' },
  coal: { name: '석탄 광맥', hits: 4, item: 'oreCoal', n: 3, regrow: 3, tool: 'pickaxe', minTier: 1 },
  tin: { name: '주석 광맥', hits: 5, item: 'oreTin', n: 2, regrow: 3, tool: 'pickaxe', minTier: 1 },
  copper: { name: '구리 광맥', hits: 5, item: 'oreCopper', n: 2, regrow: 3, tool: 'pickaxe' },
  iron: { name: '철 광맥', hits: 6, item: 'oreIron', n: 2, regrow: 3, tool: 'pickaxe' },
  stone: { name: '돌 광맥', hits: 4, item: 'stone', n: 8, nMax: 12, regrow: 3, tool: 'pickaxe' },
  // 약초는 한 번에 뽑히고 닷새면 다시 돋는다
  henbane: { name: '사리풀', hits: 1, item: 'herbHenbane', n: 2, regrow: 5, tool: 'hand' },
  mushroom: { name: '버섯', hits: 1, item: 'herbMushroom', n: 2, regrow: 5, tool: 'hand' },
  belladonna: { name: '벨라돈나', hits: 1, item: 'herbBelladonna', n: 1, regrow: 6, tool: 'hand' },
  poppy: { name: '양귀비', hits: 1, item: 'herbPoppy', n: 1, regrow: 5, tool: 'hand' },
  mandrake: { name: '만드라고라', hits: 1, item: 'herbMandrake', n: 1, regrow: 7, tool: 'hand' },
  // 꽃은 한 덤불에서 두 송이를 꺾고 사흘이면 다시 핀다
  cornflower: { name: '수레국화', hits: 1, item: 'flowerCornflower', n: 2, regrow: 3, tool: 'hand' },
  pink: { name: '패랭이꽃', hits: 1, item: 'flowerPink', n: 2, regrow: 3, tool: 'hand' },
  marigold: { name: '금잔화', hits: 1, item: 'flowerMarigold', n: 2, regrow: 3, tool: 'hand' },
  briar: { name: '들장미', hits: 1, item: 'flowerBriar', n: 2, regrow: 3, tool: 'hand' },
  // 섬유 식물은 한 포기에서 두 줌이 나오고 닷새면 다시 자란다
  linen: { name: '아마', hits: 1, item: 'fiberLinen', n: 2, regrow: 5, tool: 'hand' },
  cotton: { name: '목화', hits: 1, item: 'fiberCotton', n: 2, regrow: 5, tool: 'hand' },
  hemp: { name: '대마', hits: 1, item: 'fiberHemp', n: 2, regrow: 5, tool: 'hand' },
  ramie: { name: '모시풀', hits: 1, item: 'fiberRamie', n: 2, regrow: 5, tool: 'hand' },
  agave: { name: '용설란', hits: 1, item: 'fiberAgave', n: 2, regrow: 5, tool: 'hand' },
};

/** 따서 바로 먹는 것: 한 줌이 채우는 끼니. 곳간에 두거나 팔지는 않는다 */
export const WILD_FOOD: Record<string, { meals: number; unit: string }> = { wildBerry: { meals: 1, unit: '줌' } };

/** 재료 값 (닢). 통나무는 목수가, 광석은 대장장이가 사 준다. 멀리·크게 자란 나무, 단단한 광석일수록 비싸다 */
export const LOG_PRICES: Record<string, number> = {
  logOak: 2, logPine: 2, logHickory: 3, logWillow: 3, logBirch: 4, logMaple: 5, logAncient: 6,
};
export const ORE_PRICES: Record<string, number> = { oreCoal: 3, oreTin: 4, oreCopper: 5, oreIron: 6 };
/** 주괴 값 (닢). 용광로로 녹인 주괴(rules/smelting.ts)를 대장장이가 광석보다 비싸게 사 준다 */
export const INGOT_PRICES: Record<string, number> = { ingotCopper: 30, ingotBronze: 32, ingotIron: 40 };
/** 대장장이가 사는 것 (광석 + 주괴) */
export const SMITH_BUYS: Record<string, number> = { ...ORE_PRICES, ...INGOT_PRICES };
/** 약초 값 (닢). 의원이 약재로 사 준다. 한 번에 적게 나오는 것일수록 비싸다 */
export const HERB_PRICES: Record<string, number> = { herbHenbane: 2, herbMushroom: 2, herbBelladonna: 4, herbPoppy: 4, herbMandrake: 5 };
/** 꽃 아이템 (선물로 쓴다. village/gifts.ts) */
/** 섬유 값 (닢). 재봉사가 실감으로 사 준다 */
export const FIBER_PRICES: Record<string, number> = { fiberLinen: 2, fiberHemp: 2, fiberCotton: 3, fiberRamie: 3, fiberAgave: 4 };
/** 집 둘레·버려진 밭에서 나오는 흔한 재료 값 (닢). 나무(잡목)·돌은 목수가, 풀은 재봉사가 하나에 1닢에 사 준다 */
export const COMMON_PRICES: Record<string, number> = { wood: 1, stone: 1, fiberGrass: 1 };
/** 목수가 사는 것 (통나무 + 잡목·돌), 재봉사가 사는 것 (섬유 + 풀) */
export const CARPENTER_BUYS: Record<string, number> = { ...LOG_PRICES, wood: 1, stone: 1 };
export const TAILOR_BUYS: Record<string, number> = { ...FIBER_PRICES, fiberGrass: 1 };

function cheapestFirst(prices: Record<string, number>): string[] {
  return Object.keys(prices).sort((a, b) => prices[a] - prices[b] || a.localeCompare(b, 'en'));
}

/**
 * 장인이 곳간에서 꺼내 쓰는 재료 묶음과 꺼내는 순서 (village/tradeEconomy.ts consumeMaterial).
 * 묶음 안의 재료는 서로 대신 쓴다. 철이 떨어져도 구리가 있으면 농기구를 만든다
 */
export const ARTISAN_MATERIALS = {
  tool: ['ingotIron', 'ingotBronze', 'ingotCopper', 'oreIron', 'oreCopper', 'oreTin'], // 녹여 둔 주괴부터 쓴다
  forging: ['oreCoal'],
  carpentry: ['wood', 'stone', ...cheapestFirst(LOG_PRICES)],
  clinic: cheapestFirst(HERB_PRICES),
  cloth: cheapestFirst(TAILOR_BUYS),
} as const satisfies Record<string, readonly string[]>;
export type MaterialGroup = keyof typeof ARTISAN_MATERIALS;

/** 묶음마다 하루에 가장 많이 쓰는 수. 장인 시작 재고(farmEconomy.ts ARTISAN_START_STOCK)는 이 수 × 120일이다 */
export const MATERIAL_DAILY_USE: Record<MaterialGroup, number> = { tool: 1, forging: 3, carpentry: 2, clinic: 3, cloth: 2 };
/** 남은 재료가 이 날수 몫 이하이면 품귀(사는 값 +50%), 하나도 없으면 급구(×2) */
export const MATERIAL_LOW_DAYS = 10;
/** 대화·꼬리표에 쓰는 묶음 이름 */
export const MATERIAL_GROUP_NAME: Record<MaterialGroup, string> = { tool: '쇠광석', forging: '석탄', carpentry: '목재', clinic: '약초', cloth: '섬유' };
/** 장인 직업마다 쓰는 묶음 */
export const JOB_MATERIALS: Record<string, readonly MaterialGroup[]> = {
  대장장이: ['tool', 'forging'],
  '목수 겸 수레공': ['carpentry'],
  의원: ['clinic'],
  재봉사: ['cloth'],
};

const GROUP_OF = new Map<string, MaterialGroup>();
for (const [group, ids] of Object.entries(ARTISAN_MATERIALS) as [MaterialGroup, readonly string[]][]) for (const id of ids) GROUP_OF.set(id, group);
/** 이 재료가 속한 묶음. 장인이 쓰지 않는 물건이면 undefined */
export const materialGroupOf = (item: string): MaterialGroup | undefined => GROUP_OF.get(item);

/** 곳간(goods)에 남은 이 묶음 재료 합계 */
export function materialStock(goods: Record<string, number> | undefined, group: MaterialGroup): number {
  return ARTISAN_MATERIALS[group].reduce((sum, id) => sum + (goods?.[id] ?? 0), 0);
}

/** 남은 수량으로 본 품귀 단계 (0=넉넉, 1=품귀 +50%, 2=급구 ×2) */
export function materialTierAt(stock: number, group: MaterialGroup): 0 | 1 | 2 {
  if (stock <= 0) return 2;
  return stock <= MATERIAL_LOW_DAYS * MATERIAL_DAILY_USE[group] ? 1 : 0;
}

/** 이 곳간에서 이 묶음의 품귀 단계 */
export const materialTier = (goods: Record<string, number> | undefined, group: MaterialGroup) => materialTierAt(materialStock(goods, group), group);
export const FLOWER_ITEMS = ['flowerCornflower', 'flowerPink', 'flowerMarigold', 'flowerBriar'] as const;

/** 칠 수 있는 대상 하나: key = 다 친 기록에 쓰는 칸(벌목 나무·광맥은 그 칸, 큰 나무는 밑동 네모의 왼쪽 위 칸) */
export type GatherTarget = { key: number; kind: GatherKind };

const targetByCell = new Map<number, GatherTarget>();
for (const t of LOGGING_TREES) targetByCell.set(I(t.x, t.y), { key: I(t.x, t.y), kind: t.kind });
for (const o of ORE_NODES) targetByCell.set(I(o.x, o.y), { key: I(o.x, o.y), kind: o.ore });
for (const [x, y] of CAVE_ORES) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) targetByCell.set(I(x + dx, y + dy), { key: I(x, y), kind: 'copper' }); // 굴 속 바위는 네 칸짜리다
for (const h of HERB_NODES) targetByCell.set(I(h.x, h.y), { key: I(h.x, h.y), kind: h.herb });
for (const f of FLOWER_NODES) targetByCell.set(I(f.x, f.y), { key: I(f.x, f.y), kind: f.flower });
for (const f of FIBER_NODES) targetByCell.set(I(f.x, f.y), { key: I(f.x, f.y), kind: f.fiber });
for (const b of BERRY_NODES) targetByCell.set(I(b.x, b.y), { key: I(b.x, b.y), kind: 'berry' });
for (const g of GRASS_NODES) targetByCell.set(I(g.x, g.y), { key: I(g.x, g.y), kind: 'grass' });
// 큰 바위는 두 칸 모두 같은 대상 (열쇠는 왼쪽 칸)
for (const b of BOULDERS) for (const dx of [0, 1]) targetByCell.set(I(b.x + dx, b.y), { key: I(b.x, b.y), kind: 'boulder' });
for (const t of BIG_TREES) {
  if (!t.base) continue;
  const target = { key: I(t.base.x, t.base.y), kind: t.kind };
  for (let y = t.base.y; y < t.base.y + t.base.h; y++) for (let x = t.base.x; x < t.base.x + t.base.w; x++) targetByCell.set(I(x, y), target);
}
const kindByKey = new Map([...targetByCell.values()].map((t) => [t.key, t.kind]));

/** 이 칸이 칠 수 있는 대상(나무 밑동·광맥·약초·꽃·섬유 식물)이면 그 대상 */
export const gatherTargetAt = (cell: number) => targetByCell.get(cell);

/** 이 대상을 다 쳤을 때 나오는 개수 (nMax가 있으면 대상 칸과 날로 고정된 값) */
export function gatherCount(kind: GatherKind, key: number, day = dayOf()): number {
  const info = GATHER_INFO[kind];
  if (!info.nMax) return info.n;
  return info.n + Math.floor(hash01(key, day, 523) * (info.nMax - info.n + 1));
}
/** 큰 바위에서 덤으로 석탄이 나오나 (셋 중 하나꼴, 대상 칸과 날로 고정) */
export const boulderCoal = (key: number, day = dayOf()) => hash01(key, day, 977) < 1 / 3;

/** 그 연장 단계로 이 대상을 다 치기까지 칠 횟수: ceil(대상 횟수 / 타격력), 최소 1 (rules/tools.ts TOOL_TIERS) */
export function hitsNeeded(kind: GatherKind, tier: ToolTier = 0): number {
  return Math.max(1, Math.ceil(GATHER_INFO[kind].hits / TOOL_TIERS[tier].power));
}

/** 이 사람의 연장으로 이 대상을 칠 수 있나 (단계만 본다. 가졌는지·들었는지는 applyGather) */
export function tierEnough(actor: Player, kind: GatherKind): boolean {
  const { tool, minTier = 0 } = GATHER_INFO[kind];
  return tool === 'hand' || toolTier(actor, tool) >= minTier;
}
/** 곡괭이를 from에서 to 단계로 올리면 새로 캐지는 것 이름 (대장장이 [도구 강화] 줄에 붙인다) */
export const newlyMined = (from: ToolTier, to: ToolTier): string[] =>
  Object.values(GATHER_INFO).filter((g) => g.tool === 'pickaxe' && (g.minTier ?? 0) > from && (g.minTier ?? 0) <= to).map((g) => g.name);

/** 맨손으로 뜯는 것(약초·꽃)인가 */
export const isHandPicked = (kind: GatherKind) => GATHER_INFO[kind].tool === 'hand';
/** 꽃인가 */
export const isFlower = (kind: GatherKind) => GATHER_INFO[kind].item.startsWith('flower');
/** 섬유 식물인가 */
export const isFiber = (kind: GatherKind) => GATHER_INFO[kind].item.startsWith('fiber');
/** 맨손 채집 동작 이름 (HUD 버튼·기력 모자람 문구) */
export const handPickLabel = (kind: GatherKind) => (kind === 'grass' ? '풀 뜯기' : kind === 'berry' ? '산딸기 따기' : isFlower(kind) ? '꽃 꺾기' : isFiber(kind) ? '섬유 뜯기' : '약초 뜯기');
/** 약초·꽃이 시드는 철인가 (겨울에는 모두 시들어 뜯지 못한다. 그림도 시든 모양: render.ts) */
export const herbsWithered = () => seasonOf(dayOf()) === '겨울';

/**
 * 동쪽 광산(map.ts MINE)의 대가. 성에서 가까운 대신 지대 광맥보다 적고(광맥 수는 생성기 scripts/build-walled-town.mjs MINE.ores),
 * 곁을 지나면 길 위 조우가 잦다(combat/encounters.ts maybeEncounter). 숫자는 임시
 */
export const MINE_RULES = { encounterMul: 2, nearPad: 6 } as const;

/** 이 대상(key)이 다시 살아나기까지 걸리는 날 */
export function regrowDaysOf(key: number, kind: GatherKind = kindByKey.get(key)!): number {
  return GATHER_INFO[kind].regrow;
}

/** 이 대상(key)이 지금 다 친 상태(그루터기·빈 바위·뜯긴 약초)인가 */
export function isDepleted(key: number): boolean {
  const day = G.depleted[key];
  const kind = kindByKey.get(key);
  return day !== undefined && !!kind && dayOf() - day < regrowDaysOf(key, kind);
}

/** 날이 찬 대상을 되살린다 (world.ts 자정). 지도가 바뀌어 없어진 대상 기록도 지운다 */
export function regrowGathered() {
  for (const key of Object.keys(G.depleted)) if (!isDepleted(Number(key))) delete G.depleted[Number(key)];
}

/** 오늘 이 대상을 몇 번 쳤나 (key → 횟수). 반쯤 치다 둔 것은 저장하지 않는다: 불러오면 처음부터 */
const hits = new Map<number, number>();

type GatherResult =
  | { status: 'failed'; message: string }
  | { status: 'done'; message: string; warning: string; finished: boolean; key: number; tool: GatherHand };

const TOOL_NAME: Record<GatherTool, string> = { axe: '도끼', pickaxe: '곡괭이' };

/**
 * 도끼질·곡괭이질 한 번. cell = 바라보는 칸. dry = true면 아무것도 바꾸지 않고(기력도 쓰지 않고) 할 수 있는지만 본다.
 * 도구는 손에 드는 칸이 아니라 소지품에 있으면 된다
 */
export function applyGather(actor: Player, cell: number, dry = false): GatherResult {
  const fail = (message: string): GatherResult => ({ status: 'failed', message });
  if (G.dead || G.paused || G.monthRun || actor.gone || actor.jailedUntil > G.mins || actor.form === 'twisted') return fail('');
  const target = gatherTargetAt(cell);
  if (!target || cell !== farmTarget(actor)) return fail('');
  const info = GATHER_INFO[target.kind];
  const tree = info.tool === 'axe';
  if (info.tool === 'hand') return gatherHerb(actor, target, dry);
  if (isDepleted(target.key)) {
    const left = regrowDaysOf(target.key, target.kind) - (dayOf() - G.depleted[target.key]);
    return fail(tree ? `${info.name} 그루터기만 남았다. ${left}일쯤 지나면 다시 자란다.` : `${info.name}은 다 캐냈다. ${left}일쯤 지나면 다시 드러난다.`);
  }
  if (countItem(actor.inv, info.tool) < 1) {
    if (target.kind === 'boulder') return fail('맨손으로는 꿈쩍도 않는다. 곡괭이가 필요하다.');
    return fail(`${J(info.name, '을', '를')} ${tree ? '베려면' : '캐려면'} ${J(TOOL_NAME[info.tool], '이', '가')} 있어야 한다.`);
  }
  // 가졌어도 아이템 줄에서 그 도구를 골라 손에 들어야 친다
  if (!holding(actor, info.tool)) return fail(`${J(TOOL_NAME[info.tool], '을', '를')} 손에 들어야 한다. 아이템 줄에서 ${TOOL_NAME[info.tool]} 칸을 고른다.`);
  // 단계가 모자라면 기력도 쓰지 않는다
  if (!tierEnough(actor, target.kind)) return fail(`${J(info.name, '은', '는')} 이 ${TOOL_NAME[info.tool]}로는 깨지지 않는다. ${TOOL_TIERS[info.minTier!].name} ${TOOL_NAME[info.tool]}부터 캘 수 있다.`);
  if (!hasRoom(actor.inv, info.item)) return fail(BAG_FULL_MSG);
  const base = { warning: '', finished: false, key: target.key, tool: info.tool };
  // 확인만 할 때는 기력을 쓰지 않는다. 모자라면 trySpendStamina가 쓰지 않고 까닭만 돌려준다
  if (dry && canSpendStamina(actor, STAMINA[info.tool])) return { status: 'done', message: '', ...base };
  const paid = trySpendStamina(actor, STAMINA[info.tool], tree ? '나무 베기' : '광석 캐기');
  if (!paid.ok) return fail(paid.message);
  const warning = paid.message;
  const n = (hits.get(target.key) ?? 0) + 1;
  const need = hitsNeeded(target.kind, toolTier(actor, info.tool));
  if (n < need) {
    hits.set(target.key, n);
    const msg = tree ? `도끼날이 ${info.name} 밑동에 박힌다. (${n}/${need})` : `곡괭이가 ${J(info.name, '을', '를')} 때린다. 돌가루가 튄다. (${n}/${need})`;
    return { status: 'done', message: msg, ...base, warning };
  }
  hits.delete(target.key);
  const got = gatherCount(target.kind, target.key);
  const coal = target.kind === 'boulder' && boulderCoal(target.key);
  G.depleted[target.key] = dayOf();
  addItem(actor.inv, info.item, got);
  // 석탄 칸이 없으면 못 챙긴다 (돌 자리는 미리 확인했다). 문구는 실제로 챙겼는지에 맞춘다
  const coalNote = !coal ? '' : addItem(actor.inv, 'oreCoal', 1) ? ' 틈에 박힌 석탄 한 덩이도 나왔다.' : ' 틈에 석탄 한 덩이가 박혀 있었지만, 가방이 가득 차서 챙기지 못했다.';
  const msg = tree
    ? `${J(info.name, '이', '가')} 쓰러졌다. ${ITEM_NAMES[info.item]} ${got}개를 챙겼다.`
    : `${J(info.name, '이', '가')} 쪼개졌다. ${ITEM_NAMES[info.item]} ${got}개를 주웠다.${coalNote}`;
  return { status: 'done', message: msg, ...base, warning, finished: true };
}

/** 약초 한 포기 뜯기·꽃 꺾기: 맨손, 한 번에 끝난다. 겨울에는 시들어 뜯을 게 없다 */
function gatherHerb(actor: Player, target: GatherTarget, dry: boolean): GatherResult {
  const info = GATHER_INFO[target.kind];
  const flower = isFlower(target.kind);
  // 집 아래 풀은 겨울에도 뜯는다 (약초·꽃·섬유 식물만 시든다)
  if (target.kind !== 'grass' && herbsWithered()) return { status: 'failed', message: `${J(info.name, '이', '가')} 겨울바람에 시들었다. 봄이 와야 다시 돋는다.` };
  if (isDepleted(target.key)) {
    const left = regrowDaysOf(target.key, target.kind) - (dayOf() - G.depleted[target.key]);
    return { status: 'failed', message: flower ? `${info.name}은 꺾어 간 덤불만 남았다. ${left}일쯤 지나면 다시 핀다.` : `${info.name}은 뜯어 간 자리만 남았다. ${left}일쯤 지나면 다시 돋는다.` };
  }
  if (!hasRoom(actor.inv, info.item)) return { status: 'failed', message: BAG_FULL_MSG };
  const base = { warning: '', finished: false, key: target.key, tool: 'hand' as const };
  if (dry && canSpendStamina(actor, STAMINA.hand)) return { status: 'done', message: '', ...base };
  const paid = trySpendStamina(actor, STAMINA.hand, handPickLabel(target.kind));
  if (!paid.ok) return { status: 'failed', message: paid.message };
  const got = gatherCount(target.kind, target.key);
  G.depleted[target.key] = dayOf();
  addItem(actor.inv, info.item, got);
  const msg = target.kind === 'berry' ? `산딸기 ${got}줌을 땄다.` : target.kind === 'grass' ? `풀을 한 움큼 뜯었다. ${ITEM_NAMES[info.item]} ${got}줌을 얻었다.` : flower ? `${info.name} ${info.n}송이를 꺾었다.` : isFiber(target.kind) ? `${info.name} 줄기를 끊어 냈다. ${ITEM_NAMES[info.item]} ${info.n}줌.` : `${J(info.name, '을', '를')} 뿌리째 뽑았다. ${ITEM_NAMES[info.item]} ${info.n}개.`;
  return { status: 'done', message: msg, ...base, warning: paid.message, finished: true };
}
