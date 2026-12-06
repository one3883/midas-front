// NPC 한 명의 한 턴 행동.
//
// 위에서부터 차례로 검사하고, 해당하면 그 행동을 하고 끝낸다(return). 순서가 곧 우선순위다.
//  1. 도망자 아이
//  2. 플레이어와 얽힌 일 (이름 부르기, 교사가 데리러 옴, 경비대장 체포)
//  3. 싸움 (뒤틀린 플레이어 사냥 → 적과 싸움)
//  4. 비상 반응: 성향에 따라 초소로 달려가 사람을 부르거나 신고한다
//  5. 겁먹고 달아남 (생존 본능이 높을수록 멀리서부터)
//  6. 평소 일과 (schedule.ts. 쉬는 시간엔 성향으로 고른 일: leisure.ts)

import { J } from '../core/korean';
import { R, chance } from '../core/random';
import { G } from '../core/state';
import type { Foe, Npc } from '../core/types';
import { startCombat } from '../combat/combat';
import { humanAttack } from '../combat/fieldCombat';
import { EXIT_E, EXIT_W, I, W, epass, guardH, indoor, marketT, school } from '../map/map';
import { D8, bfs, cheb } from '../map/path';
import { buryCorpse, burnCorpse, corpseById, startCarry } from '../map/corpses';
import { advanceWalking, finishWalking, PLAYER_STEP_MS, readyToWalk, scheduleStep } from '../rules/movement';
import { P, pMonster } from '../player/player';
import { nameMoment } from '../player/transform';
import { seen } from '../render/screen';
import { log } from '../ui/log';
import { arrestPlayer, knightGlow } from '../village/federation';
import { processMarketArrival, stepFarmOrLabor } from '../village/farmEconomy';
import { rumor } from '../village/rumor';
import { fugitiveMeet } from '../village/visitors';
import { canSee, face } from './awareness';
import { heal, legSlow, lostParts } from './body';
import { FIGHTERS, family, removeNpc, who } from './people';
import { addBond } from './relations';
import { plan, retarget } from './schedule';

/** NPC가 곧은 방향 한 칸을 걷는 시간 (밀리초). 대각선은 √2배, 다리를 잃으면 2배 */
const NPC_STEP_MS = 250;

export const movementView: { step?: (n: Npc, duration: number) => void } = {};
export const walkUntil = (elapsed: number) => advanceWalking(elapsed, walkTick);
export const finishWalkingTurn = () => finishWalking(walkTick);

/** 칸 번호 c로 한 걸음 옮긴다 (그쪽을 바라본다) */
function stepTo(n: Npc, c: number) {
  const x = c % W;
  const y = (c / W) | 0;
  const dx = x - n.x;
  const dy = y - n.y;
  face(n, dx, dy);
  n.x = x;
  n.y = y;
  // 걸음 박자: 주인공과 같은 방식 (player/actions.ts stepMs). 대각선이 빨라지지 않게 √2배
  // 주인공 곁을 따라오는 사람({친구}, 프롤로그 4장)은 주인공만큼 빠르다
  const pace = n.follow ? PLAYER_STEP_MS : NPC_STEP_MS;
  const dur = pace * (dx && dy ? Math.SQRT2 : 1) * (legSlow(n.body) ? 2 : 1);
  const displayDuration = scheduleStep(n, dur);
  movementView.step?.(n, displayDuration);
}

/**
 * 세계 턴 사이의 걸음 (clock.ts가 매 프레임쯤 부른다).
 * 시간은 1초에 2분씩만 흐르는데 NPC가 1초에 한 칸만 걸으면 굼떠 보인다.
 * 그래서 그 사이에 "이미 정해 둔 길"을 걸음 박자대로 더 걷게 한다. 생각(일과·성향)은 stepNpc에서만 한다.
 * 마지막 한 칸은 남겨 둔다: 도착했을 때 할 일(머무르기, 작물 거두기)은 stepNpc가 처리하기 때문이다.
 */
function walkTick(now: number) {
  for (const n of G.npcs) {
    // 따르는 사람·뒤쫓는 사람은 걸음마다 길을 새로 깐다 (주인공이 계속 움직이므로)
    if (n.follow || n.chaseP || n.watch || n.plead) {
      if (!n.transforming && readyToWalk(n, now) && cheb(n, P) > 1) pursue(n);
      continue;
    }
    if (n.transforming || legSlow(n.body) || n.path.length < 2) continue;
    if (!readyToWalk(n, now)) continue; // 아직 앞 걸음 중
    stepTo(n, n.path.shift()!);
  }
}

