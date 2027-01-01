// 대열 전투 시험판의 그림 주소. 사람은 출연진 그림, 짐승·뒤틀린 자·미카는 제 전투 그림을 쓴다.
import { castAttackUrl, castHitUrl, castSkillUrl, castUrl } from '../battle/castArt';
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
import blastScene from '../../../art/combat/scene/partyBlast-f-01.webp';

const own = import.meta.glob(['../../../art/combat/{bear,dog,dolphin,forest-king,fox,frogfolk,kraken,moose,shark,sixleg,snake,tentacle}-{idle,attack}.png', '../../../art/combat/twisted/*.png', '../../../art/combat/hero/hero-m-01-{idle,attack,awake,hit}.png'], { eager: true, import: 'default' }) as Record<string, string>;
const file = (name: string) => own[`../../../art/combat/${name}.png`];
const ownUrl = (art: string, pose: string) => (art.startsWith('twisted/') ? file(art) : file(`${art === 'mika' ? 'hero/hero-m-01' : art}-${pose}`));
/** 출연진 표에 없는 사람: 여자 주인공, 클라라, 클라라의 반 친구 */
const NAMED: Record<string, [string, string]> = { heroine: [heroineIdle, heroineAttack], clara: [claraIdle, claraAttack], classmate: [heroineIdle, classmateAttack] };
const WIDE = new Set(['bear', 'dog', 'dolphin', 'fox', 'frogfolk', 'moose', 'shark', 'sixleg', 'snake', 'twisted/obsidian-hound']);

/** 서 있는 그림. 미카는 오른팔이 깨어 있는 동안 다른 그림으로 선다 */
export const idleUrl = (p: Profile, awake = false): string => (awake ? ownUrl(p.art, 'awake') : undefined) ?? NAMED[p.art]?.[0] ?? ownUrl(p.art, 'idle') ?? castUrl(p.art) ?? '';
export const attackUrl = (p: Profile) => NAMED[p.art]?.[1] ?? ownUrl(p.art, 'attack') ?? castAttackUrl(p.art) ?? idleUrl(p);
/** 맞는 그림. 미카와 토벌대 네 사람이 있다. 없으면 서 있는 그림으로 맞는다 */
export const hitUrl = (p: Profile): string | undefined => ownUrl(p.art, 'hit') ?? castHitUrl(p.art) ?? undefined;
/** 미카가 점토나 제 오른팔을 다루는 기술은 칼로 치는 그림이 맞지 않아 서 있는 그림으로 쓴다. 역분사 회피는 돌진 그림을, 억눌린 발톱은 휩쓸기 그림을 함께 쓴다 */
const STANDING = new Set(['wake', 'sleep', 'hold', 'bind', 'spew']);
/** 메이브의 공격 그림은 지팡이로 후리는 것이라, 한 방(장면이 따로 있다)과 엎어지기는 서 있는 그림으로 한다 */
export const usesPose = (p: Profile, skill = '') => !(p.art === 'mika' && STANDING.has(skill)) && !(p.art === 'partyBlast-f-01' && ['blast', 'spent'].includes(skill)) && !(Object.hasOwn(CALM, p.art) && CALM[p.art].has(skill));
/** 무기를 휘두르지 않는 기술은 서 있는 그림으로 쓴다. 라그나의 호통은 아직 제 그림이 없다 */
const CALM: Record<string, Set<string>> = { ragna: new Set(['guard', 'roar', 'order', 'ready']), oliver: new Set(['shout', 'fire']) };
/** 기술마다 따로 그린 공격 그림 (그림 이름 → 기술 id). 없는 기술은 attackUrl을 쓴다 */
const SKILL_ART: Record<string, Record<string, string>> = { mika: { dash: mikaDash, back: mikaDash, smash: mikaSlam, claw: mikaShot, rake: mikaShot } };
/** 출연진의 기술 그림: 기술 id → 동작 이름 (cast.json skillArt) */
const CAST_SKILLS: Record<string, Record<string, string>> = {
  'partyBlast-f-01': { gather: 'gather' },
  'partyTank-f-01': { steel: 'guard' },
  'partyWater-f-01': { mend: 'fan', mendAll: 'fan', cane: 'fist', resolve: 'fist' },
  'partyWit-m-01': { collect: 'bow', prey: 'boost' },
  // 라그나·올리버·샤를로트 (scripts/build-four.mjs). 라그나의 밀어붙이기는 제 그림이 나올 때까지 꿰뚫기 그림을 쓴다
  ragna: { far: 'far', counter: 'counter', ram: 'far' },
  oliver: { guard: 'guard' }, // 동료 앞에 끼어드는 순간 (view.ts strike)
};
for (const [id, list] of Object.entries(CAST_SKILLS)) SKILL_ART[id] = Object.fromEntries(Object.entries(list).flatMap(([skill, name]) => { const url = castSkillUrl(id, name); return url ? [[skill, url]] : []; }));
// 샤를로트는 서 있는 그림이 'classmate'라 따로 잇는다. 기술 id는 빌려 온 원래 기술의 것이다 (combat/materialSkills.ts)
SKILL_ART.classmate = Object.fromEntries(Object.entries({ needle: 'needle', lunge: 'hook', shoveOff: 'lance', pin: 'nails' }).flatMap(([skill, name]) => { const url = castSkillUrl('charlotte', name); return url ? [[skill, url]] : []; }));
/** 쓰는 순간 전투 칸을 가득 채우는 장면 (토벌대 메이브의 한 방) */
export const sceneUrl = (p: Profile, skill = ''): string | undefined => (p.art === 'partyBlast-f-01' && skill === 'blast' ? blastScene : undefined);
export const skillUrls = (p: Profile): Record<string, string> => SKILL_ART[p.art] ?? {};
/** 옆으로 긴 짐승 그림 */
export const isBeast = (p: Profile) => WIDE.has(p.art);
/** 왼쪽을 보고 그린 그림 (사람 그림은 오른쪽을 본다) */
export const facesLeft = (p: Profile) => p.art !== 'mika' && !!ownUrl(p.art, 'idle');
/** 같은 그림을 나눠 쓰는 적을 가려 보게 색을 돌리는 각도 */
export const tintOf = (p: Profile) => p.tint ?? (p.foe ? LOOKS.get(p.base)?.tint ?? 0 : 0);
