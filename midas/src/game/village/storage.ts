// 집 안 살림 자리(곳간·궤짝): 가구 배치(furn)에서 찾는다. 저장하지 않고 지도·가구에서 늘 같은 답을 낸다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Building, Npc, Pos } from '../core/types';
import { CROPS } from '../map/crops';
import { F_BARREL, F_CHEST, F_KITCHEN_PREP, F_KITCHEN_STOVE, F_SACK, F_WARDROBE, furn } from '../map/furniture';
import {
  I,
  bakeryH,
  clinicH,
  generalStore,
  houses,
  inBox,
  innH,
  lordH,
  millH,
  pillarH,
  smithyH,
  tailorShopH,
} from '../map/map';
import { P } from '../player/player';
import { log } from '../ui/log';
import { GOODS } from './goods';
import { householdOf } from './households';
import { receive } from '../player/pickup';
import { BAG_FULL_MSG, hasRoom } from '../player/inventory';

export const HIDDEN_ITEM_CAP = 5;
/** 주인공 집 서랍(궤짝)에 넣을 수 있는 물건 종류 수. 같은 종류는 한 칸에 몇 개든 쌓인다. 돈은 따로 센다 */
export const DRAWER_KINDS = 5;
/** 서랍에 든 물건 종류 수 */
export const drawerKinds = (items: Record<string, number>) => Object.values(items).filter((n) => n > 0).length;
/** 이 물건을 서랍에 더 넣을 수 없는가: 새 종류인데 이미 DRAWER_KINDS가지가 들었다(옛 저장에서 넘쳐 있어도 그대로 둔다) */
export const drawerRefuses = (items: Record<string, number>, id: string) => (items[id] ?? 0) <= 0 && drawerKinds(items) >= DRAWER_KINDS;
export const LOCK_PRICES: Record<1 | 2, number> = { 1: 8, 2: 25 };
export const LOCKPICK_PRICE = 15;

const HIGH_POCKET_JOBS = new Set([
  '영주',
  '세금 실무자',
  '경비대장',
  '상인',
  '여관 주인',
  '잡화점 주인',
  '잡화점 안주인',
  '잡화점 아들',
  '대장장이',
  '의원',
  '방앗간 주인',
]);

/** 금고(궤짝)를 두는 마을 건물인지 확인한다 */
export function hasHouseSafe(b: Building): boolean {
  return (
    b === lordH ||
    b === innH ||
    b === bakeryH ||
    b === smithyH ||
    b === tailorShopH ||
    b === millH ||
    b === clinicH ||
    b === generalStore ||
    b === pillarH ||
    houses.includes(b)
  );
}

/** 가계 재산은 집 금고에 두고, NPC 본인이 평소 품에 넣고 다니는 적정 현금을 계산한다 */
export function pocketCashOf(n: Npc): number {
  if (n.loner) return n.purse ?? 0; // 제 지갑이 곧 품이다
  if (n.outsider) {
    if (n.job === '무역주 상인') return 35 + (n.id % 20);
    if (n.job === '기사') return 25 + (n.id % 15);
    return 8 + (n.id % 12);
  }
  const h = n.home;
  if (!h || h.visitor || h.money <= 0) return 0;
  if (n.job === '학생') {
    const target = Math.min(20, Math.round(h.money * 0.06) + (n.id % 3));
    return Math.min(h.money, Math.max(Math.min(h.money, 2), target));
  }
  if (HIGH_POCKET_JOBS.has(n.job)) {
    const target = Math.min(35, Math.round(h.money * 0.12) + (n.id % 5));
    return Math.min(h.money, Math.max(Math.min(h.money, 4), target));
  }
  const target = Math.min(18, Math.round(h.money * 0.08) + (n.id % 4));
  return Math.min(h.money, Math.max(Math.min(h.money, 3), target));
}

/** 사망 시 품에 있던 돈만큼 가계 금고에서 실제로 덜어내어 시신 소지금으로 넘긴다 */
export function takePocketCash(n: Npc): number {
  const amt = pocketCashOf(n);
  if (!n.outsider && n.home && !n.home.visitor && amt > 0) {
    n.home.money = Math.max(0, n.home.money - amt);
    if (n.home !== P?.home && n.home.chest) n.home.chest.money = n.home.money;
  }
  return amt;
}

export interface HouseSpots {
  pantry: Pos;
  chest: Pos;
}

const spotCache = new WeakMap<Building, HouseSpots>();

