// 주인공을 향한 나쁜 기억 (6단계 3: 주인공을 상대 후보에).
// 주인공이 마을 사람과 싸우거나 도둑질을 들키면, 당한 사람과 그 식구가 주인공(PLAYER_ID)을 향한 기억을 갖는다.
// 이 기억은 다른 주민을 향한 기억과 똑같이 쌓이고 옅어지며, 같은 문턱으로 읽힌다:
// 앙갚음(socialDrama.ts stepRevenge: 뒤에서 험담 · 찾아와 따짐), 말 걸기 첫마디(dialogue.ts memoryLine), 인물 카드 기분(mood.ts),
// 전투 동료(combat.ts gratitudeForCombat: 원한이 빚을 깎는다).
// "이 일 뒤 주인공에게 간다"를 짜 넣지 않는다. 기억만 남기고, 행동은 문턱을 넘은 사람이 고른다. 난수를 쓰지 않는다.

import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc, ThoughtKind } from '../core/types';
import { P, pMonster } from '../player/player';
import { family } from '../units/people';
import { addThought, PLAYER_ID, THOUGHT_VALUES } from '../units/thoughts';
import { reopenOldWound } from './oldWounds';

/** 뒤틀린 모습이면 마을 사람은 그게 주인공인 줄 모른다. 주인공 집 식구는 제 식구를 원수로 삼지 않는다 */
const knowsPlayer = (n: Npc) => !pMonster() && G.npcs.includes(n) && n.home !== P.home && !n.outsider;

function rememberPlayer(n: Npc, kind: ThoughtKind, day: number, causeId?: number) {
  const [strength, days] = THOUGHT_VALUES[kind];
  n.thoughts = addThought(n.thoughts ?? [], { targetId: PLAYER_ID, kind, strength, day, expires: day + days, causeId }, n);
  reopenOldWound(n, { targetId: PLAYER_ID, kind, day }); // 기록에 남은 옛일이 함께 되살아난다 (village/oldWounds.ts)
}

/** 당한 사람은 kind로, 같은 집 식구는 kinKind로 기억한다. 한 사람이 둘 다 해당하면 당한 쪽만 남긴다 */
function rememberWithKin(victims: Npc[], kind: ThoughtKind, kinKind: ThoughtKind, causeId?: number) {
  const day = dayOf();
  const direct = victims.filter(knowsPlayer);
  for (const n of direct) rememberPlayer(n, kind, day, causeId);
  const homes = new Set(direct.map((n) => n.home).filter(Boolean));
  for (const home of homes) {
    for (const kin of family(home)) if (!direct.includes(kin) && knowsPlayer(kin)) rememberPlayer(kin, kinKind, day, causeId);
  }
}

/** 주인공과 마을 사람의 싸움이 시작됐다 (지도 전투 combat.ts startCombat, 대치 전투 duel.ts startDuel). 대본 전투는 부르지 않는다 */
export function rememberPlayerFight(villagers: Npc[], causeId?: number) {
  rememberWithKin(villagers, 'brawl', 'kinBrawl', causeId);
}

/** 주인공이 도둑질하다 들켰다: 금고 빗장에 깬 집(storageMenu.ts), 제압한 뒤 품을 턴 사람(combat/pacify.ts) */
export function rememberPlayerTheft(victims: Npc[], causeId?: number) {
  rememberWithKin(victims, 'robbed', 'robbed', causeId);
}
