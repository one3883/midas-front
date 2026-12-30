// 대열 전투 시험판 진입점 (battle-dd.html). 세계·저장을 불러오지 않는다.
//   /battle-dd.html           무작위 판
//   /battle-dd.html?seed=7    같은 판 다시 하기
//   /battle-dd.html?bg=plaza  배경 그림 바꾸기. 없으면 간 곳에 맞는 배경 (art/combat/bg/bg-<이름>)
//   /battle-dd.html?night=1&torch=1  밤 화면 보기 (0 낮 ~ 1 밤, 횃불)
import './page.css';
import './battle-dd.css';
import { mountBattle } from './view';

const q = new URLSearchParams(location.search);
const seed = Number(q.get('seed'));
mountBattle(document.getElementById('dd-root')!, { seed: q.has('seed') && Number.isFinite(seed) ? seed : undefined, backdrop: q.get('bg'), night: Number(q.get('night')) || 0, torch: q.has('torch') });
