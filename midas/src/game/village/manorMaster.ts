// 마법사 저택의 당주 멜키오르 (2027-01-01, docs/residents.md "마법사 저택 당주 멜키오르"). 새 판에만 있다.
// 거의 저택 안에서 지내고 며칠에 하루만 장터와 회관 앞을 걷는다 (units/schedule.ts '당주').
// 젊어진 내막과 영주와의 거래는 비밀이다. 여기서도 화면에서도 드러내지 않는다 (docs/story.md).
// 난수는 모두 hash01이라 마을의 씨앗 난수를 밀지 않는다.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { bidA, I, wizardH } from '../map/map';
import { isDowned } from '../units/body';
import { mk, reserveName } from '../units/people';
import { stockStartingFood } from './farmEconomy';
import { addHouseholdMembers } from './lifeStories';

export const MANOR_MASTER = '당주';
const NAME = '멜키오르';

/** 저택에 당주를 더한다. 저택 식구 가운데 맨 나중이라 침대는 다섯째, 연구실의 것이다 (map/publicRooms.ts) */
export function addManorMaster(): Npc | undefined {
  if (!wizardH) return undefined;
  let k = 0;
  const id = G.nextId, roll = (size: number) => Math.floor(hash01(412, id, ++k) * size);
  reserveName(NAME);
  // 나이는 세상이 아는 대로 적는다: 재작년에 심판을 받은 사람
  const n = mk(MANOR_MASTER, wizardH, 21, { name: NAME, gender: 'M', hair: [24, 20, 18], skin: [236, 204, 172] }, roll);
  Object.assign(n.tr, { 야망: 92, 자기보호: 78, 의리: 8, 인정: 12 }); // 인정은 설정에 없어 '서민을 짐승으로 본다'에 맞췄다
  addHouseholdMembers([n]);
  stockStartingFood(wizardH);
  return n;
}

export const manorMaster = (): Npc | undefined => G.npcs.find((n) => n.job === MANOR_MASTER);

/** 나가는 날: 나흘에 하루. 날짜로만 정한다 */
export const strollDay = (day: number) => day % 4 === 2;

/** 이만큼(칸) 안을 지나가면 고개를 숙인다 */
const BOW_NEAR = 3;
/** 지나가는 당주에게 고개를 숙이고 있는 저택 마법사인가. 그림만 있고 아무 상태도 바꾸지 않는다 */
export function bowsToMaster(n: Npc): boolean {
  if (n.job !== '마법사' || n.home !== wizardH || n.partyRole || n.path.length || n.key === 'sleep' || isDowned(n.body)) return false;
  const m = manorMaster();
  return !!m && m.path.length > 0 && !isDowned(m.body) && bidA[I(m.x, m.y)] === bidA[I(n.x, n.y)] &&
    Math.max(Math.abs(m.x - n.x), Math.abs(m.y - n.y)) <= BOW_NEAR;
}
