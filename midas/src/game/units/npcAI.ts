// NPC 한 명의 한 턴 행동.
//
// 위에서부터 차례로 검사하고, 해당하면 그 행동을 하고 끝낸다(return). 순서가 곧 우선순위다.
//  1. 도망자
//  2. 플레이어와 얽힌 일 (이름 부르기, 교사가 데리러 옴, 경비대장 체포)
//  3. 싸움 (뒤틀린 플레이어 사냥 → 적과 싸움)
//  4. 비상 반응: 성향에 따라 초소로 달려가 사람을 부르거나 신고한다
//  5. 겁먹고 달아남 (생존 본능이 높을수록 멀리서부터)
//  6. 평소 일과 (schedule.ts. 쉬는 시간엔 성향으로 고른 일: leisure.ts)

import { shownPlace } from '../rules/shownNames';
import { J } from '../core/korean';
import { R, chance, hash01 } from '../core/random';
import { G } from '../core/state';
import { burst } from '../combat/effects';
import { fieldBowReaches, fieldEngage, fieldFightLabel, leaveNpcFieldBattle, npcFieldBattle } from '../combat/fieldRow';
import { dayOf, hourOf } from '../core/time';
import type { Building, Foe, Npc, Pos } from '../core/types';
import { behind, leadSteps } from '../prologue/schoolmate';
import { partyFightTurn } from './questFight';
import { bearTurn, inOwnBed, isSpent } from '../village/questCarry';
import { onTrip } from '../village/questParty';
import { MEMORY_MINS, isThreatFoe, remembers, senseOf } from './perception';
import { startCombat } from '../combat/combat';
import { humanAttack } from '../combat/fieldCombat';
import { DOOR_MAX_HP, apart, doorHpAt, isBuildingBreached, isDoorBroken } from '../map/doors';
import { B, EXIT_E, EXIT_W, I, W, bidA, crematorium, epass, guardH, inWalls, indoor, innH, lordH, marketT, pass, pillarH, school, warpIn } from '../map/map';
import { D8, bfs, canStep, cheb, roadPath } from '../map/path';
import { PLAYER_CARRIER, buryCorpse, burnCorpse, callableGuards, corpseById, corpseName, reportCorpse, startCarry } from '../map/corpses';
import { advanceWalking, dropWalking, finishWalking, PLAYER_STEP_MS, readyToWalk, scheduleStep } from '../rules/movement';
import { P, pMonster } from '../player/player';
import { markDailyRelicUse } from '../player/relicUse';
import { log, quietly } from '../ui/log';
import { awareOf } from '../village/awareness';
import { arrestPlayer, confrontCriminal, knightGlow } from '../village/federation';
import { stepTheft } from '../village/economy';
import { processMarketArrival, stepFarmOrLabor } from '../village/farmEconomy';
import { noteRecent } from '../village/recent';
import { addChronicle } from '../village/chronicle';
import { rumor } from '../village/rumor';
import { stepServe } from '../village/innService';
import { stepSupper } from '../village/supperService';
import { stepTavernVisit } from '../village/tradeEconomy';
import { fugitiveMeet } from '../village/visitors';
import { canSee, face, justEscaped } from './awareness';
import { IRON_KNIGHT } from './dialogue';
import { PREDATOR_KINDS } from './foes';
import { hardUp } from '../rules/hardship';
import { heal, isDowned, isInjured, legSlow, lostParts, needsBedRest } from './body';
import { FIGHTERS, MAT_COLOR, addTrauma, family, isOliver, removeNpc, who } from './people';
import { rememberAlone } from './thoughts';
import { addBond } from './relations';
import { bedOf, activePlanLabel, plan, retarget } from './schedule';
import { npcAt, playerAt } from './occupancy';
import { stepConfront } from '../village/socialDrama';
import { resolveTwistedFeedArrival } from '../village/roadside';
import { activeSecrets, ensureTwistedFeedPos } from '../village/secrets';
import { brawlFoe, chatPartner, endChat, faceChat, holdChat, markOverdue } from './chat';
import { isInnGuest, isOutResting, seatAt, seatOf, seatTaken } from './seats';
import { bodyWith, dropHaul, haulStep } from '../village/bodyHaul';
import { carryAlong, clinicBed, inClinic, isCarryingDowned, quitRescue, rescuerDeliver, rescuerPickUp } from '../village/downedHelp';

/** NPC가 곧은 방향 한 칸을 걷는 시간 (밀리초). 대각선은 √2배, 다리를 잃으면 2배 */
const NPC_STEP_MS = 250;

export const movementView: { step?: (n: Npc, duration: number) => void; jump?: (n: Npc) => void } = {};
export const walkUntil = (elapsed: number) => advanceWalking(elapsed, walkTick);
export const finishWalkingTurn = () => finishWalking(walkTick);
export const dropWalkingTurn = dropWalking;

/** 앞 칸이 막혀 기다린 걸음 수 (저장하지 않는다). 너무 오래 막히면 겹쳐서라도 지나간다 */
const bumps = new WeakMap<Npc, number>();
/** 이만큼(걸음 박자 × 수) 기다려도 안 비키면 지나간다. 좁은 길에서 서로 막혀 영영 못 가는 일을 막는다 */
const PASS_AFTER = 6;
/** 한 번은 기다리고, 계속 막히면 기존 목적지까지 우회할 수 있는지 한 번 본다. */
const REROUTE_AFTER = 2;

function rerouteAroundPlayer(n: Npc, blocked: number): number | undefined {
  const goal = n.path.at(-1);
  if (goal === undefined || goal === blocked) return undefined;
  const occupied = new Set(G.npcs.map((other) => I(other.x, other.y)));
  occupied.add(blocked);
  const path = roadPath(n.x, n.y, goal % W, (goal / W) | 0, (x, y) => pass(x, y) && !occupied.has(I(x, y)));
  if (!path?.length || occupied.has(path[0])) return undefined;
  n.path = path;
  return n.path.shift();
}

/**
 * 사람끼리 한 칸에 겹치지 않게 한 걸음을 고른다. 앞 칸 c에 다른 사람이 서 있으면:
 * - 그 사람이 마침 내 칸으로 오는 중이면(마주 오며 엇갈림) 그대로 지나간다
 * - 서 있는 사람이면 옆 칸으로 비켜 돌아간다(그다음 칸과 맞닿은 빈칸)
 * - 주인공이 평소 일과나 귀갓길을 계속 막으면 현재 목적지로 우회할 길을 한 번 찾는다
 * - 길이 없으면 한 걸음 박자만큼 기다린다. PASS_AFTER번 넘게 막히면 겹쳐서라도 지나간다
 * 돌려주는 값: 실제로 밟을 칸, 기다리면 -1
 */
function freeStep(n: Npc, c: number, nextTile: number | undefined = n.path[0], allowReroute = true): number {
  const x = c % W, y = (c / W) | 0;
  if (x === n.x && y === n.y) return c;
  const other = npcAt(x, y, n);
  const playerThere = playerAt(x, y) && !n.chaseP && !n.arrest;
  if (!other && !playerThere) { bumps.delete(n); return c; }
  if (!playerThere && other?.path[0] === I(n.x, n.y)) { bumps.delete(n); return c; }
  const standing = playerThere || (other && !other.path.length);
  const next = nextTile;
  if (standing && next !== undefined) {
    const nx = next % W, ny = (next / W) | 0;
    for (const [ddx, ddy] of D8) {
      const ax = n.x + ddx, ay = n.y + ddy;
      if ((ax === x && ay === y) || Math.max(Math.abs(ax - nx), Math.abs(ay - ny)) > 1) continue;
      if (!canStep(n.x, n.y, ax, ay) || !canStep(ax, ay, nx, ny) || npcAt(ax, ay, n) || playerAt(ax, ay)) continue;
      bumps.delete(n);
      return I(ax, ay);
    }
  }
  const b = (bumps.get(n) ?? 0) + 1;
  if (allowReroute && playerThere && b === REROUTE_AFTER && n.plan?.key === (n.key === 'goSleep' ? 'sleep' : n.key)) {
    const detour = rerouteAroundPlayer(n, c);
    if (detour !== undefined) { bumps.delete(n); return detour; }
  }
  if (b > PASS_AFTER) { bumps.delete(n); return c; }
  bumps.set(n, b);
  return -1;
}

function applyStepMove(n: Npc, c: number, keepFacing = false) {
  const wasIn = indoor(n.x, n.y);
  const x = c % W;
  const y = (c / W) | 0;
  const dx = x - n.x;
  const dy = y - n.y;
  if (!keepFacing) face(n, dx, dy);
  n.x = x;
  n.y = y;
  if (!wasIn && indoor(n.x, n.y)) n.enteredAt = G.mins;
  // 걸음 박자: 주인공과 같은 방식 (player/actions.ts stepMs). 대각선이 빨라지지 않게 √2배
  // 주인공 곁을 따라오는 사람({친구}, 프롤로그 4장)은 주인공만큼 빠르다
  const pace = n.follow ? PLAYER_STEP_MS : NPC_STEP_MS;
  // 사람을 업었으면 업힌 사람도 같은 칸으로 옮기고, 걸음이 1.5배 무겁다 (village/downedHelp.ts)
  const carrying = n.rescueId !== undefined && isCarryingDowned(n);
  if (carrying) carryAlong(n);
  const dur = pace * (dx && dy ? Math.SQRT2 : 1) * (legSlow(n.body) ? 2 : 1) * ((carrying && !n.partyRole) || bodyWith(n) ? 1.5 : 1) * (n.follow && behind(n) ? 0.7 : 1); // 토벌대는 폭발을 드는 데 이골이 나서 느려지지 않는다
  const displayDuration = scheduleStep(n, dur);
  movementView.step?.(n, displayDuration);
}

/** 칸 번호 c로 한 걸음 옮긴다 (그쪽을 바라본다). 다른 사람이 서 있으면 비켜 가거나 기다린다(freeStep) */
function stepTo(n: Npc, c: number) {
  const go = freeStep(n, c);
  if (go < 0) {
    // 기다린다: 밟으려던 칸을 길 앞에 되돌려 두고, 그쪽을 바라본 채 한 걸음 박자만큼 서 있는다
    n.path.unshift(c);
    face(n, (c % W) - n.x, ((c / W) | 0) - n.y);
    scheduleStep(n, NPC_STEP_MS);
    return;
  }
  applyStepMove(n, go, false);
}

/**
 * 먼저 말을 건 사람이 상대 옆칸(chat.spot)으로 한 걸음 다가간다.
 * 가던 목적지와 대화 좌우 시선을 유지한다. 걸었거나 기다리면 true, 도착·불가면 spot을 비우고 false
 */
