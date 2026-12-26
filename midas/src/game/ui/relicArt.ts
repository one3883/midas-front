// 유물 그림: 소지품 창에서 유물을 누르면 뜨는 큰 그림 (art/relics/<유물 id>.webp).
// 그림을 더하려면 투명 배경 webp를 유물 id 이름으로 그 폴더에 넣기만 하면 된다 (배경 오려내기: scripts/cutout-art.mjs).
// 그림이 없는 유물은 소지품 창이 8×8 아이콘을 크게 그린다.

const urls = import.meta.glob('../../../art/relics/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const images = new Map<string, HTMLImageElement>();

export function relicArtUrl(id: string): string | undefined {
  return Object.entries(urls).find(([path]) => path.endsWith(`/${id}.webp`))?.[1];
}

/** 다 읽힌 그림. 그림이 없거나 아직 읽는 중이면 null */
export function relicArtImage(id: string): HTMLImageElement | null {
  let img = images.get(id);
  if (!img) {
    const url = relicArtUrl(id);
    if (!url || typeof Image === 'undefined') return null;
    img = new Image();
    img.src = url;
    images.set(id, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}
