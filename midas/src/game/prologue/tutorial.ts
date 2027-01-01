// 새 게임의 길잡이 (2026-12-30 사용자 결정, prologue.md "튜토리얼 3단계").
//
//   가방에 나무 롱소드 한 자루만 든 채 집에서 시작 → 화살표를 따라 중앙 여관 게시판 → 서쪽 지름길 도적 토벌 → 게시판에서 품삯을 받으면 끝난다.
//   - 저장에 남는 것은 P.tutorial 하나다. 어디까지 왔는지는 맡은 의뢰(G.questBoard)를 보고 안다. 없으면(옛 저장) 길잡이도 없다.
//   - 도적은 의뢰를 맡은 뒤에만 길목에 있다. 그래야 맡기 전에 주인공이나 토벌대가 치워 길이 막히는 일이 없다 (southwestPosts.ts postManned).
//   - 길잡이 동안 떠돌이 학자의 첫 만남은 미룬다 (scholar.ts).
import { G } from '../core/state';
import type { Pos } from '../core/types';
import { I, OUTDOOR_H, W, pass, stairWay, warpIn } from '../map/map';
import { cheb, roadPath } from '../map/path';
import { POSTS } from '../map/southwestPosts';
import { countItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { equippedIn } from '../rules/weapons';
import { QUEST_SIGN, signFront } from '../rules/wayfinding';
import { say } from '../ui/choice';
import type { JournalGoal } from '../ui/objective';

/** 길잡이가 맡기는 토벌 */
export const TUTORIAL_POST = 'shortcut';

export const tutorialOn = () => P.tutorial === 'on' && (P.story === 'ch6' || P.story === 'main') && !P.gone && !pMonster();
/** 길잡이 동안의 그 의뢰인가. 기한도 금고 사정도 보지 않는다 (village/questBoard.ts) */
export const tutorialQuest = (id: string | undefined) => id === TUTORIAL_POST && tutorialOn();
/** 그 의뢰를 맡았고 아직 이기지 않았다 */
export const tutorialHunting = () => { const t = G.questBoard?.taken; return tutorialQuest(t?.id) && !t!.won; };

/** 5장을 연 바로 뒤 (main.ts). [게임 시작]과 [테스트]가 같다 */
export function startTutorial() {
  P.tutorial = 'on';
  say('나레이션', '오른팔은 나와 배부름을 나눠 쓴다. 배부름이 0이 되면 나는 오른팔에게 먹혀 죽는다.');
  say('나레이션', '먹을 것을 구하려면 밭을 일구거나 돈을 벌어야 한다. 그런데 도구가 하나도 없다.');
  say('나레이션', '돈을 벌 길은 둘이다. 잡화점에 내 몸을 팔거나, 여관에서 의뢰를 받거나.');
  say('나레이션', '노란 화살표를 따라 여관부터 가 보자.');
}

/** 품삯을 받았다 (village/questBoard.ts collectPay) */
export function endTutorial() {
  P.tutorial = 'done';
}

/** 목표 장부: 의뢰를 맡기 전까지. 맡은 뒤에는 의뢰 목표가 대신한다 (ui/objective.ts) */
export function tutorialEntry(): JournalGoal | null {
  if (!tutorialOn() || G.questBoard?.taken) return null;
  return {
    id: 'tutorial', urgent: true, title: '여관에서 토벌 맡기',
    next: `${countItem(P.inv, 'longsword') && !equippedIn(P, 'weapon') ? '가방의 [장비]에서 나무 롱소드를 끼우고, ' : ''}화살표를 따라 중앙 여관 게시판으로 가서 [토벌]을 맡는다`,
    detail: '돈이 급하면 잡화점에 신체를 팔 수도 있다. 판 부위는 돌아오지 않는다.',
  };
}

// ───────── 화살표가 가리킬 곳 (그리기는 ui/guideArrow.ts) ─────────

const CUT = POSTS.find((p) => p.id === TUTORIAL_POST)!;

/** 주인공에서 도적 구역 네모까지의 거리 */
export const cutAway = () => Math.max(CUT.rect[0] - P.x, P.x - CUT.rect[2], CUT.rect[1] - P.y, P.y - CUT.rect[3], 0);
/** 화살표와 앞장선 동창(schoolmate.ts)이 가는 곳 */
export const cutFront = (): Pos => [CUT.foes[0].at[0], CUT.foes[0].at[1]];
/** 큰길을 따라가는 길. 바깥에서 바깥으로 갈 때는 굴이나 남의 집을 지나지 않는다 */
export function findWay(from: { x: number; y: number }, g: Pos): number[] {
  const outside = from.y < OUTDOOR_H && g[1] < OUTDOOR_H;
  return roadPath(from.x, from.y, g[0], g[1], outside ? (x, y) => y < OUTDOOR_H && pass(x, y) : pass) ?? [];
}

/** 지금 가야 할 칸. 다 왔으면 null. 이긴 뒤에는 가리키지 않는다. 품삯 받을 곳은 의뢰 목표가 알려 준다 (2026-12-30 사용자 결정) */
function goal(): Pos | null {
  if (!tutorialOn() || G.questBoard?.taken?.won) return null;
  if (tutorialHunting()) return cutAway() === 0 ? null : cutFront();
  return signFront(QUEST_SIGN);
}

/** 한 번 찾은 길. 벗어나거나 갈 곳이 바뀔 때만 다시 찾는다. 화면만 쓰는 값이라 저장하지 않는다 */
let way: { to: number; from: number; path: number[] } | null = null;
const AHEAD = 6, STRAY = 3;
const at = (i: number) => ({ x: i % W, y: Math.floor(i / W) });

/** 이번에 걸어갈 구간. mark = 문이나 갈 곳(여기까지 걷는다), dir = 지금 걸을 쪽. 세계를 바꾸지 않는다 */
export function guideWay(): { mark: { x: number; y: number }; dir: Pos } | null {
  const g = goal();
  if (!g) return (way = null);
  const to = I(...g), here = I(P.x, P.y);
  if (here === to) return null;
  let k = -1;
  if (way?.to === to) {
    let near = STRAY + 1;
    way.path.forEach((i, n) => { const d = cheb(at(i), P); if (d <= STRAY && d <= near) { near = d; k = n; } });
  }
  if (k < 0 && !(way?.to === to && way.from === here)) {
    way = { to, from: here, path: [here, ...findWay(P, g)] };
    k = 0;
  }
  if (k < 0 || way!.path.length < 2) return null; // 지금 자리에서는 길이 없다. 움직이면 다시 찾는다
  const { path } = way!;
  let end = k;
  while (end + 1 < path.length && cheb(at(path[end]), at(path[end + 1])) <= 1) end++;
  const mark = at(path[end]), ahead = at(path[Math.min(end, k + AHEAD)]);
  // 문 칸에 서 있으면 문 안쪽(바깥 문은 위, 실내 출구는 아래, 계단은 옆)으로 한 걸음 더 간다
  if (ahead.x === P.x && ahead.y === P.y) {
    const [dx, dy] = stairWay.get(here)?.[0] ?? (warpIn.has(here) ? [0, -1] : [0, 1]);
    return { mark, dir: [dx, dy] };
  }
  return { mark, dir: [ahead.x - P.x, ahead.y - P.y] };
}
