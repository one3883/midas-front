// 주인공의 채집: 나무 베기(도끼), 광석 캐기(곡괭이), 약초 뜯기·꽃 꺾기·섬유 뜯기(맨손). 밭일과 같은 박자다(player/farming.ts):
// 누르면 먼저 할 수 있는지만 보고(applyGather dry) 도구를 휘두르기 시작하고, 0.5초 뒤 같은 자리·같은 방향이면 진짜로 친다.
// 도구는 손에 드는 칸이 아니라 소지품에 있으면 되고, 나무 밑동이나 광맥을 바라보고 [E]를 누르면 든 도구와 상관없이 친다.
// 도구는 목수(도끼)·대장장이(곡괭이)에게 사고, 통나무는 목수가, 광석은 대장장이가, 약초는 의원이, 섬유는 재봉사가 사 준다

import { CB } from '../combat/combat';
import { G } from '../core/state';
import { J } from '../core/korean';
import type { Npc, Player } from '../core/types';
import { W } from '../map/map';
import { farmAction } from '../render/farmAction';
import { farmTarget } from '../rules/farming';
import { GATHER_INFO, TOOL_COST, applyGather, gatherTargetAt, handPickLabel, herbsWithered, isDepleted, type GatherTool } from '../rules/gathering';
import { addStock, ensureHouseFields } from '../village/farmEconomy';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { step } from '../world';
import { FARM_WORK_MS, farmBusy, farmWork } from './farmWork';
import { BAG_FULL_MSG, ITEM_NAMES, addItem, countItem, hasRoom, removeItem } from './inventory';
import { armWorkExtra, armWorkMul } from './limbLoss';

const TOOL_NAME: Record<GatherTool, string> = { axe: '도끼', pickaxe: '곡괭이' };

/** 도구를 npc에게 산다. 값은 그 사람 집 돈이 된다 */
export function buyTool(actor: Player, npc: Npc, tool: GatherTool): { ok: boolean; msg: string } {
  const cost = TOOL_COST[tool];
  if (countItem(actor.inv, tool) > 0) return { ok: false, msg: `${TOOL_NAME[tool]}는 이미 있다.` };
  if (G.money < cost) return { ok: false, msg: `돈이 모자란다. ${TOOL_NAME[tool]}는 ${cost}닢이다.` };
  if (!hasRoom(actor.inv, tool)) return { ok: false, msg: BAG_FULL_MSG };
  G.money -= cost;
  ensureHouseFields(npc.home);
  npc.home.money += cost;
  npc.home.dailyEarned = (npc.home.dailyEarned ?? 0) + cost;
  addItem(actor.inv, tool, 1);
  const what = tool === 'axe' ? '나무 밑동' : '광맥';
  return { ok: true, msg: `${cost}닢을 치르고 ${TOOL_NAME[tool]}를 받았다. ${what}을 바라보고 [E]를 누르면 친다.` };
}

/** 목수에게 도끼를 산다 */
export const buyAxe = (actor: Player, carp: Npc) => buyTool(actor, carp, 'axe');

/** 가진 재료(prices에 있는 것)를 모두 npc에게 판다. 그 집 돈이 모자라면 낼 수 있는 만큼만 산다 */
export function sellGathered(actor: Player, npc: Npc, prices: Record<string, number>, what: string): { ok: boolean; msg: string } {
  ensureHouseFields(npc.home);
  let paid = 0;
  const sold: string[] = [];
  for (const [item, price] of Object.entries(prices)) {
    const n = Math.min(countItem(actor.inv, item), Math.floor((npc.home.money - paid) / price));
    if (n <= 0) continue;
    removeItem(actor.inv, item, n);
    addStock(npc.home.goods!, item, n);
    paid += n * price;
    sold.push(`${ITEM_NAMES[item]} ${n}`);
  }
  if (!paid) return { ok: false, msg: hasAny(actor, prices) ? `${npc.name}네 돈이 바닥났다. 다음에 팔자.` : `팔 ${J(what, '이', '가')} 없다.` };
  npc.home.money -= paid;
  G.money += paid;
  return { ok: true, msg: `${sold.join(', ')}개를 넘기고 ${paid}닢을 받았다.` };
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
  if (countItem(actor.inv, tool) < 1) return '';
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
  if (actor.carryCorpse !== undefined) {
    log('시신을 든 채로는 손일을 할 수 없다.');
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
  const result = applyGather(p.actor, p.cell);
  if (result.status !== 'done') {
    if (result.message) log(result.message);
    return;
  }
  playSfx(result.finished ? 'harvest' : result.tool === 'axe' ? 'hit_blunt' : 'hit_slash');
  if (result.tool !== 'hand') { gatherFx.cell = result.key; gatherFx.at = performance.now(); }
  if (result.warning) log(result.warning);
  log(result.message);
  // 한 번 치는 데 세계 한 턴(2분). 못 쓰는 팔이 있으면 그만큼 더 흐른다
  const extra = armWorkExtra(p.actor, result.tool === 'axe' ? '도끼질' : result.tool === 'pickaxe' ? '곡괭이질' : '약초 뜯기');
  step();
  for (let k = 0; k < extra; k++) step();
}
