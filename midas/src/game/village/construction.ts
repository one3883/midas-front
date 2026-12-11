// 남쪽 농지길 아래 새 집 짓기 · 무일푼 이주민 처리.
//
// - 새 식구·새 경비병은 기존 빈집에 들어가지 않고, 목수(목수 겸 수레공)에게 큰돈(60닢)을 내고
//   남쪽 농지길 아래 새터에 며칠(3일)에 걸쳐 새 집을 지어 완공 뒤 입주한다.
// - 목수에게 줄 돈이 없거나 목수·부지가 없으면 밖을 배회하다 다른 고장으로 떠나거나 뒤틀린 자가 된다.

import { J } from '../core/korean';
import { awareOf } from './awareness';
import { P } from '../player/player';
import { chance, R } from '../core/random';
import { G } from '../core/state';
import { dayOf, seasonOf } from '../core/time';
import type { Building, ConstructionSite, Npc, Pos } from '../core/types';
import { CROPS, WHEAT_ID } from '../map/crops';
import { furnishNewHouse } from '../map/furniture';
import { B, I, SOUTH_BUILD_LOTS, bidA, houses, outsideOf, tile } from '../map/map';
import { DOOR, FLOOR, WALL } from '../map/tiles';
import { log } from '../ui/log';
import { lostParts } from '../units/body';
import { family, removeNpc, who } from '../units/people';
import { addTrauma } from '../units/people';
import { assignHousePlot, dailyMealsOf, ensureHouseFields, seasonCropId } from './farmEconomy';
import { rumor } from './rumor';

/** 목수에게 집 한 채를 짓는 데 내는 비용 (닢) */
export const HOUSE_BUILD_COST = 60;
/** 집이 완공되기까지 걸리는 시간 (3일 = 4320분) */
export const HOUSE_BUILD_MINS = 3 * 1440;

/** 지금 집 지을 수 있는 남쪽 새터 빈 부지 하나를 고른다 */
export function freeBuildLot(): { x: number; y: number; w: number; h: number } | null {
  for (const lot of SOUTH_BUILD_LOTS) {
    const taken = G.constructions.some((s) => s.x === lot.x && s.y === lot.y);
    if (taken) continue;
    let clear = true;
    for (let dy = 0; dy < lot.h && clear; dy++) {
      for (let dx = 0; dx < lot.w; dx++) {
        if (bidA[I(lot.x + dx, lot.y + dy)] >= 0) {
          clear = false;
          break;
        }
      }
    }
    if (clear) return lot;
  }
  return null;
}

/** 지금 일할 수 있는 목수 */
export function activeCarpenter(): Npc | undefined {
  return G.npcs.find(
    (n) =>
      n.job === '목수 겸 수레공' &&
      !n.fugitive &&
      !n.transforming &&
      (n.jailedUntil ?? 0) <= G.mins &&
      n.body.몸통.hp > 6 &&
      n.body.머리.hp > 2 &&
      lostParts(n.body).length < 2,
  );
}

export const buildSiteById = (id: number | undefined): ConstructionSite | undefined =>
  id === undefined ? undefined : G.constructions.find((s) => s.id === id);

/** 완공된 건설 부지를 실제 지도(벽·바닥·문·가구·Building)에 세운다 (완공 시 & 저장 불러오기 시) */
export function applyBuiltHouse(site: ConstructionSite): Building {
  const existing = site.houseIdx !== undefined ? B[site.houseIdx] : B.find((b) => b.name === site.name);
  if (existing) return existing;
  const bid = B.length;
  const floors: Pos[] = [];
  for (let dy = 0; dy < site.h; dy++) {
    for (let dx = 0; dx < site.w; dx++) {
      const x = site.x + dx;
      const y = site.y + dy;
      const i = I(x, y);
      bidA[i] = bid;
      const isDoor = x === site.doorX && y === site.doorY;
      const isEdge = dx === 0 || dx === site.w - 1 || dy === 0 || dy === site.h - 1;
      if (isDoor) {
        tile[i] = DOOR;
      } else if (isEdge) {
        tile[i] = WALL;
      } else {
        tile[i] = FLOOR;
        floors.push([x, y]);
      }
    }
  }
  const b: Building = {
    id: bid,
    name: site.name,
    door: [site.doorX, site.doorY],
    floors,
    money: 10,
    hunger: 0,
    tier: '중하',
    householdLabel: site.forGuard ? '경비병 새집' : '이주민 새집',
  };
  ensureHouseFields(b);
  B.push(b);
  houses.push(b);
  furnishNewHouse(b);
  site.houseIdx = bid;
  return b;
}

