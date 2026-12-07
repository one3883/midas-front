// 플레이어가 버튼·키로 하는 행동: 걷기, 말 걸기, 장사, 이슬 뿌리기.

import { PLAYER_STEP_MS } from '../rules/movement';
import { deliverGoodToHouse, directDeliveryPrice, refreshVillageShortages, sellPrice, sellPriceTag } from '../rules/trade';
import { J } from '../core/korean';
import { rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf, seasonOf } from '../core/time';
import type { Building, ChoiceOption, FarmAnimal, LivestockKind, Npc, VillageSecret } from '../core/types';
import { CB, startCombat } from '../combat/combat';
import { combatStep } from '../combat/combatInput';
import { maybeEncounter, stepRoadGuardProximity } from '../combat/encounters';
import { B, H, I, W, bidA, epass, generalStore, houses, indoor, innH, pass, pillarH, school, tile } from '../map/map';
import { CROP_IDS, CROPS, inSeason, wheat } from '../map/crops';
import { D8, canStep as canStepCell, cheb } from '../map/path';
import { DOOR, RIVER, LAKE } from '../map/tiles';
import { chaseTalk } from '../prologue/ch4';
import { hidingTalk } from '../prologue/ch6';
import { classmateTalk } from '../prologue/classmate';
import { carriedCorpseMenu, corpseById, corpseMenu, corpseNearP, nearCrematorium, syncCarriedCorpse } from '../map/corpses';
import { ch3Blocks, ch3Talk } from '../prologue/ch3';
import { moveHint, render } from '../render/render';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { legSlow } from '../units/body';
import { LINES, talkLine } from '../units/dialogue';
import { SELLABLE, family, who } from '../units/people';
import { type Unit, attitudeOf, checkDiscovery, isFoeUnit } from '../units/awareness';
import { addBond } from '../units/relations';
import { skipJail } from '../village/federation';
import { recordPlayerBond } from '../village/lifeStories';
import { setCallback } from '../village/callbacks';
import { canComfortToday, comfort, comfortWays } from '../village/comfort';
import { layerState, playBetrayScene, revealNextLayer } from '../village/innerLayers';
import { canPointKeepsake, pointKeepsake } from '../village/quirks';
import { canAskTaste, canGiftToday, giftableItems, giveGift, isFoodItem, itemName, tasteHintFrom } from '../village/gifts';
import { fugitiveMeet } from '../village/visitors';
import { twoYears } from '../village/judgment';
import { askWay, readSign } from '../village/wayfinding';
import { signNear } from '../rules/wayfinding';
import { lockedShopDoor } from '../rules/shops';
import { atCounter, counterReach, shopLockedNotice, storeMenu } from '../village/shops';
import { addStock, ensureHouseFields } from '../village/farmEconomy';
import { GOODS } from '../village/goods';
import { inspectPillarMenu, mysteryOptions, mysteryTalk } from '../village/mystery';
import { LIVESTOCK_LABELS } from '../village/households';
import { LIVESTOCK_CAP, LIVESTOCK_PRICES, animalNearP, buyLivestockForHouse, careAnimalByPlayer, harvestAnimalByPlayer, sellLivestockFromHouse } from '../village/livestock';
import { artisanOfMood, intactLimbsOf, matPartPrice, moodBlockedDoor, moodBuilding, rescueHalfTwisted, submitMoodMaterials, takeMatPartFromNpc } from '../village/artisanMood';
import { rumor, rumorOf } from '../village/rumor';
import { activeSecrets, coverSecretWithAid, eavesdropInnRumors, extortSecret, inspectSecretAtHouse, reportSecretToCaptain, secretForHouse, secretHouseLabel, secretResolutionHook } from '../village/secrets';
import { openRoadVisitorMenu, stepNightWitness, stepRoadsideWorldEffects } from '../village/roadside';
import { villageBriefingText } from '../village/briefing';
import { step, stepWorld } from '../world';
import { addItem, countItem, ITEM_NAMES, RELIC_FIRST, removeItem } from './inventory';
import { BAIT_PRICE, FISH_MAP, RODS, TRAP_BOBBER_PRICE, payFisherHouse } from '../village/fishing';
import { P, facingUnit, pMonster } from './player';
import { cancelFishing, fishingActive } from './fishingMini';
import { inLake, noteWaterEdge } from '../units/lakeLife';
import { nearAnyStorage, openAnyStorageMenu } from './storageMenu';
import { LOCK_PRICES } from '../village/storage';
import { exhausted } from './stamina';
import { nameMoment } from './transform';
import { equipRelic, equipped } from './relics';

/** n턴 동안 세계를 돌리고 화면을 그린다 */
export function act(n: number) {
  for (let k = 0; k < n; k++) stepWorld();
  render();
}

/** 호수에 헤엄쳐 들어갈 수 있는지 (뒤틀린 갑옷 몸은 가라앉고, 시체를 진 채로는 못 헤엄친다) */
const canSwim = () => !pMonster() && P.carryCorpse === undefined;

/** 한 칸 걷기. (0, 0)이면 제자리 (집·학교에서는 수련). 전투 중이면 전투 이동 */
export function move(dx: number, dy: number) {
  if (CB) {
    combatStep(dx, dy);
    return;
  }
  if (G.dead || G.paused || G.monthRun || P.gone) return;
  if (P.jailedUntil > G.mins) {
    skipJail();
    return;
  }
  if (dx === 0 && dy === 0) {
    const b = bidA[I(P.x, P.y)];
    if (indoor(P.x, P.y) && (b === P.home.id || b === school.id) && !pMonster()) {
      const before = Math.floor(P.skill);
      P.skill = Math.min(10, P.skill + 0.01);
      if (Math.floor(P.skill) > before) log(`손끝 감각이 한결 또렷해졌다. 수련도 ${Math.floor(P.skill)}.`);
      else if (G.tick % 60 === 0) log('눈을 감고 손끝 감각을 다듬는다.');
    }
    step();
    return;
  }
  // 걸음 박자: 앞 걸음이 끝나기 전에는 다음 걸음을 떼지 않는다 (어느 입력이든 같은 속도)
  const now = performance.now();
  // 한 걸음은 길어야 0.4초 남짓이다. 그보다 훨씬 뒤로 잡혀 있으면 시계가 튄 것(아이폰은 홈에 다녀오면 performance.now가 어긋날 때가 있다)이므로 풀어 준다
  if (nextStepAt - now > 2000) nextStepAt = 0;
  if (now < nextStepAt) return;
  P.facing = [dx, dy];
  let sx = dx;
  let sy = dy;
  let nx = P.x + sx;
  let ny = P.y + sy;
  if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
  if (ch3Blocks(nx, ny)) return; // 3장 수업 중엔 교실 밖으로 못 나간다
  // 적에게 걸어가면 먼저 때린다 (선제공격)
  const f = G.foes.find((foe) => foe.x === nx && foe.y === ny);
  if (f?.aquatic) {
    // 호수 생물: 순한 것은 곁을 스칠 뿐이고, 사나운 것도 물에 들어가 있어야 닿는다
    if (attitudeOf(f) !== '적대' && f.attitude) {
      log(f.kind === 'dolphin' ? '돌고래가 코끝으로 네 어깨를 툭 건드리고 물러난다.' : `${J(f.name, '이', '가')} 슬쩍 물러난다.`);
      return;
    }
    if (!inLake(P.x, P.y)) {
      log(`${J(f.name, '은', '는')} 물속에 있다. 물에 들어가야 닿는다.`);
      return;
    }
  }
  if (f && !f.follow) {
    if (f.classmate && f.settled && !pMonster()) {
      talk();
      return;
    }
    if (f.nameless && pMonster()) {
      log('같은 처지의 것이다. 칼을 겨눌 이유가 없다.');
      return;
    }
    playerAttack(f);
    return;
  }
  const isDirectStepOk = (tx: number, ty: number) =>
    !ch3Blocks(tx, ty) &&
    canStepCell(P.x, P.y, tx, ty, (cx, cy) => (pass(cx, cy) || (tile[I(cx, cy)] === LAKE && canSwim())) && tile[I(cx, cy)] !== RIVER) &&
    !G.foes.some((foe) => !foe.follow && foe.x === tx && foe.y === ty);
  const t = tile[I(nx, ny)];
  if (!isDirectStepOk(nx, ny) && sx !== 0 && sy !== 0) {
    // 대각선 이동이 모서리·벽 틈에 걸리면 통과 가능한 한 축으로 미끄러진다
    if (isDirectStepOk(P.x + sx, P.y)) {
      sy = 0;
    } else if (isDirectStepOk(P.x, P.y + sy)) {
      sx = 0;
    } else {
      if (t === RIVER) log('정제하지 않은 강물이다. 상처 하나만 닿아도 터져 죽는다.');
      return;
    }
    nx = P.x + sx;
    ny = P.y + sy;
    P.facing = [sx, sy];
  } else {
    if (t === RIVER) {
      log('정제하지 않은 강물이다. 상처 하나만 닿아도 터져 죽는다.');
      return;
    }
    if (t === LAKE && !canSwim()) {
      log(pMonster() ? '갑옷 몸으로는 가라앉는다. 물에 들어갈 수 없다.' : '시체를 진 채로는 헤엄칠 수 없다.');
      return;
    }
    if (!canStepCell(P.x, P.y, nx, ny, (cx, cy) => pass(cx, cy) || (inLake(cx, cy) && canSwim()))) return;
  }
  // 닫힌 가게 문은 밖에서 열리지 않는다 (rules/shops.ts). 안에서 나가는 길은 막지 않는다
  const locked = lockedShopDoor(nx, ny, P.x, P.y, hourOf());
  if (locked) {
    shopLockedNotice(locked);
    return;
  }
  if (!indoor(P.x, P.y) && indoor(nx, ny)) {
    const moodArtisan = moodBlockedDoor(B[bidA[I(nx, ny)]]);
    if (moodArtisan) {
      log(`${moodArtisan.name}: “지금은 방해하지 마! 머릿속에 형상이 떠올랐단 말이야!” (문 앞에서 [말 걸기]로 재료를 건넬 수 있다)`);
      return;
    }
  }
  const wasIndoor = indoor(P.x, P.y);
  const wasSwimming = inLake(P.x, P.y);
  P.x = nx;
  P.y = ny;
  if (wasSwimming !== inLake(P.x, P.y)) {
    noteWaterEdge(wasSwimming, inLake(P.x, P.y));
    if (fishingActive()) cancelFishing(true);
  }
  syncCarriedCorpse();
  if (!wasIndoor && indoor(P.x, P.y)) P.enteredAt = G.mins;
  if (wasIndoor !== indoor(P.x, P.y) || t === DOOR) playSfx('door');
  else playSfx('step');
  // 떨어진 물건 줍기
  const it = G.items.find((i) => i.x === P.x && i.y === P.y);
  if (it) {
    G.items = G.items.filter((i) => i !== it);
    playSfx('coin');
    if (it.kind === 'coin') {
      G.money += it.amt!;
      log(`돈주머니를 주웠다. ${it.amt}닢.`);
    } else if (it.kind === 'good' && it.id) {
      const qty = it.qty ?? 1;
      addItem(P.inv, it.id, qty);
      const nm = ITEM_NAMES[it.id] ?? it.id;
      log(`${J(nm, '을', '를')} ${qty}개 주웠다.`);
    } else {
      G.pknots++;
      log(`${it.mat} 빛깔의 핵을 주웠다. 장터 상인에게 넘기면 돈이 된다.`);
    }
  }
  // 걷는 데는 시간이 들지 않는다. 시간은 가만히 있어도 실제 시간으로 흐른다 (clock.ts)
  // 계속 걷는 중이면 앞 걸음이 끝난 시각부터 센다 (입력을 확인하는 간격만큼 멈칫하지 않게)
  const from = now - nextStepAt < 100 ? nextStepAt : now;
  nextStepAt = from + stepMs(sx, sy);
  moveHint(P, from, nextStepAt); // 화면에서도 from부터 다음 걸음 때까지 일정하게 미끄러져 간다 (가속도, 칸마다 멈칫도 없이)
  stepRoadGuardProximity();
  stepNightWitness();
  stepRoadsideWorldEffects();
  if (!G.paused) checkDiscovery(); // 적 눈앞으로 걸어 들어가면 바로 싸움
  // 우연한 만남은 걸음마다가 아니라 시간마다 굴린다 (clock.ts)
}

