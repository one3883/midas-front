// 메뉴 [지도]: 손으로 그린 마을 지도. 주인공이 선 자리에 붉은 점("지금 여기")을 찍는다.
// 그림은 scripts/build-paper-map.mjs가 tmx에서 만든다. 광장 안내판에서 열면 안내판 자리에 점을 찍는다(village/wayfinding.ts).
import paperUrl from '../../../../등잔주-Tiled/등잔주-광장마을-지도.png?url';
import type { Pos } from '../core/types';
import { hideout } from '../map/map';
import { places, W, H, tileSize } from '../map/town';
import { P } from '../player/player';
import { isHome } from '../rules/wayfinding';

const districts = places.filter(o => o.type === 'district').map(o => ({
  name: o.name, x: Number(o.x), y: Number(o.y), width: Number(o.width), height: Number(o.height),
}));
/** 지도에 이름을 적는 곳: 가게·공방·공공 건물과 큰 자리. 남의 살림집은 적지 않는다 */
const PUBLIC_KINDS = ['door', 'square', 'market', 'landing', 'exit'];

export function openTownMap(opts: { here?: Pos } = {}) {
  const panel = document.createElement('dialog');
  panel.addEventListener('close', () => panel.remove());
  panel.className = 'plaza-overview';
  panel.setAttribute('aria-label', '등잔주 광장마을 지도');
  const head = document.createElement('header');
  const title = document.createElement('b');
  title.textContent = '등잔주 광장마을';
  const close = document.createElement('button');
  close.textContent = '닫기';
  close.onclick = () => panel.close();
  head.append(title, close);
  const map = document.createElement('div');
  const image = document.createElement('img');
  image.alt = '광장마을 지도: 길, 건물, 물, 숲';
  map.append(image);
  const width = W * tileSize, height = H * tileSize;
  // 가장자리(마을 출구) 이름이 지도 밖으로 잘리지 않게 안쪽으로 당긴다
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const pct = (x: number, y: number, el: HTMLElement, edge = true) => {
    const px = x / width * 100, py = y / height * 100;
    el.style.left = (edge ? clamp(px, 1, 99) : px) + '%';
    el.style.top = (edge ? clamp(py, 3, 97) : py) + '%';
    if (edge && px < 8) el.style.transform = 'translate(0, -50%)';
    else if (edge && px > 92) el.style.transform = 'translate(-100%, -50%)';
  };
  const labelled = new Set<string>();
  for (const d of districts) {
    if (labelled.has(d.name)) continue;
    labelled.add(d.name);
    const label = document.createElement('em');
    label.textContent = d.name;
    pct(d.x + d.width / 2, d.y + 24, label);
    map.append(label);
  }
  // 내 집(6장에는 움막)만은 내가 아니까 적어 둔다
  const myHome = P.home?.name;
  for (const p of places) {
    if (!PUBLIC_KINDS.includes(p.type)) continue;
    const mine = p.name === myHome, parents = p.name === '주인공 집';
    if (isHome(p.name) && !mine && !parents) continue;
    const label = document.createElement('span');
    label.textContent = mine ? (P.home === hideout ? '움막' : '우리 집') : parents ? '부모님 집' : p.name;
    if (mine || parents) label.className = 'mine';
    pct(Number(p.x), Number(p.y) + 10, label);
    map.append(label);
  }
  const compass = document.createElement('small');
  compass.textContent = '북 ↑';
  map.append(compass);
  // 지금 여기: 안내판에서 열면 안내판 자리(2×2 그림 가운데), 아니면 주인공이 선 칸
  const [hx, hy] = opts.here ? [opts.here[0] + 1, opts.here[1]] : [P.x + 0.5, P.y + 0.5];
  const pin = document.createElement('i');
  pin.setAttribute('aria-label', '지금 여기');
  pin.title = '지금 여기';
  pct(hx * tileSize, hy * tileSize, pin, false);
  map.append(pin);
  panel.append(head, map);
  document.body.append(panel);
  image.src = paperUrl;
  panel.showModal();
}
