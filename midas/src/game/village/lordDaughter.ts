// 영주의 딸 셀린 (2027-01-01 사용자 확정, 설정은 docs/residents.md "영주의 딸 셀린").
// 새 판에서만 부른다. 난수는 모두 hash01이라 다른 주민의 이름·성향·자리를 밀지 않는다. 일과는 units/schedule.ts, 대사는 data/dialogue/lines.json.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { lordH } from '../map/map';
import { mk, reserveName } from '../units/people';
import { stockStartingFood } from './farmEconomy';
import { addHouseholdMembers } from './lifeStories';

const NAME = '셀린';
export const LORD_DAUGHTER = '영주의 딸';

export function addLordDaughter(): Npc {
  let k = 0;
  const id = G.nextId, roll = (size: number) => Math.floor(hash01(412, id, ++k) * size);
  reserveName(NAME); // 이름 목록은 그대로 둔다. 짧아지면 다른 주민의 이름이 모두 바뀐다
  const n = mk(LORD_DAUGHTER, lordH, 22 + roll(40), { name: NAME, gender: 'F', hair: [205, 210, 218], skin: [232, 196, 160] }, roll);
  Object.assign(n.tr, { 야망: 28, 자기보호: 64, 의리: 58 });
  addHouseholdMembers([n]);
  stockStartingFood(lordH);
  return n;
}
