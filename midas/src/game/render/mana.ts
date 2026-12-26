// Mana Seed 무료팩 시험판: 주소에 ?mana를 붙이면 주인공 집(안팎)과 그 앞 골목, 사람 그림만 바뀐다.
// 칸·문·막힌 자리는 하나도 바꾸지 않는다. Mana Seed 한 칸(16점)을 지도 한 칸에 맞춘다.
// 그림은 재배포할 수 없어 깃과 배포물에 넣지 않는다. 개발 서버가 midas/mana-seed/를 그대로 내줄 때만 켜진다
// (import로 부르면 빌드에 그림이 실리므로 주소로만 불러온다).

import type { RGB } from '../core/types';
import type { Season } from '../core/time';
import { B, I, W, structBid, tile } from '../map/map';
import { FIELD_ROCK, FIELD_WEEDS, HOME_FIELD, ROAD } from '../map/tiles';
import type { Anim } from './sprites';
import { needZoom } from './screen';
import { canvas } from './world';

const T = 16; // Mana Seed 한 칸
/** 시험판을 켜 두었나. 그림을 다 불러와야 켜진다 */
export let manaOn = false;

/** 바꾸는 바깥 자리와 주인공 집 방 (칸) */
export const MANA_AREA = { x: 155, y: 142, w: 46, h: 26 } as const;
const inside = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
export const inManaArea = (x: number, y: number) => manaOn && inside(MANA_AREA, x, y);

// ───────── 그림 불러오기 ─────────
const SHEETS = {
  봄: 'tilesets/seasonal sample (spring)', 여름: 'tilesets/seasonal sample (summer)', 가을: 'tilesets/seasonal sample (autumn)', 겨울: 'tilesets/seasonal sample (winter)',
  parts: 'tilesets/simplified full timber', room: 'tilesets/home interiors, timber roof', goods: 'icons & objects/cozy furnishings sampler',
} as const;
type SheetName = keyof typeof SHEETS;
const two = (n: number) => String(n).padStart(2, '0');
const BODIES = [1, 2, 3, 4].map((v) => `0bas_humn_v${two(v)}`);
const outfits = (kind: string) => [1, 2, 3, 4, 5].map((v) => `1out/char_a_p1_1out_${kind}_v${two(v)}`);
const FOREST = outfits('fstr');
const APRON = outfits('pfpn');
const hairs = (kind: string) => Array.from({ length: 13 }, (_, k) => `4har/char_a_p1_4har_${kind}_v${two(k + 1)}`);
const BOB = hairs('bob1');
const DAP = hairs('dap1');
const HATS = [1, 2, 3, 4, 5].map((v) => `5hat/char_a_p1_5hat_pfht_v${two(v)}`);
const dollFile = (layer: string) => `character_base/char_a_p1/${layer.includes('/') ? layer : `char_a_p1_${layer}`}`;

const art = new Map<string, HTMLImageElement>();
/** 주소에 ?mana가 있으면 그림을 불러오고 켠다. 하나라도 없으면 평소 그림으로 둔다 */
export async function loadMana() {
  if (!(import.meta.env.DEV || import.meta.env.MODE === 'phone') || !new URLSearchParams(window.location.search).has('mana')) return;
  try {
    await Promise.all([...Object.values(SHEETS), ...[...BODIES, ...FOREST, ...APRON, ...BOB, ...DAP, ...HATS].map(dollFile)].map(async (path) => {
      const im = new Image();
      im.src = `/mana-seed/${path}.png`;
      await im.decode();
      art.set(path, im);
    }));
    manaOn = true;
    needZoom(2); // 한 칸이 16점이라 두 배 아래로는 그림이 뭉개진다
  } catch (err) {
    console.warn('[midas] Mana Seed 그림이 없어 평소 그림으로 연다. midas/mana-seed/ 폴더를 확인', err);
  }
}

type Piece = readonly [x: number, y: number, w: number, h: number]; // 시트 칸 단위
const stamp = (g: CanvasRenderingContext2D, from: SheetName, [sx, sy, w, h]: Piece, x: number, y: number) =>
  g.drawImage(art.get(SHEETS[from])!, sx * T, sy * T, w * T, h * T, x * T, y * T, w * T, h * T);
