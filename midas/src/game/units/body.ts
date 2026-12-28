import { eventRandom } from '../core/random';
// 부위별 체력이 있는 몸.
// 잃은 부위는 인생에 그대로 남는다 (팔을 잃으면 공격이 약해지고, 다리를 잃으면 느려진다).

import type { Body, Npc, PartName } from '../core/types';

export type BodyTier = 'normal' | 'guard' | 'elite';

export function isInjured(n: Npc, now: number): boolean {
  return n.injuredUntil !== undefined && now < n.injuredUntil;
}

/** 일손을 놓는 기간이 끝나고도 붕대가 남는 날 수. 다친 일이 며칠 동안 지도에서 눈에 띄게 한다 */
export const BANDAGE_EXTRA_DAYS = 3;

/** 붕대를 감는다. 이미 감고 있으면 더 늦은 기한을 남긴다 (몸싸움 부상 village/socialDrama.ts, 의원이 일으킴 village/tradeEconomy.ts raiseDowned) */
export function markBandage(n: Npc, until: number) {
  n.bandageUntil = Math.max(n.bandageUntil ?? 0, until);
}

/** 지금 붕대를 감고 있나 (그림·대화·기분 카드·개발자 보기가 읽는다) */
export function hasBandage(n: Npc, now: number): boolean {
  return n.bandageUntil !== undefined && now < n.bandageUntil;
}

/** [부위 이름, 최대 체력, 맞을 확률 가중치]. 몸통이 가장 잘 맞는다 */
export const PARTS: [PartName, number, number][] = [
  ['몸통', 12, 35],
  ['머리', 5, 10],
  ['왼팔', 7, 14],
  ['오른팔', 7, 14],
  ['왼다리', 7, 13],
  ['오른다리', 7, 13],
];

const TIER_HP: Record<BodyTier, Record<PartName, number>> = {
  normal: { 몸통: 12, 머리: 5, 왼팔: 7, 오른팔: 7, 왼다리: 7, 오른다리: 7 },
  guard: { 몸통: 18, 머리: 7, 왼팔: 10, 오른팔: 10, 왼다리: 10, 오른다리: 10 },
  elite: { 몸통: 26, 머리: 10, 왼팔: 14, 오른팔: 14, 왼다리: 14, 오른다리: 14 },
};

export function makeBody(tier: BodyTier = 'normal'): Body {
  const b = {} as Body;
  const map = TIER_HP[tier];
  for (const [n] of PARTS) {
    const hp = map[n];
    b[n] = { hp, max: hp };
  }
  return b;
}

/** 구 저장이나 직책 변경(철의 기사 등) 시 전투원 등급에 맞게 부위 최대 체력을 보강한다 */
export function upgradeBody(body: Body, tier: BodyTier) {
  const map = TIER_HP[tier];
  for (const [n] of PARTS) {
    const target = map[n];
    const p = body[n];
    if (p.max < target) {
      const diff = target - p.max;
      p.max = target;
      if (p.hp > 0) p.hp += diff;
    }
  }
}

/** 체력이 0이 된(잃은) 부위 이름들 */
export const lostParts = (b: Body) => PARTS.map((p) => p[0]).filter((n) => b[n].hp <= 0);

export interface HurtResult {
  part: PartName;
  blocked?: boolean; // 변환으로 굳은 부위가 막았다
  prosthetic?: boolean; // 잃은 자리에 낀 의수를 맞았다 (살은 다치지 않는다. 부르는 쪽이 의수를 부순다)
  lost: boolean; // 팔다리를 잃었다
  dead: boolean; // 머리나 몸통이 0이 되었다
}

/**
 * 몸에 dmg만큼 상처를 준다. 맞는 부위는 가중치에 따라 무작위로 고른다.
 * limbs = 잃었지만 의수를 낀 자리들. 이 자리도 맞을 수 있고, 맞으면 prosthetic으로 알린다
 */
export function hurt(body: Body, dmg: number, limbs: PartName[] = []): HurtResult {
  const alive = PARTS.filter((p) => body[p[0]].hp > 0 || limbs.includes(p[0]));
  const tot = alive.reduce((s, p) => s + p[2], 0);
  let r = eventRandom() * tot;
  // 맞을 부위가 하나도 없다(모든 부위 체력 0): 바꿀 것 없이 죽은 것으로 돌려준다. 난수는 위에서 똑같이 한 번 뽑았다 (결정성)
  if (!alive.length) return { part: '몸통', lost: false, dead: true };
  let part = alive[0][0];
  for (const p of alive) {
    if ((r -= p[2]) < 0) {
      part = p[0];
      break;
    }
  }
  if (body[part].hp <= 0 && limbs.includes(part)) return { part, prosthetic: true, lost: false, dead: false };
  if (body.trans && body.trans[part]) return { part, blocked: true, lost: false, dead: false };
  body[part].hp -= dmg;
  let lost = false;
  let dead = false;
  if (body[part].hp <= 0) {
    body[part].hp = 0;
    if (part === '머리' || part === '몸통') dead = true;
    else lost = true;
  }
  return { part, lost, dead };
}

/** 머리나 몸통 체력이 0이라 쓰러져 있다. 저절로는 일어나지 못하고 의원이 약초로 일으켜야 한다 (village/tradeEconomy.ts stepClinic) */
export const isDowned = (body: Body) => body.몸통.hp <= 0 || body.머리.hp <= 0;

export const needsBedRest = (body: Body) => body.몸통.hp <= 6 || body.머리.hp <= 2;

/** 가장 많이 다친 부위(잃은 부위 제외)를 1 회복 */
export function heal(body: Body) {
  let w: { hp: number; max: number } | null = null;
  for (const [n] of PARTS) {
    const p = body[n];
    if (p.hp > 0 && p.hp < p.max && (!w || p.hp / p.max < w.hp / w.max)) w = p;
  }
  if (w) w.hp++;
}

/** 팔을 잃거나 굳히면 공격력이 1씩 준다 */
export const armDmg = (body: Body) => {
  const l = lostParts(body);
  const t = body.trans || {};
  return (l.includes('오른팔') || t.오른팔 ? -1 : 0) + (l.includes('왼팔') || t.왼팔 ? -1 : 0);
};

/** 다리를 잃거나 굳힌 수 (클수록 느리다) */
export const legSlow = (body: Body) => {
  const t = body.trans || {};
  return lostParts(body).filter((p) => p.includes('다리')).length + (t.왼다리 ? 1 : 0) + (t.오른다리 ? 1 : 0);
};
