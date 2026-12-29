// 배부름 게이지 (0~100): 시간이 흐르고 몸을 쓸수록 줄며, 끼니와 음식으로 채운다.

import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { FullBand } from '../core/types';
import { FULL_PER_STAMINA } from '../rules/stamina';
import { log } from '../ui/log';
import { P, pMonster } from './player';

export type { FullBand };
export { FULL_PER_STAMINA };

export const FULL_MAX = 100;
export const FULL_DECAY_AWAKE = 4; // 깨어 있을 때 시간당
export const FULL_DECAY_ASLEEP = 1; // 잘 때 시간당
export const FULL_PER_MEAL = 10; // foodMeals 1 = 배부름 10
export const BREAKFAST = 30; // 집 아침밥
export const DINNER = 50; // 집 저녁밥
export const TOO_FULL = 95; // 이 이상이면 더 먹지 못한다

/** 현재 배부름 구간 */
export function fullBand(full = P.full): FullBand {
  if (full >= 80) return '든든함';
  if (full >= 30) return '보통';
  if (full >= 10) return '배고픔';
  if (full > 0) return '몹시 배고픔';
  return '굶주림';
}

const BAND_LOG: Partial<Record<FullBand, string>> = {
  배고픔: '배가 고프다. 뭘 좀 먹어야겠다.',
  '몹시 배고픔': '속이 쓰리다. 손끝이 떨린다.',
  굶주림: '배가 등에 붙었다. 이대로면 몸이 상한다.',
};

/** 구간이 바뀐 순간 한 줄만 기록한다 */
export function syncFullBandLog() {
  if (P.gone || G.monthRun) return;
  const band = fullBand();
  if (P.fullBandLogged === band) return;
  P.fullBandLogged = band;
  const msg = BAND_LOG[band];
  if (msg) log(msg);
}

/** 매 턴(2분) 배부름이 조금씩 줄어든다 */
export function tickFull() {
  if (P.gone || G.monthRun || P.jailedUntil > G.mins) return;
  const perHour = G.sleeping ? FULL_DECAY_ASLEEP : FULL_DECAY_AWAKE;
  const mul = pMonster() ? 2 : 1;
  P.full = Math.max(0, Math.min(FULL_MAX, P.full - (perHour * mul) / 30));
  syncFullBandLog();
}

/** 한꺼번에 허기진다 (갈증의 낫) */
export function famish(amount: number) {
  P.full = Math.max(0, P.full - amount);
  syncFullBandLog();
}

/** 배부름을 채운다. 30 이상이 되면 굶은 날을 끊는다 */
export function eat(amount: number, msg = '') {
  P.full = Math.min(FULL_MAX, P.full + amount);
  P.ateDay = dayOf();
  if (P.full >= 30) P.hunger = 0;
  if (msg) log(msg);
  syncFullBandLog();
}
