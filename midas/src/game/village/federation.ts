// 연방과 치안: 기사, 징세관, 경비대장, 무단 침입과 초소 구금.

import { testOn } from '../player/creatorMode';
import { J } from '../core/korean';
import { R, chance, rpick } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Building, Npc } from '../core/types';
import { familyHouse, EXIT_W, B, I, VISIT, bidA, depot, guardH, houses, indoor, jailSpot, lordH, outsideOf, pillarH, school, wizardH } from '../map/map';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { render } from '../render/render';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { canSee } from '../units/awareness';
import { PARTS, lostParts } from '../units/body';
import { FIGHTERS, MAT_COLOR, dress, family, mk, settleGender, who } from '../units/people';
import { addBond } from '../units/relations';
import { stepWorld } from '../world';
import { awareOf } from './awareness';
import { WAR } from './judgment';
import { rumor, rumorOf } from './rumor';
import { shopVisit } from './shops';
import { plainMat } from '../rules/materials';
import { shopOf } from '../rules/shops';
import { assessHouseTax } from './tradeEconomy';
import { appointOfficials } from './vacancies';

/** 기사가 변환하면 빛이 마을 끝에서도 보인다 */
export function knightGlow(n: Npc) {
  glowers.push({ n, c: MAT_COLOR[plainMat(n.mat)] || [220, 220, 255], until: G.mins + 4 });
  if (!n.glowLogged) {
    n.glowLogged = true;
    const mat = plainMat(n.mat);
    // 빛은 멀리서도 보이지만(바깥이면 60칸), 누가 바꾸는지는 눈앞에서 봐야 안다
    if (awareOf(n.x, n.y, 'sight')) log(`${J(who(n), '이', '가')} 몸을 바꾼다. ${mat} 빛이 마을 끝에서도 보일 만큼 번진다.`);
    else if (awareOf(n.x, n.y, 'light')) log(`멀리서 ${mat} 빛이 크게 번진다. 누군가 몸을 바꾸고 있다.`);
    else rumor(`${J(who(n), '이', '가')} 몸을 바꿨는데 ${mat} 빛이 마을 끝에서도 보였대.`);
  }
}

/** 연방 기사가 온다. mode 'tax' = 징세관 호위, 'hunt' = 뒤틀린 것 사냥 */
export function spawnKnight(mode: 'tax' | 'hunt') {
  const [m] = rpick(WAR);
  const k = mk('기사', VISIT, 30 + R(20), { mat: m, mode, departAt: G.mins + (mode === 'hunt' ? 1440 * 2 : 1440 + 8 * 60), outsider: true });
  k.x = 0;
  k.y = EXIT_W[1];
  dress(k);
  for (const [pn] of PARTS) {
    k.body[pn].hp *= 2;
    k.body[pn].max *= 2;
  }
  if (mode === 'tax') {
    const c = mk('징세관', VISIT, 50, { departAt: k.departAt, outsider: true, mat: '잿가루' });
    settleGender(c, 'F'); // 징세관은 늘 여자다 (2026-12-28 사용자 결정)
    c.x = 1;
    c.y = EXIT_W[1];
    dress(c);
    G.lastTax = dayOf();
    log(`말발굽 소리. 연방 기사 하나가 징세관을 데리고 서쪽 길로 들어온다. ${m} 재질 기사라고 한다.`);
    rumor('기사가 징세관을 데리고 왔어. 오늘 저녁에 세금을 걷는대.');
    appointOfficials();
  } else {
    G.lastHunt = dayOf();
    log(`연방 기사가 서쪽 길로 들어온다. 뒤틀린 것이 있다는 보고를 받고 중앙주에서 왔다고 한다. ${m} 재질이다.`);
    rumor('뒤틀린 걸 잡으러 기사가 왔대. 기사는 숨은 것도 찾아낸다던데.');
  }
}

