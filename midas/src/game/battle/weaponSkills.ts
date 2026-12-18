// 대치 전투 무기별 4기술 표 (2026-12-18 개편 4단계 재설계).
// 무기를 쥐면 4개 기술이 모두 열린다(골라 끼우기 없음). 무기 칸이 비어 있으면 단검 4기술이 열린다.
// 시험장 남자 주인공(protagonist)은 봉(staff) 줄을 쓴다.
import type { PartKey, Tier } from './engine';

export type WeaponKind = 'dagger' | 'staff' | 'handAxe' | 'flail' | 'longsword' | 'spear' | 'battleAxe' | 'greatsword';

export interface WeaponSkillSpec {
  name: string;
  targetPart: PartKey;
  /** 무기 기본 피해에 곱할 배율 */
  dmgMul: number;
  /** 무기 기본 명중에 더할 보정 */
  accMod: number;
  stamina: number;
  mins: number;
  tier: Tier;
  /** 치명타 확률 가산 (%p) */
  critBonus?: number;
  /** 효과 (이미 있는 엔진 장치만 사용) */
  bleed?: number;
  stun?: number;
  knock?: number;
  push?: number;
  pull?: number;
  shred?: number;
  disarm?: number;
  retreat?: boolean;
  /** 1·2번 칸 적 몸통을 함께 친다 (대검 휩쓸기) */
  area?: boolean;
  desc: string;
}

/** 무기별 사거리(무기 길이): 단검 0, 창 2, 나머지 1 */
export const WEAPON_REACH: Record<WeaponKind, number> = {
  dagger: 0,
  staff: 1,
  handAxe: 1,
  flail: 1,
  longsword: 1,
  spear: 2,
  battleAxe: 1,
  greatsword: 1,
};

/** 단검(무기 칸 비어 있을 때) 기본 피해·명중 */
export const DAGGER_BASE = { dmg: [2, 4] as [number, number], acc: 85 };

