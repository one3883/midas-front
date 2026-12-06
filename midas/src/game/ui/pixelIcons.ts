// 직접 그린 8×8 도트 아이콘 (Minifantasy에 없는 유물 그림).
//
// 그리는 법: 글자 한 칸 = 픽셀 한 칸. 8줄 × 8글자.
//   '.' 는 빈칸, 나머지 글자는 아래 PALETTE에서 색을 찾는다.
//   Minifantasy 아이콘처럼 바깥 테두리는 짙은 색(k)으로 두르면 어느 바탕에서도 잘 보인다.
// 처음 쓸 때 한 번만 작은 캔버스에 찍어 두고, 그 뒤로는 drawImage로 붙인다.

import { ctx } from '../render/screen';

const PALETTE: Record<string, string> = {
  k: '#1a1418', // 테두리
  w: '#e8e0d0', // 유리·밀랍 밝은 면
  W: '#ffffff', // 반짝임
  b: '#5a6ee0', // 이슬 (푸른 보라)
  B: '#9fb0ff', // 이슬 밝은 면
  c: '#8a5a34', // 코르크·나무
  C: '#b07a48', // 나무 밝은 면
  m: '#b08850', // 청동 띠
  M: '#e0c080', // 청동 밝은 면
  a: '#9fe8f0', // 공기 수정
  y: '#f0e070', // 번개 돌
  Y: '#fffbd0', // 번개 돌 밝은 면
  r: '#b03030', // 붉은 끈
  g: '#c8b898', // 밀랍 그늘
};

const ART: Record<string, string[]> = {
  // 사흘 이슬: 코르크로 막은 작은 병에 든 푸른 이슬
  dew: [
    '...kk...',
    '..kcck..',
    '..kwwk..',
    '.kbBbbk.',
    'kbBbbbbk',
    'kbbbbbbk',
    '.kbbbbk.',
    '..kkkk..',
  ],
  // 바람통 팔찌: 청동 띠 위에 공기를 머금은 수정
  bracelet: [
    '...kk...',
    '..kaWk..',
    '.kkaakk.',
    'kMk..kmk',
    'kM....mk',
    'kmk..kmk',
    '.kmmmmk.',
    '..kkkk..',
  ],
  // 번개 지팡이: 나무 자루 끝에 번개를 머금은 돌
  wand: [
    '.....kk.',
    '....kYyk',
    '...kkyyk',
    '...kCkk.',
    '..kCk...',
    '.kck....',
    'kck.....',
    'kk......',
  ],
  // 대역 인형: 붉은 끈을 목에 건 밀랍 인형
  doll: [
    '..kkkk..',
    '.kwwwwk.',
    '.kwkkwk.',
    '.kgwwgk.',
    'kkrrrrkk',
    'kwkwwkwk',
    '.kwkkwk.',
    '.kk..kk.',
  ],
  // 바꾼 머리카락: 실처럼 묶인 금·갈색 머리카락 다발
  hair: [
    '...kk...',
    '..kYYk..',
    '.kYyyYk.',
    '.kYrrYk.',
    '..kYYk..',
    '..kYyk..',
    '.kY..Yk.',
    '.kk..kk.',
  ],
  // 엑스칼리버: 성스러운 금빛 검
  excalibur: [
    '......k.',
    '.....kYk',
    '....kWWk',
    '...kWWk.',
    '.kMkWk..',
    '..kYk...',
    '.kMk.k..',
    'kk......',
  ],
  // 하늘을 나는 옷: 푸른 바람을 품은 외투
  skyCloak: [
    '..kkkk..',
    '.kBWWBk.',
    'kbBBBBbk',
    'kbBwwBbk',
    'kbbbbbbk',
    'kbb..bbk',
    '.kb..bk.',
    '.kk..kk.',
  ],
  // 변환 재질 조각: 빛나는 광물성 조각
  matPart: [
    '........',
    '..kkkk..',
    '.kMYYMk.',
    '.kYWWYk.',
    '.kmmmmk.',
    '..kkkk..',
    '........',
    '........',
  ],
};

const cache: Record<string, HTMLCanvasElement> = {};

function bake(rows: string[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const g = c.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < 8; x++) {
      const col = PALETTE[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

/** 이 이름의 도트 아이콘이 있는지 */
export const hasPixelIcon = (id: string) => id in ART;

/** 도트 아이콘을 (x, y)에 그린다 */
export function pixelIcon(id: string, x: number, y: number) {
  const rows = ART[id];
  if (!rows) return;
  cache[id] ??= bake(rows);
  ctx.drawImage(cache[id], Math.round(x), Math.round(y));
}
