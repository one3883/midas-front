// 종이 지도(ui/townMap.ts)에 얹는 기호: 채집 장소 무리, 지대마다 나는 것 한 줄, 범례.
// 위치는 tmx 점(oreNode·herbNode·fiberNode·loggingTree)을 그대로 읽고, 가까운 같은 종류는 무리로 묶어 기호 하나만 둔다.
import { GATHER_INFO } from '../rules/gathering';

export type SymbolKind = 'ore' | 'herb' | 'fiber' | 'logging';
export interface MapNode { type: string; name: string; x: number; y: number }
/** 무리 하나. 광맥은 광석마다 따로(색이 다르다), 약초·섬유·나무는 이름이 달라도 한 무리. names = 그 무리에 든 이름들 */
export interface NodeCluster { kind: SymbolKind; name: string; names: string[]; x: number; y: number; n: number }

const KIND_OF: Record<string, SymbolKind> = { oreNode: 'ore', herbNode: 'herb', fiberNode: 'fiber', loggingTree: 'logging' };
/** 이 거리(px) 안의 같은 종류는 한 무리 */
export const CLUSTER_PX = 40 * 8;
/** 광석 색 */
const ORE_COLOR: Record<string, string> = { iron: '#7d8794', copper: '#c0662e', tin: '#d8d6c8', coal: '#26221e', stone: '#b3a394' };

/** 채집 이름 (철 광맥·사리풀·아마·참나무). 주인공 집 앞 잡목(homeTree)은 지도에 적지 않는다 */
export const nodeName = (name: string) => (GATHER_INFO as Record<string, { name: string } | undefined>)[name]?.name ?? name;

/** 점들을 종류·이름별로 묶는다. 순서가 정해져 있어 같은 지도면 늘 같은 무리가 나온다 */
export function clusterNodes(nodes: readonly MapNode[], radius = CLUSTER_PX): NodeCluster[] {
  const out: (NodeCluster & { sx: number; sy: number })[] = [];
  for (const p of nodes) {
    const kind = KIND_OF[p.type];
    if (!kind || p.name === 'homeTree') continue;
    const c = out.find((o) => o.kind === kind && (kind !== 'ore' || o.name === p.name) && Math.hypot(o.x - p.x, o.y - p.y) <= radius);
    if (c) {
      c.sx += p.x; c.sy += p.y; c.n++;
      c.x = c.sx / c.n; c.y = c.sy / c.n;
      if (!c.names.includes(p.name)) c.names.push(p.name);
    } else out.push({ kind, name: p.name, names: [p.name], x: p.x, y: p.y, n: 1, sx: p.x, sy: p.y });
  }
  return out.map(({ kind, name, names, x, y, n }) => ({ kind, name, names, x, y, n }));
}

/** 이 네모 안에서 나는 것 한 줄. 광맥 → 약초 → 섬유 → 나무 순 */
export function yieldLine(nodes: readonly MapNode[], box: { x: number; y: number; width: number; height: number }): string {
  const order: SymbolKind[] = ['ore', 'herb', 'fiber', 'logging'];
  const names: string[][] = order.map(() => []);
  for (const p of nodes) {
    const kind = KIND_OF[p.type];
    if (!kind || p.name === 'homeTree') continue;
    if (p.x < box.x || p.x >= box.x + box.width || p.y < box.y || p.y >= box.y + box.height) continue;
    const list = names[order.indexOf(kind)];
    const n = nodeName(p.name);
    if (!list.includes(n)) list.push(n);
  }
  return names.filter((l) => l.length).map((l) => l.join('·')).join(' · ');
}

/** 기호 그림 (12×12 SVG). 광맥은 광석 색 점과 곡괭이 */
export function symbolSvg(kind: SymbolKind, name = ''): string {
  const ink = '#3b2b1a';
  const body =
    kind === 'ore'
      ? `<circle cx="7.5" cy="8" r="3.4" fill="${ORE_COLOR[name] ?? '#8a7a66'}" stroke="${ink}" stroke-width="1"/>`
        + `<path d="M1.5 4.5 Q5 0.5 9 2.5" fill="none" stroke="${ink}" stroke-width="1.4"/><path d="M5.2 2 L2.8 10.5" stroke="${ink}" stroke-width="1.3"/>`
      : kind === 'herb'
        ? `<path d="M6 11 C1 8 1.5 3 6 1 C10.5 3 11 8 6 11 Z" fill="#6f9a4a" stroke="${ink}" stroke-width="1"/><path d="M6 11 V3.5" stroke="${ink}" stroke-width="0.8"/>`
        : kind === 'fiber'
          ? `<path d="M6 11.5 V4 M6 9 L2.5 3 M6 9 L9.5 3" stroke="#a5782f" stroke-width="1.6" fill="none"/><path d="M6 11.5 V4 M6 9 L2.5 3 M6 9 L9.5 3" stroke="${ink}" stroke-width="0.5" fill="none"/>`
          : `<path d="M6 0.8 L10.8 8.2 H1.2 Z" fill="#4f7a44" stroke="${ink}" stroke-width="1"/><rect x="5" y="8.2" width="2" height="3.3" fill="${ink}"/>`;
  return `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">${body}</svg>`;
}

/** 남문 기호 (성문 아치) */
export const GATE_SVG = '<svg viewBox="0 0 14 12" width="14" height="12" aria-hidden="true"><path d="M1 11.5 V3 L4 1 L7 3 L10 1 L13 3 V11.5 H9 V7.5 Q7 5 5 7.5 V11.5 Z" fill="#8a8276" stroke="#3b2b1a" stroke-width="1.1"/></svg>';
/** 우리 집 기호 */
export const HOME_SVG = '<svg viewBox="0 0 14 13" width="14" height="13" aria-hidden="true"><path d="M1 6.5 L7 1 L13 6.5 H11 V12 H3 V6.5 Z" fill="#c8311f" stroke="#3b2b1a" stroke-width="1.1"/><rect x="6" y="8" width="2" height="4" fill="#fff4d9"/></svg>';
const swatch = (fill: string, stroke = '#3b2b1a') => `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><rect x="1" y="2" width="10" height="8" fill="${fill}" stroke="${stroke}" stroke-width="1"/></svg>`;

/** 범례 줄들: [그림, 설명] */
export const LEGEND_ROWS: readonly [string, string][] = [
  [HOME_SVG, '우리 집'],
  [GATE_SVG, '성문'],
  ['<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3.5" fill="#c8311f" stroke="#fff4d9" stroke-width="1.5"/></svg>', '지금 여기'],
  [symbolSvg('ore', 'iron'), '광맥 (곡괭이)'],
  [symbolSvg('ore', 'stone'), '돌 광맥 (곡괭이)'],
  [symbolSvg('herb'), '약초'],
  [symbolSvg('fiber'), '섬유'],
  [symbolSvg('logging'), '벌목 나무 (도끼)'],
  [swatch('#a85e46'), '건물'],
  [swatch('#8a8276'), '성벽·돌담'],
  [swatch('#60884c'), '숲'],
  [swatch('#628cb6'), '물'],
  [swatch('#b08052'), '길'],
];
