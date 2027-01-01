// 아이템 아이콘을 한 곳에서 그린다. 핫바, 잡화점 진열대, 소지품 창이 같이 쓴다.
// 새 그림(묶은 icons.png)은 16×16이고 표는 ui/manaUi.ts ICONS다. 새 물건을 더하면 그 표에도 한 줄 넣는다.
//
// 아래는 묶음이 없을 때 쓰는 옛 8×8 그림이다. 어디서 오나:
//   - 도구(괭이·낫·물뿌리개), 유물, 핵, 단검, 돈: assets.json sprites (Minifantasy UI·Crafting 시트)
//   - 씨앗: Farm 작물 시트의 씨앗 봉투. 작물 줄마다 다 자란 아이콘에서 56px 왼쪽에 있다
//   - 거둔 작물: Farm 작물 시트의 다 자란 아이콘 (harvestX)
//   - 대역 인형: Minifantasy에 맞는 그림이 없어 ui/pixelIcons.ts의 손그림을 쓴다

import { CROP_IDS, CROPS } from '../map/crops';
import { drawGameRelicIcon, hasGameRelicIcon } from './gameRelicIcons';
import { ctx, drawOn } from '../render/screen';
import { FISH_MAP } from '../village/fishing';
import { SHEET, canvas, recolor } from '../render/world';
import { icon16, lazyImage, sprite, uiDressed, type SpriteName } from './assets';
import { hasPixelIcon, pixelIcon } from './pixelIcons';
import { P } from '../player/player';
import { TOOL_TIERS, isTierTool, toolTier } from '../rules/tools';

const FISH_SHEET_RECTS: Record<string, [number, number, number, number]> = {
  bait: [8, 8, 8, 8],
  oldBoot: [8, 56, 8, 8],
};
for (const [id, spec] of FISH_MAP) FISH_SHEET_RECTS[id] = spec.rect;

const SPRITE_OF: Record<string, SpriteName> = {
  hoe: 'itemHoe',
  sickle: 'itemSickle',
  wateringCan: 'itemCan',
  axe: 'itemAxe',
  pickaxe: 'itemPickaxe',
  dew: 'itemDew',
  bracelet: 'itemBracelet', // 팔찌 그림이 없어 금빛 반지로 대신한다
  wand: 'itemWand',
  knot: 'itemKnot',
  forestKingCore: 'itemKnot',
  mindPotion: 'itemDew',
  // 클라라 되돌리기 사람 칸 재료: 맞는 그림이 없어 비슷한 것으로 대신한다
  moatFish: 'itemMeat',
  mooseAntler: 'itemKnot',
  potionBowl: 'itemDew',
  sharkTooth: 'itemKnot',
  bakedCookie: 'itemBread',
  dagger: 'itemDagger',
  bow: 'itemBow',
  staff: 'itemWand', // 봉 그림이 없어 지팡이 그림으로 대신한다
  longsword: 'itemLongsword',
  greatsword: 'itemGreatsword',
  spear: 'itemSpear',
  handAxe: 'itemHandAxe',
  flail: 'itemFlail',
  plateArmor: 'itemPlateArmor',
  plateShield: 'itemPlateShield', // 파는 물건이 아니라 방패 꼴 유물의 그림이다 (rules/relicLore.ts)
  money: 'iconPurse',
  bread: 'itemBread',
  stew: 'itemStew',
  egg: 'itemEgg',
  milk: 'itemMilk',
  meat: 'itemMeat',
  flour: 'itemFlour',
  wool: 'itemWool',
  hide: 'itemHide',
  cloth: 'itemCloth',
  tool: 'itemTool', armorKit: 'itemTool',
};

/** 작물 시트(world/crops.png)에서 자를 자리. 씨앗 → 씨앗 봉투, 작물 → 다 자란 아이콘 */
const CROP_CELL: Record<string, [number, number]> = { overnightSeed: [88, 24] }; // 하룻밤 씨앗: 해바라기 씨앗 봉투를 빌린다
for (const id of CROP_IDS) {
  const s = CROPS[id].sprite;
  CROP_CELL[id] = [s.harvestX, s.y + 8];
  CROP_CELL[CROPS[id].seedItem] = [s.harvestX - 56, s.y + 8];
}

