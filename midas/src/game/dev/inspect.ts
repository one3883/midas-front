// 개발자 보기: 주민 한 사람의 속과 연대기 전체를 글로 만든다 (docs/emergent-story.md "개발자 보기").
// 플레이어 화면의 "주인공이 아는 것만" 원칙과 상관없이 모두 보여 준다. 개발 서버의 창(ui/devView.ts)과
// 시뮬의 --dump(scripts/village-sim.ts)가 같은 글을 쓴다.
// 읽기만 한다. 상태를 바꾸거나 난수를 부르지 않는다(체크리스트 1·5).

import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { ChronicleEntry, Npc, Thought } from '../core/types';
import { P } from '../player/player';
import { COMBAT_ALLY_DEBT } from '../combat/combat';
import { feelOf, NO_TARGET, PLAYER_ID, thoughtStrength, thoughtsAbout } from '../units/thoughts';
import { houseName } from '../village/economy';
import { REPAY_THRESHOLD } from '../village/repay';
import { APOLOGY_THRESHOLD, REFUSE_APOLOGY, REVENGE_FEAR, REVENGE_THRESHOLD } from '../village/socialDrama';
import { chronicleById } from '../village/chronicleStore';

const r = (v: number) => Math.round(v);
const nameOf = (id: number) => (id === PLAYER_ID ? `주인공(${P.name || '너'})` : id === NO_TARGET ? '(상대 없음)' : G.npcs.find((m) => m.id === id)?.name ?? `#${id}(없음)`);

/** 연대기 줄을 주인공이 아는지: 봄·들음·소리만·모름 */
export function knownMark(e: ChronicleEntry): string {
  if (e.playerWitnessed) return '봄';
  if (e.playerHeard) return '들음';
  if (e.playerNoise !== undefined) return '소리만';
  return '모름';
}

const entryLine = (e: ChronicleEntry) => `#${e.id} ${e.day}일 [${e.kind}·${knownMark(e)}]${e.causeId !== undefined ? ` ←#${e.causeId}` : ''} ${e.text}`;

function thoughtLine(t: Thought, day: number): string {
  const cause = chronicleById(t.causeId);
  const src = t.causeId === undefined ? '' : cause ? ` ←#${cause.id} ${cause.text.slice(0, 24)}` : ` ←#${t.causeId}(밀려남)`;
  return `  ${t.kind}·${feelOf(t)}${t.etched ? '·새김' : ''} → ${nameOf(t.targetId)}: ${r(thoughtStrength(t, day))} (처음 ${t.strength}, ${t.expires - day}일 남음)${src}`;
}

/** 상대 하나에 대한 합과, 행동 문턱에 닿았는지 */
function feelingLine(n: Npc, targetId: number, day: number): string {
  const f = thoughtsAbout(n.thoughts ?? [], targetId, day);
  const marks: string[] = [];
  if (f.sum <= REVENGE_THRESHOLD) marks.push(f.fear < REVENGE_FEAR ? `앙갚음 문턱 넘음(합 ≤ ${REVENGE_THRESHOLD})` : `앙갚음 문턱 넘었지만 겁 ${r(f.fear)} ≥ ${REVENGE_FEAR}`);
  else marks.push(`앙갚음까지 ${r(f.sum - REVENGE_THRESHOLD)}`);
  if (f.sum <= REVENGE_THRESHOLD || f.fear >= REVENGE_FEAR) marks.push('마주치면 비켜 감');
  if (f.sum < REFUSE_APOLOGY) marks.push(`사과 받으면 거절(합 < ${REFUSE_APOLOGY})`);
  if (f.remorse > 0 && f.owe >= APOLOGY_THRESHOLD) marks.push(`사과·보답 후보(빚 ≥ ${APOLOGY_THRESHOLD})`);
  if (f.owe >= REPAY_THRESHOLD && f.owe + f.sum >= 0) marks.push(`보답 후보(빚 ≥ ${REPAY_THRESHOLD})`);
  if (targetId === PLAYER_ID && f.owe >= COMBAT_ALLY_DEBT && f.owe + f.sum >= COMBAT_ALLY_DEBT) marks.push(`주인공 싸움에 낌(빚 ≥ ${COMBAT_ALLY_DEBT})`);
  return `  ${nameOf(targetId)}: 합 ${r(f.sum)} · 겁 ${r(f.fear)} · 뉘우침 ${r(f.remorse)} · 받은 도움 ${r(f.helped)} · 빚 ${r(f.owe)} | ${marks.join(' · ')}`;
}

