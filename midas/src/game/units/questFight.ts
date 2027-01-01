// 의뢰를 들고 나간 일행(토벌대·철의 기사 일행·주민 파티·라그나)과 의뢰 자리의 적이 지도 위에서 싸우는 모습 (docs/quest-board-party.md "길에서 만나면").
//
//   - 적은 주인공이 가까이 있을 때만 세계에 있다(village/southwestPosts.ts). 그래서 싸움도 그때만 보인다.
//   - 결과는 도착할 때 고정된 시드로 실제로 싸워 정해지고 돌아설 때 반영된다(village/questBattle.ts·questTrip.ts, 토벌대가 아니면 crewTrip.ts). 여기서는 아무도 다치지 않고 우연도 쓰지 않는다: 보든 안 보든 결과가 같다.
//   - 견습·물·꾀가 달려들고 폭발은 뒤에 남는다. 폭발이 빛나기 시작하면 셋은 물러난다. 다른 일행은 모두 달려들고 같은 때에 물러난다.
import { startFieldHit, startFieldSwing } from '../combat/effects';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Foe, KnightTrip, Npc, PartyTrip, Plan } from '../core/types';
import { I, W, epass } from '../map/map';
import { bfs, canStep, cheb } from '../map/path';
import { P } from '../player/player';
import { playSfx } from '../ui/sfx';
import { BLAST_GATHER, PARTY_ROLES, tripToday } from '../village/questParty';
import { fieldTripOf, fieldTrips } from '../village/fieldTrips';
import { isDowned } from './body';
import { inZone } from './postZones';

/** 의뢰 자리에서 이만큼 안에 와 있어야 싸우는 사람으로 친다 */
const AT_FIELD = 20;
const questIdOf = (f: Pick<Foe, 'post' | 'forestKing'>) => f.post ?? (f.forestKing ? 'forestKing' : undefined);
/** 의뢰를 들고 나간 한 무리. crew가 있으면 토벌대가 아닌 일행이다 */
export type FieldTrip = PartyTrip | KnightTrip;
const crewOf = (trip: FieldTrip) => ('crew' in trip ? trip : null);
/** 지금 맞붙어 있나 (아직 결과가 없다). 토벌대가 아닌 일행은 온 사람끼리 판을 치른 뒤부터다 */
const isOn = (trip: FieldTrip) => !trip.result && G.mins % 1440 >= trip.arrive && (crewOf(trip) ? !!trip.fight : !(trip as PartyTrip).rim);
/** 오늘 이 자리에서 싸우는 중인 무리 */
const fightAt = (id: string | undefined): FieldTrip | null => {
  if (id === undefined) return null;
  const party = tripToday();
  return (party?.id === id && isOn(party) ? party : fieldTrips().find((t) => t.id === id && isOn(t))) ?? null;
};
/** 지금 하는 일. 물러나며 길을 다시 잡으려고 key를 비운 사이(그 턴에 이야기를 나누면 빈 채로 남는다)에는 하던 일로 본다 */
const doing = (n: Npc) => n.key ?? n.plan?.key;
/** 그 무리에서 싸우는 자리에 와 있는 사람 */
const here = (n: Npc, trip: FieldTrip) => {
  const crew = crewOf(trip);
  return (crew ? doing(n) === 'bondFight' && !!crew.fight?.crew.some((c) => c.id === n.id) : !!n.partyRole && doing(n) === 'questFight')
    && !isDowned(n.body) && cheb(n, { x: trip.spots[0][0], y: trip.spots[0][1] }) <= AT_FIELD;
};
/** 달려들어 치는 사람. 메이브는 뒤에 남는다 */
const fighters = (trip: FieldTrip | null) => (trip ? G.npcs.filter((n) => n.partyRole !== 'blast' && here(n, trip)) : []);

