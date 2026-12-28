import cropData from '../../../data/crops.json';
import type { Season } from '../core/time';
import { H, W } from './map';

export interface Crop {
  name: string;
  /** 어떤 식물인지 한두 문장 (소지품·상점 설명 앞머리) */
  desc: string;
  /** 씨앗 자체의 생김새 한두 문장 (씨앗 칸 설명 앞머리) */
  seedDesc: string;
  /** 거둔 것을 세는 말 (단, 자루) */
  unit: string;
  /** 소지품에서 이 작물 씨앗의 id. 등잔밀은 옛 저장과 맞추려고 'seed'다 */
  seedItem: string;
  growthDays: number;
  seedPrice: number;
  /** 무역주 상단이 파는 하룻밤 씨앗 값. 없으면 하룻밤 씨앗이 없는 작물이다 */
  overnightSeedPrice?: number;
  salePrice: number;
  /** 한 칸을 거둘 때 얻는 수확량 (기본 1, 하룻밤 씨앗은 항상 1) */
  harvestYield?: number;
  /** 한 단(단위)이 제공하는 끼니 수 */
  foodMeals: number;
  regrows: boolean;
  /** 다시 자라는 작물이 거둔 뒤 다시 여물기까지 젖은 자정 수 */
  regrowDays?: number;
  sowingSeasons: Season[];
  /**
   * 한 계절에 걸쳐 자라는 비싼 작물 (비율 2.0). NPC 농가는 사지 않고, 행상이 깎아 주지 않으며,
   * 물을 못 받아도 하루 더 버틴다 (DRY_GRACE)
   */
  premium?: boolean;
  /** 뿌리가 깊어 물이 없어도 자정마다 자라고 마르지 않는다 (하늘줄기) */
  noWater?: boolean;
  /** 다 자라면 거두지 않고 타고 올라 하늘섬으로 간다 (player/skyIsland.ts) */
  sky?: boolean;
  /**
   * 씨앗창고 마법사가 버린 실패작 씨앗. 가게에서 팔지 않고, NPC 농가가 심지 않으며, 취향·축제 목록에 넣지 않는다.
   * merge: 다 익은 2×2가 자정에 큰 하나로 합쳐진다 (mergeRipePlants)
   */
  special?: 'merge';
  /** 합쳐진 큰 작물 하나를 거둘 때 얻는 수확량 */
  mergedYield?: number;
  /** growthX는 자라는 단계 그림의 x 목록. 길이가 growthDays + 1보다 짧으면 성장도에 비율로 펼쳐 쓴다 (growthFrame) */
  sprite: { sheet: string; y: number; width: number; height: number; growthX: number[]; harvestX: number };
}

export const CROPS = cropData as Record<string, Crop>;
/** 작물의 순서 번호. plantKind에는 이 배열의 위치 + 1을 적는다.
 *  저장 파일이 이 번호를 쓰므로 새 작물은 crops.json 맨 뒤에 붙이고, 순서를 바꾸지 않는다 */
export const CROP_IDS = Object.keys(CROPS);
/** 취향·축제처럼 작물을 두루 고르는 목록. 특별한 작물을 더해도 이 목록은 그대로라 기존 주민의 취향이 바뀌지 않는다 */
export const ORDINARY_CROP_IDS = CROP_IDS.filter((id) => !CROPS[id].sky && !CROPS[id].special);
export const WHEAT_ID = 'lampWheat';
export const wheat = CROPS[WHEAT_ID];

// 칸마다 두 값을 둔다.
// plantKind: 0은 빈 칸, n은 CROP_IDS[n - 1] 작물.
// plantStage: 1은 막 심은 씨앗이다. 젖은 채로 자정을 지날 때마다 1씩 자란다.
//   하룻밤 씨앗은 -1로 적어 다음 자정에 바로 여물게 한다.
export const OVERNIGHT_SEED = -1;
export const plantKind = new Uint8Array(W * H);
// Int8(최대 127)로는 170일 자라는 금빛해바라기(완숙 171)를 담지 못해 Int16을 쓴다.
// 저장은 숫자 배열이라 옛 저장도 그대로 읽힌다 (save.ts)
export const plantStage = new Int16Array(W * H);

export const ripeStageOf = (c: Crop) => 1 + c.growthDays;