/** 다음 걸음을 뗄 수 있는 때 (performance.now 기준) */
let nextStepAt = 0;

/**
 * 한 걸음에 드는 시간.
 *   대각선 한 칸은 실제 거리가 √2배라 시간도 √2배 (안 그러면 대각선으로 걸을 때 빨라진다)
 *   다리를 하나 잃었거나 기력이 바닥나면 1.5배, 둘 다면 2배
 */
function stepMs(dx: number, dy: number) {
  const sl = legSlow(P.body) + (exhausted() ? 1 : 0); // 기력이 바닥나면 걸음도 무겁다
  const diag = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
  const cloakBoost = P.skyCloak && equipped('skyCloak') ? 0.85 : 1;
  const carryCorpse = P.carryCorpse !== undefined ? corpseById(P.carryCorpse) : undefined;
  const carryMul = carryCorpse ? (carryCorpse.kind === 'twisted' ? 2 : 1.5) : 1;
  return PLAYER_STEP_MS * diag * cloakBoost * Math.min(2.5, (sl === 0 ? 1 : sl === 1 ? 1.5 : 2) * carryMul);
}

/** 지금 한 걸음을 뗄 수 있나 (자동 걷기가 길을 찾기 전에 묻는다) */
export const canStep = () => performance.now() >= nextStepAt;

/**
 * 농산물 거래. 거둔 작물은 한 줄로 모두 팔고, 씨앗은 제철 것만 한 개씩 산다.
 * 씨앗을 사면 거래 창이 다시 열려 여러 개를 이어서 살 수 있다.
 */
function farmShop(n: Npc, isCaravan: boolean) {
  const opts: ChoiceOption[] = [];
  const season = seasonOf(dayOf());
  const owned = CROP_IDS.map((id) => ({ c: CROPS[id], stack: P.inv.find((item) => item.id === id) }))
    .filter((o) => o.stack && o.stack.n > 0);
  if (owned.length) {
    const payment = owned.reduce((s, o) => s + o.stack!.n * o.c.salePrice, 0);
    const what = owned.map((o) => `${o.c.name} ${o.stack!.n}${o.c.unit}`).join(', ');
    opts.push({
      label: `거둔 것 전부 팔기: ${what} (${payment}닢)`,
      fn: () => {
        G.money += payment;
        log(`${J(what, '을', '를')} 넘기고 ${payment}닢을 받았다.`);
        for (const o of owned) o.stack!.n = 0;
      },
    });
  }
  function offerSeed(id: string, price: number) {
    opts.push({
      label: `${ITEM_NAMES[id]} 1개 사기 (${price}닢, 가진 것 ${countItem(P.inv, id)})`,
      disabled: G.money < price,
      fn: () => {
        G.money -= price;
        addItem(P.inv, id);
        log(`${ITEM_NAMES[id]} 한 개를 ${price}닢에 샀다.`);
        farmShop(n, isCaravan);
      },
    });
  }
  const fresh = CROP_IDS.filter((id) => inSeason(CROPS[id], season));
  for (const id of fresh) offerSeed(CROPS[id].seedItem, CROPS[id].seedPrice);
  if (isCaravan && wheat.overnightSeedPrice) offerSeed('overnightSeed', wheat.overnightSeedPrice);
  opts.push({ label: '그만둔다' });
  const prices = fresh.map((id) => `${CROPS[id].name} 한 ${CROPS[id].unit} ${CROPS[id].salePrice}닢`).join(', ');
  choose(`${season} 씨앗만 판다. 사들이는 값은 ${prices}. 가진 돈 ${G.money}닢.` +
    (isCaravan ? ' 씨앗창고의 하룻밤 씨앗은 어느 철에 심어도 다음 날 등잔밀로 여문다.' : ''), opts, n);
}

