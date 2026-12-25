// 대열 전투 시험판의 그림 주소. 사람은 출연진 그림, 짐승·뒤틀린 자·미카는 제 전투 그림을 쓴다.
import { castAttackUrl, castUrl } from '../battle/castArt';
import { LOOKS } from './monsters';
import type { Profile } from './roster';

const own = import.meta.glob(['../../../art/combat/{bear,dog,dolphin,forest-king,fox,frogfolk,kraken,moose,shark,sixleg,snake,tentacle}-{idle,attack}.png', '../../../art/combat/twisted/*.png', '../../../art/combat/hero/hero-m-01-{idle,attack}.png'], { eager: true, import: 'default' }) as Record<string, string>;
const file = (name: string) => own[`../../../art/combat/${name}.png`];
const ownUrl = (art: string, pose: string) => (art.startsWith('twisted/') ? file(art) : file(`${art === 'mika' ? 'hero/hero-m-01' : art}-${pose}`));
const WIDE = new Set(['bear', 'dog', 'dolphin', 'fox', 'frogfolk', 'moose', 'shark', 'sixleg', 'snake']);

export const idleUrl = (p: Profile) => ownUrl(p.art, 'idle') ?? castUrl(p.art) ?? '';
export const attackUrl = (p: Profile) => ownUrl(p.art, 'attack') ?? castAttackUrl(p.art) ?? idleUrl(p);
/** 옆으로 긴 짐승 그림 */
export const isBeast = (p: Profile) => WIDE.has(p.art);
/** 왼쪽을 보고 그린 그림 (사람 그림은 오른쪽을 본다) */
export const facesLeft = (p: Profile) => p.art !== 'mika' && !!ownUrl(p.art, 'idle');
/** 같은 그림을 나눠 쓰는 적을 가려 보게 색을 돌리는 각도 */
export const tintOf = (p: Profile) => (p.foe ? LOOKS.get(p.base)?.tint ?? 0 : 0);
