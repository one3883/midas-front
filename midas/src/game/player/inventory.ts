import type { Player } from '../core/types';
import { CROP_IDS, CROPS } from '../map/crops';
import { GOODS } from '../village/goods';

/** 아이템 줄(핫바) 칸 수: inv[0..9]. 어느 칸에든 물건이나 유물을 놓는다 */
export const HOTBAR_SLOTS = 10;
/** 가방 첫 칸 번호: inv[10..]이 가방이다 */
export const BAG_FIRST = HOTBAR_SLOTS;
/** 지금 소지품 배치 판. 3 = 아이템 줄 10칸. 2 = 8칸. 없으면 도구 4칸 + 따로 둔 유물 칸 P.bar 4칸 (옮기기는 save.ts) */
export const INV_LAYOUT = 3;
/** 아이템 줄 칸에 적는 글자이자 그 칸을 고르는 숫자 키: 1~9번 칸은 1~9, 10번 칸은 0 */
export const slotKey = (k: number) => String((k + 1) % 10);
/** 숫자 키가 고르는 아이템 줄 칸 번호 (숫자 키가 아니거나 없는 칸이면 -1) */
export function slotOfKey(key: string): number {
  if (!/^[0-9]$/.test(key)) return -1;
  const k = (Number(key) + 9) % 10;
  return k < HOTBAR_SLOTS ? k : -1;
}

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
  wildBerry: '산딸기',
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
  dagger: '단검',
  torch: '횃불',
  excalibur: '엑스칼리버',
  skyCloak: '하늘을 나는 옷',
  firstLadder: '첫 번째 사다리',
  skeletonKey: '만능 열쇠',
  endlessCan: '마르지 않는 물뿌리개', // 가방에는 wateringCan 그대로 두고 이름·그림만 바뀐다 (P.endlessCan)
  lockpick: '자물쇠 따개',
  staff: '나무 봉',
  longsword: '롱소드',
  greatsword: '대검',
  spear: '창',
  handAxe: '손도끼',
  flail: '쇠도리깨',
  thirst_scythe: '갈증의 낫',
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
  driedHerbs: '말린 약초',
  moatFish: '호수 물고기',
  mooseAntler: '큰사슴 뿔',
  potionBowl: '약 그릇',
  sharkTooth: '상어 이빨',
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

// 소지품 칸: inv[0..9]은 손에 드는 아이템 줄 10칸, inv[10..]는 가방이다. 가방은 BAG_SLOTS칸까지 든다.
// 같은 물건은 한 칸에 몇 개든 쌓이므로 칸 수 = 물건 종류 수다. 가방 칸 순서는 inv 순서 그대로이고(빈 칸 없이 앞으로 모인다),
// 아이템 줄 칸은 비울 수 있다(빈 칸 = id ''). 가방이 차면 새 종류를 받지 않는다(addItem이 false). 같은 종류는 늘 더 받는다.
// 유물은 가진 수를 유물마다 따로 세고(player/relics.ts), 아이템 줄에는 '끼운 표시'만 놓는다: { id: 'relic:<유물 id>', n: 0 }.
// 이 표시는 아이템 줄에만 있고 가방으로 옮기면 빠진다(끼운 것을 푼다)
export const BAG_SLOTS = 20;
export const BAG_FULL_MSG = '가방이 가득 찼다. 칸을 비워야 새 물건을 챙길 수 있다.';
/** 0개가 되어도 아이템 줄 칸에 남겨 두는 기본 연장 (씨앗 칸은 씨앗을 다 써도 자리를 지킨다) */
const KEEP_AT_ZERO = new Set(['hoe', 'wateringCan', 'sickle', 'seed']);

/** 아이템 줄에 끼운 유물 표시의 id 앞머리 */
const RELIC_MARK = 'relic:';
/** 유물을 끼운 칸에 놓는 표시 */
export const relicMark = (relicId: string) => ({ id: RELIC_MARK + relicId, n: 0 });
/** 이 칸에 끼운 유물 id (유물 칸이 아니면 null) */
export const relicOfSlot = (s: { id: string; n: number } | undefined): string | null =>
  s && s.id.startsWith(RELIC_MARK) ? s.id.slice(RELIC_MARK.length) : null;

/** 칸이 비었나: id가 없거나, 다 써서 0개가 된 물건(기본 연장·끼운 유물 빼고) */
export const slotEmpty = (s: { id: string; n: number } | undefined) =>
  !s || !s.id || (s.n <= 0 && !KEEP_AT_ZERO.has(s.id) && !s.id.startsWith(RELIC_MARK));
