// 주인공의 채집: 나무 베기(도끼), 광석 캐기(곡괭이), 약초 뜯기·꽃 꺾기·섬유 뜯기(맨손). 밭일과 같은 박자다(player/farming.ts):
// 누르면 먼저 할 수 있는지만 보고(applyGather dry) 도구를 휘두르기 시작하고, 0.5초 뒤 같은 자리·같은 방향이면 진짜로 친다.
// 도구는 손에 드는 칸이 아니라 소지품에 있으면 되고, 나무 밑동이나 광맥을 바라보고 [E]를 누르면 든 도구와 상관없이 친다.
// 도구는 목수(도끼)·대장장이(곡괭이)에게 사고, 통나무는 목수가, 광석은 대장장이가, 약초는 의원이, 섬유는 재봉사가 사 준다

import { CB } from '../combat/combat';
import { G } from '../core/state';
import { J } from '../core/korean';
import type { Building, Npc, Player } from '../core/types';
import { W } from '../map/map';
import { farmAction } from '../render/farmAction';
import { farmTarget } from '../rules/farming';
import { FLOWER_ITEMS, GATHER_INFO, JOB_MATERIALS, MATERIAL_GROUP_NAME, TOOL_COST, applyGather, gatherTargetAt, handPickLabel, herbsWithered, isDepleted, materialGroupOf, materialTier, type GatherTool, type MaterialGroup } from '../rules/gathering';
import { onCh6GatherDone, onCh6GatherSold } from '../prologue/ch6';
import { shortagePrice } from '../rules/trade';
import { addStock, ensureHouseFields } from '../village/farmEconomy';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { step } from '../world';
import { FARM_WORK_MS, farmBusy, farmWork } from './farmWork';
import { BAG_FULL_MSG, ITEM_NAMES, addItem, countItem, hasRoom, holding, removeItem } from './inventory';
import { armWorkExtra, armWorkMul } from './limbLoss';

const TOOL_NAME: Record<GatherTool, string> = { axe: '도끼', pickaxe: '곡괭이' };

/** 도구를 살 수 없는 까닭을 돌려준다. 살 수 있으면 null */
export function toolBuyReason(actor: Player, tool: GatherTool): string | null {
  const cost = TOOL_COST[tool];
  if (countItem(actor.inv, tool) > 0) return `${TOOL_NAME[tool]}는 이미 있다.`;
  if (actor.toolUpgrade?.tool === tool) return `${TOOL_NAME[tool]}는 대장장이에게 맡겨 두었다.`;
  if (G.money < cost) return `돈이 모자란다. ${TOOL_NAME[tool]}는 ${cost}닢이다.`;
  if (!hasRoom(actor.inv, tool)) return BAG_FULL_MSG;
  return null;
}

/** 도구를 사고 값을 지정한 집(장인 집 또는 잡화점) 돈으로 넘긴다 */
export function buyToolFromHouse(actor: Player, house: Building, tool: GatherTool): { ok: boolean; msg: string } {
  const reason = toolBuyReason(actor, tool);
  if (reason) return { ok: false, msg: reason };
  const cost = TOOL_COST[tool];
  G.money -= cost;
  ensureHouseFields(house);
  house.money += cost;
  house.dailyEarned = (house.dailyEarned ?? 0) + cost;
  addItem(actor.inv, tool, 1);
  const what = tool === 'axe' ? '나무 밑동' : '광맥';
  return { ok: true, msg: `${cost}닢을 치르고 ${TOOL_NAME[tool]}를 받았다. ${what}을 바라보고 [E]를 누르면 친다.` };
}

/** 도구를 npc에게 산다. 값은 그 사람 집 돈이 된다 */
export function buyTool(actor: Player, npc: Npc, tool: GatherTool): { ok: boolean; msg: string } {
  return buyToolFromHouse(actor, npc.home, tool);
}

/** 목수에게 도끼를 산다 */
export const buyAxe = (actor: Player, carp: Npc) => buyTool(actor, carp, 'axe');

/** prices에 있는 것 가운데 지금 가진 것만 하나씩 떼어 낸 값표 (품목마다 따로 파는 메뉴용: 대장장이 광석·주괴) */
export const sellableOne = (actor: Player, prices: Record<string, number>): Record<string, number>[] =>
  Object.entries(prices).filter(([id]) => countItem(actor.inv, id) > 0).map(([id, v]) => ({ [id]: v }));

