// 화면 왼쪽 아래 가상 조이스틱. 손가락(또는 마우스)으로 끌면 그쪽으로 한 칸씩 걷는다.
//
// - 원 안을 누르면 조이스틱이 그 손가락을 붙잡는다 (다른 손가락으로는 버튼·지도를 그대로 누를 수 있다)
// - 가운데에서 6픽셀 넘게 끌면 8방향 중 가까운 쪽으로 걷는다
// - 누르고 있는 동안 계속 걷는다 (탐험 0.2초(STEP_MS), 전투 0.25초마다 한 칸)
// - 메뉴에서 끄고 켤 수 있다 (이 브라우저에 기억)

import { G } from '../core/state';
import { CB, isPlayerTurn } from '../combat/combat';
import { dialogOpen } from './choice';
import { panelOpen } from './panels';
import { endingOpen } from './endings';
import { move } from '../player/actions';
import { P } from '../player/player';
import { heldItemId } from '../player/inventory';
import { BASE_H, ctx } from '../render/screen';
import { cached } from './hudCache';

/** 조이스틱 가운데와 반지름 (320×180 기준) */
export const JOY = {
  cx: 28,
  r: 20,
  get cy() {
    return BASE_H - 48; // 화면 높이가 바뀌어도 아래에 붙는다
  },
};
/** 조이스틱 자리만큼 왼쪽 아래 글을 비켜 쓴다 */
export const JOY_W = JOY.cx + JOY.r + 6;

const KEY = 'midas-joystick';
let on = true;
try {
  if (typeof window !== 'undefined') on = window.localStorage.getItem(KEY) !== 'off';
} catch {
  /* 저장 공간을 못 쓰면 켠 채로 */
}

/** 지금 붙잡은 손가락, 끈 거리, 걷는 방향, 마지막으로 돌아선 때, 이번 터치에서 걸었는지 */
const st = { id: -1, ox: 0, oy: 0, dir: [0, 0] as [number, number], last: 0, turnAt: 0, moved: false };
/** 농사 도구를 들고 멈춘 상태에서 방향만 돌릴 때의 짧은 대기(밀리초) */
const TURN_MS = 110;
const FARM_TOOLS = ['hoe', 'wateringCan', 'seed', 'sickle'];
const holdingFarmTool = () => FARM_TOOLS.includes(heldItemId(P) ?? '');

export const joystickOn = () => on;
export function toggleJoystick() {
  on = !on;
  joyEnd();
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* 무시 */
  }
}

/** 지금 그릴(누를) 수 있는지: 이야기가 끝났거나 죽었으면 숨긴다 */
export const joystickVisible = () => on && !P.gone && !G.dead && !G.monthRun;

/** (x, y)가 조이스틱 위인지 (조금 넉넉하게) */
export const onJoystick = (x: number, y: number) => joystickVisible() && Math.hypot(x - JOY.cx, y - JOY.cy) <= JOY.r + 8;

export const joyActive = (id?: number) => (id === undefined ? st.id >= 0 : st.id === id);

/** 끈 거리 → 8방향. 가운데 근처(6픽셀)는 멈춤. 이미 방향이 잡혀 있으면 경계선 근처 떨림을 막는다 */
function dirOf(dx: number, dy: number): [number, number] {
  if (Math.hypot(dx, dy) < 6) return [0, 0];
  const raw = Math.atan2(dy, dx);
  const [cdx, cdy] = st.dir;
  if (cdx || cdy) {
    const cur = Math.atan2(cdy, cdx);
    let diff = Math.abs(raw - cur);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff < Math.PI / 8 + 0.14) return [cdx, cdy];
  }
  const a = Math.round(raw / (Math.PI / 4)) * (Math.PI / 4);
  return [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
}

