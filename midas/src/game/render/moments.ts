// 방금 생긴 일을 알리는 말풍선. 그 순간에만 잠깐 뜨고, 같은 일로는 다시 뜨지 않는다 (2026-12-28 사용자 결정).
// 비상·주먹다짐·수면처럼 끝날 때까지 뜨는 것은 render/sprites.ts npcBubbleOf가 맡는다.
// 무슨 일인지는 주민이 이미 가진 상태(dramaState·speech·thoughts)에서 읽기만 한다. 무엇을 이미 보였는지는 화면만 기억하고 저장하지 않는다.

import { dayOf } from '../core/time';
import type { DramaKind, Feel, Npc, Thought } from '../core/types';
import { G } from '../core/state';
import { bidA, I } from '../map/map';
import { cheb } from '../map/path';
import { P } from '../player/player';
import { hardUp } from '../rules/hardship';
import { chatPartner } from '../units/chat';
import { dramaLine, freshThought, moodLine, thoughtLine } from '../units/mood';
import { talkSentence, type TalkKind } from '../units/moodLines';
import { activeSpeech } from '../units/speech';
import { feelOf } from '../units/thoughts';
import { freshNews } from '../village/rumor';
import type { Feeling } from './feelings';
import { type EmotionKey, npcBubbleOf } from './sprites';

export interface Moment {
  key: string; // 같은 일인지 알아보는 이름
  rank: 0 | 1 | 2 | 3; // 작을수록 먼저: 사람 사이의 일, 이야기, 새 기억, 살림 걱정
  feeling: Feeling;
  emotion: EmotionKey; // 새 이모티콘이 없는 화면에서 쓰는 옛 얼굴
  /** 까닭을 말할 자료 (bubbleReason) */
  about: { drama: NonNullable<Npc['dramaState']> } | { talk: TalkKind; other?: number } | { thought: Thought } | null;
}

const DRAMA_FACE: Record<Exclude<DramaKind, 'brawl'>, EmotionKey> = {
  quarrel: 'angry', confront: 'angry', jealous: 'angry', sided: 'shock', avoid: 'sweat', apology: 'sweat', leaked: 'sweat', reconcile: 'happy',
};
/** 정말 무슨 일이 생긴 이야기 (speech.kind 'event'). 날씨나 일 이야기는 없다 */
const TALK_FACE: Partial<Record<string, readonly [Feeling, EmotionKey]>> = {
  affection: ['fond', 'love'], romance: ['lovers', 'love'], food: ['gift', 'happy'], money: ['gift', 'happy'], refusal: ['refused', 'sad'],
};
const MEMORY_FACE: Record<Feel, readonly [Feeling, EmotionKey]> = {
  anger: ['hostile', 'angry'], fear: ['scared', 'fear'], sorrow: ['grief', 'cry'], joy: ['cheerful', 'happy'],
  thanks: ['gift', 'happy'], sorry: ['apology', 'sweat'], hurt: ['refused', 'sad'], relief: ['reconcile', 'happy'],
};
const TALK_KIND: Partial<Record<string, TalkKind>> = { affection: 'romance', romance: 'romance', food: 'gift', money: 'gift', refusal: 'refusal' };
const NEWS_MINS = 20; // 들은 지 이만큼 안이면 놀란 얼굴이다
const ECHO_MINS = 60; // 다툼 표시가 끝나고 이 안에 남은 화난 말은 같은 다툼이다
const NEAR = 5;

/** 이 사람에게 지금 있는 "방금 생긴 일"들. 급한 것부터 */
export function momentsOf(n: Npc, mins: number): Moment[] {
  const out: Moment[] = [];
  const drama = n.dramaState, speech = activeSpeech(n, mins);
  if (drama && drama.until > mins) {
    if (drama.kind !== 'brawl') out.push({ key: `drama:${drama.kind}:${drama.otherId}:${drama.until}`, rank: 0, feeling: drama.kind, emotion: DRAMA_FACE[drama.kind], about: { drama } });
  } else if (speech?.kind === 'event' && speech.emotion === 'angry' && !(drama && mins - drama.until < ECHO_MINS)) {
    out.push({ key: `angry:${speech.until}`, rank: 0, feeling: 'quarrel', emotion: 'angry', about: null });
  }
  const talk = speech?.kind === 'event' && TALK_FACE[speech.topic ?? ''];
  if (talk) out.push({ key: `talk:${speech.topic}:${speech.at}`, rank: 1, feeling: talk[0], emotion: talk[1], about: { talk: TALK_KIND[speech.topic!]!, other: chatPartner(n)?.id } });
  const news = freshNews(n);
  if (news && mins >= news.at && mins - news.at < NEWS_MINS) out.push({ key: `news:${news.id}`, rank: 1, feeling: 'news', emotion: 'shock', about: { talk: 'news', other: news.from } });
  const day = Math.floor(mins / 1440), memory = freshThought(n, day);
  if (memory) {
    const [feeling, emotion] = MEMORY_FACE[feelOf(memory)];
    out.push({ key: `memory:${memory.kind}:${memory.targetId}:${memory.day}:${memory.causeId}`, rank: 2, feeling, emotion, about: { thought: memory } });
  }
  // 굶거나 떠는 집 사람은 주인공이 곁에 왔을 때 하루 한 번 티를 낸다
  if (!P.gone && !n.outsider && hardUp(n.home) && cheb(n, P) <= NEAR && bidA[I(n.x, n.y)] === bidA[I(P.x, P.y)]) out.push({ key: `poor:${dayOf()}`, rank: 3, feeling: 'poor', emotion: 'sad', about: null });
  return out;
}

