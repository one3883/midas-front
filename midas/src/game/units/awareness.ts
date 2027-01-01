// 태도와 시야: 누가 주인공 일행을 적으로 보는지, 지금 보고 있는지.
//
// 태도 4가지
//   적대: 보이면 덤빈다 (→ 전투 '발견'). 떠도는 적은 쫓아와 옆 칸에 닿아야 싸움이 열린다 (roams)
//   경계: 지켜보지만 먼저 덤비지 않는다. 건드리면 싸운다
//   중립: 신경 쓰지 않는다
//   우호: 같은 편. 전투가 나면 근처에 있으면 함께 싸운다
//
// 시야: 바라보는 방향(facing)의 앞쪽 반만 본다. 등 뒤로 다가가면 못 본다 → 기습할 수 있다.
//       밤에는 시야가 반으로 준다 (들개는 냄새로 찾으므로 그대로). 벽 너머는 못 본다.

import { G } from '../core/state';
import { hourOf } from '../core/time';
import type { Attitude, Foe, Npc, Player } from '../core/types';
import { I, tile } from '../map/map';
import { cheb, clearLine } from '../map/path';
import { roadPackById } from '../map/southwestRoadPacks';
import { LAKE } from '../map/tiles';
import { P, pMonster } from '../player/player';
import { isCompanion, startCombat } from '../combat/combat';
import { FIGHTERS } from './people';
import { partyFights } from './questFight';
import { foeFieldBattle } from '../combat/fieldRow';
import { inZone, postRoused, roadCalm } from './postZones';
import { postManned } from '../village/southwestPosts';
import { scentless, smallGame } from './unnoticed';

/** 지도 위의 유닛 (플레이어 말고) */
export type Unit = Npc | Foe;

export const isFoeUnit = (u: Unit | Player): u is Foe => 'kind' in u;

/** 지도 위 모든 유닛 */
export const allUnits = (): Unit[] => [...G.foes, ...G.npcs];

/** 같은 편 묶음. 전투가 나면 같은 편끼리 함께 싸운다 */
export function factionOf(u: Unit): string {
  if (!isFoeUnit(u)) return 'village';
  switch (u.kind) {
    case 'dog':
      return 'dogs';
    case 'bear':
      return 'bears';
    case 'snake':
      return 'snakes';
    case 'beast':
      return 'beasts';
    case 'sixleg':
    case 'moose':
    case 'fox':
    case 'badger':
    case 'squirrel':
      return 'herd';
    case 'bandit':
    case 'wandbandit':
      return 'bandits';
    default:
      if (u.aquatic) return 'lake'; // 호수 생물 (물 재질 뒤틀린 자 포함): 함께 덤빈다
      return u.nameless ? 'nameless' : 'twisted';
  }
}

/** 주인공 일행을 대하는 지금 태도 */
export function attitudeOf(u: Unit): Attitude {
  if (isFoeUnit(u)) {
    if (u.attitude) return u.attitude; // 사건·대화로 정해진 태도가 먼저
    if (u.follow) return '우호'; // 먹이를 준 플레이어를 따른다
    if (u.nameless) return pMonster() ? '우호' : '중립';
    if (u.settled) return '중립';
    if (u.calmUntil !== undefined && G.mins < u.calmUntil) return '중립';
    if (roadPackById(u.post)) return '적대';
    // 호수 생물: 주인공이 물에 들어와 헤엄칠 때만 덤빈다. 물가에 서 있으면 상관하지 않는다 (units/lakeLife.ts)
    if (u.aquatic) return !P.gone && tile[I(P.x, P.y)] === LAKE ? '적대' : '중립';
    // 영역 곰(den 있음): 주인공을 실제로 쫓고 있을 때만 적대(영역 밖·경고 중에는 먼저 전투를 열지 않는다)
    if (u.kind === 'bear' && u.den && !u.provoked) {
      return u.targetKey === 'P' && (u.chaseUntil ?? 0) >= G.mins ? '적대' : '경계';
    }
    return u.aggr || u.provoked ? '적대' : '경계';
  }
  // 뒤틀린 모습의 플레이어는 싸울 줄 아는 마을 사람에게 사냥감이다
  if (pMonster() && FIGHTERS.includes(u.job)) return '적대';
  // 중범죄 지명수배(2단계) 상태의 플레이어에게는 마을 경비·전투원이 모두 적대한다
  if (!pMonster() && (P.wantedLevel ?? 0) >= 2 && (FIGHTERS.includes(u.job) || u.name === '철의 기사')) return '적대';
  return u.attitude ?? '중립';
}

