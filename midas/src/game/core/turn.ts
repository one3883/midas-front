// 세계의 한 턴을 여러 장면(프레임)에 나눠 도는 자리.
//
// 한 턴에는 주민 수십 명의 할 일 정하기와 길찾기가 들어 있어, 한 장면에 몰아 하면 휴대폰에서 1초마다 멈칫한다.
// 그래서 실시간 시계(clock.ts)만 턴을 조금씩 이어 돈다. 도는 순서는 그대로다: world.ts worldTurn이 한 사람마다 쉴 자리를 준다.
// 주인공의 행동·잠·시뮬레이션(stepWorld)은 예전처럼 한 번에 끝까지 돈다.
//
// 남은 턴이 있는 채로 다른 일이 끼어들면 순서가 꼬이므로, 그 일보다 먼저 finishTurn()으로 끝낸다:
// 새 턴(stepWorld), 누르기·키(ui/input.ts), 대화창(ui/choice.ts), 싸움(combat/), 저장·불러오기(save.ts).
// 다른 모듈을 불러오지 않는다. 어디서든 부를 수 있게 하기 위해서다.

let rest: Iterator<unknown> | null = null;
let running = false;

/** 나눠 돌 턴을 맡긴다 */
export function beginTurn(turn: Iterator<unknown>) {
  finishTurn();
  rest = turn;
}

export const turnPending = () => rest !== null;

/** 남은 턴을 more()가 참인 동안 이어 돈다. 적어도 한 걸음은 나아간다. 턴이 끝났으면 true */
export function continueTurn(more: () => boolean): boolean {
  if (!rest || running) return rest === null;
  running = true;
  let done = true; // 도중에 오류가 나면 그 턴은 버린다
  try {
    do done = !!rest.next().done; while (!done && more());
  } catch (err) {
    done = true;
    throw err;
  } finally {
    running = false;
    if (done) rest = null;
  }
  return done;
}

/** 남은 턴을 지금 끝까지 돈다. 턴이 도는 도중에 불렸으면(주민이 말을 걸어 대화창이 열림 등) 아무것도 하지 않는다 */
export function finishTurn() {
  if (rest && !running) continueTurn(() => true);
}
