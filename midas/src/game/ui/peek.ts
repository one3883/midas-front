// 마우스를 올린 사람: 누르지 않아도 고른 주민 카드(ui/hud.ts drawSelection)를 미리 보여 준다.
// 마우스에서만 쓴다. 손가락은 한 번 누르면 바로 고르므로(ui/input.ts tapMap) 따로 두지 않는다.
//
// 사람이 아니라 마우스의 화면 좌표를 기억한다. 마우스는 가만있어도 사람은 걸어가고 카메라는 움직이므로,
// 그릴 때마다 그 자리에 지금 누가 서 있는지 다시 찾는다.

import { G } from '../core/state';
import { cam } from '../render/screen';
import type { Unit } from '../units/awareness';

/** 마우스 화면 좌표. 버튼 위·창이 떠 있을 때·화면 밖이면 null */
export const peek: { at: { bx: number; by: number } | null } = { at: null };

/** 마우스 아래 칸에 지금 서 있는 사람 (숨은 적은 빼고) */
export function peekUnit(): Unit | null {
  if (!peek.at) return null;
  const x = cam.camX + Math.floor((peek.at.bx + cam.ox) / cam.cell);
  const y = cam.camY + Math.floor((peek.at.by + cam.oy) / cam.cell);
  return G.foes.find((f) => f.x === x && f.y === y && !f.hidden) ?? G.npcs.find((n) => n.x === x && n.y === y) ?? null;
}
