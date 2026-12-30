import { J } from '../core/korean';
import type { Player } from '../core/types';
import { dayOf } from '../core/time';
import { missingArms } from '../player/limbLoss';

/**
 * 손일 한 번에 드는 기력 (최대 100). 하루 농사가 빠듯하도록 2026-12-26에 전체를 올렸다. 조율은 여기서만 한다.
 * 집 앞 열두 칸을 처음 일구고 물까지 주면 72, 날마다 물만 주면 24가 든다. 씨 뿌리기와 거두기는 들지 않는다
 */
export const WORK_COST = {
  till: 4, // 괭이로 한 칸
  water: 2, // 물 한 칸
  debris: 6, // 버려진 밭의 돌·그루터기·잡초 하나
  axe: 5, // 도끼질 한 번 (나무 하나에 3~8번)
  pickaxe: 6, // 곡괭이질 한 번 (광맥 하나에 4~6번)
  hand: 2, // 약초·꽃·섬유·풀 한 포기
  fish: 8, // 물고기를 낚았다
  fishMiss: 4, // 놓쳤거나 장화를 건졌다
  livestock: 3, // 젖 짜기·털 깎기 한 마리
} as const;
/** 음식 한 끼니(foodMeals 1)로 차는 기력 */
export const STAMINA_PER_MEAL = 4;
/** 집 저녁밥으로 차는 기력 */
export const STAMINA_DINNER = 10;

export const FULL_PER_STAMINA = 0.1; // 손일로 기력 1을 쓸 때마다 더 줄어드는 배부름 양

/** 배부름이 낮을수록 손일에 기력이 더 든다 (배고픔 ×1.2, 몹시 배고픔·굶주림 ×1.4) */
export function hungerCostMul(full: number): number {
  if (full < 10) return 1.4;
  if (full < 30) return 1.2;
  return 1;
}

/** 손일이 얼마나 더 드는지: 못 쓰는 팔 하나마다 1.5배(오른팔 친구가 배부르면 팔로 친다. player/limbLoss.ts), 배고프면 더 든다 */
export function handCost(actor: Player, n: number): number {
  const bad = missingArms(actor);
  return Math.round(n * (bad === 0 ? 1 : bad === 1 ? 1.5 : 2.25) * hungerCostMul(actor.full));
}

/** 기력을 쓰지 않고, 이 손일을 할 만큼 남아 있는지만 본다 (밭일을 시작하기 전 확인용) */
export function canSpendStamina(actor: Player, n: number): boolean {
  return actor.stamina >= handCost(actor, n);
}

export function trySpendStamina(actor: Player, n: number, what: string) {
  const cost = handCost(actor, n);
  if (actor.stamina < cost) {
    if (actor.tiredLogDay !== dayOf()) {
      actor.tiredLogDay = dayOf();
      return { ok: false, message: `기력이 바닥났다. 더는 ${J(what, '을', '를')} 할 수 없다. 집에 가서 자야 한다.` };
    }
    return { ok: false, message: '' };
  }
  actor.stamina -= cost;
  if (!actor.arm) actor.full = Math.max(0, actor.full - cost * FULL_PER_STAMINA);
  if (actor.stamina <= 20 && actor.stamina + cost > 20) return { ok: true, message: '팔다리가 무겁다. 기력이 얼마 남지 않았다.' };
  return { ok: true, message: '' };
}
