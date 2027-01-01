// 토벌대 네 사람의 하루 토벌: 의뢰 고르기 → 남서로 나가기 → 결과 → 돌아와 품삯 나누기 (계획 docs/quest-board-party.md).
//
//   08:30  게시판에서 한 장을 뗀다. 걸어서 닿는 자리만 고르고, 주인공이 맡은 것은 고르지 않는다. 품삯은 영주 금고에서 떼어 둔다
//   7일에 하루는 의뢰 대신 크레이터 턱에 올라 아래의 보스에게 한 방만 쏘고 온다
//   낮     그 자리 바로 밖까지 걸어가 낮 내내 싸운다. 저녁 6시에 여관에 닿도록 돌아서는 때를 길이로 정한다
//   돌아설 때  판에서 한 방을 쏜 날(크레이터 날 포함)이면 폭발이 쏘고 쓰러진다. 주인공이 가까이 있으면 화면이 번쩍인다. 그 뒤로는 동료가 들고 다닌다 (questCarry.ts)
//             이겼으면 그 자리는 오늘만 빈다. 주인공이 먼저 비웠으면 허탕이다
//   18:00  이긴 품삯을 나눈다. 숙소에 묵는 두 사람이 있으면 집값을 모으라고 그 둘이 다 갖는다
//
// 의뢰 고르기는 날짜 해시, 승패는 도착할 때 고정된 시드로 실제로 싸워 정하므로(questBattle.ts) 보든 안 보든 같고 마을 난수(chance·rpick)를 건드리지 않는다. 걷는 일과는 questParty.ts partyPlanFor.
import { hurtBody } from '../combat/rowDuel';
import { questHash } from './questHash';
import { G, glowers } from '../core/state';
import type { Npc, PartyFight, PartyTrip, Pos } from '../core/types';
import { W, epass, lordH } from '../map/map';
import { D4, roadPath } from '../map/path';
import { POSTS } from '../map/southwestPosts';
import { P } from '../player/player';
import { playSfx } from '../ui/sfx';
import { isDowned, isInjured } from '../units/body';
import { STORY } from '../rules/storySwitch';
import { FOREST_KING_NAME, forestKingFell, forestKingOf } from '../units/forestKing';
import { postCells } from '../units/postZones';
import { postManned } from './southwestPosts';
import { assignRescuer } from './downedHelp';
import { runQuestBattle } from './questBattle';
import { carryTurn } from './questCarry';
import { depositPartyCores } from './questCoreDelivery';
import { livingParty as living, splitPartyPay } from './questRewards';
import { addNpcLog } from './farmEconomy';
import { festivalOf } from './festival';
import { BLAST_GATHER, questBoardSpots, onTrip, tripToday, TRIP_HOME, TRIP_START } from './questParty';
import { ETERNAL_TERMS, LORD_RESERVE, playerCleared, questOf, todaysPapers, type Quest } from './questBoard';

/** 한 턴(2분)에 네 칸 걷는다 (core/clock의 걸음 박자). 남과 부딪혀 멈추는 몫을 더 잡는다 */
const CELLS_PER_MIN = 2, SLACK = 12;

/** 크레이터에 가는 날: 7일에 하루. 안내판대로 돌문 옆 계단으로 올라 턱 위에 선다 (문 앞을 막지 않는다) */
export const RIM_EVERY = 7, RIM_AT: Pos = [19, 221];
/** 쏘기 전에 몸이 빛나는 색 */
const DUST = [255, 196, 96] as const;

/** 하늘의 번쩍임 (화면 전용, render/render.ts). at = 터진 순간(performance.now), x·y = 터진 칸 */
export const skyFlash = { at: -Infinity, x: 0, y: 0 };
/** 번쩍임이 보이는 거리 (칸). 가장 넓은 크레이터의 가장자리에서 조금 더 물러선 데까지 */
const FLASH_NEAR = 24;
/** 주인공이 터진 곳 가까이 있나. 관전에는 주인공이 없어 화면을 덮지 않고 터진 자리의 빛만 남긴다 (render/render.ts) */
export const flashNear = () => !P.gone && Math.max(Math.abs(P.x - skyFlash.x), Math.abs(P.y - skyFlash.y)) <= FLASH_NEAR;

