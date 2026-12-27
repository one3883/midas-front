// 3단계 창발: 마을 연대기(Legends).
//
// 마을에 드러난 큰일(몸싸움·도둑질 적발·밀고·죽음·뒤틀림·유물·집안 원수 등)을 한 줄씩 남기고,
// 호출부에서 찾은 원인을 우선 쓰고, 없으면 최근 5일 안에 같은 두 사람 이상이 얽힌 일과 잇는다.
//   예) 몸싸움 → 두 집안 원수 → 앙갚음, 보온석 체납 → 같은 집 사람의 도둑질 적발
// 원인을 찾거나 사슬을 이을 때 난수를 쓰지 않는다.

import { lossLine, lostToFoe } from '../units/limbStory';
import { J } from '../core/korean';
import { dayLabel, dayOf } from '../core/time';
import { G } from '../core/state';
import type { Building, ChronicleEntry, LimbName, Npc } from '../core/types';
import { B } from '../map/map';
import { P } from '../player/player';
import { log } from '../ui/log';
import { lostParts } from '../units/body';
import { PLAYER_ID } from '../units/thoughts';
import { hardUp } from '../rules/hardship';
import { shiftWord } from '../units/traitShift';
import { awareOf } from './awareness';
import { entryText, knowsByName, playerEntryText, relationBetween, roleNames } from './chronicleText';
import { allChronicle, archiveShifted, chronicleById } from './chronicleStore';
import { storyTitle, villageStories } from './stories';

const MAX_ENTRIES = 240;
/** 며칠 안의 일까지 원인으로 잇는가 */
const LINK_DAYS = 5;
/** 사슬을 거슬러 올라가는 최대 길이 */
const MAX_CHAIN = 8;

/** 최근 기록부터 훑어 조건에 맞는 사건을 찾는다. kinds가 비어 있으면 모든 종류를 본다. */
export function findRecentChronicle(kinds: readonly string[], pred: (entry: ChronicleEntry) => boolean, days: number): ChronicleEntry | undefined {
  const d = dayOf();
  for (let i = G.chronicle.length - 1; i >= 0; i--) {
    const entry = G.chronicle[i];
    if (d - entry.day > days) break;
    if ((!kinds.length || kinds.includes(entry.kind)) && pred(entry)) return entry;
  }
  return undefined;
}

/**
 * 주인공이 이 일을 제 눈으로 봤는가: 얽힌 사람 가운데 한 명이라도 지금 주인공 눈에 보이면 본 것이다(village/awareness.ts awareOf).
 * 주인공 본인이 얽힌 일은 늘 본 것이다. 이미 지도에서 빠진 사람(죽은 사람)은 at으로 자리를 넘긴다.
 * 난수를 쓰지 않고, 기록 표시(playerWitnessed)만 정한다.
 */
function playerSaw(who: readonly number[], at: readonly { x: number; y: number }[]): boolean {
  if (P.gone) return false;
  if (who.includes(PLAYER_ID)) return true;
  const spots = [...at, ...G.npcs.filter((n) => who.includes(n.id))];
  return spots.some((n) => awareOf(n.x, n.y, 'sight') === 'seen');
}

/**
 * 주인공과 한 집에 사는 식구가 얽힌 일(또는 주인공 집 일)이면, 그 일을 주인공에게 전해 줄 식구.
 * 자유 시작과 관찰 시뮬에서는 부모가 주인공 집에 함께 산다. 식구 일은 보지 못했어도 집에서 듣는다(AGENTS.md 체크리스트 3, 주인공 집 일은 예외).
 * 얽히지 않은 식구가 있으면 그 사람이, 없으면 얽힌 식구가 전한다. 식구가 없으면(혼자 사는 집) 아무도 전하지 않는다. 난수를 쓰지 않는다.
 */
function householdTeller(who: readonly number[], houses: readonly number[]): Npc | undefined {
  if (P.gone || !P.home) return undefined;
  const kin = G.npcs.filter((n) => n.home === P.home);
  const involved = kin.filter((n) => who.includes(n.id));
  if (!involved.length && !houses.includes(B.indexOf(P.home))) return undefined;
  return kin.find((n) => !who.includes(n.id)) ?? involved[0];
}

