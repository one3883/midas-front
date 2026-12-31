// 의뢰를 들고 나간 일행의 공통 규칙: 종이 고르기 → 그 자리에 온 사람끼리 싸우기 → 결과를 세계에 옮기기.
// 철의 기사와 계약한 사람들(knightTrip.ts), 주민 파티와 라그나(venture.ts)가 함께 쓴다.
// 토벌대 네 사람은 죽지 않고 메이브의 한 방이 따로 있어 제 파일(questTrip.ts·questBattle.ts)을 쓴다.
//
// 고르기는 날짜 해시, 싸움은 날짜와 자리로 만든 시드라 보든 안 보든 같다. 쉬운 것을 골라 주거나 승률을 맞추지 않는다.
// 문턱에 선 사람이 있고 달아날 수 있으면 물러난다. 숨이 끊어진 사람은 정말 죽는다. 직접 만든 주민만 크게 다친 채 돌아온다(units/crafted.ts).
import { actor, act, autoAct, canFlee, mkUnit, newBattle, type BattleEvent, type Outcome } from '../battle-dd/engine';
import { armUses, wearHeld } from '../combat/familyArms';
import { bodyRatio, fightKey, hurtBody, likes, mateProfile, pickSkills } from '../combat/rowDuel';
import { G } from '../core/state';
import type { Foe, KnightFight, KnightTrip, Npc } from '../core/types';
import { lordH } from '../map/map';
import { cheb } from '../map/path';
import { legSlow } from '../units/body';
import { forestKingFell, forestKingOf } from '../units/forestKing';
import { npcDie } from '../units/people';
import { addNpcLog } from './farmEconomy';
import { QUEST_BATTLE_LIGHT, QUEST_BATTLE_MAX_STEPS, buildQuestFoes, foeLine, questBattleSeed, replayFoes } from './questBattle';
import { ETERNAL_TERMS, LORD_RESERVE, partyOut, playerCleared, todaysPapers } from './questBoard';
import { questHash } from './questHash';
import { TRIP_START } from './questParty';
import { fit, routeFrom, walkOf } from './questTrip';
import { answerable, blameLeader, thankSaver } from './traces';

/** 의뢰 자리에 왔다고 치는 거리 (칸) */
const THERE = 3;

type Fighter = { npc: Npc; from: number };
type Rival = { slot: number; ref: Foe; from: number };

/** 끝까지 돌린 판: 적어 둘 결과와, 구경 화면이 보여 줄 사건 */
interface CrewOut { fight: KnightFight; events: BattleEvent[]; outcome: Outcome | null }
/** 한 판을 끝까지 돌린다. 세계를 고치지 않는다 */
export const simulateCrew = (seed: number, crew: readonly Fighter[], rawFoes: readonly Rival[], light = QUEST_BATTLE_LIGHT): KnightFight => fightOut(seed, crew, rawFoes, light).fight;

/**
 * 적어 둔 판을 다시 돌린다 (구경 화면). 시드와 시작 체력만 쓴다.
 * 그사이 싸울 사람이 달라졌거나 결과가 어긋나면 null: 거짓 장면을 보여 주지 않는다
 */
export function replayCrew(questId: string, fight: KnightFight): CrewOut | null {
  const crew = fight.crew.flatMap(({ id, from }) => { const npc = G.npcs.find((n) => n.id === id); return npc ? [{ npc, from }] : []; });
  const foes = replayFoes(questId, fight.foeFrom ?? []);
  if (!foes || crew.length !== fight.crew.length) return null;
  const out = fightOut(fight.seed, crew, foes, QUEST_BATTLE_LIGHT);
  const same = (f: KnightFight) => JSON.stringify([f.won, f.rounds, f.crew.map((c) => [c.id, c.after])]);
  return same(out.fight) === same(fight) ? out : null;
}

/** 결과를 정할 때(simulateCrew)도 다시 볼 때(replayCrew)도 이 하나로 돌린다 */
function fightOut(seed: number, crew: readonly Fighter[], rawFoes: readonly Rival[], light: number): CrewOut {
  const line = crew.map((c, i) => ({ ...c, i, p: mateProfile(c.npc) })).sort((x, y) => likes(x.p) - likes(y.p) || x.i - y.i);
  const units = line.map((c, at) => {
    const u = mkUnit(c.p, 'hero', c.i, pickSkills(c.p, at + 1));
    u.hp = Math.max(1, Math.round(u.max * c.from));
    return u;
  });
  const all = [...units];
  const foes = foeLine(rawFoes);
  const b = newBattle(seed, units, foes.map((f) => f.p), { light, foeHp: foes.map((f) => f.from), heroHp: Object.fromEntries(crew.map((c, i) => [`hero${i}`, c.from])) });
  for (let steps = 0; !b.outcome && steps < QUEST_BATTLE_MAX_STEPS; steps++) {
    if (!b.ask) {
      if (!actor(b)) break;
      if (b.heroes.some((h) => h.door) && canFlee(b)) { act(b, { kind: 'retreat' }); continue; }
    }
    autoAct(b);
  }
  return { events: b.events, outcome: b.outcome, fight: {
    seed, won: b.outcome === 'win', rounds: b.round, foeFrom: rawFoes.map((f) => ({ slot: f.slot, ratio: f.from })),
    crew: crew.map((c, i) => {
      const u = all.find((x) => x.id === `hero${i}`)!;
      // 문턱(체력 0)에서 물러난 사람은 산 사람이다. 0은 숨이 끊어진 사람에게만 적는다
      return { id: c.npc.id, from: c.from, after: b.heroes.includes(u) ? Math.max(1, u.hp) / u.max : 0, ...(armUses(u) && { relic: armUses(u) }), ...(u.knocks && { knocks: u.knocks }), ...(u.savedBy && { savedBy: crew[Number(u.savedBy.slice(4))].npc.id }) };
    }),
  } };
}

