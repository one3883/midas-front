// 등잔주 NPC 생계 경제: 농가 밭 소유·경작·파종·물주기·수확, 품일, 장터 곡식 매매, 21시 식사.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf, isWet, seasonOf, type Season } from '../core/time';
import type { Building, CarryBundle, LaborJob, Npc, Plan, Pos } from '../core/types';
import { CROP_IDS, CROPS, WHEAT_ID, cropIdAt, isDead, isRipe, isWilted, plantKind } from '../map/crops';
import { B, H, I, W, fieldT, generalStore, houses, indoor, INN_LOFT, innH, marketT, outsideOf, parentsH, tile, insideHome } from '../map/map';
import { cheb, roadPath } from '../map/path';
import { FIELD, WELL } from '../map/tiles';
import { BARE, TILLED, WATERED, farmSoil, fieldOwner } from '../map/traces';
import { P } from '../player/player';
import { CAN_CAPACITY, sickleCropCell, sowCropCell, tillSoilCell, waterSoilCell } from '../rules/farming';
import { ORE_PRICES } from '../rules/gathering';
import { lostParts } from '../units/body';
import { family } from '../units/people';
import { withdrawnToday } from '../units/coping';
import { householdOf, livestockSummary } from './households';
import { ateOutMeals } from './dishes';
import { closeSupper } from './supper';
import { consumeEdibleGoodsForDinner, edibleGoodsMealsOf, formatGoodsStock, GOODS } from './goods';
import { defaultLockOf } from './storage';
import { noteDeed } from './fieldDeeds';
import { bondPlanFor, boundNow } from './knightSchool';

export const PLOT_SIZE = 24;
export const LABOR_RATE = 1; // 완료한 밭일 1칸당 품삯(닢)
export const FARMER_DAY_CAPACITY = 12; // 농부 1명이 하루에 혼자 처리하는 기준 작업량
export const CARRY_CAP = 4; // 두 팔에 한 번에 안아 나르는 최대 수확량
export const MARKET_CARRY_CAP = 8; // 한 번에 집과 장터 사이를 나르는 최대 곡식 수량
export const FOOD_RESERVE_DAYS = 3; // 장터 출품 전 집에 남기는 식량 일수
export const MARKET_TARGET_DAYS = 2; // 장터에서 식량 구매 시 채우는 목표 일수
export const STORE_INITIAL_MONEY = 60; // 잡화점이 수확물을 사들이는 초기 운영 자금
export const STORE_STOCK_CAP_MEALS = 240; // 잡화점이 농가 곡식을 사들여 쌓아 두는 끼니 한도
export const STORE_GRAIN_RESERVE_MEALS = 120; // 잡화점이 내보내지 않고 마을에 남겨 두는 곡식 끼니

// 하루 최대 소비량 × 120일.
export const ARTISAN_START_STOCK = {
  대장장이: { oreIron: 120, oreCoal: 360 },
  '목수 겸 수레공': { wood: 240 },
  의원: { herbHenbane: 360 },
  재봉사: { fiberLinen: 240 },
} as const;

/** 상단이 올 때 대장간 곳간 석탄을 이만큼까지 채운다. 대장장이가 하루 최대 3개 쓰므로 스무 날 몫이다 */
export const CARAVAN_COAL_TARGET = 60;

/**
 * 무역주 상단이 대장간에 석탄을 대 준다 (village/visitors.ts caravan).
 * 쇠 곡괭이로는 석탄을 못 캐므로(rules/gathering.ts coal minTier), 대장간 곳간이 바닥나면 용광로·주괴·연장 강화가 막힌다.
 * 곳간을 CARAVAN_COAL_TARGET까지 채우되, 대장장이 집이 마을 사람에게 사 주는 값(ORE_PRICES)으로 치를 수 있는 만큼만 산다.
 * 난수를 쓰지 않는다. 산 개수를 돌려준다
 */
export function caravanRestockCoal(): number {
  const smith = G.npcs.find((n) => n.job === '대장장이');
  if (!smith) return 0;
  const sh = smith.home;
  ensureHouseFields(sh);
  const price = ORE_PRICES.oreCoal;
  const want = Math.max(0, CARAVAN_COAL_TARGET - (sh.goods!.oreCoal ?? 0));
  const n = Math.min(want, Math.floor(Math.max(0, sh.money) / price));
  if (n <= 0) return 0;
  addStock(sh.goods!, 'oreCoal', n);
  sh.money -= n * price;
  addHouseLog(sh, `상단에게서 석탄 ${n}개 (-${n * price}닢)`);
  return n;
}

export type FarmAct = 'harvest' | 'water' | 'clearDead' | 'sow' | 'till';

/** 주민이 물을 긷는 우물 좌표 */
const WELLS: Pos[] = [];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (tile[I(x, y)] === WELL) WELLS.push([x, y]);
  }
}

const posOf = (i: number): Pos => [i % W, (i / W) | 0];
/**
 * 자기 밭 일에서 길찾기에 실패하면 이만큼 걸음(틱) 쉬었다가 다시 찾는다.
 * 닿을 수 없는 목표(벽 속 우물 등)를 매 틱 지도 전체로 다시 뒤지면 게임이 끊긴다.
 */
const PATH_RETRY_WAIT = 20;
/**
 * (x, y)에서 가장 가까운 우물. 물 줄 밭 칸을 넘긴다. 농부가 서 있는 칸으로 재면, 실내(지도 아래쪽 y 248 이상의 방)에서
 * 출발할 때 엉뚱한 우물이 가깝다고 나온다
 */
export const nearestWell = (x: number, y: number): number => {
  let best = WELLS[0];
  let bd = Infinity;
  for (const w of WELLS) {
    const d = Math.abs(w[0] - x) + Math.abs(w[1] - y);
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return I(best[0], best[1]);
};

export function addHouseLog(h: Building, msg: string) {
  h.todayLog ??= [];
  if (h.todayLog[h.todayLog.length - 1] !== msg) h.todayLog.push(msg);
  if (h.todayLog.length > 12) h.todayLog.shift();
}

export function addNpcLog(n: Npc, msg: string) {
  n.todayLog ??= [];
  if (n.todayLog[n.todayLog.length - 1] !== msg) n.todayLog.push(msg);
  if (n.todayLog.length > 8) n.todayLog.shift();
}

function houseLabel(h: Building): string {
  const f = family(h);
  const a = f[0];
  return a ? `${a.name}네` : h.lastName || '그';
}

function nearestMarketTile(x: number, y: number): number {
  let best = marketT[0];
  let bd = Infinity;
  for (const m of marketT) {
    const d = Math.abs(m[0] - x) + Math.abs(m[1] - y);
    if (d < bd) {
      bd = d;
      best = m;
    }
  }
  return I(best[0], best[1]);
}

export function arrivedAtHouse(n: Npc, h: Building): boolean {
  return cheb(n, { x: h.door[0], y: h.door[1] }) <= 1 || (indoor(n.x, n.y) && insideHome(h, n.x, n.y));
}

/** 이 집에 들어올 예정으로 이미 주민이 들고 오는 중인 식량 끼니 수 */
export function carryingFoodMealsFor(h: Building, purpose?: CarryBundle['purpose']): number {
  const idx = B.indexOf(h);
  if (idx < 0) return 0;
  let total = 0;
  for (const n of G.npcs) {
    if (!n.carry || n.carry.targetHouseIdx !== idx) continue;
    if (purpose && n.carry.purpose !== purpose) continue;
    const c = CROPS[n.carry.cropId];
    if (c) total += n.carry.qty * c.foodMeals;
  }
  return total;
}

function periodWord(hour: number): string {
  return hour < 12 ? '오전' : hour < 18 ? '오후' : '저녁';
}

function actWord(act: FarmAct): string {
  return act === 'harvest' ? '수확' : act === 'water' ? '물주기' : act === 'sow' ? '파종' : act === 'clearDead' ? '밭 정리' : '밭갈이';
}

function fieldDirectionLabel(h: Building): string {
  const tiles = plotTilesOf(h);
  if (!tiles.length) return '밭';
  const avgX = tiles.reduce((s, i) => s + (i % W), 0) / tiles.length;
  const avgY = tiles.reduce((s, i) => s + ((i / W) | 0), 0) / tiles.length;
  if (avgX < 105) return '서쪽 밭';
  if (avgY > 175) return '남쪽 밭';
  return '마을 밭';
}

/** 가구가 하루에 필요한 식량 끼니 수 (한 사람에 2, 동거 중인 주인공 1) */
export function dailyMealsOf(h: Building): number {
  const fam = family(h);
  if (!fam.length) return 0;
  const withP = h === P.home && !P.gone && !P.nameless && !P.fugitive ? 1 : 0;
  return fam.length * 2 + withP;
}

/** 창고 맵(pantry/forSale/seeds)에 들어 있는 총 작물 끼니 수 */
export function mealsInStock(stock: Record<string, number> | undefined): number {
  if (!stock) return 0;
  let total = 0;
  for (const [id, qty] of Object.entries(stock)) {
    if (qty > 0 && CROPS[id]) total += qty * CROPS[id].foodMeals;
  }
  return total;
}

export function pantryMealsOf(h: Building): number {
  return mealsInStock(h.pantry) + edibleGoodsMealsOf(h) + (h.mealCredit ?? 0);
}

export function relieveHouseHunger(h: Building) {
  h.hunger = Math.max(0, h.hunger - 1);
  if (h.hunger === 0) delete h.hungerSince;
}

/** 한 집의 빈 곳간·씨앗·매물·생산품 구조 보장 */
export function ensureHouseFields(h: Building) {
  h.pantry ??= {};
  h.seeds ??= {};
  h.forSale ??= {};
  h.goods ??= {};
  h.mealCredit ??= 0;
  h.todayLog ??= [];
  h.dailyEarned ??= 0;
  h.dailySpent ??= 0;
  h.lock ??= defaultLockOf(h);
}

export function addStock(map: Record<string, number>, key: string, delta: number) {
  const next = (map[key] ?? 0) + delta;
  if (next <= 0) delete map[key];
  else map[key] = next;
}

/** 지도의 모든 밭 칸 (칸 번호 순). 밭 칸은 지도를 만든 뒤 늘지 않는다. 한 턴에 수십 번 찾으므로 지도 전체를 훑지 않는다 */
const FIELD_CELLS = fieldT.map(([x, y]) => I(x, y)).sort((a, b) => a - b);
/** 한 집이 소유한 FIELD 칸 목록 */
export function plotTilesOf(h: Building): number[] {
  const idx = B.indexOf(h);
  if (idx < 0) return [];
  return FIELD_CELLS.filter((i) => fieldOwner[i] === idx && tile[i] === FIELD);
}

/** 농가 하나에 인접한 주인 없는 FIELD 칸을 최대 PLOT_SIZE개 배정. owner를 주면 h 곁의 밭을 그 집이 더 맡는다 */
export function assignHousePlot(h: Building, size = PLOT_SIZE, owner = h): number[] {
  const idx = B.indexOf(owner);
  if (idx < 0) return [];
  const existing = owner === h ? plotTilesOf(h) : [];
  if (existing.length > 0) return existing;

  // 주인 없는 접근 가능 FIELD 후보 (아직 아무것도 심기지 않은 칸 우선, 부족하면 빈집이 남긴 칸 포함)
  const unowned = fieldT
    .map(([x, y]) => I(x, y))
    .filter((i) => tile[i] === FIELD && fieldOwner[i] === -1);
  const clean = unowned.filter((i) => !plantKind[i]);
  const free = clean.length >= size ? clean : [...clean, ...unowned.filter((i) => plantKind[i] > 0)];
  if (!free.length) return [];

  // 집 문에서 가장 가까운 빈 FIELD 칸을 씨앗 칸으로 고른 뒤, 그 칸과 이어진 구역을 우선 배정
  const [dx, dy] = h.door;
  free.sort((a, b) => Math.abs((a % W) - dx) + Math.abs(((a / W) | 0) - dy) - (Math.abs((b % W) - dx) + Math.abs(((b / W) | 0) - dy)));
  const seed = free[0];
  const freeSet = new Set(free);
  const picked: number[] = [];
  const seen = new Set<number>([seed]);
  const q: number[] = [seed];
  while (q.length && picked.length < size) {
    const cur = q.shift()!;
    picked.push(cur);
    const cx = cur % W;
    const cy = (cur / W) | 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + ox;
      const ny = cy + oy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = I(nx, ny);
      if (freeSet.has(ni) && !seen.has(ni)) {
        seen.add(ni);
        q.push(ni);
      }
    }
  }
  // 한 덩어리가 size보다 작으면 남은 가까운 빈 FIELD로 채운다
  if (picked.length < size) {
    for (const i of free) {
      if (picked.length >= size) break;
      if (!seen.has(i)) {
        seen.add(i);
        picked.push(i);
      }
    }
  }
  for (const i of picked) fieldOwner[i] = idx;
  return picked;
}

