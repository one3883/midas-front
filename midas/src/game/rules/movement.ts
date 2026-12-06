import type { Npc } from '../core/types';

export const PLAYER_STEP_MS = 170;
export const TURN_MS = 1000;
const WALK_MS = 50;
let walked = 0;
let movementTime = 0;
const stepEnd = new WeakMap<Npc, number>();

/** 이번 턴에서 아직 처리하지 않은 걸음 시각만 전달한다. */
export function advanceWalking(elapsed: number, walk: (now: number) => void) {
  while (walked + WALK_MS <= elapsed) {
    walked += WALK_MS;
    movementTime += WALK_MS;
    walk(movementTime);
  }
}

export function finishWalking(walk: (now: number) => void) {
  advanceWalking(TURN_MS, walk);
  walked = 0;
}

/**
 * 주인공의 행동(밭일·기다리기)으로 턴이 실제 1초보다 일찍 끝날 때.
 * 남은 걸음을 한 프레임에 몰아 걸으면 NPC가 몇 칸을 순간이동하듯 미끄러진다.
 * 그래서 이번 턴에 남은 걸음은 걷지 않고 버린다. 생각(stepNpc)의 한 걸음은 그대로 걷는다.
 */
export function dropWalking() {
  walked = 0;
}

export const readyToWalk = (n: Npc, now: number) => (stepEnd.get(n) ?? 0) <= now;

export function scheduleStep(n: Npc, duration: number) {
  const prev = stepEnd.get(n) ?? 0;
  const base = prev > movementTime - WALK_MS && prev < movementTime + TURN_MS ? prev : movementTime;
  stepEnd.set(n, base + duration);
  return base + duration - Math.min(movementTime, base);
}
