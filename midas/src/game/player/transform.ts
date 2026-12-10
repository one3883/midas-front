// 플레이어의 변환과 뒤틀림.
//
// - 1단계 변환: 바꾼 부위는 그 모양 그대로 굳어 영영 못 쓴다 (2단계를 배우면 되돌릴 수 있다)
// - 실수하면 뒤틀린다. 2단계 전에 뒤틀렸다면 고통을 견뎌 순례자가 될 수도 있다
// - 놓아버리면 몇 달 뒤 "이름 없는 것"(4단계)으로 깨어난다. 옛 이름을 들으면 사람으로 돌아온다

import { J } from '../core/korean';
import { R, chance } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf } from '../core/time';
import type { LimbName, Npc } from '../core/types';
import { dropCarriedCorpse } from '../map/corpses';
import { EXIT_W, indoor } from '../map/map';
import { choose } from '../ui/choice';
import { die } from '../ui/endings';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { PARTS } from '../units/body';
import { spawnNameless } from '../units/foes';
import { EARTH, MAT_COLOR, SELLABLE, family } from '../units/people';
import { addBond } from '../units/relations';
import { rumor } from '../village/rumor';
import { act } from './actions';
import { burst } from '../combat/effects';
import { P, pMonster } from './player';
import { fullBand } from './hunger';
import { drainStamina } from './stamina';

const LIMBS: LimbName[] = ['왼팔', '오른팔', '왼다리', '오른다리'];

/** 지금 변환하면 실수할 확률. 수련할수록 줄고, 굶거나 크게 다치면 는다 */
export function transformChance(): number {
  let f = Math.max(0.02, 0.12 - P.skill * 0.01);
  const band = fullBand();
  if (band === '굶주림') f += 0.06;
  else if (band === '몹시 배고픔') f += 0.03;
  if (P.body.몸통.hp < 6) f += 0.05;
  if (P.tags?.includes('이론숙지')) f *= 0.6; // 3장 방과 후: 변환 안정성 이론을 팠다
  return f;
}

/**
 * 한 부위를 재질로 바꾼다. 성공하면 true.
 * forced = 실수 판정은 하되 뒤틀리지 않는다 (금 손을 내놓는 장면)
 */
export function transformPart(part: LimbName | '머리카락', forced?: boolean): boolean {
  playSfx('transform');
  const glowC = MAT_COLOR[P.mat ?? ''] || (P.res && P.res.c) || [200, 200, 200];
  glowers.push({ n: P, c: glowC, until: G.mins + 20 });
  if (!indoor(P.x, P.y)) log(`네 몸에서 ${P.mat} 빛이 뿜어져 나온다. 건물 밖에서도 보일 것이다.`);
  if (chance(transformChance()) && !forced) {
    twistPlayer();
    return false;
  }
  if (part === '머리카락') {
    P.hairCD = dayOf();
    P.hair++;
    log(`머리카락 한 줌을 ${J(P.mat!, '으로', '로')} 바꿔 잘라냈다. 자라면 다시 할 수 있다.`);
    return true;
  }
  P.body.trans[part] = true;
  log(`${J(part, '을', '를')} ${J(P.mat!, '으로', '로')} 바꿨다. 바꾼 순간의 모양 그대로 굳었다. ${P.stage >= 2 ? '2단계를 익혀서 되돌릴 수 있다.' : '다시는 움직이지 않는다.'}`);
  drainStamina(10); // 변환은 기력을 크게 쓴다 (player/stamina.ts)
  if (part.includes('팔') && EARTH.includes(P.mat!)) log('돌손이다. 강가에 서 있으면 강꾼 품삯을 받는다. 마을 강꾼들은 해마다 여름 끝에 원정대와 함께 강에 나간다.');
  return true;
}

