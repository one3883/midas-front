// 사건 구조화 (다음 단계 3): 연대기 한 줄은 문장이 아니라 자료다.
// 종류(kind) + 역할별 사람(roles) + 장소(place) + 원인(causeId)을 남기고, 문장은 볼 때 틀(tpl)에 끼운다.
// 같은 사건도 주인공이 아는 만큼 다르게 보인다: 보거나 전해 들은 일은 이름까지, 소리만 들은 일은 이름 없이, 모르는 일은 안 보인다.
// 남겨 둔 text는 옛 저장과 틀이 없는 종류, 그리고 이름을 찾을 수 없는 사람(지도에서 빠진 사람)을 위한 그때의 문장이다.
// 난수를 쓰지 않는다. 그리기 쪽에서 불려도 상태를 바꾸지 않는다.

import { fill } from '../core/korean';
import { G } from '../core/state';
import type { ChronicleEntry, Npc } from '../core/types';
import { B, parentsH } from '../map/map';
import { P } from '../player/player';
import { observing } from '../ui/observe';
import { PLAYER_ID } from '../units/thoughts';

/**
 * 틀 이름 → [이름이 보이는 문장, 소리만 들은 문장]. 사람 빈칸은 역할({actor}·{target}·{mediator}·{partner}),
 * 그 밖의 빈칸은 {place}와 vars(집 이름·물건·직업 등)이고, 조사는 {actor:이/가} 꼴로 맞춘다.
 * 이름이 보이는 문장은 그동안 연대기에 남기던 문장 그대로다. 소리만 들은 문장이 없으면 소리만 들은 일도 보이지 않는다.
 */
export const CHRONICLE_TEMPLATES: Record<string, readonly [named: string, heard?: string]> = {
  brawl: ['{place}에서 {actor:과/와} {target} 사이에 몸싸움이 났다.', '{place} 쪽에서 누군가 치고받는 소리가 났다.'],
  injury: ['몸싸움 끝에 {actor:이/가} 다쳐 이틀 동안 일손을 놓았다.'],
  revenge: ['{actor:이/가} 묵은 원한으로 {place}에서 {target:을/를} 찾아갔다.'],
  fightApology: ['{actor} 쪽의 사과를 {target} 쪽에서 받아들였다.'],
  fightApologyRejected: ['{actor} 쪽이 내민 사과를 {target} 쪽에서 물리쳤다.'],
  rumorApology: ['{actor:이/가} 부풀린 소문을 {target}에게 사과했다.'],
  reconcile: ['{mediator}의 주선으로 {actor:과/와} {target:이/가} 원한을 풀었다.'],
  reconcileUneasy: ['{mediator}의 주선으로 {actor:과/와} {target:이/가} 마주 앉았지만 앙금은 남았다.'],
  feud: ['{actorHouse:과/와} {targetHouse:이/가} 원수 집안이 되었다.'],
  breakup: ['{actor:이/가} {target}에게 시비를 건 일로 {partner:과/와} 헤어졌다.'],
  rampage: ['{actor:이/가} 쌓인 울분을 못 참고 {where}에서 난동을 부렸다.', '{room} 쪽에서 무언가 깨지고 부서지는 소리가 났다.'],
  // 도움과 보답
  repayCombat: ['{actor} 쪽에서 싸움에 나서 오래된 마음의 빚을 갚았다.'],
  repayGive: ['{actor} 쪽에서 {target}에게 보답으로 {item} 한 몫을 건넸다.'],
  repayStored: ['{actor} 쪽에서 {target} 집 문 앞에 보답으로 {item} 한 몫을 두고 갔다.'],
  neighborAid: ['{actor} 집에서 살림이 기운 {target}네에 {item} 한 몫을 보탰다.'],
  doctorAid: ['의원 {actor} 편에서 {target}의 치료비 부담을 덜어 주었다.'],
  playerStone: ['{actor} 편에서 {target}네 겨울 보온석 값을 대신 치러 주었다.'],
  playerMoneyLoss: ['{actor} 편에서 도둑맞은 {target}네에 20닢을 보태 주었다.'],
  playerMoneyHunger: ['{actor} 편에서 굶주린 {target}네에 20닢을 건네 급한 불을 껐다.'],
  playerInjuryFee: ['{actor:이/가} 몸싸움에서 다친 {target}의 치료비를 대신 치렀다.'],
  playerFood: ['{actor}에게서 받은 {item} 덕분에 {target}네가 하루 끼니를 이었다.'],
  roadAid: ['{actor}이(가) 길 밖에서 다친 {job} {target:을/를} 도와주었다.'],
  // 집 형편
  noStone: ['{house} 집이 보온석 값을 못 내 냉골에서 밤을 났다.'],
  hunger: ['{house} 집 곳간이 비어 식구들이 끼니를 굶었다.'],
  stoneHand: ['{actor:이/가} 식구를 먹이려고 왼손을 돌로 굳혀 강꾼이 되었다.'],
  armTraded: ['{actor:이/가} 식구를 먹이려고 {mat:으로/로} 굳힌 왼팔을 잘라 {price}닢에 팔았다.'],
  armSold: ['{actor:이/가} 식구를 먹이려고 {mat:으로/로} 굳힌 왼팔을 잘라 40닢에 팔았다.'],
  // 도둑질과 고발
  theft: ['{actor:이/가} 도둑질하다 붙잡혔다.', '밤중에 멀리서 고함과 다급한 발소리가 났다.'],
  theftAt: ['{actor:이/가} {house} 집에서 도둑질하다 붙잡혔다.', '밤중에 멀리서 고함과 다급한 발소리가 났다.'],
  theftLoss: ['밤사이 {house} 집({building})에서 훔쳐 간 흔적이 남았다.'],
  theftCaught: ['{actor}이(가) 한밤중 도둑질하던 {target:을/를} 경비대에 넘겼다.'],
  revengeStopped: ['{actor}이(가) 한밤중 앙갚음에 나서던 {target:을/를} 경비대에 넘겼다.'],
  report: ['{house}의 {what} 일이 경비 초소에 알려졌다.'],
  // 몸과 목숨
  death: ['{job} {actor:이/가} {cause} 죽었다.'],
  twist: ['{actor:이/가} 뒤틀렸다. {cause}'],
  scar: ['{actor:이/가} {part:을/를} 잃었다.'],
  relic: ['{actor:이/가} 전설 유물 [{relic}]{relicObj} 빚었다.'],
  // 마법사 살해 미스터리
  mysteryCaught: ['{actor:이/가} 마법사 살해 진범 {target:을/를} 밝혀 경비대에 넘겼다.'],
  mysteryFled: ['마법사 사건의 진범으로 몰리던 {actor:이/가} 잿빛 하류로 자취를 감췄다.'],
  mysterySpy: ['{house} 사건의 진실 뒤편에서 이웃 주 밀정의 그림자가 드러났다.'],
};

