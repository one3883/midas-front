// 유물 그림(art/relics/<유물 id>)과 재질 그림(art/materials/<art 이름>). 소지품 창의 유물 카드와 인물 창의 [재질]·[유물] 탭이 쓴다.
// 그림을 더하려면 webp·png·jpg를 그 이름으로 그 폴더에 넣기만 하면 된다 (배경 오려내기: scripts/cutout-art.mjs).
// 그림이 없는 유물은 소지품 창이 8×8 아이콘을 크게 그린다.

const urls = import.meta.glob(['../../../art/relics/*.{webp,png,jpg}', '../../../art/materials/*.{webp,png,jpg}'], { eager: true, import: 'default' }) as Record<string, string>;
const images = new Map<string, HTMLImageElement>();

const artUrl = (name: string): string | undefined => Object.entries(urls).find(([path]) => path.replace(/\.\w+$/, '').endsWith(`/art/${name}`))?.[1];

/** 재질 그림 (materials.json의 art) */
export const materialArtImage = (art: string) => artImage(`materials/${art}`);
export const relicArtImage = (id: string) => artImage(`relics/${id}`);

/** 다 읽힌 그림. 그림이 없거나 아직 읽는 중이면 null */
function artImage(id: string): HTMLImageElement | null {
  let img = images.get(id);
  if (!img) {
    const url = artUrl(id);
    if (!url || typeof Image === 'undefined') return null;
    img = new Image();
    img.src = url;
    images.set(id, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}
