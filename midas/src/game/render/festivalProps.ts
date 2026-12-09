// 축제 날 광장에 서는 천막과 심사대 (village/festival.ts가 축제 시간을 정한다).
// 지도 그림(tmx)을 바꾸지 않고 축제 시간에만 그 위에 덧그린다. 막지 않는 장식이라 사람이 지나다닐 수 있다.

import { G } from '../core/state';
import { dayOf } from '../core/time';
import { festivalSpot } from '../map/map';
import { type FestSeason, festivalNow } from '../village/festival';
import { cam } from './screen';
import { stage } from './stage';
import { canvas } from './world';

/** 계절마다 천막 줄무늬 색 */
const STRIPE: Record<FestSeason, [string, string]> = {
  봄: ['#f2c6d8', '#f7f1e3'],
  여름: ['#5aa6d6', '#f7f1e3'],
  가을: ['#c8642c', '#f0c75a'],
  겨울: ['#8a3a3a', '#e8e0cf'],
};

const cache = new Map<string, HTMLCanvasElement>();

/** 3칸 × 3칸 천막 (24×24 픽셀): 줄무늬 지붕, 기둥 둘, 그늘진 안쪽 */
function tentImg(season: FestSeason): HTMLCanvasElement {
  const key = 'tent' + season;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, g] = canvas(24, 24);
  const [a, b] = STRIPE[season];
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(2, 21, 21, 3); // 그림자
  g.fillStyle = '#3a2a22';
  g.fillRect(3, 10, 2, 13); // 기둥
  g.fillRect(19, 10, 2, 13);
  g.fillStyle = '#2b2026';
  g.fillRect(5, 12, 14, 10); // 안쪽 그늘
  for (let y = 0; y < 11; y++) {
    const half = Math.min(12, 3 + y);
    for (let x = 12 - half; x < 12 + half; x++) {
      g.fillStyle = Math.floor(x / 3) % 2 ? a : b;
      g.fillRect(x, y + 1, 1, 1);
    }
  }
  g.fillStyle = a; // 처마 물결
  for (let x = 0; x < 24; x += 3) g.fillRect(x, 12, 2, 2);
  g.fillStyle = '#2b1d16'; // 꼭대기 깃대
  g.fillRect(11, 0, 2, 2);
  cache.set(key, c);
  return c;
}

/** 3칸 × 2칸 심사대 (24×16 픽셀): 천을 덮은 긴 탁자와 그 위의 물건 */
function tableImg(season: FestSeason): HTMLCanvasElement {
  const key = 'table' + season;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, g] = canvas(24, 16);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(1, 13, 23, 3);
  g.fillStyle = '#5a3a24'; // 다리
  g.fillRect(2, 9, 2, 6);
  g.fillRect(20, 9, 2, 6);
  g.fillStyle = '#7a5232'; // 상판
  g.fillRect(0, 6, 24, 3);
  g.fillStyle = STRIPE[season][0]; // 늘어뜨린 천
  g.fillRect(1, 9, 22, 3);
  g.fillStyle = '#e8d9a8';
  for (let x = 2; x < 22; x += 4) g.fillRect(x, 11, 2, 1);
  // 올려 둔 물건: 바구니·접시·병
  g.fillStyle = '#b07a3c';
  g.fillRect(3, 3, 5, 3);
  g.fillStyle = season === '여름' ? '#9fc4d8' : season === '겨울' ? '#d9a65a' : '#d8b440';
  g.fillRect(4, 2, 3, 2);
  g.fillStyle = '#dcd6c8';
  g.fillRect(10, 4, 5, 2);
  g.fillStyle = season === '봄' ? '#e57aa0' : '#a84a32';
  g.fillRect(11, 3, 3, 1);
  g.fillStyle = '#5a7a4a';
  g.fillRect(18, 1, 2, 5);
  g.fillStyle = '#c8d8b0';
  g.fillRect(18, 0, 2, 1);
  cache.set(key, c);
  return c;
}

/** 천막 자리: 심사대(광장 한가운데 북쪽)를 사이에 두고 양옆과 뒤 */
const TENTS: [number, number][] = [
  [-6, -4],
  [4, -4],
  [-7, 2],
  [5, 2],
];

/** render.ts가 땅 흔적을 그린 뒤 부른다 (바깥에 있을 때만) */
export function drawFestivalProps() {
  const f = festivalNow(dayOf(), G.mins % 1440);
  if (!f) return;
  const S = cam.cell;
  const z = cam.zoom;
  const [fx, fy] = festivalSpot;
  const at = (dx: number, dy: number) => [(fx + dx - cam.camX) * S, (fy + dy - cam.camY) * S] as const;
  for (const [dx, dy] of TENTS) {
    const [X, Y] = at(dx, dy);
    stage.image(tentImg(f.season), X, Y, 24 * z, 24 * z);
  }
  const [X, Y] = at(-1, -1);
  stage.image(tableImg(f.season), X, Y, 24 * z, 16 * z);
}
