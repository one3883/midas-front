// 선물과 취향 (설계: docs/npc-ai.md "선물과 취향").
// 취향은 저장하지 않는다. 사람 id로 늘 같은 답이 나오게 계산한다 (hash01).
// 선물값 = 취향 + 형편(굶는 집에 먹을 것) + 때(겨울에 굳은 몸) × 이번 주 받은 횟수로 줄어듦.
// 꽃(성 밖에서 꺾어 온 것, rules/gathering.ts)도 줄 수 있다. 사람마다 좋아하는 꽃이 하나 있고(좋아함), 다른 꽃은 그저 그렇다.
// 받은 먹을 것은 그 집 곳간·재고에 실제로 들어가고, 그날 저녁에 먹히면 식구 마음이 풀린다.

import giftData from '../../../data/dialogue/gifts.json';
import { fill, J } from '../core/korean';
import { hash01, rpick } from '../core/random';
import { P } from '../player/player';
import { countItem, ITEM_NAMES, removeItem } from '../player/inventory';
import { CROPS, ORDINARY_CROP_IDS } from '../map/crops';
import { B } from '../map/map';
import { dayOf, seasonOf } from '../core/time';
import type { Building, KnownTaste, Npc } from '../core/types';
import { addBond, bondHook, FRIEND_BOND } from '../units/relations';
import { addTension, addTrauma, family } from '../units/people';
import { log } from '../ui/log';
import { EDIBLE_GOOD_ORDER, GOODS } from './goods';
import { addStock, eatDinnerFromPantry, ensureHouseFields, relieveHouseHunger } from './farmEconomy';
import { recordHouseholdHelp, recordPlayerBond } from './lifeStories';
import { refreshVillageShortages } from '../rules/trade';
import { rumor } from './rumor';
import { setCallback } from './callbacks';
import { FLOWER_ITEMS } from '../rules/gathering';
import { gruffGiftLine } from './quirks';
import { addChronicle, hungerCause } from './chronicle';
import { PLAYER_ID } from '../units/thoughts';

export type Tone = 'blunt' | 'plain' | 'warm';
export type TasteKind = 'loved' | 'liked' | 'neutral' | 'disliked';
type ReactKey = TasteKind | 'needed' | 'warmWinter' | 'tooMany';
interface GiftLines {
  react: Record<ReactKey, Record<Tone, string[]>>;
  dislikeReason: Record<string, string[]>;
  tasteHint: string[];
  /** 꽃을 받았을 때 (좋아하는 꽃 / 다른 꽃) */
  flower: Record<'liked' | 'neutral', Record<Tone, string[]>>;
}
const LINES = giftData as unknown as GiftLines;

/** 취향을 고르는 물건: 작물 5종 + 가축 산물·가공품·공산품. 꽃은 따로 고른다(이 목록이 바뀌면 모든 사람의 취향이 바뀌므로 꽃을 섞지 않는다) */
const TASTE_ITEMS: string[] = [...ORDINARY_CROP_IDS, ...Object.keys(GOODS).filter((id) => !GOODS[id].rare)];
const FLOWERS: readonly string[] = FLOWER_ITEMS;
export const isFlowerItem = (id: string) => FLOWERS.includes(id);
/** 선물할 수 있는 물건: 취향 물건 + 꽃 4종 */
export const GIFT_ITEMS: string[] = [...TASTE_ITEMS, ...FLOWERS];

