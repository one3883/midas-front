// 소문. 마을에 일이 생기면 소문이 되고, 사람들이 말 걸 때 꺼낸다.
// 정해진 틀은 data/dialogue/rumors.json (Gemini 작성, docs/gemini-dialogue-handoff.md 7장 J).

import rumorData from '../../../data/dialogue/rumors.json';
import { J, fill } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Building, ChronicleEntry, Npc, RumorTopic, VillageRumor } from '../core/types';
import { B, bidA, I, indoor, outsideOf } from '../map/map';
import { cheb } from '../map/path';
import { P } from '../player/player';
import { onCh6MindGossip } from '../prologue/ch6';
import { log } from '../ui/log';
import { observing } from '../ui/observe';
import { gratitudeObserver, PLAYER_ID, thoughtsAbout } from '../units/thoughts';
import { addBond } from '../units/relations';
import { awareOf } from './awareness';
import { pendingTheftLoss } from './chronicle';
import { storyTell } from './stories';
import { privateParticipant } from './secrets';
import { chronicleById } from './chronicleStore';

export interface Rumor {
  t: string;
  day: number;
  houseIdx?: number;
  chronicleId?: number;
}

/** 최근 소문 12개까지 (전역 구전) */
export const rumors: Rumor[] = [];

export interface RumorSelection {
  text: string;
  feed?: VillageRumor;
  chronicle?: ChronicleEntry;
  fallback?: Rumor; // 피드에서 밀려난 전역 소문
  /** 이야기 묶음을 처음부터 들려줬으면 그 첫 줄 (village/stories.ts storyTell). 같이 들은 일이 된다 */
  alsoHeard?: ChronicleEntry;
}

const heardFallbacks = new WeakSet<Rumor>();

export function globalRumorSelection(r: Rumor): RumorSelection {
  for (let i = G.rumorFeed.length - 1; i >= 0; i--) {
    const feed = G.rumorFeed[i];
    if (feed.t === r.t && feed.houseIdx === r.houseIdx) return { text: r.t, feed };
  }
  return { text: r.t, fallback: r };
}

/** 플레이어에게 건넨 문장을 그대로 기록한다. 주민들의 구전 경로는 따로 유지한다. */
export function notePlayerHeard(selection: RumorSelection, n?: Pick<Npc, 'id' | 'name'>, overheardTo?: Pick<Npc, 'name'>) {
  const markChronicle = (chronicleId: number | undefined) => {
    if (chronicleId === undefined) return;
    const cause = chronicleById(chronicleId);
    if (cause) cause.playerHeard ??= n ? { day: dayOf(), from: n.id } : { day: dayOf() };
  };
  markChronicle(selection.alsoHeard?.id);
  const entry = selection.feed ?? selection.chronicle;
  if (entry) {
    const feed = selection.feed;
    if (feed && feed.distortion === 0) markChronicle(feed.chronicleId);
    if (entry.playerHeard) return;
    entry.playerHeard = n ? { day: dayOf(), from: n.id } : { day: dayOf() };
  } else {
    if (!selection.fallback) return;
    markChronicle(selection.fallback.chronicleId);
    if (heardFallbacks.has(selection.fallback)) return;
    heardFallbacks.add(selection.fallback);
  }
  const from = !n ? '마을 소식' : overheardTo ? `${J(n.name, '이', '가')} ${overheardTo.name}에게 하는 말을 엿들었다` : `${n.name}에게서`;
  const aboutMe = P.name && selection.text.includes(P.name) ? ' 내 이야기다.' : '';
  log(`소문 · ${from}: ${selection.text}${aboutMe}`, 'rumor');
}

/** 엿듣기 거리: 주인공 2칸 안, 같은 방 (AGENTS.md "정해 둔 결정" 소문 설계) */
export const OVERHEAR_RANGE = 2;
const room = (x: number, y: number) => Math.max(-1, bidA[I(x, y)]);

