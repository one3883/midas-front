// 건물 문 상태와 적의 실내 침입 판정.
// 평소 닫힌 문(DOOR)은 시야와 적의 걸음을 막지만,
// 적은 시야 안에서 사람이 들어간 문을 두드려 부수고 안으로 들어올 수 있다.

import { cheb } from './path';
import { G } from '../core/state';
import { B, I, bidA, indoor, pass, tile } from './map';
import { DOOR } from './tiles';

export const DOOR_MAX_HP = 12;

/** 문 칸 (x, y)의 남은 내구도 */
export function doorHpAt(x: number, y: number): number {
  const i = I(x, y);
  return tile[i] === DOOR ? (G.doorHp[i] ?? DOOR_MAX_HP) : 0;
}

/** (x, y)의 문이 부서졌는지 */
export function isDoorBroken(x: number, y: number): boolean {
  const i = I(x, y);
  return tile[i] === DOOR && (G.doorHp[i] ?? DOOR_MAX_HP) <= 0;
}

/** 문이 온전한 상태로 닫혀 시야·침입을 막는지 */
export function isClosedDoorTile(x: number, y: number): boolean {
  const i = I(x, y);
  return tile[i] === DOOR && (G.doorHp[i] ?? DOOR_MAX_HP) > 0;
}

/** (x, y)가 속한 건물의 문이 부서졌는지 */
export function isBuildingBreached(x: number, y: number): boolean {
  const bid = bidA[I(x, y)];
  if (bid < 0 || !B[bid]) return false;
  return isDoorBroken(B[bid].door[0], B[bid].door[1]);
}

/** 두 사람 사이의 거리. 집 안의 방은 지도 아래쪽에 따로 있으므로, 서로 다른 곳에 있으면 바깥 문에서 재고 문을 넘는 두 걸음을 더한다 */
export function apart(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const room = (t: { x: number; y: number }) => (indoor(t.x, t.y) ? bidA[I(t.x, t.y)] : -1);
  const ra = room(a), rb = room(b);
  if (ra === rb) return cheb(a, b);
  const out = (t: { x: number; y: number }, r: number) => { const d = B[r]?.door; return d ? { x: d[0], y: d[1] } : t; };
  return cheb(out(a, ra), out(b, rb)) + 2;
}

/** 적의 길찾기·이동 가능 여부: 실외이거나 문이 부서진 건물 안 */
export function foePass(x: number, y: number): boolean {
  return pass(x, y) && (!indoor(x, y) || isBuildingBreached(x, y));
}

/** 문에 피해를 입힌다. 처음 금이 갔는지(firstHit)와 이번에 부서졌는지(brokenNow)를 돌려준다 */
export function damageDoor(x: number, y: number, dmg: number): { hp: number; firstHit: boolean; brokenNow: boolean } {
  const i = I(x, y);
  if (tile[i] !== DOOR) return { hp: 0, firstHit: false, brokenNow: false };
  const prev = G.doorHp[i] ?? DOOR_MAX_HP;
  const hp = Math.max(0, prev - Math.max(1, dmg));
  G.doorHp[i] = hp;
  return { hp, firstHit: prev === DOOR_MAX_HP && hp > 0, brokenNow: prev > 0 && hp === 0 };
}
