// 인연, 욕구 단계, 성향 설명.
// 재질은 사회가 그 사람을 대하는 방식을 정하고, 성향·욕구는 그 사람이 어떻게 움직일지를 정한다.

import { G } from '../core/state';
import type { Npc, TraitName } from '../core/types';
import { family } from './people';

export const FRIEND_BOND = 30;

/** 인연 수치를 말로 */
export function bondLabel(b?: number): string {
  b = b || 0;
  return b < 0 ? '원수' : b < 10 ? '남' : b < FRIEND_BOND ? '아는 사이' : b < 60 ? '친한 사이' : '가까운 사람';
}

/** 인연이 바뀐 뒤에 부른다 (village/gifts.ts가 친해진 사람의 취향을 적는다) */
export const bondHook: { changed?: (n: Npc) => void } = {};

/** 인연을 v만큼 바꾼다 (-50 ~ 100) */
export function addBond(n: Npc, v: number) {
  n.bond = Math.max(-50, Math.min(100, (n.bond || 0) + v));
  bondHook.changed?.(n);
}

// ───────── 5대 욕구 ─────────
export const NEEDS = ['생존', '안전', '소속', '존중', '자아실현'];
export const NEED_D = ['먹을 것이 먼저다', '밤을 무사히 넘기는 게 먼저다', '곁에 누가 있었으면 한다', '인정받고 싶어 한다', '자기가 무엇이 될 수 있는지 궁금해한다'];

/**
 * 이 사람이 지금 어느 욕구 단계에 머무는지 (0 ~ 4).
 * 아래 단계가 채워지지 않으면 위 단계로 못 간다: 굶으면 생존, 밤이 무서우면 안전…
 */
export function needStage(n: Npc): number {
  const h = n.home;
  if (h && h.hunger >= 2) return 0;
  if (h && (h.noStone || (n.scaredUntil || 0) > G.mins)) return 1;
  if (h && !h.visitor && family(h).length <= 1 && n.tr.의리 > 50) return 2;
  if (n.tr.야망 > 60) return 3;
  return 4;
}

export const TRAIT_LABEL: Record<TraitName, string> = {
  연방신뢰: '연방에 대한 신뢰',
  인정: '인정',
  자기보호: '자기보호',
  야망: '야망',
  의리: '의리',
  사교성: '사교성',
};

// ───────── 성향 설명 ─────────
const TRAIT_TXT: Record<TraitName, [string, string]> = {
  연방신뢰: ['연방의 설명을 의심한다', '연방의 설명과 지시를 깊이 믿는다'],
  인정: ['남의 처지엔 선을 긋는다', '어려운 처지를 보면 도우려 한다'],
  자기보호: ['자기 위험을 크게 재지 않는다', '자기 몸과 생계 위험을 먼저 따진다'],
  야망: ['주어진 자리에 만족한다', '더 높은 자리와 기회를 좇는다'],
  의리: ['맺은 인연에도 거리를 둔다', '맺은 인연엔 손해를 감수한다'],
  사교성: ['익숙한 사람 곁에서 조용히 쉰다', '먼저 다가가 사람들과 어울린다'],
};

/** 성향 중 아주 낮거나(25 미만) 아주 높은(75 초과) 것만 골라 말로 */
export function traitText(n: Npc): string {
  const a: string[] = [];
  for (const k in n.tr) {
    const key = k as TraitName;
    const v = n.tr[key];
    if (v < 25) a.push(TRAIT_TXT[key][0]);
    else if (v > 75) a.push(TRAIT_TXT[key][1]);
  }
  return a.length ? a.join(', ') : '특별히 눈에 띄는 데 없는 사람';
}