function villageGoodStock(id: string, priority: Building[]): { seller: Building | null; total: number } {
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

function deliveryOptions(n: Npc, wants: readonly string[], reopen?: () => void): ChoiceOption[] {
  const opts: ChoiceOption[] = [];
  for (const id of wants) {
    const have = countItem(P.inv, id);
    const info = GOODS[id];
    if (have <= 0 || !info) continue;
    const unitPrice = directDeliveryPrice(id);
    const tag = sellPriceTag(id);
    opts.push({
      label: `${info.name} 1${info.unit} 직접 납품 (+${unitPrice}닢${tag ? ` · ${tag}` : ''}, 금고 ${n.home.money}닢)`,
      disabled: n.home.money < unitPrice,
      fn: () => {
        const res = deliverGoodToHouse(P, n.home, id, 1);
        if (res.ok) {
          addBond(n, 4);
          log(`${J(n.name, '에게', '에게')} ${info.name} 1${info.unit}을(를) 직접 대고 ${res.money}닢을 받았다.${tag ? ' (품귀 할증)' : ''}`);
          if (reopen) reopen();
        } else if (res.reason) {
          log(res.reason);
        }
      },
    });
  }
  return opts;
}
function buyVillageOrCaravanGood(id: string, isCaravan: boolean, priority: Building[]): { ok: boolean; reason?: string; seller?: Building } {
  const info = GOODS[id];
  if (!info || G.money < info.price) return { ok: false, reason: '돈이 모자란다' };
  if (isCaravan) {
    G.money -= info.price;
    addItem(P.inv, id);
    return { ok: true };
  }
  const { seller } = villageGoodStock(id, priority);
  if (!seller) return { ok: false, reason: '지금 마을에 재고가 없다' };
  ensureHouseFields(seller);
  addStock(seller.goods!, id, -1);
  G.money -= info.price;
  seller.money += info.price;
  seller.dailyEarned = (seller.dailyEarned ?? 0) + info.price;
  addItem(P.inv, id);
  refreshVillageShortages();
  return { ok: true, seller };
}

/** 상인과 거래. isCaravan = 무역주 상단 (핵을 더 쳐주고 유물을 판다) */
function shop(n: Npc, isCaravan: boolean) {
  const per = isCaravan ? 180 : 150;
  const opts: ChoiceOption[] = [];
  if (G.pknots > 0)
    opts.push({
      label: `핵 ${G.pknots}개를 판다 (${per * G.pknots}닢)`,
      fn: () => {
        G.money += per * G.pknots;
        G.pknots = 0;
        log(`${J(n.name, '이', '가')} 핵을 불빛에 비춰 본다. “진짜군.”`);
      },
    });
  if (P.hair > 0) {
    const v = P.mat === '금' ? 30 : SELLABLE.includes(P.mat ?? '') || P.revealed ? 4 : 0;
    if (v)
      opts.push({
        label: `바꾼 머리카락을 판다 (${v * P.hair}닢)`,
        fn: () => {
          G.money += v * P.hair;
          P.hair = 0;
        },
      });
  }
  for (const id of ['bread', 'meat', 'milk', 'egg', 'flour'] as const) {
    const info = GOODS[id];
    const stock = isCaravan ? null : villageGoodStock(id, [n.home, innH]).total;
    const outOfStock = stock !== null && stock <= 0;
    opts.push({
      label: `${info.name} 1${info.unit} 사기 (${info.price}닢${stock !== null ? `, 재고 ${stock}` : ''}, 가진 것 ${countItem(P.inv, id)})`,
      disabled: G.money < info.price || outOfStock,
      fn: () => {
        const res = buyVillageOrCaravanGood(id, isCaravan, [n.home, innH]);
        if (res.ok) {
          log(`${J(`${info.name} 1${info.unit}`, '을', '를')} ${info.price}닢에 사서 소지품에 넣었다.`);
        } else if (res.reason) {
          log(res.reason);
        }
        shop(n, isCaravan);
      },
    });
  }
  const sellGoods = Object.keys(GOODS).filter((id) => countItem(P.inv, id) > 0);
  if (sellGoods.length) {
    const unitFor = (id: string) => sellPrice(id) ?? Math.max(1, Math.floor(GOODS[id].price / 2));
    const total = sellGoods.reduce((s, id) => s + countItem(P.inv, id) * unitFor(id), 0);
    const what = sellGoods.map((id) => {
      const tag = sellPriceTag(id);
      return `${GOODS[id].name} ${countItem(P.inv, id)}${GOODS[id].unit}${tag ? `[${tag}]` : ''}`;
    }).join(', ');
    const canPay = isCaravan || n.home.money >= total;
    opts.push({
      label: `가진 물건 넘기기: ${what} (${total}닢${!isCaravan ? `, 상인 금고 ${n.home.money}닢` : ''})`,
      disabled: !canPay,
      fn: () => {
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
        P.inv = P.inv.filter((item, idx) => idx < RELIC_FIRST || item.n > 0);
        G.money += total;
        refreshVillageShortages();
        log(`${J(what, '을', '를')} 넘기고 ${total}닢을 받았다.`);
      },
    });
  }
  if (isCaravan) {
    opts.push({
      label: '상단 도매: 구호 빵 3덩이 묶음 (9닢 · 중개/구휼용)',
      disabled: G.money < 9,
      fn: () => {
        G.money -= 9;
        addItem(P.inv, 'bread', 3);
        log('무역주 상단에게 빵 3덩이를 9닢(도매가)에 구했다.');
        shop(n, isCaravan);
      },
    });
    opts.push({
      label: '상단 도매: 수입 가죽 2장 묶음 (4닢 · 공방 납품용)',
      disabled: G.money < 4,
      fn: () => {
        G.money -= 4;
        addItem(P.inv, 'hide', 2);
        log('수입 가죽 2장을 4닢에 구했다.');
        shop(n, isCaravan);
      },
    });
    opts.push({
      label: '상단 도매: 작업 도구 1점 (5닢)',
      disabled: G.money < 5,
      fn: () => {
        G.money -= 5;
        addItem(P.inv, 'tool', 1);
        log('수입 작업 도구 1점을 5닢에 구했다.');
        shop(n, isCaravan);
      },
    });
    opts.push({
      label: `사냥활 (35닢${countItem(P.inv, 'bow') > 0 ? ' · 이미 가짐' : ''})`,
      disabled: G.money < 35 || countItem(P.inv, 'bow') > 0,
      fn: () => {
        G.money -= 35;
        addItem(P.inv, 'bow');
        log('붉은 느릅나무 사냥활을 35닢에 샀다. 전투에서 사거리 4칸 [활 쏘기]를 쓸 수 있다.');
      },
    });
    opts.push({
      label: `횃불 (12닢 · 가진 것 ${countItem(P.inv, 'torch')}개)`,
      disabled: G.money < 12,
      fn: () => {
        G.money -= 12;
        addItem(P.inv, 'torch');
        log('횃불 1개를 12닢에 샀다. 전투 중 야생동물에게 [위협 추방]으로 쓸 수 있다.');
      },
    });
    opts.push({
      label: '힘 씻는 비누 (일반 유물, 180닢)',
      disabled: G.money < 180 || !!(P.soap ?? 0),
      fn: () => {
        G.money -= 180;
        P.soap = (P.soap ?? 0) + 1;
        equipRelic('soap');
        log('힘 씻는 비누를 샀다. 전투에서 적의 변환과 살기를 씻어 무력화한다.');
      },
    });
    opts.push({
      label: '늘어나는 고무줄 (희귀 유물, 320닢)',
      disabled: G.money < 320 || !!(P.rubberBand ?? 0),
      fn: () => {
        G.money -= 320;
        P.rubberBand = (P.rubberBand ?? 0) + 1;
        equipRelic('rubberBand');
        log('늘어나는 고무줄을 구했다. 전투에서 상대를 묶어 생포할 수 있다.');
      },
    });
    // 사흘 이슬은 희귀 유물: 마을 장터에는 없고 무역주 상단만 가끔 들고 온다
    opts.push({
      label: '사흘 이슬 (희귀, 500닢)',
      disabled: G.money < 500,
      fn: () => {
        G.money -= 500;
        G.pdew++;
        equipRelic('dew');
        log('사흘 이슬 한 병을 샀다. 한 방울이면 뒤틀린 자도 잠든다.');
      },
    });
    opts.push({
      label: '바람통 팔찌 (일반, 150닢)',
      disabled: G.money < 150 || !!P.bracelet,
      fn: () => {
        G.money -= 150;
        P.bracelet = 1;
        equipRelic('bracelet');
        log('바람통 팔찌를 찼다. 주먹을 내지르면 공기가 대포처럼 터진다. 갑옷도 소용없다.');
      },
    });
    opts.push({
      label: '대역 인형 (희귀, 800닢)',
      disabled: G.money < 800 || !!P.doll,
      fn: () => {
        G.money -= 800;
        P.doll = 1;
        equipRelic('doll');
        log('대역 인형을 목에 걸었다. 치명상을 한 번 대신 받는다.');
      },
    });
    opts.push({
      label: '만능 열쇠 (희귀, 350닢)',
      disabled: G.money < 350 || !!P.skeletonKey,
      fn: () => {
        G.money -= 350;
        P.skeletonKey = 1;
        equipRelic('skeletonKey');
        log('만능 열쇠를 구했다. 잠긴 남의 집 금고도 소모 없이 열 수 있다.');
      },
    });
    if (G.smuggleFavor > 0) {
      opts.push({
        label: `사흘 이슬 [밀수·은폐 특가] (350닢 · 신뢰 ${G.smuggleFavor}회)`,
        disabled: G.money < 350,
        fn: () => {
          G.money -= 350;
          G.pdew++;
          equipRelic('dew');
          log('상인이 몰래 꺼낸 사흘 이슬을 350닢에 넘겨받았다.');
        },
      });
      opts.push({
        label: '암시장 구호 빵 3덩이 [뒷거래] (6닢)',
        disabled: G.money < 6,
        fn: () => {
          G.money -= 6;
          for (let i = 0; i < 3; i++) addItem(P.inv, 'bread');
          log('구호용 비축 빵 3덩이를 6닢에 빼돌려 받았다.');
        },
      });
    }
  }
  if (!isCaravan) {
    opts.push({ label: '가축 거래 (소·양·닭 사기/팔기)', fn: () => livestockShop(n) });
    opts.push(...mysteryOptions(n));
  }
  opts.push({ label: '곡식과 씨앗 거래', fn: () => farmShop(n, isCaravan) });
  opts.push({ label: '그만둔다', fn: () => {} });
  choose(`“${isCaravan ? '무역주 물건이야. 유물도 있지.' : '뭐가 필요해?'}” (가진 돈 ${G.money}닢)`, opts, n);
}

/** 호숫가 낚시꾼의 집 상점: 낚싯대·미끼·찌 판매 및 물고기 매입 */
function fisherShop(n: Npc) {
  const opts: ChoiceOption[] = [];
  for (const rod of RODS) {
    const owned = countItem(P.inv, rod.id) > 0;
    opts.push({
      label: owned ? `${rod.name} (보유 중)` : `${rod.name} 사기 (${rod.price}닢 — ${rod.desc})`,
      disabled: owned || G.money < rod.price,
      fn: () => {
        if (owned || G.money < rod.price) return;
        G.money -= rod.price;
        addItem(P.inv, rod.id, 1);
        payFisherHouse(rod.price, `${rod.name} 판매 +${rod.price}닢`);
        log(`${J(rod.name, '을', '를')} ${rod.price}닢에 샀다. 호수 물가에서 낚시할 수 있다.`);
        fisherShop(n);
      },
    });
  }
  opts.push({
    label: `지렁이 미끼 1개 사기 (${BAIT_PRICE}닢, 가진 것 ${countItem(P.inv, 'bait')})`,
    disabled: G.money < BAIT_PRICE,
    fn: () => {
      if (G.money < BAIT_PRICE) return;
      G.money -= BAIT_PRICE;
      addItem(P.inv, 'bait', 1);
      payFisherHouse(BAIT_PRICE, `미끼 판매 +${BAIT_PRICE}닢`);
      log(`지렁이 미끼 1개를 ${BAIT_PRICE}닢에 샀다.`);
      fisherShop(n);
    },
  });
  opts.push({
    label: `지렁이 미끼 5개 묶음 사기 (${BAIT_PRICE * 5}닢)`,
    disabled: G.money < BAIT_PRICE * 5,
    fn: () => {
      const total = BAIT_PRICE * 5;
      if (G.money < total) return;
      G.money -= total;
      addItem(P.inv, 'bait', 5);
      payFisherHouse(total, `미끼 5개 판매 +${total}닢`);
      log(`지렁이 미끼 5개를 ${total}닢에 샀다.`);
      fisherShop(n);
    },
  });
  opts.push({
    label: `함정 찌 사기 (${TRAP_BOBBER_PRICE}닢, 가진 것 ${countItem(P.inv, 'trapBobber')} — 초록 막대 밖에서 게이지 감소 완화)`,
    disabled: G.money < TRAP_BOBBER_PRICE,
    fn: () => {
      if (G.money < TRAP_BOBBER_PRICE) return;
      G.money -= TRAP_BOBBER_PRICE;
      addItem(P.inv, 'trapBobber', 1);
      payFisherHouse(TRAP_BOBBER_PRICE, `함정 찌 판매 +${TRAP_BOBBER_PRICE}닢`);
      log(`함정 찌를 ${TRAP_BOBBER_PRICE}닢에 샀다. (명품 낚싯대에 자동 장착)`);
      fisherShop(n);
    },
  });

  const caughtFish = [...FISH_MAP.values()].filter((f) => countItem(P.inv, f.id) > 0);
  if (caughtFish.length > 0) {
    let totalPay = 0;
    let totalCount = 0;
    for (const f of caughtFish) {
      const cnt = countItem(P.inv, f.id);
      totalPay += f.price * cnt;
      totalCount += cnt;
    }
    opts.push({
      label: `잡은 물고기 전부 팔기 (${totalCount}마리, ${totalPay}닢)`,
      fn: () => {
        for (const f of caughtFish) {
          const cnt = countItem(P.inv, f.id);
          if (cnt > 0) removeItem(P.inv, f.id, cnt);
        }
        G.money += totalPay;
        log(`${J(n.name, '이', '가')} 낚은 물고기 ${totalCount}마리를 사들여 ${totalPay}닢을 받았다.`);
        fisherShop(n);
      },
    });
    for (const f of caughtFish) {
      const cnt = countItem(P.inv, f.id);
      opts.push({
        label: `${f.name} 1${f.unit} 팔기 (${f.price}닢, 가진 것 ${cnt})`,
        fn: () => {
          if (!removeItem(P.inv, f.id, 1)) return;
          G.money += f.price;
          log(`${J(f.name, '을', '를')} ${f.price}닢에 팔았다.`);
          fisherShop(n);
        },
      });
    }
  }
  opts.push({
    label: '호수 낚시 요령을 듣는다',
    fn: () => {
      choose(
        '“호수 물가에 서서 E 키(또는 호수 타일 클릭)를 꾹 누르면 투척 힘이 차올라.\n' +
          '찌를 던지고 기다리다 머리 위에 ! 가 뜨면 바로 당겨 올려!\n' +
          '초록 막대 안에 물고기가 머물게 누르고 떼면서 오른쪽 게이지를 끝까지 채우면 낚는 거지.”',
        [{ label: '고맙다', fn: () => fisherShop(n) }],
        n,
      );
    },
  });
  opts.push({
    label: '그냥 이야기한다',
    fn: () => {
      const l = talkLine(n);
      if (l) {
        log(`${n.name}: “${l}”`);
        say(n, `“${l}”`);
      }
    },
  });
  opts.push({ label: '그만 물러난다', fn: () => {} });
  choose(`“호수 냄새가 아주 좋구먼! 낚싯대나 미끼가 필요한가, 아니면 낚은 놈을 팔러 왔나?” (가진 돈 ${G.money}닢)`, opts, n);
}

function openSecretResolutionMenu(n: Npc, s: VillageSecret, intro?: string) {
  const hn = secretHouseLabel(B[s.houseIdx]);
  const prompt = intro ?? `${hn}의 숨긴 약점(${s.kind === 'twistedKin' ? '뒤틀린 식구 은닉' : s.kind === 'theftRing' ? '야간 도둑질' : '상단 밀수'})을 쥐고 있다. 어떻게 움직일까?`;
  const hasMeat = countItem(P.inv, 'meat') > 0;
  const reward = s.kind === 'twistedKin' ? 45 : 30;
  const captainAlive = !!G.captain && G.npcs.includes(G.captain);
  choose(
    prompt,
    [
      {
        label: '약점을 잡아 입막음 값을 뜯어낸다 (+15~40닢)',
        fn: () => { extortSecret(s); },
      },
      hasMeat
        ? {
            label: '고기 1덩이를 보태 은폐를 돕는다 (호감 +25 · 밀수·교단 특혜)',
            fn: () => {
              const idx = P.inv.findIndex((it) => it.id === 'meat');
              if (idx >= 0) {
                P.inv[idx]!.n -= 1;
                if (P.inv[idx]!.n <= 0 && idx >= RELIC_FIRST) P.inv.splice(idx, 1);
              }
              coverSecretWithAid(s, 'meat');
            },
          }
        : {
            label: '5닢을 보태 은폐를 돕는다 (호감 +25 · 밀수·교단 특혜)',
            disabled: G.money < 5,
            fn: () => { coverSecretWithAid(s, 'silver'); },
          },
      {
        label: captainAlive ? `경비대장에게 고발한다 (+${reward}닢)` : '경비대장이 자리에 없다',
        disabled: !captainAlive,
        fn: () => { reportSecretToCaptain(s); },
      },
      { label: '일단은 모른 척 물러난다', fn: () => {} },
    ],
    n,
  );
}
secretResolutionHook.open = openSecretResolutionMenu;

/** 시장 가축 거래: 주인공 집 마굿간·닭장에 소·양·닭 사기/팔기 */
function livestockShop(n: Npc) {
  const opts: ChoiceOption[] = [];
  const kinds: LivestockKind[] = ['chicken', 'sheep', 'cow'];
  for (const k of kinds) {
    const cur = G.animals.filter((a) => a.homeIdx === P.home.id && a.kind === k).length;
    const price = LIVESTOCK_PRICES[k];
    const refund = Math.round(price * 0.65);
    opts.push({
      label: `${LIVESTOCK_LABELS[k]} 사기 (${price}닢 · 우리 집 ${cur}/${LIVESTOCK_CAP[k]}마리)`,
      disabled: cur >= LIVESTOCK_CAP[k] || G.money < price,
      fn: () => {
        buyLivestockForHouse(P.home, k, n.home, true);
        livestockShop(n);
      },
    });
    if (cur > 0) {
      opts.push({
        label: `${LIVESTOCK_LABELS[k]} 팔기 (+${refund}닢)`,
        fn: () => {
          sellLivestockFromHouse(P.home, k, n.home, true);
          livestockShop(n);
        },
      });
    }
  }
  opts.push({ label: '돌아간다', fn: () => shop(n, false) });
  choose(`“튼튼한 가축들이야. 우리 집 마굿간에 들이거나 내다 팔 수 있지.” (가진 돈 ${G.money}닢)`, opts, n);
}

/** 곁에 있는 가축(소·양·닭)과 상호작용한다 */
export function openAnimalMenu(a: FarmAnimal) {
  const ownerHouse = B[a.homeIdx];
  const ownerLabel = ownerHouse ? (ownerHouse === P.home ? '우리 집' : ownerHouse.householdLabel ?? ownerHouse.name) : '마을';
  const harvestLabel = a.kind === 'cow' ? '우유를 짠다' : a.kind === 'sheep' ? '양털을 깎는다' : '달걀을 줍는다';
  const sameKindCount = G.animals.filter((x) => x.homeIdx === a.homeIdx && x.kind === a.kind).length;
  const caredToday = a.fedDay === dayOf();
  const opts: ChoiceOption[] = [
    a.hasProduct
      ? { label: `${harvestLabel} (${ownerLabel})`, fn: () => harvestAnimalByPlayer(a) }
      : { label: `${LIVESTOCK_LABELS[a.kind]}: 아직 내놓을 산물이 없다`, disabled: true, fn: () => {} },
    {
      label: caredToday ? '오늘 이미 쓰다듬고 먹이를 주었다' : '먹이를 주고 쓰다듬는다 (번식·호감 ↑)',
      disabled: caredToday,
      fn: () => careAnimalByPlayer(a),
    },
    { label: '그만둔다', fn: () => {} },
  ];
  choose(
    `${ownerLabel} ${LIVESTOCK_LABELS[a.kind]} (같은 종류 ${sameKindCount}마리${sameKindCount >= 2 ? ' · 아침 번식 가능' : ''})`,
    opts,
  );
}

/** 곁에 있는 사람에게 말 걸기. 상대와 상황에 따라 거래·부탁·선택지로 이어진다 */
export function talk() {
  if (G.dead || G.paused || G.monthRun || P.gone) return;

  // ── 시신을 들고 있을 때: NPC 대화는 막고, 시신 내려놓기·묻기·소각로 처리만 연다 ──
  if (P.carryCorpse !== undefined) {
    const nearbyNpc = G.npcs.some((n) => Math.max(Math.abs(n.x - P.x), Math.abs(n.y - P.y)) <= 1 || counterReach(n, P));
    if (nearbyNpc) log('시신을 든 채로는 말을 나눌 수 없다. 먼저 내려놓거나 묻어 주자.');
    carriedCorpseMenu(act);
    return;
  }

  // ── 뒤틀린 모습일 때: 무리하고만 말이 통한다 ──
  if (pMonster()) {
    const nl = G.foes.find((f) => f.nameless && cheb(f, P) <= 1);
    if (nl) {
      const nl1 = rpick(LINES.nameless);
      log(`이름 없는 자: “${nl1}”`);
      say('이름 없는 자', `“${nl1}”`);
      step();
      return;
    }
    const c = G.npcs.filter((n) => cheb(n, P) <= 1);
    if (c.length) {
      if (P.nameless && P.feeder && c.includes(P.feeder)) {
        P.feeder.namedTried = false;
        nameMoment(P.feeder);
        P.feeder.namedTried = true;
        return;
      } else {
        log(`${J(who(c[0]), '이', '가')} 비명을 지르며 물러선다. 네 목소리는 갑옷에 막혀 짐승 소리로 들린다.`);
        step();
        return;
      }
    } else {
      log('곁에 말을 들어줄 것이 없다.');
      return;
    }
  }

  // ── 마당에 웅크린 뒤틀린 반 친구 (prologue/classmate.ts) ──
  if (classmateTalk()) return;

  // ── 따라오는 뒤틀린 마을 사람 ──
  const fw = G.foes.find((f) => f.follow && cheb(f, P) <= 1);
  if (fw) {
    choose(`${J(fw.origin!, '이었던', '였던')} 것이 너를 올려다본다. 네가 준 먹이를 기억하는지 가만히 기다린다. 서쪽 황무지 경계 너머까지 데려가면 숨어 살 수 있다.`, [
      { label: '계속 데려간다', fn: () => {} },
      {
        label: '여기서 끝낸다 (전투)',
        fn: () => {
          fw.follow = false;
          startCombat([fw], '선제공격');
        },
      },
    ], `${J(fw.origin!, '이었던', '였던')} 것`);
    return;
  }

  // ── 우발/생활 뒤틀림으로 변한 마을 사람: 5대 욕구(먹이) 길들이기 · 유물 진압 · 합동 사냥 ──
  const twKin = G.foes.find((f) => !f.follow && f.kind === 'tw' && !!f.origin && cheb(f, P) <= 1);
  if (twKin) {
    const feedId = (['meat', 'stew', 'bread', ...CROP_IDS] as const).find((id) => countItem(P.inv, id) > 0);
    const tier = twKin.needTier ?? 0;
    const twOpts: ChoiceOption[] = [];
    if (feedId || G.money >= 10) {
      const feedLabel = feedId
        ? `${ITEM_NAMES[feedId] ?? feedId} 1개를 내밀어 달랜다 (5대 욕구 ${tier + 1}/3단계)`
        : `음식을 사서 내민다 (10닢 · 5대 욕구 ${tier + 1}/3단계)`;
      twOpts.push({
        label: feedLabel,
        fn: () => {
          if (feedId) {
            const idx = P.inv.findIndex((s) => s.id === feedId);
            if (idx >= 0) {
              P.inv[idx]!.n -= 1;
              if (P.inv[idx]!.n <= 0 && idx >= RELIC_FIRST) P.inv.splice(idx, 1);
            }
          } else {
            G.money -= 10;
          }
          twKin.needTier = tier + 1;
          twKin.aggr = false;
          twKin.provoked = false;
          twKin.hunted = false;
          twKin.sleep = Math.max(twKin.sleep || 0, 12);
          if (twKin.needTier >= 3) {
            if (twKin.rescueNpc) {
              rescueHalfTwisted(twKin);
            } else {
              twKin.follow = true;
              twKin.attitude = '우호';
              for (const m of twKin.originHome ? family(twKin.originHome) : []) addBond(m, 20);
              log(`${J(twKin.origin!, '이었던', '였던')} 것이 먹이를 받아 삼키더니 천천히 고개를 숙인다. 이제 너를 따른다.`);
            }
          } else {
            log(`${J(twKin.origin!, '이었던', '였던')} 것이 음식을 뜯어먹으며 날 선 기세를 조금 누그러뜨렸다. (${twKin.needTier}/3단계)`);
          }
        },
      });
    }
    if (G.pdew > 0) {
      twOpts.push({
        label: twKin.rescueNpc
          ? `사흘 이슬로 진정시켜 사람으로 되돌린다 (보유 ${G.pdew}병)`
          : `사흘 이슬로 재워 진압한다 (보유 ${G.pdew}병)`,
        fn: () => {
          G.pdew -= 1;
          if (twKin.rescueNpc) {
            rescueHalfTwisted(twKin);
          } else {
            twKin.sleep = 120;
            twKin.aggr = false;
            twKin.provoked = false;
            log(`사흘 이슬을 뿌리자 ${J(twKin.origin!, '이었던', '였던')} 것이 그 자리에서 무릎을 꿇고 깊게 잠든다.`);
          }
        },
      });
    }
    twOpts.push({
      label: P.bracelet || P.wand ? '유물의 힘으로 제압한다 (선제 전투)' : '마을 경비·사냥꾼과 합동 제압을 요청한다',
      fn: () => {
        twKin.hunted = true;
        if (P.bracelet || P.wand) startCombat([twKin], '선제공격');
        else log('경비와 사냥꾼들에게 위치를 알렸다. 무장한 사람들이 달려온다.');
      },
    });
    twOpts.push({ label: '물러선다', fn: () => {} });
    choose(`${J(twKin.origin!, '이었던', '였던')} 것이 ${twKin.mat} 갑옷을 긁어내며 거칠게 숨을 몰아쉰다.`, twOpts, `${J(twKin.origin!, '이었던', '였던')} 것`);
    return;
  }

  // ── 장인 충동: 공방 문 밖(1칸) 또는 작업장 곁에서 문 너머로 응대 ──
  const activeMood = G.artisanMood;
  const moodArtisan = artisanOfMood(activeMood);
  const moodWorkB = moodBuilding(activeMood);
  const nearMoodDoor = !!(activeMood && moodArtisan && moodWorkB && (cheb(moodArtisan, P) <= 1 || cheb({ x: moodWorkB.door[0], y: moodWorkB.door[1] }, P) <= 1));
  if (nearMoodDoor && activeMood && moodArtisan && moodWorkB) {
    moodArtisan.met = true;
    const trophyName = activeMood.trophyId === 'hide' ? `가죽 ${activeMood.trophyQty}장` : `고기 ${activeMood.trophyQty}덩이`;
    const specialName = activeMood.specialType === 'knot' ? '뒤틀림 핵 1개' : `${activeMood.specialMat} 재질 조각 1개`;
    if (activeMood.phase === 'crafting') {
      const remHrs = Math.max(1, Math.ceil(((activeMood.craftUntil ?? G.mins) - G.mins) / 60));
      choose(`문 틈 사이로 ${activeMood.specialMat} 빛이 새어 나온다. ${moodArtisan.name}: “지금 막 [${activeMood.relicName}]을(를) 깎고 있어! 조금만 기다려! (약 ${remHrs}시간 남음)”`, [{ label: '지켜본다', fn: () => {} }], moodArtisan);
      return;
    }
    const needParts: string[] = [];
    if (!activeMood.trophyDone) needParts.push(`${trophyName}(보유 ${countItem(P.inv, activeMood.trophyId)})`);
    if (!activeMood.specialDone) {
      const haveSpecial = activeMood.specialType === 'knot' ? G.pknots : (P.matParts ?? []).filter((m) => m === activeMood.specialMat).length;
      needParts.push(`${specialName}(보유 ${haveSpecial})`);
    }
    const remHrs = Math.max(1, Math.ceil((activeMood.deadline - G.mins) / 60));
    const canDeliverTrophy = !activeMood.trophyDone && countItem(P.inv, activeMood.trophyId) >= activeMood.trophyQty;
    const canDeliverSpecial =
      !activeMood.specialDone &&
      (activeMood.specialType === 'knot' ? G.pknots > 0 : (P.matParts ?? []).includes(activeMood.specialMat));
    choose(
      `“머릿속에 형상이 떠올랐어… [${activeMood.relicName}]을(를) 빚으려면 ${needParts.join('과 ')}이(가) 꼭 필요해! (남은 시간 약 ${remHrs}시간)”`,
      [
        {
          label: '가진 재료를 건넨다',
          disabled: !canDeliverTrophy && !canDeliverSpecial,
          fn: () => {
            const res = submitMoodMaterials(moodArtisan);
            if (!res.submitted.length) log('아직 요구한 재료가 모자란다.');
          },
        },
        { label: '재료를 구해 오겠다', fn: () => {} },
      ],
      moodArtisan,
    );
    return;
  }

  // ── 사람 ──
  // 곁(한 칸)의 사람. 잡화점 계산대 사람은 탁자 너머 두 칸까지 닿는다 (village/shops.ts counterReach)
  const c = G.npcs.filter((n) => Math.max(Math.abs(n.x - P.x), Math.abs(n.y - P.y)) <= 1 || counterReach(n, P));
  if (!c.length) {
    // 곁에 시체가 있으면 살펴본다 (map/corpses.ts)
    const cp = corpseNearP();
    const sign = signNear(P);
    const storageNear = nearAnyStorage();
    if (cp) corpseMenu(cp, act);
    else if (nearCrematorium()) log('서쪽 무덤 옆 외곽 소각로다. 시신을 들고 오면 여기서 태울 수 있다.');
    else if (sign) readSign(sign); // 길 팻말·광장 안내판 (village/wayfinding.ts)
    else if (storageNear) openAnyStorageMenu(storageNear);
    else if (animalNearP()) openAnimalMenu(animalNearP()!);
    else if ((cheb(P, { x: pillarH.door[0], y: pillarH.door[1] }) <= 1 || bidA[I(P.x, P.y)] === pillarH.id) && !pMonster()) inspectPillarMenu();
    else log('말을 걸 사람이 곁에 없다.');
    return;
  }
  // 지도에서 고른 사람이 곁에 있으면 그 사람, 아니면 바라보는 칸의 사람(흰 테두리: render.ts), 아니면 곁의 아무나
  const n = c.find((x) => x === G.sel) || facingUnit(c) || c[0];
  G.sel = n;
  if (n.jailedUntil && n.jailedUntil > G.mins) {
    n.met = true;
    if (mysteryTalk(n)) return;
    say(n, '“초소 철창 안에서는 아무것도 할 수 없다.”');
    return;
  }
  if (n.fugitive && !n.asked) {
    fugitiveMeet(n);
    return;
  }
  if (ch3Talk(n)) return; // 프롤로그 3장 교실 (철의 기사, 친구, 반 아이들)
  // 현자 살해 사건(4단계 대면)
  if (mysteryTalk(n)) return;
  // 길 위 외지인 방문객 (행상인 수레 · 다친 사냥꾼/여행자)
  if (n.roadRole && openRoadVisitorMenu(n)) return;
  if (chaseTalk(n)) return; // 프롤로그 4장 밤 추격 중 (경비병에게 도움 청하기)
  if (hidingTalk(n)) return; // 프롤로그 6장 숨어 지내는 중 (부모, 눈을 피하는 마을 사람)
  const reportableSecrets =
    n.job === '경비대장' && !pMonster()
      ? G.secrets.filter((s) => s.status === 'hidden' && s.clues.includes('witness'))
      : [];
  const reportOpts: ChoiceOption[] = reportableSecrets.map((s) => ({
    label: `${secretHouseLabel(B[s.houseIdx])}의 비밀 은닉을 고발한다 (+${s.kind === 'twistedKin' ? 45 : 30}닢)`,
    fn: () => { reportSecretToCaptain(s); },
  }));
  if (n.job === '경비대장' && P.mat && P.stage < 2 && !P.fugitive) {
    n.met = true;
    const ok = ['war', 'sell', 'rare'].includes(P.matKind ?? '');
    choose(`“2단계? 연방 기관에서만 가르친다. 중앙주까지 가서 2년이다. 학비를 내든가, 쓸 만한 재질이면 복무 계약을 하든가.”`, [
      ...reportOpts,
      ...mysteryOptions(n),
      {
        label: '학비를 내고 간다 (3000닢, 2년)',
        disabled: G.money < 3000,
        fn: () => {
          G.money -= 3000;
          twoYears('paid');
        },
      },
      { label: P.age < 20 ? '복무 계약은 스무 살부터 맺을 수 있다' : ok ? '헌터 복무 계약으로 간다 (2년)' : '복무 계약은 쓸 만한 재질만 받는다', disabled: !ok || P.age < 20, fn: () => twoYears('contract') },
      { label: '그만둔다', fn: () => {} },
    ], n);
    return;
  }
  const wantedTradeRefusal = (npc: Npc): boolean => {
    if ((P.wantedLevel ?? 0) < 2 || pMonster()) return false;
    if (npc.job === '무역주 상인' && G.smuggleFavor > 0) return false;
    log(`${who(npc)}: “지명수배범과는 거래 못 해. 당장 비켜!”`);
    say(npc, '“지명수배범과는 거래 못 해. 당장 비켜!”');
    return true;
  };
  if (atCounter(n)) {
    if (wantedTradeRefusal(n)) return;
    // 영업시간에 깨어 있는 잡화점 식구: 씨앗을 팔고 작물·물건을 사들인다 (village/shops.ts atCounter)
    n.met = true;
    storeMenu(n);
    return;
  }
  if (n.job === '상인' && n.key === 'sell') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    shop(n, false);
    return;
  }
  if (n.job === '무역주 상인' && n.key === 'cvt') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    shop(n, true);
    return;
  }
  if ((n.job === '제빵사' || n.job === '여관 주인' || n.job === '조리사') && n.key !== 'sleep') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    const reopenInn = () => {
      const breadStock = villageGoodStock('bread', [innH, n.home]).total;
      const stewStock = villageGoodStock('stew', [innH, n.home]).total;
      const urgent = G.crisis?.kind === 'bear' ? ' 곰 때문에 고기 구하기가 하늘의 별 따기야.' : '';
      choose(`“갓 구운 빵이나 따뜻한 식사가 필요해?${urgent}” (가진 돈 ${G.money}닢)`, [
        {
          label: `빵 1덩이 사기 (${GOODS.bread.price}닢, 재고 ${breadStock}, 가진 것 ${countItem(P.inv, 'bread')})`,
          disabled: G.money < GOODS.bread.price || breadStock <= 0,
          fn: () => {
            const res = buyVillageOrCaravanGood('bread', false, [innH, n.home]);
            if (res.ok) log(`빵 1덩이를 ${GOODS.bread.price}닢에 사서 소지품에 넣었다.`);
          },
        },
        {
          label: `따뜻한 식사 1그릇 사기 (${GOODS.stew.price}닢, 재고 ${stewStock}, 가진 것 ${countItem(P.inv, 'stew')})`,
          disabled: G.money < GOODS.stew.price || stewStock <= 0,
          fn: () => {
            const res = buyVillageOrCaravanGood('stew', false, [innH, n.home]);
            if (res.ok) log(`따뜻한 식사 1그릇을 ${GOODS.stew.price}닢에 사서 소지품에 넣었다.`);
          },
        },
        {
          label: '요즘 마을 돌아가는 일을 묻는다',
          fn: () => say(n, villageBriefingText('inn')),
        },
        ...deliveryOptions(n, ['meat', 'flour', 'egg', 'milk'], reopenInn),
        ...mysteryOptions(n),
        ...(activeSecrets().length > 0 && !pMonster()
          ? [
              {
                label: '여관의 수상한 소문을 엿듣는다',
                fn: () => {
                  const res = eavesdropInnRumors();
                  choose(res.text, [{ label: '알아둔다', fn: () => {} }], n);
                },
              },
            ]
          : []),
        { label: '그냥 이야기한다', fn: () => {
          const l = talkLine(n);
          if (l) {
            log(`${n.name}: “${l}”`);
            say(n, `“${l}”`);
          }
        } },
      ], n);
    };
    reopenInn();
    return;
  }
  if (n.job === '낚시꾼' && n.key !== 'sleep') {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    fisherShop(n);
    return;
  }
  if ((n.job === '대장장이' || n.job === '재봉사') && n.key !== 'sleep') {
    if (wantedTradeRefusal(n)) return;
    const wants = n.job === '대장장이' ? ['hide', 'tool'] : ['hide', 'wool'];
    const deliv = deliveryOptions(n, wants);
    const curLock = P.home?.lock ?? 0;
    const lockOpts: ChoiceOption[] =
      n.job === '대장장이' && !pMonster()
        ? [
            ...(P.home && curLock < 1
              ? [
                  {
                    label: `나무 빗장을 산다 (${LOCK_PRICES[1]}닢)`,
                    disabled: G.money < LOCK_PRICES[1],
                    fn: () => {
                      buyLock(n, 1);
                    },
                  },
                ]
              : []),
            ...(P.home && curLock < 2
              ? [
                  {
                    label: `쇠 자물쇠를 산다 (${LOCK_PRICES[2]}닢)`,
                    disabled: G.money < LOCK_PRICES[2],
                    fn: () => {
                      buyLock(n, 2);
                    },
                  },
                ]
              : []),
            {
              label: `자물쇠 따개를 산다 (${LOCKPICK_PRICE}닢, 보유 ${countItem(P.inv, 'lockpick')}개)`,
              disabled: G.money < LOCKPICK_PRICE,
              fn: () => {
                buyLockpick(n);
              },
            },
          ]
        : [];
    if (deliv.length || lockOpts.length) {
      n.met = true;
      const l = talkLine(n) ?? (lockOpts.length ? '자물쇠나 따개가 필요해?' : '재료가 마침 필요했어.');
      choose(`“${l}” (가진 돈 ${G.money}닢)`, [
        ...deliv,
        ...lockOpts,
        ...mysteryOptions(n),
        { label: '다른 이야기를 한다', fn: () => openNormalTalk(n, reportOpts) },
        { label: '길을 묻는다', fn: () => askWay(n) },
        { label: '그만 간다', fn: () => {} },
      ], n);
      return;
    }
  }
  if (n.job === '숲 사냥꾼' && countItem(P.inv, 'bow') === 0 && !pMonster()) {
    if (wantedTradeRefusal(n)) return;
    n.met = true;
    const l = talkLine(n);
    choose(`“${l ?? '숲 가장자리 짐승은 내가 쫓아.'}” (가진 돈 ${G.money}닢)`, [
      {
        label: '사냥활 한 자루를 맞춘다 (35닢)',
        disabled: G.money < 35,
        fn: () => {
          ensureHouseFields(n.home);
          G.money -= 35;
          n.home.money += 35;
          n.home.dailyEarned = (n.home.dailyEarned ?? 0) + 35;
          addItem(P.inv, 'bow');
          log(`${J(n.name, '에게서', '에게서')} 사냥활을 35닢에 구했다. 전투에서 [활 쏘기](사거리 4)를 쓸 수 있다.`);
        },
      },
      { label: '길을 묻는다', fn: () => askWay(n) },
      { label: '그만 간다', fn: () => {} },
    ], n);
    return;
  }
  if (n.job === '헌터' && n.key === 'hunt' && !pMonster() && !n.joinAsked) {
    n.joinAsked = true;
    n.met = true;
    choose(`“황무지에 따라올 거면 네 목은 네가 챙겨. 핵은 꺼낸 놈 몸이고.”`, [
      {
        label: '사냥에 따라간다',
        fn: () => {
          addBond(n, 5);
          for (const [dx, dy] of D8) {
            if (epass(n.x + dx, n.y + dy)) {
              P.x = n.x + dx;
              P.y = n.y + dy;
              break;
            }
          }
          log(`${J(n.name, '을', '를')} 따라 황무지 깊이 들어간다. 바위 뒤에서 무언가 움직인다.`);
          maybeEncounter(true);
        },
      },
      {
        label: '그냥 말만 건다',
        fn: () => {
          const l = talkLine(n);
          if (l) {
            log(`${n.name}: “${l}”`);
            say(n, `“${l}”`);
          }
        },
      },
    ], n);
    return;
  }
  // 비밀을 퍼뜨린 뒤 처음 마주치면 그 장면부터 (village/innerLayers.ts)
  if (playBetrayScene(n)) {
    step();
    return;
  }
  // 그냥 대화
  openNormalTalk(n, reportOpts);
}

