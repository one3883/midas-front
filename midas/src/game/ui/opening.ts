// 오프닝: 게임을 켜면 가장 먼저 나오는 전체 화면 그림 이야기 (2026-12-25 사용자 결정).
//
// 그림 한 장 + 아래 글을 한 박자씩 보여 주고, 누르면(또는 Enter·스페이스·→) 다음으로 넘어간다. 끝나거나 건너뛰면 5장(코드 6장)이 바로 시작된다.
// 캔버스 위에 덮는 DOM이다(대열 전투 .dd-overlay와 같은 방식). 뒤에서는 게임 그림을 불러오고, 세계는 멈춰 있다(main.ts).
// 글은 사용자가 확정한 것이다. 고칠 때는 먼저 묻는다.

import './opening.css';
import { storyArtUrl, type StoryArt } from './storyArt';

export interface OpeningBeat {
  text: string;
  /** 없으면 검은 화면에 글만 */
  art?: StoryArt;
  /** 천천히 다가갈 자리 (그림의 왼쪽 위가 0,0 · 오른쪽 아래가 1,1)와 배율. 없으면 아주 조금만 커진다 */
  focus?: { x: number; y: number; zoom: number };
  /** cold = 색이 차갑게 식는다, flash = 검은 화면이 하늘빛으로 번쩍인다 */
  mood?: 'cold' | 'flash';
}

export const OPENING: OpeningBeat[] = [
  { art: 'intro-river', text: '이 땅에는 마르지 않는 강이 흐른다. 사람들은 그 강을 미다스라 부른다.' },
  { art: 'intro-bead', text: '열다섯이 되면 누구나 그 강물을 굳힌 구슬 하나를 몸에 받는다.\n그 몸이 쇠가 될지, 돌이 될지, 금이 될지는 열아홉 가을에야 안다.' },

  { art: 'intro-market', text: '시장에는 온갖 것으로 굳은 몸이 나온다. 쇠가 된 손, 금이 된 손가락, 미래가 보이는 눈.' },
  { art: 'intro-market', text: '식구를 먹이려고, 더 나은 앞날을 사려고, 더러는 미쳐서 잘라 판 것들이다.' },
  { art: 'intro-market', focus: { x: 0.15, y: 0.72, zoom: 1.7 }, text: '여기서는 사람이 자원이다.' },

  { art: 'intro-judgment', text: '열아홉 살 가을, 학교 마당에서 머리카락이 우리의 앞날을 갈랐다.' },
  { art: 'intro-judgment', text: '강철이 나온 아이는 기사 후보가 되었다. 돌이 나온 아이는 말없이 집으로 돌아갔다.' },
  { art: 'intro-judgment', focus: { x: 0.55, y: 0.25, zoom: 1.6 }, text: '나는 금이었다. 누군가 물었다.\n"저 팔 하나면 얼마야?"' },

  { art: 'intro-axe', text: '그날 밤, 아버지가 도끼를 들고 왔다. "팔 하나만 금으로 바꿔라. 자르는 건 내가 하마."' },
  { art: 'intro-axe', focus: { x: 0.4, y: 0.65, zoom: 1.5 }, text: '어릴 때부터 아버지 말은 거스를 수 없었다.' },
  { text: '나는 오른팔을 바꿨고, 아버지는 잘랐다.' },
  { art: 'intro-cheer', text: '온 집안이 환호했다.' },

  { text: '창문이 깨지고, 클라라가 손을 내밀었다. "이리 와! 빨리!"' },
  // 비행 그림에 맞춰 "뛰었다"를 "날았다"로 바꿨다
  { art: 'intro-flight', text: '우리는 선생님 집으로 날았다. 다들 철의 기사라 부르는 사람이었다.' },
  { art: 'intro-flight', focus: { x: 0.16, y: 0.9, zoom: 1.9 }, text: '숨겨 줄 어른이라고는 그 사람밖에 떠오르지 않았다.' },

  { art: 'intro-cup', text: '선생님은 따뜻한 물을 내주고 우리를 재웠다.' },
  { art: 'intro-cup', focus: { x: 0.93, y: 0.16, zoom: 2.2 }, mood: 'cold', text: '눈을 떴을 때는 둘 다 사슬에 묶여 있었다. 그는 인신매매단의 일원이었다.' },
  { text: '"이번에는 온몸을 바꿔라."' },
  { text: '온몸이 금이 되면 죽는다. 나는 처음으로 고개를 저었다.' },

  { mood: 'flash', text: '그러자 그는 클라라에게 두 번째 구슬을 넣었다.' },
  { art: 'intro-beast', text: '구슬을 두 번 받은 몸은 뒤틀려 괴물이 된다. 클라라는 나를 보고도 알아보지 못했다.' },
  { art: 'intro-chains', text: '그는 클라라를 내 잘린 어깨에 사슬로 감았다. "평생 같이 있어라."' },

  { art: 'intro-arm', text: '이제 클라라가 내 오른팔이다. 굶기면 내 목숨을 조여 온다.' },
  { art: 'intro-arm', focus: { x: 0.78, y: 0.56, zoom: 1.8 }, text: '그래도 클라라다. 반드시 사람으로 되돌릴 것이다.' },

  { text: '무너진 벽 틈으로 달아났다. 마을 밖은 온갖 위험이 도사린다. 멀리 갈 수는 없었다.' },
  { art: 'intro-house', text: '우리는 마을 구석의 버려진 집에 숨어들었다.' },
  { art: 'intro-house', focus: { x: 0.62, y: 0.6, zoom: 1.6 }, text: '여기서 살아남아, 클라라를 먹여야 한다.' },
];

