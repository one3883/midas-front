// 대치 전투 시험장 진입점 (battle.html). 세계·저장을 불러오지 않는다.
//
//   /battle.html                     숲의 왕 대 주인공, 기력 70, 17:30
//   /battle.html?stamina=25          지친 몸으로 (밭일을 하고 올라온 날)
//   /battle.html?seed=7&time=18:10&weather=rain
//   /battle.html?cast                 전투 출연진(마을 사람 대기 그림) 한눈에 보기
//   /battle.html?hero=knight-f-01     그 출연진이 주인공 자리에서 싸운다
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
});