const made = new Map<string, HTMLCanvasElement>();
function once(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  let c = made.get(key);
  if (!c) {
    const [cv, g] = canvas(w * T, h * T);
    draw(g);
    made.set(key, c = cv);
  }
  return c;
}
const mix = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// ───────── 집 ─────────
/** 막힌 칸(foot)에 꼭 맞춘 집. x·y = 맨 아랫줄 왼쪽 칸, door = 문이 왼쪽에서 몇째 칸인가, gable = 앞 박공이 시작하는 칸 */
export interface ManaHouse { name: string; x: number; y: number; w: number; door: number; gable: number | null; roof: number }
export const MANA_HOUSES: readonly ManaHouse[] = [
  { name: '주인공 집', x: 178, y: 153, w: 7, door: 2, gable: 0, roof: 0 },
  { name: '골목 동쪽 집', x: 157, y: 151, w: 11, door: 5, gable: 4, roof: 1 },
  { name: '강둑집', x: 160, y: 163, w: 8, door: 2, gable: null, roof: 2 },
  { name: '낚시꾼의 집', x: 191, y: 158, w: 9, door: 4, gable: 3, roof: 3 },
];
/** 주인공 집 옛 초가지붕이 나와 막혀 있던 양옆 칸에 세우는 덤불 (맨 아랫칸) */
export const MANA_SHRUBS: readonly Cell[] = [[177, 151], [185, 151]];
const HOUSE_H = 6; // 지붕 4줄 + 벽 2줄
type Cell = readonly [number, number];
/** 집 조각표. 시트에 완성본이 없어 지붕·벽 조각을 너비와 문 자리에 맞춰 잇는다 */
export function houseCells({ w, door, gable }: Pick<ManaHouse, 'w' | 'door' | 'gable'>): { rows: Cell[][]; windows: number[] } {
  const roofX = (x: number) => (x === 0 ? 8 : x === w - 1 ? 14 : 13);
  const front = [8, 9, 10, 10, 12];
  const rows: Cell[][] = [2, 3, 4, 5].map((y) => Array.from({ length: w }, (_, x): Cell => {
    const k = gable === null ? -1 : x - gable;
    if (y < 4) return [k >= 0 && k < 5 ? front[k] : roofX(x), y];
    return k >= 0 && k < 6 ? [8 + k, y] : [roofX(x), 3];
  }));
  const wall: number[] = Array.from({ length: w }, (_, x) => (x === door ? 12 : x === 0 ? 8 : 9));
  const windows: number[] = [];
  for (let x = w - 2; x > 0; x -= 3) {
    if (x === door || x + 1 === door) continue;
    wall[x] = 10; // 창문 왼쪽 기둥과 창문은 한 쌍이다
    wall[x + 1] = 11;
    windows.push(x + 1);
  }
  rows.push(wall.map((x): Cell => [x, 6]), wall.map((x): Cell => [x, 7]));
  return { rows, windows };
}
const ROOF_REDS = new Set([0x783f3f, 0xa15e4b, 0x583034, 0xbc866d]); // 지붕 널빤지에만 쓰인 네 가지 붉은색
const ROOFS: (readonly [number, number, number] | null)[] = [null, [112, 128, 160], [160, 128, 82], [104, 136, 104]];
function houseImg(h: ManaHouse) {
  return once(`house|${h.name}`, h.w, HOUSE_H, (g) => {
    houseCells(h).rows.forEach((line, y) => line.forEach(([sx, sy], x) => stamp(g, 'parts', [sx, sy, 1, 1], x, y)));
    const to = ROOFS[h.roof];
    if (!to) return;
    const img = g.getImageData(0, 0, h.w * T, HOUSE_H * T);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!ROOF_REDS.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) continue;
      const light = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 1000;
      for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, to[k] * light);
    }
    g.putImageData(img, 0, 0);
  });
}
/** 집마다 건물 번호 (문 칸의 번호). 원래 건물 타일과 그 그림자를 빼는 데 쓴다 */
const houseBid = (h: ManaHouse) => structBid[I(h.x + h.door, h.y)];
let bids: Set<number> | undefined;
export const manaHides = (i: number) => manaOn && ((bids ??= new Set(MANA_HOUSES.map(houseBid))).has(structBid[i]) || inHeroRoom(i % W, (i / W) | 0));
export const manaShadows = () => (manaOn ? MANA_HOUSES.map((h) => ({ x: h.x, y: h.y + 1 - HOUSE_H, w: h.w, h: HOUSE_H, round: false })) : []);

