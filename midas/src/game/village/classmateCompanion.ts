// 함께 다니는 반 친구 (2026-12-17 사용자 요청, 2026-12-26 나이 조건을 없애고 셋까지).
//
// 클라라를 뺀 반 친구 가운데 서민은 인연 0부터, 고정 주민은 '친한 사이'(인연 30)부터 말을 걸면
// [오늘 같이 다니자고 한다]를 고를 수 있다. 그날 저녁 8시까지 주인공 뒤를 따라 걷고(Npc.follow → npcAI pursue),
// 그날은 제 일을 쉰다. 태도가 '우호'라 대열 전투에서 2~4번 칸 동료로 선다(combat/combat.ts combatSides → duel.ts duelAllies).
// 직업 그대로 싸운다: 강꾼은 돌손, 기사는 기사 기술, 연방에서 돌아온 기사는 들고 온 유물을 한 번 쓴다(duel.ts allyRelicsOf).
// 한 번에 셋까지(대열 전투의 남은 칸 수). 화면 5장(코드 ch6)에서는 클라라의 반 친구가 동료가 된 뒤부터 부를 수 있고,
// 그 친구도 셋 가운데 한 자리를 차지한다. [오늘은 여기까지 하자고 한다]로 돌려보낸다. 다음 날 다시 부르면 또 온다.
//
// 외곽에 나설 수 있는 주민(venture.ts canRecruitVenture)은 저녁에 중앙 여관에서 [내일 같이 외곽에 가자고 한다]로 부른다(2026-12-28).
// 인연 기준은 게시판과 인연 창에도 같다. 내일 외곽에 갈 때 고정 주민은 겁에 따라 거절할 수 있다(2027-01-01).
// 이튿날 아침 7시부터 같은 길로 따라다니고, 성 밖에 나갔다가 마을에 돌아오거나 저녁 8시가 되면 헤어진다.
// 새 chance()·rpick()을 쓰지 않는다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { ChoiceOption, Npc } from '../core/types';
import { I, bidA, indoor, innH, insideTownWalls } from '../map/map';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { COMPANION_FROM, COMPANION_TO, besidePlayer } from '../prologue/classmate';
import { isSchoolmate } from '../prologue/schoolmate';
import { say } from '../ui/choice';
import { log } from '../ui/log';
import { isDowned } from '../units/body';
import { isPartyMember } from './questParty';
import { canRecruitVenture, refusal, requiredRecruitBond, ventureBlock } from './venture';

/** 한 번에 함께 다니는 사람 수 (대열 전투의 2~4번 칸) */
export const MATE_MAX = 3;
/** 이보다 멀어지면 (건물을 드나들었거나 길이 막혔으면) 곁으로 건너온다 */
const MATE_LEASH = 10;

/** 오늘 함께 다니자고 불러 곁을 따르는 반 친구인가 */
const isMate = (n: Npc) => n.mateDay === dayOf() && !!n.follow;
/** 화면 5장에서 날마다 따라다니는 클라라의 반 친구인가 (prologue/classmate.ts가 맡는다) */
const isStoryMate = (n: Npc) => !!n.plannedClassmate && P.story === 'ch6' && G.claraStage < 3; // 3 = 대본이 없거나 끝났다. 다른 반 친구와 같다

/** 지금 함께 다니는 반 친구들 (화면 5장의 클라라의 반 친구도 친다) */
export const matesNow = (): Npc[] => G.npcs.filter((n) => isMate(n) || isSchoolmate(n) || (isStoryMate(n) && !!n.follow));

const minuteOfDay = () => G.mins % 1440;
const daytime = (t: number) => t >= COMPANION_FROM && t < COMPANION_TO;