/**
 * 성장도 stage일 때 그릴 그림의 growthX 칸 번호(0부터).
 * 그림이 성장도마다 한 칸씩 있으면(길이 = growthDays + 1) stage - 1과 같고,
 * 80일 작물처럼 그림이 몇 장뿐이면 성장도를 그림 수에 비율로 나눈다.
 * 완숙(ripe)은 언제나 마지막 그림이다.
 */
export function growthFrame(c: Crop, stage: number): number {
  const n = c.sprite.growthX.length;
  const ripe = ripeStageOf(c);
  const s = Math.min(ripe, Math.max(1, stage));
  return Math.min(n, Math.ceil((s * n) / ripe)) - 1;
}

/** 이 계절이 작물의 제철인가 (제철 = 씨를 뿌릴 수 있는 계절) */
export const inSeason = (c: Crop, s: Season) => c.sowingSeasons.includes(s);

/** 칸 i에 자라는 작물. 빈 칸이면 null */
export function cropAt(i: number): Crop | null {
  return plantKind[i] ? CROPS[CROP_IDS[plantKind[i] - 1]] : null;
}

export function cropIdAt(i: number): string | null {
  return plantKind[i] ? CROP_IDS[plantKind[i] - 1] : null;
}

// plantDry: 자라는 중인 작물이 물 없이 연달아 지난 자정 수.
//   1이면 자라지 않을 뿐이고, WILT_AT부터 시들고, DIE_AT이 되면 말라 죽는다.
//   죽은 작물은 그 성장도 그림을 갈색으로 그리고, 낫으로 걷어낼 때까지 고랑을 차지한다.
export const WILT_AT = 2;
export const DIE_AT = 3;
/** 비싼 작물(premium)은 시들고 죽는 날이 하루씩 늦다 */
export const DRY_GRACE = 1;
export const plantDry = new Uint8Array(W * H);

const grace = (c: Crop | null) => (c?.premium ? DRY_GRACE : 0);
/** 이 작물이 시들기 시작하는 마른 자정 수 */
export const wiltAtOf = (c: Crop | null) => WILT_AT + grace(c);
/** 이 작물이 말라 죽는 마른 자정 수 */
export const dieAtOf = (c: Crop | null) => DIE_AT + grace(c);

export function plant(i: number, id: string, overnight: boolean) {
  plantKind[i] = CROP_IDS.indexOf(id) + 1;
  plantStage[i] = overnight ? OVERNIGHT_SEED : 1;
  plantDry[i] = 0;
}

export function clearPlant(i: number) {
  const big = bigPlantOf(i);
  if (big >= 0) bigPlants.delete(big);
  plantKind[i] = 0;
  plantStage[i] = 0;
  plantDry[i] = 0;
}

// bigPlants: 2×2가 합쳐진 큰 작물의 왼쪽 위 칸들. 네 칸의 plantKind·plantStage는 그대로 다 익은 상태로 둔다.
export const bigPlants = new Set<number>();
/** 왼쪽 위가 i인 2×2 네 칸 */
const squareAt = (i: number) => [i, i + 1, i + W, i + W + 1];

/** 칸 i를 덮은 큰 작물의 왼쪽 위 칸 (없으면 -1) */
export function bigPlantOf(i: number): number {
  if (!bigPlants.size) return -1;
  for (const a of [i, i - 1, i - W, i - W - 1]) if (bigPlants.has(a)) return a;
  return -1;
}

/** 왼쪽 위가 i인 2×2가 모두 다 익은 같은 '합쳐지는' 작물이고, 아직 합쳐지지 않았나 */
function canMergeAt(i: number): boolean {
  if (!plantKind[i] || CROPS[CROP_IDS[plantKind[i] - 1]]?.special !== 'merge') return false;
  if (i % W === W - 1 || i + W >= W * H) return false;
  return squareAt(i).every((c) => plantKind[c] === plantKind[i] && isRipe(c) && bigPlantOf(c) < 0);
}

/** 자정 성장 뒤: 다 익은 2×2를 큰 하나로 합친다. 왼쪽 위 칸부터 차례로 짝을 짓는다. 새로 합쳐진 수를 돌려준다 */
export function mergeRipePlants(): number {
  let merged = 0;
  for (let i = 0; i < plantKind.length; i++) {
    if (!canMergeAt(i)) continue;
    bigPlants.add(i);
    merged++;
  }
  return merged;
}