export const LOCKPICK_PRICE = 15;

/** 대장장이에게 남의 집 잠긴 금고·궤짝을 따는 자물쇠 따개를 산다 */
export function buyLockpick(smith: Npc): boolean {
  if (G.money < LOCKPICK_PRICE) return false;
  ensureHouseFields(smith.home);
  G.money -= LOCKPICK_PRICE;
  smith.home.money += LOCKPICK_PRICE;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + LOCKPICK_PRICE;
  addItem(P.inv, 'lockpick', 1);
  log(`대장장이에게 자물쇠 따개를 ${LOCKPICK_PRICE}닢에 맞췄다.`);
  return true;
}

/** 대장장이에게 주인공 집 자물쇠를 산다 (1 나무 빗장, 2 쇠 자물쇠) */
export function buyLock(smith: Npc, level: 1 | 2): boolean {
  if (!P.home) return false;
  const cur = P.home.lock ?? 0;
  if (cur >= level) return false;
  const price = LOCK_PRICES[level];
  if (G.money < price) return false;
  ensureHouseFields(smith.home);
  G.money -= price;
  smith.home.money += price;
  smith.home.dailyEarned = (smith.home.dailyEarned ?? 0) + price;
  P.home.lock = level;
  log(level === 2 ? `대장장이에게 쇠 자물쇠를 ${price}닢에 맞춰 집 궤짝에 채웠다.` : `대장장이에게 나무 빗장을 ${price}닢에 맞춰 집 궤짝에 달았다.`);
  return true;
}

