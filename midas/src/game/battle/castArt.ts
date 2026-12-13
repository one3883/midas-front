// 출연진 그림 주소 (art/combat/cast/<id>.png). 목록·고르기는 cast.ts에 있다.
const urls = import.meta.glob('../../../art/combat/cast/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** 출연진 id의 그림 주소. 아직 오리지 않았으면 null */
export const castUrl = (id: string): string | null => urls[`../../../art/combat/cast/${id}.png`] ?? null;

// 공격 그림 (art/combat/cast-attack/<id>.png, scripts/build-cast.mjs가 대기 그림과 같은 배율로 만든다)
const attackUrls = import.meta.glob('../../../art/combat/cast-attack/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** 출연진 id의 공격 그림 주소. 아직 없으면 null (그때는 대기 그림으로 돌진한다) */
export const castAttackUrl = (id: string): string | null => attackUrls[`../../../art/combat/cast-attack/${id}.png`] ?? null;

// 피격 그림 (art/combat/cast-hit/<id>.png). 맞는 순간 잠깐 보인다
const hitUrls = import.meta.glob('../../../art/combat/cast-hit/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** 출연진 id의 피격 그림 주소. 아직 없으면 null (그때는 대기 그림이 흔들리기만 한다) */
export const castHitUrl = (id: string): string | null => hitUrls[`../../../art/combat/cast-hit/${id}.png`] ?? null;
