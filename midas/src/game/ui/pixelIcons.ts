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
  s: '#8a94a6', // 강철
  S: '#d2dae6', // 강철 밝은 면
  o: '#7a3e22', // 녹
  O: '#b8683a', // 녹 밝은 면
  t: '#7e786c', // 옛 돌
  T: '#c6bea8', // 옛 돌 밝은 면
  q: '#d07a1e', // 단풍 진
  Q: '#f4b04a', // 단풍 진 밝은 면
  v: '#3e7a5e', // 변이 비늘
  V: '#8fd6a6', // 변이 비늘 밝은 면
};

const ART: Record<string, string[]> = {
  // 요새 녹쇠: 녹이 슨 쇳덩이
  fortIron: [
    '........',
    '..kkkk..',
    '.kOOosk.',
    'kOoosSsk',
    'kooOossk',
    'kosoooOk',
    '.kkoook.',
    '...kkk..',
  ],
  // 신전 돌조각: 무늬가 남은 깨진 돌
  ruinStone: [
    '........',
    '...kkk..',
    '..kTTtk.',
    '.kTtTTtk',
    'kTtkkTtk',
    'kTtTtttk',
    '.kttttk.',
    '..kkkk..',
  ],
  // 붉은 단풍 진: 마개 막은 작은 병에 든 호박빛 진
  mapleResin: [
    '...kk...',
    '..kcck..',
    '..kwwk..',
    '.kqQqqk.',
    'kqQqqrqk',
    'kqqqqqqk',
    '.kqqqqk.',
    '..kkkk..',
  ],
  // 변이 비늘: 초록빛 겹비늘 한 장
  mutantScale: [
    '...kk...',
    '..kVVk..',
    '.kVvvVk.',
    'kVvVVvVk',
    'kvVvvVvk',
    '.kvVVvk.',
    '..kvvk..',
    '...kk...',
  ],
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
  // 방벽 유리판: 땅에 세우는 투명한 판
  glassWall: [
    '.kkkkkk.',
    'kaaWaaak',
    'kaWaaaak',
    'kWaaaaWk',
    'kaaaaWak',
    'kaaaWaak',
    'kaaaaaak',
    '.kkkkkk.',
  ],
  // 약점 자: 눈금이 새겨진 쇠 자
  weakRuler: [
    '.....kkk',
    '....kSSk',
    '...kSkSk',
    '..kSSSk.',
    '.kSkSk..',
    'kSSSk...',
    'kSSk....',
    'kkk.....',
  ],
  // 천리 신발: 목이 긴 가죽신
  farShoes: [
    '.kkkk...',
    '.kMMk...',
    '.kCck...',
    '.kCck...',
    '.kCckkk.',
    '.kCCCCCk',
    '.kccccck',
    '..kkkkk.',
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
  // 자물쇠 따개: 얇은 강철 갈고리
  lockpick: [
    '.....kk.',
    '....kSSk',
    '...kSk..',
    '..ksk...',
    '.ksk....',
    'kSk.....',
    'kk......',
    '........',
  ],
  // 만능 열쇠: 고풍스러운 금빛 열쇠
  skeletonKey: [
    '..kkkk..',
    '.kMYYMk.',
    '.kY..Yk.',
    '.kMYYMk.',
    '..kMMk..',
    '..kYk...',
    '..kYYk..',
    '..kYk...',
  ],
  // 마르지 않는 물뿌리개: 어두운 쇠 몸통, 주둥이와 아가리에서 넘치는 물
  endlessCan: [
    '..aBa...',
    '.B.kkkk.',
    'a.kBBakk',
    'kkkssSkk',
    'ksksSskk',
    '.kkttsk.',
    'B..kkkk.',
    'a.......',
  ],
  bambooRod: [
    '......kk',
    '.....kcS',
    '....kck.',
    '...kck..',
    '..kck...',
    '.kck....',
    'kck.....',
    'kk......',
  ],
  fiberglassRod: [
    '......kk',
    '.....kbS',
    '....kbk.',
    '...kbk..',
    '..kbk...',
    '.kck....',
    'kck.....',
    'kk......',
  ],
  iridiumRod: [
    '......kk',
    '.....kYS',
    '....kYk.',
    '...kMk..',
    '..kMk...',
    '.kbk....',
    'kbk.....',
    'kk......',
  ],
  trapBobber: [
    '...kk...',
    '..kwwk..',
    '.krrrrk.',
    '.krrrrk.',
    '.kwwwwk.',
    '..kSSk..',
    '...kk...',
    '........',
  ],
  // 힘 씻는 비누: 맑은 거품을 띤 부드러운 푸른빛 비누
  soap: [
    '........',
    '..kkkk..',
    '.kBWWBk.',
    'kBbbbbBk',
    'kbbwwbbk',
    '.kbbbbk.',
    '..kkkk..',
    '........',
  ],
  // 늘어나는 고무줄: 여러 번 감겨 팽팽한 붉고 노란 끈 고리
  rubberBand: [
    '........',
    '..kkkk..',
    '.krYYrk.',
    'krk..krk',
    'kYk..kYk',
    '.krYYrk.',
    '..kkkk..',
    '........',
  ],
  // 횃불: 주황 불꽃이 타오르는 나무 몽둥이
  torch: [
    '...ky...',
    '..krYr..',
    '..kYYk..',
    '..kcck..',
    '...kck..',
    '...kck..',
    '...kck..',
    '...kk...',
  ],
  // 나무 빗장: 문·궤짝에 다는 나무 잠금장치
  woodenLock: [
    '........',
    '.kkkkkk.',
    'kCCCCcck',
    'kcckkcck',
    'kCCkkCCk',
    '.kkkkkk.',
    '........',
    '........',
  ],
  // 쇠 자물쇠: 단단한 강철 자물쇠
  ironLock: [
    '..kkkk..',
    '.kS..Sk.',
    '.kS..Sk.',
    'kkSSSSkk',
    'ksSkkSsk',
    'ksskkssk',
    'kssssssk',
    '.kkkkkk.',
  ],
  // 닭: 붉은 벼슬과 흰 깃털
  chicken: [
    '..krrk..',
    '.kwwwwk.',
    'kwwkwwyk',
    'kwwwwwwk',
    '.kwwwwk.',
    '..kwwk..',
    '..ky.yk.',
    '........',
  ],
  // 양: 보송한 흰 양털과 검은 다리
  sheep: [
    '.kkkkkk.',
    'kWWWWWWk',
    'kWkkWWwk',
    'kWWWWwwk',
    'kwwwwwwk',
    '.kkkkkk.',
    '..kk.kk.',
    '........',
  ],
  // 소: 갈색 얼룩 젖소
  cow: [
    'k.kkkk.k',
    'kwkcckwk',
    'kwwwwwwk',
    'kwwccwwk',
    'kwwccwwk',
    '.kwwwwk.',
    '..kk.kk.',
    '........',
  ],
  // 계절 외 희귀 씨앗 묶음: 붉은 리본으로 묶은 씨앗 꾸러미
  rareSeedBundle: [
    '...kk...',
    '..kYYk..',
    '.kkrrkk.',
    'kCCwwCCk',
    'kCgYYgCk',
    'kCCCCCCk',
    '.kcccck.',
    '..kkkk..',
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
