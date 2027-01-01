// 발동하는 유물의 내구도 (2026-12-29 사용자 결정). 주민과 주인공이 같은 규칙을 쓴다.
// 새 숫자를 만들지 않고 의수(player/limbs.ts)에서 빌렸다: 최대 100, 한 번 쓸 때 화포 팔 한 발만큼 닳고, 굳은 팔은 의수 기름만큼 채운다.
// 0이 되어도 부서지지 않는다. 발동만 멈추고 장신구 효과와 버릇은 남는다 (세계관 61번: 힘을 다 쓰면 잠든다).
import { LIMB_SHOTS } from '../battle/gear';

export const RELIC_MAX = 100;
export const RELIC_WEAR = LIMB_SHOTS.cannonArm.wear;
export const RELIC_ARM_WEAR = RELIC_WEAR / 2;
/** 굳은 팔(arm)과 굳은 몸(whole) 하나가 채우는 내구도. 일반 등급의 굳은 몸은 팔만큼만 채운다 (village/relicTrade.ts) */
export const MEND = { arm: 50, whole: RELIC_MAX } as const;

/** 유물 번호마다 남은 내구도. 적혀 있지 않으면 가득이다. 유물 무기와 갑옷은 RelicArm.dur를 쓴다 (relicArms.ts) */
export interface RelicOwner { relicDur?: Record<string, number> }

export const relicDur = (o: RelicOwner, id: string) => o.relicDur?.[id] ?? RELIC_MAX;
export const relicAwake = (o: RelicOwner, id: string) => relicDur(o, id) > 0;
/** 이 내구도로 몇 번 더 쓸 수 있나. 모자라게 남았어도 마지막 한 번은 쓴다 */
export const usesLeft = (dur: number, wear = RELIC_WEAR, halfWear?: true) =>
  dur <= 0 ? 0 : Math.floor((dur - 1 + (halfWear ? 0.5 : 0)) / wear) + 1;

/** 내구도에서 위로 반올림해 뺀다. 지난번에 올려 뺀 반 칸은 이번에 뺄 몫에서 돌려준다 */
export const wearAfter = (dur: number, uses: number, wear: number, halfWear?: true) =>
  Math.max(0, dur - Math.ceil(uses * wear - (halfWear ? 0.5 : 0)));

export const carriesHalfWear = (uses: number, halfWear?: true): true | undefined =>
  ((uses * RELIC_ARM_WEAR) % 1 !== 0) !== !!halfWear ? true : undefined;

const worn = (dur: number, uses: number) => Math.max(0, dur - RELIC_WEAR * uses);
/** 닳는다. 이번에 힘이 다했으면 true */
export function wearRelic(o: RelicOwner, id: string, uses = 1): boolean {
  const was = relicDur(o, id);
  if (!uses || was <= 0) return false;
  return ((o.relicDur ??= {})[id] = worn(was, uses)) === 0;
}
export const mended = (dur: number, whole: boolean) => Math.min(RELIC_MAX, dur + (whole ? MEND.whole : MEND.arm));