CROP_CELL.wildBerry = CROP_CELL.thornBerry; // 산딸기: 가시딸기 그림을 함께 쓴다

/** Crafting And Professions 벌목 시트(world/craft_logging.png)의 통나무 소지품 아이콘 (6×8, 40px 간격).
 *  단풍나무·고목 통나무는 그림이 없어 히코리·버드나무 아이콘을 붉게·검게 물들여 쓴다 */
const LOG_ICON_X: Record<string, number> = { logOak: 17, logHickory: 57, logPine: 97, logWillow: 137, logBirch: 185, logMaple: 57, logAncient: 137, wood: 17 };
const LOG_TINT: Record<string, (r: number, g: number, b: number) => [number, number, number]> = {
  wood: (r, g, b) => [Math.min(255, r * 1.2 + 24), Math.min(255, g * 1.15 + 16), b * 0.9], // 잡목 '나무': 참나무 통나무를 옅게
  logMaple: (r, g, b) => [Math.min(255, r * 1.25 + 20), g * 0.7, b * 0.6],
  logAncient: (r, g, b) => [r * 0.62, g * 0.58, b * 0.62],
};
/** 돌·풀 아이콘 [시트, x, y, 폭, 높이]: 돌은 Mining 시트 맨 왼쪽 돌덩이, 풀은 Forgotten Plains 소품 풀 포기 */
const COMMON_ICON: Record<string, readonly [string, number, number, number, number]> = {
  stone: ['craftMining', 9, 114, 6, 5],
  fiberGrass: ['plainsProps', 80, 51, 8, 5],
  chest: ['cityProps', 200, 93, 16, 11], // 나무 상자: 가구 F_CHEST 그림을 줄여 그린다
  workbench: ['woodworkProps', 135, 13, 21, 14], // 작업대: 놓았을 때 그림을 줄여 그린다
  furnace: ['blacksmithProps', 39, 5, 18, 25], // 용광로: 불 꺼진 용광로 그림을 줄여 그린다
};
/** 주괴 아이콘: Mining 시트 광석 아래 y=120 줄의 7×8 그림. 청동은 그림이 없어 구리 주괴를 누렇게 물들인다 */
const INGOT_ICON_X: Record<string, number> = { ingotIron: 57, ingotCopper: 73, ingotBronze: 73 };
const INGOT_TINT: Record<string, (r: number, g: number, b: number) => [number, number, number]> = {
  ingotBronze: (r, g, b) => [r * 0.85, Math.min(255, g * 0.95 + 10), b * 0.55],
};
const barIcons = new Map<string, HTMLCanvasElement>();
function barIcon(id: string): { im: HTMLCanvasElement | HTMLImageElement; sx: number } | null {
  const sheet = SHEET.craftMining;
  if (!sheet) return null;
  const tint = INGOT_TINT[id];
  if (!tint) return { im: sheet, sx: INGOT_ICON_X[id] };
  let c = barIcons.get(id);
  if (!c) {
    const [cv, g] = canvas(7, 8);
    g.drawImage(sheet, INGOT_ICON_X[id], 120, 7, 8, 0, 0, 7, 8);
    c = recolor(cv, tint);
    barIcons.set(id, c);
  }
  return { im: c, sx: 0 };
}
/** 광석 소지품 아이콘: Mining 시트(world/craft_mining.png) y=114 줄의 6×5 그림 */
const ORE_ICON_X: Record<string, number> = { oreCoal: 25, oreTin: 41, oreIron: 57, oreCopper: 73 };
/** 약초 아이콘 x (Potion Herbs 시트 y=64 줄, 8×8) */
const HERB_ICON_X: Record<string, number> = { herbMandrake: 8, herbMushroom: 24, herbHenbane: 40, herbBelladonna: 56, herbPoppy: 72, driedHerbs: 40 };
/** 섬유 아이콘 x (Fibres Plants 시트 y=64 줄, 8×8) */
const FIBER_ICON_X: Record<string, number> = { fiberLinen: 8, fiberCotton: 24, fiberHemp: 40, fiberRamie: 56, fiberAgave: 72 };
/** 꽃 아이콘 x (Green_Forest 꽃 덤불 y=32 줄, 8×8) */
const FLOWER_ICON_X: Record<string, number> = { flowerCornflower: 120, flowerPink: 224, flowerBriar: 328, flowerMarigold: 432 };
const logIcons = new Map<string, HTMLCanvasElement | HTMLImageElement>();
function logIcon(id: string): { im: HTMLCanvasElement | HTMLImageElement; sx: number } | null {
  const sheet = SHEET.craftLogging;
  if (!sheet) return null;
  const tint = LOG_TINT[id];
  if (!tint) return { im: sheet, sx: LOG_ICON_X[id] };
  let c = logIcons.get(id);
  if (!c) {
    const [cv, g] = canvas(6, 8);
    g.drawImage(sheet, LOG_ICON_X[id], 104, 6, 8, 0, 0, 6, 8);
    c = recolor(cv, tint);
    logIcons.set(id, c);
  }
  return { im: c, sx: 0 };
}