// ───────── 땅 ─────────
const GRASS: Cell[] = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]];
const MEADOW: Cell[] = [[0, 6], [1, 6], [2, 6], [3, 6], [0, 7], [1, 7], [2, 7], [3, 7]];
const DIRT: Cell[] = [[4, 1], [4, 2], [4, 3]];
/** 풀밭과 길을 한 장에. 길 가장자리와 시험판 둘레는 이음 조각 대신 들쭉날쭉하게 잘라 잇는다 */
function groundPic(season: Season) {
  const { x: ax, y: ay, w, h } = MANA_AREA;
  return once(`ground|${season}`, w, h, (g) => {
    const layer = (pick: (x: number, y: number) => Cell, keep: (x: number, y: number) => boolean) => {
      const [m, mg] = canvas(w * T, h * T);
      for (let y = 0; y < h * T; y += 2) for (let x = 0; x < w * T; x += 2) {
        const jx = Math.floor((x + (mix(x >> 1, y >> 2) - 0.5) * 8) / T), jy = Math.floor((y + (mix(y >> 1, x >> 2) - 0.5) * 8) / T);
        if (keep(jx, jy)) mg.fillRect(x, y, 2, 2);
      }
      mg.globalCompositeOperation = 'source-in';
      const [t, tg] = canvas(w * T, h * T);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) stamp(tg, season, [...pick(x, y), 1, 1], x, y);
      mg.drawImage(t, 0, 0);
      g.drawImage(m, 0, 0);
    };
    const any = (list: Cell[], x: number, y: number) => list[Math.floor(mix(x, y) * list.length)];
    layer((x, y) => any(mix(x + 91, y) < 0.14 ? MEADOW : GRASS, x, y), (x, y) => x >= 0 && y >= 0 && x < w && y < h);
    layer((x, y) => any(DIRT, x, y), (x, y) => x >= 0 && y >= 0 && x < w && y < h && tile[I(ax + x, ay + y)] === ROAD);
  });
}
/** 밭 흙. look = 0 맨 흙, 1 간 흙, 2 젖은 흙. 잔해가 덮인 칸은 풀밭 그대로 둔다 (null) */
export function manaSoil(i: number, look: number, season: Season): HTMLCanvasElement | null {
  if (tile[i] !== HOME_FIELD) return null;
  const v = i % 2;
  const at: Cell = look === 2 ? [13 + v, 15] : look === 1 ? [11 + v, 15] : DIRT[i % 3];
  return once(`soil|${season}|${at}`, 1, 1, (g) => stamp(g, season, [...at, 1, 1], 0, 0));
}
const PIECE = { shrub: [1, 8, 1, 2], rock: [3, 14, 2, 2], tuft: [0, 8, 1, 1], flower: [0, 9, 1, 1], pebble: [4, 8, 1, 1] } as const satisfies Record<string, Piece>;
export const manaPiece = (kind: keyof typeof PIECE, season: Season) => once(`${kind}|${season}`, PIECE[kind][2], PIECE[kind][3], (g) => stamp(g, season, PIECE[kind], 0, 0));
export const manaTree = (season: Season) => once(`tree|${season}`, 5, 7, (g) => {
  stamp(g, season, [11, 0, 5, 6], 0, 0);
  stamp(g, season, [12, 6, 3, 1], 1, 6); // 맨 아랫줄 양 끝은 다른 그림이다
});
/** 밭 잔해. 그루터기와 작물은 무료팩에 없어 원래 그림을 쓴다 */
export const manaDebris = (t: number, season: Season) => (t === FIELD_ROCK ? manaPiece('pebble', season) : t === FIELD_WEEDS ? manaPiece('tuft', season) : null);