/** 목수에게 건축비를 내고 남쪽 새터에 새 집 공사를 시작한다 */
export function startHouseConstruction(
  settlers: Npc[],
  forGuard = false,
  payerHouse?: Building,
): ConstructionSite | null {
  const lot = freeBuildLot();
  const carp = activeCarpenter();
  if (!lot || !carp) return null;
  if (payerHouse) {
    if (payerHouse.money < HOUSE_BUILD_COST) return null;
    payerHouse.money -= HOUSE_BUILD_COST;
    payerHouse.dailySpent = (payerHouse.dailySpent ?? 0) + HOUSE_BUILD_COST;
  }
  ensureHouseFields(carp.home);
  carp.home.money += HOUSE_BUILD_COST;
  carp.home.dailyEarned = (carp.home.dailyEarned ?? 0) + HOUSE_BUILD_COST;

  const siteNum = G.constructions.length + 1;
  const site: ConstructionSite = {
    id: G.nextSiteId++,
    x: lot.x,
    y: lot.y,
    w: lot.w,
    h: lot.h,
    doorX: lot.x + Math.floor(lot.w / 2),
    doorY: lot.y + lot.h - 1,
    name: forGuard ? `경비병 새집 ${siteNum}` : `남쪽 새집 ${siteNum}`,
    forGuard,
    settlerIds: settlers.map((s) => s.id),
    startedAt: G.mins,
    finishAt: G.mins + HOUSE_BUILD_MINS,
    carpenterId: carp.id,
    status: 'building',
  };
  G.constructions.push(site);
  for (const s of settlers) {
    s.buildSiteId = site.id;
    s.path = [];
  }
  if (payerHouse === P.home || settlers.some((n) => n.home === P.home) || awareOf(site.doorX, site.doorY, 'sight')) {
    log(`${J(who(carp), '에게', '에게')} ${HOUSE_BUILD_COST}닢을 치르고 남쪽 새터에 ${J(site.name, '을', '를')} 짓기 시작했다. 완공까지는 사흘 걸린다.`);
  }
  rumor(`남쪽 농지길 아래에 ${site.name} 터를 닦는 망치 소리가 울린다.`);
  return site;
}

/** 매 턴 완공 시각이 된 공사장을 실제 집으로 바꾼다 */
export function stepConstructions() {
  if (!G.constructions.length) return;
  const d = dayOf();
  for (const site of G.constructions) {
    if (site.status !== 'building' || G.mins < site.finishAt) continue;
    site.status = 'done';
    const home = applyBuiltHouse(site);
    home.money = site.forGuard ? 14 : 10;
    home.hunger = 0;
    const settlers = G.npcs.filter((n) => site.settlerIds.includes(n.id));
    const playerHousehold = settlers.some((n) => n.home === P.home);
    for (const s of settlers) {
      s.home = home;
      s.buildSiteId = undefined;
      s.key = null;
      s.path = [];
      const bed = home.beds?.[0] ?? home.floors[0];
      if (bed) {
        s.x = bed[0];
        s.y = bed[1];
      }
    }
    const need = Math.max(1, dailyMealsOf(home));
    home.pantry![WHEAT_ID] = Math.max(2, Math.ceil((need * 3) / CROPS[WHEAT_ID].foodMeals));
    if (settlers.some((m) => m.job === '농부')) {
      const plot = assignHousePlot(home);
      const cid = seasonCropId(seasonOf(d));
      if (plot.length) home.seeds![CROPS[cid].seedItem] = Math.min(plot.length, 16);
    }
    if (family(home).length) {
      if (playerHousehold || home === P.home || awareOf(...outsideOf(home), 'sight')) {
        log(`사흘 공사를 마치고 남쪽 새터에 ${J(site.name, '이', '가')} 완공되었다! 새 식구가 짐을 푼다.`);
      }
      rumor(`남쪽 새터에 ${J(site.name, '이', '가')} 다 지어져 새 식구가 들었대.`);
    }
  }
}

/** 돈 없이 들어와 거리를 배회하는 이주민을 처리한다 (기한이 지나면 떠나거나 뒤틀린 자가 된다) */
export function stepNomads() {
  for (const n of G.npcs.slice()) {
    if (!n.nomad) continue;
    if (G.tick % 180 === 0) addTrauma(n, 10, 'hunger');
    if (G.mins < n.nomad.leaveAt) continue;
    if (chance(0.45) || n.tr.자기보호 < 45) {
      G.foes.push({
        kind: 'tw',
        name: `${n.name}이었던 것`,
        x: Math.max(2, Math.min(n.x, n.x)),
        y: n.y,
        hp: 26 + R(12),
        max: 38,
        armor: 2,
        dmg: 6,
        hit: 0.72,
        sleep: 0,
        aggr: true,
        sight: 7,
        desc: `집 한 칸 얻지 못한 채 거리를 떠돌다 끝내 뒤틀린 것.`,
        origin: n.name,
        originHome: null,
        mat: n.mat,
        settled: true,
        born: G.mins,
      });
      const awareness = n.home === P.home ? 'seen' : awareOf(n.x, n.y, 'sound');
      if (awareness === 'seen') log(`집 지을 돈 없이 바깥을 배회하던 ${J(who(n), '이', '가')} 끝내 버티지 못하고 뒤틀려 버렸다!`);
      else if (awareness === 'heard') log('멀리서 길가 쪽 비명이 들린다.');
      rumor(`거리를 떠돌던 이주민 하나가 집도 못 짓고 뒤틀렸대…`);
      removeNpc(n);
    } else {
      if (n.home === P.home || awareOf(n.x, n.y, 'sight')) {
        log(`집을 지을 돈을 마련하지 못한 ${J(who(n), '은', '는')} 등잔주를 떠나 다른 고장으로 발길을 돌렸다.`);
      }
      rumor(`정착하려던 떠돌이 이주민이 집값을 못 내고 마을을 떠났대.`);
      removeNpc(n);
    }
  }
}
