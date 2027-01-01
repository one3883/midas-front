import { P, pMonster } from '../player/player';
import { J } from '../core/korean';
import { chance } from '../core/random';
import { G } from '../core/state';
import { JDAY, calOf } from '../core/time';
import type { Npc } from '../core/types';
import { CB } from '../combat/combat';
import { say } from '../ui/choice';
import { log } from '../ui/log';
import { spawnDogs, spawnHerd, spawnTwisted, spawnWildlife } from '../units/foes';
import { ensureForestKing } from '../units/forestKing';
import { spawnLakeLife } from '../units/lakeLife';
import { scholarUpkeep } from '../prologue/scholar';
import { coldNight, desperate, settle, stepDownedDeaths, wearHardHouses } from './economy';
import { stepFamilyDevotion } from './familyDevotion';
import { stepRelicTrade } from './relicTrade';
import { awareOf } from './awareness';
import { resolveSupplyCrisis, refreshVillageShortages } from '../rules/trade';
import { stepArtisanMoodMorning } from './artisanMood';
import { formatShortageSummary } from './briefing';
import { assignLaborJobs, finishDayLabor, releaseHouseEconomy, releaseIdlePlots, resetDailyEconomyLogs } from './farmEconomy';
import { I, bidA, houses, parentsH, pass } from '../map/map';
import { cheb } from '../map/path';
import { family, who } from '../units/people';
import { collectTax, spawnKnight } from './federation';
import { checkCulprit, mysteryEvents } from './mystery';
import { noteRecent } from './recent';
import { idleRumor, rumor } from './rumor';
import { festivalEvents } from './festival';
import { expeditionEvents } from './expedition';
import { questTripEvents } from './questTrip';
import { knightTripEvents } from './knightTrip';
import { reclaimEmptyHouses, wantEvents } from './wants';
import { ventureEvents } from './venture';
import { maybeStartSmuggleSecret, stepSecretsNight } from './secrets';
import { maybeMorningRoadVisitor } from './roadside';
import { stepSuccession } from './succession';
import { recruitGuards } from './vacancies';
import { caravan, cultVisit, makeFugitive, newcomers, spawnFugitive } from './visitors';
import { classmateFriend, pendingClassmate } from '../prologue/classmate';
import { rottingCorpse } from '../map/corpses';
import { judgmentEvening, runJudgment } from './judgment';
import { stepNpcSocial } from './lifeStories';
import { stepSecretGiving } from './quirks';
import { stepCopingRelief, stepHomeBreakdowns, stepTradeEconomy } from './tradeEconomy';
import { stepReconcile, stepRevenge, stepSettleDebts, stepSocialDrama } from './socialDrama';
import { stepStoryBeat } from './storyBeat';
import { paced } from './storyteller';

