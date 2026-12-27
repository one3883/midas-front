// 주민과 적이 지닌 유물의 설명. 글은 data/lore/relics.json, 그림은 art/relics/<유물 id>.webp.
// 주민의 유물은 Npc.item에 이름으로 적혀 있다. 이 자료에 있는 이름만 유물로 친다.

import book from '../../../data/lore/relics.json';
import type { Foe, Npc } from '../core/types';

export interface RelicLore { id: string; name: string; grade: string; line: string; cost: string; tale: string }
export const RELIC_LORE: readonly RelicLore[] = Object.entries(book).map(([id, r]) => ({ id, ...r }));

/** 이 사람이 지닌 유물들 */
export function relicsOf(who: Npc | Foe): RelicLore[] {
  if ('kind' in who) return who.kind === 'wandbandit' ? RELIC_LORE.filter((r) => r.id === 'wand') : [];
  return RELIC_LORE.filter((r) => r.name === who.item);
}
export const relicLines = (r: RelicLore): string[] => [r.line, `[대가·약점] ${r.cost}`, `[이야기] ${r.tale}`];
