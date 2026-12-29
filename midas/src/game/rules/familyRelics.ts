// 식구 유물이 누구 손에서 힘을 내나. 주민과 주인공이 같은 규칙을 쓴다.
import { SLOTS } from '../battle-dd/gear';
import { G } from '../core/state';
import type { Body, FamilyRelic } from '../core/types';
import { P } from '../player/player';
import { PLAYER_ID } from '../units/thoughts';

export const FORM_NAME: Record<FamilyRelic['form'], string> = { sword: '검', shield: '방패', bow: '활', scythe: '낫' };
/** 유물이 손을 거부할 때 보이는 말 (2026-12-29 사용자 결정) */
export const COLD = '날이 서늘하게 식어 쥐어지지 않는다.';

/** 유물에 남은 관계가 이 사람을 받아들이나 */
export const accepts = (r: FamilyRelic, id: number): boolean => !r.grudges.includes(id) && !r.silentKin.includes(id) &&
  (!r.protectedKin.length || r.protectedKin.includes(id));

/** 쥘 팔이 있나. 활은 두 팔이 있어야 한다 */
export function armsFit(r: FamilyRelic, body: Body): boolean {
  const arms = (['왼팔', '오른팔'] as const).filter((arm) => body[arm].hp > 0 && !body.trans?.[arm]);
  return r.form === 'bow' ? arms.length === 2 : arms.length > 0;
}

/** 주인공이 지닌 이 번호의 식구 유물 */
export const bodyRelicOf = (id: string): FamilyRelic | undefined =>
  G.familyRelics.find((r) => r.relicId === id && r.state.kind === 'held' && r.state.holderId === PLAYER_ID);
/** 주인공이 지금 쓰는 식구 유물. 장신구 칸에 낀 것만 힘을 내고, 둘을 꼈으면 앞 칸의 것이다 */
export const wornFamilyRelic = (): FamilyRelic | undefined => (P.wornRelics ?? []).slice(0, SLOTS)
  .flatMap((id) => (id && bodyRelicOf(id)) || [])[0];