function openNormalTalk(n: Npc, reportOpts: ChoiceOption[]) {
  const line = talkLine(n);
  if (line === null) {
    log(n.key === 'sleep' ? `${who(n)}: 잠든 숨소리만 들린다.` : `${who(n)}: 빛 속에서 대답이 없다. 몸을 바꾸는 중이다.`);
    step();
    return;
  }
  n.met = true;
  if (P.bondTalk[n.id] !== dayOf()) {
    // 하루에 한 번만 인연이 쌓인다
    P.bondTalk[n.id] = dayOf();
    addBond(n, 2);
  }
  log(`${n.name}: “${line}”`);
  const sharedHint = n.life?.sharedPartner ? `${J(n.life.sharedPartner, '과', '와')} 겪은 일` : '요즘 마을 일';
  const canDonateMat =
    G.artisanMood?.phase === 'need' &&
    G.artisanMood.specialType === 'matPart' &&
    !G.artisanMood.specialDone &&
    n.mat === G.artisanMood.specialMat &&
    n.id !== G.artisanMood.npcId &&
    n.job !== '아이' &&
    intactLimbsOf(n).length > 0 &&
    !pMonster();
  const partPrice = matPartPrice(n.mat);
  const donorOpts: ChoiceOption[] = canDonateMat
    ? [
        {
          label: `${n.mat} 재질(무작위 팔다리 1곳)을 돈으로 산다 (${partPrice}닢)`,
          disabled: G.money < partPrice,
          fn: () => { takeMatPartFromNpc(n, partPrice); },
        },
        {
          label: `인연으로 ${n.mat} 부위 1곳을 부탁한다 (${(n.bond ?? 0) >= 45 ? '수락 가능' : '호감 45 이상 필요'})`,
          disabled: (n.bond ?? 0) < 45,
          fn: () => { takeMatPartFromNpc(n, 0); },
        },
      ]
    : [];
  const inInn = bidA[I(P.x, P.y)] === B.indexOf(innH) || bidA[I(n.x, n.y)] === B.indexOf(innH);
  const innRumorOpts: ChoiceOption[] =
    inInn && activeSecrets().length > 0 && !pMonster()
      ? [
          {
            label: '여관 손님들의 수상한 수군거림을 엿듣는다',
            fn: () => {
              const res = eavesdropInnRumors();
              choose(res.text, [{ label: '단서를 기억해 둔다', fn: () => {} }], n);
            },
          },
        ]
      : [];
  const houseSecret = n.home && n.home !== P.home && !pMonster() ? secretForHouse(n.home) : undefined;
  const traceOnly = !!houseSecret && houseSecret.traceHint && !houseSecret.clues.includes('inn') && !houseSecret.clues.includes('witness');
  const aloneForSecret = !traceOnly || !G.npcs.some((o) => o !== n && o.key !== 'sleep' && cheb(o, P) <= 5);
  const secretOpts: ChoiceOption[] = houseSecret
    ? [
        !houseSecret.clues.includes('witness')
          ? {
              label: traceOnly
                ? aloneForSecret
                  ? '외곽 헛간에서 본 피 묻은 고기 보자기 흔적을 추궁한다'
                  : '외곽 헛간 흔적을 추궁한다 (둘만 있을 때 가능)'
                : houseSecret.clues.includes('inn')
                  ? '여관에서 들은 수상한 소문을 캐묻는다'
                  : '집 안팎의 수상한 흔적을 캐묻는다',
              disabled: !aloneForSecret,
              fn: () => {
                const intro = inspectSecretAtHouse(houseSecret);
                openSecretResolutionMenu(n, houseSecret, intro);
              },
            }
          : {
              label: '은닉한 비밀을 두고 담판을 짓는다',
              fn: () => { openSecretResolutionMenu(n, houseSecret); },
            },
      ]
    : [];
  choose(`“${line}”`, [
    ...reportOpts,
    ...mysteryOptions(n),
    ...donorOpts,
    ...innRumorOpts,
    ...secretOpts,
    { label: '길을 묻는다', fn: () => askWay(n) },
    ...(canComfortToday(n) && !pMonster() ? [{ label: '위로한다', fn: () => openComfortMenu(n) }] : []),
    ...(() => {
      const ls = pMonster() ? { next: 0, ok: false } : layerState(n);
      return ls.next ? [{ label: ls.ok ? '속사정을 듣는다' : `속사정을 듣는다 (${ls.reason})`, disabled: !ls.ok, fn: () => revealNextLayer(n) }] : [];
    })(),
    ...(canGiftToday(n) && giftableItems().length && !pMonster() ? [{ label: '선물한다', fn: () => openGiftMenu(n) }] : []),
    ...(canPointKeepsake(n) && !pMonster() ? [{ label: '그거, 내가 준 거지?', fn: () => choose(`“${pointKeepsake(n)}”`, [{ label: '웃고 만다', fn: () => {} }], n) }] : []),
    ...(canAskTaste(n) && !pMonster() ? [{ label: '식구 입맛을 묻는다', fn: () => {
      const hint = tasteHintFrom(n);
      if (hint) choose(`“${hint}”`, [{ label: '기억해 둔다', fn: () => {} }], n);
    } }] : []),
    ...((n.bond ?? 0) >= 20 && !pMonster() ? [{ label: '속내를 나눈다', fn: () => heartTalk(n, sharedHint) }] : []),
    { label: '그만 간다', fn: () => {} },
  ], n);
  // 굶거나 겨울 보온석 값을 못 낸 집 사람이면 돈·식량·보온석 대납으로 도울지 묻는다
  if (n.home && !n.home.visitor && n.home !== P.home && (n.home.hunger >= 2 || n.home.noStone)) {
    const helpOpts: ChoiceOption[] = [];
    // 먹을 것 건네기는 [선물한다]와 같은 규칙이다 (굶는 집이면 형편 몫이 크게 붙는다. village/gifts.ts)
    if (n.home.hunger >= 1 && canGiftToday(n) && giftableItems().some(isFoodItem)) {
      helpOpts.push({ label: '먹을 것을 건넨다', fn: () => openGiftMenu(n, true) });
    }
    if (n.home.noStone) {
      helpOpts.push({
        label: `보온석 값 대신 내주기 (${G.stonePrice}닢 · 호감 +12)`,
        disabled: G.money < G.stonePrice,
        fn: () => {
          G.money -= G.stonePrice;
          n.home.noStone = false;
          n.home.coldNights = 0;
          for (const m of family(n.home)) addBond(m, 12);
          recordPlayerBond(n, '겨울 보온석 값을 대신 내주어 밤추위를 넘기게 해 주었다.', undefined, true);
          setCallback(n, 'coldHelp');
          log(`${J(n.name, '네', '네')} 겨울 보온석 값 ${G.stonePrice}닢을 대신 치러 주었다.`);
          rumorOf('playerPaidStone', { player: P.name, who: n.name });
        },
      });
    }
    if (n.home.hunger >= 2) {
      helpOpts.push({
        label: '20닢을 쥐여준다',
        disabled: G.money < 20,
        fn: () => {
          G.money -= 20;
          n.home.money += 20;
          for (const m of family(n.home)) addBond(m, 15);
          recordPlayerBond(n, '굶던 날 주인공에게 20닢을 도움받아 급한 불을 껐다.', undefined, true);
          setCallback(n, 'moneyHelp');
          log(`${J(n.name, '이', '가')} 한참 말이 없다가 고개를 숙인다. 이제 장터에서 곡식을 살 수 있을 것이다.`);
          rumorOf('playerGaveMoney', { player: P.name, who: n.name });
        },
      });
    }
    helpOpts.push({ label: '그냥 간다', fn: () => {} });
    const why = n.home.hunger >= 2 && n.home.noStone ? '며칠째 굶고 있고 돌 값도 못 냈다.' : n.home.noStone ? '겨울 보온석 값을 못 내 추위에 떨고 있다.' : '며칠째 굶고 있다.';
    choose(`${n.name}의 집은 ${why}`, helpOpts, n);
  } else if (n.home === P.home && P.home.hunger >= 1 && G.money >= 10) {
    choose('우리 집 형편이 좋지 않다.', [
      {
        label: '가진 돈을 보탠다 (모두)',
        fn: () => {
          P.home.money += G.money;
          G.money = 0;
          for (const m of family(P.home)) addBond(m, 10);
          log('식구가 돈을 받아 말없이 화로 옆에 둔다. 이제 장터에서 곡식을 살 수 있을 것이다.');
        },
      },
      { label: '그냥 둔다', fn: () => {} },
    ], P);
  }
  step();
}

