// 주민과 적이 지닌 유물의 설명. 글은 data/lore/relics.json, 그림은 art/relics/<유물 id>.webp.
// 기존 유물은 Npc.item, 식구로 만든 유물은 가구 유물의 소유권을 읽는다.

import book from '../../../data/lore/relics.json';
import { G } from '../core/state';
import type { Foe, Npc } from '../core/types';
import { gameRelic } from './gameRelics';
import { originOf, rawOrigin } from './relicOrigin';

export interface RelicLore { id: string; name: string; grade: string; line: string; cost: string; tale: string; /** 어쩌다 생겼나 (relicOrigin.ts) */ origin?: string }
export const RELIC_LORE: readonly RelicLore[] = Object.entries(book).map(([id, r]) => ({ id, ...r }));

/** 이 사람이 지닌 유물들 */
export function relicsOf(who: Npc | Foe): RelicLore[] {
  if ('kind' in who) return who.kind === 'wandbandit' ? RELIC_LORE.filter((r) => r.id === 'wand') : [];
  const held = G.familyRelics.find((r) => r.state.kind === 'held' && r.state.holderId === who.id);
  const familiar = [...RELIC_LORE.filter((r) => r.name === who.item), ...(who.relicBag ?? []).flatMap((id): RelicLore[] => {
    if (id === held?.relicId) return []; // 아래에서 한 줄로 보인다
    const r = gameRelic(id);
    return r ? [{ id, name: r.name, grade: r.grade, line: r.lines.map((l) => l.text).join(' · '), cost: '', tale: r.desc, origin: originOf(id) }] : [];
  })];
  if (!held) return familiar;
  const [id, name] = {
    sword: ['greatsword', '검'],
    shield: ['plateShield', '방패'],
    bow: ['bow', '활'],
    scythe: ['sickle', '낫'],
  }[held.form];
  const trinket = held.relicId ? gameRelic(held.relicId) : undefined;
  return [...familiar, { id, name: trinket ? `${trinket.name} (${name})` : name, grade: held.grade, line: trinket?.lines.map((l) => l.text).join(' · ') ?? '', cost: '', tale: '', origin: held.relicId ? originOf(held.relicId) : rawOrigin(held) }];
}
export const relicLines = (r: RelicLore): string[] => [
  ...(r.line ? [r.line] : []),
  ...(r.cost ? [`[대가·약점] ${r.cost}`] : []),
  ...(r.tale ? [`[이야기] ${r.tale}`] : []),
  ...(r.origin ? [`[내력] ${r.origin}`] : []),
];
