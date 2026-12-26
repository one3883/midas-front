// 메뉴 [지도]: 손으로 그린 마을 지도. 주인공이 선 자리에 붉은 점("지금 여기")을 찍는다.
// 보기가 둘이다: [엠버리]는 성 안만 크게 잘라 모든 건물과 자리 이름을 적고(rules/townLabels.ts), [등잔주]는 성 밖까지 다 보여 준다.
// 그림은 scripts/build-paper-map.mjs가 tmx에서 만든다. 광장 안내판에서 열면 안내판 자리에 점을 찍는다(village/wayfinding.ts).
import paperUrl from '../../../../등잔주-Tiled/등잔주-광장마을-지도.png?url';
import type { Pos } from '../core/types';
import { G } from '../core/state';
import { MINE, OUTDOOR_H, VILLAGE_BARN_SPOTS, crematorium, hideout, houses, outdoorSpot, parentsH } from '../map/map';
import { places, W, tileSize } from '../map/town';
import { PLAN_DISTRICT, PLAN_GATEWAY } from '../map/townPlan';
import { P } from '../player/player';
import { townLabels } from '../rules/townLabels';
import { mapPlaceLabel } from '../rules/wayfinding';
import { householdOf } from '../village/households';
import { homeBarn } from '../village/livestock';
import { wagonHere } from '../village/wagon';
import { GATE_SVG, HOME_SVG, LEGEND_ROWS, clusterNodes, nodeName, symbolSvg, yieldLine, type MapNode } from './mapSymbols';
import { playSfx } from './sfx';

/** 채집 점 (tmx oreNode·herbNode·fiberNode·loggingTree) */
const gatherNodes: MapNode[] = places
  .filter((p) => ['oreNode', 'herbNode', 'fiberNode', 'loggingTree'].includes(p.type))
  .map((p) => ({ type: p.type, name: p.name, x: Number(p.x), y: Number(p.y) }));
const gatherClusters = clusterNodes(gatherNodes);
/** 남문: 문루 아래 길(map/townPlan.ts)의 아래 끝 */
const southGate: [number, number] = [(PLAN_GATEWAY[0] + PLAN_GATEWAY[2] / 2) * tileSize, (PLAN_GATEWAY[1] + PLAN_GATEWAY[3]) * tileSize];

const districts = places.filter(o => o.type === 'district').map(o => ({
  name: o.name, x: Number(o.x), y: Number(o.y), width: Number(o.width), height: Number(o.height),
}));
/** 지도에 이름을 적는 곳: 가게·공방·공공 건물과 큰 자리 */
const PUBLIC_KINDS = ['door', 'square', 'market', 'landing', 'exit'];
/** 종이 지도에서만 따로 다루는 건물: 낚시꾼의 집은 살림집처럼 이름을 숨기고(팻말에는 남는다), 마법사 저택은 살림집이어도 이름을 적는다 */
const MAP_HIDDEN = new Set(['낚시꾼의 집']);
const MAP_SHOWN = new Set(['마법사 저택', '고원 나무집']);
/** 이름표끼리 띄울 여백(px). 글자 상자를 이만큼 부풀려 겹침을 잰다 */
const LABEL_GAP = 4;
/** 가까이 붙어 서로 겹치던 이름표: 여백을 더 넓게 잡고 더 먼 후보 자리까지 본다 */
const WIDE_GAP: Record<string, number> = { '경비 초소': 12, '약초 온실': 12 };
/** 남의 살림집 이름('~의 집')은 숨긴다. 현자의 집처럼 이야기에 나오는 집은 남긴다 */
const ordinaryHome = (name: string) => /의 집$/.test(name) && !/현자|기둥/.test(name);
/** 성벽 안(마을 구역 + 성벽 두께). 성 밖 지대 이름이 이 안에 걸치면 그 자리는 쓰지 않는다 */
const inTownBox = ([x, y]: [number, number]) => {
  const [dx, dy, dw, dh] = PLAN_DISTRICT, pad = 6;
  return x >= (dx - pad) * tileSize && x < (dx + dw + pad) * tileSize && y >= (dy - pad) * tileSize && y < (dy + dh + pad) * tileSize;
};

/** 이름표 하나: 지도 좌표(px) 후보 자리들. 앞 후보부터 시도해 이미 적힌 글자와 겹치지 않는 첫 자리에 둔다 */
interface Label { el: HTMLElement; spots: [number, number][]; edge: boolean; gap?: number }