/** 직업마다 반기는 것 (일감이 되거나, 몸 쓰는 일에 든든한 것) */
const JOB_LIKES: Record<string, string[]> = {
  '대장장이': ['meat', 'stew'],
  '재봉사': ['wool', 'hide'],
  '강꾼': ['bread', 'stew'],
  '농부': ['tool', 'bread'],
  '제빵사': ['flour', 'milk'],
  '조리사': ['meat', 'egg'],
  '숲 사냥꾼': ['hide', 'bread'],
  '방앗간 주인': ['lampWheat', 'bread'],
  '방앗간 일꾼': ['bread', 'stew'],
  '흙꾼': ['stew', 'bread'],
  '운반꾼': ['cloth', 'bread'],
  '농사 품꾼': ['bread', 'stew'],
  '의원': ['milk', 'egg'],
  '목수 겸 수레공': ['tool', 'stew'],
};
/** 아주 좋아하는 것은 이 안에서 고른다 (먹을 것·따뜻한 것 위주) */
const LOVED_POOL = ['stew', 'bread', 'meat', 'egg', 'milk', 'thornBerry', 'torchCorn', 'cloth', 'basinRadish'];

export interface Taste {
  loved: string;
  liked: string[];
  disliked: string;
  dislikeWhy: 'forest_hound' | 'default';
  /** 좋아하는 꽃 */
  flower: string;
}

const pickBy = (list: string[], n: Npc, salt: number) => list[Math.floor(hash01(n.id, salt, 71) * list.length)];

/** 그 사람의 취향. 함께 겪은 일 → 직업 → 고향 작물 순서로 정해진다 */
export function tasteOf(n: Npc): Taste {
  const hound = n.life?.sharedTag === 'forest_hound';
  const disliked = hound ? 'meat' : pickBy(TASTE_ITEMS, n, 1);
  const liked: string[] = [];
  const add = (id: string) => {
    if (id !== disliked && !liked.includes(id)) liked.push(id);
  };
  add(pickBy(ORDINARY_CROP_IDS, n, 2)); // 고향 작물 하나
  for (const id of JOB_LIKES[n.job] ?? []) add(id);
  for (let k = 3; liked.length < 2 && k < 20; k++) add(pickBy(TASTE_ITEMS, n, k));
  liked.length = Math.min(liked.length, 3);
  const pool = LOVED_POOL.filter((id) => id !== disliked && !liked.includes(id));
  return { loved: pickBy(pool, n, 30), liked, disliked, dislikeWhy: hound ? 'forest_hound' : 'default', flower: pickBy([...FLOWERS], n, 40) };
}

export function tasteKindOf(n: Npc, id: string): TasteKind {
  const t = tasteOf(n);
  if (isFlowerItem(id)) return id === t.flower ? 'liked' : 'neutral';
  return id === t.loved ? 'loved' : id === t.disliked ? 'disliked' : t.liked.includes(id) ? 'liked' : 'neutral';
}

export function toneOf(n: Npc): Tone {
  const s = n.tr['사교성'];
  return s < 35 ? 'blunt' : s >= 60 ? 'warm' : 'plain';
}

export const itemName = (id: string) => ITEM_NAMES[id] ?? GOODS[id]?.name ?? CROPS[id]?.name ?? id;
export const isFoodItem = (id: string) => !!CROPS[id] || (GOODS[id]?.foodMeals ?? 0) > 0;
const isFood = isFoodItem;
/** 선물하면 저녁상에 오르는 것 (곳간 작물 + 빵·따뜻한 식사·달걀·우유 + 고기) */
const eatenAtDinner = (id: string) => !!CROPS[id] || id === 'meat' || (EDIBLE_GOOD_ORDER as readonly string[]).includes(id);
/** 1단계로 굳힌 몸이 있다 (겨울에 살과 맞닿은 언저리가 쑤신다) */
const hasHardened = (n: Npc) => Object.values(n.body.trans ?? {}).some(Boolean);

/** 이번 주(오늘 포함 7일) 이 사람에게 선물한 날들 */
function giftDays(n: Npc): number[] {
  const d = dayOf();
  return (P.giftLog?.[n.id] ?? []).filter((x) => d - x < 7);
}
export function canGiftToday(n: Npc): boolean {
  return !!n.home && !giftDays(n).includes(dayOf());
}
/** 가진 물건 가운데 선물할 수 있는 것 */
export function giftableItems(): string[] {
  return GIFT_ITEMS.filter((id) => countItem(P.inv, id) > 0);
}

