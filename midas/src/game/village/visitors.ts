// 드나드는 사람들: 도망친 금광인 아이, 새로 오는 식구, 무역주 상단, 교단.

import { J } from '../core/korean';
import { R, chance, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc } from '../core/types';
import { EXIT_W, VISIT, guardH, lordH } from '../map/map';
import { P, pMonster } from '../player/player';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { spawnBandits } from '../units/foes';
import { dress, mk, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import { HOUSE_BUILD_COST, activeCarpenter, freeBuildLot, startHouseConstruction } from './construction';
import { buyLordHouse, checkInMigrants, lendLordHouse } from './lodging';
import { caravanRestockCoal } from './farmEconomy';
import { migrantPurse } from '../rules/lodging';
import { noteRecent } from './recent';
import { awareOf } from './awareness';
import { rumor } from './rumor';
import { paced } from './storyteller';

/** 다른 주에서 도망친 금광인 아이가 남서쪽 황무지로 들어온다 */
export function spawnFugitive() {
  const n = mk('아이', VISIT, 12 + R(3), { fugitive: true, outsider: true, mat: '금 (도망친 금광인)' });
  n.x = 0;
  n.y = EXIT_W[1] + 1;
  dress(n);
  n.cloth = [110, 96, 80];
  if (awareOf(n.x, n.y, 'sight')) log('자정 무렵, 남서쪽 황무지에서 맨발의 아이 하나가 비틀거리며 분지로 들어온다.');
  else rumor('남서쪽 황무지에서 맨발의 아이 하나가 분지로 들어왔대.');
}

/** 금이 나온 같은 반 아이가 집에서 도망친다 (부모가 손발을 내놓으라 해서) */
export function makeFugitive(kid: Npc) {
  kid.fugitive = true;
  kid.leaving = false;
  if (kid.home === P.home || awareOf(kid.x, kid.y, 'sight')) log(`새벽, ${J(kid.name, '이', '가')} 집을 빠져나왔다.`);
  rumor(`${kid.name}네가 애한테 손을 내놓으라 했대. 애가 도망쳤어.`);
}

/** 도망친 아이와 마주쳤다 */
export function fugitiveMeet(n: Npc) {
  n.asked = true;
  if (P.gone || pMonster()) return;
  choose(`${J(n.name, '이', '가')} 너를 올려다본다. 손톱 하나가 누런 금속으로 굳어 있다. 바치다 만 자국이다. 금광인이다. “…배고파.”`, [
    {
      label: '먹을 것을 주고 강둑길을 알려준다 (10닢)',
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
      label: '경비병에게 넘긴다 (현상금 50닢)',
      fn: () => {
        G.money += 50;
        removeNpc(n);
        log('경비병이 아이의 팔을 잡아끈다. 아이는 너를 쳐다보지 않는다. 50닢을 받았다.');
        rumor('누가 도망친 금광인 애를 넘겼대. 연방 돈 50닢이래.');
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

/**
 * 새로 오는 사람들 (아침 7시): 죽은 경비병 자리를 메울 병사, 남쪽 새터에 집을 지어 정착할 새 식구.
 * 비어 있는 영주 소유 집이 있으면 영주에게 집값(rules/lodging.ts LORD_HOUSE_PRICE)을 치르고 들어간다(경비병은 영주가 그냥 내준다).
 * 그게 안 되면 목수(목수 겸 수레공)에게 건축비(60닢)를 낼 수 있을 때 며칠에 걸쳐 남쪽 새터에 집을 짓고,
 * 돈·목수·부지가 없으면 성 안을 떠돌다 다른 고장으로 떠나거나 뒤틀린 자가 된다.
 */
export function newcomers(d: number) {
  const buildingGuard = G.npcs.some((n) => n.job === '경비병' && (n.buildSiteId !== undefined || n.nomad !== undefined || !!n.lodger));
  if (G.npcs.filter((n) => n.job === '경비병').length < 2 && d - G.guardLostDay >= 2 && !buildingGuard) {
    const canPay = lordH.money >= HOUSE_BUILD_COST && !!freeBuildLot() && !!activeCarpenter();
    const g = mk('경비병', canPay ? guardH : VISIT, 24 + R(15), {
      shift: G.npcs.some((n) => n.job === '경비병' && n.shift === 'night') ? 'day' : 'night',
    });
    g.x = 0;
    g.y = EXIT_W[1];
    dress(g);
    G.guardLostDay = 99999;
    if (lendLordHouse([g])) {
      log(`영주가 잿빛 하류에서 새 경비병을 뽑고, 제 소유 빈집이던 ${J(g.home.name, '을', '를')} 내주었다.`);
      rumor('새 경비병이 왔대. 영주가 갖고 있던 빈집에 들었다나 봐.');
    } else if (canPay && startHouseConstruction([g], true, lordH)) {
      log('영주가 잿빛 하류에서 새 경비병을 뽑고 목수에게 집값을 치렀다. 남쪽 새터에 경비병 집을 짓는다.');
      rumor('새 경비병이 왔대. 기존 빈집 대신 남쪽 농지길 아래에 새집을 짓는다나 봐.');
    } else {
      g.home = VISIT;
      g.purse = migrantPurse(R(1000) / 1000);
      if (checkInMigrants([g])) {
        log(awareOf(g.x, g.y, 'sight') ? '새 경비병이 잿빛 하류에서 왔다. 집 지을 돈이 모자라 정거장 숙소에 방을 잡았다.'
          : '새 경비병이 잿빛 하류에서 왔다.');
        rumor('새 경비병이 왔는데 집이 없어서 정거장 숙소에 묵는대.');
      } else {
        g.nomad = { arrivedAt: G.mins, leaveAt: G.mins + 2 * 1440 };
        log(awareOf(g.x, g.y, 'sight') ? '새 경비병이 잿빛 하류에서 왔지만 집 지을 돈도 방값도 모자라 거리를 떠돌고 있다.'
          : '새 경비병이 잿빛 하류에서 왔다.');
        rumor('새 경비병이 왔는데 집 지을 돈이 없어 밖을 배회한대.');
      }
    }
    return;
  }

  const activeSettlers = G.npcs.filter((n) => n.buildSiteId !== undefined || n.nomad !== undefined || (!!n.lodger && n.lodgeGroup !== undefined)).length;
  if (activeSettlers < 4 && chance(0.35)) {
    const canBuild = chance(0.6) && !!freeBuildLot() && !!activeCarpenter();
    const jobs = ['흙꾼', '농부'];
    const a = mk(rpick(jobs), VISIT, 25 + R(25));
    a.x = 0;
    a.y = EXIT_W[1];
    dress(a);
    const members: Npc[] = [a];
    if (chance(0.6)) {
      const b = mk(rpick(jobs), VISIT, 25 + R(25));
      b.x = 1;
      b.y = EXIT_W[1];
      dress(b);
      members.push(b);
    }
    if (chance(0.4)) {
      const k = mk('아이', VISIT, 8 + R(3));
      k.x = 0;
      k.y = EXIT_W[1] + 1;
      dress(k);
      members.push(k);
    }
    for (const m of members) if (m.job !== '아이') m.purse = migrantPurse(R(1000) / 1000);
    if (buyLordHouse(members)) {
      // 영주 소유 빈집을 샀다 (로그·소문은 buyLordHouse가 남긴다)
    } else if (canBuild && startHouseConstruction(members, false)) {
      for (const m of members) delete m.purse; // 집 짓는 큰돈은 바깥에서 들고 온 몫이다 (지갑 닢과 따로)
      const site = G.constructions.find((s) => s.id === a.buildSiteId);
      if (site && awareOf(site.doorX, site.doorY, 'sight')) {
        log('잿빛 하류에서 온 식구가 목수에게 큰돈을 건네고 남쪽 농지길 아래에 새집을 짓기 시작했다.');
      }
    } else {
      // 집 지을 돈은 없어도 들고 온 닢으로 정거장 숙소에 방을 잡는다. 방값도 없으면 바깥을 떠돈다
      if (checkInMigrants(members)) {
        if (members.some((m) => awareOf(m.x, m.y, 'sight'))) log('잿빛 하류에서 정착하러 온 이들이 집 지을 돈이 없어 정거장 숙소에 방을 잡았다. 낮에는 품일을 찾는다.');
        rumor('정착하러 온 이주민들이 정거장 숙소에 묵으며 품일을 찾는대.');
      } else {
        const leaveAt = G.mins + (1 + R(2)) * 1440;
        for (const m of members) m.nomad = { arrivedAt: G.mins, leaveAt };
        if (members.some((m) => awareOf(m.x, m.y, 'sight'))) log('잿빛 하류에서 정착하러 온 이들이 집 지을 돈도 방값도 없어 마을을 떠돌고 있다.');
        rumor('돈 없이 정착하러 온 이주민들이 숙소 방도 못 잡고 밖을 떠돈대.');
      }
    }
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
  caravanRestockCoal(); // 대장간 석탄을 채운다 (난수 없음, village/farmEconomy.ts)
  rumor('상단이 왔어. 보온석 값이 좀 내렸어. 유물도 판대.');
  if (paced('bandits', chance(0.5), dayOf()) || dayOf() === 4) spawnBandits(); // 사망 직후면 도적이 따라붙지 않는다 (village/storyteller.ts)
}

/** 새벽 2시, 교단이 뒤틀린 마을 사람을 몰래 데려간다 */
export function cultVisit() {
  const f = G.foes.find((f) => f.origin && !f.follow && !f.settled && G.mins - f.born! > 60);
  if (!f || !chance(0.5)) return;
  G.foes = G.foes.filter((x) => x !== f);
  if (G.sel === f) G.sel = null;
  if (f.originHome === P.home || awareOf(f.x, f.y, 'sight')) {
    log(`새벽, 검은 두건을 쓴 자들이 ${J(f.origin!, '이었던', '였던')} 것에게 무언가를 뿌리고 수레에 실어 간다. 아무도 나와 보지 않았다.`);
  }
  rumor(`환생교단이 다녀갔대. ${J(f.origin!, '을', '를')} 데려갔다나. 안식파는 뒤틀린 것도 사람이라고 한대.`);
  noteRecent({ kind: 'cultNight' });
}