export const MOMENT_MS = 3000;
export const MOMENT_MAX = 3; // 한 화면에 이만큼까지
const REASON_MINS = 60; // 말풍선이 진 뒤에도 게임 시간으로 이만큼은 까닭을 볼 수 있다
/** 마지막으로 띄운 말풍선. 화면만 기억하고 저장하지 않는다 */
const lastShown = new WeakMap<Npc, { moment: Moment; at: number }>();
/** 고른 사람 카드에 쓰는, 말풍선이 뜬 까닭. 말풍선이 뜬 적 없으면 빈 글 */
export function bubbleReason(n: Npc, mins: number): string {
  const lasting = npcBubbleOf(n, mins);
  if (lasting) {
    if (lasting.kind === 'emotion' && lasting.emotion === 'sleepy') return '';
    const speech = activeSpeech(n, mins);
    return lasting.kind === 'emotion' && lasting.emotion === 'dots' && speech ? `“${speech.text}”` : moodLine(n, mins);
  }
  const last = lastShown.get(n);
  if (!last || mins < last.at || mins - last.at > REASON_MINS) return '';
  const { about } = last.moment;
  if (!about) return moodLine(n, mins);
  if ('drama' in about) return dramaLine(n, about.drama, about.drama.until <= mins);
  if ('thought' in about) return thoughtLine(n, about.thought, Math.floor(mins / 1440));
  return talkSentence(n, about.talk, (about.other !== undefined && G.npcs.find((o) => o.id === about.other)?.name) || '누군가', last.at);
}
interface Shown { seen: Set<string>; now?: { moment: Moment; from: number } }

/** 화면에 보이는 사람 가운데 누구에게 말풍선을 띄울지 고른다. busy = 끝날 때까지 뜨는 말풍선이 이미 있는 사람 */
export function momentBoard() {
  const memory = new WeakMap<Npc, Shown>();
  return (people: readonly { n: Npc; busy: boolean }[], mins: number, now: number): Map<Npc, Moment> => {
    const on: { n: Npc; moment: Moment }[] = [];
    const waiting: { n: Npc; moment: Moment; shown: Shown }[] = [];
    for (const { n, busy } of people) {
      let shown = memory.get(n);
      if (!shown) memory.set(n, shown = { seen: new Set() });
      const all = momentsOf(n, mins);
      // 다투거나 이야기한 일이 그대로 기억이 된 것이면 한 번으로 친다
      if (busy || all.some((m) => m.rank < 2)) for (const m of all) if (m.rank === 2) shown.seen.add(m.key);
      if (busy) { shown.now = undefined; continue; }
      if (shown.now && (now - shown.now.from >= MOMENT_MS || now < shown.now.from)) shown.now = undefined;
      const fresh = all.find((m) => !shown.seen.has(m.key));
      if (shown.now && !(fresh && fresh.rank < shown.now.moment.rank)) on.push({ n, moment: shown.now.moment });
      else if (fresh) waiting.push({ n, moment: fresh, shown });
    }
    waiting.sort((a, b) => a.moment.rank - b.moment.rank);
    for (const { n, moment, shown } of waiting) {
      if (on.length >= MOMENT_MAX) {
        // 자리가 없으면 덜 급한 것이 비켜 준다. 비켜 줄 것이 없으면 자리가 날 때까지 기다린다
        const last = on.reduce((a, b) => (b.moment.rank > a.moment.rank ? b : a));
        if (last.moment.rank <= moment.rank) continue;
        on.splice(on.indexOf(last), 1);
        memory.get(last.n)!.now = undefined;
      }
      shown.seen.add(moment.key);
      shown.now = { moment, from: now };
      lastShown.set(n, { moment, at: mins });
      on.push({ n, moment });
    }
    return new Map(on.map(({ n, moment }) => [n, moment]));
  };
}