/**
 * 주민끼리 소문을 옮길 때(spreadRumorOnMeet) 주인공이 곁에 있으면 함께 듣는다.
 * 말하는 사람 머리 위에 그 말이 뜨고, 처음 듣는 소문이면 기록창에 "엿들은 말"로 남는다.
 * 난수를 쓰지 않는다. 엿들었으면 true.
 */
export function overhearRumor(r: VillageRumor, speaker: Npc, listener: Npc): boolean {
  if (P.gone || observing()) return false;
  if (speaker.home && r.houseIdx === B.indexOf(speaker.home)) return false; // 제 집 이야기를 남의 소문처럼 하지 않는다
  if (room(speaker.x, speaker.y) !== room(P.x, P.y) || cheb(speaker, P) > OVERHEAR_RANGE) return false;
  const now = G.mins;
  if (!speaker.speech || speaker.speech.until <= now) {
    speaker.speech = { kind: 'chatter', text: r.t, at: now, until: now + 20, topic: 'news' };
  }
  notePlayerHeard({ text: r.t, feed: r }, speaker, listener);
  onCh6MindGossip();
  return true;
}

function withholdHostileRumor(r: VillageRumor, speaker: Npc, listener: Npc, day: number): boolean {
  if (r.distortion < 1 || !speaker.thoughts?.length || r.secretId !== undefined ||
      r.topic === 'secretLeak' || r.topic === 'twistedKin' || r.distortedBy === speaker.id) return false;
  const actorId = r.actorId ?? (P.name && r.t.includes(P.name) ? PLAYER_ID : undefined);
  if (actorId === undefined || privateParticipant(actorId) || privateParticipant(speaker.id)) return false;
  const { owe, sum } = thoughtsAbout(speaker.thoughts, actorId, day);
  if (owe < 30 || owe + sum < 30 || hash01(speaker.id, r.id, day + 811) >= 0.7) return false;
  gratitudeObserver.record?.('rumor');
  if (P.gone || observing() || (r.houseIdx !== undefined && r.houseIdx === B.indexOf(speaker.home))) return true;
  const canOverhear = room(speaker.x, speaker.y) === room(P.x, P.y) && cheb(speaker, P) <= OVERHEAR_RANGE;
  if (canOverhear || awareOf(speaker.x, speaker.y, 'sight') === 'seen' || awareOf(listener.x, listener.y, 'sight') === 'seen') {
    if (!speaker.speech || speaker.speech.until <= G.mins) {
      speaker.speech = { kind: 'event', text: '그 사람, 그런 짓 할 위인이 아니야.', until: G.mins + 20 };
      if (!r.refuted && r.toldBy?.[speaker.id] === undefined) r.refuted = { by: speaker.id, day };
    }
  }
  return true;
}

// 화면 밖 일이 log 대신 소문으로 남으면서(소문 ②) 하루에 쌓이는 수가 늘었다.
// 부풀린 소문·비밀 소문(3일 창)이 하루 만에 밀려나지 않게 넉넉히 둔다. 저장에 들어가므로 무한정 늘리지 않는다
const MAX_FEED = 48;

function pushFeed(entry: Omit<VillageRumor, 'id'>): VillageRumor {
  const item: VillageRumor = { id: G.nextRumorId++, ...entry };
  G.rumorFeed.push(item);
  if (G.rumorFeed.length > MAX_FEED) G.rumorFeed.shift();
  return item;
}

export function rumor(t: string, houseIdx?: number, chronicleId?: number) {
  const d = dayOf();
  const entry: Rumor = { t, day: d, houseIdx };
  if (chronicleId !== undefined) entry.chronicleId = chronicleId;
  rumors.push(entry);
  if (rumors.length > 12) rumors.shift();
  pushFeed({ day: d, mins: G.mins, topic: 'other', distortion: 0, heardBy: [], t, houseIdx, ...(chronicleId !== undefined ? { chronicleId } : {}) });
}

