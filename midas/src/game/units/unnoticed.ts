// 유물로 기척이나 냄새를 지운 주인공을 알아보는가. 방울과 향은 player/fieldRelics.ts가 켠다.
import { G } from '../core/state';
import type { Foe, Npc } from '../core/types';
import { P } from '../player/player';

/** 냄새로 사람을 찾는 들짐승 */
export const WILDLIFE_KINDS = new Set<Foe['kind']>(['dog', 'beast', 'sixleg', 'bear', 'snake', 'moose', 'fox', 'badger', 'squirrel']);
/** 주인공과는 싸움이 걸리지 않는 작은 짐승 (2026-12-30 사용자 결정). 주민과는 전처럼 지도에서 싸운다 */
export const smallGame = (u: Npc | Foe) => 'kind' in u && (u.kind === 'badger' || u.kind === 'squirrel');
/** 발소리가 나지 않는다 */
export const hushed = () => (P.hushUntil ?? 0) > G.mins;
/** 이 들짐승이 주인공을 알아채지 못한다. 보는 쪽만 가린다 */
export const scentless = (viewer: Npc | Foe) => (P.scentUntil ?? 0) > G.mins && 'kind' in viewer && WILDLIFE_KINDS.has(viewer.kind);
