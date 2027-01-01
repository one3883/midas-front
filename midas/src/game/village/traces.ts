// 함께 겪은 일이 남기는 기억 (2026-12-28 사용자 결정 "흔적 잇기", docs/emergent-story.md).
//
//   탓(blame)     데리고 나간 사람만 살아 돌아왔다 → 죽은 사람을 슬퍼하는 이들이 앞장선 사람을 탓한다
//                 돌아설 때든 오가는 길이든 같다. 앞장선 사람이 먼저 죽었으면 그다음으로 앞에 선 산 사람을 탓한다
//                 다치고도 한 닢 못 받았다 → 계약한 사람이 철의 기사를 탓한다 (knightTrip.ts)
//                 주인공을 따라나섰으면 탓 대신 남은 식구와의 인연만 내려간다 (2027-01-02 사용자 결정)
//   뉘우침        앞장선 사람은 성향에 따라 남은 식구에게 미안해한다 (이미 있는 remorseStrength)
//   신세(helped)  죽음의 문턱에서 치료해 준 사람, 업어다 준 사람, 돈을 받지 않고 가르친 사람
//
// 기억만 남긴다. 뒤에 무엇을 할지는 정하지 않는다: 앙갚음·비켜 감·사과·보답·소문 막기·장사 거절이 저마다 문턱으로 읽는다.
// 세기와 날 수는 이미 있는 값이고 난수를 쓰지 않는다. 연대기 줄도 새로 만들지 않는다.
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { KnightTrip, Npc, Thought } from '../core/types';
import { VISIT, indoor, insideTownWalls } from '../map/map';
import { P, pMonster } from '../player/player';
import { family } from '../units/people';
import { addBond } from '../units/relations';
import { addThought, PLAYER_ID, THOUGHT_VALUES } from '../units/thoughts';
import { allChronicle } from './chronicleStore';
import { rememberDebt, remorseStrength } from './debtMemory';
import { fieldTripOf } from './fieldTrips';
import { getNpcRelScore } from './lifeStories';
import { reopenOldWound } from './oldWounds';
import { privateParticipant } from './secrets';

const byId = (id: number) => G.npcs.find((n) => n.id === id);
/** 이 둘 사이의 일은 기억에 남겨도 되나. 주인공이 상대면 playerGrudge.ts와 같은 잣대를 쓴다 */
function speakable(n: Npc, otherId: number): boolean {
  if (n.id === otherId || privateParticipant(n.id)) return false;
  if (otherId === PLAYER_ID) return !P.gone && !pMonster() && n.home !== P.home;
  const other = byId(otherId);
  return !!other && !privateParticipant(otherId) && (other.home !== n.home || n.home === VISIT);
}

export function blame(n: Npc, targetId: number, causeId?: number) {
  if (!speakable(n, targetId)) return;
  const day = dayOf(), [strength, days] = THOUGHT_VALUES.blame;
  n.thoughts = addThought(n.thoughts ?? [], { targetId, kind: 'blame', strength, day, expires: day + days, causeId });
  reopenOldWound(n, { targetId, kind: 'blame', day });
}

function thank(n: Npc, helperId: number, source: 'lesson' | 'savedInFight' | 'carried' | 'playerAid', strength = THOUGHT_VALUES.helped[0]) {
  if (speakable(n, helperId)) rememberDebt(n, helperId, 'helped', dayOf(), undefined, strength, source);
}

/**
 * 주인공을 따라나선 사람이 죽거나 뒤틀렸다 (2027-01-02 사용자 결정). 남은 식구와의 인연이 내려갈 뿐, 탓하는 기억은 남지 않는다.
 * 크기는 뒤틀린 식구를 주인공이 죽였을 때와 같다 (combat/combat.ts claimKills)
 */
export const KIN_LOSS = -40;
export function lostOnMyWatch(dead: Npc) {
  if (dead.home === VISIT || dead.home === P.home) return;
  for (const m of family(dead.home)) if (m !== dead) addBond(m, KIN_LOSS);
}

/**
 * 따라나선 사람이 죽었다(deathId = 그 죽음의 연대기 줄). 그 죽음을 슬퍼하는 사람이 앞장선 사람을 탓한다.
 * 식구가 아닌 벗은 죽은 사람보다 앞장선 사람과 더 가까우면 탓하지 않는다. 앞장선 사람도 죽었으면 탓할 사람이 없다.
 */
export function blameLeader(dead: Npc, leaderId: number, deathId: number) {
  const leader = byId(leaderId);
  if (!leader) return;
  for (const n of G.npcs) {
    if (!n.thoughts?.some((t) => t.kind === 'grief' && t.causeId === deathId)) continue;
    const kin = n.home === dead.home && n.home !== VISIT;
    if (!kin && getNpcRelScore(n, leaderId) >= getNpcRelScore(n, dead.id)) continue;
    if (!speakable(n, leaderId)) continue;
    blame(n, leaderId, deathId);
    const strength = remorseStrength(leader, n, dayOf());
    if (strength) rememberDebt(leader, n.id, 'remorse', dayOf(), deathId, strength, 'lostMate');
  }
}

/** 그 죽음을 두고 탓을 들을 사람: 앞장선 사람, 그가 죽었으면 다음으로 앞에 선 산 사람. 앞장서다 죽은 사람은 스스로 나선 것이라 없다 */
export const answerable = (trip: KnightTrip, deadId: number): number | undefined =>
  trip.crew[0] === deadId ? undefined : trip.crew.find((id) => id !== deadId && byId(id));

/** 의뢰를 오가는 성 밖 길에서 죽었다 (units/people.ts npcDie). 의뢰 자리의 싸움에서 진 죽음은 다 돌아온 뒤 crewTrip.ts가 본다 */
export function blameForRoad(dead: Npc, deathId: number) {
  const trip = fieldTripOf(dead);
  if (!trip || indoor(dead.x, dead.y) || insideTownWalls(dead.x, dead.y)) return;
  if (trip.fight?.crew.some((c) => c.id === dead.id && c.after <= 0)) return;
  const id = answerable(trip, dead.id);
  if (id !== undefined) blameLeader(dead, id, deathId);
}

/** 이 원한의 까닭이 된 연대기 줄. 품삯을 못 받은 탓에는 줄이 따로 없으므로 그 사람과 맺은 계약을 찾는다 */
export function rootOf(n: Npc, t: Thought | undefined): number | undefined {
  if (t?.kind !== 'blame' || t.causeId !== undefined) return t?.causeId;
  return allChronicle().filter((e) => e.kind === 'bondSigned' && e.who.includes(n.id) && e.who.includes(t.targetId)).at(-1)?.id;
}

/** 죽음의 문턱에 섰을 때 치료해 준 사람 */
export const thankSaver = (n: Npc, saverId: number) => thank(n, saverId, 'savedInFight');
/** 바라던 것에 돈을 보태 준 사람 */
export const thankGiver = (n: Npc, giverId: number) => thank(n, giverId, 'playerAid');
/** 돈을 받지 않고 끝까지 가르친 사람 */
export const thankTeacher = (n: Npc, teacherId: number) => thank(n, teacherId, 'lesson');
/** 쓰러진 사람을 의원까지 업어다 주었다. 식구의 몫은 의원 치료 때와 같다 (lifeStories.ts recordHouseholdHelp) */
export function thankBearer(p: Npc, bearerId: number) {
  thank(p, bearerId, 'carried');
  if (p.home !== VISIT) for (const kin of family(p.home)) if (kin !== p) thank(kin, bearerId, 'carried', KIN_THANKS);
}
const KIN_THANKS = 20;
