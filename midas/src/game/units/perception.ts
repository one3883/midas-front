// 알아차림 층: 주민이 위험(뒤틀린 자·들개·도적·사나운 짐승)을, 위험이 사람을 알아채고 잠깐 기억한다.
//
// 알아채는 길은 둘이다.
//   눈으로 본다(sight): units/awareness.ts canSee. 바라보는 쪽 앞쪽 반, 시야 칸 안, 벽에 가리지 않을 때
//   기척을 느낀다(near): NEAR_SENSE칸 안이면 등 뒤라도 안다. 숨소리·발소리·갑옷 긁히는 소리. 벽 너머는 못 느낀다
// 알아챈 것은 MEMORY_MINS분 동안 기억하고(Npc.threat, Foe.seen), 다시 알아채면 자리와 시각을 새로 적는다.
//
// 새로 알아챈 주민은 둘레에 외쳐 알린다(3단계, shoutFrom). 전해 들은 사람의 기억은 how 'told'다.
// 주민 반응은 units/npcAI.ts(waryTurn·shoutedShelterTurn)가 이 기억을 읽는다. 적은 units/foes.ts seenLead가 Foe.seen을 읽어 찾아가거나 비켜 간다(4단계).
// 난수를 쓰지 않는다. 같은 판이면 같은 답이 나온다. 그리기 함수에서 부르지 않고 세계 턴(world.ts)에서만 부른다.

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Foe, Npc, PersonSighting, SenseHow, ThreatMemory } from '../core/types';
import { I, bidA, indoor } from '../map/map';
import { clearLine } from '../map/path';
import { P } from '../player/player';
import { log } from '../ui/log';
import { awareOf } from '../village/awareness';
import { onTrip } from '../village/questParty';
import { canSee } from './awareness';
import { who } from './people';
import { hushed, scentless } from './unnoticed';

/** 이만큼(가로·세로 큰 쪽) 가까우면 등 뒤라도 기척으로 안다 */
export const NEAR_SENSE = 2;
/** 알아챈 것을 기억하는 시간(분). 1턴 = 2분이라 30턴 */
export const MEMORY_MINS = 60;
/** 이보다 멀면 따져 보지도 않는다 (가장 넓은 시야보다 넉넉히) */
const MAX_SENSE = 14;

/** 주민이 위험으로 알아챌 적인가. 숨어 사는 것·따라오는 것·호수 생물·순한 들짐승은 뺀다 */
export function isThreatFoe(f: Foe): boolean {
  if (f.aquatic || f.follow || f.settled || f.hidden || f.post || f.dungeon !== undefined) return false;
  return f.kind === 'tw' || f.kind === 'dog' || f.kind === 'bandit' || f.kind === 'wandbandit' || f.kind === 'bear' || f.kind === 'snake' || f.kind === 'beast';
}

const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** 주민이 깨어 있고 정신이 있나 (자거나 쓰러진 사람은 아무것도 못 느낀다) */
const npcAlert = (n: Npc) => n.key !== 'sleep' && n.downSince === undefined;

/**
 * viewer가 t를 알아채는가. 알아채면 방법, 못 알아채면 null.
 * 잠든 쪽은 아무것도 못 느낀다(canSee가 잠을 본다, 기척도 같다)
 */
export function senseOf(viewer: Npc | Foe, t: { x: number; y: number }): SenseHow | null {
  const d = cheb(viewer, t);
  if (d > MAX_SENSE) return null;
  if (canSee(viewer, t)) return 'sight';
  if (t === P && (hushed() || scentless(viewer))) return null;
  const asleep = 'kind' in viewer ? viewer.sleep > 0 : viewer.key === 'sleep';
  if (!asleep && d <= NEAR_SENSE && clearLine(viewer.x, viewer.y, t.x, t.y)) return 'near';
  return null;
}

/** 기억이 아직 살아 있나 */
export const remembers = (m: { until: number } | undefined, now = G.mins): boolean => !!m && now < m.until;