/** 새 마을에는 시작 수량을 넣고, 옛 저장에는 이미 남은 재료 위에 한 번 더한다. */
function seedArtisanStock(newVillage: boolean) {
  if (!newVillage && G.artisanStockSeeded) return;
  for (const [job, stock] of Object.entries(ARTISAN_START_STOCK)) {
    const artisan = G.npcs.find((n) => n.job === job && !n.leaving && !n.leavingWest && !n.fugitive && !n.outsider && !n.home.visitor);
    if (!artisan) continue;
    const h = artisan.home;
    ensureHouseFields(h);
    for (const [id, qty] of Object.entries(stock)) {
      if (newVillage) h.goods![id] = qty;
      else addStock(h.goods!, id, qty);
    }
  }
  G.artisanStockSeeded = true;
}

/** 새 판의 곳간을 지금 식구 수와 해당 가구의 시작 식량 일수에 맞춘다. */
export function stockStartingFood(h: Building) {
  const days = householdOf(h)?.foodDays ?? 5;
  const wheat = Math.max(1, Math.ceil((dailyMealsOf(h) * days) / CROPS[WHEAT_ID].foodMeals));
  h.pantry![WHEAT_ID] = Math.max(h.pantry![WHEAT_ID] ?? 0, wheat);
}

/** 새 게임 마을 초기화 직후 호출 (people + player 생성 후) */
export function initEconomy() {
  fieldOwner.fill(-1);
  G.laborJobs = [];
  G.nextLaborId = 1;
  G.econStats = {
    harvested: 0,
    consumedMeals: 0,
    marketSold: 0,
    laborPaid: 0,
    craftedGoods: 0,
    tradedGoods: 0,
    servicePaid: 0,
    injuryFeesPaid: 0,
    exported: 0,
    taxCollected: 0,
    stipendPaid: 0,
  };
  G.econInit = true;
  seedArtisanStock(true);

  for (const h of B) {
    delete h.hungerSince;
    delete h.stonePaidDay;
  }
  for (const h of houses) ensureHouseFields(h);
  ensureHouseFields(parentsH);
  ensureHouseFields(generalStore);
  generalStore.householdLabel = '잡화점';
  generalStore.money = STORE_INITIAL_MONEY;
  // 첫날 아침부터 중앙 여관·장터 상인이 실물 재고로 빵·식재료를 팔 수 있게 기본 재고를 채운다
  ensureHouseFields(innH);
  innH.householdLabel = '중앙 여관';
  innH.money = 40;
  innH.goods = { ...innH.goods, bread: (innH.goods?.bread ?? 0) + 4, stew: (innH.goods?.stew ?? 0) + 3, meat: (innH.goods?.meat ?? 0) + 1 };
  for (const s of G.npcs) {
    if (s.job === '상인') {
      ensureHouseFields(s.home);
      s.home.goods = { ...s.home.goods, bread: (s.home.goods?.bread ?? 0) + 2, egg: (s.home.goods?.egg ?? 0) + 2, milk: (s.home.goods?.milk ?? 0) + 2 };
      break;
    }
  }

  // 16가구 정의(households.ts)에 맞춰 초기 식량 일수와 집별 밭 크기를 차등 배정한다
  for (const h of houses) {
    const fam = family(h);
    if (!fam.length) continue;
    const spec = householdOf(h);
    stockStartingFood(h);

    const plotSize = spec?.plotSize ?? PLOT_SIZE;
    if (plotSize > 0) {
      // 농부가 없는 집의 밭은 여관 2층 농부들이 맡아 출근해 부친다 (2027-01-01 사용자 결정)
      const tiller = fam.some((n) => n.job === '농부') ? h : spec ? houses.find((b) => b.name === INN_LOFT)! : null;
      const plot = tiller ? assignHousePlot(h, plotSize, tiller) : [];
      if (plot.length) {
        addStock(tiller!.seeds!, CROPS[WHEAT_ID].seedItem, plot.length);
      }
    }
  }
}

/** 구버전 저장 불러오기 시 경제 필드가 없으면 1회 초기화 (이미 심어진 작물·플레이어 밭 보호) */
export function ensureEconomyInitialized() {
  for (const h of houses) ensureHouseFields(h);
  ensureHouseFields(parentsH);
  ensureHouseFields(generalStore);
  generalStore.householdLabel ??= '잡화점';
  if (generalStore.money === 0 && !generalStore.dailyEarned && !generalStore.dailySpent && !Object.keys(generalStore.forSale ?? {}).length) {
    generalStore.money = STORE_INITIAL_MONEY;
  }
  ensureHouseFields(innH);
  innH.householdLabel ??= '중앙 여관';
  if (innH.money === 0 && !innH.dailyEarned && !innH.dailySpent && !Object.keys(innH.goods ?? {}).length) {
    innH.money = 40;
    innH.goods = { ...innH.goods, bread: 4, stew: 3, meat: 1 };
  }
  G.laborJobs ??= [];
  G.nextLaborId ??= 1;
  G.econStats ??= {
    harvested: 0,
    consumedMeals: 0,
    marketSold: 0,
    laborPaid: 0,
    craftedGoods: 0,
    tradedGoods: 0,
    servicePaid: 0,
    injuryFeesPaid: 0,
    exported: 0,
    taxCollected: 0,
    stipendPaid: 0,
  };
  G.econStats.craftedGoods ??= 0;
  G.econStats.tradedGoods ??= 0;
  G.econStats.servicePaid ??= 0;
  G.econStats.injuryFeesPaid ??= 0;
  G.econStats.exported ??= 0;
  G.econStats.taxCollected ??= 0;
  G.econStats.stipendPaid ??= 0;
  seedArtisanStock(false);
  if (G.econInit) return;
  G.econInit = true;

  for (const h of houses) {
    const fam = family(h);
    if (!fam.length) continue;
    const spec = householdOf(h);
    const need = dailyMealsOf(h);
    const days = spec?.foodDays ?? 5;
    if (pantryMealsOf(h) === 0 && need > 0) {
      addStock(h.pantry!, WHEAT_ID, Math.max(1, Math.ceil((need * days) / CROPS[WHEAT_ID].foodMeals)));
    }
    const plotSize = spec?.plotSize ?? PLOT_SIZE;
    if (plotSize > 0 && fam.some((n) => n.job === '농부') && plotTilesOf(h).length === 0) {
      const plot = assignHousePlot(h, plotSize);
      const season = seasonOf(dayOf());
      const cropId = seasonCropId(season);
      if (plot.length && inSeasonSeedCount(h, season) === 0) {
        addStock(h.seeds!, CROPS[cropId].seedItem, plot.length);
      }
    }
  }
}

