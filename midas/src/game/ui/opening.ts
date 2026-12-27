// 오프닝: 게임을 켜면 가장 먼저 나오는 전체 화면 그림 이야기 (2026-12-25 사용자 결정).
//
// 그림 한 장 + 아래 글을 한 박자씩 보여 주고, 누르면(또는 Enter·스페이스·→) 다음으로 넘어간다. 끝나거나 건너뛰면 검은 화면에
// [게임 시작]·[테스트]·[관전] 버튼이 나온다. 앞의 둘은 5장(코드 6장)을, [관전]은 주인공 없는 마을(ui/watchMode.ts)을 연다 (2026-12-27 사용자 결정).
// 캔버스 위에 덮는 DOM이다(대열 전투 .dd-overlay와 같은 방식). 뒤에서는 게임 그림을 불러오고, 세계는 멈춰 있다(main.ts).
// 그림은 움직이거나 확대하지 않는다 (사용자 결정).
// 글은 사용자가 확정한 것이다. 고칠 때는 먼저 묻는다.

import './opening.css';
import { storyArtUrl, type StoryArt } from './storyArt';

export interface OpeningBeat {
  text: string;
  /** 없으면 검은 화면에 글만 */
  art?: StoryArt;
  /** cold = 색이 차갑게 식는다, flash = 검은 화면이 하늘빛으로 번쩍인다 */
  mood?: 'cold' | 'flash';
}

export const OPENING: OpeningBeat[] = [
  { art: 'intro-river', text: '이 땅에는 마르지 않는 강이 흐른다. 사람들은 그 강을 미다스라 부른다.' },
  { art: 'intro-bead', text: '열다섯이 되면 누구나 그 강물을 굳힌 구슬 하나를 몸에 받는다.\n그 몸이 쇠가 될지, 돌이 될지, 금이 될지는 열아홉 가을에야 안다.' },

  { art: 'intro-market', text: '시장에는 온갖 것으로 굳은 몸이 나온다. 쇠가 된 손, 금이 된 손가락, 미래가 보이는 눈.' },
  { art: 'intro-market', text: '식구를 먹이려고, 더 나은 앞날을 사려고, 더러는 미쳐서 잘라 판 것들이다.' },
  { art: 'intro-market', text: '여기서는 사람이 자원이다.' },

  { art: 'intro-judgment', text: '열아홉 살 가을, 학교 마당에서 머리카락이 우리의 앞날을 갈랐다.' },
  { art: 'intro-judgment', text: '강철이 나온 아이는 기사 후보가 되었다. 돌이 나온 아이는 말없이 집으로 돌아갔다.' },
  { art: 'intro-judgment', text: '나는 금이었다. 누군가 물었다.\n"저 팔 하나면 얼마야?"' },

  { art: 'intro-axe', text: '그날 밤, 아버지가 도끼를 들고 왔다. "팔 하나만 금으로 바꿔라. 자르는 건 내가 하마."' },
  { art: 'intro-axe', text: '어릴 때부터 아버지 말은 거스를 수 없었다.' },
  { text: '나는 오른팔을 바꿨고, 아버지는 잘랐다.' },
  { art: 'intro-cheer', text: '온 집안이 환호했다.' },

  { text: '창문이 깨지고, 클라라가 손을 내밀었다. "이리 와! 빨리!"' },
  // 비행 그림에 맞춰 "뛰었다"를 "날았다"로 바꿨다
  { art: 'intro-flight', text: '우리는 선생님 집으로 날았다. 다들 철의 기사라 부르는 사람이었다.' },
  { art: 'intro-flight', text: '숨겨 줄 어른이라고는 그 사람밖에 떠오르지 않았다.' },

  { art: 'intro-cup', text: '선생님은 따뜻한 물을 내주고 우리를 재웠다.' },
  { art: 'intro-cup', mood: 'cold', text: '눈을 떴을 때는 둘 다 사슬에 묶여 있었다. 그는 인신매매단의 일원이었다.' },
  { text: '"이번에는 온몸을 바꿔라."' },
  { text: '온몸이 금이 되면 죽는다. 나는 처음으로 고개를 저었다.' },

  { mood: 'flash', text: '그러자 그는 클라라에게 두 번째 구슬을 넣었다.' },
  { art: 'intro-beast', text: '구슬을 두 번 받은 몸은 뒤틀려 괴물이 된다. 클라라는 나를 보고도 알아보지 못했다.' },
  { art: 'intro-chains', text: '그는 클라라를 내 잘린 어깨에 사슬로 감았다. "평생 같이 있어라."' },

  { art: 'intro-arm', text: '이제 클라라가 내 오른팔이다. 굶기면 내 목숨을 조여 온다.' },
  { art: 'intro-arm', text: '그래도 클라라다. 반드시 사람으로 되돌릴 것이다.' },

  { text: '무너진 벽 틈으로 달아났다. 마을 밖은 온갖 위험이 도사린다. 멀리 갈 수는 없었다.' },
  { art: 'intro-house', text: '우리는 마을 구석의 버려진 집에 숨어들었다.' },
  { art: 'intro-house', text: '여기서 살아남아, 클라라를 먹여야 한다.' },
];

let showing = false;
/** 오프닝이 떠 있나. 세계를 멈추고(main.ts) 음악을 틀지 않는다(ui/worldMusic.ts) */
export const openingOpen = () => showing;