/** 특정 좌표 사건을 목격한 주민들만 처음 알게 되는 국지 소문 생성 */
export function emitWitnessedRumor(params: {
  x: number;
  y: number;
  topic: RumorTopic;
  t: string;
  actorId?: number;
  targetId?: number;
  houseIdx?: number;
  secretId?: number;
  seedIds?: number[];
}): VillageRumor {
  const room = bidA[I(params.x, params.y)];
  const heard = new Set<number>(params.seedIds ?? []);
  if (params.actorId !== undefined) heard.add(params.actorId);
  if (params.targetId !== undefined) heard.add(params.targetId);
  const sorted = [...G.npcs].sort((a, b) => a.id - b.id);
  for (const n of sorted) {
    if (n.key === 'sleep') continue;
    const nRoom = bidA[I(n.x, n.y)];
    if (room >= 0 && nRoom !== room) continue;
    if (cheb(n, { x: params.x, y: params.y }) <= 7) heard.add(n.id);
  }
  return pushFeed({
    day: dayOf(),
    mins: G.mins,
    topic: params.topic,
    actorId: params.actorId,
    targetId: params.targetId,
    houseIdx: params.houseIdx,
    secretId: params.secretId,
    distortion: 0,
    heardBy: [...heard],
    t: params.t,
  });
}

/**
 * 집 안 사건(집 난동, 돌손·팔 팔기)을 문 밖에서 소리를 들을 만한 이웃에게만 국지 소문으로 틔운다.
 * 그 집 식구와 당사자는 첫 귀에서 빼고(AGENTS.md 체크리스트 4), 연대기 줄(chronicleId)과 잇는다.
 * 들을 이웃이 없으면(밤이 깊으면 흔하다) 예전처럼 마을 공용 소문(`rumor`)으로 남긴다. 집 번호를 붙여
 * 그 집 식구가 제 집 일을 남의 소문처럼 꺼내지 않게 한다. 이때는 처음 들은 사람이 없으므로 null을 돌려준다.
 */
export function emitDoorstepRumor(params: {
  house: Building;
  actorId: number;
  t: string;
  chronicleId?: number;
  range?: number;
}): VillageRumor | null {
  const [ox, oy] = outsideOf(params.house);
  const range = params.range ?? 7;
  const famIds = new Set(G.npcs.filter((m) => m.home === params.house).map((m) => m.id));
  famIds.add(params.actorId);
  const listeners = G.npcs
    .filter((o) => !famIds.has(o.id) && o.key !== 'sleep' && !indoor(o.x, o.y) && cheb(o, { x: ox, y: oy }) <= range)
    .sort((a, b) => a.id - b.id)
    .map((o) => o.id);
  if (!listeners.length) {
    rumor(params.t, B.indexOf(params.house), params.chronicleId);
    return null;
  }
  const feed = emitWitnessedRumor({
    x: ox,
    y: oy,
    topic: 'other',
    actorId: params.actorId,
    houseIdx: B.indexOf(params.house),
    seedIds: listeners,
    t: params.t,
  });
  feed.heardBy = listeners;
  if (params.chronicleId !== undefined) feed.chronicleId = params.chronicleId;
  return feed;
}

function addBoundedDramaTrauma(n: Npc, amount: number, d: number) {
  if (n.dramaTraumaDay !== d) {
    n.dramaTraumaDay = d;
    n.dramaTraumaAmt = 0;
  }
  const used = n.dramaTraumaAmt ?? 0;
  const allow = Math.min(amount, Math.max(0, 8 - used));
  if (allow <= 0) return;
  n.dramaTraumaAmt = used + allow;
  n.trauma = Math.min(100, (n.trauma ?? 0) + allow);
}