/** "변환" 버튼: 무엇을 바꿀지 고르는 창 */
export function transformMenu() {
  if (G.dead || G.paused || P.gone) return;
  if (!P.mat) {
    log('아직 심판 전이다. 생애 처음 바꾸는 것은 심판 날 머리카락이다.');
    return;
  }
  if (pMonster() && !P.pilgrim) {
    log('뒤틀린 몸은 더 바꾸지도 되돌리지도 못한다.');
    return;
  }
  const pbody = P.body;
  const mat = P.mat;
  const opts = [];
  for (const part of LIMBS) {
    if (pbody[part].hp <= 0) continue;
    if (pbody.trans[part]) {
      // 이미 굳은 부위: 되돌리기(2단계) 또는 잘라 팔기
      if (P.stage >= 2)
        opts.push({
          label: `${part} 되돌리기 (2단계)`,
          fn: () => {
            pbody.trans[part] = false;
            log(`${J(part, '을', '를')} 살로 되돌린다. 신경이 이어지는 동안 불에 덴 듯 아프다.`);
            if (chance(transformChance() * 1.5)) twistPlayer();
            act(15);
          },
        });
      if (SELLABLE.includes(mat) || mat === '금' || P.revealed)
        opts.push({
          label: `굳은 ${J(part, '을', '를')} 잘라 판다 (${mat === '금' ? 600 : P.revealed ? 300 : 40}닢)`,
          fn: () => {
            pbody[part].hp = 0;
            pbody.trans[part] = false;
            G.money += P.mat === '금' ? 600 : P.revealed ? 300 : 40;
            log(`굳은 ${J(part, '을', '를')} 잘라냈다. 잘린 부위는 다시는 돌아오지 않는다.`);
            if (P.mat === '금' && !P.registered) rumor('금 팔이 암시장에 나왔대. 등록 안 된 금이라던데.');
          },
        });
    } else
      opts.push({
        label: `${J(part, '을', '를')} 바꾼다`,
        fn: () => {
          transformPart(part);
          act(15);
        },
      });
  }
  if (dayOf() - P.hairCD >= 7)
    opts.push({
      label: '머리카락을 바꾼다 (자라면 다시)',
      fn: () => {
        transformPart('머리카락');
        act(10);
      },
    });
  opts.push({ label: '그만둔다', fn: () => {} });
  choose(`무엇을 ${J(mat, '으로', '로')} 바꿀까. 1단계로 바꾼 부위는 ${P.stage >= 2 ? '2단계로 되돌릴 수 있다' : '영원히 기능을 잃는다'}. 실수하면 뒤틀린다 (지금 위험: 약 ${Math.round(transformChance() * 100)}%).`, opts, P);
}

/** 플레이어가 뒤틀린다: 견딜지 놓아버릴지 */
export function twistPlayer() {
  playSfx('twist_roar');
  dropCarriedCorpse(true);
  glowers.push({ n: P, c: MAT_COLOR[P.mat ?? ''] || [200, 200, 200], until: G.mins + 60 });
  const canPilgrim = P.stage < 2; // 순례자는 2단계를 익히기 전에만 나온다
  choose(`신경이 끊어진다. 바뀌지 못한 살이 ${P.mat} 사이에 끼어 불타듯 아프다. ${canPilgrim ? '2단계를 모르는 몸은 되돌릴 길이 없다.' : '되돌리려 할수록 고통이 커진다.'} ${P.mat} 갑옷이 온몸으로 번진다.`, [
    {
      label: '고통을 견딘다',
      fn: () => {
        const p = canPilgrim ? 0.12 + P.skill * 0.035 : 0;
        if (chance(p)) {
          becomePilgrim();
        } else {
          log('견디려 했다. 고통이 이성을 먼저 삼킨다.');
          lettingGo();
        }
      },
    },
    { label: '놓아버린다', fn: () => lettingGo() },
  ], P);
}

/** 순례자: 사람 몸과 뒤틀린 몸을 오갈 수 있다 */
function becomePilgrim() {
  P.pilgrim = true;
  P.form = 'twisted';
  for (const k of LIMBS) if (P.body[k].hp > 0) P.body.trans[k] = false;
  log('고통이 끝나지 않는다. 그런데도 너는 무너지지 않았다. 갑옷 아래에서 네가 아직 너라는 걸 안다. 순례자다.');
  log('메뉴의 “모습 바꾸기”로 사람 몸과 뒤틀린 몸을 오갈 수 있다. 연방은 새 순례자를 살려두지 않는다. 아무에게도 들키지 마라.');
}

