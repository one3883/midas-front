// 새 화면 그림의 조각표: 창틀·버튼·막대·하트는 Mana Seed Menu UI, 아이콘은 Time Fantasy Icons와 Mana Seed 소품 팩 (순수 자료).
// npm run mana(scripts/pack-mana.mjs)가 이 표대로 mana-seed/place/ui.png·icons.png·font.png를 묶고, 게임은 ui/assets.ts·ui/text.ts가 읽는다.
// 이름은 assets.json의 옛 조각과 같다. 묶음이 없거나 ?old로 열면 옛 그림을 그대로 쓴다.

type Rect = readonly [x: number, y: number, w: number, h: number];

// ───────── 창틀·버튼·막대 ─────────
/** 원본 파일의 색: ''는 금색, v3 은색, v5 초록, v6 황갈색, v9 붉은색 */
const menu = (name: string, v = 0) => `Menu UI 26.10a/${v ? `color variants/${name} v${v}` : name}`;
/** 묶을 조각: 원본 파일과 점 자리 */
export const UI_CUTS: Readonly<Record<string, { file: string; at: Rect }>> = {
  frame: { file: menu('menu boxes'), at: [22, 6, 36, 36] },
  frameRose: { file: menu('menu boxes'), at: [69, 53, 38, 38] },
  frameRound: { file: menu('menu boxes'), at: [118, 6, 36, 36] },
  frameShop: { file: menu('menu boxes', 6), at: [213, 5, 38, 38] },
  frameThin: { file: menu('menu misc'), at: [164, 4, 24, 24] },
  bracket: { file: menu('menu misc'), at: [196, 4, 24, 24] },
  bracketWhite: { file: menu('menu misc', 3), at: [196, 4, 24, 24] },
  bracketRed: { file: menu('menu misc', 9), at: [196, 4, 24, 24] },
  tabOn: { file: menu('menu misc'), at: [0, 152, 48, 15] },
  tabOff: { file: menu('menu misc', 6), at: [0, 184, 48, 15] },
  button: { file: menu('menu buttons', 6), at: [161, 1, 46, 14] },
  buttonDown: { file: menu('menu buttons', 6), at: [209, 1, 46, 14] },
  buttonOn: { file: menu('menu buttons'), at: [161, 1, 46, 14] },
  slot: { file: menu('menu buttons', 6), at: [17, 1, 14, 14] },
  arrow: { file: menu('menu buttons'), at: [38, 51, 5, 9] },
  barThin: { file: menu('stat bars'), at: [86, 22, 36, 3] },
  barGold: { file: menu('stat bars'), at: [130, 100, 44, 7] },
  fillRed: { file: menu('stat bars'), at: [45, 22, 22, 3] },
  fillBlue: { file: menu('stat bars'), at: [45, 38, 22, 3] },
  fillGreen: { file: menu('stat bars'), at: [45, 54, 22, 3] },
  fillYellow: { file: menu('stat bars'), at: [45, 118, 22, 3] },
  hearts: { file: menu('heart containers'), at: [0, 16, 80, 16] },
};

export interface UiLook {
  cut: string;
  slice?: number; // 늘어나지 않는 귀퉁이 크기
  part?: Rect; // 조각의 일부만 쓴다
  fill?: string; // 틀 안쪽 바탕색. 틀 그림은 가운데가 비어 있다
  inset?: number; // 바탕을 틀 바깥선에서 몇 점 들여 칠하나
}
const PAPER = '#e8d0b0'; // 상점 창 바탕 (글씨는 짙은 갈색)
const corner = (cut: string): Record<'TL' | 'TR' | 'BL' | 'BR', UiLook> => ({
  TL: { cut, part: [0, 0, 6, 6] }, TR: { cut, part: [18, 0, 6, 6] }, BL: { cut, part: [0, 18, 6, 6] }, BR: { cut, part: [18, 18, 6, 6] },
});
const corners = (name: string, cut: string) => Object.fromEntries(Object.entries(corner(cut)).map(([k, v]) => [`corner${name}${k}`, v]));
/** 게임이 부르는 이름(assets.json sprites) → 새 조각. 여기 없는 이름은 옛 그림 그대로다.
 *  금색 테두리(창·미니맵·핫바 판·초상화 액자·탭·고른 단추와 칸)는 옛 그림으로 되돌렸다. 다시 넣지 않는다 (2026-12-27 사용자 결정) */
