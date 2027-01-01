// 유물 무기(대장간 유물 무기와 갈증의 낫)의 내구도. 내구도는 여기에만 있다: 보통 무기·갑옷·장신구는 닳지 않는다 (2027-01-01 사용자 결정).
// 새 숫자를 만들지 않고 의수(player/limbs.ts)에서 빌렸다: 최대 100, 한 번 쓸 때 화포 팔 한 발만큼 닳고, 굳은 팔은 의수 기름만큼 채운다.
// 0이 되어도 부서지지 않는다. 되살릴 때까지 쥐지 못하고, 등급과 버릇은 그대로 남는다 (세계관 61번: 힘을 다 쓰면 잠든다. 2027-01-02 사용자 결정).
import { J } from '../core/korean';
import { LIMB_SHOTS } from '../battle/gear';

export const RELIC_MAX = 100;
export const RELIC_WEAR = LIMB_SHOTS.cannonArm.wear;
export const RELIC_ARM_WEAR = RELIC_WEAR / 2;
/** 굳은 팔(arm)과 굳은 몸(whole) 하나가 채우는 내구도. 일반 등급의 굳은 몸은 팔만큼만 채운다 (village/relicTrade.ts) */
export const MEND = { arm: 50, whole: RELIC_MAX } as const;

/** 헌신으로 동료 대신 맞으면 이만큼 휘두른 것으로 친다: RELIC_WEAR만큼 닳는다 (2027-01-02 사용자 결정) */
export const GUARD_USES = RELIC_WEAR / RELIC_ARM_WEAR;
export const asleepText = (name: string) => `${J(name, '은', '는')} 힘이 다해 잠잠하다. 대장장이에게 굳은 팔이나 굳은 몸을 맡기면 되살아난다.`;

/** 갈증의 낫에 남은 내구도. 적혀 있지 않으면 가득이다. 나머지 유물 무기는 RelicArm.dur를 쓴다 (relicArms.ts) */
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

export const mended = (dur: number, whole: boolean) => Math.min(RELIC_MAX, dur + (whole ? MEND.whole : MEND.arm));
