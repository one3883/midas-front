// 장터 상인·무역주 상단·낚시꾼·빵집/여관·대장간/직물점·사냥꾼·가축 거래를
// 모두 ui/storePanel.ts의 아이콘 격자 + 클릭 설명 UI로 통합한다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Building, LivestockKind, Npc } from '../core/types';
import { CROPS, CROP_IDS, inSeason, wheat } from '../map/crops';
import { generalStore, houses, innH } from '../map/map';
import { BAG_FIRST, ITEM_NAMES, countItem, hasRoom, removeItem } from '../player/inventory';
import { P } from '../player/player';
import { equipRelic } from '../player/relics';
import { deliverGoodToHouse, directDeliveryPrice, refreshVillageShortages, sellPrice, sellPriceTag, VILLAGE_CORE_PRICE } from '../rules/trade';
import { describeItem } from '../ui/bagPanel';
import { openCatalogStore, rawIcon, type ShopEntry } from '../ui/storePanel';
import { ARM, CARAVAN_PRICE, WHOLE } from '../rules/relicPrices';
import { TRINKET, forgeForPlayer, mendForPlayer, playerRaws, usesOf, sellableBodies, sellBodies } from './relicTrade';
import { wornOutRelics } from '../player/relicUse';
import { MEND, RELIC_MAX } from '../rules/relicWear';
import { SELLABLE } from '../units/people';
import { addBond } from '../units/relations';
import { addStock, ensureHouseFields } from './farmEconomy';
import { BAIT_PRICE, FISH_MAP, RODS, TRAP_BOBBER_PRICE, payFisherHouse } from './fishing';
import { GOODS } from './goods';
import { LIVESTOCK_LABELS } from './households';
import { LIVESTOCK_CAP, LIVESTOCK_PRICES, PLAYER_BARN_COST, buyLivestockForHouse, playerBarnState, sellLivestockFromHouse } from './livestock';
import { LOCKPICK_PRICE, LOCK_PRICES, buyLock, buyLockpick } from './storage';
import { receive } from '../player/pickup';
import { gearIcon, gearItemName, stageIcon, stageName } from '../rules/gearStages';
import { GEAR, SLOT_NAME, buyGear, equippedIn, newGear, ownsGear, storedGear } from '../rules/weapons';
import { ARM_KINDS, PLATE, heldKind, kindName } from '../rules/relicArms';
import { ARMOR, gearDur } from '../rules/gearWear';
import { ARMOR_KIT, REPAIR, TEMPER, TEMPER_INGOTS, gearName, madeRank, repairBlock, repairGear, repairIngot, temperBlock, temperWeapon, temperable } from '../rules/experience';
import { forestKingOf } from '../units/forestKing';

/** 마을 공동 물품 재고 조회 */
export function villageGoodStock(id: string, priority: Building[]): { seller: Building | null; total: number } {
  const seen = new Set<Building>();
  const list: Building[] = [];
  for (const b of [...priority, generalStore, innH, ...houses]) {
    if (seen.has(b)) continue;
    seen.add(b);
    list.push(b);
  }
  let seller: Building | null = null;
  let total = 0;
  for (const b of list) {
    const q = b.goods?.[id] ?? 0;
    if (q > 0) {
      if (!seller) seller = b;
      total += q;
    }
  }
  return { seller, total };
}

/** 마을 재고 또는 무역주 상단 물품 1개 이상 구매 */
export function buyVillageOrCaravanGood(
  id: string,
  isCaravan: boolean,
  priority: Building[],
  qty = 1,
): { ok: boolean; reason?: string; seller?: Building; bought: number } {
  const info = GOODS[id];
  if (!info || qty <= 0) return { ok: false, reason: '살 물건이 없다', bought: 0 };
  if (isCaravan) {
    const total = info.price * qty;
    if (G.money < total) return { ok: false, reason: `돈이 모자란다 (${total}닢 필요)`, bought: 0 };
    G.money -= total;
    receive(id, qty);
    return { ok: true, bought: qty };
  }
  let bought = 0;
  for (let i = 0; i < qty; i++) {
    if (G.money < info.price) break;
    const { seller } = villageGoodStock(id, priority);
    if (!seller) break;
    ensureHouseFields(seller);
    addStock(seller.goods!, id, -1);
    G.money -= info.price;
    seller.money += info.price;
    seller.dailyEarned = (seller.dailyEarned ?? 0) + info.price;
    receive(id, 1);
    bought++;
  }
  if (bought > 0) refreshVillageShortages();
  if (bought <= 0) {
    return {
      ok: false,
      reason: G.money < info.price ? `돈이 모자란다 (${info.price}닢 필요)` : '지금 마을에 재고가 없다',
      bought: 0,
    };
  }
  return { ok: true, bought };
}

