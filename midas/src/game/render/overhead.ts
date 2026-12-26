// 지붕·나무 우듬지·울타리·장터 천막 등 서 있는 TMX 타일을 Y-정렬 전경으로 분리한다.
// 캐릭터가 나무 뒤나 지붕·처마 뒤에 서 있을 때는 전경 타일이 캐릭터 위에 그려져 자연스럽게 가려지고,
// 앞쪽에 서 있을 때는 캐릭터가 전경 위로 그려진다.

import { TRUNK_IDS } from '../map/map';
import { H, W, layers, places, tileSize, tilesets } from '../map/town';

export const TREE_OVERHEAD_LAYERS = ['나무와 들꽃', '숲 뒤줄', '숲 가운데줄', '숲 앞줄'] as const;
export const STRUCT_LAYER_NAME = '건물과 풍차';
export const PROP_LAYER_NAME = '울타리·우물·장터';
export const OVERHEAD_LAYER_NAMES: readonly string[] = [
  ...TREE_OVERHEAD_LAYERS,
  STRUCT_LAYER_NAME,
  PROP_LAYER_NAME,
];

export interface OverheadTile {
  gid: number;
  baseY: number;
  layerOrder: number;
  isStruct: boolean;
}

const GID_MASK = 0x1fffffff;

const tilesetByGid = (gid: number) => {
  const g = gid & GID_MASK;
  for (let i = tilesets.length - 1; i >= 0; i--) {
    if (g >= tilesets[i]!.firstgid) return tilesets[i]!;
  }
  return undefined;
};

const forestSet = tilesets.find((t) => t.name === '숲과 꽃밭');
const plainsPropSet = tilesets.find((t) => t.name === 'Minifantasy_ForgottenPlainsProps');
const farmPropSet = tilesets.find((t) => t.name === 'Minifantasy_FarmProps');
const tentSet = tilesets.find((t) => t.name === '장터 천막');
// 고원 나무집은 38줄 높이에 잎 사이가 비어 세로 줄이 끊긴다. 집 그림 칸은 모두 문 줄을 기준 y로 쓴다
const elfSet = tilesets.find((t) => t.name === '계절 나무집');
const elfDoor = places.find((o) => o.type === 'door' && o.name === '고원 나무집');
const elfDoorY = elfDoor ? Math.floor(Number(elfDoor.y) / tileSize) : -1;
const isElfHouse = (rawGid: number, y: number) => {
  const g = rawGid & GID_MASK;
  return !!elfSet && elfDoorY >= 0 && y <= elfDoorY && g >= elfSet.firstgid && g < elfSet.firstgid + elfSet.tilecount;
};

function inSet(g: number, ts?: { firstgid: number; tilecount: number }) {
  return !!ts && g >= ts.firstgid && g < ts.firstgid + ts.tilecount;
}

/** 나무 레이어에서 땅 꽃·낮은 풀을 빼고 키 큰 나무·차양 타일만 골라낸다 */
export function isTallTreeTile(rawGid: number): boolean {
  const g = rawGid & GID_MASK;
  if (!g) return false;
  if (inSet(g, plainsPropSet)) return true; // 잊힌 평원 나무 [19..21, 0..3]
  if (inSet(g, tentSet)) return true; // 장터 천막 차양
  if (inSet(g, forestSet) && forestSet) {
    const row = Math.floor((g - forestSet.firstgid) / forestSet.columns);
    return row >= 15; // 1~14줄은 바닥 들꽃·덤불, 15줄부터는 나무
  }
  if (inSet(g, farmPropSet) && farmPropSet) {
    const row = Math.floor((g - farmPropSet.firstgid) / farmPropSet.columns);
    return row >= 1 && row <= 4; // 1~4줄은 과수원 나무, 6줄 이하는 상자·통
  }
  return tilesetByGid(g) === plainsPropSet;
}