/** 누르고 있는 동안 걷는다 (매 프레임 그리기 직전: main.ts 루프) */
export function joyWalk() {
  const [dx, dy] = st.dir;
  if (st.id < 0) return;
  if (dialogOpen() || panelOpen() || endingOpen()) return joyEnd();
  if (!dx && !dy) {
    st.moved = false;
    return;
  }
  const gap = CB ? 250 : 0; // 탐험 중 걸음 박자는 move가 정한다 (player/actions.ts stepMs: 대각선은 √2배)
  const now = performance.now();
  // 정지 상태에서 농사 도구를 들고 처음 방향을 밀면: 먼저 제자리에서 돌아선다. 계속 밀면(TURN_MS) 걷기 시작한다.
  // 이미 걷기 시작한 뒤에는 방향을 꺾어도 멈칫하지 않고 이어서 걷는다.
  if (!st.moved && !CB && !G.paused && holdingFarmTool() && (P.facing[0] !== dx || P.facing[1] !== dy)) {
    P.facing = [dx, dy];
    st.turnAt = now;
    return;
  }
  if (!st.moved && !CB && now - st.turnAt < TURN_MS) return;
  if ((CB ? isPlayerTurn() : !G.paused) && now - st.last >= gap) {
    st.last = now;
    st.moved = true;
    move(dx, dy);
  }
}

export function joyStart(id: number, x: number, y: number) {
  st.id = id;
  st.last = 0;
  st.moved = false;
  joyMove(x, y);
}

export function joyMove(x: number, y: number) {
  let dx = x - JOY.cx;
  let dy = y - JOY.cy;
  const d = Math.hypot(dx, dy);
  if (d > JOY.r) {
    dx = (dx / d) * JOY.r;
    dy = (dy / d) * JOY.r;
  }
  st.ox = dx;
  st.oy = dy;
  const nd = dirOf(dx, dy);
  // 방향이 바뀌면 바로 한 걸음 (기다리지 않게)
  if (nd[0] !== st.dir[0] || nd[1] !== st.dir[1]) st.last = 0;
  st.dir = nd;
}

export function joyEnd() {
  st.id = -1;
  st.ox = st.oy = 0;
  st.dir = [0, 0];
  st.moved = false;
}

/** 픽셀 원 (테두리 두께 ring, ring이 0이면 꽉 찬 원) */
function pixelCircle(cx: number, cy: number, r: number, color: string, ring = 0) {
  ctx.fillStyle = color;
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d <= r + 0.3 && (!ring || d > r - ring - 0.3)) ctx.fillRect(x0 + x, y0 + y, 1, 1);
    }
  }
}

export function drawJoystick() {
  if (!joystickVisible()) return;
  const { cx, cy, r } = JOY;
  const held = st.id >= 0;
  cached('joystick-base', String(held), cx - r - 1, cy - r - 1, r * 2 + 3, r * 2 + 3, () => {
    // 바탕과 테두리
    pixelCircle(cx, cy, r, held ? 'rgba(12,8,6,.55)' : 'rgba(12,8,6,.38)');
    pixelCircle(cx, cy, r, held ? 'rgba(232,206,150,.85)' : 'rgba(232,206,150,.45)', 1);
    // 8방향 눈금
    ctx.fillStyle = 'rgba(232,206,150,.55)';
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      ctx.fillRect(Math.round(cx + Math.cos(a) * (r - 4)), Math.round(cy + Math.sin(a) * (r - 4)), 1, 1);
    }
  });
  // 손잡이: 모양은 그대로이고 자리만 움직인다. 그래서 (0, 0)에 그린 그림 한 장을 옮겨 그린다
  ctx.save();
  ctx.translate(Math.round(cx + st.ox), Math.round(cy + st.oy));
  cached('joystick-knob', String(held), -9, -9, 19, 20, () => {
    pixelCircle(0, 1, 8, 'rgba(0,0,0,.45)');
    pixelCircle(0, 0, 8, held ? '#e8ce96' : 'rgba(232,206,150,.75)');
    pixelCircle(0, 0, 8, '#6b4a2a', 1);
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(-3, -4, 3, 1);
  });
  ctx.restore();
}
