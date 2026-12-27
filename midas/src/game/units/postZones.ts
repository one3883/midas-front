// 남서 구역을 지키는 적(Foe.post)의 구역 (자료 map/southwestPosts.ts). 전투 쪽 파일을 부르지 않는다: 시야(awareness.ts)와 대열 전투가 함께 읽는다.
import { G } from '../core/state';
import type { Foe } from '../core/types';
import { I, W, epass } from '../map/map';
import { POSTS, type Post, type PostFoe } from '../map/southwestPosts';
import { P, pMonster } from '../player/player';

export const postById = (id?: string): Post | undefined => POSTS.find((p) => p.id === id);
export const postSpec = (f: Foe): PostFoe | undefined => postById(f.post)?.foes[f.slot ?? 0];

const zones = new Map<string, ReadonlySet<number>>();
/** 구역의 칸: 네모 안에서 첫 적의 자리와 이어진 칸 */
export function postCells(p: Post): ReadonlySet<number> {
  let seen = zones.get(p.id) as Set<number> | undefined;
  if (seen) return seen;
  const [x0, y0, x1, y1] = p.rect;
  seen = new Set([I(...(p.foes[0].at as [number, number]))]);
  for (const i of seen) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = (i % W) + dx, y = Math.floor(i / W) + dy;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && epass(x, y)) seen.add(I(x, y));
  }
  zones.set(p.id, seen);
  return seen;
}
export const inZone = (f: Foe, x: number, y: number) => { const p = postById(f.post); return !!p && postCells(p).has(I(x, y)); };
/** 주인공이 이 적의 구역에 들어와 있나. 밖에 서 있으면 보여도 덤비지 않는다 (awareness.ts checkDiscovery) */
export const postRoused = (f: Foe) => !P.gone && !P.onDeck && !pMonster() && f.aggr && (f.calmUntil ?? 0) <= G.mins && inZone(f, P.x, P.y);
