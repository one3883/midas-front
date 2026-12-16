// 주민의 기분과 그 까닭, 최근 겪은 일 한 줄.
// 고른 주민 카드(ui/hud.ts drawSelection)가 "기분: 언짢다 · 누구와 말다툼한 뒤라"처럼 보여 준다.
// 머리 위 감정 말풍선(render/sprites.ts npcBubbleOf)과 같은 순서로 따져서, 그림과 글이 어긋나지 않게 한다.
// 화면 코드는 부르지 않는다. 상태만 읽어서 글을 돌려준다.

import { fill, J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { ChronicleEntry, DramaKind, Npc, Thought, ThoughtKind } from '../core/types';
import { P } from '../player/player';
import { privateParticipant } from '../village/secrets';
import { griefText } from './coping';
import { hasBandage } from './body';
import { activeSpeech } from './speech';
import { feelOf, PLAYER_ID, strongestThought } from './thoughts';
import { chronicleById } from '../village/chronicleStore';

export interface Mood {
  word: string; // 한 단어: 언짢다, 겁에 질렸다 …
  why?: string; // 까닭: "○○와 말다툼한 뒤라"
}

/** 다툼 종류 → 기분과 까닭. {o}는 상대 이름 */
const DRAMA_MOOD: Record<DramaKind, { word: string; why: (o: string) => string }> = {
  quarrel: { word: '언짢다', why: (o) => `${J(o, '과', '와')} 말다툼한 뒤라` },
  brawl: { word: '씩씩거린다', why: (o) => `${J(o, '과', '와')} 몸싸움을 벌여서` },
  confront: { word: '화가 났다', why: (o) => `${J(o, '을', '를')} 따져 묻는 중이라` },
  jealous: { word: '질투한다', why: (o) => `${J(o, '이', '가')} 연인 곁을 맴돌아서` },
  leaked: { word: '찜찜하다', why: (o) => `${o}에게 남의 비밀을 흘려서` },
  sided: { word: '놀랐다', why: (o) => `${o} 편을 들고 나서서` },
  apology: { word: '쭈뼛거린다', why: (o) => `${o}에게 사과하는 중이라` },
  reconcile: { word: '홀가분하다', why: (o) => `${J(o, '과', '와')} 화해해서` },
  avoid: { word: '[임시] 피한다', why: (o) => fill('[임시] {o:을/를} 마주치기 싫어서', { o }) },
};

const nameOf = (id: number) => (id === PLAYER_ID ? P.name : G.npcs.find((m) => m.id === id)?.name ?? '누군가');

const THOUGHT_MOOD: Record<ThoughtKind, readonly [word: string, named: string, anonymous: string]> = {
  brawl: ['앙심을 품었다', '{name}과 주먹질까지 벌여서', '누군가와 맞붙은 뒤라'],
  injury: ['원한이 깊다', '{name}에게 맞아 다쳐서', '싸움에서 크게 다쳐서'],
  kinBrawl: ['뒤숭숭하다', '식구가 {name}과 다퉈서', '식구가 누군가와 맞붙어서'],
  apology: ['누그러졌다', '{name}에게 사과를 받아서', '먼저 사과를 받아서'],
  reconcile: ['홀가분하다', '{name}과 앙금을 풀어서', '묵은 다툼을 풀어서'],
  revengeDone: ['분이 풀렸다', '{name}에게 앙갚음을 마쳐서', '앙갚음을 끝내고 나서'],
  fear: ['겁이 난다', '{name}에게 당한 일이 서늘해서', '다쳤던 일이 아직 두려워서'],
  oldGrudge: ['앙금이 남았다', '{name}에게 묵은 앙금이 있어서', '풀리지 않은 앙금이 있어서'],
  remorse: ['마음에 걸린다', '{name}에게 진 빚이 걸려서', '지나간 잘못이 걸려서'],
  apologyRejected: ['씁쓸하다', '{name}이 사과를 뿌리쳐서', '내민 사과를 거절당해서'],
  helped: ['고마워한다', '{name}에게 신세를 져서', '큰 도움을 받아서'],
  robbed: ['[임시] 분을 삭이지 못한다', '[임시] {name}에게 털려서', '[임시] 도둑을 맞아서'],
  refused: ['[임시] 서운하다', '[임시] 굶던 날 {name}에게 거절당해서', '[임시] 굶던 날 도움을 청했다 거절당해서'],
  // 상대 없는 기억 (named는 쓰지 않는다)
  hunger: ['[임시] 기운이 없다', '', '[임시] 며칠 끼니를 걸러서'],
  grief: ['[임시] 슬픔에 잠겼다', '', '[임시] 가까운 사람을 잃어서'],
  cold: ['[임시] 몸이 시리다', '', '[임시] 냉골에서 밤을 나서'],
  festive: ['[임시] 들떠 있다', '', '[임시] 잔치에서 상을 받아서'],
  shaken: ['[임시] 섬뜩해한다', '', '[임시] 끔찍한 것을 보아서'],
};

const publicParticipants = (entry: ChronicleEntry) => entry.who.every((id) => !privateParticipant(id));
const knownEvent = (entry: ChronicleEntry) => !!(entry.playerHeard || entry.playerWitnessed);

function thoughtSource(thought: Thought): ChronicleEntry | undefined {
  if (thought.causeId === undefined) return;
  const entry = chronicleById(thought.causeId);
  if (entry?.kind !== 'injury') return entry;
  // 다친 사실만 들으면 상대는 모른다. 상대까지 적힌 몸싸움 기록으로 확인한다.
  const cause = chronicleById(entry.causeId);
  return cause?.kind === 'brawl' ? cause : undefined;
}

/**
 * 남에게 드러내도 되는 가장 큰 기억. 비밀을 가진 사람(본인·상대·그 일에 얽힌 사람)이 끼면 고르지 않는다.
 * 인물 카드의 기분(thoughtMood)과 말 걸기의 첫마디(dialogue.ts memoryLine)가 같이 쓴다.
 */
export function speakableThought(n: Npc, day: number): { thought: Thought; entry?: ChronicleEntry } | undefined {
  if (!n.thoughts?.length || privateParticipant(n.id)) return;
  const visible = n.thoughts.filter((thought) => {
    if (privateParticipant(thought.targetId)) return false;
    const source = thoughtSource(thought);
    return !source || publicParticipants(source);
  });
  const thought = strongestThought(visible, day);
  return thought && { thought, entry: thoughtSource(thought) };
}

function thoughtMood(n: Npc, day: number): Mood | null {
  const picked = speakableThought(n, day);
  if (!picked) return null;
  const { thought, entry } = picked;
  const known = entry && knownEvent(entry) && entry.who.includes(thought.targetId);
  const [word, named, anonymous] = THOUGHT_MOOD[feelOf(thought) === 'fear' ? 'fear' : thought.kind];
  const name = thought.targetId === PLAYER_ID ? P.name : known ? nameOf(thought.targetId) : undefined;
  return { word, why: name && name !== '누군가' ? fill(named, { name }) : anonymous };
}

/** 지금 기분. 특별한 일이 없으면 null (카드에 줄을 띄우지 않는다) */
export function moodOf(n: Npc, nowMins = G.mins): Mood | null {
  // 1) 몸과 목숨이 걸린 일이 가장 먼저다
  if (n.body.몸통.hp <= 0 || n.body.머리.hp <= 0) return { word: '쓰러져 있다' };
  if (n.injuredUntil !== undefined && nowMins < n.injuredUntil) return { word: '몸을 추스르고 있다', why: '몸싸움에서 다쳐서' };
  const speech = activeSpeech(n, nowMins);
  if (n.alarm === 'foe' || (n.key === 'alarm' && n.alarm !== 'wary')) return { word: '겁에 질렸다', why: '마을에 적이 들어와서' };
  if (n.alarm === 'wary') return { word: '서둘러 간다', why: '뒤틀린 자를 초소에 알리러' };
  if (n.alarm === 'tw') return { word: '겁에 질렸다', why: '뒤틀린 자를 봐서' };
  if (speech?.kind === 'alarm') return { word: '겁에 질렸다', why: '무서운 일을 겪어서' };
  if (n.key === 'wary') return { word: '긴장했다', why: '가까이 뒤틀린 자가 있어서' };
  if (n.alarm === 'corpse') return { word: '얼어붙었다', why: '시신을 봐서' };
  if (n.key === 'flee' || n.key === 'flee2' || (n.scaredUntil ?? 0) > nowMins) return { word: '겁먹었다', why: '무서운 일을 겪어서' };
  // 2) 방금 사람 사이에 벌어진 일 (20~40분 동안만 남는다)
  if (n.dramaState && n.dramaState.until > nowMins) {
    const { kind, causeId, otherId } = n.dramaState;
    const d = DRAMA_MOOD[kind];
    if (causeId === undefined && kind !== 'brawl') return { word: d.word, why: d.why(nameOf(otherId)) };
    const entry = chronicleById(causeId);
    if (privateParticipant(n.id) || privateParticipant(otherId) || (entry && !publicParticipants(entry))) return { word: d.word };
    return { word: d.word, why: d.why(entry && knownEvent(entry) ? nameOf(otherId) : '누군가') };
  }
  if (speech?.kind === 'event' && speech.emotion === 'angry') return { word: DRAMA_MOOD.brawl.word };
  if (n.attitude === '적대') return { word: '적의를 품었다', why: '너를 적으로 여겨서' };
  if (n.transforming || n.key === 'transform') return { word: '긴장했다', why: '몸을 바꾸는 중이라' };
  // 3) 오래 가는 아픔: 트라우마는 그 까닭이 된 일을 말로 꺼낸다 (units/coping.ts)
  if ((n.trauma ?? 0) >= 65 || n.key === 'withdraw') return { word: '무너져 있다', why: griefText(n) ?? undefined };
  if (n.key === 'hurt' || n.body.몸통.hp < n.body.몸통.max * 0.45) return { word: '아파한다', why: '몸을 다쳐서' };
  // 4) 살림 걱정
  if (n.home && n.home.hunger > 0) return { word: '굶주렸다', why: '집에 먹을 것이 떨어져서' };
  if (n.home?.noStone) return { word: '걱정한다', why: '오늘 밤 보온석이 없어서' };
  // 우울은 감정이 아니라 긴 층(트라우마)이 높은 상태다: 울적하다 → 우울하다 → 무너져 있다 (감정 넓히기 2차)
  if ((n.trauma ?? 0) >= 50) return { word: '[임시] 우울하다', why: griefText(n) ?? undefined };
  if ((n.trauma ?? 0) >= 35) return { word: '울적하다', why: griefText(n) ?? undefined };
  // 5) 좋은 기분
  if (n.life?.romance.stage === '연인') {
    const p = n.life.romance.partnerName;
    return { word: '들떠 있다', why: p ? `${J(p, '과', '와')} 사귀는 중이라` : undefined };
  }
  if (n.key === 'tavern') return { word: '흥겹다', why: '여관에서 한잔해서' };
  if (n.key === 'sleep' || n.key === 'cvs' || n.key === 'fight' || n.chaseP) return null;
  // 겪은 일이 더 할 말이 많으므로 먼저 보이고, 없으면 붕대만 보인다
  return thoughtMood(n, Math.floor(nowMins / 1440)) ?? (hasBandage(n, nowMins) ? { word: '[임시] 붕대를 감고 다닌다' } : null);
}

/** 카드에 쓰는 한 줄: "언짢다 · ○○와 말다툼한 뒤라" */
export function moodLine(n: Npc, nowMins = G.mins): string {
  const m = moodOf(n, nowMins);
  if (!m) return '';
  return m.why ? `${m.word} · ${m.why}` : m.word;
}

/** 최근 며칠 안에 겪은 일을 보여 주나 */
const MEMORY_DAYS = 7;

/** 가장 최근에 겪은 일 한 줄 (인생 기록 life.events의 마지막 것). 며칠 지났으면 빈 글 */
export function recentMemoryLine(n: Npc, today = dayOf()): string {
  const ev = n.life?.events.at(-1);
  if (!ev) return '';
  if (ev.tag === 'brawl' || ev.tag === 'apology' || ev.tag === 'reconcile') {
    const matches = G.chronicle.filter((entry) => entry.kind === ev.tag && entry.day === ev.day && entry.who.includes(n.id));
    if (matches.length !== 1 || !knownEvent(matches[0]) || !publicParticipants(matches[0])) return '';
  }
  const ago = today - ev.day;
  if (ago < 0 || ago > MEMORY_DAYS) return '';
  const when = ago === 0 ? '오늘' : ago === 1 ? '어제' : `${ago}일 전`;
  return `${when}: ${ev.text}`;
}
