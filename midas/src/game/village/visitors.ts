// 드나드는 사람들: 도망친 금광인 아이, 떠나는 식구, 새로 오는 식구, 무역주 상단, 교단.

import { J } from '../core/korean';
import { R, chance, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import { seasonOf } from '../core/time';
import type { Npc } from '../core/types';
import { CROPS, WHEAT_ID } from '../map/crops';
import { EXIT_W, VISIT, guardH, houses } from '../map/map';
import { P, pMonster } from '../player/player';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { spawnBandits } from '../units/foes';
import { dress, family, mk, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import { houseName } from './economy';
import { assignHousePlot, dailyMealsOf, ensureHouseFields, releaseHouseEconomy, seasonCropId } from './farmEconomy';
import { rumor } from './rumor';

/** 다른 주에서 도망친 금광인 아이가 남서쪽 황무지로 들어온다 */
export function spawnFugitive() {
  const n = mk('아이', VISIT, 12 + R(3), { fugitive: true, outsider: true, mat: '금 (도망친 금광인)' });
  n.x = 0;
  n.y = EXIT_W[1] + 1;
  dress(n);
  n.cloth = [110, 96, 80];
  log('자정 무렵, 남서쪽 황무지에서 맨발의 아이 하나가 비틀거리며 분지로 들어온다.');
}

/** 금이 나온 같은 반 아이가 집에서 도망친다 (부모가 손발을 내놓으라 해서) */
export function makeFugitive(kid: Npc) {
  kid.fugitive = true;
  kid.leaving = false;
  log(`새벽, ${J(kid.name, '이', '가')} 집을 빠져나왔다. 부모가 손발을 내놓으라고 했다는 말이 나중에 돈다.`);
  rumor(`${kid.name}네가 애한테 손을 내놓으라 했대. 애가 도망쳤어.`);
}

/** 도망친 아이와 마주쳤다 */
export function fugitiveMeet(n: Npc) {
  n.asked = true;
  if (P.gone || pMonster()) return;
  choose(`${n.met ? n.name : '맨발의 아이'}가 너를 올려다본다. 손톱 하나가 누런 금속으로 굳어 있다. 바치다 만 자국이다. 금광인이다. “…배고파.”`, [
    {
      label: '먹을 것을 주고 강둑길을 알려준다 (10냥)',
      disabled: G.money < 10,
      fn: () => {
        G.money -= 10;
        n.fedByPlayer = true;
        n.met = true;
        n.key = null;
        addBond(n, 30);
        log('아이가 빵을 품에 넣고 고개를 꾸벅인다. 무역주로 가는 강둑길 쪽으로 사라질 것이다.');
      },
    },
    {
      label: '경비병에게 넘긴다 (현상금 50냥)',
      fn: () => {
        G.money += 50;
        removeNpc(n);
        log('경비병이 아이의 팔을 잡아끈다. 아이는 너를 쳐다보지 않는다. 50냥을 받았다.');
        rumor('누가 도망친 금광인 애를 넘겼대. 연방 돈 50냥이래.');
      },
    },
    {
      label: '못 본 척한다',
      fn: () => {
        log('너는 고개를 돌린다.');
      },
    },
  ], n);
}

/** 형편이 나쁜 집은 주를 떠난다 (아침 6시). 식구들 성향의 평균으로 정한다 */
export function leaveCheck() {
  for (const h of houses) {
    const fam = family(h);
    if (!fam.length || h === P.home || fam.some((n) => n === G.culprit || n.leaving || (n.jailedUntil || 0) > G.mins)) continue;
    const avg = (k: '생존' | '야망') => fam.reduce((s, n) => s + n.tr[k], 0) / fam.length;
    if ((h.hunger >= 3 && avg('생존') > 45) || (G.pillarDead && avg('야망') > 55 && chance(0.4)) || (h.hunger >= 2 && chance(0.3))) {
      const nm = houseName(h);
      for (const n of fam) n.leavingWest = true;
      releaseHouseEconomy(h);
      log(`${nm} 식구들이 짐을 지고 서쪽 길로 나선다. 중심 주로 간다고 한다.`);
      rumor(`${nm} 집이 떠났어. 등잔주엔 미래가 없다나.`);
    }
  }
}

/** 새로 오는 사람들 (아침 7시): 죽은 경비병 자리를 메울 병사, 빈집에 드는 식구 */
export function newcomers(d: number) {
  const empty = houses.filter((h) => !family(h).length && h !== P.home);
  if (G.npcs.filter((n) => n.job === '경비병').length < 2 && d - G.guardLostDay >= 2) {
    const home = empty[0] || guardH;
    const g = mk('경비병', home, 24 + R(15), { shift: G.npcs.some((n) => n.job === '경비병' && n.shift === 'night') ? 'day' : 'night' });
    g.x = 0;
    g.y = EXIT_W[1];
    dress(g);
    if (home !== guardH) {
      home.money = 10;
      home.hunger = 0;
    }
    G.guardLostDay = 99999;
    log('영주가 잿빛 하류에서 새 경비병을 뽑아 왔다. 죽은 자리를 메우러 서쪽 길로 들어온다. 병사는 주가 뽑는다.');
    rumor('새 경비병이 왔대. 앞사람 무덤엔 가보지도 않더라.');
    return;
  }
  if (empty.length && chance(0.35)) {
    const h = rpick(empty);
    h.money = 4;
    h.hunger = 0;
    ensureHouseFields(h);
    h.pantry = {};
    h.seeds = {};
    h.forSale = {};
    h.mealCredit = 0;
    const jobs = ['흙꾼', '농부'];
    const a = mk(rpick(jobs), h, 25 + R(25));
    a.x = 0;
    a.y = EXIT_W[1];
    dress(a);
    if (chance(0.6)) {
      const b = mk(rpick(jobs), h, 25 + R(25));
      b.x = 1;
      b.y = EXIT_W[1];
      dress(b);
    }
    if (chance(0.4)) {
      const k = mk('아이', h, 8 + R(3));
      k.x = 0;
      k.y = EXIT_W[1] + 1;
      dress(k);
    }
    const need = dailyMealsOf(h);
    h.pantry[WHEAT_ID] = Math.max(1, Math.ceil((need * 3) / CROPS[WHEAT_ID].foodMeals));
    if (family(h).some((m) => m.job === '농부')) {
      h.money = 8;
      const plot = assignHousePlot(h);
      const cid = seasonCropId(seasonOf(d));
      if (plot.length) h.seeds[CROPS[cid].seedItem] = Math.min(plot.length, 16);
    }
    log('잿빛 하류에서 왔다는 식구가 빈집에 짐을 푼다. 기둥이 죽은 줄 모르고 흙 소문만 듣고 왔다고 한다.');
    rumor('빈집에 새 식구가 들었어. 잿빛 하류 출신이래.');
  }
}

/** 무역주 상단이 온다 (보온석 값이 내리고, 유물을 판다). 도적이 따라붙기도 한다 */
export function caravan() {
  G.lastCaravan = dayOf();
  const dep = G.mins + 1440 + 7 * 60;
  for (const [j, dx] of [['상단 호위', 0], ['무역주 상인', 1], ['상단 호위', 2]] as [string, number][]) {
    const n = mk(j, VISIT, 28 + R(20), { departAt: dep, outsider: true });
    n.x = dx;
    n.y = EXIT_W[1];
    dress(n);
  }
  log('무역주 상단이 서쪽 길로 들어온다. 짐수레에 보온석과 유물이 실렸다.');
  G.stonePrice = 2;
  rumor('상단이 왔어. 보온석 값이 좀 내렸어. 유물도 판대.');
  if (chance(0.5) || dayOf() === 4) spawnBandits();
}

/** 새벽 2시, 교단이 뒤틀린 마을 사람을 몰래 데려간다 */
export function cultVisit() {
  const f = G.foes.find((f) => f.origin && !f.follow && !f.settled && G.mins - f.born! > 60);
  if (!f || !chance(0.5)) return;
  G.foes = G.foes.filter((x) => x !== f);
  if (G.sel === f) G.sel = null;
  log(`새벽, 검은 두건을 쓴 자들이 ${J(f.origin!, '이었던', '였던')} 것에게 무언가를 뿌리고 수레에 실어 간다. 아무도 나와 보지 않았다.`);
  rumor(`환생교단이 다녀갔대. ${J(f.origin!, '을', '를')} 데려갔다나. 안식파는 뒤틀린 것도 사람이라고 한대.`);
}
