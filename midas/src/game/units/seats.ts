// 여관 손님 자리: 홀 탁자 양옆 의자에 앉아 탁자 건너편 사람과 마주본다.
// 의자 자리는 map/map.ts INN_CHAIRS(자료는 roomPlan.ts INN_SEATS)에 있다. 의자 옆 탁자 쪽이 바라볼 쪽이고, 탁자 너머 의자가 건너편 자리다.
// units/schedule.ts resolve가 손님(key tavern·eve)의 목적지를 여기서 고르고, units/npcAI.ts가 앉아 있는 동안 탁자 쪽을 보게 한다.
// 원본 그림에 앉는 동작이 없어, render/render.ts가 isSeated인 사람의 다리를 잘라 의자 위에 윗몸만 얹는다(render/sprites.ts SIT_CUT).

import { G } from '../core/state';
import type { Npc, Pos } from '../core/types';
import { INN_CHAIRS, innH } from '../map/map';
import { P, pMonster } from '../player/player';
import { atSupperChair } from '../village/supper';

/** 여관 의자 하나: 앉는 칸, 바라볼 쪽(탁자 쪽), 탁자 건너편 의자 칸 */
export interface Seat { pos: Pos; face: Pos; across: Pos }

/** 여관 홀의 의자 목록 (방 기준 표를 여관 방 자리에 옮긴다) */
export function innSeats(): Seat[] {
  const w = innH.warp;
  if (!w) return [];
  return INN_CHAIRS.map(([x, y, dx, gap]) => ({
    pos: [w.x + x, w.y + y] as Pos,
    face: [dx, 0] as Pos,
    across: [w.x + x + gap * dx, w.y + y] as Pos,
  }));
}

/** 여관에 온 손님인가 (여관 일가는 홀을 돌며 일하므로 앉지 않는다) */
export const isInnGuest = (n: Npc) => n.plan?.zone === 'inn' && (n.key === 'tavern' || n.key === 'eve');

/** 이 칸이 여관 의자면 그 자리 */
export function seatAt(x: number, y: number): Seat | undefined {
  return innSeats().find((s) => s.pos[0] === x && s.pos[1] === y);
}

/** 의자에 앉아 있는가: 여관 손님이나 집에서 저녁을 먹는 식구가 의자 칸에 닿아 멈췄다. 그림(render/render.ts)이 매 프레임 묻으므로 읽기만 한다 */
export const isSeated = (n: Npc) => (isInnGuest(n) && !n.path?.length && !!seatAt(n.x, n.y)) || atSupperChair(n);

/** 주인공이 앉은 여관 의자. 의자 칸에 서면 앉은 것이다 (뒤틀린 몸이거나 누군가를 업고 있으면 앉지 못한다) */
export const playerSeat = (): Seat | undefined =>
  !P || P.gone || G.dead || pMonster() || P.carryCorpse !== undefined || P.carryDowned !== undefined ? undefined : seatAt(P.x, P.y);

const same = (a: Pos | null | undefined, x: number, y: number) => !!a && a[0] === x && a[1] === y;

/**
 * 손님이 앉을 자리 후보. 이미 앉아 있으면 그 자리 하나.
 * 친한 사람(관계 20 이상)이 앉은 탁자의 건너편 → 누군가 앉은 탁자의 건너편 → 빈 의자 순. 빈 의자가 없으면 빈 목록.
 * 하나를 고르는 일은 부르는 쪽(schedule.ts resolve)이 원래처럼 pick 한 번으로 한다 (난수 호출 수를 지킨다)
 */
export function innSeatChoices(n: Npc, others: readonly Npc[]): Pos[] {
  const seats = innSeats();
  const here = seats.find((s) => same(s.pos, n.x, n.y));
  if (here) return [here.pos];
  const holder = (x: number, y: number) => others.find((o) => o !== n && (same(o.anchor, x, y) || (o.x === x && o.y === y)));
  const mine = playerSeat()?.pos; // 주인공이 앉은 자리는 비켜 고른다
  const free = seats.filter((s) => !holder(s.pos[0], s.pos[1]) && !same(mine, s.pos[0], s.pos[1]));
  if (!free.length) return [];
  const facing = free.filter((s) => holder(s.across[0], s.across[1]));
  const friendly = facing.filter((s) => {
    const o = holder(s.across[0], s.across[1])!;
    return (n.life?.rels?.[o.id]?.score ?? 0) >= 20;
  });
  const best = friendly.length ? friendly : facing.length ? facing : free;
  return best.map((s) => s.pos);
}
