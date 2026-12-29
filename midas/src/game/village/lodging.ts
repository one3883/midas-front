// 정거장 숙소: 마을 밖에서 온 사람이 하룻밤 방값을 내고 자는 곳 (규칙 수치는 rules/lodging.ts).
// - 무역주 상인·기사·징세관·외지 헌터: 제 주머니(바깥 돈)로 방값을 낸다. 마을에 바깥 닢이 들어온다.
// - 집 지을 돈이 없는 이주민: 들고 온 닢(Npc.purse)으로 식구 몫을 함께 낸다. 낮에는 품일로 조금 벌지만
//   방값보다 적어서, 돈이 떨어지면 방을 빼고 예전처럼 바깥을 떠돈다(construction.ts stepNomads).
// 숙소 살림은 중앙 여관을 꾸리는 여관 일가가 함께 맡는다. 방값은 여관 주인 집으로 간다.
// 영주 소유 빈집: 가게 일가가 가게로 옮겨 가며 비운 집과 식구가 끊긴 집은 영주 것이 된다. 이주민 식구가 지갑을 모아
// 영주에게 집값(LORD_HOUSE_PRICE)을 치르면 그 집에 들어가 산다(buyLordHouse). 도착한 날(visitors.ts)과 숙소에 묵는 밤마다 살핀다.
// 밤 21시에 village/tradeEconomy.ts stepTradeEconomy가 stepLodging을 부른다. 잠자리는 units/schedule.ts plan()의 'lodge'.

import { J } from '../core/korean';
import { R } from '../core/random';
import { G } from '../core/state';
import type { Building, Npc } from '../core/types';
import { CROPS, WHEAT_ID } from '../map/crops';
import { homeSleepSpot, houses, lodgeH, lordH } from '../map/map';
import { dayOf, seasonOf } from '../core/time';
import { P } from '../player/player';
import { log } from '../ui/log';
import { family, who } from '../units/people';
import { LODGER_WAGE, LODGE_GUEST_JOBS, LORD_HOUSE_PRICE, LODGE_NIGHT, canPayNight } from '../rules/lodging';
import { addHouseLog, addNpcLog, assignHousePlot, dailyMealsOf, ensureHouseFields, seasonCropId } from './farmEconomy';
import { isPartyMember, PARTY_LODGER_WAGE, partyHouse, tripToday } from './questParty';
import { rumor } from './rumor';
import { awareOf } from './awareness';

const alive = (n: Npc) => G.npcs.includes(n);

/** 오늘 밤 방을 잡는 외지인인가 (도망자·길가 사람·떠날 때가 된 사람은 빼고) */
function isGuest(n: Npc) {
  return !!n.outsider && !n.fugitive && !n.roadRole && LODGE_GUEST_JOBS.includes(n.job) && !(n.departAt && G.mins >= n.departAt);
}

/** 방값을 받는 사람: 여관 주인 (없으면 숙소 금고에 쌓인다) */
function keeper() {
  return G.npcs.find((n) => n.job === '여관 주인' && !n.fugitive) ?? null;
}

/** 이주민 식구를 숙소에 들인다 (village/visitors.ts: 집 살 돈이 없을 때). 첫날 밤 방값을 못 내면 false */
export function checkInMigrants(members: Npc[]): boolean {
  if (!lodgeH) return false;
  const fees = members.map(() => LODGE_NIGHT);
  if (!canPayNight(members.map((m) => m.purse ?? 0), fees)) return false;
  const group = G.mins * 10 + members[0].id;
  for (const m of members) {
    m.lodger = true;
    m.lodgeGroup = group;
    delete m.nomad;
  }
  return true;
}

/** 지금 팔 수 있는 영주 소유 빈집들 (아무도 살지 않고 주인공 집이 아닌 것) */
export const lordHousesForSale = (): Building[] => houses.filter((h) => h.lordOwned && h !== P.home && !family(h).length);
export const lordHouseForSale = (): Building | null => lordHousesForSale()[0] ?? null;

