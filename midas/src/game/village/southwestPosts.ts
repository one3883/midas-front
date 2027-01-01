// 남서 구역의 적이 나타나고 사라지는 때와 전리품 (자료 map/southwestPosts.ts, 움직임 units/postFoes.ts).
//
//   - 회관 던전의 적처럼 주인공이 가까이 있을 때만 세계에 있다. 멀어지면 거두므로 주민의 하루나 떠도는 적의 셈에 섞이지 않는다.
//   - 이기면 그날을 적어 두고, 정한 날이 지나야 다시 나온다. 달아나면 살아남은 적이 성한 몸으로 그대로 있다.
//   - 숲길 길목의 도적은 날마다 절반의 확률로 나와 있다. 날짜로 정하므로(hash01) 그날 안에는 바뀌지 않는다.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { SEASON_DAYS, dayOf, seasonOf } from '../core/time';
import type { Foe } from '../core/types';
import { ETERNAL_POSTS } from '../map/eternalPosts';
import { OUTDOOR_H } from '../map/map';
import { cheb } from '../map/path';
import { POSTS, type Post } from '../map/southwestPosts';
import { ROAD_PACKS, isRoadPack, roadPackById } from '../map/southwestRoadPacks';
import { ITEM_NAMES } from '../player/inventory';
import { receive } from '../player/pickup';
import { P, pMonster } from '../player/player';
import { MAT_COLOR } from '../units/people';
import { postFoeStep } from '../units/postFoes';
import { postById, postSpec } from '../units/postZones';
import { TUTORIAL_POST, tutorialHunting, tutorialOn } from '../prologue/tutorial';
import { takeSpoils } from './bodySpoils';
import { fieldTrips } from './fieldTrips';

/** 저장에 남는 것. near = 지금 곁이라 살펴본 자리, won = 자리마다 마지막으로 이긴 날, fled = 큰길 무리에게서 마지막으로 달아난 날 */
export interface SouthwestPosts { near: string[]; won: Record<string, number>; fled?: Record<string, number> }
const NEAR = 40, FAR = 52;
const FIELD_POSTS = [...POSTS, ...ROAD_PACKS];
/** 주인공에서 구역 네모까지의 거리 */
const away = ({ rect: [x0, y0, x1, y1] }: Post) => Math.max(x0 - P.x, P.x - x1, y0 - P.y, P.y - y1, 0);
const TRAITS = { 연방신뢰: 15, 인정: 30, 자기보호: 65, 야망: 60, 의리: 40, 사교성: 35 };

/** 오늘 이 자리에 적이 나와 있나 */
export function postManned(p: Post, day = dayOf()): boolean {
  if (p.id === TUTORIAL_POST && tutorialOn()) return tutorialHunting(); // 길잡이 동안은 의뢰를 맡은 주인공만 만난다
  const won = G.swPosts?.won[p.id];
  if (won !== undefined && day - won < p.days) return false;
  if (isRoadPack(p)) return !tutorialOn() && p.season === seasonOf(day);
  if (G.partyTrip?.day === day && G.partyTrip.id === p.id && G.partyTrip.result === 'won') return false; // 토벌대가 이긴 자리는 그날만 빈다
  if (fieldTrips(day).some((t) => t.id === p.id && t.result === 'won')) return false; // 철의 기사 일행·주민 파티·라그나도 같다
  return p.chance === undefined || hash01(day, p.rect[0], 6151) < p.chance;
}
/** 오늘 구역 적(slot)의 현재 체력과 더디게 아묾 상태. 그날 쓰러졌으면 null */
export function postFoeState(postId: string, slot: number, max: number): { hp: number; slowHeal?: true } | null {
  const trip = G.partyTrip;
  if (!trip || trip.day !== dayOf() || trip.id !== postId || !trip.foeState) return { hp: max };
  const st = trip.foeState[slot];
  if (!st) return { hp: max };
  if (st.hp <= 0) return null;
  if (!st.slowHeal) return { hp: Math.min(max, st.hp) };
  const elapsed = Math.max(0, Math.floor(G.mins / 60) - Math.floor(st.at / 60));
  const hp = Math.min(max, st.hp + elapsed);
  return hp < max ? { hp, slowHeal: true } : { hp };
}

