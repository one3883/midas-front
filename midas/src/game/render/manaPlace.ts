// Mana Seed 시험판의 땅·집·소품 조각표 (건물은 manaTown.ts). 순수 자료와 계산만 둔다: 묶는 스크립트(scripts/pack-mana.mjs)와 게임(render/mana.ts)이 함께 읽는다.
// 자리는 모두 원본 시트의 칸(16점) 단위다. 원본은 유료라 깃에 없고, 묶은 그림도 midas/mana-seed/place/에만 둔다.

export type Season4 = '봄' | '여름' | '가을' | '겨울';
export const SEASONS4: readonly Season4[] = ['봄', '여름', '가을', '겨울'];
/** 원본 시트(packs/ 아래, .png 뺀 이름)에서 오려 낼 자리. dye = 꽃잎 색 바꾸기 */
export interface Cut { file: string; at: readonly [x: number, y: number, w: number, h: number]; dye?: 'gold' | 'pale' }

// ───────── 소품 ─────────
const FOREST: Record<Season4, string> = {
  봄: 'Spring Forest 4.3a/spring sheets/spring', 여름: 'Summer Forest 4.3/summer sheets/summer',
  가을: 'Autumn Forest 4.3a/autumn sheets/autumn', 겨울: 'Winter Forest 4.3a/winter sheets/winter (snowy)',
};
const WANG: Record<Season4, string> = { 봄: `${FOREST.봄} forest wang tiles`, 여름: `${FOREST.여름} forest wang tiles`, 가을: `${FOREST.가을} forest wang tiles`, 겨울: 'Winter Forest 4.3a/winter sheets/winter forest wang tiles (snowy)' };
const EXTRAS = 'Farming Crops #1 3.1/farming crops extras 16x16';
const VILLAGE = 'Village Accessories 2.3/village accessories';
const KEEP = 'Fortified Keep 1.3/fortified keep, exterior v01';
const ROOM = 'Thatch Roof Home 4.1/home interiors, thatch roof v1';
const HOME = 'Thatch Roof Home 4.1/home extras, thatch roof';
const COZY = 'Cozy Furnishings 2.3/cozy furnishings';

/** 지도의 나무 → 심는 나무 팩. 숲 나무(5×7칸)보다 작아 밭을 덜 가린다 */
export const TREES = { birch: 'birch', oak: 'chestnut', homeTree: 'maple' } as const;
export type TreeName = (typeof TREES)[keyof typeof TREES];
const TREE_ROW: Record<Season4, number> = { 봄: 0, 여름: 6, 가을: 12, 겨울: 30 };

/** 작물 id → 팩 그림. 없는 작물(분지송이·꽃 셋·하늘줄기)은 옛 그림을 쓴다 */
export const CROP_ART: Readonly<Record<string, string>> = {
  lampWheat: '#1 3.1:wheat', torchCorn: '#1 3.1:cornred', basinRadish: '#2 2.1a:radish', thornBerry: '#2 2.1a:raspberries', frostCabbage: '#1 3.1:cabbage',
  springShepherd: '#1 3.1:spinach', fieldPea: '#1 3.1:peasgreen', basinPotato: '#1 3.1:potatobrown', vineBean: '#1 3.1:beanspinto', honeyMelon: '#2 2.1a:watermelon',
  snowGinseng: '#1 3.1:parsnip', oneBodyGourd: '#1 3.1:pumpkin',
};
export const CROP_STAGES = 5;