function stepChatSpot(n: Npc, spot: Pos, other: Npc): boolean {
  if (!n.chat?.spot) return false;
  if (n.x === spot[0] && n.y === spot[1]) {
    delete n.chat.spot;
    return false;
  }
  const c = cheb(n, { x: spot[0], y: spot[1] }) <= 1 && canStep(n.x, n.y, spot[0], spot[1])
    ? I(spot[0], spot[1])
    : bfs(n.x, n.y, spot[0], spot[1])?.[0];
  if (c === undefined) {
    delete n.chat.spot;
    bumps.delete(n);
    return false;
  }
  const go = freeStep(n, c, I(spot[0], spot[1]), false);
  if (go < 0) {
    if ((bumps.get(n) ?? 0) >= 3) {
      bumps.delete(n);
      delete n.chat.spot;
      return false;
    }
    scheduleStep(n, NPC_STEP_MS);
    return true;
  }
  applyStepMove(n, go, true);
  // 옆자리를 향해 걷다가 원래 길의 첫 칸이 멀어지면, 그 칸까지 돌아가는 길을 앞에 잇는다.
  const first = n.path[0];
  if (first !== undefined) {
    const x = first % W, y = (first / W) | 0;
    if (cheb(n, { x, y }) > 1 || !canStep(n.x, n.y, x, y)) {
      const rejoin = bfs(n.x, n.y, x, y);
      n.path = rejoin ? [...rejoin, ...n.path.slice(1)] : [];
    }
  }
  if (n.x === spot[0] && n.y === spot[1]) {
    delete n.chat.spot;
    faceChat(n, other);
  }
  return true;
}

function buildingAt(x: number, y: number): Building | null {
  const bid = bidA[I(x, y)];
  return bid >= 0 ? B[bid] ?? null : null;
}

/** 건물 안에서 문에서 가장 먼 안전 바닥 칸을 고른다 */
function safeIndoorSpot(b: Building): Pos {
  if (!b.floors.length) return b.door;
  let best = b.floors[0];
  let bd = -1;
  for (const [fx, fy] of b.floors) {
    if (!pass(fx, fy)) continue;
    const d = Math.hypot(fx - b.door[0], fy - b.door[1]);
    if (d > bd) {
      bd = d;
      best = [fx, fy];
    }
  }
  return best;
}

/** 경로의 앞쪽 몇 걸음이 위협에 닿는지 확인한다 */
function pathMeetsThreat(path: number[], threats: { x: number; y: number }[], curX: number, curY: number): boolean {
  const limit = Math.min(3, path.length);
  for (let i = 0; i < limit; i++) {
    const cx = path[i] % W;
    const cy = (path[i] / W) | 0;
    if (indoor(cx, cy)) return false; // 문·실내로 들어서는 칸이면 안전으로 본다
    for (const th of threats) {
      const curD = cheb({ x: curX, y: curY }, th);
      const nextD = cheb({ x: cx, y: cy }, th);
      if (nextD <= 1 || (nextD < curD && curD <= 3)) return true;
    }
  }
  return false;
}

/** 길이 막혔거나 건물이 위험할 때, 위협 반대 방향의 통과 가능한 칸으로 한 걸음 피한다 */
function escapeStep(n: Npc, threats: { x: number; y: number }[]): boolean {
  if (!threats.length) return false;
  let best: number | null = null;
  let bestScore = -1e9;
  const curMin = Math.min(...threats.map((th) => cheb(n, th)));
  for (const [dx, dy] of D8) {
    const x = n.x + dx;
    const y = n.y + dy;
    if (!canStep(n.x, n.y, x, y, pass)) continue;
    const minD = Math.min(...threats.map((th) => cheb({ x, y }, th)));
    const euclid = threats.reduce((acc, th) => acc + Math.hypot(x - th.x, y - th.y), 0);
    // 부서진 문 안쪽은 막다른 골목이 되기 쉬우니 피하고, 멀쩡한 문·열린 길을 선호한다
    const b = buildingAt(x, y);
    const brokenPenalty = b && isDoorBroken(b.door[0], b.door[1]) ? -3 : 0;
    const clearOut = b && !isDoorBroken(b.door[0], b.door[1]) ? 1.5 : 0;
    const score = minD * 10 + euclid * 0.5 + brokenPenalty + clearOut;
    if (score > bestScore && minD >= curMin) {
      bestScore = score;
      best = I(x, y);
    }
  }
  // 거리를 늘리는 칸이 없으면 최소한 덜 다치는 칸이라도 고른다
  if (best === null) {
    for (const [dx, dy] of D8) {
      const x = n.x + dx;
      const y = n.y + dy;
      if (!canStep(n.x, n.y, x, y, pass)) continue;
      const minD = Math.min(...threats.map((th) => cheb({ x, y }, th)));
      const euclid = threats.reduce((acc, th) => acc + Math.hypot(x - th.x, y - th.y), 0);
      const score = minD * 10 + euclid * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = I(x, y);
      }
    }
  }
  if (best === null) return false;
  n.path = [];
  stepTo(n, best);
  return true;
}

/** 싸우는 NPC가 적 f에게 다가가거나 막히면 비켜 걸어간다 */
function stepFighterToward(n: Npc, f: Foe, pth: number[] | null) {
  if (pth && pth.length > 0) {
    const c = pth[0];
    if (!G.foes.some((o) => I(o.x, o.y) === c)) {
      stepTo(n, c);
      return;
    }
  }
  // 앞 칸이 다른 적으로 막혔으면 옆으로 비켜 목표에 가까워지는 칸을 찾는다
  let best: number | null = null;
  let bd = 1e9;
  for (const [dx, dy] of D8) {
    const nx = n.x + dx;
    const ny = n.y + dy;
    if (!canStep(n.x, n.y, nx, ny, pass)) continue;
    if (G.foes.some((o) => o.x === nx && o.y === ny)) continue;
    const d = Math.hypot(f.x - nx, f.y - ny);
    if (d < bd) {
      bd = d;
      best = I(nx, ny);
    }
  }
  if (best !== null) stepTo(n, best);
}

/** 가장 가까운 안전 건물 대피 경로와 점수를 계산한다 */
// ── 순한 위험 경계 (알아차림 층 2단계) ──
// 사나운 위험은 아래 4·5번(비명·대피·도주)이 맡는다. 여기는 주민이 알아챈(units/perception.ts Npc.threat) 순한 위험만 본다.
// 순한 뒤틀린 자는 먼저 덤비지 않으므로(핵심 규칙 28번) 주민은 달아나지 않고 거리를 둔다.
// 연방을 믿거나 인정받고 싶은 어른 하나는 초소에 알리러 간다. 알림을 받은 경비는 그 위험을 사냥한다(f.hunted).
// 그 뒤틀린 자의 식구는 알리지 않는다(숨기는 집, AGENTS 체크리스트 4번). 난수를 쓰지 않는다.

/** 순한 위험에서 이만큼 떨어지려 한다 */
export const WARY_KEEP = 5;
/** 이만큼 안이면 경계한다 (그보다 멀면 기억만 하고 하던 일을 한다) */
export const WARY_RANGE = 8;
const WARY_REPORT_LABEL = '초소로 뒤틀린 자를 알리러 간다';
const WARY_LINES = ['저건… 가까이 가지 마.', '눈 마주치지 말고 천천히 물러나.', '건드리지 마. 아직 가만히 있잖아.', '식구들 집에 들여보내.'];
const KIN_LINES = ['…저건 우리 식구야. 아무 말 마.', '쉿. 저건 건드리지 마.'];

/** 기억한 자리 곁에서 실제 그 위험을 찾는다 (적에게 번호가 없어서 종류와 가까운 자리로 찾는다) */
const SAME_THREAT = 6;
function rememberedFoe(pos: { x: number; y: number }, kind?: Foe['kind']): Foe | null {
  let best: Foe | null = null;
  let bd = 1e9;
  for (const f of G.foes) {
    if (!isThreatFoe(f) || (kind && f.kind !== kind)) continue;
    const d = cheb(f, pos);
    if (d <= SAME_THREAT && d < bd) {
      best = f;
      bd = d;
    }
  }
  return best;
}

const isGuard = (n: Npc) => n.job === '경비병' || n.job === '경비대장';
function walledPlace(x: number, y: number): boolean {
  const door = indoor(x, y) ? B[bidA[I(x, y)]]?.door : undefined;
  return door ? inWalls(...door) : inWalls(x, y);
}
const jailed = (n: Npc) => !!n.jailedUntil && G.mins < n.jailedUntil;
/** 6장의 뒤틀린 반 친구는 이야기가 알려 줄 때까지 아무도 모른다 (아래 3번 싸움과 같다) */
const isRescueThreat = (f: Foe) => f.kind === 'tw' && f.hp > 0 && isThreatFoe(f) && walledPlace(f.x, f.y) && !(f.classmate && !f.hunted && G.cmStage < 3);
const playerThreat = () => pMonster() && !P.gone && !G.dead && walledPlace(P.x, P.y);
const watches = (n: Npc, t: Foe | typeof P) => sameSpace(n.x, n.y, t.x, t.y) && canSee(n, t);

/** 뒤틀린 자가 있다는 자리를 올리버에게 알린다. 그 자리 곁으로 뛰었거나 이미 곁이면 true. 지금 못 가면 기억하는 동안 다시 해 본다 */
function callCaptain([x, y]: Pos): boolean {
  const n = G.captain;
  if (!n || !G.npcs.includes(n) || !walledPlace(x, y)) return false;
  n.rescueCall = { x, y, until: G.mins + MEMORY_MINS };
  return answerCall(n);
}
/** 들은 자리만 안다. 뒤틀린 자가 그새 옮겨 갔으면 거기서부터 눈으로 찾는다 */
function answerCall(n: Npc): boolean {
  const call = n.rescueCall;
  if (!call) return false;
  if (G.mins >= call.until) { delete n.rescueCall; return false; }
  return jumpToRescue(n, call, () => { delete n.rescueCall; });
}
/** 주민의 제보가 닿았다. 올리버가 그 근처의 뒤틀린 자를 이미 보고 있으면 지난 자리로 돌아가지 않는다 */
function reportToCaptain(spot: Pos) {
  const n = G.captain;
  const near = (t: { x: number; y: number }) => cheb(t, { x: spot[0], y: spot[1] }) <= SAME_THREAT;
  if (n && !jailed(n) && (G.foes.some((f) => isRescueThreat(f) && near(f) && watches(n, f)) || (playerThreat() && near(P) && watches(n, P)))) return;
  callCaptain(spot);
}
/** 경비가 직접 봤다. 경비 누구든 눈으로 좇는 동안은 한 번만 알리고(answered), 모두 놓쳤다가 다시 보면 새로 알린다 */
function guardSighting(n: Npc) {
  if (n === G.captain) {
    const lost = (t: Foe | typeof P) => t.captainRescue && !G.npcs.some((g) => isGuard(g) && !jailed(g) && watches(g, t));
    for (const f of G.foes) if (lost(f)) delete f.captainRescue;
    if (lost(P)) delete P.captainRescue;
  }
  if (!P.captainRescue && playerThreat() && watches(n, P) && callCaptain([P.x, P.y])) P.captainRescue = 'answered';
  const f = G.foes.find((o) => !o.captainRescue && isRescueThreat(o) && watches(n, o));
  if (f && callCaptain([f.x, f.y])) { f.hunted = true; f.captainRescue = 'answered'; }
}

