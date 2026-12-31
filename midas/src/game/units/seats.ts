// 앉는 자리: 여관 손님은 의자와 술청 걸상에, 광장과 장터에서 쉬는 사람은 대리석 벤치에 앉는다.
// 여관 홀 탁자 양옆 의자에서는 탁자 건너편 사람과 마주본다.
// 벤치는 막힌 소품(map/townProps.ts marbleBenchV)이라, 벤치 옆 칸에 멈춘 사람을 벤치 위로 당겨 그린다(Seat.shift).
// 의자 자리는 map/map.ts INN_CHAIRS(자료는 roomPlan.ts INN_SEATS)에 있다. 의자 옆 탁자 쪽이 바라볼 쪽이고, 탁자 너머 의자가 건너편 자리다.
// units/schedule.ts resolve가 손님(key tavern·eve)의 목적지를 여기서 고르고, units/npcAI.ts가 앉아 있는 동안 탁자 쪽을 보게 한다.
// 원본 그림에 앉는 동작이 없어, render/render.ts가 isSeated인 사람의 다리를 잘라 의자 위에 윗몸만 얹는다(render/sprites.ts SIT_CUT).

import { G } from '../core/state';
import type { Npc, Plan, Pos } from '../core/types';
import { I, INN_CHAIRS, innH, marketT } from '../map/map';
import { INN_BACK_SEATS, INN_BAR_SEATS } from '../map/roomPlan';
import { MARBLE_BENCH_PAIRS } from '../map/townProps';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { atSupperChair } from '../village/supper';
import { ladenWith } from '../player/bodyCarry';

/** 앉는 자리 하나: 앉는 칸, 바라볼 쪽, 탁자 건너편 의자 칸(탁자 양옆 의자만), 음식을 놓을 자리(여관만. render.ts drawFood 좌표), 그림을 옮길 점 [오른쪽, 위] */
export interface Seat { pos: Pos; face: Pos; across?: Pos; plate?: Pos; shift?: readonly [number, number] }

const DOWN: Pos = [0, 1];
const INN: readonly Seat[] = (() => {
  const w = innH.warp;
  if (!w) return [];
  return [
    ...INN_CHAIRS.map(([x, y, dx, gap]): Seat => ({ pos: [w.x + x, w.y + y], face: [dx, 0], across: [w.x + x + gap * dx, w.y + y], plate: [w.x + x + dx, w.y + y] })),
    ...INN_BACK_SEATS.map(([x, y]): Seat => ({ pos: [w.x + x, w.y + y], face: DOWN, plate: [w.x + x + 0.5, w.y + y + 0.75], shift: [8, 0] })),
    ...INN_BAR_SEATS.map(([x, y]): Seat => ({ pos: [w.x + x, w.y + y], face: DOWN, plate: [w.x + x, w.y + y + 2.2] })),
  ];
})();
/** 여관 홀의 자리 목록: 탁자 양옆 의자, 둥근 탁자 뒤 의자, 술청 걸상 */
export const innSeats = (): readonly Seat[] => INN;

/** 두 벤치 사이에서 맨 윗줄과 아랫줄에 서로 마주 앉는다 */
const BENCHES: readonly Seat[] = MARBLE_BENCH_PAIRS.flatMap(([[left, y], [right]]) =>
  [y - 2, y].flatMap((row): Seat[] => [
    { pos: [left + 1, row], face: [1, 0], across: [right - 1, row], shift: [-15, -3] },
    { pos: [right - 1, row], face: [-1, 0], across: [left + 1, row], shift: [15, -3] },
  ]));
/** 광장과 장터의 벤치 자리 */
export const benchSeats = (): readonly Seat[] => BENCHES;
const benchAt = (x: number, y: number) => BENCHES.find((s) => s.pos[0] === x && s.pos[1] === y);
const MARKET = new Set(marketT.map(([x, y]) => I(x, y)));
const inMarket = (s: Seat) => MARKET.has(I(...s.pos));

/** 광장·장터에서 쉬는 일과. 팔거나 나르는 사람과 축제 구경꾼은 앉지 않는다 */
const BENCH_KEYS = new Set(['eve', 'square', 'noon', 'rest', 'idle', 'shopNoon', 'lonerIdle']);
const benchZone = (zone?: string) => zone === 'market' || zone === 'square';
/** 광장이나 장터에서 쉬고 있는가 */
export const isOutResting = (n: Npc) => benchZone(n.plan?.zone) && BENCH_KEYS.has(n.key ?? '');
/** 이 일과면 벤치를 찾는가 (schedule.ts resolve) */
export const wantsBench = (p: Plan) => benchZone(p.zone) && BENCH_KEYS.has(p.key ?? '');

/** 여관에 온 손님인가 (여관 일가는 홀을 돌며 일하므로 앉지 않는다) */
export const isInnGuest = (n: Npc) => n.plan?.zone === 'inn' && (n.key === 'tavern' || n.key === 'eve');

