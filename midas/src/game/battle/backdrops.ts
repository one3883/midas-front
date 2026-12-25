// 대열 전투 배경 그림 (art/combat/bg/bg-<이름>.png|jpg). 프롬프트·이름 표는 art/combat/prompts-backgrounds.md
// 그림이 없는 장소는 지금처럼 CSS 하늘·산등성이·바위로 그린다.

const urls = import.meta.glob('../../../art/combat/bg/bg-*.{png,jpg,webp}', { eager: true, import: 'default' }) as Record<string, string>;

/** 이름(plaza 등)에 맞는 배경 그림 주소. 없으면 null */
export function backdropUrl(name: string | undefined): string | null {
  if (!name) return null;
  for (const ext of ['png', 'jpg', 'webp']) {
    const u = urls[`../../../art/combat/bg/bg-${name}.${ext}`];
    if (u) return u;
  }
  return null;
}
