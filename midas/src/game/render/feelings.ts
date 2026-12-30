// 주민의 감정을 이모티콘(Mana Seed Emoji Pack)과 몸짓(농부 그림의 감정 동작)으로 보여 준다.
// 무엇을 느끼는지는 render/sprites.ts npcMoodOf가 정하고, 그 가운데 말풍선으로 띄울 것은 npcBubbleOf가 고른다. 여기서는 그 내용에 어울리는 얼굴과 몸짓만 고른다.
// 읽기만 한다: 상태를 바꾸지 않고, 고르기는 사람 번호와 시각으로만 한다 (세계 난수를 쓰지 않는다).

import { hash01 } from '../core/random';
import type { Npc } from '../core/types';
import { chatPartner } from '../units/chat';
import type { Seat } from '../units/seats';
import { activeSpeech } from '../units/speech';
import type { ActName } from './manaCells';
import type { Pose } from './manaPeople';
import type { BubbleContent, EmotionKey } from './sprites';

/** 묶은 이모티콘 시트(people/emoji.png)의 차례. 한 칸 16점, 한 줄에 여덟. 꼬리가 오른쪽 아래(사람 머리)를 향한다 */
const EMOJI = [
  'dots', 'bang', 'question', 'zzz', 'heart', 'note', 'drop', 'eyes',
  'smile', 'happy', 'grin', 'laugh', 'laughHard', 'heartEyes', 'starEyes', 'laughSweat',
  'wink', 'smileTear', 'sadTear', 'cry', 'weary', 'gasp', 'faint', 'blush',
  'closed', 'plain', 'uneasy', 'lookUp', 'doubt', 'frown', 'sad', 'angry',
  'cringe', 'meh', 'smirk', 'tongue', 'kiss', 'dizzy', 'cool', 'upside',
  'ponder', 'pointUp', 'wave', 'thumbsUp', 'pray', 'hug', 'zip', 'monocle',
  'throwUp', 'angel', 'sparkle', 'skull', 'fire', 'poop', 'eggplant', 'hundred',
  'sick', 'hot', 'frozen', 'imp', 'devil', 'furious', 'curse', 'stop',
  'salute', 'think', 'ok', 'blank', 'peek', 'loved', 'greedy', 'raise',
  'crown', 'noCrown', 'cross', 'check', 'no', 'idea', 'brain', 'moneybag',
] as const;
export type Emoji = (typeof EMOJI)[number];
export const EMOJI_SIZE = 16, EMOJI_COLS = 8, EMOJI_ROWS = EMOJI.length / EMOJI_COLS;
/** 시트에서 이 이모티콘의 왼쪽 위 (점) */
export function emojiAt(e: Emoji): readonly [number, number] {
  const k = EMOJI.indexOf(e);
  return [(k % EMOJI_COLS) * EMOJI_SIZE, Math.floor(k / EMOJI_COLS) * EMOJI_SIZE];
}

