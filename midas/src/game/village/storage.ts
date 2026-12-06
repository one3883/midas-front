// 집 안 살림 자리(곳간·궤짝): 가구 배치(furn)에서 찾는다. 저장하지 않고 지도·가구에서 늘 같은 답을 낸다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Building, Pos } from '../core/types';
import { CROPS } from '../map/crops';
import { F_BARREL, F_CHEST, F_KITCHEN_PREP, F_KITCHEN_STOVE, F_SACK, F_WARDROBE, furn } from '../map/furniture';
import { I, hideout } from '../map/map';
import { P } from '../player/player';
import { log } from '../ui/log';
import { GOODS } from './goods';
import { householdOf } from './households';

export const HIDDEN_ITEM_CAP = 5;
export const LOCK_PRICES: Record<1 | 2, number> = { 1: 8, 2: 25 };

export interface HouseSpots {
  pantry: Pos;
  chest: Pos;
}

const spotCache = new Map<number, HouseSpots>();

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

/** 집 형편(tier)으로 정하는 처음 자물쇠. 주인공 집과 움막은 0 */
export function defaultLockOf(b: Building): 0 | 1 | 2 {
  if (b === hideout || b === P?.home || b.name === '주인공 집') return 0;
  const tier = b.tier ?? householdOf(b)?.tier;
  if (tier === '최상' || tier === '상') return 2;
  if (tier === '중상' || tier === '중') return 1;
  return 0;
}

/** 이 집의 곳간·궤짝 칸. furn을 훑어 정한다 (없으면 대체 가구·첫 바닥 칸 순서) */
export function houseSpots(b: Building): HouseSpots {
  const cached = spotCache.get(b.id);
  if (cached) return cached;

  const findFurn = (kinds: number[]): Pos | undefined =>
    b.floors.find(([x, y]) => kinds.includes(furn[I(x, y)]));

  const pantry: Pos =
    findFurn([F_SACK, F_BARREL]) ??
    findFurn([F_KITCHEN_PREP, F_KITCHEN_STOVE]) ??
    b.floors[0] ??
    b.door;

  const chest: Pos = findFurn([F_CHEST, F_WARDROBE]) ?? pantry;

  const spots: HouseSpots = { pantry, chest };
  spotCache.set(b.id, spots);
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
