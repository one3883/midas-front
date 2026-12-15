// 마을 정세 요약 도우미:
// 광장 안내판(village/wayfinding.ts), 중앙 여관 주인 브리핑(player/actions.ts),
// 시작 직후 소식 방문자(village/events.ts)가 함께 쓴다.

import { G } from '../core/state';
import { dayLabel, dayOf } from '../core/time';
import type { ChronicleEntry, Npc, SupplyCrisisKind } from '../core/types';
import { CROPS } from '../map/crops';
import { B, houses } from '../map/map';
import { ITEM_NAMES } from '../player/inventory';
import { P } from '../player/player';
import { TRACKED_SUPPLY_IDS } from '../rules/trade';
import { family } from '../units/people';
import { GOODS } from './goods';
import { globalRumorSelection, notePlayerHeard, rumors, type RumorSelection } from './rumor';
import { activeSecrets } from './secrets';

export interface ShortageEntry {
  id: string;
  name: string;
  tier: 1 | 2;
  tag: string;
}

/** 공급 위기 종류의 짧은 제목 */
export function crisisLabel(kind: SupplyCrisisKind): string {
  if (kind === 'bear') return '곰 출몰 위기';
  if (kind === 'bandit') return '도적 길목 차단';
  return '가뭄 위기';
}

/** 현재 품귀·급구 품목 목록 (급구 우선, 카탈로그 순) */
export function shortageEntries(): ShortageEntry[] {
  const order = new Map<string, number>(TRACKED_SUPPLY_IDS.map((id, i) => [id, i]));
  return Object.entries(G.shortage)
    .filter(([, tier]) => tier >= 1)
    .sort((a, b) => b[1] - a[1] || (order.get(a[0]) ?? 99) - (order.get(b[0]) ?? 99))
    .map(([id, raw]) => {
      const tier: 1 | 2 = raw >= 2 ? 2 : 1;
      const name = ITEM_NAMES[id] ?? GOODS[id]?.name ?? CROPS[id]?.name ?? id;
      return { id, name, tier, tag: tier === 2 ? '급구 ×2' : '품귀 +50%' };
    });
}

/** 품귀 품목 한 줄 요약 */
export function formatShortageSummary(limit = 5): string {
  const list = shortageEntries();
  if (!list.length) return '';
  const shown = list.slice(0, limit).map((e) => `${e.name}(${e.tag})`);
  return list.length > limit ? `${shown.join(', ')} 외 ${list.length - limit}종` : shown.join(', ');
}

/** 굶거나 겨울 보온석이 부족한 이웃 가구 수 */
export function neighborDistressCounts(): { hungry: number; noStone: number } {
  let hungry = 0;
  let noStone = 0;
  for (const h of houses) {
    if (h.visitor || h === P?.home || !family(h).length) continue;
    if (h.hunger > 0) hungry++;
    if (h.noStone) noStone++;
  }
  return { hungry, noStone };
}

/** 브리핑이 주인공 대신 짚어 주는 지난 일의 기간(일) */
const BRIEF_DAYS = 3;

/**
 * 브리핑에 실을 최근 큰일 N건 (최신순). 주인공이 아직 보지도 듣지도 못한 일을 먼저 고르고, 모자라면 아는 일로 채운다.
 * 말하는 사람 제 집 일은 꺼내지 않는다(rumor.ts morningGossipFor와 같은 규칙). 흉터 줄은 뺀다. 난수를 쓰지 않는다.
 */
export function recentChronicleEntries(limit = 3, speaker?: Pick<Npc, 'home'>): ChronicleEntry[] {
  const own = speaker ? B.indexOf(speaker.home) : -2;
  const d = dayOf();
  const recent: ChronicleEntry[] = [];
  for (let i = G.chronicle.length - 1; i >= 0; i--) {
    const e = G.chronicle[i];
    if (d - e.day > BRIEF_DAYS) break; // 연대기는 날짜 순이다
    if (e.kind === 'scar' || e.houses.includes(own)) continue;
    recent.push(e);
  }
  const unknown = recent.filter((e) => !e.playerHeard && !e.playerWitnessed);
  const picked = [...unknown, ...recent.filter((e) => !unknown.includes(e))].slice(0, limit);
  return picked.length ? picked : G.chronicle.slice(-limit).reverse();
}

