// 2단계 실물 경제 품목 카탈로그: 가축 산물·가공품·수공업·도구.
// 순수 데이터와 식량/재고 표시 도우미만 두어 순환 참조를 막는다.

import type { Building } from '../core/types';

export interface GoodInfo {
  name: string;
  unit: string;
  price: number;
  foodMeals: number; // 0이면 비식량, 양수면 1단위당 식사 끼니 수
  /** 바깥 지대의 드문 재료: 선물 취향표에 넣지 않는다 */
  rare?: boolean;
  /** 소지품 설명 (없으면 기본 문장) */
  desc?: string;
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
  // 바깥 지대의 드문 재료 (village/outerZones.ts). 장인의 영감 재료가 되고, 원정대가 잡화점에 넘긴다
  fortIron: { name: '영지 고철', unit: '덩이', price: 12, foodMeals: 0, rare: true, desc: '북서 바이킹 영지에서 뜯어 온 오래된 쇳덩이. 녹 속이 아직 단단해 대장장이가 탐낸다.' },
  ruinStone: { name: '구릉 돌조각', unit: '조각', price: 12, foodMeals: 0, rare: true, desc: '가을빛 구릉 바위 턱에서 주운 돌조각. 옛 무늬가 새겨져 있다.' },
  mapleResin: { name: '고대 단풍 진', unit: '병', price: 10, foodMeals: 0, rare: true, desc: '고대 단풍 숲의 거목에서 받은 끈끈한 진. 굳으면 가죽과 천을 질기게 붙인다.' },
  mutantScale: { name: '심연 비늘', unit: '장', price: 16, foodMeals: 0, rare: true, desc: '요정의 심연 연못가 짐승에게서 벗긴 비늘. 가볍고 칼이 잘 들지 않는다.' },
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
export function consumeEdibleGoodsForDinner(h: Building, needMeals: number, used?: string[]): number {
  if (needMeals <= 0 || !h.goods) return 0;
  let fed = 0;
  while (fed < needMeals) {
    const id = EDIBLE_GOOD_ORDER.find((k) => (h.goods?.[k] ?? 0) > 0);
    if (!id) break;
    used?.push(id);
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
