// 대열 전투의 소리 고르기 (순수 계산). 트는 것은 ui/sfx.ts, 파일은 ui/sfxFiles.ts.
// 기술마다 소리를 따로 적지 않고 화면에 나오는 기술 이름을 읽는다. 적마다 이름을 바꿔 붙여도(combat/rowDuel.ts) 이름에 맞는 소리가 난다.
import type { SfxFileId } from '../ui/sfxFiles';
import { KNIGHTS } from '../battle/twistedArt';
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
/** 쇠를 두른 몸: 갑옷 입은 사람과 쇠로 굳은 뒤틀린 자, 판금 기사 모습의 뒤틀린 자 */
const METAL = new RegExp(`^(knight|partyTank|captain|teacherKnight|ironKnight)|^twisted/(steel|eye-prophet|verdict-hand|foot-soldier|banner-squire|empty-armor-(low|mid|tall)|${KNIGHTS.join('|')})$`);

/** 날붙이를 휘두르는 기술. 짐승의 가시·이빨과 바늘 같은 잔 연장은 빼고 */
const BLADE = /칼|검|베기|베어|긋기|째기|끊기|찌르|꿰|창/;
const NOT_BLADE = /칼자루|가시|작살|송곳|바늘/;

/** 휘두르거나 쏘는 순간. 칼은 날이 바람을 가르고, 쇳소리는 맞는 순간에만 난다 (hitSound) */
export function swingSound(name: string, ranged = false, from?: Who): SfxFileId {
  if (ranged && SHOOT.test(name)) return 'bow';
  const voice = from && voiceOf(from);
  return BLADE.test(name) && !NOT_BLADE.test(name) && (!voice || voice === 'twisted') ? 'blade' : 'swing';
}
/** 몸을 바꿔 쓰는 능력이면 그 소리 (치료처럼 돕는 능력도). 무기와 맨몸 기술은 null */
export function castSound(name: string, from?: Who, hostile = true): SfxFileId | null {
  if (hostile && from?.art === 'classmate') return 'transform'; // 샤를로트: 기술 이름은 직업에서 빌렸지만 그림은 하얀 빛이 바늘·갈고리·창·못이 된다
  if (/번개|지팡이로 지지기|지져/.test(name)) return 'cast_bolt';
  if (/얼음|서리|추위|얼리기|얼려/.test(name)) return 'cast_ice';
  if (/빛가루 한 방/.test(name)) return 'cast_burst'; // 토벌대 메이브의 한 방 (지도에서 터질 때와 같은 소리)
  if (/분사|제트|과열|억눌린/.test(name)) return 'cast_burst'; // 주인공의 깨어난 오른팔
  if (/점토/.test(name)) return 'cast_earth';
  if (/갑옷 (조각|손)/.test(name)) return 'transform'; // 뒤틀린 자가 제 갑옷으로 치는 기술
  return null;
}
/** 맞는 순간 */
export function hitSound(name: string, from: Who, to: Who): SfxFileId {
  const id = HITS.find(([re]) => re.test(name))?.[1] ?? (from?.art.startsWith('frostMage') ? 'ice' : 'hit_blunt');
  return id === 'hit_slash' && to && METAL.test(to.art) ? 'hit_metal' : id;
}
/** 맞은 자리에 번쩍이는 자국. 소리와 같은 표로 고르고, 날붙이는 찌르고 쏘는 것과 긋는 것을 가른다 */
export type Mark = 'slash' | 'stab' | 'claw' | 'bite' | 'blunt' | 'bolt' | 'ice' | 'poison';
const POINT = /쏘|화살|찌르|꿰|창|송곳|바늘|쑤시|꽂기|작살|가시|못|핵 노리기/;
export function markOf(name: string, from: Who): Mark {
  const id = hitSound(name, from, undefined);
  if (id === 'hit_slash') return POINT.test(name) ? 'stab' : 'slash';
  return id === 'hit_blunt' ? 'blunt' : id.replace('hit_', '') as Mark;
}
/** 주인공이 오른팔(클라라)을 깨우는 기술. 팔이 포효한다 */
export const wakesArm = (skill?: string) => skill === 'wake';
/** 덤비는 적의 울음. 사람은 울지 않는다 */
export function voiceOf(p: Pick<Profile, 'art'>): SfxFileId | null {
  if (p.art.startsWith('twisted/')) return 'twisted';
  if (p.art.startsWith('forest-king')) return 'giant';
  if (/^(shark|kraken|tentacle|frogfolk)/.test(p.art)) return 'deep';
  if (p.art.startsWith('snake')) return 'snake';
  return /^(bear|moose|dog|fox|sixleg)/.test(p.art) ? 'beast' : null;
}