/** 그 자리 곁의 빈칸으로 뛴다. 뛰었거나 이미 곁이면 true */
function jumpToRescue(n: Npc, threat: { x: number; y: number }, answer: () => void): boolean {
  if (n.filled) return false; // 빛으로 옮기는 것은 올리버의 능력이다. 새로 임명된 대장은 경비병처럼 걸어간다
  if (!G.npcs.includes(n) || n.job !== '경비대장' || jailed(n) || n.carriedBy !== undefined || n.transforming || isDowned(n.body) ||
      n.corpse !== undefined || isCarryingDowned(n)) return false;
  const { x, y } = threat;
  if (cheb(n, threat) <= 1 && sameSpace(n.x, n.y, x, y)) {
    answer();
    return true;
  }
  const landing = D8.map(([dx, dy]): Pos => [x + dx, y + dy]).find(([tx, ty]) =>
    walledPlace(tx, ty) && sameSpace(x, y, tx, ty) && canStep(x, y, tx, ty, pass) &&
    !npcAt(tx, ty) && !playerAt(tx, ty) && !G.foes.some((o) => o.x === tx && o.y === ty));
  if (!landing) return false;
  const from = { x: n.x, y: n.y };
  const [tx, ty] = landing;
  const to = { x: tx, y: ty };
  answer();
  leaveNpcFieldBattle(n);
  endChat(n);
  n.path = [];
  n.key = 'fight';
  n.label = '뒤틀린 자를 사냥한다';
  n.plan = { wander: 0 };
  n.x = tx;
  n.y = ty;
  if (!indoor(from.x, from.y) && indoor(tx, ty)) n.enteredAt = G.mins;
  face(n, x - tx, y - ty);
  movementView.jump?.(n);
  if (!P.gone && !G.monthRun) {
    burst(from, MAT_COLOR['빛'], true);
    burst(to, MAT_COLOR['빛'], true);
  }
  const witnessed = [from, to].some((p) => sameSpace(P.x, P.y, p.x, p.y) && awareOf(p.x, p.y, 'sight') === 'seen');
  const text = `${J(who(n), '이', '가')} 빛에 감싸여 자리를 옮겼다.`;
  const entry = addChronicle({ kind: 'captainRescue', text, who: [n.id], witnessed });
  if (witnessed) quietly(() => {
    log(text);
    if (isOliver(n)) log(`${n.name}: “초소 문을 걸어 잠그고 주민들은 안으로 들여. 내가 먼저 간다.”`);
  });
  else if (!G.rumorFeed.some((r) => r.chronicleId === entry.id)) rumor(text, undefined, entry.id);
  return true;
}

/** 초소나 경비에게 닿아 순한 위험을 알린다: 그 위험을 사냥하게 한다 */
function reportWary(n: Npc, toGuard: boolean, toPost: boolean) {
  const pos = n.alarmPos ? { x: n.alarmPos[0], y: n.alarmPos[1] } : null;
  const f = pos ? rememberedFoe(pos) : null;
  if (f) f.hunted = true;
  if (n.alarmPos && (toGuard || toPost)) reportToCaptain(n.alarmPos);
  const name = f?.name ?? '뒤틀린 자';
  const awareness = n.home === P.home ? 'seen' : awareOf(n.x, n.y, 'sound');
  if (awareness === 'seen') {
    log(`${J(who(n), '이', '가')} ${toGuard ? '가까운 경비에게' : '초소에'} 알린다. “성 안에 ${J(name, '이', '가')} 어슬렁거려요.”`);
  } else {
    if (awareness === 'heard') log('멀리서 경비병을 부르는 소리가 들린다.');
    const t = `성 안에 ${J(name, '이', '가')} 돌아다닌다고 누가 경비병에게 알렸대.`;
    if (!G.rumorFeed.some((r) => r.day === dayOf() && r.t === t)) rumor(t);
  }
}

/** 이 주민이 순한 위험을 알아채고 있으면 이번 턴을 그 반응에 쓴다. 쓰면 true */
function waryTurn(n: Npc, isF: boolean, able: boolean, onDuty: boolean): boolean {
  const m = n.threat;
  if (!remembers(m) || m!.hostile) return false; // 사나운 것은 4·5번이 맡는다
  if (n.key === 'sleep' || n.key === 'withdraw' || n.key === 'injuredRest' || n.key === 'fight' || n.alarm || n.fugitive) return false;
  if (n.corpse !== undefined || n.rescueId !== undefined || n.carry || n.key === 'haul') return false; // 하던 일을 놓지 않는다
  if (indoor(n.x, n.y)) return false;
  const mem = { x: m!.x, y: m!.y };
  const d = cheb(n, mem);
  if (d > WARY_RANGE) return false;
  const f = rememberedFoe(mem, m!.kind);
  if (!f || f.hunted) return false; // 이미 사냥이 시작됐으면 경비에게 맡긴다
  const kin = !!f.originHome && f.originHome === n.home;

  // 싸우는 직업(경비·기사·헌터)이 근무 중에 보면 스스로 사냥에 나선다 (다음 턴 3번 싸움이 맡는다)
  if (isF) {
    if (kin || !onDuty || !['경비병', '경비대장', '기사', '헌터'].includes(n.job) || !inWalls(f.x, f.y)) return false; // 성 밖 황무지를 떠도는 것까지 쫓으면 경비가 자리를 비우고 마을이 무너진다(시뮬로 확인)
    f.hunted = true;
    if (n.home === P.home || awareOf(n.x, n.y, 'sight')) log(`${J(who(n), '이', '가')} ${J(f.name, '을', '를')} 알아보고 칼자루를 쥔다.`);
    return false;
  }

  // 처음 알아챈 때 한마디 (말풍선). 문장은 hash01로 고른다
  if (!n.speech || n.speech.until < G.mins) {
    const lines = kin ? KIN_LINES : WARY_LINES;
    n.speech = { kind: 'alarm', text: lines[Math.floor(hash01(n.id, dayOf(), 4127) * lines.length)], until: G.mins + 40, at: G.mins };
  }

  // 연방을 믿거나 인정받고 싶은 어른 하나가 초소에 알리러 간다. 식구는 알리지 않는다
  const adult = !n.home.visitor && able;
  const willReport = adult && !kin && inWalls(f.x, f.y) && (n.tr.연방신뢰 >= 60 || n.tr.인정 >= 65) && !G.npcs.some((o) => o !== n && o.alarm === 'wary');
  if (willReport && callableGuards().length) {
    const postSpot = guardH.floors.length ? safeIndoorSpot(guardH) : guardH.door;
    const gp = !isDoorBroken(guardH.door[0], guardH.door[1]) ? bfs(n.x, n.y, postSpot[0], postSpot[1]) : null;
    if (gp && gp.length && !pathMeetsThreat(gp, [mem], n.x, n.y)) {
      n.alarm = 'wary';
      n.alarmPos = [mem.x, mem.y];
      n.key = 'alarm';
      n.label = WARY_REPORT_LABEL;
      n.plan = { zone: 'to', to: guardH };
      n.path = gp;
      stepTo(n, n.path.shift()!);
      return true;
    }
  }

  // 너무 가까우면 물러나 거리를 둔다. 충분히 떨어졌으면 하던 일을 한다
  if (d < WARY_KEEP) {
    n.key = 'wary';
    n.label = kin ? '뒤틀린 식구 곁에서 물러선다' : `${J(f.name, '을', '를')} 피해 멀찍이 돈다`;
    n.path = [];
    face(n, mem.x - n.x, mem.y - n.y); // 등을 보이지 않고 물러난다
    return escapeStep(n, [mem]);
  }
  return false;
}

// ── 사나운 위험을 알았을 때 (알아차림 층 3단계) ──
// 4·5번은 사나운 것이 달아날 거리(fleeR) 안에 들어와야 움직인다. 그보다 멀어도 제 눈으로 봤거나 외침을 들었으면
// 싸우지 않는 주민은 미리 가까운 건물로 피한다. 기억이 갓 새로 적혔을 때만 움직여(SHELTER_FRESH분)
// 숨었다 나왔다 되풀이하지 않는다.

/** 사나운 위험이 이만큼 안이면 미리 피한다 */
export const SHELTER_RANGE = 10;
/** 기억이 이만큼(분) 안에 새로 적혔을 때만 피한다 */
const SHELTER_FRESH = 6;

function shoutedShelterTurn(n: Npc, isF: boolean): boolean {
  const m = n.threat;
  if (isF || !remembers(m) || !m!.hostile || G.mins - m!.at > SHELTER_FRESH) return false;
  if (n.key === 'sleep' || n.key === 'withdraw' || n.key === 'fight' || n.key === 'flee2' || n.alarm || n.fugitive) return false;
  if (n.corpse !== undefined || n.rescueId !== undefined || n.carry || n.key === 'haul') return false;
  if (indoor(n.x, n.y)) return false;
  const mem = { x: m!.x, y: m!.y };
  if (cheb(n, mem) > SHELTER_RANGE || !rememberedFoe(mem, m!.kind)) return false;
  const shelter = bestShelterOption(n, [mem]);
  if (!shelter) return false;
  const heard = m!.how === 'told';
  n.key = 'flee2';
  n.label = shelter.b === n.home ? (heard ? '고함을 듣고 집으로 피한다' : `${J(m!.name, '을', '를')} 보고 집으로 피한다`) : heard ? `고함을 듣고 ${shownPlace(shelter.b.name)} 안으로 피한다` : `${J(m!.name, '을', '를')} 보고 ${shownPlace(shelter.b.name)} 안으로 피한다`;
  n.plan = { zone: 'to', to: shelter.b };
  n.path = shelter.path;
  n.hideUntil = G.mins + 14;
  stepTo(n, n.path.shift()!);
  return true;
}

function bestShelterOption(n: Npc, threats: { x: number; y: number }[]): { b: Building; path: number[]; score: number } | null {
  const cands = B.filter((b) => !b.visitor && b.floors.length && !isDoorBroken(b.door[0], b.door[1]))
    .map((b) => ({ b, d: cheb(n, { x: b.door[0], y: b.door[1] }) }))
    .filter((o) => o.d <= 28)
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);

  let best: { b: Building; path: number[]; score: number } | null = null;
  const lively = (b: Building) =>
    b === innH || b === lordH || b === guardH || G.npcs.some((o) => o !== n && indoor(o.x, o.y) && bidA[I(o.x, o.y)] === b.id);

  for (const { b } of cands) {
    const doorPos = { x: b.door[0], y: b.door[1] };
    const enemyInOrAtDoor = threats.some((th) => buildingAt(th.x, th.y) === b || (cheb(th, doorPos) <= cheb(n, doorPos) && cheb(th, doorPos) <= 2));
    if (enemyInOrAtDoor) continue;
    const spot = safeIndoorSpot(b);
    const pth = bfs(n.x, n.y, spot[0], spot[1]);
    if (!pth || !pth.length) continue;
    if (pathMeetsThreat(pth, threats, n.x, n.y)) continue;
    const score =
      60 -
      pth.length * 4 +
      (b === n.home ? 16 : 0) +
      (pth.length <= 4 ? n.tr.자기보호 * 0.25 : 0) +
      (lively(b) ? (n.tr.사교성 - 50) * 0.25 : 0);
    if (!best || score > best.score) best = { b, path: pth, score };
  }
  return best;
}

/**
 * 세계 턴 사이의 걸음 (clock.ts가 매 프레임쯤 부른다).
 * 시간은 1초에 2분씩만 흐르는데 NPC가 1초에 한 칸만 걸으면 굼떠 보인다.
 * 그래서 그 사이에 "이미 정해 둔 길"을 걸음 박자대로 더 걷게 한다. 생각(일과·성향)은 stepNpc에서만 한다.
 * 마지막 한 칸은 남겨 둔다: 도착했을 때 할 일(머무르기, 작물 거두기)은 stepNpc가 처리하기 때문이다.
 */
