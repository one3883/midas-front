// 성 안 소품의 그림 조각 (자리는 map/townProps.ts). 순수 자료만 둔다: 묶는 스크립트와 게임이 함께 읽는다.
// 이름이 @로 시작하는 시트는 팩에 없어 새로 찍은 그림이다 (scripts/town-props-art.mjs: 놀이기구, 마법진. 점술사 천막은 팩 그림을 보라로 물들인 것이다).

import type { PropName } from '../map/townProps';

type Season4 = '봄' | '여름' | '가을' | '겨울';

type At = readonly [x: number, y: number, w: number, h: number];
/** [시트, 조각 자리, 왼쪽으로 당길 칸, 아래로 내릴 칸]. 그림은 막는 네모의 왼쪽 아래에 맞춘다 */
export type DecoArt = readonly [file: string, at: At, dx?: number, dy?: number];
const VILLAGE = 'Village Accessories 2.3/village', V16 = `${VILLAGE} accessories 16x16`, V1632 = `${VILLAGE} accessories 16x32`, V48 = `${VILLAGE} accessories 16x48`, V32 = `${VILLAGE} accessories 32x32`, V80 = `${VILLAGE} accessories 48x80`;
const SMITH = 'Smithing Gear 2.0/blacksmithing sheets/', FISH = 'Fishing Gear 2.0/fishing objects ', SUMMER = 'Summer Forest 4.3/summer sheets/summer', ROYAL = 'Royal Garden 1.1/royal sheets/royal', COZY = 'Cozy Furnishings 2.3/cozy furnishings 32x32';
const CROPS = 'Farming Crops #1 3.1/farming crops 1-A 16x32', STOCK = 'Livestock Accessories/livestock accessories 48x32', BARE = 'Autumn Forest 4.3a/autumn sheets/autumn';
const CANDLE = 'Animated Candles 4.1/animated candles anim 16x32 v01';
const FRUIT = (name: string) => `Growable Fruit Trees 1.0a/fruit trees (${name}) 48x64`;
export const DECO_ART: Readonly<Record<PropName, DecoArt>> = {
  // 점술사 자리 (사람은 [146,118]에 선다: village/fortune.ts)
  tellerTent: ['@tellerTent', [0, 0, 4, 4], 0.375], tellerRug: ['Cozy Furnishings 2.3/cozy furnishings variable size', [9, 0, 4, 4], 0.5, -0.33], tellerTable: ['NPC Pack #1 3.0/npc mystic A v01', [2, 14, 2, 2], -0.5, 0.17],
  tallCandleL: [CANDLE, [1, 4, 1, 2], 0.5, -0.375], tallCandleR: [CANDLE, [3, 4, 1, 2], 0.5, -0.375],
  marbleBench: [`${ROYAL} garden v01`, [1, 5, 3, 2]], lampRing: [V80, [0, 10, 3, 5]], topiary: [V48, [0, 0, 1, 3]],
  fruitCrate: [V1632, [5, 2, 1, 2]], fishBarrel: [`${FISH}16x32`, [1, 2, 1, 2]], pumpkins: [CROPS, [0, 29, 1, 1]], oven: ['Smithing Gear 2.0/blacksmithing objects/blacksmithing forge', [0, 0, 4, 6]],
  bench: [COZY, [6, 4, 2, 2]], lamp: [V80, [12, 5, 3, 5], 1], sign1: [`${VILLAGE} signposts 48x64`, [9, 4, 3, 4], 1], sign2: [`${VILLAGE} signposts 48x64`, [12, 8, 3, 4], 1], sign3: [`${VILLAGE} signposts 48x64`, [18, 8, 3, 4], 1],
  goldBush: [`${ROYAL} 32x32 v01`, [2, 0, 2, 2]], whiteBush: [`${ROYAL} 32x32 v01`, [0, 2, 2, 2]], purpleBush: [`${ROYAL} 32x32 v01`, [2, 2, 2, 2]], redBush: [`${ROYAL} 32x32 v01`, [2, 4, 2, 2]], sunflower: [`${ROYAL} 16x32 v01`, [0, 0, 1, 2]],
  crate: [V1632, [8, 2, 1, 2]], crates: [V48, [2, 0, 1, 3]], openCrate: [V32, [2, 2, 2, 2]], bigCrate: [V32, [0, 2, 2, 2]], barrel: [V1632, [4, 2, 1, 2]], barrels: [V48, [1, 0, 1, 3]], rainBarrel: [`${SMITH}blacksmithing 16x32`, [6, 0, 1, 2]],
  sacks: [CROPS, [1, 19, 1, 1]], basket: [V16, [2, 2, 1, 1]], pots: [V16, [5, 2, 1, 1]], pot: [V16, [6, 2, 1, 1]], cotton: [V16, [7, 2, 1, 1]],
  firewood: [V32, [6, 6, 2, 2]], chopStump: [V32, [2, 0, 2, 2]], woodpile: [V32, [4, 0, 2, 2]], planks: ['Bridges & More 2.2/bridges & more v1', [3, 1, 2, 2]], logs: [`${SUMMER} 48x32`, [3, 0, 3, 2]], sawhorse: [`${SMITH}blacksmithing 16x32`, [4, 0, 1, 2]],
  wheel: [V32, [4, 2, 2, 2]], cart: [V80, [15, 3, 3, 2]], anvil: [`${SMITH}blacksmithing 32x16`, [0, 0, 2, 1]], coal: ['Smithing Gear 2.0/blacksmithing icons/seasonal forest compatible/mining icons (summer forest)', [1, 1, 1, 1]],
  weaponRack: [`${SMITH}blacksmithing 16x32`, [3, 0, 1, 2]], armorStand: [`${SMITH}blacksmithing 16x32`, [2, 0, 1, 2]], hay: ['Livestock Accessories/hay pile 48x48', [0, 0, 3, 3]],
  laundry1: [`${VILLAGE} laundry, post straight 64x48`, [0, 3, 4, 3]], fishRack: [`${FISH}32x32`, [2, 4, 2, 2]], fishTrap: [`${FISH}32x32`, [0, 8, 2, 2]], stones: [`${SUMMER} 16x16`, [1, 3, 1, 1]], trough: [STOCK, [6, 4, 3, 2]],
  log: [`${SUMMER} 48x32`, [6, 0, 3, 2]], stump: [`${SUMMER} 48x32`, [0, 0, 3, 2]], oldStump: [`${SUMMER} forest`, [5, 16, 1, 2]], weed: [`${SUMMER} 16x32`, [0, 1, 1, 1]], tuft: [`${SUMMER} forest`, [2, 7, 3, 2]], lily: [`${SUMMER} forest`, [24, 14, 2, 2]],
  swing: ['@swing', [0, 0, 5, 4], 0.3], slide: ['@slide', [0, 0, 4, 4], 0.3], seesaw: ['@seesaw', [0, 0, 5, 3]], sandbox: ['@sandbox', [0, 0, 4, 3], 0.3], hop: [V32, [0, 0, 2, 2]],
  memorial: [`${ROYAL} big pot 32x64 v01`, [0, 0, 2, 4]], candle: [CANDLE, [2, 2, 1, 2]], deadTree: [`${BARE} trees (bare) 80x112`, [0, 0, 5, 7], 2], dryGrass: [`${BARE} 16x32`, [2, 0, 1, 2]],
  apple: [FRUIT('apple, red'), [12, 4, 3, 4], 1], apricot: [FRUIT('apricot'), [12, 4, 3, 4], 1], plum: [FRUIT('plum'), [12, 4, 3, 4], 1], peach: [FRUIT('peach'), [12, 4, 3, 4], 1], ladder: [V48, [1, 0, 1, 3]],
};
const FALL = 'Autumn Forest 4.3a/autumn sheets/autumn';
const SNOW = 'Winter Forest 4.3a/winter sheets/winter (snowy)';
const fruitTrees = (name: string) => ({ 봄: [FRUIT(name), [9, 0, 3, 4], 1], 가을: [FRUIT(name), [12, 8, 3, 4], 1], 겨울: [FRUIT(name), [9, 20, 3, 4], 1] }) as const;
const winter = (file: string, at: At): Partial<Record<Season4, DecoArt>> => ({ 겨울: [file, at] });
/** 철이나 밤에 그림이 달라지는 것. 막는 자리와 dx·dy는 DECO_ART를 따른다 */
export const DECO_TURN: Partial<Record<PropName, Partial<Record<Season4 | '밤', DecoArt>>>> = {
  apple: fruitTrees('apple, red'), apricot: fruitTrees('apricot'), plum: fruitTrees('plum'), peach: fruitTrees('peach'), lamp: { 밤: [V80, [15, 5, 3, 5]] }, lampRing: { 밤: [V80, [3, 10, 3, 5]] },
  // forest 시트의 돌에는 여름 풀 바탕이 붙어 있다. 바탕 없는 16x16 시트를 쓴다
  stones: { 가을: [`${FALL} 16x16`, [1, 3, 1, 1]], ...winter(`${SNOW} 16x16`, [0, 3, 1, 1]) }, log: winter(`${SNOW} 48x32`, [6, 0, 3, 2]), stump: winter(`${SNOW} 48x32`, [0, 0, 3, 2]), logs: winter(`${SNOW} 48x32`, [3, 0, 3, 2]), weed: { 가을: [`${FALL} 16x32`, [0, 1, 1, 1]], ...winter(`${SNOW} 16x32`, [0, 1, 1, 1]) },
};
/** 밤에 불이 켜지는 소품과 불빛 자리 (그림 왼쪽 아래에서 센 칸) */
export const DECO_LIGHT: Partial<Record<PropName, readonly (readonly [x: number, y: number, size: number])[]>> = { lamp: [[1, 3.4, 4]], lampRing: [[0.5, 3.4, 4], [2.5, 3.4, 4]], candle: [[0.5, 1.4, 2.4]], tallCandleL: [[0.5, 1.6, 2.4]], tallCandleR: [[0.5, 1.6, 2.4]] };
/** 울타리 조각 [종류|쪽]의 시트와 자리. part 0 왼끝·1 가운데·2 오른끝·3 홀로 */
const RANCH = 'Fences & Walls 3.1/ranch style fence 16x16', PICKET = 'Fences & Walls 3.1/picket fence 16x16 v1', IRON = 'Fences & Walls 3.1/iron stone wall 16x32';
export const FENCE_ART: Readonly<Record<string, readonly [file: string, at: (part: number, y: number) => At]>> = {
  'ranch|top': [RANCH, (p) => [p % 3, 0, 1, 1]], 'ranch|bottom': [RANCH, (p) => [p % 3, 2, 1, 1]], 'ranch|left': [RANCH, () => [0, 1, 1, 1]], 'ranch|right': [RANCH, () => [3, 1, 1, 1]],
  'picket|top': [PICKET, (p) => [p % 3, 1, 1, 1]], 'picket|bottom': [PICKET, (p) => [p % 3, 2, 1, 1]], 'picket|left': [PICKET, () => [3, 1, 1, 1]], 'picket|right': [PICKET, () => [3, 1, 1, 1]],
  'iron|top': [IRON, (p) => [[0, 1, 4, 2][p], 0, 1, 2]], 'iron|bottom': [IRON, (p) => [[0, 1, 4, 2][p], 4, 1, 2]], 'iron|left': [IRON, (_, y) => [0, 2 + (y % 2), 1, 1]], 'iron|right': [IRON, (_, y) => [5, 2 + (y % 2), 1, 1]],
};
export const fenceCut = (kind: string, side: string, part: number, y: number) => `fence|${kind}|${side}|${side === 'left' || side === 'right' ? y % 2 : part}`;