// ───────── 주인공 집 방 (10×8칸. 가운데 8×4칸이 바닥, 아래 한 칸이 나가는 길) ─────────
const ROOM = () => B[houseBid(MANA_HOUSES[0])]?.warp;
export const inHeroRoom = (x: number, y: number) => { if (!manaOn) return false; const r = ROOM(); return !!r && inside(r, x, y); };
const roomPic = () => once('room', 10, 8, (g) => {
  const exit = ROOM()!.exit[0] - ROOM()!.x;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 10; x++) {
    const floor = (y >= 2 && y < 6 && x > 0 && x < 9) || (x === exit && y >= 6);
    if (floor) stamp(g, 'room', [Math.floor(mix(x, y) * 5), 9 + (y % 4), 1, 1], x, y);
    else if (y < 2 && x > 0 && x < 9) stamp(g, 'room', x === 3 || x === 6 ? [28, 1 + y, 1, 1] : [17 + (x % 4), 14 + y, 1, 1], x, y);
    else stamp(g, 'room', [7, 2, 1, 1], x, y);
  }
});
/** 가구: 시트 조각과 방 안에서 맨 아랫줄 왼쪽 칸. 원래 막혀 있던 칸 위에만 놓는다. flat = 사람이 늘 위에 선다(침대) */
const FURNITURE: { at: Piece; x: number; y: number; flat?: boolean }[] = [
  { at: [13, 0, 2, 4], x: 1, y: 3, flat: true }, { at: [13, 0, 2, 4], x: 7, y: 3, flat: true },
  { at: [6, 2, 2, 1], x: 1, y: 4 }, { at: [0, 4, 1, 1], x: 1, y: 5 }, { at: [1, 3, 1, 2], x: 3, y: 5 }, { at: [5, 0, 3, 2], x: 6, y: 5 },
];

// ───────── 그리기 (render.ts가 부른다) ─────────
interface Brush {
  setDepth(d: number): void;
  image(src: HTMLCanvasElement, x: number, y: number, w: number, h: number, sx?: number, sy?: number, sw?: number, sh?: number): { setTint(a: number, b?: number, c?: number, d?: number): unknown };
  glow(color: number, alpha: number, x: number, y: number, size: number): void;
}
/** S = 화면에서 한 칸 크기. tintAt = 칸 귀퉁이 밤빛, lit = 불 켜진 건물 */
export function drawMana(stage: Brush, camX: number, camY: number, S: number, season: Season, indoors: boolean, tintAt: (x: number, y: number) => number, lit: ReadonlySet<number>, litAlpha: number) {
  if (!manaOn) return;
  const room = ROOM();
  if (indoors) {
    if (!room) return;
    const X = (room.x - camX) * S, Y = (room.y - camY) * S;
    stage.setDepth(0.005);
    stage.image(roomPic(), X, Y, 10 * S, 8 * S);
    for (const f of FURNITURE) {
      const [, , w, h] = f.at;
      stage.setDepth(f.flat ? 0.006 : 0.1 + (room.y + f.y) * 0.001);
      stage.image(once(`goods|${f.at}`, w, h, (g) => stamp(g, 'goods', f.at, 0, 0)), X + f.x * S, Y + (f.y + 1 - h) * S, w * S, h * S);
    }
    return;
  }
  stage.setDepth(0.005);
  stage.image(groundPic(season), (MANA_AREA.x - camX) * S, (MANA_AREA.y - camY) * S, MANA_AREA.w * S, MANA_AREA.h * S);
  for (const [x, y] of MANA_SHRUBS) {
    stage.setDepth(0.1 + y * 0.001);
    stage.image(manaPiece('shrub', season), (x - camX) * S, (y - 1 - camY) * S, S, 2 * S).setTint(tintAt(x, y));
  }
  for (const h of MANA_HOUSES) {
    const im = houseImg(h);
    const top = h.y + 1 - HOUSE_H;
    // 문 앞 불빛에 지붕까지 환해지지 않게 원래 건물 타일처럼 칸마다 밤빛을 입힌다
    stage.setDepth(0.1 + h.y * 0.001);
    for (let y = 0; y < HOUSE_H; y++) for (let x = 0; x < h.w; x++) {
      const wx = h.x + x, wy = top + y;
      stage.image(im, (wx - camX) * S, (wy - camY) * S, S, S, x * T, y * T, T, T).setTint(tintAt(wx, wy), tintAt(wx + 1, wy), tintAt(wx, wy + 1), tintAt(wx + 1, wy + 1));
    }
    if (litAlpha <= 0 || !lit.has(houseBid(h))) continue;
    stage.setDepth(0.1 + h.y * 0.001 + 0.000005);
    for (const x of houseCells(h).windows) stage.glow(0xffb45a, litAlpha, (h.x + x + 0.5 - camX) * S, (h.y - camY) * S, S * 2);
  }
}

