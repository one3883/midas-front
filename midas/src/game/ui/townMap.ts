// 메뉴 [지도]: 손으로 그린 마을 지도. 주인공이 선 자리에 붉은 점("지금 여기")을 찍는다.
// 그림은 scripts/build-paper-map.mjs가 tmx에서 만든다. 광장 안내판에서 열면 안내판 자리에 점을 찍는다(village/wayfinding.ts).
import paperUrl from '../../../../등잔주-Tiled/등잔주-광장마을-지도.png?url';
import type { Pos } from '../core/types';
import { G } from '../core/state';
import { B, I, MINE, OUTDOOR_H, bidA, crematorium, hideout, houses, parentsH } from '../map/map';
import { places, W, tileSize } from '../map/town';
import { P } from '../player/player';
import { mapPlaceLabel } from '../rules/wayfinding';
import { householdOf } from '../village/households';
import { GATE_SVG, HOME_SVG, LEGEND_ROWS, clusterNodes, nodeName, symbolSvg, yieldLine, type MapNode } from './mapSymbols';
import { playSfx } from './sfx';

/** 채집 점 (tmx oreNode·herbNode·fiberNode·loggingTree) */
const gatherNodes: MapNode[] = places
  .filter((p) => ['oreNode', 'herbNode', 'fiberNode', 'loggingTree'].includes(p.type))
  .map((p) => ({ type: p.type, name: p.name, x: Number(p.x), y: Number(p.y) }));
const gatherClusters = clusterNodes(gatherNodes);
/** 남문: 성문 아치 통로(tmx walk '남문 통로')의 아래 끝 */
const southGate = (() => {
  const g = places.find((p) => p.type === 'walk' && p.name === '남문 통로');
  return g ? [Number(g.x) + Number(g.width) / 2, Number(g.y) + Number(g.height)] as [number, number] : null;
})();

const districts = places.filter(o => o.type === 'district').map(o => ({
  name: o.name, x: Number(o.x), y: Number(o.y), width: Number(o.width), height: Number(o.height),
}));
/** 지도에 이름을 적는 곳: 가게·공방·공공 건물과 큰 자리 */
const PUBLIC_KINDS = ['door', 'square', 'market', 'landing', 'exit'];
/** 종이 지도에서만 따로 다루는 건물: 낚시꾼의 집은 살림집처럼 이름을 숨기고(팻말에는 남는다), 마법사 저택은 살림집이어도 이름을 적는다 */
const MAP_HIDDEN = new Set(['낚시꾼의 집']);
const MAP_SHOWN = new Set(['마법사 저택']);
/** 성 안 구역(건물 문이 있는 구역)은 건물 이름만으로 충분해 구역 이름을 적지 않는다. 성 밖 지대 이름만 적는다 */
const doorsIn = (d: { x: number; y: number; width: number; height: number }) => places.filter((p) => p.type === 'door'
  && Number(p.x) >= d.x && Number(p.x) < d.x + d.width && Number(p.y) >= d.y && Number(p.y) < d.y + d.height).length;
/** 이름표끼리 띄울 여백(px). 글자 상자를 이만큼 부풀려 겹침을 잰다 */
const LABEL_GAP = 4;
/** 가까이 붙어 서로 겹치던 이름표: 여백을 더 넓게 잡고 더 먼 후보 자리까지 본다 */
const WIDE_GAP: Record<string, number> = { '경비 초소': 12, '약초 온실': 12 };
/** 남의 살림집 이름('~의 집')은 숨긴다. 현자의 집처럼 이야기에 나오는 집은 남긴다 */
const ordinaryHome = (name: string) => /의 집$/.test(name) && !/현자|기둥/.test(name);
/** 성벽 안(문이 있는 구역들을 감싼 사각형 + 성벽 두께). 성 밖 지대 이름이 이 안에 걸치면 그 자리는 쓰지 않는다 */
const townBox = (() => {
  const inner = districts.filter((d) => doorsIn(d) > 0);
  if (!inner.length) return null;
  const pad = 6 * tileSize;
  return { x0: Math.min(...inner.map((d) => d.x)) - pad, y0: Math.min(...inner.map((d) => d.y)) - pad,
    x1: Math.max(...inner.map((d) => d.x + d.width)) + pad, y1: Math.max(...inner.map((d) => d.y + d.height)) + pad };
})();
const inTownBox = ([x, y]: [number, number]) => !!townBox && x >= townBox.x0 && x < townBox.x1 && y >= townBox.y0 && y < townBox.y1;

/** 이름표 하나: 지도 좌표(px) 후보 자리들. 앞 후보부터 시도해 이미 적힌 글자와 겹치지 않는 첫 자리에 둔다 */
interface Label { el: HTMLElement; spots: [number, number][]; edge: boolean; gap?: number }

