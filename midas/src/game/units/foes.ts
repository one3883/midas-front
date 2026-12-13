// 적: 들개, 뒤틀린 자, 도적, 이름 없는 무리.
// 지도 위에서 움직이고, 사람에게 다가가 공격한다.

import { J } from '../core/korean';
import { eventRandom, chance, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Building, Foe, Person } from '../core/types';
import { damageDoor, doorHpAt, DOOR_MAX_HP, foePass, isBuildingBreached, isDoorBroken } from '../map/doors';
import { B, EXIT_W, I, W, bidA, epass, forestT, houses, indoor, tile, wasteT, wildT } from '../map/map';
import { DOOR, ROAD } from '../map/tiles';
import { D8, bfs, cheb, clearLine } from '../map/path';
import { foeAttack } from '../combat/fieldCombat';
import { P, pMonster } from '../player/player';
import { log } from '../ui/log';
import { emitWitnessedRumor, rumor } from '../village/rumor';
import { awareOf } from '../village/awareness';
import { face, sightOf } from './awareness';
import { MAT_COLOR } from './people';
import { attachBanditLife, attachWildTwistedLife } from '../village/lifeStories';
import { forestKingStep } from './forestKing';
import { dogAtCorpse, rottingCorpse } from '../map/corpses';

/** 뒤틀린 자 종류: [재질, 색, 뒤틀린 부위, 생김새]. 재질과 부위에 따라 모습이 다르다 */
export const TW_MATS: [string, number[], string, string][] = [
  ['화강암', [170, 170, 165], '팔', '바위 팔 하나가 몸통만큼 부풀어 땅에 끌린다'],
  ['기름', [90, 80, 60], '등', '등에서 미끄러운 촉수가 여럿 돋아 꿈틀거린다'],
  ['소금', [235, 235, 225], '다리', '허옇게 갈라진 다리 넷으로 기어 다닌다'],
  ['진흙', [150, 105, 70], '머리', '머리가 진흙 덩어리로 부풀어 얼굴이 없다'],
  ['뼈', [225, 215, 190], '갈비', '갈비뼈가 바깥으로 뻗어 우리처럼 몸을 감쌌다'],
];

// ───────── 나타나기 ─────────

export function spawnDogs() {
  const c = 2 + (eventRandom() < 0.4 ? 1 : 0);
  for (let k = 0; k < c; k++) {
    G.foes.push({ kind: 'dog', name: '들개', x: k % 2, y: EXIT_W[1] - 2 + k * 2, hp: 4, max: 4, armor: 0, dmg: 2, hit: 0.4, sleep: 0, aggr: true, sight: 10, facing: [1, 0], desc: '황무지에서 내려온 굶주린 들개. 몇 마리가 한 무리로 다닌다.' });
  }
}

export function spawnTwisted() {
  const [m, c, part, desc] = rpick(TW_MATS);
  const pos = rpick(wasteT);
  const tw: Foe = { kind: 'tw', name: '뒤틀린 자', mat: m, twistedPart: part, x: pos[0], y: pos[1], hp: 40, max: 40, armor: 2, dmg: 4, hit: 0.55, color: c, sleep: 0, aggr: chance(0.55), sight: 6, slow: true, facing: rpick(D8) as [number, number], desc: `${J(m, '이', '가')} ${part}에서 뒤틀린 자. ${desc}.` };
  attachWildTwistedLife(tw);
  G.foes.push(tw);
  if (awareOf(tw.x, tw.y, 'sight')) log('서쪽 황무지에 뒤틀린 자가 어슬렁거린다는 말이 돈다. 헌터들이 채비를 한다.');
  else rumor('서쪽 황무지에서 뒤틀린 자를 봤대. 헌터들이 채비를 한다더라.');
}

