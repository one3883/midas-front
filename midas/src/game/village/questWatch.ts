// 토벌대의 싸움을 구경할 수 있는가, 지금 시각까지 얼마나 벌어졌는가 (docs/quest-board-party.md "길에서 만나면").
//
// - 승패는 도착할 때 이미 정해져 PartyTrip.fight에 적혀 있다. 여기서는 그 판을 다시 돌려 사건만 꺼낸다. 세계는 하나도 바꾸지 않는다.
// - 아직 벌어지지 않은 일은 넘기지 않는다. 한 방과 결말은 메이브가 빛나기 시작한 뒤에야 나온다.
// - 화면은 ui/fightWatch.ts, 자리에 들어서면 저절로 열리고(2026-12-28 사용자 결정) 단추(ui/hud.ts drawSelection)로도 연다.
import type { BattleEvent, Outcome } from '../battle-dd/engine';
import { G } from '../core/state';
import type { Foe, Npc, PartyFight, PartyTrip } from '../core/types';
import { epass, I, W } from '../map/map';
import { D4 } from '../map/path';
import { POSTS } from '../map/southwestPosts';
import { P } from '../player/player';
import { FOREST_KING_ANCHOR } from '../units/forestKing';
import { postCells } from '../units/postZones';
import { inPartyFight, partyFightNow } from '../units/questFight';
import { awareOf } from './awareness';
import { replayQuestFight, type FoughtOut } from './questBattle';
import { playerCleared } from './questBoard';
import { BLAST_GATHER } from './questParty';

/** 다시 돌린 판. 카드를 그릴 때마다 돌리지 않게 fight마다 한 번만 돌려 둔다 (저장하지 않는다) */
const replays = new WeakMap<PartyFight, { out: FoughtOut | null }>();
function replayOf(trip: PartyTrip): FoughtOut | null {
  if (!trip.fight) return null;
  let r = replays.get(trip.fight);
  if (!r) replays.set(trip.fight, r = { out: replayQuestFight(trip.id, trip.fight) });
  return r.out;
}

/** 지금 구경할 수 있는 싸움. 주인공이 자리를 먼저 비웠으면 허탕이라 볼 싸움이 없다 */
export function watchField(): PartyTrip | null {
  if (P.gone || P.spectator) return null;
  const trip = partyFightNow();
  return trip && !playerCleared(trip.id, trip.day) && replayOf(trip) ? trip : null;
}
/** 고른 상대의 싸움을 지금 구경할 수 있으면 그 토벌 */
export function watchableTrip(u: Npc | Foe): PartyTrip | null {
  if (awareOf(u.x, u.y, 'sight') !== 'seen') return null;
  const trip = watchField();
  return trip && inPartyFight(u, trip) ? trip : null;
}

/** 싸움 자리의 칸: 적의 구역과 네 사람이 서는 칸에서 AROUND걸음 안. 들어서면 구경이 열리고(ui/fightWatch.ts) 바닥에 테두리가 보인다(render/fightMark.ts) */
const AROUND = 2;
const areas = new WeakMap<PartyTrip, ReadonlySet<number>>();
export function fightArea(trip: PartyTrip): ReadonlySet<number> {
  let area = areas.get(trip);
  if (area) return area;
  const post = POSTS.find((p) => p.id === trip.id);
  let edge = [...(post ? postCells(post) : [I(...FOREST_KING_ANCHOR)]), ...trip.spots.map(([x, y]) => I(x, y))];
  const seen = new Set(edge);
  for (let k = 0; k < AROUND; k++) {
    const next: number[] = [];
    for (const i of edge) for (const [dx, dy] of D4) {
      const x = (i % W) + dx, y = Math.floor(i / W) + dy;
      if (epass(x, y) && !seen.has(I(x, y))) { seen.add(I(x, y)); next.push(I(x, y)); }
    }
    edge = next;
  }
  areas.set(trip, area = seen);
  return area;
}

/**
 * 미리 보이면 안 되는 라운드: 한 방이 터진 라운드, 못 쏜 판이면 끝난 라운드.
 * fight.firedRound는 쏘고 차례가 넘어간 뒤에 적혀 하나 클 수 있으므로 사건에서 읽는다
 */
export const climaxOf = (events: readonly BattleEvent[]) =>
  (events.find((e) => e.t === 'strike' && e.skill === 'blast') ?? events[events.length - 1]).snap.round;

/** 그날 t분째까지 벌어진 라운드. 메이브가 빛나기 시작했으면 끝까지(Infinity), 한 방이 첫 라운드면 마주 서 있을 뿐이다(0) */
export function roundsBy(trip: Pick<PartyTrip, 'arrive' | 'back'>, climax: number, t: number): number {
  const glow = trip.back - BLAST_GATHER;
  if (t >= glow) return Infinity;
  const before = climax - 1;
  const p = Math.max(0, (t - trip.arrive) / (glow - trip.arrive));
  return Math.min(before, 1 + Math.floor(p * before));
}

/** 그 라운드가 끝날 때까지의 사건 */
export function eventsBy(events: readonly BattleEvent[], rounds: number): BattleEvent[] {
  if (rounds === Infinity) return [...events];
  // 0라운드: 1라운드가 열리며 마주 선 모습까지만
  if (rounds < 1) return events.slice(0, events.findIndex((e) => e.t === 'round') + 1);
  const next = events.findIndex((e) => e.snap.round > rounds);
  return events.slice(0, next < 0 ? events.length : next);
}

export interface WatchShow { rounds: number; events: BattleEvent[]; /** 끝까지 봤을 때의 결말. 아직 싸우는 중이면 null */ end: Outcome | null }
export function watchShow(trip: PartyTrip, t = G.mins % 1440): WatchShow | null {
  const out = replayOf(trip);
  if (!out) return null;
  const rounds = roundsBy(trip, climaxOf(out.events), t);
  return { rounds, events: eventsBy(out.events, rounds), end: rounds === Infinity ? out.outcome ?? 'fled' : null };
}
