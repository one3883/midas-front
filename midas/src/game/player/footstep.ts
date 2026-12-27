// 선 칸의 바닥에 맞는 발소리. 실내는 그림에 깔린 바닥(방 재료와 재질이 다른 구역)을 그대로 읽는다.
import { BANK, FIELD, HOME_FIELD, LAKE, ROAD } from '../map/tiles';
import { I, indoor, stoneAt, tile } from '../map/map';
import { manaRooms } from '../render/mana';
import type { SfxFileId } from '../ui/sfxFiles';

/** 바닥이 돌인 방 재료 (나머지는 널빤지) */
const STONE_PACKS = new Set<string>(['thatch', 'stone', 'keep', 'castle', 'manor']);
/** 바닥이 돌인 구역 조각 */
const STONE_ZONES = new Set<string>(['floor|thatch', 'floorTile']);

function floorSound(x: number, y: number): SfxFileId {
  const r = manaRooms().find((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  if (!r) return 'step_wood';
  const lx = x - r.x, ly = y - r.y;
  const zone = r.plan.zones?.findLast(([, zx, zy, w, h]) => lx >= zx && lx < zx + w && ly >= zy && ly < zy + h);
  return (zone ? STONE_ZONES.has(zone[0]) : STONE_PACKS.has(r.pack)) ? 'step_stone' : 'step_wood';
}

export function stepSound(x: number, y: number): SfxFileId {
  if (indoor(x, y)) return floorSound(x, y);
  const t = tile[I(x, y)];
  if (t === LAKE) return 'step_water';
  if (t === ROAD) return stoneAt(x, y) ? 'step_stone' : 'step_dirt';
  return t === FIELD || t === HOME_FIELD || t === BANK ? 'step_dirt' : 'step_grass';
}
