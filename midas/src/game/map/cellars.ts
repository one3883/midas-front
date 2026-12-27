// 집집마다 딸린 지하실을 쓰는 도우미: 숨길 자리와, 숨긴 것이 눈에 보이는 때 (방 자료는 cellarRooms.ts).
import type { Building, Foe, Pos } from '../core/types';
import { P } from '../player/player';
import { B, I, bidA, firstOpenFloor, pass } from './map';
import { NEW_ROOMS } from './roomPlan';

const inCellar = (b: Building | undefined, p: { x: number; y: number }) => !!b?.cellar && p.x >= b.cellar.x && p.x < b.cellar.x + b.cellar.w && p.y >= b.cellar.y && p.y < b.cellar.y + b.cellar.h;
/** 이 칸이 어느 집 지하실 안이면 그 집 */
export function cellarHome(p: { x: number; y: number }): Building | undefined {
  const b = B[bidA[I(p.x, p.y)]];
  return inCellar(b, p) ? b : undefined;
}
/** 집 안에 무언가를 숨기는 칸: 지하실 구석방. 지하실이 없는 집은 1층 빈 바닥이다 */
export function hideSpot(b: Building): Pos {
  const hide = NEW_ROOMS[`${b.name} 지하`]?.hide;
  if (!b.cellar || !hide) return firstOpenFloor(b);
  const at: Pos = [b.cellar.x + hide[0], b.cellar.y + hide[1]];
  return pass(...at) ? at : firstOpenFloor(b);
}
/** 숨어 있어 주인공 눈에 보이지 않는 것인가. 같은 지하실에 내려가 있으면 보인다. 관전 모드는 주인공의 눈이 없으므로 다 보인다 (화면에만 쓴다) */
export const outOfSight = (f: Foe): boolean => !!f.hidden && !P.spectator && !(cellarHome(f) !== undefined && cellarHome(f) === cellarHome(P));
