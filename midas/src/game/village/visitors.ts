// 드나드는 사람들: 도망친 금광인, 새로 오는 식구, 무역주 상단, 교단.

import { J } from '../core/korean';
import { lot01 } from '../core/lot';
import { R, chance, hash01, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc } from '../core/types';
import { EXIT_W, VISIT } from '../map/map';
import { P, pMonster } from '../player/player';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { dress, mk, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import { buyLordHouse, checkInMigrants, lendLordHouse, lordHouseForSale } from './lodging';
import { caravanRestockCoal } from './farmEconomy';
import { LORD_HOUSE_PRICE, migrantPurse, settlerGap } from '../rules/lodging';
import { EXTRA_ADULTS, SETTLER_HOUSEHOLDS } from './households';
import { noteRecent } from './recent';
import { awareOf } from './awareness';
import { rumor } from './rumor';

/** 도망친 금광인이 마을에서 보이는 직업 이름 */
export const FUGITIVE_JOB = '떠돌이';

/** 다른 주에서 도망친 금광인 젊은이가 남서쪽 황무지로 들어온다 */
export function spawnFugitive() {
  const n = mk('아이', VISIT, 12 + R(3), { fugitive: true, outsider: true, mat: '금 (도망친 금광인)' });
  n.age = 20; // 예전에는 아이였다. 만들 때와 옷 입힐 때 굴리던 주사위는 그대로 두고, 스무 살 어른으로 바꾼다
  n.x = 0;
  n.y = EXIT_W[1] + 1;
  dress(n);
  n.job = FUGITIVE_JOB;
  delete n.cloth;
  if (awareOf(n.x, n.y, 'sight')) log('자정 무렵, 남서쪽 황무지에서 맨발의 젊은이 하나가 비틀거리며 분지로 들어온다.');
  else rumor('남서쪽 황무지에서 맨발의 젊은이 하나가 분지로 들어왔대.');
}

/** 금이 나온 반 친구가 집에서 도망친다 (부모가 손발을 내놓으라 해서) */
export function makeFugitive(kid: Npc) {
  kid.fugitive = true;
  kid.leaving = false;
  if (kid.home === P.home || awareOf(kid.x, kid.y, 'sight')) log(`새벽, ${J(kid.name, '이', '가')} 집을 빠져나왔다.`);
  rumor(`${kid.name}네가 그 사람한테 손을 내놓으라 했대. 그래서 도망쳤어.`);
}

/** 도망친 금광인과 마주쳤다 */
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
        log('젊은이가 빵을 품에 넣고 고개를 꾸벅인다. 무역주로 가는 강둑길 쪽으로 사라질 것이다.');
      },
    },
    {
      label: '경비병에게 넘긴다 (현상금 50닢)',
      fn: () => {
        G.money += 50;
        removeNpc(n);
        log('경비병이 젊은이의 팔을 잡아끈다. 젊은이는 너를 쳐다보지 않는다. 50닢을 받았다.');
        rumor('누가 도망친 금광인을 넘겼대. 연방 돈 50닢이래.');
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
 * 새로 오는 사람들 (아침 7시): 죽은 경비병 자리를 메울 병사와 정착할 새 식구.
 * 비어 있는 영주 소유 집이 있으면 영주에게 집값(rules/lodging.ts LORD_HOUSE_PRICE)을 치르고 들어간다(경비병은 영주가 그냥 내준다).
 * 식구 한 무리가 마을 전체에 사흘~닷새에 한 번 온다 (2026-12-29). 그래서 식구가 끊긴 집이 다시 찬다.
 * 그게 안 되면 정거장 숙소에 묵고, 방값도 없으면 성 안을 떠돌다 다른 고장으로 떠난다.
 */
export function newcomers(d: number) {
  const buildingGuard = G.npcs.some((n) => n.job === '경비병' && (n.nomad !== undefined || !!n.lodger));
  if (G.npcs.filter((n) => n.job === '경비병').length < 2 && d - G.guardLostDay >= 2 && !buildingGuard) {
    const g = mk('경비병', VISIT, 24 + R(15), {
      shift: G.npcs.some((n) => n.job === '경비병' && n.shift === 'night') ? 'day' : 'night',
    });
    g.x = 0;
    g.y = EXIT_W[1];
    dress(g);
    G.guardLostDay = 99999;
    if (lendLordHouse([g])) {
      log(`영주가 잿빛 하류에서 새 경비병을 뽑고, 제 소유 빈집이던 ${J(g.home.name, '을', '를')} 내주었다.`);
      rumor('새 경비병이 왔대. 영주가 갖고 있던 빈집에 들었다나 봐.');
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

  const due = G.nextSettlers;
  if (due !== undefined && d < due) return;
  G.nextSettlers = d + settlerGap(d);
  if (due !== undefined) settlersArrive(); // 새 판과 옛 저장은 오늘부터 센다
}


/** 정착하러 오는 식구 한 무리 */
function settlersArrive() {
  const activeSettlers = G.npcs.filter((n) => n.nomad !== undefined || (!!n.lodger && n.lodgeGroup !== undefined && !n.partyRole && !n.loner)).length; // 토벌대는 이주민 자리를 차지하지 않는다
  if (activeSettlers < 4) {
    chance(0.6); // 새집을 짓던 때의 주사위. 뒤의 난수 차례가 바뀌지 않게 굴리기만 한다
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
    if (chance(0.4)) { // 예전에 아이를 데려오던 주사위. 이제는 어른 한 사람이 더 온다
      const c = mk(rpick(jobs), VISIT, 25 + R(25));
      c.x = 0;
      c.y = EXIT_W[1];
      dress(c);
      members.push(c);
    }
    for (const m of members) m.purse = migrantPurse(R(1000) / 1000);
    const vacant = lordHouseForSale();
    if (vacant) {
      const arrival = members[0].id;
      const day = dayOf();
      const spec = SETTLER_HOUSEHOLDS[Math.floor(lot01(arrival, day, vacant.id) * SETTLER_HOUSEHOLDS.length)];
      const count = spec.adults.length + EXTRA_ADULTS[spec.buildingName].length;
      const purses = Array.from({ length: count - members.length }, (_, i) => migrantPurse(lot01(arrival + i, day, G.mins)));
      // 지갑을 모아도 값을 못 내면 원래 규모로 온다. 큰 식구는 곧장 들어갈 수 있을 때만 만든다.
      if (members.reduce((sum, m) => sum + (m.purse ?? 0), 0) + purses.reduce((sum, purse) => sum + purse, 0) >= LORD_HOUSE_PRICE) {
        purses.forEach((purse) => {
          const id = G.nextId;
          let k = 0;
          const roll = (size: number) => Math.floor(hash01(id, vacant.id, ++k) * size);
          const job = jobs[Math.floor(lot01(id, day, vacant.id) * jobs.length)];
          const m = mk(job, VISIT, 25 + roll(25), { purse }, roll);
          m.x = members.length % 2;
          m.y = EXIT_W[1];
          dress(m, roll);
          members.push(m);
        });
      }
    }
    if (buyLordHouse(members)) {
      // 영주 소유 빈집을 샀다 (로그·소문은 buyLordHouse가 남긴다)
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

/** 무역주 상단이 온다 (보온석 값이 내리고, 유물을 판다). 도적은 따라붙지 않는다 (2026-12-26 사용자 결정) */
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
