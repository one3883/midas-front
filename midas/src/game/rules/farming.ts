import { G } from '../core/state';
import { J } from '../core/korean';
import { dayOf, isWet, seasonOf } from '../core/time';
import { CROP_IDS, CROPS, WHEAT_ID, clearPlant, cropAt, harvestAt, isDead, isRipe, isWilted, plant, plantKind } from '../map/crops';
import { H, I, W, tile } from '../map/map';
import { HOME_FIELD, RIVER, WELL, fieldDebris } from '../map/tiles';
import { BARE, TILLED, WATERED, farmSoil } from '../map/traces';
import type { Player } from '../core/types';
import { addItem, RELIC_FIRST } from '../player/inventory';
import { trySpendStamina } from './stamina';

export const CAN_CAPACITY = 6;
export type FarmTool = 'hoe' | 'wateringCan' | 'seed' | 'sickle';
type FarmResult =
  | { status: 'seeds' }
  | { status: 'failed'; message: string }
  | { status: 'done'; work: FarmTool | 'refill'; message: string; warning: string };

export function farmTarget(actor: Player) {
  const x = actor.x + actor.facing[0];
  const y = actor.y + actor.facing[1];
  return x < 0 || y < 0 || x >= W || y >= H ? -1 : I(x, y);
}

export function applyFarm(actor: Player, i: number, tool: FarmTool, seedItem?: string): FarmResult {
  const fail = (message: string): FarmResult => ({ status: 'failed', message });
  if (G.dead || G.paused || G.monthRun || actor.gone || actor.jailedUntil > G.mins || actor.form === 'twisted') return fail('');
  if (actor.hand >= RELIC_FIRST || actor.inv[actor.hand]?.id !== tool) return fail('');
  if (i < 0 || i !== farmTarget(actor)) return fail('일굴 수 있는 밭을 향해 서야 한다.');
  let warning = '';
  function pay(n: number, task: string) {
    const result = trySpendStamina(actor, n, task);
    warning = result.message;
    return result.ok;
  }
  const done = (message: string): FarmResult => ({
    status: 'done', work: tile[i] === WELL ? 'refill' : tool, message, warning,
  });
  const debris = fieldDebris[tile[i]];
  if (debris) {
    if (tool !== debris.tool) return fail(debris.hint);
    if (!pay(3, '밭일')) return fail(warning);
    tile[i] = HOME_FIELD;
    return done('걸리던 것을 걷어냈다. 그 아래 기둥이 남긴 흙이 드러났다.');
  } else if (tool === 'wateringCan' && tile[i] === WELL) {
    if (actor.canWater === CAN_CAPACITY) return fail('물뿌리개에 물이 가득하다.');
    actor.canWater = CAN_CAPACITY;
    return done('두레박을 끌어올려 물뿌리개를 채웠다.');
  } else {
    if (tile[i] === RIVER) return fail('강물에는 미다스가 섞여 있다. 밭에 줄 물은 집 앞 우물에서 긷는다.');
    if (tile[i] !== HOME_FIELD) return fail('일굴 수 있는 밭을 향해 서야 한다.');
    if (tool === 'seed') {
      if (farmSoil[i] === BARE) return fail('먼저 괭이로 흙을 갈아야 한다.');
      if (plantKind[i]) return fail('이미 씨를 뿌린 고랑이다.');
      if (!seedItem) return { status: 'seeds' };
      const overnight = seedItem === 'overnightSeed';
      const id = overnight ? WHEAT_ID : CROP_IDS.find(id => CROPS[id].seedItem === seedItem);
      const stack = actor.inv.find(slot => slot.id === seedItem);
      if (!id || !stack || stack.n <= 0) return fail('남은 씨앗이 없다.');
      const c = CROPS[id];
      if (!overnight && !c.sowingSeasons.includes(seasonOf(dayOf()))) return fail(`${J(c.name, '은', '는')} ${c.sowingSeasons.join('과 ')}에 파종한다.`);
      stack.n--;
      plant(i, id, overnight);
      return done(overnight ? '씨앗창고의 하룻밤 씨앗을 뿌렸다.' : `고랑에 ${c.name} 씨를 뿌렸다.`);
    } else if (tool === 'sickle') {
      const c = cropAt(i);
      if (!c) return fail('거둘 작물이 없다.');
      if (isDead(i)) {
        clearPlant(i);
        return done(`말라 죽은 ${J(c.name, '을', '를')} 뽑아냈다. 고랑은 다시 심을 수 있다.`);
      }
      if (isWilted(i)) return fail(`${J(c.name, '이', '가')} 시들어 간다. 오늘 안에 물을 줘야 한다.`);
      if (!isRipe(i)) return fail(`${J(c.name, '이', '가')} 아직 여물지 않았다.`);
      addItem(actor.inv, harvestAt(i, seasonOf(dayOf()))!);
      return done(plantKind[i]
        ? `${c.name} 한 ${J(c.unit, '을', '를')} 땄다. 포기는 남아 며칠 뒤 다시 열린다.`
        : `낫으로 ${c.name} 한 ${J(c.unit, '을', '를')} 베어 챙겼다.`);
    } else if (tool === 'hoe') {
      if (farmSoil[i] !== BARE) return fail('이미 갈아 놓은 땅이다.');
      if (!pay(2, '밭일')) return fail(warning);
      farmSoil[i] = isWet(G.weather) ? WATERED : TILLED;
      return done('괭이로 흙을 뒤집어 고랑을 냈다.');
    } else {
      if (farmSoil[i] === BARE) return fail('먼저 괭이로 흙을 갈아야 한다.');
      if (farmSoil[i] === WATERED) return fail('흙에 물기가 충분하다.');
      if (!actor.canWater) return fail('물뿌리개가 비었다. 우물을 바라보고 물을 긷자.');
      if (!pay(1, '물 주는 일')) return fail(warning);
      actor.canWater--;
      farmSoil[i] = WATERED;
      return done(isWilted(i) ? '시든 포기 밑동에 우물물을 흠뻑 주었다. 하룻밤 지나면 되살아날 것이다.' : '고랑에 우물물을 주었다.');
    }
  }
}