function walkTick(now: number) {
  for (const n of G.npcs) {
    if (isDowned(n.body) || npcFieldBattle(n)) continue;
    // 따르는 사람·뒤쫓는 사람은 걸음마다 길을 새로 깐다 (주인공이 계속 움직이므로)
    if (n.follow || n.chaseP || n.watch || n.plead) {
      if (!n.transforming && readyToWalk(n, now) && (cheb(n, P) > 1 || leadSteps(n)?.length)) pursue(n);
      continue;
    }
    // 다리를 잃은 사람은 세계 턴에만 걷는다. 먼 의뢰 길만은 걸음 사이도 두 배 느린 박자(moveTo의 dur)로 걷는다
    if (n.transforming || (legSlow(n.body) && !onTrip(n))) continue;
    const partner = chatPartner(n);
    if (partner) {
      if (n.chat?.spot && readyToWalk(n, now)) stepChatSpot(n, n.chat.spot, partner);
      continue; // 이야기하는 중이면 가던 길을 남겨 둔 채 옆칸까지만 가고 서 있는다 (units/chat.ts)
    }
    if (n.path.length < 2) continue;
    if (!readyToWalk(n, now)) continue; // 아직 앞 걸음 중
    stepTo(n, n.path.shift()!);
  }
}

/**
 * 주인공에게 가는 길을 새로 깐다 (세계 턴마다). 주인공이 선 칸 바로 앞에서 멈춘다.
 * 걷기는 walkTick이 박자대로 이어 간다. 곁에 붙어 있으면 서 있는다.
 */
function pursue(n: Npc) {
  const lead = n.follow ? leadSteps(n) : null; // 앞장선 동창 (prologue/schoolmate.ts)
  if (lead) {
    n.path = lead;
    if (lead.length) stepTo(n, lead.shift()!);
    else face(n, P.x - n.x, P.y - n.y);
    return;
  }
  const keep = n.watch ? WATCH_DIST : 1; // 감시꾼은 멀찍이 떨어져 지켜보기만 한다
  // 곁을 따르는 동료는 FOLLOW_SLACK칸 안에 서 있으면 다시 걷지 않는다. 주인공이 한두 칸 움직일 때마다 들썩이지 않게
  const standing = n.follow && !n.path.length && cheb(n, P) <= FOLLOW_SLACK;
  if (cheb(n, P) <= keep || standing) {
    n.path = [];
    face(n, P.x - n.x, P.y - n.y);
    return;
  }
  const pth = bfs(n.x, n.y, P.x, P.y);
  if (!pth) return;
  pth.splice(Math.max(0, pth.length - keep)); // 주인공 곁(감시꾼은 WATCH_DIST칸 밖)에서 멈춘다
  n.path = pth;
  if (n.path.length) stepTo(n, n.path.shift()!);
}

/** 감시꾼이 주인공과 두는 거리 (프롤로그 6장) */
const WATCH_DIST = 6;
/** 곁을 따르는 동료가 서 있다가 다시 걷기 시작하는 거리. 이보다 멀어지면 곁(1칸)까지 걸어온다 */
export const FOLLOW_SLACK = 2;

/** 주인공에게서 한 칸 비켜선다 (숨어 지내는 주인공을 피하는 마을 사람, 프롤로그 6장) */
export function sidestep(n: Npc) {
  let best: number | null = null;
  let bestD = cheb(n, P);
  for (const [dx, dy] of D8) {
    const x = n.x + dx;
    const y = n.y + dy;
    const d = Math.max(Math.abs(x - P.x), Math.abs(y - P.y));
    if (d > bestD && epass(x, y) && !(x === P.x && y === P.y)) {
      bestD = d;
      best = I(x, y);
    }
  }
  if (best === null) return;
  n.path = [];
  stepTo(n, best);
  face(n, n.x - P.x, n.y - P.y); // 등을 돌린다 (눈을 피한다)
}

/** 경로의 첫 칸으로 한 걸음 (매번 새로 길을 찾는다) */
function chase(n: Npc, tx: number, ty: number, minLen = 1) {
  const pth = bfs(n.x, n.y, tx, ty);
  if (pth && pth.length >= minLen) stepTo(n, pth[0]);
}

/**
 * 맡은 시신을 거둔다 (map/corpses.ts가 맡긴 일). 했으면 true.
 *   1) 시신 곁까지 걸어간다 (길은 walkTick이 박자대로 이어 걷는다)
 *   2) 태울 시신이면 그 자리에서 태운다. 묻을 시신이면 붙잡고
 *   3) 무덤 자리까지 끌고 간다. 무거워서 두 턴에 한 걸음, 시신은 한 칸 뒤에 끌려온다
 */
function corpseDuty(n: Npc): boolean {
  const c = corpseById(n.corpse);
  const quit = () => {
    if (c) {
      c.handler = undefined;
      c.carrier = undefined;
      c.dest = undefined;
    }
    n.corpse = undefined;
    n.key = null;
    n.path = [];
    return false;
  };
  if (!c) return quit();
  // 끌고 가는 중
  if (c.carrier === n.id && c.dest) {
    const [gx, gy] = c.dest;
    const atCremator = c.plan === 'burn' && cheb(n, { x: crematorium[0], y: crematorium[1] }) <= 1;
    if (cheb(n, { x: gx, y: gy }) <= 1 || atCremator) {
      if (c.plan === 'burn') burnCorpse(c, n, true);
      else buryCorpse(c, n);
      return true;
    }
    if (G.tick % 2) return true; // 무겁다
    const pth = bfs(n.x, n.y, gx, gy);
    if (!pth || !pth.length) {
      if (c.plan === 'burn') {
        burnCorpse(c, n, false);
        return true;
      }
      return quit();
    }
    const [px, py] = [n.x, n.y];
    n.path = [];
    stepTo(n, pth[0]);
    c.x = px; // 시신은 한 칸 뒤에 끌려온다
    c.y = py;
    return true;
  }
  // 시신 곁에 닿았다 (태울 시신은 보온석 창고 지하 소각로로 옮긴다)
  if (cheb(n, c) <= 1) {
    n.path = [];
    face(n, c.x - n.x, c.y - n.y);
    startCarry(c, n);
    return true;
  }
  // 시신 곁으로 걸어간다
  if (!n.path.length) {
    const pth = bfs(n.x, n.y, c.x, c.y);
    if (!pth) return quit();
    n.path = pth.slice(0, -1); // 시신 칸 바로 앞에서 멈춘다
    n.key = 'corpse';
  }
  if (n.path.length) stepTo(n, n.path.shift()!);
  return true;
}

/**
 * 쓰러진 사람을 업어 의원까지 데려간다 (village/downedHelp.ts downedTurn이 맡긴 일). 했으면 true.
 *   1) 쓰러진 사람 곁까지 걸어간다  2) 업는다  3) 의원 1층의 빈 칸까지 걸어가 눕힌다 (의원이 있으면 곧바로 본다)
 * 업은 사람은 stepTo가 같은 칸으로 데려간다. 길은 walkTick이 박자대로 이어 걷는다
 */
function rescueDuty(n: Npc): boolean {
  const p = G.npcs.find((o) => o.id === n.rescueId);
  if (p && isSpent(p) && !isDowned(p.body)) return bearTurn(n, p, stepTo); // 한 방을 쏜 폭발 (village/questCarry.ts)
  if (!p || !isDowned(p.body) || (p.carriedBy !== undefined && p.carriedBy !== n.id) || (p.carriedBy === undefined && inClinic(p))) {
    quitRescue(n);
    return false;
  }
  n.key = 'rescue';
  if (p.carriedBy === n.id) {
    if (inClinic(n)) {
      rescuerDeliver(n, p);
      return true;
    }
    if (!n.path.length) {
      const bed = clinicBed(n);
      const pth = roadPath(n.x, n.y, bed.x, bed.y);
      if (!pth || !pth.length) {
        quitRescue(n);
        return false;
      }
      n.path = pth;
    }
    stepTo(n, n.path.shift()!);
    return true;
  }
  const patientCell = I(p.x, p.y);
  // 바깥 문은 건물 번호가 붙지만, 보도에서도 문 칸에 누운 사람에게 손이 닿는다.
  if (cheb(n, p) <= 1 && (bidA[I(n.x, n.y)] === bidA[patientCell] ||
    (warpIn.has(patientCell) && canStep(n.x, n.y, p.x, p.y)))) {
    face(n, p.x - n.x, p.y - n.y);
    rescuerPickUp(n, p);
    return true;
  }
  if (!n.path.length) {
    const pth = roadPath(n.x, n.y, p.x, p.y);
    if (!pth) {
      quitRescue(n);
      return false;
    }
    n.path = pth.slice(0, -1); // 쓰러진 사람 칸 바로 앞에서 멈춘다
  }
  if (n.path.length) stepTo(n, n.path.shift()!);
  return true;
}

/** 굳은 몸을 들고 대장간이나 잡화점까지 걸어간다 (village/bodyHaul.ts가 할 걸음을 정한다). 했으면 true */
function haulDuty(n: Npc, planKey: string | null | undefined): boolean {
  const s = haulStep(n, planKey);
  if (!s) return false;
  if (n.key !== 'haul') n.path = [];
  n.key = 'haul';
  n.label = s.label;
  if (s.here) {
    n.path = [];
    face(n, Math.sign(s.to[0] - n.x), Math.sign(s.to[1] - n.y));
    s.act();
    if (!n.haul) n.key = null; // 다 옮겼다
    return true;
  }
  if (!n.path.length) {
    const pth = roadPath(n.x, n.y, ...s.to);
    if (!pth?.length) {
      dropHaul(n);
      n.key = null;
      return false;
    }
    n.path = s.beside ? pth.slice(0, -1) : pth;
  }
  if (n.path.length) stepTo(n, n.path.shift()!);
  return true;
}

/** 같은 공간(둘 다 실외이거나 같은 건물 실내)인지 판별한다 */
function sameSpace(ax: number, ay: number, bx: number, by: number): boolean {
  const inA = indoor(ax, ay);
  return inA === indoor(bx, by) && (!inA || bidA[I(ax, ay)] === bidA[I(bx, by)]);
}

/** 일반 주민의 시신 신고를 받은 경비병·경비대장이 시신 곁으로 걸어가 확인한다 */
function inspectCorpseDuty(n: Npc): boolean {
  const c = corpseById(n.inspectCorpse);
  const quit = () => {
    n.inspectCorpse = undefined;
    n.key = null;
    n.path = [];
    return false;
  };
  if (!c || c.carrier !== undefined || c.handler !== undefined) return quit();
  if (cheb(n, c) <= 1) {
    n.inspectCorpse = undefined;
    n.path = [];
    n.key = null;
    face(n, c.x - n.x, c.y - n.y);
    n.seenCorpses = [...(n.seenCorpses ?? []).slice(-11), c.id];
    if (c.plan === 'bury') {
      c.claimAt = Math.min(c.claimAt, G.mins);
      n.speech = { kind: 'alarm', text: '여기서 변을 당했군… 식구에게 알린다.', until: G.mins + 80 };
      if (n.home === P.home || c.home === P.home || awareOf(n.x, n.y, 'sight')) log(`${J(who(n), '이', '가')} 시신을 살핀 뒤 식구에게 부고를 보낸다.`);
    } else if (c.plan === 'burn' || c.plan === 'guardBury') {
      n.speech = { kind: 'alarm', text: '주변이 잠잠해지면 바로 치워야겠다.', until: G.mins + 80 };
    } else {
      n.speech = { kind: 'alarm', text: '황무지 쪽에서 변을 당했군…', until: G.mins + 80 };
    }
    n.wait = Math.max(n.wait, 10);
    return true;
  }
  if (!n.path.length) {
    const pth = bfs(n.x, n.y, c.x, c.y);
    if (!pth) return quit();
    n.path = pth.slice(0, -1);
    n.key = 'corpse';
    n.label = '신고를 받고 시신 현장을 확인하러 간다';
  }
  if (n.path.length) stepTo(n, n.path.shift()!);
  return true;
}