function distortRumor(speaker: Npc, r: VillageRumor, d: number) {
  if (r.distortion >= 2) return;
  const actor = r.actorId !== undefined ? G.npcs.find((x) => x.id === r.actorId) : undefined;
  const actorName = actor?.name ?? '어느 주민';
  const scoreToActor = r.actorId !== undefined ? (speaker.life?.rels?.[r.actorId]?.score ?? 0) : 0;
  const malicious = speaker.tr.야망 >= 65 || scoreToActor <= -15;
  if (malicious && hash01(speaker.id, r.id, d + 7) < 0.65) {
    r.distortion = 2;
    r.distortedBy = speaker.id;
    if (r.topic === 'brawl' || r.topic === 'quarrel') {
      r.t = `${J(actorName, '이', '가')} 아예 작정하고 사람에게 달려들었대. 제정신이 아닌 모양이야.`;
    } else if (r.topic === 'secretLeak' || r.topic === 'twistedKin') {
      r.t = `${actorName} 쪽 집이 밤마다 뒤틀린 것과 내통하는 게 틀림없다더군.`;
    } else {
      r.t = `${J(actorName, '이', '가')} 뒤에서 큰 사고를 쳤다는 말이 파다해.`;
    }
    return;
  }
  if (r.distortion === 0 && speaker.tr.자기보호 >= 65 && speaker.tr.사교성 >= 55 && hash01(speaker.id, r.id, d + 13) < 0.55) {
    r.distortion = 1;
    r.t = `${r.t} …곧 마을 전체가 험악해질 거라더라.`;
  }
}

/** 방금 처음 들은 소문. 놀란 얼굴을 보일 때만 읽고 저장하지 않는다 (render/moments.ts) */
const justHeard = new WeakMap<Npc, { at: number; id: number; from: number }>();
export const freshNews = (n: Npc) => justHeard.get(n);
/** 듣고 놀랄 소문인가: 제 식구나 친한 사람, 미운 사람 이야기다 */
function startles(r: VillageRumor, listener: Npc): boolean {
  const actor = r.actorId === undefined ? undefined : G.npcs.find((n) => n.id === r.actorId);
  return (!!listener.home && (actor?.home === listener.home || r.houseIdx === B.indexOf(listener.home))) || Math.abs(listener.life?.rels?.[r.actorId ?? NaN]?.score ?? 0) >= 25;
}

/** 두 주민이 마주칠 때 한쪽만 아는 최신 소문을 건네고 성향에 따라 왜곡 */
export function spreadRumorOnMeet(a: Npc, b: Npc, d = dayOf()): VillageRumor | null {
  const trySpread = (speaker: Npc, listener: Npc): VillageRumor | null => {
    for (let i = G.rumorFeed.length - 1; i >= 0; i--) {
      const r = G.rumorFeed[i];
      if (d - r.day > 3 || !r.heardBy.length) continue;
      if (!r.heardBy.includes(speaker.id) || r.heardBy.includes(listener.id)) continue;
      if (withholdHostileRumor(r, speaker, listener, d)) continue;
      r.heardBy.push(listener.id);
      r.toldBy ??= {};
      r.toldBy[listener.id] = speaker.id;
      distortRumor(speaker, r, d);
      if (startles(r, listener)) justHeard.set(listener, { at: G.mins, id: r.id, from: speaker.id });
      if (r.distortion === 2 && r.actorId !== undefined && r.actorId !== listener.id && r.actorId !== speaker.id) {
        const actor = G.npcs.find((x) => x.id === r.actorId);
        if (actor && listener.home !== actor.home && listener.life) {
          listener.life.rels ??= {};
          const prev = listener.life.rels[actor.id] ?? { targetId: actor.id, name: actor.name, score: 0, memories: [] };
          if ((prev.score ?? 0) < 25) {
            prev.score = Math.max(-50, prev.score - 6);
            prev.memories.push(`${speaker.name}에게 ${actor.name}에 대한 흉흉한 소문을 들었다.`);
            if (prev.memories.length > 6) prev.memories.shift();
            listener.life.rels[actor.id] = prev;
            addBoundedDramaTrauma(listener, 3, d);
          }
        }
      }
      return r;
    }
    return null;
  };
  return trySpread(a, b) ?? trySpread(b, a);
}