function makeMerchantBuyEntries(n: Npc, isCaravan: boolean): ShopEntry[] {
  const entries: ShopEntry[] = [];
  const priority = [n.home, innH];
  const season = seasonOf(dayOf());

  // 1) 식량·생활 물품
  for (const id of ['bread', 'meat', 'milk', 'egg', 'flour'] as const) {
    const info = GOODS[id];
    const stock = isCaravan ? null : villageGoodStock(id, priority).total;
    const have = countItem(P.inv, id);
    const affordable = Math.floor(G.money / info.price);
    const maxQty = stock === null ? affordable : Math.min(stock, affordable);
    entries.push({
      key: `good:${id}`,
      icon: id,
      name: info.name,
      unit: info.unit,
      price: info.price,
      desc: describeItem(id) || info.name,
      meta: `${stock !== null ? `재고 ${stock} · ` : ''}가진 것 ${have}`,
      countLabel: `${info.price}`,
      maxQty,
      bulkStep: 5,
      bulkLabel: '최대',
      actionLabel: '사기',
      disabledReason: stock !== null && stock <= 0 ? '지금 마을에 재고가 없다' : `돈이 모자란다 (${info.price}닢 필요)`,
      onTrade: (q) => {
        const res = buyVillageOrCaravanGood(id, isCaravan, priority, q);
        return {
          ok: res.ok,
          msg: res.ok
            ? `${J(`${info.name} ${res.bought}${info.unit}`, '을', '를')} ${info.price * res.bought}닢에 샀다.`
            : res.reason ?? '사지 못했다.',
        };
      },
    });
  }

  // 2) 제철 씨앗 (+ 상단 하룻밤 씨앗)
  for (const id of CROP_IDS.filter((cid) => !CROPS[cid].special && inSeason(CROPS[cid], season))) {
    const c = CROPS[id];
    const seedId = c.seedItem;
    const have = countItem(P.inv, seedId);
    const most = Math.floor(G.money / c.seedPrice);
    entries.push({
      key: `seed:${seedId}`,
      icon: seedId,
      name: ITEM_NAMES[seedId] ?? `${c.name} 씨앗`,
      unit: '개',
      price: c.seedPrice,
      desc: `${describeItem(seedId)} (${season} 제철)`,
      meta: `가진 것 ${have}`,
      countLabel: `${c.seedPrice}`,
      maxQty: most,
      bulkStep: 5,
      bulkLabel: '최대',
      actionLabel: '사기',
      disabledReason: most < 1 ? `돈이 모자란다 (${c.seedPrice}닢 필요)` : undefined,
      onTrade: (q) => {
        const cost = c.seedPrice * q;
        if (G.money < cost) return { ok: false, msg: `돈이 모자란다 (${cost}닢 필요).` };
        G.money -= cost;
        receive(seedId, q);
        return { ok: true, msg: `${ITEM_NAMES[seedId]} ${q}개를 ${cost}닢에 샀다.` };
      },
    });
  }

  if (isCaravan && wheat.overnightSeedPrice) {
    const p = wheat.overnightSeedPrice;
    const most = Math.floor(G.money / p);
    entries.push({
      key: 'seed:overnightSeed',
      icon: 'overnightSeed',
      name: '하룻밤 씨앗',
      unit: '개',
      price: p,
      desc: describeItem('overnightSeed'),
      meta: `가진 것 ${countItem(P.inv, 'overnightSeed')}`,
      countLabel: `${p}`,
      maxQty: most,
      bulkStep: 5,
      bulkLabel: '최대',
      actionLabel: '사기',
      disabledReason: most < 1 ? `돈이 모자란다 (${p}닢 필요)` : undefined,
      onTrade: (q) => {
        const cost = p * q;
        if (G.money < cost) return { ok: false, msg: `돈이 모자란다 (${cost}닢 필요).` };
        G.money -= cost;
        receive('overnightSeed', q);
        return { ok: true, msg: `하룻밤 씨앗 ${q}개를 ${cost}닢에 샀다.` };
      },
    });
  }

  // 3) 무역주 상단 도매·장비·유물
  if (isCaravan) {
    entries.push({
      key: 'bundle:bread3',
      icon: 'bread',
      name: '구호 빵 3덩이 묶음',
      unit: '묶음',
      price: 9,
      desc: '무역주 상단 도매 묶음. 중개나 굶는 이웃 구휼에 유용한 빵 3덩이를 싸게 구한다.',
      meta: `가진 빵 ${countItem(P.inv, 'bread')}덩이`,
      badge: '×3',
      countLabel: '9',
      maxQty: Math.floor(G.money / 9),
      actionLabel: '묶음 사기',
      disabledReason: G.money < 9 ? '돈이 모자란다 (9닢 필요)' : undefined,
      onTrade: () => {
        if (G.money < 9) return { ok: false, msg: '돈이 모자란다 (9닢 필요).' };
        G.money -= 9;
        receive('bread', 3);
        return { ok: true, msg: '무역주 상단에게 구호 빵 3덩이를 9닢에 구했다.' };
      },
    });

    entries.push({
      key: 'bundle:hide2',
      icon: 'hide',
      name: '수입 가죽 2장 묶음',
      unit: '묶음',
      price: 4,
      desc: '대장간·직물점에 납품하거나 장인 영감 재료로 쓸 수 있는 수입 가죽 2장 묶음.',
      meta: `가진 가죽 ${countItem(P.inv, 'hide')}장`,
      badge: '×2',
      countLabel: '4',
      maxQty: Math.floor(G.money / 4),
      actionLabel: '묶음 사기',
      disabledReason: G.money < 4 ? '돈이 모자란다 (4닢 필요)' : undefined,
      onTrade: () => {
        if (G.money < 4) return { ok: false, msg: '돈이 모자란다 (4닢 필요).' };
        G.money -= 4;
        receive('hide', 2);
        return { ok: true, msg: '수입 가죽 2장을 4닢에 구했다.' };
      },
    });

    entries.push({
      key: 'caravan:tool',
      icon: 'tool',
      name: '수입 작업 도구',
      unit: '점',
      price: 5,
      desc: describeItem('tool'),
      meta: `가진 것 ${countItem(P.inv, 'tool')}`,
      countLabel: '5',
      maxQty: Math.floor(G.money / 5),
      bulkStep: 3,
      bulkLabel: '최대',
      actionLabel: '사기',
      disabledReason: G.money < 5 ? '돈이 모자란다 (5닢 필요)' : undefined,
      onTrade: (q) => {
        const cost = 5 * q;
        if (G.money < cost) return { ok: false, msg: `돈이 모자란다 (${cost}닢 필요).` };
        G.money -= cost;
        receive('tool', q);
        return { ok: true, msg: `수입 작업 도구 ${q}점을 ${cost}닢에 구했다.` };
      },
    });

    const equipItems: {
      id: string;
      name: string;
      price: number;
      owned: boolean;
      bulk?: boolean;
      buy: (q: number) => string;
    }[] = [
      {
        id: 'bow',
        name: stageName('bow', 0),
        price: GEAR.bow.price,
        owned: ownsGear(P, 'bow'),
        buy: () => {
          newGear(P, 'bow');
          return `${stageName('bow', 0)}을 ${GEAR.bow.price}닢에 샀다. 가방의 [장비]에서 끼운다.`;
        },
      },
      {
        id: 'torch',
        name: '횃불',
        price: 12,
        owned: false,
        bulk: true,
        buy: (q) => {
          receive('torch', q);
          return `횃불 ${q}개를 ${12 * q}닢에 샀다. 야생동물 [위협 추방]에 쓸 수 있다.`;
        },
      },
      {
        id: 'bracelet',
        name: '바람통 팔찌',
        price: CARAVAN_PRICE.일반,
        owned: !!P.bracelet,
        buy: () => {
          P.bracelet = 1;
          equipRelic('bracelet');
          return '바람통 팔찌를 찼다. 주먹을 내지르면 공기포가 터져 방어를 뚫는다.';
        },
      },
      {
        id: 'soap',
        name: '힘 씻는 비누',
        price: CARAVAN_PRICE.일반,
        owned: !!(P.soap ?? 0),
        buy: () => {
          P.soap = (P.soap ?? 0) + 1;
          equipRelic('soap');
          return '힘 씻는 비누를 샀다. 적의 기세와 살기를 씻어 무력화한다.';
        },
      },
      {
        id: 'rubberBand',
        name: '늘어나는 고무줄',
        price: CARAVAN_PRICE.희귀,
        owned: !!(P.rubberBand ?? 0),
        buy: () => {
          P.rubberBand = (P.rubberBand ?? 0) + 1;
          equipRelic('rubberBand');
          return '늘어나는 고무줄을 구했다. 전투에서 상대를 묶어 생포할 수 있다.';
        },
      },
      {
        id: 'skeletonKey',
        name: '만능 열쇠',
        price: CARAVAN_PRICE.희귀,
        owned: !!P.skeletonKey,
        buy: () => {
          P.skeletonKey = 1;
          equipRelic('skeletonKey');
          return '만능 열쇠를 구했다. 잠긴 금고도 소모 없이 열 수 있다.';
        },
      },
      {
        id: 'endlessCan',
        name: '마르지 않는 물뿌리개',
        price: 400,
        owned: !!P.endlessCan,
        buy: () => {
          P.endlessCan = 1;
          return '400닢을 치르고 마르지 않는 물뿌리개를 받았다. 쓰던 물뿌리개는 상인이 가져갔다.';
        },
      },
      {
        id: 'dew',
        name: '사흘 이슬',
        price: CARAVAN_PRICE.희귀,
        owned: G.pdew > 0, // 써도 닳지 않으므로 한 병이면 된다
        buy: () => {
          G.pdew++;
          equipRelic('dew');
          return `사흘 이슬 한 병을 ${CARAVAN_PRICE.희귀}닢에 샀다. 한 방울이면 뒤틀린 자도 잠든다.`;
        },
      },
      {
        id: 'doll',
        name: '대역 인형',
        price: CARAVAN_PRICE.희귀,
        owned: !!P.doll,
        buy: () => {
          P.doll = 1;
          equipRelic('doll');
          return '대역 인형을 목에 걸었다. 치명상을 하루에 한 번 대신 받는다.';
        },
      },
    ];

    for (const eq of equipItems) {
      const most = eq.owned ? 0 : eq.bulk ? Math.floor(G.money / eq.price) : G.money >= eq.price ? 1 : 0;
      entries.push({
        key: `caravan:${eq.id}`,
        icon: eq.id === 'bow' ? stageIcon('bow', 0) : eq.id,
        name: eq.name,
        unit: '개',
        price: eq.price,
        desc: describeItem(eq.id),
        meta: eq.owned ? '이미 보유 중' : eq.id === 'dew' ? `보유 ${G.pdew}병` : undefined,
        badge: eq.owned ? '보유' : undefined,
        countLabel: `${eq.price}`,
        maxQty: most,
        bulkStep: eq.bulk ? 3 : undefined,
        actionLabel: '사기',
        disabledReason: eq.owned ? '이미 지니고 있다' : `돈이 모자란다 (${eq.price}닢 필요)`,
        onTrade: (q) => {
          const cost = eq.price * q;
          if (eq.owned || G.money < cost) return { ok: false, msg: eq.owned ? '이미 보유 중이다.' : `돈이 모자란다 (${cost}닢 필요).` };
          G.money -= cost;
          return { ok: true, msg: eq.buy(q) };
        },
      });
    }

    if (G.smuggleFavor > 0) {
      entries.push({
        key: 'smuggle:dew',
        icon: 'dew',
        name: '사흘 이슬 [은폐 특가]',
        unit: '병',
        price: CARAVAN_PRICE.은폐,
        desc: `은폐 조력 신뢰(${G.smuggleFavor}회)로 몰래 건네받는 사흘 이슬 특가.`,
        meta: `보유 ${G.pdew}병`,
        badge: G.pdew > 0 ? '보유' : '특가',
        countLabel: `${CARAVAN_PRICE.은폐}`,
        maxQty: G.pdew < 1 && G.money >= CARAVAN_PRICE.은폐 ? 1 : 0,
        actionLabel: '사기',
        disabledReason: G.pdew > 0 ? '이미 지니고 있다' : G.money < CARAVAN_PRICE.은폐 ? `돈이 모자란다 (${CARAVAN_PRICE.은폐}닢 필요)` : undefined,
        onTrade: () => {
          if (G.pdew > 0) return { ok: false, msg: '이미 지니고 있다.' };
          if (G.money < CARAVAN_PRICE.은폐) return { ok: false, msg: `돈이 모자란다 (${CARAVAN_PRICE.은폐}닢 필요).` };
          G.money -= CARAVAN_PRICE.은폐;
          G.pdew++;
          equipRelic('dew');
          return { ok: true, msg: `상인이 몰래 꺼낸 사흘 이슬을 ${CARAVAN_PRICE.은폐}닢에 넘겨받았다.` };
        },
      });
      entries.push({
        key: 'smuggle:bread3',
        icon: 'bread',
        name: '암시장 구호 빵 3덩이',
        unit: '묶음',
        price: 6,
        desc: `은폐 조력 신뢰로 빼돌려 받는 비축 빵 3덩이 묶음.`,
        meta: `가진 빵 ${countItem(P.inv, 'bread')}덩이`,
        badge: '×3',
        countLabel: '6',
        maxQty: Math.floor(G.money / 6),
        actionLabel: '묶음 사기',
        disabledReason: G.money < 6 ? '돈이 모자란다 (6닢 필요)' : undefined,
        onTrade: () => {
          if (G.money < 6) return { ok: false, msg: '돈이 모자란다 (6닢 필요).' };
          G.money -= 6;
          receive('bread', 3);
          return { ok: true, msg: '구호용 비축 빵 3덩이를 6닢에 빼돌려 받았다.' };
        },
      });
    }
  }

  return entries;
}