export interface GiftResult {
  kind: TasteKind;
  needed: boolean;
  warmWinter: boolean;
  count: number; // 이번 주 몇 번째 선물인가 (0부터)
  value: number; // 인연 변화
}

const weekly = (count: number) => (count === 0 ? 1 : count === 1 ? 0.5 : 0.2);

/** 선물값 계산 (주지는 않는다). 화면에 미리 보여 주지 않고 반응으로만 드러난다 */
export function judgeGift(n: Npc, id: string): GiftResult {
  const kind = tasteKindOf(n, id);
  const needed = isFood(id) && (n.home?.hunger ?? 0) >= 1;
  const warmWinter = seasonOf(dayOf()) === '겨울' && hasHardened(n) && (id === 'cloth' || id === 'stew');
  const count = giftDays(n).length;
  const base = { loved: 6, liked: 3, neutral: 1, disliked: -3 }[kind];
  const raw = base + (needed ? 8 : 0) + (warmWinter ? 4 : 0);
  return { kind, needed, warmWinter, count, value: Math.round(raw * weekly(count)) };
}

/** 반긴 선물이 싸움에서 남은 긴장을 내리는 양 (2027-01-02 사용자 결정). 좋아하는 것은 후퇴 한 번에 오르는 만큼, 아주 좋아하는 것은 그 두 배다. 나머지는 인연값과 같다 */
const GIFT_CALM: Partial<Record<TasteKind, number>> = { loved: 40, liked: 20 };
/** 이 선물로 내려갈 긴장. 한 주에 받은 횟수로 줄어드는 것은 인연과 같다 */
export function giftCalm(n: Npc, id: string): number {
  const r = judgeGift(n, id), calm = GIFT_CALM[r.kind];
  return Math.max(0, calm === undefined ? r.value : Math.round(calm * weekly(r.count)));
}

function learn(n: Npc, id: string, kind: TasteKind) {
  if (kind === 'neutral') return;
  P.knownTastes ??= {};
  const k: KnownTaste = (P.knownTastes[n.id] ??= { liked: [], disliked: [] });
  if (kind === 'loved') k.loved = id;
  else if (kind === 'liked' && !k.liked.includes(id)) k.liked.push(id);
  else if (kind === 'disliked' && !k.disliked.includes(id)) k.disliked.push(id);
}

/** 한 번 함께 싸우면 이만큼은 가까워진다 */
export const FOUGHT_BOND = 10;
/** 함께 싸운 사람이 좋아하는 물건과 꽃을 안다. 아주 좋아하는 것은 친한 사이(인연 30)가 되어야 안다 (2027-01-02 사용자 결정) */
function learnByCompany(n: Npc) {
  if (!n.foughtBeside) return;
  const t = tasteOf(n);
  for (const id of [...t.liked, t.flower]) learn(n, id, 'liked');
  if ((n.bond ?? 0) >= FRIEND_BOND) learn(n, t.loved, 'loved');
}
bondHook.changed = learnByCompany;
/** 주인공과 함께 싸우고 살아남았다 (combat/rowDuel.ts applyRow) */
export function foughtTogether(n: Npc) {
  n.foughtBeside = true;
  addBond(n, Math.max(0, FOUGHT_BOND - (n.bond ?? 0)));
}

