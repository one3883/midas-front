// 팔 의수 공격 (쇠뇌 팔·화포 팔)의 세계 쪽: 낀 의수 찾기, 탄(가방)과 내구도 쓰기, 화포 소리.
// 숫자(피해·명중·사거리·닳는 양)는 battle/gear.ts LIMB_SHOTS에 둔다.
//
//   - 잃은 팔 자리에 낀, 움직이는(부서지지도 다 닳지도 않은) 의수만 쏜다. 무기를 쥐는 팔 수와는 상관없다
//   - 한 발에 탄 하나(쇠뇌 화살 1발·화약 봉지 1개)를 쓰고 의수가 닳는다(쇠뇌 2·화포 5)
//   - 쏜 바로 다음 제 차례는 장전(포신 식히기)이라 다시 쏘지 못한다 (SHOT_COOL)
//   - 화포는 소리가 커서 둘레 12칸 안의 적이 깨어 이쪽을 노린다 (난수를 부르지 않는다)

import { smallGame } from '../units/unnoticed';
import { G } from '../core/state';
import type { OwnedLimb } from '../core/types';
import { cheb } from '../map/path';
import { countItem, removeItem } from '../player/inventory';
import { ARM_PARTS, wearDown, wornOn, working } from '../player/limbs';
import { P } from '../player/player';
import { log } from '../ui/log';
import { LIMB_SHIELD, LIMB_SHOTS, type ShotLimb } from '../battle/gear';
import type { LimbId } from '../player/limbs';

/** 화포 소리가 닿는 칸 수 */
export const CANNON_HEARD = 12;

/** 팔 자리에 낀, 움직이는 이 종류의 의수 (쇠뇌·화포·갈고리·방패) */
export function wornArmLimb(kind: LimbId): OwnedLimb | null {
  for (const part of ARM_PARTS) {
    const l = wornOn(part);
    if (l && l.id === kind && working(l)) return l;
  }
  return null;
}

export const wornShotLimb = (kind: ShotLimb) => wornArmLimb(kind);

/**
 * 방패 팔이 주인공에게 오는 피해를 받는다 (지도 전투 combat.ts applyDmg).
 * slotHit = 방패를 낀 자리를 맞았다: 살도 의수도 안 다치고 내구도만 크게 닳는다(0을 돌려준다).
 * 아니면 피해를 3 줄인다(최소 1). 방패가 없으면 피해 그대로
 */
export function shieldTakes(d: number, slotHit: boolean): number {
  const l = wornArmLimb('shieldArm');
  if (!l) return d;
  wearDown(l, slotHit ? LIMB_SHIELD.slotWear : LIMB_SHIELD.wear);
  return slotHit ? 0 : Math.max(1, d - LIMB_SHIELD.cut);
}

/** 가방에 남은 탄 */
export const shotsLeft = (kind: ShotLimb) => countItem(P.inv, LIMB_SHOTS[kind].ammo);

/** n발 쏜 값을 치른다: 탄을 빼고 의수를 닳게 한다 */
export function spendShots(kind: ShotLimb, n = 1) {
  if (n <= 0) return;
  removeItem(P.inv, LIMB_SHOTS[kind].ammo, n);
  const l = wornShotLimb(kind);
  if (l) wearDown(l, LIMB_SHOTS[kind].wear * n);
}

/** 화포 소리: 둘레의 적(물속 생물·따라오는 짐승·오소리와 다람쥐 빼고)이 깨어 이쪽을 노린다 */
export function cannonNoise() {
  let woke = 0;
  for (const f of G.foes) {
    if (f.hp <= 0 || f.aquatic || f.follow || smallGame(f) || cheb(f, P) > CANNON_HEARD) continue;
    if (f.sleep) f.sleep = 0;
    f.provoked = true;
    woke++;
  }
  log(woke ? '화포 소리가 울리자 둘레의 짐승과 사람들이 깨어 이쪽을 돌아본다.' : '화포의 둔탁한 소리가 둘레로 길게 퍼져 나간다.');
}
