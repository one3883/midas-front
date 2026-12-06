// 작은 결점과 반전 (설계: docs/npc-ai.md "작은 결점과 반전").
// 성향끼리 부딪히는 사람에게 겉과 속이 다른 결이 하나 붙는다. 대사로만 끝나지 않고 실제 행동과 묶인다.
//   퉁명한데 아낀다     사교성 < 35, 의리 ≥ 65   선물에 퉁명하게 굴지만 받은 물건을 간직하고 쓴다
//   깐깐한데 몰래 나눈다 인정 ≥ 65, 야망 ≥ 65   밤 22시에 굶는 집 문턱에 제 집 먹을 것을 두고 온다
//   겁 많은데 앞에 선다  자기보호 ≥ 65, 의리 ≥ 65 여관 난동 때 아는 사람 대신 맞는다
//   탕진하고 뉘우친다   방탕형(자기보호 < 40, 의리 < 40)  여관 탕진 다음 날 쉬는 시간에도 일한다
// 성향에서 계산하므로 저장하지 않는다. 드러난 일만 Npc 필드에 남는다.
// 대사: data/dialogue/quirks.json

import quirkData from '../../../data/dialogue/quirks.json';
import { fill, J } from '../core/korean';
import { chance, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Building, Npc } from '../core/types';
import { CROPS } from '../map/crops';
import { cheb } from '../map/path';
import { bidA, I } from '../map/map';
import { P } from '../player/player';
import { log } from '../ui/log';
import { family } from '../units/people';
import { addBond } from '../units/relations';
import { isRecklessTavernGoer } from '../units/leisure';
import { addNpcLog, dailyMealsOf, ensureHouseFields, pantryMealsOf } from './farmEconomy';
import { recordPlayerBond } from './lifeStories';

export type Quirk = 'gruffCaring' | 'strictSecretGiver' | 'cowardFront' | 'spenderRemorse';
const Q = quirkData as unknown as {
  gruffCaring: { surface: string[]; keepsake: string[]; caught: string[] };
  strictSecretGiver: { surface: string[]; caughtNarration: string[]; caughtTalk: string[] };
  spenderRemorse: { morningAfter: string[]; familyLine: string[] };
  cowardFront: { surface: string[]; steppedUp: string[]; afterward: string[] };
};

/** 인물 기록에 보이는 이름 (주인공이 속을 본 뒤에만) */
export const QUIRK_TEXT: Record<Quirk, string> = {
  gruffCaring: '퉁명하지만 받은 것은 아낀다',
  strictSecretGiver: '값은 한 냥도 안 깎지만 밤에 몰래 나눈다',
  cowardFront: '겁이 많지만 아는 사람 앞에선 나선다',
  spenderRemorse: '여관에서 탕진하고 다음 날 뉘우친다',
};

/** 이 사람의 반전. 없으면 null. 위에서부터 먼저 맞는 것 하나 */
export function quirkOf(n: Npc): Quirk | null {
  if (n.job === '아이' || n.job === '기둥' || n.outsider || n.home?.visitor) return null;
  const t = n.tr;
  if (t.사교성 < 35 && t.의리 >= 65) return 'gruffCaring';
  if (t.인정 >= 65 && t.야망 >= 65) return 'strictSecretGiver';
  if (t.자기보호 >= 65 && t.의리 >= 65) return 'cowardFront';
  if (isRecklessTavernGoer(n)) return 'spenderRemorse';
  return null;
}

/** 간직할 만한 선물 (먹으면 없어지는 것은 간직하지 않는다) */
const KEEPABLE = ['cloth', 'tool', 'wool', 'hide'];

// ───────── 퉁명한데 아낀다 ─────────

/** 선물 반응을 퉁명한 말로 바꾼다 (village/gifts.ts giveGift). 간직할 물건이면 기억해 둔다 */
export function gruffGiftLine(n: Npc, item: string, disliked: boolean): string | null {
  if (quirkOf(n) !== 'gruffCaring' || disliked) return null;
  if (KEEPABLE.includes(item) && !n.keepsake) n.keepsake = { item, day: dayOf() };
  return rpick(Q.gruffCaring.surface);
}