/** 시각에 맞춰 일어나는 마을 사건들. d = 며칠째, t = 그날 몇 분째 */
export function timedEvents(d: number, t: number) {
  // 기둥 살해 사건 (영주의 방, 중앙주의 지우기)
  mysteryEvents(d, t);
  checkCulprit();
  // 05:00 하루 일지 초기화
  if (t === 5 * 60) resetDailyEconomyLogs();
  stepTradeEconomy(d, t);
  if (t % 60 === 0) scholarUpkeep(); // 벌이 없는 학자는 모아 둔 돈으로 먹고산다
  // 계절 축제 (봄·여름·가을·겨울 10일 11:00~16:00 광장 품평회)
  festivalEvents(d, t);
  // 헌터·경비병 바깥 원정 (07:00 출발, 17:00 정산)
  expeditionEvents(d, t);
  // 토벌대 네 사람의 토벌 (08:30 출발, 18:00 여관)
  questTripEvents(d, t);
  // 철의 기사와 계약한 사람들의 의뢰 (수업 없는 날 08:30 출발). 토벌대가 먼저 고른다
  knightTripEvents(d, t);
  // 주민 파티와 라그나의 의뢰, 라그나의 노름
  ventureEvents(d, t);
  // 낮 농사 시간(05:00~17:30): 모자란 일손을 구한다
  if (t >= 5 * 60 && t <= 17 * 60 + 30 && t % 10 === 0) assignLaborJobs(t / 60);
  // 18:30 품일 정산 (이후 일꾼이 장터에서 식량을 살 수 있도록 여유를 둔다)
  if (t === 18 * 60 + 30) finishDayLabor();
  // 06:00 숨은 뒤틀린 것이 들킴 (이주는 일어나지 않는다)
  if (t === 6 * 60) {
    for (const f of G.foes) {
      const tuckedInHouse = G.secrets.some((s) => s.status === 'hidden' && s.kind === 'twistedKin' && s.hiddenName === f.origin);
      if (f.settled && f.hidden && !f.nameless && !tuckedInHouse && chance(0.2)) {
        f.hidden = false;
        const found = f.origin ? `${J(f.origin, '이었던', '였던')} 것` : '뒤틀린 것';
        if (f.originHome === P.home || awareOf(f.x, f.y, 'sight')) {
          log(`헌터가 황무지 바위 틈에서 ${found}을 찾아냈다는 말이 돈다.`);
        } else rumor(`헌터가 황무지 바위 틈에서 ${found}을 찾아냈대.`);
      }
    }
  }
  // 07:00 새 식구. 금광인은 어디로 끌려가지 않는다: 연방이 등록해 지키고, 제 집에서 그대로 산다
  if (t === 7 * 60) {
    stepSuccession(); // 주인이 사라진 가게를 제자·식구가 이어받는다. 아무도 없으면 아래 newcomers가 기술자를 들인다
    recruitGuards(); // 모자란 경비병을 서민 가운데서 뽑는다
    reclaimEmptyHouses(); // 식구가 끊긴 집이 영주의 빈집으로 나온다
    newcomers(d);
  }
  // 08:00 보온석 값, 상단, 연방 기사, 공급 위기 및 시세표 갱신
  if (t === 8 * 60) {
    if (d === JDAY + 1 || (chance(0.15) && G.stonePrice < 6)) {
      G.stonePrice++;
      log(`무역주에서 보온석 값을 올렸다는 소식이 온다. 이제 하룻밤 ${G.stonePrice}닢.`);
      rumor(`돌 값이 ${G.stonePrice}닢이 됐대. 못 사는 집이 나올 거야.`);
    }
    if (d >= 4 && (d === 4 || (d - G.lastCaravan >= 5 && chance(0.5)))) caravan();
    const hasK = G.npcs.some((n) => n.job === '기사' && n.outsider); // 마을에 사는 기사(연방에서 돌아온 반 친구)는 세지 않는다
    if (!hasK && (d === 6 || (d > 6 && d - G.lastTax >= 10))) spawnKnight('tax');
    else if (
      !hasK &&
      d - G.lastHunt >= ((P.wantedLevel ?? 0) >= 2 ? 1 : 3) &&
      ((P.wantedLevel ?? 0) >= 2 || G.foes.some((f) => f.origin || (f.settled && !f.nameless)) || P.seenTwisted)
    ) {
      spawnKnight('hunt');
    }
    stepSupplyCrisis(d);
    maybeStartSmuggleSecret(d);
    if (!P.gone) maybeMorningRoadVisitor(d);
  }
  // 16:00 세금
  if (t === 16 * 60) {
    const tc = G.npcs.find((n) => n.job === '징세관' && !n.taxed);
    if (tc) {
      tc.taxed = true;
      collectTax();
    }
  }
  judgmentEvening(d, t);
  wantEvents(d, t); // 주민마다 바라는 것 하나 (10시 앙갚음보다 먼저, 21시 결산 뒤 21시 반)
  stepSocialDrama(t);
  stepNpcSocial(t);
  if (t === 9 * 60 || t === 17 * 60) stepSettleDebts();
  // 10:00·15:00 원수에게 앙갚음 · 18:00 이웃의 화해 주선 (4단계 창발, village/socialDrama.ts)
  if (t === 10 * 60 || t === 15 * 60) stepRevenge();
  if (t === 18 * 60) stepReconcile();
  // 09:00 여섯다리 짐승 무리 · 야생동물 보충 · 장인 변환 충동 발동 판정
  if (t === 9 * 60) {
    if (chance(0.5)) spawnHerd();
    stepArtisanMoodMorning(d);
  }
  if (t === 8 * 60 && chance(0.6)) spawnWildlife(false);
  if (t === 8 * 60) spawnLakeLife(false); // 호수 생물 보충 (하루 한 마리, units/lakeLife.ts)
  // 11:00 여관 주방 조리 뒤 품귀 시세표 반영
  if (t === 11 * 60) refreshVillageShortages();
  // 21:00 하루 결산. 플레이어에게 적대하던 마을 사람은 하루가 지나면 경계로 누그러진다
  if (t === 21 * 60) {
    settle();
    stepDownedDeaths(d); // 쓰러진 지 사흘이 된 사람은 숨이 멎는다 (의원이 약초로 일으키지 못했으면)
    stepCopingRelief(d); // 버티는 법대로 지낸 사람은 조금 삭는다 (units/coping.ts)
    stepHomeBreakdowns(d); // 여관에 안 간 날, 트라우마 95 이상이면 집에서 무너진다
    for (const h of houses) if (!family(h).length) releaseHouseEconomy(h);
    releaseIdlePlots();
    for (const n of G.npcs) {
      if (n.attitude === '적대' && (P.wantedLevel ?? 0) < 2) n.attitude = '경계';
      if (n.injuredUntil !== undefined && n.injuredUntil <= G.mins) {
        delete n.injuredUntil;
        delete n.injuryTreated;
      }
      if (n.bandageUntil !== undefined && n.bandageUntil <= G.mins) delete n.bandageUntil;
    }
    refreshVillageShortages();
  }
  // 22:00 들개
  // 썩는 시체가 있으면 냄새를 맡고 더 자주 내려온다 (map/corpses.ts)
  // 사망 직후나 큰일이 몰린 날은 물러선다 (village/storyteller.ts). 굴림은 그대로 하고 결과만 거른다
  if (t === 22 * 60 && (d === JDAY || paced('dogs', chance(rottingCorpse() ? 0.8 : 0.4), d))) {
    spawnDogs();
    noteRecent({ kind: 'dogsNight' });
  }
  // 20:00 그날 소문이 없었으면 바깥 이야기 (village/rumor.ts)
  if (t === 20 * 60) idleRumor(d);
  // 22:00 깐깐한 사람이 아무도 안 볼 때 굶는 집 문턱에 먹을 것을 두고 온다 (village/quirks.ts)
  if (t === 22 * 60) stepSecretGiving();
  // 23:00 보온석 없는 겨울밤, 궁여지책, 도망친 아이
  if (t === 23 * 60) {
    coldNight();
    wearHardHouses(d);
    desperate(pendingClassmate() ?? classmateFriend());
    if (d === JDAY + 2 || (d > JDAY + 2 && chance(0.12))) spawnFugitive();
  }
  // 23:30 은닉한 뒤틀린 식구 먹이 주기
  if (t === 23 * 60 + 30) {
    stepSecretsNight(d);
  }
  // 02:00 교단
  if (t === 2 * 60) cultVisit();
  // 심판 다음 날 01:00 금이 나온 반 친구가 도망친다
  if (t === 60 && d === JDAY + 1) {
    for (const k of G.students) if (k.mat?.startsWith('금') && !k.plannedClassmate && !k.fugitive && k.home.money < 25 && G.npcs.includes(k)) makeFugitive(k);
  }
  // 황무지에 뒤틀린 자가 없으면 새로 나타난다
  if (!G.foes.some((f) => f.kind === 'tw' && !f.origin && !f.nameless && !f.aquatic && !f.forestKing && !f.post && f.dungeon === undefined) && t === 6 * 60 && d - G.twDeadDay >= 2 && d >= 1) spawnTwisted();
  // 05:00 바위산 꼭대기에 숲의 왕이 없고 쓰러진 지 열흘이 지났으면 다시 선다
  if (t === 5 * 60) ensureForestKing(d);
  maybeIntroVisitor(d, t);
  runJudgment(d, t);
  stepRelicTrade(d, t);
  stepFamilyDevotion(d, t === 23 * 60);
  stepStoryBeat(d, t); // 저절로 난 일을 먼저 보고, 마을이 심심할 때만 나선다
}