/** 굳은 팔과 굳은 몸: 사용자 그림을 묶은 32×32 여덟 칸 (scripts/pack-body-icons.mjs). 위 줄은 팔, 아래 줄은 온몸이고,
 * 오른쪽으로 갈수록 밝은 네 칸을 오가며 천천히 빛난다 */
const BODY_ICONS = ['rawArm', 'rawWhole', 'rawTwisted'], GLOW = [0, 1, 2, 3, 2, 1], GLOW_MS = 220;
/** 지금 밝기 칸 0~3. 땅에 놓인 굳은 몸도 같이 쓴다 (render/sprites.ts twistedCorpseImg) */
export const glowStep = () => GLOW[Math.floor(performance.now() / GLOW_MS) % GLOW.length];
let bodySheet: HTMLImageElement | undefined, twistedIcon: HTMLImageElement | undefined;
const publicImage = (src: string) => Object.assign(new Image(), { src });
function drawBodyIcon(id: string, x: number, y: number) {
  // 뒤틀린 자의 굳은 몸은 누운 몸이고 파일이 따로다 (scripts/pack-twisted-body.mjs)
  const twisted = id === 'rawTwisted';
  const im = twisted ? (twistedIcon ??= publicImage('/twisted-body.png')) : (bodySheet ??= publicImage('/body-materials.png'));
  if (im.complete && im.naturalWidth) ctx.drawImage(im, glowStep() * 32, twisted ? 0 : BODY_ICONS.indexOf(id) * 32, 32, 32, Math.round(x) - 4, Math.round(y) - 4, 16, 16);
}

/** 이 아이템에 대응하는 Minifantasy 스프라이트 이름 (없으면 undefined) */
export const itemSpriteName = (id: string): SpriteName | undefined => SPRITE_OF[id];

/** 이 아이템에 그릴 그림이 있나 */
export const hasItemIcon = (id: string): boolean => (id.includes('@') ? hasItemIcon(id.split('@')[0]) : false) || (id === 'firstLadder' && uiDressed()) || hasGameRelicIcon(id) || BODY_ICONS.includes(id) || id in SPRITE_OF || id in CROP_CELL || id in FISH_SHEET_RECTS || id in LOG_ICON_X || id in ORE_ICON_X || id in INGOT_ICON_X || id in HERB_ICON_X || id in FLOWER_ICON_X || id in FIBER_ICON_X || id in COMMON_ICON || hasPixelIcon(id);

/** 벼린 연장(구리·청동·철)은 아이콘 오른쪽 아래에 단계 색 점을 얹는다 (원본에 단계별 도끼·곡괭이 그림이 없어서) */
function tierDot(id: string, x: number, y: number) {
  if (!isTierTool(id)) return;
  const color = TOOL_TIERS[toolTier(P, id)].color;
  if (!color) return;
  const off = uiDressed() ? 8 : 5;
  const X = Math.round(x) + off;
  const Y = Math.round(y) + off;
  ctx.fillStyle = '#1a1410';
  ctx.fillRect(X, Y, 4, 4);
  ctx.fillStyle = color;
  ctx.fillRect(X + 1, Y + 1, 2, 2);
}