/** 가진 물건 가운데 하나를 골라 선물한다 (규칙: village/gifts.ts). foodOnly = 굶는 집 도움 메뉴에서 열었다 */
function openGiftMenu(n: Npc, foodOnly = false) {
  const known = P.knownTastes?.[n.id];
  const mark = (id: string) =>
    known?.loved === id ? ' · 아주 좋아함' : known?.liked.includes(id) ? ' · 좋아함' : known?.disliked.includes(id) ? ' · 싫어함' : '';
  const items = giftableItems().filter((id) => !foodOnly || isFoodItem(id));
  choose(
    `${n.name}에게 무엇을 건넬까.`,
    [
      ...items.map((id) => ({
        label: `${itemName(id)} (가진 것 ${countItem(P.inv, id)})${mark(id)}`,
        fn: () => {
          const line = giveGift(n, id);
          if (line) choose(`“${line}”`, [{ label: '고개를 끄덕인다', fn: () => {} }], n);
        },
      })),
      { label: '그만둔다', fn: () => {} },
    ],
    n,
  );
}

/** 트라우마가 쌓인 사람을 위로하는 방법 고르기 (규칙: village/comfort.ts) */
function openComfortMenu(n: Npc) {
  const ways = comfortWays(n);
  choose(
    `${J(n.name, '이', '가')} 요즘 많이 지쳐 보인다. 어떻게 곁에 있어 줄까.`,
    [
      ...ways.map((w) => ({
        label: w.label,
        disabled: w.disabled,
        fn: () => {
          const r = comfort(n, w.way);
          log(r.text);
        },
      })),
      { label: '그만둔다', fn: () => {} },
    ],
    n,
  );
}

