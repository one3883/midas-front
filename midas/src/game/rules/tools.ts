// 연장 단계: 대장장이에게 주괴 다섯 개와 수수료를 맡기면 연장이 한 단계 올라간다 (기본 → 구리 → 철).
// - 구리 주괴 5개로 구리 도구, 철 주괴 5개로 철 도구가 된다(사용자 결정 2026-12-18). 청동 단계는 이제 새로 만들지 않는다.
//   예전에 청동까지 올린 저장은 그대로 쓰고 다음에 철로 올라간다(nextTier). 그래서 표의 자리(2)는 남겨 둔다.
// - 단계는 반드시 순서대로 올린다. 아이템 id(axe 등)는 그대로이고, 이름 앞에 단계 이름만 붙인다("구리 도끼").
// - 단계는 주인공 상태 P.toolTier에 두고 저장한다. 맡긴 연장은 P.toolUpgrade에 두고, 다음 날 대장장이에게 받는다.
//   지연을 끄려면 UPGRADE_OVERNIGHT를 false로 둔다(맡기는 자리에서 바로 돌려준다).
// - 효과 숫자는 아래 TOOL_TIERS 표 하나에 모았다. 도끼·곡괭이 칠 횟수는 rules/gathering.ts hitsNeeded,
//   괭이 범위는 rules/farming.ts hoeCells가 이 표를 읽는다.
// - 이번 대상은 도끼·곡괭이·괭이다. 낫·물뿌리개는 TierTool과 TIER_TOOLS에 이름을 더하고 효과를 쓰는 곳에서 읽으면 붙는다.
// 여기 함수들은 화면을 모른다. 결과({ ok, msg })만 돌려준다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc, Player } from '../core/types';
import { BAG_FULL_MSG, ITEM_NAMES, addItem, countItem, hasRoom, removeItem } from '../player/inventory';
import { GEAR } from './weapons';
import { gearItemName } from './gearStages';

export type TierTool = 'axe' | 'pickaxe' | 'hoe';
export type ToolTier = 0 | 1 | 2 | 3;
/** 단계를 올릴 수 있는 연장 (낫·물뿌리개는 나중에 여기 더한다) */
export const TIER_TOOLS: readonly TierTool[] = ['axe', 'pickaxe', 'hoe'];

/** 괭이가 한 번에 가는 범위: 앞으로 일직선 len칸, 또는 앞 size×size칸 */
export type HoeReach = { shape: 'line'; len: number } | { shape: 'square'; size: number };

export interface TierSpec {
  /** 이름 앞에 붙는 말 (기본은 빈 말) */
  name: string;
  /** 이 단계로 올릴 때 드는 주괴 (기본과 이제 올리지 않는 청동은 없음) */
  ingot: string | null;
  /** 이 단계로 올릴 때 대장장이에게 치르는 수수료 (닢) */
  fee: number;
  /** 도끼·곡괭이 타격력: 칠 횟수 = ceil(대상 횟수 / 타격력), 최소 1 */
  power: number;
  /** 괭이 범위 */
  hoe: HoeReach;
  /** 괭이로 간 칸 하나에 드는 기력 배수 */
  hoeStamina: number;
  /** 아이콘에 얹는 단계 점 색 (기본은 없음) */
  color: string | null;
}

/** 단계 표 (숫자는 임시: 여기서만 조율한다) */
export const TOOL_TIERS: readonly TierSpec[] = [
  { name: '', ingot: null, fee: 0, power: 1, hoe: { shape: 'line', len: 1 }, hoeStamina: 1, color: null },
  { name: '구리', ingot: 'ingotCopper', fee: 200, power: 1.5, hoe: { shape: 'line', len: 3 }, hoeStamina: 0.8, color: '#d9824a' },
  { name: '청동', ingot: null, fee: 0, power: 2, hoe: { shape: 'line', len: 5 }, hoeStamina: 0.7, color: '#c9a24a' },
  { name: '철', ingot: 'ingotIron', fee: 700, power: 3, hoe: { shape: 'square', size: 3 }, hoeStamina: 0.6, color: '#b8c4d8' },
];
/** 한 단계 올릴 때 드는 주괴 수 */
export const UPGRADE_INGOTS = 5;
/** true면 맡긴 연장을 다음 날부터 받는다. false면 맡기는 자리에서 바로 돌려준다 */
export const UPGRADE_OVERNIGHT = true;

export const isTierTool = (id: string): id is TierTool => (TIER_TOOLS as readonly string[]).includes(id);

/** 이 사람의 그 연장 단계 */
export const toolTier = (actor: Player, tool: TierTool): ToolTier => actor.toolTier?.[tool] ?? 0;

/** 다음에 올릴 단계. 더 올릴 데가 없으면 null. 기본 → 구리 → 철, 옛 저장의 청동 → 철 */
export const nextTier = (now: ToolTier): ToolTier | null => (now === 0 ? 1 : now < 3 ? 3 : null);

