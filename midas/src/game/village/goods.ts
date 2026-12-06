// 2단계 실물 경제 품목 카탈로그: 가축 산물·가공품·수공업·도구.
// 순수 데이터와 식량/재고 표시 도우미만 두어 순환 참조를 막는다.

import type { Building } from '../core/types';

export interface GoodInfo {
  name: string;
  unit: string;
  price: number;
  foodMeals: number; // 0이면 비식량, 양수면 1단위당 식사 끼니 수
}

export const GOODS: Record<string, GoodInfo> = {
  egg: { name: '달걀', unit: '개', price: 2, foodMeals: 2 },
  milk: { name: '우유', unit: '병', price: 3, foodMeals: 2 },
  wool: { name: '양털', unit: '뭉치', price: 3, foodMeals: 0 },
  meat: { name: '고기', unit: '덩이', price: 4, foodMeals: 3 },
  hide: { name: '가죽', unit: '장', price: 3, foodMeals: 0 },
  flour: { name: '밀가루', unit: '포대', price: 4, foodMeals: 3 },
  bread: { name: '빵', unit: '덩이', price: 4, foodMeals: 4 },
  stew: { name: '따뜻한 식사', unit: '그릇', price: 5, foodMeals: 4 },
  cloth: { name: '방한복·작업복', unit: '벌', price: 8, foodMeals: 0 },
  tool: { name: '농기구·날', unit: '점', price: 6, foodMeals: 0 },
};

/** 21시 저녁 식사로 곧바로 먹을 수 있는 완성 식품·유제품 우선순위 */
export const EDIBLE_GOOD_ORDER = ['bread', 'stew', 'egg', 'milk'] as const;

export function edibleGoodsMealsOf(h: Building): number {
  const g = h.goods;
  if (!g) return 0;
  let total = 0;
  for (const id of EDIBLE_GOOD_ORDER) {
    const qty = g[id] ?? 0;
    if (qty > 0) total += qty * GOODS[id].foodMeals;
  }
  return total;
}

export function formatGoodsStock(goods: Record<string, number> | undefined): string {
  if (!goods) return '없음';
  const parts = Object.entries(goods)
    .filter(([id, q]) => q > 0 && GOODS[id])
    .map(([id, q]) => `${GOODS[id].name} ${q}${GOODS[id].unit}`);
  return parts.length ? parts.join(', ') : '없음';
}

/** 저녁 식사에서 곳간 작물 외에 집 안의 빵·식사·달걀·우유를 꺼내 먹는다 */
export function consumeEdibleGoodsForDinner(h: Building, needMeals: number): number {
  if (needMeals <= 0 || !h.goods) return 0;
  let fed = 0;
  while (fed < needMeals) {
    const id = EDIBLE_GOOD_ORDER.find((k) => (h.goods?.[k] ?? 0) > 0);
    if (!id) break;
    const next = (h.goods[id] ?? 0) - 1;
    if (next <= 0) delete h.goods[id];
    else h.goods[id] = next;

    const total = fed + GOODS[id].foodMeals;
    if (total > needMeals) {
      h.mealCredit = (h.mealCredit ?? 0) + (total - needMeals);
      fed = needMeals;
    } else {
      fed = total;
    }
  }
  return fed;
}