/**
 * 가진 재료(prices에 있는 것)를 모두 npc에게 판다. 그 집 돈이 모자라면 낼 수 있는 만큼만 산다.
 * 그 장인 곳간에 이 재료 묶음이 모자라면 품귀 값(+50%, 바닥이면 ×2)을 쳐 준다. 값은 하나씩 넘길 때마다
 * 그때 곳간에 남은 수로 정하므로, 모자란 만큼만 비싸게 받고 열흘 몫을 넘긴 뒤부터는 보통 값이다
 */
export function sellGathered(actor: Player, npc: Npc, prices: Record<string, number>, what: string): { ok: boolean; msg: string } {
  ensureHouseFields(npc.home);
  const goods = npc.home.goods!;
  let paid = 0;
  let extra = 0;
  const sold: string[] = [];
  for (const [item, base] of Object.entries(prices)) {
    const group = materialGroupOf(item);
    const have = countItem(actor.inv, item);
    let n = 0;
    while (n < have) {
      const price = shortagePrice(base, group ? materialTier(goods, group) : 0);
      if (paid + price > npc.home.money) break;
      addStock(goods, item, 1); // 하나씩 넣어야 다음 하나의 값이 줄어든 품귀로 정해진다
      paid += price;
      extra += price - base;
      n++;
    }
    if (n <= 0) continue;
    removeItem(actor.inv, item, n);
    sold.push(`${ITEM_NAMES[item]} ${n}`);
  }
  if (!paid) return { ok: false, msg: hasAny(actor, prices) ? `${npc.name}네 돈이 바닥났다. 다음에 팔자.` : `팔 ${J(what, '이', '가')} 없다.` };
  npc.home.money -= paid;
  G.money += paid;
  onCh6GatherSold();
  const bonus = extra > 0 ? ` 모자라던 재료라 ${extra}닢을 더 쳐 줬다.` : '';
  return { ok: true, msg: `${sold.join(', ')}개를 넘기고 ${paid}닢을 받았다.${bonus}` };
}

/** 장인이 재료가 모자랄 때 하는 말 [품귀, 급구] */
const SHORTAGE_LINES: Record<MaterialGroup, readonly [string, string]> = {
  tool: ['쇠광석이 떨어져 간다. 철이든 구리든 주석이든 캐 오면 값을 더 쳐 주지.', '쇠광석이 바닥났어. 농기구를 못 벼린다. 캐 오면 두 배로 사지.'],
  forging: ['석탄이 얼마 안 남았다. 불을 오래 못 지펴.', '석탄이 다 떨어졌어. 정비도 맨손으로 하는 데까지만 한다.'],
  carpentry: ['목재가 떨어져 간다. 잡목이든 돌이든 통나무든 가져와.', '깎을 나무가 하나도 없어. 가져오면 두 배로 쳐 주지.'],
  clinic: ['약초 상자가 비어 간다. 뜯어 오면 값을 더 주겠다.', '약초가 다 떨어졌어. 상비약도 못 짓는다. 뭐든 뜯어 와.'],
  cloth: ['실 뽑을 섬유가 얼마 안 남았어.', '섬유가 바닥났어. 베틀이 놀고 있다.'],
};

/** 이 장인 곳간에서 모자란 묶음과 그 단계 (넉넉한 묶음은 빠진다) */
export function artisanShortages(npc: Npc): { group: MaterialGroup; tier: 1 | 2 }[] {
  const out: { group: MaterialGroup; tier: 1 | 2 }[] = [];
  for (const group of JOB_MATERIALS[npc.job] ?? []) {
    const tier = materialTier(npc.home?.goods, group);
    if (tier > 0) out.push({ group, tier: tier as 1 | 2 });
  }
  return out;
}

/** 장인 대화 첫마디 뒤에 붙일 재료 걱정. 모자란 것이 없으면 첫마디 그대로 (고정 문장이라 난수를 쓰지 않는다) */
export function withShortageLine(opening: string, npc: Npc): string {
  const lines = artisanShortages(npc).map(({ group, tier }) => SHORTAGE_LINES[group][tier - 1]);
  return lines.length ? `${opening} “${lines.join(' ')}”` : opening;
}

/** 장인과 실제로 대화할 때, 이 장인이 말해 준 품귀를 기억한다. */
export function hearArtisanShortages(actor: Player, npc: Npc): void {
  const groups = artisanShortages(npc).map(({ group }) => group);
  if (groups.length) (actor.knownArtisanShortages ??= {})[npc.id] = groups;
  else if (actor.knownArtisanShortages) delete actor.knownArtisanShortages[npc.id];
}