/** 주인공과의 싸움 결과를 오늘 구역 적 상태(PartyTrip.foeState)에 적는다 */
export function syncPostFoeState(f: Foe, dead: boolean) {
  if (!f.post || f.slot === undefined) return;
  const trip = G.partyTrip;
  if (!trip || trip.day !== dayOf() || trip.id !== f.post) return;
  trip.foeState ??= {};
  if (dead) trip.foeState[f.slot] = { hp: 0, at: G.mins };
  else if (f.slowHeal && f.hp < f.max) trip.foeState[f.slot] = { hp: f.hp, at: G.mins, slowHeal: true };
  else trip.foeState[f.slot] = { hp: f.max, at: G.mins };
}

export const makePostFoe = (p: Post, slot: number): Foe => {
  const s = p.foes[slot];
  const st = postFoeState(p.id, slot, s.hp);
  return {
    kind: s.kind, name: s.name, mat: s.mat, color: s.mat ? MAT_COLOR[s.mat] : undefined, x: s.at[0], y: s.at[1],
    hp: st ? st.hp : 0, max: s.hp, armor: 0, dmg: 3, hit: 0.5, sleep: 0,
    // 큰길 무리의 적대는 주인공 일행을 상대하는 시야 코드에서만 읽는다.
    aggr: !isRoadPack(p), sight: p.gate ? 12 : 8, facing: [0, p.gate === 'rocks' ? 1 : -1], desc: s.desc, tr: s.kind === 'bandit' ? { ...TRAITS } : undefined,
    post: p.id, slot, gate: p.gate, ...(st?.slowHeal ? { slowHeal: true as const } : {}),
  };
};

const visibleSlots = (p: Post) => isRoadPack(p) ? [p.visible] : p.foes.map((_, slot) => slot);
const removePostFoes = (id: string) => {
  if (G.sel && 'post' in G.sel && G.sel.post === id) G.sel = null;
  G.foes = G.foes.filter((f) => f.post !== id);
};

/**
 * 관전에서만 보이는 구역 적. 주인공이 없어 세계에는 세우지 않고(보기만 해서는 마을의 일이 달라지지 않는다) 화면에만 둔다.
 * G.foes에 없으므로 주민·저장·난수에 닿지 않는다. 토벌대가 이긴 자리는 본편처럼 그날 빈다.
 */
let shown: Foe[] = [];
export const watchFoes = (): readonly Foe[] => (P.spectator ? shown : []);
function watchPostsTurn() {
  shown = FIELD_POSTS.flatMap((p) => {
    if (!postManned(p)) return [];
    const here = shown.filter((f) => f.post === p.id);
    if (!here.length) return visibleSlots(p).map((slot) => makePostFoe(p, slot)).filter((f) => f.hp > 0);
    return here.filter((f) => {
      const st = postFoeState(p.id, f.slot ?? 0, f.max);
      if (!st) return false;
      f.hp = st.hp;
      if (st.slowHeal) f.slowHeal = true;
      else delete f.slowHeal;
      return true;
    });
  });
  if (G.sel && 'post' in G.sel && G.sel.post && !shown.includes(G.sel as Foe)) G.sel = null;
  for (const f of shown) postFoeStep(f, shown);
}

