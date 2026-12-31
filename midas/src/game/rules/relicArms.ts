// 유물 무기 (2026-12-31 사용자 결정). 뒤틀린 자의 굳은 몸을 대장간에 맡기면 지금 든 무기와 같은 종류로 하나 나온다.
//   등급  1~5 가운데 하나가 같은 확률로 나온다. 영웅·전설 몸에서는 3등급부터 나온다. 벼리지는 못한다
//   힘    재질 갑옷을 뚫는다. 경험이 허락하는 등급까지만 힘이 나는 것은 보통 무기와 같다
//   닳기  때릴 때마다 닳고, 0이면 갑옷을 뚫는 힘만 멈춘다. 굳은 팔이나 굳은 몸으로 되살린다
// 보통 무기를 대신하지 않는다. 같은 종류의 무기를 들고 있을 때 싸움 중에 골라 쥔다 (combat/rowDuel.ts).
import { lot01 } from '../core/lot';
import type { BodyGrade, Player, RelicArm } from '../core/types';
import { ITEM_NAMES } from '../player/inventory';
import { RELIC_MAX, RELIC_WEAR } from './relicWear';
import { GEAR, equippedIn } from './weapons';

/** 굳은 몸의 등급이 정하는 무기 등급 (코드는 0~4) */
export function rollArmRank(grade: BodyGrade, seed: number, day: number): number {
  const low = grade === '영웅' || grade === '전설' ? 2 : 0;
  return low + Math.floor(lot01(seed, day, 1733) * (5 - low));
}
export const relicArmName = (a: RelicArm) => `유물 ${ITEM_NAMES[a.of]}`;
export const armDur = (a: RelicArm) => a.dur ?? RELIC_MAX;
/** 예: 유물 장검 3등급 (희귀) · 내구도 80/100 */
export const relicArmLine = (a: RelicArm) => `${relicArmName(a)} ${a.rank + 1}등급 (${a.grade}) · 내구도 ${armDur(a)}/${RELIC_MAX}`;
/** 닳는다. 이번에 힘이 다했으면 true */
export function wearArm(a: RelicArm, uses: number): boolean {
  const was = armDur(a);
  if (!uses || was <= 0) return false;
  return (a.dur = Math.max(0, was - RELIC_WEAR * uses)) === 0;
}
/** 유물 무기로 맡길 때 본뜰 무기: 지금 든 보통 무기 */
export const armMold = (p: Player) => { const id = equippedIn(p, 'weapon'); return id && GEAR[id] ? id : undefined; };
/** 지금 든 무기와 같은 종류라 싸움에서 골라 쥘 수 있는 유물 무기 */
export const armsAtHand = (p: Player) => (p.relicArms ?? []).filter((a) => a.of === equippedIn(p, 'weapon'));
