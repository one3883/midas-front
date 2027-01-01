import { CB, isCompanion } from '../combat/combat';
import { duelOpen } from '../combat/duel';
import { fieldBattleOf } from '../combat/fieldRow';
import { G } from '../core/state';
import { TURN_MINS } from '../core/time';
import { finishTurn } from '../core/turn';
import type { Pos } from '../core/types';
import { syncCarriedCorpse } from '../map/corpses';
import { inTown, outdoorSpot, pass } from '../map/map';
import { roadPath } from '../map/path';
import { PLAN_GATEWAY } from '../map/townPlan';
import { flashback } from '../prologue/ch1';
import { tutorialHunting } from '../prologue/tutorial';
import { PLAYER_STEP_MS, TURN_MS } from '../rules/movement';
import { choose, dialogOpen, say } from '../ui/choice';
import { stopTravelInput } from '../ui/input';
import { isDowned } from '../units/body';
import { playerSwimming } from '../units/lakeLife';
import { addTension } from '../units/people';
import { syncCarriedDowned } from '../village/downedHelp';
import { carryRider, riding } from '../village/horses';
import { dropQuest } from '../village/questBoard';
import { stoneGateReturns } from '../village/southwest';
import { bringParty, caveWay, playerPath } from './deck';
import { cancelFishing } from './fishingMini';
import { armFullLoss } from './hunger';
import { P, pMonster } from './player';
import { sleepRunning, startSleepRun } from './sleepRun';

const TENSION = 20;
const travelers = () => [...G.npcs, ...G.foes].filter((u) => u.follow);

export function canGiveUpTrip(): boolean {
  return !G.paused && !G.dead && !G.monthRun && !P.gone && !P.spectator && !pMonster() && !flashback()
    && P.jailedUntil <= G.mins && !playerSwimming() && !inTown(P.x, P.y)
    && !CB && !duelOpen() && !dialogOpen() && !sleepRunning() && !tutorialHunting()
    && (!G.fieldBattles?.length || !travelers().some(fieldBattleOf));
}

const gateFree = (x: number, y: number) => pass(x, y) && inTown(x, y)
  && !G.npcs.some((n) => n.x === x && n.y === y) && !G.foes.some((f) => f.x === x && f.y === y)
  && !(P.horse?.x === x && P.horse.y === y);

function southGate(): Pos | undefined {
  const [x, y, w, h] = PLAN_GATEWAY;
  const middle = x + Math.floor(w / 2);
  const columns = Array.from({ length: w }, (_, i) => x + i).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  for (let row = y + h - 1; row >= y; row--) {
    const col = columns.find((col) => gateFree(col, row));
    if (col !== undefined) return [col, row];
  }
}

/** 문까지 밟는 칸을 센다. 다리 위에서는 실제 발판부터 이어 걷는 길을 쓴다. */
export function tripReturn() {
  const gate = southGate();
  if (!gate) return null;
  const { x, y } = P;
  const exits = new Map([...caveWay, ...stoneGateReturns()]);
  const walk = (P.onDeck ? null : roadPath(x, y, ...gate, pass, exits)) ?? playerPath(x, y, ...gate);
  const [dx, dy] = outdoorSpot(x, y);
  const route = walk ?? (dx !== x || dy !== y ? roadPath(dx, dy, ...gate, pass, exits) : null);
  if (!route) return null;
  const cells = route.length;
  const turns = Math.ceil(cells * PLAYER_STEP_MS / TURN_MS);
  return { gate, cells, turns };
}

export function askGiveUpTrip() {
  finishTurn();
  if (!canGiveUpTrip()) return;
  const trip = tripReturn();
  if (!trip) {
    say('', '[임시] 남문까지 돌아갈 길을 찾지 못했다.');
    return;
  }
  const from: Pos = [P.x, P.y];
  const minutes = trip.turns * TURN_MINS;
  // 오는 동안은 먹을 틈이 없다. 오른팔에게 먹힐 만큼 배가 비었으면 막는다 (training.ts trainingBlock과 같다)
  const starving = !!P.arm && P.full <= armFullLoss(minutes);
  choose(`[임시] 남문까지 ${minutes}분. 일행 긴장 +${TENSION}. 원정을 포기할까?`, [
    { label: starving ? '원정 포기: 먼저 먹어야 한다' : '원정 포기', disabled: starving, fn: () => {
      if (!canGiveUpTrip() || P.x !== from[0] || P.y !== from[1] || !gateFree(...trip.gate)) return;
      const took = G.questBoard?.taken;
      if (took && !took.won && !took.food) dropQuest();
      P.stress = Math.max(0, Math.min(200, P.stress + TENSION));
      for (const n of G.npcs.filter(isCompanion)) addTension(n, TENSION);

      const mounted = riding();
      const party = travelers().filter((u) => !('body' in u) || !isDowned(u.body));
      stopTravelInput();
      cancelFishing(true);
      [P.x, P.y] = trip.gate;
      P.onDeck = undefined;
      carryRider(mounted);
      syncCarriedCorpse();
      syncCarriedDowned();
      bringParty(party);
      const until = G.mins + minutes;
      startSleepRun(() => G.mins >= until || duelOpen() || !!CB, () => {}, '[임시] 남문으로 돌아가는 중');
    } },
    { label: '취소' },
  ]);
}