/** 친밀도에 따른 속내·다툼·화해·고백 장면 */
function heartTalk(n: Npc, sharedHint: string) {
  const rom = n.life?.romance;
  const blockedOther = !!rom?.partnerId && rom.partnerId > 0;
  const eligible = !n.outsider && n.job !== '영주' && n.job !== '아이' && !blockedOther;

  // 1) 고백 순간: 이미 호감이 쌓였고 다른 연인이 없을 때
  if (eligible && !n.romanceDone && (n.bond ?? 0) >= 60 && (!P.partnerId || P.partnerId === n.id)) {
    const past = n.life?.events.find((e) => e.tag === 'player')?.text ?? '같이 버텨 온 지난 며칠';
    choose(
      `${J(n.name, '이', '가')} 한동안 말없이 등잔불 쪽을 보더니 입을 연다. “${past}… 그때부터 네가 유독 눈에 밟혔어. 이 험한 주에서 나랑 같이 버텨 보지 않을래?”`,
      [
        {
          label: '마음을 받아들이고 함께한다',
          fn: () => {
            n.romanceDone = true;
            P.partnerId = n.id;
            P.romanceStage = '연인';
            addBond(n, 20);
            recordPlayerBond(n, `${past} 끝에 ${P.name}에게 진심을 전하고 연인이 되었다.`, '연인');
            log(`${J(n.name, '과', '와')} 마음을 확인했다. 이제 서로의 가장 가까운 사람이 되었다.`);
            rumor(`${n.name}하고 ${J(P.name, '이', '가')} 요새 늘 붙어 다닌다던데.`);
          },
        },
        {
          label: '지금은 동료로 남고 싶다고 말한다',
          fn: () => {
            n.romanceDone = true;
            addBond(n, -5);
            recordPlayerBond(n, `${P.name}에게 마음을 전했지만 서로를 위해 거리를 두기로 했다.`, '없음');
            log(`${J(n.name, '이', '가')} 잠깐 고개를 끄덕이더니 작게 웃어 보인다. “알겠어. 그래도 이웃으론 남는 거지.”`);
          },
        },
      ],
      n,
    );
    return;
  }

  // 2) 다툼과 화해 순간: 호감이 35 이상 쌓였을 때 한 번 감정이 부딪힌다
  if (eligible && !n.romanceDone && (n.bond ?? 0) >= 35 && (!rom || rom.stage === '없음') && !P.partnerId) {
    choose(
      `${J(n.name, '이', '가')} 낮게 한숨을 내쉰다. “${sharedHint} 때문에 나도 예민했어. 네가 요즘 너무 위험한 일에만 뛰어드는 것 같아서 자꾸 화가 난다.”`,
      [
        {
          label: '내 걱정을 해 준 거란 걸 안다고 답한다',
          fn: () => {
            addBond(n, 15);
            if (!P.partnerId) P.romanceStage = '호감';
            recordPlayerBond(n, `위험한 일로 다투었지만, 서로 걱정하는 마음을 확인하고 화해했다.`, '호감');
            log(`${J(n.name, '과', '와')} 서운했던 감정을 풀고 한층 가까워졌다.`);
          },
        },
        {
          label: '내 방식대로 살 뿐이라며 돌아선다',
          fn: () => {
            addBond(n, -5);
            recordPlayerBond(n, `서로 고집을 꺾지 못해 말다툼 끝에 돌아섰다.`);
            log(`${J(n.name, '은', '는')} 입을 다문 채 한동안 자리를 떠나지 않았다.`);
          },
        },
      ],
      n,
    );
    return;
  }

  // 3) 평소 깊은 속내 한 마디
  const deep = n.life?.backstory || `${J(n.name, '은', '는')} 요즘 마을 사정 때문에 걱정이 많아 보인다.`;
  say(n, `${deep}\n\n“그래도 네가 말을 건네 주니 마음이 조금 놓인다.”`);
}

