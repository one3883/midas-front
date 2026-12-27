// 토벌대 네 사람의 하루 토벌: 의뢰 고르기 → 남서로 나가기 → 결과 → 돌아와 품삯 나누기 (계획 docs/quest-board-party.md).
//
//   08:30  게시판에서 한 장을 뗀다. 걸어서 닿는 자리만 고르고, 주인공이 맡은 것은 고르지 않는다. 품삯은 영주 금고에서 떼어 둔다
//   낮     그 자리 바로 밖까지 걸어가 낮 내내 싸운다. 저녁 6시에 여관에 닿도록 돌아서는 때를 길이로 정한다
//   돌아설 때  이겼으면 그 자리는 오늘만 빈다. 주인공이 먼저 비웠으면 허탕이다
//   18:00  이긴 품삯을 나눈다. 숙소에 묵는 두 사람이 있으면 집값을 모으라고 그 둘이 다 갖는다
//
// 고르기와 결과는 날짜로 정하는 해시라 마을 난수(chance·rpick)를 건드리지 않는다. 걷는 일과는 questParty.ts partyPlanFor.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Npc, Pos } from '../core/types';
import { W, epass, lordH } from '../map/map';
import { D4, roadPath } from '../map/path';
import { POSTS } from '../map/southwestPosts';
import { isDowned, isInjured } from '../units/body';
import { postCells } from '../units/postZones';
import { addNpcLog } from './farmEconomy';
import { festivalOf } from './festival';
import { isPartyMember, questBoardSpots, tripToday, TRIP_HOME, TRIP_START } from './questParty';
import { LORD_RESERVE, playerCleared, questOf, todaysPapers, type Quest } from './questBoard';

/** 해골 수마다 이길 확률 (임시값). 돌문 보스와 숲의 왕(4·5)에게는 늘 진다: 주인공이 잡을 몫이다 */
export const WIN_CHANCE: readonly number[] = [0, 0.6, 0.5, 0.35, 0, 0];
/** 한 턴(2분)에 네 칸 걷는다 (core/clock의 걸음 박자). 남과 부딪혀 멈추는 몫을 더 잡는다 */
const CELLS_PER_MIN = 2, SLACK = 12;

const living = () => G.npcs.filter(isPartyMember);
const fit = (n: Npc) => !isDowned(n.body) && !isInjured(n, G.mins) && !(n.jailedUntil && G.mins < n.jailedUntil) && n.body.몸통.hp >= n.body.몸통.max * 0.6 && n.carriedBy === undefined;

/** 쉬는 날인가: 폭풍·눈, 축제, 누가 다친 날 */
export const partyRests = (d: number) => G.weather === '폭풍' || G.weather === '눈' || !!festivalOf(d) || living().length < 2 || !living().every(fit);

/** 그 의뢰 자리 바로 밖에 네 사람이 설 칸과 게시판에서 거기까지의 걸음 수. 걸어서 못 가면(돌문·다리 너머) null */
export function tripRoute(q: Quest): { spots: Pos[]; steps: number } | null {
  const [bx, by] = questBoardSpots()[0];
  const path = roadPath(bx, by, q.at[0], q.at[1]);
  if (!path) return null;
  const post = POSTS.find((p) => p.id === q.id), zone = post ? postCells(post) : null;
  const edge = zone ? path.findIndex((i) => zone.has(i)) : path.length;
  const at = (zone ? edge : path.length) - 4;
  if (edge < 0 || at < 0) return null;
  // 걸어온 길 끝에서 가까운 칸부터 넷. 구역 안은 밟지 않는다
  const seen = new Set([path[at]]);
  const spots: Pos[] = [];
  for (const i of seen) {
    const x = i % W, y = Math.floor(i / W);
    spots.push([x, y]);
    if (spots.length === 4) return { spots, steps: at + 1 };
    for (const [dx, dy] of D4) if (epass(x + dx, y + dy) && !zone?.has(i + dx + dy * W)) seen.add(i + dx + dy * W);
  }
  return null;
}

function setOut(d: number) {
  if (partyRests(d)) return;
  const papers = todaysPapers()
    .filter((q) => q.id !== G.questBoard?.taken?.id && !playerCleared(q.id) && lordH.money >= q.pay + LORD_RESERVE)
    .map((q) => ({ q, k: hash01(d, q.at[0], 8821) }))
    .sort((a, b) => a.k - b.k);
  for (const { q } of papers) {
    const route = tripRoute(q);
    if (!route) continue;
    const walk = Math.ceil(route.steps / CELLS_PER_MIN) + SLACK;
    lordH.money -= q.pay;
    G.partyTrip = { day: d, id: q.id, pay: q.pay, spots: route.spots, arrive: TRIP_START + walk, back: TRIP_HOME - walk };
    for (const n of living()) addNpcLog(n, `${q.name} 의뢰를 들고 나섰다`);
    return;
  }
}

/** 낮 싸움이 끝나 돌아선다 */
function finish(d: number) {
  const trip = G.partyTrip!, q = questOf(trip.id)!;
  trip.result = playerCleared(trip.id, d) ? 'empty' : hash01(d, q.at[1], 8839) < WIN_CHANCE[q.skulls] ? 'won' : 'lost';
  if (trip.result !== 'won') {
    lordH.money += trip.pay; // 못 받은 품삯은 금고로 돌아간다
    trip.pay = 0;
    return;
  }
  // 주인공이 곁에 있어 서 있던 적도 함께 거둔다 (southwestPosts.ts postManned는 오늘 그 자리를 빈 것으로 본다)
  if (G.sel && 'post' in G.sel && G.sel.post === trip.id) G.sel = null;
  G.foes = G.foes.filter((f) => f.post !== trip.id);
}

/** 이긴 품삯을 나눈다 */
function sharePay() {
  const trip = G.partyTrip!, name = questOf(trip.id)?.name ?? '의뢰', all = living(), lodgers = all.filter((n) => n.lodger);
  if (!trip.pay) return;
  const takers = lodgers.length ? lodgers : all, share = takers.length ? Math.floor(trip.pay / takers.length) : 0;
  for (const n of takers) {
    if (n.lodger) n.purse = (n.purse ?? 0) + share;
    else {
      n.home.money += share;
      n.home.dailyEarned = (n.home.dailyEarned ?? 0) + share;
    }
    addNpcLog(n, `${name} 의뢰 품삯 ${share}닢을 받았다`);
  }
  lordH.dailySpent = (lordH.dailySpent ?? 0) + share * takers.length;
  lordH.money += trip.pay - share * takers.length; // 나누고 남은 닢
  trip.pay = 0;
}

/** 정시 사건 (village/events.ts timedEvents). d = 며칠째, t = 그날 몇 분째 */
export function questTripEvents(d: number, t: number) {
  const old = G.partyTrip;
  if (old && old.day !== d) {
    if (!old.result) lordH.money += old.pay; // 날을 건너뛴 판: 떼어 둔 품삯을 돌려준다
    G.partyTrip = null;
  }
  if (t === TRIP_START) setOut(d);
  const trip = tripToday();
  if (!trip) return;
  if (!trip.result && t >= trip.back) finish(d);
  if (trip.result && t >= TRIP_HOME) sharePay();
}
