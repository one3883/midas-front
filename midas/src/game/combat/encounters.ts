// 마을 바깥(숲·강가·서쪽 황무지·버려진 밭) 길 위 조우 (로드사이드 인카운터).
// - 진행 방향 8~12칸 앞 나무·바위 뒤편에 배치하고, 거리 6~7칸에서 먼저 선택창을 띄운다.
// - 마을 주민 워프 없이 외지인·위기 개체·강가 안개 뒤틀린 자만 다루며, P.gone 시뮬레이션에선 비활성.

import { J } from '../core/korean';
import { eventRandom, chance, rpick } from '../core/random';
import { G } from '../core/state';
import { hourOf } from '../core/time';
import type { ChoiceOption, Foe, Pos } from '../core/types';
import { CROP_IDS } from '../map/crops';
import { I, W, epass, forestT, hideout, houses, inBasin, inMine, inWalls, indoor, riverX, tile } from '../map/map';
import { MINE_RULES } from '../rules/gathering';
import { bfs, cheb, D8 } from '../map/path';
import { FIELD_ROCK, RIVER, STALL, TREE, WALL, WILD } from '../map/tiles';
import { ITEM_NAMES, countItem, removeItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { face } from '../units/awareness';
import { TW_MATS, makeBear, makeFox, makeSnake, sixleg, wandBandit } from '../units/foes';
import { GOODS } from '../village/goods';
import { attachBanditLife, attachWildTwistedLife } from '../village/lifeStories';
import { CB, startCombat } from './combat';
import { outingOn } from './outing';

export const ROAD_ENCOUNTER_COOLDOWN = 1440;
const FOOD_FEED_IDS = ['meat', 'bread', 'stew', 'milk', 'egg', ...CROP_IDS];

export const canTriggerRoadEncounter = () => G.mins - (G.lastRoadEncounterMins ?? -9999) >= ROAD_ENCOUNTER_COOLDOWN;

export function markRoadEncounter(kind: string) {
  G.lastRoadEncounterMins = G.mins;
  G.lastRoadEncounterKind = kind;
  P.lastEnc = G.mins;
}

export const roadsideCombatHooks: {
  stopWalk?: () => void;
  tryRoadTrace?: () => boolean;
} = {};

/** 미다스 강가 안개 인접 여부 */
export function nearMidasMist(x = P.x, y = P.y): boolean {
  const rx = riverX(y);
  return rx < W && tile[I(rx, y)] === RIVER && Math.abs(rx - 1 - x) <= 8;
}

/** 마을 바깥 외곽(숲·강가·서쪽 황무지·버려진 밭)인지 판별 */
export function isOutskirtSpot(x: number, y: number): boolean {
  if (indoor(x, y)) return false;
  if (!inBasin(x, y) || nearMidasMist(x, y)) return true;
  if (tile[I(x, y)] === WILD) return true;
  const nearTownDoor = houses.some(
    (h) => h !== hideout && Math.max(Math.abs(x - h.door[0]), Math.abs(y - h.door[1])) <= 11,
  );
  if (nearTownDoor) return false;
  const nearHideoutArea = Math.max(Math.abs(x - hideout.door[0]), Math.abs(y - hideout.door[1])) <= 18;
  if (nearHideoutArea) return true;
  // 성벽 안은 경비가 도는 마을이다. 광장 무대·진열대나 정원 나무가 있어도 길 위 매복 자리가 아니다
  if (inWalls(x, y)) return false;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W) continue;
      const t = tile[I(nx, ny)];
      if (t === TREE || t === FIELD_ROCK || t === STALL) return true;
    }
  }
  return forestT.some(([fx, fy]) => Math.max(Math.abs(fx - x), Math.abs(fy - y)) <= 2);
}

