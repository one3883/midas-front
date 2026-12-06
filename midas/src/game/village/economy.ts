// 마을 경제와 형편에서 터지는 사건.
//
// 매일 밤 21시 settle(): 집집마다 품삯을 벌고, 밥을 먹고, 보온석을 산다.
// 돈이 모자라면 굶고(hunger), 굶은 집은 밤 23시 desperate()에서 몸을 팔거나 도둑질한다.
// 몸을 바꾸다 실수하면 뒤틀린다 → twistNpc(). "형편 → 사건"이 살아있는 마을의 핵심이다.

import { J } from '../core/korean';
import { R, chance, rpick } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Building, Foe, Npc, Plan } from '../core/types';
import { B, I, bidA, houses, indoor, innH } from '../map/map';
import { bfs, cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { lostParts } from '../units/body';
import { EARTH, FIGHTERS, MAT_COLOR, SELLABLE, addTrauma, family, npcDie, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import {
  addHouseLog,
  addNpcLog,
  addStock,
  arrivedAtHouse,
  dailyMealsOf,
  ensureHouseFields,
  pantryMealsOf,
  stepTowardHouseDoor,
} from './farmEconomy';
import { recordMutualAction, transferLifeToTwisted } from './lifeStories';
import { copingOf, traumaBand } from '../units/coping';
import { eatDinnerWithGifts } from './gifts';
import { noteRecent } from './recent';
import { rumor } from './rumor';
import { createSecret } from './secrets';
import { CROPS } from '../map/crops';

/** 하루 결산 (21시). 헌터 핵 정산 → 곳간 실제 식량으로 저녁 식사 → 겨울 보온석 지출 및 관리인 수금 */
export function settle() {
  const stoneKeeper = G.npcs.find((n) => n.job === '보온석 관리인' && !n.fugitive && !n.jailedUntil && !n.transforming);
  for (const h of houses) {
    ensureHouseFields(h);
    const fam = family(h);
    if (!fam.length) continue;
    for (const n of fam) {
      // 헌터가 모은 핵은 집 돈이 된다
      if (n.knots > 0) {
        h.money += 150 * n.knots;
        n.knots = 0;
      }
    }

    // 21시 저녁 식사: 냥이 아니라 곳간의 실제 작물·식품을 꺼내 먹는다
    eatDinnerWithGifts(h); // 주인공이 준 것이 식탁에 오르면 식구 마음이 풀린다 (village/gifts.ts)

    if (seasonOf(dayOf()) !== '겨울') {
      // 보온석은 겨울밤에만 산다 (하루 안의 혹한은 없다)
      h.noStone = false;
      h.coldNights = 0;
    } else if (h.money >= G.stonePrice) {
      h.money -= G.stonePrice;
      h.dailySpent = (h.dailySpent ?? 0) + G.stonePrice;
      if (stoneKeeper && h !== stoneKeeper.home) {
        // 보온석 대금 중 1냥은 관리·배달 수수료로 관리인 집(장터 집)에, 나머지는 무역주 원가로 지출
        stoneKeeper.home.money += 1;
        stoneKeeper.home.dailyEarned = (stoneKeeper.home.dailyEarned ?? 0) + 1;
        stoneKeeper.dailyPay = (stoneKeeper.dailyPay ?? 0) + 1;
        G.econStats.servicePaid += 1;
        addHouseLog(stoneKeeper.home, `${stoneKeeper.name}: 보온석 배달 수수료 +1냥`);
      }
      h.noStone = false;
      h.coldNights = 0;
    } else {
      h.noStone = true;
      h.coldNights = (h.coldNights || 0) + 1;
    }

    // 굶주림·겨울 보온석 체납은 식구의 트라우마를 쌓고, 넉넉하고 따뜻하면 조금씩 누그러진다
    for (const m of fam) {
      if (h.hunger >= 2) addTrauma(m, 8, 'hunger');
      if (h.noStone) addTrauma(m, 10, 'cold');
      if (h.hunger === 0 && !h.noStone) addTrauma(m, -5);
    }

    // 일에 파묻혀 버티는 사람(트라우마 75 이상)은 식구 얼굴을 안 본다. 이레에 한 번 식구가 서운해한다
    if (dayOf() % 7 === 0) {
      for (const m of fam) {
        if (copingOf(m) !== '일에 몰두' || traumaBand(m) < 2 || !m.life) continue;
        const kin = fam.find((k) => k !== m && k.life && k.job !== '아이');
        if (!kin) continue;
        recordMutualAction(m, kin, {
          aText: `괴로움을 잊으려 일에만 매달리다 ${kin.name}의 얼굴을 며칠째 제대로 보지 못했다.`,
          bText: `${J(m.name, '이', '가')} 요즘 집에 붙어 있질 않는다. 일만 하다 쓰러질 것 같다.`,
          tag: 'overwork',
          deltaA: -2,
          deltaB: -5,
        });
      }
    }
  }
}

/** "알릭네" 처럼 집을 부르는 이름 */
export const houseName = (h: Building) => {
  const f = family(h);
  const a = f.find((n) => n.job !== '아이') || f[0];
  return a ? `${a.name}네` : h.lastName || '그';
};

/** 집 형편을 말로 */
export const means = (h: Building | null | undefined) => {
  if (!h || h.visitor) return '';
  const need = dailyMealsOf(h);
  const meals = pantryMealsOf(h);
  const days = need > 0 ? Math.floor((meals / need) * 10) / 10 : 0;
  const base =
    h.hunger >= 3 ? '며칠째 굶고 있다'
    : h.hunger >= 1 ? '끼니를 거른다'
    : h.noStone ? '보온석 값을 못 냈다'
    : h.money >= 40 ? '넉넉하다'
    : h.money >= 12 ? '그럭저럭 산다'
    : '빠듯하다';
  return need > 0 ? `${base} (식량 약 ${days}일분)` : base;
};

/**
 * 굶는 집의 어른이 무슨 수를 쓴다 (23시).
 * - 토석 재질: 손을 돌로 굳혀 강꾼이 된다
 * - 팔 수 있는 재질: 팔을 굳혀 잘라 판다
 * - 그 밖: 도둑질
 * force = 사흘째 밤에 한 번은 반드시 일어나게 한다 (첫 사건 보장)
 */
export function desperate(force: boolean, reserved?: Npc) {
  const candidates = (h: Building) =>
    family(h).filter(
      (n) =>
        n !== reserved &&
        n.job !== '아이' &&
        n.job !== '강꾼' &&
        n !== G.culprit &&
        !lostParts(n.body).length &&
        !n.fugitive &&
        n.key !== 'jail' &&
        !n.theft &&
        !n.carry,
    );
  let cands = houses.filter((h) => h.hunger >= 2 && h.money < 6 && candidates(h).length);
  if (force && !cands.length)
    cands = houses
      .filter((h) => h !== P.home && candidates(h).some((n) => n.job !== '경비병'))
      .sort((a, b) => a.money - b.money)
      .slice(0, 1);
  for (const h of cands) {
    const adults = candidates(h);
    // 식구를 지키려는 의리와 자기 생계 위기감이 큰 어른이 나선다
    const a = adults.sort((x, y) => y.tr.의리 + y.tr.자기보호 - (x.tr.의리 + x.tr.자기보호))[0];
    if (!force && !chance(0.35 + (a.tr.의리 + a.tr.자기보호) / 400)) continue;
    const m = a.mat;
    const isEarth = EARTH.includes(m);
    const isSell = SELLABLE.includes(m);
    if (!isEarth && !isSell) {
      steal(a);
      continue;
    }
    if (!indoor(a.x, a.y)) continue;
    // 40분 동안 변환한다 (빛이 창틈으로 샌다). 결과는 finishTransform에서
    a.transforming = { until: G.mins + 40, fail: force ? chance(0.5) : chance(0.15), isEarth };
    glowers.push({ n: a, c: MAT_COLOR[m] || [200, 200, 200], until: G.mins + 40 });
    log(`한밤중, ${houseName(h)} 집 창틈으로 ${m} 빛이 샌다. 누군가 몸을 바꾸고 있다.`);
  }
}

/** 변환이 끝났다: 성공하면 강꾼이 되거나 팔을 팔고, 실패하면 뒤틀린다 */
export function finishTransform(a: Npc) {
  const tf = a.transforming!;
  a.transforming = null;
  if (!G.npcs.includes(a)) return;
  if (tf.fail) {
    twistNpc(a);
    return;
  }
  a.body.왼팔.hp = 0;
  if (tf.isEarth) {
    a.job = '강꾼';
    log(`날이 밝기 전, ${J(a.name, '이', '가')} 왼손을 오므린 채 돌로 굳혔다는 말이 돈다. 이제 강꾼이다.`);
    rumor(`${J(a.name, '이', '가')} 손을 돌로 굳혔어. 강꾼 품삯이 좋거든. 그 손은 다시 안 돌아와.`);
  } else {
    a.home.money += 40;
    log(`${J(a.name, '이', '가')} ${J(a.mat, '으로', '로')} 굳힌 왼팔을 잘라 상인에게 넘겼다는 말이 돈다. 40냥.`);
    rumor(`${J(a.name, '이', '가')} 팔을 팔았대. ${a.mat} 팔은 무역주에서 쓸 데가 있다나.`);
  }
}

/** 남의 집 곡식을 훔치러 출발한다 (밤 23시). 실제로 남의 곳간까지 걸어가 훔친 뒤 자루를 들고 집으로 돌아온다 */
function steal(a: Npc) {
  if (a.theft || a.carry) return;
  ensureHouseFields(a.home);
  const withFood = houses.filter((h) => h !== a.home && family(h).length && (pantryMealsOf(h) > 0 || Object.values(h.forSale ?? {}).some((q) => q > 0)));
  const v = rpick(withFood.length ? withFood : houses.filter((h) => h !== a.home && family(h).length));
  if (!v) return;
  a.theft = { victimIdx: B.indexOf(v), phase: 'go', startedAt: G.mins };
  a.path = [];
}

function refundStolen(n: Npc, v: Building | undefined) {
  const th = n.theft;
  if (!th || !v) return;
  ensureHouseFields(v);
  if (th.cropId && th.qty) addStock(v.pantry!, th.cropId, th.qty);
  else if (th.cash) v.money += th.cash;
}

function clearTheft(n: Npc, refundVictim = false) {
  if (refundVictim && n.theft) refundStolen(n, B[n.theft.victimIdx]);
  if (n.carry?.purpose === 'steal') n.carry = null;
  n.theft = null;
  n.path = [];
}

function catchThief(n: Npc, v: Building | undefined) {
  clearTheft(n, true);
  n.jailedUntil = G.mins + 1440 * 2;
  log(`밤사이 ${J(n.name, '이', '가')} 남의 집 곡식 자루를 들고 나오다 경비병에게 잡혔다.`);
  rumor(`${J(n.name, '이', '가')} 도둑질하다 잡혔대. 식구들이 굶는다더니.`);
  if (v) addHouseLog(v, `${n.name}이(가) 곡식을 훔치려다 경비병에게 잡혔다`);
}

/** 현재 도둑질 중일 때 따라야 할 일과 반환 */
export function theftPlanFor(n: Npc): Plan | null {
  const th = n.theft;
  if (!th) return null;
  const v = B[th.victimIdx];
  if (th.phase === 'go') {
    return { key: 'steal', label: `${v ? houseName(v) : '남의'} 집 곳간에 몰래 간다`, zone: 'to', to: v };
  }
  const c = th.cropId ? CROPS[th.cropId] : undefined;
  return {
    key: 'stealReturn',
    label: c ? `훔친 ${c.name} 자루를 들고 집으로 돌아간다` : '훔친 돈을 들고 집으로 돌아간다',
    zone: 'home',
  };
}

/** 곡식 도둑의 한 턴 이동·훔치기·귀가·적발 처리. 행동을 맡았으면 true */
export function stepTheft(n: Npc, stepTo: (npc: Npc, cell: number) => void): boolean {
  const th = n.theft;
  if (!th) return false;
  if (!G.npcs.includes(n) || n.fugitive || n.leaving || n.leavingWest || (n.jailedUntil && G.mins < n.jailedUntil)) {
    clearTheft(n, th.phase === 'return');
    return false;
  }
  const v = B[th.victimIdx];
  if (!v || (th.phase === 'go' && G.mins - th.startedAt > 360)) {
    clearTheft(n, th.phase === 'return');
    return false;
  }

  if (th.phase === 'go') {
    const insideVictim = indoor(n.x, n.y) && bidA[I(n.x, n.y)] === th.victimIdx;
    if (!insideVictim) {
      const spot = v.floors[0] ?? v.door;
      if (!n.path.length) n.path = bfs(n.x, n.y, spot[0], spot[1]) ?? bfs(n.x, n.y, v.door[0], v.door[1]) ?? [];
      if (n.path.length) {
        n.key = 'steal';
        n.label = `${houseName(v)} 집 곳간에 몰래 간다`;
        stepTo(n, n.path.shift()!);
        return true;
      }
      if (cheb(n, { x: v.door[0], y: v.door[1] }) > 1) {
        clearTheft(n);
        return false;
      }
    }

    ensureHouseFields(v);
    let movedCrop: { cropId: string; qty: number } | null = null;
    for (const store of [v.pantry!, v.forSale!]) {
      const entry = Object.entries(store).find(([id, q]) => q > 0 && CROPS[id]);
      if (!entry) continue;
      const [cropId, avail] = entry;
      const qty = Math.min(2, avail);
      store[cropId] -= qty;
      if (store[cropId] <= 0) delete store[cropId];
      movedCrop = { cropId, qty };
      break;
    }
    if (movedCrop) {
      th.cropId = movedCrop.cropId;
      th.qty = movedCrop.qty;
      n.carry = { cropId: movedCrop.cropId, qty: movedCrop.qty, purpose: 'steal', targetHouseIdx: B.indexOf(n.home) };
    } else if (v.money > 0) {
      const amt = Math.min(4, v.money);
      v.money -= amt;
      th.cash = amt;
    } else {
      clearTheft(n);
      return true;
    }
    th.phase = 'return';
    th.caught = chance(0.35);
    th.catchAfter = th.caught ? 1 + R(2) : undefined;
    n.key = 'stealReturn';
    n.label = movedCrop ? `훔친 ${CROPS[movedCrop.cropId]?.name ?? '곡식'} 자루를 들고 집으로 돌아간다` : '훔친 돈을 들고 집으로 돌아간다';
    n.path = [];
    return true;
  }

  if (th.caught && !indoor(n.x, n.y)) {
    th.catchAfter = (th.catchAfter ?? 0) - 1;
    const nearGuard = G.npcs.some((g) => g !== n && FIGHTERS.includes(g.job) && !g.jailedUntil && cheb(n, g) <= 6);
    if (nearGuard || th.catchAfter <= 0) {
      catchThief(n, v);
      return true;
    }
  }

  if (stepTowardHouseDoor(n, n.home, stepTo)) {
    if (th.caught) {
      catchThief(n, v);
      return true;
    }
    ensureHouseFields(n.home);
    if (th.cropId && th.qty) {
      addStock(n.home.pantry!, th.cropId, th.qty);
      const c = CROPS[th.cropId];
      addHouseLog(n.home, `${n.name}: 밤사이 ${c ? c.name : '곡식'} ${th.qty}${c ? c.unit : '개'}를 가져옴`);
      addNpcLog(n, `밤사이 ${houseName(v)} 집에서 ${c ? c.name : '곡식'} ${th.qty}${c ? c.unit : '개'}를 훔쳐 왔다`);
      rumor(`${houseName(v)} 집 곡식이 밤새 없어졌대. 누군지는 다들 짐작만 해.`);
    } else if (th.cash) {
      n.home.money += th.cash;
      addHouseLog(n.home, `${n.name}: 밤사이 ${th.cash}냥을 가져옴`);
      addNpcLog(n, `밤사이 ${houseName(v)} 집에서 ${th.cash}냥을 훔쳐 왔다`);
      rumor(`${houseName(v)} 집 돈이 밤새 없어졌대. 누군지는 다들 짐작만 해.`);
    }
    if (chance(0.55)) createSecret({ kind: 'theftRing', house: n.home, culprit: n });
    clearTheft(n);
    return true;
  }

  n.key = 'stealReturn';
  n.label = th.cropId ? `훔친 ${CROPS[th.cropId]?.name ?? '곡식'} 자루를 들고 집으로 돌아간다` : '훔친 돈을 들고 집으로 돌아간다';
  if (!n.path.length && !arrivedAtHouse(n, n.home)) {
    clearTheft(n, true);
    return false;
  }
  return true;
}

/** 마을 사람이 뒤틀린다 (배고픔 변환 실패 또는 여관 난동 우발 폭주). 식구가 플레이어에게 도움을 청한다 */
export function twistNpc(a: Npc, reason: 'desperate' | 'tantrum' | 'tantrumHome' = 'desperate'): Foe {
  const h = a.home;
  const m = a.mat;
  const c = MAT_COLOR[m] || [200, 200, 200];
  const hn = houseName(h);
  h.lastName = hn;
  removeNpc(a);
  noteRecent({ kind: 'twistedSeen' });
  // 무너져서 뒤틀린 경우(여관·집): 쌓인 괴로움을 못 이겨 팔을 굳히려다 빛 속에서 제어를 놓친다.
  // 뒤틀림은 감정 때문이 아니라 변환 중 신경 제어에 실패해서 일어난다(세계관 3장)
  const isTantrum = reason === 'tantrum' || reason === 'tantrumHome';
  const brokeAtHome = reason === 'tantrumHome';
  const placeName = brokeAtHome ? `${hn} 집` : innH.name;
  const pos = isTantrum ? [a.x, a.y] : indoor(a.x, a.y) ? [h.door[0], h.door[1] + 1] : [a.x, a.y];
  const f: Foe = {
    kind: 'tw', name: '뒤틀린 자', mat: m, x: pos[0], y: pos[1], hp: 26, max: 26, armor: 2, dmg: 4, hit: 0.5, color: c, sleep: 0,
    aggr: isTantrum ? true : chance(0.4), sight: 6, slow: true, origin: a.name, originHome: h, born: G.mins, needTier: 0,
    desc: isTantrum
      ? `${placeName}에서 쌓인 괴로움을 못 이겨 팔을 굳히려다 신경 제어를 놓친 ${a.name}. ${J(m, '이', '가')} 팔과 가슴을 덮었다.`
      : `어제까지 ${J(a.job, '이었던', '였던')} ${a.name}. ${J(m, '이', '가')} 왼팔에서부터 뒤틀려 온몸을 덮었다.`,
  };
  G.foes.push(f);
  transferLifeToTwisted(
    a,
    f,
    isTantrum
      ? `${placeName}에서 괴로움을 못 이겨 팔을 굳히려다 빛 속에서 신경 제어를 놓쳐 ${m} 갑옷으로 뒤틀렸다.`
      : `굶주림 끝에 몸을 바꾸다 실수해 ${m} 갑옷이 온몸을 뒤덮고 뒤틀렸다.`,
  );
  const fam = family(h);
  for (const mem of fam) addTrauma(mem, 30, 'twisted', a.name);
  if (isTantrum) {
    const placeBid = B.indexOf(brokeAtHome ? h : innH);
    for (const witness of G.npcs) {
      if (witness.home === h) continue; // 식구는 위에서 이미 더 크게 받았다
      if (bidA[I(witness.x, witness.y)] === placeBid || cheb(witness, f) <= 4) addTrauma(witness, 20, 'twistSeen', a.name);
    }
    log(`${placeName}에서 고함 소리와 함께 비명이 터진다! ${J(a.name, '이', '가')} 괴로움을 못 이겨 팔을 굳히려다 빛 속에서 제어를 놓쳐 그 자리에서 뒤틀려 버렸다!`);
    rumor(
      brokeAtHome
        ? `${hn} 집에서 ${J(a.name, '이', '가')} 그만 뒤틀려 버렸대. 요즘 통 밖에 안 나오더니.`
        : `여관에서 ${J(a.name, '이', '가')} 난동을 부리다 그만 뒤틀려 버렸대. 여관 안이 아수라장이 됐대.`,
    );
    return f;
  }
  const pleader = fam.find((n) => n.job !== '아이') || fam[0];
  // 4번: 의리가 높고 연방 신뢰가 낮은 가구는 뒤틀린 식구를 바로 알리지 않고 집 안·헛간에 몰래 숨긴다
  const avgLoyalty = fam.length ? fam.reduce((s, m) => s + m.tr.의리, 0) / fam.length : 0;
  const avgCred = fam.length ? fam.reduce((s, m) => s + m.tr.연방신뢰, 0) / fam.length : 100;
  if (pleader && h !== innH && h !== P.home && avgLoyalty >= 60 && avgCred < 50) {
    const hidden = createSecret({ kind: 'twistedKin', house: h, culprit: pleader, hiddenFoe: f, hiddenName: a.name });
    if (hidden) {
      f.x = h.floors[0][0];
      f.y = h.floors[0][1];
      f.hidden = true;
      f.settled = true;
      f.aggr = false;
      f.sleep = 12;
      addHouseLog(h, `${J(a.name, '이', '가')} 뒤틀렸으나 식구들이 문 걸어 잠그고 헛간에 숨겼다`);
      log(`${hn} 집에서 묵직한 문 잠기는 소리가 들린다. 안에서 무언가 숨기는 기색이다.`);
      return f;
    }
  }
  log(`${hn} 집에서 비명이 터진다. ${J(a.name, '이', '가')} 몸을 바꾸다 실수했다. ${m} 갑옷이 온몸을 뒤덮는다.`);
  rumor(`${J(a.name, '이', '가')} 뒤틀렸어. 굶다가 손가락 하나 팔려던 거래.`);
  const atHome = !P.fugitive && indoor(P.x, P.y) && bidA[I(P.x, P.y)] === P.home.id;
  const nearP = cheb(P, f) <= 12;
  if (pleader && !atHome && !nearP) log(`멀리서 ${hn} 집 쪽 비명이 들린다.`);
  if (pleader && !P.gone && !pMonster() && (atHome || nearP)) {
    choose(`${pleader.name}(${a.name}의 식구)가 ${atHome ? '네 집 문을 두드린다' : '달려와 네 소매를 붙잡는다'}. “저 안에 아직 ${a.name}이 있어. 헌터들이 깨기 전에… 제발.”`, [
      {
        label: '먹을 것을 쥐여주고 황무지로 데려간다 (10냥)',
        disabled: G.money < 10,
        fn: () => {
          // 먹이를 준 사람을 따른다 (욕구 3단계 소속)
          G.money -= 10;
          f.follow = true;
          f.aggr = false;
          f.provoked = false;
          pleader.met = true;
          for (const m of fam) addBond(m, 25);
          log('먹을 것을 내밀자 그것이 받아 먹는다. 이제 너를 따라온다. 헌터들이 깨기 전에 서쪽 황무지 경계 너머까지 데려가야 한다.');
        },
      },
      {
        label: '헌터를 깨워 알린다',
        fn: () => {
          f.hunted = true;
          for (const m of fam) addBond(m, -25);
          log('헌터와 경비병의 집 문을 두드렸다. 등불이 하나둘 켜진다.');
          rumor('누가 헌터를 깨웠대. 그 집 식구들이 그 얼굴을 기억한대.');
        },
      },
      {
        label: '모른 척한다',
        fn: () => {
          addBond(pleader, -5);
          log(atHome ? '너는 문을 닫는다.' : '너는 소매를 빼고 돌아선다.');
        },
      },
    ], pleader);
  }
  return f;
}

/** 보온석 없는 집의 밤 (23시). 사흘 넘게 못 사면 얼어 죽기도 한다 */
export function coldNight() {
  for (const h of houses) {
    const fam = family(h);
    if (!fam.length || !h.noStone) continue;
    log(`${houseName(h)} 집엔 오늘 보온석이 들어가지 않았다. 창이 어둡다.`);
    if ((h.coldNights || 0) >= 3 && chance(0.2)) {
      // 가장 어린 사람이 먼저 죽는다 (아무도 늙지 않으니, 추위에 가장 약한 것은 아직 다 자라지 않은 몸이다)
      const v = fam.slice().sort((a, b) => a.age - b.age)[0];
      npcDie(v, '보온석 없는 겨울밤에');
      rumor(`${houseName(h)} 집에서 사람이 얼어 죽었어. 돌 값이 없었대.`);
    }
  }
}
