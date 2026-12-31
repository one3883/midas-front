// 실물 경제 2단계: 가축 산물 + 비농가 전문직(방앗간·여관·사냥·재봉·대장간·목수·의원·운반·장터 상인) 실물 생산·가공·상거래 순환.
//
// 원칙:
// 1) 임시 외부 품삯 대신 실제 재료를 사고 가공해 팔거나 수리·진료·운반 서비스로 돈을 번다.
// 2) 난수는 eventRandom/chance만 사용해 시뮬레이션 재현성을 유지한다.
// 3) 36번 규칙에 따라 원곡(등잔밀) 자체는 수출하지 않고, 수공업·가축/모피 산물과 외지인 여관 소비로만 외부 닢이 들어온다.

import { isExtra } from './extras';
import { dullTown } from './storyteller';
import { shownPlace } from '../rules/shownNames';
import { J } from '../core/korean';
import { BRAWL_MINS, endChat, startChat } from '../units/chat';
import { P } from '../player/player';
import { awareOf } from './awareness';
import { chance } from '../core/random';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Building, Npc } from '../core/types';
import { B, I, bidA, clinicH, generalStore, houses, innH, lordH, wizardH, workFloors, insideHome } from '../map/map';
import { CROPS, WHEAT_ID } from '../map/crops';
import { ARTISAN_MATERIALS, GATHER_INFO, HERB_PRICES, herbsWithered } from '../rules/gathering';
import { BANDAGE_EXTRA_DAYS, hurt, isDowned, markBandage, PARTS } from '../units/body';
import { DAYOFF_JOBS, isDayOff, isRecklessTavernGoer, tavernCashReserve } from '../units/leisure';
import { addTrauma, family, who } from '../units/people';
import { type Breakdown, COPING_RELIEF, breakdownOf, copingOf, copingReliefToday, distressDrift, traumaBand } from '../units/coping';
import { stepTraitShift, traitShiftObserver } from '../units/traitShift';
import { rememberAlone } from '../units/thoughts';
import { log } from '../ui/log';
import { twistNpc } from './economy';
import { addHouseLog, addNpcLog, canWorkNpc, storeBuysFarmSurplus, storeExportsGrain, dailyMealsOf, ensureHouseFields, mealsInStock, pantryMealsOf, plotTilesOf } from './farmEconomy';
import { craftRelics, settleRelics, shopForRelics } from './relicTrade';
import { collectNpcLivestockMorning, stepAnimalsMorning } from './livestock';
import { canOrder, INN_MENU, innFoodLeft, isTraveler, orderDish, SUPPER_KEEP, travelersDue, travelerSlot } from './dishes';
import { GOODS } from './goods';
import { getNpcRelScore, hasNpcTieOrFriend, recordHouseholdHelp, recordMutualAction } from './lifeStories';
import { addChronicle, findRecentChronicle } from './chronicle';
import { emitDoorstepRumor, emitWitnessedRumor, rumor } from './rumor';
import { markSpree, stepUpFor } from './quirks';
import { activeSecrets, maybeLeakSecretAtTavern } from './secrets';
import { leakSecretToNpc, pickBreakdownTarget, resolveBystanders } from './socialDrama';
import { stepLodging } from './lodging';
import { shopShut } from './shopClosure';

function addGood(h: Building, id: string, delta: number) {
  ensureHouseFields(h);
  h.goods ??= {};
  const next = (h.goods[id] ?? 0) + delta;
  if (next <= 0) delete h.goods[id];
  else h.goods[id] = next;
}

function consumeMaterial(h: Building, order: readonly string[]): boolean {
  const id = order.find((id) => (h.goods?.[id] ?? 0) >= 1);
  if (id === undefined) return false;
  addGood(h, id, -1);
  return true;
}

function addPantryStock(h: Building, id: string, delta: number) {
  ensureHouseFields(h);
  const next = (h.pantry![id] ?? 0) + delta;
  if (next <= 0) delete h.pantry![id];
  else h.pantry![id] = next;
}

function addForSaleStock(h: Building, id: string, delta: number) {
  ensureHouseFields(h);
  const next = (h.forSale![id] ?? 0) + delta;
  if (next <= 0) delete h.forSale![id];
  else h.forSale![id] = next;
}

/** 오늘 이 주민이 실제로 일을 할 수 있는지 (쉬는 날·외출/부상/수감 제외) */
export function canWorkToday(n: Npc, d: number): boolean {
  if (!canWorkNpc(n)) return false;
  if (isDayOff(d) && DAYOFF_JOBS.includes(n.job) && n.otDay !== d) return false;
  return true;
}

/** 가구 간 실물 돈 지급 (가진 돈 한도 내에서만 이체해 음수 방지) */
export function transferMoney(from: Building, to: Building, amount: number, worker?: Npc): number {
  if (amount <= 0 || from === to) return 0;
  const paid = Math.min(amount, Math.max(0, from.money));
  if (paid <= 0) return 0;
  from.money -= paid;
  from.dailySpent = (from.dailySpent ?? 0) + paid;
  to.money += paid;
  to.dailyEarned = (to.dailyEarned ?? 0) + paid;
  if (worker) worker.dailyPay = (worker.dailyPay ?? 0) + paid;
  return paid;
}

/** 다른 집의 goods에서 품목 1종을 최대 qty개 매입 (가진 돈 한도 내) */
export function buyGoodFromVillage(buyer: Building, goodId: string, maxQty: number, noteTag?: string): number {
  const info = GOODS[goodId];
  if (!info || maxQty <= 0) return 0;
  const sellers = [...houses, generalStore]
    // 일손이 없어 닫은 가게(village/shopClosure.ts)의 물건은 그날 사 가지 못한다
    .filter((s) => s !== buyer && (s.goods?.[goodId] ?? 0) > 0 && (s === generalStore || family(s).length > 0) && !shopShut(s))
    .sort((a, b) => (b.goods![goodId] ?? 0) - (a.goods![goodId] ?? 0) || a.money - b.money);

  let bought = 0;
  for (const seller of sellers) {
    if (bought >= maxQty) break;
    const avail = seller.goods?.[goodId] ?? 0;
    const afford = Math.floor(buyer.money / info.price);
    const take = Math.min(avail, maxQty - bought, afford);
    if (take <= 0) continue;
    const cost = take * info.price;
    transferMoney(buyer, seller, cost);
    addGood(seller, goodId, -take);
    addGood(buyer, goodId, take);
    bought += take;
    G.econStats.tradedGoods += take;
    if (noteTag) addHouseLog(seller, `${info.name} ${take}${info.unit} 판매 (+${cost}닢)`);
  }
  return bought;
}

/** 방앗간·조리용 원곡(밀·옥수수) 매입: 장터 매물 우선, 부족 시 3일 비축분 초과 농가 곳간 직거래 */
function buyGrainFromVillage(buyer: Building, maxUnits: number): number {
  let bought = 0;
  for (const cropId of [WHEAT_ID, 'torchCorn']) {
    if (bought >= maxUnits) break;
    const price = CROPS[cropId].salePrice;
    const marketSellers = [...houses, generalStore]
      .filter((s) => s !== buyer && (s.forSale?.[cropId] ?? 0) > 0)
      .sort((a, b) => a.money - b.money);
    for (const s of marketSellers) {
      if (bought >= maxUnits) break;
      const take = Math.min(s.forSale![cropId] ?? 0, maxUnits - bought, Math.floor(buyer.money / price));
      if (take <= 0) continue;
      transferMoney(buyer, s, take * price);
      addForSaleStock(s, cropId, -take);
      addPantryStock(buyer, cropId, take);
      bought += take;
      G.econStats.marketSold += take;
    }
    if (bought >= maxUnits) continue;

    // 장터에 없으면 여유 비축(3일분+)을 가진 농가 곳간에서 직거래
    const farmSellers = houses
      .filter((s) => s !== buyer && (s.pantry?.[cropId] ?? 0) > 0 && mealsInStock(s.pantry) > dailyMealsOf(s) * 4)
      .sort((a, b) => mealsInStock(b.pantry) - mealsInStock(a.pantry));
    for (const s of farmSellers) {
      if (bought >= maxUnits) break;
      const spareMeals = mealsInStock(s.pantry) - dailyMealsOf(s) * 4;
      const spareUnits = Math.floor(spareMeals / CROPS[cropId].foodMeals);
      const take = Math.min(s.pantry![cropId] ?? 0, spareUnits, maxUnits - bought, Math.floor(buyer.money / price));
      if (take <= 0) continue;
      transferMoney(buyer, s, take * price);
      addPantryStock(s, cropId, -take);
      addPantryStock(buyer, cropId, take);
      bought += take;
    }
  }
  return bought;
}