function makeMerchantSellEntries(n: Npc, isCaravan: boolean): ShopEntry[] {
  const entries: ShopEntry[] = [];
  if (G.pknots > 0) {
    const per = isCaravan ? 180 : VILLAGE_CORE_PRICE;
    entries.push({
      key: 'sell:knot',
      icon: 'knot',
      name: '뒤틀림 핵',
      unit: '개',
      price: per,
      desc: describeItem('knot'),
      meta: `보유 ${G.pknots}개 · ${isCaravan ? '상단 우대가' : '마을 시세'}`,
      countLabel: `×${G.pknots}`,
      maxQty: G.pknots,
      bulkStep: 5,
      bulkLabel: '전부',
      actionLabel: '팔기',
      onTrade: (q) => {
        const amt = Math.min(q, G.pknots);
        if (amt <= 0) return { ok: false, msg: '팔 핵이 없다.' };
        G.pknots -= amt;
        const pay = per * amt;
        G.money += pay;
        return { ok: true, msg: `${J(n.name, '이', '가')} 핵 ${amt}개를 감정하고 ${pay}닢을 치렀다.` };
      },
    });
  }

  for (const b of sellableBodies()) {
    entries.push({
      key: `sell:body:${b.grade}`,
      icon: rawIcon(true, true),
      name: b.name,
      unit: '구',
      price: b.price,
      desc: describeItem(`raw:${b.name}`),
      meta: `보유 ${b.n}구`,
      countLabel: `×${b.n}`,
      maxQty: b.n,
      bulkStep: 5,
      bulkLabel: '전부',
      actionLabel: '팔기',
      onTrade: (q) => sellBodies(b.grade, q),
    });
  }

  if (P.hair > 0) {
    const v = P.mat === '금' ? 30 : SELLABLE.includes(P.mat ?? '') || P.revealed ? 4 : 0;
    if (v > 0) {
      entries.push({
        key: 'sell:hair',
        icon: 'hair',
        name: '바꾼 머리카락',
        unit: '묶음',
        price: v,
        desc: describeItem('hair'),
        meta: `보유 ${P.hair}`,
        countLabel: `×${P.hair}`,
        maxQty: P.hair,
        bulkStep: 5,
        bulkLabel: '전부',
        actionLabel: '팔기',
        onTrade: (q) => {
          const amt = Math.min(q, P.hair);
          if (amt <= 0) return { ok: false, msg: '팔 머리카락이 없다.' };
          P.hair -= amt;
          G.money += v * amt;
          return { ok: true, msg: `바꾼 머리카락 ${amt}묶음을 ${v * amt}닢에 팔았다.` };
        },
      });
    }
  }

  for (const id of Object.keys(GOODS)) {
    const cnt = countItem(P.inv, id);
    if (cnt <= 0) continue;
    const unit = sellPrice(id) ?? Math.max(1, Math.floor(GOODS[id].price / 2));
    const tag = sellPriceTag(id);
    const maxQty = isCaravan ? cnt : Math.min(cnt, Math.floor(n.home.money / unit));
    entries.push({
      key: `sellGood:${id}`,
      icon: id,
      name: GOODS[id].name,
      unit: GOODS[id].unit,
      price: unit,
      desc: `${describeItem(id)}${tag ? ` (${tag})` : ''}`,
      meta: `보유 ${cnt}${GOODS[id].unit}${!isCaravan && maxQty < 1 ? ` · 상인 금고 부족(${n.home.money}닢)` : ''}`,
      badge: tag ? (tag.startsWith('급구') ? '×2' : '+50%') : undefined,
      countLabel: `×${cnt}`,
      maxQty,
      bulkStep: 5,
      bulkLabel: '전부',
      actionLabel: '팔기',
      disabledReason: !isCaravan ? `상인 금고가 모자란다 (보유 ${n.home.money}닢)` : undefined,
      onTrade: (q) => {
        const pay = unit * q;
        if (!isCaravan) {
          ensureHouseFields(n.home);
          if (n.home.money < pay) return { ok: false, msg: `상인 금고가 모자란다 (${n.home.money}닢).` };
          n.home.money -= pay;
          n.home.dailySpent = (n.home.dailySpent ?? 0) + pay;
          addStock(n.home.goods!, id, q);
        }
        removeItem(P.inv, id, q);
        G.money += pay;
        refreshVillageShortages();
        return { ok: true, msg: `${J(`${GOODS[id].name} ${q}${GOODS[id].unit}`, '을', '를')} 넘기고 ${pay}닢을 받았다.` };
      },
    });
  }

  for (const id of CROP_IDS) {
    const cnt = countItem(P.inv, id);
    if (cnt <= 0) continue;
    const c = CROPS[id];
    const unit = sellPrice(id) ?? c.salePrice;
    const tag = sellPriceTag(id);
    const maxQty = isCaravan ? cnt : Math.min(cnt, Math.floor(n.home.money / unit));
    entries.push({
      key: `sellCrop:${id}`,
      icon: id,
      name: c.name,
      unit: c.unit,
      price: unit,
      desc: `${describeItem(id)}${tag ? ` (${tag})` : ''}`,
      meta: `보유 ${cnt}${c.unit}`,
      badge: tag ? (tag.startsWith('급구') ? '×2' : '+50%') : undefined,
      countLabel: `×${cnt}`,
      maxQty,
      bulkStep: 5,
      bulkLabel: '전부',
      actionLabel: '팔기',
      disabledReason: !isCaravan ? `상인 금고가 모자란다 (보유 ${n.home.money}닢)` : undefined,
      onTrade: (q) => {
        const pay = unit * q;
        if (!isCaravan) {
          ensureHouseFields(n.home);
          if (n.home.money < pay) return { ok: false, msg: `상인 금고가 모자란다 (${n.home.money}닢).` };
          n.home.money -= pay;
          n.home.dailySpent = (n.home.dailySpent ?? 0) + pay;
          addStock(n.home.pantry!, id, q);
        }
        removeItem(P.inv, id, q);
        G.money += pay;
        refreshVillageShortages();
        return { ok: true, msg: `${J(`${c.name} ${q}${c.unit}`, '을', '를')} 넘기고 ${pay}닢을 받았다.` };
      },
    });
  }

  return entries;
}

