// 파는 무기와 갑옷의 내구도 (2026-12-31 사용자 결정: 모든 장비에 내구도가 있다).
// 새 숫자를 만들지 않았다. 최대·한 번에 닳는 값·한 번에 채우는 값은 유물(relicWear.ts)과 같다.
//   무기  그 무기로 때릴 때마다 닳는다. 내구도는 벼린 등급처럼 무기 종류마다 하나다
//   갑옷  맞아서 다칠 때마다 닳는다. 갑옷은 한 벌이라 'armor' 하나로 센다
// 0이 되어도 못 쓰게 되지 않고 한 등급 낮은 것처럼 싸운다. 1등급 무기는 더 낮아질 데가 없다.
import type { Player } from '../core/types';
import { RELIC_MAX, RELIC_WEAR, mended } from './relicWear';

export const ARMOR = 'armor';
export const gearDur = (p: Player, id: string) => p.gearDur?.[id] ?? RELIC_MAX;
/** 닳는다. 이번에 0이 되었으면 true */
export function wearGear(p: Player, id: string, uses: number): boolean {
  const was = gearDur(p, id);
  if (!uses || was <= 0) return false;
  return ((p.gearDur ??= {})[id] = Math.max(0, was - RELIC_WEAR * uses)) === 0;
}
export const mendGear = (p: Player, id: string) => ((p.gearDur ??= {})[id] = mended(gearDur(p, id), false));
/** 내구도가 다한 장비가 내는 등급 */
export const worndown = (rank: number) => Math.max(0, rank - 1);
export const rankNow = (p: Player, id: string, rank: number) => (gearDur(p, id) > 0 ? rank : worndown(rank));
