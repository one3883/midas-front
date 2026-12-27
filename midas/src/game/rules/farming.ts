import { G } from '../core/state';
import { J } from '../core/korean';
import { dayOf, isWet, seasonOf, type Season } from '../core/time';
import { CROP_IDS, CROPS, WHEAT_ID, bigPlantOf, clearPlant, cropAt, cropIdAt, harvestAt, harvestQtyAt, isDead, isRipe, isWilted, plant, plantKind, plantStage, ripeStageOf } from '../map/crops';
import { B, H, I, W, tile } from '../map/map';
import { FIELD, HOME_FIELD, RIVER, WELL, fieldDebris } from '../map/tiles';
import { BARE, TILLED, WATERED, farmSoil, fieldOwner } from '../map/traces';
import type { Player } from '../core/types';
import { addItem, BAG_FULL_MSG, hasRoom, heldItemId, ITEM_NAMES } from '../player/inventory';
import { WORK_COST, canSpendStamina, trySpendStamina } from './stamina';
import { TOOL_TIERS, toolTier, type ToolTier } from './tools';

export const CAN_CAPACITY = 6;
export type FarmTool = 'hoe' | 'wateringCan' | 'seed' | 'sickle' | 'axe' | 'pickaxe'; // 도끼·곡괭이는 밭 잔해(그루터기·돌)만 치운다
type FarmResult =
  | { status: 'seeds' }
  | { status: 'failed'; message: string }
  | { status: 'done'; work: FarmTool | 'refill'; message: string; warning: string; harvested?: number }; // harvested: 낫으로 거둔 작물 수

/** 공용 농사 규칙: 맨땅을 간다. 이미 갈려 있으면 false */
export function tillSoilCell(i: number, weather: string): boolean {
  if (farmSoil[i] !== BARE) return false;
  farmSoil[i] = isWet(weather) ? WATERED : TILLED;
  return true;
}

/** 비 오는 날 간 고랑은 빗물에 바로 젖는다 (tillSoilCell). 물을 안 줬는데 젖은 까닭을 알린다 */
const rainNote = () => (isWet(G.weather) ? ' 빗물에 고랑이 금세 젖는다.' : '');

/** 공용 농사 규칙: 갈린 땅에 물을 준다. 이미 젖었거나 맨땅이면 false */
export function waterSoilCell(i: number): boolean {
  if (farmSoil[i] === BARE || farmSoil[i] === WATERED) return false;
  farmSoil[i] = WATERED;
  return true;
}

/** 공용 농사 규칙: 제철 씨앗을 뿌린다. 성공 시 true */
export function sowCropCell(i: number, cropId: string, overnight: boolean, season: Season): boolean {
  if (farmSoil[i] === BARE || plantKind[i]) return false;
  const c = CROPS[cropId];
  if (!c) return false;
  if (!overnight && !c.sowingSeasons.includes(season)) return false;
  plant(i, cropId, overnight);
  return true;
}

/** 공용 농사 규칙: 다 익은 작물을 거두거나 말라 죽은 작물을 뽑는다 */
export function sickleCropCell(i: number, season: Season): { kind: 'harvested'; cropId: string; qty: number } | { kind: 'cleared'; cropId: string | null } | null {
  const c = cropAt(i);
  if (!c) return null;
  if (isDead(i)) {
    const id = CROP_IDS[plantKind[i] - 1] ?? null;
    clearPlant(i);
    return { kind: 'cleared', cropId: id };
  }
  if (isWilted(i) || !isRipe(i) || c.sky) return null; // 하늘줄기는 거두지 않고 타고 오른다
  const qty = harvestQtyAt(i);
  const harvested = harvestAt(i, season);
  return harvested ? { kind: 'harvested', cropId: harvested, qty } : null;
}

/**
 * 이 사람이 일굴 수 있는 밭 칸인가: 주인공 몫 고랑(HOME_FIELD)과, 같은 집 식구 몫으로 잡힌 성안 밭(FIELD, fieldOwner).
 * 이웃집 밭은 남의 것이라 손대지 않는다
 */
export function ownFarmCell(actor: Player, i: number): boolean {
  if (i < 0) return false;
  if (tile[i] === HOME_FIELD) return true;
  return tile[i] === FIELD && fieldOwner[i] >= 0 && B[fieldOwner[i]] === actor.home;
}

/** 바라보는 바로 앞 한 칸. 방향 값이 2 이상으로 들어와도 한 칸만 본다 */
export function farmTarget(actor: Player) {
  const x = actor.x + Math.sign(actor.facing[0]);
  const y = actor.y + Math.sign(actor.facing[1]);
  return x < 0 || y < 0 || x >= W || y >= H ? -1 : I(x, y);
}

