// 고정 인물이 비운 자리를 채운다 (2027-01-01 사용자 결정, docs/gear-village-plan.md "빈자리 채우기").
//
//   이주민 기술자  이어받을 식구가 없는 가게(succession.ts)와 사람이 끊긴 잡화점. 이주민이 오는 차례에 한 가족이 와서 그 가게에 산다 (visitors.ts newcomers)
//   연방 임명      경비대장·교사·세금 실무자. 징세관이 오는 날 함께 온다 (federation.ts spawnKnight). 영주는 채우지 않는다
//   경비병 모집    마을 서민 가운데 집이 가장 가난한 사람이 나선다. 제 집에서 다니므로 봉급이 그 집으로 간다
//
// 이미 있는 때에 얹을 뿐 "며칠 뒤에 온다"는 일정은 두지 않는다. 빈자리가 없으면 난수를 쓰지 않는다.
// 이렇게 들어온 사람(Npc.filled)은 고정 인물이 아니라서 누구나 죽고 뒤틀린다 (units/crafted.ts).

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Building, Npc } from '../core/types';
import { B, EXIT_W, generalStore, guardH, houses, insideHome, lordH } from '../map/map';
import { P } from '../player/player';
import { migrantPurse } from '../rules/lodging';
import { log } from '../ui/log';
import { isDowned, lostParts } from '../units/body';
import { isClara } from '../prologue/appearance';
import { dress, family, mk, rehire, TEACHER_MAT } from '../units/people';
import { awareOf } from './awareness';
import { addLifeEvent } from './lifeStories';
import { lendLordHouse, unpackFood } from './lodging';
import { rumor } from './rumor';
import { free, TRADES } from './succession';
import { giveRole } from './townRoles';

/** 새 판의 경비병 수. 이보다 적으면 새로 뽑는다 */
export const GUARD_TOTAL = 4;

const has = (job: string) => G.npcs.some((n) => n.job === job && !n.outsider);

/** 뒤틀린 것이 안에 있으면 그 일이 끝날 때까지 아무도 들지 않는다 */
const haunted = (b: Building) => G.foes.some((f) => insideHome(b, f.x, f.y));

/** 이을 사람이 없어 비어 있는 가게 하나. 아침 이어받기(stepSuccession) 뒤에 부른다 */
export function emptyTrade(): { job: string; shop: Building } | undefined {
  for (const { job, shop: name } of TRADES) {
    const shop = houses.find((h) => h.name === name);
    if (shop && !has(job) && !haunted(shop)) return { job, shop };
  }
  // 잡화점은 식구 누구나 계산대를 보므로 어른이 하나도 없을 때만 빈 가게다
  return haunted(generalStore) || family(generalStore).some((n) => n.job !== '학생') ? undefined : { job: '잡화점 주인', shop: generalStore };
}

/** 마을 밖에서 서쪽 길로 걸어 들어온다 */
function arrive(job: string, home: Building, extra: Partial<Npc>): Npc {
  const id = G.nextId;
  let k = 0;
  const roll = (size: number) => Math.floor(hash01(id, home.id, ++k) * size);
  const n = mk(job, home, 25 + roll(25), { filled: true, ...extra }, roll);
  n.x = 0;
  n.y = EXIT_W[1];
  dress(n, roll);
  return n;
}

function tell(n: Npc, text: string, said: string) {
  if (awareOf(n.x, n.y, 'sight') === 'seen') log(text);
  else rumor(said, B.indexOf(n.home));
}

type Member = readonly [job: string, extra?: Partial<Npc>];
const DAD = { gender: 'M' } as const, MOM = { gender: 'F' } as const;
/** 가게마다 오는 가족. 새 판에서 그 가게를 꾸리던 어른들과 같은 구성이다 (people.ts initPeople, townRoles.ts MOVES) */
const SHOP_FOLK: Readonly<Record<string, readonly Member[]>> = {
  의수상점: [['의수 장인', DAD], ['의수상점 안주인', MOM], ['의수 장인 제자']],
  '목수의 집': [['목수 겸 수레공', DAD], ['목수집 안주인', MOM], ['목수 제자']],
  대장간: [['대장장이'], ['대장장이']],
  의원: [['의원'], ['의원']],
  직물점: [['재봉사'], ['재봉사']],
  빵집: [['여관 주인'], ['조리사'], ['제빵사']],
  방앗간: [['방앗간 주인'], ['방앗간 일꾼'], ['방앗간 일꾼']],
  잡화점: [['잡화점 주인', { ...DAD, shift: 'day' }], ['잡화점 안주인', { ...MOM, shift: 'dawn' }], ['잡화점 아들', { ...DAD, shift: 'night' }]],
};