/** 역할 사람의 지금 이름. 주인공은 주인공 이름, 지도에서 빠진 사람은 undefined (그때의 text로 돌아간다) */
function nameOf(id: number | undefined): string | undefined {
  if (id === undefined) return undefined;
  if (id === PLAYER_ID) return P.name;
  return G.npcs.find((n) => n.id === id)?.name;
}

/** 기록할 때의 역할 이름 (chronicle.ts addChronicle이 vars에 같이 남긴다) */
export function roleNames(roles: ChronicleEntry['roles']): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [role, id] of Object.entries(roles ?? {})) {
    const name = nameOf(id);
    if (name !== undefined) out[role] = name;
  }
  return out;
}

// ───────── 관계 빈칸 ─────────
// 같은 사건 자료에서 두 사람의 관계를 거꾸로 찾아 말을 붙인다: "○○와 제 식구 △△ 사이에 몸싸움이 났다".
// 관계는 기록하는 순간의 것을 vars.rel에 남긴다(나중에 화해하거나 이사해도 옛 줄은 그때의 관계로 읽힌다).
// 비극을 짜 넣는 것이 아니라 볼 때 붙이는 말이다. 난수를 쓰지 않는다.

export type ChronicleRelation = 'kin' | 'lover' | 'foe' | 'friend';
/** 대상({target}) 이름 앞에 붙는 말. 행위자({actor}) 쪽에서 본 관계다 (docs/text-todo.md 채운 문장) */
export const RELATION_WORDS: Record<ChronicleRelation, string> = {
  kin: '한집 식구',
  lover: '연인',
  foe: '원수',
  friend: '오랜 벗',
};
const TIE_RELATION: Partial<Record<string, ChronicleRelation>> = { 가족: 'kin', 연인: 'lover', 원수: 'foe', 친구: 'friend' };
const RELATION_RANK: readonly ChronicleRelation[] = ['kin', 'lover', 'foe', 'friend'];