/** 의뢰에 나설 만큼 성한가 (철의 기사 쪽도 같은 기준이다: knightTrip.ts) */
export const fit = (n: Npc) => !isDowned(n.body) && !isInjured(n, G.mins) && !(n.jailedUntil && G.mins < n.jailedUntil) && n.body.몸통.hp >= n.body.몸통.max * 0.6 && n.carriedBy === undefined;

/** 쉬는 날인가: 폭풍·눈, 축제, 누가 다친 날 */
export const partyRests = (d: number) => G.weather === '폭풍' || G.weather === '눈' || !!festivalOf(d) || living().length < 2 || !living().every(fit);

/** 그 의뢰 자리 바로 밖에 네 사람이 설 칸과 게시판에서 거기까지의 걸음 수. 걸어서 못 가면(돌문·다리 너머) null */
export const tripRoute = (q: Pick<Quest, 'id' | 'at'>) => routeFrom(q, questBoardSpots()[0]);
/** 게시판이 아닌 데서 나서는 길 (철의 기사: knightTrip.ts) */
export function routeFrom(q: Pick<Quest, 'id' | 'at'>, [bx, by]: Pos): { spots: Pos[]; steps: number } | null {
  const path = roadPath(bx, by, q.at[0], q.at[1]);
  if (!path) return null;
  const post = POSTS.find((p) => p.id === q.id), zone = post ? postCells(post) : null;
  const edge = zone ? path.findIndex((i) => zone.has(i)) : path.length;
  const at = q.id === 'crater' ? path.length - 1 : (zone ? edge : path.length) - 4;
  if ((edge < 0 && q.id !== 'crater') || at < 0) return null;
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

export const walkOf = (steps: number) => Math.ceil(steps / CELLS_PER_MIN) + SLACK;
function depart(d: number, id: string, pay: number, route: NonNullable<ReturnType<typeof tripRoute>>, more: Partial<PartyTrip> = {}) {
  const walk = walkOf(route.steps);
  lordH.money -= pay;
  G.partyTrip = { day: d, id, pay, spots: route.spots, arrive: TRIP_START + walk, back: TRIP_HOME - walk, ...more };
}

function setOut(d: number, was?: PartyTrip['was']) {
  if (partyRests(d)) return;
  if (d % RIM_EVERY === RIM_EVERY - 1 && postManned(POSTS.find((p) => p.id === 'crater')!, d)) {
    const rim = tripRoute({ id: 'crater', at: RIM_AT });
    if (rim) {
      depart(d, 'crater', 0, rim, { rim: true, was });
      for (const n of living()) addNpcLog(n, '크레이터 턱으로 나섰다');
      return;
    }
  }
  const papers = todaysPapers()
    .filter((q) => !q.food && !q.goods && !(q.id in ETERNAL_TERMS) && q.id !== G.questBoard?.taken?.id && !playerCleared(q.id) && lordH.money >= q.pay + LORD_RESERVE)
    .map((q) => ({ q, k: questHash(d, q.at[0], 8821) }))
    .sort((a, b) => a.k - b.k);
  for (const { q } of papers) {
    const route = tripRoute(q);
    if (!route) continue;
    depart(d, q.id, q.pay, route, { was });
    for (const n of living()) addNpcLog(n, `${q.name} 의뢰를 들고 나섰다`);
    return;
  }
}

/** 실제 판에서 폭발이 한 방을 쐈나. 못 쏜 날과 허탕 친 날에는 번쩍이지도 쓰러지지도 않는다 */
const shotInFight = (trip: PartyTrip) => typeof trip.fight?.firedRound === 'number';

/** 폭발이 하루치 빛가루를 한꺼번에 띄워 터뜨리고 쓰러진다 */
function fire(trip: PartyTrip) {
  const n = G.npcs.find((m) => m.partyRole === 'blast');
  if (!n || isDowned(n.body) || !onTrip(n)) return;
  trip.fired = true;
  n.path = [];
  const [x0, y0, x1, y1] = POSTS.find((p) => p.id === trip.id)?.rect ?? [n.x, n.y, n.x, n.y];
  Object.assign(skyFlash, { at: performance.now(), x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2 });
  if (!P.gone && Math.max(Math.abs(P.x - n.x), Math.abs(P.y - n.y)) <= 60) playSfx('cast_burst', n); // 큰 소리는 60칸까지 들린다
}

/** 판의 결과를 토벌대 네 사람의 몸에 한 번만 옮긴다. 숨이 끊어진 사람은 죽지 않고 쓰러진다(isDowned) */
function applyPartyWounds(d: number, fight: PartyFight) {
  for (const from of fight.crew) {
    const after = fight.crewAfter.find((c) => c.role === from.role);
    const n = G.npcs.find((m) => m.partyRole === from.role);
    if (!after || !n) continue;
    if (after.ratio <= 0) {
      hurtBody(n.body, from.from);
      n.body.몸통.hp = 0;
      n.downSince = d;
      n.key = null;
      n.path = [];
      n.anchor = null;
    } else {
      hurtBody(n.body, from.from - after.ratio);
    }
  }
}

/** 진 판의 적 상처를 반영한다: 체력 0은 사라지고, 한 방에 맞았거나 이미 더디게 아물던 적만 상처가 남는다 */
function applyLostFoes(trip: PartyTrip) {
  const fight = trip.fight;
  if (!fight) return;
  const hitSet = new Set(fight.blastHit ?? []);
  if (trip.id === 'forestKing') {
    const fk = forestKingOf();
    if (!fk) return;
    const res = fight.foeAfter.find((f) => f.slot === 0);
    if (hitSet.has(0) || fk.slowHeal) {
      fk.hp = Math.max(1, Math.min(fk.max, Math.round(fk.max * (res?.ratio ?? 1))));
      if (fk.hp < fk.max) fk.slowHeal = true;
      else delete fk.slowHeal;
    } else {
      fk.hp = fk.max;
      delete fk.slowHeal;
    }
    return;
  }
  const post = POSTS.find((p) => p.id === trip.id);
  if (!post) return;
  const state: NonNullable<PartyTrip['foeState']> = {};
  for (let slot = 0; slot < post.foes.length; slot++) {
    const spec = post.foes[slot];
    const res = fight.foeAfter.find((f) => f.slot === slot);
    const ratio = res?.ratio ?? 1;
    const live = G.foes.find((f) => f.post === trip.id && f.slot === slot);
    if (ratio <= 0 || trip.foeState?.[slot]?.hp === 0) {
      state[slot] = { hp: 0, at: G.mins };
      if (live) {
        if (G.sel === live) G.sel = null;
        G.foes = G.foes.filter((f) => f !== live);
      }
      continue;
    }
    const prevSlow = !!live?.slowHeal || !!trip.foeState?.[slot]?.slowHeal;
    if (hitSet.has(slot) || prevSlow) {
      const hp = Math.max(1, Math.min(spec.hp, Math.round(spec.hp * ratio)));
      const slow = hp < spec.hp;
      state[slot] = { hp, at: G.mins, ...(slow ? { slowHeal: true as const } : {}) };
      if (live) {
        live.hp = hp;
        if (slow) live.slowHeal = true;
        else delete live.slowHeal;
      }
    } else {
      state[slot] = { hp: spec.hp, at: G.mins };
      if (live) {
        live.hp = live.max;
        delete live.slowHeal;
      }
    }
  }
  trip.foeState = state;
}

/** 판에 섰던 적과 돌아설 때 본 상처만 대화용으로 남긴다. */
function rememberFight(trip: PartyTrip) {
  const fight = trip.fight;
  if (!fight?.foeFrom.length) return;
  const king = trip.id === 'forestKing';
  const postFoes = POSTS.find((p) => p.id === trip.id)?.foes;
  G.partyTale = {
    day: trip.day, id: trip.id, won: fight.won, fired: fight.firedRound !== null,
    foes: fight.foeFrom.map(({ slot, ratio }) => ({
      slot, name: king ? FOREST_KING_NAME : postFoes![slot].name,
      from: ratio, after: fight.foeAfter.find((f) => f.slot === slot)?.ratio ?? ratio,
      hit: fight.blastHit?.includes(slot) ?? false,
      slowHeal: !!(king ? forestKingOf()?.slowHeal : trip.foeState?.[slot]?.slowHeal),
    })),
  };
}

/** 낮 싸움이 끝나 돌아선다 */
function finish(d: number) {
  const trip = G.partyTrip!;
  if (trip.rim) {
    fire(trip);
    trip.result = 'rim';
    if (trip.fired) {
      const crater = POSTS.find((p) => p.id === 'crater');
      const top = crater?.foes.findIndex((f) => f.boss) ?? 0, hp = crater ? Math.round(crater.foes[top].hp * 0.9) : 0;
      if (crater) trip.foeState = { [top]: { hp, at: G.mins, slowHeal: true } };
      for (const f of G.foes) if (f.post === 'crater' && f.slot === top) { f.hp = Math.min(f.hp, hp); f.slowHeal = true; } // 곁에서 보고 있었으면 서 있던 보스도 그 자리에서 깎이고 더디게 아문다
    }
    return;
  }
  if (playerCleared(trip.id, d)) {
    trip.result = 'empty';
    lordH.money += trip.pay;
    trip.pay = 0;
    return;
  }
  if (!trip.fight) trip.fight = runQuestBattle(d, trip.id) ?? undefined; // 옛 저장·시간 건너뛰기
  if (shotInFight(trip)) fire(trip);
  trip.result = trip.fight?.won ? 'won' : 'lost';
  if (trip.fight) applyPartyWounds(d, trip.fight);
  // 쓰러진 동료가 있으면 메이브를 들기 전에 먼저 의원 이송을 맡긴다
  for (const n of living()) if (isDowned(n.body)) assignRescuer(n);
  if (trip.result !== 'won') {
    lordH.money += trip.pay; // 못 받은 품삯은 금고로 돌아간다
    trip.pay = 0;
    applyLostFoes(trip);
    rememberFight(trip);
    return;
  }
  if (trip.id === 'forestKing') {
    const fk = forestKingOf();
    if (fk) {
      if (G.sel === fk) G.sel = null;
      G.foes = G.foes.filter((f) => f !== fk);
    }
    forestKingFell();
    if (STORY.scholar) (G.partyCore ??= { held: 0, stocked: 0 }).held++;
    rememberFight(trip);
    return;
  }
  // 주인공이 곁에 있어 서 있던 적도 함께 거둔다 (southwestPosts.ts postManned는 오늘 그 자리를 빈 것으로 본다)
  if (G.sel && 'post' in G.sel && G.sel.post === trip.id) G.sel = null;
  G.foes = G.foes.filter((f) => f.post !== trip.id);
  rememberFight(trip);
}

/** 이긴 품삯을 나눈다 */
function sharePay() {
  const trip = G.partyTrip!, name = questOf(trip.id)?.name ?? '의뢰';
  if (!trip.pay) return;
  const paid = splitPartyPay(trip.pay, (n, share) => addNpcLog(n, `${name} 의뢰 품삯 ${share}닢을 받았다`));
  lordH.dailySpent = (lordH.dailySpent ?? 0) + paid;
  lordH.money += trip.pay - paid;
  trip.pay = 0;
}

/** 정시 사건 (village/events.ts timedEvents). d = 며칠째, t = 그날 몇 분째 */
export function questTripEvents(d: number, t: number) {
  const old = G.partyTrip;
  if (old && (d - old.day > 1 || (d !== old.day && t >= TRIP_START))) { // 다음 토벌에 나설 때까지 남겨 둔다: 새벽까지 꼼짝 못 하는 폭발과 어제 이야기가 읽는다
    if (!old.result) lordH.money += old.pay; // 날을 건너뛴 판: 떼어 둔 품삯을 돌려준다
    for (const f of G.foes) if (f.post === old.id && f.aggr) { f.hp = f.max; delete f.slowHeal; } // 구역 적의 지침은 하루뿐이다 (숲의 왕은 별도)
    G.partyTrip = null;
  }
  carryTurn();
  if (t === TRIP_START) setOut(d, old && old.day === d - 1 && old.result ? { id: old.id, result: old.result } : undefined);
  const trip = tripToday();
  if (t >= TRIP_START && (!trip || trip.result)) depositPartyCores();
  if (!trip) return;
  // 도착한 첫 턴에 대열 전투를 한 번만 돌려 결과를 적어 둔다 (크레이터 날에는 돌리지 않는다)
  if (!trip.result && !trip.rim && !trip.fight && t >= trip.arrive) {
    trip.fight = runQuestBattle(d, trip.id) ?? undefined;
  }
  if (t === trip.back - BLAST_GATHER && (trip.rim || (shotInFight(trip) && !playerCleared(trip.id, d)))) {
    const n = G.npcs.find((m) => m.partyRole === 'blast');
    if (n && onTrip(n)) glowers.push({ n, c: [...DUST], until: G.mins + BLAST_GATHER });
  }
  if (!trip.result && t >= trip.back) { finish(d); carryTurn(); }
  if (trip.result && t >= TRIP_HOME) sharePay();
}
