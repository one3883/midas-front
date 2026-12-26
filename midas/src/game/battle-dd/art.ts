// 대열 전투 시험판의 그림 주소. 사람은 출연진 그림, 짐승·뒤틀린 자·미카는 제 전투 그림을 쓴다.
import { castAttackUrl, castUrl } from '../battle/castArt';
import { LOOKS } from './monsters';
import type { Profile } from './roster';
import mikaDash from '../../../art/combat/hero/hero-m-01-jetdash.png';
import mikaSlam from '../../../art/combat/hero/hero-m-01-jetslam.png';
import mikaShot from '../../../art/combat/hero/hero-m-01-jetshot.png';
import heroineIdle from '../../../art/combat/heroine-idle.png';
import heroineAttack from '../../../art/combat/heroine-attack.png';
import claraIdle from '../../../art/combat/hero/clara-idle.png';
import claraAttack from '../../../art/combat/hero/clara-attack.png';
import classmateAttack from '../../../art/combat/hero/classmate-attack.png';

const own = import.meta.glob(['../../../art/combat/{bear,dog,dolphin,forest-king,fox,frogfolk,kraken,moose,shark,sixleg,snake,tentacle}-{idle,attack}.png', '../../../art/combat/twisted/*.png', '../../../art/combat/hero/hero-m-01-{idle,attack,awake,hit}.png'], { eager: true, import: 'default' }) as Record<string, string>;
const file = (name: string) => own[`../../../art/combat/${name}.png`];
const ownUrl = (art: string, pose: string) => (art.startsWith('twisted/') ? file(art) : file(`${art === 'mika' ? 'hero/hero-m-01' : art}-${pose}`));
/** 출연진 표에 없는 사람: 여자 주인공, 클라라, 클라라의 반 친구 */
const NAMED: Record<string, [string, string]> = { heroine: [heroineIdle, heroineAttack], clara: [claraIdle, claraAttack], classmate: [heroineIdle, classmateAttack] };
const WIDE = new Set(['bear', 'dog', 'dolphin', 'fox', 'frogfolk', 'moose', 'shark', 'sixleg', 'snake']);

/** 서 있는 그림. 미카는 오른팔이 깨어 있는 동안 다른 그림으로 선다 */
export const idleUrl = (p: Profile, awake = false): string => (awake ? ownUrl(p.art, 'awake') : undefined) ?? NAMED[p.art]?.[0] ?? ownUrl(p.art, 'idle') ?? castUrl(p.art) ?? '';
export const attackUrl = (p: Profile) => NAMED[p.art]?.[1] ?? ownUrl(p.art, 'attack') ?? castAttackUrl(p.art) ?? idleUrl(p);
/** 맞는 그림. 지금은 미카만 있다. 없으면 서 있는 그림으로 맞는다 */
export const hitUrl = (p: Profile): string | undefined => ownUrl(p.art, 'hit');
/** 미카가 제 오른팔을 다루는 기술은 무기를 든 그림이 맞지 않아 서 있는 그림으로 쓴다 */
const STANDING = new Set(['wake', 'sleep', 'hold']);
export const usesPose = (p: Profile, skill = '') => !(p.art === 'mika' && STANDING.has(skill));
/** 기술마다 따로 그린 공격 그림 (그림 이름 → 기술 id). 없는 기술은 attackUrl을 쓴다 */
const SKILL_ART: Record<string, Record<string, string>> = { mika: { dash: mikaDash, smash: mikaSlam, rake: mikaShot } };
export const skillUrls = (p: Profile): Record<string, string> => SKILL_ART[p.art] ?? {};
/** 옆으로 긴 짐승 그림 */
export const isBeast = (p: Profile) => WIDE.has(p.art);
/** 왼쪽을 보고 그린 그림 (사람 그림은 오른쪽을 본다) */
export const facesLeft = (p: Profile) => p.art !== 'mika' && !!ownUrl(p.art, 'idle');
/** 같은 그림을 나눠 쓰는 적을 가려 보게 색을 돌리는 각도 */
export const tintOf = (p: Profile) => p.tint ?? (p.foe ? LOOKS.get(p.base)?.tint ?? 0 : 0);