/** 진행 방향 minD~maxD칸 앞의 나무·바위 뒤편 통과 가능 칸을 찾는다 */
export function findAheadCoverSpot(minD = 8, maxD = 12): Pos | null {
  const [fx0, fy0] = P.facing ?? [1, 0];
  const fx = fx0 === 0 && fy0 === 0 ? 1 : Math.sign(fx0);
  const fy = fx0 === 0 && fy0 === 0 ? 0 : Math.sign(fy0);
  const px = -fy;
  const py = fx;

  let best: Pos | null = null;
  let bestScore = -1e9;
  const scanRange = (dMin: number, dMax: number, latMax: number) => {
    for (let d = dMin; d <= dMax; d++) {
      for (let lat = -latMax; lat <= latMax; lat++) {
        const cx = P.x + fx * d + px * lat;
        const cy = P.y + fy * d + py * lat;
        if (!epass(cx, cy)) continue;
        if (G.foes.some((f) => f.x === cx && f.y === cy)) continue;
        if (G.npcs.some((n) => n.x === cx && n.y === cy)) continue;
        let cover = 0;
        for (const [dx, dy] of D8) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (tx < 0 || ty < 0 || tx >= W) continue;
          const t = tile[I(tx, ty)];
          if (t === TREE || t === FIELD_ROCK || t === WALL || t === STALL) cover += 12;
          else if (t === WILD) cover += 3;
        }
        const distPenalty = Math.abs(lat) * 2 + Math.abs(d - 10);
        const score = cover - distPenalty;
        if (score > bestScore) {
          bestScore = score;
          best = [cx, cy];
        }
      }
    }
  };
  scanRange(minD, maxD, 4);
  if (!best) scanRange(Math.max(5, minD - 2), maxD + 3, 7);
  return best;
}

function makeRoadTwisted(x: number, y: number): Foe {
  const [m, c, part, desc] = rpick(TW_MATS);
  const tw: Foe = {
    kind: 'tw',
    name: '뒤틀린 자',
    mat: m,
    twistedPart: part,
    x,
    y,
    hp: 40,
    max: 40,
    armor: 2,
    dmg: 4,
    hit: 0.55,
    color: c,
    sleep: 0,
    aggr: true,
    sight: 7,
    slow: true,
    desc: `${J(m, '이', '가')} ${part}에서 뒤틀린 자. ${desc}.`,
  };
  attachWildTwistedLife(tw);
  return tw;
}

function makeBanditPair(): Foe[] {
  const b1: Foe = {
    kind: 'bandit',
    name: '도적',
    x: 0,
    y: 0,
    hp: 12,
    max: 12,
    armor: 0,
    dmg: 3,
    hit: 0.55,
    sleep: 0,
    aggr: true,
    sight: 12,
    desc: '황무지 길목을 지키는 도적. 칼과 돌팔매를 들었다.',
  };
  attachBanditLife(b1);
  return [b1, wandBandit(0, 0)];
}

/** 마주칠 무리 하나 (위기 연동 · 미다스 강가 · 일반 황무지, 연속 중복 방지) */
function pickEncounterWithKind(night: boolean, mist: boolean, ignoreKindFilter: boolean): { kind: string; group: Foe[] } {
  const prev = ignoreKindFilter ? '' : G.lastRoadEncounterKind;

  if (!mist && G.crisis?.kind === 'bandit' && prev !== 'crisisBandit') {
    return { kind: 'crisisBandit', group: makeBanditPair() };
  }
  if (!mist && G.crisis?.kind === 'bear' && prev !== 'crisisBear') {
    return { kind: 'crisisBear', group: [makeBear(0, 0)] };
  }

  const r = eventRandom();
  if (r < (night ? 0.65 : 0.62) && prev !== 'wildlife') {
    const wr = eventRandom();
    const g: Foe[] = [];
    if (wr < (night ? 0.45 : 0.28)) {
      const c = 2 + (chance(0.4) ? 1 : 0);
      for (let k = 0; k < c; k++) {
        g.push({
          kind: 'dog',
          name: '들개',
          x: 0,
          y: 0,
          hp: 4,
          max: 4,
          armor: 0,
          dmg: 2,
          hit: 0.4,
          sleep: 0,
          aggr: true,
          sight: 10,
          desc: '황무지의 굶주린 들개. 몇 마리가 한 무리로 다닌다.',
        });
      }
    } else if (wr < (night ? 0.65 : 0.48)) {
      g.push(makeBear(0, 0));
    } else if (wr < (night ? 0.78 : 0.62)) {
      const c = 1 + (chance(0.4) ? 1 : 0);
      for (let k = 0; k < c; k++) g.push(makeSnake(0, 0));
    } else if (wr < (night ? 0.9 : 0.78)) {
      const c = 1 + (chance(0.5) ? 1 : 0);
      for (let k = 0; k < c; k++) {
        g.push({
          kind: 'beast',
          name: '가시등 도마뱀',
          x: 0,
          y: 0,
          hp: 10,
          max: 10,
          armor: 1,
          dmg: 3,
          hit: 0.5,
          sleep: 0,
          aggr: true,
          sight: 8,
          color: [150, 110, 80],
          desc: '알둥지 현자가 빚다 버린 생물이 황무지에서 야생화했다. 대륙 생물 도감에도 없는 모양이다.',
        });
      }
    } else if (chance(0.45)) {
      g.push(makeFox(0, 0));
    } else {
      const c = 2 + (chance(0.5) ? 1 : 0);
      for (let k = 0; k < c; k++) g.push(sixleg(0, 0));
    }
    return { kind: 'wildlife', group: g };
  }

  if (r < 0.85 && prev !== 'bandit') {
    return { kind: 'bandit', group: makeBanditPair() };
  }
  if (prev !== 'twisted') {
    return { kind: 'twisted', group: [makeRoadTwisted(0, 0)] };
  }
  return { kind: 'wildlife', group: [makeBear(0, 0)] };
}

