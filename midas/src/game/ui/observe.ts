// 관찰 모드(시간 흐르기): 플레이어가 가만히 있어도 세계가 저절로 흘러간다 (70ms마다 한 턴).

import { G } from '../core/state';
import { step } from '../world';

let obsTimer: number | null = null;

export const observing = () => obsTimer !== null;

/** 관찰을 켜고 끈다 */
export function toggleObserve() {
  if (obsTimer) {
    clearInterval(obsTimer);
    obsTimer = null;
  } else if (!G.dead && !G.paused && !G.monthRun) {
    obsTimer = setInterval(step, 70);
  }
}

/** 켜져 있으면 끈다 (대화창·전투가 뜰 때) */
export function stopObserve() {
  if (obsTimer) toggleObserve();
}
