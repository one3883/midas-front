import { B, I, bidA, indoor } from '../map/map';
import { P } from '../player/player';
import { seen } from '../render/screen';
import { observing } from '../ui/observe';

export const HEAR = 60;

function roomAt(x: number, y: number): number {
  if (!indoor(x, y)) return -1;
  const room = bidA[I(x, y)];
  const b = B[room];
  return b?.warp && b.door[0] === x && b.door[1] === y ? -1 : room;
}

export function samePlayerSpace(x: number, y: number): boolean {
  return roomAt(x, y) === roomAt(P.x, P.y);
}

/** 실내 워프 좌표는 소리나 창틈 빛이 바깥에 닿는 문 좌표로 바꾼다. */
export function awareOf(x: number, y: number, how: 'sight' | 'sound' | 'light'): 'seen' | 'heard' | null {
  if (observing()) return 'seen';
  if (P.gone) return null;
  const room = roomAt(x, y);
  const playerRoom = roomAt(P.x, P.y);
  if (seen(x, y) && (room < 0 || room === playerRoom)) return 'seen';
  if (how === 'sight') return null;

  const sameRoom = room === playerRoom;
  const [sx, sy] = (!sameRoom ? B[room]?.door : undefined) ?? [x, y];
  const [px, py] = (!sameRoom ? B[playerRoom]?.door : undefined) ?? [P.x, P.y];
  const inRange = Math.hypot(sx - px, sy - py) <= HEAR;
  if (how === 'sound') return inRange ? 'heard' : null;
  return playerRoom < 0 && (seen(sx, sy) || inRange) ? 'seen' : null;
}
