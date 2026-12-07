// 아이템 아이콘 (8×8) 한 곳에서 그린다. 핫바, 잡화점 진열대, 소지품 창이 같이 쓴다.
//
// 어디서 오나:
//   - 도구(괭이·낫·물뿌리개), 유물, 핵, 단검, 돈: assets.json sprites (Minifantasy UI·Crafting 시트)
//   - 씨앗: Farm 작물 시트의 씨앗 봉투. 작물 줄마다 다 자란 아이콘에서 56px 왼쪽에 있다
//   - 거둔 작물: Farm 작물 시트의 다 자란 아이콘 (harvestX)
//   - 대역 인형: Minifantasy에 맞는 그림이 없어 ui/pixelIcons.ts의 손그림을 쓴다

import { CROP_IDS, CROPS } from '../map/crops';
import { ctx } from '../render/screen';
import { FISH_MAP } from '../village/fishing';
import { SHEET } from '../render/world';
import { lazyImage, sprite, type SpriteName } from './assets';
import { hasPixelIcon, pixelIcon } from './pixelIcons';

const FISH_SHEET_RECTS: Record<string, [number, number, number, number]> = {
  bait: [8, 8, 8, 8],
  oldBoot: [8, 56, 8, 8],
};
for (const [id, spec] of FISH_MAP) FISH_SHEET_RECTS[id] = spec.rect;

const SPRITE_OF: Record<string, SpriteName> = {
  hoe: 'itemHoe',
  sickle: 'itemSickle',
  wateringCan: 'itemCan',
  dew: 'itemDew',
  bracelet: 'itemBracelet', // 팔찌 그림이 없어 금빛 반지로 대신한다
  wand: 'itemWand',
  knot: 'itemKnot',
  dagger: 'itemDagger',
  bow: 'itemBow',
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
  tool: 'itemTool',
};

/** 작물 시트(world/crops.png)에서 자를 자리. 씨앗 → 씨앗 봉투, 작물 → 다 자란 아이콘 */
const CROP_CELL: Record<string, [number, number]> = { overnightSeed: [88, 24] }; // 하룻밤 씨앗: 해바라기 씨앗 봉투를 빌린다
for (const id of CROP_IDS) {
  const s = CROPS[id].sprite;
  CROP_CELL[id] = [s.harvestX, s.y + 8];
  CROP_CELL[CROPS[id].seedItem] = [s.harvestX - 56, s.y + 8];
}

/** 이 아이템에 대응하는 Minifantasy 스프라이트 이름 (없으면 undefined) */
export const itemSpriteName = (id: string): SpriteName | undefined => SPRITE_OF[id];

/** 이 아이템에 그릴 그림이 있나 */
export const hasItemIcon = (id: string) => id in SPRITE_OF || id in CROP_CELL || id in FISH_SHEET_RECTS || hasPixelIcon(id);

/** 아이템 아이콘을 (x, y)에 8×8로 그린다. 그림이 없으면 아무것도 그리지 않는다 */
export function drawItemIcon(id: string, x: number, y: number) {
  if (SPRITE_OF[id]) return sprite(SPRITE_OF[id], x, y);
  const fRect = FISH_SHEET_RECTS[id];
  if (fRect) {
    const im = SHEET.fishIcons ?? lazyImage('world/fish_icons.png');
    if (im) ctx.drawImage(im, fRect[0], fRect[1], fRect[2], fRect[3], Math.round(x), Math.round(y), 8, 8);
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