interface Show { /** 돌아가며 보이는 얼굴 */ face: readonly Emoji[]; /** 돌아가며 하는 몸짓. null = 그 사이 가만히 선다 */ act?: readonly (ActName | null)[]; /** 하던 일을 멈추고 이 몸짓을 한다 */ urgent?: boolean }
const TALK: Show = { face: ['dots', 'smile', 'dots', 'plain'], act: ['call', null, null], urgent: true };
/** 지금 느끼는 것 → 얼굴과 몸짓 */
export const FEELINGS = {
  // 급한 일
  ko: { face: ['dizzy'] },
  alarm: { face: ['bang', 'gasp'], act: ['shocked', 'shocked', null], urgent: true },
  scared: { face: ['weary', 'cringe'], act: ['shocked', null], urgent: true },
  // 사람 사이의 일 (Npc.dramaState)
  brawl: { face: ['furious', 'curse'], act: ['stomp', null], urgent: true },
  quarrel: { face: ['angry', 'furious', 'curse'], act: ['stomp', 'impatient', null], urgent: true },
  confront: { face: ['angry', 'doubt', 'furious'], act: ['impatient', 'stomp', null], urgent: true },
  jealous: { face: ['meh', 'angry'], act: ['impatient', 'stomp'], urgent: true },
  sided: { face: ['bang', 'angry'], act: ['call', null], urgent: true },
  hostile: { face: ['angry', 'doubt'], act: ['impatient', null] },
  avoid: { face: ['meh', 'drop'] },
  apology: { face: ['pray', 'sad'], act: ['sorry', 'sorry', null], urgent: true },
  leaked: { face: ['zip', 'drop'], act: ['shocked', 'sorry', null], urgent: true },
  reconcile: { face: ['hug', 'smileTear', 'happy'], act: ['thumbs', 'wave', null], urgent: true },
  // 이야기 (NpcSpeech.topic)
  talk: TALK,
  news: { face: ['eyes', 'dots', 'gasp', 'ponder'], act: ['call', null, 'shocked', null], urgent: true },
  gloom: { face: ['dots', 'sad', 'frown'], act: ['sorry', null, null], urgent: true },
  friend: { face: ['happy', 'laugh', 'thumbsUp'], act: ['laugh', 'thumbs', null], urgent: true },
  fond: { face: ['blush', 'smile', 'heart'], act: ['laugh', null, 'wave'], urgent: true },
  lovers: { face: ['heart', 'loved', 'kiss', 'heartEyes'], act: ['laugh', null], urgent: true },
  gift: { face: ['smile', 'pray', 'smileTear'], act: ['thumbs', null, null], urgent: true },
  refused: { face: ['frown', 'meh', 'dots'], act: ['impatient', 'sorry', null], urgent: true },
  greet: { face: ['wave', 'dots', 'smile'], act: ['wave', null, 'call', null], urgent: true },
  // 오래 가는 마음. 할 일이 있으면 일을 하고 얼굴만 보인다
  grief: { face: ['cry', 'sadTear'], act: ['sorry', 'sorry', null] },
  hurt: { face: ['sadTear', 'weary'], act: ['sorry', null] },
  poor: { face: ['frown', 'sad'], act: ['sorry', null, null] },
  love: { face: ['heart', 'blush', 'loved'], act: [null, 'wave', null] },
  cheerful: { face: ['smile', 'happy', 'laugh'], act: ['laugh', null, 'wave', null] },
  tavern: { face: ['note', 'laugh', 'happy'], act: ['laugh', 'drink', null] },
  asleep: { face: ['zzz'] },
  changing: { face: ['sparkle', 'cringe'] },
  uneasy: { face: ['drop', 'uneasy'] },
  jailed: { face: ['no', 'sad'], act: ['sorry', null] },
} as const satisfies Record<string, Show>;
export type Feeling = keyof typeof FEELINGS;

const BY_EMOTION: Record<EmotionKey, Feeling> = {
  shock: 'alarm', fear: 'scared', angry: 'hostile', sweat: 'uneasy', cry: 'grief', ko: 'ko', sad: 'poor', sleepy: 'asleep',
  love: 'love', music: 'tavern', happy: 'cheerful', dots: 'talk',
};
const BY_ICON: Record<string, Feeling> = { SPARK: 'changing', EXCL: 'alarm', CROSS: 'hurt', BARS: 'jailed', SWORD: 'hostile' };
const BY_TOPIC: Record<string, Feeling> = {
  news: 'news', mood: 'gloom', quarrel: 'quarrel', friendship: 'friend', affection: 'fond', romance: 'lovers', food: 'gift', money: 'gift', refusal: 'refused',
};