/** 사건이나 대화로 태도를 바꿀 때 쓴다 */
export function setAttitude(u: Unit, a: Attitude) {
  u.attitude = a;
}

/** 지금 시야 (칸) */
export function sightOf(u: Unit): number {
  const base = isFoeUnit(u) ? u.sight : FIGHTERS.includes(u.job) ? 10 : 7;
  const h = hourOf();
  const night = h >= 21 || h < 5;
  if (night && !(isFoeUnit(u) && u.kind === 'dog')) return Math.max(2, Math.ceil(base / 2));
  return base;
}

/** (dx, dy) 방향을 바라보게 한다 (0, 0이면 그대로). */
export function face(u: Unit | Player, dx: number, dy: number) {
  if (dx || dy) u.facing = [Math.sign(dx), Math.sign(dy)];
}

/** viewer가 지금 t를 볼 수 있는지 */
export function canSee(viewer: Unit, t: { x: number; y: number }): boolean {
  const asleep = isFoeUnit(viewer) ? viewer.sleep > 0 : viewer.key === 'sleep';
  if (asleep || (t === P && scentless(viewer))) return false;
  const dx = t.x - viewer.x;
  const dy = t.y - viewer.y;
  const d = Math.max(Math.abs(dx), Math.abs(dy));
  if (d === 0) return true;
  if (d > sightOf(viewer)) return false;
  // 앞쪽 반만 본다: 바라보는 방향과 상대 방향의 내적이 0 이상
  const [fx, fy] = viewer.facing ?? [0, 1];
  if (fx * dx + fy * dy < 0) return false;
  return clearLine(viewer.x, viewer.y, t.x, t.y);
}

/** 주인공 일행: 플레이어 + 따라오는 것들 */
export const partyMembers = () => [P, ...G.foes.filter((f) => f.follow)];

export const roadParty = () => [...partyMembers(), ...G.npcs.filter(isCompanion)];

export const justEscaped = (n: Npc) => (n.retreatUntil ?? 0) > G.mins;

/**
 * 떠도는 적인가: 보자마자 싸움을 열지 않고 쫓아온다 (units/foes.ts updateFoe, 물속은 lakeLife.ts). 화면 밖에서 싸움이 걸리지 않게 한다 (2026-12-30 사용자 결정).
 * 숲의 왕, 구역을 지키는 적(남서·이터널 던전), 회관 던전의 적은 제자리를 지키므로 전처럼 보면 바로 연다
 */
const roams = (u: Unit) => isFoeUnit(u) && !u.forestKing && !u.post && u.dungeon === undefined;

/** 매 턴과 걸음마다: 적대 유닛이 주인공 일행을 보면 전투가 시작된다 (이유: 발견). 떠도는 적은 옆 칸에 닿아야 한다 */
export function checkDiscovery() {
  if (G.paused || G.dead || P.gone || P.onDeck) return; // 골짜기 위 다리에 있으면 서로 닿지 않는다
  const party = partyMembers();
  for (const u of allUnits()) {
    if (!isFoeUnit(u) && justEscaped(u)) continue;
    const road = isFoeUnit(u) ? roadPackById(u.post) : undefined;
    if (road && isFoeUnit(u)) {
      if (!P.spectator && !pMonster() && !u.sleep && postManned(road) && inZone(u, P.x, P.y) &&
          (roadCalm(u) ? [P] : roadParty()).some((m) => inZone(u, m.x, m.y) && cheb(u, m) <= 1 && clearLine(u.x, u.y, m.x, m.y))) {
        startCombat([u], '발견');
        return;
      }
      continue;
    }
    if (attitudeOf(u) !== '적대' || smallGame(u)) continue;
    if (isFoeUnit(u) && (u.fleeing || u.outing || (u.roadGuard && !u.roadPrompted) || (u.post && !postRoused(u)) || partyFights(u) || foeFieldBattle(u))) continue;
    if (party.some((m) => (!roams(u) || cheb(u, m) <= 1) && canSee(u, m))) {
      startCombat([u], '발견');
      return;
    }
  }
}