/** 시신 신고를 위해 가장 가까운 경비병·경비대장 또는 초소로 향하는 경로를 고른다 */
function stepCorpseAlarm(n: Npc, threats: { x: number; y: number }[], guards: Npc[]): boolean {
  if (n.key !== 'alarm' || !n.path.length) {
    n.key = 'alarm';
    n.label = '경비병을 부르러 간다';
    n.plan = { zone: 'to', to: guardH };
    let best: number[] | null = null;
    const targets: Pos[] = guards
      .slice()
      .sort((a, b) => cheb(n, a) - cheb(n, b))
      .slice(0, 3)
      .map((g) => [g.x, g.y] as Pos);
    if (!isDoorBroken(guardH.door[0], guardH.door[1])) {
      targets.push(guardH.floors.length ? safeIndoorSpot(guardH) : guardH.door);
    }
    for (const [tx, ty] of targets) {
      const pth = bfs(n.x, n.y, tx, ty);
      if (pth && pth.length && !pathMeetsThreat(pth, threats, n.x, n.y) && (!best || pth.length < best.length)) {
        best = pth;
      }
    }
    n.path = best ?? [];
  }
  if (n.path.length && !pathMeetsThreat(n.path, threats, n.x, n.y)) {
    stepTo(n, n.path.shift()!);
    return true;
  }
  n.alarm = null;
  n.alarmCorpse = undefined;
  n.key = null;
  n.path = [];
  return false;
}

/** h = 지금 시각 */
/** 이번 stepNpc가 평소 일과(이야기 붙잡기 자리)까지 왔거나, 이야기를 끊지 않는 이유로 쉬었는가 */
let chatKeptThisTurn = false;

/**
 * 주민 한 사람의 한 턴. 도망·싸움·잠·밭일처럼 평소 일과보다 앞선 일이 턴을 가져가면 하던 이야기를 끝낸다(units/chat.ts endChat).
 * 이야기 상대도 함께 풀려 혼자 멈춰 서 있지 않는다
 */
export function stepNpc(n: Npc, h: number) {
  chatKeptThisTurn = false;
  const before = n.chat;
  stepNpcTurn(n, h);
  // 이번 턴에 새로 시작한 이야기(따지러 가서 마주침 등, startChat은 새 기록을 만든다)는 끊지 않는다
  if (!chatKeptThisTurn && n.chat && n.chat === before) endChat(n);
}

