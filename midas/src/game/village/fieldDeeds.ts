// 주민이 방금 한 밭일. 화면이 그 일에 맞는 동작을 보여 주려고 읽는다 (render/manaPeople.ts deedPose).
// 저장하지 않고, 규칙(farmEconomy.ts)은 이 기록을 읽지 않는다. 그래서 세계의 결과는 바뀌지 않는다.

/** 갈기·심기·물 주기·거두기·마른 작물 걷기, 우물에서 물 긷기 */
export type Deed = 'till' | 'sow' | 'water' | 'harvest' | 'clearDead' | 'well';
export interface FieldDeed { act: Deed; /** 거둔 작물 */ cropId?: string; /** 바라볼 쪽. 없으면 몸이 향한 쪽이다. facing을 바꾸면 주민의 시야가 달라지므로 그림만 돌린다 */ face?: readonly [number, number]; /** 한 때 (performance.now) */ at: number }

const deeds = new WeakMap<object, FieldDeed>();
export function noteDeed(who: object, act: Deed, cropId?: string, face?: readonly [number, number]) {
  deeds.set(who, { act, cropId, face, at: performance.now() });
}
export const deedOf = (who: object) => deeds.get(who);
