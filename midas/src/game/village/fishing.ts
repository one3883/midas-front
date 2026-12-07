// 호수 낚시 데이터(낚싯대·미끼·찌·어획물)와 새로 추가되는 낚시꾼 가족 정의.

import { G } from '../core/state';
import type { Player } from '../core/types';
import { fishHouse } from '../map/map';
import { countItem } from '../player/inventory';
import { addHouseLog } from './farmEconomy';

export interface RodSpec {
  id: 'bambooRod' | 'fiberglassRod' | 'iridiumRod';
  name: string;
  price: number;
  barH: number; // 미니게임(0~100) 초록 막대 높이
  baitSlot: boolean;
  tackleSlot: boolean;
  desc: string;
}

export const RODS: RodSpec[] = [
  { id: 'bambooRod', name: '대나무 낚싯대', price: 35, barH: 26, baitSlot: false, tackleSlot: false, desc: '가장 기본적인 낚싯대. 호수 낚시를 시작할 때 쓴다.' },
  { id: 'fiberglassRod', name: '유리섬유 낚싯대', price: 120, barH: 34, baitSlot: true, tackleSlot: false, desc: '초록 막대가 넓고 미끼를 달아 입질이 훨씬 빠르다.' },
  { id: 'iridiumRod', name: '명품 낚싯대', price: 300, barH: 42, baitSlot: true, tackleSlot: true, desc: '가장 넓은 막대에 미끼와 함정 찌까지 함께 쓸 수 있다.' },
];

export const BAIT_PRICE = 3;
export const TRAP_BOBBER_PRICE = 40;

export interface FishSpec {
  id: string;
  name: string;
  unit: string;
  price: number;
  foodMeals: number;
  diff: number; // 1(쉬움) ~ 5(어려움)
  pattern: 'smooth' | 'dart' | 'sinker' | 'floater';
  minSize: number;
  maxSize: number;
  rect: [number, number, number, number]; // world/fish_icons.png (8x8)
}

export const FISH_TABLE: FishSpec[] = [
  { id: 'sardine', name: '정어리', unit: '마리', price: 6, foodMeals: 1, diff: 1, pattern: 'smooth', minSize: 12, maxSize: 28, rect: [24, 24, 8, 8] },
  { id: 'clam', name: '민물조개', unit: '마리', price: 7, foodMeals: 1, diff: 1, pattern: 'sinker', minSize: 5, maxSize: 12, rect: [24, 40, 8, 8] },
  { id: 'prawn', name: '민물새우', unit: '마리', price: 8, foodMeals: 1, diff: 2, pattern: 'floater', minSize: 8, maxSize: 18, rect: [16, 40, 8, 8] },
  { id: 'hake', name: '민대구', unit: '마리', price: 11, foodMeals: 1, diff: 2, pattern: 'smooth', minSize: 25, maxSize: 48, rect: [16, 24, 8, 8] },
  { id: 'cod', name: '호수대구', unit: '마리', price: 14, foodMeals: 2, diff: 3, pattern: 'sinker', minSize: 30, maxSize: 65, rect: [40, 24, 8, 8] },
  { id: 'crab', name: '붉은게', unit: '마리', price: 16, foodMeals: 1, diff: 3, pattern: 'sinker', minSize: 12, maxSize: 24, rect: [8, 40, 8, 8] },
  { id: 'frog', name: '청개구리', unit: '마리', price: 15, foodMeals: 1, diff: 3, pattern: 'dart', minSize: 10, maxSize: 22, rect: [40, 40, 8, 8] },
  { id: 'salmon', name: '은연어', unit: '마리', price: 22, foodMeals: 2, diff: 4, pattern: 'floater', minSize: 45, maxSize: 85, rect: [8, 24, 8, 8] },
  { id: 'turtle', name: '호수자라', unit: '마리', price: 28, foodMeals: 2, diff: 4, pattern: 'sinker', minSize: 24, maxSize: 45, rect: [32, 40, 8, 8] },
  { id: 'tuna', name: '대왕참치', unit: '마리', price: 40, foodMeals: 3, diff: 5, pattern: 'dart', minSize: 75, maxSize: 140, rect: [32, 24, 8, 8] },
];

export const OLD_BOOT_ID = 'oldBoot';
export const FISH_MAP = new Map<string, FishSpec>(FISH_TABLE.map((f) => [f.id, f]));

/** 플레이어가 가진 것 가운데 가장 좋은 낚싯대 */
export function bestRodOf(p: Pick<Player, 'inv'>): RodSpec | null {
  for (let i = RODS.length - 1; i >= 0; i--) {
    if (countItem(p.inv, RODS[i].id) > 0) return RODS[i];
  }
  return null;
}

/** 호수에서 잡을 어종 하나를 낚싯대·미끼·투척 거리(0~1)에 따라 고른다 */
export function pickLakeCatch(rod: RodSpec, hasBait: boolean, castPower: number): FishSpec | null {
  // 아주 낮은 확률(미끼가 없을 때)로 낡은 장화가 걸린다
  const trashChance = hasBait ? 0.04 : rod.id === 'bambooRod' ? 0.14 : 0.08;
  if (Math.random() < trashChance) return null;
  const maxTier = rod.id === 'bambooRod' ? 3 : rod.id === 'fiberglassRod' ? 4 : 5;
  const rareBias = (hasBait ? 0.25 : 0) + castPower * 0.25 + (rod.id === 'iridiumRod' ? 0.2 : 0);
  const pool = FISH_TABLE.filter((f) => f.diff <= maxTier);
  const weights = pool.map((f) => {
    const base = 6 - f.diff;
    return f.diff >= 3 ? base * (1 + rareBias * 2) : base;
  });
  const total = weights.reduce((s, w) => s + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

/** 낚시 상점 매출을 낚시꾼의 집 금고에 반영한다 */
export function payFisherHouse(amt: number, note?: string) {
  if (!fishHouse) return;
  fishHouse.money += amt;
  fishHouse.dailyEarned = (fishHouse.dailyEarned ?? 0) + amt;
  if (note) addHouseLog(fishHouse, note);
}
export { G };