function makeLivestockEntries(n: Npc): ShopEntry[] {
  const entries: ShopEntry[] = [];
  // 가축은 집 옆 축사가 있어야 들인다. 축사는 목수에게 맡긴다 (village/livestock.ts orderPlayerBarn)
  const barnState = playerBarnState();
  const noBarn = barnState === 'done' ? '' : barnState === 'building' ? '축사를 짓는 중이다. 다 지은 뒤에 들이자' : `축사가 없다. 목수에게 먼저 지어 달라고 하자 (${PLAYER_BARN_COST}닢)`;
  for (const k of ['chicken', 'sheep', 'cow'] as LivestockKind[]) {
    const cur = G.animals.filter((a) => a.homeIdx === P.home.id && a.kind === k).length;
    const price = LIVESTOCK_PRICES[k];
    const cap = LIVESTOCK_CAP[k];
    entries.push({
      key: `liveBuy:${k}`,
      icon: k,
      name: `${LIVESTOCK_LABELS[k]} 사기`,
      unit: '마리',
      price,
      desc: `${describeItem(k)} 우리 집 현재 ${cur}/${cap}마리.`,
      meta: `${cur}/${cap}마리`,
      countLabel: `${price}`,
      maxQty: !noBarn && cur < cap && G.money >= price ? 1 : 0,
      actionLabel: '들이기',
      disabledReason: noBarn ? noBarn : cur >= cap ? '우리 집 축사가 가득 찼다' : `돈이 모자란다 (${price}닢 필요)`,
      onTrade: () => {
        const ok = buyLivestockForHouse(P.home, k, n.home, true);
        return { ok, msg: ok ? `${J(LIVESTOCK_LABELS[k], '을', '를')} ${price}닢에 데려왔다.` : '데려오지 못했다.' };
      },
    });
    if (cur > 0) {
      const refund = Math.round(price * 0.65);
      entries.push({
        key: `liveSell:${k}`,
        icon: k,
        name: `${LIVESTOCK_LABELS[k]} 팔기`,
        unit: '마리',
        price: refund,
        desc: `집 축사에 기르던 ${LIVESTOCK_LABELS[k]} 1마리를 장터에 넘긴다.`,
        meta: `우리 집 ${cur}/${cap}마리`,
        badge: '매입',
        countLabel: `+${refund}`,
        maxQty: 1,
        actionLabel: '팔기',
        onTrade: () => {
          const ok = sellLivestockFromHouse(P.home, k, n.home, true);
          return { ok, msg: ok ? `${J(LIVESTOCK_LABELS[k], '을', '를')} ${refund}닢에 팔았다.` : '팔지 못했다.' };
        },
      });
    }
  }
  return entries;
}

/** 장터 상인 · 무역주 상단 통합 아이콘 상점 열기 */
export function openMerchantStore(n: Npc, isCaravan: boolean) {
  const tabs = [
    { id: 'buy', label: '사기', build: () => makeMerchantBuyEntries(n, isCaravan) },
    {
      id: 'sell',
      label: '팔기',
      build: () => makeMerchantSellEntries(n, isCaravan),
      bulkAll: () => {
        const sellGoods = Object.keys(GOODS).filter((id) => countItem(P.inv, id) > 0);
        const sellCrops = CROP_IDS.filter((id) => countItem(P.inv, id) > 0);
        if (!sellGoods.length && !sellCrops.length) return null;
        return {
          label: '물품 전부 넘기기',
          fn: () => {
            let total = 0;
            for (const id of sellGoods) {
              const cnt = countItem(P.inv, id);
              const unit = sellPrice(id) ?? Math.max(1, Math.floor(GOODS[id].price / 2));
              total += cnt * unit;
            }
            for (const id of sellCrops) {
              const cnt = countItem(P.inv, id);
              const unit = sellPrice(id) ?? CROPS[id].salePrice;
              total += cnt * unit;
            }
            if (!isCaravan && n.home.money < total) {
              return `상인 금고가 모자란다 (${total}닢 필요, 보유 ${n.home.money}닢).`;
            }
            if (!isCaravan) {
              ensureHouseFields(n.home);
              n.home.money -= total;
              n.home.dailySpent = (n.home.dailySpent ?? 0) + total;
            }
            for (const id of sellGoods) {
              const st = P.inv.find((item) => item.id === id);
              const q = st?.n ?? 0;
              if (st) st.n = 0;
              if (!isCaravan && q > 0) addStock(n.home.goods!, id, q);
            }
            for (const id of sellCrops) {
              const st = P.inv.find((item) => item.id === id);
              const q = st?.n ?? 0;
              if (st) st.n = 0;
              if (!isCaravan && q > 0) addStock(n.home.pantry!, id, q);
            }
            P.inv = P.inv.filter((item, idx) => idx < BAG_FIRST || item.n > 0);
            G.money += total;
            refreshVillageShortages();
            return `가진 물품을 모두 넘기고 ${total}닢을 받았다.`;
          },
        };
      },
    },
  ];
  if (!isCaravan) {
    tabs.push({ id: 'livestock', label: '가축', build: () => makeLivestockEntries(n) });
  }
  openCatalogStore({
    title: isCaravan ? '무역주 상단' : '장터 좌판',
    keeper: n,
    greeting: isCaravan ? '무역주 물건이야. 유물도 있지.' : '필요한 물건이 있으면 찬찬히 살펴봐.',
    vaultLabel: isCaravan ? undefined : () => `금고 ${n.home.money}닢`,
    tabs,
  });
}

