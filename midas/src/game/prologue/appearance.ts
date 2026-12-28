import { G } from '../core/state';
import type { Player } from '../core/types';

/** 무상 학교에서 가르치는 외다리 전직 기사의 이름 (ch4.ts setupPrologue가 붙인다) */
export const IRON_KNIGHT = '철의 기사';

/** 프롤로그 {친구}의 이름 (ch4.ts setupPrologue가 붙인다) */
export const FRIEND_NAME = '클라라';

/** 새 5장부터 따라다니는 클라라의 반 친구 이름 (사용자 결정 2026-12-24. ch4.ts setupPrologue가 새 게임을 시작할 때 정해 둔다) */
export const CLASSMATE_NAME = '샤를로트';

/** 제 초상화·대치 그림이 따로 있는 클라라인가. 자유 시작에서 우연히 이름만 같은 주민은 아니다 */
export const isClara = (who: { id: number; name: string }) => who.name === FRIEND_NAME && G.students[0]?.id === who.id;

/** 새 5장(코드 6장)부터 따라다니는 클라라의 반 친구. 초상화·대치 그림·걷는 모습이 고정이다 (사용자 결정 2026-12-24). 남자아이가 뽑힌 판은 예전처럼 학생 그림 */
export const isClaraFriend = (who: { plannedClassmate?: boolean; gender?: 'M' | 'F' }) => !!who.plannedClassmate && who.gender === 'F';

/** name: 철의 기사는 직업이 아니라 이름으로 가린다. 관전에서도 제 그림으로 나온다 */
export function storyAppearance(story: Player['story'], isPlayer: boolean, name?: string) {
  if (isPlayer) return story === 'ch1' ? 'general' : 'hero';
  if (name === IRON_KNIGHT) return 'ironKnight';
}
