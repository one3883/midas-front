import type { Player } from '../core/types';
import { CROP_IDS, CROPS } from '../map/crops';
import { GOODS } from '../village/goods';

export const RELIC_FIRST = 4; // 도구 칸 다음은 유물 칸이다.

export const ITEM_NAMES: Record<string, string> = {
  hoe: '괭이',
  wateringCan: '물뿌리개',
  sickle: '낫',
  overnightSeed: '하룻밤 씨앗',
  bow: '사냥활',
  excalibur: '엑스칼리버',
  skyCloak: '하늘을 나는 옷',
  matPart: '변환 재질 조각',
};
// 작물마다 씨앗과 거둔 것의 이름을 data/crops.json에서 채운다
for (const id of CROP_IDS) {
  ITEM_NAMES[CROPS[id].seedItem] = `${CROPS[id].name} 씨앗`;
  ITEM_NAMES[id] = CROPS[id].name;
}
// 가축 산물·가공품·수공업 품목도 소지품에 들어가고 이름이 보이게 한다
for (const [id, info] of Object.entries(GOODS)) {
  ITEM_NAMES[id] = info.name;
}

/** 씨앗 칸 하나에 모아 보여 주는 씨앗 종류들 */
export const SEED_ITEMS = [...CROP_IDS.map((id) => CROPS[id].seedItem), 'overnightSeed'];

export function addItem(inv: Player['inv'], id: string, count = 1) {
  const stack = inv.find((item) => item.id === id);
  if (stack) stack.n += count;
  else inv.push({ id, n: count });
}

export function removeItem(inv: Player['inv'], id: string, count = 1): boolean {
  const idx = inv.findIndex((item) => item.id === id);
  if (idx < 0 || inv[idx].n < count) return false;
  inv[idx].n -= count;
  if (inv[idx].n <= 0 && idx >= RELIC_FIRST) inv.splice(idx, 1);
  return true;
}

export function countItem(inv: Player['inv'], id: string) {
  return inv.find((item) => item.id === id)?.n ?? 0;
}

export function startingInventory() {
  return [
    { id: 'hoe', n: 1 },
    { id: 'wateringCan', n: 1 },
    { id: 'sickle', n: 1 },
    { id: 'seed', n: 4 },
  ];
}