/** 그 기술을 가진 한 가족이 빈 가게를 잇는다. 그 집에 아직 남아 일하는 사람의 몫은 빼고 온다 */
export function tradeFamilyArrives({ job, shop }: { job: string; shop: Building }): Npc[] {
  const staying = family(shop), jobs = staying.map((n) => n.job);
  const folk = SHOP_FOLK[shop.name].filter(([j]) => {
    const k = jobs.indexOf(j);
    if (k >= 0) jobs.splice(k, 1);
    return k < 0;
  }).map(([j, extra]) => arrive(j, shop, { purse: migrantPurse(hash01(G.nextId, shop.id, 1801)), ...extra }));
  folk.forEach((n, i) => { n.x = i % 2; giveRole(n, 2); });
  shop.lordOwned = undefined;
  if (!staying.length) { // 옛 식구의 굶주림과 냉골을 물려받지 않는다
    shop.hunger = 0;
    shop.noStone = false;
    shop.coldNights = 0;
    if (shop !== generalStore) unpackFood(shop); // 잡화점 곳간은 장사하는 물건이다
  }
  // 죽은 주인에게 맡겨 둔 공사와 빚은 이어받을 때와 같이 새 주인에게 간다
  const head = folk.find((n) => n.job === job)!;
  if (job === '목수 겸 수레공' && G.homeOrder) G.homeOrder.carpenterId = head.id;
  if (job === '의수 장인' && P.debt) P.debt.to = head.id;
  tell(head, `[임시] ${job} ${J(head.name, '이', '가')} 식구를 데리고 비어 있던 ${shop.name}의 일을 맡으러 서쪽 길로 들어온다.`, `[임시] 비어 있던 ${shop.name}에 새 ${job} 식구가 왔대.`);
  return folk;
}

/** 연방이 임명하는 자리. 물려받지 못한다 (세계관 22·33·39번). people.ts와 서로 가져오므로 파일을 읽을 때가 아니라 부를 때 만든다 */
const offices = (): { job: string; mat?: string; home?: Building }[] => [
  { job: '경비대장', mat: '강철 (2단계)', home: guardH },
  { job: '교사', mat: TEACHER_MAT },
  { job: '세금 실무자', home: lordH },
];

/** 징세관이 오는 날, 빈 연방 직위마다 새로 임명된 사람이 함께 온다. 먼저 있던 사람의 이름·재질·능력은 이어받지 않는다 */
export function appointOfficials(): Npc[] {
  return offices().filter((o) => !has(o.job)).map(({ job, mat, home }) => {
    const n = arrive(job, home ?? houses.find((h) => h.name === '철의 기사 집')!, mat ? { mat } : {});
    if (!home) { // 교사는 영주의 빈집을 관사로 받는다. 빈집이 없으면 먼저 있던 교사의 집에 든다
      const { x, y } = n;
      lendLordHouse([n], '교사 관사');
      Object.assign(n, { x, y }); // 짐은 집에 부렸고 사람은 걸어서 간다
    }
    if (job === '경비대장') G.captain = n;
    giveRole(n, job === '세금 실무자' ? 2 : 3);
    tell(n, `[임시] 연방이 새로 임명한 ${job} ${J(n.name, '이', '가')} 징세관 일행과 함께 들어온다.`, `[임시] 연방에서 새 ${J(job, '을', '를')} 보냈대.`);
    return n;
  });
}

const fit = (n: Npc) => !isDowned(n.body) && !lostParts(n.body).length && !n.transforming && !n.school && !n.lodger && !n.nomad &&
  n.carriedBy === undefined && !(n.jailedUntil && G.mins < n.jailedUntil) && !(n.injuredUntil && G.mins < n.injuredUntil);

/** 경비병에 나설 수 있는 서민 */
const canServe = (n: Npc) => !!n.common && free(n) && fit(n) && n.job !== '학생' && n.age >= 20 && n !== G.culprit && !isClara(n) &&
  !n.plannedClassmate && n.id !== P.tutorialMate?.id && n.home !== P.home;

/** 아침 7시 (events.ts). 모자란 만큼 마을에서 뽑는다. 가난한 집부터 나서고, 형편이 같으면 경험 많은 사람이 먼저다 */
export function recruitGuards(): Npc[] {
  const guards = G.npcs.filter((n) => n.job === '경비병' && !n.outsider);
  const hired: Npc[] = [];
  while (guards.length < GUARD_TOTAL) {
    const n = G.npcs.filter(canServe).sort((a, b) => a.home.money - b.home.money || (b.exp?.level ?? 0) - (a.exp?.level ?? 0) || a.id - b.id)[0];
    if (!n) break;
    const old = n.job;
    rehire(n, '경비병');
    delete n.common; // 서민 자리가 하나 비어 이주민이 온다
    n.filled = true;
    n.shift = guards.filter((g) => g.shift === 'day').length > guards.length / 2 ? 'night' : 'day';
    n.key = null;
    n.path = [];
    guards.push(n);
    hired.push(n);
    addLifeEvent(n, `${old} 일을 접고 경비병이 되었다.`, 'adult');
    tell(n, `[임시] ${J(n.name, '이', '가')} 새 경비병으로 뽑혔다.`, `[임시] ${J(n.name, '이', '가')} 경비병이 됐대.`);
  }
  return hired;
}