export const UI_LOOK: Readonly<Record<string, UiLook>> = {
  classicPanel: { cut: 'frameShop', slice: 9, fill: PAPER, inset: 3 },
  grimSlot: { cut: 'slot', slice: 4 }, hotbarSlot: { cut: 'slot', slice: 4 }, classicSlot: { cut: 'slot', slice: 4 },
  button: { cut: 'button', slice: 5 }, buttonDown: { cut: 'buttonDown', slice: 5 },
  selectWhite: { cut: 'bracketWhite', slice: 9 },
  ...corners('White', 'bracketWhite'), ...corners('Red', 'bracketRed'),
  arrowRight: { cut: 'arrow' },
  hpFrame: { cut: 'barThin', slice: 1, fill: '#3a302a', inset: 1 },
  hpFillRed: { cut: 'fillRed' }, hpFillBlue: { cut: 'fillBlue' }, hpFillGreen: { cut: 'fillGreen' }, hpFillYellow: { cut: 'fillYellow' },
};

/** 묶은 한 장(ui.png) 안의 자리. 큰 것부터 왼쪽에서 오른쪽으로 채운다 */
export const UI_SHEET_W = 128;
const placeCuts = () => {
  const at: Record<string, Rect> = {};
  let x = 0, y = 0, tall = 0;
  for (const [name, { at: [, , w, h] }] of Object.entries(UI_CUTS).sort((a, b) => b[1].at[3] - a[1].at[3])) {
    if (x + w > UI_SHEET_W) { x = 0; y += tall; tall = 0; }
    at[name] = [x, y, w, h];
    x += w;
    tall = Math.max(tall, h);
  }
  return { at, h: y + tall };
};
const placed = placeCuts();
export const UI_AT: Readonly<Record<string, Rect>> = placed.at;
export const UI_SHEET_H = placed.h;

// ───────── 16점 아이콘 ─────────
const TF = 'Time Fantasy Icons 8.13.20/icons_tf_16', FISH = 'Fishing Gear 2.0/fishing icons 16x16', TREE = 'Growable Trees 1.2/growable trees icons 16x16';
const ORE = 'Smithing Gear 2.0/blacksmithing icons/seasonal forest compatible/mining icons (summer forest)', HERB = 'Alchemy Gear 2.0/alchemy reagents 16x16';
const POTION = 'Alchemy Gear 2.0/alchemy potions 16x16';
const BAKE = 'Mill & Bakery/sliceable sheets/mill and bakery icons 16x16', EXTRA = 'Farming Crops #1 3.1/farming crops extras 16x16', BENCH = 'Smithing Gear 2.0/blacksmithing sheets/blacksmithing 16x16';
/** 아이콘 하나: 원본 파일과 16점 칸 자리. 파일이 '@'이면 앞서 묶은 땅 조각(manaPlace.ts CUTS)의 이름, '@beasts'면 짐승 시트의 점 자리다.
 *  tint는 그 색으로 물들이고, over는 다른 칸을 (dx, dy)만큼 옮겨 위에 얹는다 */
