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
  chest: '나무 상자',
  workbench: '작업대',
  furnace: '용광로',
  ingotCopper: '구리 주괴',
  ingotIron: '철 주괴',
  ingotBronze: '청동 주괴',
  logOak: '참나무 통나무',
  logHickory: '히코리 통나무',
  logPine: '소나무 통나무',
  logWillow: '버드나무 통나무',
  logBirch: '자작나무 통나무',
  logMaple: '단풍나무 통나무',
  logAncient: '고목 통나무',
  // 집 둘레·버려진 밭에서 나오는 흔한 재료 (rules/gathering.ts 집 앞 나무·큰 바위·풀, rules/farming.ts 밭 잔해)
  wood: '나무',
  stone: '돌',
  fiberGrass: '풀',
  overnightSeed: '하룻밤 씨앗',
  bow: '사냥활',
  torch: '횃불',
  excalibur: '엑스칼리버',
  skyCloak: '하늘을 나는 옷',
  skeletonKey: '만능 열쇠',
  lockpick: '자물쇠 따개',
  staff: '[임시] 나무 봉',
  longsword: '롱소드',
  greatsword: '대검',
  spear: '창',
  handAxe: '손도끼',
  flail: '쇠도리깨',
  battleAxe: '전투 도끼',
  plateHelm: '판금 투구',
  plateArmor: '판금 흉갑',
  plateBoots: '판금 장화',
  plateShield: '판금 방패',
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
  // 클라라 되돌리기 사람 칸 재료 (prologue/restore.ts)
  driedHerbs: '[임시] 말린 약초',
  moatFish: '[임시] 해자 물고기',
  mooseAntler: '[임시] 큰사슴 뿔',
  potionBowl: '[임시] 약 그릇',
  krakenInk: '[임시] 큰문어 먹물주머니',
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

// 소지품 칸: inv[0..3]은 손에 드는 핫바 1~4칸, inv[4..]는 가방이다. 가방은 BAG_SLOTS칸까지 든다.
// 같은 물건은 한 칸에 몇 개든 쌓이므로 칸 수 = 물건 종류 수다. 가방 칸 순서는 inv 순서 그대로이고(빈 칸 없이 앞으로 모인다),
// 핫바 칸은 비울 수 있다(빈 칸 = id ''). 가방이 차면 새 종류를 받지 않는다(addItem이 false). 같은 종류는 늘 더 받는다
export const BAG_SLOTS = 20;
export const BAG_FULL_MSG = '가방이 가득 찼다. 칸을 비워야 새 물건을 챙길 수 있다.';
/** 0개가 되어도 핫바 칸에 남겨 두는 기본 연장 (씨앗 칸은 씨앗을 다 써도 자리를 지킨다) */
const KEEP_AT_ZERO = new Set(['hoe', 'wateringCan', 'sickle', 'seed']);

/** 칸이 비었나: id가 없거나, 다 써서 0개가 된 물건(기본 연장 빼고) */
export const slotEmpty = (s: { id: string; n: number } | undefined) => !s || !s.id || (s.n <= 0 && !KEEP_AT_ZERO.has(s.id));
/** 가방에 든 칸 수 */
export const bagUsed = (inv: Player['inv']) => Math.max(0, inv.length - RELIC_FIRST);

/** 이 물건을 더 받을 자리가 있나: 이미 가진 종류이거나, 가방이나 핫바에 빈 칸이 있으면 된다 */
export function hasRoom(inv: Player['inv'], id: string): boolean {
  return inv.some((s) => s.id === id) || hasFreeSlot(inv);
}

/** 새 종류 하나를 넣을 빈 칸(핫바 빈 칸 또는 가방 남은 칸)이 있나. 무엇이 들어올지 모를 때(낚시) 쓴다 */
export function hasFreeSlot(inv: Player['inv']): boolean {
  if (inv.length < RELIC_FIRST || inv.slice(0, RELIC_FIRST).some(slotEmpty)) return true;
  return bagUsed(inv) < BAG_SLOTS;
}

/** 이야기에 꼭 필요한 물건(숲의 왕 핵, 프롤로그 과자·약)은 가방이 차도 넣는다. 20칸을 넘으면 가방 창이 스크롤로 보여 준다 */
export function addStoryItem(inv: Player['inv'], id: string, count = 1) {
  if (!addItem(inv, id, count)) inv.push({ id, n: count });
}

/** 물건을 넣는다. 같은 종류 칸에 쌓고, 없으면 가방 끝 빈 칸, 가방이 찼으면 핫바 빈 칸. 둘 다 없으면 넣지 않고 false */
export function addItem(inv: Player['inv'], id: string, count = 1): boolean {
  const stack = inv.find((item) => item.id === id);
  if (stack) {
    stack.n += count;
    return true;
  }
  if (inv.length < RELIC_FIRST || bagUsed(inv) < BAG_SLOTS) {
    inv.push({ id, n: count });
    return true;
  }
  const hole = inv.findIndex((s, i) => i < RELIC_FIRST && slotEmpty(s));
  if (hole < 0) return false;
  inv[hole] = { id, n: count };
  return true;
}

export function removeItem(inv: Player['inv'], id: string, count = 1): boolean {
  const idx = inv.findIndex((item) => item.id === id);
  if (idx < 0 || inv[idx].n < count) return false;
  inv[idx].n -= count;
  if (inv[idx].n <= 0 && idx >= RELIC_FIRST) inv.splice(idx, 1);
  else if (inv[idx].n <= 0 && !KEEP_AT_ZERO.has(id)) inv[idx] = { id: '', n: 0 }; // 핫바에 든 빵을 다 먹으면 칸이 빈다
  return true;
}

/**
 * 칸 옮기기 (소지품 창에서 끌어 놓기). from·to는 칸 번호: 0~3 핫바, 4~ 가방(4 + 가방 칸 순서).
 * 물건이 있는 칸에 놓으면 둘이 자리를 바꾸고, 가방의 빈 칸에 놓으면 가방 맨 뒤로 간다(가방은 빈 칸 없이 모인다).
 * 핫바에서 빈 가방 칸으로 옮기면 그 핫바 칸이 빈다. 옮겼으면 true
 */
export function moveSlot(inv: Player['inv'], from: number, to: number): boolean {
  while (inv.length < RELIC_FIRST) inv.push({ id: '', n: 0 });
  if (from === to || from < 0 || to < 0 || from >= inv.length || slotEmpty(inv[from])) return false;
  const item = inv[from];
  if (to < inv.length && (to < RELIC_FIRST || !slotEmpty(inv[to]))) {
    if (from >= RELIC_FIRST && slotEmpty(inv[to])) {
      // 가방 → 빈 핫바 칸: 가방 칸은 비우고 앞으로 당긴다
      inv[to] = item;
      inv.splice(from, 1);
    } else {
      inv[from] = slotEmpty(inv[to]) ? { id: '', n: 0 } : inv[to];
      inv[to] = item;
    }
    return true;
  }
  if (to < RELIC_FIRST + BAG_SLOTS || to < inv.length) {
    // 가방의 빈 칸: 맨 뒤로
    if (from < RELIC_FIRST) {
      if (bagUsed(inv) >= BAG_SLOTS) return false;
      inv[from] = { id: '', n: 0 };
    } else inv.splice(from, 1);
    inv.push(item);
    return true;
  }
  return false;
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