export function spawnBandits() {
  for (let k = 0; k < 3; k++) {
    const b: Foe = { leaveAt: G.mins + 240, kind: 'bandit', name: '도적', x: 2 + k, y: EXIT_W[1] - 2 + k, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, facing: [1, 0], desc: '상단을 노리고 길목에 숨어 있던 도적. 칼과 돌팔매를 들었다.' };
    attachBanditLife(b);
    G.foes.push(b);
  }
  G.foes.push(wandBandit(2, EXIT_W[1], G.mins + 240));
  if (G.foes.slice(-4).some((f) => awareOf(f.x, f.y, 'sight'))) {
    log('서쪽 길목 바위 뒤에서 도적들이 뛰쳐나온다. 상단을 노린다.');
  } else rumor('서쪽 길목 바위 뒤에서 도적들이 나왔대. 상단을 노린다더라.');
}

/**
 * 번개 지팡이 도적 (새 적): 훔친 희귀 유물로 3칸 밖에서 번개를 쏜다. 번개는 세 번뿐이고, 다 쓰면 단검.
 * 유물은 변환이 아니라서 쏘아도 빛이 나지 않는다.
 */
export function wandBandit(x: number, y: number, leaveAt?: number): Foe {
  const b: Foe = { leaveAt, kind: 'wandbandit', name: '번개 지팡이 도적', x, y, hp: 10, max: 10, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 12, facing: [1, 0], charges: 3, desc: '도적 무리의 우두머리. 어디서 훔쳤는지 모를 번개 지팡이(희귀 유물)를 들었다. 거리를 두고 쏜다.' };
  attachBanditLife(b);
  return b;
}

/**
 * 여섯다리 짐승 무리 (새 적): 알둥지 기둥이 빚다 버린 생물. 낮에 서쪽 황무지에서 풀뿌리를 캔다.
 * 경계 태도라 먼저 덤비지 않고 사람을 피한다. 하나를 건드리면 무리가 함께 싸운다. 빠르다.
 */
export function spawnHerd() {
  if (G.foes.some((f) => f.kind === 'sixleg')) return;
  const [cx, cy] = rpick(wasteT);
  const c = 2 + (chance(0.5) ? 1 : 0);
  for (let k = 0; k < c; k++) {
    G.foes.push(sixleg(Math.max(0, Math.min(6, cx + (k % 2))), cy + k));
  }
  if (G.foes.slice(-c).some((f) => awareOf(f.x, f.y, 'sight'))) {
    log('여섯다리 짐승 무리가 서쪽 황무지에 내려와 풀뿌리를 캔다. 건드리지 않으면 덤비지 않는다.');
  } else rumor('여섯다리 짐승 무리가 서쪽 황무지에서 풀뿌리를 캔다더라.');
}

export function sixleg(x: number, y: number): Foe {
  return { kind: 'sixleg', name: '여섯다리 짐승', x, y, hp: 14, max: 14, armor: 1, dmg: 3, hit: 0.5, sleep: 0, aggr: false, sight: 5, color: [150, 120, 90], facing: rpick(D8) as [number, number], desc: '알둥지 현자가 빚다 버린 여섯 다리 짐승. 무리 지어 다니며 사람을 경계한다. 건드리면 무리가 함께 덤빈다.' };
}

export const WILDLIFE_KINDS = new Set<Foe['kind']>(['dog', 'beast', 'sixleg', 'bear', 'snake', 'moose', 'fox', 'badger', 'squirrel']);
export const PREDATOR_KINDS = new Set<Foe['kind']>(['bear', 'snake', 'dog', 'beast']);

export function makeBear(x: number, y: number): Foe {
  return { kind: 'bear', name: '곰', x, y, hp: 15, max: 15, armor: 1, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 8, color: [145, 95, 58], facing: rpick(D8) as [number, number], desc: '숲과 산자락을 어슬렁거리는 갈색 곰. 사납고 먼저 덤빈다.' };
}

export function makeSnake(x: number, y: number): Foe {
  return { kind: 'snake', name: '독사', x, y, hp: 7, max: 7, armor: 0, dmg: 2, hit: 0.6, sleep: 0, aggr: true, sight: 6, facing: rpick(D8) as [number, number], desc: '풀숲에 똬리를 튼 독사. 가까이 다가가면 재빨리 문다.' };
}