/** 게시판에서 한 장을 떼고 나선다. 첫째가 앞장선다. home = 돌아오는 때(그날 몇 분째). 다녀올 만한 종이가 없으면 null */
export function departCrew(d: number, crew: readonly Npc[], salt: number, home: number): KnightTrip | null {
  const lead = crew[0];
  const papers = todaysPapers()
    .filter((q) => !q.food && !q.goods && !(q.id in ETERNAL_TERMS) && q.id !== G.questBoard?.taken?.id && !partyOut(q.id) && !playerCleared(q.id) && lordH.money >= q.pay + LORD_RESERVE)
    .map((q) => ({ q, k: questHash(d, q.at[0], salt) }))
    .sort((a, b) => a.k - b.k);
  for (const { q } of papers) {
    const route = routeFrom(q, [lead.x, lead.y]);
    if (!route) continue;
    const walk = walkOf(route.steps * (legSlow(lead.body) ? 2 : 1)); // 다리가 하나면 두 턴에 한 번만 걷는다
    const arrive = TRIP_START + walk, back = home - walk;
    if (arrive >= back) continue; // 그때까지 다녀올 수 없다
    lordH.money -= q.pay;
    for (const n of crew) addNpcLog(n, `${q.name} 의뢰를 들고 나섰다`);
    return { day: d, id: q.id, pay: q.pay, crew: crew.map((n) => n.id), spots: route.spots, arrive, back };
  }
  return null;
}

/** 지금 자리에 와 있는 사람끼리 싸운다. needLead면 앞장선 사람이 와야 한다. 아무도 못 닿으면 싸움은 없다 */
export function fightThere(trip: KnightTrip, needLead: boolean) {
  const spot = trip.spots[0];
  const here = trip.crew.flatMap((id) => G.npcs.find((n) => n.id === id && fit(n) && cheb(n, { x: spot[0], y: spot[1] }) <= THERE) ?? []);
  if (!here.length || (needLead && here[0].id !== trip.crew[0])) return;
  const built = buildQuestFoes(trip.id);
  if (built?.foes.length) trip.fight = simulateCrew(questBattleSeed(trip.day, built.at), here.map((npc) => ({ npc, from: bodyRatio(npc.body) })), built.foes);
}

export function refundTrip(trip: KnightTrip) {
  lordH.money += trip.pay;
  trip.pay = 0;
}

/** 돌아서는 때: 이겼으면 자리를 비우고, 졌거나 허탕이면 품삯을 금고로 돌린다. 죽은 사람은 정말 죽는다 */
export function settleTrip(trip: KnightTrip, causeOf: (n: Npc) => string) {
  if (playerCleared(trip.id, trip.day) || !trip.fight) { // 주인공이 먼저 비웠거나 닿지 못했다
    trip.result = 'empty';
    return refundTrip(trip);
  }
  trip.result = trip.fight.won ? 'won' : 'lost';
  if (!trip.fight.won) refundTrip(trip);
  else if (trip.id === 'forestKing') {
    const king = forestKingOf();
    if (G.sel === king) G.sel = null;
    G.foes = G.foes.filter((f) => f !== king);
    forestKingFell();
  } else {
    if (G.sel && 'post' in G.sel && G.sel.post === trip.id) G.sel = null;
    G.foes = G.foes.filter((f) => f.post !== trip.id);
  }
  const deaths: [Npc, number][] = [];
  for (const c of trip.fight.crew) {
    const n = G.npcs.find((m) => m.id === c.id);
    if (!n) continue;
    wearHeld(n, fightKey(n), c.relic, c.knocks);
    if (c.after > 0) {
      hurtBody(n.body, c.from - c.after);
      if (c.savedBy !== undefined) thankSaver(n, c.savedBy);
    } else {
      const died = npcDie(n, causeOf(n), false, true); // 직접 만든 주민은 크게 다친 채 돌아온다
      if (died) deaths.push([n, died.id]);
    }
  }
  // 다 돌아온 뒤에 본다: 모두 죽었으면 탓할 사람이 없다
  for (const [n, id] of deaths) {
    const who = answerable(trip, n.id);
    if (who !== undefined) blameLeader(n, who, id);
  }
}