const npcOf = (id: number) => G.npcs.find((n) => n.id === id);
/** 주인공의 식구: 한 집에 사는 사람과, 따로 나가 사는 부모(부모님 집) */
const playerKin = (n: Npc) => (!!P.home && n.home === P.home) || (parentsH.name === '부모님 집' && n.home === parentsH);

/** 두 사람(행위자 → 대상)의 관계. 식구 > 연인 > 원수 > 벗. 없으면 undefined */
export function relationBetween(actorId: number | undefined, targetId: number | undefined): ChronicleRelation | undefined {
  if (actorId === undefined || targetId === undefined || actorId === targetId) return undefined;
  const found = new Set<ChronicleRelation>();
  if (actorId === PLAYER_ID || targetId === PLAYER_ID) {
    const n = npcOf(actorId === PLAYER_ID ? targetId : actorId);
    if (!n) return undefined;
    if (playerKin(n)) found.add('kin');
    for (const tie of n.life?.ties ?? []) if (tie.targetId === PLAYER_ID && TIE_RELATION[tie.kind]) found.add(TIE_RELATION[tie.kind]!);
  } else {
    const a = npcOf(actorId);
    const b = npcOf(targetId);
    if (!a || !b) return undefined;
    if (a.home && a.home === b.home) found.add('kin');
    for (const tie of a.life?.ties ?? []) if (tie.targetId === targetId && TIE_RELATION[tie.kind]) found.add(TIE_RELATION[tie.kind]!);
  }
  return RELATION_RANK.find((r) => found.has(r));
}

/**
 * 이름이 보이는 문장. 사람 이름은 지금 이름 → 기록할 때 이름 순으로 찾고, 틀이 없거나 빈칸을 못 채우면 남겨 둔 text.
 * (첫 판의 줄은 vars 없이 roles만 있으므로 지금 이름으로 채운다)
 * 기록할 때 관계(vars.rel)가 있으면 대상 이름 앞에 관계 말을 붙인다. plain이면 붙이지 않는다(그때 문장과 비교할 때).
 */
export function entryText(e: ChronicleEntry, opts: { plain?: boolean } = {}): string {
  const tpl = e.tpl && CHRONICLE_TEMPLATES[e.tpl]?.[0];
  if (!tpl) return e.text;
  const vars: Record<string, string | undefined> = { ...e.vars, place: e.place };
  for (const [role, id] of Object.entries(e.roles ?? {})) {
    const name = nameOf(id) ?? e.vars?.[role];
    if (name === undefined) return e.text;
    vars[role] = name;
  }
  for (const [, key] of tpl.matchAll(/\{(\w+)/g)) if (vars[key] === undefined) return e.text;
  const rel = e.vars?.rel as ChronicleRelation | undefined;
  if (!opts.plain && rel && RELATION_WORDS[rel] && tpl.includes('{target')) vars.target = `${RELATION_WORDS[rel]} ${vars.target}`;
  return fill(tpl, vars);
}

/** 소리만 들은 문장(사람 이름 없이 장소·방 이름만). 틀에 없으면 undefined */
function heardText(e: ChronicleEntry): string | undefined {
  const tpl = e.tpl && CHRONICLE_TEMPLATES[e.tpl]?.[1];
  return tpl ? fill(tpl, { ...e.vars, place: e.place ?? '' }) : undefined;
}

/** 주인공 본인이나 주인공 집이 얽힌 일 (늘 아는 일, AGENTS.md 체크리스트 3의 예외) */
export function ownEvent(e: ChronicleEntry): boolean {
  if (e.who.includes(PLAYER_ID) || Object.values(e.roles ?? {}).includes(PLAYER_ID)) return true;
  return !!P.home && e.houses.includes(B.indexOf(P.home));
}

/**
 * 주인공(플레이어 화면)에게 이 일이 어떻게 보이나. undefined면 보이지 않는다.
 * 관찰 모드와 관전 모드에서는 전부 이름째 보인다.
 */
/** 주인공이 이 일을 이름째 안다 (본 일·들은 일·주인공 일, 관찰·관전 모드). 창에 글을 띄울 때만 쓴다: 마을의 일을 정하는 데 쓰면 관전이 세계를 바꾼다 */
export const knowsByName = (e: ChronicleEntry): boolean => observing() || P.spectator === true || !!e.playerWitnessed || !!e.playerHeard || ownEvent(e);

export function playerEntryText(e: ChronicleEntry): string | undefined {
  if (knowsByName(e)) return entryText(e);
  if (e.playerNoise !== undefined) return heardText(e);
  return undefined;
}
