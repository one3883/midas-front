// 관전 모드에서 고른 사람을 연대기와 잇는다. 큰일이 날 때마다 화면에 글을 띄우던 알림은 없앴다 (2026-12-28 사용자 결정).

import type { Foe, Npc } from '../core/types';
import { isFoeUnit } from '../units/awareness';
import { allChronicle } from '../village/chronicleStore';

/** 연대기에서 이 사람을 찾는 번호 (뒤틀린 이는 사람이었을 때의 번호). 얽힌 일이 하나도 없으면 undefined */
export function chronicleIdOf(u: Npc | Foe): number | undefined {
  if (!isFoeUnit(u)) return allChronicle().some((e) => e.who.includes(u.id)) ? u.id : undefined;
  return u.origin ? allChronicle().findLast((e) => e.kind === 'twist' && e.vars?.actor === u.origin)?.who[0] : undefined;
}