/** 주민 하나가 둘레 위험을 살핀다. 알아챈 것 가운데 사나운 것, 그다음 가까운 것을 기억한다 */
export function senseThreatsFor(n: Npc, foes: Foe[] = G.foes, now = G.mins): ThreatMemory | undefined {
  if (onTrip(n)) { delete n.threat; return undefined; }
  if (!npcAlert(n)) return n.threat;
  let best: { f: Foe; how: SenseHow; d: number; hostile: boolean } | null = null;
  for (const f of foes) {
    if (!isThreatFoe(f)) continue;
    const how = senseOf(n, f);
    if (!how) continue;
    const d = cheb(n, f);
    const hostile = !!(f.aggr || f.provoked);
    if (!best || (hostile && !best.hostile) || (hostile === best.hostile && d < best.d)) best = { f, how, d, hostile };
  }
  if (best) {
    n.threat = { kind: best.f.kind, name: best.f.name, hostile: best.hostile, x: best.f.x, y: best.f.y, at: now, until: now + MEMORY_MINS, how: best.how };
  } else if (n.threat && !remembers(n.threat, now)) {
    delete n.threat; // 잊었다
  }
  return n.threat;
}

/** 위험 하나가 둘레 사람(주민·주인공)을 살핀다. 가장 가까운 사람을 기억한다 */
export function sensePeopleFor(f: Foe, npcs: Npc[] = G.npcs, now = G.mins): PersonSighting | undefined {
  let best: { key: string; x: number; y: number; how: SenseHow; d: number } | null = null;
  const consider = (key: string, t: { x: number; y: number }) => {
    const how = senseOf(f, t);
    if (!how) return;
    const d = cheb(f, t);
    if (!best || d < best.d) best = { key, x: t.x, y: t.y, how, d };
  };
  if (!P.gone) consider('P', P);
  for (const n of npcs) if (!onTrip(n)) consider(`N:${n.id}`, n);
  if (best) {
    const b = best as { key: string; x: number; y: number; how: SenseHow };
    f.seen = { key: b.key, x: b.x, y: b.y, at: now, until: now + MEMORY_MINS, how: b.how };
  } else if (f.seen && !remembers(f.seen, now)) {
    delete f.seen;
  }
  return f.seen;
}

/** 세계 턴마다 한 번(world.ts): 모든 주민과 위험이 둘레를 살피고, 새로 알아챈 주민은 외친다 */
export function senseTurn() {
  const threats = G.foes.filter(isThreatFoe);
  const shouters: Npc[] = [];
  for (const n of G.npcs) {
    if (threats.length) {
      const before = n.threat;
      senseThreatsFor(n, threats);
      if (freshlySensed(before, n.threat, G.mins)) shouters.push(n);
    } else if (n.threat && !remembers(n.threat)) delete n.threat;
  }
  for (const s of shouters) shoutFrom(s);
  for (const f of threats) sensePeopleFor(f);
}

/** 고른 주민 카드에 쓰는 한 줄. 기억이 없으면 빈 말 */
export function threatLine(n: Npc, now = G.mins): string {
  const m = n.threat;
  if (!remembers(m, now)) return '';
  const ago = now - m!.at;
  const when = ago <= 2 ? '지금' : `${ago}분 전`;
  const what = `${m!.hostile ? '사나운 ' : ''}${m!.name}`;
  const sensed = m!.how === 'sight' ? `${J(what, '을', '를')} 봤다` : m!.how === 'told' ? `${J(what, '이', '가')} 있다는 외침을 들었다` : `${what}의 기척을 느꼈다`;
  return `경계: ${sensed} (${when}, ${cheb(n, m!)}칸 거리)`;
}

// ── 3단계: 소리쳐 알리기 ──
// 위험을 제 눈(또는 기척)으로 새로 알아챈 주민은 둘레에 외친다. SHOUT_RANGE칸 안, 같은 공간(둘 다 바깥이거나 같은 방)에서
// 깨어 있는 주민은 그 위험을 전해 들어(how 'told') 같은 자리를 기억한다. 전해 들은 사람은 다시 외치지 않는다(한 다리만).
// 사나운 위험을 보고 외친 고함은 주인공이 듣거나 보면 기록창에 남긴다(위험 하나당 SHOUT_LOG_GAP분에 한 번).