// ───────── 시각별 실물 경제 순환 ─────────

/** 06:30 가축 산물 준비 · 번식 (village/livestock.ts) */
function stepLivestockMorning() {
  stepAnimalsMorning();
}

/** 07:30 숲 사냥꾼 사냥감 수확 (고기·가죽). 곰 위기 중이면 수확이 자주 막힌다 */
function stepForestHunters(d: number) {
  for (const n of G.npcs) {
    if (n.job !== '숲 사냥꾼' || !canWorkToday(n, d)) continue;
    const huntOk = G.crisis?.kind === 'bear' ? chance(0.4) : chance(0.85);
    if (!huntOk) {
      addNpcLog(n, G.crisis?.kind === 'bear' ? '사나운 곰 때문에 사냥길에서 빈손으로 물러났다' : '숲을 훑었지만 사냥감을 놓쳤다');
      continue;
    }
    addGood(n.home, 'meat', 1);
    addGood(n.home, 'hide', 1);
    G.econStats.craftedGoods += 2;
    n.home.lastGoodsInfo = '사냥: 고기 1덩이 · 가죽 1장';
    addHouseLog(n.home, `${n.name}: 숲에서 고기 1덩이·가죽 1장 사냥`);
    addNpcLog(n, '숲에서 고기 1덩이·가죽 1장을 잡아 왔다');
  }
}

/** 의원이 약초꾼에게서 하루에 사들이는 약초 값 (2027-01-01 사용자 결정) */
const HERB_BUDGET = 12;
/**
 * 11:00 약초꾼이 캔 약초를 의원에 넘긴다. 값은 주인공이 팔 때와 같다. 의원은 하루 HERB_BUDGET닢어치까지 사고, 살림이 빠듯하면 사지 않는다.
 * 겨울에는 시들어 못 캐고, 집에 식구 하루 몫이 남아 있으면 더 캐지 않는다
 */
function stepHerbalists(d: number) {
  let budget = HERB_BUDGET;
  const herb = 'herbHenbane', doc = G.npcs.find((n) => n.job === '의원' && canWorkToday(n, d));
  for (const n of G.npcs) {
    if (n.job !== '약초꾼' || n.outsider || !canWorkToday(n, d)) continue;
    const full = GATHER_INFO.henbane.n * family(n.home).length;
    if (!herbsWithered() && (n.home.goods?.[herb] ?? 0) < full) {
      addGood(n.home, herb, GATHER_INFO.henbane.n);
      G.econStats.craftedGoods += GATHER_INFO.henbane.n;
      addNpcLog(n, `사리풀 ${GATHER_INFO.henbane.n}포기를 캐 왔다`);
    }
    const have = Math.min(n.home.goods?.[herb] ?? 0, GATHER_INFO.henbane.n, Math.floor(budget / HERB_PRICES[herb]));
    if (!doc || !have || clinicSelfTight(doc)) continue;
    const paid = transferMoney(doc.home, n.home, have * HERB_PRICES[herb], n), sold = Math.floor(paid / HERB_PRICES[herb]);
    budget -= paid;
    addGood(n.home, herb, -sold);
    addGood(doc.home, herb, sold);
    if (sold) addHouseLog(n.home, `${n.name}: 의원에 사리풀 ${sold}포기를 넘김 (+${paid}닢)`);
  }
}

/** 09:00 방앗간 제분 및 방앗간 일꾼 품삯 정산 */
function stepMill(d: number) {
  const miller = G.npcs.find((n) => n.job === '방앗간 주인' && canWorkToday(n, d));
  if (!miller) return;
  const millH = miller.home;
  ensureHouseFields(millH);

  // 방앗간 자사 밭에 곡식이 충분치 않으면 시장·농가에서 최대 3단까지 원곡 매입
  const bought = buyGrainFromVillage(millH, 3);
  let toMill = bought;
  if (toMill < 2) {
    for (const cropId of [WHEAT_ID, 'torchCorn']) {
      const avail = millH.pantry?.[cropId] ?? 0;
      const keep = cropId === WHEAT_ID ? 1 : 0;
      const take = Math.min(2 - toMill, Math.max(0, avail - keep));
      if (take > 0) toMill += take;
    }
  }

  let milled = 0;
  for (const cropId of [WHEAT_ID, 'torchCorn']) {
    if (milled >= toMill) break;
    const avail = millH.pantry?.[cropId] ?? 0;
    const take = Math.min(avail, toMill - milled);
    if (take <= 0) continue;
    addPantryStock(millH, cropId, -take);
    addGood(millH, 'flour', take * 2);
    milled += take;
  }

  if (milled > 0) {
    G.econStats.craftedGoods += milled * 2;
    millH.lastGoodsInfo = `곡식 ${milled}단 제분 → 밀가루 ${milled * 2}포대`;
    addHouseLog(millH, `${miller.name}: ${millH.lastGoodsInfo}`);
    addNpcLog(miller, millH.lastGoodsInfo);

    // 함께 일하는 방앗간 일꾼에게 실제 제분 품삯 지급
    const hand = G.npcs.find((n) => n.job === '방앗간 일꾼' && canWorkToday(n, d));
    if (hand) {
      const pay = transferMoney(millH, hand.home, Math.min(5, 2 + milled), hand);
      if (pay > 0) {
        G.econStats.servicePaid += pay;
        addHouseLog(hand.home, `${hand.name}: 방앗간 일손 품삯 +${pay}닢`);
        addNpcLog(hand, `방앗간 제분을 도와 ${pay}닢을 받았다`);
      }
    }
  }
}

/** 10:30 중앙 여관 제빵·조리 (밀가루→빵, 고기·달걀·우유→따뜻한 식사) */
function stepInnKitchen(d: number) {
  const innNpc = G.npcs.find((n) => ['여관 주인', '조리사', '제빵사'].includes(n.job) && canWorkToday(n, d));
  if (!innNpc) return;
  ensureHouseFields(innH);

  const baker = G.npcs.find((n) => n.job === '제빵사' && canWorkToday(n, d));
  if (baker) {
    let flourHave = innH.goods?.flour ?? 0;
    if (flourHave < 2) flourHave += buyGoodFromVillage(innH, 'flour', 2 - flourHave, '여관 납품');
    const use = Math.min(flourHave, 2);
    if (use > 0) {
      addGood(innH, 'flour', -use);
      addGood(innH, 'bread', use * 2);
      G.econStats.craftedGoods += use * 2;
      addHouseLog(innH, `${baker.name}: 밀가루 ${use}포대로 빵 ${use * 2}덩이 구움`);
      addNpcLog(baker, `중앙 여관 화덕에서 빵 ${use * 2}덩이를 구워 진열대에 올렸다`);
      if (innH.money >= 16) transferMoney(innH, baker.home, 2, baker);
    }
  }

  const cook = G.npcs.find((n) => n.job === '조리사' && canWorkToday(n, d));
  if (cook) {
    let made = 0;
    // 고기 우선 조리 (고기 1 → 따뜻한 식사 2그릇)
    let meat = innH.goods?.meat ?? 0;
    if (meat < 1) meat += buyGoodFromVillage(innH, 'meat', 1, '여관 납품');
    if (meat > 0) {
      const use = Math.min(meat, 2);
      addGood(innH, 'meat', -use);
      addGood(innH, 'stew', use * 2);
      made += use * 2;
    }
    // 달걀·우유가 있으면 추가 식사 조리
    const egg = (innH.goods?.egg ?? 0) + buyGoodFromVillage(innH, 'egg', 1, '여관 납품');
    const milk = (innH.goods?.milk ?? 0) + buyGoodFromVillage(innH, 'milk', 1, '여관 납품');
    if (egg > 0 && milk > 0) {
      addGood(innH, 'egg', -1);
      addGood(innH, 'milk', -1);
      addGood(innH, 'stew', 2);
      made += 2;
    }
    if (made > 0) {
      G.econStats.craftedGoods += made;
      innH.lastGoodsInfo = `빵·식사 조리 (+${made})`;
      addHouseLog(innH, `${cook.name}: 따뜻한 식사 ${made}그릇 조리`);
      addNpcLog(cook, `여관 주방에서 따뜻한 식사 ${made}그릇을 끓였다`);
    } else if ((innH.goods?.stew ?? 0) === 0) {
      innH.lastGoodsInfo = '식재료 부족 (따뜻한 식사 품절)';
      addHouseLog(innH, `${cook.name}: 고기·식재료가 떨어져 따뜻한 식사를 못 끓임`);
    }
  }
}

