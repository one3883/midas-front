// 약초꾼의 집: 붙은 몸을 지고 사는 네 사람 (2026-12-31 사용자 결정, docs/gear-village-plan.md "괴인의 집").
// 셋은 허리 아래가 뱀이고 하나는 머리에 버섯이 났다. 핏줄이 아니라 처지가 같아 모여 산다. 왜 그런 몸인지는 비밀이라
// 화면과 대사에서 드러내지 않는다 (CLAUDE.md 81번). 이름과 재질은 임시다. 새 판에서만 부르고 난수는 모두 hash01이다.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Gender, Npc } from '../core/types';
import { houses } from '../map/map';
import { dress, mk, reserveName } from '../units/people';
import { householdOf } from './households';
import { stockStartingFood } from './farmEconomy';
import { addHouseholdMembers } from './lifeStories';

const HOME = '약초꾼의 집';
const FOLK: readonly (readonly [name: string, gender: Gender, odd: 'tail' | 'cap'])[] = [
  ['네리사', 'F', 'tail'], ['오르벤', 'M', 'tail'], ['이졸라', 'F', 'tail'], ['펜윅', 'M', 'cap'],
];
/** 마을 사람은 까닭도 모르면서 꺼린다. 험담을 한 번 들은 만큼이다 (rumor.ts insult와 같은 값) */
const WARY = -4;

export function addOddHouse(): Npc[] {
  const home = houses.find((h) => h.name === HOME)!, spec = householdOf(home)!;
  home.lordOwned = undefined;
  home.householdLabel = spec.label;
  home.tier = spec.tier;
  home.money = spec.initialMoney;
  home.hunger = 0;
  const others = G.npcs.filter((n) => n.life && !n.outsider);
  const folk = FOLK.map(([name, gender, odd]) => {
    let k = 0;
    const id = G.nextId, roll = (size: number) => Math.floor(hash01(412, id, ++k) * size);
    reserveName(name);
    const n = mk('약초꾼', home, 22 + roll(40), { name, gender, odd }, roll);
    dress(n, roll);
    return n;
  });
  addHouseholdMembers(folk);
  for (const n of others) for (const m of folk) (n.life!.rels ??= {})[m.id] = { targetId: m.id, name: m.name, score: WARY, memories: [] };
  stockStartingFood(home);
  return folk;
}

/** 몸에 대해 물었을 때. 늘 말을 돌린다 */
export const dodgeBody = (n: Npc) => (n.odd === 'tail' ? '[임시] …약초 사러 온 거 아니면 가 봐.' : '[임시] 원래 이래. 다른 얘기 하자.');