/** 계절별 주력 재배 작물 id */
export function seasonCropId(season: Season, budget?: number): string {
  if (season === '여름') return 'torchCorn';
  if (season === '겨울') return 'frostCabbage';
  if (budget !== undefined && budget < CROPS[WHEAT_ID].seedPrice && budget >= CROPS.basinRadish.seedPrice) return 'basinRadish';
  return WHEAT_ID;
}

/** 집이 보유한 제철 씨앗 목록과 총개수 */
function inSeasonSeeds(h: Building, season: Season): { cropId: string; seedItem: string; count: number }[] {
  ensureHouseFields(h);
  const out: { cropId: string; seedItem: string; count: number }[] = [];
  const preferred = seasonCropId(season);
  const ordered = [preferred, ...CROP_IDS.filter((id) => id !== preferred)];
  for (const cropId of ordered) {
    const c = CROPS[cropId];
    if (c.special || !c.sowingSeasons.includes(season)) continue; // 버려진 실패작 씨앗은 농가가 심지 않는다
    const count = h.seeds![c.seedItem] ?? 0;
    if (count > 0) out.push({ cropId, seedItem: c.seedItem, count });
  }
  return out;
}

export function inSeasonSeedCount(h: Building, season: Season): number {
  return inSeasonSeeds(h, season).reduce((s, x) => s + x.count, 0);
}

/** 일할 수 있는 건강한 주민인지 */
export function canWorkNpc(n: Npc): boolean {
  if (!G.npcs.includes(n) || n.outsider || n.home.visitor) return false;
  if (n.job === '학생' || n.job === '현자' || n.job === '경비대장') return false;
  if (n.jailedUntil && G.mins < n.jailedUntil) return false;
  if (n.injuredUntil !== undefined && G.mins < n.injuredUntil) return false;
  if (n.transforming || n.fugitive || n.leavingWest || n.leaving) return false;
  if (n.body.몸통.hp <= 6 || n.body.머리.hp <= 2 || lostParts(n.body).length >= 2) return false;
  if (n.corpse !== undefined || n.alarm || n.key === 'flee2' || n.key === 'fight') return false;
  if (bondPlanFor(n, (G.mins % 1440) / 60)) return false; // 의뢰를 나가 있는 동안에는 마을 일을 하지 못한다
  if (withdrawnToday(n, dayOf())) return false; // 트라우마로 틀어박힌 날은 일을 안 나간다 (품삯 0)
  return true;
}

/** 한 칸에 지금 필요한 밭일 판별 (없으면 null) */
export function taskForTile(i: number, h: Building, season: Season, wet: boolean): { act: FarmAct; priority: number } | null {
  if (tile[i] !== FIELD) return null;
  if (isRipe(i)) return { act: 'harvest', priority: 1 };
  if (isWilted(i) && !wet && farmSoil[i] !== WATERED) return { act: 'water', priority: 2 };
  if (plantKind[i] > 0 && !isDead(i) && !isRipe(i) && !wet && farmSoil[i] !== WATERED) return { act: 'water', priority: 3 };
  if (isDead(i)) return { act: 'clearDead', priority: 4 };
  if (farmSoil[i] >= TILLED && !plantKind[i] && inSeasonSeedCount(h, season) > 0) return { act: 'sow', priority: 5 };
  if (farmSoil[i] === BARE) {
    const cropId = seasonCropId(season, h.money);
    const hasSeed = inSeasonSeedCount(h, season) > 0;
    const canBuy = h.money >= CROPS[cropId].seedPrice;
    if (hasSeed || canBuy) return { act: 'till', priority: 6 };
  }
  return null;
}

/** 집 h의 오늘 남은 밭일 목록 (우선순위 + 현재 위치 거리순) */
export function pendingTasksOfHouse(h: Building, season: Season, wet: boolean, fromX?: number, fromY?: number): { tile: number; act: FarmAct; priority: number }[] {
  const tiles = plotTilesOf(h);
  const tasks: { tile: number; act: FarmAct; priority: number }[] = [];
  for (const i of tiles) {
    const t = taskForTile(i, h, season, wet);
    if (t) tasks.push({ tile: i, ...t });
  }
  tasks.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (fromX !== undefined && fromY !== undefined) {
      const da = Math.abs((a.tile % W) - fromX) + Math.abs(((a.tile / W) | 0) - fromY);
      const db = Math.abs((b.tile % W) - fromX) + Math.abs(((b.tile / W) | 0) - fromY);
      return da - db;
    }
    return a.tile - b.tile;
  });
  return tasks;
}

/** 빈 밭(씨앗 필요 칸) 수 */
function emptyPlotNeed(h: Building): number {
  let n = 0;
  for (const i of plotTilesOf(h)) {
    if (!plantKind[i] && !isDead(i)) n++;
  }
  return n;
}

/** 장터에 내놓을 수 있는 여분 곡식 계산 (식량 비축분 제외) */
export function surplusCropsOf(h: Building): { cropId: string; qty: number }[] {
  ensureHouseFields(h);
  const reserveMeals = dailyMealsOf(h) * FOOD_RESERVE_DAYS;
  const entries = Object.entries(h.pantry!).filter(([, qty]) => qty > 0);
  if (!entries.length) return [];

  let totalMeals = mealsInStock(h.pantry);
  if (totalMeals <= reserveMeals) return [];

  // 단가가 높은 작물이나 주력 작물 중 비축분을 남기고 팔 수 있는 만큼 출품
  const out: { cropId: string; qty: number }[] = [];
  // 끼니 대비 가치가 높은 작물 우선 판매, 싼/남은 것 남김
  entries.sort((a, b) => (CROPS[b[0]]?.salePrice ?? 0) - (CROPS[a[0]]?.salePrice ?? 0));
  for (const [cropId, qty] of entries) {
    const c = CROPS[cropId];
    if (!c) continue;
    const excessMeals = totalMeals - reserveMeals;
    const sellQty = Math.min(qty, Math.floor(excessMeals / c.foodMeals));
    if (sellQty > 0) {
      out.push({ cropId, qty: sellQty });
      totalMeals -= sellQty * c.foodMeals;
    }
  }
  return out;
}

/** 장터에 남아 있는 매물 중 다른 집이 살 수 있는 목록 */
export function marketOffersFor(buyer: Building): { seller: Building; cropId: string; qty: number; price: number; meals: number }[] {
  const offers: { seller: Building; cropId: string; qty: number; price: number; meals: number }[] = [];
  for (const seller of [...houses, generalStore]) {
    if (seller === buyer || !seller.forSale) continue;
    for (const [cropId, qty] of Object.entries(seller.forSale)) {
      if (qty > 0 && CROPS[cropId]) {
        offers.push({ seller, cropId, qty, price: CROPS[cropId].salePrice, meals: CROPS[cropId].foodMeals });
      }
    }
  }
  // 1닢당 끼니 효율이 높은 작물 우선, 같은 조건이면 재고가 많고 돈이 적은 농가 매물 우선
  offers.sort((a, b) => (
    b.meals / b.price - a.meals / a.price
    || a.price - b.price
    || b.qty - a.qty
    || a.seller.money - b.seller.money
  ));
  return offers;
}

/** 장터에 이미 충분한 미판매 곡식이 쌓여 있는지 */
function hasLargeSurplus(h: Building): boolean {
  return mealsInStock(h.forSale) >= 48;
}

/** 장터에서 제철 씨앗을 구입한다 */
export function buySeedsAtMarket(h: Building, actor?: Npc): number {
  ensureHouseFields(h);
  const season = seasonOf(dayOf());
  const empty = emptyPlotNeed(h);
  const need = hasLargeSurplus(h) ? Math.min(empty, 4) : empty;
  const have = inSeasonSeedCount(h, season);
  if (need <= have) return 0;

  const cropId = seasonCropId(season, h.money);
  const c = CROPS[cropId];
  // 한 계절 작물(premium)은 씨앗값이 품삯 몇 달치라 NPC 농가는 사지 않는다
  if (c.premium) return 0;
  const winterReserve = season === '겨울' && h.money >= c.seedPrice + G.stonePrice ? G.stonePrice : 0;
  const usable = Math.max(0, h.money - winterReserve);
  const buyQty = Math.min(need - have, Math.floor(usable / c.seedPrice));
  if (buyQty <= 0) return 0;

  const cost = buyQty * c.seedPrice;
  h.money -= cost;
  h.dailySpent = (h.dailySpent ?? 0) + cost;
  generalStore.money += cost;
  generalStore.dailyEarned = (generalStore.dailyEarned ?? 0) + cost;
  addStock(h.seeds!, c.seedItem, buyQty);
  addHouseLog(h, `${c.name} 씨앗 ${buyQty}개 구입 (-${cost}닢)`);
  if (actor) addNpcLog(actor, `장터에서 ${c.name} 씨앗 ${buyQty}개를 ${cost}닢에 샀다`);
  return buyQty;
}

/** 장터에 여분 곡식을 내놓는다 (소유권은 팔릴 때까지 농가 유지) */
export function listSurplusAtMarket(h: Building, actor?: Npc): number {
  ensureHouseFields(h);
  const surplus = surplusCropsOf(h);
  if (!surplus.length) return 0;
  let total = 0;
  const parts: string[] = [];
  for (const { cropId, qty } of surplus) {
    addStock(h.pantry!, cropId, -qty);
    addStock(h.forSale!, cropId, qty);
    total += qty;
    const c = CROPS[cropId];
    parts.push(`${c.name} ${qty}${c.unit}`);
  }
  if (total > 0) {
    addHouseLog(h, `장터에 ${parts.join(', ')} 출품`);
    if (actor) addNpcLog(actor, `장터에 ${parts.join(', ')}을 내놓았다`);
  }
  return total;
}