/** 12:00 운반꾼 물류 실지불 & 장터 상인 교역 중개 */
function stepCarriersAndMerchants(d: number) {
  // 1) 운반꾼: 재고를 가진 집·가게·여관·공방의 짐을 나르고 실제 운반비 수령
  const clients = houses
    .filter((h) => h.money >= 10 && family(h).length > 0 && ((h.goods && Object.keys(h.goods).length > 0) || (h.forSale && Object.keys(h.forSale).length > 0)))
    .sort((a, b) => b.money - a.money);

  let clientCursor = 0;
  for (const c of G.npcs) {
    if (c.job !== '운반꾼' || !canWorkToday(c, d)) continue;
    const cli = clients.find((h, idx) => idx >= clientCursor && h !== c.home);
    if (!cli) {
      addNpcLog(c, '오늘은 부르는 짐수레 일감이 없었다');
      continue;
    }
    clientCursor = clients.indexOf(cli) + 1;
    const pay = transferMoney(cli, c.home, 4, c);
    if (pay > 0) {
      G.econStats.servicePaid += pay;
      addHouseLog(cli, `${c.name}에게 물건 운반비 -${pay}닢`);
      addHouseLog(c.home, `${c.name}: 물자 운반품 +${pay}닢`);
      addNpcLog(c, `장터와 가게 사이 짐을 나르고 ${pay}닢을 받았다`);
    }
  }

  // 2) 상인(장터 집): 여유 가구의 식료품(달걀·우유·빵·밀가루) 장터 중개 및 거래 수수료 수취
  const merchant = G.npcs.find((n) => n.job === '상인' && canWorkToday(n, d));
  if (!merchant) return;
  const merchH = merchant.home;
  ensureHouseFields(merchH);

  let brokerage = 0;
  for (const h of houses) {
    if (h === merchH || !family(h).length) continue;
    const need = dailyMealsOf(h);
    const cur = pantryMealsOf(h) + Object.entries(h.goods ?? {}).reduce((s, [id, q]) => s + (GOODS[id]?.foodMeals ?? 0) * q, 0);
    if (cur < need && h.money >= 6) {
      // 돈은 있고 끼니가 부족한 집에 빵·달걀·우유 중개
      const got = buyGoodFromVillage(h, 'bread', 1, '장터 중개') || buyGoodFromVillage(h, 'egg', 1, '장터 중개');
      if (got > 0 && h.money >= 1) {
        const fee = transferMoney(h, merchH, 1);
        brokerage += fee;
      }
    }
  }
  // 장터 좌판 유지·외지 물자 중개 수익 (장터에 매물이 도는 날 실제 상인 중개 수입 반영)
  const marketActivity = houses.reduce((s, h) => s + Object.values(h.forSale ?? {}).reduce((a, b) => a + b, 0) + Object.values(h.goods ?? {}).reduce((a, b) => a + b, 0), 0);
  if (marketActivity > 0) {
    // 여유 자금이 있는 판매 가구들이 장터 자리·중개 대가로 1닢씩 정산 (최대 5닢)
    let stallFees = 0;
    for (const s of houses) {
      if (s === merchH || stallFees >= 5) break;
      if (s.money >= 14 && (Object.keys(s.goods ?? {}).length > 0 || Object.keys(s.forSale ?? {}).length > 0)) {
        stallFees += transferMoney(s, merchH, 1);
      }
    }
    brokerage += stallFees;
  }
  // 잡화점/상인 집 추가 상인 1명분 기본 좌판 중개(여관·대농·영주 집 물자 조달 수수료)
  for (const cli of houses) {
    if (cli === merchH || brokerage >= 10) break;
    if (cli.money >= 20) brokerage += transferMoney(cli, merchH, 2);
  }
  if (brokerage > 0) {
    G.econStats.servicePaid += brokerage;
    addHouseLog(merchH, `${merchant.name}: 장터 교역 중개 수익 +${brokerage}닢`);
    addNpcLog(merchant, `장터 물자 중개로 ${brokerage}닢을 벌었다`);
  }
}

/** 13:30 대장장이 · 목수 겸 수레공 · 재봉사 제작 및 수리 서비스 */
function stepCraftAndRepairs(d: number) {
  const season = seasonOf(d);

  // 1) 재봉사: 양털·가죽과 채집 섬유로 방한복·작업복 제작 후 필요 가구에 판매
  const tailor = G.npcs.find((n) => n.job === '재봉사' && canWorkToday(n, d));
  if (tailor) {
    const th = tailor.home;
    ensureHouseFields(th);
    const hide = (th.goods?.hide ?? 0) + buyGoodFromVillage(th, 'hide', 1, '재봉 납품');
    const wool = (th.goods?.wool ?? 0) + buyGoodFromVillage(th, 'wool', 1, '재봉 납품');
    if (hide > 0) {
      addGood(th, 'hide', -1);
      addGood(th, 'cloth', 1);
      G.econStats.craftedGoods += 1;
    }
    if (wool > 0) {
      addGood(th, 'wool', -1);
      addGood(th, 'cloth', 1);
      G.econStats.craftedGoods += 1;
    }
    const fibers = ARTISAN_MATERIALS.cloth;
    if (fibers.reduce((sum, id) => sum + (th.goods?.[id] ?? 0), 0) >= 2) {
      consumeMaterial(th, fibers);
      consumeMaterial(th, fibers);
      addGood(th, 'cloth', 1);
      G.econStats.craftedGoods += 1;
    }
    if ((th.goods?.cloth ?? 0) > 0) {
      const clothChance = season === '겨울' ? 0.55 : 0.25;
      for (const buyer of houses) {
        if ((th.goods?.cloth ?? 0) <= 0) break;
        if (buyer === th || buyer.money < 14 || !family(buyer).length) continue;
        if (!chance(clothChance)) continue;
        const paid = transferMoney(buyer, th, GOODS.cloth.price);
        if (paid > 0) {
          addGood(th, 'cloth', -1);
          addGood(buyer, 'cloth', 1);
          G.econStats.tradedGoods += 1;
          addHouseLog(th, `${tailor.name}: 작업복·방한복 판매 +${paid}닢`);
          addHouseLog(buyer, '방한복·작업복 구입 (-8닢)');
        }
      }
    }
  }

  // 2) 대장장이: 농기구 제작 및 농가·경비·헌터 가구 도구/칼날 수리
  const smith = G.npcs.find((n) => n.job === '대장장이' && canWorkToday(n, d));
  if (smith) {
    craftRelics(smith);
    const sh = smith.home;
    ensureHouseFields(sh);
    if ((sh.goods?.tool ?? 0) < 3 && consumeMaterial(sh, ARTISAN_MATERIALS.tool)) {
      addGood(sh, 'tool', 1);
      G.econStats.craftedGoods += 1;
    }
    let earned = 0;
    const targets = houses
      .filter((h) => h !== sh && h.money >= 10 && family(h).some((m) => ['농부', '경비병', '경비대장', '헌터', '숲 사냥꾼'].includes(m.job)))
      .sort((a, b) => b.money - a.money)
      .slice(0, 3);
    for (const cli of targets) {
      const usedCoal = consumeMaterial(sh, ARTISAN_MATERIALS.forging);
      const fee = transferMoney(cli, sh, 2, smith);
      earned += fee;
      if (fee > 0) addHouseLog(cli, `대장간 도구·날 정비 (-${fee}닢)`);
      if (!usedCoal) break; // 풀무를 쓰지 않는 숫돌질은 한 집까지만
    }
    if (earned > 0) {
      G.econStats.servicePaid += earned;
      addHouseLog(sh, `${smith.name}: 도구·날 정비 수익 +${earned}닢`);
      addNpcLog(smith, `농기구와 칼날을 손봐 ${earned}닢을 벌었다`);
    }
  }

  // 3) 목수 겸 수레공: 수레·농기구 목부 수리
  const carp = G.npcs.find((n) => n.job === '목수 겸 수레공' && canWorkToday(n, d));
  if (carp) {
    const ch = carp.home;
    let earned = 0;
    const targets = houses
      .filter((h) => h !== ch && h.money >= 12 && family(h).some((m) => ['운반꾼', '상인', '방앗간 주인', '여관 주인', '농부'].includes(m.job)))
      .sort((a, b) => b.money - a.money)
      .slice(0, 2);
    for (const cli of targets) {
      const usedMaterial = consumeMaterial(ch, ARTISAN_MATERIALS.carpentry);
      const fee = transferMoney(cli, ch, 3, carp);
      earned += fee;
      if (fee > 0) addHouseLog(cli, `수레 바퀴·집 수선 (-${fee}닢)`);
      if (!usedMaterial) break; // 손으로만 하는 수선은 한 집까지만
    }
    if (earned > 0) {
      G.econStats.servicePaid += earned;
      addHouseLog(ch, `${carp.name}: 수레·목공 수선 +${earned}닢`);
      addNpcLog(carp, `수레와 창고 문을 고쳐 ${earned}닢을 벌었다`);
    }
  }

  // 4) 제자의 잔손질: 재료를 쓰지 않는 손일이라 스승보다 싸다. 스승이 다녀간 부잣집 다음 집으로 간다
  const targets = (skip: Building) => houses.filter((h) => h !== skip && h.money >= 12 && family(h).length).sort((a, b) => b.money - a.money);
  const boy = G.npcs.find((n) => n.job === '목수 제자' && canWorkToday(n, d));
  if (boy) for (const cli of targets(boy.home).slice(2, 4)) earnByHand(cli, boy, 2, '문짝·울타리 손질');
  // 5) 의수상점: 갑옷·보호대 마디를 맞추고 몸이 불편한 사람의 보조기를 손본다
  const limbs = G.npcs.find((n) => (n.job === '의수 장인' || n.job === '의수 장인 제자') && canWorkToday(n, d));
  if (limbs) for (const cli of targets(limbs.home).slice(0, 3)) earnByHand(cli, limbs, 2, '보호대·보조기 손질');
}