/** 지금 이 반 친구를 동료로 부를 수 없는 까닭 (부를 수 있으면 null). 인연 창 반 친구 쪽에서 읽는다 */
export function inviteBlockReason(n: Npc): string | null {
  if (n === G.students[0]) return '오른팔에 묶여 있다';
  if (n.follow) return '함께 다니는 중';
  if (n.abroad) return '연방에 가 있다';
  if (!G.npcs.includes(n)) return '마을에 없다';
  if (!canRecruitVenture(n, true)) return '함께 나가지 않는 사람';
  if (P.gone || pMonster()) return '지금은 부를 수 없다';
  // 화면 5장: 클라라의 반 친구가 찾아와 동료가 되는 대본이 끝난 뒤부터. 그 친구는 대본이 데리고 다닌다
  if (P.story === 'ch6' ? G.claraStage < 2 || isStoryMate(n) : P.story !== 'main' && P.story !== 'free') return '지금은 부를 수 없다';
  if ((n.bond ?? 0) < requiredRecruitBond(n)) return bondReason(n);
  if (matesNow().length >= MATE_MAX) return `${MATE_MAX}명까지만`;
  if (!daytime(minuteOfDay())) return '낮(7~20시)에만 가능';
  if (isDowned(n.body)) return '다쳐서 누워 있다';
  if (n.key === 'sleep') return '자고 있다';
  if (n.fugitive || n.plead || n.transforming || (n.jailedUntil && G.mins < n.jailedUntil)) return '지금 사정이 있다';
  const block = ventureBlock(n);
  if (block) return WHY[block];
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
  delete n.ventureDay;
  delete n.ventureOut;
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
        say(n, BYE);
      },
    }];
  }
  if (canAskVenture(n)) {
    return [{
      label: '내일 같이 외곽에 가자고 한다',
      fn: () => {
        const no = refusal(n);
        if (no) {
          say(n, NO[no === 'stranger' && n.common ? 'hostile' : no]);
          return;
        }
        n.ventureDay = dayOf() + 1;
        say(n, YES_TOMORROW);
      },
    }];
  }
  if (!canInvite(n)) return [];
  return [{
    label: '오늘 같이 다니자고 한다',
    fn: () => {
      startFollowing(n);
      say(n, YES_TODAY);
    },
  }];
}

const YES_TODAY = '“그래. 오늘은 같이 다니자.”', YES_TOMORROW = '“좋아. 내일 아침 7시에 찾아갈게.”', BYE = '“알겠어. 필요하면 또 불러.”';
const NO = {
  bound: '“못 가. 난 철의 기사한테 매인 몸이야.”',
  tired: '“지쳤어. 이 몸으로는 못 나가.”',
  stranger: '“너랑? 등을 맡기기엔 널 잘 몰라.”',
  hostile: '[임시] 사이가 나빠 동행을 거절한다.',
  afraid: '“무서워. 거기서 못 돌아온 사람을 알아.”',
};
const storyReady = () => (P.story === 'ch6' ? G.claraStage >= 2 : P.story === 'main' || P.story === 'free');
const inInn = (u: { x: number; y: number }) => bidA[I(u.x, u.y)] === innH.id;
const canRecruitTomorrow = (n: Npc) => n !== G.students[0] && !isStoryMate(n) && canRecruitVenture(n);
/** 저녁에 여관에 와 있는 주민에게 내일 같이 가자고 물을 수 있나. 응할지는 venture.ts refusal이 정한다 */
function canAskVenture(n: Npc): boolean {
  const d = dayOf();
  return canRecruitTomorrow(n) && n.ventureDay !== d + 1 && !n.follow && !P.gone && !pMonster() && storyReady() && minuteOfDay() >= 18 * 60 && inInn(n) && inInn(P)
    && G.npcs.filter((m) => m.ventureDay === d + 1).length < MATE_MAX;
}

// ── 여관 게시판의 [파티 모집] (ui/recruitPanel.ts) ──

/** 게시판에서 본 이 사람: 함께 다니는 중 · 약속함 · 오늘 부를 수 있음 · 내일 부를 수 있음 · 못 부름(까닭) */
export type RecruitState = { kind: 'with' | 'promised' | 'today' | 'tomorrow' } | { kind: 'no'; why: string };
/** 거절할 까닭을 짧게. 말로 하는 거절은 NO */
const WHY = { bound: '철의 기사에게 매인 몸', tired: '다쳤거나 지쳤다', afraid: '겁을 낸다' };
const bondReason = (n: Npc) => n.common ? '사이가 나쁘다' : `인연 ${requiredRecruitBond(n)} 필요`;

