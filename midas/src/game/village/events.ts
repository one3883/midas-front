import { P } from '../player/player';
import { J } from '../core/korean';
import { chance } from '../core/random';
import { G } from '../core/state';
import { JDAY } from '../core/time';
import { log } from '../ui/log';
import { spawnDogs, spawnHerd, spawnTwisted, spawnWildlife } from '../units/foes';
import { coldNight, desperate, settle } from './economy';
import { assignLaborJobs, finishDayLabor, releaseHouseEconomy, releaseIdlePlots, resetDailyEconomyLogs } from './farmEconomy';
import { houses } from '../map/map';
import { family } from '../units/people';
import { collectTax, spawnKnight } from './federation';
import { checkCulprit, mysteryEvents } from './mystery';
import { rumor } from './rumor';
import { caravan, cultVisit, makeFugitive, newcomers, spawnFugitive } from './visitors';
import { pendingClassmate } from '../prologue/classmate';
import { rottingCorpse } from '../map/corpses';
import { judgmentEvening, runJudgment } from './judgment';
import { stepNpcSocial } from './lifeStories';
import { stepTradeEconomy } from './tradeEconomy';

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
      if (f.settled && f.hidden && !f.nameless && chance(0.2)) {
        f.hidden = false;
        log(`헌터가 황무지 바위 틈에서 ${J(f.origin!, '이었던', '였던')} 것을 찾아냈다는 말이 돈다.`);
      }
    }
  }
  // 07:00 새 식구. 금광인은 어디로 끌려가지 않는다: 연방이 등록해 지키고, 제 집에서 그대로 산다
  if (t === 7 * 60) {
    newcomers(d);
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
  judgmentEvening(d, t);
  stepNpcSocial(t);
  // 09:00 여섯다리 짐승 무리 · 야생동물 보충
  if (t === 9 * 60 && chance(0.5)) spawnHerd();
  if (t === 8 * 60 && chance(0.6)) spawnWildlife(false);
  // 21:00 하루 결산. 플레이어에게 적대하던 마을 사람은 하루가 지나면 경계로 누그러진다
  if (t === 21 * 60) {
    settle();
    for (const h of houses) if (!family(h).length) releaseHouseEconomy(h);
    releaseIdlePlots();
    for (const n of G.npcs) if (n.attitude === '적대') n.attitude = '경계';
  }
  // 22:00 들개
  // 썩는 시체가 있으면 냄새를 맡고 더 자주 내려온다 (map/corpses.ts)
  if (t === 22 * 60 && (d === JDAY || chance(rottingCorpse() ? 0.8 : 0.4))) spawnDogs();
  // 23:00 보온석 없는 겨울밤, 궁여지책, 도망친 아이
  if (t === 23 * 60) {
    coldNight();
    desperate(d === 3 && !G.forcedDesperate, pendingClassmate());
    if (d === 3) G.forcedDesperate = true;
    if (d === JDAY + 2 || (d > JDAY + 2 && chance(0.12))) spawnFugitive();
  }
  // 02:00 교단
  if (t === 2 * 60) cultVisit();
  // 심판 다음 날 01:00 금이 나온 반 친구가 도망친다
  if (t === 60 && d === JDAY + 1) {
    for (const k of G.students) if (k.mat?.startsWith('금') && !k.fugitive && k.home.money < 25 && G.npcs.includes(k)) makeFugitive(k);
  }
  // 황무지에 뒤틀린 자가 없으면 새로 나타난다
  if (!G.foes.some((f) => f.kind === 'tw' && !f.origin && !f.nameless) && t === 6 * 60 && d - G.twDeadDay >= 2 && d >= 1) spawnTwisted();
  runJudgment(d, t);
}
