import chatter from '../../../data/dialogue/chatter.json';
import { fill } from '../core/korean';
import { hash01 } from '../core/random';

export type ChatterTopic = keyof typeof chatter;

export const chatterSummary: Record<ChatterTopic, string> = {
  weather: '{a:과/와} {b:이/가} 날씨 이야기를 나눴다.',
  news: '{a:과/와} {b:이/가} 마을 소식을 이야기했다.',
  mood: '{a:과/와} {b:이/가} 속이야기를 나눴다.',
  work: '{a:과/와} {b:이/가} 일 이야기를 나눴다.',
  quarrel: '{a:과/와} {b:이/가} 말다툼을 했다.',
  friendship: '{a:과/와} {b:이/가} 친구가 되었다.',
  affection: '{a:과/와} {b:이/가} 다정하게 이야기를 나눴다.',
  romance: '{a:과/와} {b:이/가} 마음을 확인하고 연인이 되었다.',
  food: '{a:이/가} {b}에게 {item} 한 자루를 건넸다.',
  money: '{a:이/가} {b}에게 4닢을 건넸다.',
  refusal: '{a:이/가} {b}에게 곡식을 청했으나 거절당했다.',
};

export function pickChatter(
  topics: readonly ChatterTopic[],
  aId: number,
  bId: number,
  mins: number,
  vars: Record<string, string | undefined>,
  saidA: readonly string[],
  saidB: readonly string[],
) {
  const first = Math.floor(hash01(aId, bId, mins) * topics.length);
  for (let offset = 0; offset < topics.length; offset++) {
    const topic = topics[(first + offset) % topics.length];
    const lines = chatter[topic];
    const start = Math.floor(hash01(bId, aId, mins + 1) * lines.a.length);
    for (let i = 0; i < lines.a.length; i++) {
      const index = (start + i) % lines.a.length;
      const a = fill(lines.a[index], vars);
      const b = fill(lines.b[index], vars);
      if (!a || !b || a.length > 40 || b.length > 40 || saidA.includes(a) || saidB.includes(b)) continue;
      return { topic, a, b };
    }
  }
  return null;
}
