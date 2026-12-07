// 현재 목표: 지금 상태에서 플레이어가 무엇을 하면 좋을지 한 줄로.
// 위에서부터 처음 맞는 것을 고른다 → 순서가 곧 우선순위다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { JDAY, dayOf } from '../core/time';
import { CB } from '../combat/combat';
import { P, pMonster } from '../player/player';
import { mysteryObjective } from '../village/mystery';

export function objective(): string {
  if (G.dead) return '';
  if (P.gone) return '세계가 어떻게 흘러가는지 지켜본다';
  if (CB) {
    const g = CB.script?.goal;
    if (g?.kind === 'survive') return `${g.rounds}라운드를 버텨라 (지금 ${CB.round}라운드)`;
    if (g?.kind === 'reach') return '초록 칸(출구)까지 달아나라';
    return '살아남아라';
  }
  if (P.nameless) return P.feeder ? `${J(P.feeder.name, '을', '를')} 찾아가 옛 이름을 들을지 정하라` : '무리 곁에서 오늘을 버텨라';
  if (P.pilgrim && pMonster()) return '아무에게도 들키지 마라. 모습을 바꿔 사람 틈에 섞여라';
  // 프롤로그 (prologue/ch1.ts, ch3.ts, ch4.ts)
  if (P.story === 'ch1') return '노란 장군으로 맞은편 군대를 쓸어버려라';
  if (P.story === 'ch2') return '사내들에게서 친구를 떼어내라';
  if (P.story === 'ch3') return '철의 기사(교실 앞)에게 말을 걸어 수업을 이어 가라';
  if (P.story === 'ch4chase') return '철의 기사(담임)의 집으로 달아나라. 학교 앞 공터 바로 옆이다';
  if (P.story === 'main' && P.arm && P.arm.hunger >= 60) return `오른팔의 ${P.arm.name}에게 먹을 것을 줘라 (메뉴 → 먹을 것)`;
  if (P.story === 'main') return '스무 살이 되었다. 오른팔의 친구를 먹이며 살아남아라';
  if (P.story === 'ch6') {
    if (P.arm && P.arm.hunger >= 60) return `오른팔의 ${P.arm.name}에게 먹을 것을 줘라 (메뉴 → 먹을 것)`;
    return '움막 앞 버려진 밭을 일궈 버텨라. 해가 바뀌면 스무 살이다';
  }
  if (P.story === 'ch4' && P.registered) return '저녁 7시, 집으로 돌아간다';
  if (P.fugitive) return '동쪽 강둑길 남쪽 끝까지 달아나라';
  if ((P.wantedLevel ?? 0) >= 2) return '동쪽 강둑길 너머로 달아나라 (중범죄 지명수배)';
  if ((P.wantedLevel ?? 0) === 1) return '경비대의 눈을 피해 벌금을 마련하거나 자수하라';
  if (P.jailedUntil > G.mins) return '초소에서 밤을 보낸다';
  const d = dayOf();
  const t = G.mins - d * 1440;
  if (!P.mat && d <= JDAY) return t < 10 * 60 + 40 || d < JDAY ? '10시 40분까지 학교 앞에서 심판을 받아라' : '심판을 받는다';
  if (P.hunger >= 1 || P.home.hunger >= 1) return '먹을 것을 구하라 (장터 상인, 저녁엔 집)';
  const mo = mysteryObjective();
  if (mo) return mo;
  if (P.hiddenMat && !P.revealed) return '집이나 학교에서 수련해 진짜 재질을 찾아라';
  if (P.mat && P.stage < 2) return '2단계를 배울 길을 찾아라 (경비대장에게 묻기)';
  return '등잔주에서 살아남아라';
}
