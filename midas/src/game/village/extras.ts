// 이야기꾼이 쓰는 사람들: 이름만 채운 품일꾼과 이주민 (2026-12-29 사용자 결정). 직접 만든 주민과 주인공과 가까운 사람은 넣지 않는다.
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { P } from '../player/player';
import { isCrafted } from '../units/crafted';
import { CLOSE_BOND } from '../units/people';
import { privateParticipant } from './secrets';

/** 품을 파는 일들. 가게·관사 사람은 넣지 않는다 */
export const PLAIN_JOBS = ['농부', '흙꾼', '운반꾼', '농사 품꾼'];

/** 서민(Npc.common)이면 학생도 든다 */
export const isExtra = (n: Npc): boolean => (n.common || PLAIN_JOBS.includes(n.job)) && !isCrafted(n) &&
  !n.plannedClassmate && (n.common || !G.students.includes(n)) && n.id !== P.partnerId && n.id !== P.tutorialMate?.id && (n.bond ?? 0) < CLOSE_BOND && !privateParticipant(n.id);