/** 최근 연대기 큰 사건 N건 (최신순) */
export function recentChronicleLines(limit = 3, speaker?: Pick<Npc, 'home'>): string[] {
  return recentChronicleEntries(limit, speaker).map((e) => `[${dayLabel(e.day)}] ${e.text}`);
}

/** 최근 여관·마을 소문 1~2줄 (중복 제거, 최신순) */
export function recentRumors(limit = 2, speaker?: Pick<Npc, 'home'>): RumorSelection[] {
  const out: RumorSelection[] = [];
  const seen = new Set<string>();
  const ownHouse = speaker ? B.indexOf(speaker.home) : -2;
  const push = (selection: RumorSelection) => {
    const clean = selection.text.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push({ ...selection, text: clean });
  };
  for (let i = G.rumorFeed.length - 1; i >= 0 && out.length < limit; i--) {
    const feed = G.rumorFeed[i];
    if (feed.houseIdx === ownHouse) continue;
    push({ text: feed.t, feed });
  }
  for (let i = rumors.length - 1; i >= 0 && out.length < limit; i--) {
    const rumor = rumors[i];
    if (rumor.houseIdx === ownHouse) continue;
    push(globalRumorSelection(rumor));
  }
  if (!out.length && activeSecrets().some((s) => s.clues.includes('inn'))) {
    push({ text: '중앙 여관 술자리에서 어느 집의 수상한 소문이 돌고 있다.' });
  }
  return out.slice(0, limit);
}

/** 광장 안내판 · 중앙 여관 주인 브리핑 전문 */
export function villageBriefingText(source: 'board' | 'inn', speaker?: Pick<Npc, 'home'>): string {
  const intro =
    source === 'board'
      ? '광장 안내판에 붙은 마을 소식과 잡화점 시세표다.'
      : '“요즘 마을 돌아가는 일? 손님들 오가며 들은 대로 한눈에 짚어 줄게.”';
  const crisisLine = G.crisis
    ? `[진행 중인 위기] ${crisisLabel(G.crisis.kind)} — ${G.crisis.reason}`
    : '[진행 중인 위기] 지금은 마을을 막아선 큰 공급 위기가 없다.';
  const shortageText = formatShortageSummary(6);
  const shortageLine = shortageText
    ? `[잡화점 품귀] ${shortageText}`
    : '[잡화점 품귀] 품귀나 급구 품목 없이 물자가 고른 편이다.';
  const { hungry, noStone } = neighborDistressCounts();
  const neighborLine = hungry || noStone ? `[이웃 가구] 굶는 집 ${hungry}가구 · 보온석 부족 ${noStone}가구` : '';
  const events = recentChronicleEntries(3, speaker);
  // 브리핑으로 읽은 큰일은 들은 일이 된다(기록창에는 "소문 · 마을 소식"으로 한 번씩 남는다)
  for (const e of events) notePlayerHeard({ text: e.text, chronicle: e });
  const chronicleLine = events.length
    ? `[최근 큰일]\n${events.map((e) => `· [${dayLabel(e.day)}] ${e.text}`).join('\n')}`
    : '[최근 큰일] 아직 마을 연대기에 오를 만한 큰 사건이 없었다.';
  const heard = recentRumors(2, speaker);
  for (const r of heard) notePlayerHeard(r);
  const rumorLine = heard.length ? `[여관·마을 소문]\n${heard.map((r) => `· ${r.text}`).join('\n')}` : '';
  return [intro, crisisLine, shortageLine, neighborLine, chronicleLine, rumorLine].filter(Boolean).join('\n');
}