function stepNpcTurn(n: Npc, h: number) {
  if (!G.npcs.includes(n)) return; // 이번 턴에 이미 빠졌다
  if (npcFieldBattle(n)) return;
  if (n.fieldRetreat && n.key !== 'flee2' && (n.job !== '숲 사냥꾼' || !needsBedRest(n.body))) delete n.fieldRetreat;
  if (isDowned(n.body)) {
    n.path.length = 0;
    n.label = n.carriedBy !== undefined ? '업혀서 의원으로 간다' : '쓰러져 있다';
    return;
  }
  if (isSpent(n)) { // 한 방을 쏜 폭발은 누가 들어 옮겨 줄 때까지 꼼짝 못 한다
    const at = plan(n, h), held = n.carriedBy !== undefined;
    n.path.length = 0;
    n.plan = at;
    n.key = !held && at.key === 'tavern' && seatAt(n.x, n.y) ? 'tavern' : !held && at.key === 'sleep' && inOwnBed(n) ? 'sleep' : 'questBack';
    n.label = held ? '동료의 머리 위에 들려 간다' : n.key === 'questBack' ? '한 방을 쏘고 쓰러져 꼼짝 못 한다' : at.label;
    const seat = n.key === 'tavern' && seatAt(n.x, n.y);
    if (seat) n.facing = [seat.face[0], seat.face[1]];
    return;
  }
  // 이미 의원 바닥에 도착했으면 환자를 먼저 내려놓는다. 부서진 문 대피는 다음 턴에 이어진다.
  if (n.rescueId !== undefined && isCarryingDowned(n) && inClinic(n) && rescueDuty(n)) return;
  if (n.transforming) { chatKeptThisTurn = true; return; } // 변환 중엔 움직이지 않는다
  if (isGuard(n) && !jailed(n)) {
    const { x, y } = n;
    guardSighting(n);
    if (n === G.captain) answerCall(n);
    if (n.x !== x || n.y !== y) return; // 빛으로 옮긴 차례
  }
  // 다리를 잃으면 이동·일과는 두 턴에 한 번만 움직이지만, 이미 코앞(1칸)에 적이 붙은 철의 기사/전투원은 제자리에서 맞서 싸울 수 있다
  const meleeStand =
    (FIGHTERS.includes(n.job) || n.name === IRON_KNIGHT) &&
    n.body.몸통.hp > 4 &&
    n.body.머리.hp > 1 &&
    G.foes.some((f) => !f.follow && !f.aquatic && (f.aggr || f.provoked || f.hunted) && cheb(n, f) <= 1);
  if (legSlow(n.body) && G.tick % 2 && !meleeStand) { chatKeptThisTurn = true; return; } // 다리 다친 사람이 쉬는 턴은 이야기를 끊지 않는다
  if (n.follow || n.chaseP || n.watch || n.plead) return pursue(n); // 프롤로그: 곁을 따르거나(4장) 뒤쫓거나(4장) 멀리서 지켜본다(6장). 일과보다 먼저
  const p = plan(n, h);
  markOverdue(n, p.key);
  if ((p.key === 'questFight' || p.key === 'bondFight') && partyFightTurn(n, p, stepTo)) return; // 의뢰 자리에서 싸우는 일행 (units/questFight.ts)
  if (n.roadRole && p.key !== 'exitW') {
    n.key = p.key ?? null;
    n.label = p.label;
    n.plan = p;
    return;
  }

  // ── 1. 도망자 ──
  if (n.fugitive) {
    if (cheb(n, P) <= 1 && !n.asked && !G.dead) {
      fugitiveMeet(n);
      return;
    }
    const g = G.npcs.find((x) => x.job === '경비병' && plan(x, h).duty && cheb(x, n) <= 1);
    if (g && !n.fedByPlayer && chance(0.2)) {
      removeNpc(n);
      if (n.home === P.home || g.home === P.home || awareOf(n.x, n.y, 'sight')) log(`${J(who(g), '이', '가')} 도망친 젊은이를 붙잡았다. 연방에 넘겨진다.`);
      rumor('도망친 금광인이 잡혔대.');
      return;
    }
    if (n.key !== p.key || !n.path.length) {
      n.key = p.key ?? null;
      n.label = p.label;
      n.plan = p;
      retarget(n, false);
    }
    if (n.path.length) stepTo(n, n.path.shift()!);
    if (!n.stole && marketT.some(([x, y]) => x === n.x && y === n.y)) {
      n.stole = true;
      n.key = null;
      if (n.home === P.home || awareOf(n.x, n.y, 'sight')) log('젊은이가 좌판에서 빵 한 덩이를 낚아채 달아난다.');
    }
    if (n.x === EXIT_E[0] && n.y === EXIT_E[1]) {
      removeNpc(n);
      if (n.home === P.home || awareOf(n.x, n.y, 'sight')) log('도망친 젊은이가 강둑길 너머로 사라졌다.');
      else rumor('도망친 젊은이가 강둑길 너머로 갔다더라.');
    }
    return;
  }

  // ── 2. 플레이어와 얽힌 일 ──
  const pd = P.gone ? 99 : cheb(n, P); // 플레이어와의 거리
  // 교사가 수업 빼먹은 플레이어를 데리러 온다
  if (n.fetch && !P.gone) {
    if (pd <= 1) {
      const dk = school.desks![R(school.desks!.length)];
      P.x = dk[0];
      P.y = dk[1];
      n.fetch = false;
      log(`${J(who(n), '이', '가')} 네 귀를 잡고 학교로 끌고 간다. “심판이 코앞인데!”`);
      for (const m of family(P.home)) addBond(m, -3);
      return;
    }
    chase(n, P.x, P.y);
    n.key = 'fetch';
    n.label = '수업에 안 온 너를 찾으러 다닌다';
    return;
  }
  // 경비대장·경비병이 수배자·무단침입자를 잡으러 온다
  if (
    !P.gone &&
    !pMonster() &&
    !justEscaped(n) &&
    (n.arrest ||
      ((P.wantedLevel ?? 0) === 1 &&
        (n.job === '경비대장' || n.job === '경비병') &&
        pd <= 10 &&
        canSee(n, P)))
  ) {
    if (pd <= 1) {
      n.arrest = false;
      if ((P.wantedLevel ?? 0) >= 1) confrontCriminal(n, () => startCombat([n], '대화'));
      else arrestPlayer(n);
      return;
    }
    chase(n, P.x, P.y);
    n.key = 'arrest';
    n.label = '범죄 혐의자를 쫓는다';
    return;
  }

  // ── 3. 싸움 ──
  // 가장 가까운 도달 가능한 적 (숨은 것은 기사만 찾아낸다)
  const myBid = indoor(n.x, n.y) ? bidA[I(n.x, n.y)] : -1;
  const myB = myBid >= 0 ? B[myBid] : null;
  const activeFoes: { f: Foe; d: number }[] = [];
  const trip = onTrip(n); // 토벌 길의 네 사람은 길가의 적과 서로 못 본 척한다 (units/perception.ts, foes.ts도 같다)
  if (!trip) for (const f of G.foes) {
    if (f.follow || f.aquatic || f.forestKing || f.post || f.dungeon !== undefined || (f.hidden && n.job !== '기사')) continue; // 호수 생물은 뭍사람이 닿지 못한다
    if (f.classmate && !f.hunted && G.cmStage < 3) continue; // 6장 뒤틀린 반 친구: 식구가 주인공을 찾아올 때까지는 아직 아무도 모른다
    activeFoes.push({ f, d: cheb(n, f) });
  }
  activeFoes.sort((a, b) => a.d - b.d);
  const foe: Foe | null = activeFoes[0]?.f ?? null;
  const fd = activeFoes[0]?.d ?? 1e9;
  const able = n.body.몸통.hp > 6 && n.body.머리.hp > 2 && lostParts(n.body).length < 2;
  const proAble = n.body.몸통.hp > 4 && n.body.머리.hp > 1 && lostParts(n.body).length < 2;
  const isIronKnight = n.name === IRON_KNIGHT;
  const isProFighter = FIGHTERS.includes(n.job) || isIronKnight;
  const isF = isProFighter && proAble && !n.fieldRetreat; // 대열에서 물러났으면 기존 대피 경로를 탄다
  if (pMonster() && !P.gone && pd <= 6 && !isF && !P.seenTwisted) {
    P.seenTwisted = true;
    rumor('마을에 갑옷 두른 것이 나타났대. 사람처럼 서 있었다나.');
    noteRecent({ kind: 'twistedSeen' });
  }
  // 중범죄 지명수배범(너)을 추적한다
  if (isF && !pMonster() && !P.gone && !justEscaped(n) && (P.wantedLevel ?? 0) >= 2 && (pd <= 16 && (p.duty || canSee(n, P))) && pd <= fd) {
    if (n.job === '기사') knightGlow(n);
    n.key = 'fight';
    n.label = '지명수배범(너)을 추적한다';
    n.plan = { wander: 0 };
    if (pd <= 1) startCombat([n], '발견');
    else chase(n, P.x, P.y, 2);
    n.path = [];
    return;
  }
  // 뒤틀린 플레이어를 사냥한다 (누가 초소에 신고했으면 반나절 동안 멀리서도 쫓는다)
  const reported = G.reportUntil > G.mins && n.job !== '헌터';
  if (isF && pMonster() && !P.gone && ((p.duty && pd <= (n.job === '기사' || reported ? 30 : 10)) || pd <= 3 || (reported && pd <= 20)) && pd <= fd) {
    if (n.job === '기사') knightGlow(n);
    n.key = 'fight';
    n.label = '뒤틀린 것(너)을 사냥한다';
    n.plan = { wander: 0 };
    if (pd <= 1) startCombat([n], '발견');
    else chase(n, P.x, P.y, 2);
    n.path = [];
    return;
  }
  // 싸우는 직업·철의 기사: 실외거나 자기 건물이 침입·공격받는 중일 때 도달 가능한 적을 고른다
  let fighterPick: { f: Foe; d: number; pth: number[] | null } | null = null;
  if (isF && activeFoes.length) {
    // 문을 부수고 들어간 뒤틀린 자는 그 집 문까지의 거리로 보고 따라 들어간다
    const reachable = activeFoes.map(({ f, d }) => ({ f, d: f.kind === 'tw' && indoor(f.x, f.y) && isBuildingBreached(f.x, f.y) ? apart(n, f) : d })).sort((a, b) => a.d - b.d);
    const insideThreat = (f: Foe) =>
      !!myB && (bidA[I(f.x, f.y)] === myBid || (doorHpAt(myB.door[0], myB.door[1]) < DOOR_MAX_HP && cheb(f, { x: myB.door[0], y: myB.door[1] }) <= 2));
    // 잡으러 나선 맹수는 끝까지 쫓는다. 직선 거리로 놓으면, 길이 멀리 돌아가는 곳에서 나섰다 돌아서기를 되풀이한다.
    // 침대에 누울 만큼 다치면 놓는다
    const prey = (f: Foe) => n.job === '숲 사냥꾼' && p.key !== 'hurt' && !!f.hunters?.includes(n.id);
    // 숲 사냥꾼은 곰·독사 등 선공 짐승을 가장 먼저 사냥한다: 활이 닿는 맹수 → 쫓던 맹수 → 다른 맹수
    const huntRank = ({ f, d }: { f: Foe; d: number }) => (!PREDATOR_KINDS.has(f.kind) ? 3 : d <= 4 ? 0 : prey(f) ? 1 : 2);
    const sortedCands =
      n.job === '숲 사냥꾼'
        ? reachable.slice().sort((a, b) => huntRank(a) - huntRank(b) || a.d - b.d)
        : reachable;
    for (const cand of sortedCands) {
      const f = cand.f;
      const predator = PREDATOR_KINDS.has(f.kind);
      if (!(f.aggr || f.provoked || f.hunted || insideThreat(f))) continue;
      if (n.job === '숲 사냥꾼' && f.kind === 'tw' && cand.d > 4 && !insideThreat(f)) continue;
      const guardOk = !['경비병', '경비대장', '상단 호위'].includes(n.job) || f.x >= 8 || f.hunted;
      if (!guardOk) continue;
      // 숲 사냥꾼은 비번·채집 중에도 곰/맹수가 스폰되면 멀리서 찾아가 사냥하며,
      // 비번 경비원·기사·철의 기사도 가까운 위협은 도망치지 않고 맞서 싸운다
      const maxD =
        f.hunted ? 40
        : n.job === '숲 사냥꾼' && predator ? 65
        : isIronKnight ? 16
        : !p.duty ? (n.job === '기사' ? 20 : 8)
        : n.job === '헌터' && (f.kind === 'tw' || predator) ? 24
        : n.job === '기사' ? 40
        : 10;
      // 쫓던 맹수에게 가는 길이 굴 방을 지나기도 한다. 집에 들어가 다른 일을 하는 중이면 나서지 않는다
      const outdoorEngage = prey(f) ? !indoor(n.x, n.y) || n.key === 'fight' : !indoor(n.x, n.y) && cand.d <= maxD;
      const emergencyEngage = insideThreat(f) || (f.hunted && cand.d <= 40);
      if (!outdoorEngage && !emergencyEngage) continue;
      if (cand.d <= 1 || fieldBowReaches(n, f, cand.d)) {
        fighterPick = { f, d: cand.d, pth: [] };
        break;
      }
      const pth = bfs(n.x, n.y, f.x, f.y);
      if (pth) {
        fighterPick = { f, d: cand.d, pth };
        break;
      }
    }
  }
  if (fighterPick) {
    const f = fighterPick.f;
    const fDist = fighterPick.d;
    if (n.job === '숲 사냥꾼' && PREDATOR_KINDS.has(f.kind) && !f.hunters?.includes(n.id)) (f.hunters ??= []).push(n.id);
    n.key = 'fight';
    n.label = fieldFightLabel(f);
    n.plan = { wander: 0 };
    if (n.job === '기사' && fDist <= 6) knightGlow(n);
    if (fDist <= 1 || fieldBowReaches(n, f, fDist)) {
      face(n, f.x - n.x, f.y - n.y);
      if (n.dew && f.kind === 'tw' && !f.sleep && fDist <= 1 && markDailyRelicUse(n, 'dew')) {
        f.sleep = 90;
        f.provoked = true;
        if (n.home === P.home || f.originHome === P.home || awareOf(f.x, f.y, 'sight')) {
          log(`${J(who(n), '이', '가')} 사흘 이슬을 뒤틀린 자에게 뿌린다. 거구가 무릎을 꿇고 잠든다.`);
        } else rumor('사흘 이슬을 맞은 뒤틀린 자가 무릎을 꿇고 잠들었대.');
      } else {
        f.provoked = true;
        if (!fieldEngage(n, f)) humanAttack(n, f);
      }
    } else {
      stepFighterToward(n, f, fighterPick.pth);
    }
    n.path = [];
    return;
  }

  // ── 4. 비상 반응 · 대피 · 은신 (성향 + 도달 가능성 + 경로 안전) ──
  const fleeR = 3 + Math.round(n.tr.자기보호 / 20);
  const angry = !!foe && (foe.aggr || foe.provoked);
  const threats: { x: number; y: number }[] = [
    ...(trip ? [] : G.foes.filter((f) => !f.aquatic && (f.aggr || f.provoked) && cheb(n, f) <= fleeR + 3)),
    ...(pMonster() && !P.gone && pd <= fleeR + 1 ? [{ x: P.x, y: P.y }] : []),
  ];
  const adult = !n.home.visitor && able;
  const nearFriendInDanger = G.npcs.some(
    (other) => other !== n && cheb(other, n) <= 6 && (other.home === n.home || (n.life?.rels?.[other.id]?.score ?? 0) >= 25),
  );
  const spareByLoyalty = (n.bond ?? 0) >= 35 && n.tr.의리 >= n.tr.연방신뢰 - 10;

  // 이미 건물 안에 있을 때: 문이 부서지거나 적이 안에 들어왔으면 밖으로/반대쪽으로 피하고, 문만 두드리는 중이면 안쪽 깊숙이 숨는다
  if (indoor(n.x, n.y) && myB) {
    // 집 안에서는 방 안에 든 것과 문 앞에 선 것을 함께 본다. 문 앞에 선 것은 들어올 자리(문 안쪽 칸)에 있는 셈 친다
    const entry = warpIn.get(I(myB.door[0], myB.door[1])) ?? myB.door;
    const inside = G.foes.filter((f) => (f.aggr || f.provoked) && indoor(f.x, f.y) && bidA[I(f.x, f.y)] === myB.id);
    const atDoor = G.foes.some((f) => f.kind === 'tw' && (f.aggr || f.provoked) && !indoor(f.x, f.y) && cheb(f, { x: myB.door[0], y: myB.door[1] }) <= fleeR + 4);
    const intruders = [...inside, ...(atDoor ? [{ x: entry[0], y: entry[1] }] : [])];
    const breached =
      isDoorBroken(myB.door[0], myB.door[1]) ||
      G.foes.some((f) => (f.aggr || f.provoked) && bidA[I(f.x, f.y)] === myB.id);
    if (breached && (intruders.length || threats.length || activeFoes.some(({ f }) => cheb(f, { x: myB.door[0], y: myB.door[1] }) <= fleeR + 4))) { // 문이 부서져 있어도 둘레에 아무것도 없으면 하던 일을 한다
      n.key = 'flee2';
      n.label = '부서진 문을 피해 달아난다';
      n.scaredUntil = Math.max(n.scaredUntil ?? 0, G.mins + 1440);
      n.hideUntil = undefined;
      // 들어온 것을 피해 문까지 갈 수 있으면 밖으로 나간다
      if (inside.length && !atDoor) {
        const out = bfs(n.x, n.y, myB.door[0], myB.door[1] + 1);
        const next = out?.length ? { x: out[0] % W, y: (out[0] / W) | 0 } : null;
        if (next && !inside.some((f) => cheb(next, f) <= 1)) {
          n.path = [];
          stepTo(n, out![0]);
          return;
        }
      }
      if (escapeStep(n, intruders.length ? intruders : threats.length ? threats : foe ? [{ x: foe.x, y: foe.y }] : [])) return;
    }
    const knocking = doorHpAt(myB.door[0], myB.door[1]) < DOOR_MAX_HP && (atDoor || threats.some((th) => cheb(th, { x: myB.door[0], y: myB.door[1] }) <= 3));
    const dangerOutside = atDoor || (angry && fd <= fleeR + 4) || (pMonster() && pd <= fleeR + 2);
    if (knocking || ((n.key === 'hide' || n.key === 'flee2' || (n.hideUntil ?? 0) > G.mins) && dangerOutside)) {
      n.key = 'hide';
      n.label = knocking ? '문 앞을 피해 집 안쪽에 웅크린다' : '건물 안에 숨어 숨을 죽인다';
      n.hideUntil = Math.max(n.hideUntil ?? 0, G.mins + 8);
      const deep = safeIndoorSpot(myB);
      if (cheb(n, { x: myB.door[0], y: myB.door[1] }) <= 1 && (n.x !== deep[0] || n.y !== deep[1])) {
        const pth = bfs(n.x, n.y, deep[0], deep[1]);
        if (pth && pth.length) stepTo(n, pth[0]);
      }
      n.path = [];
      return;
    }
    if (n.key === 'hide' || n.key === 'flee2') {
      n.key = null;
      n.hideUntil = undefined;
    }
  }

  // 이미 초소로 알리러 가는 중
  if (n.alarm) {
    const inPost = guardH.floors.some(([x, y]) => x === n.x && y === n.y);
    if (n.alarm === 'corpse') {
      const c = corpseById(n.alarmCorpse);
      if (!c || c.carrier !== undefined || c.handler !== undefined) {
        n.alarm = null;
        n.alarmCorpse = undefined;
        n.key = null;
        n.path = [];
      } else {
        const guards = callableGuards();
        const metGuard = guards.find((g) => g !== n && cheb(n, g) <= 2 && sameSpace(n.x, n.y, g.x, g.y));
        if (inPost || metGuard) {
          reportCorpse(c, n, metGuard);
          n.alarm = null;
          n.alarmCorpse = undefined;
          n.key = null;
          n.path = [];
          return;
        }
        if (stepCorpseAlarm(n, threats, guards)) return;
      }
    } else {
      const nearby = (g: Npc) => g !== n && !indoor(g.x, g.y) && cheb(n, g) <= 2 && g.body.몸통.hp > 6;
      const reachesGuard = inPost || G.npcs.some((g) => isGuard(g) && !jailed(g) && nearby(g));
      const nearOutdoorGuard = (n.alarm === 'foe' || n.alarm === 'wary') &&
        (n.alarmPos && G.captain && G.npcs.includes(G.captain) ? reachesGuard && !inPost : G.npcs.some((g) => FIGHTERS.includes(g.job) && nearby(g)));
      if (inPost || nearOutdoorGuard) {
        if (n.alarm === 'wary') {
          reportWary(n, nearOutdoorGuard, reachesGuard);
        } else if (n.alarm === 'foe') {
          const f = (n.alarmPos && rememberedFoe({ x: n.alarmPos[0], y: n.alarmPos[1] }, 'tw')) ||
            G.foes.filter((o) => o.aggr || o.provoked).sort((a, b) => cheb(n, a) - cheb(n, b))[0];
          if (f) f.hunted = true;
          if (reachesGuard && n.alarmPos) reportToCaptain(n.alarmPos);
          const awareness = n.home === P.home ? 'seen' : awareOf(n.x, n.y, 'sound');
          if (awareness === 'seen') {
            log(`${J(who(n), '이', '가')} ${nearOutdoorGuard ? '가까운 경비에게 외친다' : '초소 문을 두드린다'}. “사람을 덮치고 있어요!”`);
          } else {
            if (awareness === 'heard') log('멀리서 경비병을 부르는 고함이 들린다.');
            const t = '사람을 덮치는 것이 있다고 누가 경비병에게 알렸대.';
            if (!G.rumorFeed.some((r) => r.day === dayOf() && r.t === t)) rumor(t);
          }
        } else {
          G.reportUntil = G.mins + 720;
          if (n.alarmPos) reportToCaptain(n.alarmPos);
          log(`${J(who(n), '이', '가')} 초소에 뒤틀린 것이 어디 있는지 알렸다.`);
          rumor('누가 초소에 갑옷 두른 것을 신고했대.');
        }
        n.alarm = null;
        n.alarmPos = undefined;
        n.key = null;
      } else {
        if (n.key !== 'alarm' || !n.path.length) {
          n.key = 'alarm';
          n.label = n.alarm === 'foe' ? '초소로 달려가 사람을 부른다' : n.alarm === 'wary' ? WARY_REPORT_LABEL : '초소로 신고하러 달려간다';
          n.plan = { zone: 'to', to: guardH };
          retarget(n, false);
        }
        if (n.path.length && !pathMeetsThreat(n.path, threats, n.x, n.y)) {
          stepTo(n, n.path.shift()!);
          return;
        }
        // 초소 길이 막혔거나 적이 가로막으면 멈춰 서지 말고 즉시 대피/은신으로 전환한다
        n.alarm = null;
        n.key = null;
        n.path = [];
      }
    }
  }

  // ── 5. 위험 감지 시 여러 선택지 비교 (알리기 vs 가까운 건물 은신 vs 위험 반대편 도주) ──
  const scary = !isF && ((angry && fd <= fleeR) || (pMonster() && !P.gone && pd <= fleeR - 1));
  if ((scary || n.key === 'flee2') && !indoor(n.x, n.y)) {
    const activeThreats = threats.length ? threats : foe ? [{ x: foe.x, y: foe.y }] : P.gone ? [] : [{ x: P.x, y: P.y }];
    // 기존 달아나는 경로가 적 코앞을 밟거나 비어 있으면 새로 고른다
    if (n.key !== 'flee2' || !n.path.length || pathMeetsThreat(n.path, activeThreats, n.x, n.y)) {
      if (scary) {
        n.scaredUntil = G.mins + 1440;
        // 1) 신고·알림 후보
        let alarmPath: number[] | null = null;
        let alarmScore = -1e9;
        const canCallFoe = adult && !isF && angry && fd <= fleeR + 2 && !foe!.hunted;
        const canReportTw = adult && !isF && pMonster() && !P.gone && pd <= fleeR + 2 && canSee(n, P) && n.tr.연방신뢰 >= 70 && !spareByLoyalty;
        if ((canCallFoe && (n.tr.인정 >= 60 || (nearFriendInDanger && n.tr.의리 >= 55) || n.tr.연방신뢰 >= 75)) || canReportTw) {
          const postSpot = guardH.floors.length ? safeIndoorSpot(guardH) : guardH.door;
          const gp = !isDoorBroken(guardH.door[0], guardH.door[1]) ? bfs(n.x, n.y, postSpot[0], postSpot[1]) : null;
          if (gp && gp.length && !pathMeetsThreat(gp, activeThreats, n.x, n.y)) {
            alarmPath = gp;
            alarmScore =
              35 +
              n.tr.인정 * 0.35 +
              (nearFriendInDanger ? n.tr.의리 * 0.45 + 10 : n.tr.의리 * 0.15) +
              n.tr.연방신뢰 * 0.25 +
              n.tr.야망 * 0.15 -
              n.tr.자기보호 * (fd <= 3 ? 0.65 : 0.35) -
              Math.min(18, gp.length * 0.15);
          }
        }

        // 2) 가까운 안전 건물 대피·은신 후보
        const shelter = bestShelterOption(n, activeThreats);
        if (alarmPath && (!shelter || alarmScore >= shelter.score)) {
          n.alarm = canReportTw && !canCallFoe ? 'tw' : 'foe';
          n.alarmPos = n.alarm === 'tw' ? [P.x, P.y] :
            foe?.kind === 'tw' && sameSpace(n.x, n.y, foe.x, foe.y) && senseOf(n, foe) ? [foe.x, foe.y] : undefined;
          n.key = 'alarm';
          n.label = n.alarm === 'foe' ? '초소로 달려가 사람을 부른다' : '초소로 신고하러 달려간다';
          n.plan = { zone: 'to', to: guardH };
          n.path = alarmPath;
          if (n.alarm === 'tw' || n.home === P.home || awareOf(n.x, n.y, 'sight')) {
            log(n.alarm === 'foe' ? `${J(who(n), '이', '가')} 비명 대신 초소 쪽으로 뛰어간다.` : `${J(who(n), '이', '가')} 너를 한참 노려보더니 초소 쪽으로 달려간다.`);
          }
          stepTo(n, n.path.shift()!);
          return;
        }
        if (shelter) {
          n.key = 'flee2';
          n.label = shelter.b === n.home ? '집 안으로 피해 달아난다' : `가까운 ${shownPlace(shelter.b.name)} 안으로 피해 숨는다`;
          n.plan = { zone: 'to', to: shelter.b };
          n.path = shelter.path;
          n.hideUntil = G.mins + 14;
          stepTo(n, n.path.shift()!);
          return;
        }
      }

      // 건물 길이 모두 막혔거나 주변에 숨을 곳이 없으면 위험 반대 방향으로 직접 피한다 (절대 제자리에 멈추지 않는다)
      if (scary || (foe && fd <= fleeR + 2) || (pMonster() && pd <= fleeR + 2)) {
        n.key = 'flee2';
        n.label = '위험을 피해 달아난다';
        if (escapeStep(n, activeThreats)) return;
      } else {
        n.key = null;
      }
    }
    if (n.key === 'flee2' && n.path.length) {
      stepTo(n, n.path.shift()!);
      return;
    }
  }

  // ── 5⅛. 순한 위험을 알아챘을 때 (units/perception.ts 기억): 거리를 두고, 성향 따라 초소에 알린다 ──
  if (shoutedShelterTurn(n, isF)) return; // 사나운 것을 멀리서 봤거나 외침을 들었다: 미리 건물로 피한다
  if (waryTurn(n, isF, able, !!p.duty)) return;

  // ── 5½. 시신 거두기 · 신고 현장 확인 (map/corpses.ts) ──
  if (n.corpse !== undefined && corpseDuty(n)) return;
  if (n.rescueId !== undefined && rescueDuty(n)) return;
  if ((n.haul || n.bodies) && haulDuty(n, p.key)) return;
  if (n.inspectCorpse !== undefined && inspectCorpseDuty(n)) return;

  // ── 5¾. 시체 목격 반응 (가족 애도, 경비 확인, 일반 주민 경비 호출) ──
  if (!n.fugitive && !n.outsider && n.key !== 'sleep' && n.key !== 'withdraw' && n.key !== 'injuredRest') {
    const seenC = G.corpses.find((c) => {
      if (c.carrier === n.id) return false;
      if (n.seenCorpses?.includes(c.id)) return false;
      if (!sameSpace(n.x, n.y, c.x, c.y)) return false;
      return cheb(n, c) <= 5;
    });
    if (seenC) {
      n.seenCorpses = [...(n.seenCorpses ?? []).slice(-11), seenC.id];
      face(n, seenC.x - n.x, seenC.y - n.y);
      const isKin = !!seenC.home && seenC.home === n.home;
      // 식구가 아니고 시체를 늘 다루는 사람(경비)도 아니면 섬뜩해진다. 식구는 죽음에서 이미 슬픔을 받았다 (다음 단계 7 상태 전염)
      if (!isKin && !FIGHTERS.includes(n.job)) rememberAlone(n, 'shaken', dayOf());
      const isClose =
        !isKin &&
        ((n.life?.rels?.[seenC.look.id]?.score ?? 0) >= 40 || n.life?.romance.partnerId === seenC.look.id);
      const isWatch = FIGHTERS.includes(n.job) || n.name === IRON_KNIGHT;
      const guards = !isKin && !isWatch ? callableGuards() : [];
      const canCallGuard =
        !isKin &&
        !isWatch &&
        !n.home.visitor &&
        able &&
        !n.leaving &&
        !n.leavingWest &&
        (n.jailedUntil ?? 0) <= G.mins &&
        !n.alarm &&
        seenC.carrier === undefined &&
        seenC.handler === undefined &&
        seenC.plan !== 'collect' &&
        guards.length > 0 &&
        (seenC.reportedAt === undefined || G.mins - seenC.reportedAt >= 120) &&
        !G.npcs.some((o) => o !== n && o.alarm === 'corpse' && o.alarmCorpse === seenC.id);
      let speech = '';
      if (seenC.carrier === PLAYER_CARRIER) {
        if (isKin) speech = `${J(seenC.name, '을', '를')} 거두어 주는 건가… 고마워.`;
        else if (isWatch) speech = '시신을 무덤이나 소각로로 옮기는 중인가?';
        else if (n.tr.자기보호 >= 55) speech = '어, 어라… 시신을 들고 가네…!';
      } else if (isKin) {
        speech = `안 돼… ${seenC.name}…!`;
        if (seenC.handler === undefined && seenC.plan === 'bury' && lostParts(n.body).length < 2) {
          seenC.claimAt = Math.min(seenC.claimAt, G.mins);
        }
        if (n.home === P.home || seenC.home === P.home || awareOf(n.x, n.y, 'sight')) log(`${J(who(n), '이', '가')} 쓰러진 ${J(corpseName(seenC), '을', '를')} 보고 비명을 삼킨다.`);
      } else if (seenC.plan === 'collect') {
        speech = isWatch ? '금 갑옷이다. 연방에 알렸으니 손대지 마라.' : '금 갑옷이야… 연방에서 가져간대.';
        n.wait = Math.max(n.wait, 2);
      } else if (canCallGuard) {
        speech = isClose
          ? `세상에… ${J(seenC.name, '이', '가')}…! 경비병을 불러야 해!`
          : n.tr.자기보호 >= 55
            ? '시, 시체다!! 경비병!!'
            : '사람이 죽었어! 경비병을 불러야 해!';
        if (n.tr.자기보호 >= 55) n.scaredUntil = Math.max(n.scaredUntil ?? 0, G.mins + 120);
        n.speech = { kind: 'alarm', text: speech, until: G.mins + 60 };
        const nearG = guards.find((g) => cheb(n, g) <= 4 && sameSpace(n.x, n.y, g.x, g.y));
        if (nearG) {
          reportCorpse(seenC, n, nearG);
          return;
        }
        n.alarm = 'corpse';
        n.alarmCorpse = seenC.id;
        n.key = 'alarm';
        n.label = '경비병을 부르러 간다';
        n.path = [];
        if (n.home === P.home || seenC.home === P.home || awareOf(n.x, n.y, 'sight')) log(`${J(who(n), '이', '가')} 쓰러진 ${J(corpseName(seenC), '을', '를')} 보고 경비병을 부르러 달려간다.`);
        if (stepCorpseAlarm(n, threats, guards)) return;
      } else if (isClose) {
        speech = `세상에… ${J(seenC.name, '이', '가')} 이럴 수가…`;
        n.wait = Math.max(n.wait, 3);
      } else if (isWatch) {
        speech = '여기서 사람이 죽었어… 누가 거둬야겠다.';
        if (seenC.handler === undefined && (seenC.plan === 'burn' || seenC.plan === 'guardBury') && n.job === '경비병') {
          seenC.claimAt = Math.min(seenC.claimAt, G.mins + 120);
        }
      } else if (n.tr.자기보호 >= 55) {
        speech = (n.id + seenC.id) % 2 === 0 ? '시, 시체다!!' : '사람이 죽어 있어…!';
        n.scaredUntil = Math.max(n.scaredUntil ?? 0, G.mins + 120);
        n.speech = { kind: 'alarm', text: speech, until: G.mins + 60 };
        if (n.home === P.home || seenC.home === P.home || awareOf(n.x, n.y, 'sight')) log(`${J(who(n), '이', '가')} 시신을 보고 놀라 뒷걸음친다.`);
        if (escapeStep(n, [{ x: seenC.x, y: seenC.y }])) return;
      } else {
        speech =
          seenC.reportedAt !== undefined
            ? '누가 벌써 경비병을 부르러 갔나 봐…'
            : (n.id + seenC.id) % 2 === 0
              ? '누가 여기서 죽은 거야…'
              : '이대로 두면 들개가 꼬일 텐데…';
        n.wait = Math.max(n.wait, 2);
      }
      if (speech) {
        n.speech = { kind: 'alarm', text: speech, until: G.mins + 60 };
        if (!isKin && (n.home === P.home || seenC.home === P.home || awareOf(n.x, n.y, 'sight'))) log(`${who(n)}: “${speech}”`);
      }
    }
  }

  // 방치된 시신을 가까이에서 목격하면 트라우마가 쌓인다 (하루 1회)
  if (!indoor(n.x, n.y) && n.traumaCorpseDay !== dayOf()) {
    const grim = G.corpses.find((c) => c.carrier === undefined && G.mins - c.at >= 180 && cheb(n, c) <= 5);
    if (grim) {
      n.traumaCorpseDay = dayOf();
      addTrauma(n, 15, 'corpse');
    }
  }

  // ── 5⅞. 주먹다짐 중이면 일·잠·부상 휴식보다 먼저 자리를 지킨다. 위험·시신 수습은 위에서 이미 처리했다 ──
  const rival = brawlFoe(n);
  if (rival && ((n.chat?.spot && stepChatSpot(n, n.chat.spot, rival)) || holdChat(n))) {
    chatKeptThisTurn = true;
    return;
  }

  // ── 6. 평소 일과 (쉬는 시간엔 성향으로 고른 일: leisure.ts) ──
  if (n.confront && stepConfront(n, stepTo)) return; // 왜곡 소문 출처·질투 상대에게 따지러 간다 (village/socialDrama.ts)
  // 마법사 사건 3단계: 심야(23:00~02:00) 증거 인멸을 위해 내려온 마법사의 빈집·자기 집 근처로 움직인다 (!P.gone 전용)
  if (!P.gone && G.mystery?.stage === 3 && !G.mystery.evidenceName && n.id === G.mystery.culpritId) {
    const mh = hourOf();
    if (mh >= 23 || mh < 2) {
      const target = mh < 1 ? pillarH.door : n.home.door;
      if (cheb(n, { x: target[0], y: target[1] }) > 1) {
        n.key = 'mysterySneak';
        n.label = '어두운 골목을 조심스레 살핀다';
        if (!n.path.length || G.tick % 4 === 0) n.path = bfs(n.x, n.y, target[0], target[1]) ?? [];
        if (n.path.length) {
          stepTo(n, n.path.shift()!);
          return;
        }
      } else {
        n.key = 'mysterySneak';
        n.label = '문 앞에서 무언가를 숨기려 서성인다';
        return;
      }
    }
  }
  if (n.theft && stepTheft(n, stepTo)) {
    if (G.tick % 30 === 0 && !hardUp(n.home)) heal(n.body); // 굶거나 추운 집에서는 몸이 낫지 않는다
    return;
  }
  if (p.key === 'feedKin') {
    const sec = activeSecrets().find((s) => s.kind === 'twistedKin' && s.culpritId === n.id);
    const pos = sec ? ensureTwistedFeedPos(sec) : undefined;
    if (sec && pos) {
      n.key = 'feedKin';
      n.label = p.label;
      if (cheb(n, { x: pos[0], y: pos[1] }) > 1) {
        if (!n.path.length || G.tick % 4 === 0) n.path = bfs(n.x, n.y, pos[0], pos[1]) ?? [];
        if (n.path.length) {
          stepTo(n, n.path.shift()!);
          return;
        }
      }
      resolveTwistedFeedArrival(n, sec, pos);
      return;
    }
  }
  if (!chatPartner(n) && (stepServe(n, p, stepTo) || stepSupper(n, p, stepTo))) {
    if (G.tick % 30 === 0 && !hardUp(n.home)) heal(n.body);
    return;
  }
  const recovering = p.key === 'injuredRest' || (p.key === 'sleep' && isInjured(n, G.mins));
  if (!chatPartner(n) && !recovering && (n.carry || p.key === 'labor' || p.key === 'deliver' || p.key === 'sellCrop' || p.key === 'carryHome' || ((p.key === 'f1' || p.key === 'f2') && n.job === '농부'))) {
    if (p.key !== n.key) {
      n.key = p.key ?? null;
      n.label = p.label;
      n.plan = p;
      n.path = [];
    }
    if (stepFarmOrLabor(n, h, stepTo)) {
      if (G.tick % 30 === 0 && !hardUp(n.home)) heal(n.body);
      return;
    }
  }
  if (marketT.some(([x, y]) => x === n.x && y === n.y)) processMarketArrival(n);
  if (!recovering && bidA[I(n.x, n.y)] === B.indexOf(innH) && (n.key === 'tavern' || (n.key === 'eve' && p.zone === 'inn'))) {
    stepTavernVisit(n, dayOf());
    if (!G.npcs.includes(n)) return; // 여관에서 무너져 뒤틀렸으면 더 움직이지 않는다
  }
  if (p.key === 'sleep') {
    const bed = p.zone === 'bed' ? bedOf(n) : undefined;
    const movedBed = bed && (n.anchor?.[0] !== bed[0] || n.anchor?.[1] !== bed[1]);
    if (n.plan?.key !== 'sleep' || n.plan.zone !== p.zone || movedBed) {
      n.plan = p;
      retarget(n, false);
    }
    const atBed = !n.path.length && !!n.anchor && cheb(n, { x: n.anchor[0], y: n.anchor[1] }) <= (bed ? 0 : 1);
    if (atBed) {
      // 침대(또는 잠자리)에 닿은 뒤에만 잠든 상태로 두고 움직이지 않는다
      n.key = 'sleep';
      n.label = p.label;
      n.path = [];
      return;
    }
    n.key = 'goSleep';
    n.label = '잠자리에 들러 간다';
    if (!n.path.length && G.tick % 8 === 0) retarget(n, false);
    if (n.path.length) stepTo(n, n.path.shift()!);
    return;
  }
  // 다른 주민과 이야기하는 중이면 빈 옆칸으로 다가가 상대 쪽을 좌우로 보고 제자리에 선다 (units/chat.ts)
  chatKeptThisTurn = true;
  const partner = chatPartner(n);
  if (partner && n.chat?.spot && stepChatSpot(n, n.chat.spot, partner)) {
    if (G.tick % 30 === 0 && !hardUp(n.home)) heal(n.body);
    return;
  }
  if (holdChat(n)) {
    if (G.tick % 30 === 0 && !hardUp(n.home)) heal(n.body);
    return;
  }
  if (p.key !== n.key) {
    // 일이 바뀌었다 → 새 자리로
    n.key = p.key ?? null;
    n.plan = p;
    retarget(n, false);
  }
  n.label = activePlanLabel(n, p);
  // 앉으러 가던 의자에 주인공이나 다른 사람이 먼저 앉았으면 다른 자리를 찾는다
  const goal = n.path.at(-1);
  if (goal !== undefined && (((isInnGuest(n) || isOutResting(n)) && playerAt(goal % W, (goal / W) | 0)) || seatTaken(n, goal % W, (goal / W) | 0))) retarget(n, false);
  if (n.path.length) {
    stepTo(n, n.path.shift()!);
    if (!n.path.length) {
      // 도착: 잠깐 머문다
      n.wait = 3 + R(15);
      processMarketArrival(n);
    }
    n.label = activePlanLabel(n, p);
  } else if (p.wander) {
    processMarketArrival(n);
    // 서성이는 일: 기다렸다가 근처 다른 자리로
    if (n.wait > 0) n.wait--;
    else retarget(n, true);
  } else {
    if ((!n.anchor || cheb(n, { x: n.anchor[0], y: n.anchor[1] }) > 3) && G.tick % 8 === 0) retarget(n, false);
    processMarketArrival(n);
  }
  // 앉은 사람은 탁자 쪽(건너편 사람)이나 벤치 앞쪽을 본다 (units/seats.ts)
  const seat = seatOf(n);
  if (seat) n.facing = [seat.face[0], seat.face[1]];
  if (n.key === 'study' && !n.path?.length && school.desks?.some(([x, y]) => x === n.x && y === n.y)) {
    n.facing = [0, -1]; // 책상과 교탁이 앞에 있다
  }
  if (n.key === 'exitW' && n.x === EXIT_W[0] && n.y === EXIT_W[1]) {
    removeNpc(n);
    return;
  }
  if (n.job === '현자') n.glow = n.key === 'transform' && !n.path.length;
  if (G.tick % 30 === 0 && !hardUp(n.home)) heal(n.body);
}