/**
 * 17:30 잡화점이 마을 비축분(STORE_GRAIN_RESERVE_MEALS)을 넘는 곡식을 바깥에 도매값(장터 값의 절반)으로 내보낸다.
 * 등잔주는 곡식을 다른 주에 내다 팔아 산다. 무역주 상단이 머무는 날은 많이, 아니면 행상 몫만큼 적게 나간다.
 * 장터 값에 사서 절반에 넘기므로, 씨앗값으로 고인 잡화점 금고가 농가 쪽으로 풀린다.
 */
export function storeExportsGrain(hasCaravan: boolean): number {
  ensureHouseFields(generalStore);
  if (!family(generalStore).length) return 0;
  let room = Math.min(hasCaravan ? 120 : 48, mealsInStock(generalStore.forSale) - STORE_GRAIN_RESERVE_MEALS);
  if (room <= 0) return 0;
  let rev = 0;
  const parts: string[] = [];
  for (const cropId of Object.keys(generalStore.forSale!).sort()) {
    const c = CROPS[cropId];
    const qty = generalStore.forSale![cropId] ?? 0;
    if (!c || qty <= 0 || room < c.foodMeals) continue;
    const take = Math.min(qty, Math.floor(room / c.foodMeals));
    addStock(generalStore.forSale!, cropId, -take);
    room -= take * c.foodMeals;
    rev += take * Math.max(1, Math.floor(c.salePrice / 2));
    parts.push(`${c.name} ${take}${c.unit}`);
  }
  if (rev <= 0) return 0;
  generalStore.money += rev;
  generalStore.dailyEarned = (generalStore.dailyEarned ?? 0) + rev;
  G.econStats.exported += rev;
  generalStore.todayLog!.push(`${hasCaravan ? '상단' : '행상'}에 ${parts.join(', ')} 수출 (+${rev}닢)`);
  return rev;
}

/**
 * 17:30 잡화점이 농가가 장터에 내놓고 못 판 곡식을 장터 값에 사들인다.
 * 주민이 낸 씨앗값이 잡화점 금고에 고이기만 하던 것을, 주인공에게 사 주듯 농가에도 사 주어 마을 안으로 되돌린다.
 * 산 곡식은 잡화점 장터 매물(forSale)에 올라 다른 집이 같은 값에 사 간다.
 * 운영 자금(STORE_INITIAL_MONEY)은 남기고, 쌓인 곡식이 한도를 넘으면 더 사지 않는다.
 * 가난한 집 매물부터 산다(같은 순서로 정해지고 난수를 쓰지 않는다).
 */
export function storeBuysFarmSurplus(): number {
  ensureHouseFields(generalStore);
  if (!family(generalStore).length) return 0;
  let budget = generalStore.money - STORE_INITIAL_MONEY;
  let room = STORE_STOCK_CAP_MEALS - mealsInStock(generalStore.forSale);
  if (budget <= 0 || room <= 0) return 0;
  const sellers = houses
    .filter((h) => h !== generalStore && family(h).length > 0 && Object.entries(h.forSale ?? {}).some(([id, q]) => q > 0 && CROPS[id]))
    .sort((a, b) => a.money - b.money || a.name.localeCompare(b.name));
  let spent = 0;
  for (const h of sellers) {
    if (budget <= 0 || room <= 0) break;
    const parts: string[] = [];
    let paid = 0;
    for (const [cropId, qty] of Object.entries(h.forSale!)) {
      const c = CROPS[cropId];
      if (!c || qty <= 0) continue;
      const take = Math.min(qty, Math.floor(budget / c.salePrice), Math.floor(room / c.foodMeals));
      if (take <= 0) continue;
      const cost = take * c.salePrice;
      addStock(h.forSale!, cropId, -take);
      addStock(generalStore.forSale!, cropId, take);
      budget -= cost;
      room -= take * c.foodMeals;
      paid += cost;
      parts.push(`${c.name} ${take}${c.unit}`);
    }
    if (paid <= 0) continue;
    h.money += paid;
    h.dailyEarned = (h.dailyEarned ?? 0) + paid;
    generalStore.money -= paid;
    generalStore.dailySpent = (generalStore.dailySpent ?? 0) + paid;
    addHouseLog(h, `잡화점에 ${parts.join(', ')} 넘김 (+${paid}닢)`);
    generalStore.todayLog!.push(`${h.householdLabel ?? h.name} ${parts.join(', ')} 매입 (-${paid}닢, 장터 진열)`);
    spent += paid;
  }
  return spent;
}

/** 장터에서 곡식을 사서 구매자가 손에 든다 (actor가 없으면 즉시 곳간에 넣음) */
export function buyFoodAtMarket(buyer: Building, actor?: Npc, targetDays = MARKET_TARGET_DAYS): { units: number; spent: number } {
  ensureHouseFields(buyer);
  if (actor?.carry) return { units: 0, spent: 0 };
  const needPerDay = dailyMealsOf(buyer);
  if (needPerDay <= 0) return { units: 0, spent: 0 };
  const targetMeals = needPerDay * targetDays;
  let curMeals = pantryMealsOf(buyer) + carryingFoodMealsFor(buyer, 'fromMarket');
  if (curMeals >= targetMeals) return { units: 0, spent: 0 };

  let totalUnits = 0;
  let totalSpent = 0;
  const boughtParts: string[] = [];
  const offers = marketOffersFor(buyer);
  for (const o of offers) {
    if (curMeals >= targetMeals) break;
    ensureHouseFields(o.seller);
    const avail = o.seller.forSale![o.cropId] ?? 0;
    if (avail <= 0) continue;
    const afford = Math.floor(buyer.money / o.price);
    if (afford <= 0) continue;
    const want = Math.max(1, Math.ceil((targetMeals - curMeals) / o.meals));
    const cap = actor ? MARKET_CARRY_CAP : Infinity;
    const qty = Math.min(avail, afford, want, cap);
    if (qty <= 0) continue;

    const cost = qty * o.price;
    addStock(o.seller.forSale!, o.cropId, -qty);
    buyer.money -= cost;
    o.seller.money += cost;
    buyer.dailySpent = (buyer.dailySpent ?? 0) + cost;
    o.seller.dailyEarned = (o.seller.dailyEarned ?? 0) + cost;
    G.econStats.marketSold += qty;

    if (actor) {
      actor.carry = { cropId: o.cropId, qty, purpose: 'fromMarket', targetHouseIdx: B.indexOf(buyer) };
      actor.path = [];
      actor.wait = 0;
    } else {
      addStock(buyer.pantry!, o.cropId, qty);
    }

    curMeals += qty * o.meals;
    totalUnits += qty;
    totalSpent += cost;
    const c = CROPS[o.cropId];
    boughtParts.push(`${c.name} ${qty}${c.unit}`);
    addHouseLog(o.seller, `장터에서 ${c.name} ${qty}${c.unit} 판매 (+${cost}닢)`);
    if (actor) break; // 실제 운반 시 한 번에 한 품목 묶음을 들고 집으로 간다
  }
  if (totalUnits > 0) {
    addHouseLog(buyer, `장터에서 ${boughtParts.join(', ')} 구입 (-${totalSpent}닢)`);
    if (actor) addNpcLog(actor, `장터에서 ${boughtParts.join(', ')}을 ${totalSpent}닢에 사서 들고 간다`);
  }
  return { units: totalUnits, spent: totalSpent };
}

/** 집에서 가장 가까운 우물 옆 칸까지 길 우선 경로 (map/path.ts roadPath) */
function pathToTile(n: Npc, targetTile: number, adjacentOnly: boolean): number[] | null {
  const [tx, ty] = posOf(targetTile);
  const p = roadPath(n.x, n.y, tx, ty);
  if (!p) return null;
  return adjacentOnly && p.length > 0 ? p.slice(0, -1) : p;
}

/**
 * 평범한 씨앗은 씨를 남긴다(핵심 규칙 56. 하룻밤 씨앗만 씨를 남기지 않는다).
 * 농가는 한 칸에서 두 단 이상 거두면 한 단을 다음 씨앗으로 떼어 둔다. 집 밭 칸 수만큼 씨앗이 있으면 더 떼지 않는다.
 * 비싼 한 계절 작물·다시 자라는 작물·실패작은 씨를 받지 않는다(장터에서 산다).
 * 씨앗을 매번 잡화점에서 사느라 마을 돈이 잡화점 금고로 빨려 들어가 겨울에 보온석 살 돈이 없던 것을 막는다.
 * 떼어 둔 수만 돌려준다.
 */
export function keepSeedFromHarvest(h: Building, cropId: string, qty: number): number {
  const c = CROPS[cropId];
  if (!c || qty < 2 || c.premium || c.regrows || c.special || c.sky) return 0;
  ensureHouseFields(h);
  if ((h.seeds![c.seedItem] ?? 0) >= plotTilesOf(h).length) return 0;
  addStock(h.seeds!, c.seedItem, 1);
  return 1;
}

