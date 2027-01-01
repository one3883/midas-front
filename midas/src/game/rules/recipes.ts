// 제작법(레시피): 장인에게 돈을 내고 배우고, 배운 것만 재료를 써서 만든다.
// 제작법은 코드 분기가 아니라 아래 RECIPES 표 하나로 정한다. 새 제작법은 표에 한 줄을 더하면 된다
// (새 물건이면 player/inventory.ts ITEM_NAMES 이름과 ui/itemIcons.ts 그림도 더한다).
// 여기 함수들은 화면을 모른다. 결과({ ok, msg })만 돌려주고, 말풍선·기록은 부르는 쪽(player/actions.ts, ui/bagPanel.ts)이 한다.
// 작업 자리(station)가 있는 제작법은 그 자리(놓인 작업대 등, G.placedMachines)가 2칸 안에 있어야 만든다.
// 나중에 더할 후보: 화덕, 울타리, 허수아비, 큰 상자.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc, Player } from '../core/types';
import { W } from '../map/map';
import { BAG_FULL_MSG, ITEM_NAMES, addItem, countItem, hasRoom, removeItem } from '../player/inventory';
import { GEAR, GEAR_IDS, newGear, ownsGear } from './weapons';
import { stageIcon, stageName } from './gearStages';

export interface Recipe {
  id: string;
  /** 화면에 보이는 이름 */
  name: string;
  /** 가르치는 사람의 직업 첫마디 ('목수'는 '목수 겸 수레공'과 맞는다) */
  teacher: string;
  /** 배우는 값 (닢) */
  learnCost: number;
  /** 배우기 전에 갖춰야 할 것: 먼저 배운 제작법, 가르치는 사람과의 인연, 날짜(게임 날 수) */
  requires?: { recipes?: string[]; bond?: number; day?: number };
  /** 재료: 물건 id → 개수 */
  ingredients: Record<string, number>;
  /** 배우지 않아도 누구나 안다 (가르치는 사람 목록에 나오지 않는다) */
  open?: true;
  /** 이 제작법을 배우면 함께 안다. 그 전에는 제작 목록에 나오지 않는다 */
  after?: string;
  /** 만들면 나오는 것 */
  result: { item: string; n: number };
  /** 곁(STATION_REACH칸 안)에 놓여 있어야 하는 작업 자리 (G.placedMachines의 kind) */
  station?: 'workbench' | 'furnace';
  /** 땅이나 방바닥에 놓을 수 있는 물건인가 (player/placeables.ts) */
  placeable?: boolean;
  /** 가르쳐 줄 때 장인이 하는 말 */
  teachLine?: string;
}

export const RECIPES: Record<string, Recipe> = {
  chest: { id: 'chest', name: '나무 상자', teacher: '목수', learnCost: 30, ingredients: { wood: 10 }, result: { item: 'chest', n: 1 }, placeable: true, teachLine: '“판자 열 장이면 돼. 모서리는 엇갈려 끼워야 무게를 버티지.”' },
  workbench: { id: 'workbench', name: '작업대', teacher: '목수', learnCost: 40, ingredients: { wood: 20, stone: 5 }, result: { item: 'workbench', n: 1 }, placeable: true, teachLine: '“다리는 짧게, 판은 두껍게. 망치질에 흔들리면 작업대가 아니야.”' },
  furnace: { id: 'furnace', name: '용광로', teacher: '대장장이', learnCost: 120, requires: { recipes: ['workbench'] }, ingredients: { stone: 25, oreCoal: 5 }, result: { item: 'furnace', n: 1 }, station: 'workbench', placeable: true, teachLine: '“바닥에 돌을 두 겹 깔아. 불은 아래로 새면 끝이야.”' },
  // 사거나(대장간 35닢) 구리 주괴 하나로 만든다 (rules/experience.ts ARMOR_KIT)
  armorKit: { id: 'armorKit', name: '갑옷 수리 도구', teacher: '대장장이', learnCost: 0, open: true, ingredients: { ingotCopper: 1 }, result: { item: 'armorKit', n: 1 }, station: 'workbench' },
};
// 나무 무기는 작업대에서 만든다 (2027-01-01 사용자 결정). 다음 단계와 갑옷은 대장간 몫이다 (rules/experience.ts TEMPER). 나무는 나무 상자와 같은 10
for (const id of GEAR_IDS.filter((g) => GEAR[g].slot === 'weapon')) {
  RECIPES[id] = { id, name: stageName(id, 0), teacher: '목수', learnCost: 0, open: true, after: 'workbench', ingredients: { wood: 10 }, result: { item: id, n: 1 }, station: 'workbench' };
}

/** 작업 자리가 이만큼(가로·세로 큰 쪽) 안에 있어야 그 자리를 쓰는 제작법을 만든다 */
export const STATION_REACH = 2;
const STATION_NAME: Record<string, string> = { workbench: '작업대', furnace: '용광로' };

