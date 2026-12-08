// 의수: 약초 온실 서쪽 의수상점(map.ts prostheticH)에서 파는 쇠 팔. 왼팔 위에 덧씌워 끼운다.
//
//   - 사면 P.limbs에 남고, 하나만 왼팔에 끼운다(P.limb). 새로 사면 그것을 끼운다. 바꿔 끼우기는 가게에서
//   - 왼팔이 잘렸으면 그 자리에 바로 단다. 그래서 팔 상태와 상관없이 쓸 수 있다(사람 모습일 때만)
//   - 전투(combat/attacks.ts playerAttacks)에 원거리 기술 하나가 붙는다. 물속에서는 쏘지 못한다
//   - 유물이 아니라 장인이 쇠로 짠 기계다. 몸을 바꾼 것이 아니라 빛도 나지 않는다
//
// 새 의수를 넣으려면 LIMBS에 한 줄, 구매 화면 그림(ui/limbShop.ts LIMB_ART)에 한 장을 더한다.

import type { Attack } from '../combat/attacks';
import { CB } from '../combat/combat';
import { P, pMonster } from './player';

export type LimbId = 'cannon' | 'crossbow';

export interface Limb {
  id: LimbId;
  name: string;
  price: number;
  /** 구매 화면 큰 글씨 아래 한 줄 */
  tagline: string;
  /** 구매 화면 설명 (짧은 문장 몇 개) */
  desc: string;
  /** 전투 기술 */
  attack: Attack;
  /** 쏜 뒤 다시 쏘기까지 쉬는 라운드 수 (0이면 매 차례) */
  reload: number;
}

export const LIMBS: Record<LimbId, Limb> = {
  crossbow: {
    id: 'crossbow',
    name: '석궁 의수',
    price: 900,
    tagline: '팔뚝에 감긴 쇠 활대가 쇠살을 곧게 쏜다',
    desc: '손목 안쪽 용수철이 시위를 다시 당긴다. 멀리서 갑옷 틈을 꿰고, 맞은 자리는 피가 멎지 않는다. 매 차례 쏠 수 있다.',
    attack: { n: '석궁 의수 쏘기', range: 5, dmg: [4, 7], acc: 92, bleed: 1, motion: 'bolt' },
    reload: 0,
  },
  cannon: {
    id: 'cannon',
    name: '대포 의수',
    price: 1800,
    tagline: '팔 하나가 통째로 포신이다',
    desc: '팔꿈치 약실에 쇠공을 재워 쏜다. 맞은 자리 둘레까지 터져 갑옷을 무시하고 밀쳐 내며, 사람을 휘청이게 한다. 한 번 쏘면 포신을 식히느라 다음 라운드는 쉰다.',
    attack: { n: '대포 의수 발사', range: 5, dmg: [7, 11], acc: 78, ignore: true, push: true, stun: 0.3, blast: true, motion: 'cannon', uses: 'cannon' },
    reload: 2,
  },
};

export const LIMB_IDS = Object.keys(LIMBS) as LimbId[];

/** 이 의수를 가졌나 */
export const ownsLimb = (id: LimbId) => !!P.limbs?.includes(id);

/** 왼팔에 끼운 의수 */
export const wornLimb = (): Limb | null => (P.limb && LIMBS[P.limb as LimbId]) || null;

/** 산 의수를 가방에 넣고 왼팔에 끼운다 */
export function gainLimb(id: LimbId) {
  P.limbs = [...new Set([...(P.limbs ?? []), id])];
  P.limb = id;
}

/** 가진 의수로 바꿔 끼운다 */
export function wearLimb(id: LimbId) {
  if (ownsLimb(id)) P.limb = id;
}

// 대포는 쏜 뒤 포신을 식히는 동안 쉰다. 전투마다 새로 센다 (CB가 바뀌면 처음부터)
let reloadBattle: unknown = null;
let readyRound = 0;

/** 전투에서 의수 기술을 쏘았다 (combat.ts doAttack) */
export function limbFired(atk: Attack) {
  const limb = wornLimb();
  if (!CB || !limb || atk.n !== limb.attack.n || !limb.reload) return;
  reloadBattle = CB;
  readyRound = CB.round + limb.reload;
}

/** 지금 전투 공격 목록에 붙일 의수 기술 (없거나 식히는 중이면 빈 목록) */
export function limbAttacks(swimming: boolean): Attack[] {
  const limb = wornLimb();
  if (!limb || pMonster() || swimming) return [];
  if (limb.reload && CB && reloadBattle === CB && CB.round < readyRound) return [];
  return [limb.attack];
}