/** 성 안 보기가 잘라 보여 주는 네모 (칸): 성벽과 북쪽 회관, 남문까지 */
const TOWN_VIEW = { x: 66, y: 46, w: 144, h: 144 };
type View = 'town' | 'region';

export function openTownMap(opts: { here?: Pos } = {}) {
  playSfx('panel_open');
  const panel = document.createElement('dialog');
  panel.addEventListener('close', () => { playSfx('panel_open'); panel.remove(); });
  panel.className = 'plaza-overview';
  panel.setAttribute('aria-label', '엠버리 지도');
  const head = document.createElement('header');
  const title = document.createElement('b');
  title.textContent = '엠버리';
  const close = document.createElement('button');
  close.textContent = '닫기';
  close.onclick = () => panel.close();
  // 지금 여기: 안내판에서 열면 안내판 자리, 워프 실내에 있으면 바깥 건물 문 자리, 아니면 주인공이 선 칸
  const pOut = outdoorSpot(P.x, P.y);
  const here: Pos = opts.here ? [opts.here[0] + 1, opts.here[1]] : [pOut[0] + 0.5, pOut[1] + 0.5];
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  const tabs = document.createElement('nav');
  const buttons = ([['town', '엠버리'], ['region', '등잔주']] as [View, string][]).map(([view, text]) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = () => { playSfx('click'); show(view); };
    tabs.append(b);
    return { view, b };
  });
  const show = (view: View) => {
    for (const o of buttons) o.b.setAttribute('aria-pressed', String(o.view === view));
    sheet.replaceChildren();
    if (view === 'town') drawTown(sheet, here);
    else drawRegion(sheet, here);
  };
  head.append(title, tabs, close);
  panel.append(head, sheet);
  document.body.append(panel);
  panel.showModal();
  // 성 안에 있으면 성 안부터, 밖에 있으면 전체부터 보여 준다
  const v = TOWN_VIEW;
  show(here[0] >= v.x && here[0] < v.x + v.w && here[1] >= v.y && here[1] < v.y + v.h ? 'town' : 'region');
}

const pinAt = () => {
  const pin = document.createElement('i');
  pin.setAttribute('aria-label', '지금 여기');
  pin.title = '지금 여기';
  return pin;
};

/** 이름표마다 후보 자리를 차례로 재서, 이미 적힌 글자·기호와 가장 덜 겹치는 자리에 둔다 */
function settle(labels: readonly Label[], fixed: readonly Element[], put: (x: number, y: number, el: HTMLElement, edge?: boolean) => void, space = LABEL_GAP) {
  const taken: DOMRect[] = fixed.map((el) => el.getBoundingClientRect());
  for (const l of labels) {
    const g = l.gap ?? space;
    let best = l.spots[0], bestHit = Infinity;
    for (const s of l.spots) {
      put(...s, l.el, l.edge);
      const r = l.el.getBoundingClientRect();
      const hit = taken.reduce((sum, o) =>
        sum + Math.max(0, Math.min(r.right + g, o.right + g) - Math.max(r.left - g, o.left - g)) * Math.max(0, Math.min(r.bottom + g, o.bottom + g) - Math.max(r.top - g, o.top - g)), 0);
      if (hit < bestHit) { best = s; bestHit = hit; }
      if (hit === 0) break;
    }
    put(...best, l.el, l.edge);
    taken.push(l.el.getBoundingClientRect());
  }
}

