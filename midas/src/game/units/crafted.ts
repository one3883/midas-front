// 직접 만든 주민 (2026-12-29 사용자 결정): 죽거나 뒤틀리지 않고 크게 다치기만 한다.
// 예외: 주인공을 따라나섰다가 대열 전투에서 긴장 200에 닿으면 이 사람들도 뒤틀린다 (2027-01-01 사용자 결정, combat/rowDuel.ts twistCompanion). 그 직전에 주인공이 죽이면 정말 죽는다 (people.ts MERCY_CAUSE).
// 재질표에 한 명씩 적은 사람과 토벌대·라그나·클라라·점술사·떠돌이 학자다. 이름만 채운 품일꾼(EXTRA_ADULTS)과 이주민은 아니다.
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { EXTRA_ADULTS } from '../village/households';
import { residentMat } from './residentMats';

const FILLERS = new Set(Object.values(EXTRA_ADULTS).flat().map(([name]) => name));

// 서민(Npc.common, 2026-12-31 사용자 결정)은 재질표에 있어도 누구나 죽고 뒤틀린다. 마법사를 죽인 범인만은 전처럼 뺀다 (죽으면 사건을 풀 길이 없다).
// 빈자리를 채운 사람(Npc.filled, village/vacancies.ts)도 서민처럼 죽고 뒤틀린다.
export const isCrafted = (n: Npc): boolean => ((!n.common && !n.filled) || n === G.culprit) && (!!n.partyRole || !!n.loner || !!n.scholar || n.job === '점술사' || n.name === '클라라' ||
  (!!residentMat(n.name) && !FILLERS.has(n.name)));
