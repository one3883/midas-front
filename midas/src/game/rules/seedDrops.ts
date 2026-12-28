// 몬스터를 잡으면 나오는 씨앗. 씨앗창고 마법사가 하룻밤 씨앗을 만들다 버린 실패작을 짐승과 뒤틀린 자가 주워 먹은 것이다.
// 주인공이 이긴 싸움에서만 나온다: 턴제 전투(combat/combat.ts endCombat)와 지도 위 처치(combat/fieldCombat.ts killFoe)가 함께 쓴다.
// 나올지는 쓰러진 칸과 날짜로 정한다(hash01). 난수를 새로 뽑지 않아 세계 흐름이 바뀌지 않는다.

import { hash01 } from '../core/random';
import { dayOf } from '../core/time';
import type { Foe } from '../core/types';
import { CROPS } from '../map/crops';
import { I } from '../map/map';

export interface SeedDrop {
  item: string;
  n: number;
}

/** 적 종류별 [나올 확률, 개수]. 네 알이 모여야 합쳐지므로 센 적은 한 번에 네 알을 준다 (숫자는 여기서만 조율한다) */
const ONE_BODY_DROP: Partial<Record<Foe['kind'], readonly [number, number]>> = {
  dog: [0.3, 2],
  snake: [0.3, 2],
  sixleg: [0.5, 2],
  beast: [0.5, 2],
  bear: [1, 4],
  tw: [1, 4],
};

/** 이 적을 쓰러뜨리면 나오는 씨앗 (없으면 null). 마을 사람이었거나 이야기가 있는 뒤틀린 자, 물속 생물에게서는 나오지 않는다 */
export function seedDropOf(f: Foe, day = dayOf()): SeedDrop | null {
  const drop = ONE_BODY_DROP[f.kind];
  if (!drop || f.origin || f.nameless || f.classmate || f.forestKing || f.post || f.aquatic) return null;
  if (hash01(I(f.x, f.y), day, 1216) >= drop[0]) return null;
  return { item: CROPS.oneBodyGourd.seedItem, n: drop[1] };
}