/** 의뢰 나온 일행과 맞붙은 적인가. 그동안은 주인공을 돌아보지 않고 주인공도 끼어들지 못한다 */
export const partyFights = (f: Pick<Foe, 'post' | 'forestKing'>) => fighters(fightAt(questIdOf(f))).length > 0;
/** 보든 안 보든 지금 토벌대가 이 자리에서 싸우는 중인가 (시간당 회복을 멈추는 기준) */
export const partyFighting = (f: Pick<Foe, 'post' | 'forestKing'>) => { const trip = tripToday(); return !!trip && trip.id === questIdOf(f) && isOn(trip); };

/** 자리에 닿아 지금 맞붙어 있는 무리들 (village/questWatch.ts) */
export const fightsNow = (): FieldTrip[] => [tripToday(), ...fieldTrips()].filter((t): t is FieldTrip => !!t && isOn(t) && fighters(t).length > 0);
/** 고른 사람이나 적이 그 싸움에 끼어 있나 */
export const inPartyFight = (u: Npc | Foe, trip: FieldTrip) => ('kind' in u ? questIdOf(u) === trip.id : here(u, trip));
/** 결말이 다 난 뒤 돌아설 때까지, 그 판에서 숨이 끊어질 만큼 다친 사람은 누워 있다. 죽고 사는 일은 돌아설 때 정해진 대로 옮긴다 (village/crewTrip.ts settleTrip) */
export const fallenInFight = (n: Npc): boolean => {
  const trip = doing(n) === 'bondFight' ? fieldTripOf(n) : undefined;
  return !!trip && isOn(trip) && G.mins % 1440 >= trip.back - BLAST_GATHER && trip.fight!.crew.some((c) => c.id === n.id && c.after <= 0);
};

/** 한 번 친다 (그림과 소리뿐) */
function blow(a: Npc | Foe, t: Npc | Foe, k: number) {
  a.facing = [Math.sign(t.x - a.x), Math.sign(t.y - a.y)];
  if (G.monthRun || hash01(G.tick, k, 5303) > 0.55) return;
  startFieldSwing(a, t);
  startFieldHit(t);
  if (!P.gone && cheb(P, t) <= 12) playSfx(hash01(G.tick, k, 5309) < 0.5 ? 'hit_blunt' : 'hit_slash', t);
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

/** 싸우는 자리에 온 사람의 한 턴 (units/npcAI.ts). 했으면 true. 상대가 없거나 끼어들 자리가 없거나 물러날 때면 보통 일과대로 제 칸에 선다 */
export function partyFightTurn(n: Npc, p: Plan, step: (n: Npc, c: number) => void): boolean {
  const crew = p.key === 'bondFight' ? fieldTripOf(n) : undefined, trip = crew ?? tripToday();
  const k = crew ? crew.crew.indexOf(n.id) : n.partyRole ? PARTY_ROLES.indexOf(n.partyRole) : 0;
  if (!trip || !isOn(trip) || (crew ? !crew.fight!.crew.some((c) => c.id === n.id) : k < 1)) return false;
  if (fallenInFight(n)) return true; // 누운 채로 있다
  const [sx, sy] = trip.spots[k];
  if (cheb(n, { x: sx, y: sy }) > AT_FIELD) return false; // 아직 오는 길
  const foes = G.mins % 1440 < trip.back - BLAST_GATHER ? G.foes.filter((f) => questIdOf(f) === trip.id && f.hp > 0 && !f.sleep) : [];
  const next = foes.length ? nextToFoe(n, foes) : null;
  if (next === null) {
    if (!n.path.length && (n.x !== sx || n.y !== sy)) n.key = null; // 일과가 제 칸으로 다시 길을 잡는다
    return false;
  }
  Object.assign(n, { key: p.key, label: p.label, plan: p });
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
  const t = fighters(fightAt(questIdOf(f))).filter((n) => !fallenInFight(n)).sort((a, b) => Number(touches(f, b)) - Number(touches(f, a)) || cheb(a, f) - cheb(b, f) || a.id - b.id)[0];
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