/** 기본 단계인데도 이름 앞에 붙는 말. 처음 주는 곡괭이는 '쇠 곡괭이'다 (사용자 결정) */
const BASE_NAME: Partial<Record<TierTool, string>> = { pickaxe: '쇠' };

/** 단계 이름을 붙인 물건 이름: "구리 도끼". 단계가 없는 물건은 그대로 */
export function tieredName(actor: Player, id: string): string {
  if (id === 'wateringCan' && actor.endlessCan) return ITEM_NAMES.endlessCan;
  const base = ITEM_NAMES[id] ?? id;
  if (GEAR[id]) return gearItemName(actor, id);
  if (!isTierTool(id)) return base;
  const tier = toolTier(actor, id);
  const t = tier === 0 ? BASE_NAME[id] : TOOL_TIERS[tier].name;
  return t ? `${t} ${base}` : base;
}

/** 맡긴 연장을 받을 수 있나 */
export const upgradeReady = (actor: Player, day = dayOf()) => !!actor.toolUpgrade && day >= actor.toolUpgrade.readyDay;

/** 그 연장을 그 단계로 맡길 수 없는 이유. 맡길 수 있으면 null */
export function upgradeBlockReason(actor: Player, tool: TierTool, tier: ToolTier): string | null {
  const name = ITEM_NAMES[tool] ?? tool;
  if (actor.toolUpgrade) return `이미 ${J(ITEM_NAMES[actor.toolUpgrade.tool] ?? actor.toolUpgrade.tool, '을', '를')} 맡겨 두었다. 그것부터 받아야 한다.`;
  if (countItem(actor.inv, tool) < 1) return `${J(name, '이', '가')} 없다.`;
  const now = toolTier(actor, tool);
  const next = nextTier(now);
  if (next === null) return `${J(tieredName(actor, tool), '은', '는')} 더 벼릴 데가 없다.`;
  if (tier !== next) return `단계는 순서대로만 올린다. 지금은 ${TOOL_TIERS[next].name} 단계로만 벼린다.`;
  const spec = TOOL_TIERS[tier];
  const have = countItem(actor.inv, spec.ingot!);
  if (have < UPGRADE_INGOTS) return `${ITEM_NAMES[spec.ingot!]} ${UPGRADE_INGOTS - have}개가 더 있어야 한다.`;
  if (G.money < spec.fee) return `돈이 모자란다. 수수료는 ${spec.fee}닢이다.`;
  return null;
}

/** 주괴와 수수료를 치르고 연장을 맡긴다. 수수료는 대장장이 집으로 간다 */
export function orderUpgrade(actor: Player, smith: Npc | null, tool: TierTool, tier: ToolTier, day = dayOf()): { ok: boolean; msg: string } {
  const why = upgradeBlockReason(actor, tool, tier);
  if (why) return { ok: false, msg: why };
  const spec = TOOL_TIERS[tier];
  removeItem(actor.inv, spec.ingot!, UPGRADE_INGOTS);
  G.money -= spec.fee;
  if (smith) {
    smith.home.money += spec.fee;
    smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + spec.fee;
  }
  const after = `${spec.name} ${ITEM_NAMES[tool] ?? tool}`;
  if (!UPGRADE_OVERNIGHT) {
    (actor.toolTier ??= { axe: 0, pickaxe: 0, hoe: 0 })[tool] = tier;
    return { ok: true, msg: `${spec.fee}닢과 ${ITEM_NAMES[spec.ingot!]} ${UPGRADE_INGOTS}개를 치렀다. ${J(after, '을', '를')} 돌려받았다.` };
  }
  removeItem(actor.inv, tool, 1);
  actor.toolUpgrade = { tool, tier, readyDay: day + 1 };
  return { ok: true, msg: `${spec.fee}닢과 ${ITEM_NAMES[spec.ingot!]} ${UPGRADE_INGOTS}개를 치르고 ${J(ITEM_NAMES[tool] ?? tool, '을', '를')} 맡겼다. 내일 아침부터 받으러 오면 된다.` };
}

/** 맡긴 연장을 받는다. 아직이면, 가방이 차면 받지 못한다 */
export function collectUpgrade(actor: Player, day = dayOf()): { ok: boolean; msg: string } {
  const up = actor.toolUpgrade;
  if (!up) return { ok: false, msg: '맡긴 연장이 없다.' };
  if (!upgradeReady(actor, day)) return { ok: false, msg: '아직 벼리는 중이다. 내일 아침에 다시 오자.' };
  if (!hasRoom(actor.inv, up.tool)) return { ok: false, msg: BAG_FULL_MSG };
  addItem(actor.inv, up.tool, 1);
  (actor.toolTier ??= { axe: 0, pickaxe: 0, hoe: 0 })[up.tool] = up.tier;
  actor.toolUpgrade = undefined;
  return { ok: true, msg: `${J(tieredName(actor, up.tool), '을', '를')} 돌려받았다.` };
}
