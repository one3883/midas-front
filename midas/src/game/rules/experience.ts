// 주인공이 싸움에서 세지는 길 (2026-12-31 사용자 결정, docs/growth-plan.md).
//   경험(0~6단계)   토벌 의뢰의 품삯을 받을 때, 또는 의뢰 없이 뒤틀린 자를 이겼을 때 쌓인다. 벼릴 수 있는 무기와 힘이 나는 갑옷의 한도를 정한다.
//   무기 등급(1~5)  산 무기는 1등급이고, 대장간에서 주괴와 닢으로 한 등급씩 벼린다. 등급은 그 무기에 붙는다.
// 등급마다의 수치는 battle-dd/growth.ts의 원작 표 그대로다. 여기 함수들은 화면을 모른다.
import { G } from '../core/state';
import { J } from '../core/korean';
import type { Npc, Player } from '../core/types';
import { TOP_LEVEL, capOf } from '../battle-dd/growth';
import { ITEM_NAMES, countItem, removeItem } from '../player/inventory';
import { SCYTHE } from './gameRelics';
import { GEAR, GEAR_IDS, GEAR_SLOTS, armorBonus, equippedIn, ownsGear } from './weapons';

// ───────── 경험 ─────────

export const expLevel = (p: Player) => p.exp?.level ?? 0;
/** 다음 단계까지 모아야 하는 경험 */
export const expNeed = (level: number) => 4 * (level + 1);
/** 난이도(의뢰 1~5, 굳은 몸 1~4)만큼 쌓는다. 제 단계보다 쉬운 상대와 심부름(0)은 세지 않는다. 기록에 적을 줄, 쌓인 것이 없으면 null */
export function gainExp(p: Player, n: number): string | null {
  const now = p.exp ?? { level: 0, have: 0 };
  if (n <= 0 || n < now.level || now.level >= TOP_LEVEL) return null;
  let { level, have } = now;
  have += n;
  while (level < TOP_LEVEL && have >= expNeed(level)) have -= expNeed(level++);
  p.exp = { level, have: level >= TOP_LEVEL ? 0 : have };
  return `경험 +${n} · ${expLine(p)}`;
}
/** 예: 2단계 5/12 */
export function expLine(p: Player): string {
  const level = expLevel(p);
  return level >= TOP_LEVEL ? `${level}단계` : `${level}단계 ${p.exp?.have ?? 0}/${expNeed(level)}`;
}

// ───────── 등급 (코드는 0~4, 화면은 1~5) ─────────

/** 경험이 생기기 전의 무기 등급. 옛 저장을 옮길 때와, 벼릴 수 없는 유물 무기에 쓴다 */
const OLD_RANK: Record<string, number> = { staff: 1, handAxe: 2, flail: 2, longsword: 3, spear: 3, battleAxe: 3, greatsword: 3, [SCYTHE]: 3 };
/** 파는 무기 가운데 가장 센 것의 옛 등급. 식구로 만든 유물이 빌린다 */
export const RELIC_WEAPON_RANK = Math.max(...Object.values(OLD_RANK));
export const weaponRank = (p: Player, id?: string) => (!id ? 0 : GEAR[id] ? p.weaponTier?.[id] ?? 0 : OLD_RANK[id] ?? 0);
export const armorRank = (p: Player) => Math.min(4, armorBonus(p).armor);
/** 그 등급이 힘을 내는 가장 낮은 경험 단계 */
export const levelForRank = (rank: number) => [0, 1, 2, 3, 4, 5, 6].find((l) => capOf(l) >= rank)!;

/** 예: 무기 3등급 · 갑옷 5등급 중 2등급 (경험 5단계 필요) */
export function gradeLine(p: Player): string {
  const cap = capOf(expLevel(p));
  const one = (name: string, rank: number) => (rank <= cap ? `${name} ${rank + 1}등급` : `${name} ${rank + 1}등급 중 ${cap + 1}등급 (경험 ${levelForRank(rank)}단계 필요)`);
  return `${one('무기', weaponRank(p, equippedIn(p, 'weapon')))} · ${one('갑옷', armorRank(p))}`;
}

// ───────── 무기 벼리기 ─────────

/** 한 등급 올리는 값. [0]이 1 → 2등급이다 */
export const TEMPER = [
  { ingot: 'ingotCopper', fee: 100 }, { ingot: 'ingotCopper', fee: 200 },
  { ingot: 'ingotIron', fee: 400 }, { ingot: 'ingotIron', fee: 700 },
] as const;
export const TEMPER_INGOTS = 5;
/** 지금 지닌, 벼릴 수 있는 무기 */
export const temperable = (p: Player) => GEAR_IDS.filter((id) => GEAR[id].slot === 'weapon' && (countItem(p.inv, id) > 0 || equippedIn(p, 'weapon') === id));

/** 벼릴 수 없는 까닭. 벼릴 수 있으면 null */
export function temperBlock(p: Player, id: string): string | null {
  if (!temperable(p).includes(id)) return '지니고 있지 않다';
  const rank = weaponRank(p, id), cost = TEMPER[rank];
  if (!cost) return '더 벼릴 데가 없다';
  const level = levelForRank(rank + 1);
  if (expLevel(p) < level) return `경험 ${level}단계가 되어야 한다`;
  const have = countItem(p.inv, cost.ingot);
  if (have < TEMPER_INGOTS) return `${ITEM_NAMES[cost.ingot]} ${TEMPER_INGOTS - have}개가 더 필요하다`;
  return G.money < cost.fee ? `돈이 모자란다 (${cost.fee}닢 필요)` : null;
}
/** 주괴와 수수료를 치르고 그 자리에서 한 등급 벼린다. 수수료는 대장장이 집으로 간다 */
export function temperWeapon(p: Player, smith: Npc, id: string): { ok: boolean; msg: string } {
  const why = temperBlock(p, id);
  if (why) return { ok: false, msg: `${why}.` };
  const rank = weaponRank(p, id), { ingot, fee } = TEMPER[rank];
  removeItem(p.inv, ingot, TEMPER_INGOTS);
  G.money -= fee;
  smith.home.money += fee;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + fee;
  p.weaponTier = { ...p.weaponTier, [id]: rank + 1 };
  return { ok: true, msg: `${fee}닢과 ${ITEM_NAMES[ingot]} ${TEMPER_INGOTS}개로 ${J(ITEM_NAMES[id], '을', '를')} ${rank + 2}등급으로 벼렸다.` };
}

// ───────── 옛 저장 ─────────

/** 경험이 생기기 전에 저장한 판: 하던 세기를 그대로 옮긴다. 가진 무기는 옛 등급을 받고, 경험은 가진 장비와 배운 단계가 내던 세기에 맞춘다 */
export function carryOldGrowth(p: Player) {
  const own = GEAR_IDS.filter((id) => ownsGear(p, id));
  p.weaponTier = Object.fromEntries(own.filter((id) => id in OLD_RANK).map((id) => [id, OLD_RANK[id]]));
  const weapon = Math.max(0, ...Object.values(p.weaponTier), p.relicBag?.includes(SCYTHE) || equippedIn(p, 'weapon') === SCYTHE ? OLD_RANK[SCYTHE] : 0);
  const armor = Math.min(4, GEAR_SLOTS.reduce((sum, slot) => sum + Math.max(0, ...own.filter((id) => GEAR[id].slot === slot).map((id) => GEAR[id].stats?.armor ?? 0)), 0));
  p.exp = { level: Math.max(levelForRank(Math.max(weapon, armor)), p.stage >= 3 ? 3 : p.stage >= 2 ? 1 : 0), have: 0 };
}