/** 매 턴 (world.ts): 다가가면 적을 세우고 멀어지면 거둔다. 외출 길에는 정해진 싸움만 있으므로 세우지 않는다 */
export function southwestPostsTurn() {
  if (P.spectator) return watchPostsTurn();
  // 집 안·굴 방은 지도 아래쪽에 붙여 놓은 자리라 칸 거리로 재면 안 된다
  const off = P.y >= OUTDOOR_H || P.gone || pMonster() || G.outing?.phase === 'out' || G.outing?.phase === 'back';
  for (const p of FIELD_POSTS) {
    const near = !!G.swPosts?.near.includes(p.id), d = off ? Infinity : away(p);
    if (isRoadPack(p) && !postManned(p)) {
      if (near) G.swPosts!.near = G.swPosts!.near.filter((id) => id !== p.id);
      if (G.foes.some((f) => f.post === p.id)) removePostFoes(p.id);
      continue;
    }
    // 자리의 적이 바뀌기 전의 저장이면 지금 자리표대로 다시 세운다
    if (near && d <= FAR && G.foes.some((f) => f.post === p.id && (f.kind !== p.foes[f.slot ?? 0]?.kind || (!isRoadPack(p) && f.name !== p.foes[f.slot ?? 0]?.name)))) {
      removePostFoes(p.id);
      for (const slot of visibleSlots(p)) { const f = makePostFoe(p, slot); if (f.hp > 0) G.foes.push(f); }
    }
    if (!near && d <= NEAR) {
      G.swPosts ??= { near: [], won: {} };
      G.swPosts.near.push(p.id);
      if (postManned(p) && (!isRoadPack(p) || !G.foes.some((f) => f.post === p.id))) {
        for (const slot of visibleSlots(p)) { const f = makePostFoe(p, slot); if (f.hp > 0) G.foes.push(f); }
      }
    } else if (near && d > FAR) {
      G.swPosts!.near = G.swPosts!.near.filter((id) => id !== p.id);
      removePostFoes(p.id);
    }
  }
}

/** 대열 전투가 끝난 뒤 (combat/duel.ts). calm = 말이나 먹이로 물러난 적, fled = 주인공이 달아났다 */
export function postFought(foes: readonly Foe[], won: boolean, calm: readonly Foe[], fled = false) {
  const id = foes.find((f) => f.post)?.post;
  if (!id) return;
  const road = roadPackById(id);
  const rest = G.foes.filter((f) => f.post === id);
  if (!won) {
    if (road) {
      const back = makePostFoe(road, road.visible), last = rest[0];
      if (fled) {
        ((G.swPosts ??= { near: [id], won: {} }).fled ??= {})[id] = dayOf();
        // 달아난 곳이 바로 제자리 곁이면 싸우던 자리에 둔다. 돌려놓자마자 닿아 다시 싸우지 않게 한다
        if (last && cheb(P, back) <= 2) [back.x, back.y] = [last.x, last.y];
      }
      removePostFoes(id);
      G.foes.push(back);
    } else for (const f of rest) if (!f.slowHeal) f.hp = f.max;
    return;
  }
  const deep = ETERNAL_POSTS.find((p) => p.id === id);
  if (deep) (G.eternal ??= { won: {}, pressed: {}, open: [] }).won[deep.boss] = Math.floor(dayOf() / SEASON_DAYS); // 이터널 던전은 계절로 센다 (village/eternal.ts)
  else {
    G.swPosts ??= { near: [id], won: {} };
    G.swPosts.won[id] = dayOf();
    if (road) {
      removePostFoes(id);
      G.swPosts.near = G.swPosts.near.filter((post) => post !== id);
      return;
    }
  }
  G.foes = G.foes.filter((f) => !calm.includes(f) || f.post !== id);
  for (const f of rest) { f.aggr = false; f.provoked = false; f.gate = undefined; } // 쓰러져 잠든 것은 깨어나도 덤비지 않는다
}

/** 쓰러뜨린 적에게서 얻는 것 (combat/combat.ts claimKills). 개수는 자리와 날짜로 정한다 */
export function postLoot(f: Foe): string {
  const loot = postSpec(f)?.loot, got: string[] = [];
  if (!loot) return '';
  if (loot.core && hash01(dayOf(), f.slot ?? 0, postById(f.post)!.rect[1] + 77) < loot.core) got.push(takeSpoils(f));
  if (loot.money) {
    const n = loot.money[0] + Math.floor(hash01(dayOf(), f.slot ?? 0, postById(f.post)!.rect[0]) * (loot.money[1] - loot.money[0] + 1));
    G.money += n;
    got.push(`${n}닢`);
  }
  for (const [item, n] of loot.items ?? []) if (receive(item, n)) got.push(`${ITEM_NAMES[item]} ${n}개`);
  return got.length ? `${f.name}: ${got.join(', ')}` : '';
}
