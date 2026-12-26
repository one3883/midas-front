// 벌목 나무 (Minifantasy Crafting And Professions · Logging 시트의 나무 5종).
// 지도 생성기(scripts/build-walled-town.mjs)가 지역마다 '벌목 나무'(type loggingTree) 점을 남기고, 밑동 한 칸만 충돌로 막는다.
// 그림은 지도에 굽지 않고 여기서 계절 색으로 따로 그린다:
// 잎 픽셀을 밝기 순서로 줄 세운 뒤, 계절마다 정한 다섯 단계 색(어두움 → 밝음)에 차례로 맞춘다.
// 소나무는 늘푸른나무라 겨울에만 밝은 쪽 잎이 눈으로 덮이고, 자작나무 원본은 이미 가을 잎이라 가을에는 그대로 쓴다.

import type { Season } from '../core/time';
import type { RGB } from '../core/types';
import { dropBakedShadow } from './seasonLook';
import { SHEET, canvas, cut, type Rect } from './world';

import type { BigTreeKind, FiberKind, FlowerKind, HerbKind, LogTreeKind, OreKind } from '../map/map';

const cache = new Map<string, HTMLCanvasElement>();

/** 시트 조각 [x, y, 폭, 높이]와 밑동 가운데(조각 왼쪽에서 px). 생성기 LOG_TREE_ART와 같게 둔다 */
export const LOG_TREE_ART: Record<LogTreeKind, { rect: Rect; anchor: number }> = {
  oak: { rect: [13, 38, 21, 25], anchor: 10.5 },
  hickory: { rect: [49, 32, 30, 31], anchor: 14.5 },
  pine: { rect: [93, 24, 22, 39], anchor: 10.5 },
  willow: { rect: [128, 21, 40, 42], anchor: 21.5 },
  birch: { rect: [177, 9, 30, 54], anchor: 15 },
  homeTree: { rect: [13, 38, 21, 25], anchor: 10.5 }, // 주인공 집 아래 나무: 참나무 그림
};

/** 벤 뒤 남는 그루터기 조각과 밑동 가운데. 나무 그림과 밑동 자리를 맞췄다 */
export const STUMP_ART: Record<LogTreeKind, { rect: Rect; anchor: number }> = {
  oak: { rect: [19, 70, 10, 9], anchor: 4.5 },
  hickory: { rect: [57, 70, 14, 9], anchor: 6.5 },
  pine: { rect: [95, 70, 16, 9], anchor: 8.5 },
  willow: { rect: [141, 70, 17, 9], anchor: 8.5 },
  birch: { rect: [187, 70, 10, 9], anchor: 5 },
  homeTree: { rect: [19, 70, 10, 9], anchor: 4.5 },
};

