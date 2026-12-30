// 6장 첫 목표: 작물 4개 기르기 (prologue.md 6장).
// 숨어 지내기를 시작하면 돈이 없어서 집 앞 밭에 작물 넷을 길러 보기로 마음먹는다 (ch6.ts startHiding).
// 거둔 작물 수만 센다. 집 구석에 있던 분지무처럼 처음부터 가진 것은 세지 않는다.

import { G } from '../core/state';
import { P } from '../player/player';
import { log } from '../ui/log';
import type { JournalGoal } from '../ui/objective';
import { startFirstSteps } from './firstSteps';
import { tutorialOn } from './tutorial';

/** 거둬야 할 작물 수 */
export const CROP_GOAL = 4;
/** 목표를 마치면 받는 돈 (닢) */
export const CROP_GOAL_REWARD = 30;

/** 목표를 연다 (6장 시작) */
export function startCropGoal() {
  P.cropGoal = 0;
}

/** 낫으로 작물을 거둘 때마다 (player/farming.ts). 목표가 열려 있을 때만 센다 */
export function noteHarvest(qty: number) {
  if (P.cropGoal === undefined || P.cropGoal >= CROP_GOAL) return;
  P.cropGoal = Math.min(CROP_GOAL, P.cropGoal + qty);
  if (P.cropGoal >= CROP_GOAL) {
    G.money += CROP_GOAL_REWARD;
    log(`작물 넷을 거뒀다. 이제 굶지는 않겠다. 남는 것은 장터에 내다 팔 수 있다. (목표 보상 ${CROP_GOAL_REWARD}닢)`);
    startFirstSteps(); // 다음 서브 목표: 집 곁에 작업대 놓기 (prologue/firstSteps.ts)
  }
}

/** 목표 장부의 서브 목표 (ui/objective.ts). 끝났거나 열리지 않았으면 없다 */
export function cropGoalEntry(): JournalGoal | null {
  if (P.cropGoal === undefined || P.cropGoal >= CROP_GOAL || tutorialOn()) return null; // 씨앗도 도구도 없는 길잡이 동안은 보이지 않는다
  return {
    id: 'cropGoal',
    title: `작물 ${CROP_GOAL}개 기르기 (${P.cropGoal}/${CROP_GOAL})`,
    next: '집 앞 밭을 괭이로 갈고, 씨를 뿌리고, 우물물을 준 뒤 여물면 낫으로 거둔다.',
    detail: `돈이 모자라다. 먹을 것은 내 손으로 길러야 한다. 마치면 ${CROP_GOAL_REWARD}닢.`,
  };
}
