// 깊이 아는 이웃: 속사정(세 겹)과 반전을 얹을 사람들의 명단.
//
// 자리는 모두 12개다.
// - 고정 자리 4개: 나중에 직접 정한다. 지금은 비워 둔다 (FIXED_SLOTS).
// - 시뮬레이션 자리 8개: 마을 생활을 시작한 뒤 주인공과 자주 만난 사람부터 채운다.
//
// 고르는 순서
// 1. 인연이 25를 넘은 사람은 그날 자정에 바로 들어온다 (자주 만난 사람이 먼저 깊어진다)
// 2. 14일째 자정에 빈자리가 남으면 점수(인연 + 같은 반 + 이웃집) 순으로 채운다
// 3. 누가 죽거나 떠나 마을에서 사라지면 자정에 자리를 비우고, 다음 후보가 이어받는다
//    털어놓은 속사정은 그 사람의 인물 기록(life)에 남는다. 뒤틀리면 기록이 뒤틀린 자에게 넘어간다
//
// 판마다 같은 마을이면 같은 답이 나오도록 동점은 hash01로 가른다 (Math.random을 쓰지 않는다).

import { G } from '../core/state';
import type { Npc } from '../core/types';
import { hash01 } from '../core/random';
import { P } from '../player/player';

/** 나중에 직접 정할 고정 자리 수. 지금은 비어 있다 */
export const FIXED_SLOTS = 4;
/** 시뮬레이션이 채우는 자리 수 */
export const SIM_SLOTS = 8;
/** 이 인연을 넘으면 기다리지 않고 바로 자리에 들어온다 */
const DIRECT_BOND = 25;
/** 마을 생활을 시작하고 이만큼 지나면 남은 자리를 점수 순으로 채운다 */
const WINDOW_DAYS = 14;

/** 마을 생활(본편)이 시작됐는지: 프롤로그 동안 대본으로 오른 인연은 세지 않는다 */
export function villageLifeStarted(): boolean {
  return (P.story === 'free' || P.story === 'main') && !P.gone;
}

/** 명단에 오를 수 있는 사람인지 */
export function canBeConfidant(n: Npc): boolean {
  if (n.outsider || n.home.visitor) return false;
  return !['현자', '영주', '당주', '학자'].includes(n.job);
}

/** 이 사람이 깊이 아는 이웃인지 */
export function isConfidant(n: Npc): boolean {
  return G.confidants.includes(n.id);
}

/** 후보 점수: 주인공과의 인연 + 같은 반 + 주인공 집과 가까운 집 */
export function confidantScore(n: Npc): number {
  let s = n.bond ?? 0;
  if (n.job === '학생') s += 15;
  if (P.home && n.home !== P.home) {
    const dist = Math.hypot(n.home.door[0] - P.home.door[0], n.home.door[1] - P.home.door[1]);
    s += Math.max(0, 10 - dist / 4);
  }
  return s;
}

/** 자정마다 명단을 정리하고 빈자리를 채운다 (world.ts 자정) */
export function stepConfidantsMidnight(d: number) {
  if (!villageLifeStarted()) return;
  if (G.confidantStart === -2) G.confidantStart = d - WINDOW_DAYS; // 옛 저장: 이미 마을에 오래 산 판이라 바로 채운다
  if (G.confidantStart < 0) G.confidantStart = d;

  // 1) 마을에서 사라진 사람(죽음·떠남·뒤틀림)은 자리를 비운다
  const alive = new Map(G.npcs.map((n) => [n.id, n]));
  G.confidants = G.confidants.filter((id) => alive.has(id));

  const free = SIM_SLOTS - G.confidants.length;
  if (free <= 0) return;

  // 2) 후보를 점수 순으로 줄 세운다. 동점은 hash01로 가른다
  const candidates = G.npcs
    .filter((n) => canBeConfidant(n) && !G.confidants.includes(n.id))
    .map((n) => ({ n, s: confidantScore(n) + hash01(n.id, 97, 13) * 0.5 }))
    .sort((a, b) => b.s - a.s);

  const windowOver = d - G.confidantStart >= WINDOW_DAYS;
  let left = free;
  for (const { n } of candidates) {
    if (left <= 0) break;
    // 14일이 지나기 전에는 인연이 충분히 오른 사람만 바로 들인다
    if (!windowOver && (n.bond ?? 0) < DIRECT_BOND) continue;
    G.confidants.push(n.id);
    left--;
  }
}
