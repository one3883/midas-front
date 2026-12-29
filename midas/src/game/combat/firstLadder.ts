// 첫 번째 사다리가 베는 사람을 가리는 눈 (docs/relic-economy-plan.md 4단계, 2026-12-29 사용자 결정).
// 대열 전투와 지도 전투가 함께 읽는다. 사람의 처지만 보고 아무것도 바꾸지 않는다.
import { lordH, wizardH } from '../map/map';
import { P } from '../player/player';
import { FRIEND_NAME, isClara } from '../prologue/appearance';
import { isFoeUnit, type Unit } from '../units/awareness';

/** 최대 기력이 여기까지 줄면 더는 휘두르지 못한다 */
export const LADDER_FLOOR = 50;
export const canSwingLadder = () => P.maxStamina > LADDER_FLOOR;
/** 한 번 휘두른 값: 최대 기력이 영영 1 준다 */
export function payLadder() {
  P.maxStamina = Math.max(LADDER_FLOOR, P.maxStamina - 1);
  P.stamina = Math.min(P.stamina, P.maxStamina);
}
/** 윗사람(영주·마법사 저택 사람·상인)에게 피해 +50%, 굶주린 서민과 도적에게 -50% */
export function rungOf(u: Unit): 50 | -50 | undefined {
  if (isFoeUnit(u)) return u.kind === 'bandit' || u.kind === 'wandbandit' ? -50 : undefined;
  if ((u.job === '영주' && u.home === lordH) || u.home === wizardH || u.job.includes('상인')) return 50;
  return u.home.hunger > 0 ? -50 : undefined;
}
/** 클라라에게는 쓰지 못한다 */
export const spared = (u: Unit) => (isFoeUnit(u) ? u.name === FRIEND_NAME || u.origin === FRIEND_NAME : isClara(u));
