// 토벌대 세 사람과 의뢰 자리의 적이 지도 위에서 싸우는 모습 (docs/quest-board-party.md "길에서 만나면").
//
//   - 적은 주인공이 가까이 있을 때만 세계에 있다(village/southwestPosts.ts). 그래서 싸움도 그때만 보인다.
//   - 결과는 도착할 때 고정된 시드로 실제로 싸워 정해지고 돌아설 때 반영된다(village/questBattle.ts·questTrip.ts). 여기서는 아무도 다치지 않고 우연도 쓰지 않는다: 보든 안 보든 결과가 같다.
//   - 견습·물·꾀가 달려들고 폭발은 뒤에 남는다. 폭발이 빛나기 시작하면 셋은 물러난다.
import { startFieldHit, startFieldSwing } from '../combat/effects';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Foe, Npc, PartyTrip, Plan } from '../core/types';
import { I, W, epass } from '../map/map';
import { bfs, canStep, cheb } from '../map/path';
import { P } from '../player/player';
import { playSfx } from '../ui/sfx';
import { BLAST_GATHER, PARTY_ROLES, tripToday } from '../village/questParty';
import { isDowned } from './body';
import { inZone } from './postZones';

/** 의뢰 자리에서 이만큼 안에 와 있어야 싸우는 사람으로 친다 */
const AT_FIELD = 20;
const questIdOf = (f: Pick<Foe, 'post' | 'forestKing'>) => f.post ?? (f.forestKing ? 'forestKing' : undefined);
/** 오늘 이 자리에서 싸우는 중인 토벌 (아직 결과가 없다) */
const fightAt = (id: string | undefined) => {
  const trip = tripToday(), t = G.mins % 1440;
  return id !== undefined && trip?.id === id && !trip.rim && !trip.result && t >= trip.arrive ? trip : null;
};
const fighters = () => {
  const spot = tripToday()?.spots[0];
  return spot ? G.npcs.filter((n) => n.partyRole && n.partyRole !== 'blast' && n.key === 'questFight' && !isDowned(n.body) && cheb(n, { x: spot[0], y: spot[1] }) <= AT_FIELD) : [];
};

/** 토벌대와 맞붙은 적인가. 그동안은 주인공을 돌아보지 않고 주인공도 끼어들지 못한다 */
export const partyFights = (f: Pick<Foe, 'post' | 'forestKing'>) => !!fightAt(questIdOf(f)) && fighters().length > 0;
/** 보든 안 보든 지금 토벌대가 이 자리에서 싸우는 중인가 (시간당 회복을 멈추는 기준) */
export const partyFighting = (f: Pick<Foe, 'post' | 'forestKing'>) => !!fightAt(questIdOf(f));

/** 네 사람이 자리에 닿아 지금 맞붙어 있는 토벌 (village/questWatch.ts) */
export const partyFightNow = (): PartyTrip | null => (fighters().length ? fightAt(tripToday()?.id) : null);
/** 고른 사람이나 적이 그 토벌에 끼어 있나 */
export const inPartyFight = (u: Npc | Foe, trip: PartyTrip) => ('kind' in u ? questIdOf(u) === trip.id
  : !!u.partyRole && u.key === 'questFight' && !isDowned(u.body) && cheb(u, { x: trip.spots[0][0], y: trip.spots[0][1] }) <= AT_FIELD);

/** 한 번 친다 (그림과 소리뿐) */
function blow(a: Npc | Foe, t: Npc | Foe, k: number) {
  a.facing = [Math.sign(t.x - a.x), Math.sign(t.y - a.y)];
  if (G.monthRun || hash01(G.tick, k, 5303) > 0.55) return;
  startFieldSwing(a, t);
  startFieldHit(t);
  if (!P.gone && cheb(P, t) <= 12) playSfx(hash01(G.tick, k, 5309) < 0.5 ? 'hit_blunt' : 'hit_slash');
}

