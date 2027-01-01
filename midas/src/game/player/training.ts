// 경비대장의 훈련 (2026-12-31 사용자 결정, docs/growth-plan.md 3장).
//   한 번에 여섯 시간. 끝나면 돈을 내고 기술 일곱 가지가 함께 한 등급 오른다. 값과 자격은 rules/experience.ts에 있다.
//   잠자기처럼 세계 턴을 실제로 돌린다 (sleepRun.ts). 싸움이 붙거나 가르치던 사람이 사라지면 끊기고, 돈은 나가지 않는다.
import { G } from '../core/state';
import { hourOf } from '../core/time';
import type { Npc } from '../core/types';
import { render } from '../render/render';
import { TRAIN_FEES, finishTraining, jobName, skillRank, trainBlock } from '../rules/experience';
import { jobNow } from '../rules/relicArms';
import { log } from '../ui/log';
import { attitudeOf } from '../units/awareness';
import { armFullLoss } from './hunger';
import { P, pMonster } from './player';
import { sleepRunning, startSleepRun } from './sleepRun';

export const TRAIN_MINS = 6 * 60;
/** 경비대장은 7~19시에 마을을 돈다 (units/schedule.ts). 그 안에 끝날 때만 시작한다 */
const START_FROM = 7, START_TO = 13;

const teaches = (n: Npc) => n.job === '경비대장' && G.npcs.includes(n) && attitudeOf(n) !== '적대' && !pMonster() && (P.wantedLevel ?? 0) < 2;

/** 지금 훈련을 시작할 수 없는 까닭. 시작할 수 있으면 null */
export function trainingBlock(): string | null {
  const why = trainBlock(P);
  if (why) return why;
  const h = hourOf();
  if (h < START_FROM || h >= START_TO) return `아침 ${START_FROM}시부터 낮 ${START_TO - 12}시 사이에 시작한다`;
  return P.arm && P.full <= armFullLoss(TRAIN_MINS) ? '먼저 먹어야 한다' : null;
}

export function startTraining(teacher: Npc): boolean {
  if (sleepRunning() || G.paused || G.dead || !teaches(teacher) || trainingBlock()) return false;
  const until = G.mins + TRAIN_MINS;
  startSleepRun(() => G.mins >= until || !teaches(teacher), (ok) => {
    const done = ok && G.mins >= until && teaches(teacher) ? finishTraining(P, teacher) : null;
    if (!G.dead) log(done ?? '훈련이 끊겼다. 돈은 내지 않았다.');
    render();
  }, '훈련한다');
  return true;
}

/** 경비대장 대화의 선택지. 못 받으면 까닭을 적는다. 다 배웠으면 없다 */
export function trainingOptions(n: Npc) {
  const fee = TRAIN_FEES[skillRank(P)];
  if (fee === undefined || !teaches(n)) return [];
  const why = trainingBlock();
  return [{ label: why ? `훈련을 받는다 (${fee}닢): ${why}` : `훈련을 받는다 (${fee}닢 · 6시간 · ${jobName(jobNow(P))} 기술 ${skillRank(P) + 2}등급)`, disabled: !!why, fn: () => { startTraining(n); } }];
}
