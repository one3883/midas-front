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
import { rumor } from './rumor';

/**
 * 하루 품삯 (냥).
 * 쉬는 날(units/leisure.ts DAYOFF_JOBS, 7일에 하루)에는 일을 안 하면 0이다.
 * 쉬는 날에도 일했거나, 평일 쉬는 시간에 일을 더 했으면(otDay) +2.
 */
function wage(n: Npc): number {
  if (n.key === 'hurt' || n.key === 'jail' || n.fugitive) return 0;
  const d = dayOf();
  const worked = n.otDay === d;
  if (isDayOff(d) && DAYOFF_JOBS.includes(n.job) && !worked) return 0;
  return baseWage(n) + (worked ? 2 : 0);
}

/**
 * 평일 품삯. 쉬는 날이 있는 직업은 엿새치로 이레를 살도록 예전(괄호)보다 조금 올렸다.
 * 일주일 합계: 농부·상인·관리인 28 → 30, 강꾼 42 → 42, 흙꾼(기둥 죽음) 14 → 12
 */
function baseWage(n: Npc): number {
  switch (n.job) {
    case '농부': return 5; // (4)
    case '흙꾼': return G.pillarDead ? 2 : G.pillarSkip ? 0 : 5; // (2 / 0 / 4) 기둥이 죽어 흙이 늘지 않는다. 남은 흙만 옮긴다
    case '강꾼': return 7; // (6)
    case '상인': return 5; // (4)
    case '경비병': return 5;
    case '교사': return 5;
    case '헌터': return 1;
    case '보온석 관리인': return 5; // (4)
    default: return 0;
  }
}

/** 하루 결산 (21시). 벌이 - 식비 - 보온석 값 */
export function settle() {
  for (const h of houses) {
    const fam = family(h);
    if (!fam.length) continue;
    for (const n of fam) {
      // 헌터가 모은 핵은 집 돈이 된다
      if (n.knots > 0) {
        h.money += 150 * n.knots;
        n.knots = 0;
      }
      if (n.item === '사흘 이슬' && !n.dew && h.money >= 60 && chance(0.25)) {
        h.money -= 60;
        n.dew = 1;
      }
    }
    const withP = h === P.home && !P.gone && !P.nameless && !P.fugitive ? 1 : 0;
    const inc = fam.reduce((s, n) => s + wage(n), 0);
    const food = fam.reduce((s, n) => s + (n.job === '아이' ? 1 : 2), 0) + withP;
    h.money += inc - food;
    if (seasonOf(dayOf()) !== '겨울') {
      // 보온석은 겨울밤에만 산다 (하루 안의 혹한은 없다)
      h.noStone = false;
      h.coldNights = 0;
    } else if (h.money >= G.stonePrice) {
      h.money -= G.stonePrice;
      h.noStone = false;
      h.coldNights = 0;
    } else {
      h.noStone = true;
      h.coldNights = (h.coldNights || 0) + 1;
    }
    if (h.money < 0) {
      h.money = 0;
      h.hunger++;
    } else if (inc >= food) h.hunger = Math.max(0, h.hunger - 1);
  }
}

/** "도랑네" 처럼 집을 부르는 이름 */
export const houseName = (h: Building) => {
  const f = family(h);
  const a = f.find((n) => n.job !== '아이') || f[0];
  return a ? `${a.name}네` : h.lastName || '그';
};

/** 집 형편을 말로 */
export const means = (h: Building | null | undefined) =>
  !h || h.visitor ? ''
  : h.hunger >= 3 ? '며칠째 굶고 있다'
  : h.hunger >= 1 ? '끼니를 거른다'
  : h.noStone ? '보온석 값을 못 냈다'
  : h.money >= 40 ? '넉넉하다'
  : h.money >= 12 ? '그럭저럭 산다'
  : '빠듯하다';

/**
 * 굶는 집의 어른이 무슨 수를 쓴다 (23시).
 * - 토석 재질: 손을 돌로 굳혀 강꾼이 된다
 * - 팔 수 있는 재질: 팔을 굳혀 잘라 판다
 * - 그 밖: 도둑질
 * force = 사흘째 밤에 한 번은 반드시 일어나게 한다 (첫 사건 보장)
 */
export function desperate(force: boolean) {
  let cands = houses.filter((h) => family(h).length && h.hunger >= 2 && h.money < 6);
  if (force && !cands.length)
    cands = houses
      .filter((h) => h !== P.home && family(h).some((n) => n.job !== '아이' && n.job !== '경비병'))
      .sort((a, b) => a.money - b.money)
      .slice(0, 1);
  for (const h of cands) {
    const adults = family(h).filter((n) => n.job !== '아이' && n.job !== '강꾼' && n !== G.culprit && !lostParts(n.body).length && !n.fugitive && n.key !== 'jail');
    if (!adults.length) continue;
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
    a.home.hunger = 0;
    log(`${J(a.name, '이', '가')} ${J(a.mat, '으로', '로')} 굳힌 왼팔을 잘라 상인에게 넘겼다는 말이 돈다. 40냥.`);
    rumor(`${J(a.name, '이', '가')} 팔을 팔았대. ${a.mat} 팔은 무역주에서 쓸 데가 있다나.`);
  }
}

/** 남의 집 곡식을 훔친다. 35% 확률로 잡혀 이틀 갇힌다 */
function steal(a: Npc) {
  const v = rpick(houses.filter((h) => h !== a.home && family(h).length));
  if (!v) return;
  const amt = Math.min(10, v.money);
  v.money -= amt;
  a.home.money += amt;
  a.home.hunger = Math.max(0, a.home.hunger - 1);
  if (chance(0.35)) {
    a.jailedUntil = G.mins + 1440 * 2;
    log(`밤사이 ${J(a.name, '이', '가')} 남의 집 곡식 자루를 들고 나오다 경비병에게 잡혔다.`);
    rumor(`${J(a.name, '이', '가')} 도둑질하다 잡혔대. 식구들이 굶는다더니.`);
  } else rumor(`${houseName(v)} 집 곡식이 밤새 없어졌대. 누군지는 다들 짐작만 해.`);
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
  log(`${hn} 집에서 비명이 터진다. ${J(a.name, '이', '가')} 변환에 실패했다. ${m} 갑옷이 온몸을 뒤덮는다.`);
  rumor(`${J(a.name, '이', '가')} 뒤틀렸어. 굶다가 손가락 하나 팔려던 거래.`);
  const fam = family(h);
  const pleader = fam.find((n) => n.job !== '아이') || fam[0];
  const atHome = indoor(P.x, P.y) && bidA[I(P.x, P.y)] === P.home.id;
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
          log('너는 문을 닫는다.');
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