/** 외침이 닿는 거리 (가로·세로 큰 쪽) */
export const SHOUT_RANGE = 8;
/** 같은 위험을 두고 기록창에 고함을 다시 남기기까지 (분) */
const SHOUT_LOG_GAP = 30;
const HOSTILE_SHOUTS = ['안으로 들어가! 어서!', '저기 온다! 문 닫아!', '피해! 이쪽으로 오지 마!'];
const CALM_SHOUTS = ['저쪽에 뭐가 있어. 가까이 가지 마.', '조심해, 저기 뭔가 어슬렁거려.', '다들 붙잡아. 저쪽은 가지 마.'];

/** 둘이 같은 공간에 있나: 둘 다 바깥이거나 같은 건물 안 */
function sameSpace(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  const ia = indoor(a.x, a.y);
  if (ia !== indoor(b.x, b.y)) return false;
  return !ia || bidA[I(a.x, a.y)] === bidA[I(b.x, b.y)];
}

/** 이번 턴에 제 눈이나 기척으로 새로 알아챘나 (전에 몰랐거나, 전해 듣기만 했거나, 사나운지가 바뀌었다) */
function freshlySensed(before: ThreatMemory | undefined, after: ThreatMemory | undefined, now: number): boolean {
  if (!after || after.at !== now || after.how === 'told') return false;
  if (!before || !remembers(before, now) || before.how === 'told') return true;
  return before.hostile !== after.hostile;
}

/** 외친 사람 s의 기억을 둘레 주민에게 나눈다. 전해 들은 사람 수를 돌려준다 */
export function shoutFrom(s: Npc, npcs: Npc[] = G.npcs, now = G.mins): number {
  const m = s.threat;
  if (!m || !remembers(m, now)) return 0;
  let heard = 0;
  for (const o of npcs) {
    if (o === s || onTrip(o) || !npcAlert(o) || cheb(o, s) > SHOUT_RANGE || !sameSpace(o, s)) continue;
    const old = o.threat;
    const live = remembers(old, now);
    if (live && old!.at === now && old!.how !== 'told') continue; // 이번 턴에 제 눈으로 본 사람은 제 기억이 낫다
    if (live && old!.how !== 'told' && !(m.hostile && !old!.hostile)) continue; // 제 눈으로 본 기억은 더 무서운 소식만 덮는다
    if (live && old!.hostile && !m.hostile) continue; // 사나운 소식을 순한 소식으로 덮지 않는다
    o.threat = { ...m, at: now, until: now + MEMORY_MINS, how: 'told' };
    heard++;
  }
  // 외친 말 (말풍선). 문장은 hash01로 고른다
  if ((heard || m.hostile) && (!s.speech || s.speech.until < now)) {
    const lines = m.hostile ? HOSTILE_SHOUTS : CALM_SHOUTS;
    s.speech = { kind: 'alarm', text: lines[Math.floor(hash01(s.id, now, 4133) * lines.length)], until: now + 20, at: now };
  }
  if (m.hostile) logShout(s, m, now);
  return heard;
}

/** 사나운 위험을 본 고함을 주인공이 알면 기록창에 남긴다 */
function logShout(s: Npc, m: ThreatMemory, now: number) {
  const f = G.foes.find((o) => o.x === m.x && o.y === m.y && o.kind === m.kind);
  if (!f || (f.shoutedAt !== undefined && now - f.shoutedAt < SHOUT_LOG_GAP)) return;
  f.shoutedAt = now;
  const awareness = s.home === P.home ? 'seen' : awareOf(s.x, s.y, 'sound');
  if (awareness === 'seen') log(`${J(who(s), '이', '가')} 외친다. “${J(m.name, '이', '가')} 나왔다! 안으로 들어가!”`);
  else if (awareness === 'heard') log('어디선가 “안으로 들어가!” 하는 고함이 들린다.');
}