// ───────── 사람 ─────────
const tones = new Map<string, RGB>();
/** 조각 첫 장면의 평균 색 */
function toneOf(layer: string): RGB {
  let c = tones.get(layer);
  if (c) return c;
  const [, g] = canvas(64, 64);
  g.drawImage(art.get(dollFile(layer))!, 0, 0);
  const d = g.getImageData(0, 0, 64, 64).data;
  const sum = [0, 0, 0, 0];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { for (let k = 0; k < 3; k++) sum[k] += d[i + k]; sum[3]++; }
  c = [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]];
  tones.set(layer, c);
  return c;
}
/** 색이 가장 가까운 조각 */
export function nearestTone(list: string[], want: RGB, tone: (layer: string) => RGB): string {
  const far = (l: string) => tone(l).reduce((s, v, k) => s + (v - want[k]) ** 2, 0);
  return list.reduce((a, b) => (far(b) < far(a) ? b : a));
}
/** 한 사람의 겹칠 조각 (몸 → 옷 → 머리 → 모자). 번호와 타고난 색으로만 고르므로 늘 같은 차림이다 */
export function dollLayers(o: { id: number; gender?: 'M' | 'F'; job: string; hair?: RGB; skin?: RGB }, isPlayer: boolean, isClara: boolean, tone = toneOf): string[] {
  if (isPlayer) return [BODIES[0], FOREST[3], DAP[12]];
  if (isClara) return [BODIES[0], APRON[0], BOB[11]];
  const pick = (list: string[], salt: number) => list[Math.floor(mix(o.id + 1, salt) * list.length)];
  const hair = o.gender === 'F' ? BOB : DAP;
  const list = [o.skin ? nearestTone(BODIES, o.skin, tone) : pick(BODIES, 3), pick(o.gender === 'F' ? APRON : FOREST, 5), o.hair ? nearestTone(hair, o.hair, tone) : pick(hair, 7)];
  if (o.job === '농부' || o.job === '농사 품꾼') list.push(pick(HATS, 11));
  return list;
}
const dolls = new Map<string, Anim>();
/** 겹쳐 입힌 사람 한 벌. 한 번 합쳐 두고 같은 차림은 함께 쓴다. 줄은 아래·위·왼쪽·오른쪽 (Anim.cell 규칙) */
export function manaDoll(layers: string[]): Anim {
  const key = layers.join('|');
  let a = dolls.get(key);
  if (a) return a;
  const cell = 64;
  const sheet = (firstRow: number, n: number) => {
    const [c, g] = canvas(n * cell, 4 * cell);
    // 시트의 줄은 아래·위·오른쪽·왼쪽이라 뒤 두 줄을 바꾼다
    for (const l of layers) [0, 1, 3, 2].forEach((from, to) => g.drawImage(art.get(dollFile(l))!, 0, (firstRow + from) * cell, n * cell, cell, 0, to * cell, n * cell, cell));
    return c;
  };
  const idle = sheet(0, 1);
  const [icon, ig] = canvas(12, 12);
  ig.drawImage(idle, 24, 14, 16, 16, 0, 0, 12, 12);
  a = { idle, walk: sheet(4, 6), idleN: 1, walkN: 6, icon, cell, foot: 20, top: 7, cx: 15.5, calm: [0] };
  dolls.set(key, a);
  return a;
}