function placeClusterAround(group: Foe[], center: Pos, guardOnly: boolean) {
  const spots: Pos[] = [center];
  for (const [dx, dy] of D8) {
    const nx = center[0] + dx;
    const ny = center[1] + dy;
    if (epass(nx, ny) && !G.foes.some((f) => f.x === nx && f.y === ny)) spots.push([nx, ny]);
  }
  const hostile = group[0]!.kind !== 'sixleg' && group[0]!.kind !== 'fox';
  group.forEach((f, i) => {
    const s = spots[i] ?? center;
    f.x = s[0];
    f.y = s[1];
    if (hostile) face(f, P.x - f.x, P.y - f.y);
    else f.facing = rpick(D8) as Pos;
    if (guardOnly) {
      f.roadGuard = true;
      f.roadPrompted = false;
      f.leaveAt ??= G.mins + 240;
    }
    G.foes.push(f);
  });
}

/**
 * 마을 바깥을 걸을 때 부른다.
 * - force === true(헌터 동행): 바로 곁에 스폰해 즉시 전투.
 * - 평소 외곽 이동: 최근 쿨타임 확인 후 진행 방향 8~12칸 앞 나무·바위 뒤편에 배치 (강가 안개면 배회 뒤틀린 자 유도 우선).
 */
export function maybeEncounter(force: boolean) {
  // 도망자 신분이 남는 본편에서는 길 위 조우가 난다. 6장은 대본 싸움(도적·숲의 왕)이 있어 막아 둔다
  if (CB || G.paused || G.dead || P.gone || pMonster() || (P.fugitive && P.story !== 'main')) return;
  if (outingOn()) return; // 외출 길에는 정해진 싸움만 있다 (outing.ts)
  if (!isOutskirtSpot(P.x, P.y)) return;

  const h = hourOf();
  const night = h >= 21 || h < 5;
  // 남문 밖 빈 움막: 아무도 살지 않는 집에는 떠도는 것들이 드나들어, 곁을 지나면 길 위 조우가 두 배로 잦다
  const nearEmptyHut = P.home !== hideout && !G.npcs.some((n) => n.home === hideout) && Math.max(Math.abs(P.x - hideout.door[0]), Math.abs(P.y - hideout.door[1])) <= 10;
  // 동쪽 광산: 바위 틈과 파헤친 구덩이에 사나운 것들이 깃든다. 확률만 높이고 뽑기 횟수·순서는 그대로다
  const nearMine = inMine(P.x, P.y, MINE_RULES.nearPad);
  if (!force) {
    if (!canTriggerRoadEncounter()) return;
    if (!chance((G.crisis ? 0.04 : 0.025) * (nearEmptyHut ? 2 : 1) * (nearMine ? MINE_RULES.encounterMul : 1))) return;
    if (nearEmptyHut) log('비어 있는 움막 쪽에서 인기척이 난다. 빈집에는 떠도는 것들이 드나든다.');
    else if (nearMine) log('광산 바위 틈에서 무언가 긁는 소리가 난다. 파헤친 구덩이에는 사나운 것들이 깃든다.');
  }

  const mist = nearMidasMist();
  if (!force && G.lastRoadEncounterKind !== 'trace' && !G.crisis && chance(0.2) && roadsideCombatHooks.tryRoadTrace?.()) {
    return;
  }

  // 헌터 동행(force)은 기존처럼 바로 곁에서 즉시 전투
  if (force) {
    const picked = pickEncounterWithKind(night, mist, true);
    const g = picked.group;
    markRoadEncounter(picked.kind);
    const spots: Pos[] = [];
    for (let r = 1; r <= 2; r++) {
      for (const [dx, dy] of D8) {
        const x = P.x + dx * r;
        const y = P.y + dy * r;
        if (epass(x, y) && !G.foes.some((f) => f.x === x && f.y === y) && !spots.some((s) => s[0] === x && s[1] === y)) spots.push([x, y]);
      }
    }
    const hostile = g[0]!.kind !== 'sixleg' && g[0]!.kind !== 'fox';
    g.forEach((f, i) => {
      const s = spots[i] || [P.x + 1, P.y];
      f.x = s[0];
      f.y = s[1];
      if (hostile) face(f, P.x - f.x, P.y - f.y);
      else f.facing = rpick(D8) as Pos;
      G.foes.push(f);
    });
    if (!hostile) {
      log(
        g[0]!.kind === 'fox'
          ? '바위 틈에서 붉은 여우가 고개를 내민다. 경계하는 눈치다. 건드리지 않으면 덤비지 않는다.'
          : '바위 너머에서 여섯다리 짐승 무리가 풀뿌리를 캐다 고개를 든다. 경계하는 눈치다. 건드리지 않으면 덤비지 않는다.',
      );
      return;
    }
    startCombat(g, '발견');
    return;
  }

  const spot = findAheadCoverSpot(8, 12);
  if (!spot) return;

  // 미다스 강가 안개 근처: 연속 중복이 아니면 배회 중인 기존 뒤틀린 자(반경 25칸) 유도 우선, 없으면 사연 있는 뒤틀린 자 생성
  if (mist && !G.crisis && G.lastRoadEncounterKind !== 'mistTwisted') {
    markRoadEncounter('mistTwisted');
    const wanderTw = G.foes.find(
      (f) =>
        f.kind === 'tw' &&
        !f.forestKing &&
        !f.hidden &&
        !f.aquatic &&
        !f.follow &&
        !f.settled &&
        (f.calmUntil ?? -1) <= G.mins &&
        cheb(P, f) <= 25,
    );
    if (wanderTw) {
      wanderTw.roadGuard = true;
      wanderTw.roadPrompted = false;
      wanderTw.anchor = spot;
      wanderTw.targetPos = spot;
      wanderTw.path = bfs(wanderTw.x, wanderTw.y, spot[0], spot[1]) ?? [];
      log('미다스 강가 짙은 안개 너머로 묵직한 발소리가 강변 쪽으로 다가온다.');
      return;
    }
    const tw = makeRoadTwisted(spot[0], spot[1]);
    placeClusterAround([tw], spot, true);
    log('미다스 강가 안개 속 바위 뒤편에서 삐걱이는 갑옷 소리가 들린다.');
    return;
  }

  const picked = pickEncounterWithKind(night, mist, false);
  const group = picked.group;
  markRoadEncounter(picked.kind);
  const hostile = group[0]!.kind !== 'sixleg' && group[0]!.kind !== 'fox';
  placeClusterAround(group, spot, hostile);
  if (!hostile) {
    log(
      group[0]!.kind === 'fox'
        ? '앞쪽 나무 밑동 뒤에서 붉은 여우가 고개를 내민다.'
        : '앞쪽 바위 너머에서 여섯다리 짐승 무리가 풀뿌리를 캔다.',
    );
  } else if (group[0]!.kind === 'bandit') {
    log('앞쪽 수풀과 바위 뒤편에서 낯선 그림자들이 몸을 숨기고 길목을 살핀다.');
  } else if (group[0]!.kind === 'bear') {
    log('앞쪽 나무 그늘에서 거친 숨소리와 흙 파헤치는 소리가 들려온다.');
  } else {
    log('저만치 앞 바위 뒤편에 무언가 도사리고 있는 기척이 느껴진다.');
  }
}

