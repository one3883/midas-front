// 연방과 치안: 기사, 징세관, 경비대장, 무단 침입과 초소 구금.

import { J } from '../core/korean';
import { R, chance, rpick } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc } from '../core/types';
import { familyHouse, EXIT_W, B, I, VISIT, bidA, depot, guardH, houses, indoor, lordH, outsideOf, pillarH, school } from '../map/map';
import { P, pMonster } from '../player/player';
import { render } from '../render/render';
import { log } from '../ui/log';
import { PARTS } from '../units/body';
import { MAT_COLOR, dress, family, mk, who } from '../units/people';
import { addBond } from '../units/relations';
import { stepWorld } from '../world';
import { WAR } from './judgment';
import { rumor } from './rumor';
import { shopVisit } from './shops';
import { assessHouseTax } from './tradeEconomy';

/** 기사가 변환하면 빛이 마을 끝에서도 보인다 */
export function knightGlow(n: Npc) {
  glowers.push({ n, c: MAT_COLOR[n.mat] || [220, 220, 255], until: G.mins + 4 });
  if (!n.glowLogged) {
    n.glowLogged = true;
    log(`${J(who(n), '이', '가')} 몸을 바꾼다. ${n.mat} 빛이 마을 끝에서도 보일 만큼 번진다.`);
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
    c.x = 1;
    c.y = EXIT_W[1];
    dress(c);
    G.lastTax = dayOf();
    log(`말발굽 소리. 연방 기사 하나가 징세관을 데리고 서쪽 길로 들어온다. ${m} 재질 기사라고 한다.`);
    rumor('기사가 징세관을 데리고 왔어. 오늘 저녁에 세금을 걷는대.');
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
    if (h === lordH || !family(h).length) continue;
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
  log(`징세관이 영주의 이름으로 차등 주세를 걷었다. ${paid}집은 세금(${totalCash}냥, 주 귀속 ${localShare}냥)을 냈고, ${taken}집은 낼 돈이 없어 곡식 자루를 빼앗겼다.`);
  if (taken) rumor(`세금 못 낸 집에서 곡식을 가져갔대. ${taken}집이나.`);
}

/** 경비대장이 플레이어를 잡아 초소에 하룻밤 가둔다 */
export function arrestPlayer(cap: Npc) {
  log(`${J(who(cap), '이', '가')} 네 팔을 비틀어 잡는다. “남의 집에 숨어들어? 초소에서 하룻밤 자라.” 벌금으로 ${Math.min(G.money, 15)}냥을 빼앗긴다.`);
  G.money -= Math.min(G.money, 15);
  const f = guardH.floors[0];
  P.x = f[0];
  P.y = f[1];
  P.jailedUntil = G.mins + 720;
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

/** 매 턴: 플레이어가 남의 건물에 들어갔는지 검사. 깨어 있는 사람이 있으면 쫓겨나고, 두 번이면 경비대장이 온다 */
export function checkIntrusion() {
  if (P.jailedUntil && P.jailedUntil <= G.mins) {
    P.jailedUntil = 0;
    const [x, y] = outsideOf(guardH);
    P.x = x;
    P.y = y;
    log('경비대장이 초소 문을 열어준다. “다음엔 이걸로 안 끝나.”');
  }
  if (P.gone || pMonster() || P.jailedUntil > G.mins) return;
  const i = I(P.x, P.y);
  const b = bidA[i];
  if (b < 0 || !indoor(P.x, P.y)) return;
  const bl = B[b];
  if (bl === familyHouse || bl === P.home || bl === school || bl === depot) return;
  // 그 건물 안에 있는 주인들
  const res =
    bl === guardH
      ? G.npcs.filter((n) => (n.job === '경비병' || n.job === '경비대장' || n.job === '기사') && bidA[I(n.x, n.y)] === b)
      : G.npcs.filter((n) => (n.home === bl || (bl === pillarH && n === G.pillar)) && bidA[I(n.x, n.y)] === b);
  // 가게: 연 시간에는 손님이라 침입이 아니다. 닫은 뒤 남아 있으면 식구가 내보낸다 (village/shops.ts)
  const shop = shopVisit(bl, res);
  if (shop === 'welcome') return;
  if (shop === 'closed') {
    const [x, y] = outsideOf(bl);
    P.x = x;
    P.y = y;
    return;
  }
  if (!res.length) {
    if (houses.includes(bl) && !family(bl).length && P.squatLog !== b) {
      P.squatLog = b;
      log('빈집이다. 먼지 냄새가 난다. 아무도 쫓아내지 않는다.');
    }
    return;
  }
  const awake = res.filter((n) => n.key !== 'sleep');
  const out = () => {
    const [x, y] = outsideOf(bl);
    P.x = x;
    P.y = y;
  };
  if (awake.length) {
    const n = awake[0];
    if (bl === pillarH) {
      log(`${who(n)}: “기둥의 집에 함부로 들어오다니.” 너는 문밖으로 쫓겨난다.`);
      P.offenses++;
      out();
      rumor(`${J(P.name, '이', '가')} 기둥의 집에 함부로 들어갔대.`);
      if (P.offenses >= 2 && G.captain && G.npcs.includes(G.captain)) G.captain.arrest = true;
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
    P.offenses++;
    out();
    rumor(`${J(P.name, '이', '가')} 밤에 남의 집에 숨어들었대.`);
    if (P.offenses >= 2 && G.captain && G.npcs.includes(G.captain)) G.captain.arrest = true;
  }
}