/** 가방에 든 칸 수 */
export const bagUsed = (inv: Player['inv']) => Math.max(0, inv.length - BAG_FIRST);
/** 아이템 줄 칸이 다 있게 빈 칸을 채운다 (처음 소지품·옛 저장) */
export function padHotbar(inv: Player['inv']): Player['inv'] {
  while (inv.length < HOTBAR_SLOTS) inv.push({ id: '', n: 0 });
  return inv;
}
/** 아이템 줄의 첫 빈 칸 번호 (없으면 -1) */
export function firstFreeHotbar(inv: Player['inv']): number {
  padHotbar(inv);
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (slotEmpty(inv[i])) return i;
  return -1;
}
/** 유물을 끼우느라 가방으로 밀어내지 않는 연장 */
const TOOLS = new Set([...KEEP_AT_ZERO, 'axe', 'pickaxe']);
/**
 * 새 유물을 끼울 아이템 줄 칸. 빈 칸이 없으면 맨 뒤쪽 물건 하나를 가방으로 옮겨 자리를 낸다
 * (받은 물건이 아이템 줄부터 차므로 그러지 않으면 유물이 끼워지지 않는다). 손에 든 것·연장·끼운 유물은 두고, 못 내면 -1
 */
export function roomForRelic(inv: Player['inv'], hand: number): number {
  const free = firstFreeHotbar(inv);
  if (free >= 0 || bagUsed(inv) >= BAG_SLOTS) return free;
  for (let i = HOTBAR_SLOTS - 1; i >= 0; i--) {
    if (i === hand || TOOLS.has(inv[i].id) || relicOfSlot(inv[i])) continue;
    inv.push(inv[i]);
    inv[i] = { id: '', n: 0 };
    return i;
  }
  return -1;
}
/** 손에 든 물건 id. 빈 칸이거나 유물을 들었으면 undefined (도구 확인용) */
export function heldItemId(p: Pick<Player, 'inv' | 'hand'>): string | undefined {
  const s = p.hand >= 0 && p.hand < HOTBAR_SLOTS ? p.inv[p.hand] : undefined;
  if (!s || !s.id || relicOfSlot(s)) return undefined;
  return s.id;
}
/** 이 물건을 손에 들었나 (아이템 줄에서 고른 칸) */
export const holding = (p: Pick<Player, 'inv' | 'hand'>, id: string) => heldItemId(p) === id;

/**
 * 유물을 아이템 줄 k번 칸에 끼운다. 그 유물을 이미 다른 칸에 끼웠으면 두 칸이 자리를 바꾸고,
 * 아니면 k번 칸에 있던 물건은 가방 끝으로, 있던 유물은 풀린다. 가방이 차서 물건을 못 넣으면 false
 */
export function putRelicInSlot(inv: Player['inv'], relicId: string, k: number): boolean {
  padHotbar(inv);
  if (k < 0 || k >= HOTBAR_SLOTS) return false;
  const mark = relicMark(relicId);
  const cur = inv.findIndex((s, i) => i < HOTBAR_SLOTS && s.id === mark.id);
  if (cur === k) return false;
  const target = inv[k];
  if (cur >= 0) inv[cur] = slotEmpty(target) ? { id: '', n: 0 } : target;
  else if (!slotEmpty(target) && !relicOfSlot(target)) {
    if (bagUsed(inv) >= BAG_SLOTS) return false;
    inv.push(target);
  }
  inv[k] = mark;
  return true;
}
/** 아이템 줄에 끼운 유물을 모두 푼다 (그 칸은 빈다) */
export function clearRelicSlots(inv: Player['inv']) {
  for (let i = 0; i < Math.min(HOTBAR_SLOTS, inv.length); i++) if (relicOfSlot(inv[i])) inv[i] = { id: '', n: 0 };
}

/** 이 물건을 더 받을 자리가 있나: 이미 가진 종류이거나, 가방이나 핫바에 빈 칸이 있으면 된다 */
export function hasRoom(inv: Player['inv'], id: string): boolean {
  return inv.some((s) => s.id === id) || hasFreeSlot(inv);
}

/** 새 종류 하나를 넣을 빈 칸(핫바 빈 칸 또는 가방 남은 칸)이 있나. 무엇이 들어올지 모를 때(낚시) 쓴다 */
export function hasFreeSlot(inv: Player['inv']): boolean {
  if (inv.length < BAG_FIRST || inv.slice(0, BAG_FIRST).some(slotEmpty)) return true;
  return bagUsed(inv) < BAG_SLOTS;
}