/** 음식 품목 정보 (곳간에 넣고 꺼낼 수 있는 작물·먹을 것) */
export function foodInfoOf(id: string): { name: string; meals: number; unit: string; isGood: boolean } | null {
  const good = GOODS[id];
  if (good && good.foodMeals > 0) return { name: good.name, meals: good.foodMeals, unit: good.unit, isGood: true };
  const crop = CROPS[id];
  if (crop && crop.foodMeals > 0) return { name: crop.name, meals: crop.foodMeals, unit: crop.unit, isGood: false };
  return null;
}

/** 자물쇠 상태 문구 */
export function lockDesc(lock?: 0 | 1 | 2): string {
  if (lock === 2) return '쇠 자물쇠가 단단히 잠겨 있다.';
  if (lock === 1) return '나무 빗장이 걸려 있다.';
  return '자물쇠가 걸려 있지 않다.';
}

/** 집 형편(tier)으로 정하는 처음 자물쇠. 주인공 집은 0 */
export function defaultLockOf(b: Building): 0 | 1 | 2 {
  if (b === P?.home || b.name === '주인공 집') return 0;
  const tier = b.tier ?? householdOf(b)?.tier;
  if (tier === '최상' || tier === '상') return 2;
  if (tier === '중상' || tier === '중') return 1;
  return 0;
}

/** 이 집의 곳간·궤짝 칸. furn을 훑어 정한다 (없으면 대체 가구·첫 바닥 칸 순서) */
export function houseSpots(b: Building): HouseSpots {
  const cached = spotCache.get(b);
  if (cached) return cached;

  const findFurn = (kinds: number[]): Pos | undefined =>
    b.floors.find(([x, y]) => kinds.includes(furn[I(x, y)]) && !(b === innH && inBox(b.upper, [x, y]))); // 여관 2층 것은 거기 사는 품꾼들의 것이다

  const pantry: Pos =
    findFurn([F_SACK, F_BARREL]) ??
    findFurn([F_KITCHEN_PREP, F_KITCHEN_STOVE]) ??
    b.floors[0] ??
    b.door;

  const chest: Pos = findFurn([F_CHEST, F_WARDROBE]) ?? pantry;

  const spots: HouseSpots = { pantry, chest };
  spotCache.set(b, spots);
  return spots;
}

/** 아침(06시) 주인공 집 털린 흔적 알림 (한 번 출력 후 seen 표시) */
export function notifyPlayerRobbedMorning(): boolean {
  if (!P.home || P.gone || G.monthRun) return false;
  const list = P.home.robbedLog;
  if (!list?.length) return false;
  const unseen = list.filter((e) => !e.seen);
  if (!unseen.length) return false;
  for (const e of unseen) e.seen = true;
  const last = unseen[unseen.length - 1];
  const what = unseen.length > 1 ? unseen.map((e) => e.what).join(', ') : last.what;
  if (last.spot === 'chest') {
    log(`궤짝 빗장에 긁힌 자국이 있다. ${J(what, '이', '가')} 없다.`);
  } else if (last.spot === 'hidden') {
    log(`마룻장이 들려 있다. ${J(what, '이', '가')} 없다.`);
  } else {
    log(`곳간 자루 입구가 풀려 있다. ${J(what, '이', '가')} 없다.`);
  }
  return true;
}

/** 대장장이에게 남의 집 잠긴 금고·궤짝을 따는 자물쇠 따개를 산다 */
export function buyLockpick(smith: Npc): boolean {
  if (G.money < LOCKPICK_PRICE) return false;
  if (!hasRoom(P.inv, 'lockpick')) {
    log(BAG_FULL_MSG);
    return false;
  }
  G.money -= LOCKPICK_PRICE;
  smith.home.money += LOCKPICK_PRICE;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + LOCKPICK_PRICE;
  receive('lockpick', 1);
  log(`대장장이에게 자물쇠 따개를 ${LOCKPICK_PRICE}닢에 맞췄다.`);
  return true;
}

/** 대장장이에게 주인공 집 자물쇠를 산다 (1 나무 빗장, 2 쇠 자물쇠) */
export function buyLock(smith: Npc, level: 1 | 2): boolean {
  if (!P.home) return false;
  const cur = P.home.lock ?? 0;
  if (cur >= level) return false;
  const price = LOCK_PRICES[level];
  if (G.money < price) return false;
  G.money -= price;
  smith.home.money += price;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + price;
  P.home.lock = level;
  log(level === 2 ? `대장장이에게 쇠 자물쇠를 ${price}닢에 맞춰 집 궤짝에 채웠다.` : `대장장이에게 나무 빗장을 ${price}닢에 맞춰 집 궤짝에 달았다.`);
  return true;
}
