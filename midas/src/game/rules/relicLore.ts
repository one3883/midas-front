// 주민과 적이 지닌 유물의 설명. 글은 data/lore/relics.json, 그림은 art/relics/<유물 id>.webp.
// 기존 유물은 Npc.item, 식구로 만든 유물은 가구 유물의 소유권을 읽는다.

import book from '../../../data/lore/relics.json';
import { G } from '../core/state';
import type { Foe, Npc } from '../core/types';

export interface RelicLore { id: string; name: string; grade: string; line: string; cost: string; tale: string }
export const RELIC_LORE: readonly RelicLore[] = Object.entries(book).map(([id, r]) => ({ id, ...r }));

/** 이 사람이 지닌 유물들 */
export function relicsOf(who: Npc | Foe): RelicLore[] {
  if ('kind' in who) return who.kind === 'wandbandit' ? RELIC_LORE.filter((r) => r.id === 'wand') : [];
  const familiar = RELIC_LORE.filter((r) => r.name === who.item);
  const held = G.familyRelics.find((r) => r.state.kind === 'held' && r.state.holderId === who.id);
  if (!held) return familiar;
  const [id, name] = {
    sword: ['greatsword', '[임시] 검'],
    shield: ['plateShield', '[임시] 방패'],
    bow: ['bow', '[임시] 활'],
  }[held.form];
  return [...familiar, { id, name, grade: held.grade, line: held.asleep ? '[임시] 힘을 다 쓰고 잠들었다.' : '', cost: '', tale: '' }];
}
export const relicLines = (r: RelicLore): string[] => [
  ...(r.line ? [r.line] : []),
  ...(r.cost ? [`[대가·약점] ${r.cost}`] : []),
  ...(r.tale ? [`[이야기] ${r.tale}`] : []),
];
