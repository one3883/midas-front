// 게임 진입점. index.html이 이 파일을 불러온다.
//
// ※ 시작 순서가 중요하다. 씨앗 난수(rnd)를 쓰는 순서가 바뀌면 지도·이름·성향이 달라진다.
//   1) 지도: map.ts를 import하는 순간 만들어진다 (+ 밭 작물 traces.ts, 가구 furniture.ts)
//   2) 마을 사람: initPeople()
//   3) 플레이어: initPlayer() — 이름을 마을 사람 다음에 뽑는다
//   4) 겉모습, 처음 할 일, 입력 연결, 첫 기록
//   5) 글꼴과 UI 그림을 다 불러온 뒤 화면을 그리기 시작한다 (매 프레임 render)

import './style.css';
import './map/map';
import './map/traces';
import './map/furniture';
import { hourOf } from './core/time';
import { G } from './core/state';
import { initPlayer, P } from './player/player';
import { resize } from './render/screen';
import { loadUiAssets } from './ui/assets';
import { choose, say } from './ui/choice';
import { die } from './ui/endings';
import { loadFonts } from './ui/text';
import { setupInput } from './ui/input';
import { log } from './ui/log';
import { dress, initPeople } from './units/people';
import { plan } from './units/schedule';
import { CB, startCombat } from './combat/combat';
import { attackCommand, move } from './player/actions';
import { render } from './render/render';
import { loadWorldAssets } from './render/world';
import { sixleg, wandBandit } from './units/foes';
import { stepWorld } from './world';

initPeople();
initPlayer();
for (const n of G.npcs) dress(n);

setupInput();

// 모두 지금 시각의 일과로 시작
for (const n of G.npcs) {
  n.plan = plan(n, hourOf());
  n.key = n.plan.key ?? null;
  n.label = n.plan.label;
}

log(`너는 ${P.name}, 열아홉 살. 등잔주 흙벽돌 집에서 눈을 뜬다. 오늘은 심판 날이다.`);
log('열다섯 살에 미다스를 맞고 4년 동안 손끝 감각만 익혔다. 오늘 처음으로 머리카락 한 올을 바꾼다. 8시까지 학교 앞으로 가자. 너는 맨 마지막 차례다.');
log('지난겨울, 등잔주의 하나뿐인 기둥이 자기 집에서 칼에 찔려 죽었다. 깔아둔 흙은 남았지만 더는 늘지 않는다. 범인은 아직 잡히지 않았다.');
log('사람을 누르면 지금 하는 일이, 머리 위 그림으로도 보인다. 밤의 황무지엔 들개가 내려온다.');
say(P, `나는 ${P.name}, 열아홉 살. 오늘은 심판 날이다. 4년 동안 손끝 감각만 익혔다. 오늘 처음으로 머리카락 한 올을 바꾼다. 기둥 어르신이 죽은 뒤 첫 심판이라, 주 사람이 다 학교 앞에 모일 거다. 다음 기둥이 나오기를 바라면서. 나는 맨 마지막 차례다.`);
say('조작', '왼쪽 아래 조이스틱을 끌거나, 빈 땅을 누르면 걸어간다. 사람을 누르면 고르고, 아래 버튼으로 말을 걸거나 공격한다. 메뉴에 변환·저장·기록·조이스틱 끄기가 있다. 빨간 점은 적대, 노란 점은 경계하는 것이 바라보는 쪽이다.');

// 화면: 글꼴과 UI 그림을 불러온 뒤 매 프레임 그린다
resize();
await Promise.all([loadFonts(), loadUiAssets(), loadWorldAssets()]);
const loop = () => {
  render();
  requestAnimationFrame(loop);
};
loop();

// 개발 서버(npm run dev)에서만: 브라우저 콘솔에서 window.__midas로 상태를 보고 장면을 만들 수 있다
if (import.meta.env.DEV) {
  Object.assign(window, {
    __midas: { G, player: () => P, combat: () => CB, startCombat, move, attackCommand, sixleg, wandBandit, stepWorld, render, choose, say, die },
  });
}