export function hasCoverNearPlayer(): boolean {
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const nx = P.x + dx;
      const ny = P.y + dy;
      if (nx < 0 || ny < 0 || nx >= W) continue;
      const t = tile[I(nx, ny)];
      if (t === TREE || t === FIELD_ROCK || t === STALL) return true;
    }
  }
  return false;
}

/** 6~7칸 이내로 접근한 로드사이드 조우에 대해 전투 전 선제 선택창을 연다 */
export function stepRoadGuardProximity(): boolean {
  if (P.gone || CB || G.paused || G.dead || pMonster()) return false;
  const lead = G.foes.find(
    (f) =>
      f.roadGuard &&
      !f.roadPrompted &&
      !f.fleeing &&
      !f.hidden &&
      (f.calmUntil ?? -1) <= G.mins &&
      cheb(P, f) <= 7,
  );
  if (!lead) return false;

  const group = G.foes.filter(
    (f) => f === lead || (f.roadGuard && !f.roadPrompted && !f.fleeing && cheb(f, lead) <= 4),
  );
  for (const m of group) m.roadPrompted = true;
  roadsideCombatHooks.stopWalk?.();

  const d = cheb(P, lead);
  const foodId = FOOD_FEED_IDS.find((id) => countItem(P.inv, id) > 0);
  const foodLabel = foodId ? ITEM_NAMES[foodId] ?? GOODS[foodId]?.name ?? foodId : '';
  const desc =
    lead.kind === 'bandit'
      ? `앞쪽 바위 뒤(${d}칸 거리)에서 도적들이 길목을 노리고 있다.${G.crisis?.kind === 'bandit' ? ' 마을의 도적 소동과 이어진 무리인 듯하다.' : ''}`
      : lead.kind === 'bear'
        ? `나무 그늘(${d}칸 거리)에서 커다란 곰이 흙을 긁으며 이쪽 냄새를 맡고 있다.${G.crisis?.kind === 'bear' ? ' 최근 마을 가축과 길을 위협하던 곰이다.' : ''}`
        : lead.kind === 'tw'
          ? `${nearMidasMist() ? '강가 안개 속' : '길가 바위 뒤'}(${d}칸 거리)에서 ${lead.mat ?? ''} 갑옷으로 뒤틀린 자${lead.life?.humanName ? `(옛 이름: ${lead.life.humanName})` : ''}가 낮게 웅얼거린다.`
          : `앞쪽 수풀(${d}칸 거리)에서 ${J(lead.name, '이', '가')} 경계하며 길을 막고 있다.`;

  const opts: ChoiceOption[] = [
    {
      label: '수풀에 몸을 숨겨 지나간다',
      fn: () => {
        const h = hourOf();
        const night = h >= 21 || h < 5;
        const pHide = Math.min(0.92, 0.58 + (hasCoverNearPlayer() ? 0.22 : 0) + (night ? 0.14 : 0));
        if (chance(pHide)) {
          for (const m of group) {
            m.roadGuard = false;
            m.calmUntil = G.mins + 180;
            m.aggr = false;
            m.fleeing = true;
          }
          log('수풀과 바위 그늘에 몸을 낮춰 기척을 들키지 않고 조용히 지나쳤다.');
        } else {
          for (const m of group) m.roadGuard = false;
          log('몸을 숨기려다 발밑 마른 가지가 부러졌다! 상대가 곧장 이쪽을 노려본다.');
          startCombat(group, '발견');
        }
      },
    },
    {
      label: foodId
        ? `고기·빵(${foodLabel} 1개)을 던져 진정시킨다`
        : '먹이를 던져 진정시킨다 (가진 음식 없음)',
      disabled: !foodId,
      fn: () => {
        if (!foodId || !removeItem(P.inv, foodId, 1)) return;
        for (const m of group) {
          m.roadGuard = false;
          m.calmUntil = G.mins + 360;
          m.aggr = false;
          m.provoked = false;
          if (m.kind === 'tw') {
            m.needTier = Math.min(3, (m.needTier ?? 0) + 1);
            if (!m.origin) m.fleeing = true;
          } else {
            m.fleeing = true;
          }
        }
        log(
          lead.kind === 'bandit'
            ? `${J(foodLabel, '을', '를')} 던져 주자 도적들이 굶주린 눈으로 챙기며 길을 비켜 준다.`
            : lead.kind === 'tw'
              ? `${J(foodLabel, '을', '를')} 내밀자 뒤틀린 자가 잠잠히 음식을 삼키며 안개 속으로 물러난다.`
              : `${J(foodLabel, '을', '를')} 던져 시선을 돌리자 ${J(lead.name, '이', '가')} 먹이에 정신이 팔려 길을 비킨다.`,
        );
      },
    },
    {
      label: '다가가 맞선다 (전투 진입 · 설득/제압 가능)',
      fn: () => {
        for (const m of group) m.roadGuard = false;
        startCombat(group, '발견');
      },
    },
  ];
  choose(desc, opts);
  return true;
}
