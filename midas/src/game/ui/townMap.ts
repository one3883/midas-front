import overviewUrl from '../../../../등잔주-Tiled/등잔주-광장마을.png?url';
import { places, W, H, tileSize } from '../map/town';
import { P } from '../player/player';

const districts = places.filter(o => o.type === 'district').map(o => ({
  name: o.name, x: Number(o.x), y: Number(o.y), width: Number(o.width), height: Number(o.height),
}));

export function openTownMap() {
  const panel = document.createElement('dialog');
  panel.addEventListener('close', () => panel.remove());
  panel.className = 'plaza-overview';
  panel.setAttribute('aria-label', '광장마을 전체 지도');
  const close = document.createElement('button');
  close.textContent = '닫기';
  close.onclick = () => panel.close();
  const map = document.createElement('div');
  const image = document.createElement('img');
  image.alt = '광장마을 구역과 현재 위치';
  map.append(image);
  const width = W * tileSize, height = H * tileSize;
  const labelled = new Set<string>();
  for (const d of districts) {
    if (labelled.has(d.name)) continue;
    labelled.add(d.name);
    const label = document.createElement('span');
    label.textContent = d.name;
    label.style.left = ((d.x + d.width / 2) / width * 100) + '%';
    label.style.top = ((d.y + d.height / 2) / height * 100) + '%';
    map.append(label);
  }
  const pin = document.createElement('i');
  pin.setAttribute('aria-label', '현재 위치');
  map.append(pin);
  panel.append(close, map);
  document.body.append(panel);
  image.src = overviewUrl;
  pin.style.left = ((P.x + 0.5) / W * 100) + '%';
  pin.style.top = ((P.y + 0.5) / H * 100) + '%';
  panel.showModal();
}
