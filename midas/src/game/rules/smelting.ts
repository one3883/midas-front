// 용광로로 광석을 녹여 주괴를 만든다. 놓인 용광로 한 대(G.placedMachines의 furnace)에 한 번에 한 가지만 넣는다.
// - 넣는 순간 재료가 빠지고 job = { out, readyAt }이 붙는다. readyAt은 G.mins 기준 다 녹는 때다.
// - 다 녹았는지는 G.mins와 readyAt만 비교해서 안다. 그래서 집을 비우거나 자는 동안에도 시간이 흐른 만큼 녹는다.
// - 다 녹은 주괴는 꺼낼 때까지 용광로 안에 남는다. 가방이 차면 꺼내지 못하고 그대로 둔다.
// 여기 함수들은 화면을 모른다. 결과({ ok, msg })만 돌려주고, 메뉴·기록은 player/placeables.ts가 한다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { PlacedMachine, Player } from '../core/types';
import { BAG_FULL_MSG, ITEM_NAMES, addItem, countItem, hasRoom, removeItem } from '../player/inventory';

export interface SmeltRecipe {
  id: string;
  /** 넣는 것: 물건 id → 개수 (석탄은 불땀) */
  input: Record<string, number>;
  /** 다 녹는 데 걸리는 게임 시간(분) */
  mins: number;
}

/** 주괴 표. 새 주괴는 여기 한 줄 + ITEM_NAMES 이름 + 대장장이 사는 값(player/gathering.ts)을 더한다 */
export const SMELT: Record<string, SmeltRecipe> = {
  ingotCopper: { id: 'ingotCopper', input: { oreCopper: 3, oreCoal: 1 }, mins: 120 },
  ingotIron: { id: 'ingotIron', input: { oreIron: 4, oreCoal: 2 }, mins: 240 },
  ingotBronze: { id: 'ingotBronze', input: { oreCopper: 2, oreTin: 1, oreCoal: 1 }, mins: 180 },
};

export interface SmeltResult {
  ok: boolean;
  msg: string;
}

const HOURS = ['', '한', '두', '세', '네', '다섯', '여섯'];
/** 분을 "두 시간쯤"처럼 */
export function hoursText(mins: number): string {
  const h = Math.max(1, Math.round(mins / 60));
  return `${HOURS[h] ?? h} 시간쯤`;
}

/** 넣을 재료를 글로: "구리 광석 4, 석탄 1" */
export const smeltInputText = (id: string) =>
  Object.entries(SMELT[id].input).map(([item, n]) => `${ITEM_NAMES[item] ?? item} ${n}`).join(', ');

/** 용광로 상태: 비었다 / 녹는 중(남은 분) / 다 녹았다 */
export function smeltState(m: PlacedMachine, now = G.mins): { kind: 'empty' } | { kind: 'busy'; left: number; out: string } | { kind: 'ready'; out: string } {
  if (!m.job) return { kind: 'empty' };
  if (now < m.job.readyAt) return { kind: 'busy', left: m.job.readyAt - now, out: m.job.out };
  return { kind: 'ready', out: m.job.out };
}

/** 넣지 못하는 이유 (재료가 모자라면 무엇이 모자란지). 넣을 수 있으면 null */
export function smeltBlockReason(actor: Player, m: PlacedMachine, id: string): string | null {
  const r = SMELT[id];
  if (!r) return '그런 주괴는 없다.';
  if (m.kind !== 'furnace') return '용광로가 아니다.';
  if (m.job) return '용광로에 이미 무언가 들어 있다.';
  const miss = Object.entries(r.input).filter(([item, n]) => countItem(actor.inv, item) < n);
  if (miss.length) return `${miss.map(([item, n]) => `${ITEM_NAMES[item] ?? item} ${n - countItem(actor.inv, item)}개`).join(', ')}가 모자란다.`;
  return null;
}

/** 재료를 넣고 불을 지핀다 */
export function startSmelt(actor: Player, m: PlacedMachine, id: string, now = G.mins): SmeltResult {
  const why = smeltBlockReason(actor, m, id);
  if (why) return { ok: false, msg: why };
  const r = SMELT[id];
  for (const [item, n] of Object.entries(r.input)) removeItem(actor.inv, item, n);
  m.job = { out: id, readyAt: now + r.mins };
  const ores = Object.keys(r.input).filter((item) => item !== 'oreCoal').map((item) => ITEM_NAMES[item] ?? item);
  const what = ores.length > 1 ? `${J(ores.slice(0, -1).join(', '), '과', '와')} ${ores[ores.length - 1]}` : ores[0];
  return { ok: true, msg: `${J(what, '을', '를')} 넣고 불을 지폈다. ${hoursText(r.mins)} 걸린다.` };
}

/** 다 녹은 주괴를 꺼낸다. 가방이 차면 주괴는 용광로에 남는다 */
export function collectSmelt(actor: Player, m: PlacedMachine, now = G.mins): SmeltResult {
  const st = smeltState(m, now);
  if (st.kind === 'empty') return { ok: false, msg: '용광로가 비어 있다.' };
  if (st.kind === 'busy') return { ok: false, msg: `아직 녹는 중이다. ${hoursText(st.left)} 남았다.` };
  if (!hasRoom(actor.inv, st.out)) return { ok: false, msg: BAG_FULL_MSG };
  addItem(actor.inv, st.out, 1);
  m.job = undefined;
  return { ok: true, msg: `${J(ITEM_NAMES[st.out] ?? st.out, '을', '를')} 꺼냈다.` };
}