/** 식구에게서 들은 일로 표시하고 기록창에 소문 줄로 남긴다(rumor.ts notePlayerHeard와 같은 꼴). 이미 알면 아무것도 안 한다. */
function hearFromHousehold(entry: ChronicleEntry, teller: Npc | undefined) {
  if (!teller || entry.playerHeard || entry.playerWitnessed) return;
  entry.playerHeard = { day: dayOf(), from: teller.id };
  log(`소문 · ${teller.name}에게서: ${entry.text}`, 'rumor');
}

/**
 * 연대기에 한 줄 남긴다. causeId를 주지 않으면 같은 두 사람 이상이 얽힌 최근 일과 잇는다.
 * witnessed를 주지 않으면 얽힌 사람이 주인공 눈에 보이는지로 정한다(playerSaw). 호출부가 더 엄격하게 정했으면 그 값을 쓴다.
 */
export function addChronicle(e: { kind: string; text: string; who?: number[]; houses?: number[]; causeId?: number | null; witnessed?: boolean; at?: { x: number; y: number }[]; tpl?: string; roles?: ChronicleEntry['roles']; place?: string; vars?: Record<string, string> }): ChronicleEntry {
  const d = dayOf();
  const witnessed = e.witnessed ?? playerSaw(e.who ?? [], e.at ?? []);
  const sameCauseRequired = e.kind === 'injury' || (e.causeId !== undefined && (e.kind === 'apology' || e.kind === 'apologyRejected'));
  // 같은 날 똑같은 일(같은 문장)은 한 줄로 친다. 하루에 여러 번 난동을 부려도 연대기에는 한 번만 남는다
  for (let i = G.chronicle.length - 1; i >= 0 && G.chronicle[i].day === d; i--) {
    const prev = G.chronicle[i];
    if (prev.text === e.text && (!sameCauseRequired || prev.causeId === (e.causeId ?? undefined))) {
      if (witnessed) prev.playerWitnessed = true;
      else hearFromHousehold(prev, householdTeller(e.who ?? [], e.houses ?? []));
      return prev;
    }
  }
  const who = [...new Set(e.who ?? [])];
  const houses = [...new Set((e.houses ?? []).filter((h) => h >= 0))];
  const causeId = e.causeId === null ? undefined : e.causeId ?? (who.length >= 2
    ? findRecentChronicle([], (prev) => who.filter((id) => prev.who.includes(id)).length >= 2, LINK_DAYS)?.id
    : undefined);
  const entry: ChronicleEntry = { id: G.nextChronicleId++, day: d, kind: e.kind, text: e.text, who, houses, causeId };
  // 사건 구조화: 틀 이름·역할·장소는 있을 때만 남긴다 (옛 저장과 같은 모양을 지킨다)
  if (e.tpl) entry.tpl = e.tpl;
  if (e.roles) entry.roles = { ...e.roles };
  if (e.place) entry.place = e.place;
  // 역할 이름은 기록할 때의 이름도 남긴다: 죽거나 떠나 지도에서 빠진 사람도 틀 문장에 이름이 들어간다
  const snapshot: Record<string, string> = { ...(e.vars ?? {}), ...roleNames(e.roles) };
  // 관계 빈칸: 기록하는 순간 행위자와 대상의 관계를 남긴다 (chronicleText.ts entryText가 볼 때 붙인다)
  const rel = relationBetween(e.roles?.actor, e.roles?.target);
  if (rel) snapshot.rel = rel;
  if (Object.keys(snapshot).length) entry.vars = snapshot;
  if (witnessed) entry.playerWitnessed = true;
  G.chronicle.push(entry);
  // 창에서 밀려나는 줄 가운데 큰일·잘못·이야기의 시작은 영구 기록으로 옮긴다 (village/chronicleStore.ts)
  if (G.chronicle.length > MAX_ENTRIES) archiveShifted(G.chronicle.shift()!);
  if (!witnessed) hearFromHousehold(entry, householdTeller(who, houses));
  return entry;
}

const byId = chronicleById;

/**
 * 같은 날(어느 집이든), 또는 같은 집에서 5일 안에 이 종류의 일이 이미 올랐는가.
 * 비슷한 줄이 한 달 연대기를 덮지 않게, 뒤따른 사람의 일은 새 줄 없이 소문으로만 남길 때 쓴다(난수를 쓰지 않는다).
 */
