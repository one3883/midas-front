// 본편의 반 친구 동료 (2026-12-17 사용자 요청).
//
// 스무 살 갈 길을 정한 반 친구(village/comingOfAge.ts) 가운데 인연이 깊은 사람에게 말을 걸면
// [오늘 같이 다니자고 한다]를 고를 수 있다. 그날 저녁 8시까지 주인공 뒤를 따라 걷고(Npc.follow → npcAI pursue),
// 그날은 제 일을 쉰다. 태도가 '우호'라 대치 전투에서 2번 칸 동료로 선다(combat/combat.ts canFight → duel.ts duelAlly).
// 직업 그대로 싸운다: 강꾼은 돌손, 기사는 기사 기술, 연방에서 돌아온 기사는 들고 온 유물을 한 번 쓴다(duel.ts allyRelicsOf).
// 한 번에 한 명만. [오늘은 여기까지 하자고 한다]로 돌려보낸다. 다음 날 다시 부르면 또 온다.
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

/** 함께 다니자고 할 수 있는 인연 (하트 둘) */
export const MATE_BOND = 40;
/** 이보다 멀어지면 (건물을 드나들었거나 길이 막혔으면) 곁으로 건너온다 */
const MATE_LEASH = 10;

/** 오늘 함께 다니는 반 친구 */
export const mateNow = (): Npc | undefined => G.npcs.find((n) => n.mateDay === dayOf() && n.follow);

const minuteOfDay = () => G.mins % 1440;
const daytime = (t: number) => t >= COMPANION_FROM && t < COMPANION_TO;

/** 지금 이 반 친구를 동료로 부를 수 없는 까닭 (부를 수 있으면 null). 인연 창 반 친구 쪽에서 읽는다 */
export function inviteBlockReason(n: Npc): string | null {
  if (n === G.students[0]) return '[임시] 오른팔에 묶여 있다';
  if (n === mateNow()) return '[임시] 오늘 함께 다니는 중';
  if (n.plannedClassmate && n.follow && P.story === 'ch6') return '[임시] 함께 다니는 중';
  if (n.abroad) return '[임시] 연방에 가 있다';
  if (!G.npcs.includes(n)) return '[임시] 마을에 없다';
  if (P.story !== 'main' && P.story !== 'free') return '[임시] 본편부터 가능';
  if (P.gone || pMonster()) return '[임시] 지금은 부를 수 없다';
  if (n.adultPath === undefined) return '[임시] 스무 살 뒤 가능';
  if ((n.bond ?? 0) < MATE_BOND) return `[임시] 인연 ${MATE_BOND} 필요`;
  if (mateNow()) return '[임시] 이미 동행 중';
  if (!daytime(minuteOfDay())) return '[임시] 낮(7~20시)에만 가능';
  if (isDowned(n.body)) return '[임시] 다쳐서 누워 있다';
  if (n.key === 'sleep') return '[임시] 자고 있다';
  if (n.fugitive || n.plead || n.transforming || (n.jailedUntil && G.mins < n.jailedUntil)) return '[임시] 지금 사정이 있다';
  return null;
}

/** 지금 이 반 친구에게 함께 다니자고 할 수 있나 */
export function canInvite(n: Npc): boolean {
  return (
    (P.story === 'main' || P.story === 'free') && // 본편 (프롤로그 6장의 동료는 prologue/classmate.ts가 맡는다)
    !P.gone &&
    !pMonster() &&
    G.students.includes(n) &&
    n !== G.students[0] && // 클라라는 오른팔이다
    G.npcs.includes(n) &&
    n.adultPath !== undefined && // 스무 살 갈 길을 정한 뒤
    (n.bond ?? 0) >= MATE_BOND &&
    !n.fugitive &&
    !n.follow &&
    !n.plead &&
    !n.transforming &&
    n.key !== 'sleep' &&
    !isDowned(n.body) &&
    !(n.jailedUntil && G.mins < n.jailedUntil) &&
    daytime(minuteOfDay()) &&
    !mateNow()
  );
}

function startFollowing(n: Npc) {
  n.mateDay = dayOf();
  n.follow = true;
  n.plead = false;
  n.attitude = '우호';
  n.label = '[임시] 네 뒤를 따라 걷는다';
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
  if (n === mateNow()) {
    return [{
      label: '[임시] 오늘은 여기까지 하자고 한다',
      fn: () => {
        stopFollowing(n);
        say(n, '[임시] “그래. 또 불러.”');
      },
    }];
  }
  if (!canInvite(n)) return [];
  return [{
    label: '[임시] 오늘 같이 다니자고 한다',
    fn: () => {
      startFollowing(n);
      say(n, '[임시] “좋아. 오늘은 같이 가자.”');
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
      if (t === COMPANION_TO && near) log(`[임시] ${J(n.name, '이', '가')} 해가 진다며 제 집 쪽으로 돌아간다.`);
      continue;
    }
    if (!n.follow) continue;
    // 집에 들어가거나 길이 끊겨 멀어지면 곁으로 건너온다
    if (cheb(n, P) > MATE_LEASH || indoor(n.x, n.y) !== indoor(P.x, P.y)) besidePlayer(n);
  }
}