/**
 * 4단계 창발: 원수가 뒤에서 퍼뜨리는 흉흉한 말. 처음부터 부풀린 말(distortion 2)이고 부풀린 사람이 남아서,
 * 2단계의 귀띔 → 출처 역추적으로 그대로 이어진다. 당사자는 처음엔 듣지 못한다.
 */
export function emitSlander(speaker: Npc, target: Pick<Npc, 'id' | 'name' | 'home'>, t: string, d = dayOf()): VillageRumor {
  const room = bidA[I(speaker.x, speaker.y)];
  const heard = [speaker.id];
  const toldBy: Record<number, number> = {};
  for (const n of [...G.npcs].sort((a, b) => a.id - b.id)) {
    if (n === speaker || n.id === target.id || n.key === 'sleep' || bidA[I(n.x, n.y)] !== room || cheb(n, speaker) > 5) continue;
    heard.push(n.id);
    toldBy[n.id] = speaker.id;
    // 주인공 험담을 처음 들은 사람은 주인공과의 인연이 조금 식는다 (이미 가까운 사이면 흘려듣는다)
    if (target.id === PLAYER_ID) {
      if (n.home !== target.home && (n.bond ?? 0) < 25) addBond(n, -4);
      continue;
    }
    // 처음 들은 사람은 당사자를 조금 꺼리게 된다 (이미 가까운 사이면 흘려듣는다)
    if (n.life && n.home !== target.home) {
      n.life.rels ??= {};
      const prev = n.life.rels[target.id] ?? { targetId: target.id, name: target.name, score: 0, memories: [] };
      if (prev.score < 25) {
        prev.score = Math.max(-50, prev.score - 4);
        prev.memories.push(`${speaker.name}에게서 ${target.name}에 대한 험한 말을 들었다.`);
        if (prev.memories.length > 6) prev.memories.shift();
        n.life.rels[target.id] = prev;
      }
    }
  }
  return pushFeed({ day: d, mins: G.mins, topic: 'other', actorId: target.id, distortion: 2, distortedBy: speaker.id, toldBy, heardBy: heard, t });
}

/**
 * 연대기의 최근 큰일을 사람들이 입에 올리는 말로 바꾼다 (4단계 창발: 연대기 뒷말).
 * 세 줄 이상 이어진 이야기의 한 줄이면 이야기를 처음부터 들려준다 (village/stories.ts storyTell, 다음 단계 4 이야기 묶음).
 */
export function gossipOf(e: ChronicleEntry, d: number, teller?: Npc): RumorSelection {
  const when = d === e.day ? '오늘' : d - e.day === 1 ? '어제' : '며칠 전';
  const told = storyTell(e, when, d, teller);
  if (told) return { text: told.text, chronicle: e, alsoHeard: told.first };
  const cause = chronicleById(e.causeId);
  const text = cause ? `${when} 일 들었어? ${e.text} 그 앞에 ${cause.text.replace(/다\.$/, '던')} 일이 있었다잖아.` : `${when} 일 들었어? ${e.text}`;
  return { text, chronicle: e };
}

/**
 * 아침 한마디 (소문 ④): 어제·오늘 새벽 연대기에 오른 큰일 가운데 주인공이 아직 못 들은 것을 이 주민이 꺼낸다.
 * 제 이야기나 제 식구 이야기는 꺼내지 않는다(rumorForNpc 연대기 길과 같은 규칙). 가장 최근 것 하나를 고른다(난수 없음).
 * 주인공이 소리만 들은 일(playerNoise, 예: 멀리서 들린 몸싸움)이 있으면 그것을 먼저 꺼낸다. 들은 소리가 무엇이었는지 이튿날 알게 된다.
 */
