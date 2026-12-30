// 플레이어의 하루 살이: 일, 끼니, 굶주림, 기력, 학교. 매 턴 불린다.

import { chance } from '../core/random';
import { G } from '../core/state';
import { JDAY } from '../core/time';
import { B, I, bidA, indoor, lordH, school, tile } from '../map/map';
import { cheb } from '../map/path';
import { BANK, FIELD } from '../map/tiles';
import { fieldOwner } from '../map/traces';
import { die } from '../ui/endings';
import { log } from '../ui/log';
import { EARTH } from '../units/people';
import { P, pMonster } from './player';
import { BREAKFAST, DINNER, eat, tickFull } from './hunger';
import { STAMINA_DINNER } from '../rules/stamina';
import { gainStamina, tickStamina, spendStamina } from './stamina';
import { hiding } from '../prologue/ch6';
import { armWorkMul } from './limbLoss';

/**
 * 일하는 시간에 강가(돌손) 또는 밭에 서 있으면 품삯을 받는다. 하루 최대 6닢.
 * 품삯 1닢마다 기력 5가 든다. 기력이 모자라면 일을 못 한다 (player/stamina.ts)
 */
function playerWork(h: number, d: number) {
  if (P.gone || pMonster() || P.fugitive || !P.mat || P.jailedUntil > G.mins) return;
  if (!((h >= 6 && h < 11) || (h >= 14 && h < 18))) return;
  if (P.workDay !== d) {
    P.workDay = d;
    P.workPay = 0;
  }
  if (P.workPay! >= 6 || G.tick % 15 !== 0) return;
  const t = tile[I(P.x, P.y)];
  const tr = P.body.trans;
  const stone = EARTH.includes(P.mat) && (tr.왼팔 || tr.오른팔);
  if (t === BANK && stone) {
    if (!spendStamina(5, '일')) return;
    G.money++;
    P.workPay!++;
    G.econStats.exported++;
    if (P.workPay === 1) log('돌손을 강물에 담가 미다스를 떠낸다. 강꾼들 틈에 끼어 원석을 건져 팔았다.');
  } else if (t === FIELD && (G.pillarDead || !G.pillarSkip)) {
    // 밭일 거들기는 손일이다. 못 쓰는 팔이 있으면 일이 더뎌 품삯을 덜 자주 받는다 (한 팔 3배 간격. player/limbLoss.ts)
    // 강꾼 일은 굳힌 돌손 자체가 도구라 이 불이익이 없다
    if (G.tick % (15 * armWorkMul(P)) !== 0) return;
    const oi = fieldOwner[I(P.x, P.y)];
    const payer = (oi >= 0 ? B[oi] : null) ?? lordH;
    if (payer.money <= 0) return;
    if (!spendStamina(5, '일')) return;
    if (chance(0.5)) {
      payer.money--;
      payer.dailySpent = (payer.dailySpent ?? 0) + 1;
      G.money++;
      P.workPay!++;
      G.econStats.laborPaid++;
      if (P.workPay === 1) log('흙꾼·농가 틈에 섞여 밭일을 거들고 품삯을 받았다.');
    }
  }
}

/** h = 시각, d = 며칠째, t = 그날 몇 분째 */
export function playerNeeds(h: number, d: number, t: number) {
  if (P.gone) return;
  const pbody = P.body;
  const atHome = () => indoor(P.x, P.y) && bidA[I(P.x, P.y)] === P.home.id;

  // 집에 있으면 스트레스가 풀린다
  if (G.tick % 30 === 0 && P.stress > 0 && atHome()) {
    P.stress = Math.max(0, P.stress - 3);
    if (P.stress < 50 && P.affl) {
      P.affl = null;
      log('집에서 쉬며 마음이 가라앉았다.');
    }
  }
  playerWork(h, d);

  // 아침밥 (6~9시에 집 안). 집이 굶고 있으면 먹지 못한다
  if (h >= 6 && h < 9 && P.breakfastDay !== d && atHome() && !pMonster() && !hiding() && P.home.hunger === 0) {
    P.breakfastDay = d;
    eat(BREAKFAST, G.monthRun ? '' : '식구들과 아침을 먹었다.');
  }

  // 저녁밥 (18~21시에 집에 있으면). 집이 굶고 있으면 밥상이 빈다
  // 숨어 지내는 집엔 식구 밥상이 없다 (prologue/ch6.ts: 거둔 것을 먹는다)
  if (h >= 18 && h < 21 && P.dinnerDay !== d && atHome() && !pMonster() && !hiding()) {
    if (P.home.hunger === 0) {
      P.dinnerDay = d;
      eat(DINNER, G.monthRun ? '' : '식구들과 저녁을 먹었다.');
      gainStamina(STAMINA_DINNER, '');
    } else if (P.triedDay !== d) {
      P.triedDay = d;
      if (!G.monthRun) log('밥상이 비었다. 식구들도 굶고 있다. 장터 상인에게서 먹을 것을 살 수 있다.');
    }
  }
  // 이름 없는 무리는 먹이를 나눠준다
  if (P.nameless && h >= 18 && h < 21 && P.dinnerDay !== d && G.foes.some((f) => f.nameless && cheb(f, P) <= 3)) {
    P.dinnerDay = d;
    eat(40, '무리가 먹이를 나눠준다. 말없이.');
  }
  // 21:30 하루 끼니 결산: 배부름이 0인 채 밤을 맞으면 굶은 날이 쌓인다
  if (!P.arm && t === 21 * 60 + 30) {
    if (P.full <= 0) {
      P.hunger++;
      if (P.hunger >= 3) {
        pbody.몸통.hp -= 1;
        log(`굶은 지 ${P.hunger}일째다. 배가 등에 붙는다.`);
        if (pbody.몸통.hp <= 0 || P.hunger >= 7) {
          die('굶어 죽었다.');
          return;
        }
      } else log(P.hunger === 1 ? '빈속으로 밤을 맞는다. 오늘은 굶은 날이다.' : '이틀째 굶었다. 손끝 감각이 흐려진다. 지금 몸을 바꾸면 실수하기 쉽다.');
    }
  }

  // 하루 안의 폭염·혹한은 없다 (계절과 날씨: core/time.ts). 배부름과 기력: player/hunger.ts · stamina.ts
  tickFull();
  if (G.dead) return;
  tickStamina(h, t);

  // 학교 (심판 전): 수업 시간에 학교에 있으면 수련도가 오르고, 없으면 교사가 찾으러 온다
  if (!P.mat && d < JDAY) {
    const inSchool = bidA[I(P.x, P.y)] === school.id;
    if (inSchool && h >= 8 && h < 14) P.skill = Math.min(10, P.skill + 0.004);
    if ((t === 8 * 60 + 30 || t === 11 * 60) && !inSchool && !G.monthRun) {
      const tc = G.npcs.find((n) => n.job === '교사');
      if (tc) {
        tc.fetch = true;
        log('수업 시간인데 네가 없다. 교사가 너를 찾으러 나섰다.');
      }
    }
    if (t === 14 * 60) {
      const tc = G.npcs.find((n) => n.job === '교사');
      if (tc) tc.fetch = false;
    }
  }
}