/** 손일 한 번의 값을 치르고 두 집 장부에 적는다 */
function earnByHand(from: Building, worker: Npc, price: number, what: string) {
  const fee = transferMoney(from, worker.home, price, worker);
  if (fee <= 0) return;
  G.econStats.servicePaid += fee;
  addHouseLog(from, `${what} (-${fee}닢)`);
  addHouseLog(worker.home, `${worker.name}: ${what} +${fee}닢`);
}

/** 16:00 의원 진료 (인정·의리·자기보호·상대와의 친분·집 형편을 따져 할인/무료/거절 결정) */
function stepClinic(d: number) {
  const doc = G.npcs.find((n) => n.job === '의원' && canWorkToday(n, d));
  if (!doc) return;
  const dh = doc.home;
  const selfTight = clinicSelfTight(doc);
  let earned = 0;
  let treated = 0;

  // 1) 다친 주민 우선 치료. 쓰러진 사람(머리·몸통 0)을 먼저 본다. 쓰러진 사람은 누군가 업어다 의원 1층에 눕혀야 본다(village/downedHelp.ts).
  //    제 식구라도 쓰러졌으면 돈을 받지 않고 일으킨다
  const clinicFloor = new Set(workFloors(clinicH).map(([x, y]) => I(x, y)));
  const brought = (p: Npc) => isDowned(p.body) && p.carriedBy === undefined && clinicFloor.has(I(p.x, p.y));
  const patients = [...G.npcs.filter(brought), ...G.npcs.filter((p) => !isDowned(p.body))];
  for (const p of patients) {
    if (treated >= 3) continue;
    const downed = isDowned(p.body);
    if (p.home === dh && !downed) continue;
    const hurtPart = downed ? undefined : PARTS.map(([part]) => part).find((part) => p.body[part].hp > 0 && p.body[part].hp < p.body[part].max);
    if (!downed && !hurtPart) continue;
    if (downed) {
      const care = doctorTreatDowned(doc, p, selfTight);
      earned += care.paid;
      if (care.result === 'revived') treated++;
      continue;
    }

    const { mercyByKindness, mercyByLoyalty, refuse, fee } = clinicTerms(doc, p, selfTight);
    if (refuse) {
      refuseClinic(doc, p, false);
      continue;
    }
    if (!hurtPart) continue;
    const healing = consumeMaterial(dh, ARTISAN_MATERIALS.clinic) ? 2 : 1;
    p.body[hurtPart].hp = Math.min(p.body[hurtPart].max, p.body[hurtPart].hp + healing);
    if (fee > 0) earned += transferMoney(p.home, dh, fee, doc);
    treated++;

    if (fee < 3 && doc.life && p.life) {
      const aMsg = mercyByLoyalty && !mercyByKindness
        ? `남에게 후한 편은 아니지만 오랜 인연인 ${p.name}을(를) 외면할 수 없어 약값을 받지 않고 ${hurtPart}을(를) 치료했다.`
        : `형편이 딱한 ${p.name}의 ${hurtPart} 상처를 약값도 제대로 받지 않고 꿰매 주었다.`;
      const bMsg = mercyByLoyalty && !mercyByKindness
        ? `약값이 없던 날 ${doc.name} 의원이 의리를 지켜 ${hurtPart}을(를) 치료해 주었다.`
        : `형편이 어려웠던 날 ${doc.name} 의원이 인정으로 ${hurtPart} 상처를 돌봐 주었다.`;
      recordMutualAction(doc, p, { aText: aMsg, bText: bMsg, tag: 'help', deltaA: 5, deltaB: 12, helpedB: true });
    }
    addNpcLog(p, fee === 0 ? `${doc.name} 의원이 형편을 봐주어 ${hurtPart} 치료를 해 주었다` : `${doc.name} 의원에게 ${hurtPart} 치료를 받았다`);
  }

  // 2) 다친 환자가 적으면 여유 가구·경비/헌터 약초·검진비 수령
  if (treated < 2) {
    const regulars = houses
      .filter((h) => h !== dh && h.money >= 14 && family(h).length > 0)
      .sort((a, b) => b.money - a.money);
    for (const h of regulars) {
      if (treated >= 2 || !consumeMaterial(dh, ARTISAN_MATERIALS.clinic)) break;
      const fee = transferMoney(h, dh, 3, doc);
      if (fee > 0) {
        earned += fee;
        treated++;
        addHouseLog(h, `의원 집 상비약·진료 (-${fee}닢)`);
      }
    }
  }
  if (earned > 0) {
    G.econStats.servicePaid += earned;
    addHouseLog(dh, `${doc.name}: 진료·약재 수익 +${earned}닢`);
    addNpcLog(doc, `오늘 ${treated}곳을 돌보고 ${earned}닢을 받았다`);
  }
}

