import { P } from '../player/player';
import { J } from '../core/korean';
import { chance } from '../core/random';
import { G } from '../core/state';
import { JDAY } from '../core/time';
import { log } from '../ui/log';
import { spawnDogs, spawnHerd, spawnTwisted, spawnWildlife } from '../units/foes';
import { spawnLakeLife } from '../units/lakeLife';
import { coldNight, desperate, settle } from './economy';
import { resolveSupplyCrisis } from '../rules/trade';
import { refreshVillageShortages } from '../rules/trade';
import { stepArtisanMoodMorning } from './artisanMood';
import { assignLaborJobs, finishDayLabor, releaseHouseEconomy, releaseIdlePlots, resetDailyEconomyLogs } from './farmEconomy';
import { houses } from '../map/map';
import { family } from '../units/people';
import { collectTax, spawnKnight } from './federation';
import { checkCulprit, mysteryEvents } from './mystery';
import { noteRecent } from './recent';
import { idleRumor, rumor } from './rumor';
import { maybeStartSmuggleSecret, stepSecretsNight } from './secrets';
import { caravan, cultVisit, makeFugitive, newcomers, spawnFugitive } from './visitors';
import { pendingClassmate } from '../prologue/classmate';
import { rottingCorpse } from '../map/corpses';
import { judgmentEvening, runJudgment } from './judgment';
import { stepNpcSocial } from './lifeStories';
import { stepSecretGiving } from './quirks';
import { stepCopingRelief, stepHomeBreakdowns, stepTradeEconomy } from './tradeEconomy';
import { stepReconcile, stepRevenge, stepSocialDrama } from './socialDrama';

/** 시각에 맞춰 일어나는 마을 사건들. d = 며칠째, t = 그날 몇 분째 */
export function timedEvents(d: number, t: number) {
  // 기둥 살해 사건 (영주의 방, 중앙주의 지우기)
  mysteryEvents(d, t);
  checkCulprit();
  // 05:00 하루 일지 초기화
  if (t === 5 * 60) resetDailyEconomyLogs();
  stepTradeEconomy(d, t);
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
        log(`헌터가 황무지 바위 틈에서 ${J(f.origin!, '이었던', '였던')} 것을 찾아냈다는 말이 돈다.`);
      }
    }
  }
  // 07:00 새 식구. 금광인은 어디로 끌려가지 않는다: 연방이 등록해 지키고, 제 집에서 그대로 산다
  if (t === 7 * 60) {
    newcomers(d);
  }
  // 08:00 보온석 값, 상단, 연방 기사, 공급 위기 및 시세표 갱신
  if (t === 8 * 60) {
    if (d === JDAY + 1 || (chance(0.15) && G.stonePrice < 6)) {
      G.stonePrice++;
      log(`무역주에서 보온석 값을 올렸다는 소식이 온다. 이제 하룻밤 ${G.stonePrice}냥.`);
      rumor(`돌 값이 ${G.stonePrice}냥이 됐대. 못 사는 집이 나올 거야.`);
    }
    if (d >= 4 && (d === 4 || (d - G.lastCaravan >= 5 && chance(0.5)))) caravan();
    const hasK = G.npcs.some((n) => n.job === '기사');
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
  stepSocialDrama(t);
  stepNpcSocial(t);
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
    stepCopingRelief(d); // 버티는 법대로 지낸 사람은 조금 삭는다 (units/coping.ts)
    stepHomeBreakdowns(d); // 여관에 안 간 날, 트라우마 95 이상이면 집에서 무너진다
    for (const h of houses) if (!family(h).length) releaseHouseEconomy(h);
    releaseIdlePlots();
    for (const n of G.npcs) if (n.attitude === '적대' && (P.wantedLevel ?? 0) < 2) n.attitude = '경계';
    refreshVillageShortages();
  }
  // 22:00 들개
  // 썩는 시체가 있으면 냄새를 맡고 더 자주 내려온다 (map/corpses.ts)
  if (t === 22 * 60 && (d === JDAY || chance(rottingCorpse() ? 0.8 : 0.4))) {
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
    desperate(d === 3 && !G.forcedDesperate, pendingClassmate());
    if (d === 3) G.forcedDesperate = true;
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
    for (const k of G.students) if (k.mat?.startsWith('금') && !k.fugitive && k.home.money < 25 && G.npcs.includes(k)) makeFugitive(k);
  }
  // 황무지에 뒤틀린 자가 없으면 새로 나타난다
  if (!G.foes.some((f) => f.kind === 'tw' && !f.origin && !f.nameless && !f.aquatic) && t === 6 * 60 && d - G.twDeadDay >= 2 && d >= 1) spawnTwisted();
  runJudgment(d, t);
}

/** 아침 08:00 마을 실물 공급 위기(곰·도적·가뭄) 시작/해제 및 품귀 시세 갱신 */
function stepSupplyCrisis(d: number) {
  if (G.crisis && d > G.crisis.untilDay) {
    const kind = G.crisis.kind;
    if (resolveSupplyCrisis(kind)) {
      noteRecent({ kind: 'crisisSolved', crisis: kind });
      log('며칠 이어지던 마을 물자 부족이 조금씩 풀리기 시작했다.');
      rumor('이제 물자 값이 좀 진정된다더라.');
    }
  }
  if (!G.crisis && d >= 3 && d - G.lastCrisisDay >= 4 && chance(0.35)) {
    const hasBandit = G.foes.some((f) => f.kind === 'bandit' || f.kind === 'wandbandit');
    if (hasBandit) {
      G.crisis = { kind: 'bandit', untilDay: d + 2, reason: '서쪽 길목 도적 떼 때문에 교역 물자가 막혔다', goods: ['tool', 'cloth', 'flour'] };
      log('서쪽 길목을 막은 도적들 탓에 도구와 옷감, 밀가루 값이 크게 치솟는다.');
      rumor('도적들 때문에 상단 물건이 귀해졌대. 지금 팔면 비싸게 쳐준대.');
    } else if (G.weather === '맑음' && chance(0.45)) {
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