export function makeMoose(x: number, y: number): Foe {
  return { kind: 'moose', name: '큰사슴', x, y, hp: 14, max: 14, armor: 0, dmg: 3, hit: 0.45, sleep: 0, aggr: false, sight: 6, facing: rpick(D8) as [number, number], desc: '큰 뿔을 가진 숲 사슴. 사람을 보면 달아나지만 건드리면 들이받는다.' };
}

export function makeFox(x: number, y: number): Foe {
  return { kind: 'fox', name: '여우', x, y, hp: 6, max: 6, armor: 0, dmg: 2, hit: 0.45, sleep: 0, aggr: false, sight: 7, facing: rpick(D8) as [number, number], desc: '붉은 털의 여우. 덤불 사이를 민첩하게 누빈다.' };
}

export function makeBadger(x: number, y: number): Foe {
  return { kind: 'badger', name: '오소리', x, y, hp: 7, max: 7, armor: 1, dmg: 2, hit: 0.45, sleep: 0, aggr: false, sight: 5, facing: rpick(D8) as [number, number], desc: '땅을 파헤치며 벌레와 뿌리를 찾는 오소리. 먼저 건드리지 않으면 피한다.' };
}

export function makeSquirrel(x: number, y: number): Foe {
  return { kind: 'squirrel', name: '다람쥐', x, y, hp: 3, max: 3, armor: 0, dmg: 1, hit: 0.4, sleep: 0, aggr: false, sight: 6, facing: rpick(D8) as [number, number], desc: '나무 밑동을 오가는 작은 다람쥐. 기척이 들리면 잽싸게 도망친다.' };
}

function wildSpot(minDoorDist: number): [number, number] | null {
  const pool = (forestT.length ? forestT : wildT.length ? wildT : wasteT).filter(
    ([x, y]) =>
      epass(x, y) &&
      !G.foes.some((f) => f.x === x && f.y === y) &&
      houses.every((h) => Math.max(Math.abs(x - h.door[0]), Math.abs(y - h.door[1])) >= minDoorDist),
  );
  if (pool.length) return rpick(pool);
  const fallback = (wildT.length ? wildT : wasteT).filter(([x, y]) => epass(x, y) && !G.foes.some((f) => f.x === x && f.y === y));
  return fallback.length ? rpick(fallback) : null;
}

/** 숲과 분지 둘레 야생동물을 채운다 (처음 시작 & 낮 시간 보충 공용) */
export function spawnWildlife(initial = false, bearTarget = 1) {
  const countOf = (k: Foe['kind']) => G.foes.filter((f) => f.kind === k).length;
  const passiveTargets: [Foe['kind'], (x: number, y: number) => Foe, number][] = [
    ['squirrel', makeSquirrel, 2],
    ['fox', makeFox, 2],
    ['badger', makeBadger, 1],
    ['moose', makeMoose, 1],
  ];
  for (const [k, mkFn, target] of passiveTargets) {
    while (countOf(k) < target) {
      const p = wildSpot(6);
      if (!p) break;
      G.foes.push(mkFn(p[0], p[1]));
      if (!initial) break;
    }
  }
  while (countOf('bear') < bearTarget) {
    const p = wildSpot(13);
    if (!p) break;
    G.foes.push(makeBear(p[0], p[1]));
    if (!initial) {
      if (awareOf(p[0], p[1], 'sight')) log('숲 가장자리에 사나운 곰이 나타났다는 소문이 돈다.');
      else if (G.crisis?.kind !== 'bear') rumor('숲 가장자리에 사나운 곰이 나타났대.');
    }
    if (!initial && bearTarget <= 1) break;
  }
  if (countOf('snake') < 1) {
    const p = wildSpot(11);
    if (p) G.foes.push(makeSnake(p[0], p[1]));
  }
}

