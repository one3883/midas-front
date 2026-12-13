// 출연진 그림 주소 (art/combat/cast/<id>.png). 목록·고르기는 cast.ts에 있다.
const urls = import.meta.glob('../../../art/combat/cast/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** 출연진 id의 그림 주소. 아직 오리지 않았으면 null */
export const castUrl = (id: string): string | null => urls[`../../../art/combat/cast/${id}.png`] ?? null;