/** 아이템 아이콘을 화면 밖의 작은 캔버스(16×16)에 그린다 (대열 전투의 가방, 의뢰 게시판) */
export function paintItem(id: string, cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  if (!drawGameRelicIcon(id, 0, 0, 16, g)) drawOn(g, () => drawItemIcon(id, 4, 4));
}

/** 아이템 아이콘을 8점 칸 (x, y)의 한가운데에 맞춰 16×16으로 그린다 (칸 밖으로 사방 4점 나간다). 그림이 없으면 아무것도 그리지 않는다 */
export function drawItemIcon(id: string, x: number, y: number) {
  if (drawGameRelicIcon(id, x - 4, y - 4)) return;
  if (BODY_ICONS.includes(id)) return drawBodyIcon(id, x, y);
  if (id === 'wateringCan' && P.endlessCan) id = 'endlessCan';
  if (icon16(id, x, y)) {
    tierDot(id, x, y);
    return;
  }
  id = id.split('@')[0]; // 묶음이 없으면 무기·갑옷의 단계 그림 대신 종류 그림
  if (SPRITE_OF[id]) {
    sprite(SPRITE_OF[id], x, y);
    tierDot(id, x, y);
    return;
  }
  const fRect = FISH_SHEET_RECTS[id];
  if (fRect) {
    const im = SHEET.fishIcons ?? lazyImage('world/fish_icons.png');
    if (im) ctx.drawImage(im, fRect[0], fRect[1], fRect[2], fRect[3], Math.round(x), Math.round(y), 8, 8);
    return;
  }
  if (id in INGOT_ICON_X) {
    const b = barIcon(id);
    if (b) ctx.drawImage(b.im, b.sx, b.sx ? 120 : 0, 7, 8, Math.round(x), Math.round(y), 7, 8);
    return;
  }
  const common = COMMON_ICON[id];
  if (common) {
    const [key, sx, sy, sw, sh] = common;
    const im = SHEET[key];
    const k = Math.min(1, 10 / sw, 10 / sh); // 칸보다 큰 그림(가구)은 폭·높이 10 안에 맞춰 줄인다
    const dw = Math.round(sw * k);
    const dh = Math.round(sh * k);
    if (im) ctx.drawImage(im, sx, sy, sw, sh, Math.round(x + (8 - dw) / 2), Math.round(y + (8 - dh) / 2), dw, dh);
    return;
  }
  if (id in FIBER_ICON_X) {
    const im = SHEET.craftFibres;
    if (im) ctx.drawImage(im, FIBER_ICON_X[id], 64, 8, 8, Math.round(x), Math.round(y), 8, 8);
    return;
  }
  if (id in FLOWER_ICON_X) {
    const im = SHEET.flowerBushes;
    if (im) ctx.drawImage(im, FLOWER_ICON_X[id], 32, 8, 8, Math.round(x), Math.round(y), 8, 8);
    return;
  }
  if (id in HERB_ICON_X) {
    const im = SHEET.craftHerbs;
    if (im) ctx.drawImage(im, HERB_ICON_X[id], 64, 8, 8, Math.round(x), Math.round(y), 8, 8);
    return;
  }
  if (id in ORE_ICON_X) {
    const im = SHEET.craftMining;
    if (im) ctx.drawImage(im, ORE_ICON_X[id], 114, 6, 5, Math.round(x) + 1, Math.round(y) + 2, 6, 5);
    return;
  }
  if (id in LOG_ICON_X) {
    const icon = logIcon(id);
    if (icon) ctx.drawImage(icon.im, icon.sx, icon.sx ? 104 : 0, 6, 8, Math.round(x) + 1, Math.round(y), 6, 8);
    return;
  }
  const cell = CROP_CELL[id];
  if (cell) {
    const im = lazyImage('world/crops.png');
    if (im) ctx.drawImage(im, cell[0], cell[1], 8, 8, Math.round(x), Math.round(y), 8, 8);
    return;
  }
  if (hasPixelIcon(id)) pixelIcon(id, x, y);
}
