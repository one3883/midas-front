// 폭발(메이브)을 따라다니는 검은 고양이 (화면 전용, docs/quest-board-party.md).
//
// - G.npcs나 G.foes에 넣지 않으므로 길을 막지 않고, 싸움·사냥·시뮬·저장에 일절 영향을 주지 않는다.
// - NPC Pack #2의 npc cat을 검게 물들인 시트(128×256, 32×32 칸)를 쓴다:
//   줄 0..3 = 아래·오른쪽·위·왼쪽 걷기 4장, 줄 5 = 오른쪽 앉기 2장, 줄 6 = 왼쪽 앉기 2장, 줄 7 = 자기 3장.

import type { Npc } from '../core/types';
import { G } from '../core/state';
import { isDowned } from '../units/body';
import { I, pass, roomSight } from '../map/map';
import { manaBlackCat } from './manaPeople';
import type { stage as StageObj } from './stage';

interface CatState {
  ownerId: number;
  x: number;
  y: number;
  fx: number;
  fy: number;
  at: number;
  dir: number; // 0 아래, 1 오른쪽, 2 위, 3 왼쪽
  lastOwnerX: number;
  lastOwnerY: number;
}

let cat: CatState | null = null;
const STEP_MS = 240;

/** 폭발이 서 있는 칸 옆의 빈 칸 하나 (방이 같고 걸을 수 있는 칸 우선) */
function beside(owner: Npc): [number, number] {
  const room = roomSight(owner.x, owner.y).bid;
  const dirs: readonly [number, number][] = [[-1, 0], [1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of dirs) {
    const nx = owner.x + dx, ny = owner.y + dy;
    if (roomSight(nx, ny).bid === room && pass(nx, ny)) return [nx, ny];
  }
  return [owner.x, owner.y];
}

/** 이번 프레임의 고양이 자리·방향·동작을 셈한다 (세계 상태는 읽지만 바꾸지 않는다) */
export function syncBlackCat(now: number): { x: number; y: number; dx: number; dy: number; dir: number; moving: boolean; sleeping: boolean; cell: number } | null {
  const owner = G.npcs.find((n) => n.partyRole === 'blast');
  if (!owner || (owner.carriedBy !== undefined && isDowned(owner.body))) return null;

  if (!cat || cat.ownerId !== owner.id || roomSight(cat.x, cat.y).bid !== roomSight(owner.x, owner.y).bid || Math.hypot(cat.x - owner.x, cat.y - owner.y) > 4) {
    const [bx, by] = beside(owner);
    cat = { ownerId: owner.id, x: bx, y: by, fx: bx, fy: by, at: now - STEP_MS, dir: 0, lastOwnerX: owner.x, lastOwnerY: owner.y };
  } else if (owner.x !== cat.lastOwnerX || owner.y !== cat.lastOwnerY) {
    // 주인이 움직이면 직전 칸(또는 옆칸)으로 한 걸음 따라온다
    const tx = cat.lastOwnerX, ty = cat.lastOwnerY;
    const dx = tx - cat.x, dy = ty - cat.y;
    if (dx !== 0 || dy !== 0) {
      cat.fx = cat.x;
      cat.fy = cat.y;
      cat.x = tx;
      cat.y = ty;
      cat.at = now;
      cat.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 0 : 2;
    }
    cat.lastOwnerX = owner.x;
    cat.lastOwnerY = owner.y;
  }

  const t = Math.min(1, (now - cat.at) / STEP_MS);
  const dx = cat.fx + (cat.x - cat.fx) * t;
  const dy = cat.fy + (cat.y - cat.fy) * t;
  const moving = t < 1;
  const sleeping = !moving && owner.key === 'sleep';
  return { x: cat.x, y: cat.y, dx, dy, dir: cat.dir, moving, sleeping, cell: I(cat.x, cat.y) };
}

/** 검은 고양이를 지도 위에 그린다 */
export function drawBlackCat(
  stage: NonNullable<typeof StageObj>,
  state: NonNullable<ReturnType<typeof syncBlackCat>>,
  now: number,
  camX: number,
  camY: number,
  S: number,
  tint: number,
) {
  const sheet = manaBlackCat();
  if (!sheet) return;
  let row: number, col: number;
  if (state.moving) {
    row = state.dir;
    col = Math.floor(now / 130) % 4;
  } else if (state.sleeping) {
    row = 7;
    col = Math.floor(now / 520) % 3;
  } else {
    row = state.dir === 3 ? 6 : 5;
    col = Math.floor(now / 420) % 2;
  }
  const size = S * 2;
  const X = Math.round((state.dx + 0.5 - camX) * S - size / 2);
  const Y = Math.round((state.dy + 1 - camY) * S - size + S * 0.22);
  stage.setDepth(0.1 + (state.dy + 0.5) * 0.001);
  stage.image(sheet, X, Y, size, size, col * 32, row * 32, 32, 32).setTint(tint);
}