/** 17:30 여관 음식 팔기와 무역주 상단·외부 행상 수출 (외부 닢 유입) */
function stepInnAndExports(d: number) {
  // 1) 여관: 돈 있는 가구의 외식과 식량 보충
  const innOwner = G.npcs.find((n) => n.job === '여관 주인' && canWorkToday(n, d));
  if (innOwner) {
    ensureHouseFields(innH);
    ensureHouseFields(innOwner.home);
    // 외지인은 저녁에 여관으로 걸어와 앉아서 먹고 그때 값을 치른다 (dishes.ts travelerPlanFor, 아래 payTravelerMeal).
    // 잠자리는 정거장 숙소에서 따로 방값을 낸다 (village/lodging.ts)

    // 마을 주민 중 돈은 있으나 곳간 끼니가 모자라거나 여유 있는 집이 빵/식사 구매
    let localRev = 0;
    for (const h of houses) {
      if (h === innH || !family(h).length) continue;
      const need = dailyMealsOf(h);
      const cur = pantryMealsOf(h);
      const wantBuy = (cur < need && h.money >= 5) || (h.money >= 24 && chance(0.35));
      if (!wantBuy) continue;
      if (cur >= need && innFoodLeft() <= SUPPER_KEEP + travelersDue()) continue; // 먹을 것이 있는 집은 저녁 손님상에 올릴 음식까지 사 가지 않는다
      if ((innH.goods?.bread ?? 0) > 0 && h.money >= GOODS.bread.price) {
        const paid = transferMoney(h, innH, GOODS.bread.price);
        addGood(innH, 'bread', -1);
        addGood(h, 'bread', 1);
        localRev += paid;
        G.econStats.tradedGoods += 1;
      } else if ((innH.goods?.stew ?? 0) > 0 && h.money >= GOODS.stew.price) {
        const paid = transferMoney(h, innH, GOODS.stew.price);
        addGood(innH, 'stew', -1);
        addGood(h, 'stew', 1);
        localRev += paid;
        G.econStats.tradedGoods += 1;
      }
    }
    const totalInn = localRev;
    if (totalInn > 0) {
      innH.lastGoodsInfo = `여관 매출 +${totalInn}닢`;
      addHouseLog(innH, `${innOwner.name}: 중앙 여관 음식·숙박 +${totalInn}닢`);
      const share = Math.max(2, Math.floor(totalInn * 0.45));
      const paidShare = transferMoney(innH, innOwner.home, share, innOwner);
      if (paidShare > 0) addHouseLog(innOwner.home, `${innOwner.name}: 중앙 여관 운영 몫 +${paidShare}닢`);
      addNpcLog(innOwner, `중앙 여관 영업으로 ${totalInn}닢을 올렸다`);
    }
  }

  // 2) 외부 수출 (무역주 상단 방문 중 또는 동쪽 상인 경유 소규모 수공업·가축/모피 산물 수출)
  const hasCaravan = G.npcs.some((n) => n.job === '무역주 상인');
  settleRelics();
  shopForRelics(d);
  const exportOrder = ['cloth', 'tool', 'flour', 'hide', 'wool', 'egg', 'milk'] as const;
  let unitsLeft = hasCaravan ? 8 : 4;
  for (const h of houses) {
    if (unitsLeft <= 0 || !h.goods) break;
    for (const id of exportOrder) {
      if (unitsLeft <= 0) break;
      const avail = h.goods[id] ?? 0;
      // 식용 달걀/우유/밀가루는 집 사정에 여유가 있을 때만 수출
      const minKeep = id === 'egg' || id === 'milk' ? 1 : id === 'flour' ? 2 : 0;
      const sell = Math.min(avail - minKeep, unitsLeft);
      if (sell <= 0) continue;
      const rev = sell * GOODS[id].price;
      addGood(h, id, -sell);
      h.money += rev;
      h.dailyEarned = (h.dailyEarned ?? 0) + rev;
      G.econStats.exported += rev;
      unitsLeft -= sell;
      addHouseLog(h, `${hasCaravan ? '상단' : '행상'}에 ${GOODS[id].name} ${sell}${GOODS[id].unit} 수출 (+${rev}닢)`);
    }
  }
}

/** 가구별 보유 땅·가축·등급 기반 차등 주세 계산 (판매대금 비과세 원칙) */
export function assessHouseTax(h: Building): number {
  if (h === lordH || h === wizardH || !family(h).length) return 0; // 마법사 저택은 세금을 내지 않는다
  const plots = plotTilesOf(h).length;
  const livestockVal = (h.livestock?.cow ?? 0) * 2 + (h.livestock?.sheep ?? 0) + (h.livestock?.chicken ?? 0) * 0.5;
  const tier = h.tier ?? '중';
  if (tier === '상' || plots >= 36 || livestockVal >= 8) return 10;
  if (tier === '중상') return 6;
  if (tier === '중') return 4;
  if (tier === '중하') return 3;
  return 1;
}

/** 08:30 연방 행정·무상학교 교부금 수령 및 5일 주기 세금 실무자 차등 주세 징수 */
function stepProvinceTreasury(d: number) {
  ensureHouseFields(lordH);
  if (!family(lordH).length) return;

  // 1) 중앙주 행정·무상학교 교부금
  const grant = 24;
  lordH.money += grant;
  lordH.dailyEarned = (lordH.dailyEarned ?? 0) + grant;
  G.econStats.exported += grant;
  addHouseLog(lordH, `연방 무상학교·행정 교부금 +${grant}닢`);

  // 2) 세금 실무자: 5일마다 보유 땅·살림 기준 차등 주세 징수 (굶는·빈곤 집은 소액만 납부 가능 시 징수)
  const clerk = G.npcs.find((n) => n.job === '세금 실무자' && canWorkToday(n, d));
  if (!clerk || d === 0 || d % 5 !== 0) return;

  let totalTax = 0;
  for (const h of houses) {
    if (h === lordH || !family(h).length) continue;
    const due = assessHouseTax(h);
    if (due <= 0 || h.money < due) continue; // 영주 일상 주세는 낼 형편이 되는 집에서만 현금 수납
    const paid = transferMoney(h, lordH, due);
    totalTax += paid;
    if (paid > 0) addHouseLog(h, `주세 납부 (-${paid}닢)`);
  }
  if (totalTax > 0) {
    G.econStats.taxCollected += totalTax;
    lordH.lastGoodsInfo = `주세 수납 +${totalTax}닢`;
    addHouseLog(lordH, `${clerk.name}: 보유 땅·살림 기준 주세 +${totalTax}닢`);
    addNpcLog(clerk, `집집마다 보유 땅·살림을 살펴 주세 ${totalTax}닢을 거뒀다`);
  }
}

/** 14:30 흙꾼(남은 흙 보수)·강꾼(성 안 품일)·농사 품꾼(빈날 잡일) 실물 수입 */
function stepEarthAndRiverWorkers(d: number) {
  // 1) 흙꾼: 버려진 땅에서 모은 흙을 농가 밭이나 주 관저에 대고 보수비 수령
  const earthClients = houses
    .filter((h) => h !== lordH && plotTilesOf(h).length > 0 && h.money >= 8)
    .concat(lordH.money >= 20 ? [lordH] : [])
    .sort((a, b) => b.money - a.money);

  let cursor = 0;
  for (const n of G.npcs) {
    if (n.job !== '흙꾼' || !canWorkToday(n, d)) continue;
    let earned = 0;
    for (let k = 0; k < 2; k++) {
      const cli = earthClients[(cursor + k) % (earthClients.length || 1)];
      if (!cli || cli === n.home || cli.money < 6) break;
      const pay = transferMoney(cli, n.home, 2, n);
      earned += pay;
      if (pay > 0) addHouseLog(cli, `흙 보수·운반비 (-${pay}닢)`);
    }
    cursor += 1;
    if (earned > 0) {
      G.econStats.servicePaid += earned;
      addHouseLog(n.home, `${n.name}: 남은 흙 보수 품 +${earned}닢`);
      addNpcLog(n, `버려진 땅에서 흙을 긁어 날라 ${earned}닢을 받았다`);
    }
  }

  // 2) 강꾼·농사 품꾼: 성 안 품일 (강꾼은 강에 해마다 한 번, 여름 끝 강 원정 날에만 간다. village/expedition.ts)
  //    농사 품꾼은 밭 품일을 못 나간 날에만 심부름·약재 손질로 소액 실수령
  for (const n of G.npcs) {
    if ((n.job !== '농사 품꾼' && n.job !== '강꾼') || !canWorkToday(n, d) || (n.dailyPay ?? 0) >= 2) continue;
    if (n.job === '강꾼' && G.expedition && G.expedition.day === d && G.expedition.members.includes(n.id)) continue;
    const sponsor = houses
      .filter((h) => h !== n.home && h.money >= 14)
      .sort((a, b) => b.money - a.money)[0];
    if (!sponsor) continue;
    const pay = transferMoney(sponsor, n.home, 2, n);
    if (pay > 0) {
      G.econStats.servicePaid += pay;
      addHouseLog(n.home, `${n.name}: ${n.job === '강꾼' ? '성 안 품일' : '심부름'} 품삯 +${pay}닢`);
      addNpcLog(n, n.job === '강꾼' ? `돌손으로 성 안 흙짐을 날라 ${pay}닢을 받았다` : `밭 품일이 비어 마을 심부름으로 ${pay}닢을 받았다`);
    }
  }
}