const FADE_MS = 900;
/** 두 번 눌러 한 박자를 놓치지 않게, 이 시간 안의 다음 누르기는 받지 않는다 */
const TAP_GAP = 250;
/** 마지막 글을 넘기던 손이 막 나온 시작 버튼을 누르지 않게, 이 시간 안의 누르기는 받지 않는다 */
const MENU_GUARD = 350;

/** 어느 버튼으로 시작했나: 게임 시작·테스트(player/creatorMode.ts)·관전(ui/watchMode.ts) */
export type StartKind = 'play' | 'test' | 'watch';
const STARTS: readonly [string, StartKind][] = [['게임 시작', 'play'], ['테스트', 'test'], ['관전', 'watch']];

/**
 * 오프닝을 띄운다. 끝나거나 건너뛰면 시작 버튼 셋을 보이고, 고르면 검은 화면으로 덮은 채 ready(게임 화면 준비)를
 * 기다렸다가 onDone을 부르고, 게임 화면이 드러나게 걷는다. kind = 누른 버튼
 */
export function playOpening(ready: Promise<void>, onDone: (kind: StartKind) => void) {
  showing = true;
  const root = document.createElement('div');
  root.className = 'opening';
  const frame = document.createElement('div');
  frame.className = 'opening-frame';
  const flash = document.createElement('div');
  flash.className = 'opening-flash';
  const caption = document.createElement('p');
  caption.className = 'opening-text';
  const next = document.createElement('span');
  next.className = 'opening-next';
  next.textContent = '▼';
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'opening-skip';
  skip.textContent = '건너뛰기';

  // 그림을 미리 모두 얹어 두고 투명도만 바꾼다. 넘길 때 새로 읽느라 비지 않는다
  const images = new Map<StoryArt, HTMLImageElement>();
  for (const { art } of OPENING) {
    if (!art || images.has(art)) continue;
    const image = document.createElement('img');
    image.src = storyArtUrl(art) ?? '';
    image.alt = '';
    image.draggable = false;
    images.set(art, image);
    frame.append(image);
  }
  const menu = document.createElement('div');
  menu.className = 'opening-menu';
  menu.hidden = true;
  const startButtons = STARTS.map(([label, kind]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      if (performance.now() - menuAt >= MENU_GUARD) void finish(kind);
    });
    return button;
  });
  menu.append(...startButtons);
  root.append(frame, flash, caption, next, skip, menu);
  document.body.append(root);

  let at = -1;
  let ended = false;
  /** 시작 버튼이 나온 때. 아직이면 Infinity */
  let menuAt = Infinity;
  let lastTap = -Infinity;

  function show() {
    const beat = OPENING[at];
    for (const [art, image] of images) {
      const on = art === beat.art;
      image.classList.toggle('on', on);
      if (on) image.classList.toggle('cold', beat.mood === 'cold'); // 사라지는 그림은 색을 그대로 둔 채 흐려진다
    }
    flash.classList.toggle('on', beat.mood === 'flash');
    root.classList.toggle('dark', !beat.art);
    caption.classList.toggle('late', beat.mood === 'flash'); // 번쩍임이 잦아든 뒤에 글이 나온다
    caption.textContent = beat.text;
    // 글이 바뀔 때마다 나타나는 움직임을 처음부터 다시 튼다
    caption.classList.remove('in');
    void caption.offsetWidth;
    caption.classList.add('in');
  }

  function advance() {
    const now = performance.now();
    if (ended || !menu.hidden || now - lastTap < TAP_GAP) return;
    lastTap = now;
    if (++at < OPENING.length) show();
    else showMenu();
  }

  function showMenu() {
    if (!menu.hidden) return;
    menu.hidden = false;
    menuAt = performance.now();
    root.classList.add('choosing');
    startButtons[0].focus({ preventScroll: true });
  }

  async function finish(kind: StartKind) {
    if (ended) return;
    ended = true;
    root.classList.add('closing');
    await Promise.all([ready, new Promise((done) => setTimeout(done, FADE_MS))]);
    window.removeEventListener('keydown', onKey, true);
    showing = false;
    onDone(kind);
    root.classList.add('gone');
    setTimeout(() => root.remove(), FADE_MS);
  }

  // 게임(Phaser)도 창에서 키를 듣는다. 오프닝 동안에는 여기서 끊어 뒤의 게임이 움직이지 않게 한다
  function onKey(e: KeyboardEvent) {
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!menu.hidden) {
      // 버튼의 Enter·스페이스는 브라우저가 처리한다. 넘기느라 누르고 있던 키가 버튼까지 누르지 않게만 막는다
      if (e.repeat && e.key !== 'Tab') e.preventDefault();
      if (e.key.startsWith('Arrow')) {
        const back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
        const now = startButtons.findIndex((b) => b === document.activeElement);
        startButtons[now < 0 ? 0 : (now + (back ? startButtons.length - 1 : 1)) % startButtons.length].focus();
      }
      return;
    }
    if (e.key === 'Escape') showMenu();
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault(); // 건너뛰기 버튼에 초점이 있어도 다음으로 넘긴다
      if (!e.repeat) advance();
    }
  }
  window.addEventListener('keydown', onKey, true);
  root.addEventListener('click', advance);
  skip.addEventListener('click', (e) => {
    e.stopPropagation();
    showMenu();
  });
  advance();
}
