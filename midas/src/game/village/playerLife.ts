// 주인공 한 사람의 인생 연대기 (docs/emergent-story.md "인생 연대기").
//
// 마을 연대기(village/chronicle.ts)가 마을의 기록이라면, 이것은 주인공이 살아온 날들이다. 두 곳을 합쳐 보여 준다.
//   ① 마을 연대기 가운데 주인공이나 주인공 집이 얽힌 줄 (도와준 일, 보답, 신고 …). 새로 남기지 않고 그대로 읽는다.
//   ② 거기 없는 주인공만의 일(심판, 잃은 몸, 돌려보낸 이웃, 싸움, 집 공사, 끝)은 G.playerLife에 한 줄씩 남긴다.
// 몸·처지의 변화는 난 자리마다 적지 않고, 매 턴 지금 상태를 이미 적은 것과 견주어 한 번만 적는다(stepPlayerLife).
// 그 뒤에 생긴 일은 연대기의 원인(causeId)이 실제로 이어진 줄만, 주인공이 이름째 아는 만큼만 붙인다.
// 난수를 쓰지 않는다. 세계의 행동은 이 기록을 읽지 않는다(보는 기록일 뿐이다).

import { fill } from '../core/korean';
import { G } from '../core/state';
import { calOf, dayOf, JDAY } from '../core/time';
import type { ChronicleEntry, LifeMoment } from '../core/types';
import { P } from '../player/player';
import { lostParts } from '../units/body';
import { PLAYER_ID } from '../units/thoughts';
import { allChronicle, chronicleById } from './chronicleStore';
import { entryText, knowsByName, ownEvent } from './chronicleText';

/** 한도. 넘치면 되풀이되는 작은 일(돌려보냄·싸움)부터 오래된 순으로 덜어 낸다 */
export const LIFE_LIMIT = 400;
const MINOR = new Set<LifeMoment['kind']>(['refuse', 'fight']);
/** 한 일 아래 붙이는 남의 뒷일 수 (주인공이 얽힌 뒷일은 모두 붙인다) */
const MAX_AFTER = 3;

/** 주인공의 일을 한 줄 남긴다. key가 같은 일은 평생 한 번, key가 없으면 같은 날 같은 글만 막는다 */
export function addLifeMoment(m: Omit<LifeMoment, 'day'> & { day?: number }) {
  if (P.gone && m.kind !== 'end') return;
  const day = m.day ?? dayOf();
  if (G.playerLife.some((o) => (m.key ? o.key === m.key : !o.key && o.day === day && o.text === m.text && o.ref === m.ref))) return;
  G.playerLife.push({ ...m, day });
  if (G.playerLife.length <= LIFE_LIMIT) return;
  const drop = G.playerLife.findIndex((o) => MINOR.has(o.kind) && !o.key);
  G.playerLife.splice(drop >= 0 ? drop : 0, 1);
}

/** 지금 몸과 처지에서 읽히는, 평생 한 번씩 적을 일들 */
function currentMoments(): (Omit<LifeMoment, 'day'> & { key: string; day?: number })[] {
  const out: ReturnType<typeof currentMoments> = [];
  if (P.mat && (P.res || dayOf() > JDAY)) {
    out.push({
      key: 'judge', kind: 'self', day: JDAY,
      text: P.hiddenMat && !P.revealed ? '머리카락 심판을 받았다. 심판관은 알아보지 못하고 쓸모없음이라 적었다.' : fill('머리카락 심판을 받았다. 재질은 {mat:이었다/였다}.', { mat: P.mat }),
    });
  }
  if (P.revealed && P.mat) out.push({ key: 'revealed', kind: 'self', text: fill('심판관이 몰랐던 재질이 드러났다. {mat:이었다/였다}.', { mat: P.mat }) });
  if (P.registered) out.push({ key: 'gold', kind: 'self', text: '금광인으로 등록되었다.' });
  if (P.stage >= 2) out.push({ key: 'stage2', kind: 'self', text: '중앙주 연방 기관에서 2단계를 익히고 돌아왔다.' });
  for (const part of lostParts(P.body)) if (part !== '머리' && part !== '몸통') out.push({ key: `lost:${part}`, kind: 'body', text: fill('{part:을/를} 잃었다.', { part }) });
  if (P.arm) out.push({ key: `arm:${P.arm.name}`, kind: 'body', text: fill('잘린 오른팔 자리에 뒤틀린 {name:이/가} 묶였다.', { name: P.arm.name }) });
  const turns = G.playerLife.filter((m) => m.key?.startsWith('twist:')).length; // 홀수면 지금 뒤틀린 채로 적혀 있다
  if ((P.form === 'twisted') !== (turns % 2 === 1)) out.push({ key: `twist:${turns}`, kind: 'body', text: P.form === 'twisted' ? '몸이 뒤틀렸다.' : '사람의 몸으로 돌아왔다.' });
  if (P.story === 'ch6') out.push({ key: 'hiding', kind: 'self', text: '성 안 초가에 혼자 남아 숨어 살기 시작했다.' });
  if (P.story === 'main') out.push({ key: 'main', kind: 'self', text: '스무 살이 되었다. 숨어 지내던 날이 끝났다.' });
  if (P.partnerId !== undefined) {
    const n = G.npcs.find((o) => o.id === P.partnerId);
    if (n) out.push({ key: `partner:${n.id}`, kind: 'bond', text: fill('{name:과/와} 연인이 되었다.', { name: n.name }) });
  }
  return out;
}

