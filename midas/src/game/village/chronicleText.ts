// 사건 구조화 (다음 단계 3): 연대기 한 줄은 문장이 아니라 자료다.
// 종류(kind) + 역할별 사람(roles) + 장소(place) + 원인(causeId)을 남기고, 문장은 볼 때 틀(tpl)에 끼운다.
// 같은 사건도 주인공이 아는 만큼 다르게 보인다: 보거나 전해 들은 일은 이름까지, 소리만 들은 일은 이름 없이, 모르는 일은 안 보인다.
// 남겨 둔 text는 옛 저장과 틀이 없는 종류, 그리고 이름을 찾을 수 없는 사람(지도에서 빠진 사람)을 위한 그때의 문장이다.
// 난수를 쓰지 않는다. 그리기 쪽에서 불려도 상태를 바꾸지 않는다.

import { fill } from '../core/korean';
import { G } from '../core/state';
import type { ChronicleEntry } from '../core/types';
import { B } from '../map/map';
import { P } from '../player/player';
import { observing } from '../ui/observe';
import { PLAYER_ID } from '../units/thoughts';

/**
 * 틀 이름 → [이름이 보이는 문장, 소리만 들은 문장]. 빈칸은 {actor}·{target}·{mediator}·{place}이고 조사는 {actor:이/가} 꼴로 맞춘다.
 * 이름이 보이는 문장은 그동안 연대기에 남기던 문장 그대로다. 소리만 들은 문장이 없으면 소리만 들은 일도 보이지 않는다.
 */
export const CHRONICLE_TEMPLATES: Record<string, readonly [named: string, heard?: string]> = {
  brawl: ['{place}에서 {actor:과/와} {target} 사이에 몸싸움이 났다.', '[임시] {place} 쪽에서 누군가 몸싸움을 벌이는 소리가 났다.'],
  injury: ['몸싸움 끝에 {actor:이/가} 다쳐 이틀 동안 일손을 놓았다.'],
  revenge: ['{actor:이/가} 묵은 원한으로 {place}에서 {target:을/를} 찾아갔다.'],
  fightApology: ['{actor} 쪽의 사과를 {target} 쪽에서 받아들였다.'],
  fightApologyRejected: ['{actor} 쪽이 내민 사과를 {target} 쪽에서 물리쳤다.'],
  rumorApology: ['{actor:이/가} 부풀린 소문을 {target}에게 사과했다.'],
  reconcile: ['{mediator}의 주선으로 {actor:과/와} {target:이/가} 원한을 풀었다.'],
  reconcileUneasy: ['{mediator}의 주선으로 {actor:과/와} {target:이/가} 마주 앉았지만 앙금은 남았다.'],
};

/** 역할 사람의 지금 이름. 주인공은 주인공 이름, 지도에서 빠진 사람은 undefined (그때의 text로 돌아간다) */
function nameOf(id: number | undefined): string | undefined {
  if (id === undefined) return undefined;
  if (id === PLAYER_ID) return P.name;
  return G.npcs.find((n) => n.id === id)?.name;
}

/** 이름이 보이는 문장. 틀이 없거나 역할 이름을 못 찾으면 남겨 둔 text */
export function entryText(e: ChronicleEntry): string {
  const tpl = e.tpl && CHRONICLE_TEMPLATES[e.tpl]?.[0];
  if (!tpl || !e.roles) return e.text;
  const vars: Record<string, string | undefined> = { place: e.place };
  for (const [role, id] of Object.entries(e.roles)) {
    const name = nameOf(id);
    if (name === undefined) return e.text;
    vars[role] = name;
  }
  return fill(tpl, vars);
}

/** 소리만 들은 문장. 틀에 없으면 undefined */
function heardText(e: ChronicleEntry): string | undefined {
  const tpl = e.tpl && CHRONICLE_TEMPLATES[e.tpl]?.[1];
  return tpl ? fill(tpl, { place: e.place ?? '' }) : undefined;
}

/** 주인공 본인이나 주인공 집이 얽힌 일 (늘 아는 일, AGENTS.md 체크리스트 3의 예외) */
function ownEvent(e: ChronicleEntry): boolean {
  if (e.who.includes(PLAYER_ID) || Object.values(e.roles ?? {}).includes(PLAYER_ID)) return true;
  return !!P.home && e.houses.includes(B.indexOf(P.home));
}

/**
 * 주인공(플레이어 화면)에게 이 일이 어떻게 보이나. undefined면 보이지 않는다.
 * 관찰 모드에서는 전부 이름째 보인다.
 */
export function playerEntryText(e: ChronicleEntry): string | undefined {
  if (observing() || e.playerWitnessed || e.playerHeard || ownEvent(e)) return entryText(e);
  if (e.playerNoise !== undefined) return heardText(e);
  return undefined;
}