/** 한 칸에서 실제 밭일 수행 (공용 농사 규칙 호출). 수확물은 곳간이 아니라 먼저 작업자의 품(carry)에 담긴다 */
function executeFarmAction(actor: Npc, tileIdx: number, act: FarmAct, ownerHouse: Building, season: Season): { ok: boolean; harvestedCrop?: string; harvestedQty?: number } {
  ensureHouseFields(ownerHouse);
  const [tx, ty] = posOf(tileIdx);
  actor.facing = [Math.sign(tx - actor.x), Math.sign(ty - actor.y)];

  if (act === 'harvest') {
    const ownerIdx = B.indexOf(ownerHouse);
    const nextCrop = cropIdAt(tileIdx);
    if (actor.carry && (actor.carry.purpose !== 'harvest' || actor.carry.targetHouseIdx !== ownerIdx || actor.carry.cropId !== nextCrop || actor.carry.qty >= CARRY_CAP)) {
      return { ok: false };
    }
    const res = sickleCropCell(tileIdx, season);
    if (!res || res.kind !== 'harvested') return { ok: false };
    const qty = res.qty - keepSeedFromHarvest(ownerHouse, res.cropId, res.qty);
    if (qty > 0) {
      if (actor.carry) {
        actor.carry.qty += qty;
      } else {
        actor.carry = { cropId: res.cropId, qty, purpose: 'harvest', targetHouseIdx: ownerIdx };
      }
    }
    return { ok: true, harvestedCrop: res.cropId, harvestedQty: qty };
  }
  if (act === 'clearDead') {
    const res = sickleCropCell(tileIdx, season);
    return { ok: !!res && res.kind === 'cleared' };
  }
  if (act === 'water') {
    if ((actor.canWater ?? 0) <= 0 || isWet(G.weather)) return { ok: false };
    if (!waterSoilCell(tileIdx)) return { ok: false };
    actor.canWater = (actor.canWater ?? 0) - 1;
    return { ok: true };
  }
  if (act === 'sow') {
    const seeds = inSeasonSeeds(ownerHouse, season);
    if (!seeds.length) return { ok: false };
    const chosen = seeds[0];
    if (!sowCropCell(tileIdx, chosen.cropId, false, season)) return { ok: false };
    addStock(ownerHouse.seeds!, chosen.seedItem, -1);
    return { ok: true };
  }
  // act === 'till'
  return { ok: tillSoilCell(tileIdx, G.weather) };
}

/** 활성 품일 찾기 */
export function activeLaborJobOf(worker: Npc): LaborJob | undefined {
  return G.laborJobs.find((j) => j.workerId === worker.id);
}

/** 품일 정산 및 종료 (남은 예약금은 고용주에게 반환) */
export function closeLaborJob(job: LaborJob) {
  const emp = B[job.employerIdx];
  if (emp && job.reserved > 0) {
    emp.money += job.reserved;
    job.reserved = 0;
  }
  const worker = G.npcs.find((n) => n.id === job.workerId);
  if (worker) {
    if (worker.workEmployer === job.employerIdx) {
      worker.workTarget = undefined;
      worker.workAct = undefined;
      worker.workEmployer = undefined;
      worker.workWait = 0;
    }
    if (job.done > 0) {
      const msg = `${job.fieldLabel ?? '마을 밭'}에서 밭일 ${job.done}칸을 도와 ${job.paid}닢을 받았다`;
      addNpcLog(worker, msg);
      if (emp) addHouseLog(emp, `${worker.name}에게 밭일 품삯 ${job.paid}닢 지급 (${job.done}칸)`);
    }
  }
  G.laborJobs = G.laborJobs.filter((j) => j !== job);
}

/** 일꾼 후보의 현재 시각이 본업/수면이 아닌 빈 시간인지 확인 */
export function isFreeForLabor(n: Npc, hour: number, day: number): boolean {
  if (!canWorkNpc(n)) return false;
  if (n.carry || activeLaborJobOf(n)) return false;
  if (hour < 5 || hour >= 18.5) return false;
  if (n.job === '농부') return false; // 농부는 자기 집 밭일을 먼저 본다
  if (boundNow(n, hour)) return false; // 무상 학교 수업이나 철의 기사의 의뢰에 매인 때
  // 점심 시간대에 자기 집이 당장 굶고 장터에 살 곡식이 있으면 먼저 장을 보게 둔다
  if (hour >= 11 && hour < 14 && pantryMealsOf(n.home) < dailyMealsOf(n.home) && marketOffersFor(n.home).some((o) => o.price <= n.home.money)) {
    return false;
  }
  if (n.job === '농사 품꾼') return true; // 낮 내내 품일을 찾아 돕는다
  const off = day % 7 === 6 && ['흙꾼', '강꾼', '상인', '보온석 관리인'].includes(n.job);
  if (off) return hour >= 6 && hour < 18.5;
  if (n.job === '흙꾼') return hour >= 11 && hour < 18.5; // 6~11시 본업 외 시간
  if (n.job === '교사') return hour >= 15 && hour < 18.5;
  if (n.job === '경비병' && n.shift === 'day') return hour >= 18 && hour < 18.5;
  if (n.job === '헌터') return hour >= 17 && hour < 18.5;
  if (n.job === '제빵사') return hour >= 14 && hour < 18.5;
  if (n.job === '현자 가문') return hour >= 11 && hour < 17;
  return false;
}

/** 농가별 부족한 일손을 찾아 빈 시간의 마을 어른을 고용한다 */
export function assignLaborJobs(hour: number) {
  if (hour < 5 || hour >= 17.5) return;
  const d = dayOf();
  const season = seasonOf(d);
  const wet = isWet(G.weather);

  for (const h of houses) {
    const fam = family(h);
    if (!fam.some((n) => n.job === '농부')) continue;
    const hIdx = B.indexOf(h);
    if (G.laborJobs.some((j) => j.employerIdx === hIdx)) continue; // 집당 한 명씩

    const tasks = pendingTasksOfHouse(h, season, wet);
    if (!tasks.length) continue;

    const ableFarmers = fam.filter((n) => n.job === '농부' && canWorkNpc(n)).length;
    const ownCapacity = ableFarmers * FARMER_DAY_CAPACITY;
    const overflow = tasks.length - ownCapacity;
    if (overflow <= 0) continue;
    const maxDailyLabor = Math.min(overflow, 10);
    const leftQuota = maxDailyLabor - (h.dailyLabor ?? 0);
    if (leftQuota <= 0) continue;

    // 씨앗·보온석 최소 여유를 두고 고용 가능 금액 산정 (씨앗/난방비까지 품삯으로 탕진하지 않음)
    const emptyNeed = Math.max(0, emptyPlotNeed(h) - inSeasonSeedCount(h, season));
    const seedPrice = CROPS[seasonCropId(season, h.money)].seedPrice;
    const seedReserve = emptyNeed > 0 ? Math.min(emptyNeed, 8) * seedPrice : 0;
    const stoneReserve = season === '겨울' ? G.stonePrice * 2 : 0;
    const keep = seedReserve + stoneReserve;
    const maxPayable = Math.floor((h.money - keep) / LABOR_RATE);
    const count = Math.min(leftQuota, 8, maxPayable);
    if (count <= 0) continue;

    // 후보: 빈 시간인 마을 어른 (농사 품꾼·흙꾼 우선, 그다음 배고프거나 가난한 집 어른)
    const cands = G.npcs
      .filter((n) => n.home !== h && isFreeForLabor(n, hour, d))
      .sort((a, b) => {
        const ae = a.job === '농사 품꾼' ? 0 : a.job === '흙꾼' ? 1 : 2;
        const be = b.job === '농사 품꾼' ? 0 : b.job === '흙꾼' ? 1 : 2;
        if (ae !== be) return ae - be;
        return a.home.money - b.home.money;
      });
    const worker = cands[0];
    if (!worker) continue;

    const reserved = count * LABOR_RATE;
    h.money -= reserved;
    h.dailyLabor = (h.dailyLabor ?? 0) + count;
    const job: LaborJob = {
      id: G.nextLaborId++,
      employerIdx: hIdx,
      workerId: worker.id,
      tiles: tasks.slice(0, count).map((t) => t.tile),
      done: 0,
      paid: 0,
      reserved,
      rate: LABOR_RATE,
      day: d,
      fieldLabel: fieldDirectionLabel(h),
    };
    G.laborJobs.push(job);
    worker.workTarget = undefined;
    worker.workAct = undefined;
    worker.workEmployer = hIdx;
    worker.key = 'labor';
    worker.label = `${job.fieldLabel} 일손을 돕는다`;
    worker.path = [];
  }
}

/** 지금 들고 있는 수확물을 곧바로 집으로 가져가야 하는지 판단 */
export function shouldDeliverHarvest(n: Npc, hour: number): boolean {
  if (!n.carry || n.carry.purpose !== 'harvest') return false;
  if (n.carry.qty >= CARRY_CAP || !canWorkNpc(n)) return true;
  const targetHouse = B[n.carry.targetHouseIdx];
  if (!targetHouse) return true;
  const d = dayOf();
  const season = seasonOf(d);
  const wet = isWet(G.weather);
  const job = activeLaborJobOf(n);
  if (job) {
    if (hour >= 18.4 || hour < 5) return true;
    const moreSame = job.tiles.some((ti) => {
      const t = taskForTile(ti, targetHouse, season, wet);
      return t?.act === 'harvest' && cropIdAt(ti) === n.carry!.cropId;
    });
    return !moreSame;
  }
  if (n.job !== '농부') return true;
  if ((hour >= 11 && hour < 14) || hour >= 18.8 || hour < 5) return true;
  const tasks = pendingTasksOfHouse(targetHouse, season, wet);
  const moreSame = tasks.some((t) => t.act === 'harvest' && cropIdAt(t.tile) === n.carry!.cropId);
  return !moreSame;
}

