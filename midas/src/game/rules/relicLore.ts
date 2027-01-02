// 주민과 적이 지닌 유물의 설명. 글은 data/lore/relics.json, 그림은 art/relics/<유물 id>.webp.
// 기존 유물은 Npc.item, 유물 무기는 relicArms.ts armsOf가 모은다.

import book from '../../../data/lore/relics.json';
import type { Foe, Npc } from '../core/types';
import { gameRelic } from './gameRelics';
import { armOrigin, armsOf, relicArmName, relicArmStats } from './relicArms';
import { originOf } from './relicOrigin';

export interface RelicLore { id: string; name: string; grade: string; line: string; cost: string; tale: string; /** 어쩌다 생겼나 (relicOrigin.ts) */ origin?: string }
export const RELIC_LORE: readonly RelicLore[] = Object.entries(book).map(([id, r]) => ({ id, ...r }));

/** 이 사람이 지닌 유물들 */
export function relicsOf(who: Npc | Foe): RelicLore[] {
  if ('kind' in who) return who.kind === 'wandbandit' ? RELIC_LORE.filter((r) => r.id === 'wand') : [];
  return [...RELIC_LORE.filter((r) => r.name === who.item), ...(who.relicBag ?? []).flatMap((id): RelicLore[] => {
    const r = gameRelic(id);
    return r ? [{ id, name: r.name, grade: r.grade, line: r.lines.map((l) => l.text).join(' · '), cost: '', tale: r.desc, origin: originOf(id) }] : [];
  }), ...armsOf(who).map((a): RelicLore => ({ id: a.of, name: relicArmName(a), grade: a.grade, line: relicArmStats(a), cost: '', tale: '', origin: armOrigin(a) }))];
}
export const relicLines = (r: RelicLore): string[] => [
  ...(r.line ? [r.line] : []),
  ...(r.cost ? [`[대가·약점] ${r.cost}`] : []),
  ...(r.tale ? [`[이야기] ${r.tale}`] : []),
  ...(r.origin ? [`[내력] ${r.origin}`] : []),
];
