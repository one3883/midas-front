// 함께 다니는 반 친구 (2026-12-17 사용자 요청, 2026-12-26 나이 조건을 없애고 셋까지).
//
// 클라라를 뺀 반 친구 가운데 '아는 사이'(인연 10)부터 말을 걸면
// [오늘 같이 다니자고 한다]를 고를 수 있다. 그날 저녁 8시까지 주인공 뒤를 따라 걷고(Npc.follow → npcAI pursue),
// 그날은 제 일을 쉰다. 태도가 '우호'라 대열 전투에서 2~4번 칸 동료로 선다(combat/combat.ts combatSides → duel.ts duelAllies).
// 직업 그대로 싸운다: 강꾼은 돌손, 기사는 기사 기술, 연방에서 돌아온 기사는 들고 온 유물을 한 번 쓴다(duel.ts allyRelicsOf).
// 한 번에 셋까지(대열 전투의 남은 칸 수). 화면 5장(코드 ch6)에서는 클라라의 반 친구가 동료가 된 뒤부터 부를 수 있고,
// 그 친구도 셋 가운데 한 자리를 차지한다. [오늘은 여기까지 하자고 한다]로 돌려보낸다. 다음 날 다시 부르면 또 온다.
// 새 chance()·rpick()을 쓰지 않는다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { ChoiceOption, Npc } from '../core/types';
import { indoor } from '../map/map';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { COMPANION_FROM, COMPANION_TO, besidePlayer } from '../prologue/classmate';
import { say } from '../ui/choice';
import { log } from '../ui/log';
import { isDowned } from '../units/body';
import { isPartyMember } from './questParty';

/** 함께 다니자고 할 수 있는 인연 ('아는 사이'부터, units/relations.ts bondLabel) */
export const MATE_BOND = 10;
/** 한 번에 함께 다니는 사람 수 (대열 전투의 2~4번 칸) */
export const MATE_MAX = 3;
/** 이보다 멀어지면 (건물을 드나들었거나 길이 막혔으면) 곁으로 건너온다 */
const MATE_LEASH = 10;

/** 오늘 함께 다니자고 불러 곁을 따르는 반 친구인가 */
const isMate = (n: Npc) => n.mateDay === dayOf() && !!n.follow;
/** 화면 5장에서 날마다 따라다니는 클라라의 반 친구인가 (prologue/classmate.ts가 맡는다) */
const isStoryMate = (n: Npc) => !!n.plannedClassmate && P.story === 'ch6';

/** 지금 함께 다니는 반 친구들 (화면 5장의 클라라의 반 친구도 친다) */
export const matesNow = (): Npc[] => G.npcs.filter((n) => isMate(n) || (isStoryMate(n) && !!n.follow));

const minuteOfDay = () => G.mins % 1440;
const daytime = (t: number) => t >= COMPANION_FROM && t < COMPANION_TO;

/** 지금 이 반 친구를 동료로 부를 수 없는 까닭 (부를 수 있으면 null). 인연 창 반 친구 쪽에서 읽는다 */
export function inviteBlockReason(n: Npc): string | null {
  if (n === G.students[0]) return '오른팔에 묶여 있다';
  if (n.follow) return '함께 다니는 중';
  if (n.abroad) return '연방에 가 있다';
  if (!G.npcs.includes(n)) return '마을에 없다';
  if (P.gone || pMonster()) return '지금은 부를 수 없다';
  // 화면 5장: 클라라의 반 친구가 찾아와 동료가 되는 대본이 끝난 뒤부터. 그 친구는 대본이 데리고 다닌다
  if (P.story === 'ch6' ? G.claraStage < 2 || isStoryMate(n) : P.story !== 'main' && P.story !== 'free') return '지금은 부를 수 없다';
  if ((n.bond ?? 0) < MATE_BOND) return `인연 ${MATE_BOND} 필요`;
  if (matesNow().length >= MATE_MAX) return `${MATE_MAX}명까지만`;
  if (!daytime(minuteOfDay())) return '낮(7~20시)에만 가능';
  if (isDowned(n.body)) return '다쳐서 누워 있다';
  if (n.key === 'sleep') return '자고 있다';
  if (n.fugitive || n.plead || n.transforming || (n.jailedUntil && G.mins < n.jailedUntil)) return '지금 사정이 있다';
  return null;
}

/** 지금 이 반 친구에게 함께 다니자고 할 수 있나 */
export const canInvite = (n: Npc): boolean => G.students.includes(n) && inviteBlockReason(n) === null;

function startFollowing(n: Npc) {
  n.mateDay = dayOf();
  n.follow = true;
  n.plead = false;
  n.attitude = '우호';
  n.label = '뒤를 따라 걷는다';
  n.key = null;
  n.path = [];
}

function stopFollowing(n: Npc) {
  n.mateDay = undefined;
  n.follow = false;
  n.attitude = undefined;
  n.label = undefined;
  n.key = null;
  n.path = [];
}

/** 반 친구에게 말을 걸었을 때 덧붙는 선택지 (player/actions.ts openNormalTalk) */
export function mateOptions(n: Npc): ChoiceOption[] {
  if (isPartyMember(n)) return [];
  if (isMate(n)) {
    return [{
      label: '오늘은 여기까지 하자고 한다',
      fn: () => {
        stopFollowing(n);
        say(n, '“알겠어. 필요하면 또 불러.”');
      },
    }];
  }
  if (!canInvite(n)) return [];
  return [{
    label: '오늘 같이 다니자고 한다',
    fn: () => {
      startFollowing(n);
      say(n, '“그래. 오늘은 같이 다니자.”');
    },
  }];
}

/** 매 턴 (world.ts) */
export function mateTurn(d: number, t: number) {
  for (const n of G.npcs) {
    // 프롤로그 6장의 동료는 본편에서 더 따라다니지 않는다 (옛 저장에 따라다니는 채로 남은 사람도 여기서 푼다).
    // 이제 다른 반 친구처럼 인연이 깊으면 다시 함께 다니자고 할 수 있다
    if (n.plannedClassmate && n.follow && n.mateDay === undefined && P.story !== 'ch6') {
      stopFollowing(n);
      continue;
    }
    if (n.mateDay === undefined) continue;
    // 저녁 8시가 되거나 날이 바뀌었거나, 쓰러졌거나 주인공이 뒤틀렸으면 돌아간다
    if (n.mateDay !== d || !daytime(t) || isDowned(n.body) || pMonster() || P.gone) {
      const near = cheb(n, P) <= MATE_LEASH;
      stopFollowing(n);
      if (t === COMPANION_TO && near) log(`${J(n.name, '이', '가')} 해가 진다며 제 집 쪽으로 발걸음을 돌린다.`);
      continue;
    }
    if (!n.follow) continue;
    // 집에 들어가거나 길이 끊겨 멀어지면 곁으로 건너온다
    if (cheb(n, P) > MATE_LEASH || indoor(n.x, n.y) !== indoor(P.x, P.y)) besidePlayer(n);
  }
}