/** 그루터기 그림 (계절과 상관없다) */
export function stumpImg(kind: LogTreeKind): HTMLCanvasElement | null {
  const key = `stump-${kind}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (!SHEET.craftLogging) return null;
  const c = cut('craftLogging', STUMP_ART[kind].rect);
  cache.set(key, c);
  return c;
}

/** 광맥 바위(8×8)와 다 캔 빈 바위(8×5): Mining 시트의 x. 생성기 ORE_X와 같게 둔다 */
export const ORE_ART_X: Record<Exclude<OreKind, 'stone'>, number> = { coal: 24, tin: 40, iron: 56, copper: 72 };
/** 광맥 그림 [x, y, 폭, 높이] (다 캤으면 빈 바위) */
export const oreRect = (ore: keyof typeof ORE_ART_X, depleted: boolean): readonly [number, number, number, number] =>
  depleted ? [ORE_ART_X[ore], 75, 8, 5] : [ORE_ART_X[ore], 8, 8, 8];

/** 약초 그림 x (Potion Herbs 시트. 생성기 HERB_X와 같게 둔다) */
export const HERB_ART_X: Record<HerbKind, number> = { mandrake: 8, mushroom: 24, henbane: 40, belladonna: 56, poppy: 72 };
/** 약초 그림 [x, y, 폭, 높이]: 다 자란 포기, 뜯겼거나 겨울에 시들었으면 남은 줄기 */
export const herbRect = (herb: HerbKind, gone: boolean): readonly [number, number, number, number] => [HERB_ART_X[herb], gone ? 24 : 8, 8, 8];

/** 섬유 식물 그림 x (Fibres Plants 시트. 생성기 FIBER_X와 같게 둔다). 뜯겼거나 겨울이면 남은 줄기(y=24) */
export const FIBER_ART_X: Record<FiberKind, number> = { linen: 8, cotton: 24, hemp: 40, ramie: 56, agave: 72 };
export const fiberRect = (fiber: FiberKind, gone: boolean): readonly [number, number, number, number] => [FIBER_ART_X[fiber], gone ? 24 : 8, 8, 8];

/** 꽃 덤불 그림 x (Plants & Foliage Green_Forest 시트 y=32 줄 8×8. 생성기 FLOWER_X와 같게 둔다). 꺾였거나 겨울이면 꽃 없는 초록 덤불(x=16) */
export const FLOWER_ART_X: Record<FlowerKind, number> = { cornflower: 120, pink: 224, briar: 328, marigold: 432 };
export const flowerRect = (flower: FlowerKind, gone: boolean): readonly [number, number, number, number] => [gone ? 16 : FLOWER_ART_X[flower], 32, 8, 8];

/** 큰 나무를 베면 남는 그루터기: 단풍나무는 1배, 고목·마른 고목은 2배로 그린다 (render.ts) */
export const BIG_STUMP: Record<BigTreeKind, LogTreeKind> = { maple: 'hickory', ancient: 'willow', deadwood: 'oak' };
export const BIG_STUMP_SCALE: Record<BigTreeKind, number> = { maple: 1, ancient: 2, deadwood: 2 };

/** 큰 나무 계절 시트 (생성기 big_trees*.png. 원본이 가을) */
const BIG_SHEET_KEY: Record<Season, string> = { 봄: 'bigTreesSpring', 여름: 'bigTreesSummer', 가을: 'bigTrees', 겨울: 'bigTreesWinter' };
const bigSheets = new Map<HTMLImageElement, HTMLCanvasElement>();
/** 시트에 박힌 왼쪽 아래 그림자는 지운다. 그림자는 해를 따라 따로 드리운다 (render.ts standingShadows) */
export function bigTreeSheet(season: Season): HTMLCanvasElement | null {
  const src = SHEET[BIG_SHEET_KEY[season]] ?? SHEET.bigTrees;
  if (!src) return null;
  let sheet = bigSheets.get(src);
  if (!sheet) bigSheets.set(src, sheet = dropBakedShadow(src));
  return sheet;
}

type Ramp = readonly [RGB, RGB, RGB, RGB, RGB];
const RAMP: Record<Season, Ramp> = {
  봄: [[22, 52, 28], [40, 92, 36], [70, 138, 44], [118, 182, 62], [178, 222, 104]],
  여름: [[14, 44, 30], [24, 72, 38], [38, 108, 46], [62, 146, 58], [110, 186, 84]],
  가을: [[70, 14, 6], [132, 36, 12], [194, 74, 22], [226, 134, 28], [250, 196, 70]],
  겨울: [[62, 78, 92], [104, 124, 138], [160, 180, 192], [214, 226, 234], [246, 250, 252]],
};

/** 잎 픽셀인가: 초록 잎 나무는 초록이 붉은빛보다 뚜렷이 센 색, 자작나무는 붉은 잎 */
function isLeaf(kind: LogTreeKind, r: number, g: number): boolean {
  return kind === 'birch' ? r > g + 40 && r > 60 : g > r + 15;
}

const lum = (r: number, g: number, b: number) => r * 0.299 + g * 0.587 + b * 0.114;

/** 그 계절의 나무 그림 (시트가 아직 안 읽혔으면 null) */
export function loggingTreeImg(kind: LogTreeKind, season: Season): HTMLCanvasElement | null {
  const key = `${kind}-${season}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (!SHEET.craftLogging) return null;
  const src = cut('craftLogging', LOG_TREE_ART[kind].rect);
  const keepOriginal = (kind === 'pine' && season !== '겨울') || (kind === 'birch' && season === '가을');
  if (keepOriginal) {
    cache.set(key, src);
    return src;
  }
  const [cv, g] = canvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, src.width, src.height);
  // 1) 잎 색을 모아 밝기 순서로 줄 세운다
  const leafColors = new Map<number, number>(); // 색 → 밝기
  for (let k = 0; k < d.data.length; k += 4) {
    if (!d.data[k + 3] || !isLeaf(kind, d.data[k], d.data[k + 1])) continue;
    leafColors.set((d.data[k] << 16) | (d.data[k + 1] << 8) | d.data[k + 2], lum(d.data[k], d.data[k + 1], d.data[k + 2]));
  }
  const order = [...leafColors.entries()].sort((a, b) => a[1] - b[1]).map(([c]) => c);
  // 2) 줄 선 순서대로 계절 색 다섯 단계에 나눠 맞춘다.
  //    소나무 겨울은 밝은 쪽 절반만 눈 색(위 세 단계)으로 바꾸고 어두운 잎은 그대로 둔다
  const ramp = RAMP[season];
  const map = new Map<number, RGB>();
  order.forEach((c, i) => {
    const t = order.length > 1 ? i / (order.length - 1) : 0.5;
    if (kind === 'pine') {
      if (t >= 0.5) map.set(c, ramp[2 + Math.round((t - 0.5) * 2 * 2)]);
    } else map.set(c, ramp[Math.round(t * 4)]);
  });
  for (let k = 0; k < d.data.length; k += 4) {
    const to = map.get((d.data[k] << 16) | (d.data[k + 1] << 8) | d.data[k + 2]);
    if (!to || !d.data[k + 3]) continue;
    d.data[k] = to[0];
    d.data[k + 1] = to[1];
    d.data[k + 2] = to[2];
  }
  g.putImageData(d, 0, 0);
  cache.set(key, cv);
  return cv;
}