/** 재료 판매 선택지 꼬리표. 예: " · 쇠광석 급구 ×2". 모자란 것이 없으면 빈 문자열 */
export function shortageSaleTag(npc: Npc): string {
  const tags = artisanShortages(npc).map(({ group, tier }) => `${MATERIAL_GROUP_NAME[group]} ${tier === 2 ? '급구 ×2' : '품귀 +50%'}`);
  return tags.length ? ` · ${tags.join(', ')}` : '';
}

/** prices에 있는 재료를 하나라도 가졌나 */
export const hasAny = (actor: Player, prices: Record<string, number>) => Object.keys(prices).some((k) => countItem(actor.inv, k) > 0);

/** 방금 맞은 대상 (그림이 잠깐 흔들린다: render/render.ts). cell = 대상 열쇠 칸 */
export const gatherFx = { cell: -1, at: 0 };

/** 0.5초 동작이 끝나면 할 도끼질·곡괭이질 (선 자리·바라보는 쪽이 그대로여야 한다) */
let pending: { actor: Player; cell: number; x: number; y: number; fx: number; fy: number } | null = null;

/** 바라보는 칸에서 지금 할 수 있는 채집 이름 (HUD 버튼). 없으면 빈 문자열 */
export function gatherLabelAhead(actor: Player): string {
  const t = gatherTargetAt(farmTarget(actor));
  if (!t || isDepleted(t.key)) return '';
  const tool = GATHER_INFO[t.kind].tool;
  if (tool === 'hand') return herbsWithered() && t.kind !== 'grass' ? '' : handPickLabel(t.kind);
  if (!holding(actor, tool)) return ''; // 도끼·곡괭이를 손에 들었을 때만
  return tool === 'axe' ? '나무 베기' : t.kind === 'boulder' ? '바위 깨기' : '광석 캐기';
}

/**
 * [E]: 바라보는 칸이 나무 밑동·광맥이면 도끼질·곡괭이질을 시작하고 true. 아니면 false (다른 손일로 넘긴다)
 */
export function tryGather(actor: Player): boolean {
  const cell = farmTarget(actor);
  const target = gatherTargetAt(cell);
  if (!target) return false;
  if (CB || farmBusy()) return true;
  if (actor.carryCorpse !== undefined || actor.carryDowned !== undefined) {
    log(actor.carryDowned !== undefined ? '사람을 업은 채로는 손일을 할 수 없다.' : '시신을 든 채로는 손일을 할 수 없다.');
    return true;
  }
  const check = applyGather(actor, cell, true);
  if (check.status !== 'done') {
    if (check.message) log(check.message);
    return true;
  }
  farmAction(actor, check.tool === 'axe' ? 'chop' : check.tool === 'pickaxe' ? 'mine' : 'pick', { x: cell % W, y: Math.floor(cell / W) });
  farmWork.until = performance.now() + FARM_WORK_MS * armWorkMul(actor); // 한 팔이면 동작도 그만큼 오래 붙잡힌다
  pending = { actor, cell, x: actor.x, y: actor.y, fx: actor.facing[0], fy: actor.facing[1] };
  return true;
}

/** 매 프레임(main.ts update): 도구를 다 휘둘렀으면 친다 */
export function gatherWorkTick() {
  if (!pending || farmBusy()) return;
  const p = pending;
  pending = null;
  // 그사이 싸움이 났거나, 자리를 옮겼거나, 돌아섰으면 하던 일은 없던 것이 된다
  if (CB || p.actor.x !== p.x || p.actor.y !== p.y || p.actor.facing[0] !== p.fx || p.actor.facing[1] !== p.fy) return;
  const target = gatherTargetAt(p.cell);
  const result = applyGather(p.actor, p.cell);
  if (result.status !== 'done') {
    if (result.message) log(result.message);
    return;
  }
  playSfx(result.finished ? 'harvest' : result.tool === 'axe' ? 'hit_blunt' : 'hit_slash');
  if (result.tool !== 'hand') { gatherFx.cell = result.key; gatherFx.at = performance.now(); }
  if (result.warning) log(result.warning);
  log(result.message);
  if (result.finished && target && !(FLOWER_ITEMS as readonly string[]).includes(GATHER_INFO[target.kind].item)) {
    onCh6GatherDone();
  }
  // 한 번 치는 데 세계 한 턴(2분). 못 쓰는 팔이 있으면 그만큼 더 흐른다
  const extra = armWorkExtra(p.actor, result.tool === 'axe' ? '도끼질' : result.tool === 'pickaxe' ? '곡괭이질' : '약초 뜯기');
  step();
  for (let k = 0; k < extra; k++) step();
}
