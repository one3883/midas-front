// 남서 구역을 지키는 적(Foe.post)의 구역 (자료 map/southwestPosts.ts). 전투 쪽 파일을 부르지 않는다: 시야(awareness.ts)와 대열 전투가 함께 읽는다.
import { G } from '../core/state';
import type { Foe } from '../core/types';
import { ETERNAL_POSTS } from '../map/eternalPosts';
import { dayOf } from '../core/time';
import { I, OUTDOOR_H, W, epass, pass } from '../map/map';
import { D4 } from '../map/path';
import { POSTS, type Post, type PostFoe } from '../map/southwestPosts';
import { isRoadPack, roadPackById } from '../map/southwestRoadPacks';
import { P, pMonster } from '../player/player';

export const postById = (id?: string): Post | undefined => [...POSTS, ...ETERNAL_POSTS].find((p) => p.id === id) ?? roadPackById(id);
/** 돌 속에 잠든 던전의 최종보스: 받침대 셋을 누르기 전에는 덤비지도 다치지도 않는다 (village/eternal.ts) */
export const dormant = (f: Foe) => !!f.gate && !f.aggr;
export const postSpec = (f: Foe): PostFoe | undefined => postById(f.post)?.foes[f.slot ?? 0];

const zones = new Map<string, ReadonlySet<number>>();
/** 구역의 칸: 네모 안에서 첫 적의 자리와 이어진 칸 */
export function postCells(p: Post): ReadonlySet<number> {
  let seen = zones.get(p.id) as Set<number> | undefined;
  if (seen) return seen;
  const [x0, y0, x1, y1] = p.rect;
  const closed = isRoadPack(p) ? new Set(POSTS.flatMap((other) => [...postCells(other)])) : undefined;
  const ok = closed ? (x: number, y: number) => epass(x, y) && !closed.has(I(x, y)) : y0 >= OUTDOOR_H ? pass : epass;
  const [sx, sy] = p.foes[0].at;
  seen = new Set(!closed || ok(sx, sy) ? [I(sx, sy)] : []);
  for (const i of seen) for (const [dx, dy] of D4) {
    const x = (i % W) + dx, y = Math.floor(i / W) + dy;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && ok(x, y)) seen.add(I(x, y));
  }
  zones.set(p.id, seen);
  return seen;
}
export const inZone = (f: Foe, x: number, y: number) => { const p = postById(f.post); return !!p && postCells(p).has(I(x, y)); };
/** 오늘 주인공이 달아난 큰길 무리. 그 자리에 서서 먼저 쫓지 않고, 주인공이 다가와 닿아야 싸운다 (2027-01-01 사용자 결정) */
export const roadCalm = (f: Foe) => !!roadPackById(f.post) && G.swPosts?.fled?.[f.post!] === dayOf();
/** 주인공이 이 적의 구역에 들어와 있나. 밖에 서 있으면 보여도 덤비지 않는다 (awareness.ts checkDiscovery) */
export const postRoused = (f: Foe) => !P.gone && !P.onDeck && !pMonster() && f.aggr && (f.calmUntil ?? 0) <= G.mins && inZone(f, P.x, P.y);