/** 매 턴 (world.ts), 그리고 숨이 멎는 순간(ui/endings.ts): 새로 달라진 몸과 처지를 적는다 */
export function stepPlayerLife() {
  for (const m of currentMoments()) addLifeMoment(m);
}

/** 이 기록이 생기기 전의 저장: 언제였는지 모르는 옛일은 글 없이 적어, 오늘 일로 잘못 적히지 않게 한다 (save.ts) */
export function baselinePlayerLife() {
  for (const m of currentMoments()) addLifeMoment(m.day === undefined ? { ...m, text: '' } : m);
}

const own = (e: ChronicleEntry) => ownEvent(e) || /너와 싸우다|\(너\)/.test(e.vars?.cause ?? '');
const daysAfter = (n: number) => (n <= 0 ? '같은 날' : n === 1 ? '이튿날' : `${n}일 뒤`);

/** 인생 연대기의 줄들 (오래된 것부터, 계절마다 머리말). 상태를 바꾸지 않는다 */
export function lifeLines(): string[] {
  const all = allChronicle();
  const children = new Map<number, ChronicleEntry[]>();
  for (const e of all) if (e.causeId !== undefined) children.set(e.causeId, [...(children.get(e.causeId) ?? []), e]);

  interface Row { day: number; order: number; text: string; from?: number; since: number; same?: string }
  const rows: Row[] = [];
  G.playerLife.forEach((m, i) => {
    const e = chronicleById(m.ref);
    const text = m.ref === undefined ? m.text : e && knowsByName(e) ? entryText(e) : '';
    if (text) rows.push({ day: m.day, order: i, text, from: m.ref ?? m.causeId, since: m.since ?? 0 });
  });
  const referred = new Set(G.playerLife.map((m) => m.ref));
  for (const e of all) {
    if (!own(e) || referred.has(e.id)) continue;
    // 같은 계절에 같은 사람에게 되풀이한 도움은 한 줄로 모은다
    const target = e.roles?.actor === PLAYER_ID ? e.roles.target : undefined;
    const c = calOf(e.day);
    rows.push({ day: e.day, order: LIFE_LIMIT + e.id, text: entryText(e), from: e.id, since: 0, same: target !== undefined && e.tpl ? `${c.year}:${c.month}:${e.tpl}:${target}` : undefined });
  }
  rows.sort((a, b) => a.day - b.day || a.order - b.order);

  const used = new Set<number>();
  const blocks: { day: number; text: string; after: string[]; times: number }[] = [];
  const bySame = new Map<string, (typeof blocks)[number]>();
  for (const r of rows) {
    const self = r.order >= LIFE_LIMIT ? r.from : undefined;
    if (self !== undefined && used.has(self)) continue; // 앞의 일 아래에 뒷일로 이미 붙었다
    if (self !== undefined) used.add(self);
    // 이 일에서 원인으로 이어진 뒷일. 돌려보낸 일은 그 청의 원인(굶주림 등)에서 그 뒤에 이어진 줄을 본다
    const first = r.same ? bySame.get(r.same) : undefined;
    const base = first?.day ?? r.day;
    const after: string[] = [];
    let others = 0;
    const queue = r.from === undefined ? [] : [r.from];
    for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
      for (const e of children.get(id) ?? []) {
        if (used.has(e.id) || e.id < r.since || referred.has(e.id) || !knowsByName(e)) continue;
        if (!own(e) && ++others > MAX_AFTER) continue;
        used.add(e.id);
        queue.push(e.id);
        after.push(`  → ${daysAfter(e.day - base)}, ${entryText(e)}`);
      }
    }
    if (first) {
      first.times++;
      first.after.push(...after);
      continue;
    }
    const block = { day: r.day, text: r.text, after, times: 1 };
    blocks.push(block);
    if (r.same) bySame.set(r.same, block);
  }

  const out: string[] = [];
  let season = '';
  for (const b of blocks) {
    const c = calOf(b.day);
    const head = `[미다스 ${c.year}년 ${c.season}]`;
    if (head !== season) out.push(...(season ? [''] : []), head);
    season = head;
    out.push(`${c.day}일  ${b.text}${b.times > 1 ? ` (이 계절에 ${b.times}번)` : ''}`, ...b.after);
  }
  return out.length ? out : ['아직 적을 만한 일이 없다.'];
}
