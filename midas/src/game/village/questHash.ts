import { hash01 } from '../core/random';
import { G } from '../core/state';

/** 새 게임마다 달라지는 의뢰 해시. 시드 없는 저장은 기존 해시를 쓴다. */
export function questHash(day: number, place: number, salt: number): number {
  return hash01(day, place, salt + (G.gameSeed ?? 0));
}
