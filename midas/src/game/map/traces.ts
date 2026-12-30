// 지도 위에 남는 흔적: 밭의 작물, 핏자국·사체, 무덤.
// 작물 초기값을 씨앗 난수로 정하므로 map.ts 바로 다음에 실행되어야 한다 (이 파일이 map.ts를 import하므로 자동으로 그렇게 된다).

import { R } from '../core/random';
import { G } from '../core/state';
import { H, I, W, graveCenter, tile, underArt } from './map';
import { FIELD, HOME_FIELD, GRAVE, LAKE, RIVER, SOIL, WALL, WILD } from './tiles';
import { inSouthwest } from './southwestPlan';

/** 밭 칸마다 작물 자란 정도 (옛 저장 이관용) */
export const crop = new Uint8Array(W * H);
// 마을 생성 난수 순서를 보존하기 위해 초기 루프만 유지하고, 실제 작물은 plantKind/plantStage로 자란다.
for (let i = 0; i < tile.length; i++) {
  if (tile[i] === FIELD || tile[i] === HOME_FIELD) {
    R(4);
  }
}
export const BARE = 0, TILLED = 1, WATERED = 2;
export const farmSoil = new Uint8Array(W * H);
/** 마을 밭(FIELD) 칸별 소유 집 번호 (B 인덱스, -1 = 주인 없음) */
export const fieldOwner = new Int16Array(W * H).fill(-1);

export type DecalKind = 'blood' | 'dog' | 'shell' | 'ash' | 'bear' | 'snake' | 'moose' | 'fox' | 'badger' | 'squirrel' | 'crate' | 'repair';
export interface Decal {
  k: DecalKind;
  until: number; // 이 시각(G.mins)이 지나면 사라진다
}

/** 칸 번호 → 흔적 */
export const decals = new Map<number, Decal>();
/** 칸 번호 → 묻힌 사람 이름 */
export const graves = new Map<number, string>();

export const DECAL_D: Record<DecalKind, string> = {
  blood: '마른 핏자국. 무언가 여기서 다쳤다.',
  dog: '들개 사체. 아침이면 누군가 치울 것이다.',
  bear: '쓰러진 곰 사체. 사냥꾼이 손질할 만한 두꺼운 가죽이 남았다.',
  snake: '죽은 독사. 덤불 아래 축 늘어져 있다.',
  moose: '쓰러진 큰사슴. 뿔과 고기가 남았다.',
  fox: '여우 사체. 붉은 털이 흙에 묻었다.',
  badger: '오소리 사체.',
  squirrel: '작은 다람쥐 사체.',
  shell: '뒤틀린 자의 갑옷 껍데기. 몸은 이미 누가 가져갔다.',
  ash: '검게 그을린 땅에 흰 재가 남았다. 누군가 여기서 태워졌다.',
  crate: '부서진 상자와 쏟아진 짐. 간밤에 누군가 여기서 소란을 피웠다.',
  repair: '부서진 문짝에 새 판자를 덧대 못질한 자국. 누가 억지로 열려 했다.',
};

/** (x, y)에 흔적을 dur분 동안 남긴다. 사체 위에 핏자국은 덮어쓰지 않는다 */
export function addDecal(x: number, y: number, k: DecalKind, dur: number) {
  const i = I(x, y);
  const t = tile[i];
  if (t === RIVER || t === LAKE || t === WALL) return;
  const cur = decals.get(i);
  if (cur && cur.k !== 'blood' && k === 'blood') return;
  decals.set(i, { k, until: G.mins + dur });
}

/** 무덤을 팔 수 있는 맨땅인가. 무덤 터는 남서 지역(WILD)의 남문 서쪽 길가에 있다 */
export const graveSoil = (i: number) => (tile[i] === SOIL || (tile[i] === WILD && inSouthwest(i % W, Math.floor(i / W)))) && !decals.has(i) && !underArt.has(i);

/** 무덤 자리: 남문 서쪽 길가의 묘지(지도의 '무덤 터')에서 가장 가까운 빈 흙 칸. skip = 이미 다른 시신을 끌고 가기로 한 칸 */
export function graveSpot(skip: (i: number) => boolean = () => false): [number, number] {
  let best: [number, number] = [graveCenter[0], graveCenter[1]];
  let bd = 1e9;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = I(x, y);
      if (!graveSoil(i) || skip(i)) continue;
      const d = Math.hypot(x - graveCenter[0], y - graveCenter[1]);
      if (d < bd) {
        bd = d;
        best = [x, y];
      }
    }
  }
  return best;
}

/** 무덤을 판다. at이 없으면 무덤 자리(graveSpot)에 */
export function digGrave(name: string, at?: [number, number]) {
  const [x, y] = at ?? graveSpot();
  tile[I(x, y)] = GRAVE;
  graves.set(I(x, y), name);
}
