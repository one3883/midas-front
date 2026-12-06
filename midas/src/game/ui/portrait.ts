// 초상화: Minifantasy Portrait Generator 조각(32×32)을 겹쳐 사람마다 얼굴을 만든다.
// 같은 사람은 늘 같은 얼굴이 나오도록, 무작위 대신 사람 번호(id)로 고른다.
// 피부·머리색은 지도 위 그림(dress)과 맞추고, 옷은 직업으로 정한다.

import ironKnightPortraitUrl from './iron-knight-portrait.png';
import type { Npc, Player, RGB } from '../core/types';
import { P } from '../player/player';
import { storyAppearance } from '../prologue/appearance';
import { lazyImage, portraitCfg as C } from './assets';

const DIR = `${C.out}/`;

/** 직업 → 옷 */
const CLOTHES: Record<string, string> = {
  '농부': 'green_vest', '흙꾼': 'brown_leather_vest', '강꾼': 'grey_vest', '상인': 'yellow_doublet',
  '경비병': 'iron_breastplate', '경비대장': 'silver_breastplate', '기사': 'silver_breastplate', '교사': 'purple_robe',
  '학생': 'grey_vest', '아이': 'brown_leather_doublet', '헌터': 'red_brute', '보온석 관리인': 'orange_vest', '기둥': 'green_robe',
  '징세관': 'purple_doublet', '잡화점 주인': 'yellow_doublet', '잡화점 안주인': 'orange_vest', '잡화점 아들': 'brown_leather_doublet', '상단 호위': 'grey_brute', '무역주 상인': 'pink_doublet', '기둥 가문': 'green_robe',
};

/** 정수 하나에서 여러 선택을 뽑는 간단한 섞기 */
function hash(n: number, salt: number): number {
  let h = (n * 2654435761 + salt * 97531) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}
const pickH = <T>(arr: readonly T[], n: number, salt: number) => arr[hash(n, salt) % arr.length];

/** 지도 그림의 피부색 → 초상화 피부 */
function skinOf(rgb?: RGB): string {
  const r = rgb ? rgb[0] : 214;
  return r >= 225 ? 'white' : r >= 200 ? 'pale' : r >= 170 ? 'brown' : 'black';
}
/** 지도 그림의 머리색 → 초상화 머리색 */
function hairOf(rgb?: RGB): string {
  if (!rgb) return 'brown';
  const [r, g] = rgb;
  if (r > 140 && g > 140) return 'white';
  if (r >= 100 && g < 70) return 'red';
  if (r < 35) return 'black';
  return 'brown';
}

interface Face {
  skin: string;
  hair: string;
  style: string;
  brows: string;
  beard?: string;
  moustache?: string;
  eyes: string;
  nose: string;
  mouth: string;
  clothes: string;
  hat?: string;
  bg: string;
}

const storyFaces: Record<Exclude<ReturnType<typeof storyAppearance>, 'ironKnight' | undefined>, Face> = {
  hero: { skin: 'pale', hair: 'black', style: 'ponytail', brows: 'normal', eyes: 'round', nose: 'mini', mouth: 'neutral', clothes: 'blue_vest', bg: 'light_khaki' },
  general: { skin: 'brown', hair: 'blonde', style: 'long', brows: 'thick', moustache: 'horseshoe', eyes: 'narrow', nose: 'big', mouth: 'frown', clothes: 'yellow_doublet', bg: 'red' },
};

function faceOf(who: Npc): Face {
  const n = who;
  const id = n.id + 1;
  const old = n.age > 55;
  const adult = n.age >= 25;
  return {
    skin: skinOf(n.skin),
    hair: hairOf(n.hair),
    style: old && hash(id, 1) % 3 === 0 ? 'bald' : pickH(C.hairStyles.filter((s) => s !== 'bald'), id, 2),
    brows: pickH(C.brows, id, 3),
    beard: adult && hash(id, 4) % 3 === 0 ? pickH(C.beards, id, 5) : undefined,
    moustache: adult && hash(id, 6) % 5 === 1 ? pickH(C.moustaches, id, 7) : undefined,
    eyes: pickH(C.eyes, id, 8),
    nose: pickH(C.noses, id, 9),
    mouth: pickH(C.mouths, id, 10),
    clothes: CLOTHES[n.job] ?? 'brown_leather_vest',
    hat: n.job === '헌터' ? 'brown_leather_hood' : undefined,
    bg: n.outsider ? 'marine' : 'khaki',
  };
}

/** 겹칠 조각 파일들 (assets.json layerOrder 순서) */
function layers(f: Face): string[] {
  const L = [
    `common_bg_${f.bg}.png`,
    `human_${f.skin}_base.png`,
    `common_clothes_${f.clothes}.png`,
    `human_${f.skin}_ears_normal.png`,
    `human_eyes_${f.skin}_${f.eyes}_1.png`,
    `human_${f.skin}_nose_${f.nose}.png`,
    `human_${f.skin}_mouth_${f.mouth}.png`,
    `common_brows_${f.hair}_${f.brows}.png`,
  ];
  if (f.beard) L.push(`common_beard_${f.hair}_${f.beard}.png`);
  if (f.moustache) L.push(`common_moustache_${f.hair}_${f.moustache}.png`);
  if (f.style !== 'bald') L.push(`common_hair_${f.hair}_${f.style}.png`);
  if (f.hat) L.push(`common_hat_${f.hat}.png`);
  return L;
}

const cache = new Map<string, HTMLCanvasElement>();
let ironKnightImage: HTMLImageElement | undefined;

function loadIronKnightPortrait(): HTMLImageElement | null {
  if (!ironKnightImage) {
    ironKnightImage = new Image();
    ironKnightImage.src = ironKnightPortraitUrl;
  }
  return ironKnightImage.complete && ironKnightImage.naturalWidth ? ironKnightImage : null;
}

const familyUrls = import.meta.glob('./family-portraits/*.png', { eager: true, import: 'default' }) as Record<string,string>;
const familyImages = new Map<string, HTMLImageElement>();
export function familyPortrait(speaker: string) {
  const name = speaker.split(' · ')[0];
  const url = familyUrls['./family-portraits/' + name + '.png'];
  if (!url || !speaker.includes(' · ')) return null;
  let image = familyImages.get(name);
  if (!image) {
    image = new Image();
    image.src = url;
    familyImages.set(name,image);
  }
  return image.complete && image.naturalWidth ? image : null;
}

/** 픽셀 초상화는 합성한 캔버스, 철의 기사는 원본 이미지로 돌려준다. */
export function portraitOf(who: Npc | Player | '철의 기사'): HTMLCanvasElement | HTMLImageElement | null {
  const look = who === '철의 기사' ? 'ironKnight' : storyAppearance(P.story, !!who.isPlayer, 'job' in who ? who.job : undefined);
  if (look === 'ironKnight') return loadIronKnightPortrait();
  const npc = typeof who !== 'string' && !who.isPlayer ? who : undefined;
  const key = look ?? `n${npc!.id}|${npc!.job}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const imgs = layers(look ? storyFaces[look] : faceOf(npc!)).map((f) => lazyImage(DIR + f));
  if (imgs.some((i) => !i)) return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d')!;
  for (const im of imgs) g.drawImage(im!, 0, 0);
  cache.set(key, c);
  return c;
}
