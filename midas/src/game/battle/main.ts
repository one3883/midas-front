// 대치 전투 시험장 진입점 (battle.html). 세계·저장을 불러오지 않는다.
//
//   /battle.html                     숲의 왕 대 남자 주인공(봉 + 오른팔 분사), 기력 70, 17:30
//   /battle.html?hero=heroine        예전 여주인공(칼)
//   /battle.html?stamina=25          지친 몸으로 (밭일을 하고 올라온 날)
//   /battle.html?seed=7&time=18:10&weather=rain
//   /battle.html?cast                 전투 출연진(마을 사람 대기 그림) 한눈에 보기
//   /battle.html?hero=knight-f-01     그 출연진이 주인공 자리에서 싸운다
//   /battle.html?ally=guard-f-01      그 출연진이 2번 칸 동료로 함께 싸운다 (플레이어가 직접 고른다)
//   /battle.html?ally=dolphin         물속 싸움의 돌고래가 2번 칸 동료로 선다
//   /battle.html?ally=clara           클라라가 2번 칸 동료로 선다
//   /battle.html?ally=classmate       클라라의 반 친구가 2번 칸 동료로 선다
//   /battle.html?foe=bear            곰과 싸운다 (foe=bandit 도적, 생략하면 숲의 왕)
//   /battle.html?foe=twisted&mat=냉기&part=왼팔
//   /battle.html?foeCast=guard-f-01&pack=farmer-m-01   출연진 그림을 뒤집어 사람 적과 싸운다
//   /battle.html?foe=bandit&pack=bandit,wandBandit   적 무리: 1번 도적 뒤에 2·3번 칸 적이 선다 (다키스트 던전식)
//   /battle.html?bg=plaza            배경 그림 (art/combat/bg/bg-plaza). 마을 성 안 싸움이 쓰는 그림
import './battle-page.css';
import './battle.css';
import { mountLineup } from './lineup';
import { mountBattle } from './view';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => {
  const v = Number(q.get(k));
  return q.has(k) && Number.isFinite(v) ? v : d;
};
const time = q.get('time')?.match(/^(\d{1,2}):(\d{2})$/);
const weather = q.get('weather');

const root = document.getElementById('battle-root')!;
if (q.has('cast')) mountLineup(root);
else mountBattle(root, {
  seed: num('seed', Math.floor(Date.now() % 100000)),
  stamina: num('stamina', 70),
  clock: time ? Number(time[1]) * 60 + Number(time[2]) : 17 * 60 + 30,
  weather: weather === 'rain' || weather === 'snow' ? weather : 'clear',
  heroCast: q.get('hero') ?? undefined,
  allyCast: q.get('ally') ?? undefined,
  foe: q.get('foe') ?? undefined,
  foeCast: q.get('foeCast') ?? undefined,
  pack: q.get('pack')?.split(',').filter(Boolean).slice(0, 3),
  backdrop: q.get('bg') ?? undefined,
  twisted: { material: q.get('mat') ?? undefined, part: q.get('part') ?? undefined, named: q.has('named') },
});