/** 이름 없는 무리 (4단계 뒤틀린 자 셋). 플레이어가 뒤틀린 뒤 곁에 있게 된다 */
export function spawnNameless() {
  if (G.foes.some((f) => f.nameless)) return;
  const mats = ['진흙', '뼈', '잿가루'];
  for (let k = 0; k < 3; k++) {
    const m = mats[k];
    const nl: Foe = { kind: 'tw', name: '이름 없는 자', mat: m, x: 1 + k, y: 29 + k, hp: 26, max: 26, armor: 2, dmg: 4, hit: 0.5, color: MAT_COLOR[m], sleep: 0, aggr: false, sight: 0, slow: true, settled: true, hidden: true, nameless: true, desc: `사람의 머리를 되찾은 뒤틀린 자. ${J(m, '이', '가')} 몸을 덮었다. 옛 이름은 묻지 않는다.` };
    attachWildTwistedLife(nl);
    G.foes.push(nl);
  }
}

// ───────── 움직이기 ─────────

/** 8방향 중 (tx, ty)에 가장 가까워지는 칸으로 한 걸음 (다른 적·플레이어 자리는 피한다) */
export function stepToward(o: Foe, tx: number, ty: number, pf: (x: number, y: number) => boolean) {
  let best: [number, number] | null = null;
  let bd = 1e9;
  for (const [dx, dy] of D8) {
    const nx = o.x + dx;
    const ny = o.y + dy;
    if (!pf(nx, ny)) continue;
    if (G.foes.some((f) => f !== o && f.x === nx && f.y === ny)) continue;
    if (nx === P.x && ny === P.y) continue;
    const d = Math.hypot(tx - nx, ty - ny);
    if (d < bd) {
      bd = d;
      best = [nx, ny];
    }
  }
  if (best) {
    face(o, best[0] - o.x, best[1] - o.y);
    o.x = best[0];
    o.y = best[1];
  }
}

const removeFoe = (f: Foe) => {
  G.foes = G.foes.filter((x) => x !== f);
};

/** 적 추적용 사람 식별 키 */
const personKey = (t: Person) => (t.isPlayer ? 'P' : `N:${t.id}`);

/** (x, y)가 속한 건물 (없으면 null) */
function buildingAt(x: number, y: number): Building | null {
  const bid = bidA[I(x, y)];
  return bid >= 0 ? B[bid] ?? null : null;
}

/** 적 f가 경로 캐시와 BFS 우회를 써서 (tx, ty) 쪽으로 한 걸음 움직인다 */
function moveFoeToward(f: Foe, tx: number, ty: number, pf: (x: number, y: number) => boolean, precomputed?: number[]) {
  if (f.x === tx && f.y === ty) return;
  const targetIdx = I(tx, ty);
  if (precomputed) f.path = [...precomputed];
  let repath = !f.path || f.path.length === 0 || f.path[f.path.length - 1] !== targetIdx;
  if (!repath && f.path!.length > 0) {
    const next = f.path![0];
    const nx = next % W;
    const ny = (next / W) | 0;
    if (next !== targetIdx && !pf(nx, ny)) repath = true;
  }
  if (repath) {
    f.path = bfs(f.x, f.y, tx, ty, pf) ?? [];
  }
  if (f.path && f.path.length > 0) {
    const next = f.path[0];
    const nx = next % W;
    const ny = (next / W) | 0;
    const occupied = G.foes.some((o) => o !== f && o.x === nx && o.y === ny) || (nx === P.x && ny === P.y);
    if (!occupied && (next === targetIdx || pf(nx, ny))) {
      f.path.shift();
      face(f, nx - f.x, ny - f.y);
      f.x = nx;
      f.y = ny;
      return;
    }
    f.path = [];
  }
  stepToward(f, tx, ty, pf);
}