// ───────── 깐깐한데 몰래 나눈다 ─────────

/** 남는 먹을 것 하나 (재고 먼저, 곳간은 이틀치 넘게 있을 때만) */
function spareOf(h: Building): { id: string; from: 'goods' | 'pantry' } | null {
  ensureHouseFields(h);
  const g = (['bread', 'stew', 'egg', 'milk'] as const).find((id) => (h.goods![id] ?? 0) > 0);
  if (g) return { id: g, from: 'goods' };
  if (pantryMealsOf(h) <= dailyMealsOf(h) * 2) return null;
  const c = Object.entries(h.pantry!).find(([id, q]) => q > 0 && CROPS[id]);
  return c ? { id: c[0], from: 'pantry' } : null;
}

/**
 * 밤 22시 (village/events.ts). 깐깐한 사람이 아무도 안 볼 때 굶는 집 문턱에 먹을 것을 하나 두고 온다.
 * 그 집 가까이(8칸) 밖에 주인공이 있으면 그 장면을 본다.
 */
export function stepSecretGiving() {
  const d = dayOf();
  const hungry = [...new Set(G.npcs.map((m) => m.home))].filter((h) => h && h.hunger >= 1 && !h.visitor);
  for (const n of G.npcs) {
    if (quirkOf(n) !== 'strictSecretGiver' || !n.home || n.key === 'jail' || n.key === 'hurt') continue;
    const to = hungry.filter((h) => h !== n.home).sort((a, b) => cheb({ x: a.door[0], y: a.door[1] }, { x: n.home.door[0], y: n.home.door[1] }) - cheb({ x: b.door[0], y: b.door[1] }, { x: n.home.door[0], y: n.home.door[1] }))[0];
    if (!to) continue;
    const spare = spareOf(n.home);
    if (!spare) continue;
    const src = spare.from === 'goods' ? n.home.goods! : n.home.pantry!;
    src[spare.id] -= 1;
    if (src[spare.id] <= 0) delete src[spare.id];
    ensureHouseFields(to);
    const dst = spare.from === 'goods' ? to.goods! : to.pantry!;
    dst[spare.id] = (dst[spare.id] ?? 0) + 1;
    const owner = family(to).find((m) => m.job !== '아이') ?? family(to)[0];
    const toName = owner?.name ?? to.name;
    addNpcLog(n, `밤에 아무도 모르게 ${toName}네 문턱에 먹을 것을 두고 왔다`);
    const sees = !P.gone && bidA[I(P.x, P.y)] < 0 && cheb(P, { x: to.door[0], y: to.door[1] }) <= 8;
    if (sees && n.giverSeen === undefined) {
      n.giverSeen = d;
      n.quirkKnown = true;
      const itemName = CROPS[spare.id]?.name ?? { bread: '빵', stew: '따뜻한 식사', egg: '달걀', milk: '우유' }[spare.id] ?? spare.id;
      log(fill(rpick(Q.strictSecretGiver.caughtNarration), { who: toName, item: itemName }) + ` (${n.name})`);
    }
  }
}

// ───────── 탕진하고 뉘우친다 ─────────

/** 여관에서 살림 돈을 쓰고 온 날 (village/tradeEconomy.ts). 다음 날이 뉘우치는 날이다 */
export function markSpree(n: Npc) {
  if (quirkOf(n) === 'spenderRemorse') n.remorseDay = dayOf() + 1;
}
export const remorsefulToday = (n: Npc) => n.remorseDay === dayOf();

// ───────── 겁 많은데 앞에 선다 ─────────

/**
 * 여관·집 난동에서 target이 맞기 직전 (tradeEconomy.ts handleBreakdown).
 * 곁에 있는 겁 많은 사람이 target의 식구거나 친구면 대신 앞에 선다. 나선 사람을 돌려준다.
 */