const BUSY_VISITOR = new Set(['sleep', 'withdraw', 'hurt', 'flee', 'flee2', 'fight', 'alarm', 'corpse', 'transform']);

/** 자유 시작('free') 또는 본편('main') 초반에 깨어 있는 이웃이 다가와 첫 외출 동선을 열어 준다 */
export function maybeIntroVisitor(d: number, t: number) {
  if (P.gone || G.introVisitorDone || G.dead || G.paused || G.monthRun || G.sleeping || CB || pMonster()) return;
  if (P.story !== 'free' && P.story !== 'main') return;
  const isAfternoon = t === 17 * 60 + 30;
  const isMorning = t === 8 * 60 + 30;
  if (!isAfternoon && !isMorning) return;
  if (P.story === 'free') {
    const okAfternoon = isAfternoon && (d === 1 || d === JDAY);
    const okMorning = isMorning && (d === JDAY + 1 || (d === 2 && !!P.mat));
    if (!okAfternoon && !okMorning) return;
  } else {
    const c = calOf(d);
    const okAfternoon = isAfternoon && ((c.month === 1 && c.day === 1) || d === 1 || d === JDAY);
    const okMorning = isMorning && ((c.month === 1 && c.day === 2) || d === 2 || d === JDAY + 1);
    if (!okAfternoon && !okMorning) return;
  }

  const okBase = (n: Npc) =>
    !n.fugitive &&
    !n.leaving &&
    !n.leavingWest &&
    (n.jailedUntil ?? 0) <= G.mins &&
    !n.glow &&
    !BUSY_VISITOR.has(n.key ?? '') &&
    n.job !== '현자' &&
    n.home !== parentsH && // 부모님 집 부모는 먼저 찾아와 말을 걸지 않는다
    !n.job.startsWith('잡화점') &&
    (!n.outsider || n.job === '무역주 상인');
  const pool = G.npcs.filter((n) => okBase(n) && n.home !== P.home && !n.home?.visitor);
  const list = pool.length ? pool : G.npcs.filter(okBase);
  if (!list.length) return;
  list.sort((a, b) => cheb(a, P) - cheb(b, P) || a.id - b.id);
  const visitor = list[0];

  const pRoom = bidA[I(P.x, P.y)];
  const occupied = (x: number, y: number) =>
    (x === P.x && y === P.y) || G.npcs.some((o) => o !== visitor && o.x === x && o.y === y) || G.foes.some((f) => f.x === x && f.y === y);
  let spot: [number, number] | null = null;
  for (let r = 1; r <= 3 && !spot; r++) {
    for (let dy = -r; dy <= r && !spot; dy++) {
      for (let dx = -r; dx <= r && !spot; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const sx = P.x + dx;
        const sy = P.y + dy;
        if (pass(sx, sy) && bidA[I(sx, sy)] === pRoom && !occupied(sx, sy)) spot = [sx, sy];
      }
    }
  }
  if (!spot) {
    for (let r = 1; r <= 4 && !spot; r++) {
      for (let dy = -r; dy <= r && !spot; dy++) {
        for (let dx = -r; dx <= r && !spot; dx++) {
          const sx = P.x + dx;
          const sy = P.y + dy;
          if (pass(sx, sy) && !occupied(sx, sy)) spot = [sx, sy];
        }
      }
    }
  }
  if (spot && (cheb(visitor, P) > 2 || bidA[I(visitor.x, visitor.y)] !== pRoom)) {
    visitor.x = spot[0];
    visitor.y = spot[1];
    visitor.path = [];
  }
  const fdx = Math.sign(P.x - visitor.x);
  const fdy = Math.sign(P.y - visitor.y);
  visitor.facing = fdx || fdy ? [fdx, fdy] : [0, 1];
  visitor.met = true;
  G.introVisitorDone = true;

  const shortageLine = formatShortageSummary(3);
  let topic: string;
  if (G.crisis) {
    topic =
      G.crisis.kind === 'bear'
        ? '“요즘 숲에 곰이 늘어서 여관이고 잡화점이고 고기랑 가죽을 급하게 구하고 있어.”'
        : G.crisis.kind === 'bandit'
          ? '“서쪽 길목에 도적들이 뻗쳐서 장터 도구랑 밀가루 값이 들썩이고 있더군.”'
          : '“마른 바람이 이어져서 밀이랑 빵 값이 크게 치솟고 있어.”';
  } else if (G.clues.includes('start') && !G.mysteryEnd) {
    topic = `“그 마법사가 죽은 뒤 그 집은 비어 있는데, 장터에 영주의 방까지 붙어 뒤숭숭하더군.”`;
  } else if (shortageLine) {
    topic = `“요즘 잡화점 시세를 보니 ${shortageLine} 물건이 귀해져서 값을 꽤 쳐준다더라.”`;
  } else {
    topic = '“해 질 무렵이면 광장 장터나 중앙 여관에 사람들이 모여 소식을 나누곤 해. 내려온 마법사의 빈집 얘기며 장터 물가며 들을 게 많아.”';
  }
  const guide = '“밭일 끝나면 집에만 있지 말고 광장이나 중앙 여관 쪽에도 들러 봐. 마을 돌아가는 일을 한눈에 들을 수 있을 거야.”';
  visitor.speech = { kind: 'event', text: '밭일 끝나면 광장이나 여관에도 들러 봐.', until: G.mins + 40 };
  log(`${J(who(visitor), '이', '가')} 다가와 마을 소식을 건네며 광장과 여관에 들러 보라 일러주었다.`);
  say(visitor, `${topic}\n${guide}`);
}

