// 인연, 욕구 단계, 성향 설명.
// 재질은 사회가 그 사람을 대하는 방식을 정하고, 성향·욕구는 그 사람이 어떻게 움직일지를 정한다.

import { G } from '../core/state';
import type { Npc, TraitName } from '../core/types';
import { family } from './people';

/** 인연 수치를 말로 */
export function bondLabel(b?: number): string {
  b = b || 0;
  return b < 0 ? '원수' : b < 10 ? '남' : b < 30 ? '아는 사이' : b < 60 ? '친한 사이' : '가까운 사람';
}

/** 인연을 v만큼 바꾼다 (-50 ~ 100) */
export function addBond(n: Npc, v: number) {
  n.bond = Math.max(-50, Math.min(100, (n.bond || 0) + v));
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
  if (h && !h.visitor && family(h).length <= 1 && n.tr.유대 > 50) return 2;
  if (n.tr.야망 > 60) return 3;
  return 4;
}

// ───────── 성향 설명 ─────────
const TRAIT_TXT: Record<TraitName, [string, string]> = {
  세뇌: ['연방을 의심한다', '연방을 깊이 믿는다'],
  양심: ['명령이면 따른다', '부당한 일을 못 참는다'],
  생존: ['신념을 위해 죽을 수 있다', '살기 위해선 뭐든 한다'],
  야망: ['조용히 사는 데 만족한다', '더 높은 자리를 꿈꾼다'],
  유대: ['혼자 움직인다', '가족과 이웃을 먼저 챙긴다'],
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