export function recentSameKind(kinds: readonly string[], homeIdx: number): ChronicleEntry | undefined {
  const d = dayOf();
  return findRecentChronicle(kinds, (entry) => entry.day === d || (homeIdx >= 0 && entry.houses.includes(homeIdx)), LINK_DAYS);
}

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
  return findRecentChronicle([], (entry) => entry.who.includes(id), days);
}

/**
 * 한 사람의 내력은 최근 본인 기록부터, 없으면 그 집의 보온석 체납에서 잇는다.
 * 아직 어려운 집이면 이번 굶주림·냉골이 시작된 날까지 거슬러 본다(기록에는 첫날 한 줄만 오르므로 5일이 넘을 수 있다).
 */
export function findPersonalCause(id: number, homeIdx: number): ChronicleEntry | undefined {
  const recent = latestAbout(id, LINK_DAYS) ?? findRecentChronicle(['noStone'], (entry) => entry.houses.includes(homeIdx), LINK_DAYS);
  const home = B[homeIdx];
  if (recent || !hardUp(home)) return recent;
  return (home.noStone ? findRecentChronicle(['noStone'], (entry) => entry.houses.includes(homeIdx), home.coldNights ?? 0) : undefined) ?? hungerCause(home);
}

/** 같은 집의 최근 5일 기록을 종류의 우선순위대로 찾는다. */
export function findHouseChronicle(homeIdx: number, ...kinds: string[]): ChronicleEntry | undefined {
  const sameHome = (entry: ChronicleEntry) => entry.houses.includes(homeIdx);
  for (const kind of kinds) {
    const entry = findRecentChronicle([kind], sameHome, LINK_DAYS);
    if (entry) return entry;
  }
  return undefined;
}

/** 도둑이 사는 집에서 체납, 굶주림, 부상 순으로 원인을 찾는다. */
export function findTheftCause(homeIdx: number): ChronicleEntry | undefined {
  return findHouseChronicle(homeIdx, 'noStone', 'hunger', 'injury');
}

/** 실제로 물건을 잃은 집은 사건 당일부터 모레까지 한 번 도움을 받을 수 있다. */
export function pendingTheftLoss(home: Building): ChronicleEntry | undefined {
  const idx = B.indexOf(home);
  const loss = findRecentChronicle(['theftLoss'], (e) => e.houses.includes(idx), 2);
  if (loss && !G.chronicle.some((e) => e.kind === 'aid' && e.causeId === loss.id)) return loss;
}

export function hungerCause(home: Building): ChronicleEntry | undefined {
  const since = home.hungerSince;
  if (since === undefined) return;
  const idx = B.indexOf(home);
  return findRecentChronicle(['hunger'], (e) => e.day === since && e.houses.includes(idx), dayOf() - since);
}

/** 두 당사자가 직접 얽힌 일과 두 집 식구 사이에 난 일을 함께 찾는다. */
export function findRecentDispute(kinds: readonly string[], actor: Npc, targetId: number): ChronicleEntry | undefined {
  const target = G.npcs.find((n) => n.id === targetId);
  const actorHome = B.indexOf(actor.home);
  const targetHome = target ? B.indexOf(target.home) : -1;
  return findRecentChronicle(
    kinds,
    (entry) => (entry.who.includes(actor.id) && entry.who.includes(targetId)) ||
      (actorHome >= 0 && targetHome >= 0 && entry.houses.includes(actorHome) && entry.houses.includes(targetHome)),
    30,
  );
}

const fmt = (d: number) => {
  return dayLabel(d);
};

/**
 * 연대기 창의 줄들 (최근 것부터).
 * 원인으로 이어진 줄들은 이야기 하나(제목 + 아는 고리)로, 나머지는 한 줄씩 보여 준다.
 */