const cuts: Record<string, Cut> = {
  soilDry: { file: EXTRAS, at: [4, 0, 1, 1] }, soilWet: { file: EXTRAS, at: [4, 1, 1, 1] },
  well: { file: `${VILLAGE} 48x80`, at: [6, 0, 3, 5] },
  barrel: { file: `${VILLAGE} 16x32`, at: [4, 2, 1, 2] }, wood: { file: `${VILLAGE} 16x32`, at: [13, 2, 1, 2] }, plant: { file: `${VILLAGE} 16x32`, at: [2, 2, 1, 2] }, crate: { file: `${VILLAGE} 16x32`, at: [8, 2, 1, 2] },
  floor: { file: ROOM, at: [0, 9, 5, 4] }, wall: { file: ROOM, at: [17, 14, 4, 2] }, window: { file: ROOM, at: [24, 1, 2, 2] }, windowLit: { file: ROOM, at: [26, 1, 2, 2] }, dark: { file: ROOM, at: [7, 2, 1, 1] },
  bed: { file: HOME, at: [8, 0, 2, 4] }, garlic: { file: HOME, at: [4, 1, 1, 1] }, herbs: { file: HOME, at: [3, 1, 1, 1] },
  dresser: { file: `${COZY} 32x32`, at: [2, 4, 2, 2] }, stool: { file: `${COZY} 16x32`, at: [0, 4, 1, 2] }, basket: { file: `${COZY} 16x32`, at: [7, 0, 1, 2] }, counter: { file: `${COZY} 48x32`, at: [15, 0, 3, 2] },
};
for (const s of SEASONS4) {
  const f = FOREST[s];
  Object.assign(cuts, {
    [`ground|${s}`]: { file: WANG[s], at: [0, 0, 18, 7] }, [`water|${s}`]: { file: WANG[s], at: [6, 7, 3, 5] },
    [`mushroom|${s}`]: { file: `${f} 16x16`, at: [3, 0, 1, 1] }, [`herb|${s}`]: { file: `${f} 16x16`, at: [0, 4, 1, 1] },
    [`rock|${s}`]: { file: `${f} 32x32`, at: [4, 0, 2, 2] }, [`rubble|${s}`]: { file: `${f} 16x16`, at: [0, 3, 1, 1] },
    [`stone0|${s}`]: { file: `${f} 16x16`, at: [2, 3, 1, 1] }, [`stone1|${s}`]: { file: `${f} 16x16`, at: [3, 3, 1, 1] }, [`stone2|${s}`]: { file: `${f} 16x16`, at: [5, 3, 1, 1] },
    [`grass0|${s}`]: { file: `${f} 16x32`, at: [1, 0, 1, 2] }, [`grass1|${s}`]: { file: `${f} 16x32`, at: [2, 0, 1, 2] }, [`grass2|${s}`]: { file: `${f} 16x32`, at: [3, 0, 1, 2] },
    [`grassCut|${s}`]: { file: `${f} 16x32`, at: [0, 1, 1, 1] }, [`shrub|${s}`]: { file: `${f} 16x32`, at: [4, 0, 1, 2] },
    [`bare|${s}`]: { file: `${FOREST[s === '겨울' ? '겨울' : '여름']} 16x16`, at: [1, 4, 1, 1] },
  } satisfies Record<string, Cut>);
  for (const t of Object.values(TREES)) {
    const file = `Growable Trees 1.2/growable tree (${t})`, y = TREE_ROW[s];
    cuts[`tree|${t}|${s}`] = { file, at: [15, y, 5, 6] };
    cuts[`stump|${t}|${s}`] = { file, at: [26, y + 4, 3, 2] };
  }
}
Object.assign(cuts, {
  pave: { file: KEEP, at: [0, 10, 5, 3] }, wallTop: { file: KEEP, at: [12, 3, 2, 1] },
  lowWall: { file: 'Fences & Walls 3.1/low stone wall 16x16', at: [0, 0, 7, 4] },
  'board|hours': { file: `${VILLAGE.replace('accessories', 'signposts')} 48x64`, at: [45, 0, 3, 4] }, 'board|notice': { file: `${VILLAGE.replace('accessories', 'notice boards')} 48x64`, at: [0, 8, 3, 4] },
  tallPlant: { file: `${VILLAGE} 16x48`, at: [0, 0, 1, 3] }, pot0: { file: `${VILLAGE} 16x16`, at: [5, 2, 1, 1] }, pot1: { file: `${VILLAGE} 16x16`, at: [6, 2, 1, 1] }, pot2: { file: `${VILLAGE} 16x16`, at: [7, 2, 1, 1] },
} satisfies Record<string, Cut>);
/** 광장 분수 물줄기의 장 수 */
export const FOUNTAIN_FRAMES = 5;
for (let k = 0; k < FOUNTAIN_FRAMES; k++) cuts[`fountain${k}`] = { file: 'Royal Garden 1.1/royal animations/royal garden, big fountain v01', at: [k * 3, 0, 3, 4] };
const PETAL = `${FOREST.봄} 16x16`;
Object.assign(cuts, {
  'flower|cornflower': { file: PETAL, at: [0, 4, 1, 1] }, 'flower|pink': { file: PETAL, at: [1, 4, 1, 1] },
  'flower|marigold': { file: PETAL, at: [1, 4, 1, 1], dye: 'gold' }, 'flower|briar': { file: PETAL, at: [1, 4, 1, 1], dye: 'pale' },
} satisfies Record<string, Cut>);
for (const [id, art] of Object.entries(CROP_ART)) {
  const [pack, name] = art.split(':');
  cuts[`crop|${id}`] = { file: `Farming Crops ${pack}/sheets by crop/farming crops (${name}) 16x32`, at: [3, 0, CROP_STAGES, 2] };
}
export const CUTS: Readonly<Record<string, Cut>> = cuts;

/** 묶은 한 장(place.png) 안의 자리. 높은 것부터 왼쪽에서 오른쪽으로 채운다 */
export const ATLAS_W = 32;
export const ATLAS: Readonly<Record<string, readonly [x: number, y: number, w: number, h: number]>> = {};
export const ATLAS_H = (() => {
  let x = 0, y = 0, tall = 0;
  for (const [name, { at: [, , w, h] }] of Object.entries(cuts).sort((a, b) => b[1].at[3] - a[1].at[3])) {
    if (x + w > ATLAS_W) { x = 0; y += tall; tall = 0; }
    (ATLAS as Record<string, readonly [number, number, number, number]>)[name] = [x, y, w, h];
    x += w;
    tall = Math.max(tall, h);
  }
  return y + tall;
})();

// ───────── 땅 이음새 ─────────
/** 네 귀퉁이(왼위 1·오른위 2·왼아래 4·오른아래 8)에 결이 있나 → 이음 조각의 자리 (묶음 첫 열에서 몇째 열, 몇째 줄) */
export const WANG_AT: Readonly<Record<number, readonly [number, number]>> = {
  8: [0, 0], 12: [1, 0], 4: [2, 0], 10: [0, 1], 15: [1, 1], 5: [2, 1], 2: [0, 2], 3: [1, 2], 1: [2, 2],
  7: [0, 3], 11: [1, 3], 13: [0, 4], 14: [1, 4], 6: [2, 3], 9: [2, 4],
};
/** 옅은 풀 위에 얹는 결: 묶음의 첫 열 */
export const WANG_COL = { meadow: 6, dirt: 9, cobble: 12 } as const;