export function morningGossipFor(n: Npc, d = dayOf()): RumorSelection | null {
  const own = n.home ? B.indexOf(n.home) : -2;
  let latest: ChronicleEntry | undefined;
  let noise: ChronicleEntry | undefined;
  for (let i = G.chronicle.length - 1; i >= 0; i--) {
    const e = G.chronicle[i];
    if (d - e.day > 1) break; // 연대기는 날짜 순이다
    if (e.playerHeard || e.kind === 'scar' || e.who.includes(n.id) || e.houses.includes(own)) continue;
    latest ??= e;
    if (e.playerNoise !== undefined) noise ??= e;
    const home = B[e.houses[0]];
    if (!home || home === P.home || home.visitor) continue;
    if ((e.kind === 'hunger' && home.hunger > 0) ||
        (e.kind === 'noStone' && home.noStone && seasonOf(d) === '겨울') ||
        (e.kind === 'theftLoss' && pendingTheftLoss(home) === e)) {
      return gossipOf(e, d, n);
    }
  }
  const pick = noise ?? latest;
  return pick ? gossipOf(pick, d, n) : null;
}

/** 특정 주민이 실제로 보고 들은 소문 1줄 (없으면 연대기의 최근 큰일, 그것도 없으면 전역 소문) */
export function rumorForNpc(n: Npc, d = dayOf()): RumorSelection | null {
  // 제 집 이야기는 남의 소문처럼 꺼내지 않는다 (연대기 길과 같은 규칙)
  const ownHouse = n.home ? B.indexOf(n.home) : -2;
  const heard = G.rumorFeed.filter((r) => d - r.day <= 2 && r.heardBy.includes(n.id) && r.houseIdx !== ownHouse);
  if (heard.length) {
    const feed = heard[Math.floor(hash01(n.id, d, G.mins) * heard.length)];
    return { text: feed.t, feed };
  }
  // 마을에 드러난 큰일(연대기)은 누구나 입에 올린다. 제 이야기나 제 식구 이야기는 꺼내지 않는다
  const told = G.chronicle.filter(
    (e) => d - e.day <= 3 && !e.who.includes(n.id) && !(n.home && e.houses.includes(B.indexOf(n.home))) && e.kind !== 'scar',
  );
  if (told.length && hash01(n.id, d, G.mins + 23) < 0.6) {
    const chronicle = told[Math.floor(hash01(n.id, d, G.mins + 29) * told.length)];
    return gossipOf(chronicle, d, n);
  }
  const fresh = rumors.filter((r) => d - r.day <= 2 && r.houseIdx !== ownHouse);
  if (!fresh.length) return null;
  return globalRumorSelection(fresh[Math.floor(hash01(n.id, d, G.mins + 19) * fresh.length)]);
}

export function rumorLineForNpc(n: Npc, d = dayOf()): string | null {
  return rumorForNpc(n, d)?.text ?? null;
}

export type RumorKey = 'idle' | 'playerKilled' | 'playerPaidStone' | 'playerGaveMoney' | 'playerBuried' | 'playerLooted' | 'corpseBurned' | 'bearSolved' | 'banditSolved';
const RUMORS = rumorData as unknown as Record<RumorKey, string[]>;

/**
 * 틀에서 하나 골라 퍼뜨린다. vars는 {player} {who} 빈칸.
 * 시뮬레이션에서도 불리는 곳이 있어서 사건 난수(eventRandom) 대신 지금 시각의 해시로 고른다:
 * 문장을 고른다고 다른 사건의 난수가 밀리지 않는다.
 */
export function rumorOf(key: RumorKey, vars: Record<string, string> = {}, tail = '', chronicleId?: number) {
  const lines = RUMORS[key];
  const t = lines[Math.floor(hash01(G.mins, rumors.length, key.length) * lines.length)];
  rumor(fill(t, vars) + tail, undefined, chronicleId);
}

/** 아무 일 없던 날 밤, 그날 소문이 하나도 없었으면 반쯤은 바깥 이야기가 돈다 (events.ts 20:00) */
export function idleRumor(d: number) {
  if (rumors.some((r) => r.day === d) || hash01(d, 412, 7) < 0.5) return;
  rumorOf('idle');
}
