// 세계의 한 턴 (= 게임 속 2분).
//
// stepWorld() 순서:
//  1. 시각에 맞춘 마을 사건 (기둥 살해 사건, 아침 떠남·새 식구, 상단, 결산, 들개, 밤의 궁여지책 …)
//  2. 심판
//  3. 변환·빛 정리, 도망자 플레이어
//  4. 모든 NPC 한 걸음 → 모든 적 한 걸음
//  5. 플레이어 생활 (침입, 끼니, 날씨)
//  6. 시각 알림, 작물·흔적·무덤
// 플레이어가 한 걸음 걸을 때마다, 또는 관찰 모드에서 70ms마다 한 번씩 불린다.

import { J } from './core/korean';
import { chance } from './core/random';
import { G, glowers } from './core/state';
import { JDAY, calOf, dayOf, dayStr, hourOf, isWet, pickWeather, seasonOf } from './core/time';
import { EXIT_E, I, fieldT } from './map/map';
import { cheb } from './map/path';
import { growAt, seasonTurnAt } from './map/crops';
import { crop, decals, digGrave, farmSoil, TILLED, WATERED } from './map/traces';
import { playerNeeds } from './player/needs';
import { P, pname } from './player/player';
import { render } from './render/render';
import { endPlayer } from './ui/endings';
import { log } from './ui/log';
import { heal } from './units/body';
import { spawnDogs, spawnHerd, spawnTwisted, updateFoe } from './units/foes';
import { checkDiscovery } from './units/awareness';
import { stepNpc } from './units/npcAI';
import { removeNpc, who } from './units/people';
import { plan } from './units/schedule';
import { coldNight, desperate, finishTransform, settle } from './village/economy';
import { checkIntrusion, collectTax, spawnKnight } from './village/federation';
import { goldEvening, runJudgment } from './village/judgment';
import { checkCulprit, mysteryEvents } from './village/mystery';
import { rumor } from './village/rumor';
import { caravan, cultVisit, leaveCheck, makeFugitive, newcomers, spawnFugitive } from './village/visitors';
import { passOut } from './player/stamina';
import { flashback } from './prologue/ch1';
import { chaseTurn, goldNight, inPrologue, storyMode } from './prologue/ch4';
import { armDay, endPrologue, hidingTurn } from './prologue/ch6';