/** 선물을 건넨다. 그 사람이 하는 말을 돌려준다 (없으면 줄 수 없었다) */
export function giveGift(n: Npc, id: string): string | null {
  if (!canGiftToday(n) || !removeItem(P.inv, id)) return null;
  const h = n.home;
  const r = judgeGift(n, id), calm = giftCalm(n, id);
  P.giftLog ??= {};
  P.giftLog[n.id] = [...giftDays(n), dayOf()];

  // 물건은 실제로 그 집에 들어간다
  ensureHouseFields(h);
  // 꽃은 곳간·재고에 들지 않는다 (물에 꽂아 둘 뿐)
  if (CROPS[id]) addStock(h.pantry!, id, 1);
  else if (GOODS[id]) h.goods![id] = (h.goods![id] ?? 0) + 1;
  if (eatenAtDinner(id)) {
    h.fromPlayer ??= {};
    h.fromPlayer[id] = (h.fromPlayer[id] ?? 0) + 1;
    (h.giftTo ??= {})[id] = n.id;
  }
  addBond(n, r.value);
  if (calm) addTension(n, -calm); // 반긴 만큼 싸움에서 남은 긴장이 풀린다. 먹을 것은 저녁상에 올라 한 번 더 내린다
  learn(n, id, r.kind);

  const name = itemName(id);
  if (r.needed) {
    const cause = hungerCause(h);
    relieveHouseHunger(h);
    for (const m of family(h)) if (m !== n) addBond(m, Math.max(1, Math.round(r.value / 2)));
    recordPlayerBond(n, `굶주리던 날 ${J(P.name, '에게', '에게')} ${J(name, '을', '를')} 받아 한숨 돌렸다.`, undefined, true);
    let aidId: number | undefined;
    if (h !== P.home && !h.visitor) {
      const aid = addChronicle({
        kind: 'aid',
        tpl: 'playerFood',
        roles: { actor: PLAYER_ID, target: n.id },
        vars: { item: name },
        text: `${P.name}에게서 받은 ${name} 덕분에 ${n.name}네가 하루 끼니를 이었다.`,
        who: [n.id], houses: [B.indexOf(h)], causeId: cause?.id,
      });
      aidId = aid.id;
      recordHouseholdHelp(h, PLAYER_ID, aid.id);
    }
    rumor(`${J(P.name, '이', '가')} ${n.name}네에 먹을 걸 나눠줬대.`, undefined, aidId);
  }
  if (isFood(id) || GOODS[id]) refreshVillageShortages();
  // 며칠 뒤 그 사람이 먼저 꺼낸다 (village/callbacks.ts). 싫어한 선물은 기억으로 남기지 않는다
  if (r.needed) setCallback(n, 'hungerHelp', { item: id });
  else if (r.kind !== 'disliked' && !isFlowerItem(id)) setCallback(n, 'gift', { item: id });

  const key: ReactKey = r.count >= 2 ? 'tooMany' : r.needed ? 'needed' : r.warmWinter ? 'warmWinter' : r.kind;
  const vars = { item: name, player: P.name, name: n.name };
  const flowerKey = isFlowerItem(id) && (key === 'liked' || key === 'neutral') ? key : null;
  let line = fill(rpick(flowerKey ? LINES.flower[flowerKey][toneOf(n)] : LINES.react[key][toneOf(n)]), vars);
  if (r.kind === 'disliked' && key === 'disliked') line += ' ' + fill(rpick(LINES.dislikeReason[tasteOf(n).dislikeWhy]), vars);
  // 퉁명한데 아끼는 사람은 퉁명하게만 받는다 (속은 village/quirks.ts가 며칠 뒤 드러낸다)
  const gruff = gruffGiftLine(n, id, r.kind === 'disliked');
  if (gruff && key !== 'tooMany' && key !== 'needed') line = fill(gruff, vars);
  log(`${J(n.name, '에게', '에게')} ${J(name, '을', '를')} 건넸다.`);
  return line;
}

/** 식구에게 그 집 다른 사람의 입맛을 묻는다. 아직 모르는 '아주 좋아하는 것'을 하나 알려 준다 */
export function tasteHintFrom(n: Npc): string | null {
  if (!n.home) return null;
  const target = family(n.home).find((m) => m !== n && P.knownTastes?.[m.id]?.loved === undefined);
  if (!target) return null;
  const loved = tasteOf(target).loved;
  learn(target, loved, 'loved');
  return fill(rpick(LINES.tasteHint), { who: target.name, item: itemName(loved) });
}
export function canAskTaste(n: Npc): boolean {
  return (n.bond ?? 0) >= FRIEND_BOND && !!n.home && n.home !== P.home && family(n.home).some((m) => m !== n && P.knownTastes?.[m.id]?.loved === undefined);
}