export function openTownMap(opts: { here?: Pos } = {}) {
  playSfx('panel_open');
  const panel = document.createElement('dialog');
  panel.addEventListener('close', () => { playSfx('panel_open'); panel.remove(); });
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
  const width = W * tileSize, height = OUTDOOR_H * tileSize;
  // 가장자리(마을 출구) 이름이 지도 밖으로 잘리지 않게 안쪽으로 당긴다
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const pct = (x: number, y: number, el: HTMLElement, edge = true) => {
    const px = x / width * 100, py = y / height * 100;
    el.style.left = (edge ? clamp(px, 1, 99) : px) + '%';
    el.style.top = (edge ? clamp(py, 3, 97) : py) + '%';
    el.style.transform = '';
    if (edge && px < 8) el.style.transform = 'translate(0, -50%)';
    else if (edge && px > 92) el.style.transform = 'translate(-100%, -50%)';
  };

  // 움직이지 않는 기호(채집 무리·남문·우리 집). 이름표는 이 기호들을 피해 자리를 잡는다
  const fixed: HTMLElement[] = [];
  const markAt = (x: number, y: number, svg: string, label: string, cls = 'sym') => {
    const el = document.createElement('b');
    el.className = cls;
    el.innerHTML = svg;
    el.setAttribute('aria-label', label);
    pct(x, y, el, false);
    map.append(el);
    return el;
  };
  for (const c of gatherClusters) fixed.push(markAt(c.x, c.y, symbolSvg(c.kind, c.name), c.names.map(nodeName).join('·')));

  // 건물 이름표: 공공 건물·가게·광장·여관·우리 집·부모님 집만 적는다. 남의 살림집('<직업>의 집')은 지도에서 숨긴다
  const nameLabels: Label[] = [];
  const myHome = P.home?.name;
  const T = tileSize;
  for (const p of places) {
    if (!PUBLIC_KINDS.includes(p.type)) continue;
    const homeObj = houses.find((h) => h.name === p.name);
    const living = G.npcs.filter((n) => n.home?.name === p.name);
    const residents = living.length ? living : (G.npcs.length ? [] : (householdOf(homeObj)?.adults ?? []));
    const info = mapPlaceLabel(p.name, p.type, {
      myHomeName: myHome,
      isHideout: P.home === hideout,
      // 6장부터 부모는 성 안 서쪽 부모님 집에 산다 (prologue/ch6.ts moveParentsOut)
      parentsHomeName: P.home !== parentsH && G.npcs.some((n) => n.home === parentsH) ? parentsH.name : undefined,
      residents,
    });
    if (MAP_SHOWN.has(p.name) && p.name !== myHome) {
      const label = document.createElement('span');
      label.textContent = p.name;
      const x = Number(p.x), y = Number(p.y);
      nameLabels.push({ el: label, edge: true, spots: [[x, y + 10], [x, y + 10 + 2 * T], [x, y - 3 * T], [x - 6 * T, y + 10], [x + 6 * T, y + 10]] });
      continue;
    }
    if (!info || info.kind === 'home') continue;
    if (info.kind === 'public' && (MAP_HIDDEN.has(p.name) || ordinaryHome(info.text))) continue;
    const label = document.createElement('span');
    label.textContent = info.text;
    const x = Number(p.x), y = Number(p.y);
    if (info.kind !== 'public') label.className = info.kind;
    // 우리 집: 이름표를 붉은 띠로 눈에 띄게 하고, 문 자리에 집 기호를 찍는다
    if (p.name === myHome) {
      label.classList.add('myhome');
      fixed.push(markAt(x, y - T, HOME_SVG, '우리 집'));
    }
    // 문 바로 아래가 먼저, 겹치면 조금 더 아래·문 위(지붕)·옆으로
    const gap = WIDE_GAP[p.name];
    const far = gap ? [[x, y - 6 * T], [x - 10 * T, y + 10], [x + 10 * T, y + 10], [x, y + 10 + 7 * T]] as [number, number][] : [];
    nameLabels.push({ el: label, edge: true, gap, spots: [[x, y + 10], [x, y + 10 + 2 * T], [x, y - 3 * T], [x, y + 10 + 4 * T], [x - 6 * T, y + 10], [x + 6 * T, y + 10], ...far] });
  }
  nameLabels.push({ el: Object.assign(document.createElement('span'), { textContent: '외곽 소각로' }), edge: true,
    spots: [[crematorium[0] * T, crematorium[1] * T + 10], [crematorium[0] * T, crematorium[1] * T - 2 * T]] });
  // 남문: 성 밖으로 나가는 유일한 문이라 기호와 굵은 이름표로 둔다
  if (southGate) {
    const [gx, gy] = southGate;
    fixed.push(markAt(gx, gy + T, GATE_SVG, '남문'));
    nameLabels.unshift({ el: Object.assign(document.createElement('span'), { textContent: '남문', className: 'gate' }), edge: true,
      spots: [[gx, gy + 3.5 * T], [gx + 5 * T, gy + T], [gx - 5 * T, gy + T]] });
  }
  // 동쪽 광산: 철·구리 광맥이 모인 노천 광산. 광맥 기호는 위 채집 무리가 찍고, 여기서는 이름만 둔다
  if (MINE) {
    const cx = (MINE.x + MINE.w / 2) * T, top = MINE.y * T, bottom = (MINE.y + MINE.h) * T;
    nameLabels.push({ el: Object.assign(document.createElement('span'), { textContent: MINE.name }), edge: true,
      spots: [[cx, top - 2 * T], [cx, bottom + 2 * T], [cx - 12 * T, top + 7 * T], [cx + 12 * T, top + 7 * T]] });
  }

  // 구역 이름: 작고 옅게, 구역 안에서 건물 이름표와 겹치지 않는 여백을 고른다
  const districtLabels: Label[] = [];
  const labelled = new Set<string>();
  for (const d of districts) {
    if (labelled.has(d.name) || d.name === '성벽 마을') continue;
    labelled.add(d.name);
    const label = document.createElement('em');
    label.textContent = d.name;
    // 이 지대에서 나는 것 한 줄 (철 광맥 · 사리풀 · 아마·대마 · 소나무·참나무)
    const yields = yieldLine(gatherNodes, d);
    if (yields) label.append(document.createElement('br'), Object.assign(document.createElement('b'), { textContent: yields }));
    const cx = d.x + d.width / 2, top = d.y + 3 * T, bottom = d.y + d.height - 3 * T, mid = d.y + d.height / 2;
    const spots = ([
      [cx, top], [cx, mid], [cx, bottom], [d.x + d.width * 0.25, top], [d.x + d.width * 0.75, top],
      [d.x + d.width * 0.25, bottom], [d.x + d.width * 0.75, bottom], [d.x + d.width * 0.25, mid], [d.x + d.width * 0.75, mid],
    ] as [number, number][]).filter((s) => !inTownBox(s)); // 성 안 지붕·성벽 위에 큰 글씨가 걸치지 않게
    if (!spots.length) continue;
    districtLabels.push({ el: label, edge: true, spots });
  }
  // 구역 이름을 먼저 깔고(아래), 건물 이름을 그 위에 얹는다
  for (const l of [...districtLabels, ...nameLabels]) { pct(...l.spots[0], l.el, l.edge); map.append(l.el); }

  const compass = document.createElement('small');
  compass.textContent = '북 ↑';
  map.append(compass);
  // 지금 여기: 안내판에서 열면 안내판 자리, 워프 실내에 있으면 바깥 건물 문 자리, 아니면 주인공이 선 칸
  const pb = bidA[I(P.x, P.y)];
  const pOut = P.y >= OUTDOOR_H && pb >= 0 ? B[pb].door : [P.x, P.y];
  const [hx, hy] = opts.here ? [opts.here[0] + 1, opts.here[1]] : [pOut[0] + 0.5, pOut[1] + 0.5];
  const pin = document.createElement('i');
  pin.setAttribute('aria-label', '지금 여기');
  pin.title = '지금 여기';
  pct(hx * tileSize, hy * tileSize, pin, false);
  map.append(pin);
  // 범례: 왼쪽 아래 귀퉁이
  const legend = document.createElement('aside');
  legend.setAttribute('aria-label', '범례');
  legend.innerHTML = LEGEND_ROWS.map(([svg, text]) => `<p>${svg}${text}</p>`).join('');
  map.append(legend);
  panel.append(head, map);
  document.body.append(panel);

  // 그림 크기가 정해진 뒤 실제 글자 상자를 재서 겹침을 푼다. 건물 이름이 먼저 자리를 잡고, 구역 이름은 남은 여백으로 간다
  const settle = () => {
    const taken: DOMRect[] = [pin, legend, ...fixed].map((el) => el.getBoundingClientRect());
    let g = LABEL_GAP;
    const overlap = (r: DOMRect) => taken.reduce((s, o) =>
      s + Math.max(0, Math.min(r.right + g, o.right + g) - Math.max(r.left - g, o.left - g)) * Math.max(0, Math.min(r.bottom + g, o.bottom + g) - Math.max(r.top - g, o.top - g)), 0);
    for (const l of [...nameLabels, ...districtLabels]) {
      g = l.gap ?? LABEL_GAP;
      let best = l.spots[0], bestHit = Infinity;
      for (const s of l.spots) {
        pct(...s, l.el, l.edge);
        const hit = overlap(l.el.getBoundingClientRect());
        if (hit < bestHit) { best = s; bestHit = hit; }
        if (hit === 0) break;
      }
      pct(...best, l.el, l.edge);
      taken.push(l.el.getBoundingClientRect());
    }
  };
  image.addEventListener('load', () => requestAnimationFrame(settle), { once: true });
  image.src = paperUrl;
  panel.showModal();
}
