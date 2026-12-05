// 게임 진입점. index.html이 이 파일을 불러온다.
//
// ※ 시작 순서가 중요하다. 씨앗 난수(rnd)를 쓰는 순서가 바뀌면 지도·이름·성향이 달라진다.
//   1) 지도: map.ts를 import하는 순간 만들어진다 (+ 밭 작물 traces.ts, 가구 furniture.ts)
//   2) 마을 사람: initPeople()
//   3) 플레이어: initPlayer() — 이름을 마을 사람 다음에 뽑는다
//   4) 겉모습, 처음 할 일, 입력 연결, 첫 기록
//   5) 글꼴과 UI 그림을 다 불러온 뒤 화면을 그리기 시작한다 (매 프레임 render)

import Phaser from 'phaser';
import './style.css';
import './map/map';
import './map/traces';
import './map/furniture';
import { hourOf } from './core/time';
import { G } from './core/state';
import { initPlayer, P } from './player/player';
import { BASE_W, BASE_H, resize } from './render/screen';
import { createStage } from './render/stage';
import { clockFrame, startClock } from './clock';
import { loadUiAssets } from './ui/assets';
import { choose, dialogOpen, say } from './ui/choice';
import { die } from './ui/endings';
import { loadFonts } from './ui/text';
import { keyWalk, setupInput } from './ui/input';
import { joyWalk } from './ui/joystick';
import { deathHook, dress, initPeople } from './units/people';
import { dropCorpse } from './map/corpses';
import { plan } from './units/schedule';
import { CB, startCombat } from './combat/combat';
import { attackCommand, move } from './player/actions';
import { render } from './render/render';
import { loadWorldAssets } from './render/world';
import { sixleg, wandBandit } from './units/foes';
import { testScript } from './combat/scriptTest';
import { chapter1, flashbackSeen } from './prologue/ch1';
import { chapter3, judgmentMorning, skipChapter3 } from './prologue/ch3';
import { setupPrologue } from './prologue/ch4';
import { chapter5 } from './prologue/ch5';
import { stepWorld } from './world';
import { PlazaWalk } from './map/PlazaWalk';

initPeople();
initPlayer();
for (const n of G.npcs) dress(n);


// 모두 지금 시각의 일과로 시작
for (const n of G.npcs) {
  n.plan = plan(n, hourOf());
  n.key = n.plan.key ?? null;
  n.label = n.plan.label;
}

// 시작 방식: 프롤로그(1장부터) / 자유 시작(무작위 심판)
// 1·2장 회상을 한 번 본 뒤(개발 서버에선 늘)에는 3장부터, 심판 날부터 시작할 수도 있다
// 심판 날 아침 글은 prologue/ch3.ts judgmentMorning
const canSkip = flashbackSeen() || import.meta.env.DEV;
const plazaWalk = new URLSearchParams(location.search).get('map') === 'plaza';
if (!plazaWalk) choose('어떻게 시작할까?', [
  {
    label: '새 광장마을 둘러보기',
    fn: () => { location.search = '?map=plaza'; },
  },
  {
    label: '프롤로그: 금빛 팔',
    fn: () => {
      setupPrologue();
      chapter1(() => chapter3(judgmentMorning));
    },
  },
  ...(canSkip
    ? [
        {
          label: '프롤로그 (1·2장 회상 건너뛰고 3장 학교부터)',
          fn: () => {
            setupPrologue();
            chapter3(judgmentMorning);
          },
        },
        {
          label: '프롤로그 (수업까지 건너뛰고 심판 날부터)',
          fn: () => {
            setupPrologue();
            skipChapter3();
            judgmentMorning();
          },
        },
      ]
    : []),
  {
    label: '자유 시작 (심판 결과가 무작위)',
    fn: () => {
      P.story = 'free';
      judgmentMorning();
    },
  },
], '나레이션');

// 사람이 죽으면 그 자리에 시체가 남는다 (units/people.ts npcDie → map/corpses.ts)
deathHook.drop = dropCorpse;

// 화면: 글꼴과 UI 그림을 불러온 뒤 매 프레임 그린다
await Promise.all([loadFonts(), loadUiAssets(), loadWorldAssets()]);
function update() {
  // 멈춤(G.paused)은 대화창이 열렸거나 전투 중일 때뿐이다. 둘 다 아닌데 멈춰 있으면(이벤트를 놓쳐 남은 경우) 푼다.
  // 이게 남아 있으면 전투 밖에서만 조이스틱·누르기로 걷지 못한다
  if (G.paused && !dialogOpen() && !CB) G.paused = false;
  // 걸음은 그리기 바로 앞에서 정한다 (clock.ts clockFrame 설명)
  keyWalk();
  joyWalk();
  clockFrame();
  render();
}

new Phaser.Game({
  type: Phaser.AUTO, width: BASE_W, height: BASE_H,
  scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER, expandParent: false },
  pixelArt: true, backgroundColor: '#000000', audio: { noAudio: true },
  input: { activePointers: 3 }, fps: { target: 60, limit: matchMedia('(pointer: coarse)').matches ? 30 : 60 },
  scene: plazaWalk ? PlazaWalk : {
    key: '등잔주',
    create(this: Phaser.Scene) {
      this.game.canvas.id = 'screen';
      this.game.canvas.setAttribute('aria-label', '등잔주');
      resize(this.scale);
      createStage(this);
      setupInput(this);
      startClock();
      render();
    },
    update,
  },
});

// 개발 서버(npm run dev)에서만: 브라우저 콘솔에서 window.__midas로 상태를 보고 장면을 만들 수 있다
if (import.meta.env.DEV) {
  Object.assign(window, {
    __midas: { G, player: () => P, combat: () => CB, startCombat, testScript, chapter5, move, attackCommand, sixleg, wandBandit, stepWorld, render, choose, say, die },
  });
}