/** 18:00 영주 금고에서 공공·치안·학교·헌터·비수기 보온석 봉급/수당 실지급 */
function stepPublicPayroll(d: number) {
  ensureHouseFields(lordH);
  const winter = seasonOf(d) === '겨울';
  const rates: Record<string, number> = {
    '경비대장': 5,
    '경비병': 4,
    '교사': 4,
    '헌터': 1,
    '보온석 관리인': winter ? 0 : 3, // 겨울엔 집집마다 보온석 배달 수수료(settle)로 받는다
  };

  let paidTotal = 0;
  for (const n of G.npcs) {
    const rate = rates[n.job] ?? 0;
    if (rate <= 0 || !canWorkToday(n, d)) continue;
    if (n.home === lordH) continue;
    const paid = transferMoney(lordH, n.home, rate, n);
    paidTotal += paid;
    if (paid > 0) {
      addHouseLog(n.home, `${n.name}: 주 봉급·수당 +${paid}닢`);
      addNpcLog(n, `관저에서 ${n.job} 봉급 ${paid}닢을 받았다`);
    } else {
      addNpcLog(n, '관저 금고가 비어 오늘 봉급이 밀렸다');
    }
  }
  if (paidTotal > 0) {
    G.econStats.stipendPaid += paidTotal;
    addHouseLog(lordH, `공공·치안·학교 봉급 지급 (-${paidTotal}닢)`);
  }
}

/** 여관 모임에 도착한 주민이 성향과 집안 여유에 따라 음식을 시킨다. 값은 음식을 받을 때 치른다 (생존본능·의리가 모두 낮으면 빠듯해도 탕진) */
export function stepTavernVisit(n: Npc, d: number) {
  if (isDowned(n.body)) return;
  if (isTraveler(n)) {
    if (n.tavernSlot === travelerSlot()) return;
    n.tavernSlot = travelerSlot();
    const dish = INN_MENU.find((id) => canOrder(id));
    if (dish) orderDish(n, dish, false);
    return;
  }
  if (n.home === innH || ['여관 주인', '조리사', '제빵사'].includes(n.job) || n.outsider || n.job === '현자') return;
  const slot = n.pastime?.slot ?? `${d}:${n.key ?? 'eve'}`;
  if (n.tavernSlot === slot) return;
  n.tavernSlot = slot;

  ensureHouseFields(innH);
  ensureHouseFields(n.home);
  // 트라우마 75 이상이면 오늘 무너지는지 본다 (분노형은 거의 늘, 다른 사람은 낮은 확률로만. units/coping.ts)
  const fate = breakdownOf(n, d);
  if (fate !== 'none') {
    handleBreakdown(n, fate, 'inn');
    return;
  }
  const leakedGlobal = maybeLeakSecretAtTavern(n);
  if (!leakedGlobal) {
    const secs = activeSecrets();
    if (secs.length && lot01(n.id, d, G.mins + 17) < 0.25) {
      const innBid = B.indexOf(innH);
      const mate = [...G.npcs]
        .filter((o) => o !== n && !o.fugitive && (bidA[I(o.x, o.y)] === innBid || Math.hypot(o.x - n.x, o.y - n.y) <= 4))
        .sort((a, b) => a.id - b.id)[0];
      if (mate) {
        const sec = secs.find((s) => B[s.houseIdx] !== mate.home) ?? secs[0];
        if (sec) leakSecretToNpc(n, mate, sec, innH.name, d);
      }
    }
  }
  const item = INN_MENU.find((id) => canOrder(id, true) && n.home.money >= GOODS[id].price);
  if (!item) {
    addNpcLog(n, '여관 난롯가에 모여 이야기를 나눴다');
    return;
  }
  const price = GOODS[item].price;
  const reserve = tavernCashReserve(d, n.home);
  const hasSurplus = n.home.money >= price + reserve;
  // 술로 버티는 사람은 트라우마 75 이상이면 살림이 빠듯해도 술값을 쓴다
  const reckless = isRecklessTavernGoer(n) || (copingOf(n) === '술' && traumaBand(n) >= 2);
  if (!hasSurplus && !reckless) {
    addNpcLog(n, '여관에 들러 이웃과 이야기만 나누고 살림 돈은 아꼈다');
    return;
  }

  orderDish(n, item, reckless && (!hasSurplus || n.home.hunger > 0));
}

/** 외지인은 바깥 돈으로 치른다. 여관 주인 몫은 17:30 장사와 같은 비율로 바로 나눈다 */
function payTravelerMeal(n: Npc, item: string) {
  const { name, price } = GOODS[item];
  innH.money += price;
  innH.dailyEarned = (innH.dailyEarned ?? 0) + price;
  innH.lastGoodsInfo = `여관 손님 ${name} 판매`;
  G.econStats.exported += price;
  const owner = G.npcs.find((o) => o.job === '여관 주인');
  if (owner) transferMoney(innH, owner.home, Math.floor(price * 0.45), owner);
  addNpcLog(n, '중앙 여관에서 끼니를 해결했다');
}

/** 음식을 받은 손님이 값을 치른다 (village/innService.ts stepServe). spree = 살림이 빠듯한데도 시켰다. 돈이 모자라면 false */
export function payTavernMeal(n: Npc, item: string, spree: boolean): boolean {
  if (n.outsider) {
    payTravelerMeal(n, item);
    return true;
  }
  const price = GOODS[item].price;
  if (n.home.money < price) return false;
  const paid = transferMoney(n.home, innH, price);
  G.econStats.tradedGoods += 1;
  innH.lastGoodsInfo = `여관 손님 ${GOODS[item].name} 판매`;
  // 술로 버티는 사람은 잔을 들면 괴로움이 조금 삭는다 (대가는 살림 돈. units/coping.ts)
  if (copingOf(n) === '술' && traumaBand(n) >= 1) addTrauma(n, -COPING_RELIEF);

  if (spree) {
    addHouseLog(n.home, `${n.name}: 살림·보온석 돈도 빠듯한데 여관에서 혼자 ${GOODS[item].name} 사 먹음 (-${paid}닢)`);
    addNpcLog(n, `집안 사정을 뒤로하고 여관에서 혼자 ${GOODS[item].name}을 ${paid}닢에 사 먹었다`);
    for (const m of family(n.home)) {
      if (m !== n && n.life && m.life) {
        addTrauma(m, 12, 'tavern', n.name);
        recordMutualAction(n, m, {
          aText: `여관에서 혼자 ${GOODS[item].name}을 사 먹어 ${m.name}의 원성을 샀다.`,
          bText: `살림이 빠듯한데도 ${n.name}이(가) 여관에서 혼자 돈을 쓰고 왔다.`,
          tag: 'tavern',
          deltaA: -4,
          deltaB: -8,
        });
      }
    }
    rumor(`${n.home.householdLabel ?? n.home.name}의 ${J(n.name, '이', '가')} 살림도 빠듯한데 여관에서 혼자 돈을 푼대.`);
    markSpree(n); // 탕진하고 뉘우치는 사람은 다음 날 일로 갚으려 한다 (village/quirks.ts)
    return true;
  }

  addTrauma(n, -4);
  addHouseLog(n.home, `${n.name}: 여관에서 ${GOODS[item].name} 사 먹음 (-${paid}닢)`);
  addNpcLog(n, `여관에서 ${GOODS[item].name}을 ${paid}닢에 사 먹고 이야기를 나눴다`);
  return true;
}

/**
 * 쌓인 트라우마로 무너진다: 난동을 부리거나 우발적으로 뒤틀린다.
 * place = 'inn'(여관 모임에서) 또는 'home'(여관에 안 간 날 21시 집에서. stepHomeBreakdowns)
 */
