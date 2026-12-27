// 남서 산의 동굴 방 여섯이 지도의 어디에 놓이는지와, 방 안에서 특별한 칸(구덩이·드나드는 칸·광맥). 자료는 map/cavePlan.ts.
// 방은 지도 파일(tmx)에 없다. 지도 파일 아래에 줄을 더 붙여(map.ts H) 그 자리에 놓는다. 그래서 지도 파일을 다시 만들어도 방은 그대로다.
import type { Pos } from '../core/types';
import { CAVE_ROOMS, type CaveRoom } from './cavePlan';
import { CAVES } from './southwestPlan';
import { H as FILE_H } from './town';

/** 동굴 방의 첫 줄과, 지도 파일 아래에 더 붙이는 줄 수 */
export const CAVE_Y = FILE_H + 1;
export const CAVE_LINES = Math.max(...CAVE_ROOMS.map((r) => r.h)) + 2;

/** 방 자리 (지도 전체 기준). door = 지도에 표시할 바깥 동굴 앞 */
export const CAVE_RECTS: readonly (CaveRoom & { y: number; door: Pos })[] = CAVE_ROOMS.map((r) => ({ ...r, y: CAVE_Y, door: caveFront(r.doors[0].cave) }));
export const caveRoomAt = (x: number, y: number) => (y < CAVE_Y ? undefined : CAVE_RECTS.find((r) => x >= r.x && x < r.x + r.w && y < r.y + r.h));
/** 바깥 동굴 입구 앞의 왼쪽 칸 (두 칸 너비) */
export function caveFront(n: number): Pos { return [CAVES[n - 1][0], CAVES[n - 1][1] + 2]; }

/** (x, y)가 구덩이면 그 구덩이의 이름과, 빠지면 닿는 칸 */
export function pitAt(x: number, y: number): { id: string; land: Pos } | undefined {
  const r = caveRoomAt(x, y), k = r ? '0123456789'.indexOf(r.cells[y - r.y][x - r.x]) : -1;
  return r && k >= 0 ? { id: `${r.name} ${k}`, land: [r.x + r.land[k][0], r.y + r.land[k][1]] } : undefined;
}
/** 구리 광맥이 박힌 바위 (2×2칸)의 왼쪽 위 칸 */
export const CAVE_ORES: readonly Pos[] = CAVE_RECTS.flatMap((r) => r.ores.map(([x, y]): Pos => [r.x + x, r.y + y]));