/** 주세 (집별 보유 땅·살림 기준 차등 징수, 1/4은 연방 몫이고 3/4은 영주 금고로, 못 내면 곡식을 빼앗겨 굶는다) */
export function collectTax() {
  let paid = 0;
  let taken = 0;
  let totalCash = 0;
  for (const h of houses) {
    if (h === lordH || h === wizardH || !family(h).length) continue; // 마법사 저택은 세금을 내지 않는다
    const due = Math.max(2, assessHouseTax(h));
    if (h.money >= due) {
      h.money -= due;
      h.dailySpent = (h.dailySpent ?? 0) + due;
      totalCash += due;
      paid++;
    } else {
      h.money = 0;
      h.hunger++;
      taken++;
    }
  }
  const localShare = Math.floor((totalCash * 3) / 4);
  if (localShare > 0) {
    lordH.money += localShare;
    lordH.dailyEarned = (lordH.dailyEarned ?? 0) + localShare;
    G.econStats.taxCollected += localShare;
  }
  log(`징세관이 영주의 이름으로 차등 주세를 걷었다. ${paid}집은 세금(${totalCash}닢, 주 귀속 ${localShare}닢)을 냈고, ${taken}집은 낼 돈이 없어 곡식 자루를 빼앗겼다.`);
  if (taken) rumor(`세금 못 낸 집에서 곡식을 가져갔대. ${taken}집이나.`);
}

/** 체포 담당(경비대장 우선, 없으면 가까운 경비병)를 보낸다 */
export function dispatchArrest() {
  const ableGuard = (n: Npc) =>
    (n.job === '경비대장' || n.job === '경비병') &&
    n.body.몸통.hp > 4 &&
    n.body.머리.hp > 1 &&
    lostParts(n.body).length < 2;
  const target =
    (G.captain && G.npcs.includes(G.captain) && ableGuard(G.captain) ? G.captain : null) ??
    G.npcs.filter(ableGuard).sort((a, b) => cheb(a, P) - cheb(b, P))[0];
  if (target) target.arrest = true;
}

/** 경범죄(무단침입·품 뒤지기·금고 절도) 기록. 2회 이상이면 수배 1단계로 올려 추격한다 */
export function noteMinorCrime(rumorText?: string, fine = 15) {
  P.offenses++;
  P.bounty = (P.bounty ?? 0) + fine;
  if (rumorText) rumor(rumorText);
  if (P.offenses >= 2) {
    if ((P.wantedLevel ?? 0) < 1) P.wantedLevel = 1;
    dispatchArrest();
  }
}

/** 플레이어가 마을 사람을 죽였을 때: 목격자 유무로 발각(수배)과 완전 범죄(은밀 살해)를 가른다 */
export function onPlayerMurder(victim: Npc, combatSurvivors: Npc[]) {
  if (pMonster()) return;
  const sameRoom = (w: Npc) =>
    indoor(w.x, w.y) === indoor(victim.x, victim.y) &&
    (!indoor(w.x, w.y) || bidA[I(w.x, w.y)] === bidA[I(victim.x, victim.y)]);
  const witness =
    combatSurvivors.find((w) => w !== victim && G.npcs.includes(w) && w.key !== 'sleep') ??
    G.npcs.find(
      (w) =>
        w !== victim &&
        w.key !== 'sleep' &&
        !w.fugitive &&
        sameRoom(w) &&
        cheb(w, victim) <= 8 &&
        (canSee(w, P) || canSee(w, victim)),
    );
  if (!witness) {
    P.hiddenMurders = (P.hiddenMurders ?? 0) + 1;
    log(`주변에 보는 눈은 없었다. ${J(victim.name, '은', '는')} 소리 없이 쓰러졌다.`);
    return;
  }
  P.murders = (P.murders ?? 0) + 1;
  const highProfile = victim.job === '영주' || victim.job === '경비대장' || victim.job === '기사';
  const addBounty = highProfile ? 150 : victim.job === '경비병' ? 100 : 80;
  P.bounty = (P.bounty ?? 0) + addBounty;
  P.wantedLevel = highProfile || (P.murders ?? 0) >= 2 ? 2 : (Math.max(P.wantedLevel ?? 0, 1) as 0 | 1 | 2);
  rumorOf('playerKilled', { player: P.name, who: victim.name });
  if (P.wantedLevel === 2) {
    G.reportUntil = Math.max(G.reportUntil ?? -1, G.mins + 1440);
    log(`${J(who(witness), '이', '가')} 살인을 목격했다! ${highProfile ? `${victim.job} 시해` : '연쇄 살인'} 중범죄 지명수배가 내려졌다. (현상금 ${P.bounty}닢)`);
    rumor(`${J(P.name, '이', '가')} 사람을 죽여 중범죄 지명수배가 떨어졌대!`);
    for (const f of G.npcs) if (FIGHTERS.includes(f.job)) f.attitude = '적대';
  } else {
    dispatchArrest();
    log(`${J(who(witness), '이', '가')} 살인 현장을 보고 경비대에 알렸다! 수배령이 내려졌다. (현상금 ${P.bounty}닢)`);
  }
}