/** 낚시꾼의 집 상점 아이콘 창 열기 */
export function openFisherStore(n: Npc) {
  const buildBuy = (): ShopEntry[] => {
    const entries: ShopEntry[] = RODS.map((rod) => {
      const owned = countItem(P.inv, rod.id) > 0;
      return {
        key: `rod:${rod.id}`,
        icon: rod.id,
        name: rod.name,
        unit: '대',
        price: rod.price,
        desc: rod.desc,
        meta: owned ? '보유 중' : undefined,
        badge: owned ? '보유' : undefined,
        countLabel: `${rod.price}`,
        maxQty: owned || G.money < rod.price ? 0 : 1,
        actionLabel: '사기',
        disabledReason: owned ? '이미 지니고 있다' : `돈이 모자란다 (${rod.price}닢 필요)`,
        onTrade: () => {
          if (owned || G.money < rod.price) return { ok: false, msg: owned ? '이미 보유 중이다.' : '돈이 모자란다.' };
          G.money -= rod.price;
          receive(rod.id, 1);
          payFisherHouse(rod.price, `${rod.name} 판매 +${rod.price}닢`);
          return { ok: true, msg: `${J(rod.name, '을', '를')} ${rod.price}닢에 샀다.` };
        },
      };
    });
    entries.push({
      key: 'fish:bait',
      icon: 'bait',
      name: '지렁이 미끼',
      unit: '개',
      price: BAIT_PRICE,
      desc: describeItem('bait'),
      meta: `가진 것 ${countItem(P.inv, 'bait')}개`,
      countLabel: `${BAIT_PRICE}`,
      maxQty: Math.floor(G.money / BAIT_PRICE),
      bulkStep: 5,
      bulkLabel: '최대',
      actionLabel: '사기',
      disabledReason: G.money < BAIT_PRICE ? `돈이 모자란다 (${BAIT_PRICE}닢 필요)` : undefined,
      onTrade: (q) => {
        const total = BAIT_PRICE * q;
        if (G.money < total) return { ok: false, msg: `돈이 모자란다 (${total}닢 필요).` };
        G.money -= total;
        receive('bait', q);
        payFisherHouse(total, `미끼 ${q}개 판매 +${total}닢`);
        return { ok: true, msg: `지렁이 미끼 ${q}개를 ${total}닢에 샀다.` };
      },
    });
    entries.push({
      key: 'fish:trapBobber',
      icon: 'trapBobber',
      name: '함정 찌',
      unit: '개',
      price: TRAP_BOBBER_PRICE,
      desc: describeItem('trapBobber'),
      meta: `가진 것 ${countItem(P.inv, 'trapBobber')}개`,
      countLabel: `${TRAP_BOBBER_PRICE}`,
      maxQty: Math.floor(G.money / TRAP_BOBBER_PRICE),
      bulkStep: 3,
      actionLabel: '사기',
      disabledReason: G.money < TRAP_BOBBER_PRICE ? `돈이 모자란다 (${TRAP_BOBBER_PRICE}닢 필요)` : undefined,
      onTrade: (q) => {
        const total = TRAP_BOBBER_PRICE * q;
        if (G.money < total) return { ok: false, msg: `돈이 모자란다 (${total}닢 필요).` };
        G.money -= total;
        receive('trapBobber', q);
        payFisherHouse(total, `함정 찌 ${q}개 판매 +${total}닢`);
        return { ok: true, msg: `함정 찌 ${q}개를 ${total}닢에 샀다.` };
      },
    });
    return entries;
  };

  const buildSell = (): ShopEntry[] => {
    const entries: ShopEntry[] = [];
    for (const f of FISH_MAP.values()) {
      const cnt = countItem(P.inv, f.id);
      if (cnt <= 0) continue;
      entries.push({
        key: `sellFish:${f.id}`,
        icon: f.id,
        name: f.name,
        unit: f.unit,
        price: f.price,
        desc: describeItem(f.id),
        meta: `가진 것 ${cnt}${f.unit}`,
        countLabel: `×${cnt}`,
        maxQty: cnt,
        bulkStep: 5,
        bulkLabel: '전부',
        actionLabel: '팔기',
        onTrade: (q) => {
          if (!removeItem(P.inv, f.id, q)) return { ok: false, msg: '팔 물고기가 없다.' };
          const pay = f.price * q;
          G.money += pay;
          return { ok: true, msg: `${J(`${f.name} ${q}${f.unit}`, '을', '를')} ${pay}닢에 팔았다.` };
        },
      });
    }
    return entries;
  };

  openCatalogStore({
    title: '낚시꾼의 집',
    keeper: n,
    greeting: '호수 냄새가 아주 좋구먼! 낚싯대나 미끼를 살펴보게.',
    tabs: [
      { id: 'buy', label: '사기', build: buildBuy },
      {
        id: 'sell',
        label: '물고기 팔기',
        build: buildSell,
        bulkAll: () => {
          const list = [...FISH_MAP.values()].filter((f) => countItem(P.inv, f.id) > 0);
          if (!list.length) return null;
          return {
            label: '물고기 전부 팔기',
            fn: () => {
              let pay = 0;
              let cntAll = 0;
              for (const f of list) {
                const c = countItem(P.inv, f.id);
                if (c > 0 && removeItem(P.inv, f.id, c)) {
                  pay += f.price * c;
                  cntAll += c;
                }
              }
              G.money += pay;
              return `물고기 ${cntAll}마리를 넘기고 ${pay}닢을 받았다.`;
            },
          };
        },
      },
    ],
  });
}