/** 현재 들고 나르는 짐 때문에 따라야 할 일과 반환 (schedule.ts 최우선 확인용) */
export function carryPlanFor(n: Npc, hour: number): Plan | null {
  if (!n.carry) return null;
  const c = CROPS[n.carry.cropId];
  const name = c ? c.name : '작물';
  if (n.carry.purpose === 'toMarket') {
    return { key: 'sellCrop', label: `장터 좌판에 ${name}을 내놓는다`, zone: 'market' };
  }
  if (n.carry.purpose === 'fromMarket') {
    return { key: 'carryHome', label: `장터에서 가져온 ${name}을 집으로 나른다`, zone: 'home' };
  }
  if (n.carry.purpose === 'steal') {
    const stealNm = n.carry.goodId ? (GOODS[n.carry.goodId]?.name ?? '물품') : c ? c.name : '';
    return { key: 'stealReturn', label: stealNm ? `훔친 ${stealNm} 자루를 들고 집으로 돌아간다` : '훔친 돈을 들고 집으로 돌아간다', zone: 'home' };
  }
  if (shouldDeliverHarvest(n, hour)) {
    const h = B[n.carry.targetHouseIdx];
    return { key: 'deliver', label: `${h ? houseLabel(h) : '집'} 곳간에 ${name}을 나른다`, zone: 'home' };
  }
  return null;
}

/** 다른 집 장터 심부름이 필요한지 확인 (장터 구매/출품/씨앗 구입) */
export function marketPlanFor(n: Npc, h: number): Plan | null {
  if (!canWorkNpc(n) || n.carry) return null;
  const home = n.home;
  ensureHouseFields(home);
  const d = dayOf();
  const season = seasonOf(d);

  // 1) 농부: 제철 씨앗이 바닥나고 빈 밭이 있으며 살 돈이 있으면 씨앗을 사러 간다
  if (n.job === '농부' && h >= 5 && h < 18.5) {
    const empty = emptyPlotNeed(home);
    const cropId = seasonCropId(season, home.money);
    const seedPrice = CROPS[cropId].seedPrice;
    const tasks = pendingTasksOfHouse(home, season, isWet(G.weather));
    const urgent = tasks.some((t) => t.act === 'harvest' || t.act === 'water');
    if (!urgent && empty > 0 && inSeasonSeedCount(home, season) === 0 && home.money >= seedPrice) {
      // 집에서 가장 id가 빠른 일할 수 있는 농부 한 명만 장터로
      const firstFarmer = family(home).find((m) => m.job === '농부' && canWorkNpc(m) && !m.carry);
      if (firstFarmer === n) return { key: 'buySeed', label: '장터에서 제철 씨앗을 산다', zone: 'market' };
    }
  }

  // 2) 농가: 점심·저녁 무렵 여분 곡식이 있으면 먼저 집 곳간에서 챙겨 장터에 내놓는다
  if (n.job === '농부' && ((h >= 11 && h < 14) || (h >= 17 && h < 20.5))) {
    const alreadyCarryingToMarket = family(home).some((m) => m.carry?.purpose === 'toMarket');
    if (!alreadyCarryingToMarket && surplusCropsOf(home).length > 0) {
      const firstFarmer = family(home).find((m) => m.job === '농부' && canWorkNpc(m) && !m.carry);
      if (firstFarmer === n) return { key: 'sellCrop', label: '장터에 내놓을 곡식을 가지러 집으로 간다', zone: 'home' };
    }
  }

  // 3) 식량 회수/구매: 집 식량(+들고 오는 중인 식량)이 2일분 미만이면 자기 집 좌판 회수를 우선하고, 없으면 매물을 산다
  const needMeals = dailyMealsOf(home);
  if (needMeals > 0 && h >= 11 && h < 20.9) {
    const curMeals = pantryMealsOf(home) + carryingFoodMealsFor(home, 'fromMarket');
    const hasOwnForSale = Object.entries(home.forSale ?? {}).some(([id, q]) => q > 0 && CROPS[id]);
    const offers = hasOwnForSale ? [] : marketOffersFor(home);
    const cheapest = offers.length ? offers[offers.length - 1] : null;
    const minPrice = offers.length ? Math.min(...offers.map((o) => o.price)) : Infinity;
    const alreadyCarryingFood = family(home).some((m) => m.carry?.purpose === 'fromMarket');
    if (!alreadyCarryingFood && curMeals < needMeals * MARKET_TARGET_DAYS && (hasOwnForSale || (cheapest && home.money >= minPrice))) {
      // 상인은 이미 장터에 있고, 나머지 집은 오후·저녁 또는 끼니가 당장 부족할 때 한 명만 보낸다
      const buyer = family(home).find((m) => canWorkNpc(m) && !activeLaborJobOf(m) && !m.carry && (
        m.job === '상인'
        || (h >= 15 && h < 20.9)
        || (h >= 11 && h < 14)
        || curMeals < needMeals
      ));
      if (buyer === n && n.job !== '상인') {
        return hasOwnForSale
          ? { key: 'reclaimFood', label: '장터 좌판에 둔 곡식을 집으로 되가져온다', zone: 'market' }
          : { key: 'buyFood', label: '장터에서 곡식을 산다', zone: 'market' };
      }
    }
  }
  return null;
}

/** 장터 좌판에 내놓았던 자기 집 미판매 곡식을 되가져가기 위해 손에 든다 */
export function reclaimForSaleAtMarket(h: Building, actor: Npc, targetDays = MARKET_TARGET_DAYS): number {
  ensureHouseFields(h);
  if (actor.carry) return 0;
  const needPerDay = dailyMealsOf(h);
  if (needPerDay <= 0) return 0;
  const targetMeals = needPerDay * targetDays;
  const curMeals = pantryMealsOf(h) + carryingFoodMealsFor(h, 'fromMarket');
  if (curMeals >= targetMeals) return 0;

  const entry = Object.entries(h.forSale!).find(([id, q]) => q > 0 && CROPS[id]);
  if (!entry) return 0;
  const [cropId, avail] = entry;
  const c = CROPS[cropId];
  const want = Math.max(1, Math.ceil((targetMeals - curMeals) / c.foodMeals));
  const qty = Math.min(avail, want, MARKET_CARRY_CAP);
  if (qty <= 0) return 0;

  addStock(h.forSale!, cropId, -qty);
  actor.carry = { cropId, qty, purpose: 'fromMarket', targetHouseIdx: B.indexOf(h) };
  actor.path = [];
  actor.wait = 0;
  addHouseLog(h, `${actor.name}: 좌판의 ${c.name} ${qty}${c.unit} 회수 출발`);
  addNpcLog(actor, `좌판에 둔 ${c.name} ${qty}${c.unit}을 집으로 되가져간다`);
  return qty;
}

/** 장터 도착 시 매매 처리 (매 턴 장터 칸 위에 있는 NPC에게 적용) */
export function processMarketArrival(n: Npc) {
  if (!canWorkNpc(n)) return;
  if (!marketT.some(([x, y]) => x === n.x && y === n.y)) return;

  // 장터 좌판에 들고 온 매물 내려놓기
  if (n.carry?.purpose === 'toMarket') {
    const seller = B[n.carry.targetHouseIdx];
    if (seller) {
      ensureHouseFields(seller);
      addStock(seller.forSale!, n.carry.cropId, n.carry.qty);
      const c = CROPS[n.carry.cropId];
      addHouseLog(seller, `장터에 ${c.name} ${n.carry.qty}${c.unit} 출품`);
      addNpcLog(n, `장터 좌판에 ${c.name} ${n.carry.qty}${c.unit}을 내려놓았다`);
    }
    n.carry = null;
    n.path = [];
    n.wait = 3;
    return;
  }

  if (n.carry) return;
  const h = n.home;
  ensureHouseFields(h);
  const season = seasonOf(dayOf());

  if (n.job === '농부' && emptyPlotNeed(h) > inSeasonSeedCount(h, season)) {
    buySeedsAtMarket(h, n);
  }
  if (pantryMealsOf(h) + carryingFoodMealsFor(h, 'fromMarket') < dailyMealsOf(h) * MARKET_TARGET_DAYS) {
    if (reclaimForSaleAtMarket(h, n) === 0) {
      buyFoodAtMarket(h, n);
    }
  }
}

/** 집 문 앞까지 걸어가기 헬퍼 */
export function stepTowardHouseDoor(n: Npc, h: Building, stepTo: (npc: Npc, cell: number) => void): boolean {
  if (arrivedAtHouse(n, h)) return true;
  const [dx, dy] = h.door;
  if (!n.path.length) {
    n.path = pathToTile(n, I(dx, dy), false) ?? [];
    if (!n.path.length) {
      const out = outsideOf(h);
      n.path = roadPath(n.x, n.y, out[0], out[1]) ?? [];
    }
  }
  if (n.path.length) {
    stepTo(n, n.path.shift()!);
    return false;
  }
  // 바로 옆인데 길이 일시적으로 막혔다면 문 앞 도착으로 간주
  return cheb(n, { x: dx, y: dy }) <= 2;
}

