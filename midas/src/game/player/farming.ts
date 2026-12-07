import { CB } from '../combat/combat';
import { dayOf, seasonOf } from '../core/time';
import type { ChoiceOption, Player } from '../core/types';
import { CROP_IDS, CROPS, WHEAT_ID } from '../map/crops';
import { W } from '../map/map';
import { farmAction } from '../render/farmAction';
import { applyFarm, type FarmTool } from '../rules/farming';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { step } from '../world';
import { RELIC_FIRST } from './relics';

function sowMenu(actor: Player, i: number) {
  const season = seasonOf(dayOf());
  const sow = (seed: string) => perform(actor, i, 'seed', seed);
  // 가진 씨앗만 고른다. 하룻밤 씨앗은 등잔밀로 자란다
  const owned = CROP_IDS.map((id) => ({ itemId: CROPS[id].seedItem, cropId: id, overnight: false }))
    .concat([{ itemId: 'overnightSeed', cropId: WHEAT_ID, overnight: true }])
    .map((o) => ({ ...o, n: actor.inv.find((slot) => slot.id === o.itemId)?.n ?? 0 }))
    .filter((o) => o.n > 0);
  if (!owned.length) return log('남은 씨앗이 없다.');
  if (owned.length === 1) return sow(owned[0].itemId);
  const opts: ChoiceOption[] = owned.map((o) => {
    const c = CROPS[o.cropId];
    const inSeason = o.overnight || c.sowingSeasons.includes(season);
    const name = o.overnight ? '하룻밤 씨앗' : `${c.name} 씨앗`;
    return {
      label: `${name} (${o.n}개)${inSeason ? '' : ` · ${c.sowingSeasons.join('·')}에만`}`,
      disabled: !inSeason,
      fn: () => sow(o.itemId),
    };
  });
  opts.push({ label: '그만둔다' });
  choose(`어떤 씨를 뿌릴까? 지금은 ${season}이다. 하룻밤 씨앗은 어느 철에나 다음 날 여물고 씨를 남기지 않는다.`, opts);
}

function perform(actor: Player, i: number, tool: FarmTool, seed?: string): void {
  const result = applyFarm(actor, i, tool, seed);
  if (result.status === 'seeds') return sowMenu(actor, i);
  if (result.status === 'failed') {
    if (result.message) log(result.message);
    return;
  }
  if (result.warning) log(result.warning);
  farmAction(actor, result.work, { x: i % W, y: Math.floor(i / W) });
  playSfx(result.work === 'hoe' ? 'hoe' : result.work === 'wateringCan' ? 'water' : 'harvest');
  log(result.message);
  step();
}

export function workFarm(actor: Player, i: number) {
  if (CB || actor.hand >= RELIC_FIRST) return;
  if (actor.carryCorpse !== undefined) {
    log('시신을 든 채로는 밭일을 할 수 없다.');
    return;
  }
  const tool = actor.inv[actor.hand]?.id;
  if (tool === 'hoe' || tool === 'wateringCan' || tool === 'seed' || tool === 'sickle') perform(actor, i, tool);
}
