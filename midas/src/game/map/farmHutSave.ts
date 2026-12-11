import type { Pos } from '../core/types';
import { plantDry, plantKind, plantStage } from './crops';
import { I, W, houses, pass, restoredHomeGround, tile, underArt } from './map';
import { HOME_FIELD, SOIL, WILD, fieldDebris } from './tiles';
import { crop, farmSoil, fieldOwner } from './traces';

// 운영 v15 지도에서 줄어들기 전 주인공 집 실내, 문, 밭의 좌표.
const OLD_ROOM = { x: 31, y: 368, w: 17, h: 17, exit: [42, 383] as Pos };
export const oldFarmDoor: Pos = [182, 150];
const OLD_FIELD = { x: 171, y: 155, w: 28, h: 11 };
const FARM_SEARCH_MARGIN = 5;

export function migrateFarmHutPosition(entity: { x: number; y: number }) {
  const home = houses[5];
  const { x, y } = entity;
  if (x === oldFarmDoor[0] && y === oldFarmDoor[1]) {
    [entity.x, entity.y] = home.door;
    return;
  }
  if (!home.warp || x < OLD_ROOM.x || x >= OLD_ROOM.x + OLD_ROOM.w ||
    y < OLD_ROOM.y || y >= OLD_ROOM.y + OLD_ROOM.h) return;
  const [ex, ey] = home.warp.exit;
  const targetX = ex + x - OLD_ROOM.exit[0], targetY = ey + y - OLD_ROOM.exit[1];
  // 새 방의 출구를 기준으로 가까운 바닥을 고른다. 검은 여백이나 옆방으로 나가지 않는다.
  let best = home.warp.exit, distance = Math.abs(ex - targetX) + Math.abs(ey - targetY);
  for (const pos of home.floors) {
    const d = Math.abs(pos[0] - targetX) + Math.abs(pos[1] - targetY);
    if (d >= distance || !pass(...pos)) continue;
    best = pos;
    distance = d;
  }
  [entity.x, entity.y] = best;
}

function fieldCells(margin: number): number[] {
  const result: number[] = [];
  for (let y = OLD_FIELD.y - margin; y < OLD_FIELD.y + OLD_FIELD.h + margin; y++) {
    for (let x = OLD_FIELD.x - margin; x < OLD_FIELD.x + OLD_FIELD.w + margin; x++) {
      result.push(I(x, y));
    }
  }
  return result;
}

function usable(i: number): boolean {
  const t = tile[i];
  if (fieldOwner[i] >= 0 || underArt.has(i)) return false;
  return !!fieldDebris[t] || ((t === HOME_FIELD || t === SOIL || t === WILD) && pass(i % W, Math.floor(i / W)));
}

function restoreField(i: number) {
  if (tile[i] === HOME_FIELD) return;
  // 현재 지도의 잔해는 abandonedFields가 초기화한다. 밭 바깥에 복구한 땅만 따로 기억한다.
  if (!fieldDebris[tile[i]]) restoredHomeGround.set(i, tile[i]);
  tile[i] = HOME_FIELD;
}

/** 지금도 일굴 수 있는 옛 고랑은 제자리에 두고, 우물 같은 새 장애물에 걸친 작물은 가까운 빈 밭으로 옮긴다. */
export function restoreFarmHutFields(cleared: ReadonlySet<number>, oldLayout: boolean) {
  const sources = fieldCells(oldLayout ? 0 : FARM_SEARCH_MARGIN);
  const saved = sources.filter((i) => cleared.has(i) || (oldLayout && (farmSoil[i] || plantKind[i] || crop[i])));
  const blocked: number[] = [];
  for (const i of saved) {
    if (usable(i)) restoreField(i);
    else blocked.push(i);
  }
  if (!blocked.length) return;

  const candidates = fieldCells(FARM_SEARCH_MARGIN).filter((i) =>
    usable(i) && !cleared.has(i) && !farmSoil[i] && !plantKind[i] && !crop[i]);
  const layers = [crop, farmSoil, plantKind, plantStage, plantDry];
  blocked.sort((a, b) => Number(!!plantKind[b]) - Number(!!plantKind[a]));
  for (const from of blocked) {
    const x = from % W, y = Math.floor(from / W);
    let best = -1, distance = Infinity;
    for (const [index, i] of candidates.entries()) {
      const d = Math.abs(i % W - x) + Math.abs(Math.floor(i / W) - y);
      if (d >= distance) continue;
      best = index;
      distance = d;
    }
    if (best < 0) break;
    const [to] = candidates.splice(best, 1);
    restoreField(to);
    for (const layer of layers) {
      layer[to] = layer[from];
      layer[from] = 0;
    }
  }
}