/** 성 안: 모든 건물과 자리의 이름. 화면이 작으면 밀어서 본다 */
function drawTown(sheet: HTMLElement, here: Pos) {
  const v = TOWN_VIEW;
  const map = document.createElement('div');
  map.className = 'town';
  const image = document.createElement('img');
  image.alt = '엠버리 지도: 길, 건물, 물, 숲';
  image.style.width = W / v.w * 100 + '%';
  image.style.left = -v.x / v.w * 100 + '%';
  image.style.top = -v.y / v.h * 100 + '%';
  map.append(image);
  const put = (x: number, y: number, el: HTMLElement) => {
    el.style.left = (x - v.x) / v.w * 100 + '%';
    el.style.top = (y - v.y) / v.h * 100 + '%';
  };
  const inn = VILLAGE_BARN_SPOTS[0];
  const labels = townLabels({
    myHome: P.home?.name,
    parentsHome: parentsH && P.home !== parentsH && G.npcs.some((n) => n.home === parentsH) ? parentsH.name : undefined,
    residents: (name) => G.npcs.filter((n) => n.home?.name === name),
    forSale: (name) => !!houses.find((h) => h.name === name)?.lordOwned,
    barns: [!!P.home && !!homeBarn(P.home.id, 'L'), !!P.home && !!homeBarn(P.home.id, 'R')],
    villageBarn: !!inn && G.barns.some((b) => b.x >= inn.x - 1 && b.x <= inn.x + inn.w && b.y >= inn.y - 1 && b.y <= inn.y + inn.h),
    wagon: wagonHere(),
  }).map(({ text, at: [x, y], tone, size }): Label => {
    const el = document.createElement('span');
    el.textContent = text;
    el.className = ['tag', tone, size ?? ''].join(' ').trim();
    put(x, y, el);
    map.append(el);
    // 겹치면 위아래로 조금씩, 그다음 옆으로 비킨다. 멀리 가면 다른 건물 이름처럼 보인다
    return { el, edge: false, spots: [[x, y], [x, y + 1.5], [x, y - 1.5], [x, y + 3], [x, y - 3], [x - 3, y], [x + 3, y], [x - 3, y + 2.5], [x + 3, y + 2.5], [x - 3, y - 2.5], [x + 3, y - 2.5], [x, y + 4.5], [x, y - 4.5]] };
  });
  const pin = pinAt();
  put(...here, pin);
  map.append(pin);
  sheet.append(map);
  image.addEventListener('load', () => requestAnimationFrame(() => settle(labels, [], put, 1)), { once: true });
  image.src = paperUrl;
  // 다 들어오지 않는 화면에서는 주인공이 선 자리부터 보인다
  sheet.scrollLeft = (here[0] - v.x) / v.w * map.offsetWidth - sheet.clientWidth / 2;
  sheet.scrollTop = (here[1] - v.y) / v.h * map.offsetHeight - sheet.clientHeight / 2;
}

/** 성 밖까지: 지대 이름, 채집 기호, 공공 건물 */
function drawRegion(sheet: HTMLElement, here: Pos) {
  const map = document.createElement('div');
  const image = document.createElement('img');
  image.alt = '엠버리 지도: 길, 건물, 물, 숲';
  map.append(image);
  const width = W * tileSize, height = OUTDOOR_H * tileSize;
  // 가장자리(마을 출구) 이름이 지도 밖으로 잘리지 않게 안쪽으로 당긴다
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const pct = (x: number, y: number, el: HTMLElement, edge = true) => {
    const px = x / width * 100, py = y / height * 100;
    // 글자 상자의 절반만큼 안쪽까지만 간다 (아직 화면에 없으면 0이고, settle이 다시 잰다)
    const hw = Math.min(49, el.offsetWidth / 2 / (map.clientWidth || 1) * 100 + 1), hh = Math.min(49, el.offsetHeight / 2 / (map.clientHeight || 1) * 100 + 1);
    el.style.left = (edge ? clamp(px, hw, 100 - hw) : px) + '%';
    el.style.top = (edge ? clamp(py, hh, 100 - hh) : py) + '%';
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
      nameLabels.push({ el: label, edge: true, spots: [[x, y + 10], [x, y + 10 + 2 * T], [x, y - 3 * T], [x - 6 * T, y + 10], [x + 6 * T, y + 10], [x + 16 * T, y + 10]] });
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
  const [gx, gy] = southGate;
  fixed.push(markAt(gx, gy + T, GATE_SVG, '남문'));
  nameLabels.unshift({ el: Object.assign(document.createElement('span'), { textContent: '남문', className: 'gate' }), edge: true,
    spots: [[gx, gy + 3.5 * T], [gx + 5 * T, gy + T], [gx - 5 * T, gy + T]] });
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
  const pin = pinAt();
  pct(here[0] * tileSize, here[1] * tileSize, pin, false);
  map.append(pin);
  // 범례: 왼쪽 아래 귀퉁이
  const legend = document.createElement('aside');
  legend.setAttribute('aria-label', '범례');
  legend.innerHTML = LEGEND_ROWS.map(([svg, text]) => `<p>${svg}${text}</p>`).join('');
  map.append(legend);
  sheet.append(map);

  // 그림 크기가 정해진 뒤 실제 글자 상자를 재서 겹침을 푼다. 건물 이름이 먼저 자리를 잡고, 구역 이름은 남은 여백으로 간다
  image.addEventListener('load', () => requestAnimationFrame(() => settle([...nameLabels, ...districtLabels], [pin, legend, ...fixed], pct)), { once: true });
  image.src = paperUrl;
}
