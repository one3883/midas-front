import type { GearAttack } from '../rules/weapons';
import type { LimbId } from '../player/limbs';
import type { WeaponKind } from './weaponSkills';

export type ArmKey = 'larm' | 'rarm';
export type LimbKey = ArmKey | 'lleg' | 'rleg';
/** weakRuler·glassWall·farShoes: 연방에서 돌아온 반 친구가 들고 오는 유물 (village/comingOfAge.ts ABROAD_RELICS). 주인공은 얻지 못한다 */
export type BattleRelic = 'dew' | 'soap' | 'rubberBand' | 'excalibur' | 'skyCloak' | 'weakRuler' | 'glassWall' | 'farShoes';
/** 마을 사람이 지닌 유물 이름(Npc.item) → 대치 전투 유물. 한 번 쓰면 없어진다 */
export const ITEM_RELIC: Readonly<Record<string, BattleRelic>> = { '약점 자': 'weakRuler', '방벽 유리판': 'glassWall', '천리 신발': 'farShoes' };

export interface BattleLimb {
  slot: LimbKey;
  kind: LimbId;
  name: string;
  dur: number;
  broken: boolean;
}

/** 세계에서 판으로 복사하는 장비와 굳은 팔. 판에서 달라진 값은 끝날 때 돌려준다. */
export interface BattleGearOptions {
  weapon?: { id?: WeaponKind; hands: 1 | 2; attacks: readonly GearAttack[] };
  bow?: boolean;
  fixedArms?: readonly ArmKey[];
  hardenedMaterial?: string;
  friendArm?: boolean;
  relics?: Partial<Record<BattleRelic, number>>;
  limbs?: readonly BattleLimb[];
  /** 팔 의수 탄 (쇠뇌 화살·화약 봉지). 쓴 만큼 끝날 때 가방에서 뺀다 */
  ammo?: Partial<Record<ShotLimb, number>>;
}

export interface BattleGear extends BattleGearOptions {
  fixedArms: ArmKey[];
  relics: Partial<Record<BattleRelic, number>>;
  limbs: BattleLimb[];
  ammo: Partial<Record<ShotLimb, number>>;
  /** 쏜 뒤 다시 쏠 수 있을 때까지 남은 제 차례 (2로 두고 차례 시작마다 1씩 줄인다: 바로 다음 차례는 장전) */
  cool: Partial<Record<ShotLimb, number>>;
  /** 화포 팔을 쐈다 (끝난 뒤 세계에서 둘레가 알아챈다) */
  loud?: boolean;
}

export const ARM_KEYS: readonly ArmKey[] = ['larm', 'rarm'];
export const isLeg = (limb: BattleLimb) => limb.slot === 'lleg' || limb.slot === 'rleg';
export const workingLimb = (limb: BattleLimb) => !limb.broken && limb.dur > 0;

// ───────── 팔 의수 공격 (쇠뇌 팔·화포 팔) ─────────
// 지도 전투(combat/attacks.ts)와 대치 전투(engine.ts)가 같은 숫자·탄·내구도·장전 규칙을 쓴다.

export type ShotLimb = 'crossbowArm' | 'cannonArm';
export interface LimbShot {
  /** 탄 아이템 id (P.inv) */
  ammo: string;
  dmg: [number, number];
  acc: number;
  /** 지도 전투 사거리 (칸) */
  range: number;
  /** 한 발마다 줄어드는 의수 내구도 */
  wear: number;
  /** 맞은 적 둘레(대치 전투는 옆 칸 적)도 함께 맞는다 */
  blast?: boolean;
}
export const LIMB_SHOTS: Record<ShotLimb, LimbShot> = {
  crossbowArm: { ammo: 'crossbowBolt', dmg: [5, 8], acc: 86, range: 4, wear: 2 },
  cannonArm: { ammo: 'gunpowder', dmg: [7, 10], acc: 80, range: 3, wear: 5, blast: true },
};
export const SHOT_LIMBS = Object.keys(LIMB_SHOTS) as ShotLimb[];
export const isShotLimb = (kind: string): kind is ShotLimb => kind in LIMB_SHOTS;
/** 쏜 뒤 둘 쿨다운 값 (바로 다음 제 차례는 장전·포신 식히기) */
export const SHOT_COOL = 2;

/** 쇠갈고리 팔: 한 걸음(지도 2칸) 떨어진 적에 걸어 서로 붙는다. 한 번 걸 때마다 내구도 -2 */
export const LIMB_HOOK = { dmg: [2, 4] as [number, number], acc: 85, range: 2, wear: 2 };
/** 방패 팔: 맞는 피해 -3(최소 1), 막을 때마다 내구도 -2. 방패 자리를 맞으면 살도 의수도 안 다치고 내구도 -5 */
export const LIMB_SHIELD = { cut: 3, wear: 2, slotWear: 5 };