/** 괭이 단계가 한 번에 미치는 칸들 (바라보는 방향으로, 가까운 칸부터). 기본은 앞 한 칸 (rules/tools.ts TOOL_TIERS) */
export function hoeCells(actor: Player, tier: ToolTier = toolTier(actor, 'hoe')): number[] {
  const fx = Math.sign(actor.facing[0]);
  const fy = Math.sign(actor.facing[1]);
  if (!fx && !fy) return [];
  const reach = TOOL_TIERS[tier].hoe;
  const len = reach.shape === 'line' ? reach.len : reach.size;
  const side = reach.shape === 'square' ? reach.size >> 1 : 0;
  // 옆으로 퍼지는 방향: 바라보는 방향에 수직
  const sx = Math.abs(fy);
  const sy = Math.abs(fx);
  const out: number[] = [];
  for (let k = 1; k <= len; k++) {
    for (let l = -side; l <= side; l++) {
      const x = actor.x + fx * k + sx * l;
      const y = actor.y + fy * k + sy * l;
      if (x >= 0 && y >= 0 && x < W && y < H) out.push(I(x, y));
    }
  }
  return out;
}

/** 괭이로 갈 수 있는 칸인가: 내 밭이고, 맨흙이고, 잔해·작물이 없다 (길·벽·작물은 건너뛴다) */
export const canTillCell = (actor: Player, i: number) =>
  i >= 0 && ownFarmCell(actor, i) && !fieldDebris[tile[i]] && farmSoil[i] === BARE && !plantKind[i];

/** 괭이로 n칸을 갈 때 드는 기력: 칸마다 WORK_COST.till에 단계 배수를 곱하고 반올림한다 (최소 1) */
export const hoeStaminaCost = (n: number, tier: ToolTier) => Math.max(1, Math.round(WORK_COST.till * n * TOOL_TIERS[tier].hoeStamina));

/**
 * 밭일 한 번. dry = true면 아무것도 바꾸지 않고(기력도 쓰지 않고) 할 수 있는지만 본다.
 * 플레이어는 먼저 dry로 확인하고, 0.5초 동작(player/farmWork.ts) 뒤에 진짜로 한다 (player/farming.ts)
 */
