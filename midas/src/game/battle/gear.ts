import type { GearAttack } from '../rules/weapons';
import type { LimbId } from '../player/limbs';

export type ArmKey = 'larm' | 'rarm';
export type LimbKey = ArmKey | 'lleg' | 'rleg';
export type BattleRelic = 'dew' | 'soap' | 'rubberBand' | 'excalibur' | 'skyCloak';

export interface BattleLimb {
  slot: LimbKey;
  kind: LimbId;
  name: string;
  dur: number;
  broken: boolean;
}

/** 세계에서 판으로 복사하는 장비와 굳은 팔. 판에서 달라진 값은 끝날 때 돌려준다. */
export interface BattleGearOptions {
  weapon?: { hands: 1 | 2; attacks: readonly GearAttack[] };
  bow?: boolean;
  fixedArms?: readonly ArmKey[];
  hardenedMaterial?: string;
  friendArm?: boolean;
  relics?: Partial<Record<BattleRelic, number>>;
  limbs?: readonly BattleLimb[];
}

export interface BattleGear extends BattleGearOptions {
  fixedArms: ArmKey[];
  relics: Partial<Record<BattleRelic, number>>;
  limbs: BattleLimb[];
}

export const ARM_KEYS: readonly ArmKey[] = ['larm', 'rarm'];
export const isLeg = (limb: BattleLimb) => limb.slot === 'lleg' || limb.slot === 'rleg';
export const workingLimb = (limb: BattleLimb) => !limb.broken && limb.dur > 0;