export function stepUpFor(target: Npc, bystanders: Npc[]): Npc | null {
  const d = bystanders.find(
    (o) => o !== target && quirkOf(o) === 'cowardFront' && (o.home === target.home || (o.life?.rels?.[target.id]?.score ?? 0) >= 25),
  );
  if (!d) return null;
  d.steppedUp = { who: target.name, day: dayOf() };
  log(`${d.name}: “${fill(rpick(Q.cowardFront.steppedUp), { who: target.name })}”`);
  if (cheb(P, d) <= 8 && !P.gone) d.quirkKnown = true;
  return d;
}

// ───────── 대화 ─────────

/**
 * 반전이 드러나는 말 (units/dialogue.ts talkLine). 드러난 일이 있으면 그 말을 먼저 하고,
 * 없으면 가끔 겉모습 말을 한다.
 */
export function quirkLine(n: Npc): string | null {
  const q = quirkOf(n);
  const d = dayOf();
  // 식구가 어제 여관에서 탕진했다
  const spender = n.home ? family(n.home).find((m) => m !== n && m.remorseDay === d) : undefined;
  if (spender && chance(0.6)) return fill(rpick(Q.spenderRemorse.familyLine), { who: spender.name });
  if (!q) return null;
  if (q === 'gruffCaring' && n.keepsake && !n.keepsake.mentioned && d >= n.keepsake.day + 2) {
    n.keepsake.mentioned = true;
    return fill(rpick(Q.gruffCaring.keepsake), { item: keepName(n.keepsake.item) });
  }
  if (q === 'strictSecretGiver' && n.giverSeen !== undefined && !n.giverTalked && d > n.giverSeen) {
    n.giverTalked = true;
    addBond(n, 5);
    recordPlayerBond(n, `밤에 몰래 먹을 것을 나누는 걸 ${J(P.name, '이', '가')} 보고도 모른 척해 주었다.`);
    return rpick(Q.strictSecretGiver.caughtTalk);
  }
  if (q === 'cowardFront' && n.steppedUp && !n.steppedUp.told && d - n.steppedUp.day <= 7) {
    n.steppedUp.told = true;
    n.quirkKnown = true;
    return fill(rpick(Q.cowardFront.afterward), { who: n.steppedUp.who });
  }
  if (q === 'spenderRemorse' && remorsefulToday(n)) {
    n.quirkKnown = true;
    return rpick(Q.spenderRemorse.morningAfter);
  }
  if (!chance(0.25)) return null;
  if (q === 'strictSecretGiver') return rpick(Q.strictSecretGiver.surface);
  if (q === 'cowardFront') return rpick(Q.cowardFront.surface);
  return null;
}

const keepName = (id: string) => ({ cloth: '방한복', tool: '농기구', wool: '양털', hide: '가죽' })[id] ?? id;

/** [그거, 내가 준 거지?] 간직한 걸 흘린 뒤에만 열린다 */
export const canPointKeepsake = (n: Npc) => quirkOf(n) === 'gruffCaring' && !!n.keepsake?.mentioned && !n.keepsake.caught;
export function pointKeepsake(n: Npc): string {
  n.keepsake!.caught = true;
  n.quirkKnown = true;
  addBond(n, 3);
  recordPlayerBond(n, `${J(P.name, '이', '가')} 준 ${keepName(n.keepsake!.item)}을 아껴 쓰는 걸 들켰다.`);
  return rpick(Q.gruffCaring.caught);
}

/** 인물 기록 줄 */
export function quirkRecordLines(n: Npc): string[] {
  const q = quirkOf(n);
  const out: string[] = [];
  if (q && n.quirkKnown) out.push(`[겉과 속] ${QUIRK_TEXT[q]}`);
  if (n.keepsake?.mentioned) out.push(`[간직한 것] 네가 준 ${keepName(n.keepsake.item)}`);
  return out;
}