export interface IconMix { tint?: readonly [r: number, g: number, b: number]; over?: readonly [file: string, x: number, y: number, dx: number, dy: number] }
export type IconSource = readonly [file: string, x: number, y: number, mix?: IconMix] | readonly [file: '@', name: string];
const icons: Record<string, IconSource> = {
  // 화면 단추
  iconHeart: [TF, 1, 0], iconPurse: [TF, 9, 0], iconBook: [TF, 2, 1], iconMapScroll: [TF, 5, 1], iconMap: [TF, 5, 1], iconMessage: [TF, 10, 1], iconBody: [TF, 14, 1],
  iconSave: [TF, 3, 4], iconLoad: [TF, 5, 4], iconInfo: [TF, 7, 4], iconGear: [TF, 3, 61], iconCraft: [TF, 0, 61], iconGamepad: [TF, 11, 5], iconSound: [TF, 14, 4], iconSkip: [TF, 13, 6], iconPlay: [TF, 2, 6], iconSleep: [TF, 5, 6], iconCheck: [TF, 9, 6], iconCross: [TF, 10, 6],
  iconSpark: [TF, 0, 9], iconWater: [TF, 4, 10], iconLightning: [TF, 12, 10], iconStamina: [TF, 12, 10], iconBag: [TF, 0, 17], iconFood: [TF, 3, 21], iconScroll: [TF, 2, 26],
  iconSwords: [TF, 1, 29], iconShield: [TF, 11, 39], iconArrowLeft: [TF, 0, 50],
  // 연장
  hoe: [EXTRA, 1, 0], wateringCan: [EXTRA, 2, 0], endlessCan: [TF, 14, 61], sickle: [TF, 11, 30], axe: [TF, 4, 30], pickaxe: [TF, 13, 61], tool: [TF, 0, 61], torch: [TF, 12, 26],
  bambooRod: [FISH, 1, 7], fiberglassRod: [TF, 1, 57], iridiumRod: [TF, 2, 57], bait: [FISH, 6, 6], trapBobber: [FISH, 2, 7], oldBoot: [FISH, 4, 7],
  // 무기와 방어구
  dagger: [TF, 1, 30], longsword: [TF, 2, 29], greatsword: [TF, 10, 29], excalibur: [TF, 11, 29], spear: [TF, 1, 31], staff: [TF, 4, 32], wand: [TF, 8, 32], handAxe: [TF, 5, 30], battleAxe: [TF, 7, 30], flail: [TF, 7, 35], bow: [TF, 3, 36],
  crossbowBolt: [TF, 12, 36], gunpowder: [TF, 6, 62], plateHelm: [TF, 3, 47], plateArmor: [TF, 4, 43], plateBoots: [TF, 12, 51], plateShield: [TF, 14, 39],
  // 유물과 귀한 것
  bracelet: [TF, 8, 52], doll: [TF, 11, 28], dew: [POTION, 2, 3], soap: [TF, 10, 60], rubberBand: [TF, 10, 35], skyCloak: [TF, 7, 46], skeletonKey: [TF, 5, 24], lockpick: [TF, 1, 24], armorKit: ['Pixeltier Icons v3/armor/plate_armor_001_silver', 0, 0, { over: [TF, 1, 33, 2, 2] }], knot: [TF, 9, 60], forestKingCore: [TF, 12, 60], matPart: [TF, 2, 66], hair: [TF, 13, 26],
  mindPotion: [POTION, 3, 3], limbOil: [POTION, 8, 7], potionBowl: [TF, 13, 56], driedHerbs: [HERB, 0, 0], mooseAntler: [TF, 5, 58], sharkTooth: [FISH, 3, 6], woodenLock: [TF, 6, 4], ironLock: [TF, 6, 5],
  // 광석·나무·돌
  oreIron: [ORE, 1, 2], oreCopper: [ORE, 1, 23], oreTin: [ORE, 1, 8], oreCoal: [ORE, 1, 1], ingotIron: [ORE, 2, 2], ingotCopper: [ORE, 2, 23], ingotBronze: [ORE, 2, 12], stone: [HERB, 6, 1],
  fortIron: [TF, 1, 63], ruinStone: [TF, 14, 63], mapleResin: [POTION, 11, 9], mutantScale: [FISH, 2, 6],
  logBirch: [TREE, 1, 1], logOak: [TREE, 3, 1], logMaple: [TREE, 5, 1], logPine: [TF, 14, 62], logWillow: [TF, 15, 62], logHickory: [ORE, 1, 17], logAncient: [ORE, 0, 17], wood: [TF, 11, 62],
  chest: [TF, 7, 38], workbench: [BENCH, 3, 0], furnace: [BENCH, 7, 0],
  // 풀·꽃·약초
  fiberGrass: [HERB, 6, 0], fiberLinen: [TF, 14, 20], fiberCotton: [TF, 0, 19], fiberHemp: [TF, 1, 19], fiberRamie: [TF, 2, 19], fiberAgave: [TF, 3, 19],
  flowerCornflower: ['@', 'flower|cornflower'], flowerPink: ['@', 'flower|pink'], flowerMarigold: ['@', 'flower|marigold'], flowerBriar: ['@', 'flower|briar'],
  herbHenbane: [HERB, 1, 0], herbMushroom: [TF, 1, 23], herbBelladonna: [HERB, 2, 0], herbPoppy: [TF, 11, 19], herbMandrake: [HERB, 3, 0], wildBerry: [TF, 4, 20],
  // 먹을 것과 집 물건
  bread: ['@', 'carry|bread'], flour: ['@', 'carry|flour'], bakedCookie: [BAKE, 0, 3], stew: ['@', 'carry|stew'], egg: ['@', 'carry|egg'], milk: ['@', 'carry|milk'], wool: ['@', 'carry|wool'], meat: [TF, 3, 21], hide: [TF, 7, 62], cloth: [TF, 12, 46], money: [TF, 9, 0],
  sardine: [FISH, 6, 2], clam: [FISH, 5, 4], prawn: [FISH, 2, 5], hake: [FISH, 3, 1], cod: [FISH, 5, 0], crab: [FISH, 3, 5], frog: [FISH, 0, 4], salmon: [FISH, 0, 2], turtle: [FISH, 1, 4], tuna: [FISH, 7, 0], moatFish: [FISH, 3, 0],
  chicken: ['@beasts', 847, 532], sheep: ['@beasts', 721, 527], cow: ['@beasts', 592, 520],
  overnightSeed: [EXTRA, 3, 1], rareSeedBundle: [EXTRA, 3, 1],
};
/** 작물 그림표(sheets by crop)의 첫 칸이 거둔 것, 둘째 칸이 씨앗 자루다 */
const CROP_SHEET: Record<string, string> = {
  lampWheat: '#1 3.1:wheat', torchCorn: '#1 3.1:cornred', basinRadish: '#2 2.1a:radish', thornBerry: '#2 2.1a:raspberries', frostCabbage: '#1 3.1:cabbage', springShepherd: '#1 3.1:spinach', fieldPea: '#1 3.1:peasgreen', basinPotato: '#1 3.1:potatobrown',
  vineBean: '#1 3.1:beanspinto', honeyMelon: '#2 2.1a:watermelon', snowGinseng: '#1 3.1:parsnip', oneBodyGourd: '#1 3.1:pumpkin', skyStalk: '#2 2.1a:celery',
};
for (const [id, name] of Object.entries(CROP_SHEET)) {
  const [pack, crop] = name.split(':'), file = `Farming Crops ${pack}/sheets by crop/farming crops (${crop}) 16x32`;
  icons[id] = [file, 0, 1];
  icons[id === 'lampWheat' ? 'seed' : `${id}Seed`] = [file, 1, 1];
}
for (const id of ['dewPeony', 'whiteBellflower', 'basinSongi', 'goldSunflower']) { icons[id] = ['@', `carry|${id}`]; icons[`${id}Seed`] = [EXTRA, 3, 1]; }
// 새 유물 둘 (묶음의 자리가 밀리지 않게 맨 뒤에 더한다)
icons.firstLadder = [TF, 13, 29];
icons.thirst_scythe = [TF, 13, 30];
// 무기와 갑옷의 다섯 단계 (rules/gearStages.ts). 나무·가죽, 구리, 청동, 철, 강철 차례다
const PX = 'Pixeltier Icons v3', METAL = ['orange', 'gold', 'dark_gray', 'white'];
const staged = (id: string, first: IconSource, rest: readonly IconSource[]) => [first, ...rest].forEach((src, rank) => { icons[`${id}@${rank}`] = src; });
const px = (art: string, colors: readonly string[] = METAL) => colors.map((c): IconSource => [`${PX}/${art}_${c}`, 0, 0]);
staged('longsword', [TF, 1, 32], px('swords/longsword_silver'));
staged('dagger', [TF, 0, 32], px('swords/plain_dagger'));
staged('spear', px('polearms/simple_spear', ['brown'])[0], px('polearms/simple_spear'));
staged('bow', px('bow & arrow/bow', ['brown'])[0], px('bow & arrow/bow'));
staged('handAxe', px('axes/hatchet', ['brown'])[0], px('axes/hatchet'));
staged('flail', px('melee weapons/flail', ['brown'])[0], px('melee weapons/flail'));
staged('staff', [TF, 4, 32], ([[217, 130, 74], [226, 178, 70], [140, 136, 152], [205, 220, 240]] as const).map((tint): IconSource => [TF, 4, 32, { tint }])); // 금속 봉 그림이 없어 나무 봉을 물들인다
staged('greatsword', px('swords/broad_sword', ['tan'])[0], px('swords/broad_sword'));
staged('plateArmor', px('armor/strapped_armor', ['umber'])[0], px('armor/plate_armor_001', ['bronze', 'gold', 'shadow', 'steel']));
export const ICONS: Readonly<Record<string, IconSource>> = icons;
export const ICON_COLS = 16;
export const ICON_SHEET_H = Math.ceil(Object.keys(icons).length / ICON_COLS) * 16;
/** 묶은 한 장(icons.png) 안의 왼쪽 위 점 */
export const ICON_AT: Readonly<Record<string, readonly [number, number]>> = Object.fromEntries(Object.keys(icons).map((id, k) => [id, [(k % ICON_COLS) * 16, Math.floor(k / ICON_COLS) * 16] as const]));