/** 저장된 큰 작물을 되살린다. 네 칸이 온전하지 않은 것은 버린다 (옛 저장에는 없다) */
export function restoreBigPlants(saved: unknown) {
  bigPlants.clear();
  if (!Array.isArray(saved)) return;
  for (const i of saved) if (Number.isInteger(i) && i >= 0 && canMergeAt(i)) bigPlants.add(i);
}

export const isDead = (i: number) => plantKind[i] > 0 && plantDry[i] >= dieAtOf(cropAt(i));
export const isWilted = (i: number) => {
  if (!plantKind[i]) return false;
  const c = cropAt(i);
  return plantDry[i] >= wiltAtOf(c) && plantDry[i] < dieAtOf(c);
};

export function isRipe(i: number) {
  const c = cropAt(i);
  return !!c && !isDead(i) && plantStage[i] >= ripeStageOf(c);
}

/**
 * 자정 한 번의 성장. wet = 지난 하루 동안 흙이 젖어 있었는가.
 * 돌려주는 값: 이번 자정에 새로 시들었으면 'wilt', 말라 죽었으면 'die'
 */
export function growAt(i: number, wet: boolean): 'wilt' | 'die' | null {
  const c = cropAt(i);
  if (!c || isDead(i)) return null;
  if (plantStage[i] === OVERNIGHT_SEED) {
    // 하룻밤 씨앗은 일반 완숙과 구분하기 위해 ripeStageOf + 1로 둔다 (수확량 1)
    plantStage[i] = ripeStageOf(c) + 1;
    return null;
  }
  // 다 익은 이삭은 물이 없어도 시들지 않는다
  if (plantStage[i] <= 0 || plantStage[i] >= ripeStageOf(c)) return null;
  if (wet || c.noWater) {
    // 시든 작물은 되살아나는 데 그 밤을 쓰고, 다음 밤부터 다시 자란다
    if (plantDry[i] < wiltAtOf(c)) plantStage[i]++;
    plantDry[i] = 0;
    return null;
  }
  plantDry[i]++;
  return plantDry[i] === dieAtOf(c) ? 'die' : plantDry[i] === wiltAtOf(c) ? 'wilt' : null;
}

export function harvestQtyAt(i: number): number {
  const c = cropAt(i);
  if (!c || !isRipe(i)) return 0;
  if (bigPlantOf(i) >= 0) return c.mergedYield ?? 4;
  return plantStage[i] > ripeStageOf(c) ? 1 : (c.harvestYield ?? 1);
}

/**
 * 칸 i의 작물을 거둔다. 다시 자라는 작물은 제철이면 regrowDays만큼 덜 자란 상태로 남고,
 * 아니면(또는 다시 자라지 않는 작물이면) 고랑이 빈다. 거둔 작물 id를 돌려준다.
 */
export function harvestAt(i: number, season: Season): string | null {
  const c = cropAt(i);
  const id = cropIdAt(i);
  if (!c || !id || !isRipe(i)) return null;
  const big = bigPlantOf(i);
  if (big >= 0) {
    for (const cell of squareAt(big)) clearPlant(cell); // 어느 칸을 베어도 네 칸이 함께 빈다
    return id;
  }
  if (c.regrows && inSeason(c, season)) {
    plantStage[i] = ripeStageOf(c) - (c.regrowDays ?? c.growthDays);
    plantDry[i] = 0;
  } else clearPlant(i);
  return id;
}

/**
 * 계절이 바뀐 첫 자정. 새 계절이 제철이 아닌 작물 가운데 덜 자란 것은 말라 죽는다.
 * 다 익은 것은 남아서 거둘 수 있다 (다시 자라는 작물도 그 뒤엔 다시 자라지 않는다).
 * 하룻밤 씨앗은 철을 가리지 않는다. 이번에 죽었으면 true.
 */
export function seasonTurnAt(i: number, season: Season): boolean {
  const c = cropAt(i);
  if (!c || isDead(i) || isRipe(i) || plantStage[i] === OVERNIGHT_SEED || inSeason(c, season)) return false;
  plantDry[i] = dieAtOf(c);
  return true;
}