// ── 알아차림 층 4단계: 기억한 사람을 쫓거나 피하기 ──
// 위험은 마지막으로 알아챈 사람을 Foe.seen에 기억한다(units/perception.ts sensePeopleFor).
// 사나운 것은 지금 아무도 안 보여도 SEARCH_MINS분 안에 본 자리까지 찾아간다(닫힌 집 안은 제외).
// 순한 것은 AVOID_FRESH분 안에 AVOID_RANGE칸 안에서 본 사람이 있으면 그 반대쪽으로 비켜 간다.
// 어슬렁거리기 갈래 안에서 쓰므로, 그 갈래가 부르던 chance·rpick·eventRandom은 예전 순서 그대로 부른다(결정성).

/** 사나운 것이 마지막으로 본 자리를 찾아가는 시간 (분) */
export const SEARCH_MINS = 30;
/** 순한 것이 본 사람에게서 비켜 가는 거리 */
export const AVOID_RANGE = 6;
const AVOID_FRESH = 10;
/** 황무지에서 온 것(origin 없음)은 이보다 동쪽(성 쪽)까지 찾아 들어오지 않는다 */
const WILD_SEARCH_MAX_X = 20;

/** 기억한 사람으로 정한 갈 곳. away면 그 자리에서 멀어진다. 없으면 null */
export function seenLead(f: Foe): { x: number; y: number; away: boolean } | null {
  const s = f.seen;
  if (!s || G.mins >= s.until) return null;
  if (s.key === 'P' && f.kind === 'tw' && pMonster()) return null; // 뒤틀린 자끼리는 건드리지 않는다
  const ago = G.mins - s.at;
  if (f.aggr || f.provoked) {
    if (ago > SEARCH_MINS) return null;
    if (cheb(f, s) <= 1) {
      s.until = G.mins; // 와 보니 아무도 없다: 잊는다
      return null;
    }
    if (indoor(s.x, s.y) && !isBuildingBreached(s.x, s.y)) return null; // 문 닫힌 집은 문 앞 추적(pickFoeTarget)이 맡는다
    if (!f.origin && s.x > WILD_SEARCH_MAX_X) return null;
    return { x: s.x, y: s.y, away: false };
  }
  if (ago > AVOID_FRESH || cheb(f, s) > AVOID_RANGE) return null;
  return { x: s.x, y: s.y, away: true };
}

function followLead(f: Foe, lead: { x: number; y: number; away: boolean }) {
  if (lead.away) {
    f.path = [];
    stepToward(f, f.x * 2 - lead.x, f.y * 2 - lead.y, epass);
  } else {
    moveFoeToward(f, lead.x, lead.y, foePass);
  }
}

interface ChasePlan {
  tgt: Person;
  doorTarget?: Building;
  path: number[];
  cost: number;
}