/** 주민 한 사람의 속 (줄 목록) */
export function inspectNpc(n: Npc, day = dayOf()): string[] {
  const out: string[] = [];
  out.push(`${n.name} · ${n.job} · ${n.home ? houseName(n.home) : '집 없음'} · 지금 ${n.key}${n.label ? ` (${n.label})` : ''}`);
  out.push(`성향: ${Object.entries(n.tr).map(([k, v]) => `${k} ${r(v)}`).join(' · ')}`);
  // 겪은 일로 옮겨 간 성향 (units/traitShift.ts, 다음 단계 6)
  for (const s of n.shifts ?? []) out.push(`  달라짐 ${s.day}일 ${s.trait} ${r(s.from)}→${r(s.to)} (${s.feel}${s.causeId === undefined ? '' : ` ←#${s.causeId}`}, 처음 ${r(n.trBase?.[s.trait] ?? s.from)})`);
  const flags = [
    `주인공과 인연 ${r(n.bond ?? 0)}`,
    `트라우마 ${r(n.trauma ?? 0)}`,
    `싸움 긴장 ${r(n.tension ?? 0)}`,
    n.injuredUntil !== undefined && G.mins < n.injuredUntil ? `부상 ${Math.ceil((n.injuredUntil - G.mins) / 60)}시간 남음` : '',
    n.bandageUntil !== undefined && G.mins < n.bandageUntil ? `붕대 ${Math.ceil((n.bandageUntil - G.mins) / 60)}시간 남음` : '',
    (n.scaredUntil ?? 0) > G.mins ? '겁먹음' : '',
    n.attitude ? `태도 ${n.attitude}` : '',
  ].filter(Boolean);
  out.push(flags.join(' · '));
  if (n.home) out.push(`집: 금고 ${n.home.money}닢 · 굶은 날 ${n.home.hunger}${n.home.noStone ? ' · 보온석 없음' : ''}`);
  if (n.want) out.push(`바라는 것: ${n.want.kind}${n.want.who !== undefined ? ` → ${nameOf(n.want.who)}` : ''} · ${n.want.since}일부터 · 모은 돈 ${n.purse ?? 0}닢`);
  const thoughts = (n.thoughts ?? []).slice().sort((a, b) => Math.abs(thoughtStrength(b, day)) - Math.abs(thoughtStrength(a, day)));
  out.push(`기억 ${thoughts.length}개`);
  for (const t of thoughts) out.push(thoughtLine(t, day));
  const targets = [...new Set(thoughts.map((t) => t.targetId))].filter((id) => id !== NO_TARGET);
  if (targets.length) out.push('상대별 합');
  for (const id of targets) out.push(feelingLine(n, id, day));
  const ties = n.life?.ties ?? [];
  if (ties.length) out.push(`인연: ${ties.map((t) => `${t.kind} ${t.name}`).join(' · ')}`);
  const mine = G.chronicle.filter((e) => e.who.includes(n.id)).slice(-5);
  if (mine.length) out.push('얽힌 최근 연대기');
  for (const e of mine) out.push(`  ${entryLine(e)}`);
  return out;
}

/** 연대기 전체 (최근 것부터). 주인공이 아는지 함께 적는다 */
export function inspectChronicle(limit = 60): string[] {
  const all = G.chronicle;
  const counts = { 봄: 0, 들음: 0, 소리만: 0, 모름: 0 } as Record<string, number>;
  for (const e of all) counts[knownMark(e)]++;
  const head = `연대기 ${all.length}줄 · 봄 ${counts['봄']} · 들음 ${counts['들음']} · 소리만 ${counts['소리만']} · 모름 ${counts['모름']}`;
  return [head, ...all.slice(-limit).reverse().map(entryLine)];
}

/** 연대기 줄 하나에서 원인 쪽으로 사슬을 따라간다 */
export function inspectChain(id: number): string[] {
  const out: string[] = [];
  let e = chronicleById(id);
  for (let guard = 0; e && guard < 20; guard++) {
    out.push(entryLine(e));
    const causeId = e.causeId;
    e = chronicleById(causeId);
  }
  return out;
}