/** 주인공이 아는 취향. 모르는 것은 ?로 둔다 (파티 창) */
export function knownTasteFacts(n: Npc): [label: string, items: string][] {
  const k = P.knownTastes?.[n.id], names = (ids: string[] = []) => ids.map(itemName).join(', ') || '?';
  return [['아주 좋아함', names(k?.loved ? [k.loved] : [])], ['좋아함', names(k?.liked)], ['싫어함', names(k?.disliked)]];
}
/** 인물 기록에 보일 입맛 줄 */
export const knownTasteLine = (n: Npc): string | null =>
  P.knownTastes?.[n.id] ? `[입맛] ${knownTasteFacts(n).map(([k, v]) => `${k}: ${v}`).join(' · ')}` : null;

// ───────── 저녁 식사: 선물이 식탁에 오른다 ─────────

const stockOf = (h: Building, id: string) => (CROPS[id] ? h.pantry?.[id] : h.goods?.[id]) ?? 0;

/**
 * 21시 저녁 식사 (economy.ts settle). 주인공이 준 것을 가장 먼저 먹는다 (farmEconomy.ts takeMeals).
 * 먹힌 만큼 fromPlayer를 줄이고, 1끼라도 먹었으면 식구 트라우마 -3·인연 +2,
 * 아주 좋아하는 것을 먹은 사람은 -5, 좋아하는 것을 먹은 사람은 -3 더. 대표 한 사람이 다음 날 그 일을 꺼낸다.
 */
export function eatDinnerWithGifts(h: Building) {
  return noteGiftsEaten(h, () => eatDinnerFromPantry(h));
}
/** eat이 곳간에서 꺼내 먹는 동안 줄어든 선물을 세어 식구 마음에 남긴다. 저녁상(supperService.ts)과 21시 결산이 함께 쓴다 */
export function noteGiftsEaten<T>(h: Building, eat: () => T): T {
  const gifts = Object.entries(h.fromPlayer ?? {}).filter(([, q]) => q > 0);
  const before = new Map(gifts.map(([id]) => [id, stockOf(h, id)]));
  const result = eat();
  if (!gifts.length) return result;

  const eaten: string[] = [];
  for (const [id, q] of gifts) {
    const used = Math.min(q, Math.max(0, before.get(id)! - stockOf(h, id)));
    if (used > 0) eaten.push(id);
    // 판다거나 다른 데 써서 재고가 줄었으면 선물 몫도 그만큼만 남긴다
    h.fromPlayer![id] = Math.min(q - used, stockOf(h, id));
    if (h.fromPlayer![id] <= 0) { delete h.fromPlayer![id]; delete h.giftTo?.[id]; }
  }
  const fam = family(h);
  if (!eaten.length || !fam.length) return result;

  const d = dayOf();
  for (const m of fam) {
    addTrauma(m, -3);
    addBond(m, 2);
    const t = tasteOf(m);
    if (eaten.includes(t.loved)) addTrauma(m, -5);
    else if (t.liked.some((id) => eaten.includes(id))) addTrauma(m, -3); // 2027-01-02 사용자 결정
  }
  const rep = fam.reduce((a, b) => ((b.bond ?? 0) > (a.bond ?? 0) ? b : a));
  const name = itemName(eaten[0]);
  recordPlayerBond(rep, `${d}일 저녁, ${J(P.name, '이', '가')} 준 ${J(name, '으로', '로')} 식구가 저녁을 먹었다.`);
  setCallback(rep, 'dinner', { item: eaten[0] });
  return result;
}
