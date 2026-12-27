// 한 달 보내기: 4주 일정을 정하면 빨리 감고, 사건이 생기면 멈춘다.
// ※ 일정을 고르는 화면은 아직 없다 (시제품에서도 연결되지 않았던 기능). startMonth(['수련','일','일','휴식'])로 시작한다.

import { noteLimbLoss } from '../units/limbStory';
import { chance, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import { render } from '../render/render';
import { die } from '../ui/endings';
import { creatorOn } from './creatorMode';
import { log } from '../ui/log';
import { J } from '../core/korean';
import { heal, hurt } from '../units/body';
import { EARTH } from '../units/people';
import { addBond } from '../units/relations';
import { stepWorld } from '../world';
import { P, pMonster } from './player';

/** 지금 할 수 있는 일의 이름 */
function workName(): string {
  if (!P.mat) return '농사 돕기';
  const t = P.body.trans;
  if (EARTH.includes(P.mat) && (t.왼팔 || t.오른팔)) return '강꾼';
  return '흙꾼';
}

/** 한 달 보내기 시작. plan = 4주 일정 (수련·일·휴식·교류·사냥). 아직 이 기능을 여는 화면은 없다 */
export function startMonth(plan: string[]) {
  if (!pMonster()) {
    const b = P.home.beds![1] || P.home.floors[0];
    P.x = b[0];
    P.y = b[1];
  }
  G.monthRun = { plan, day: 0, startDay: dayOf(), earned: 0, knots: 0, hurt: 0, met: 0 };
  log(`한 달을 보낸다. ${plan.join(', ')}.`);
  monthTick();
}

/** 하루치 일정의 결과 (매일 새벽 5시) */
function monthDay() {
  const m = G.monthRun!;
  const todo = m.plan[Math.min(3, Math.floor(m.day / 7))];
  if (!pMonster() && P.home && !P.fugitive) {
    const bd = P.home.beds![1] || P.home.floors[0];
    P.x = bd[0];
    P.y = bd[1];
  }
  if (P.home.hunger > 0 && P.ateDay !== dayOf() && G.money >= 3) {
    G.money -= 3;
    P.ateDay = dayOf();
    P.hunger = 0;
  }
  if (todo === '수련') P.skill = Math.min(10, P.skill + 0.25);
  if (todo === '일') {
    const w = workName();
    const g = w === '강꾼' ? 6 : w === '흙꾼' ? (G.pillarDead ? 2 : G.pillarSkip ? 0 : 4) : 2;
    G.money += g;
    m.earned += g;
  }
  if (todo === '휴식') for (let k = 0; k < 2; k++) heal(P.body);
  if (todo === '교류') {
    const c = G.npcs.filter((n) => !n.outsider && n !== G.pillar);
    if (c.length) {
      const n = rpick(c);
      if (!n.met) m.met++;
      n.met = true;
      addBond(n, 3);
    }
  }
  if (todo === '사냥') {
    if (chance(0.12)) {
      G.pknots++;
      m.knots++;
    }
    if (chance(0.07) && !creatorOn()) {
      const r = hurt(P.body, 3);
      m.hurt++;
      if (r.lost) {
        noteLimbLoss(P.body, r.part, { how: 'hunt' });
        log(`사냥 중 ${J(r.part, '을', '를')} 잃었다.`);
      }
      if (r.dead) {
        die('황무지에서 사냥하다 돌아오지 못했다.');
        return;
      }
    }
  }
  m.day++;
}

/** 한 프레임에 최대 360턴(12시간)씩 돌린다. 사건으로 멈추면(paused) 기다렸다가 이어서 간다 */
function monthTick() {
  if (!G.monthRun) return;
  if (!G.paused && !G.dead) {
    for (let k = 0; k < 360; k++) {
      stepWorld();
      if (G.paused || G.dead) break;
      if (G.mins % 1440 === 5 * 60) {
        monthDay();
        if (!G.monthRun) break;
        if (G.monthRun.day >= 28) {
          const m = G.monthRun;
          G.monthRun = null;
          P.full = 70;
          log(`한 달이 지났다. 번 돈 ${m.earned}닢${m.knots ? `, 핵 ${m.knots}개` : ''}${m.met ? `, 새로 알게 된 사람 ${m.met}명` : ''}${m.hurt ? `, 다친 날 ${m.hurt}번` : ''}. 수련도 ${P.skill.toFixed(1)}.`);
          break;
        }
      }
    }
    render();
  }
  if (G.monthRun) requestAnimationFrame(monthTick);
}