/** 농부·품일 일꾼의 운반/밭 작업 한 턴 처리. 행동을 맡았으면 true */
export function stepFarmOrLabor(n: Npc, hour: number, stepTo: (npc: Npc, cell: number) => void): boolean {
  const d = dayOf();
  const season = seasonOf(d);
  const wet = isWet(G.weather);

  // 0) 들고 나르는 작물 묶음 처리 (곳간 하역 / 장터 출품 / 구매 귀가)
  if (n.carry) {
    if (n.carry.purpose === 'toMarket') {
      const c = CROPS[n.carry.cropId];
      n.key = 'sellCrop';
      n.label = `장터 좌판에 ${c ? c.name : '작물'}을 내놓는다`;
      if (marketT.some(([x, y]) => x === n.x && y === n.y)) {
        processMarketArrival(n);
        return true;
      }
      if (!n.path.length) n.path = pathToTile(n, nearestMarketTile(n.x, n.y), false) ?? [];
      if (n.path.length) stepTo(n, n.path.shift()!);
      else {
        // 길이 끊기면 곳간으로 되돌림
        const seller = B[n.carry.targetHouseIdx];
        if (seller) {
          ensureHouseFields(seller);
          addStock(seller.pantry!, n.carry.cropId, n.carry.qty);
        }
        n.carry = null;
      }
      return true;
    }

    if (n.carry.purpose === 'fromMarket' || shouldDeliverHarvest(n, hour)) {
      const targetHouse = B[n.carry.targetHouseIdx];
      if (!targetHouse) {
        n.carry = null;
        return false;
      }
      const c = CROPS[n.carry.cropId];
      if (n.carry.purpose === 'fromMarket') {
        n.key = 'carryHome';
        n.label = `장터에서 산 ${c ? c.name : '작물'}을 집으로 나른다`;
      } else {
        n.key = 'deliver';
        n.label = `${houseLabel(targetHouse)} 곳간에 ${c ? c.name : '작물'}을 나른다`;
      }
      if (stepTowardHouseDoor(n, targetHouse, stepTo)) {
        ensureHouseFields(targetHouse);
        addStock(targetHouse.pantry!, n.carry.cropId, n.carry.qty);
        if (n.carry.purpose === 'harvest') {
          G.econStats.harvested += n.carry.qty;
          addHouseLog(targetHouse, `${n.name}: ${c.name} ${n.carry.qty}${c.unit} 곳간에 들임`);
          addNpcLog(n, `${houseLabel(targetHouse)}에 ${c.name} ${n.carry.qty}${c.unit}을 날랐다`);
        } else {
          addHouseLog(targetHouse, `${n.name}: 산 ${c.name} ${n.carry.qty}${c.unit} 곳간에 들임`);
          addNpcLog(n, `산 ${c.name} ${n.carry.qty}${c.unit}을 집 곳간에 들였다`);
        }
        n.carry = null;
        n.path = [];
        n.workWait = 1;
        n.wait = 2;
      }
      return true;
    }
  }

  // 0-b) 장터에 내놓을 곡식을 집 곳간에서 꺼내 들러 가는 중
  if (n.key === 'sellCrop' && !n.carry && n.job === '농부' && canWorkNpc(n)) {
    const h = n.home;
    ensureHouseFields(h);
    const surplus = surplusCropsOf(h);
    if (!surplus.length) {
      n.key = null;
      return false;
    }
    n.label = '장터에 내놓을 곡식을 가지러 집으로 간다';
    if (stepTowardHouseDoor(n, h, stepTo)) {
      const s = surplus[0];
      const qty = Math.min(s.qty, MARKET_CARRY_CAP);
      addStock(h.pantry!, s.cropId, -qty);
      n.carry = { cropId: s.cropId, qty, purpose: 'toMarket', targetHouseIdx: B.indexOf(h) };
      n.path = [];
      n.workWait = 1;
    }
    return true;
  }

  // 1) 품일 일꾼 확인
  const job = activeLaborJobOf(n);
  if (job) {
    if (!canWorkNpc(n) || hour >= 18.5 || hour < 5) {
      closeLaborJob(job);
      return false;
    }
    const emp = B[job.employerIdx];
    if (!emp) {
      closeLaborJob(job);
      return false;
    }
    if (n.workWait && n.workWait > 0) {
      n.workWait--;
      return true;
    }
    // 남은 일감 중 아직 유효한 칸 고르기
    while (job.tiles.length && !taskForTile(job.tiles[0], emp, season, wet)) job.tiles.shift();
    if (!job.tiles.length || job.reserved < job.rate) {
      closeLaborJob(job);
      return false;
    }

    const tileIdx = job.tiles[0];
    const task = taskForTile(tileIdx, emp, season, wet)!;
    // 물이 필요하면 우물 먼저
    if (task.act === 'water' && (n.canWater ?? 0) <= 0) {
      const wellIdx = nearestWell(...posOf(tileIdx));
      const [wx, wy] = posOf(wellIdx);
      n.key = 'labor';
      n.label = '품일: 우물에서 물을 긷는다';
      if (cheb(n, { x: wx, y: wy }) <= 1) {
        n.canWater = CAN_CAPACITY;
        noteDeed(n, 'well', undefined, [wx - n.x, wy - n.y]);
        n.path = [];
        n.workWait = 1;
        return true;
      }
      if (!n.path.length) n.path = pathToTile(n, wellIdx, true) ?? [];
      if (n.path.length) stepTo(n, n.path.shift()!);
      else closeLaborJob(job);
      return true;
    }

    const [tx, ty] = posOf(tileIdx);
    n.key = 'labor';
    n.label = `${job.fieldLabel ?? '남의 밭'} ${actWord(task.act)}을 돕는다`;
    if (cheb(n, { x: tx, y: ty }) <= 1) {
      const res = executeFarmAction(n, tileIdx, task.act, emp, season);
      if (res.ok) {
        noteDeed(n, task.act, res.harvestedCrop);
        job.tiles.shift();
        job.done++;
        const pay = Math.min(job.rate, job.reserved);
        job.reserved -= pay;
        job.paid += pay;
        n.home.money += pay;
        n.dailyPay = (n.dailyPay ?? 0) + pay;
        n.home.dailyEarned = (n.home.dailyEarned ?? 0) + pay;
        emp.dailySpent = (emp.dailySpent ?? 0) + pay;
        G.econStats.laborPaid += pay;
        if (res.harvestedCrop) {
          const c = CROPS[res.harvestedCrop];
          const qty = res.harvestedQty ?? 1;
          addHouseLog(emp, `${n.name}이 도와 ${c.name} ${qty}${c.unit} 수확 (운반 중)`);
        }
        // 진행 중인 오늘 기록 최신화
        n.todayLog = (n.todayLog ?? []).filter((l) => !l.startsWith(`${periodWord(hour)}에 ${job.fieldLabel}`));
        addNpcLog(n, `${periodWord(hour)}에 ${job.fieldLabel}에서 ${actWord(task.act)}을 도와 ${job.paid}닢을 받았다`);
        n.workWait = 1;
        n.path = [];
        if (!job.tiles.length || job.reserved < job.rate) closeLaborJob(job);
      } else {
        job.tiles.shift();
        n.path = [];
      }
      return true;
    }
    if (!n.path.length) n.path = pathToTile(n, tileIdx, false) ?? [];
    if (n.path.length) stepTo(n, n.path.shift()!);
    else closeLaborJob(job); // 길이 막히면 중단하고 완료한 몫만 정산
    return true;
  }

  // 2) 자기 집 농사 (농부)
  if (n.job !== '농부' || !canWorkNpc(n)) return false;
  if (n.key !== 'f1' && n.key !== 'f2') return false;
  if (n.workWait && n.workWait > 0) {
    n.workWait--;
    return true;
  }

  const h = n.home;
  ensureHouseFields(h);
  if (n.workTarget !== undefined && n.workAct) {
    const valid = taskForTile(n.workTarget, h, season, wet);
    if (!valid || valid.act !== n.workAct) {
      n.workTarget = undefined;
      n.workAct = undefined;
      n.path = [];
    }
  }
  if (n.workTarget === undefined) {
    const tasks = pendingTasksOfHouse(h, season, wet, n.x, n.y);
    if (!tasks.length) {
      n.label = '밭을 둘러본다';
      return false; // 할 일이 없으면 기존 서성임 유지
    }
    n.workTarget = tasks[0].tile;
    n.workAct = tasks[0].act;
    n.path = [];
  }

  const targetTile = n.workTarget;
  const act = n.workAct!;
  if (act === 'water' && (n.canWater ?? 0) <= 0) {
    const wellIdx = nearestWell(...posOf(targetTile));
    const [wx, wy] = posOf(wellIdx);
    n.label = '우물에서 물을 긷는다';
    if (cheb(n, { x: wx, y: wy }) <= 1) {
      n.canWater = CAN_CAPACITY;
      noteDeed(n, 'well', undefined, [wx - n.x, wy - n.y]);
      n.path = [];
      n.workWait = 1;
      return true;
    }
    if (!n.path.length) n.path = pathToTile(n, wellIdx, true) ?? [];
    if (n.path.length) stepTo(n, n.path.shift()!);
    else {
      n.workTarget = undefined;
      n.workAct = undefined;
      n.workWait = PATH_RETRY_WAIT; // 우물에 못 닿으면 잠깐 쉬었다 다시 찾는다
    }
    return true;
  }

  const [tx, ty] = posOf(targetTile);
  n.label = `자기 밭에서 ${J(actWord(act), '을', '를')} 한다`;
  if (cheb(n, { x: tx, y: ty }) <= 1) {
    const res = executeFarmAction(n, targetTile, act, h, season);
    if (res.ok && res.harvestedCrop) {
      const c = CROPS[res.harvestedCrop];
      const qty = res.harvestedQty ?? 1;
      addNpcLog(n, `${periodWord(hour)}에 ${c.name} ${qty}${c.unit}을 베어 품에 안았다`);
    }
    n.workTarget = undefined;
    n.workAct = undefined;
    n.path = [];
    n.workWait = 1;
    if (res.ok) noteDeed(n, act, res.harvestedCrop);
    return true;
  }
  if (!n.path.length) n.path = pathToTile(n, targetTile, false) ?? [];
  if (n.path.length) stepTo(n, n.path.shift()!);
  else {
    n.workTarget = undefined;
    n.workAct = undefined;
    n.workWait = PATH_RETRY_WAIT; // 밭 칸에 못 닿으면 잠깐 쉬었다 다시 찾는다
  }
  return true;
}

/** 19시 일과 종료 시 남은 품일 일감 정산 및 환불 */
export function finishDayLabor() {
  for (const job of G.laborJobs.slice()) closeLaborJob(job);
}

