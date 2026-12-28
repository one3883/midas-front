// 돈 없이 온 이주민의 끝(stepNomads)과, 성 밖에 집을 짓던 옛 저장의 뒤처리.
//
// 성 밖에는 아무도 살지 않는다(2026-12-27 결정). 새 식구는 영주 소유 빈집을 사거나 정거장 숙소에 묵고, 그럴 돈도 없으면
// 거리를 떠돌다 다른 고장으로 떠나거나 뒤틀린 자가 된다. 새집 짓기는 2026-12-28에 없앴다.

import { TWISTED_BODY } from '../units/twistedBody';
import { J } from '../core/korean';
import { awareOf } from './awareness';
import { P } from '../player/player';
import { chance, R } from '../core/random';
import { G } from '../core/state';
import type { ConstructionSite, Npc } from '../core/types';
import { B, VISIT, goneBuilding, houses } from '../map/map';
import { fieldOwner } from '../map/traces';
import { log } from '../ui/log';
import { lostParts } from '../units/body';
import { removeNpc, who } from '../units/people';
import { addTrauma } from '../units/people';
import { checkInMigrants, lendLordHouse } from './lodging';
import { rumor } from './rumor';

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

/** 옛 저장의 다 지은 새집: 건물 번호가 어긋나지 않게 빈자리만 세운다 */
export function applyGoneHouse(site: ConstructionSite) {
  site.houseIdx = goneBuilding(site.name).id;
}

/**
 * 불러온 뒤 한 번: 없앤 집(나무꾼 집·성 밖 새집)에 살거나 새집을 기다리던 사람을 성 안으로 옮긴다.
 * 식구끼리 영주 소유 빈집으로 가고, 빈집이 없으면 숙소에 들거나 거리로 나선다. 주인공은 주인공 집으로 간다
 */
export function rehomeFromGone() {
  if (P.home.gone) P.home = houses[5];
  const groups = new Map<string, Npc[]>();
  for (const n of G.npcs) {
    if (!n.home.gone && n.buildSiteId === undefined) continue;
    const key = n.home.gone ? `home${n.home.id}` : `site${n.buildSiteId}`;
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  for (const members of groups.values()) {
    const old = members.find((n) => n.home.gone)?.home;
    for (const n of members) {
      n.buildSiteId = undefined;
      n.path = [];
      n.key = null;
      if (n.home.gone) n.home = VISIT;
    }
    if (lendLordHouse(members)) {
      const h = members[0].home;
      h.householdLabel = '이주민 집';
      if (old) {
        h.money += old.money;
        for (const [id, n] of Object.entries(old.pantry ?? {})) h.pantry![id] = (h.pantry![id] ?? 0) + n;
      }
      continue;
    }
    if (old) members[0].purse = (members[0].purse ?? 0) + old.money;
    if (!checkInMigrants(members)) for (const n of members) n.nomad = { arrivedAt: G.mins, leaveAt: G.mins + 2 * 1440 };
  }
  for (const b of B) if (b.gone) { b.money = 0; b.pantry = {}; }
  for (let i = 0; i < fieldOwner.length; i++) if (B[fieldOwner[i]]?.gone) fieldOwner[i] = -1; // 부치던 밭은 주인 없는 밭이 된다
  G.constructions = G.constructions.filter((s) => s.status === 'done');
}

/** 돈 없이 들어와 거리를 배회하는 이주민을 처리한다 (기한이 지나면 떠나거나 뒤틀린 자가 된다) */
export function stepNomads() {
  for (const n of G.npcs.slice()) {
    if (!n.nomad) continue;
    if (G.tick % 180 === 0) addTrauma(n, 10, 'hunger');
    if (G.mins < n.nomad.leaveAt) continue;
    if (chance(0.45) || n.tr.자기보호 < 45) {
      R(12); // 옛 체력 굴림. 난수 순서를 지키려고 남긴다
      G.foes.push({
        kind: 'tw',
        name: `${n.name}이었던 것`,
        x: Math.max(2, Math.min(n.x, n.x)),
        y: n.y,
        ...TWISTED_BODY,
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
      if (awareness === 'seen') log(`집 지을 돈 없이 마을을 떠돌던 ${J(who(n), '이', '가')} 끝내 버티지 못하고 뒤틀려 버렸다!`);
      else if (awareness === 'heard') log('멀리서 길가 쪽 비명이 들린다.');
      rumor(`거리를 떠돌던 이주민 하나가 집도 못 짓고 뒤틀렸대…`);
      removeNpc(n);
    } else {
      if (n.home === P.home || awareOf(n.x, n.y, 'sight')) {
        log(`집을 지을 돈을 마련하지 못한 ${J(who(n), '은', '는')} 엠버리를 떠나 다른 고장으로 발길을 돌렸다.`);
      }
      rumor(`정착하려던 떠돌이 이주민이 집값을 못 내고 마을을 떠났대.`);
      removeNpc(n);
    }
  }
}
