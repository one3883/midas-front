// 왜 저런 얼굴인지를 조각을 이어 붙여 말한다: 때 + 무슨 일 + 어떤 마음 + 성미 (data/dialogue/moods.json, 드워프 포트리스식).
// "어제 바렛과 주먹다짐한 일을 떠올리며 이를 악문다. 받은 것은 꼭 갚는 성미다."
// 조각 고르기는 사람과 일로만 정해(hash01) 볼 때마다 바뀌지 않는다. 상태를 바꾸지 않는다.

import moods from '../../../data/dialogue/moods.json';
import { fill } from '../core/korean';
import { hash01 } from '../core/random';
import type { DramaKind, Feel, Npc, Thought, TraitName } from '../core/types';
import { feelOf } from './thoughts';

export type TalkKind = keyof typeof moods.talk;
const pick = (list: readonly string[], ...seed: [number, number, number]) => list[Math.floor(hash01(...seed) * list.length)];
const HIGH = 60, LOW = 40;

/** 성미 한마디. 그 마음과 이어지는 성향이 뚜렷한 사람에게만 붙는다 */
function temper(n: Npc, feel: Feel, seed: number): string {
  const fit = Object.entries(moods.temper[feel] as Record<string, string[]>).filter(([key]) => {
    const [trait, low] = key.split('_') as [TraitName, string?];
    return low ? n.tr[trait] <= LOW : n.tr[trait] >= HIGH;
  });
  if (!fit.length) return '';
  const [, lines] = fit[Math.floor(hash01(n.id, seed, 859) * fit.length)];
  return ` ${pick(lines, n.id, seed, 863)}`;
}
const compose = (n: Npc, feel: Feel, when: string, event: string, seed: number) =>
  fill(pick(moods.feel[feel], n.id, seed, 857), { event: `${when} ${event}` }) + temper(n, feel, seed);

/** 까닭을 모를 때의 겉모습 */
export const lookLine = (n: Npc, feel: Feel, seed: number) => pick(moods.look[feel], n.id, seed, 877);

/** 기억 하나. who = 상대 이름 (모르면 '누군가') */
export function memorySentence(n: Npc, t: Thought, who: string, today: number): string {
  const ago = today - t.day, when = ago <= 0 ? '오늘' : ago === 1 ? '어제' : ago < 10 ? '며칠 전' : '얼마 전';
  const seed = t.day * 31 + t.targetId;
  return compose(n, feelOf(t), when, fill(pick(moods.event[t.kind], n.id, seed, 881), { who }), seed);
}

/** 지금 벌어지는 일. who가 없으면 누구와인지 모른다 */
export function dramaSentence(n: Npc, kind: DramaKind, who: string | undefined, seed: number): string {
  const { named, unknown } = moods.now[kind];
  return who ? fill(pick(named, n.id, seed, 883), { who }) : pick(unknown, n.id, seed, 883);
}
export const DRAMA_FEEL: Record<DramaKind, Feel> = {
  quarrel: 'anger', brawl: 'anger', confront: 'anger', jealous: 'hurt', sided: 'anger', leaked: 'sorry', apology: 'sorry', reconcile: 'relief', avoid: 'fear',
};
/** 조금 전에 끝난 일 */
export const dramaAfter = (n: Npc, kind: DramaKind, who: string, seed: number) =>
  compose(n, DRAMA_FEEL[kind], '조금 전', fill(pick(moods.after[kind], n.id, seed, 887), { who }), seed);

export const talkSentence = (n: Npc, kind: TalkKind, who: string, seed: number) => fill(pick(moods.talk[kind], n.id, seed, 907), { who });