/** 새벽 5시 하루 일지 초기화 */
export function resetDailyEconomyLogs() {
  for (const h of houses) {
    h.todayLog = [];
    h.dailyEarned = 0;
    h.dailySpent = 0;
    h.dailyLabor = 0;
  }
  for (const n of G.npcs) {
    n.todayLog = [];
    n.dailyPay = 0;
  }
}

/** 다음에 먹을 선물. 받은 사람이 아직 제 그릇을 받지 않았으면 남이 먼저 먹지 않는다. eater가 없으면(21시 결산) 가리지 않는다 */
function giftMeal(h: Building, eater?: Npc): string | undefined {
  const waiting = (id: number | undefined) => id !== undefined && id !== eater?.id && G.npcs.some((n) => n.id === id && n.home === h) &&
    !G.suppers.some((s) => B[s.houseId] === h && s.plates.some((p) => p.npcId === id));
  const ready = Object.keys(h.fromPlayer ?? {}).filter((id) => h.fromPlayer![id] > 0 && ((CROPS[id] ? h.pantry : h.goods)?.[id] ?? 0) > 0);
  return ready.find((id) => eater && h.giftTo?.[id] === eater.id) ?? ready.find((id) => !eater || !waiting(h.giftTo?.[id]));
}

/** 곳간에서 need끼를 꺼낸다: 선물 → 자투리 끼니 → 싼 작물 → 빵·식사·달걀·우유. 남는 몫은 자투리로 둔다. ids = 실제로 꺼낸 것 */
export function takeMeals(h: Building, need: number, eater?: Npc): { fed: number; ids: string[] } {
  const ids: string[] = [];
  let fed = 0;
  // 0) 주인공이 선물한 음식을 가장 먼저 먹는다. 고기는 선물한 것만 상에 오른다 (2027-01-02 사용자 결정)
  for (let id = giftMeal(h, eater); id && fed < need; id = giftMeal(h, eater)) {
    addStock(CROPS[id] ? h.pantry! : h.goods!, id, -1);
    addStock(h.fromPlayer!, id, -1);
    ids.push(id);
    const total = fed + (CROPS[id] ?? GOODS[id]).foodMeals;
    if (total > need) h.mealCredit = (h.mealCredit ?? 0) + (total - need);
    fed = Math.min(need, total);
  }
  // 1) 남아 있던 반쪽 단 자투리 끼니 먼저 사용
  if ((h.mealCredit ?? 0) > 0) {
    const use = Math.min(need - fed, h.mealCredit!);
    h.mealCredit! -= use;
    fed += use;
  }

  const eatOrder = (stock: Record<string, number>) =>
    Object.entries(stock)
      .filter(([id, qty]) => qty > 0 && CROPS[id])
      .sort((a, b) => CROPS[a[0]].salePrice / CROPS[a[0]].foodMeals - CROPS[b[0]].salePrice / CROPS[b[0]].foodMeals);

  while (fed < need) {
    const entries = eatOrder(h.pantry!);
    if (!entries.length) break;
    const [cropId] = entries[0];
    const c = CROPS[cropId];
    addStock(h.pantry!, cropId, -1);
    ids.push(cropId);
    const total = fed + c.foodMeals;
    if (total > need) {
      h.mealCredit = (h.mealCredit ?? 0) + (total - need);
      fed = need;
    } else {
      fed = total;
    }
  }
  if (fed < need) fed += consumeEdibleGoodsForDinner(h, need - fed, ids);
  return { fed, ids };
}

/** 21시 가구별 저녁 결산. 저녁상(village/supper.ts)과 여관에서 먹은 몫을 뺀 나머지를 곳간에서 먹는다. 부족하면 hunger 증가, 충분하면 회복 */
export function eatDinnerFromPantry(h: Building): { need: number; fed: number; reason: string } {
  ensureHouseFields(h);
  const full = dailyMealsOf(h);
  if (full <= 0) return { need: 0, fed: 0, reason: '' };
  const atTable = closeSupper(h);
  const need = Math.max(0, full - ateOutMeals(h) - atTable);
  const { fed } = takeMeals(h, need);

  G.econStats.consumedMeals += fed;
  if (fed >= need) {
    relieveHouseHunger(h);
    h.lastMealInfo = `저녁 식사 완료 (${fed + atTable}끼)`;
    return { need, fed, reason: '' };
  }

  h.hunger++;
  const hasOwnForSale = Object.entries(h.forSale ?? {}).some(([id, q]) => q > 0 && CROPS[id]);
  const anyMarketFood = marketOffersFor(h).length > 0;
  const minPrice = anyMarketFood ? Math.min(...marketOffersFor(h).map((o) => o.price)) : Infinity;
  const reason = hasOwnForSale
    ? '장터 좌판에 곡식이 남아 있었으나 저녁 전까지 집으로 가져오지 못했다'
    : !anyMarketFood && h.money >= 4
      ? '돈은 있었지만 마을 장터에 살 곡식이 없었다'
      : h.money < minPrice
        ? '곳간이 비었고 곡식을 살 돈도 모자랐다'
        : '장터에서 곡식을 제때 구하지 못해 굶었다';
  h.lastMealInfo = `끼니 부족 (${fed + atTable}/${need + atTable}끼) · ${reason}`;
  addHouseLog(h, h.lastMealInfo);
  return { need, fed, reason };
}

/** 가구의 현재 남은 식량 일수와 요약 텍스트 (UI·조사 패널용) */
export function houseEconomySummary(h: Building): { days: number; meals: number; lines: string[] } {
  ensureHouseFields(h);
  const need = dailyMealsOf(h);
  const meals = pantryMealsOf(h);
  const days = need > 0 ? Math.floor((meals / need) * 10) / 10 : 0;

  const pText = Object.entries(h.pantry!)
    .filter(([id, q]) => q > 0 && CROPS[id])
    .map(([id, q]) => `${CROPS[id].name} ${q}${CROPS[id].unit}`)
    .join(', ') || '없음';
  const sText = Object.entries(h.forSale!)
    .filter(([id, q]) => q > 0 && CROPS[id])
    .map(([id, q]) => `${CROPS[id].name} ${q}${CROPS[id].unit}`)
    .join(', ') || '없음';
  const seedText = Object.entries(h.seeds!)
    .filter(([, q]) => q > 0)
    .map(([k, q]) => {
      const c = CROP_IDS.map((id) => CROPS[id]).find((x) => x.seedItem === k);
      return `${c ? c.name : k} 씨앗 ${q}`;
    })
    .join(', ') || '없음';

  const label = h.householdLabel ?? householdOf(h)?.label;
  const tier = h.tier ?? householdOf(h)?.tier;
  const plotCount = plotTilesOf(h).length;
  const lines = [
    ...(label ? [`${label}${tier ? ` (${tier})` : ''} · 밭 ${plotCount}칸 · 가축 ${livestockSummary(h)}`] : []),
    `집 금고 ${h.money}닢 · 하루 필요 ${need}끼`,
    `곳간: ${pText} (식량 총 ${meals}끼, 약 ${days}일분)`,
    `생산품: ${formatGoodsStock(h.goods)}`,
    `장터 출품: ${sText}`,
    `씨앗: ${seedText}`,
  ];
  if (h.lastGoodsInfo) lines.push(`거래: ${h.lastGoodsInfo}`);
  if (h.lastMealInfo) lines.push(`식사: ${h.lastMealInfo}`);
  if (h.todayLog?.length) lines.push(`오늘: ${h.todayLog.slice(-3).join(' / ')}`);
  return { days, meals, lines };
}

/** 플레이어가 선택한 아무 주민의 집/오늘 기록 요약 */
export function npcWorkSummary(n: Npc): string {
  if (n.carry) {
    const c = CROPS[n.carry.cropId];
    const what = `${c ? c.name : '작물'} ${n.carry.qty}${c ? c.unit : ''}`;
    const dest = n.carry.purpose === 'toMarket' ? '장터로' : `${houseLabel(B[n.carry.targetHouseIdx] ?? n.home)}로`;
    return `운반 중: ${what} → ${dest}`;
  }
  if (n.todayLog?.length) return n.todayLog[n.todayLog.length - 1];
  if (n.dailyPay) return `오늘 품삯 ${n.dailyPay}닢`;
  const j = activeLaborJobOf(n);
  if (j) return `${j.fieldLabel ?? '밭'} 일손 돕는 중 (${j.done}칸, ${j.paid}닢)`;
  return '';
}

/** 빈집·떠난 집 정리 (장터 매물·진행 중인 일감 해제) */
export function releaseHouseEconomy(h: Building) {
  const idx = B.indexOf(h);
  if (idx < 0) return;
  delete h.hungerSince;
  delete h.stonePaidDay;
  for (const job of G.laborJobs.slice()) {
    if (job.employerIdx === idx) closeLaborJob(job);
  }
  for (const n of G.npcs) {
    if (n.carry && n.carry.targetHouseIdx === idx) n.carry = null;
    if (n.theft && (B.indexOf(n.home) === idx || n.theft.victimIdx === idx)) n.theft = null;
  }
  if (h.forSale) h.forSale = {};
  if (h.goods) h.goods = {};
  for (let i = 0; i < fieldOwner.length; i++) {
    if (fieldOwner[i] === idx) fieldOwner[i] = -1;
  }
}

/** 농부가 모두 사라진 집의 빈 밭은 다른 농가가 쓸 수 있게 해제한다 */
export function releaseIdlePlots() {
  for (const h of houses) {
    const fam = family(h);
    if (fam.some((n) => n.job === '농부')) continue;
    const idx = B.indexOf(h);
    if (G.npcs.some((n) => n.carry?.purpose === 'harvest' && n.carry.targetHouseIdx === idx)) continue;
    const tiles = plotTilesOf(h);
    if (tiles.length && tiles.every((i) => !plantKind[i])) {
      for (const i of tiles) fieldOwner[i] = -1;
    }
  }
}