/** 수배 1단계(또는 전과 누적) 대면: 벌금·구금 수용 vs 저항(지명수배 2단계 + 전투) */
export function confrontCriminal(guard: Npc, onResist: () => void) {
  if (G.paused) return;
  const fine = Math.max(15, P.bounty ?? 15);
  const hasMurder = (P.murders ?? 0) > 0;
  const jailMins = hasMurder ? 1440 : 720;
  const paid = Math.min(G.money, fine);
  const titleMsg = hasMurder
    ? `${J(who(guard), '이', '가')} 칼자루를 쥔 채 앞을 막아선다. “살인 용의자다. ${fine}닢을 배상하고 사법 처분을 받겠나?”`
    : `${J(who(guard), '이', '가')} 앞을 막아선다. “전과가 쌓였다. 벌금 ${paid}닢을 내고 초소에서 자숙하라.”`;
  choose(
    titleMsg,
    [
      {
        label: hasMurder
          ? `순응하고 배상한다 (${paid}닢 · 구금 ${jailMins / 60}시간)`
          : `벌금을 내고 잡혀간다 (${paid}닢 · 구금 12시간)`,
        fn: () => {
          G.money -= paid;
          const f = jailSpot();
          P.x = f[0];
          P.y = f[1];
          P.jailedUntil = G.mins + jailMins;
          P.offenses = 0;
          P.bounty = 0;
          P.wantedLevel = 0;
          for (const g of G.npcs) {
            if (FIGHTERS.includes(g.job)) g.arrest = false;
            if (g.attitude === '적대') g.attitude = '경계';
          }
          log(`${J(who(guard), '에게', '에게')} ${paid}닢을 내고 초소에 갇혔다. 형기를 마치면 수배가 풀린다.`);
          setTimeout(skipJail, 800);
        },
      },
      {
        label: '맞서 싸운다 (중범죄 지명수배)',
        fn: () => {
          P.wantedLevel = 2;
          P.bounty = (P.bounty ?? 0) + 80;
          G.reportUntil = Math.max(G.reportUntil ?? -1, G.mins + 1440);
          log(`체포를 거부해 중범죄 지명수배범이 되었다! 경비대가 적으로 돌아선다.`);
          rumor(`${J(P.name, '이', '가')} 경비대를 베고 달아나 지명수배가 붙었대!`);
          onResist();
        },
      },
    ],
    guard,
  );
}

/** 경비대장이 플레이어를 잡아 초소에 하룻밤 가둔다 */
export function arrestPlayer(cap: Npc) {
  log(`${J(who(cap), '이', '가')} 네 팔을 비틀어 잡는다. “남의 집에 숨어들어? 초소에서 하룻밤 자라.” 벌금으로 ${Math.min(G.money, 15)}닢을 빼앗긴다.`);
  G.money -= Math.min(G.money, 15);
  const f = jailSpot();
  P.x = f[0];
  P.y = f[1];
  P.jailedUntil = G.mins + 720;
  P.offenses = 0;
  P.bounty = 0;
  P.wantedLevel = 0;
  for (const m of family(P.home)) addBond(m, -5);
  rumor(`${J(P.name, '이', '가')} 남의 집에 숨어들었다가 초소에 갇혔대.`);
  setTimeout(skipJail, 800);
}

/** 갇혀 있는 동안 시간을 빨리 감는다 */
export function skipJail() {
  if (!(P.jailedUntil > G.mins) || G.dead || G.paused) return;
  log('초소 바닥에 웅크려 밤을 보낸다…');
  let k = 0;
  while (P.jailedUntil > G.mins && !G.paused && !G.dead && k < 800) {
    stepWorld();
    k++;
  }
  render();
}

/** 이만큼 아는 사람(아는 사이)이 깨어 있으면 낮에는 손님으로 집에 들인다 */
const GUEST_BOND = 10;

/** 그 건물 안에 있는 주인들 */
const hostsIn = (bl: Building): Npc[] => {
  const b = B.indexOf(bl);
  return bl === guardH
    ? G.npcs.filter((n) => (n.job === '경비병' || n.job === '경비대장' || n.job === '기사') && bidA[I(n.x, n.y)] === b)
    : G.npcs.filter((n) => (n.home === bl || (bl === pillarH && n === G.pillar)) && bidA[I(n.x, n.y)] === b);
};

