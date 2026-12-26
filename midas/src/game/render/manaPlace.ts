// Mana Seed 시험판의 땅·집·소품 조각표 (건물은 manaTown.ts). 순수 자료와 계산만 둔다: 묶는 스크립트(scripts/pack-mana.mjs)와 게임(render/mana.ts)이 함께 읽는다.
// 자리는 모두 원본 시트의 칸(16점) 단위다. 원본은 유료라 깃에 없고, 묶은 그림도 midas/mana-seed/place/에만 둔다.

import { SHOP_POSTS } from '../map/townProps.ts';
import { DECO_ART, DECO_TURN, FENCE_ART, fenceCut } from './manaDeco.ts';
import { ROOM_CUTS } from './manaRooms.ts';

export type Season4 = '봄' | '여름' | '가을' | '겨울';
export const SEASONS4: readonly Season4[] = ['봄', '여름', '가을', '겨울'];
/** 원본 시트(packs/ 아래, .png 뺀 이름)에서 오려 낼 자리. dye = 꽃잎 색 바꾸기 */
export interface Cut { file: string; at: readonly [x: number, y: number, w: number, h: number]; dye?: 'gold' | 'pale' | 'midas' | 'pine' | 'willow'; /** 물빛만 이 시트의 같은 자리에서 가져온다 */ blue?: string }

// ───────── 소품 ─────────
const FOREST: Record<Season4, string> = {
  봄: 'Spring Forest 4.3a/spring sheets/spring', 여름: 'Summer Forest 4.3/summer sheets/summer',
  가을: 'Autumn Forest 4.3a/autumn sheets/autumn', 겨울: 'Winter Forest 4.3a/winter sheets/winter (snowy)',
};
const WANG: Record<Season4, string> = { 봄: `${FOREST.봄} forest wang tiles`, 여름: `${FOREST.여름} forest wang tiles`, 가을: `${FOREST.가을} forest wang tiles`, 겨울: 'Winter Forest 4.3a/winter sheets/winter forest wang tiles (snowy)' };
const EXTRAS = 'Farming Crops #1 3.1/farming crops extras 16x16';
const VILLAGE = 'Village Accessories 2.3/village accessories';
const KEEP = 'Fortified Keep 1.3/fortified keep, exterior v01';