/** 영주가 제 빈집 하나를 새 식구에게 넘긴다. 값은 부르는 쪽이 먼저 치른다 */
function moveIntoLordHouse(h: Building, members: Npc[]) {
  h.lordOwned = undefined;
  h.householdLabel = '이주민 집';
  ensureHouseFields(h);
  h.hunger = 0;
  members.forEach((m, k) => {
    m.home = h;
    m.lodger = false;
    delete m.lodgeGroup;
    delete m.nomad;
    m.key = null;
    m.path = [];
    const bed = homeSleepSpot(h, k);
    if (bed) {
      m.x = bed[0];
      m.y = bed[1];
    }
    addNpcLog(m, `${h.name}에 짐을 풀었다`);
  });
  // 첫 며칠 먹을 밀을 들고 들어온다
  const need = Math.max(1, dailyMealsOf(h));
  h.pantry![WHEAT_ID] = Math.max(h.pantry![WHEAT_ID] ?? 0, Math.ceil((need * 3) / CROPS[WHEAT_ID].foodMeals));
  if (members.some((m) => m.job === '농부')) {
    const plot = assignHousePlot(h);
    const cid = seasonCropId(seasonOf(dayOf()));
    if (plot.length) h.seeds![CROPS[cid].seedItem] = Math.min(plot.length, 16);
  }
}

/**
 * 이주민 식구가 지갑을 모아 영주 소유 빈집을 산다. 값은 영주 금고로 간다.
 * 팔 집이 없거나 식구 돈이 모자라면 false (그러면 숙소에 묵는다)
 */
export function buyLordHouse(members: Npc[]): boolean {
  const isParty = members.some(isPartyMember);
  const h = isParty
    ? (() => {
        const ph = partyHouse();
        return ph && ph !== P.home && !family(ph).length ? ph : null;
      })()
    : lordHouseForSale();
  if (!h) return false;
  const purse = members.reduce((a, m) => a + (m.purse ?? 0), 0);
  if (purse < LORD_HOUSE_PRICE) return false;
  payFromPurses(members, LORD_HOUSE_PRICE);
  lordH.money += LORD_HOUSE_PRICE;
  moveIntoLordHouse(h, members);
  if (isParty) h.householdLabel = h.name;
  ensureHouseFields(h);
  h.money += members.reduce((a, m) => a + (m.purse ?? 0), 0); // 남은 지갑은 집 살림으로 합친다
  for (const m of members) m.purse = 0;
  addHouseLog(h, `영주에게 집값 ${LORD_HOUSE_PRICE}닢을 치르고 들어왔다`);
  if (members.some((m) => awareOf(m.x, m.y, 'sight') === 'seen')) {
    log(`${J(who(members[0]), '이', '가')} 영주에게 ${LORD_HOUSE_PRICE}닢을 치르고 빈집이던 ${J(h.name, '을', '를')} 사서 들어갔다.`);
  }
  rumor(`비어 있던 ${h.name}에 새 식구가 들었대. 영주한테 집값을 치렀다나 봐.`);
  return true;
}

/** 식구가 끊긴 가게에 그 일을 할 줄 아는 이주민 식구가 들어온다 (village/succession.ts). 남은 지갑은 집 살림으로 합친다 */
export function moveIntoShop(h: Building, members: Npc[]) {
  moveIntoLordHouse(h, members);
  h.householdLabel = h.name;
  h.money += members.reduce((a, m) => a + (m.purse ?? 0), 0);
  for (const m of members) m.purse = 0;
}

/** 영주가 새로 뽑은 경비병에게 제 빈집을 내준다 (값을 받지 않는다). 빈집이 없으면 false */
export function lendLordHouse(members: Npc[]): boolean {
  const h = lordHouseForSale();
  if (!h) return false;
  moveIntoLordHouse(h, members);
  h.householdLabel = '경비병 집';
  h.money += 6;
  return true;
}