export function chronicleLines(): string[] {
  const empty = ['아직 마을 사람들 입에 오르내릴 만한 큰일이 없었다.'];
  if (!G.chronicle.length) return empty;
  // 이야기 묶음(village/stories.ts)마다 제목 아래 아는 고리를 모으고, 묶음에 들지 않은 줄은 한 줄로 둔다.
  // 주인공이 아는 만큼만 보인다 (village/chronicleText.ts playerEntryText). 최근에 움직인 것부터
  const blocks: { last: number; lines: string[] }[] = [];
  const inStory = new Set<number>();
  for (const story of villageStories()) {
    story.entries.forEach((c) => inStory.add(c.id));
    const shown = story.entries.flatMap((c) => {
      const text = playerEntryText(c);
      return text === undefined ? [] : [{ entry: c, text }];
    });
    if (!shown.length) continue;
    const last = shown.at(-1)!.entry;
    if (shown.length === 1) {
      blocks.push({ last: last.id, lines: [`[${fmt(last.day)}] ${shown[0].text}`] });
      continue;
    }
    const title = storyTitle(story, shown.map((s) => s.entry)) ?? `사슬 ${shown.length}`;
    blocks.push({
      last: last.id,
      lines: [`[${fmt(shown[0].entry.day)} ~ ${fmt(last.day)}] ${title}`, ...shown.map((s, k) => `${k === 0 ? '  ' : '  → '}${s.text}`)],
    });
  }
  for (const c of allChronicle()) {
    if (inStory.has(c.id)) continue;
    const text = playerEntryText(c);
    if (text !== undefined) blocks.push({ last: c.id, lines: [`[${fmt(c.day)}] ${text}`] });
  }
  if (!blocks.length) return empty;
  return blocks.sort((x, y) => y.last - x.last).flatMap((b) => [...b.lines, '']);
}

/** 이 일과 거기 이르기까지의 원인을 날짜와 함께 (오래된 것부터). 주인공이 아는지는 따지지 않는다: 관전 모드에서만 쓴다 */
export const causeLines = (e: ChronicleEntry): string[] =>
  chainOf(e).map((c, i) => `${i ? '→ ' : ''}[${fmt(c.day)}] ${entryText(c)}`);

/** 한 사람이 얽힌 모든 일 (최근 것부터), 저마다 원인까지. 앞서 적은 사슬에 든 일은 다시 적지 않는다. 관전 모드에서만 쓴다 */
export function involvedLines(id: number): string[] {
  const told = new Set<number>();
  return allChronicle().filter((e) => e.who.includes(id)).reverse().flatMap((e) => {
    if (told.has(e.id)) return [];
    chainOf(e).forEach((c) => told.add(c.id));
    return [...causeLines(e), ''];
  });
}

/** 인물 기록 창의 '내력': 이 사람이 얽힌 연대기와 잃은 몸 */
export function npcHistoryLines(n: Npc): string[] {
  const lines: string[] = [];
  // 까닭이 몸에 적힌 부위는 [몸 상태]에 나온다 (units/limbStory.ts)
  for (const s of n.scars ?? []) if (!n.body.lostBy?.[s.part as LimbName]) lines.push(`[흉터] ${fmt(s.day)} ${J(s.part, '을', '를')} 잃었다${s.cause ? ` — ${s.cause}` : ''}`);
  // 주인공이 아는 만큼만 (village/chronicleText.ts playerEntryText)
  // 영구 기록에 남은 옛일도 함께 본다 (village/chronicleStore.ts)
  const mine = allChronicle().filter((c) => c.who.includes(n.id)).flatMap((c) => {
    const text = playerEntryText(c);
    return text === undefined ? [] : [{ day: c.day, text }];
  }).slice(-6);
  for (const c of mine) lines.push(`[연대기] ${fmt(c.day)} ${c.text}`);
  // 겪은 일로 달라진 것 (units/traitShift.ts). 그 일을 주인공이 이름째 알 때만 보인다
  for (const s of (n.shifts ?? []).slice(-4)) {
    const cause = s.causeId === undefined ? undefined : chronicleById(s.causeId);
    if (!cause || !knowsByName(cause)) continue;
    lines.push(`[달라짐] ${fmt(s.day)} ${entryText(cause)} — ${shiftWord(s)}`);
  }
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
      // 까닭을 알면 그대로 적는다. 짐승이나 뒤틀린 자에게 잃었으면 앞선 다툼과 잇지 않는다
      const why = n.body.lostBy?.[part as LimbName];
      const cause = lostToFoe(why) ? undefined : latestAbout(n.id);
      n.scars.push({ part, day: why?.day ?? dayOf(), cause: why ? lossLine(part as LimbName, why) : cause?.text });
      addChronicle({ kind: 'scar', tpl: 'scar', roles: { actor: n.id }, vars: { part }, text: `${J(n.name, '이', '가')} ${J(part, '을', '를')} 잃었다.`, who: [n.id], causeId: cause?.id });
    }
  }
}