/** 시야·추적 중인 사람 중 실제로 닿을 수 있는(또는 문 앞에서 두드려 뚫을 수 있는) 가장 가까운 대상을 고른다 */
function pickFoeTarget(f: Foe): ChasePlan | null {
  const aggressive = !!(f.aggr || f.provoked);
  const tracking = !!(f.chaseUntil && G.mins <= f.chaseUntil);
  const sight = Math.max(f.kind === 'dog' ? f.sight : sightOf(f), tracking ? f.sight : 0);
  const pool: Person[] = [...G.npcs, ...(P.gone ? [] : [P])];
  const cands: { tgt: Person; d: number; inClosed?: Building; key: string }[] = [];

  for (const t of pool) {
    if (t.isPlayer && pMonster() && f.kind === 'tw') continue; // 뒤틀린 자끼리는 건드리지 않는다
    const key = personKey(t);
    const trackingThis = f.targetKey === key && tracking;
    const d = cheb(f, t);
    if (d > (trackingThis ? f.sight + 3 : sight)) continue;

    if (!indoor(t.x, t.y) || isBuildingBreached(t.x, t.y)) {
      if (indoor(t.x, t.y) && !trackingThis && !clearLine(f.x, f.y, t.x, t.y)) continue;
      cands.push({ tgt: t, d, key });
      continue;
    }

    if (!aggressive || (f.kind !== 'tw' && f.kind !== 'bandit' && f.kind !== 'wandbandit' && f.kind !== 'dog')) continue;
    const b = buildingAt(t.x, t.y);
    if (!b) continue;
    const [dx, dy] = b.door;
    const doorPos = { x: dx, y: dy };
    const doorDist = cheb(f, doorPos);
    const justEntered = (t.enteredAt ?? -999) >= G.mins - 4 && doorDist <= f.sight && clearLine(f.x, f.y, dx, dy);
    const knocking = doorHpAt(dx, dy) < DOOR_MAX_HP && doorDist <= 3;
    if (trackingThis || justEntered || knocking) {
      cands.push({ tgt: t, d: d + 4, inClosed: b, key });
    }
  }

  if (!cands.length) return null;
  cands.sort((a, b) => a.d - b.d);

  for (const c of cands) {
    const [tx, ty] = c.inClosed ? c.inClosed.door : [c.tgt.x, c.tgt.y];
    if (cheb(f, { x: tx, y: ty }) <= 1) {
      return { tgt: c.tgt, doorTarget: c.inClosed, path: [], cost: 1 };
    }
    // 이미 같은 대상 끝점까지 유효한 캐시 경로가 있으면 BFS를 아낀다
    const cachedEnd = f.path && f.path.length ? f.path[f.path.length - 1] : -1;
    if (f.targetKey === c.key && cachedEnd === I(tx, ty) && f.path && f.path.length > 0) {
      return { tgt: c.tgt, doorTarget: c.inClosed, path: f.path, cost: f.path.length };
    }
    const pth = bfs(f.x, f.y, tx, ty, foePass);
    if (pth && pth.length <= f.sight * 3 + 6) {
      return { tgt: c.tgt, doorTarget: c.inClosed, path: pth, cost: pth.length };
    }
  }
  return null;
}