/** 이야기에 꼭 필요한 물건(숲의 왕 핵, 프롤로그 과자·약)은 가방이 차도 넣는다. 20칸을 넘으면 가방 창이 스크롤로 보여 준다 */
export function addStoryItem(inv: Player['inv'], id: string, count = 1) {
  if (!addItem(inv, id, count)) inv.push({ id, n: count });
}

/** 손에 들지 않고 [장비]에서 끼우는 무기들. 늘 가방부터 들어간다 (rules/weapons.ts가 채운다) */
export const BAG_ONLY = new Set<string>();

/**
 * 물건을 넣는다. 같은 종류 칸에 쌓고, 없으면 아이템 줄의 앞쪽 빈 칸, 아이템 줄이 찼으면 가방 끝 (2027-01-02 사용자 결정).
 * 무기만 가방부터 채운다. 둘 다 없으면 넣지 않고 false
 */
export function addItem(inv: Player['inv'], id: string, count = 1): boolean {
  const stack = inv.find((item) => item.id === id);
  if (stack) {
    stack.n += count;
    return true;
  }
  const hole = firstFreeHotbar(inv);
  const bagRoom = bagUsed(inv) < BAG_SLOTS;
  if (hole >= 0 && !(BAG_ONLY.has(id) && bagRoom)) inv[hole] = { id, n: count };
  else if (bagRoom) inv.push({ id, n: count });
  else return false;
  return true;
}

export function removeItem(inv: Player['inv'], id: string, count = 1): boolean {
  const idx = inv.findIndex((item) => item.id === id);
  if (idx < 0 || inv[idx].n < count) return false;
  inv[idx].n -= count;
  if (inv[idx].n <= 0 && idx >= BAG_FIRST) inv.splice(idx, 1);
  else if (inv[idx].n <= 0 && !KEEP_AT_ZERO.has(id)) inv[idx] = { id: '', n: 0 }; // 핫바에 든 빵을 다 먹으면 칸이 빈다
  return true;
}

/**
 * 칸 옮기기 (소지품 창에서 끌어 놓기). from·to는 칸 번호: 0~9 아이템 줄, 10~ 가방(10 + 가방 칸 순서).
 * 물건이 있는 칸에 놓으면 둘이 자리를 바꾸고, 가방의 빈 칸에 놓으면 가방 맨 뒤로 간다(가방은 빈 칸 없이 모인다).
 * 아이템 줄에서 빈 가방 칸으로 옮기면 그 칸이 빈다. 끼운 유물은 가방에 들지 않는다: 가방 쪽으로 옮기면 풀리고,
 * 가방 물건을 유물 칸에 놓으면 그 유물이 풀리고 물건이 그 칸에 든다. 옮겼으면 true
 */
export function moveSlot(inv: Player['inv'], from: number, to: number): boolean {
  padHotbar(inv);
  if (from === to || from < 0 || to < 0 || from >= inv.length || slotEmpty(inv[from])) return false;
  const item = inv[from];
  if (relicOfSlot(item) && to >= BAG_FIRST) {
    // 유물 → 가방: 끼운 것을 푼다. 가방 물건 위에 놓았으면 그 물건이 이 칸으로 온다
    if (to < inv.length && !slotEmpty(inv[to])) {
      inv[from] = inv[to];
      inv.splice(to, 1);
    } else inv[from] = { id: '', n: 0 };
    return true;
  }
  if (from >= BAG_FIRST && to < BAG_FIRST && relicOfSlot(inv[to])) {
    // 가방 → 유물 칸: 유물은 풀리고 물건이 그 칸에 든다
    inv[to] = item;
    inv.splice(from, 1);
    return true;
  }
  if (to < inv.length && (to < BAG_FIRST || !slotEmpty(inv[to]))) {
    if (from >= BAG_FIRST && slotEmpty(inv[to])) {
      // 가방 → 빈 핫바 칸: 가방 칸은 비우고 앞으로 당긴다
      inv[to] = item;
      inv.splice(from, 1);
    } else {
      inv[from] = slotEmpty(inv[to]) ? { id: '', n: 0 } : inv[to];
      inv[to] = item;
    }
    return true;
  }
  if (to < BAG_FIRST + BAG_SLOTS || to < inv.length) {
    // 가방의 빈 칸: 맨 뒤로
    if (from < BAG_FIRST) {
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
    // 옛 장과 가방 데이터가 없는 옛 저장의 기본 도구. 새 6장은 빈 가방으로 시작한다.
    { id: 'axe', n: 1 },
    { id: 'pickaxe', n: 1 },
  ];
}