/** 누구나 드나드는 건물 (제 집·학교 등) */
const openHouse = (bl: Building) => bl === familyHouse || bl === P.home || bl === school || bl === depot;

/** 낮(7~20시)에 아는 사람이 깨어 있는 집에는 손님으로 들어간다. 내려온 마법사의 집과 초소는 아니다 */
const isGuest = (bl: Building, hosts: Npc[]) =>
  bl !== pillarH && bl !== guardH && hourOf() >= 7 && hourOf() < 20 && hosts.some((n) => n.key !== 'sleep' && (n.bond ?? 0) >= GUEST_BOND);

/** 이 사람이 지금, 주인공이 들어가면 쫓겨날 집 안에 있으면 그 집 ([인연] 창 [찾아가기]가 문 앞에서 멈춘다). 가게는 문이 잠기므로 뺀다 */
export function turnedAwayFrom(n: Npc): Building | null {
  if (testOn()) return null;
  const b = bidA[I(n.x, n.y)];
  if (b < 0 || !indoor(n.x, n.y) || pMonster()) return null;
  const bl = B[b];
  if (openHouse(bl) || shopOf(bl)) return null;
  const hosts = hostsIn(bl);
  return hosts.length && !isGuest(bl, hosts) ? bl : null;
}

/** 매 턴: 플레이어가 남의 건물에 들어갔는지 검사. 깨어 있는 사람이 있으면 쫓겨나고, 두 번이면 경비대장이 온다 */
export function checkIntrusion() {
  if (P.jailedUntil && P.jailedUntil <= G.mins) {
    P.jailedUntil = 0;
    const [x, y] = outsideOf(guardH);
    P.x = x;
    P.y = y;
    log('경비대장이 초소 문을 열어준다. “다음엔 이걸로 안 끝나.”');
  }
  if (P.gone || pMonster() || G.sleeping || P.jailedUntil > G.mins || testOn()) return; // 테스트 판은 어디든 들어간다
  const i = I(P.x, P.y);
  const b = bidA[i];
  if (b < 0 || !indoor(P.x, P.y)) return;
  const bl = B[b];
  if (openHouse(bl)) return;
  const res = hostsIn(bl);
  const leave = () => { [P.x, P.y] = outsideOf(bl); };
  // 가게: 연 시간에는 손님이라 침입이 아니다. 닫은 뒤 남아 있으면 식구가 내보낸다 (village/shops.ts)
  const shop = shopVisit(bl, res);
  if (shop === 'welcome') return;
  if (shop === 'closed') {
    leave();
    return;
  }
  if (!res.length) {
    if (houses.includes(bl) && !family(bl).length && P.squatLog !== b) {
      P.squatLog = b;
      log(bl.lordOwned ? '영주 소유 빈집이다. 문간에 영주의 인장이 찍힌 팻말이 걸려 있다. 들어와 살 사람은 영주에게 값을 치르라고 적혀 있다.' : '빈집이다. 먼지 냄새가 난다. 아무도 쫓아내지 않는다.');
    }
    return;
  }
  if (isGuest(bl, res)) return;
  const awake = res.filter((n) => n.key !== 'sleep');
  const out = leave;
  if (awake.length) {
    const n = awake[0];
    if (bl === pillarH) {
      log(`${who(n)}: “내려온 마법사의 집에 함부로 들어오다니.” 너는 문밖으로 쫓겨난다.`);
      out();
      noteMinorCrime(`${J(P.name, '이', '가')} 내려온 마법사의 집에 함부로 들어갔대.`);
      return;
    }
    if (bl === guardH) {
      log(`${who(n)}: “초소는 놀이터가 아니다.” 너는 밖으로 내던져진다.`);
      out();
      return;
    }
    log(`${who(n)}: “남의 집에 왜 들어와!” 너는 문밖으로 떠밀려 나온다.`);
    for (const m of family(bl)) addBond(m, -5);
    out();
    return;
  }
  // 다들 자고 있으면, 가끔 깬다
  if (chance(0.03)) {
    const n = res[0];
    n.key = null;
    log(`${J(who(n), '이', '가')} 잠에서 깨 비명을 지른다. “도둑이야!”`);
    for (const m of family(bl)) addBond(m, -15);
    out();
    noteMinorCrime(`${J(P.name, '이', '가')} 밤에 남의 집에 숨어들었대.`);
  }
}