export function applyFarm(actor: Player, i: number, tool: FarmTool, seedItem?: string, dry = false): FarmResult {
  const fail = (message: string): FarmResult => ({ status: 'failed', message });
  if (G.dead || G.paused || G.monthRun || actor.gone || actor.jailedUntil > G.mins || actor.form === 'twisted') return fail('');
  if (heldItemId(actor) !== tool) return fail('');
  if (i < 0 || i !== farmTarget(actor)) return fail('일굴 수 있는 밭을 향해 서야 한다.');
  let warning = '';
  function pay(n: number, task: string) {
    if (dry && canSpendStamina(actor, n)) return true; // 확인만 할 때는 쓰지 않는다
    const result = trySpendStamina(actor, n, task);
    warning = result.message;
    return result.ok;
  }
  const done = (message: string, harvested?: number): FarmResult => ({
    status: 'done', work: tile[i] === WELL ? 'refill' : tool, message, warning, ...(harvested ? { harvested } : {}),
  });
  const debris = fieldDebris[tile[i]];
  if (debris) {
    if (tool !== debris.tool) return fail(debris.hint);
    if (!hasRoom(actor.inv, debris.item)) return fail(BAG_FULL_MSG); // 가방이 차면 걷어내지 않는다
    if (!pay(WORK_COST.debris, '밭일')) return fail(warning);
    if (dry) return done('');
    tile[i] = HOME_FIELD;
    addItem(actor.inv, debris.item, 1); // 잔해 하나에 하나만. 돌을 모으려면 성 밖 돌 광맥을 깬다
    return done(`${debris.cleared} ${ITEM_NAMES[debris.item]} 1${J(debris.unit, '을', '를')} 얻었다.`);
  } else if (tool === 'axe' || tool === 'pickaxe') {
    return fail(''); // 치울 잔해가 없으면 아무 일도 없다. 나무·광맥은 player/gathering.ts가 먼저 맡는다
  } else if (tool === 'hoe' && toolTier(actor, 'hoe') > 0 && hoeCells(actor).some((c) => canTillCell(actor, c))) {
    // 벼린 괭이: 범위 안의 갈 수 있는 칸을 한 번에 간다. 길·벽·작물·잔해 칸은 건너뛴다 (잔해 걷어내기는 앞 한 칸만, 위 갈래)
    const tier = toolTier(actor, 'hoe');
    const cells = hoeCells(actor, tier).filter((c) => canTillCell(actor, c));
    if (!pay(hoeStaminaCost(cells.length, tier), '밭일')) return fail(warning);
    if (dry) return done('');
    for (const c of cells) tillSoilCell(c, G.weather);
    return done((cells.length > 1 ? `괭이로 고랑 ${cells.length}칸을 한 번에 냈다.` : '괭이로 흙을 뒤집어 고랑을 냈다.') + rainNote());
  } else if (tool === 'wateringCan' && tile[i] === WELL) {
    if (actor.endlessCan) return fail('물뿌리개는 이미 가득하다. 이제 우물에서 물을 길을 일이 없다.');
    if (actor.canWater === CAN_CAPACITY) return fail('물뿌리개에 물이 가득하다.');
    if (dry) return done('');
    actor.canWater = CAN_CAPACITY;
    return done('두레박을 끌어올려 물뿌리개를 채웠다.');
  } else {
    if (tile[i] === RIVER) return fail('강물에는 미다스가 섞여 있다. 밭에 줄 물은 집 앞 우물에서 긷는다.');
    if (!ownFarmCell(actor, i)) return fail(tile[i] === FIELD ? '이웃집 밭이다. 우리 집 밭에서 일하자.' : '일굴 수 있는 밭을 향해 서야 한다.');
    const season = seasonOf(dayOf());
    if (tool === 'seed') {
      if (farmSoil[i] === BARE) return fail('먼저 괭이로 흙을 갈아야 한다.');
      if (plantKind[i]) return fail('이미 씨를 뿌린 고랑이다.');
      if (!seedItem) return { status: 'seeds' };
      const overnight = seedItem === 'overnightSeed';
      const id = overnight ? WHEAT_ID : CROP_IDS.find(id => CROPS[id].seedItem === seedItem);
      const stack = actor.inv.find(slot => slot.id === seedItem);
      if (!id || !stack || stack.n <= 0) return fail('남은 씨앗이 없다.');
      const c = CROPS[id];
      if (dry) return overnight || c.sowingSeasons.includes(season) ? done('') : fail(`${J(c.name, '은', '는')} ${c.sowingSeasons.join('과 ')}에 파종한다.`);
      if (!sowCropCell(i, id, overnight, season)) return fail(`${J(c.name, '은', '는')} ${c.sowingSeasons.join('과 ')}에 파종한다.`);
      stack.n--;
      return done(overnight ? '씨앗창고의 하룻밤 씨앗을 뿌렸다.' : `고랑에 ${c.name} 씨를 뿌렸다.`);
    } else if (tool === 'sickle') {
      const c = cropAt(i);
      if (!c) return fail('거둘 작물이 없다.');
      if (c.sky) {
        return fail(isRipe(i)
          ? `${J(c.name, '은', '는')} 낫으로 베지 않는다. 줄기 옆에서 [하늘줄기를 타고 오른다]를 고르자.`
          : `${J(c.name, '이', '가')} 아직 하늘에 닿지 않았다. ${ripeStageOf(c) - plantStage[i]}일 더 자라야 한다.`);
      }
      if (isWilted(i)) return fail(`${J(c.name, '이', '가')} 시들어 간다. 오늘 안에 물을 줘야 한다.`);
      if (!isDead(i) && !hasRoom(actor.inv, cropIdAt(i) ?? '')) return fail(BAG_FULL_MSG);
      if (dry) return isDead(i) || isRipe(i) ? done('') : fail(`${J(c.name, '이', '가')} 아직 여물지 않았다.`);
      const big = bigPlantOf(i) >= 0;
      const res = sickleCropCell(i, season);
      if (!res) return fail(`${J(c.name, '이', '가')} 아직 여물지 않았다.`);
      if (res.kind === 'cleared') return done(`말라 죽은 ${J(c.name, '을', '를')} 뽑아냈다. 고랑은 다시 심을 수 있다.`);
      addItem(actor.inv, res.cropId, res.qty);
      if (big) return done(`한 몸이 된 ${J(c.name, '을', '를')} 낫으로 갈라 ${res.qty}${J(c.unit, '을', '를')} 챙겼다. 네 고랑이 비었다.`, res.qty);
      return done(plantKind[i]
        ? `${c.name} ${res.qty}${J(c.unit, '을', '를')} 땄다. 포기는 남아 며칠 뒤 다시 열린다.`
        : `낫으로 ${c.name} ${res.qty}${J(c.unit, '을', '를')} 베어 챙겼다.`, res.qty);
    } else if (tool === 'hoe') {
      if (farmSoil[i] !== BARE) return fail('이미 갈아 놓은 땅이다.');
      if (!pay(WORK_COST.till, '밭일')) return fail(warning);
      if (dry) return done('');
      tillSoilCell(i, G.weather);
      return done('괭이로 흙을 뒤집어 고랑을 냈다.' + rainNote());
    } else {
      if (farmSoil[i] === BARE) return fail('먼저 괭이로 흙을 갈아야 한다.');
      if (farmSoil[i] === WATERED) return fail(isWet(G.weather) ? '비에 흙이 젖어 있다. 오늘은 따로 물을 줄 필요가 없다.' : '흙에 물기가 충분하다.');
      if (!actor.endlessCan && !actor.canWater) return fail('물뿌리개가 비었다. 우물을 바라보고 물을 긷자.');
      if (!pay(WORK_COST.water, '물 주는 일')) return fail(warning);
      if (dry) return done('');
      if (!actor.endlessCan) actor.canWater--; // 마르지 않는 물뿌리개는 기력만 든다
      const wasWilted = isWilted(i);
      waterSoilCell(i);
      return done(wasWilted ? '시든 포기 밑동에 우물물을 흠뻑 주었다. 하룻밤 지나면 되살아날 것이다.' : '고랑에 우물물을 주었다.');
    }
  }
}
