// 소문 ⑤ 거짓 소문 드러내기.
// 주인공이 들은 부풀린 소문(VillageRumor.distortion 1·2)을 당사자나 처음 본 사람에게 물으면 아니라고 한다.
// 그 뒤로는 소문을 전해 준 사람에게 "누구에게 들었는지" 물어 toldBy 사슬을 한 사람씩 거슬러 오른다.
// 부풀린 사람(distortedBy)에 닿으면 기록이 남고, 그 소문이 마법사 사건 누명이면 미스터리 단서가 하나 생긴다(village/mystery.ts).
// 난수를 쓰지 않는다. 대사는 고정 문장이다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { ChoiceOption, Npc, VillageRumor } from '../core/types';
import { say } from '../ui/choice';
import { log } from '../ui/log';
import { addBond } from '../units/relations';
import { noteSlanderTraced } from './mystery';
import { rememberTracedSlander } from './debtMemory';

/** 거슬러 오르는 걸음 한도 (사슬이 꼬여도 끝나게) */
const MAX_HOPS = 12;

const npcById = (id: number | undefined) => (id === undefined ? undefined : G.npcs.find((n) => n.id === id));
const short = (t: string) => (t.length > 16 ? `${t.slice(0, 16)}…` : t);

/** 처음 본 사람: 남에게서 전해 듣지 않고 그 자리에서 안 사람. 부풀린 사람은 아니다 */
function isFirstWitness(r: VillageRumor, n: Npc): boolean {
  return r.heardBy.includes(n.id) && r.toldBy?.[n.id] === undefined && n.id !== r.distortedBy && n.id !== r.actorId;
}

/** 이 사람이 이 소문에 아니라고 할 수 있나 */
export function canRefute(r: VillageRumor, n: Npc): boolean {
  if (!r.playerHeard || r.distortion < 1 || r.refuted || n.id === r.distortedBy) return false;
  return n.id === r.actorId || isFirstWitness(r, n);
}

function refuteLine(r: VillageRumor, n: Npc): string {
  if (n.id === r.actorId) {
    return r.distortion >= 2 ? '그런 일 없어. 누가 그런 소리를 하고 다녀?' : '일이 있긴 했지. 그런데 그렇게 커질 일은 아니야.';
  }
  return '내가 그 자리에 있었어. 그렇게까지는 아니었다.';
}

/** 당사자나 처음 본 사람이 아니라고 한다. 소문을 전해 준 사람이 있으면 그 사람부터 거슬러 오를 수 있다 */
export function refuteRumor(r: VillageRumor, n: Npc): string {
  const line = refuteLine(r, n);
  r.refuted = { by: n.id, day: dayOf() };
  const from = r.playerHeard?.from;
  // 안내판·[목표]처럼 사람에게서 듣지 않았으면 거슬러 오를 사람이 없다
  r.playerTrace = { ask: from, hops: 0, deadEnd: from === undefined };
  addBond(n, 2); // 제 말을 들어 준 것을 고마워한다
  log(`소문 · ${J(n.name, '은', '는')} 아니라고 했다: “${line}”`, 'rumor');
  const asker = npcById(r.playerTrace.ask);
  if (asker && !r.playerTrace.deadEnd) log(`소문 · 누가 부풀렸는지 알려면 ${asker.name}에게 누구에게 들었는지 물어보자.`, 'rumor');
  return line;
}

/** 소문을 전해 준 사람에게 누구에게 들었는지 묻는다. 한 번에 한 사람씩 거슬러 오른다 */
export function traceRumorStep(r: VillageRumor, n: Npc): string {
  const tr = (r.playerTrace ??= { hops: 0 });
  tr.hops++;
  if (n.id === r.distortedBy) {
    tr.found = n.id;
    tr.ask = undefined;
    addBond(n, -3);
    log(`소문 · 부풀린 사람은 ${J(n.name, '이었다', '였다')}.`, 'rumor');
    rememberTracedSlander(r, n);
    noteSlanderTraced(r, n);
    return '…내가 좀 보탰는지도 모르지. 다들 그렇게 말하던걸.';
  }
  const srcId = r.toldBy?.[n.id];
  const src = npcById(srcId);
  if (src && tr.hops < MAX_HOPS) {
    tr.ask = src.id;
    log(`소문 · ${J(n.name, '은', '는')} ${src.name}에게 들었다고 했다.`, 'rumor');
    return `${src.name}에게 들었어.`;
  }
  tr.deadEnd = true;
  tr.ask = undefined;
  if (srcId !== undefined) {
    log(`소문 · ${J(n.name, '이', '가')} 들었다는 사람은 이제 마을에 없다. 더 거슬러 오를 수 없다.`, 'rumor');
    return '들은 건 맞는데, 그 사람은 이제 마을에 없어.';
  }
  if (r.heardBy.includes(n.id)) {
    log(`소문 · ${J(n.name, '은', '는')} 직접 봤지만 그렇게 말하지는 않았다고 했다.`, 'rumor');
    return '내가 직접 본 거야. 그런데 나는 그렇게 말하지 않았어.';
  }
  log(`소문 · ${J(n.name, '은', '는')} 어디서 들었는지 기억하지 못했다.`, 'rumor');
  return '글쎄, 어디서 들었더라. 기억이 안 나.';
}

/** 일반 대화 선택지 (player/actions.ts openNormalTalk). 가장 최근 소문 하나씩만 보인다 */
export function rumorTruthOptions(n: Npc): ChoiceOption[] {
  const opts: ChoiceOption[] = [];
  const refutable = G.rumorFeed.filter((r) => canRefute(r, n)).at(-1);
  if (refutable) {
    opts.push({
      label: `들은 소문이 사실인지 묻는다: “${short(refutable.t)}”`,
      fn: () => say(n, `“${refuteRumor(refutable, n)}”`),
    });
  }
  const traceable = G.rumorFeed
    .filter((r) => r.refuted && r.playerTrace?.ask === n.id && !r.playerTrace.found && !r.playerTrace.deadEnd)
    .at(-1);
  if (traceable) {
    opts.push({
      label: `그 소문을 누구에게 들었는지 묻는다: “${short(traceable.t)}”`,
      fn: () => say(n, `“${traceRumorStep(traceable, n)}”`),
    });
  }
  return opts;
}
