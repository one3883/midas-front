// 출연진 그림 주소 (art/combat/cast/<id>.png). 목록·고르기는 cast.ts에 있다.
import { POSE_GROW, poseIds } from './cast';

const urls = import.meta.glob('../../../art/combat/cast/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** 출연진 id의 그림 주소. 아직 오리지 않았으면 null */
export const castUrl = (id: string): string | null => urls[`../../../art/combat/cast/${id}.png`] ?? null;

// 공격 그림 (art/combat/cast-attack/<id>.png, scripts/build-cast.mjs가 대기 그림과 같은 배율로 만든다)
const attackUrls = import.meta.glob('../../../art/combat/cast-attack/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** 제 그림이 없으면 같은 직업·성별 그림을 함께 쓴다 (cast.ts poseIds) */
const firstPose = (urls: Record<string, string>, dir: string, id: string): string | null => {
  for (const p of poseIds(id)) {
    const u = urls[`../../../art/combat/${dir}/${p}.png`];
    if (u) return u;
  }
  return null;
};

/** 출연진 id의 공격 그림 주소. 아무도 없으면 null (그때는 대기 그림으로 돌진한다) */
export const castAttackUrl = (id: string): string | null => firstPose(attackUrls, 'cast-attack', id);

// 맞는 그림 (art/combat/cast-hit/<id>.png). 없으면 대기 그림으로 맞는다
const hitUrls = import.meta.glob('../../../art/combat/cast-hit/*.png', { eager: true, import: 'default' }) as Record<string, string>;
export const castHitUrl = (id: string): string | null => firstPose(hitUrls, 'cast-hit', id);

// 기술마다 따로 그린 그림 (art/combat/cast-skill/<id>-<동작>.png)
const skillUrls = import.meta.glob('../../../art/combat/cast-skill/*.png', { eager: true, import: 'default' }) as Record<string, string>;
export const castSkillUrl = (id: string, name: string): string | undefined => skillUrls[`../../../art/combat/cast-skill/${id}-${name}.png`];

const grow = new Map(Object.entries(POSE_GROW).map(([name, k]) => [attackUrls[`../../../art/combat/${name}.png`] ?? skillUrls[`../../../art/combat/${name}.png`], k]));
/** 그림 주소에 곱할 배율 (cast.ts POSE_GROW). 그림을 빌려 쓰는 사람에게도 똑같이 걸린다 */
export const growOf = (url: string): number => grow.get(url) ?? 1;
