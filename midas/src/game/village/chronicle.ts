// 3단계 창발: 마을 연대기(Legends).
//
// 마을에 드러난 큰일(몸싸움·도둑질 적발·밀고·죽음·뒤틀림·유물·집안 원수 등)을 한 줄씩 남기고,
// 같은 사람이나 같은 집이 얽힌 바로 앞의 일과 이어 "원인 → 결과" 사슬로 엮는다.
//   예) 보온석 체납 → 도둑질 적발 → 몸싸움 → 두 집안 원수 → 장인이 빚은 유물
// 판정에 난수를 쓰지 않는다. 사슬은 기록 순서와 얽힌 사람만으로 정해진다.

import { J } from '../core/korean';
import { calOf, dayOf } from '../core/time';
import { G } from '../core/state';
import type { ChronicleEntry, Npc } from '../core/types';
import { lostParts } from '../units/body';

const MAX_ENTRIES = 240;
/** 며칠 안의 일까지 원인으로 잇는가 */
const LINK_DAYS = 5;
/** 사슬을 거슬러 올라가는 최대 길이 */
const MAX_CHAIN = 8;

const shares = (a: readonly number[], b: readonly number[]) => a.some((x) => b.includes(x));

/** 연대기에 한 줄 남긴다. causeId를 주지 않으면 같은 사람·집이 얽힌 가장 가까운 앞의 일과 잇는다 */
export function addChronicle(e: { kind: string; text: string; who?: number[]; houses?: number[]; causeId?: number }): ChronicleEntry {
  const d = dayOf();
  // 같은 날 똑같은 일(같은 문장)은 한 줄로 친다. 하루에 여러 번 난동을 부려도 연대기에는 한 번만 남는다
  for (let i = G.chronicle.length - 1; i >= 0 && G.chronicle[i].day === d; i--) {
    if (G.chronicle[i].text === e.text) return G.chronicle[i];
  }
  const who = [...new Set(e.who ?? [])];
  const houses = [...new Set((e.houses ?? []).filter((h) => h >= 0))];
  let causeId = e.causeId;
  if (causeId === undefined) {
    for (let i = G.chronicle.length - 1; i >= 0; i--) {
      const prev = G.chronicle[i];
      if (d - prev.day > LINK_DAYS) break;
      if (shares(prev.who, who) || shares(prev.houses, houses)) {
        causeId = prev.id;
        break;
      }
    }
  }
  const entry: ChronicleEntry = { id: G.nextChronicleId++, day: d, kind: e.kind, text: e.text, who, houses, causeId };
  G.chronicle.push(entry);
  if (G.chronicle.length > MAX_ENTRIES) G.chronicle.shift();
  return entry;
}

const byId = (id: number | undefined) => (id === undefined ? undefined : G.chronicle.find((c) => c.id === id));

/** 이 일에 이르기까지의 사슬 (오래된 것 → 이 일) */
export function chainOf(entry: ChronicleEntry): ChronicleEntry[] {
  const out: ChronicleEntry[] = [entry];
  let cur = byId(entry.causeId);
  while (cur && out.length < MAX_CHAIN && !out.includes(cur)) {
    out.unshift(cur);
    cur = byId(cur.causeId);
  }
  return out;
}

/** 이 사람이 얽힌 가장 최근의 일 (days일 안) */
export function latestAbout(id: number, days = 3): ChronicleEntry | undefined {
  const d = dayOf();
  for (let i = G.chronicle.length - 1; i >= 0; i--) {
    const c = G.chronicle[i];
    if (d - c.day > days) return undefined;
    if (c.who.includes(id)) return c;
  }
  return undefined;
}

const fmt = (d: number) => {
  const c = calOf(d);
  return `${c.month}월 ${c.day}일`;
};

/**
 * 연대기 창의 줄들 (최근 것부터).
 * 뒤에 이어지는 일이 없는 '끝'마다 사슬 하나를 보여 준다. 사슬에 들어간 앞의 일은 따로 다시 적지 않는다.
 */
export function chronicleLines(): string[] {
  if (!G.chronicle.length) return ['아직 마을 사람들 입에 오르내릴 만한 큰일이 없었다.'];
  const hasNext = new Set(G.chronicle.map((c) => c.causeId).filter((x): x is number => x !== undefined));
  const shown = new Set<number>();
  const lines: string[] = [];
  for (let i = G.chronicle.length - 1; i >= 0; i--) {
    const tail = G.chronicle[i];
    if (hasNext.has(tail.id) || shown.has(tail.id)) continue;
    const chain = chainOf(tail);
    chain.forEach((c) => shown.add(c.id));
    if (chain.length === 1) {
      lines.push(`[${fmt(tail.day)}] ${tail.text}`);
    } else {
      lines.push(`[${fmt(chain[0].day)} ~ ${fmt(tail.day)}] 사슬 ${chain.length}`);
      chain.forEach((c, k) => lines.push(`${k === 0 ? '  ' : '  → '}${c.text}`));
    }
    lines.push('');
  }
  return lines;
}

/** 인물 기록 창의 '내력': 이 사람이 얽힌 연대기와 잃은 몸 */
export function npcHistoryLines(n: Npc): string[] {
  const lines: string[] = [];
  for (const s of n.scars ?? []) lines.push(`[흉터] ${fmt(s.day)} ${J(s.part, '을', '를')} 잃었다${s.cause ? ` — ${s.cause}` : ''}`);
  const mine = G.chronicle.filter((c) => c.who.includes(n.id)).slice(-6);
  for (const c of mine) lines.push(`[연대기] ${fmt(c.day)} ${c.text}`);
  return lines;
}

/**
 * 자정: 새로 잃은 몸이 있으면 흉터로 남긴다. 사연은 그 사람이 얽힌 최근 연대기에서 찾고,
 * 흉터 자체도 연대기의 한 줄이 되어 앞선 일과 이어진다.
 */
export function stepScars() {
  for (const n of G.npcs) {
    const lost = lostParts(n.body).filter((p) => p !== '머리' && p !== '몸통');
    if (!lost.length) continue;
    n.scars ??= [];
    for (const part of lost) {
      if (n.scars.some((s) => s.part === part)) continue;
      const cause = latestAbout(n.id);
      n.scars.push({ part, day: dayOf(), cause: cause?.text });
      addChronicle({ kind: 'scar', text: `${J(n.name, '이', '가')} ${J(part, '을', '를')} 잃었다.`, who: [n.id], causeId: cause?.id });
    }
  }
}
