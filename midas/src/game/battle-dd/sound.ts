// 대열 전투의 소리 고르기 (순수 계산). 트는 것은 ui/sfx.ts, 파일은 ui/sfxFiles.ts.
// 기술마다 소리를 따로 적지 않고 화면에 나오는 기술 이름을 읽는다. 적마다 이름을 바꿔 붙여도(combat/rowDuel.ts) 이름에 맞는 소리가 난다.
import type { SfxFileId } from '../ui/sfxFiles';
import type { Profile } from './roster';

type Who = Pick<Profile, 'art'> | undefined;
const SHOOT = /쏘|화살/;
/** 위에서부터 먼저 맞는 줄을 쓴다 */
const HITS: [RegExp, SfxFileId][] = [
  [/번개|지팡이로 지지기/, 'bolt'],
  [/얼음|서리|추위|얼리기/, 'ice'],
  [/독|홀씨|이끼|신물|게우|약병|매운|매캐한|점토 뿜기/, 'poison'],
  [/물기|물어|씹|갉아|쪼기|개 달려들기|개 풀어/, 'hit_bite'],
  [/할퀴|찢기|뜯기|발톱/, 'hit_claw'],
  [/쏘|화살|칼|검|베기|베어|긋기|찌르|꿰|창|송곳|가위|바늘|째기|끊기|작살|갈고리|가시|도끼|토막|쑤시|꽂기|핵 노리기|쇠못/, 'hit_slash'],
];
/** 쇠를 두른 몸: 갑옷 입은 사람과 쇠로 굳은 뒤틀린 자 */
const METAL = /^(knight|captain|teacherKnight|ironKnight)|twisted\/steel/;

/** 휘두르거나 쏘는 순간 */
export const swingSound = (name: string, ranged = false): SfxFileId => (ranged && SHOOT.test(name) ? 'bow' : 'swing');
/** 맞는 순간 */
export function hitSound(name: string, from: Who, to: Who): SfxFileId {
  const id = HITS.find(([re]) => re.test(name))?.[1] ?? (from?.art.startsWith('frostMage') ? 'ice' : 'hit_blunt');
  return id === 'hit_slash' && to && METAL.test(to.art) ? 'hit_metal' : id;
}
/** 덤비는 적의 울음. 사람은 울지 않는다 */
export function voiceOf(p: Pick<Profile, 'art'>): SfxFileId | null {
  if (p.art.startsWith('twisted/')) return 'twisted';
  if (p.art.startsWith('forest-king')) return 'giant';
  if (/^(shark|kraken|tentacle|frogfolk)/.test(p.art)) return 'deep';
  if (p.art.startsWith('snake')) return 'snake';
  return /^(bear|moose|dog|fox|sixleg)/.test(p.art) ? 'beast' : null;
}
