import { eventRandom } from '../core/random';
// 부위별 체력이 있는 몸.
// 잃은 부위는 인생에 그대로 남는다 (팔을 잃으면 공격이 약해지고, 다리를 잃으면 느려진다).

import type { Body, PartName } from '../core/types';

/** [부위 이름, 최대 체력, 맞을 확률 가중치]. 몸통이 가장 잘 맞는다 */
export const PARTS: [PartName, number, number][] = [
  ['몸통', 12, 35],
  ['머리', 5, 10],
  ['왼팔', 7, 14],
  ['오른팔', 7, 14],
  ['왼다리', 7, 13],
  ['오른다리', 7, 13],
];

export function makeBody(): Body {
  const b = {} as Body;
  for (const [n, hp] of PARTS) b[n] = { hp, max: hp };
  return b;
}

/** 체력이 0이 된(잃은) 부위 이름들 */
export const lostParts = (b: Body) => PARTS.map((p) => p[0]).filter((n) => b[n].hp <= 0);

export interface HurtResult {
  part: PartName;
  blocked?: boolean; // 변환으로 굳은 부위가 막았다
  lost: boolean; // 팔다리를 잃었다
  dead: boolean; // 머리나 몸통이 0이 되었다
}

/** 몸에 dmg만큼 상처를 준다. 맞는 부위는 가중치에 따라 무작위로 고른다 */
export function hurt(body: Body, dmg: number): HurtResult {
  const alive = PARTS.filter((p) => body[p[0]].hp > 0);
  const tot = alive.reduce((s, p) => s + p[2], 0);
  let r = eventRandom() * tot;
  let part = alive[0][0];
  for (const p of alive) {
    if ((r -= p[2]) < 0) {
      part = p[0];
      break;
    }
  }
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
