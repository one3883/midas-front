import entries from '../../../data/codex/relics.json';
import materials from '../../../data/codex/materials.json';
import { isIdle, TRINKETS, SLOTS, type Trinket } from '../battle-dd/gear';
import type { Fx, Skill } from '../battle-dd/roster';
import { gearText } from '../battle-dd/words';
import { relicAwake, type RelicOwner } from './relicWear';

export const RELIC_ICON_COLS = 32;
const ranks = [1, 2, 3, 4];
const effects: Readonly<Partial<Record<string, Fx>>> = {
  provision: { to: 'it', do: 'healPct', n: 5 },
  bandage: { to: 'it', do: 'cleanse', dot: 'bleed' },
  antivenom: { to: 'it', do: 'cleanse', dot: 'blight' },
  medicinal_herbs: { to: 'it', do: 'cleanseDebuff' },
  torch: { to: 'me', do: 'dark', n: -25 },
  holy_water: { to: 'it', do: 'buff', turns: 3, buff: { bleedRes: 33, blightRes: 33, diseaseRes: 33, debuffRes: 33 } },
  laudanum: { to: 'it', do: 'cleanse', dot: 'dread' },
};

export interface GameRelic {
  id: string;
  name: string;
  grade: string;
  icon: string;
  desc: string;
  lines: { text: string; idle?: boolean }[];
  gear?: Trinket;
  skill?: Skill;
}

const trinkets = new Map(TRINKETS.map((t) => [t.id, t]));
export const UNUSED_TRINKETS = TRINKETS.filter((t) => t.fx.every(isIdle));
export const PARTLY_IDLE = TRINKETS.filter((t) => t.fx.some(isIdle) && !t.fx.every(isIdle));
export const OMITTED_MATERIALS = materials.filter((e) => e.group === '소모품' && !effects[e.id]);
export const GAME_RELICS: readonly GameRelic[] = [
  ...entries.flatMap((e): GameRelic[] => {
    const t = trinkets.get(e.id);
    if (!t || t.fx.every(isIdle)) return [];
    return [{ id: e.id, name: e.name, grade: e.grade, icon: e.icon, desc: e.desc,
      lines: t.fx.map((f) => ({ text: gearText(f).text, idle: isIdle(f) })),
      gear: { ...t, name: e.name, who: '', fx: t.fx.filter((f) => !isIdle(f)) } }];
  }),
  ...materials.flatMap((e): GameRelic[] => {
    const fx = e.group === '소모품' && effects[e.id];
    if (!fx) return [];
    const id = 'use:' + e.id;
    const skill: Skill = {
      id, item: id, name: e.name, launch: ranks, ranks, side: 'self', acc: 0, crit: 0, dmg: 0, limit: 1, fx: [fx],
    };
    return [{ id, name: e.name, grade: '일반', icon: e.icon, desc: e.desc,
      lines: e.effects.slice(0, e.id === 'provision' ? 1 : undefined).map((text) => ({ text })), skill }];
  }),
];
const byId = new Map(GAME_RELICS.map((r) => [r.id, r]));
export const gameRelic = (id: string) => byId.get(id);

interface Carrier extends RelicOwner {
  relicBag?: string[];
  wornRelics?: string[];
  seenRelics?: string[];
}

export function noteRelic(carrier: Carrier, id: string) {
  const seen = carrier.seenRelics ??= [];
  if (!seen.includes(id)) seen.push(id);
}

export function receiveGameRelic(carrier: Carrier, id: string): boolean {
  if (!gameRelic(id) || carrier.relicBag?.includes(id)) return false;
  (carrier.relicBag ??= []).push(id);
  noteRelic(carrier, id);
  return true;
}

export function wearGameRelic(carrier: Carrier, id: string | null, slot: number): boolean {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS) return false;
  const worn = carrier.wornRelics ?? [];
  if (id !== null && (!gameRelic(id)?.gear || !carrier.relicBag?.includes(id) || worn.includes(id))) return false;
  worn[slot] = id ?? '';
  carrier.wornRelics = worn;
  return true;
}

export const battleRelicGear = (carrier: Carrier) => [...new Set(carrier.wornRelics?.slice(0, SLOTS))]
  .flatMap((id) => {
    const gear = carrier.relicBag?.includes(id) && gameRelic(id)?.gear;
    return gear ? [gear] : [];
  });
export const battleRelicSkills = (carrier: Carrier) => (carrier.relicBag ?? []).flatMap((id) => {
  const skill = relicAwake(carrier, id) ? gameRelic(id)?.skill : undefined;
  return skill ? [skill] : [];
});
