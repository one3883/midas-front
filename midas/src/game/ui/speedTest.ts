// 폰 시험판(npm run phone)에만 들어가는 속도 재기 단추. 보통 빌드와 개발 서버에는 실리지 않는다 (main.ts).
// 새 그림과 옛 그림을 같은 조건(집 앞, 맑은 한낮, 주민 60명)에서 재어 나란히 보여 준다.

import type Phaser from 'phaser';
import { G } from '../core/state';
import { pass } from '../map/map';
import { P } from '../player/player';
import { manaOn } from '../render/mana';
import { openingOpen } from './opening';

const SECONDS = 10;
const KEY = 'midas-speed-test';
const read = (): Record<string, string> => JSON.parse(localStorage.getItem(KEY) ?? '{}');

/** 주민 60명을 집 앞에 세운다. shift를 번갈아 주면 모두 한 칸씩 오가며 걷는다 */
function gather(shift: number) {
  const people = G.npcs.slice(0, 60);
  let k = 0;
  for (let y = 149; y < 164; y++) for (let x = 171; x < 192 && k < people.length; x += 2) {
    if (!pass(x + shift, y)) continue;
    people[k].x = x + shift;
    people[k++].y = y;
  }
}

export function setupSpeedTest(game: Phaser.Game) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:99999;background:#000c;color:#fff;font:12px/1.5 sans-serif;padding:4px 8px;text-align:center;white-space:pre-line';
  const text = document.createElement('div');
  const go = document.createElement('button'), swap = document.createElement('button');
  for (const b of [go, swap]) b.style.cssText = 'font:14px sans-serif;padding:8px 10px;margin:2px;touch-action:manipulation';
  go.textContent = '속도 재기';
  swap.textContent = manaOn ? '옛 그림 보기' : '새 그림 보기';
  box.append(text, go, swap);
  document.body.append(box);

  const show = (now = '') => {
    const r = read();
    text.textContent = [now || `지금: ${manaOn ? '새 그림' : '옛 그림'}`, ...Object.entries(r).map(([k, v]) => `${k} ${v}`)].join('\n');
  };
  show();
  swap.onclick = () => { location.href = manaOn ? '/?old' : '/?mana'; };

  let start = 0, last = 0;
  let gaps: number[] = [], work: number[] = [];
  let measuring = false;
  game.events.on('prestep', () => {
    start = performance.now();
    if (measuring && last) gaps.push(start - last);
    last = start;
  });
  game.events.on('postrender', () => { if (measuring) work.push(performance.now() - start); });

  go.onclick = async () => {
    if (openingOpen()) { show('오프닝을 넘긴 뒤 눌러 주세요'); return; }
    go.disabled = swap.disabled = true;
    if (G.claraStage === 0) G.claraDay = Infinity; // 집 밖에 서면 첫날 습격 대화가 떠 세계가 멈춘다. 시험판에서는 시작하지 않는다
    P.x = 180; P.y = 154;
    G.mins = Math.floor(G.mins / 1440) * 1440 + 720;
    G.weather = '맑음';
    gather(0);
    show('준비 중…');
    await new Promise((r) => setTimeout(r, 2000)); // 처음 보는 그림을 만드는 시간은 뺀다
    gaps = []; work = []; last = 0; measuring = true;
    for (let i = 0; i < SECONDS * 2; i++) {
      gather(i % 2);
      show(`재는 중… ${SECONDS - Math.floor(i / 2)}`);
      await new Promise((r) => setTimeout(r, 500));
    }
    measuring = false;
    const stopped = G.paused;
    go.disabled = swap.disabled = false;
    if (stopped) { show('대화나 싸움이 열려 재지 못했습니다. 닫고 다시 눌러 주세요'); return; }
    if (gaps.length < 30) { show('화면이 가려져 재지 못했습니다'); return; }
    const total = gaps.reduce((a, b) => a + b, 0);
    const at = (list: number[], q: number) => list.sort((a, b) => a - b)[Math.floor(list.length * q)];
    const line = `초당 ${(1000 * gaps.length / total).toFixed(0)}장 · 느린 장면 ${at(gaps, .99).toFixed(0)}ms · 계산 ${at(work, .5).toFixed(1)}ms`;
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [manaOn ? '새 그림' : '옛 그림']: line }));
    show();
  };
}