/** 말풍선 내용에 맞는 감정. who = 주민 (적이면 없다). 말풍선이 없으면 이야기를 듣는 사람만 상대의 화제를 따라간다 */
export function feelingOf(content: BubbleContent | null, who?: Npc, mins = 0): Feeling | null {
  if (!content) {
    const other = who && chatPartner(who);
    return other ? talkOf(other, mins) : null;
  }
  if (content.kind === 'icon') return BY_ICON[content.icon] ?? null;
  const { emotion } = content;
  const drama = who?.dramaState && who.dramaState.until > mins ? who.dramaState.kind : undefined;
  if (emotion === 'angry') return drama === 'brawl' || drama === 'quarrel' || drama === 'confront' || drama === 'jealous' ? drama : who && activeSpeech(who, mins)?.emotion === 'angry' ? 'quarrel' : 'hostile';
  if (emotion === 'shock' && drama === 'sided' && content.tag && !urgentAlarm(who!, mins)) return 'sided';
  if (emotion === 'sweat') {
    if (drama === 'avoid' || drama === 'apology' || drama === 'leaked') return drama;
    return who?.transforming || who?.key === 'transform' ? 'changing' : 'uneasy';
  }
  if (emotion === 'happy' && drama === 'reconcile') return 'reconcile';
  if (emotion === 'sad' && who && (who.key === 'hurt' || who.body.몸통.hp < who.body.몸통.max * 0.45)) return 'hurt';
  if (emotion === 'dots' && who) return talkOf(who, mins);
  return BY_EMOTION[emotion];
}
const urgentAlarm = (n: Npc, mins: number) => n.alarm === 'foe' || n.alarm === 'tw' || n.key === 'alarm' || activeSpeech(n, mins)?.kind === 'alarm';
/** 이 사람이 지금 하는 이야기의 감정 */
function talkOf(n: Npc, mins: number): Feeling {
  const speech = activeSpeech(n, mins);
  if (speech?.kind === 'remark') return 'greet';
  // 화제는 두 사람이 함께 갖는다. 말하는 차례가 아니면 상대의 말에서 읽는다
  return BY_TOPIC[speech?.topic ?? chatPartner(n)?.speech?.topic ?? ''] ?? 'talk';
}

const FACE_MS = 1000; // 대화 말풍선이 두 사람 사이를 오가는 박자(npcMoodOf)와 같다
const HOLD = 2; // 얼굴 하나를 두 박자 보인다 (대화에서는 한 번 말하고 한 번 듣는 동안)
/** 지금 보일 이모티콘 */
export function emojiOf(feeling: Feeling, now: number, seed: number): Emoji {
  const { face } = FEELINGS[feeling];
  return face[(Math.floor(now / FACE_MS / HOLD) + Math.abs(seed)) % face.length];
}

/** 다툼·화해·이야기처럼 다른 일보다 먼저인 감정인가. 이 동안에는 쉬는 버릇(habitPose)이 끼어들지 않는다 */
export const isUrgent = (feeling: Feeling | null) => !!feeling && !!(FEELINGS[feeling] as Show).urgent;

const ACT_MS = 1900;
/** 지금 할 몸짓. null이면 하던 대로 있는다 */
export function feelingPose(feeling: Feeling | null, dir: number, now: number, seed: number, urgent: boolean): Pose | null {
  if (!feeling) return null;
  const { act }: Show = FEELINGS[feeling];
  if (!act || isUrgent(feeling) !== urgent) return null;
  const turn = Math.floor((now + seed * 977) / ACT_MS);
  const name = act[(turn + Math.abs(seed)) % act.length];
  return name && { act: name, dir };
}

