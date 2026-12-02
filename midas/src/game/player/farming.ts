import { CB } from '../combat/combat';
import { G } from '../core/state';
import { J } from '../core/korean';
import { dayOf, isWet, seasonOf } from '../core/time';
import { RELIC_FIRST } from './relics';
import { CROP_IDS, CROPS, WHEAT_ID, clearPlant, cropAt, harvestAt, isDead, isRipe, isWilted, plant, plantKind } from '../map/crops';
import { H, I, W, tile } from '../map/map';
import { HOME_FIELD, RIVER, WELL, fieldDebris } from '../map/tiles';
import { BARE, TILLED, WATERED, farmSoil } from '../map/traces';
import type { ChoiceOption } from '../core/types';
import { choose } from '../ui/choice';
import { addItem } from './inventory';
import { log } from '../ui/log';
import { step } from '../world';
import { P, pMonster } from './player';
import { spendStamina } from './stamina';
import { farmAction } from '../render/farmAction';

export const CAN_CAPACITY = 6;

export function farmTarget() {
  const x = P.x + P.facing[0];
  const y = P.y + P.facing[1];
  return x < 0 || y < 0 || x >= W || y >= H ? -1 : I(x, y);
}

/** 고랑 i에 뿌릴 씨를 고른다. 가진 씨가 한 종류뿐이면 묻지 않고 뿌린다. */
function sowMenu(i: number) {
  const season = seasonOf(dayOf());
  function sow(itemId: string, cropId: string, overnight: boolean) {
    const stack = P.inv.find((slot) => slot.id === itemId);
    if (!stack?.n) return log('남은 씨앗이 없다.');
    const c = CROPS[cropId];
    if (!overnight && !c.sowingSeasons.includes(season)) return log(`${J(c.name, '은', '는')} ${c.sowingSeasons.join('과 ')}에 파종한다.`);
    stack.n--;
    plant(i, cropId, overnight);
    farmAction(P, 'seed', { x: i % W, y: Math.floor(i / W) });
    log(overnight ? '씨앗창고의 하룻밤 씨앗을 뿌렸다.' : `고랑에 ${c.name} 씨를 뿌렸다.`);
    step();
  }
  // 가진 씨앗만 고른다. 하룻밤 씨앗은 등잔밀로 자란다
  const owned = CROP_IDS.map((id) => ({ itemId: CROPS[id].seedItem, cropId: id, overnight: false }))
    .concat([{ itemId: 'overnightSeed', cropId: WHEAT_ID, overnight: true }])
    .map((o) => ({ ...o, n: P.inv.find((slot) => slot.id === o.itemId)?.n ?? 0 }))
    .filter((o) => o.n > 0);
  if (!owned.length) return log('남은 씨앗이 없다.');
  if (owned.length === 1) return sow(owned[0].itemId, owned[0].cropId, owned[0].overnight);
  const opts: ChoiceOption[] = owned.map((o) => {
    const c = CROPS[o.cropId];
    const inSeason = o.overnight || c.sowingSeasons.includes(season);
    const name = o.overnight ? '하룻밤 씨앗' : `${c.name} 씨앗`;
    return {
      label: `${name} (${o.n}개)${inSeason ? '' : ` · ${c.sowingSeasons.join('·')}에만`}`,
      disabled: !inSeason,
      fn: () => sow(o.itemId, o.cropId, o.overnight),
    };
  });
  opts.push({ label: '그만둔다' });
  choose(`어떤 씨를 뿌릴까? 지금은 ${season}이다. 하룻밤 씨앗은 어느 철에나 다음 날 여물고 씨를 남기지 않는다.`, opts);
}

export function workFarm() {
  if (CB || G.dead || G.paused || G.monthRun || P.gone || P.jailedUntil > G.mins || pMonster()) return;
  const item = P.hand < RELIC_FIRST ? P.inv[P.hand] : undefined; // 유물 칸을 들었으면 밭일은 없다
  if (!item) return;
  const tool = item.id;
  const i = farmTarget();
  if (tool !== 'hoe' && tool !== 'wateringCan' && tool !== 'seed' && tool !== 'sickle') return;
  const target = { x: i % W, y: Math.floor(i / W) };
  const debris = fieldDebris[tile[i]];
  if (debris) {
    if (tool !== debris.tool) return log(debris.hint);
    if (!spendStamina(3, '밭일')) return;
    tile[i] = HOME_FIELD;
    log('걸리던 것을 걷어냈다. 그 아래 기둥이 남긴 흙이 드러났다.');
  } else if (tool === 'wateringCan' && tile[i] === WELL) {
    if (P.canWater === CAN_CAPACITY) return log('물뿌리개에 물이 가득하다.');
    P.canWater = CAN_CAPACITY;
    log('두레박을 끌어올려 물뿌리개를 채웠다.');
  } else {
    if (tile[i] === RIVER) return log('강물에는 미다스가 섞여 있다. 밭에 줄 물은 집 앞 우물에서 긷는다.');
    if (tile[i] !== HOME_FIELD) return log('일굴 수 있는 밭을 향해 서야 한다.');
    if (tool === 'seed') {
      if (farmSoil[i] === BARE) return log('먼저 괭이로 흙을 갈아야 한다.');
      if (plantKind[i]) return log('이미 씨를 뿌린 고랑이다.');
      sowMenu(i);
      return;
    } else if (tool === 'sickle') {
      const c = cropAt(i);
      if (!c) return log('거둘 작물이 없다.');
      if (isDead(i)) {
        clearPlant(i);
        farmAction(P, 'sickle', target);
        log(`말라 죽은 ${J(c.name, '을', '를')} 뽑아냈다. 고랑은 다시 심을 수 있다.`);
        step();
        return;
      }
      if (isWilted(i)) return log(`${J(c.name, '이', '가')} 시들어 간다. 오늘 안에 물을 줘야 한다.`);
      if (!isRipe(i)) return log(`${J(c.name, '이', '가')} 아직 여물지 않았다.`);
      addItem(P.inv, harvestAt(i, seasonOf(dayOf()))!);
      log(plantKind[i]
        ? `${c.name} 한 ${J(c.unit, '을', '를')} 땄다. 포기는 남아 며칠 뒤 다시 열린다.`
        : `낫으로 ${c.name} 한 ${J(c.unit, '을', '를')} 베어 챙겼다.`);
    } else if (tool === 'hoe') {
      if (farmSoil[i] !== BARE) return log('이미 갈아 놓은 땅이다.');
      if (!spendStamina(2, '밭일')) return;
      farmSoil[i] = isWet(G.weather) ? WATERED : TILLED;
      log('괭이로 흙을 뒤집어 고랑을 냈다.');
    } else {
      if (farmSoil[i] === BARE) return log('먼저 괭이로 흙을 갈아야 한다.');
      if (farmSoil[i] === WATERED) return log('흙에 물기가 충분하다.');
      if (!P.canWater) return log('물뿌리개가 비었다. 우물을 바라보고 물을 긷자.');
      if (!spendStamina(1, '물 주는 일')) return;
      P.canWater--;
      farmSoil[i] = WATERED;
      log(isWilted(i) ? '시든 포기 밑동에 우물물을 흠뻑 주었다. 하룻밤 지나면 되살아날 것이다.' : '고랑에 우물물을 주었다.');
    }
  }
  farmAction(P, tile[i] === WELL ? 'refill' : tool, target);
  step();
}