/** 다가갈 자리가 화면 가운데에 오게 미는 양. 그림 가장자리 밖이 보이지 않을 만큼만 민다 */
export function focusTransform(focus?: OpeningBeat['focus']): string {
  if (!focus) return 'translate(0%, 0%) scale(1.05)';
  const edge = (focus.zoom - 1) / 2;
  const shift = (at: number) => (Math.max(-edge, Math.min(edge, (0.5 - at) * focus.zoom)) * 100).toFixed(2);
  return `translate(${shift(focus.x)}%, ${shift(focus.y)}%) scale(${focus.zoom})`;
}

let showing = false;
/** 오프닝이 떠 있나. 세계를 멈추고(main.ts) 음악을 틀지 않는다(ui/worldMusic.ts) */
export const openingOpen = () => showing;

const FADE_MS = 900;
/** 두 번 눌러 한 박자를 놓치지 않게, 이 시간 안의 다음 누르기는 받지 않는다 */
const TAP_GAP = 250;

/**
 * 오프닝을 띄운다. 끝나거나 건너뛰면 검은 화면으로 덮은 채 ready(게임 화면 준비)를 기다렸다가
 * onDone을 부르고, 게임 화면이 드러나게 걷는다.
 */
export function playOpening(ready: Promise<void>, onDone: () => void) {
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
  root.append(frame, flash, caption, next, skip);
  document.body.append(root);

  let at = -1;
  let ended = false;
  let lastTap = -Infinity;

  function show() {
    const beat = OPENING[at];
    for (const [art, image] of images) {
      const on = art === beat.art;
      image.classList.toggle('on', on);
      if (!on) continue; // 사라지는 그림은 있던 자리에서 흐려진다
      image.classList.toggle('cold', beat.mood === 'cold');
      image.classList.toggle('near', !!beat.focus);
      image.style.transform = focusTransform(beat.focus);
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
    if (ended || now - lastTap < TAP_GAP) return;
    lastTap = now;
    if (++at < OPENING.length) show();
    else void finish();
  }

  async function finish() {
    if (ended) return;
    ended = true;
    root.classList.add('closing');
    await Promise.all([ready, new Promise((done) => setTimeout(done, FADE_MS))]);
    window.removeEventListener('keydown', onKey, true);
    showing = false;
    onDone();
    root.classList.add('gone');
    setTimeout(() => root.remove(), FADE_MS);
  }

  // 게임(Phaser)도 창에서 키를 듣는다. 오프닝 동안에는 여기서 끊어 뒤의 게임이 움직이지 않게 한다
  function onKey(e: KeyboardEvent) {
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') void finish();
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault(); // 건너뛰기 버튼에 초점이 있어도 다음으로 넘긴다
      if (!e.repeat) advance();
    }
  }
  window.addEventListener('keydown', onKey, true);
  root.addEventListener('click', advance);
  skip.addEventListener('click', (e) => {
    e.stopPropagation();
    void finish();
  });
  advance();
}