/** 제빵사·여관 주인·조리사 통합 음식 사기 · 재료 납품 아이콘 상점 */
export function openBakeryInnStore(n: Npc, initialTab: 'buy' | 'deliver' = 'buy') {
  const buildBuy = (): ShopEntry[] => {
    const items = n.job === '제빵사' ? (['bread', 'flour'] as const) : (['bread', 'stew', 'milk'] as const);
    return items.map((id) => {
      const info = GOODS[id];
      const stock = villageGoodStock(id, [innH, n.home]).total;
      const have = countItem(P.inv, id);
      const maxQty = Math.min(stock, Math.floor(G.money / info.price));
      return {
        key: `innBuy:${id}`,
        icon: id,
        name: info.name,
        unit: info.unit,
        price: info.price,
        desc: describeItem(id),
        meta: `재고 ${stock} · 가진 것 ${have}`,
        countLabel: `${info.price}`,
        maxQty,
        bulkStep: 3,
        bulkLabel: '최대',
        actionLabel: '사기',
        disabledReason: stock <= 0 ? '지금 가게에 재고가 없다' : `돈이 모자란다 (${info.price}닢 필요)`,
        onTrade: (q) => {
          const res = buyVillageOrCaravanGood(id, false, [innH, n.home], q);
          return {
            ok: res.ok,
            msg: res.ok
              ? `${J(`${info.name} ${res.bought}${info.unit}`, '을', '를')} ${info.price * res.bought}닢에 샀다.`
              : res.reason ?? '사지 못했다.',
          };
        },
      };
    });
  };

  const buildDeliver = (): ShopEntry[] => {
    return (['meat', 'flour', 'egg', 'milk'] as const).map((id) => {
      const info = GOODS[id];
      const have = countItem(P.inv, id);
      const unitPrice = directDeliveryPrice(id);
      const tag = sellPriceTag(id);
      const maxQty = Math.min(have, Math.floor(n.home.money / unitPrice));
      return {
        key: `innDeliv:${id}`,
        icon: id,
        name: `${info.name} 납품`,
        unit: info.unit,
        price: unitPrice,
        desc: `${describeItem(id)} 직거래 납품가 ${unitPrice}닢${tag ? ` (${tag})` : ''}.`,
        meta: `가진 것 ${have}${info.unit} · 가게 금고 ${n.home.money}닢`,
        badge: tag ? (tag.startsWith('급구') ? '×2' : '+50%') : '납품',
        countLabel: `×${have}`,
        maxQty,
        bulkStep: 5,
        bulkLabel: '전부',
        actionLabel: '납품',
        disabledReason: have <= 0 ? `가진 ${info.name}이(가) 없다` : `상대 금고가 모자란다 (${n.home.money}닢)`,
        onTrade: (q) => {
          const res = deliverGoodToHouse(P, n.home, id, q);
          if (res.ok) addBond(n, 4 * res.qty);
          return {
            ok: res.ok,
            msg: res.ok ? `${info.name} ${res.qty}${info.unit}을(를) 직접 대고 ${res.money}닢을 받았다.` : res.reason,
          };
        },
      };
    });
  };

  openCatalogStore({
    title: n.job === '제빵사' ? '빵집 매대' : '중앙 여관 매대',
    keeper: n,
    greeting: G.crisis?.kind === 'bear' ? '곰 때문에 고기 구하기가 하늘의 별 따기야.' : '갓 구운 빵이나 따뜻한 식사가 필요해?',
    vaultLabel: () => `금고 ${n.home.money}닢`,
    initialTab,
    tabs: [
      { id: 'buy', label: '사기', build: buildBuy },
      { id: 'deliver', label: '재료 납품', build: buildDeliver },
    ],
  });
}

const NO_BODY = '굳은 몸이 있어야 한다';
const RELIC_DESC = {
  weapon: '[임시] 굳은 몸으로 유물 무기를 만든다. 1~5등급 가운데 하나가 나오고, 영웅 등급의 몸부터는 3등급 이상이다. 보통 무기의 절반만 닳고 벼릴 수 없다.',
  body: '[임시] 굳은 몸으로 유물 갑옷을 만든다. 1~5등급 가운데 하나가 나오고, 영웅 등급의 몸부터는 3등급 이상이다. 장신구를 하나 더 끼우고 절반만 닳는다.',
  trinket: '가공비를 치르면 그 자리에서 유물로 만든다. 무엇이 나올지는 만들어 봐야 안다.',
};
/** 맡길 재료마다 한 줄. 재료가 없어도 줄은 보여 무엇이 필요한지 알린다 */
export function forgeEntries(smith: Npc, use: string): ShopEntry[] {
  const name = use === TRINKET ? '유물 장신구' : `유물 ${kindName(use)}`, desc = RELIC_DESC[use === TRINKET ? 'trinket' : GEAR[use].slot];
  const raws = playerRaws().filter((r) => use === TRINKET || r.whole);
  if (!raws.length) return [{
    key: `forge:${use}`, icon: rawIcon(true, true), name, price: WHOLE.craft, desc, badge: '유물', countLabel: '', maxQty: 0, actionLabel: '맡기기',
    disabledReason: use === TRINKET ? '굳은 팔이나 굳은 몸이 있어야 한다' : NO_BODY, onTrade: () => ({ ok: false, msg: NO_BODY }),
  }];
  return raws.map(({ key, whole, twisted, name: raw, fee }): ShopEntry => {
    const why = usesOf(key).find((u) => u.use === use)?.blocked ?? (G.money < fee ? `돈이 모자란다 (${fee}닢 필요)` : undefined);
    return {
      key: `forge:${use}:${key}`, icon: rawIcon(whole, twisted), name: `${name} · ${raw}`, price: fee, desc, badge: '유물',
      countLabel: `${fee}`, maxQty: why ? 0 : 1, actionLabel: '맡기기', disabledReason: why, onTrade: () => forgeForPlayer(smith, key, use),
    };
  });
}

function buyEntry(smith: Npc, id: string): ShopEntry {
  const g = GEAR[id], name = stageName(id, 0), has = ownsGear(P, id), worn = equippedIn(P, g.slot) === id;
  return {
    key: `smith:${id}`, icon: stageIcon(id, 0), name, unit: g.unit, price: g.price, desc: describeItem(id),
    meta: worn ? `${SLOT_NAME[g.slot]} 칸에 입는 중` : has ? (storedGear(P, id) ? '보관함에 있다' : '가방에 있다') : `${SLOT_NAME[g.slot]} 칸${g.hands === 2 ? ' · 양손' : g.hands === 1 ? ' · 한손' : ''}`,
    badge: worn ? '입음' : has ? '보유' : '사기', countLabel: `${g.price}`, maxQty: !has && G.money >= g.price ? 1 : 0, actionLabel: '사기',
    disabledReason: has ? `이미 ${J(gearItemName(P, id), '을', '를')} 지니고 있다` : `돈이 모자란다 (${g.price}닢 필요, 가진 돈 ${G.money}닢)`,
    onTrade: () => buyGear(P, smith, id),
  };
}
function temperEntry(smith: Npc, id: string): ShopEntry {
  const plate = GEAR[id].slot === 'body', first = plate && !ownsGear(P, id), has = first || temperable(P).includes(id), rank = madeRank(P, id), next = TEMPER[rank], why = temperBlock(P, id) ?? undefined;
  return {
    key: `temper:${id}`, icon: stageIcon(id, next ? rank + 1 : rank), name: next ? `${stageName(id, rank + 1)} 만들기` : stageName(id, rank), price: next?.fee ?? 0, desc: describeItem(id),
    meta: !has ? undefined : next ? `${first ? '' : `${stageName(id, rank)}에서 · `}${rank + 2}등급 · ${ITEM_NAMES[next.ingot]} ${countItem(P.inv, next.ingot)}/${TEMPER_INGOTS}개` : `${rank + 1}등급`,
    countLabel: '', maxQty: why ? 0 : 1, actionLabel: '만들기', disabledReason: why,
    onTrade: () => temperWeapon(P, smith, id),
  };
}
function repairEntry(smith: Npc, id: string): ShopEntry {
  const what = GEAR[id].slot === 'body' ? ARMOR : id, has = what === ARMOR ? equippedIn(P, 'body') === id : temperable(P).includes(id);
  const ingot = repairIngot(P, what), why = repairBlock(P, what) ?? undefined, dur = gearDur(P, what);
  return {
    key: `repair:${what}`, icon: gearIcon(P, id), name: `${gearName(P, what)} 고치기`, price: REPAIR.fee,
    desc: `${ITEM_NAMES[ingot]} 하나로 내구도를 ${MEND.arm} 채운다. 내구도가 0이면 한 등급 낮은 것처럼 싸운다.`,
    meta: has ? `내구도 ${dur}/${RELIC_MAX} · ${ITEM_NAMES[ingot]} ${countItem(P.inv, ingot)}/${REPAIR.ingots}개` : undefined,
    badge: '수리', countLabel: has ? `${dur}` : '', maxQty: why ? 0 : 1, actionLabel: '고치기', disabledReason: why,
    onTrade: () => repairGear(P, smith, what),
  };
}
/** 한 종류로 할 수 있는 일: 첫 단계를 사고, 다음 단계를 만들고, 고치고, 유물로 만든다. 못 하는 일도 줄은 보여 까닭을 알린다 */
export const gearEntries = (smith: Npc, id: string): ShopEntry[] => [...(GEAR[id].slot === 'body' ? [] : [buyEntry(smith, id)]), temperEntry(smith, id), repairEntry(smith, id), ...forgeEntries(smith, id)];

