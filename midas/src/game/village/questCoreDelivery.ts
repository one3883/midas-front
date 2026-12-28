import { G } from '../core/state';
import type { Npc } from '../core/types';
import { generalStore, indoor, inWalls, workFloors } from '../map/map';
import { needsBedRest } from '../units/body';
import { isSpent } from './questCarry';
import { livingParty } from './questRewards';

export function coreCourier(): Npc | undefined {
  if (!G.partyCore?.held) return;
  const eligible = livingParty().filter((n) =>
    (inWalls(n.x, n.y) || indoor(n.x, n.y)) && !needsBedRest(n.body) &&
    (n.jailedUntil ?? 0) <= G.mins && !isSpent(n) && n.carriedBy === undefined &&
    n.rescueId === undefined && n.corpse === undefined && !n.carry);
  return eligible.find((n) => n.key === 'deliverCore') ?? eligible[0];
}

export function depositPartyCores() {
  const state = G.partyCore;
  const courier = coreCourier();
  if (!state || courier?.key !== 'deliverCore' ||
    !workFloors(generalStore).some(([x, y]) => x === courier.x && y === courier.y)) return;
  state.stocked += state.held;
  state.held = 0;
}
