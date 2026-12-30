// 광장·장터와 여관에서 악기를 연주하는 사람을 고른다. 자리에 앉지 못하고, 이야기 상대도 없이 서서 쉬는 사람만 연주한다.
// 그림만 바꾼다: 세계 상태를 고치지 않고, 고르기는 사람 번호와 날짜로만 한다 (세계 난수를 쓰지 않는다). 소리는 없다.
// 한 번 연주를 시작한 사람은 쉬는 동안 계속한다. 그래서 누가 새로 와도 연주자가 바뀌지 않는다. 화면이 기억하는 것이라 저장하지 않는다.

import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc } from '../core/types';
import { bidA, I } from '../map/map';
import { cheb } from '../map/path';
import { P } from '../player/player';
import { dialogOpen } from '../ui/choice';
import { isDowned } from '../units/body';
import { chatPartner } from '../units/chat';
import { isInnGuest, isOutResting, isSeated } from '../units/seats';
import { playerRemarkFacing } from '../units/speech';
import { dishHeldBy } from '../village/dishes';
import { type Feeling, feelingOf } from './feelings';
import { manaOn } from './mana';
import type { ActName } from './manaCells';
import { npcMoodOf, personSprite } from './sprites';

export type Venue = 'out' | 'inn';
/** 한곳에서 함께 연주하는 사람 수의 위쪽 끝 (2026-12-30 사용자 결정) */
export const BAND_MAX: Readonly<Record<Venue, number>> = { out: 3, inn: 2 };
const INSTRUMENTS: readonly ActName[] = ['lute', 'flute', 'drum', 'sing'];
/** 이 사람의 악기. 평생 하나다 */
export const instrumentOf = (id: number): ActName => INSTRUMENTS[Math.floor(hash01(id, 0, 971) * INSTRUMENTS.length)];
/** 연주를 들으며 구경하는 거리 (칸) */
const EARSHOT = 6;

const venueOf = (n: Npc): Venue | undefined => (isInnGuest(n) ? 'inn' : isOutResting(n) && bidA[I(n.x, n.y)] < 0 ? 'out' : undefined);
/** 슬프거나 다치거나 겁먹은 사람은 연주하지 않는다 */
const LIGHT = new Set<Feeling | null>([null, 'cheerful', 'tavern', 'love']);

/** 주인공이 곁에서 말을 걸고 있는가 */
const spokenTo = (n: Npc) => dialogOpen() && G.sel === n && !P.gone && cheb(n, P) <= 2;

/** 서서 쉬는 중이라 연주하거나 구경할 수 있는가 */
export function standsIdle(n: Npc, now: number): boolean {
  if (n.path?.length || n.carry || n.carriedBy !== undefined || !venueOf(n) || isDowned(n.body)) return false;
  if (isSeated(n) || chatPartner(n) || spokenTo(n) || playerRemarkFacing(n, P, G.mins) || dishHeldBy(n.id)) return false;
  return LIGHT.has(feelingOf(npcMoodOf(n, G.mins, now), n, G.mins));
}

/** 영주·상인·점술사처럼 전용 그림을 쓰는 사람은 악기를 든 그림이 없다. 듣기만 한다 */
const hasInstrument = (n: Npc) => {
  if (!manaOn) return true;
  const look = personSprite(n)?.doll?.look;
  return !look || !('folk' in look);
};

/** 하던 사람은 그대로 두고, 빈자리는 그날의 차례대로 채운다 */
export function pickBand(before: readonly Npc[], ready: readonly Npc[], max: number, day: number): Npc[] {
  const stay = before.filter((n) => ready.includes(n)).slice(0, max);
  const rest = ready.filter((n) => !stay.includes(n)).sort((a, b) => hash01(a.id, day, 977) - hash01(b.id, day, 977) || a.id - b.id);
  return [...stay, ...rest.slice(0, max - stay.length)];
}

const bands: Record<Venue, Npc[]> = { out: [], inn: [] };
let pickedAt = -1, pickedFrom: readonly Npc[] | undefined;
function band(venue: Venue, now: number): readonly Npc[] {
  if (pickedAt !== G.mins || pickedFrom !== G.npcs) {
    pickedAt = G.mins;
    pickedFrom = G.npcs;
    const ready = G.npcs.filter((n) => standsIdle(n, now) && hasInstrument(n));
    for (const v of ['out', 'inn'] as const) bands[v] = pickBand(bands[v], ready.filter((n) => venueOf(n) === v), BAND_MAX[v], dayOf());
  }
  return bands[venue];
}

/** 이 사람이 지금 하는 일: 연주할 악기, 듣고 있는 연주자, 말을 건 주인공 돌아보기. 모두 아니면 null */
export function musicOf(n: Npc, now: number): { play: ActName } | { hear: Npc } | { turn: true } | null {
  const venue = venueOf(n);
  if (venue && !n.path?.length && !isSeated(n) && spokenTo(n)) return { turn: true };
  if (!venue || !standsIdle(n, now)) return null;
  const players = band(venue, now);
  if (players.includes(n)) return { play: instrumentOf(n.id) };
  const near = players.filter((m) => cheb(m, n) <= EARSHOT && standsIdle(m, now)).sort((a, b) => cheb(a, n) - cheb(b, n))[0];
  return near ? { hear: near } : null;
}