/** 성 밖에서 갑옷을 고치는 도구 (rules/experience.ts mendWithKit) */
export function kitEntry(smith: Npc): ShopEntry {
  const { item, price } = ARMOR_KIT, room = hasRoom(P.inv, item);
  return {
    key: 'smith:armorKit', icon: item, name: ITEM_NAMES[item], unit: '개', price, desc: describeItem(item),
    meta: `가진 것 ${countItem(P.inv, item)}개`, countLabel: String(price), maxQty: room ? Math.floor(G.money / price) : 0, bulkStep: 3, actionLabel: '사기',
    disabledReason: G.money < price ? `돈이 모자란다 (${price}닢 필요)` : room ? undefined : '소지품에 빈칸이 없다',
    onTrade: (q) => {
      const cost = price * q;
      if (G.money < cost) return { ok: false, msg: `돈이 모자란다 (${cost}닢 필요).` };
      G.money -= cost;
      smith.home.money += cost;
      smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + cost;
      receive(item, q);
      return { ok: true, msg: `${ITEM_NAMES[item]} ${q}개를 ${cost}닢에 샀다.` };
    },
  };
}

/** 닳은 유물마다, 가진 재료의 종류마다 한 줄. 재료가 없어도 줄은 보여 무엇이 필요한지 알린다 */
export const mendEntries = (smith: Npc): ShopEntry[] => {
  const raws = playerRaws();
  const kinds = raws.filter((r, i) => raws.findIndex((x) => x.name === r.name) === i);
  return wornOutRelics().flatMap(({ id, icon, name, dur }) => (kinds.length ? kinds : [undefined]).map((raw): ShopEntry => {
    const fee = raw?.fee ?? ARM.craft, why = !raw ? '굳은 팔이나 굳은 몸이 없다' : G.money < fee ? `돈이 모자란다 (${fee}닢 필요)` : undefined;
    return {
      key: `mend:${id}:${raw?.key ?? ''}`, icon, name, price: fee,
      desc: `굳은 팔이나 굳은 몸을 녹여 넣어 되살린다. 굳은 팔과 일반 등급의 굳은 몸은 내구도를 ${MEND.arm} 채우고, 나머지는 가득 채운다. 재료는 없어진다. 잡화점에서 판다.`,
      meta: `내구도 ${dur}/${RELIC_MAX}${raw ? ` · ${raw.name} 사용` : ''}`,
      countLabel: `${dur}`, maxQty: why ? 0 : 1, actionLabel: '되살리기', disabledReason: why,
      onTrade: () => (raw ? mendForPlayer(smith, id, raw.key) : { ok: false, msg: why! }),
    };
  }));
};

const TOOL_PRICES = { sickle: 5, hoe: 5, wateringCan: 5, axe: 10, pickaxe: 10 } as const;
type SmithTool = keyof typeof TOOL_PRICES;

const ownsTool = (id: SmithTool) =>
  countItem(P.inv, id) > 0 || P.toolUpgrade?.tool === id
  || (P.home.chest?.items[id] ?? 0) > 0 || (P.home.hidden?.items[id] ?? 0) > 0
  || G.placedChests.some((box) => (box.items[id] ?? 0) > 0);

function toolPurchaseIssue(id: SmithTool): string | undefined {
  if (ownsTool(id)) return '이미 있거나 강화를 맡긴 도구다';
  if (G.money < TOOL_PRICES[id]) return `돈이 모자란다 (${TOOL_PRICES[id]}닢 필요)`;
  if (!hasRoom(P.inv, id)) return '소지품에 빈칸이 없다';
}

export function buySmithTool(smith: Npc, id: SmithTool) {
  const issue = toolPurchaseIssue(id);
  if (issue) return { ok: false, msg: issue };
  if (!receive(id)) return { ok: false, msg: '소지품에 빈칸이 없다' };
  const cost = TOOL_PRICES[id];
  G.money -= cost;
  smith.home.money += cost;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + cost;
  return { ok: true, msg: `${ITEM_NAMES[id]} 구매 · ${cost}닢` };
}

function smithToolEntries(smith: Npc): ShopEntry[] {
  return (Object.keys(TOOL_PRICES) as SmithTool[]).map((id) => {
    const price = TOOL_PRICES[id];
    const issue = toolPurchaseIssue(id);
    return {
      key: `smith:tool:${id}`, icon: id, name: ITEM_NAMES[id], price, desc: describeItem(id),
      countLabel: String(price), maxQty: issue ? 0 : 1, actionLabel: '사기', disabledReason: issue,
      onTrade: () => buySmithTool(smith, id),
    };
  });
}

