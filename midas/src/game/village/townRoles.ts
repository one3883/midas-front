// 집마다 하는 일과 싸움 직업 (2026-12-31 사용자 결정, docs/gear-village-plan.md "마을").
//
// 새 판에서만 부른다. 옛 저장의 주민은 살던 집과 하던 일을 그대로 둔다.
//   고정 인물: 집마다 하는 일과 싸움 직업이 하나다. 죽거나 뒤틀리지 않고 크게 다치기만 한다 (units/crafted.ts). 주인공을 따라나선 싸움에서 긴장 200에 닿을 때만 뒤틀린다
//   서민(Npc.common): 농부·흙꾼·운반꾼·품꾼. 싸움 직업은 열셋 가운데 하나, 경험은 0단계. 누구나 죽고 뒤틀리며, 그 자리를 이주민이 채운다
// 난수는 모두 hash01이라 마을의 씨앗 난수를 밀지 않는다.
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { houses, INN_LOFT } from '../map/map';
import { isOliver, rehire } from '../units/people';
import { householdOf } from './households';

/** 서민의 수. 이보다 적을 때만 이주민이 온다 */
export const COMMON_TOTAL = 33;
/** 서민이 사는 집 */
const COMMON_HOMES = new Set(['농가', '남문 농가', '창고지기의 집', '강둑집', INN_LOFT]);
/** 서민이 될 수 있는 싸움 직업. 괴인은 붙은 몸이, 얼음 마법사는 2단계가 있어야 해서 뺀다 */
export const COMMON_FIGHTS = ['scout', 'physician', 'knight', 'captain', 'guard', 'hunter', 'smith', 'archer', 'herbalist', 'tailor', 'innkeeper', 'merchant', 'keeper'] as const;

/** 집마다 하나인 싸움 직업 */
const HOME_FIGHT: Readonly<Record<string, string>> = {
  의원: 'physician', '과수원지기 집': 'herbalist', '경비 초소': 'captain', '마을 회관': 'knight', '철의 기사 집': 'knight', '마법사 저택': 'frost',
  '골목 동쪽 집': 'archer', '목수의 집': 'archer', 대장간: 'smith', 의수상점: 'smith', 방앗간: 'keeper', 직물점: 'tailor', 빵집: 'innkeeper',
  잡화점: 'merchant', '수레 공방': 'merchant', '낚시꾼의 집': 'hunter', '약초꾼의 집': 'mika',
};
/** 싸우는 일을 하는 고정 인물은 경험 3단계에서, 나머지는 2단계에서 시작한다 */
const FIGHTING_JOBS = new Set(['경비병', '기사', '기사 견습', '마법사', '마법사 제자', '당주', '숲 사냥꾼', '헌터']);

/** [처음 만들어진 집, 그 집 어른 가운데 몇째, 새로 하는 일, 옮겨 갈 집] */
const MOVES: readonly (readonly [from: string, nth: number, job: string, to?: string])[] = [
  ['농가', 2, '방앗간 일꾼', '방앗간'], ['남문 농가', 2, '경비병', '경비 초소'],
  ['강둑집', 0, '운반꾼'], ['강둑집', 1, '운반꾼'], ['방앗간', 1, '방앗간 일꾼'],
  ['대장간', 1, '경비병', '경비 초소'], ['대장간', 2, '대장장이'],
  ['직물점', 0, '숲 사냥꾼', '골목 동쪽 집'], ['직물점', 2, '재봉사'], ['의원', 1, '의원'], ['골목 동쪽 집', 2, '숲 사냥꾼'],
  ['철의 기사 집', 2, '기사 견습'], ['경비 초소', 1, '경비병'], ['경비 초소', 2, '경비병'],
];

/** 집을 옮기고 하는 일을 바꾼다. 식구의 사연과 인연을 만들기 전에 부른다 (people.ts initPeople) */
export function reshapeHomes() {
  const at = (name: string) => houses.find((h) => h.name === name)!;
  const adults = new Map(houses.map((h) => [h.name, G.npcs.filter((n) => n.home === h && n.job !== '학생')]));
  let guard = 0;
  for (const [from, nth, job, to] of MOVES) {
    const n = adults.get(from)![nth];
    if (to) {
      n.home = at(to);
      [n.x, n.y] = n.home.floors[Math.floor(hash01(n.id, 5, 1231) * n.home.floors.length)];
    }
    if (job === '경비병') n.shift ??= guard++ % 2 ? 'night' : 'day';
    rehire(n, job);
  }
}

/** 싸움 직업이 따로 정해져 있어 지금 방식 그대로 싸우는 사람: 철의 기사·올리버·주인공 부모·장터 사람들·토벌대·클라라 */
const keepsOwnWay = (n: Npc) => !!n.outsider || !!n.partyRole || !!n.loner || n.job === '교사' || isOliver(n) || n.home.name === '주인공 집' || n === G.students[0];

/** 새 판의 모든 주민에게 싸움 직업과 시작 경험을 준다 (initVillage.ts 맨 끝) */
export function assignRoles() {
  const common: Npc[] = [];
  for (const n of G.npcs) {
    if (keepsOwnWay(n)) continue;
    if (COMMON_HOMES.has(n.home.name)) {
      n.common = true;
      common.push(n);
      continue;
    }
    const job = n.home.name === '철의 기사 집' && n.job === '헌터' ? 'hunter' // 칼렙
      : n.home.name === '골목 동쪽 집' && n.job === '헌터' ? 'knight' // 사무엘: 어머니의 검
      : HOME_FIGHT[n.home.name];
    if (!job) continue;
    n.fightJob = job;
    n.exp = { level: FIGHTING_JOBS.has(n.job) ? 3 : 2, have: 0 };
  }
  // 직업마다 둘셋으로 고르게
  common.sort((a, b) => hash01(a.id, 1, 1231) - hash01(b.id, 1, 1231)).forEach((n, i) => { n.fightJob = COMMON_FIGHTS[i % COMMON_FIGHTS.length]; });
}

/** 빈자리를 채우러 온 사람의 싸움 직업과 경험 (village/vacancies.ts). 집마다 정해진 직업이 없으면 하는 일이 정한다 */
export function giveRole(n: Npc, level: number) {
  const job = HOME_FIGHT[n.home.name];
  if (job) n.fightJob = job;
  n.exp = { level, have: 0 };
}

/** 여느 이주민은 서민이다. 싸움 직업은 무작위, 경험은 0단계다 */
export function makeCommon(n: Npc) {
  n.common = true;
  n.fightJob = COMMON_FIGHTS[Math.floor(hash01(n.id, 2, 1231) * COMMON_FIGHTS.length)];
}

/** 이주민이 들어올 수 있는 서민 자리 */
export const commonRoom = () => COMMON_TOTAL - G.npcs.filter((n) => n.common).length;

/** 여관 2층 살림의 처음 돈과 형편 */
export function furnishInnLoft() {
  const h = houses.find((b) => b.name === INN_LOFT)!, spec = householdOf(h)!;
  h.money = spec.initialMoney;
  h.hunger = 0; // 새 게임을 다시 시작해도 지난 판의 굶주림이 남지 않게
  h.noStone = false;
  h.tier = spec.tier;
  h.householdLabel = spec.label;
}
