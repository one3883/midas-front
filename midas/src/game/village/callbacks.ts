// 며칠 뒤 꺼내는 기억 (설계: docs/npc-ai.md "NPC가 먼저 챙겨 주기" D-3).
// 주인공이 도와준 일을 그 자리에서 끝내지 않고, 2~5일 뒤(저녁 식사는 다음 날) 그 사람이 먼저 꺼낸다.
// 대사: data/dialogue/care.json callback, 저녁 식사는 gifts.json dinnerMemory도 함께 쓴다.

import careData from '../../../data/dialogue/care.json';
import giftData from '../../../data/dialogue/gifts.json';
import { fill } from '../core/korean';
import { hash01, rpick } from '../core/random';
import { CROPS } from '../map/crops';
import { dayOf } from '../core/time';
import type { CallbackKind, Npc } from '../core/types';
import { ITEM_NAMES } from '../player/inventory';
import { P } from '../player/player';
import { GOODS } from './goods';

const CARE = careData as unknown as { callback: Record<CallbackKind, string[]> };
const DINNER_MEMORY = (giftData as unknown as { dinnerMemory: string[] }).dinnerMemory;

const nameOf = (id?: string) => (id ? (ITEM_NAMES[id] ?? GOODS[id]?.name ?? CROPS[id]?.name ?? id) : '');

/**
 * 기억 하나를 남긴다. 이미 꺼낼 기억이 있으면 덮지 않는다 (먼저 생긴 일을 먼저 꺼낸다).
 * 며칠 뒤인지는 사람·날짜로 정한다 (hash01): 판마다 같다.
 */
export function setCallback(n: Npc, kind: CallbackKind, opts: { item?: string; who?: string } = {}) {
  if (n.callback) return;
  const d = dayOf();
  const after = kind === 'dinner' ? d + 1 : d + 2 + Math.floor(hash01(n.id, d, 53) * 4);
  n.callback = { kind, item: opts.item, who: opts.who, day: d, after };
}

export const callbackDue = (n: Npc) => !!n.callback && dayOf() >= n.callback.after;

/** 꺼낼 때가 된 기억이 있으면 그 말을 하고 지운다. {who}가 없는 기억은 {who}를 쓰지 않는 줄만 고른다 */
export function takeCallbackLine(n: Npc): string | null {
  const c = n.callback;
  if (!c || dayOf() < c.after) return null;
  delete n.callback;
  let pool = [...(CARE.callback[c.kind] ?? []), ...(c.kind === 'dinner' ? DINNER_MEMORY : [])];
  if (!c.who) pool = pool.filter((l) => !l.includes('{who'));
  if (!pool.length) return null;
  return fill(rpick(pool), { item: nameOf(c.item), who: c.who, player: P.name, days: dayOf() - c.day });
}