/** 이 칸이 여관 의자면 그 자리 */
export function seatAt(x: number, y: number): Seat | undefined {
  return INN.find((s) => s.pos[0] === x && s.pos[1] === y);
}
/** 여관 손님이나 광장에서 쉬는 사람이 멈춰 앉은 자리 */
export const seatOf = (n: Npc): Seat | undefined =>
  n.path?.length ? undefined : isInnGuest(n) ? seatAt(n.x, n.y) : isOutResting(n) ? benchAt(n.x, n.y) : undefined;

/** 의자에 앉아 있는가: 여관 손님, 벤치에서 쉬는 사람, 집에서 저녁을 먹는 식구가 의자 칸에 닿아 멈췄다. 그림(render/render.ts)이 매 프레임 묻으므로 읽기만 한다 */
export const isSeated = (n: Npc) => !!seatOf(n) || atSupperChair(n);
/** 두 사람이 탁자를 사이에 두고 마주 앉았는가. 긴 탁자는 네 칸 떨어져 있어 거리만으로는 이야기가 되지 않는다 */
export function acrossTable(a: Npc, b: Npc): boolean {
  const far = seatOf(a)?.across;
  return !!far && far[0] === b.x && far[1] === b.y && !!seatOf(b);
}

/** 주인공이 앉은 여관 의자. 의자 칸에 서면 앉은 것이다 (뒤틀린 몸이거나 누군가를 업고 있으면 앉지 못한다) */
export const playerSeat = (): Seat | undefined =>
  !P || P.gone || G.dead || pMonster() || ladenWith() ? undefined : seatAt(P.x, P.y);

/** 자리는 이만큼 가까이 온 사람만 맡는다. 멀리서 걸어오는 사람 몫으로 비워 두면 빈 의자 앞에 사람이 서 있게 된다 */
const CLAIM_RANGE = 12;
/** 이 칸에 있거나, 이 칸을 맡아 가까이 온 다른 사람. 서서 이야기하는 사람은 자리를 맡지 않는다 (이야기가 끝나면 빈자리를 다시 고른다) */
const holderIn = (n: Npc, others: readonly Npc[]) => (x: number, y: number) =>
  others.find((o) => o !== n && ((o.x === x && o.y === y) || (!o.chat && (same(o.anchor, x, y) || o.path?.at(-1) === I(x, y)) && cheb(o, { x, y }) <= CLAIM_RANGE)));
/** 가던 자리에 다른 사람이 먼저 앉았는가. 거의 다 와서 본다 (npcAI.ts가 다른 자리를 찾는다) */
export const seatTaken = (n: Npc, x: number, y: number) =>
  (isInnGuest(n) || isOutResting(n)) && cheb(n, { x, y }) <= CLAIM_RANGE && G.npcs.some((o) => o !== n && o.x === x && o.y === y && isSeated(o));

const same = (a: Pos | null | undefined, x: number, y: number) => !!a && a[0] === x && a[1] === y;

/**
 * 손님이 앉을 자리 후보. 이미 앉아 있으면 그 자리 하나.
 * 친한 사람(관계 20 이상)이 앉은 탁자의 건너편 → 누군가 앉은 탁자의 건너편 → 빈 의자 순. 빈 의자가 없으면 빈 목록.
 * 하나를 고르는 일은 부르는 쪽(schedule.ts resolve)이 원래처럼 pick 한 번으로 한다 (난수 호출 수를 지킨다)
 */
function seatChoices(n: Npc, others: readonly Npc[], seats: readonly Seat[], mine?: Pos, select = (free: Seat[]) => free): Pos[] {
  const here = seats.find((s) => same(s.pos, n.x, n.y));
  if (here) return [here.pos];
  const holder = holderIn(n, others);
  const free = select(seats.filter((s) => !holder(...s.pos) && !same(mine, ...s.pos)));
  const facing = free.filter((s) => s.across && holder(...s.across));
  const friendly = facing.filter((s) => {
    const o = holder(...s.across!)!;
    return (n.life?.rels?.[o.id]?.score ?? 0) >= 20;
  });
  const best = friendly.length ? friendly : facing.length ? facing : free;
  return best.map((s) => s.pos);
}

export function innSeatChoices(n: Npc, others: readonly Npc[]): Pos[] {
  return seatChoices(n, others, INN, playerSeat()?.pos);
}

/**
 * 광장·장터에서 쉬는 사람이 앉을 벤치 자리 후보. 이미 앉아 있으면 그 자리 하나, 빈자리가 없으면 빈 목록.
 * 장터에 온 사람은 장터 칸에 드는 자리만 고른다(장을 보려면 장터 칸을 밟아야 한다: farmEconomy.ts processMarketArrival).
 * 이미 장터에 와 있는데 거기가 다 찼으면 광장 벤치로 간다. 광장에 온 사람은 광장 쪽 벤치부터 본다.
 */
export function benchChoices(n: Npc, zone: Plan['zone'], others: readonly Npc[]): Pos[] {
  const mine: Pos | undefined = P && !P.gone ? [P.x, P.y] : undefined;
  return seatChoices(n, others, BENCHES, mine, (free) => {
    const near = free.filter((s) => inMarket(s) === (zone === 'market'));
    return near.length || (zone === 'market' && !MARKET.has(I(n.x, n.y))) ? near : free;
  });
}