/** 적 하나의 한 턴 */
export function updateFoe(f: Foe, tick: number) {
  // 잠든 적
  if (f.sleep > 0) {
    f.sleep--;
    if (f.sleep === 0 && awareOf(f.x, f.y, 'sight')) log(`${J(f.name, '이', '가')} 잠에서 깨어난다.`);
    return;
  }
  // 숲의 왕은 바위산 꼭대기를 떠나지 않는다 (우연을 쓰지 않는다)
  if (f.forestKing) {
    forestKingStep(f);
    return;
  }
  // 다친 뒤틀린 자는 가끔 황무지로 달아난다
  if (f.kind === 'tw' && !f.origin && !f.nameless && f.hp < f.max * 0.4 && chance(0.04)) {
    removeFoe(f);
    G.twDeadDay = dayOf();
    if (G.sel === f) G.sel = null;
    if (awareOf(f.x, f.y, 'sight')) log('상처 입은 뒤틀린 자가 황무지 깊은 곳으로 달아났다. 헌터들은 빈손으로 돌아온다.');
    else rumor('상처 입은 뒤틀린 자가 황무지 깊이 달아났대. 헌터들은 빈손으로 왔다더라.');
    return;
  }
  if (f.slow && tick % 2) return; // 느린 적은 두 턴에 한 번 움직인다

  // 플레이어가 먹이를 줘서 따라오는 뒤틀린 자 → 황무지 경계를 넘으면 숨어 산다
  if (f.follow) {
    if (cheb(f, P) > 1) stepToward(f, P.x, P.y, epass);
    if (f.x < 7) {
      f.follow = false;
      f.settled = true;
      f.hidden = true;
      f.aggr = false;
      log(`황무지 경계를 넘자 ${J(f.origin!, '이었던', '였던')} 것이 걸음을 멈춘다. 너를 한 번 돌아보고, 바위 틈으로 기어 들어간다.`);
      if (f.classmate) {
        f.desc = `${f.origin}의 ${f.mat} 갑옷이 바위틈에 보인다. 몸을 접고 숨을 고른다.`;
        log('바위틈 자리를 눈에 담아 둔다. 거둔 작물을 가지고 돌아와 곁에서 [말 걸기]로 먹이를 줄 수 있다.');
      }
      rumor(`${J(f.origin!, '은', '는')} 황무지로 갔대. 누가 데려갔다는데, 모르는 척해.`);
    }
    return;
  }
  // 숨어 사는 것은 황무지 안에서만 조금씩 움직인다
  if (f.settled) {
    if (f.classmate) return; // 데려다준 바위틈에서 다시 만난다
    if (chance(0.3)) {
      const [dx, dy] = rpick(D8);
      if (epass(f.x + dx, f.y + dy) && f.x + dx < 7) {
        face(f, dx, dy);
        f.x += dx;
        f.y += dy;
      }
    }
    return;
  }
  // 아침이 된 들개, 달아나는 적, 떠날 시간이 된 도적 → 서쪽으로 빠져나간다
  const h = hourOf();
  if ((f.kind === 'dog' && h >= 5 && h < 12) || (f.kind === 'sixleg' && (h >= 19 || h < 6)) || f.fleeing || (f.leaveAt && G.mins >= f.leaveAt)) {
    stepToward(f, -3, f.y, epass);
    if (f.x <= 0) removeFoe(f);
    return;
  }
  // 제자리에 웅크린 것 (마당의 뒤틀린 반 친구): 건드리지 않으면 곁(2칸)을 떠나지 않고, 사람을 피하지도 않는다
  if (f.anchor && !f.aggr && !f.provoked) {
    if (chance(0.25)) {
      const [dx, dy] = rpick(D8);
      const [ax, ay] = f.anchor;
      if (epass(f.x + dx, f.y + dy) && Math.max(Math.abs(f.x + dx - ax), Math.abs(f.y + dy - ay)) <= 2 && !(f.x + dx === P.x && f.y + dy === P.y)) {
        face(f, dx, dy);
        f.x += dx;
        f.y += dy;
      }
    }
    return;
  }
  // 시야 안에서 닿을 수 있는 가장 가까운 사람 (문이 온전한 집으로 들어간 것을 봤다면 문까지 쫓는다)
  const plan = pickFoeTarget(f);
  if (plan && (f.aggr || f.provoked)) {
    const { tgt, doorTarget, path } = plan;
    f.targetKey = personKey(tgt);
    f.targetPos = doorTarget ? [...doorTarget.door] : [tgt.x, tgt.y];
    f.chaseUntil = G.mins + 16;

    if (doorTarget && !isDoorBroken(doorTarget.door[0], doorTarget.door[1])) {
      const [dx, dy] = doorTarget.door;
      if (cheb(f, { x: dx, y: dy }) <= 1) {
        face(f, dx - f.x, dy - f.y);
        const doorDmg = f.kind === 'dog' ? 1 : f.dmg;
        const hit = damageDoor(dx, dy, doorDmg);
        if (hit.firstHit || hit.brokenNow) {
          const awareness = doorTarget === P.home ? 'seen' : awareOf(dx, dy, 'sound');
          if (awareness === 'seen') {
            if (hit.firstHit) log(`${J(f.name, '이', '가')} ${doorTarget.name} 문을 ${f.kind === 'dog' ? '긁으며 들이받는다' : '부수려고 내리친다'}.`);
            else log(`${J(f.name, '이', '가')} ${doorTarget.name} 문을 부수고 안으로 들이닥친다!`);
          } else {
            if (awareness === 'heard') {
              log(hit.brokenNow ? '멀리서 문짝이 부서지는 소리가 들린다.' : '멀리서 문을 긁고 들이받는 소리가 들린다.');
            }
            emitWitnessedRumor({
              x: f.x, y: f.y, topic: 'other', houseIdx: doorTarget.id,
              t: hit.brokenNow ? `${J(f.name, '이', '가')} ${doorTarget.name} 문을 부쉈대.` : `${J(f.name, '이', '가')} ${doorTarget.name} 문을 들이받았대.`,
            });
          }
        }
        const bid = doorTarget.id;
        for (const occ of G.npcs) {
          if (indoor(occ.x, occ.y) && bidA[I(occ.x, occ.y)] === bid) {
            occ.scaredUntil = Math.max(occ.scaredUntil ?? 0, G.mins + 1440);
          }
        }
      } else {
        moveFoeToward(f, dx, dy, foePass, path);
      }
      return;
    }

    const canMelee = !indoor(tgt.x, tgt.y) || isBuildingBreached(tgt.x, tgt.y) || tile[I(tgt.x, tgt.y)] === DOOR;
    if (cheb(f, tgt) <= 1 && canMelee) {
      foeAttack(f, tgt);
    } else {
      moveFoeToward(f, tgt.x, tgt.y, foePass, path);
    }
    return;
  }

  if (plan && !(f.aggr || f.provoked) && cheb(f, plan.tgt) <= 3) {
    // 순한 적: 사람이 가까우면 반대쪽으로 피한다
    f.path = [];
    stepToward(f, f.x * 2 - plan.tgt.x, f.y * 2 - plan.tgt.y, epass);
    return;
  }

  // 막 추격하던 사나운 적은 마지막으로 본 자리까지는 끝까지 쫓아 확인한다
  if ((f.aggr || f.provoked) && f.targetPos && (f.chaseUntil ?? 0) >= G.mins) {
    const [lx, ly] = f.targetPos;
    if (cheb(f, { x: lx, y: ly }) <= 1) {
      // 문 앞까지 왔는데 안에 누가 방금 들어갔는지 확인; 아니면 추적 해제
      f.targetPos = undefined;
      f.chaseUntil = undefined;
      f.targetKey = undefined;
      f.path = [];
    } else {
      moveFoeToward(f, lx, ly, foePass);
      return;
    }
  }

  f.targetKey = undefined;
  f.targetPos = undefined;
  // 아무도 안 보이면: 기억한 사람을 찾아가거나 비켜 가고(4단계), 그것도 없으면 어슬렁거린다
  const lead = seenLead(f);
  if (!lead || lead.away) f.path = [];
  if (f.kind === 'dog') {
    // 썩는 냄새가 나면 그 시체로 간다
    const c = rottingCorpse();
    if (c && dogAtCorpse(f)) return;
    if (c) moveFoeToward(f, c.x, c.y, epass);
    else {
      const wx = 9 + eventRandom() * 10;
      const wy = EXIT_W[1] + (eventRandom() * 8 - 4);
      if (lead) followLead(f, lead);
      else stepToward(f, wx, wy, epass);
    }
  } else if (f.kind === 'bandit' || f.kind === 'wandbandit') {
    if (lead) followLead(f, lead);
    else stepToward(f, 12, EXIT_W[1], epass);
  } else if (f.kind === 'bear' || f.kind === 'snake' || f.kind === 'moose' || f.kind === 'fox' || f.kind === 'badger' || f.kind === 'squirrel') {
    if (chance(0.45)) {
      const [dx, dy] = rpick(D8);
      const nx = f.x + dx;
      const ny = f.y + dy;
      if (epass(nx, ny) && tile[I(nx, ny)] !== ROAD && !G.foes.some((o) => o !== f && o.x === nx && o.y === ny) && !(nx === P.x && ny === P.y)) {
        face(f, dx, dy);
        f.x = nx;
        f.y = ny;
      }
    }
  } else {
    const roll = chance(0.5);
    const dir = roll ? rpick(D8) : null;
    if (lead) followLead(f, lead);
    else if (dir) {
      const [dx, dy] = dir;
      const maxX = hourOf() >= 21 || hourOf() < 5 ? 18 : 12;
      if (epass(f.x + dx, f.y + dy) && (f.origin || f.x + dx < maxX)) {
        face(f, dx, dy);
        f.x += dx;
        f.y += dy;
      }
    }
  }
}
