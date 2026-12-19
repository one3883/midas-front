// 게임 진입점. index.html이 이 파일을 불러온다.
//
// ※ 시작 순서가 중요하다. 씨앗 난수(rnd)를 쓰는 순서가 바뀌면 지도·이름·성향이 달라진다.
//   1) 지도: map.ts를 import하는 순간 만들어진다 (+ 밭 작물 traces.ts, 가구 furniture.ts)
//   2) 마을 사람: initPeople()
//   3) 플레이어: initPlayer() — 이름을 마을 사람 다음에 뽑는다
//   4) 겉모습, 처음 할 일, 입력 연결, 첫 기록
//   5) 글꼴과 UI 그림을 다 불러온 뒤 화면을 그리기 시작한다 (매 프레임 render)

import { initVillage } from './initVillage';
import { P } from './player/player';
import Phaser from 'phaser';
import './style.css';
import { G } from './core/state';
import { BASE_W, BASE_H, initScreen, resize } from './render/screen';
import { createStage, preloadTown } from './render/stage';
import { clockFrame, startClock } from './clock';
import { loadUiAssets } from './ui/assets';
import { setupBackgroundMusic } from './ui/music';
import { worldMusicTrack } from './ui/worldMusic';
import { choose, dialogOpen, say } from './ui/choice';
import { storeOpen } from './ui/storePanel';
import { creatorOn, enterCreatorMode } from './player/creatorMode';
import { furnaceOpen } from './ui/furnacePanel';
import { limbShopOpen } from './ui/limbShop';
import { panel } from './ui/panels';
import { fishingMinigameOpen, tickFishing } from './player/fishingMini';
import { die } from './ui/endings';
import { loadFonts } from './ui/text';
import { autoWalkTick, keyWalk, setupInput } from './ui/input';
import { farmWorkTick } from './player/farming';
import { gatherWorkTick } from './player/gathering';
import { sleepRunTick } from './player/sleepRun';
import { joyWalk } from './ui/joystick';
import { initIcons } from './render/sprites';
import { CB, startCombat } from './combat/combat';
import { duelOpen } from './combat/duel';
import { attackCommand, move } from './player/actions';
import { moveHint, render } from './render/render';
import { movementView } from './units/npcAI';
import { loadWorldAssets } from './render/world';
import { sixleg, wandBandit } from './units/foes';
import { testScript } from './combat/scriptTest';
import { chapter2, flashbackSeen } from './prologue/ch1';
import { chapter3, judgmentMorning, skipChapter3 } from './prologue/ch3';
import { setupPrologue } from './prologue/ch4';
import { chapter5 } from './prologue/ch5';
import { startChapter6 } from './prologue/ch6';
import { stepWorld } from './world';

initScreen();
initIcons();
movementView.step = (n, duration) => {
  const now = performance.now();
  moveHint(n, now, now + duration);
};
initVillage();
setupBackgroundMusic(worldMusicTrack);

// 시작 방식: 프롤로그(화면 1장 골목부터) / 자유 시작(무작위 심판). 화면 장 번호는 코드 번호(파일·P.story)보다 하나 작다
// 1장(전쟁터의 노란 장군)은 2026-12-15 사용자 결정으로 흐름에서 뺐다. 코드(prologue/ch1.ts chapter1)는 남겨 두었다
// 회상(화면 1장, 코드 ch2)을 한 번 본 뒤(개발 서버에선 늘)에는 학교(화면 2장)부터, 심판 날부터 시작할 수도 있다
// 심판 날 아침 글은 prologue/ch3.ts judgmentMorning
const canSkip = flashbackSeen() || import.meta.env.DEV;
choose('어떻게 시작할까?', [
  {
    label: '프롤로그: 금빛 팔',
    fn: () => {
      setupPrologue();
      chapter2(chapter3);
    },
  },
  {
    label: '프롤로그 (학교·심판 건너뛰고 5장 농사부터)',
    fn: startChapter6,
  },
  ...(canSkip
    ? [
        {
          label: '프롤로그 (1장 회상 건너뛰고 2장 학교부터)',
          fn: () => {
            setupPrologue();
            chapter3();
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
], '나레이션', undefined, () => (creatorOn()
  ? { label: '제작자 모드 켜짐', disabled: true, fn: () => {} }
  : { label: '제작자 모드', fn: enterCreatorMode }));


// 화면: 글꼴과 UI 그림을 불러온 뒤 매 프레임 그린다
await Promise.all([loadFonts(), loadUiAssets(), loadWorldAssets()]);
function update() {
  try {
    // 멈춤(G.paused)은 대화창·잡화점 진열대·전투·낚시 미니게임이 열렸을 때뿐이다. 모두 아닌데 멈춰 있으면(이벤트를 놓쳐 남은 경우) 푼다.
    // 이게 남아 있으면 전투 밖에서만 조이스틱·누르기로 걷지 못한다
    if (G.paused && !dialogOpen() && !CB && !duelOpen() && !storeOpen() && !limbShopOpen() && !furnaceOpen() && !fishingMinigameOpen()) G.paused = false;
    // 잠자는 중: 이 프레임에 밤을 조금 흘리고 그리기만 한다 (걷기·시계는 쉰다. player/sleepRun.ts)
    if (sleepRunTick()) {
      render();
      return;
    }
    tickFishing();
    farmWorkTick(); // 0.5초 밭일 동작이 끝났으면 결과를 낸다 (player/farming.ts)
    gatherWorkTick(); // 0.5초 도끼질·곡괭이질이 끝났으면 친다 (player/gathering.ts)
    // 걸음은 그리기 바로 앞에서 정한다 (clock.ts clockFrame 설명)
    keyWalk();
    joyWalk();
    autoWalkTick();
    clockFrame();
    render();
  } catch (err) {
    console.error('[midas update error]', err);
  }
}

new Phaser.Game({
  type: Phaser.AUTO, width: BASE_W, height: BASE_H,
  scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER, expandParent: false },
  pixelArt: true, backgroundColor: '#000000', audio: { noAudio: true },
  input: { activePointers: 3 }, fps: { target: 60, limit: matchMedia('(pointer: coarse)').matches ? 30 : 60 },
  scene: {
    key: '등잔주',
    preload(this: Phaser.Scene) { preloadTown(this); },
    create(this: Phaser.Scene) {
      this.game.canvas.id = 'screen';
      this.game.canvas.setAttribute('aria-label', '엠버리');
      resize(this.scale);
      createStage(this, Phaser.BlendModes);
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
    __midas: { G, panel, player: () => P, combat: () => CB, startCombat, testScript, chapter5, move, attackCommand, sixleg, wandBandit, stepWorld, render, choose, say, die },
  });
}
