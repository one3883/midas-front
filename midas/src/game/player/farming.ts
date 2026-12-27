import { CB } from '../combat/combat';
import { G } from '../core/state';
import { dayOf, isWet, seasonOf } from '../core/time';
import type { ChoiceOption, Player } from '../core/types';
import { CROP_IDS, CROPS, WHEAT_ID } from '../map/crops';
import { W } from '../map/map';
import { farmSoil, WATERED } from '../map/traces';
import { onCh6WeatherFarm } from '../prologue/ch6';
import { farmAction } from '../render/farmAction';
import { applyFarm, ownFarmCell, type FarmTool } from '../rules/farming';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { step } from '../world';
import { heldItemId } from './inventory';
import { FARM_WORK_MS, farmBusy, farmWork } from './farmWork';
import { noteHarvest } from '../prologue/cropGoal';
import { P } from './player';
import { armWorkExtra, armWorkMul } from './limbLoss';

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

/** 팔 불이익 기록창 문구에 쓰는 일 이름 */
const WORK_NAME: Record<FarmTool, string> = { hoe: '괭이질', wateringCan: '물 주기', seed: '씨 뿌리기', sickle: '낫질', axe: '도끼질', pickaxe: '곡괭이질' };

/** 밭일 한 번은 세계 한 턴(2분). 못 쓰는 팔이 있으면 armWorkExtra만큼 턴을 더 흘린다 (한 팔 3배, 두 팔 5배) */
function farmTurns(actor: Player, tool: FarmTool) {
  const extra = armWorkExtra(actor, WORK_NAME[tool]);
  step();
  for (let k = 0; k < extra; k++) step();
}

/** 0.5초 동작이 끝나면 할 밭일 (선 자리·바라보는 쪽이 그대로여야 한다) */
let pending: { actor: Player; i: number; tool: FarmTool; x: number; y: number; fx: number; fy: number } | null = null;

function perform(actor: Player, i: number, tool: FarmTool, seed?: string): void {
  if (farmBusy()) return; // 앞의 밭일이 끝나기 전에는 손을 못 쓴다
  // 씨 뿌리기는 한 줌 던지면 끝이라 바로 한다
  if (tool === 'seed') {
    const result = applyFarm(actor, i, tool, seed);
    if (result.status === 'seeds') return sowMenu(actor, i);
    if (result.status === 'failed') {
      if (result.message) log(result.message);
      return;
    }
    if (result.warning) log(result.warning);
    farmAction(actor, 'seed', { x: i % W, y: Math.floor(i / W) });
    playSfx('seed');
    log(result.message);
    onCh6WeatherFarm();
    farmTurns(actor, tool);
    return;
  }
  // 괭이질·낫질·수확·물 주기(물 긷기 포함): 먼저 할 수 있는지만 보고(dry), 동작을 시작한다. 결과는 0.5초 뒤 farmWorkTick에서
  const check = applyFarm(actor, i, tool, undefined, true);
  if (check.status !== 'done') {
    if (check.status === 'failed' && check.message) log(check.message);
    if (tool === 'wateringCan' && isWet(G.weather) && ownFarmCell(actor, i) && farmSoil[i] === WATERED) {
      onCh6WeatherFarm();
    }
    return;
  }
  farmAction(actor, check.work === 'axe' ? 'chop' : check.work === 'pickaxe' ? 'mine' : check.work, { x: i % W, y: Math.floor(i / W) });
  // 도끼·곡괭이는 맞는 순간(farmWorkTick)에 소리가 난다. 채집과 같은 박자다 (player/gathering.ts)
  if (tool !== 'axe' && tool !== 'pickaxe') playSfx(check.work === 'hoe' ? 'hoe' : check.work === 'wateringCan' || check.work === 'refill' ? 'water' : tool === 'sickle' ? 'sickle' : 'harvest');
  farmWork.until = performance.now() + FARM_WORK_MS * armWorkMul(actor); // 한 팔이면 동작도 그만큼 오래 붙잡힌다
  pending = { actor, i, tool, x: actor.x, y: actor.y, fx: actor.facing[0], fy: actor.facing[1] };
}

/** 매 프레임(main.ts update): 밭일 동작이 끝났으면 실제로 흙을 갈고·풀을 베고·거두고·물을 준다 */
export function farmWorkTick() {
  if (!pending || farmBusy()) return;
  const p = pending;
  pending = null;
  // 그사이 싸움이 났거나, 자리를 옮겼거나, 돌아섰으면 하던 일은 없던 것이 된다
  if (CB || p.actor.x !== p.x || p.actor.y !== p.y || p.actor.facing[0] !== p.fx || p.actor.facing[1] !== p.fy) return;
  const result = applyFarm(p.actor, p.i, p.tool);
  if (result.status !== 'done') {
    if (result.status === 'failed' && result.message) log(result.message);
    return;
  }
  if (p.tool === 'axe' || p.tool === 'pickaxe') playSfx(p.tool === 'axe' ? 'chop' : 'stone_break');
  if (result.warning) log(result.warning);
  log(result.message);
  if (result.harvested && p.actor === P) noteHarvest(result.harvested);
  onCh6WeatherFarm();
  farmTurns(p.actor, p.tool);
}

export function workFarm(actor: Player, i: number) {
  if (CB || !heldItemId(actor)) return;
  if (actor.carryCorpse !== undefined || actor.carryDowned !== undefined) {
    log(actor.carryDowned !== undefined ? '사람을 업은 채로는 밭일을 할 수 없다.' : '시신을 든 채로는 밭일을 할 수 없다.');
    return;
  }
  const tool = actor.inv[actor.hand]?.id;
  if (tool === 'hoe' || tool === 'wateringCan' || tool === 'seed' || tool === 'sickle' || tool === 'axe' || tool === 'pickaxe') perform(actor, i, tool);
}