/**
 * 이성을 놓는다. 주변 사람(식구 인연, 헌터 수)이 운명을 정한다.
 * - 헌터에게 잡히면 죽음
 * - 살아남으면 몇 달 뒤 4단계 "이름 없는 것"으로 깨어난다. 식구와 인연이 깊으면 그 식구가 몰래 먹여 살렸다
 */
function lettingGo() {
  const pbody = P.body;
  const fam = family(P.home);
  const fb = fam.length ? fam.reduce((s, n) => s + (n.bond || 0), 0) / fam.length : 0; // 식구 인연 평균
  const hunters = G.npcs.filter((n) => n.job === '헌터' || n.job === '경비병').length;
  log('이성이 꺼진다. 그 뒤의 일은 기억나지 않는다.');
  if (hunters && chance(Math.max(0.1, 0.5 - fb / 150))) {
    die('뒤틀린 채 마을을 헤매다 헌터의 칼이 핵을 찾아 들어왔다.');
    return;
  }
  const hid = fam.length > 0 && fb >= 25;
  const days = 90 + R(60);
  G.mins += days * 1440;
  P.form = 'twisted';
  P.nameless = true;
  P.pilgrim = false;
  P.x = 3;
  P.y = EXIT_W[1];
  for (const n of G.npcs) {
    n.key = null;
    n.path = [];
  }
  for (const k of LIMBS) pbody.trans[k] = false;
  for (const [k] of PARTS) if (pbody[k].hp > 0) pbody[k].hp = pbody[k].max;
  spawnNameless();
  log(hid ? `누군가 먹을 것을 가져다주었다. 매일, 같은 사람이. ${days}일쯤 지났을까.` : `황무지의 다른 것들이 먹이를 나눠주었다. ${days}일쯤 지났을까.`);
  log('눈을 뜬다. 생각을 할 수 있다. 말을 할 수 있다. 그런데 네가 누구였는지, 이름이 무엇이었는지 모른다. 곁에 너 같은 것들이 있다.');
  if (hid) P.feeder = fam.sort((a, b) => (b.bond || 0) - (a.bond || 0))[0];
}

/** 먹여 살려준 식구가 옛 이름을 부르려 한다. 들으면 사람으로 돌아오고, 지금의 나는 사라진다 */
export function nameMoment(n: Npc) {
  choose(`${J(n.name, '이', '가')} 너를 알아본다. 떨리는 목소리로 무언가를 부르려 한다. 그것이 네 이름이라는 걸 너는 안다. 그 이름을 들으면 지금의 너는 사라진다.`, [
    {
      label: '이름을 듣는다',
      fn: () => {
        P.nameless = false;
        P.form = 'human';
        log(`“${P.name}.” 갑옷이 바스러져 내린다. 너는 ${P.name}이다. 황무지에서 지낸 날들은 아무것도 남지 않았다. 곁에 있던 것들의 얼굴도.`);
        addBond(n, 20);
        rumor(`${J(P.name, '이', '가')} 돌아왔대. 뒤틀렸다가 사람으로. 그동안 일은 하나도 기억 못 한대.`);
        for (const f of G.foes.filter((f) => f.nameless)) f.hidden = true;
      },
    },
    {
      label: '귀를 막고 달아난다',
      fn: () => {
        log('너는 등을 돌린다. 뒤에서 누군가 운다.');
        addBond(n, -5);
      },
    },
  ], n);
}

/** 순례자만: 사람 모습 ↔ 뒤틀린 모습 */
export function toggleForm() {
  if (!P.pilgrim || G.dead || G.paused || G.monthRun) return;
  playSfx('transform');
  if (P.form === 'human') dropCarriedCorpse(true);
  P.form = P.form === 'twisted' ? 'human' : 'twisted';
  // 순례자도 몸이 본능으로 바꾼다: 기사처럼 잠깐 번쩍이고 끝난다 (57번)
  const c = MAT_COLOR[P.mat ?? ''] ?? [220, 220, 255];
  glowers.push({ n: P, c, until: G.mins + 2, flash: performance.now() + 700 });
  burst(P, c);
  log(P.form === 'twisted' ? `신경이 타는 고통 속에서 ${P.mat} 갑옷을 불러낸다. 빛이 한 번 번쩍이고 끝난다.` : '갑옷을 거둬들인다. 빛이 잠깐 번쩍인다. 고통은 남는다. 늘 남는다.');
  act(5);
}