function handleBreakdown(n: Npc, fate: Breakdown, place: 'inn' | 'home') {
  if (fate === 'none') return;
  if (fate === 'twist' && isExtra(n) && dullTown(dayOf())) { // 심심할 때가 아니거나 직접 만든 주민이면 난동으로 터진다
    twistNpc(n, place === 'inn' ? 'tantrum' : 'tantrumHome');
    return;
  }
  const atInn = place === 'inn';
  const room = atInn ? innH : n.home;
  const roomBid = B.indexOf(room);
  const patrons = G.npcs.filter(
    (o) => o !== n && !o.fugitive && !isDowned(o.body) && (bidA[I(o.x, o.y)] === roomBid || (atInn && Math.hypot(o.x - n.x, o.y - n.y) <= 4)),
  );
  const target = pickBreakdownTarget(n, patrons);
  const where = atInn ? '여관' : '집';
  addHouseLog(n.home, `${n.name}: 누적된 분노로 ${where}에서 난동을 부림`);
  const homeIdx = B.indexOf(n.home);
  const rampage = addChronicle({
    kind: 'rampage',
    tpl: 'rampage',
    roles: { actor: n.id },
    vars: { where, room: room.name },
    text: `${J(n.name, '이', '가')} 쌓인 울분을 못 참고 ${where}에서 난동을 부렸다.`,
    who: [n.id, ...(target ? [target.id] : [])],
    houses: [homeIdx],
    causeId: findRecentChronicle(['noStone', 'feud'], (e) => e.houses.includes(homeIdx), 5)?.id,
  });
  addNpcLog(n, atInn ? '쌓인 울분을 참지 못하고 여관 탁자를 엎으며 난동을 부렸다' : '쌓인 울분을 참지 못하고 집 안 세간을 집어던지며 난동을 부렸다');
  // 주인공이 보거나 주인공 집에서 난 일만 이름과 까닭까지 남긴다. 소리만 닿았으면 어디서 났는지만, 그보다 멀면 아래 소문으로만 퍼진다 (village/awareness.ts)
  const awareness = awareOf(n.x, n.y, 'sound');
  if (n.home === P.home || awareness === 'seen') {
    log(
      atInn
        ? `${innH.name}에서 ${J(who(n), '이', '가')} 울분을 참지 못하고 잔을 던지며 난동을 부린다!`
        : `${J(who(n), '이', '가')} 집 안에서 울분을 참지 못하고 세간을 집어던진다!`,
    );
  } else if (awareness === 'heard') {
    log(`멀리서 ${shownPlace(room.name)} 쪽에서 무언가 깨지고 부서지는 소리가 들린다.`);
    // 소리만 들었다: 연대기 창에 이름 없이 남고, 이튿날 아침 한마디가 먼저 꺼낸다 (몸싸움과 같다)
    if (!rampage.playerWitnessed) rampage.playerNoise = dayOf();
  }
  if (atInn) {
    rumor(`${J(n.name, '이', '가')} 여관에서 눈이 뒤집혀 행패를 부렸대. 곧 큰일 날 것 같아.`, undefined, rampage.id);
  } else {
    emitDoorstepRumor({
      house: n.home,
      actorId: n.id,
      chronicleId: rampage.id,
      t: `${n.name}네 집에서 밤새 뭐가 깨지는 소리가 났대. 식구들이 얼굴을 못 들고 다녀.`,
    });
  }
  if (target) {
    // 겁 많은데 아는 사람 앞에선 나서는 사람이 곁에 있으면 대신 맞는다 (village/quirks.ts)
    const shield = stepUpFor(target, patrons);
    const hit = shield ?? target;
    hurt(hit.body, 2);
    if (isDowned(hit.body)) markDowned(hit, n);
    // 맞은 사람이 버티고 섰으면 길 위 몸싸움처럼 두 시간 동안 치고받는다 (units/chat.ts brawlFoe)
    const standing = !isDowned(hit.body) && !isDowned(n.body);
    if (standing) startChat(n, hit, BRAWL_MINS, true);
    const until = G.mins + (standing ? BRAWL_MINS : 20);
    n.dramaState = { kind: 'brawl', otherId: hit.id, until };
    hit.dramaState = { kind: 'brawl', otherId: n.id, until };
    emitWitnessedRumor({
      x: n.x,
      y: n.y,
      topic: 'brawl',
      actorId: n.id,
      targetId: hit.id,
      t: atInn
        ? `${innH.name}에서 ${J(n.name, '이', '가')} ${J(hit.name, '을', '를')} 노려 행패를 부렸대.`
        : `${n.name}네 집 안에서 ${hit.name}와 크게 충돌해 난리가 났대.`,
    });
    resolveBystanders(n, hit, where, dayOf(), true);
    for (const p of patrons) addTrauma(p, p === hit ? 14 : 6, 'brawl', n.name);
    // 곁에서 난동을 본 사람은 섬뜩해진다. 이 마음이 그 사람의 괴로움을 올려 다음 무너짐으로 번질 수 있다 (다음 단계 7 상태 전염)
    for (const p of patrons) rememberAlone(p, 'shaken', dayOf(), rampage.id);
    if (shield && shield.life && target.life) {
      recordMutualAction(shield, target, {
        aText: `${where}에서 난동 부리던 ${n.name} 앞을 막아서 ${target.name} 대신 맞았다.`,
        bText: `${where}에서 ${n.name}이(가) 날뛸 때 ${shield.name}이(가) 앞을 막아 대신 맞아 주었다.`,
        tag: 'help',
        deltaA: 6,
        deltaB: 15,
        helpedB: true,
      });
    }
    if (n.life && hit.life) {
      recordMutualAction(n, hit, {
        aText: `${where}에서 분을 못 이겨 ${hit.name}에게 주먹을 휘둘렀다.`,
        bText: `${where}에서 난동 부리던 ${n.name}에게 얻어맞고 큰 충격을 받았다.`,
        tag: 'tavern',
        deltaA: -8,
        deltaB: -15,
      });
    }
  }
  addTrauma(n, -18);
}

/** 맞아서 머리나 몸통이 0이 된 사람: 쓰러진 날을 적는다. 사흘 안에 의원이 일으키지 못하면 죽는다 (village/economy.ts stepDownedDeaths) */
function markDowned(n: Npc, by: Npc) {
  n.path.length = 0;
  endChat(n); // 하던 이야기도 끝난다 (상대도 풀린다)
  n.label = '쓰러져 있다';
  if (n.downSince !== undefined) return;
  n.downSince = dayOf();
  addNpcLog(n, `${by.name}에게 맞고 쓰러져 일어나지 못한다`);
  addHouseLog(n.home, `${n.name}: ${by.name}에게 맞아 쓰러짐. 의원이 일으켜야 한다`);
  rumor(`${n.home.householdLabel ?? n.home.name}의 ${J(n.name, '이', '가')} 맞고 쓰러져 일어나지 못한대. 의원이 안 오면 큰일이라던데.`, B.indexOf(n.home));
}

/** 의원 집이 넉넉지 않고 의원이 제 앞가림을 먼저 하는 사람이면 인정으로 깎아 주지 않는다 */
const clinicSelfTight = (doc: Npc) => (doc.home.money < 6 || doc.home.hunger > 0) && doc.tr.자기보호 >= 55;

/** 의원이 이 환자에게 받을 약값과, 형편이 안 되어 돌려보내는지 (오후 진료와 주인공이 부른 진료가 같이 쓴다) */
function clinicTerms(doc: Npc, p: Npc, selfTight: boolean) {
  const dh = doc.home;
  const friend = p.home === dh || getNpcRelScore(doc, p.id) >= 25 || hasNpcTieOrFriend(doc, p.id);
  const mercyByKindness = doc.tr.인정 >= 65 && !selfTight;
  const mercyByLoyalty = friend && doc.tr.의리 >= 55 && (doc.tr.자기보호 < 80 || dh.hunger === 0);
  const allowDiscount = mercyByKindness || mercyByLoyalty;
  const refuse = p.home !== dh && !allowDiscount && p.home.money < 3;
  const fee = p.home === dh ? 0 : p.home.money >= 8 ? 3 : allowDiscount ? (p.home.money >= 3 ? 1 : 0) : 3;
  return { mercyByKindness, mercyByLoyalty, refuse, fee };
}

