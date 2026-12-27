// 실시간 시계: 플레이어가 가만히 있어도 세계가 흐른다 (스타듀밸리처럼).
//
//   매 프레임(그리기 직전) NPC 걸음 박자를 확인한다 (clockFrame)
//   흐른 시간이 1초 모일 때마다 세계를 한 턴 돌린다 → 게임 시간 2분. 아침 6시~자정이 약 9분
//   그 사이 NPC는 이미 정해 둔 길을 제 박자(곧은 칸 0.25초, 대각선 √2배)로 더 걷는다 (생각은 하지 않고 걷기만)
//
// 왜 세계 턴을 더 자주 돌리지 않나?
//   stepWorld 한 번 = 2분이라는 약속에 사건(8시 등교, 심판 시각 등)과 확률(우연한 만남)이 걸려 있다.
//   턴을 자주 돌리면 하루가 너무 빨리 끝나고, 턴을 늦추면 NPC가 굼뜨다. 그래서 "걷기"만 따로 떼어냈다.
//
// 멈추는 때: 대화·선택창(G.paused), 목표 장부, 전투, 죽음, 월 단위 요약, 관찰 모드(자기 속도로 따로 돈다), 관전 모드의 [멈춤], 브라우저 탭을 내렸을 때

import { CB } from './combat/combat';
import { maybeEncounter } from './combat/encounters';
import { G } from './core/state';
import { continueTurn, finishTurn, turnPending } from './core/turn';
import { flashback } from './prologue/ch1';
import { observing } from './ui/observe';
import { panel } from './ui/panels';
import { watchSpeed } from './ui/watchMode';
import { TURN_MS } from './rules/movement';
import { walkUntil } from './units/npcAI';
import { startSlicedTurn, stepWorld } from './world';

let lastWorldTick = -1;
let started = false;
let last = 0;
let acc = 0; // 멈추지 않고 흐른 시간을 모은다. TURN_MS가 차면 한 턴

/**
 * 매 프레임 그리기 바로 앞에서 부른다 (main.ts 루프).
 * 따로 타이머를 돌리지 않는 이유: 타이머가 깨는 때와 화면을 그리는 때가 어긋나면,
 * 걸음이 이미 끝났는데 다음 걸음이 아직 시작되지 않은 프레임이 끼어 칸마다 멈칫한다.
 * 그리기 직전에 걸음을 정하면 그 프레임에 그려지는 자리가 늘 맞다.
 */
export function clockFrame() {
  const now = performance.now();
  const dt = Math.min(100, now - last); // 탭이 잠깐 멈췄다 깨어나도 턴이 몰려 돌지 않게
  last = now;
  if (!started || G.dead || G.paused || G.monthRun || CB || observing() || panel.kind === 'objectives' || document.hidden) return finishTurn(); // 멈추기 전에 나눠 돌던 턴을 끝낸다
  if (flashback()) return finishTurn(); // 1~3장 회상: 시간이 멈춘 장면 (prologue/ch1.ts)
  const speed = watchSpeed(); // 관전 모드의 시간 조절. 10배여도 한 장면에 많아야 한 턴이다 (dt는 100까지)
  if (!speed) return finishTurn();
  advanceClock(dt * speed, true);
}

/** 한 장면에서 턴에 쓰는 시간(밀리초). 턴이 반 초를 넘겨 남아 있으면 조금씩 더 쓴다 */
const SLICE_MS = 4;
const sliceBudget = () => SLICE_MS * (1 + Math.max(0, acc - TURN_MS / 2) / 100);

/** 나눠 돌던 턴을 이어 돈다. 턴 안에서 대화·싸움이 열리면 나머지를 바로 끝낸다 (예전처럼 한 번에 돈 것과 같게) */
function runSlice() {
  const until = performance.now() + sliceBudget();
  continueTurn(() => G.paused || G.dead || !!CB || performance.now() < until);
}

/**
 * 진행 가능한 시간만 받는다. 프레임 속도와 관계없이 같은 순서로 걸음과 턴을 처리한다.
 * sliced: 턴을 여러 장면에 나눠 돈다 (실제 화면만. 시험과 시뮬레이션은 한 번에 돈다)
 */
export function advanceClock(dt: number, sliced = false) {
  if (lastWorldTick !== G.tick) acc = 0;
  acc += dt;
  walkUntil(Math.min(acc, TURN_MS));
  if (acc >= TURN_MS) {
    acc -= TURN_MS;
    const after = () => maybeEncounter(false); // 황무지에 있으면 가끔 무언가 튀어나온다 (밤에 더 잦다)
    if (sliced && startSlicedTurn(after)) runSlice();
    else {
      stepWorld();
      after();
    }
  } else if (turnPending()) runSlice();
  lastWorldTick = G.tick;
}

/** 시계를 켠다 (게임 시작 때 한 번). 이때부터 가만히 있어도 시간이 흐른다 */
export function startClock() {
  last = performance.now();
  started = true;
}
