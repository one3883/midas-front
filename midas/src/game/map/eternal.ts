// 이터널 던전 세 층이 지도의 어디에 놓이는지. 자료는 map/eternalPlan.ts, 규칙은 village/eternal.ts.
// 굴 방(map/caves.ts)처럼 지도 파일에는 없고, 굴 방 줄 아래에 줄을 더 붙여 놓는다.
import type { Pos } from '../core/types';
import { CAVE_LINES, CAVE_Y } from './caves';
import { ETERNAL_FLOORS, type EternalFloor, type EternalWay } from './eternalPlan';

export const ETERNAL_Y = CAVE_Y + CAVE_LINES;
export const ETERNAL_LINES = Math.max(...ETERNAL_FLOORS.map((f) => f.h)) + 2;
/** 바깥 문 앞에 서는 두 칸의 왼쪽: 석탑 터 바위의 문, 하얀 신전의 문 */
export const TOWER_FRONT: Pos = [26, 119];
export const SHRINE_FRONT: Pos = [163, 201];

/** 층 자리 (지도 전체 기준). door = 지도에 표시할 바깥 문 앞 */
export const ETERNAL_RECTS: readonly (EternalFloor & { y: number; door: Pos })[] = ETERNAL_FLOORS.map((f) => ({ ...f, y: ETERNAL_Y, door: TOWER_FRONT }));
export const eternalAt = (x: number, y: number) => (y < ETERNAL_Y ? undefined : ETERNAL_RECTS.find((r) => x >= r.x && x < r.x + r.w && y < r.y + r.h));

/** 문 이름마다 양쪽 문 앞의 왼쪽 칸. 가운데층 쪽(tower만 위층 쪽)이 뒤에 온다 */
export const ETERNAL_ENDS: ReadonlyMap<EternalWay, readonly [Pos, Pos]> = new Map((['tower', 'shrine', 'one', 'two', 'three', 'four'] as const).map((way) => {
  const inner = ETERNAL_RECTS.flatMap((r) => r.doors.filter((d) => d.way === way).map((d) => ({ mid: r.key === 'middle', at: [r.x + d.at[0], r.y + d.at[1]] as Pos })))
    .sort((a, b) => Number(a.mid) - Number(b.mid)).map((d) => d.at);
  if (inner.length === 1) inner.unshift(way === 'tower' ? TOWER_FRONT : SHRINE_FRONT);
  return [way, [inner[0], inner[1]]];
}));