/** 약값이 없어 돌려보낸 일을 기록한다 */
function refuseClinic(doc: Npc, p: Npc, downed: boolean) {
  addNpcLog(p, downed ? `쓰러져 누운 곳에 ${doc.name} 의원이 들렀지만 약값(3닢)이 없다며 그냥 돌아갔다` : `${doc.name} 의원이 진료비(3닢)가 없다며 돌려보냈다`);
  if (doc.life && p.life) {
    recordMutualAction(doc, p, {
      aText: downed ? `쓰러진 ${p.name}을(를) 보러 갔지만 약값을 낼 형편이 안 되어 그냥 돌아왔다.` : `${p.name}이(가) 진료비 없이 찾아왔지만 집 사정상 정가만 받겠다며 돌려보냈다.`,
      bText: downed ? `쓰러져 누운 날 ${doc.name} 의원이 약값이 없다며 그냥 돌아갔다.` : `다친 몸으로 ${doc.name} 의원을 찾았으나 약값이 모자라 거절당했다.`,
      tag: 'clinic_refusal',
      deltaA: 0,
      deltaB: downed ? -10 : -4,
    });
  }
}

/** 의원이 쓰러진 사람을 보러 간 결과: 일으켰다 · 약초가 없다 · 약값이 없어 돌아갔다. paid는 받은 약값 */
export interface DownedCare { result: 'revived' | 'noHerb' | 'refused'; paid: number }

/**
 * 의원이 쓰러진 사람 하나를 본다. 16시 진료(stepClinic)와 주인공이 의원을 불렀을 때(village/downedHelp.ts)가 같이 쓴다.
 * payer가 주인공이면 약값 3닢을 주인공이 대신 내므로 그 집 형편으로 돌려보내지 않는다
 */
export function doctorTreatDowned(doc: Npc, p: Npc, selfTight = clinicSelfTight(doc), payer: 'family' | 'player' = 'family'): DownedCare {
  const terms = clinicTerms(doc, p, selfTight);
  if (payer === 'family' && terms.refuse) {
    refuseClinic(doc, p, true);
    return { result: 'refused', paid: 0 };
  }
  // 쓰러진 사람은 약초 없이 일으킬 수 없다. 약초가 없으면 돈도 받지 않고 돌아간다
  if (!reviveDowned(doc, p)) {
    addNpcLog(p, `쓰러져 누운 곳에 ${doc.name} 의원이 들렀지만 약초가 없어 일으키지 못했다`);
    return { result: 'noHerb', paid: 0 };
  }
  if (payer === 'player') {
    const paid = Math.min(PLAYER_DOWNED_FEE, Math.max(0, G.money));
    G.money -= paid;
    doc.home.money += paid;
    return { result: 'revived', paid };
  }
  if (p.home !== doc.home && terms.fee < 3) {
    const aid = addChronicle({
      kind: 'aid', tpl: 'doctorAid', roles: { actor: doc.id, target: p.id }, text: `의원 ${doc.name} 편에서 ${p.name}의 치료비 부담을 덜어 주었다.`,
      who: [doc.id, p.id], houses: [B.indexOf(doc.home), B.indexOf(p.home)],
      witnessed: !P.gone && awareOf(p.x, p.y, 'sight') === 'seen',
    });
    recordHouseholdHelp(p.home, doc.id, aid.id, 50, p);
  }
  return { result: 'revived', paid: terms.fee > 0 ? transferMoney(p.home, doc.home, terms.fee, doc) : 0 };
}

/** 주인공이 대신 내는 쓰러진 사람 약값 */
export const PLAYER_DOWNED_FEE = 3;

/** 쓰러진 사람을 일으킨다 (몸과 일과만): 0인 머리·몸통을 2로 올리고 쓰러진 날·가던 길·일과를 지운다. 의원과 주인공(village/downedHelp.ts)이 같이 쓴다 */
export function raiseDowned(p: Npc) {
  for (const part of ['머리', '몸통'] as const) if (p.body[part].hp <= 0) p.body[part].hp = Math.min(p.body[part].max, 2);
  // 쓰러졌다 일어난 사람은 일손을 놓지는 않지만 붕대를 감고 다닌다 (몸싸움 부상과 같은 기한: 이틀 + 사흘)
  markBandage(p, (dayOf() + 2 + BANDAGE_EXTRA_DAYS) * 1440 + 6 * 60);
  delete p.downSince;
  delete p.carriedBy;
  p.path.length = 0;
  p.key = null;
  p.plan = null;
  p.anchor = null;
}

/** 의원이 쓰러진 사람을 일으킨다: 약초 하나를 써서 0인 머리·몸통을 2로 올린다. 약초가 없으면 false */
function reviveDowned(doc: Npc, p: Npc): boolean {
  if (!consumeMaterial(doc.home, ARTISAN_MATERIALS.clinic)) return false;
  raiseDowned(p);
  addNpcLog(p, `쓰러져 있던 것을 ${doc.name} 의원이 약초로 일으켜 세웠다`);
  addNpcLog(doc, `쓰러진 ${p.name}을(를) 약초로 일으켰다`);
  if (doc.life && p.life) {
    recordMutualAction(doc, p, {
      aText: `쓰러져 있던 ${p.name}을(를) 약초로 일으켰다.`,
      bText: `쓰러져 죽어 가던 날 ${doc.name} 의원이 약초로 살려 주었다.`,
      tag: 'help',
      deltaA: 5,
      deltaB: 20,
      helpedB: true,
    });
  }
  return true;
}

/** 21시 결산 뒤: 오늘 버티는 법대로 지낸 사람은 트라우마가 조금 삭는다 (술은 여관에서 이미 삭았다) */
export function stepCopingRelief(d: number) {
  for (const n of G.npcs) {
    const relief = copingReliefToday(n, d);
    if (relief > 0) addTrauma(n, -relief);
    // 짧은 층(요즘 품은 괴로운 기억)이 긴 층(트라우마)을 움직인다 (감정 넓히기 2차, units/coping.ts distressDrift)
    const drift = distressDrift(n, d);
    if (drift) addTrauma(n, drift);
    // 며칠 품은 아주 강한 기억이 성향 하나를 조금 옮긴다 (다음 단계 6, units/traitShift.ts)
    const shift = stepTraitShift(n, d);
    if (shift) traitShiftObserver.record?.(n, shift);
  }
}

/**
 * 21시 결산 뒤: 오늘 여관에 가지 않은 사람 중 트라우마 95 이상인 사람은 집에서 무너진다.
 * 여관에 안 가는 사람(틀어박힘 등)도 아무도 돌보지 않으면 결국 터질 수 있게 한다.
 * 집 안에 있을 때만 본다 (밖에 있으면 다음 날 다시 본다).
 */
export function stepHomeBreakdowns(d: number) {
  for (const n of G.npcs.slice()) {
    if (traumaBand(n) < 3 || isDowned(n.body)) continue; // 쓰러져 누운 사람은 난동을 부리지 못한다
    if (n.job === '현자' || n.outsider || n.home.visitor) continue;
    if (n.tavernSlot?.startsWith(`${d}:`)) continue; // 오늘은 이미 여관에서 판정받았다
    if (!insideHome(n.home, n.x, n.y)) continue;
    handleBreakdown(n, breakdownOf(n, d), 'home');
  }
}

/** visual/timedEvents 훅: 시각 t에 맞춰 2·3단계 실물/재정 경제 사건을 실행한다 */
export function stepTradeEconomy(d: number, t: number) {
  if (t === 6 * 60 + 30) stepLivestockMorning();
  else if (t === 7 * 60 + 30) stepForestHunters(d);
  else if (t === 8 * 60 + 30) stepProvinceTreasury(d);
  else if (t === 9 * 60) stepMill(d);
  else if (t === 10 * 60 + 30) {
    collectNpcLivestockMorning();
    stepInnKitchen(d);
  }
  else if (t === 11 * 60) stepHerbalists(d);
  else if (t === 12 * 60) stepCarriersAndMerchants(d);
  else if (t === 13 * 60 + 30) stepCraftAndRepairs(d);
  else if (t === 14 * 60 + 30) stepEarthAndRiverWorkers(d);
  else if (t === 16 * 60) stepClinic(d);
  else if (t === 17 * 60 + 30) {
    if (!shopShut(generalStore)) {
      storeExportsGrain(G.npcs.some((n) => n.job === '무역주 상인'));
      storeBuysFarmSurplus();
    }
    stepInnAndExports(d);
  }
  else if (t === 18 * 60) stepPublicPayroll(d);
  else if (t === 21 * 60) stepLodging();
}

export { B };