/** 이 사람 곁에 그 작업 자리가 놓여 있나 */
export function nearStation(actor: { x: number; y: number }, kind: string): boolean {
  return G.placedMachines.some((m) => m.kind === kind && Math.max(Math.abs((m.i % W) - actor.x), Math.abs(((m.i / W) | 0) - actor.y)) <= STATION_REACH);
}

export interface RecipeResult {
  ok: boolean;
  msg: string;
}

/** 이 직업의 사람이 이 제작법을 가르치나 ('목수 겸 수레공' → '목수') */
export const teaches = (job: string, r: Recipe) => job === r.teacher || job.split(' 겸 ')[0] === r.teacher;

/** 이 제작법을 아나. 제작자 모드 판(P.creator)은 모두 아는 것으로 친다(P.knownRecipes는 그대로 둔다) */
export const knows = (actor: Player, id: string): boolean => actor.creator === true || (RECIPES[id]?.after ? knows(actor, RECIPES[id].after) : !!RECIPES[id]?.open) || (actor.knownRecipes ?? []).includes(id);

/** 가진 재료로 지금 몇 번 만들 수 있나: 재료마다 floor(가진 수 / 필요 수)의 가장 작은 값 */
export function craftableCount(actor: Player, id: string): number {
  const r = RECIPES[id];
  if (!r) return 0;
  return Math.min(...Object.entries(r.ingredients).map(([item, n]) => Math.floor(countItem(actor.inv, item) / n)));
}

/** [제작] 탭 한 줄 (ui/bagPanel.ts가 그리기만 한다) */
export interface CraftRow {
  id: string;
  name: string;
  /** 만들면 나오는 물건 (그림) */
  item: string;
  known: boolean;
  /** 아는 제작법: 지금 [만들기]를 누를 수 있나 */
  ready: boolean;
  /** 아는 제작법: 가진 재료로 몇 번 만들 수 있나 */
  count: number;
  /** 재료 "나무 3/10" 목록 */
  parts: string[];
  /** 아는 제작법이 막힌 까닭 (모자란 재료, 작업대 곁 아님) */
  lacks: string[];
  /** 모르는 제작법: 누구에게 몇 닢에 배우나, 먼저 배울 것 */
  learn: string[];
}

/**
 * [제작] 탭 목록. 배운 것 가운데 지금 만들 수 있는 것 → 배웠지만 막힌 것 → 아직 안 배운 것 순이고, 같은 무리 안은 RECIPES 순서다.
 * 안 배운 것은 흐리게 보이고 배우는 곳만 적는다(배우기는 장인에게서 한다)
 */
export function craftRows(actor: Player): CraftRow[] {
  const rows = Object.values(RECIPES).filter((r) => !r.after || knows(actor, r.id)).map((r): CraftRow => {
    const known = knows(actor, r.id);
    const miss = missingIngredients(actor, r.id);
    const noStation = !!r.station && !nearStation(actor, r.station);
    const lacks = Object.entries(miss).map(([item, n]) => `${ITEM_NAMES[item] ?? item} ${n}개 모자람`);
    const have = !!GEAR[r.id] && ownsGear(actor, r.id);
    if (have) lacks.splice(0, lacks.length, '이미 있다. 다음 단계는 대장간에서 만든다');
    else if (noStation) lacks.push(`${STATION_NAME[r.station!] ?? r.station} 곁에서 만들 수 있다`);
    const learn: string[] = [];
    if (!known) {
      learn.push(`${r.teacher}에게 배운다 · ${r.learnCost}닢`);
      const first = (r.requires?.recipes ?? []).filter((x) => !knows(actor, x));
      if (first.length) learn.push(`먼저 ${first.map((x) => RECIPES[x]?.name ?? x).join(', ')} 만드는 법을 배워야 한다`);
      if (r.requires?.bond !== undefined || r.requires?.day !== undefined) learn.push('더 가까워지면 가르쳐 준다');
    }
    return {
      id: r.id,
      name: r.name,
      item: GEAR[r.id] ? stageIcon(r.id, 0) : r.result.item,
      known,
      ready: known && !lacks.length,
      count: have ? 0 : Math.min(craftableCount(actor, r.id), GEAR[r.id] ? 1 : Infinity),
      parts: Object.entries(r.ingredients).map(([item, n]) => `${ITEM_NAMES[item] ?? item} ${Math.min(countItem(actor.inv, item), n)}/${n}`),
      lacks,
      learn,
    };
  });
  const rank = (c: CraftRow) => (c.ready ? 0 : c.known ? 1 : 2);
  return rows.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i).map(({ c }) => c);
}

/** 재료 목록을 글로: "나무 10" */
export const ingredientText = (r: Recipe) =>
  Object.entries(r.ingredients).map(([id, n]) => `${ITEM_NAMES[id] ?? id} ${n}`).join(', ');

