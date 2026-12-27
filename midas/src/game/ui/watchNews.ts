// 관전 모드의 큰일 알림: 연대기(village/chronicle.ts)에 새로 오른 죽음·뒤틀림·싸움을 화면에 띄우고, 누르면 그곳을 비춘다.
//
// 세계는 관전을 모른다. 연대기에 줄이 늘었는지를 화면 쪽에서 읽기만 하고, 여기 있는 것은 저장하지 않는다.
// awareOf(주인공이 아는가)는 관전에서 늘 '모른다'이고 마을의 일에도 쓰이므로 건드리지 않는다.

import { G } from '../core/state';
import type { ChronicleEntry, Foe, Npc, Pos } from '../core/types';
import { B } from '../map/map';
import { isFoeUnit } from '../units/awareness';
import { allChronicle } from '../village/chronicleStore';
import { lookAt, stopWatch, watchSpeed, watching } from './watchMode';

/** 알릴 종류 → 10배로 볼 때 멈추는가. 싸움은 하루에 한두 번 나서 멈추지 않는다 (2026-12-27) */
const NEWS: Readonly<Record<string, boolean>> = { death: true, twist: true, brawl: false, revenge: false, rampage: false };
/** 알림이 떠 있는 실제 시간(밀리초)과 한 번에 뜨는 수 */
const SHOW_MS = 20000;
const MAX_ROWS = 3;

let news: { entry: ChronicleEntry; at: number }[] = [];
/** 다음에 볼 연대기 번호. null이면 지금까지의 일은 지난 일로 친다 */
let next: number | null = null;

/** 다른 판을 열었다 (save.ts loadGame) */
export function resetNews() {
  news = [];
  next = null;
}

/** 세계가 흐른 뒤마다 부른다 (main.ts). 새 큰일을 알리고, 10배로 보는 중이면 멈춘다 */
export function noticeNews(now = performance.now()) {
  if (!watching()) return resetNews();
  const from = next ?? G.nextChronicleId;
  next = G.nextChronicleId;
  if (from === next) return;
  const fresh = G.chronicle.filter((e) => e.id >= from && e.kind in NEWS);
  if (!fresh.length) return;
  news = [...news, ...fresh.map((entry) => ({ entry, at: now }))].slice(-MAX_ROWS);
  if (watchSpeed() === 10 && fresh.some((e) => NEWS[e.kind])) stopWatch();
}

/** 지금 띄울 알림 (오래된 것부터). 멈춘 동안에는 사라지지 않는다 */
export const newsRows = (now = performance.now()): ChronicleEntry[] =>
  news.filter((n) => watchSpeed() === 0 || now - n.at < SHOW_MS).map((n) => n.entry);

/** 그 일이 있는 곳: 행위자(뒤틀렸으면 그 몸) → 시신 → 얽힌 다른 사람 → 그 집 */
export function newsSpot(e: ChronicleEntry): Npc | Foe | Pos | null {
  const id = e.roles?.actor ?? e.who[0], name = e.vars?.actor;
  const self = G.npcs.find((n) => n.id === id) ?? (name ? G.foes.find((f) => f.origin === name) : undefined);
  if (self) return self;
  const body = G.corpses.find((c) => c.look.id === id || (c.kind === 'twisted' && c.name === name));
  if (body) return [body.x, body.y];
  const other = G.npcs.find((n) => e.who.includes(n.id));
  if (other) return other;
  const home = B[e.houses[0]];
  return home ? home.warp?.exit ?? home.floors[0] ?? home.door : null;
}

/** 알림을 눌렀다: 그 사람을 고르고 따라가거나, 그 자리를 비춘다 */
export function openNews(e: ChronicleEntry) {
  const spot = newsSpot(e);
  if (!spot) return;
  G.sel = Array.isArray(spot) ? null : spot;
  lookAt(spot);
}

/** 연대기에서 이 사람을 찾는 번호 (뒤틀린 이는 사람이었을 때의 번호). 얽힌 일이 하나도 없으면 undefined */
export function chronicleIdOf(u: Npc | Foe): number | undefined {
  if (!isFoeUnit(u)) return allChronicle().some((e) => e.who.includes(u.id)) ? u.id : undefined;
  return u.origin ? allChronicle().findLast((e) => e.kind === 'twist' && e.vars?.actor === u.origin)?.who[0] : undefined;
}