/** 두 칸 안의 적에게 사흘 이슬을 뿌린다 (오래 잠든다) */
export function throwDew() {
  if (G.dead || G.paused || G.monthRun || P.gone) return;
  if (G.pdew <= 0) {
    log('사흘 이슬이 없다. 희귀 유물이라 무역주 상단이 올 때나 살 수 있다.');
    return;
  }
  const f = G.foes.filter((f) => !f.follow && !f.nameless && cheb(f, P) <= 2).sort((a, b) => cheb(a, P) - cheb(b, P))[0];
  if (!f) {
    log('이슬을 뿌릴 상대가 가까이 없다. 두 칸 안이어야 한다.');
    return;
  }
  G.pdew--;
  f.sleep = 300;
  f.provoked = true;
  playSfx('relic_use');
  log(`사흘 이슬을 뿌렸다. ${J(f.name, '이', '가')} 비틀거리다 쓰러져 잠든다. 잠든 몸은 칼이 두 배로 든다.`);
  step();
}

/**
 * 플레이어가 먼저 때린다 → 전투 (이유: 선제공격).
 * 상대가 플레이어를 못 보고 있었으면(등 뒤, 잠듦) 기습이 되어 첫 라운드를 쉰다 (combat.ts).
 * 마을 사람을 때리면 그 식구들이 기억하고, 경비가 끼어든다.
 */
export function playerAttack(u: Unit) {
  if (!isFoeUnit(u)) {
    for (const m of family(u.home)) addBond(m, -20);
    P.offenses++;
    rumor(`${J(P.name, '이', '가')} ${u.name}에게 덤벼들었대.`);
  }
  startCombat([u], '선제공격');
}

/**
 * "공격" 버튼 (F): 곁(1칸)에 있는 상대를 먼저 때린다.
 * 지도에서 고른 상대가 곁에 있으면 그 상대, 아니면 곁의 짐승·뒤틀린 자.
 * 마을 사람은 지도에서 골라야 하고, 한 번 더 묻는다.
 */
export function attackCommand() {
  if (CB || G.dead || G.paused || G.monthRun || P.gone) return;
  const near = (u: Unit) => cheb(u, P) <= 1;
  const sel = G.sel && near(G.sel) ? G.sel : null;
  const facedFoe = facingUnit(G.foes.filter((f) => !f.hidden && !f.follow && !(f.nameless && pMonster())));
  const target = sel ?? facedFoe ?? G.foes.find((f) => near(f) && !f.follow && !(f.nameless && pMonster()));
  if (!target) {
    log('곁에 때릴 상대가 없다. 마을 사람을 때리려면 먼저 지도에서 그 사람을 누른다.');
    return;
  }
  if (!isFoeUnit(target) && attitudeOf(target) !== '적대') {
    choose(`${who(target)}에게 정말 덤벼들까. 마을 사람을 때리면 경비가 끼어들고, 그 식구들이 너를 기억한다.`, [
      { label: '덤벼든다', fn: () => playerAttack(target) },
      { label: '그만둔다', fn: () => {} },
    ], P);
    return;
  }
  playerAttack(target);
}
