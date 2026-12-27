// 회관 집무실의 비밀 벽과 던전 자리 (자료 dungeonPlan.ts, 규칙 village/hallDungeon.ts).
// 그림(render/mana.ts)과 시신(corpses.ts)도 읽으므로, 다른 규칙 모듈을 불러오지 않는 가벼운 조각으로 떼어 둔다.
import { HALL_SECRET, I, MANOR_DUNGEON, dynamicWarps, warpIn } from './map';

export const inDungeon = (x: number, y: number) => !!MANOR_DUNGEON && x >= MANOR_DUNGEON.x && x < MANOR_DUNGEON.x + MANOR_DUNGEON.w && y >= MANOR_DUNGEON.y && y < MANOR_DUNGEON.y + MANOR_DUNGEON.h;

let movedAt = -1e9;
/** 벽이 마지막으로 움직이기 시작한 때 (화면 시계). 그림만 쓴다 */
export const secretMovedAt = () => movedAt;
export const slideWall = () => { movedAt = performance.now(); };

/** 열린 벽 앞 두 칸에서 위로 걸으면 던전의 나가는 칸으로 간다. 닫히면 그냥 벽이다 */
export function joinWall(open: boolean) {
  if (!MANOR_DUNGEON) return;
  for (const [x, y] of HALL_SECRET) {
    if (open) { warpIn.set(I(x, y), MANOR_DUNGEON.exit); dynamicWarps.add(I(x, y)); }
    else { warpIn.delete(I(x, y)); dynamicWarps.delete(I(x, y)); }
  }
}
