import { FOES, LOOKS } from '../battle-dd/monsters';
import type { Season } from '../core/time';
import { POSTS, type Post, type PostFoe } from './southwestPosts';

export interface RoadPack extends Post {
  season: Season;
  /** 지도에 세우는 적의 대열 순번 (0부터) */
  visible: number;
}

export const ROAD_PACK_RANGE = 10;
const clay = POSTS.find((p) => p.id === 'pitBottom')!;
const yard = POSTS.find((p) => p.id === 'yard')!;
const dog = 'rabid_dog_A', bloat = 'fungal_bloat_A', artillery = 'fungal_artillery_A';
const descriptions: Record<string, string> = {
  [dog]: '[임시] 서쪽 큰길 들개 설명',
  [bloat]: '[임시] 버섯에 먹힌 자 설명',
  [artillery]: '[임시] 홀씨 뿌리는 자 설명',
};

function pack(n: number, at: PostFoe['at'], visible: number, rows: readonly string[], open: string): RoadPack {
  const [x, y] = at, r = ROAD_PACK_RANGE;
  return {
    id: `westRoad${n}`, name: '서쪽 가는 길', season: '가을', visible,
    rect: [x - r, y - r, x + r, y + r], days: 1, backdrop: 'hills',
    open,
    foes: rows.map((row, slot) => {
      const profile = FOES[row];
      const { name, art, tint, skills } = LOOKS.get(profile.base)!;
      const loot = row === dog ? (slot === 0 ? yard.foes[0].loot : {}) : clay.foes.find((f) => f.row === row)!.loot;
      return {
        at, row, name, art, tint, skills, loot, hp: profile.hp,
        kind: row === dog ? 'dog' : 'tw', mat: row === dog ? undefined : '진흙',
        desc: descriptions[row],
      };
    }),
  };
}

// 의뢰와 주민 토벌은 POSTS만 읽는다.
export const ROAD_PACKS: readonly RoadPack[] = [
  pack(1, [106, 190], 0, [dog, dog, dog], '[임시] 서쪽 큰길 1번 무리 전투 시작'),
  pack(2, [74, 198], 0, [bloat, bloat, artillery], '[임시] 서쪽 큰길 2번 무리 전투 시작'),
  pack(3, [50, 214], 0, [dog, dog, dog, dog], '[임시] 서쪽 큰길 3번 무리 전투 시작'),
  pack(4, [22, 216], 2, [bloat, bloat, artillery, artillery], '[임시] 서쪽 큰길 4번 무리 전투 시작'),
];

export const roadPackById = (id?: string) => ROAD_PACKS.find((p) => p.id === id);
export const isRoadPack = (post: Post): post is RoadPack => 'visible' in post;
