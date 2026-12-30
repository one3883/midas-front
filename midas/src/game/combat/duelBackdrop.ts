// 대열 전투 배경 고르기: 싸움이 난 칸(주인공 자리)으로 어느 장소 그림을 깔지 정한다.
// 그림 이름은 battle/backdrops.ts가 art/combat/bg/bg-<이름>에서 찾는다. 표는 art/combat/prompts-backgrounds.md.
// 화면 전용이다. 난수·저장·세계 상태를 건드리지 않는다.

import { skylight } from '../core/time';
import type { Pos } from '../core/types';
import { caveRoomAt } from '../map/caves';
import { eternalAt } from '../map/eternal';
import { places, place, tileSize } from '../map/town';
import {
  I, MANOR_DUNGEON, OUTDOOR_H, homePlot, houses, inMine, insideTownWalls, moatCells, onSky, tile,
} from '../map/map';
import { FIELD, HOME_FIELD } from '../map/tiles';
import { FOREST_KING_ANCHOR } from '../units/forestKing';

export type BackdropName =
  | 'plaza' | 'alley' | 'farm' | 'moat'
  | 'southgate' | 'hills' | 'forest' | 'river' | 'lake' | 'plateau' | 'mine' | 'quarry'
  | 'manor' | 'sewer' | 'prison' | 'tavern';

const rect = (name: string) => {
  const p = places.find((o) => o.type === 'district' && o.name === name);
  return p ? {
    x: Math.floor(Number(p.x) / tileSize), y: Math.floor(Number(p.y) / tileSize),
    w: Math.round(Number(p.width ?? 0) / tileSize), h: Math.round(Number(p.height ?? 0) / tileSize),
  } : null;
};
const inRect = (r: { x: number; y: number; w: number; h: number } | null, x: number, y: number) =>
  !!r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

const TOWN = rect('성벽 마을');
/** 바깥 지대 (지도 district). 성벽 마을과 겹치므로 성 안·성벽 가를 먼저 본다 */
const ZONES: [ReturnType<typeof rect>, BackdropName][] = [
  [rect('바이킹 영지'), 'river'],
  [rect('요정의 심연'), 'lake'],
  [rect('가을빛 구릉'), 'hills'],
  [rect('고대 단풍 숲'), 'forest'],
];
const PLAZA: Pos[] = ['심판과 축제 광장', '장터'].flatMap((n) => {
  try { return [place(n)]; } catch { return []; }
});
const cheb = (a: Pos, x: number, y: number) => Math.max(Math.abs(a[0] - x), Math.abs(a[1] - y));

/** (x, y) 둘레 r칸 안에 조건에 맞는 칸이 있나 */
function near(x: number, y: number, r: number, hit: (i: number) => boolean): boolean {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const nx = x + dx, ny = y + dy;
    if (ny >= 0 && ny < OUTDOOR_H && nx >= 0 && hit(I(nx, ny))) return true;
  }
  return false;
}

/** 회관 던전 (map/dungeonPlan.ts): 아래에서 위로 계단참 / 감방·창고·사육장·실험실 / 큰 방 */
function dungeonBackdrop(y: number): BackdropName {
  const ly = y - MANOR_DUNGEON!.y;
  return ly >= 46 ? 'sewer' : ly >= 20 ? 'prison' : 'manor';
}

/** 그 자리 전투 화면의 어둠 0(낮) ~ 1(밤). 집·굴·던전 안은 하늘과 상관없어 늘 0이다 */
export const duelNight = (y: number) => (y >= OUTDOOR_H ? 0 : 1 - skylight());

/**
 * 싸움이 난 자리의 배경 이름. 그림이 없는 곳(하늘섬 등)은 undefined → CSS 하늘·바위.
 * forestKing이면 자리와 상관없이 바위 언덕 그림(plateau)이다.
 */
export function duelBackdrop(x: number, y: number, forestKing = false): BackdropName | undefined {
  if (forestKing) return 'plateau';
  if (onSky(x, y)) return undefined;
  if (y >= OUTDOOR_H) {
    const d = MANOR_DUNGEON;
    if (d && x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) return dungeonBackdrop(y);
    if (caveRoomAt(x, y)) return 'mine'; // 남서 산의 굴
    if (eternalAt(x, y)) return 'prison';
    return 'tavern'; // 그 밖의 실내(집·가게·여관)
  }
  if (inMine(x, y)) return 'mine';
  if (inMine(x, y, 6)) return 'quarry';
  if (insideTownWalls(x, y)) {
    if (near(x, y, 4, (i) => moatCells.has(i))) return 'moat';
    if (cheb(houses[5].door, x, y) <= 10 || cheb(homePlot, x, y) <= 8 || near(x, y, 3, (i) => tile[i] === FIELD || tile[i] === HOME_FIELD)) return 'farm';
    if (PLAZA.some((p) => cheb(p, x, y) <= 14)) return 'plaza';
    return 'alley';
  }
  // 성벽 바로 바깥(둘레 10칸). 남쪽은 남문 앞 길까지
  if (TOWN && x >= TOWN.x - 10 && x < TOWN.x + TOWN.w + 10 && y >= TOWN.y - 10 && y < TOWN.y + TOWN.h + 34) return 'southgate';
  if (cheb(FOREST_KING_ANCHOR, x, y) <= 18) return 'plateau';
  for (const [r, name] of ZONES) if (inRect(r, x, y)) return name;
  return 'southgate';
}
