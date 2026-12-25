// ───────── 팔 의수 공격 (쇠뇌 팔·화포 팔) ─────────
// 지도 칸 전투(combat/attacks.ts·combat.ts·limbArms.ts)가 쓰는 숫자·탄·내구도·장전 규칙.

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
  /** 맞은 적 둘레도 함께 맞는다 */
  blast?: boolean;
}
export const LIMB_SHOTS: Record<ShotLimb, LimbShot> = {
  crossbowArm: { ammo: 'crossbowBolt', dmg: [5, 8], acc: 86, range: 4, wear: 2 },
  cannonArm: { ammo: 'gunpowder', dmg: [7, 10], acc: 80, range: 3, wear: 5, blast: true },
};
export const SHOT_LIMBS = Object.keys(LIMB_SHOTS) as ShotLimb[];
/** 쏜 뒤 둘 쿨다운 값 (바로 다음 제 차례는 장전·포신 식히기) */
export const SHOT_COOL = 2;

/** 쇠갈고리 팔: 한 걸음(지도 2칸) 떨어진 적에 걸어 서로 붙는다. 한 번 걸 때마다 내구도 -2 */
export const LIMB_HOOK = { dmg: [2, 4] as [number, number], acc: 85, range: 2, wear: 2 };
/** 방패 팔: 맞는 피해 -3(최소 1), 막을 때마다 내구도 -2. 방패 자리를 맞으면 살도 의수도 안 다치고 내구도 -5 */
export const LIMB_SHIELD = { cut: 3, wear: 2, slotWear: 5 };
