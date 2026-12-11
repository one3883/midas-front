import type { Player } from '../core/types';
import { CROP_IDS, CROPS } from '../map/crops';
import { GOODS } from '../village/goods';

export const RELIC_FIRST = 4; // 도구 칸 다음은 유물 칸이다.

export const ITEM_NAMES: Record<string, string> = {
  crossbowBolt: '쇠뇌 화살',
  gunpowder: '화약 봉지',
  limbOil: '의수 기름',
  hoe: '괭이',
  wateringCan: '물뿌리개',
  sickle: '낫',
  axe: '도끼',
  pickaxe: '곡괭이',
  oreCoal: '석탄',
  oreTin: '주석 광석',
  oreCopper: '구리 광석',
  oreIron: '철광석',
  herbHenbane: '사리풀',
  herbMushroom: '버섯',
  herbBelladonna: '벨라돈나',
  herbPoppy: '양귀비',
  herbMandrake: '만드라고라 뿌리',
  fiberLinen: '아마 줄기',
  fiberCotton: '목화솜',
  fiberHemp: '대마 줄기',
  fiberRamie: '모시풀 줄기',
  fiberAgave: '용설란 잎',
  flowerCornflower: '수레국화',
  flowerPink: '패랭이꽃',
  flowerMarigold: '금잔화',
  flowerBriar: '들장미',
  logOak: '참나무 통나무',
  logHickory: '히코리 통나무',
  logPine: '소나무 통나무',
  logWillow: '버드나무 통나무',
  logBirch: '자작나무 통나무',
  logMaple: '단풍나무 통나무',
  logAncient: '고목 통나무',
  overnightSeed: '하룻밤 씨앗',
  bow: '사냥활',
  torch: '횃불',
  excalibur: '엑스칼리버',
  skyCloak: '하늘을 나는 옷',
  skeletonKey: '만능 열쇠',
  lockpick: '자물쇠 따개',
  matPart: '재질 조각',
  bambooRod: '대나무 낚싯대',
  fiberglassRod: '유리섬유 낚싯대',
  iridiumRod: '명품 낚싯대',
  bait: '미끼',
  trapBobber: '함정 찌',
  oldBoot: '낡은 장화',
  sardine: '정어리',
  clam: '민물조개',
  prawn: '민물새우',
  hake: '민대구',
  cod: '호수대구',
  crab: '붉은게',
  frog: '청개구리',
  salmon: '은연어',
  turtle: '호수자라',
  tuna: '대왕참치',
  forestKingCore: '숲의 왕의 핵',
  mindPotion: '사람 마음을 키우는 약',
  bakedCookie: '구운 과자',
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