/** 식구 지갑에서 방값을 함께 낸다 (가진 사람부터) */
function payFromPurses(members: Npc[], fee: number) {
  let left = fee;
  for (const m of members.slice().sort((a, b) => (b.purse ?? 0) - (a.purse ?? 0))) {
    const take = Math.min(left, m.purse ?? 0);
    m.purse = (m.purse ?? 0) - take;
    left -= take;
    if (!left) break;
  }
}

/** 21시: 낮 품삯을 쳐 주고, 묵는 사람마다 방값을 받는다. 못 내는 이주민 식구는 방을 뺀다 */
export function stepLodging() {
  if (!lodgeH) return;
  let earned = 0;

  // 1) 외지인 손님: 바깥 돈으로 낸다
  for (const n of G.npcs) {
    if (!isGuest(n)) continue;
    const fee = LODGE_NIGHT;
    if (!n.lodger) addNpcLog(n, '정거장 숙소에 방을 잡았다');
    n.lodger = true;
    earned += fee;
    G.econStats.exported += fee;
  }

  // 2) 이주민 식구: 품삯을 받은 뒤 식구 지갑으로 함께 낸다
  const groups = new Map<number, Npc[]>();
  for (const n of G.npcs) if (n.lodger && n.lodgeGroup !== undefined && alive(n)) {
    const g = groups.get(n.lodgeGroup) ?? [];
    g.push(n);
    groups.set(n.lodgeGroup, g);
  }
  for (const members of groups.values()) {
    const isParty = members.some(isPartyMember);
    // 숙소에 묵으며 모은 돈으로 영주 빈집을 살 수 있으면 오늘 밤 옮겨 간다
    const loner = members.some((m) => m.loner); // 라그나는 집을 사지도 품일을 하지도 않는다
    if (!loner && buyLordHouse(members)) continue;
    const wage = isParty ? PARTY_LODGER_WAGE : LODGER_WAGE;
    for (const m of members) {
      if (loner || (isPartyMember(m) && tripToday())) continue; // 토벌 나간 날은 품일을 하지 않았다
      // 품삯은 영주 금고에서 나온다 (흙 나르기·밭 거들기 품일). 금고가 비면 못 받는다
      if (lordH.money >= wage) {
        lordH.money -= wage;
        m.purse = (m.purse ?? 0) + wage;
      }
    }
    const fee = members.length * LODGE_NIGHT;
    if (canPayNight(members.map((m) => m.purse ?? 0), [fee])) {
      payFromPurses(members, fee);
      earned += fee;
      for (const m of members) addNpcLog(m, `정거장 숙소 방값을 냈다 (남은 돈 ${m.purse ?? 0}닢)`);
      continue;
    }
    // 토벌대와 라그나는 고정 인물이라 방값이 모자라도 마을 밖으로 쫓겨나지 않고 숙소에 남는다
    if (isParty || loner) continue;
    // 방값이 모자라면 방을 빼고 바깥을 떠돈다. 하루 이틀 뒤 떠나거나 끝내 뒤틀린다 (construction.ts stepNomads)
    const leaveAt = G.mins + (1 + R(2)) * 1440;
    for (const m of members) {
      m.lodger = false;
      delete m.lodgeGroup;
      m.nomad = { arrivedAt: G.mins, leaveAt };
    }
    log(`정거장 숙소 방값이 떨어진 ${J(who(members[0]), '은', '는')} 방을 빼고 거리로 나앉았다.`);
    rumor('숙소에 묵던 이주민이 방값이 떨어져 쫓겨났대. 갈 데가 없나 봐.');
  }

  if (earned <= 0) return;
  const k = keeper();
  if (k) {
    ensureHouseFields(k.home);
    k.home.money += earned;
    k.home.dailyEarned = (k.home.dailyEarned ?? 0) + earned;
    addHouseLog(k.home, `${k.name}: 정거장 숙소 방값 +${earned}닢`);
    addNpcLog(k, `정거장 숙소 손님에게 방값 ${earned}닢을 받았다`);
  } else {
    lodgeH.money += earned;
  }
}