const isTrunk = (rawGid: number) => TRUNK_IDS.has(rawGid & GID_MASK);

export interface OverheadMap {
  /** 칸 번호(y*W+x)별 Y-정렬 대상 전경 타일 목록 (없으면 null) */
  byCell: (OverheadTile[] | null)[];
  /** 레이어별 전경으로 옮긴 칸 좌표 목록 (TilemapLayer에서 지워 중복 그리기를 막는다) */
  removedByLayer: Map<string, number[]>;
}

/** TMX의 나무·건물·장터 레이어에서 Y-정렬 전경 타일과 기준 y(baseY)를 계산한다 */
export function buildOverheadMap(): OverheadMap {
  const byCell: (OverheadTile[] | null)[] = new Array(W * H).fill(null);
  const removedByLayer = new Map<string, number[]>();

  OVERHEAD_LAYER_NAMES.forEach((name, layerOrder) => {
    const l = layers.find((x) => x.name === name);
    if (!l || !l.visible) return;
    const removed: number[] = [];
    const isStruct = name === STRUCT_LAYER_NAME;
    const isTreeLayer = (TREE_OVERHEAD_LAYERS as readonly string[]).includes(name);
    const data = l.data;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = y * W + x;
        const gid = data[idx]!;
        if (!gid) continue;
        if (isTreeLayer && !isTallTreeTile(gid)) continue;

        let baseY: number;
        if (isTreeLayer) {
          // 같은 열 아래로 이어지는 나무 기둥·줄기 바닥(TRUNK)까지 내려가며 기준 y를 찾는다.
          let yy = y;
          const maxScan = Math.min(H - 1, y + 7);
          while (yy < maxScan) {
            const curTrunk = isTrunk(data[yy * W + x]!);
            const nextGid = data[(yy + 1) * W + x]!;
            const nextTall = isTallTreeTile(nextGid);
            if (!nextTall) break;
            // 앞쪽 줄기 칸을 막 지났으면 뒤 나무와 합치지 않고 멈춘다
            if (curTrunk && !isTrunk(nextGid)) break;
            yy++;
          }
          baseY = yy;
          // 좌우로 뻗은 우듬지 끝자락은 바로 옆 칸(+1줄 아래까지)에 있는 줄기와 같은 깊이를 쓴다
          if (!isTrunk(data[yy * W + x]!)) {
            for (const dx of [-1, 1]) {
              const nx = x + dx;
              if (nx < 0 || nx >= W) continue;
              if (yy + 1 < H && isTrunk(data[(yy + 1) * W + nx]!)) {
                baseY = Math.max(baseY, yy + 1);
              }
            }
          }
        } else {
          // 건물·울타리·천막은 세로로 맞닿은 기둥의 가장 아래 칸이 기준 y
          let yy = y;
          const maxScan = Math.min(H - 1, y + 18);
          while (yy < maxScan && data[(yy + 1) * W + x]! > 0) yy++;
          baseY = isElfHouse(gid, y) ? elfDoorY : yy;
        }

        let bucket = byCell[idx];
        if (!bucket) byCell[idx] = bucket = [];
        bucket.push({ gid: gid & GID_MASK, baseY, layerOrder, isStruct });
        removed.push(idx);
      }
    }
    removedByLayer.set(name, removed);
  });

  return { byCell, removedByLayer };
}

/**
 * 깊이가 같으면 나중에 그린 그림이 위에 오게 그린 순서(order)를 아주 조금 더한다.
 * Phaser는 깊이가 같은 그림을 지난 프레임에 놓인 순서대로 두는데, 그림 객체를 프레임마다 돌려 써서 그 순서가 뒤바뀐다(겹친 성벽과 탑이 번갈아 보였다).
 * 한 화면에 수만 장을 그려도 일부러 띄운 가장 작은 차이(1e-7)를 넘지 않는다.
 */
export const drawOrderDepth = (depth: number, order: number) => depth + order * 1e-12;