// ───────── 글꼴 ─────────
/** 글꼴 셋에서 영문·숫자·기호만 가져온다 (Mana Seed 글꼴에는 한글이 없다). 갈무리의 키에 맞춰 7은 본문체, 9와 11은 길쭉한 Flavor체 */
export const FONT_FILES = ['Mana Seed Font Collection (Body) 1.4/ManaSeedBody', 'Mana Seed Font Collection (Flavor) 1.1/ManaSeedFlavor'] as const;
export const FONT_ROW: Readonly<Record<7 | 9 | 11, number>> = { 7: 0, 9: 1, 11: 1 };
/** 지우는 점 [가로, 위에서 몇째 줄]: Flavor체는 0에 빗금, 7에 가로줄이 있어 작은 화면에서 8과 3으로 잘못 읽힌다 */
export const FONT_ERASE: readonly Readonly<Record<string, readonly (readonly [number, number])[]>>[] = [{}, { 0: [[2, 4], [1, 5]], 7: [[0, 4], [1, 4], [2, 5], [3, 5]] }];
/** 묶은 한 장(font.png)의 칸. 맨 윗줄에 찍힌 점의 수가 다음 글자까지의 폭이고, 글자는 그 아래에 기준선을 맞춰 찍는다 */
export const FONT_CELL = { w: 14, h: 18, base: 14, from: 0x21, to: 0x7e } as const;
