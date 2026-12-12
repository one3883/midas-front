// 알아차림 층: 주민이 위험(뒤틀린 자·들개·도적·사나운 짐승)을, 위험이 사람을 알아채고 잠깐 기억한다.
//
// 알아채는 길은 둘이다.
//   눈으로 본다(sight): units/awareness.ts canSee. 바라보는 쪽 앞쪽 반, 시야 칸 안, 벽에 가리지 않을 때
//   기척을 느낀다(near): NEAR_SENSE칸 안이면 등 뒤라도 안다. 숨소리·발소리·갑옷 긁히는 소리. 벽 너머는 못 느낀다
// 알아챈 것은 MEMORY_MINS분 동안 기억하고(Npc.threat, Foe.seen), 다시 알아채면 자리와 시각을 새로 적는다.
//
// 1단계는 기억만 한다. 주민·적의 행동은 아직 이 기억을 읽지 않는다(2단계에서 주민 반응, 4단계에서 적 추적이 읽는다).
// 난수를 쓰지 않는다. 같은 판이면 같은 답이 나온다. 그리기 함수에서 부르지 않고 세계 턴(world.ts)에서만 부른다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Foe, Npc, PersonSighting, SenseHow, ThreatMemory } from '../core/types';
import { clearLine } from '../map/path';
import { P } from '../player/player';
import { canSee } from './awareness';

/** 이만큼(가로·세로 큰 쪽) 가까우면 등 뒤라도 기척으로 안다 */
export const NEAR_SENSE = 2;
/** 알아챈 것을 기억하는 시간(분). 1턴 = 2분이라 30턴 */
export const MEMORY_MINS = 60;
/** 이보다 멀면 따져 보지도 않는다 (가장 넓은 시야보다 넉넉히) */
const MAX_SENSE = 14;

/** 주민이 위험으로 알아챌 적인가. 숨어 사는 것·따라오는 것·호수 생물·순한 들짐승은 뺀다 */
export function isThreatFoe(f: Foe): boolean {
  if (f.aquatic || f.follow || f.settled || f.hidden) return false;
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
  const asleep = 'kind' in viewer ? viewer.sleep > 0 : viewer.key === 'sleep';
  if (!asleep && d <= NEAR_SENSE && clearLine(viewer.x, viewer.y, t.x, t.y)) return 'near';
  return null;
}

/** 기억이 아직 살아 있나 */
export const remembers = (m: { until: number } | undefined, now = G.mins): boolean => !!m && now < m.until;

/** 주민 하나가 둘레 위험을 살핀다. 알아챈 것 가운데 사나운 것, 그다음 가까운 것을 기억한다 */
export function senseThreatsFor(n: Npc, foes: Foe[] = G.foes, now = G.mins): ThreatMemory | undefined {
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
  for (const n of npcs) consider(`N:${n.id}`, n);
  if (best) {
    const b = best as { key: string; x: number; y: number; how: SenseHow };
    f.seen = { key: b.key, x: b.x, y: b.y, at: now, until: now + MEMORY_MINS, how: b.how };
  } else if (f.seen && !remembers(f.seen, now)) {
    delete f.seen;
  }
  return f.seen;
}

/** 세계 턴마다 한 번(world.ts): 모든 주민과 위험이 둘레를 살핀다 */
export function senseTurn() {
  const threats = G.foes.filter(isThreatFoe);
  for (const n of G.npcs) {
    if (threats.length) senseThreatsFor(n, threats);
    else if (n.threat && !remembers(n.threat)) delete n.threat;
  }
  for (const f of threats) sensePeopleFor(f);
}

/** 고른 주민 카드에 쓰는 한 줄. 기억이 없으면 빈 말 */
export function threatLine(n: Npc, now = G.mins): string {
  const m = n.threat;
  if (!remembers(m, now)) return '';
  const ago = now - m!.at;
  const when = ago <= 2 ? '지금' : `${ago}분 전`;
  const what = `${m!.hostile ? '사나운 ' : ''}${m!.name}`;
  const sensed = m!.how === 'sight' ? `${J(what, '을', '를')} 봤다` : `${what}의 기척을 느꼈다`;
  return `경계: ${sensed} (${when}, ${cheb(n, m!)}칸 거리)`;
}
