// 잠자는 동안 흐르는 밤을 여러 프레임에 나눠 돌린다.
//
// 왜 나누나?
//   저녁 6시에 자면 아침 6시까지 세계 턴(stepWorld, 한 번 = 2분)이 360번 돈다. 한 번에 수 ms라
//   한 프레임 안에서 다 돌리면 몇 초 동안 화면이 얼어붙는다(이전 방식).
//   그래서 매 프레임 FRAME_BUDGET_MS만큼만 턴을 돌리고 화면을 그린다. 결과(턴 순서·난수)는 한꺼번에 돌릴 때와 같다.
//
// 흐름: player/stamina.ts sleep() → startSleepRun(언제 깰지, 끝나면 할 일)
//       → main.ts update()가 매 프레임 sleepRunTick() → 다 돌면 finish(무사히 깼는지)

import { G } from '../core/state';
import { stepWorld } from '../world';

/** 한 프레임에 턴을 돌리는 데 쓸 시간. 60fps 한 프레임(16.7ms) 안에 그리기까지 들어가게 */
const FRAME_BUDGET_MS = 10;
/** 혹시 깰 시각에 닿지 못해도 멈추는 턴 수 (이전 방식과 같은 안전장치) */
const MAX_STEPS = 1000;

interface SleepRun {
  wake: () => boolean;
  finish: (ok: boolean) => void;
  steps: number;
  label: string;
}
let run: SleepRun | null = null;

/** 지금 자면서 밤을 흘리는 중인지 (입력을 막고 화면을 어둡게 덮는다) */
export const sleepRunning = () => run !== null;

/** 어두운 화면 가운데에 적을 말 (경비대장의 훈련도 이 길로 시간을 흘린다: training.ts) */
export const sleepRunLabel = () => run?.label ?? '';

/** 밤 흘리기를 시작한다. wake()가 참이 되면 finish(true), 중간에 죽거나 싸움·대화로 멈추면 finish(false) */
export function startSleepRun(wake: () => boolean, finish: (ok: boolean) => void, label = '잠든다') {
  run = { wake, finish, steps: 0, label };
}

/** 매 프레임 부른다. 자는 중이었으면 true (그 프레임에는 걷기·시계를 돌리지 않는다) */
export function sleepRunTick(): boolean {
  if (!run) return false;
  const t0 = performance.now();
  for (;;) {
    if (G.dead || G.paused) return end(false);
    if (run.wake() || run.steps >= MAX_STEPS) return end(true);
    stepWorld();
    run.steps++;
    if (performance.now() - t0 >= FRAME_BUDGET_MS) return true;
  }
}

function end(ok: boolean): true {
  const r = run!;
  run = null;
  r.finish(ok);
  return true;
}