/** 지도의 나무 → 심는 나무 팩. 숲 나무(5×7칸)보다 작아 밭을 덜 가린다 */
export const TREES = { birch: 'birch', oak: 'chestnut', homeTree: 'maple', hickory: 'maple', pine: 'pine', willow: 'willow' } as const;
/** 팩에 없는 소나무·버드나무는 밤나무·자작나무의 잎 색만 바꾼다 */
const TREE_FILE = { birch: 'birch', chestnut: 'chestnut', maple: 'maple', pine: 'chestnut', willow: 'birch' } as const;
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
};
for (const s of SEASONS4) {
  const f = FOREST[s];
  Object.assign(cuts, {
    [`ground|${s}`]: { file: WANG[s], at: [0, 0, 18, 7] }, /* 가을 팩의 물은 흙탕물 색이라 여름의 파란 물을 쓴다 */ [`water|${s}`]: { file: WANG[s], at: [6, 7, 3, 5], ...(s === '가을' ? { blue: WANG.여름 } : {}) },
    /* 철마다 다른 버섯 다섯과, 버섯 둘레에 떨어진 나뭇가지 둘 */ [`shrooms|${s}`]: { file: `${f} 16x16`, at: [0, 0, 5, 1] }, [`twigs|${s}`]: { file: `${f} 16x16`, at: [3, 1, 2, 1] },
    [`mushroom|${s}`]: { file: `${f} 16x16`, at: [3, 0, 1, 1] }, [`herb|${s}`]: { file: `${f} 16x16`, at: [0, 4, 1, 1] },
    [`rock|${s}`]: { file: `${f} 32x32`, at: [4, 0, 2, 2] }, [`rubble|${s}`]: { file: `${f} 16x16`, at: [0, 3, 1, 1] },
    [`stone0|${s}`]: { file: `${f} 16x16`, at: [2, 3, 1, 1] }, [`stone1|${s}`]: { file: `${f} 16x16`, at: [3, 3, 1, 1] }, [`stone2|${s}`]: { file: `${f} 16x16`, at: [5, 3, 1, 1] },
    [`grass0|${s}`]: { file: `${f} 16x32`, at: [1, 0, 1, 2] }, [`grass1|${s}`]: { file: `${f} 16x32`, at: [2, 0, 1, 2] }, [`grass2|${s}`]: { file: `${f} 16x32`, at: [3, 0, 1, 2] },
    [`grassCut|${s}`]: { file: `${f} 16x32`, at: [0, 1, 1, 1] }, [`shrub|${s}`]: { file: `${f} 16x32`, at: [4, 0, 1, 2] },
    [`bare|${s}`]: { file: `${FOREST[s === '겨울' ? '겨울' : '여름']} 16x16`, at: [1, 4, 1, 1] },
  } satisfies Record<string, Cut>);
  for (const t of new Set(Object.values(TREES))) {
    const file = `Growable Trees 1.2/growable tree (${TREE_FILE[t]})`, y = TREE_ROW[s];
    cuts[`tree|${t}|${s}`] = { file, at: [15, y, 5, 6], ...(t === 'pine' || t === 'willow' ? { dye: t } : {}) };
    cuts[`stump|${t}|${s}`] = { file, at: [26, y + 4, 3, 2] };
  }
}
Object.assign(cuts, {
  pave: { file: KEEP, at: [0, 10, 5, 3] },
  'board|hours': { file: `${VILLAGE.replace('accessories', 'signposts')} 48x64`, at: [45, 0, 3, 4] }, 'board|notice': { file: `${VILLAGE.replace('accessories', 'notice boards')} 48x64`, at: [0, 8, 3, 4] },
  tallPlant: { file: `${VILLAGE} 16x48`, at: [0, 0, 1, 3] }, pot0: { file: `${VILLAGE} 16x16`, at: [5, 2, 1, 1] }, pot1: { file: `${VILLAGE} 16x16`, at: [6, 2, 1, 1] }, pot2: { file: `${VILLAGE} 16x16`, at: [7, 2, 1, 1] },
} satisfies Record<string, Cut>);
// ───────── 성 밖 ─────────
const TALL: Record<Season4, string> = { 봄: `${FOREST.봄} trees`, 여름: `${FOREST.여름} trees`, 가을: `${FOREST.가을} trees (leaves)`, 겨울: 'Winter Forest 4.3a/winter sheets/winter trees (snowy)' };
const WHOLE: Record<Season4, string> = { 봄: `${FOREST.봄} forest`, 여름: `${FOREST.여름} forest`, 가을: `${FOREST.가을} forest (clean)`, 겨울: 'Winter Forest 4.3a/winter sheets/winter forest (snowy)' };
const BLUE = (s: Season4) => WHOLE[s === '가을' ? '여름' : s];
const GLINT: Record<Season4, string> = { 봄: 'Spring Forest 4.3a/spring animations/spring water sparkles B 16x16', 여름: 'Summer Forest 4.3/summer animations/summer water sparkles B 16x16', 가을: 'Autumn Forest 4.3a/autumn animations/autumn water sparkles B 16x16', 겨울: 'Winter Forest 4.3a/winter animations/winter water sparkles B 16x16' };
for (const s of SEASONS4) Object.assign(cuts, {
  [`forest0|${s}`]: { file: `${TALL[s]} 80x112`, at: [0, 0, 5, 7] }, [`forest1|${s}`]: { file: `${TALL[s]} 80x112`, at: [5, 0, 5, 7] }, [`forest2|${s}`]: { file: `${TALL[s]} 80x112`, at: [10, 0, 5, 7] },
  [`cliff|${s}`]: { file: WHOLE[s], at: [17, 0, 6, 7] }, [`steps|${s}`]: { file: WHOLE[s], at: [14, 8, 3, 5] }, [`fall|${s}`]: { file: BLUE(s), at: [26, 0, 6, 9] },
  /* 물 한가운데의 깊은 곳과 물비늘 (네 장씩, 많음·적음) */ [`deep|${s}`]: { file: BLUE(s), at: [17, 16, 3, 5] }, [`glint|${s}`]: { file: GLINT[s === '가을' ? '여름' : s], at: [0, 0, 4, 2] },
  [`litter|${s}`]: { file: WHOLE[s], at: [13, 0, 3, 5] }, [`speck|${s}`]: { file: WHOLE[s], at: [5, 6, 4, 2] },
  [`bush|${s}`]: { file: `${FOREST[s]} 16x32`, at: [5, 0, 1, 2] }, /* 열매 없는 덤불과 열매 달린 덤불 */ [`roundBush|${s}`]: { file: `${FOREST[s]} 32x32`, at: [0, 0, 2, 2] }, [`berries|${s}`]: { file: `${FOREST[s]} 32x32`, at: [s === '겨울' ? 0 : 2, 0, 2, 2] },
  [`deadStump|${s}`]: { file: `${FOREST[s]} 32x32`, at: [8, 0, 2, 2] }, [`bigStump|${s}`]: { file: `${FOREST[s]} 48x32`, at: [0, 0, 3, 2] }, [`log|${s}`]: { file: `${FOREST[s]} 48x32`, at: [3, 0, 3, 2] },
} satisfies Record<string, Cut>);
const FENCE = 'Fences & Walls 3.1/ranch style fence 16x16', PLANKS = 'Bridges & More 2.2/bridges & more v1', CAMP = 'Traveler\'s Camp 2.0/travelers camp 32x32';
const ORE_ICONS = 'Smithing Gear 2.0/blacksmithing icons/seasonal forest compatible/mining icons (summer forest)';
Object.assign(cuts, {
  midas: { file: WANG.봄, at: [6, 7, 3, 5], dye: 'midas' },
  stake: { file: 'Fences & Walls 3.1/timber fort wall 16x64', at: [0, 1, 1, 3] }, 
  'fence|mid': { file: FENCE, at: [1, 0, 1, 1] }, 'fence|left': { file: FENCE, at: [0, 0, 1, 1] }, 'fence|right': { file: FENCE, at: [2, 0, 1, 1] }, 'fence|up': { file: FENCE, at: [3, 1, 1, 1] }, 'fence|post': { file: FENCE, at: [3, 2, 1, 1] },
  gateBeam: { file: 'Fences & Walls 3.1/timber fort catwalk 16x16', at: [2, 0, 1, 2] },
  bridge: { file: PLANKS, at: [6, 4, 6, 4] }, bridgeRail: { file: PLANKS, at: [7, 3, 4, 1] },
  firewood: { file: `${VILLAGE} 32x32`, at: [4, 0, 2, 2] }, bigCrate: { file: `${VILLAGE} 32x32`, at: [0, 2, 2, 2] }, kegs: { file: `${VILLAGE} 32x32`, at: [4, 2, 2, 2] }, chopStump: { file: `${VILLAGE} 32x32`, at: [2, 0, 2, 2] },
  fishRack: { file: 'Fishing Gear 2.0/fishing objects', at: [6, 4, 2, 2] },
  signpost: { file: `${VILLAGE.replace('accessories', 'signposts')} 48x64`, at: [24, 0, 3, 4] },
  furnace: { file: 'Smithing Gear 2.0/blacksmithing objects/blacksmithing forge', at: [0, 1, 2, 5] },
  'ore|iron': { file: ORE_ICONS, at: [0, 2, 1, 1] }, 'ore|copper': { file: ORE_ICONS, at: [0, 23, 1, 1] }, 'ore|tin': { file: ORE_ICONS, at: [0, 8, 1, 1] }, 'ore|coal': { file: ORE_ICONS, at: [0, 1, 1, 1] },
} satisfies Record<string, Cut>);
for (let k = 0; k < 4; k++) cuts[`fire${k}`] = { file: CAMP, at: [2 + k * 2, 0, 2, 2] };
/** 섬유 식물 → 모양이 닮은 작물 (팩에 아마·목화가 없다) */
const FIBER_ART = { linen: '#1 3.1:barley', hemp: '#2 2.1a:celery', ramie: '#1 3.1:spinach', cotton: '#1 3.1:cauliflower', agave: '#2 2.1a:leek' } as const;
for (const [id, name] of Object.entries(FIBER_ART)) { const [pack, crop] = name.split(':'); cuts[`fiber|${id}`] = { file: `Farming Crops ${pack}/sheets by crop/farming crops (${crop}) 16x32`, at: [7, 0, 1, 2] }; }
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
// 주민이 들고 나르는 짐과 땅에 떨어진 물건 (16점 아이콘). 작물은 작물 그림표의 첫 칸(거둔 것)이다
const ICONS = 'Time Fantasy Icons 12.26.19/tficons_limited_16', BARN_ICONS = 'Livestock Accessories/livestock accessories 16x16', BAKERY = 'Mill & Bakery/sliceable sheets/mill and bakery icons 16x16';
for (const [id, art] of Object.entries({ ...CROP_ART, skyStalk: '#2 2.1a:celery' })) {
  const [pack, name] = art.split(':');
  cuts[`carry|${id}`] = { file: `Farming Crops ${pack}/sheets by crop/farming crops (${name}) 16x32`, at: [0, 1, 1, 1] };
}
Object.assign(cuts, {
  'carry|basinSongi': cuts['mushroom|가을'], 'carry|dewPeony': cuts['flower|pink'], 'carry|whiteBellflower': cuts['flower|briar'], 'carry|goldSunflower': cuts['flower|marigold'],
  'carry|egg': { file: BARN_ICONS, at: [0, 0, 1, 1] }, 'carry|milk': { file: BARN_ICONS, at: [6, 2, 1, 1] }, 'carry|wool': { file: BARN_ICONS, at: [7, 2, 1, 1] },
  'carry|bread': { file: BAKERY, at: [3, 0, 1, 1] }, 'carry|flour': { file: BAKERY, at: [0, 4, 1, 1] },
  'carry|stew': ROOM_CUTS['in|egg'], 'carry|soup': ROOM_CUTS['in|bowl'], 'carry|meat': { file: ICONS, at: [3, 20, 1, 1] }, 'carry|hide': { file: ICONS, at: [7, 59, 1, 1] }, 'carry|cloth': { file: ICONS, at: [4, 24, 1, 1] },
  'carry|tool': { file: ICONS, at: [0, 58, 1, 1] }, 'carry|fortIron': { file: ICONS, at: [1, 60, 1, 1] }, 'carry|ruinStone': { file: ICONS, at: [11, 53, 1, 1] },
  'carry|mapleResin': { file: ICONS, at: [0, 59, 1, 1] }, 'carry|mutantScale': { file: ICONS, at: [7, 57, 1, 1] },
  'carry|money': { file: ICONS, at: [7, 22, 1, 1] }, 'carry|sack': { file: ICONS, at: [1, 16, 1, 1] },
} satisfies Record<string, Cut>);
// 상단이 온 날 광장에 서는 짐수레와 물건 양탄자 (village/wagon.ts)
cuts.wagon = { file: `${VILLAGE} 80x96`, at: [10, 12, 5, 6] };
cuts.wares = { file: 'NPC Pack #1 3.0/bonus merchant goods', at: [0, 0, 5, 5] };
// 성 안 소품과 울타리, 가게 간판 (render/manaDeco.ts)
for (const [name, [file, at]] of Object.entries(DECO_ART)) cuts[`deco|${name}`] = { file, at };
for (const [name, turn] of Object.entries(DECO_TURN)) for (const [when, [file, at]] of Object.entries(turn)) cuts[`deco|${name}|${when}`] = { file, at };
for (const [key, [file, at]] of Object.entries(FENCE_ART)) { const [kind, side] = key.split('|'); for (let k = 0; k < 4; k++) cuts[fenceCut(kind, side, k, k)] = { file, at: at(k, k) }; }
for (let k = 0; k < 3; k++) { cuts[`plot|herbs|${k}`] = { file: 'Alchemy Gear 2.0/alchemy reagents 16x16', at: [k, 0, 1, 1] }; cuts[`plot|flowers|${k}`] = { file: 'Royal Garden 1.1/royal sheets/royal 16x32 v01', at: [1 + k, 0, 1, 2] }; }
cuts.shopPost = { file: `${VILLAGE} 48x80`, at: [21, 5, 3, 5] };
for (const { shop, icon } of SHOP_POSTS) cuts[`shopIcon|${shop}`] = { file: `${VILLAGE} 16x16`, at: [icon[0], icon[1], 1, 1] };
Object.assign(cuts, ROOM_CUTS);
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

/** 날씨 그림(weather.png) 안의 자리 (점: x, y, 한 장 너비, 높이). 비·눈·물방울은 여덟 장, 번개는 두 줄기, 낱잎은 가을 셋과 봄 셋이 옆으로 늘어선다 */
export const WEATHER_ART = {
  rainLight: [0, 0, 32, 128], rainHeavy: [0, 128, 32, 128], snowLight: [0, 256, 32, 128], snowHeavy: [0, 384, 32, 128],
  bolt: [0, 512, 32, 128], boltRepeat: [64, 512, 32, 80], splash: [128, 512, 16, 16], leaves: [128, 528, 16, 16],
} as const;
export const WEATHER_SIZE = { w: 256, h: 640 } as const;
