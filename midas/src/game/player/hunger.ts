// 배부름 게이지 (0~100): 시간이 흐르고 몸을 쓸수록 줄며, 끼니와 음식으로 채운다.

import { inPrologue } from '../prologue/ch4';
import { die } from '../ui/endings';
import { say } from '../ui/choice';
import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { FullBand } from '../core/types';
import { FULL_PER_STAMINA } from '../rules/stamina';
import { log } from '../ui/log';
import { ARM_LOW_FULL } from './limbLoss';
import { P, pMonster } from './player';

export type { FullBand };
export { FULL_PER_STAMINA };

export const FULL_MAX = 100;
const ARM_HUNGER_MINUTES = 1440 / 10;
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
  if (P.arm || P.gone || G.monthRun) return;
  const band = fullBand();
  if (P.fullBandLogged === band) return;
  P.fullBandLogged = band;
  const msg = BAND_LOG[band];
  if (msg) log(msg);
}

/** 오른팔과 함께 쓰는 배부름이 경고선을 내려가는 순간만 기록한다. */
export function warnArmFull(before: number) {
  if (before > 30 && P.full <= 30) log('배가 고프다. 오른팔도 허기를 느끼는지 손끝을 꿈틀거린다.');
  if (before > ARM_LOW_FULL && P.full <= ARM_LOW_FULL) {
    log('오른팔이 내 살 냄새를 맡는다. 당장 먹지 않으면 내가 먹힌다.');
    if (G.sleeping) G.sleeping = false;
  }
}

/** 앞으로 세계 시계가 이만큼 흐르면 오른팔과 나누는 배부름이 줄어드는 양. */
export const armFullLoss = (minutes: number) => Math.floor(((P.fullMinutes ?? 0) + minutes) / ARM_HUNGER_MINUTES);

/** 매 턴(2분) 배부름이 조금씩 줄어든다. 전투 시계에서는 오른팔이 있을 때만 부른다. */
export function tickFull() {
  if (P.gone || G.dead) return;
  if (P.arm) {
    P.fullMinutes = (P.fullMinutes ?? 0) + 2;
    if (P.fullMinutes < ARM_HUNGER_MINUTES) return;
    P.fullMinutes -= ARM_HUNGER_MINUTES;
    const before = P.full;
    P.full = Math.max(0, P.full - 1);
    if (P.full <= 0) die('굶주린 오른팔에게 먹혔다.');
    else warnArmFull(before);
    return;
  }
  if (G.monthRun || P.jailedUntil > G.mins) return;
  const perHour = G.sleeping ? FULL_DECAY_ASLEEP : FULL_DECAY_AWAKE;
  const mul = pMonster() ? 2 : 1;
  P.full = Math.max(0, Math.min(FULL_MAX, P.full - (perHour * mul) / 30));
  syncFullBandLog();
}

/** 한꺼번에 허기진다 (갈증의 낫) */
export function famish(amount: number) {
  const before = P.full;
  P.full = Math.max(1, P.full - amount);
  if (P.arm) warnArmFull(before);
  else syncFullBandLog();
}

/** 배부름을 채운다. 30 이상이 되면 굶은 날을 끊는다 */
export function eat(amount: number, msg = '', storyFood = false) {
  P.full = Math.min(FULL_MAX, P.full + amount);
  P.ateDay = dayOf();
  if (P.full >= 30) P.hunger = 0;
  if (msg) log(msg);
  if (!P.arm) syncFullBandLog();
  else noteArmMeal(storyFood);
}

/** 다음 욕구 단계까지 필요한 식사 일수. 프롤로그에서는 약과 과자 이야기가 단계를 올린다. */
const STAGE_AT = [0, 5, 15, 35];
function noteArmMeal(storyFood: boolean) {
  const arm = P.arm!;
  const today = dayOf();
  if (arm.fedDay === today) return;
  arm.fedDay = today;
  arm.fed = (arm.fed ?? 0) + 1;
  const stage = arm.stage ?? 1;
  if (storyFood || inPrologue() || stage >= 4 || arm.fed < STAGE_AT[stage]) return;
  arm.stage = stage + 1;
  if (arm.stage === 2)
    say('나레이션', `오른팔이 집 구석을 자꾸 더듬는다. 거적 밑에 흙을 긁어모아 둔다. ${J(arm.name, '이', '가')} 이 집을 제 자리로 여기기 시작했다. (안전 단계)`);
  if (arm.stage === 3)
    say('나레이션', '먹을 것을 내밀자 오른팔이 손등을 한 번 툭 친다. 먹을 것을 주는 사람을 알아본다. 시키는 대로 움직이는 일도 늘었다. (소속 단계: 지시가 덜 엇나간다)');
  if (arm.stage === 4) {
    say('오른팔', '“……배. 고파. 너. 누구.”');
    say('나레이션', `${J(arm.name, '이', '가')} 말을 한다. 사람만큼 생각한다. 그러나 자기가 누구였는지는 모른다. (존중 단계: 무시당하면 성낸다)`);
  }
}