/** 이 칸에서 적과 맞닿나. 바위 모서리 너머로는 붙어 있어도 닿지 않는다 */
const touches = (f: Foe, at: { x: number; y: number }) => cheb(f, at) <= 1 && (f.x !== at.x || f.y !== at.y) && canStep(at.x, at.y, f.x, f.y);
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** 적 하나와 맞닿은 빈 칸으로 가는 다음 걸음. 이미 그런 칸이면 -1. 아직 멀거나 둘러설 자리가 없으면 null */
function nextToFoe(n: Npc, foes: readonly Foe[]): number | null {
  const taken = new Set([...G.npcs, ...G.foes, ...(P.gone ? [] : [P])].filter((u) => u !== n && cheb(u, n) <= AT_FIELD).map((u) => I(u.x, u.y)));
  const from = new Map([[I(n.x, n.y), -1]]);
  for (const i of from.keys()) {
    const x = i % W, y = Math.floor(i / W);
    if (!taken.has(i) && foes.some((f) => touches(f, { x, y }))) return firstStep(from, i);
    if (from.size > 500) break;
    for (const [dx, dy] of D4) {
      const j = I(x + dx, y + dy);
      if (!from.has(j) && epass(x + dx, y + dy) && !G.foes.some((f) => f.x === x + dx && f.y === y + dy)) from.set(j, i);
    }
  }
  return null;
}
function firstStep(from: ReadonlyMap<number, number>, to: number): number {
  let at = to, back = from.get(to)!;
  if (back < 0) return -1; // 지금 선 칸
  while (from.get(back)! >= 0) { at = back; back = from.get(back)!; }
  return at;
}

/** 싸우는 자리에 온 세 사람의 한 턴 (units/npcAI.ts). 했으면 true. 상대가 없거나 끼어들 자리가 없거나 물러날 때면 보통 일과대로 제 칸에 선다 */
export function partyFightTurn(n: Npc, p: Plan, step: (n: Npc, c: number) => void): boolean {
  const trip = tripToday(), k = n.partyRole ? PARTY_ROLES.indexOf(n.partyRole) : 0;
  if (!trip || k < 1 || !fightAt(trip.id)) return false;
  const [sx, sy] = trip.spots[k];
  if (cheb(n, { x: sx, y: sy }) > AT_FIELD) return false; // 아직 오는 길
  const foes = G.mins % 1440 < trip.back - BLAST_GATHER ? G.foes.filter((f) => questIdOf(f) === trip.id && f.hp > 0 && !f.sleep) : [];
  const next = foes.length ? nextToFoe(n, foes) : null;
  if (next === null) {
    if (!n.path.length && (n.x !== sx || n.y !== sy)) n.key = null; // 일과가 제 칸으로 다시 길을 잡는다
    return false;
  }
  Object.assign(n, { key: 'questFight', label: p.label, plan: p });
  n.path.length = 0;
  if (next >= 0) {
    step(n, next);
    n.path.length = 0; // 막혀서 기다릴 때 되돌려 둔 칸. 적이 움직이므로 다음 턴에 새로 잡는다
    return true;
  }
  const near = foes.filter((f) => touches(f, n));
  if (near.length) blow(n, near[k % near.length], k);
  return true;
}

/** 맞붙은 적의 한 턴. ok = 이 적이 밟아도 되는 칸. 우두머리와 문지기(still)는 제자리에서 친다 */
export function foeFightTurn(f: Foe, still: boolean, ok: (x: number, y: number) => boolean = epass) {
  const t = fighters().sort((a, b) => Number(touches(f, b)) - Number(touches(f, a)) || cheb(a, f) - cheb(b, f) || a.id - b.id)[0];
  if (!t) return;
  if (touches(f, t)) return blow(f, t, 10 + (f.slot ?? 0));
  f.facing = [Math.sign(t.x - f.x), Math.sign(t.y - f.y)];
  if (still || cheb(f, t) > f.sight || (f.post && !inZone(f, t.x, t.y))) return; // 들어오기 전에는 제자리에서 기다린다 (좁은 어귀를 막아서지 않는다)
  const next = bfs(f.x, f.y, t.x, t.y, ok)?.[0];
  if (next === undefined) return;
  const [x, y] = [next % W, Math.floor(next / W)];
  if ((x === P.x && y === P.y) || G.foes.some((o) => o !== f && o.x === x && o.y === y) || G.npcs.some((o) => o.x === x && o.y === y)) return;
  [f.x, f.y] = [x, y];
}
