/**
 * 이야기꾼의 한 수 (2026-12-29 사용자 결정, docs/emergent-story.md "이야기꾼").
 *
 *   - 새 판의 첫 저녁에는 한 사람이 유물이 된다. 이야기꾼이 사람을 부르는 것은 이 한 번뿐이다.
 *   - 그 뒤로는 저마다의 사정으로 몸을 바꾼다(familyDevotion.ts·economy.ts). 그때 마을이 심심하면
 *     (storyteller.ts dullTown) 그 사람이 뒤틀린다(economy.ts beginTransform). 바꾸는 사람이 없으면 아무 일도 없다.
 *
 * 온몸을 바꾸는 집은 하루에 한 집이다. 겹치면 오래 기다린 집부터 하루씩 미룬다(familyDevotion.ts).
 *
 * 고르는 것은 때와 사람뿐이다. 그 뒤(가공비 구하기, 원한, 슬픔)는 모두 원래 규칙이 정한다.
 */
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { houses } from '../map/map';
import { family } from '../units/people';
import { beginTransform } from './economy';
import { isExtra } from './extras';
import { couldBeWhole, pressersOf } from './familyDevotion';
import { hasSchoolRoute } from './knightSchool';

/** 저녁에 식구가 집에 모이는 때 */
const FROM = 18 * 60;

function choose(d: number): { n: Npc; folk: Npc[] } | undefined {
  return houses.flatMap((h) => {
    const folk = family(h);
    return folk.filter((n) => isExtra(n) && couldBeWhole(n, folk) && !hasSchoolRoute(n)).map((n) => ({ n, folk }));
  }).sort((a, b) => b.n.home.hunger - a.n.home.hunger || a.n.home.money - b.n.home.money || lot01(a.n.id, d, 1783) - lot01(b.n.id, d, 1783))[0];
}

/** 매 턴 불린다 (village/events.ts). 난수를 쓰지 않는다 */
export function stepStoryBeat(d: number, t: number) {
  if (t < FROM || t % 10 !== 0) return;
  const teller = (G.teller ??= { day: d }); // 옛 저장은 오늘부터 센다
  if (teller.day !== undefined) return;
  const pick = choose(d);
  if (!pick) return; // 집에 마땅한 사람이 없으면 다음 10분에 다시 본다
  beginTransform(pick.n, false, { pressers: pressersOf(pick.n, pick.folk, d) });
  G.teller = { ...G.teller, day: d };
}