/** 일이 없거나 서서 하는 일일 때의 버릇 (Npc.key). null = 가만히 선다 */
const HABITS: Record<string, readonly (ActName | null)[]> = {
  // 물건을 팔거나 가르치거나 묻는 사람은 손을 뻗어 말한다
  ...same(['sell', 'sellCrop', 'cvt', 'peddle', 'shop', 'limb1', 'limb2', 'fishShop', 'relicTalk', 'inn2'], ['call', null, 'hip', null, 'look']),
  teach: ['call', 'call', null, 'hip'],
  // 지키거나 기다리는 사람은 팔짱을 끼고 둘러본다
  ...same(['gate', 'patrol', 'cv', 'rep', 'rep2', 'heir', 'festJudge'], ['look', 'hip', null, 'impatient']),
  ...same(['wait', 'tax', 'lodgerWork', 'nomad'], ['impatient', 'look', null, 'hip']),
  survey: ['look', 'look', 'hip', null],
  scrounge: ['weed', 'look', null],
  // 쉬는 사람
  ...same(['eve', 'square', 'visit', 'idle', 'play', 'noon', 'rest', 'shopNoon', 'prep'], [null, 'hip', null, 'look', null, 'drink', null]),
  supper: [null, 'drink', null, 'look', null],
  festival: ['laugh', 'lute', 'wave', 'sing', null, 'flute', 'thumbs', 'drum'],
  gaze: ['floor'],
};
function same(keys: readonly string[], acts: readonly (ActName | null)[]) { return Object.fromEntries(keys.map((k) => [k, acts])); }
const HABIT_MS = 4600;
/** 몇 초마다 자세를 바꾼다. 사람마다 때와 차례가 다르다 */
export function habitPose(key: string | null | undefined, dir: number, now: number, seed: number): Pose | null {
  const list = key ? HABITS[key] : undefined;
  if (!list) return null;
  // 축제에서는 악기와 노래를 한 사람이 한 가지씩 오래 한다. 평소의 연주자는 render/musicians.ts가 따로 고른다
  const span = key === 'festival' ? HABIT_MS * 4 : HABIT_MS;
  const act = list[Math.floor(hash01(seed, Math.floor((now + seed * 1361) / span), 947) * list.length)];
  return act && { act, dir };
}
/** 연주를 듣는 사람: 연주자를 보고 서 있다가 웃거나 마시거나 엄지를 든다 */
const LISTEN: readonly (ActName | null)[] = [null, 'laugh', null, 'drink', null, 'thumbs'];
export const listenPose = (dir: number, now: number, seed: number): Pose =>
  ({ act: LISTEN[Math.floor(hash01(seed, Math.floor((now + seed * 1361) / HABIT_MS), 967) * LISTEN.length)] ?? 'idle', dir });
/** 벤치에서 한 사람이 말하는 동안. 끝나면 상대가 말한다 */
const TURN_MS = 2400;
/** 이야기하는 사람이 지금 말할 차례인가, 들을 차례인가. 두 사람의 답은 늘 반대다. 이야기하는 중이 아니면 undefined */
export function chatTurn(n: Npc, now: number): 'talk' | 'listen' | undefined {
  const other = chatPartner(n);
  return other && ((n.id < other.id) === (Math.floor(now / TURN_MS) % 2 === 0) ? 'talk' : 'listen');
}
/** 이런 이야기를 듣는 사람은 다리를 흔들지 않고 가만히 앉아 있는다 */
const HEAVY: ReadonlySet<Feeling | null> = new Set<Feeling>(['brawl', 'quarrel', 'confront', 'jealous', 'sided', 'hostile', 'apology', 'leaked', 'gloom', 'refused', 'grief', 'hurt', 'alarm', 'scared']);
/** 앉은 사람. 벤치에서 이야기할 때는 차례대로 손짓하고 듣는다. 여관에서는 마시고, 앉아 쉬고, 마음이 무너진 사람은 탁자에 엎드린다 */
export function seatPose(feeling: Feeling | null, dir: number, now: number, seed: number, seat?: Pick<Seat, 'face' | 'plate' | 'shift'>, turn?: 'talk' | 'listen'): Pose {
  const shift = seat?.shift;
  if (seat?.face[1] === 1) dir = 0;
  if (seat && !seat.plate) {
    if (dir < 2 || !turn) return { act: 'chair', dir, shift }; // 이야기하는 그림은 옆모습뿐이다
    if (turn === 'talk') return { act: 'seatTalk', dir, shift };
    if (HEAVY.has(feeling)) return { act: 'chair', dir, shift };
    return { act: 'seatListen', dir, shift: shift && [shift[0], shift[1] + 1] }; // 원본이 한 점 낮게 그려져 있어 머리 높이를 맞춘다
  }
  if (feeling === 'grief') return { act: 'slump', dir, shift };
  if (seat?.face[1] === 1) return { act: 'chair', dir, shift }; // 앉아 마시는 그림은 옆모습뿐이다
  return { act: hash01(seed, Math.floor((now + seed * 1361) / HABIT_MS), 953) < 0.55 ? 'barDrink' : 'chair', dir };
}
