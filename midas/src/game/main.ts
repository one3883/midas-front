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
import { dressUi, loadUiAssets } from './ui/assets';
import { setupBackgroundMusic } from './ui/music';
import { openingOpen, playOpening } from './ui/opening';
import { startWatching, watchPace } from './ui/watchMode';
import { worldMusicTrack } from './ui/worldMusic';
import { choose, dialogOpen, say } from './ui/choice';
import { storeOpen } from './ui/storePanel';
import { enterCreatorMode, enterTestMode } from './player/creatorMode';
import { furnaceOpen } from './ui/furnacePanel';
import { limbShopOpen } from './ui/limbShop';
import { panel } from './ui/panels';
import { fishingMinigameOpen, tickFishing } from './player/fishingMini';
import { die } from './ui/endings';
import { dressFonts, loadFonts } from './ui/text';
import { warmType } from './battle-dd/type';
import { autoWalkTick, keyWalk, setupInput } from './ui/input';
import { farmWorkTick } from './player/farming';
import { gatherWorkTick } from './player/gathering';
import { sleepRunTick } from './player/sleepRun';
import { joyWalk } from './ui/joystick';
import { initIcons } from './render/sprites';
import { CB, startCombat } from './combat/combat';
import { duelOpen } from './combat/duel';
import { fightWatchOpen, fightWatchTick } from './ui/fightWatch';
import { attackCommand, move } from './player/actions';
import { moveHint, render, snapMotion } from './render/render';
import { movementView } from './units/npcAI';
import { loadWorldAssets } from './render/world';
import { loadMana, manaArt, manaOn } from './render/mana';
import { sixleg, wandBandit } from './units/foes';
import { testScript } from './combat/scriptTest';
import { chapter2 } from './prologue/ch1';
import { chapter3, judgmentMorning, skipChapter3 } from './prologue/ch3';
import { setupPrologue } from './prologue/ch4';
import { chapter5 } from './prologue/ch5';
import { startChapter6 } from './prologue/ch6';
import { startTutorial } from './prologue/tutorial';
import { stepWorld } from './world';

initScreen();
initIcons();
movementView.step = (n, duration) => {
  const now = performance.now();
  moveHint(n, now, now + duration / watchPace());
};
movementView.jump = snapMotion;
initVillage();
setupBackgroundMusic(worldMusicTrack);

// 새 게임은 늘 오프닝 → [게임 시작]·[테스트] 버튼 → 5장(코드 6장)이다. [관전]은 주인공 없는 마을을 연다(ui/watchMode.ts) (1~4장·자유 시작 입구는 2026-12-25에 없앴고, 버튼 둘은 2026-12-27에 넣었다. 모두 사용자 결정).
// 옛 1~4장 코드는 남아 있고, 개발 서버의 콘솔에서 __midas.oldPrologue로 연다.
// 제작자 모드는 주소 끝에 ?creator를 붙여 켠다
if (new URLSearchParams(location.search).has('creator')) enterCreatorMode();
let stageReady = () => {};
playOpening(new Promise<void>((done) => { stageReady = done; }), (kind) => {
  G.gameSeed = 1 + Math.floor(Math.random() * 1_000_000);
  if (kind === 'watch') return startWatching();
  startChapter6();
  if (kind === 'test') enterTestMode();
  startTutorial();
});

// 화면: 글꼴과 UI 그림을 불러온 뒤 매 프레임 그린다
await Promise.all([loadFonts(), loadUiAssets(), loadWorldAssets(), loadMana()]);
warmType();
if (manaOn) {
  dressUi(manaArt('ui'), manaArt('icons'));
  dressFonts(manaArt('font'));
}
function update() {
  try {
    // 멈춤(G.paused)은 대화창·잡화점 진열대·전투·싸움 구경·낚시 미니게임이 열렸을 때뿐이다. 모두 아닌데 멈춰 있으면(이벤트를 놓쳐 남은 경우) 푼다.
    // 이게 남아 있으면 전투 밖에서만 조이스틱·누르기로 걷지 못한다
    // 오프닝이 떠 있는 동안에는 세계를 멈춰 둔다
    if (openingOpen()) G.paused = true;
    else if (G.paused && !dialogOpen() && !CB && !duelOpen() && !fightWatchOpen() && !storeOpen() && !limbShopOpen() && !furnaceOpen() && !fishingMinigameOpen()) G.paused = false;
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
    fightWatchTick(); // 토벌대의 싸움 자리에 들어섰으면 구경을 연다 (ui/fightWatch.ts)
    render();
  } catch (err) {
    console.error('[midas update error]', err);
  }
}

const game = new Phaser.Game({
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
      stageReady();
    },
    update,
  },
});

// 폰 시험판(npm run phone)에서만: 속도 재기 단추
if (import.meta.env.MODE === 'phone') void import('./ui/speedTest').then((m) => m.setupSpeedTest(game));

// 개발 서버(npm run dev)에서만: 브라우저 콘솔에서 window.__midas로 상태를 보고 장면을 만들 수 있다
if (import.meta.env.DEV) {
  Object.assign(window, {
    __midas: { G, panel, player: () => P, combat: () => CB, startCombat, testScript, chapter5, move, attackCommand, sixleg, wandBandit, stepWorld, render, choose, say, die,
      oldPrologue: {
        flashback: () => { setupPrologue(); chapter2(chapter3); },
        school: () => { setupPrologue(); chapter3(); },
        judgment: () => { setupPrologue(); skipChapter3(); judgmentMorning(); },
        free: () => { P.story = 'free'; judgmentMorning(); },
      } },
  });
}
