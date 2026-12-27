// 화면 왼쪽 아래 십자 버튼. 손가락(또는 마우스)으로 누르면 그쪽으로 한 칸씩 걷는다 (2026-12-27 둥근 조이스틱에서 바꿈. 코드 이름은 joystick 그대로).
//
// - 십자를 누르면 그 손가락을 붙잡는다 (다른 손가락으로는 버튼·지도를 그대로 누를 수 있다)
// - 네 팔은 상하좌우, 두 팔 사이 모서리는 비스듬한 방향이다. 누른 채 다른 팔로 미끄러지면 방향이 바뀐다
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

/** 십자 버튼 가운데와 팔 길이 (320×180 기준) */
export const JOY = {
  cx: 32,
  r: 26,
  get cy() {
    return BASE_H - 48; // 화면 높이가 바뀌어도 아래에 붙는다
  },
};
/** 십자 버튼 자리만큼 왼쪽 아래 글을 비켜 쓴다 */
export const JOY_W = JOY.cx + JOY.r + 6;

const KEY = 'midas-joystick';
let on = true;
try {
  if (typeof window !== 'undefined') on = window.localStorage.getItem(KEY) !== 'off';
} catch {
  /* 저장 공간을 못 쓰면 켠 채로 */
}

/** 지금 붙잡은 손가락, 걷는 방향, 마지막으로 돌아선 때, 이번 터치에서 걸었는지 */
const st = { id: -1, dir: [0, 0] as [number, number], last: 0, turnAt: 0, moved: false };
/** 농사 도구(밭 잔해를 치우는 도끼·곡괭이 포함)를 들고 멈춘 상태에서 방향만 돌릴 때의 짧은 대기(밀리초) */
const TURN_MS = 110;
const FARM_TOOLS = ['hoe', 'wateringCan', 'seed', 'sickle', 'axe', 'pickaxe'];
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

/** (x, y)가 십자 버튼 위인지 (조금 넉넉하게) */
export const onJoystick = (x: number, y: number) => joystickVisible() && Math.hypot(x - JOY.cx, y - JOY.cy) <= JOY.r + 8;

export const joyActive = (id?: number) => (id === undefined ? st.id >= 0 : st.id === id);

const EDGE = Math.PI / 6, SLACK = 0.09;
/**
 * 누른 자리 → 방향. 가운데 근처(5픽셀)는 멈춤. 십자라 네 방향이 넓고(저마다 60도), 두 팔 사이 모서리(30도)를 누르면 비스듬히 걷는다.
 * 이미 방향이 잡혀 있으면 경계선 근처 떨림을 막는다
 */
function dirOf(dx: number, dy: number): [number, number] {
  if (Math.hypot(dx, dy) < 5) return [0, 0];
  const raw = Math.atan2(dy, dx), near = Math.round(raw / (Math.PI / 2)) * (Math.PI / 2);
  const [cdx, cdy] = st.dir;
  if (cdx || cdy) {
    let diff = Math.abs(raw - Math.atan2(cdy, cdx));
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff < (cdx && cdy ? Math.PI / 4 - EDGE : EDGE) + SLACK) return [cdx, cdy];
  }
  if (Math.abs(raw - near) <= EDGE) return [Math.round(Math.cos(near)), Math.round(Math.sin(near))];
  return [Math.sign(dx), Math.sign(dy)];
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

/** 지금 누른 방향 */
export const joyDir = (): readonly [number, number] => st.dir;

export function joyStart(id: number, x: number, y: number) {
  st.id = id;
  st.last = 0;
  st.moved = false;
  joyMove(x, y);
}

export function joyMove(x: number, y: number) {
  const nd = dirOf(x - JOY.cx, y - JOY.cy);
  // 방향이 바뀌면 바로 한 걸음 (기다리지 않게)
  if (nd[0] !== st.dir[0] || nd[1] !== st.dir[1]) st.last = 0;
  st.dir = nd;
}

export function joyEnd() {
  st.id = -1;
  st.dir = [0, 0];
  st.moved = false;
}

/** 십자의 팔 너비 */
const ARM = 18;
/** 십자의 네 팔 [가로, 세로] */
const ARMS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

export function drawJoystick() {
  if (!joystickVisible()) return;
  const { cx, cy, r } = JOY, [px, py] = st.dir, h = ARM / 2;
  cached('joystick-pad', `${px},${py}`, cx - r - 1, cy - r - 1, r * 2 + 2, r * 2 + 3, () => {
    const cross = (color: string, inset: number, down = 0) => {
      ctx.fillStyle = color;
      ctx.fillRect(cx - h + inset, cy - r + inset + down, ARM - inset * 2, (r - inset) * 2);
      ctx.fillRect(cx - r + inset, cy - h + inset + down, (r - inset) * 2, ARM - inset * 2);
    };
    // 단추(ui/manaUi.ts)와 같은 빛깔의 십자: 그림자, 짙은 테두리, 밝은 줄, 바탕
    cross('rgba(0,0,0,.4)', 0, 1);
    cross('#281808', 0);
    cross('#e8d0b0', 1);
    cross('#a08868', 2);
    for (const [ax, ay] of ARMS) {
      const on = (ax !== 0 && ax === px) || (ay !== 0 && ay === py);
      const len = r - h - 2; // 가운데 네모를 뺀 팔 길이
      const x = ax > 0 ? cx + h : ax < 0 ? cx - r + 2 : cx - h + 2, y = ay > 0 ? cy + h : ay < 0 ? cy - r + 2 : cy - h + 2;
      const w = ax ? len : ARM - 4, t = ay ? len : ARM - 4;
      ctx.fillStyle = on ? '#cd9217' : '#b8a080';
      ctx.fillRect(x, y, w, t);
      // 화살표: 바깥쪽으로 갈수록 좁아지는 세모
      ctx.fillStyle = '#403020';
      const mx = cx + ax * (r - 11), my = cy + ay * (r - 11);
      for (let k = 0; k < 6; k++) {
        const wide = 12 - k * 2;
        if (ax) ctx.fillRect(ax > 0 ? mx + k : mx - k - 1, cy - wide / 2, 1, wide);
        else ctx.fillRect(cx - wide / 2, ay > 0 ? my + k : my - k - 1, wide, 1);
      }
    }
    ctx.fillStyle = '#786850'; // 가운데 오목한 곳
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  });
}