/** 시각에 맞춰 일어나는 마을 사건들. d = 며칠째, t = 그날 몇 분째 */
function timedEvents(d: number, t: number) {
  // 기둥 살해 사건 (영주의 방, 중앙주의 지우기)
  mysteryEvents(d, t);
  checkCulprit();
  // 06:00 떠나는 집, 숨은 뒤틀린 것이 들킴
  if (t === 6 * 60) {
    leaveCheck();
    for (const f of G.foes) {
      if (f.settled && f.hidden && !f.nameless && chance(0.2)) {
        f.hidden = false;
        log(`헌터가 황무지 바위 틈에서 ${J(f.origin!, '이었던', '였던')} 것을 찾아냈다는 말이 돈다.`);
      }
    }
  }
  // 07:00 새 식구, 금광인 마차
  if (t === 7 * 60) {
    newcomers(d);
    for (const n of G.npcs.filter((n) => n.leaving)) {
      removeNpc(n);
      log(`연방 마차가 ${J(n.name, '을', '를')} 채굴 구역으로 데려갔다. 남은 식구는 곡식 자루를 받았다.`);
      n.home.money += 30;
    }
    if (P.registered && P.goWithCart && !P.gone)
      endPlayer(`연방 마차가 너를 싣고 서쪽 길로 떠난다. 채굴 구역의 삶은 배급이 넉넉하고 안전하다. 너는 평생 머리카락과 손톱을 바친다.<br>${pname()}의 이야기는 여기서 마차 너머로 이어진다.`);
    else if (P.registered && !P.gone && !P.fugitive) {
      P.fugitive = true;
      P.registered = false;
      log('마차가 왔지만 너는 집에 없었다. 이제 도망자다. 동쪽 강둑길 남쪽 끝까지 가야 한다.');
    }
  }
  // 08:00 보온석 값, 상단, 연방 기사
  if (t === 8 * 60) {
    if (d === JDAY + 1 || (chance(0.15) && G.stonePrice < 6)) {
      G.stonePrice++;
      log(`무역주에서 보온석 값을 올렸다는 소식이 온다. 이제 하룻밤 ${G.stonePrice}냥.`);
      rumor(`돌 값이 ${G.stonePrice}냥이 됐대. 못 사는 집이 나올 거야.`);
    }
    if (d >= 4 && (d === 4 || (d - G.lastCaravan >= 5 && chance(0.5)))) caravan();
    const hasK = G.npcs.some((n) => n.job === '기사');
    if (!hasK && (d === 6 || (d > 6 && d - G.lastTax >= 10))) spawnKnight('tax');
    else if (!hasK && d - G.lastHunt >= 3 && (G.foes.some((f) => f.origin || (f.settled && !f.nameless)) || P.seenTwisted)) spawnKnight('hunt');
  }
  // 16:00 세금
  if (t === 16 * 60) {
    const tc = G.npcs.find((n) => n.job === '징세관' && !n.taxed);
    if (tc) {
      tc.taxed = true;
      collectTax();
    }
  }
  // 19:00 심판 날 저녁, 금광인이 된 플레이어
  if (d === JDAY && t === 19 * 60 && P.registered) {
    if (inPrologue()) goldNight(); // 프롤로그 4장: 도끼를 든 아버지와 빚쟁이 (prologue/ch4.ts)
    else goldEvening();
  }
  // 09:00 여섯다리 짐승 무리
  if (t === 9 * 60 && chance(0.5)) spawnHerd();
  // 21:00 하루 결산. 플레이어에게 적대하던 마을 사람은 하루가 지나면 경계로 누그러진다
  if (t === 21 * 60) {
    settle();
    for (const n of G.npcs) if (n.attitude === '적대') n.attitude = '경계';
  }
  // 22:00 들개
  if (t === 22 * 60 && (d === JDAY || chance(0.4))) spawnDogs();
  // 23:00 보온석 없는 겨울밤, 궁여지책, 도망친 아이
  if (t === 23 * 60) {
    coldNight();
    desperate(d === 3 && !G.forcedDesperate);
    if (d === 3) G.forcedDesperate = true;
    if (d === JDAY + 2 || (d > JDAY + 2 && chance(0.12))) spawnFugitive();
  }
  // 02:00 교단
  if (t === 2 * 60) cultVisit();
  // 심판 다음 날 01:00 금이 나온 반 친구가 도망친다
  if (t === 60 && d === JDAY + 1) {
    for (const k of G.students) if (k.leaving && k.home.money < 25 && G.npcs.includes(k)) makeFugitive(k);
  }
  // 황무지에 뒤틀린 자가 없으면 새로 나타난다
  if (!G.foes.some((f) => f.kind === 'tw' && !f.origin && !f.nameless) && t === 6 * 60 && d - G.twDeadDay >= 2 && d >= 1) spawnTwisted();
}

/**
 * 전투 중의 시간 (1라운드마다 한 번).
 * 전투 중엔 G.paused라 stepWorld가 돌지 않는다. 대신 시계와 정해진 시각의 사건, 빛만 흘린다.
 * 사람들은 걷지 않는다 (전투에 선 사람이 일과대로 걸어가 버리면 안 되므로).
 * 세계의 한 걸음과 같은 2분씩 흘려야, 정각에 일어나는 사건(t === 8 * 60 등)을 건너뛰지 않는다.
 */