/** 이 사람이 가르칠 수 있는 제작법 전부 (배운 것도 넣는다) */
export const recipesTaughtBy = (job: string) => Object.values(RECIPES).filter((r) => !r.open && teaches(job, r));

/** 이 사람에게서 아직 안 배운 제작법 */
export const learnableFrom = (job: string, actor: Player) => recipesTaughtBy(job).filter((r) => !knows(actor, r.id));

/** 배울 수 있나. 못 배우면 이유를 msg에 담는다 (teacher가 없으면 인연 조건은 보지 않는다) */
export function canLearn(actor: Player, id: string, teacher?: Npc): RecipeResult {
  const r = RECIPES[id];
  if (!r) return { ok: false, msg: '그런 제작법은 없다.' };
  if (knows(actor, id)) return { ok: false, msg: `${r.name} 만드는 법은 이미 안다.` };
  const req = r.requires;
  const missing = (req?.recipes ?? []).filter((x) => !knows(actor, x));
  if (missing.length) return { ok: false, msg: `먼저 ${missing.map((x) => RECIPES[x]?.name ?? x).join(', ')} 만드는 법을 알아야 한다.` };
  if (req?.bond !== undefined && teacher && (teacher.bond ?? 0) < req.bond) return { ok: false, msg: `${J(teacher.name, '과', '와')} 더 가까워져야 가르쳐 준다.` };
  if (req?.day !== undefined && dayOf() < req.day) return { ok: false, msg: '아직은 가르쳐 줄 때가 아니라고 한다.' };
  if (G.money < r.learnCost) return { ok: false, msg: `돈이 모자란다. ${r.name} 만드는 법은 ${r.learnCost}닢이다.` };
  return { ok: true, msg: '' };
}

/** 돈을 내고 배운다. 낸 돈은 가르친 사람 집으로 간다 */
export function learnRecipe(actor: Player, teacher: Npc | null, id: string): RecipeResult {
  const can = canLearn(actor, id, teacher ?? undefined);
  if (!can.ok) return can;
  const r = RECIPES[id];
  G.money -= r.learnCost;
  if (teacher) {
    teacher.home.money += r.learnCost;
    teacher.home.dailyEarned = (teacher.home.dailyEarned ?? 0) + r.learnCost;
  }
  (actor.knownRecipes ??= []).push(id);
  return { ok: true, msg: `${r.learnCost}닢을 치르고 ${r.name} 만드는 법을 배웠다. 가방의 [제작] 쪽에서 만든다.` };
}

/** 모자란 재료: 물건 id → 더 있어야 할 개수 */
export function missingIngredients(actor: Player, id: string): Record<string, number> {
  const r = RECIPES[id];
  const out: Record<string, number> = {};
  if (!r) return out;
  for (const [item, n] of Object.entries(r.ingredients)) {
    const have = countItem(actor.inv, item);
    if (have < n) out[item] = n - have;
  }
  return out;
}

/** 만든다. 모르면, 재료가 모자라면, 가방이 차면 아무것도 쓰지 않고 실패한다.
 *  가방 자리는 재료를 쓴 뒤로 본다: 재료를 다 써서 칸이 비면 그 칸에 만든 것이 들어간다 */
export function craft(actor: Player, id: string): RecipeResult {
  const r = RECIPES[id];
  if (!r) return { ok: false, msg: '그런 제작법은 없다.' };
  if (!knows(actor, id)) return { ok: false, msg: `${r.name} 만드는 법을 모른다.` };
  if (r.station && !nearStation(actor, r.station)) return { ok: false, msg: `${J(r.name, '은', '는')} 놓아 둔 ${STATION_NAME[r.station] ?? r.station} 곁에서만 만든다.` };
  if (GEAR[id] && ownsGear(actor, id)) return { ok: false, msg: `${J(r.name, '은', '는')} 하나만 지닌다. 이미 있다.` };
  const miss = missingIngredients(actor, id);
  if (Object.keys(miss).length) {
    return { ok: false, msg: `재료가 모자란다: ${Object.entries(miss).map(([item, n]) => `${ITEM_NAMES[item] ?? item} ${n}개 더`).join(', ')}.` };
  }
  const after = actor.inv.map((s) => ({ ...s }));
  for (const [item, n] of Object.entries(r.ingredients)) removeItem(after, item, n);
  if (!hasRoom(after, r.result.item)) return { ok: false, msg: BAG_FULL_MSG };
  for (const [item, n] of Object.entries(r.ingredients)) removeItem(actor.inv, item, n);
  if (GEAR[id]) newGear(actor, id);
  else addItem(actor.inv, r.result.item, r.result.n);
  return { ok: true, msg: `${J(`${r.name}${r.result.n > 1 ? ` ${r.result.n}개` : ''}`, '을', '를')} 만들었다.` };
}
