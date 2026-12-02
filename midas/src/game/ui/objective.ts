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
  if (CB) return '살아남아라';
  if (P.nameless) return P.feeder ? `${J(P.feeder.name, '을', '를')} 찾아가 옛 이름을 들을지 정하라` : '무리 곁에서 오늘을 버텨라';
  if (P.pilgrim && pMonster()) return '아무에게도 들키지 마라. 모습을 바꿔 사람 틈에 섞여라';
  if (P.fugitive) return '동쪽 강둑길 남쪽 끝까지 달아나라';
  if (P.registered) return '내일 아침 마차를 따를지, 밤에 도망칠지 정하라';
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
