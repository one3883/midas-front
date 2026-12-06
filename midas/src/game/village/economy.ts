// 마을 경제와 형편에서 터지는 사건.
//
// 매일 밤 21시 settle(): 집집마다 품삯을 벌고, 밥을 먹고, 보온석을 산다.
// 돈이 모자라면 굶고(hunger), 굶은 집은 밤 23시 desperate()에서 몸을 팔거나 도둑질한다.
// 몸을 바꾸다 실수하면 뒤틀린다 → twistNpc(). "형편 → 사건"이 살아있는 마을의 핵심이다.

import { J } from '../core/korean';
import { chance, rpick } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Building, Foe, Npc } from '../core/types';
import { I, bidA, houses, indoor } from '../map/map';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { lostParts } from '../units/body';
import { EARTH, MAT_COLOR, SELLABLE, family, npcDie, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import { DAYOFF_JOBS, isDayOff } from '../units/leisure';
import { dailyMealsOf, eatDinnerFromPantry, ensureHouseFields, pantryMealsOf } from './farmEconomy';
import { transferLifeToTwisted } from './lifeStories';
import { rumor } from './rumor';
import { CROPS } from '../map/crops';

/**
 * 하루 품삯 (냥).
 * 쉬는 날(units/leisure.ts DAYOFF_JOBS, 7일에 하루)에는 일을 안 하면 0이다.
 * 쉬는 날에도 일했거나, 평일 쉬는 시간에 일을 더 했으면(otDay) +2.
 */
function wage(n: Npc): number {
  if (n.key === 'hurt' || n.key === 'jail' || n.fugitive) return 0;
  const d = dayOf();
  const worked = n.otDay === d && n.job !== '농부';
  if (isDayOff(d) && DAYOFF_JOBS.includes(n.job) && !worked) return 0;
  return baseWage(n) + (worked ? 2 : 0);
}

/**
 * 평일 품삯(임시 외부 소득).
 * 농부는 자기 밭 수확물 판매대금으로 먹고산다.
 * 2·3단계에서 상거래·세금·봉급 순환을 붙일 때 비농가 임시 품삯을 순차적으로 교체한다.
 */
function baseWage(n: Npc): number {
  switch (n.job) {
    case '농부': return 0;
    case '농사 품꾼': return 2; // 밭 품일을 못 구한 날을 메우는 소액 잡일
    case '흙꾼': return G.pillarDead ? 2 : G.pillarSkip ? 0 : 5; // 기둥이 죽어 흙이 늘지 않는다. 품일로 모자란 몫을 번다
    case '강꾼': return 7;
    case '상인': return 6;
    case '보온석 관리인': return 5;
    case '방앗간 주인': return 6;
    case '방앗간 일꾼': return 4;
    case '여관 주인': return 6;
    case '조리사': return 5;
    case '제빵사': return 5;
    case '대장장이': return 6;
    case '목수 겸 수레공': return 5;
    case '재봉사': return 5;
    case '숲 사냥꾼': return 5;
    case '의원': return 5;
    case '운반꾼': return 4;
    case '영주': return 12;
    case '세금 실무자': return 6;
    case '경비대장': return 7;
    case '경비병': return 5;
    case '교사': return 5;
    case '헌터': return 2;
    default: return 0;
  }
}

/** 하루 결산 (21시). 외부 품삯 지급 → 곳간 실제 식량으로 저녁 식사 → 겨울 보온석 지출 */
export function settle() {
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
    const inc = fam.reduce((s, n) => s + wage(n), 0);
    h.money += inc;
    h.dailyEarned = (h.dailyEarned ?? 0) + inc;

    // 21시 저녁 식사: 냥이 아니라 곳간의 실제 작물을 꺼내 먹는다
    eatDinnerFromPantry(h);

    if (seasonOf(dayOf()) !== '겨울') {
      // 보온석은 겨울밤에만 산다 (하루 안의 혹한은 없다)
      h.noStone = false;
      h.coldNights = 0;
    } else if (h.money >= G.stonePrice) {
      h.money -= G.stonePrice;
      h.dailySpent = (h.dailySpent ?? 0) + G.stonePrice;
      h.noStone = false;
      h.coldNights = 0;
    } else {
      h.noStone = true;
      h.coldNights = (h.coldNights || 0) + 1;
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
  const candidates = (h: Building) => family(h).filter((n) => n !== reserved && n.job !== '아이' && n.job !== '강꾼' && n !== G.culprit && !lostParts(n.body).length && !n.fugitive && n.key !== 'jail');
  let cands = houses.filter((h) => h.hunger >= 2 && h.money < 6 && candidates(h).length);
  if (force && !cands.length)
    cands = houses
      .filter((h) => h !== P.home && candidates(h).some((n) => n.job !== '경비병'))
      .sort((a, b) => a.money - b.money)
      .slice(0, 1);
  for (const h of cands) {
    const adults = candidates(h);
    // 생존 본능 + 유대가 가장 높은 어른이 나선다
    const a = adults.sort((x, y) => y.tr.생존 + y.tr.유대 - (x.tr.생존 + x.tr.유대))[0];
    if (!force && !chance(0.35 + (a.tr.생존 + a.tr.유대) / 400)) continue;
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

/** 남의 집 곡식을 훔친다(실제 곳간/매물에서 옮긴다). 35% 확률로 잡혀 이틀 갇힌다 */
function steal(a: Npc) {
  ensureHouseFields(a.home);
  const withFood = houses.filter((h) => h !== a.home && family(h).length && (pantryMealsOf(h) > 0 || Object.values(h.forSale ?? {}).some((q) => q > 0)));
  const v = rpick(withFood.length ? withFood : houses.filter((h) => h !== a.home && family(h).length));
  if (!v) return;
  ensureHouseFields(v);
  let moved = false;
  for (const store of [v.pantry!, v.forSale!]) {
    const entry = Object.entries(store).find(([id, q]) => q > 0 && CROPS[id]);
    if (!entry) continue;
    const [cropId, avail] = entry;
    const take = Math.min(2, avail);
    store[cropId] -= take;
    if (store[cropId] <= 0) delete store[cropId];
    a.home.pantry![cropId] = (a.home.pantry![cropId] ?? 0) + take;
    moved = true;
    break;
  }
  if (!moved && v.money > 0) {
    const amt = Math.min(4, v.money);
    v.money -= amt;
    a.home.money += amt;
  }
  if (chance(0.35)) {
    a.jailedUntil = G.mins + 1440 * 2;
    log(`밤사이 ${J(a.name, '이', '가')} 남의 집 곡식 자루를 들고 나오다 경비병에게 잡혔다.`);
    rumor(`${J(a.name, '이', '가')} 도둑질하다 잡혔대. 식구들이 굶는다더니.`);
  } else if (moved) {
    rumor(`${houseName(v)} 집 곡식이 밤새 없어졌대. 누군지는 다들 짐작만 해.`);
  }
}

/** 마을 사람이 뒤틀린다. 식구가 플레이어에게 도움을 청한다 */
function twistNpc(a: Npc) {
  const h = a.home;
  const m = a.mat;
  const c = MAT_COLOR[m] || [200, 200, 200];
  const hn = houseName(h);
  h.lastName = hn;
  removeNpc(a);
  const pos = indoor(a.x, a.y) ? [h.door[0], h.door[1] + 1] : [a.x, a.y];
  const f: Foe = {
    kind: 'tw', name: '뒤틀린 자', mat: m, x: pos[0], y: pos[1], hp: 26, max: 26, armor: 2, dmg: 4, hit: 0.5, color: c, sleep: 0,
    aggr: chance(0.4), sight: 6, slow: true, origin: a.name, originHome: h, born: G.mins,
    desc: `어제까지 ${J(a.job, '이었던', '였던')} ${a.name}. ${J(m, '이', '가')} 왼팔에서부터 뒤틀려 온몸을 덮었다.`,
  };
  G.foes.push(f);
  transferLifeToTwisted(a, f, `굶주림 끝에 변환에 실패해 ${m} 갑옷이 온몸을 뒤덮고 뒤틀렸다.`);
  log(`${hn} 집에서 비명이 터진다. ${J(a.name, '이', '가')} 변환에 실패했다. ${m} 갑옷이 온몸을 뒤덮는다.`);
  rumor(`${J(a.name, '이', '가')} 뒤틀렸어. 굶다가 손가락 하나 팔려던 거래.`);
  const fam = family(h);
  const pleader = fam.find((n) => n.job !== '아이') || fam[0];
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