/** 무기 id → 4개 기술 (slash, cleave, thrust, lunge 슬롯에 순서대로 대응) */
export const WEAPON_SKILLS: Record<WeaponKind, readonly [WeaponSkillSpec, WeaponSkillSpec, WeaponSkillSpec, WeaponSkillSpec]> = {
  dagger: [
    {
      name: '단검 찌르기', targetPart: 'torso', dmgMul: 1, accMod: 0, stamina: 2, mins: 1, tier: 'basic', bleed: 1,
      desc: '[임시] 붙어서 단검으로 몸통을 찌른다. 맞으면 출혈이 남는다.',
    },
    {
      name: '[임시] 손목 긋기', targetPart: 'rarm', dmgMul: 0.85, accMod: 0, stamina: 2, mins: 1, tier: 'status', disarm: 0.3,
      desc: '[임시] 손목을 그어 30% 확률로 상대 무기를 떨어뜨린다.',
    },
    {
      name: '[임시] 오금 베기', targetPart: 'legs', dmgMul: 0.85, accMod: 0, stamina: 2, mins: 1, tier: 'status', knock: 0.3,
      desc: '[임시] 다리 뒤를 베어 30% 확률로 넘어뜨린다.',
    },
    {
      name: '[임시] 목 노리기', targetPart: 'head', dmgMul: 1.3, accMod: -20, stamina: 4, mins: 2, tier: 'heavy', critBonus: 15, stun: 0.25,
      desc: '[임시] 명중이 낮지만 치명이 높고 25% 확률로 휘청이게 한다.',
    },
  ],
  staff: [
    {
      name: '봉 휘두르기', targetPart: 'torso', dmgMul: 1, accMod: 0, stamina: 2, mins: 1, tier: 'basic',
      desc: '[임시] 긴 나무 봉으로 몸통을 휘둘러 친다. 잘 맞고 기력이 적게 든다.',
    },
    {
      name: '봉 내려치기', targetPart: 'head', dmgMul: 1.35, accMod: -10, stamina: 5, mins: 2, tier: 'heavy', stun: 0.2,
      desc: '[임시] 봉을 높이 들어 머리를 내려친다. 20% 확률로 휘청이게 한다.',
    },
    {
      name: '[임시] 정강이 쓸기', targetPart: 'legs', dmgMul: 0.85, accMod: 0, stamina: 3, mins: 1, tier: 'status', knock: 0.25,
      desc: '[임시] 봉 끝으로 정강이를 쓸어 25% 확률로 넘어뜨린다.',
    },
    {
      name: '[임시] 명치 찌르기', targetPart: 'torso', dmgMul: 0.8, accMod: 5, stamina: 3, mins: 1, tier: 'status', push: 1,
      desc: '[임시] 명치를 곧게 찔러 맞으면 한 칸 뒤로 밀어낸다.',
    },
  ],
  handAxe: [
    {
      name: '손도끼 찍기', targetPart: 'torso', dmgMul: 1, accMod: 0, stamina: 2, mins: 1, tier: 'basic', bleed: 1,
      desc: '[임시] 손도끼로 몸통을 찍는다. 맞으면 출혈이 남는다.',
    },
    {
      name: '[임시] 팔 찍기', targetPart: 'rarm', dmgMul: 0.85, accMod: 0, stamina: 3, mins: 1, tier: 'status', bleed: 1, disarm: 0.25,
      desc: '[임시] 팔을 찍어 출혈을 남기고 25% 확률로 무기를 떨어뜨린다.',
    },
    {
      name: '[임시] 발목 찍기', targetPart: 'legs', dmgMul: 0.85, accMod: 0, stamina: 3, mins: 1, tier: 'status', bleed: 1,
      desc: '[임시] 발목을 낮게 찍어 출혈을 남긴다.',
    },
    {
      name: '[임시] 갑옷 쪼개기', targetPart: 'torso', dmgMul: 0.9, accMod: -5, stamina: 4, mins: 1, tier: 'status', shred: 1,
      desc: '[임시] 몸통 갑옷을 내려찍어 갑옷을 1 깎는다.',
    },
  ],
  flail: [
    {
      name: '도리깨 후려치기', targetPart: 'torso', dmgMul: 1, accMod: 0, stamina: 2, mins: 1, tier: 'basic', stun: 0.25,
      desc: '[임시] 도리깨로 몸통을 후려쳐 25% 확률로 휘청이게 한다.',
    },
    {
      name: '[임시] 머리 후려치기', targetPart: 'head', dmgMul: 1.25, accMod: -10, stamina: 5, mins: 2, tier: 'heavy', stun: 0.4,
      desc: '[임시] 머리를 크게 후려쳐 40% 확률로 휘청이게 한다.',
    },
    {
      name: '[임시] 손 감아치기', targetPart: 'rarm', dmgMul: 0.8, accMod: 0, stamina: 3, mins: 1, tier: 'status', disarm: 0.35,
      desc: '[임시] 사슬로 팔을 감아 쳐 35% 확률로 무기를 떨어뜨린다.',
    },
    {
      name: '[임시] 다리 감아 당기기', targetPart: 'legs', dmgMul: 0.8, accMod: 0, stamina: 3, mins: 1, tier: 'status', pull: 1,
      desc: '[임시] 다리를 감아 맞으면 한 칸 앞으로 끌어당긴다.',
    },
  ],
  longsword: [
    {
      name: '롱소드 베기', targetPart: 'torso', dmgMul: 1, accMod: 0, stamina: 2, mins: 1, tier: 'basic',
      desc: '[임시] 긴 칼날로 몸통을 깔끔하게 벤다.',
    },
    {
      name: '[임시] 롱소드 내려베기', targetPart: 'head', dmgMul: 1.3, accMod: -12, stamina: 6, mins: 2, tier: 'heavy',
      desc: '[임시] 두 팔로 칼을 들어 머리를 무겁게 내려벤다.',
    },
    {
      name: '[임시] 팔 베어 넘기기', targetPart: 'rarm', dmgMul: 0.85, accMod: 0, stamina: 3, mins: 1, tier: 'status', disarm: 0.25,
      desc: '[임시] 상대의 팔을 베어 25% 확률로 무기를 떨어뜨린다.',
    },
    {
      name: '[임시] 찌르고 빠지기', targetPart: 'torso', dmgMul: 0.75, accMod: 5, stamina: 3, mins: 1, tier: 'status', shred: 1, retreat: true,
      desc: '[임시] 몸통 갑옷을 1 깎고 뒤 칸으로 물러선다.',
    },
  ],
  spear: [
    {
      name: '창 찌르기', targetPart: 'torso', dmgMul: 1, accMod: 0, stamina: 2, mins: 1, tier: 'basic',
      desc: '[임시] 긴 창으로 멀리서도 몸통을 곧게 찌른다.',
    },
    {
      name: '[임시] 다리 걸어 당기기', targetPart: 'legs', dmgMul: 0.8, accMod: 0, stamina: 3, mins: 1, tier: 'status', pull: 1,
      desc: '[임시] 창날로 다리를 걸어 맞으면 한 칸 앞으로 당긴다.',
    },
    {
      name: '[임시] 창 밀쳐 내기', targetPart: 'torso', dmgMul: 0.8, accMod: 0, stamina: 3, mins: 1, tier: 'status', push: 1,
      desc: '[임시] 창으로 몸통을 밀어 맞으면 한 칸 뒤로 보낸다.',
    },
    {
      name: '[임시] 팔 꿰기', targetPart: 'rarm', dmgMul: 0.85, accMod: 0, stamina: 3, mins: 1, tier: 'status', disarm: 0.2,
      desc: '[임시] 팔을 꿰어 20% 확률로 무기를 떨어뜨린다.',
    },
  ],
  battleAxe: [
    {
      name: '도끼 내려찍기', targetPart: 'head', dmgMul: 1, accMod: 0, stamina: 6, mins: 2, tier: 'heavy', bleed: 2,
      desc: '[임시] 양손 도끼로 머리를 무겁게 내려찍어 출혈을 남긴다.',
    },
    {
      name: '[임시] 무릎 부수기', targetPart: 'legs', dmgMul: 0.85, accMod: 0, stamina: 4, mins: 1, tier: 'status', knock: 0.4,
      desc: '[임시] 다리를 찍어 40% 확률로 넘어뜨린다.',
    },
    {
      name: '[임시] 도끼 갑옷 쪼개기', targetPart: 'torso', dmgMul: 0.8, accMod: -5, stamina: 4, mins: 2, tier: 'status', shred: 2,
      desc: '[임시] 무거운 도끼날로 몸통 갑옷을 2 깎는다.',
    },
    {
      name: '[임시] 팔 쳐내기', targetPart: 'rarm', dmgMul: 0.85, accMod: 0, stamina: 4, mins: 1, tier: 'status', disarm: 0.3,
      desc: '[임시] 상대의 팔을 쳐내 30% 확률로 무기를 떨어뜨린다.',
    },
  ],
  greatsword: [
    {
      name: '대검 내려치기', targetPart: 'head', dmgMul: 1, accMod: 0, stamina: 6, mins: 2, tier: 'heavy',
      desc: '[임시] 큰 칼을 들어 머리를 무겁게 내려친다.',
    },
    {
      name: '대검 휩쓸기', targetPart: 'torso', dmgMul: 0.5, accMod: 2, stamina: 4, mins: 1, tier: 'basic', area: true,
      desc: '[임시] 1·2번 칸 적의 몸통을 한꺼번에 휩쓴다.',
    },
    {
      name: '[임시] 대검 팔 베기', targetPart: 'rarm', dmgMul: 0.8, accMod: 0, stamina: 4, mins: 1, tier: 'basic',
      desc: '[임시] 긴 칼날로 상대의 팔을 깊게 벤다.',
    },
    {
      name: '[임시] 대검 다리 베기', targetPart: 'legs', dmgMul: 0.8, accMod: 0, stamina: 4, mins: 1, tier: 'status', knock: 0.3,
      desc: '[임시] 다리를 크게 베어 30% 확률로 넘어뜨린다.',
    },
  ],
};

/** 무기 공격 이름으로 WeaponKind를 추론한다 (테스트 등에서 id를 생략했을 때 하위 호환) */
export function inferWeaponKind(id?: string, firstAttackName?: string): WeaponKind {
  if (id && id in WEAPON_SKILLS) return id as WeaponKind;
  if (!firstAttackName) return 'dagger';
  if (firstAttackName.includes('봉')) return 'staff';
  if (firstAttackName.includes('손도끼')) return 'handAxe';
  if (firstAttackName.includes('도리깨')) return 'flail';
  if (firstAttackName.includes('롱소드')) return 'longsword';
  if (firstAttackName.includes('창')) return 'spear';
  if (firstAttackName.includes('도끼')) return 'battleAxe';
  if (firstAttackName.includes('대검')) return 'greatsword';
  return 'dagger';
}