/** 아침 08:00 마을 실물 공급 위기(곰·가뭄) 시작/해제 및 품귀 시세 갱신 */
function stepSupplyCrisis(d: number) {
  if (G.crisis && d > G.crisis.untilDay) {
    const kind = G.crisis.kind;
    if (resolveSupplyCrisis(kind)) {
      noteRecent({ kind: 'crisisSolved', crisis: kind });
      log('며칠 이어지던 마을 물자 부족이 조금씩 풀리기 시작했다.');
      rumor('이제 물자 값이 좀 진정된다더라.');
    }
  }
  // 물러섬이면 막고, 오래 잠잠하면 한 번 더 굴린다 (village/storyteller.ts)
  if (!G.crisis && d >= 3 && d - G.lastCrisisDay >= 4 && paced('crisis', chance(0.35), d)) {
    if (G.weather === '맑음' && chance(0.45)) {
      G.crisis = { kind: 'drought', untilDay: d + 2, reason: '마른 바람이 이어져 곡식과 빵이 귀해졌다', goods: ['wheat', 'flour', 'bread'] };
      log('연이은 마른 바람으로 밀과 빵 시세가 크게 올랐다.');
      rumor('빵이랑 밀가루가 귀해서 여관이나 잡화점이 값을 더 준대.');
    } else {
      G.crisis = { kind: 'bear', untilDay: d + 3, reason: '숲의 사나운 곰들로 사냥길과 고기 공급이 막혔다', goods: ['meat', 'hide'] };
      spawnWildlife(false, 2);
      log('숲에 곰이 늘면서 사냥꾼들의 고기·가죽 납품이 뜸해졌다. 여관과 가게가 고기를 급구한다.');
      rumor('곰 때문에 여관 스튜 고기가 끊겼대. 고기나 가죽 가져가면 값을 두둑이 준대.');
    }
    G.lastCrisisDay = d;
  }
  refreshVillageShortages();
}
