// 한 방을 쏜 폭발(메이브)을 동료가 들고 다닌다 (docs/quest-board-party.md "네 사람의 하루").
//
//   쏜 뒤부터 다음 날 새벽 5시까지 폭발은 제 발로 걷지 못한다(isSpent). 자리를 옮길 때마다 꾀 → 견습 → 물 순으로 성한 사람이 든다.
//   의뢰 자리 → 여관 의자 → (21시 뒤) 제 침대. 옮길 자리는 지금 시각에서 읽을 뿐, 따로 적어 두는 일정은 없다.
//
// 들고 있는 표시는 쓰러진 사람을 옮길 때와 같은 rescueId·carriedBy를 쓴다. 그래서 그림(머리 위로 들기)과 내려놓기 규칙도 같다.
import { G } from '../core/state';
import type { Npc, Pos, QuestPartyRole } from '../core/types';
import { bidA, clinicH, I, innH, workFloors } from '../map/map';
import { cheb, roadPath } from '../map/path';
import { isDowned } from '../units/body';
import { innSeatChoices, innSeats, playerSeat } from '../units/seats';

/** 쏜 다음 날 이 시각(분)에 다시 걷는다 */
export const SPENT_UNTIL = 5 * 60;
const HOME_TIME = 21 * 60;
const CARRIERS: readonly QuestPartyRole[] = ['wit', 'tank', 'water'];
const member = (role: QuestPartyRole) => G.npcs.find((n) => n.partyRole === role);

/** 한 방을 쏘고 꼼짝 못 하는 폭발인가 */
export const isSpent = (n: Pick<Npc, 'partyRole'>): boolean =>
  n.partyRole === 'blast' && !!G.partyTrip?.fired && G.mins < (G.partyTrip.day + 1) * 1440 + SPENT_UNTIL;

const bedOfBlast = (p: Npc): Pos => {
  const beds = p.home.beds?.length ? p.home.beds : p.home.floors;
  return beds[G.npcs.reduce((k, m) => k + (m.home === p.home && m.id < p.id ? 1 : 0), 0) % beds.length]; // schedule.ts bedOf와 같은 침대
};
const night = () => G.mins >= G.partyTrip!.day * 1440 + HOME_TIME;
export const inOwnBed = (p: Npc) => { const [x, y] = bedOfBlast(p); return p.x === x && p.y === y; };
const settled = (p: Npc) => (night() ? inOwnBed(p) : bidA[I(p.x, p.y)] === innH.id);

const inClinic = (u: { x: number; y: number }) => workFloors(clinicH).some(([x, y]) => x === u.x && y === u.y);

/** 매 턴 (questTripEvents): 옮겨야 하는데 드는 사람이 없으면 한 사람에게 맡긴다. 쓰러진 동료가 있으면 그쪽을 먼저 옮긴다 */
export function carryTurn() {
  const p = member('blast');
  if (!p || !isSpent(p) || isDowned(p.body) || p.carriedBy !== undefined || settled(p) || G.npcs.some((n) => n.rescueId === p.id)) return;
  // 쓰러져 아직 아무도 맡지 않은 토벌대 동료가 있으면 성한 동료는 그쪽을 먼저 옮겨야 한다
  const downedUnassigned = G.npcs.filter((m) => !!m.partyRole && isDowned(m.body) && m.carriedBy === undefined && !inClinic(m) && !G.npcs.some((r) => r.rescueId === m.id));
  const able = CARRIERS.map(member).filter((m): m is Npc => !!m && !isDowned(m.body) && !((m.jailedUntil ?? 0) > G.mins) && m.rescueId === undefined && m.corpse === undefined);
  if (able.length <= downedUnassigned.length) return;
  const n = able.find((m) => bidA[I(m.x, m.y)] === bidA[I(p.x, p.y)]) ?? able[0]; // 먼저 돌아간 사람보다 같은 자리에 있는 사람이 든다
  if (!n) return;
  n.rescueId = p.id;
  n.path = [];
}

/** 앉힐 여관 의자. 모두 누가 맡아 두었으면 아직 아무도 닿지 않은 의자를 먼저 쓴다 (맡은 사람은 제 발로 다른 자리를 찾는다) */
function freeSeat(p: Npc): Pos | undefined {
  const mine = playerSeat()?.pos;
  return innSeatChoices(p, G.npcs)[0] ?? innSeats().map((s) => s.pos).find(([x, y]) => !(mine?.[0] === x && mine[1] === y) && !G.npcs.some((n) => n !== p && n.x === x && n.y === y));
}

function putDown(n: Npc, p: Npc, [x, y]: Pos) {
  p.carriedBy = undefined;
  [p.x, p.y] = [x, y];
  n.rescueId = undefined;
  n.key = null;
  n.path = [];
}

/** 드는 사람의 한 턴. step = 한 걸음 옮기기 (units/npcAI.ts stepTo). 했으면 true */
export function bearTurn(n: Npc, p: Npc, step: (n: Npc, c: number) => void): boolean {
  n.key = 'questBack';
  if (p.carriedBy !== n.id) {
    n.label = `꼼짝 못 하는 ${p.name}에게 간다`;
    if (cheb(n, p) <= 1 && bidA[I(n.x, n.y)] === bidA[I(p.x, p.y)]) {
      p.carriedBy = n.id;
      [p.x, p.y] = [n.x, n.y];
      p.anchor = null;
      n.path = [];
      return true;
    }
    if (!n.path.length) n.path = roadPath(n.x, n.y, p.x, p.y)?.slice(0, -1) ?? [];
  } else {
    n.label = `${p.name}를 머리 위로 들고 ${night() ? '집에 데려다준다' : '여관으로 돌아간다'}`;
    if (!n.path.length) {
      // 여관 의자는 여관에 들어선 뒤에 고른다 (길에서 미리 맡아 두면 그사이 남이 앉는다)
      const inn = bidA[I(n.x, n.y)] === innH.id;
      const to: Pos = night() ? bedOfBlast(p) : (inn && freeSeat(p)) || innH.floors[0];
      p.anchor = night() || inn ? to : null;
      if (cheb(n, { x: to[0], y: to[1] }) <= 1 && bidA[I(n.x, n.y)] === bidA[I(...to)]) { putDown(n, p, to); return true; }
      n.path = roadPath(n.x, n.y, ...to)?.slice(0, -1) ?? [];
      if (!n.path.length) { putDown(n, p, [n.x, n.y]); return true; } // 길이 없으면 그 자리에. 다음 턴에 다시 맡긴다
    }
  }
  if (n.path.length) step(n, n.path.shift()!);
  return true;
}
