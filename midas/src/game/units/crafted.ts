// 직접 만든 주민 (2026-12-29 사용자 결정): 죽거나 뒤틀리지 않고 크게 다치기만 한다.
// 재질표에 한 명씩 적은 사람과 토벌대·라그나·클라라·점술사다. 이름만 채운 품일꾼(EXTRA_ADULTS)과 이주민은 아니다.
import type { Npc } from '../core/types';
import { EXTRA_ADULTS } from '../village/households';
import { residentMat } from './residentMats';

const FILLERS = new Set(Object.values(EXTRA_ADULTS).flat().map(([name]) => name));

export const isCrafted = (n: Npc): boolean => !!n.partyRole || !!n.loner || n.job === '점술사' || n.name === '클라라' ||
  (!!residentMat(n.name) && !FILLERS.has(n.name));