/** 대장장이·재봉사 공방 거래 아이콘 상점 */
export function openArtisanStore(n: Npc, initialTab?: string) {
  const isSmith = n.job === '대장장이';
  const wants = isSmith ? (['hide', 'tool'] as const) : (['hide', 'wool'] as const);

  const buildDeliver = (): ShopEntry[] =>
    wants.map((id) => {
      const info = GOODS[id];
      const have = countItem(P.inv, id);
      const unitPrice = directDeliveryPrice(id);
      const tag = sellPriceTag(id);
      const maxQty = Math.min(have, Math.floor(n.home.money / unitPrice));
      return {
        key: `artDeliv:${id}`,
        icon: id,
        name: `${info.name} 납품`,
        unit: info.unit,
        price: unitPrice,
        desc: `${describeItem(id)} 직거래 납품가 ${unitPrice}닢${tag ? ` (${tag})` : ''}.`,
        meta: `가진 것 ${have}${info.unit} · 공방 금고 ${n.home.money}닢`,
        badge: tag ? (tag.startsWith('급구') ? '×2' : '+50%') : '납품',
        countLabel: `×${have}`,
        maxQty,
        bulkStep: 5,
        bulkLabel: '전부',
        actionLabel: '납품',
        disabledReason: have <= 0 ? `가진 ${info.name}이(가) 없다` : `상대 금고가 모자란다 (${n.home.money}닢)`,
        onTrade: (q) => {
          const res = deliverGoodToHouse(P, n.home, id, q);
          if (res.ok) addBond(n, 4 * res.qty);
          return {
            ok: res.ok,
            msg: res.ok ? `${info.name} ${res.qty}${info.unit}을(를) 직접 대고 ${res.money}닢을 받았다.` : res.reason,
          };
        },
      };
    });

  const buildLocks = (): ShopEntry[] => {
    const curLock = P.home?.lock ?? 0;
    const entries: ShopEntry[] = [
      {
        key: 'lock:woodenLock',
        icon: 'woodenLock',
        name: '나무 빗장 (1단계)',
        unit: '개',
        price: LOCK_PRICES[1],
        desc: describeItem('woodenLock'),
        meta: curLock >= 1 ? '이미 장착됨' : undefined,
        badge: curLock >= 1 ? '장착' : undefined,
        countLabel: `${LOCK_PRICES[1]}`,
        maxQty: P.home && curLock < 1 && G.money >= LOCK_PRICES[1] ? 1 : 0,
        actionLabel: '맞추기',
        disabledReason: curLock >= 1 ? '집 궤짝에 이미 달려 있다' : `돈이 모자란다 (${LOCK_PRICES[1]}닢 필요)`,
        onTrade: () => {
          const ok = buyLock(n, 1);
          return { ok, msg: ok ? `나무 빗장을 ${LOCK_PRICES[1]}닢에 맞춰 집 궤짝에 달았다.` : '맞추지 못했다.' };
        },
      },
      {
        key: 'lock:ironLock',
        icon: 'ironLock',
        name: '쇠 자물쇠 (2단계)',
        unit: '개',
        price: LOCK_PRICES[2],
        desc: describeItem('ironLock'),
        meta: curLock >= 2 ? '이미 장착됨' : undefined,
        badge: curLock >= 2 ? '장착' : undefined,
        countLabel: `${LOCK_PRICES[2]}`,
        maxQty: P.home && curLock < 2 && G.money >= LOCK_PRICES[2] ? 1 : 0,
        actionLabel: '맞추기',
        disabledReason: curLock >= 2 ? '집 궤짝에 이미 쇠 자물쇠가 있다' : `돈이 모자란다 (${LOCK_PRICES[2]}닢 필요)`,
        onTrade: () => {
          const ok = buyLock(n, 2);
          return { ok, msg: ok ? `쇠 자물쇠를 ${LOCK_PRICES[2]}닢에 맞춰 집 궤짝에 채웠다.` : '맞추지 못했다.' };
        },
      },
      {
        key: 'smith:lockpick',
        icon: 'lockpick',
        name: '자물쇠 따개',
        unit: '개',
        price: LOCKPICK_PRICE,
        desc: describeItem('lockpick'),
        meta: `보유 ${countItem(P.inv, 'lockpick')}개`,
        countLabel: `${LOCKPICK_PRICE}`,
        maxQty: Math.floor(G.money / LOCKPICK_PRICE),
        bulkStep: 3,
        actionLabel: '사기',
        disabledReason: G.money < LOCKPICK_PRICE ? `돈이 모자란다 (${LOCKPICK_PRICE}닢 필요)` : undefined,
        onTrade: (q) => {
          let made = 0;
          for (let i = 0; i < q; i++) if (buyLockpick(n)) made++;
          return {
            ok: made > 0,
            msg: made > 0 ? `자물쇠 따개 ${made}개를 ${made * LOCKPICK_PRICE}닢에 맞췄다.` : '돈이 모자란다.',
          };
        },
      },
    ];
    return entries;
  };

  const tabs = isSmith
    ? [
        { id: 'weapon', label: '무기', kinds: ARM_KINDS.map((id) => ({ id, icon: gearIcon(P, id) })), build: (kind: string) => gearEntries(n, kind) },
        { id: 'armor', label: '방어구', build: () => [...gearEntries(n, PLATE), kitEntry(n)] },
        { id: 'relic', label: '유물', build: () => [...forgeEntries(n, TRINKET), ...mendEntries(n)] },
        { id: 'tools', label: '도구·재료', build: () => [...smithToolEntries(n), ...buildLocks(), ...buildDeliver()] },
      ]
    : [{ id: 'deliver', label: '재료 납품', build: buildDeliver }];

  openCatalogStore({
    initialTab,
    initialKind: heldKind(P), // 지금 든 무기부터 보인다
    title: isSmith ? '대장간 장부' : '직물점 장부',
    keeper: n,
    greeting: isSmith
      ? forestKingOf()
        ? '숲의 왕 갑옷은 이끼 낀 돌이야. 날을 세워 둬도 금방 무뎌져.'
        : '자물쇠나 따개, 쓸 만한 가죽·도구가 있어?'
      : '질 좋은 천과 가죽, 양털이 마침 필요했어.',
    vaultLabel: () => `금고 ${n.home.money}닢`,
    tabs,
  });
}

/** 숲 사냥꾼 장비 아이콘 상점 */
export function openHunterStore(n: Npc) {
  openCatalogStore({
    title: '사냥꾼 장비',
    keeper: n,
    greeting: '숲 가장자리 짐승을 상대하려면 손에 익은 활이나 횃불이 든든하지.',
    vaultLabel: () => `금고 ${n.home.money}닢`,
    tabs: [
      {
        id: 'buy',
        label: '사기',
        build: () => {
          const hasBow = ownsGear(P, 'bow');
          return [
            {
              key: 'hunter:bow',
              icon: stageIcon('bow', 0),
              name: stageName('bow', 0),
              unit: '자루',
              price: GEAR.bow.price,
              desc: describeItem('bow'),
              meta: hasBow ? '보유 중' : undefined,
              badge: hasBow ? '보유' : undefined,
              countLabel: '35',
              maxQty: !hasBow && G.money >= 35 ? 1 : 0,
              actionLabel: '사기',
              disabledReason: hasBow ? '이미 사냥활을 지니고 있다' : `돈이 모자란다 (${GEAR.bow.price}닢 필요)`,
              onTrade: () => {
                ensureHouseFields(n.home);
                return buyGear(P, n, 'bow');
              },
            },
            {
              key: 'hunter:torch',
              icon: 'torch',
              name: '횃불',
              unit: '개',
              price: 12,
              desc: describeItem('torch'),
              meta: `가진 것 ${countItem(P.inv, 'torch')}개`,
              countLabel: '12',
              maxQty: Math.floor(G.money / 12),
              bulkStep: 3,
              actionLabel: '사기',
              disabledReason: G.money < 12 ? '돈이 모자란다 (12닢 필요)' : undefined,
              onTrade: (q) => {
                const cost = 12 * q;
                if (G.money < cost) return { ok: false, msg: `돈이 모자란다 (${cost}닢 필요).` };
                ensureHouseFields(n.home);
                G.money -= cost;
                n.home.money += cost;
                n.home.dailyEarned = (n.home.dailyEarned ?? 0) + cost;
                receive('torch', q);
                return { ok: true, msg: `횃불 ${q}개를 ${cost}닢에 구했다.` };
              },
            },
          ];
        },
      },
    ],
  });
}