export function combatClock() {
  G.mins += 2;
  G.tick++;
  const d = dayOf();
  const t = G.mins - d * 1440;
  timedEvents(d, t);
  runJudgment(d, t);
  for (const a of G.npcs.slice()) if (a.transforming && G.mins >= a.transforming.until) finishTransform(a);
  for (let i = glowers.length - 1; i >= 0; i--) if (G.mins >= glowers[i].until) glowers.splice(i, 1);
}

export function stepWorld() {
  if (G.dead || G.paused) return;
  if (flashback()) return; // 1~3장 회상: 세계 시계가 멈춘다 (prologue/ch1.ts)
  if (G.passOut) {
    // 새벽 2시에 쓰러졌다 (player/stamina.ts). 아침까지 시간을 흘린다
    G.passOut = false;
    passOut();
    return;
  }
  G.mins += 2;
  G.tick++;
  const h = hourOf();
  const d = dayOf();
  const t = G.mins - d * 1440;

  timedEvents(d, t);
  runJudgment(d, t);

  // 심판관이 몰랐던 재질이 수련으로 드러난다
  if (P.hiddenMat && !P.revealed && P.skill >= 6) {
    P.revealed = true;
    P.mat = P.hiddenMat;
    P.matKind = 'rare';
    log(`수련하던 손끝에 낯선 감각이 또렷하게 잡힌다. 심판관이 몰랐던 네 재질은 ‘${P.mat}’이다. 쓸모없음이 아니었다.`);
    rumor('심판관이 쓸모없다던 애가 뭔가 대단한 재질이었대. 유물 공방이 눈독 들인다나.');
  }
  for (const a of G.npcs.slice()) if (a.transforming && G.mins >= a.transforming.until) finishTransform(a);
  for (let i = glowers.length - 1; i >= 0; i--) if (G.mins >= glowers[i].until) glowers.splice(i, 1);

  // 도망자 플레이어: 동쪽 강둑길 끝에 닿으면 탈출, 경비병에게 붙잡히면 끝
  chaseTurn(); // 프롤로그 4장 밤 추격 (추격 중일 때만 무언가 한다)
  if (P.fugitive && !P.gone && !storyMode()) {
    if (P.x === EXIT_E[0] && P.y === EXIT_E[1]) {
      endPlayer(`강둑길 너머로 빠져나왔다. 잿빛 하류 어딘가에서 이름을 바꾸고 살게 될 것이다. 변환하는 순간의 금빛이 곧 사형선고다. ${J(pname(), '은', '는')} 평생 능력을 쓰지 않는다.`);
    } else {
      const g = G.npcs.find((x) => x.job === '경비병' && plan(x, h).duty && cheb(x, P) <= 1);
      if (g && chance(0.4)) endPlayer(`${J(who(g), '이', '가')} 네 팔을 붙잡는다. 등록된 금광인의 도주다. 채굴 구역에서 너를 기다리는 것은 전신 헌신 명령이다. 변환은 네 손으로 해야 한다. 식구의 배급이 거기 걸려 있다.`);
    }
  }

  // 모두 한 걸음씩
  for (const n of G.npcs.slice()) stepNpc(n, h);
  for (const f of G.foes.slice()) updateFoe(f, G.tick);
  checkDiscovery(); // 적대 유닛이 주인공 일행을 보면 전투 (발견)
  if (G.tick % 30 === 0 && P.hunger < 3) heal(P.body);
  checkIntrusion();
  playerNeeds(h, d, t);
  armDay(t); // 오른팔의 굶주림 (prologue/ch6.ts)
  hidingTurn(t); // 프롤로그 6장: 부모의 한마디, 비켜서는 마을 사람, 감시꾼

  // 정시 알림
  const hi = Math.floor(h);
  if (hi !== G.lastHour) {
    G.lastHour = hi;
    if (hi === 0) log(dayStr(d) + '.');
    const winter = seasonOf(d) === '겨울';
    const ev = ({
      6: WEATHER_MORNING[G.weather] ?? '동쪽이 희어진다.',
      19: winter ? '해가 진다. 집집마다 보온석이 붉게 달아오른다.' : '해가 진다.',
      22: '밤이 깊었다. 거리가 빈다.',
    } as Record<number, string>)[hi];
    if (ev && !G.monthRun) log(ev);
  }
  // 자정: 오늘 날씨를 정한다. 계절이 바뀌는 날엔 알린다
  if (t === 0) {
    G.weather = pickWeather(d, Math.random());
    const soil = isWet(G.weather) ? WATERED : TILLED;
    let wilted = 0, died = 0;
    for (let i = 0; i < farmSoil.length; i++) {
      const r = growAt(i, farmSoil[i] === WATERED);
      if (r === 'wilt') wilted++;
      else if (r === 'die') died++;
      if (farmSoil[i]) farmSoil[i] = soil;
    }
    if (!G.monthRun) {
      if (died) log(`물을 받지 못한 고랑 ${died}칸의 작물이 말라 죽었다. 낫으로 걷어내야 다시 심을 수 있다.`);
      if (wilted) log(`고랑 ${wilted}칸의 작물이 누렇게 시들었다. 오늘 물을 주면 되살아난다.`);
    }
    if (d > 0 && seasonOf(d) !== seasonOf(d - 1)) {
      let ended = 0;
      for (let i = 0; i < farmSoil.length; i++) if (seasonTurnAt(i, seasonOf(d))) ended++;
      if (!G.monthRun) {
        log(`${seasonOf(d)}이 왔다. 사철원 기둥의 막 아래, 연방 어디나 같은 날 같은 계절이 온다.`);
        if (ended) log(`철이 지나 덜 자란 작물 ${ended}칸이 말라 죽었다.`);
      }
    }
  }
  // 새해 첫날 자정: 모두 함께 한 살 먹는다. 심판받은 열아홉은 곧 스물이 된다
  if (t === 0 && d > 0) {
    const c = calOf(d);
    if (c.month === 1 && c.day === 1) {
      for (const n of G.npcs) n.age++;
      P.age++;
      log(`해가 바뀌었다. 미다스 ${c.year}년. ${P.age === 20 ? '너는 스무 살이 되었다. 이제 주 경계를 넘고, 계약을 맺고, 연방 직위에 응시할 수 있다.' : `너는 ${P.age}살이 되었다.`}`);
      endPrologue(); // 프롤로그 6장이었으면 본편이 열린다
    }
  }
  // 자정: 작물이 자란다
  if (t === 0) {
    for (const [x, y] of fieldT) {
      const ci = I(x, y);
      if (crop[ci] < 3 && chance(0.4)) crop[ci]++;
    }
  }
  // 정시: 오래된 흔적이 사라진다
  if (t % 60 === 0) for (const [i, dd] of decals) if (dd.until <= G.mins) decals.delete(i);
  // 죽은 사람을 묻는다
  for (const n of G.pendingGraves.slice()) {
    if (n.graveDue !== undefined && G.mins >= n.graveDue) {
      G.pendingGraves.splice(G.pendingGraves.indexOf(n), 1);
      digGrave(`${n.job} ${n.name}`);
      log(`${n.job} ${J(n.name, '이', '가')} 기둥의 흙에 묻혔다. 분지 서쪽에 무덤이 하나 늘었다.`);
    }
  }
}

/** 아침 6시에 알리는 오늘 날씨 */
const WEATHER_MORNING: Record<string, string> = {
  맑음: '동쪽이 희어진다. 맑은 날이다.',
  비: '빗소리에 눈을 뜬다. 오늘은 밭에 물을 줄 필요가 없겠다.',
  폭풍: '바람이 지붕을 두드린다. 폭풍이 온다.',
  바람: '바람이 분다. 마른 잎이 길 위를 구른다.',
  눈: '밤새 눈이 내렸다. 분지가 하얗다.',
};

/** 한 턴 돌리고 화면 그리기 */
export function step() {
  stepWorld();
  render();
}