/** 내일 함께 가기로 한 사람들 */
export const promisedMates = (d = dayOf()): Npc[] => G.npcs.filter((m) => m.ventureDay === d + 1);

/**
 * 부르는 잣대는 말을 걸 때와 같다 (inviteBlockReason · venture.ts refusal).
 * 다른 것은 하나뿐이다: 게시판에 붙여 두고 부르므로, 주민이 저녁에 여관에 와 있지 않아도 내일 약속을 잡는다
 */
export function recruitState(n: Npc): RecruitState {
  const d = dayOf();
  if (n.follow) return { kind: 'with' };
  if (n.ventureDay !== undefined && n.ventureDay >= d) return { kind: 'promised' };
  if (canInvite(n)) return { kind: 'today' };
  if (P.gone || pMonster() || !storyReady()) return { kind: 'no', why: '지금은 부를 수 없다' };
  if (!canRecruitTomorrow(n)) return { kind: 'no', why: (G.students.includes(n) && inviteBlockReason(n)) || '함께 나가지 않는 사람' };
  const no = refusal(n);
  if (no) return { kind: 'no', why: no === 'stranger' ? bondReason(n) : WHY[no] };
  return promisedMates(d).length >= MATE_MAX ? { kind: 'no', why: `${MATE_MAX}명까지만` } : { kind: 'tomorrow' };
}

/** 게시판에서 부르거나, 약속을 무르거나, 돌려보낸다. 그 사람의 대답. 할 수 있는 일이 없으면 null */
export function recruit(n: Npc): string | null {
  switch (recruitState(n).kind) {
    case 'today': startFollowing(n); return YES_TODAY;
    case 'tomorrow': n.ventureDay = dayOf() + 1; return YES_TOMORROW;
    case 'promised': delete n.ventureDay; return BYE;
    case 'with': if (!isMate(n)) return null; stopFollowing(n); return BYE; // 대본이 데리고 다니는 사람은 돌려보내지 못한다
    default: return null;
  }
}
/** [오늘은 여기까지]로 돌려보낼 수 있는 사람인가 */
export const canDismiss = (n: Npc) => isMate(n);

/** 약속한 날 아침: 곁으로 온다. 그사이 다쳤거나 자리가 없으면 오지 않는다 */
function ventureMorning(n: Npc, d: number) {
  if (ventureBlock(n) || matesNow().length >= MATE_MAX || P.gone || pMonster()) {
    delete n.ventureDay;
    return log(`같이 가기로 한 ${J(n.name, '이', '가')} 나오지 않았다.`);
  }
  startFollowing(n);
  n.ventureDay = d;
  besidePlayer(n);
  log(`약속대로 ${J(n.name, '이', '가')} 찾아왔다. 오늘은 함께 외곽에 나간다.`);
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
    if (n.ventureDay !== undefined && n.mateDay === undefined) {
      if (n.ventureDay < d) delete n.ventureDay; // 날을 건너뛴 판
      else if (n.ventureDay === d && t >= COMPANION_FROM) ventureMorning(n, d);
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
    if (!indoor(P.x, P.y) && !insideTownWalls(P.x, P.y)) n.outDay = d;
    // 외곽에 가기로 한 사람: 성 밖에 나갔다가 마을에 돌아오면 헤어진다
    if (n.ventureDay === d && !indoor(P.x, P.y)) {
      if (!insideTownWalls(P.x, P.y)) n.ventureOut = n.roamed = true;
      else if (n.ventureOut) {
        stopFollowing(n);
        log(`마을에 돌아왔다. ${J(n.name, '이', '가')} 손을 들어 보이고 제 갈 길로 간다.`);
        continue;
      }
    }
    // 집에 들어가거나 길이 끊겨 멀어지면 곁으로 건너온다
    if (cheb(n, P) > MATE_LEASH || indoor(n.x, n.y) !== indoor(P.x, P.y)) besidePlayer(n);
  }
}