/**
 * 주인공에게 가는 길을 새로 깐다 (세계 턴마다). 주인공이 선 칸 바로 앞에서 멈춘다.
 * 걷기는 walkTick이 박자대로 이어 간다. 곁에 붙어 있으면 서 있는다.
 */
function pursue(n: Npc) {
  const keep = n.watch ? WATCH_DIST : 1; // 감시꾼은 멀찍이 떨어져 지켜보기만 한다
  if (cheb(n, P) <= keep) {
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
    if (cheb(n, { x: gx, y: gy }) <= 1) {
      buryCorpse(c, n);
      return true;
    }
    if (G.tick % 2) return true; // 무겁다
    const pth = bfs(n.x, n.y, gx, gy);
    if (!pth || !pth.length) return quit();
    const [px, py] = [n.x, n.y];
    n.path = [];
    stepTo(n, pth[0]);
    c.x = px; // 시신은 한 칸 뒤에 끌려온다
    c.y = py;
    return true;
  }
  // 시신 곁에 닿았다
  if (cheb(n, c) <= 1) {
    n.path = [];
    face(n, c.x - n.x, c.y - n.y);
    if (c.plan === 'burn') burnCorpse(c, n);
    else startCarry(c, n);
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

/** h = 지금 시각 */
export function stepNpc(n: Npc, h: number) {
  if (!G.npcs.includes(n)) return; // 이번 턴에 이미 빠졌다
  if (n.transforming) return; // 변환 중엔 움직이지 않는다
  if (legSlow(n.body) && G.tick % 2) return; // 다리를 잃으면 두 턴에 한 번
  if (n.follow || n.chaseP || n.watch || n.plead) return pursue(n); // 프롤로그: 곁을 따르거나(4장) 뒤쫓거나(4장) 멀리서 지켜본다(6장). 일과보다 먼저
  const p = plan(n, h);

  // ── 1. 도망자 아이 ──
  if (n.fugitive) {
    if (cheb(n, P) <= 1 && !n.asked && !G.dead) {
      fugitiveMeet(n);
      return;
    }
    const g = G.npcs.find((x) => x.job === '경비병' && plan(x, h).duty && cheb(x, n) <= 1);
    if (g && !n.fedByPlayer && chance(0.2)) {
      removeNpc(n);
      log(`${J(who(g), '이', '가')} 도망친 아이를 붙잡았다. 연방에 넘겨진다.`);
      rumor('도망친 금광인 애가 잡혔대.');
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
      if (seen(n.x, n.y)) log('아이가 좌판에서 빵 한 덩이를 낚아채 달아난다.');
    }
    if (n.x === EXIT_E[0] && n.y === EXIT_E[1]) {
      removeNpc(n);
      log('도망친 아이가 강둑길 너머로 사라졌다.');
    }
    return;
  }

  // ── 2. 플레이어와 얽힌 일 ──
  const pd = P.gone ? 99 : cheb(n, P); // 플레이어와의 거리
  // 뒤틀린 플레이어를 먹여 살린 식구가 옛 이름을 부르려 한다
  if (P.nameless && P.feeder === n && pd <= 1 && !n.namedTried) {
    n.namedTried = true;
    nameMoment(n);
    return;
  }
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
  // 경비대장이 무단 침입한 플레이어를 잡으러 온다
  if (n.arrest && !P.gone) {
    if (pd <= 1) {
      n.arrest = false;
      arrestPlayer(n);
      return;
    }
    chase(n, P.x, P.y);
    return;
  }

  // ── 3. 싸움 ──
  // 가장 가까운 적 (숨은 것은 기사만 찾아낸다)
  let foe: Foe | null = null;
  let fd = 1e9;
  for (const f of G.foes) {
    if (f.follow || (f.hidden && n.job !== '기사')) continue;
    if (f.classmate && !f.hunted && G.cmStage < 3) continue; // 6장 뒤틀린 반 친구: 식구가 주인공을 찾아올 때까지는 아직 아무도 모른다
    const dd = cheb(n, f);
    if (dd < fd) {
      fd = dd;
      foe = f;
    }
  }
  const able = n.body.몸통.hp > 6 && n.body.머리.hp > 2 && lostParts(n.body).length < 2;
  const isF = FIGHTERS.includes(n.job) && able; // 싸울 수 있는 사람
  if (pMonster() && !P.gone && pd <= 6 && !isF && !P.seenTwisted) {
    P.seenTwisted = true;
    rumor('마을에 갑옷 두른 것이 나타났대. 사람처럼 서 있었다나.');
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
  // 경비병·호위는 분지 안(x >= 8)으로 들어온 적만 상대한다 (헌터를 깨웠으면 예외)
  const guardOk = !foe || !['경비병', '경비대장', '상단 호위'].includes(n.job) || foe.x >= 8 || foe.hunted;
  const fighter =
    isF &&
    foe &&
    guardOk &&
    ((p.duty && !indoor(n.x, n.y) && fd <= (n.job === '헌터' && foe.kind === 'tw' ? 16 : n.job === '기사' ? 40 : 10)) ||
      (p.duty && n.job !== '헌터' && fd <= 10) ||
      (foe.hunted && fd <= 40));
  if (fighter) {
    const f = foe!;
    n.key = 'fight';
    n.label = f.kind === 'dog' ? '들개와 싸운다' : f.kind === 'bandit' ? '도적과 싸운다' : f.origin ? `${J(f.origin, '이었던', '였던')} 것을 사냥한다` : '뒤틀린 자를 사냥한다';
    n.plan = { wander: 0 };
    if (n.job === '기사' && fd <= 6) knightGlow(n);
    if (fd <= 1) {
      // 헌터는 사흘 이슬부터 쓴다
      if (n.dew && f.kind === 'tw' && !f.sleep) {
        n.dew = 0;
        f.sleep = 90;
        f.provoked = true;
        log(`${J(who(n), '이', '가')} 사흘 이슬을 뒤틀린 자에게 뿌린다. 거구가 무릎을 꿇고 잠든다.`);
      } else {
        f.provoked = true;
        humanAttack(n, f);
      }
    } else {
      const pth = bfs(n.x, n.y, f.x, f.y);
      if (pth && pth.length > 1) {
        const c = pth[0];
        if (!G.foes.some((o) => I(o.x, o.y) === c)) stepTo(n, c);
      }
    }
    n.path = [];
    return;
  }

  // ── 4. 비상 반응 (성향 + 상대와의 관계) ──
  // 자기보호가 높을수록 위험을 크게 따져 멀리서부터 달아난다 (3 ~ 8칸)
  const fleeR = 3 + Math.round(n.tr.자기보호 / 20);
  const angry = !!foe && (foe.aggr || foe.provoked);
  const adult = n.job !== '아이' && !n.home.visitor && able;
  // 주변 6칸에 가족·친구가 위험에 빠졌는지 확인
  const nearFriendInDanger = G.npcs.some(
    (other) => other !== n && cheb(other, n) <= 6 && (other.home === n.home || (n.life?.rels?.[other.id]?.score ?? 0) >= 25),
  );
  // 낯선 이웃을 위해서면 인정, 아는 사람/가족이 곁에 있으면 의리로 신고를 결심 (자기보호가 크면 몸을 사림)
  const willHelpCallGuard = n.tr.자기보호 < 65 && (n.tr.인정 >= 70 || (nearFriendInDanger && n.tr.의리 >= 60));
  if (!n.alarm && adult && !isF && angry && fd <= fleeR + 2 && !foe!.hunted && willHelpCallGuard) {
    n.alarm = 'foe';
    log(`${J(who(n), '이', '가')} 비명 대신 초소 쪽으로 뛰어간다.`);
  }
  // 연방신뢰가 높으면 뒤틀린 너를 신고하러 간다. 단, 오랜 인연·의리가 연방신뢰를 넘으면 눈감아 준다
  const spareByLoyalty = (n.bond ?? 0) >= 35 && n.tr.의리 >= n.tr.연방신뢰 - 10;
  if (!n.alarm && adult && !isF && pMonster() && !P.gone && pd <= fleeR + 2 && canSee(n, P) && n.tr.연방신뢰 >= 70 && !spareByLoyalty) {
    n.alarm = 'tw';
    log(`${J(who(n), '이', '가')} 너를 한참 노려보더니 초소 쪽으로 달려간다.`);
  }
  if (n.alarm) {
    const inPost = guardH.floors.some(([x, y]) => x === n.x && y === n.y);
    if (inPost) {
      if (n.alarm === 'foe') {
        // 가장 가까운 사나운 적을 헌터·경비가 멀리서도 쫓게 된다
        const f = G.foes.filter((o) => o.aggr || o.provoked).sort((a, b) => cheb(n, a) - cheb(n, b))[0];
        if (f) f.hunted = true;
        log(`${J(who(n), '이', '가')} 초소 문을 두드린다. “사람을 덮치고 있어요!”`);
      } else {
        G.reportUntil = G.mins + 720; // 반나절 동안 경비·기사가 너를 멀리서도 쫓는다
        log(`${J(who(n), '이', '가')} 초소에 뒤틀린 것이 어디 있는지 알렸다.`);
        rumor('누가 초소에 갑옷 두른 것을 신고했대.');
      }
      n.alarm = null;
      n.key = null; // 일과로 돌아간다
    } else {
      if (n.key !== 'alarm' || !n.path.length) {
        // 하던 일의 길을 버리고 초소로 새 길을 찾는다
        n.key = 'alarm';
        n.label = n.alarm === 'foe' ? '초소로 달려가 사람을 부른다' : '초소로 신고하러 달려간다';
        n.plan = { zone: 'to', to: guardH };
        retarget(n, false);
      }
      if (n.path.length) stepTo(n, n.path.shift()!);
      else n.alarm = null; // 길이 없다
      return;
    }
  }

  // ── 5. 겁먹고 달아남 ──
  const scary = (foe && fd <= fleeR && angry) || (pMonster() && pd <= fleeR - 1);
  if (scary && !indoor(n.x, n.y) && n.key !== 'flee2') {
    n.key = 'flee2';
    n.label = '비명을 지르며 달아난다';
    n.plan = { zone: n.home.visitor ? 'market' : 'home', wander: 0 };
    n.scaredUntil = G.mins + 1440;
    retarget(n, false);
  }
  if (n.key === 'flee2' && (n.path.length || (foe && fd <= fleeR + 2) || (pMonster() && pd <= fleeR + 2))) {
    if (n.path.length) stepTo(n, n.path.shift()!);
    return;
  }

  // ── 5½. 시신 거두기 (map/corpses.ts가 맡긴 일) ──
  if (n.corpse !== undefined && corpseDuty(n)) return;

  // ── 6. 평소 일과 (쉬는 시간엔 성향으로 고른 일: leisure.ts) ──
  if (n.carry || p.key === 'labor' || p.key === 'deliver' || p.key === 'sellCrop' || p.key === 'carryHome' || ((p.key === 'f1' || p.key === 'f2') && n.job === '농부')) {
    if (p.key !== n.key) {
      n.key = p.key ?? null;
      n.label = p.label;
      n.plan = p;
      n.path = [];
    }
    if (stepFarmOrLabor(n, h, stepTo)) {
      if (G.tick % 30 === 0) heal(n.body);
      return;
    }
  }
  if (marketT.some(([x, y]) => x === n.x && y === n.y)) processMarketArrival(n);
  if (p.key !== n.key) {
    // 일이 바뀌었다 → 새 자리로
    n.key = p.key ?? null;
    n.label = p.label;
    n.plan = p;
    retarget(n, false);
  }
  if (n.path.length) {
    stepTo(n, n.path.shift()!);
    if (!n.path.length) {
      // 도착: 잠깐 머문다
      n.wait = 3 + R(15);
      processMarketArrival(n);
    }
  } else if (p.wander) {
    processMarketArrival(n);
    // 서성이는 일: 기다렸다가 근처 다른 자리로
    if (n.wait > 0) n.wait--;
    else retarget(n, true);
  } else {
    processMarketArrival(n);
  }
  if (n.key === 'exitW' && n.x === EXIT_W[0] && n.y === EXIT_W[1]) {
    removeNpc(n);
    return;
  }
  if (n.job === '기둥') n.glow = n.key === 'transform' && !n.path.length;
  if (G.tick % 30 === 0) heal(n.body);
}
