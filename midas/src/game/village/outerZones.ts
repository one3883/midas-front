// 성 밖 네 지대의 드문 재료.
//   - 주인공: 그 지대 안에서 곁에 아무도 없을 때 말 걸기(대화 키)를 누르면 주변을 뒤져 재료 하나를 찾는다 (지대마다 하루 한 번, 기력 8)
//   - 원정대(village/expedition.ts): 쉬는 헌터·경비병이 북문 초소·동쪽 철교로 나가 재료와 짐승 전리품을 가져온다
//   - 장인의 영감(village/artisanMood.ts): 가죽·고기 대신 그날 장인이 떠올린 지대의 재료 한 개를 받는다

import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Pos } from '../core/types';
import { EXIT_E, area, pass } from '../map/map';
import { place, places, tileSize } from '../map/town';
import { P } from '../player/player';
import { BAG_FULL_MSG, hasRoom, ITEM_NAMES } from '../player/inventory';
import { spendStamina } from '../player/stamina';
import { log } from '../ui/log';
import { receive } from '../player/pickup';

export interface OuterZone {
  zone: string; // tmx district 이름
  mat: string; // 나오는 재료 (village/goods.ts)
  outpost: '북문 초소' | '동쪽 철교';
  /** 원정 이름 */
  trip: string;
  /** 주인공이 뒤질 때 보이는 것 */
  find: string;
}

export const OUTER_ZONES: OuterZone[] = [
  { zone: '바이킹 영지', mat: 'fortIron', outpost: '북문 초소', trip: '영지 순찰', find: '바이킹 목책 너머 모닥불 터에서 단단한 고철 조각을 주웠다.' },
  { zone: '가을빛 구릉', mat: 'ruinStone', outpost: '북문 초소', trip: '구릉 순찰', find: '무너진 바위 턱 밑에서 옛 무늬가 남은 돌조각을 주웠다.' },
  { zone: '고대 단풍 숲', mat: 'mapleResin', outpost: '북문 초소', trip: '고목 숲 순찰', find: '고대 숲의 붉은 줄기를 그어 끈끈한 진을 병에 받았다.' },
  { zone: '요정의 심연', mat: 'mutantScale', outpost: '동쪽 철교', trip: '심연 토벌', find: '보랏빛 연못가에서 기묘하게 빛나는 비늘 한 장을 벗겼다.' },
];

const DISTRICTS = places
  .filter((p) => p.type === 'district')
  .map((p) => ({
    name: p.name,
    x: Math.floor(Number(p.x) / tileSize),
    y: Math.floor(Number(p.y) / tileSize),
    w: Math.round(Number(p.width ?? 0) / tileSize),
    h: Math.round(Number(p.height ?? 0) / tileSize),
  }));

export function outerZoneAt(x: number, y: number): OuterZone | undefined {
  const d = DISTRICTS.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  return d ? OUTER_ZONES.find((z) => z.zone === d.name) : undefined;
}

export const outerZoneOfMat = (mat: string | undefined) => OUTER_ZONES.find((z) => z.mat === mat);

const hasPlace = (name: string) => places.some((p) => p.name === name);

/** 한 점에서 가장 가까운 걸을 수 있는 칸 몇 개 */
function walkableNear(p: Pos, want = 6): Pos[] {
  for (let r = 1; r <= 24; r++) {
    const spots = area(p, r).filter(([x, y]) => pass(x, y));
    if (spots.length >= want || r === 24) return spots.length ? spots : [p];
  }
  return [p];
}

/** 원정대가 가서 머무는 칸 (지대의 표지 자리 근처) */
export const zoneSpots: Record<string, Pos[]> = (() => {
  const out: Record<string, Pos[]> = {};
  for (const z of OUTER_ZONES) {
    const d = DISTRICTS.find((r) => r.name === z.zone);
    const mark: Pos | null =
      z.zone === '요정의 심연' && hasPlace('산악 요새 던전 입구') ? place('산악 요새 던전 입구')
        : z.zone === '가을빛 구릉' ? [60, 197] // 구역 네모의 한가운데는 성벽 자리라, 남문에서 걸어 닿는 들판을 쓴다
          : d ? [d.x + (d.w >> 1), d.y + (d.h >> 1)] : null;
    out[z.zone] = mark ? walkableNear(mark, 10) : [];
  }
  return out;
})();

/** 원정대가 모이는 초소 칸. 북문 초소 표지가 없는 옛 지도면 던전 입구 쪽으로 대신한다 */
export const outpostSpots: Record<OuterZone['outpost'], Pos[]> = {
  '북문 초소': walkableNear(hasPlace('북문 초소') ? place('북문 초소') : hasPlace('산악 요새 던전 입구') ? place('산악 요새 던전 입구') : EXIT_E, 6),
  '동쪽 철교': walkableNear(hasPlace('동쪽 철교') ? place('동쪽 철교') : EXIT_E, 6),
};

const GATHER_STAMINA = 8;

/**
 * 주인공이 바깥 지대에서 주변을 뒤진다 (player/actions.ts talk: 곁에 아무도 없을 때).
 * 지대 밖이면 false
 */
export function tryGatherOuter(afterGather?: () => void): boolean {
  const z = outerZoneAt(P.x, P.y);
  if (!z) return false;
  const d = dayOf();
  if (G.outerGathered[z.zone] === d) {
    log(`${z.zone}에서 쓸 만한 것은 오늘 이미 다 뒤졌다.`);
    return true;
  }
  if (!hasRoom(P.inv, z.mat)) {
    log(BAG_FULL_MSG);
    return true;
  }
  if (!spendStamina(GATHER_STAMINA, `${z.zone}을 뒤지기`)) return true;
  G.outerGathered[z.zone] = d;
  receive(z.mat, 1);
  log(`${z.find} (${ITEM_NAMES[z.mat] ?? z.mat} +1)`);
  afterGather?.(); // 손으로 뒤지는 일이라 팔 불이익 시간을 부르는 쪽이 더한다 (player/actions.ts)
  return true;
}
