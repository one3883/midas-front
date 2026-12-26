// Mana Seed 광장 시험판 (mana-test.html). 본 게임의 세계·저장·지도를 불러오지 않는다.
// 그림은 깃에 올리지 않는 midas/mana-seed/ 에서 읽는다 (재배포 금지). 빌드 목록에 없으므로 배포되지 않는다.
// 조각을 바꾸려면 화면의 [조각 보기]에서 칸 번호를 확인해 아래 PIECE·HOUSES를 고친다.
import claraUrl from '../../../art/portraits/src/clara.png';

const FILES = import.meta.glob<string>(
  ['../../../mana-seed/tilesets/*.png', '../../../mana-seed/npcs/*.png', '../../../mana-seed/character_base/char_a_p1/**/*.png', '../../../mana-seed/icons & objects/*.png'],
  { eager: true, query: '?url', import: 'default' },
);
const T = 16; // Mana Seed 한 칸
const W = 58;
const H = 42;
type Piece = readonly [x: number, y: number, w: number, h: number]; // 시트 칸 단위
type SheetName = 'season' | 'goods' | 'pots' | 'parts';
/** 소품: 시트와 칸. solid = 아래에서 몇 줄을 막는지 (없으면 맨 아랫줄) */
const PIECE = {
  tree: { from: 'season', at: [11, 0, 5, 7] },
  shrub: { from: 'season', at: [1, 8, 1, 2] },
  bush: { from: 'season', at: [2, 8, 2, 2] },
  rock: { from: 'season', at: [3, 14, 2, 2] },
  herb: { from: 'season', at: [0, 8, 1, 1], solid: 0 },
  sprout: { from: 'season', at: [0, 9, 1, 1], solid: 0 },
  hill: { from: 'season', at: [5, 0, 6, 8], solid: 7 },
  fence: { from: 'parts', at: [12, 0, 3, 2] },
  dock: { from: 'parts', at: [1, 0, 3, 5], solid: 0 },
  sack: { from: 'goods', at: [1, 3, 1, 2] },
  basket: { from: 'goods', at: [2, 3, 1, 2] },
  jar: { from: 'goods', at: [3, 3, 1, 2] },
  pot: { from: 'goods', at: [0, 4, 1, 1] },
  stall: { from: 'goods', at: [2, 0, 3, 3], solid: 2 },
  bench: { from: 'goods', at: [10, 2, 3, 2] },
  urn: { from: 'pots', at: [0, 4, 2, 2] },
} as const satisfies Record<string, { from: SheetName; at: Piece; solid?: number }>;
type PieceKind = keyof typeof PIECE;
/** 바닥에 깔리는 것: 사람이 늘 위에 선다 */
const FLAT = new Set<string>(['dock', 'herb', 'sprout']);
/** 집은 시트에 완성본이 없어 조각으로 짓는다. 줄마다 [시트 x, 시트 y], 빈칸은 null. 위 4줄이 지붕, 아래 2줄이 벽 */
type Cell = readonly [number, number] | null;
const row = (y: number, ...xs: (number | null)[]): Cell[] => xs.map(x => (x === null ? null : [x, y]));
const front = (y: number) => row(y, 8, 9, 10, 10, 12);
const HOUSES = {
  small: [row(2, null, 5, 6, null), row(3, 4, 5, 6, 7), row(4, 4, 5, 6, 7), row(5, 4, 5, 6, 7), row(6, 4, 12, 6, 7), row(7, 4, 12, 6, 7)],
  big: [[...front(2), ...row(2, 14)], [...front(3), ...row(3, 14)], row(4, 8, 9, 10, 11, 12, 13), row(5, 8, 9, 10, 11, 12, 13), row(6, 8, 12, 9, 9, 10, 11), row(7, 8, 12, 9, 9, 10, 11)],
  long: [
    [...front(2), ...row(2, 13, 13, 13, 14)], [...front(3), ...row(3, 13, 13, 13, 14)],
    [...row(4, 8, 9, 10, 11, 12, 13), ...row(3, 13, 13, 14)], [...row(5, 8, 9, 10, 11, 12, 13), ...row(3, 13, 13, 14)],
    row(6, 8, 12, 9, 9, 10, 11, 9, 10, 11), row(7, 8, 12, 9, 9, 10, 11, 9, 10, 11),
  ],
  low: [row(2, 8, 13, 13, 13, 14), row(3, 8, 13, 13, 13, 14), row(3, 8, 13, 13, 13, 14), row(6, 8, 12, 9, 10, 11), row(7, 8, 12, 9, 10, 11)],
  tall: [row(2, null, 5, 6, null), row(3, 4, 5, 6, 7), row(4, 4, 5, 6, 7), row(5, 4, 5, 6, 7), row(6, 8, 9, 10, 11), row(7, 8, 9, 10, 11), row(6, 4, 12, 6, 7), row(7, 4, 12, 6, 7)],
} satisfies Record<string, Cell[][]>;
type HouseKind = keyof typeof HOUSES;
/** 지붕 널빤지에만 쓰인 네 가지 붉은색. 기둥 나무와 겹치지 않는다 */
const ROOF_REDS = new Set([0x783f3f, 0xa15e4b, 0x583034, 0xbc866d]);
/** 지붕 색. 붉은 널빤지 점만 밝기를 지키며 이 색으로 바꾼다 (null은 원래 색) */
const ROOFS: (readonly [number, number, number] | null)[] = [null, [112, 128, 160], [160, 128, 82], [104, 136, 104]];
const GRASS = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]];
const MEADOW = [[0, 6], [1, 6], [2, 6], [3, 6], [0, 7], [1, 7], [2, 7], [3, 7]]; // 들꽃 섞인 풀
const DIRT = [[4, 1], [4, 2], [4, 3]];
const WATER = [[12, 13], [13, 13]];
const SEASONS = [['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울']] as const;

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const view = $<HTMLCanvasElement>('view');
const ctx = view.getContext('2d')!;
const touch = matchMedia('(pointer: coarse)').matches;
const hash = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g] as const;
}
const images = new Map<string, HTMLImageElement>();
async function load(path: string) {
  const old = images.get(path);
  if (old) return old;
  const url = FILES[`../../../mana-seed/${path}`];
  if (!url) throw new Error(`그림이 없다: midas/mana-seed/${path}`);
  const im = new Image();
  im.src = url;
  await im.decode();
  images.set(path, im);
  return im;
}

// ───────── 땅 ─────────
// 길·연못 가장자리는 이음 조각 대신 코드로 들쭉날쭉하게 자른다. 조각 이름을 몰라도 이음매가 생기지 않는다.
const box = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => Math.max(x0 - x, x - x1, y0 - y, y - y1);
const plaza = (x: number, y: number) => (Math.hypot((x - 28) / 1.45, y - 20.5) - 5.6) * 1.2;
const field = (x: number, y: number) => box(x, y, 9.4, 35.2, 18.6, 40.4);
const dirtAt = (x: number, y: number) =>
  Math.min(plaza(x, y), field(x, y), box(x, y, 0, 19.4, W, 21.6), box(x, y, 27, 11, 29.2, H), box(x, y, 5, 11, 50, 12.5), box(x, y, 6, 31, 51, 32.5));
const waterAt = (x: number, y: number) => Math.hypot((x - 43) / 1.9, y - 37.4) - 3;
const flowerAt = (x: number, y: number) => Math.min(Math.hypot((x - 51) / 1.4, y - 27) - 3, Math.hypot((x - 17) / 1.6, y - 15.5) - 1.8);

function ground(sheet: HTMLImageElement) {
  const [c, g] = makeCanvas(W * T, H * T);
  const fill = (to: CanvasRenderingContext2D, tiles: number[][]) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [sx, sy] = tiles[Math.floor(hash(x, y) * tiles.length)];
      to.drawImage(sheet, sx * T, sy * T, T, T, x * T, y * T, T, T);
    }
  };
  const patch = (tiles: number[][], shape: (x: number, y: number) => number, rim: string) => {
    for (const [grow, color] of [[0.12, rim], [0, '']] as const) {
      const [m, mg] = makeCanvas(W * T, H * T);
      if (color) { mg.fillStyle = color; mg.fillRect(0, 0, m.width, m.height); } else fill(mg, tiles);
      const [k, kg] = makeCanvas(W * T, H * T);
      for (let y = 0; y < H * T; y += 2) for (let x = 0; x < W * T; x += 2) {
        if (shape(x / T, y / T) + (hash(x >> 2, y >> 2) - 0.5) * 0.3 < grow) kg.fillRect(x, y, 2, 2);
      }
      mg.globalCompositeOperation = 'destination-in';
      mg.drawImage(k, 0, 0);
      g.drawImage(m, 0, 0);
    }
  };
  fill(g, GRASS);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (hash(x + 91, y) > (flowerAt(x, y) < 0 ? 0.9 : 0.12)) continue;
    const [sx, sy] = MEADOW[Math.floor(hash(x, y + 57) * MEADOW.length)];
    g.drawImage(sheet, sx * T, sy * T, T, T, x * T, y * T, T, T);
  }
  patch(DIRT, dirtAt, '#00000038');
  patch(WATER, waterAt, '#2b2227');
  return c;
}

// ───────── 서 있는 것 ─────────
type Prop = { kind: PieceKind | HouseKind; x: number; y: number; roof: number };
const put = (kind: Prop['kind'], ...at: [x: number, y: number, roof?: number][]): Prop[] => at.map(([x, y, roof = 0]) => ({ kind, x, y, roof }));
const props: Prop[] = [
  // 북쪽 골목, 가운데, 남쪽 골목
  ...put('low', [5, 6, 2], [44, 26, 1]), ...put('big', [12, 5], [33, 25, 3]), ...put('tall', [21, 3, 1], [50, 12, 0]), ...put('small', [32, 5, 3], [8, 14], [44, 14, 2], [20, 25, 2]), ...put('long', [38, 5, 1], [8, 25]),
  ...put('hill', [50, 1]),
  ...put('tree', [0, 2], [0, 12], [0, 22], [2, 33], [21, 34], [31, 34], [51, 31], [26, 2], [53, 20], [13, 12], [36, 13]),
  ...put('bush', [18, 9], [36, 9], [17, 29], [39, 29], [49, 36], [33, 35], [5, 29]),
  ...put('shrub', [11, 9], [25, 9], [31, 9], [48, 9], [12, 18], [48, 18], [25, 29], [32, 29], [36, 40], [50, 35]),
  ...put('rock', [48, 9], [34, 38], [49, 38]),
  ...put('fence', [9, 33], [12, 33], [15, 33], [20, 14], [23, 14]),
  ...Array.from({ length: 24 }, (_, i) => put(i % 3 ? 'herb' : 'sprout', [10 + (i % 8), 36 + Math.floor(i / 8) * 1.4])).flat(),
  ...put('dock', [42, 33]),
  ...put('stall', [22, 16], [31, 16], [22, 22]), ...put('bench', [32, 23]),
  ...put('sack', [21, 17], [10, 9], [47, 9], [17, 29.5]), ...put('basket', [25, 17], [34, 17], [36, 30]), ...put('jar', [30, 17], [16, 9.5], [38, 30]),
  ...put('pot', [21, 24], [25, 24], [36, 11], [12, 19], [24, 30]), ...put('urn', [19, 29], [40, 9.5]),
];
const isHouse = (k: Prop['kind']): k is HouseKind => k in HOUSES;
const sizeOf = ({ kind }: Prop) => (isHouse(kind) ? [HOUSES[kind][0].length, HOUSES[kind].length] : [PIECE[kind].at[2], PIECE[kind].at[3]]);
const docks = props.filter(p => p.kind === 'dock');
const onDock = (x: number, y: number) => docks.some(p => x > p.x + 0.3 && x < p.x + 2.7 && y > p.y && y < p.y + 4.8);
const blocked = new Set<number>();
for (const p of props) {
  const [w, h] = sizeOf(p);
  // 나무는 밑동만, 집은 지붕 윗부분을 뺀 몸통을 막는다. 뒤로 돌아가면 가려진다
  const spec: { from?: SheetName; solid?: number } = isHouse(p.kind) ? { solid: h - 2 } : PIECE[p.kind];
  const [x0, x1, y0] = p.kind === 'tree' ? [2, 3, 5] : [0, w, h - (spec.solid ?? 1)];
  for (let y = y0; y < h; y++) for (let x = x0; x < x1; x++) blocked.add(Math.floor(p.y + y) * W + p.x + x);
}
const free = (x: number, y: number) => {
  const tx = Math.floor(x / T);
  const ty = Math.floor(y / T);
  return tx > 0 && ty > 0 && tx < W - 1 && ty < H - 1 && !blocked.has(ty * W + tx) && (waterAt(x / T, y / T) > 0.2 || onDock(x / T, y / T));
};

// ───────── 사람 ─────────
type Dir = 0 | 1 | 2 | 3; // 아래·위·오른쪽·왼쪽
type Actor = { x: number; y: number; dir: Dir; moving: boolean; t: number; sheet: CanvasImageSource; doll: boolean; goal?: [number, number]; wait: number };
/** 몸·옷·머리를 한 장으로 합친다. 매 프레임 겹쳐 그리지 않으려는 것 */
async function doll(...layers: string[]) {
  const [c, g] = makeCanvas(512, 512);
  for (const l of layers) g.drawImage(await load(`character_base/char_a_p1/${l}.png`), 0, 0);
  return c;
}
const NPC_ROW = [0, 2, 1, 3]; // 주민 시트의 줄: 아래·오른쪽·위·왼쪽
function drawActor(a: Actor, cx: number, cy: number) {
  const x = Math.round(a.x) - cx;
  const y = Math.round(a.y) - cy;
  ctx.fillStyle = '#0004';
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 7, 3, 0, 0, 7);
  ctx.fill();
  if (a.doll) {
    const f = a.moving ? Math.floor(a.t / 135) % 6 : 0;
    ctx.drawImage(a.sheet, f * 64, (a.dir + (a.moving ? 4 : 0)) * 64, 64, 64, x - 32, y - 44, 64, 64);
  } else {
    const f = a.moving ? Math.floor(a.t / 180) % 4 : 0;
    ctx.drawImage(a.sheet, f * 32, NPC_ROW[a.dir] * 32, 32, 32, x - 16, y - 31, 32, 32);
  }
}
function walk(a: Actor, dx: number, dy: number, speed: number, dt: number) {
  const d = Math.hypot(dx, dy);
  a.moving = d > 0.01;
  if (!a.moving) return false;
  a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 3) : dy > 0 ? 0 : 1;
  a.t += dt;
  const sx = (dx / d) * speed * dt;
  const sy = (dy / d) * speed * dt;
  const okX = free(a.x + sx, a.y);
  if (okX) a.x += sx;
  const okY = free(a.x, a.y + sy);
  if (okY) a.y += sy;
  return okX || okY;
}
function wander(a: Actor, dt: number) {
  if (a.wait > 0) { a.wait -= dt; a.moving = false; return; }
  a.goal ??= [a.x + (Math.random() - 0.5) * 160, a.y + (Math.random() - 0.5) * 120];
  const dx = a.goal[0] - a.x;
  const dy = a.goal[1] - a.y;
  if (Math.hypot(dx, dy) < 2 || !walk(a, dx, dy, 0.03, dt)) {
    a.goal = undefined;
    a.moving = false;
    a.wait = 600 + Math.random() * 2500;
  }
}

// ───────── 상태와 단추 ─────────
const st = { season: 2, night: false, dark: true, crowd: 12, zoom: 0 };
const grounds: HTMLCanvasElement[] = [];
const sheets: HTMLImageElement[] = [];
const art = {} as Record<Exclude<SheetName, 'season'>, HTMLImageElement>;
const houseArt = new Map<string, HTMLCanvasElement>();
/** 집 한 채를 조각으로 짓고 지붕을 물들인다. 같은 집은 한 번만 만든다 */
function house(kind: HouseKind, roof: number) {
  const key = `${kind}${roof}`;
  const old = houseArt.get(key);
  if (old) return old;
  const rows: Cell[][] = HOUSES[kind];
  const [c, g] = makeCanvas(rows[0].length * T, rows.length * T);
  rows.forEach((line, y) => line.forEach((cell, x) => { if (cell) g.drawImage(art.parts, cell[0] * T, cell[1] * T, T, T, x * T, y * T, T, T); }));
  const to = ROOFS[roof];
  if (to) {
    const img = g.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!ROOF_REDS.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) continue;
      const light = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 1000;
      for (let z = 0; z < 3; z++) d[i + z] = Math.min(255, to[z] * light);
    }
    g.putImageData(img, 0, 0);
  }
  houseArt.set(key, c);
  return c;
}
let hero: Actor;
let clara: Actor;
const crowd: Actor[] = [];
const keys = new Set<string>();
let point: [number, number] | null = null; // 누르고 있는 화면 자리

const button = (label: () => string, act: () => void) => {
  const b = document.createElement('button');
  const show = () => { b.textContent = label(); };
  b.onclick = () => { act(); show(); b.blur(); };
  show();
  $('bar').append(b);
};
button(() => `계절: ${SEASONS[st.season][1]}`, () => { st.season = (st.season + 1) % 4; });
button(() => (st.night ? '밤' : '낮'), () => { st.night = !st.night; });
button(() => `색감: ${st.dark ? '어둡게' : '원본'}`, () => { st.dark = !st.dark; mood(); });
button(() => `주민 ${st.crowd}명`, () => { st.crowd = st.crowd === 12 ? 40 : st.crowd === 40 ? 80 : 12; });
button(() => `크기 ${['보통', '크게', '작게', '전체'][st.zoom]}`, () => { st.zoom = (st.zoom + 1) % 4; resize(); });
button(() => '조각 보기', () => { void openSheet(); });
/** 색은 화면 캔버스에 CSS 필터로 입힌다. 그림을 고치지 않아 언제든 원본과 견줄 수 있다 */
const mood = () => { view.style.filter = st.dark ? 'saturate(.62) brightness(.82) contrast(1.08)' : ''; };

function resize() {
  const dpr = devicePixelRatio || 1;
  const aw = innerWidth * dpr;
  const ah = innerHeight * dpr;
  const fit = Math.max(1, Math.floor(touch ? Math.min(aw / 320, ah / 180) : Math.min(aw / 480, ah / 270)));
  // 지도보다 넓게 보면 빈 곳이 생기므로 그보다 작아지지 않는다
  const s = Math.max(1, Math.ceil(Math.max(aw / (W * T), ah / (H * T))), fit + [0, 1, -1, 0][st.zoom]);
  view.width = Math.min(W * T, Math.ceil(aw / s));
  view.height = Math.min(H * T, Math.ceil(ah / s));
  view.style.width = `${(view.width * s) / dpr}px`;
  view.style.height = `${(view.height * s) / dpr}px`;
  if (st.zoom === 3) {
    // 배치를 한눈에: 지도 전체를 그려 화면에 맞춰 줄인다
    const k = Math.min(innerWidth / (W * T), innerHeight / (H * T));
    view.width = W * T;
    view.height = H * T;
    view.style.width = `${W * T * k}px`;
    view.style.height = `${H * T * k}px`;
  }
  ctx.imageSmoothingEnabled = false;
}

function talk() {
  const near = Math.hypot(hero.x - clara.x, hero.y - clara.y) < 40;
  const el = $('talk');
  if (!el.hidden) { el.hidden = true; return; }
  if (!near) return;
  const im = new Image();
  im.src = claraUrl;
  const p = document.createElement('div');
  p.textContent = '클라라 · [임시] 초상화와 마을 그림이 어울리는지 보는 자리';
  el.replaceChildren(im, p);
  el.hidden = false;
}

/** 시트에 칸 번호를 얹어 보여 준다. 끌어서 고르면 [x, y, 너비, 높이]가 나온다 */
async function openSheet() {
  const el = $('sheet');
  const pick = document.createElement('select');
  for (const [name, path] of [['집', 'tilesets/simplified full timber.png'], ['계절', `tilesets/seasonal sample (${SEASONS[st.season][0]}).png`], ['가구', 'icons & objects/cozy furnishings sampler.png'], ['실내', 'tilesets/home interiors, timber roof.png']]) pick.add(new Option(name, path));
  const close = document.createElement('button');
  close.textContent = '닫기';
  close.onclick = () => { el.hidden = true; };
  const out = document.createElement('span');
  out.textContent = ' 끌어서 고르면 칸 번호가 나옵니다';
  const c = document.createElement('canvas');
  const S = 48;
  let from: [number, number] | null = null;
  const draw = async (sel?: Piece) => {
    const im = await load(pick.value);
    c.width = (im.width / T) * S;
    c.height = (im.height / T) * S;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#4a4a52';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(im, 0, 0, c.width, c.height);
    g.font = '10px sans-serif';
    for (let y = 0; y < c.height / S; y++) for (let x = 0; x < c.width / S; x++) {
      g.strokeStyle = '#0006';
      g.strokeRect(x * S + 0.5, y * S + 0.5, S, S);
      g.fillStyle = '#000a';
      g.fillRect(x * S, y * S, 26, 12);
      g.fillStyle = '#fff';
      g.fillText(`${x},${y}`, x * S + 2, y * S + 10);
    }
    if (sel) { g.strokeStyle = '#ffd35a'; g.lineWidth = 3; g.strokeRect(sel[0] * S, sel[1] * S, sel[2] * S, sel[3] * S); }
  };
  const cell = (e: PointerEvent): [number, number] => [Math.floor(e.offsetX / S), Math.floor(e.offsetY / S)];
  c.onpointerdown = e => { from = cell(e); };
  c.onpointerup = e => {
    if (!from) return;
    const to = cell(e);
    const sel: Piece = [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.abs(to[0] - from[0]) + 1, Math.abs(to[1] - from[1]) + 1];
    out.textContent = ` ${pick.selectedOptions[0].text} [${sel.join(', ')}]`;
    void draw(sel);
  };
  pick.onchange = () => void draw();
  el.replaceChildren(close, pick, out, document.createElement('br'), c);
  el.hidden = false;
  await draw();
}

// ───────── 그리기 ─────────
function glow(x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#ffb45a88');
  g.addColorStop(1, '#ffb45a00');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function drawProp({ kind, roof }: Prop, x: number, y: number) {
  if (st.season === 3 && (kind === 'herb' || kind === 'sprout')) return; // 겨울 밭은 비운다
  if (isHouse(kind)) { ctx.drawImage(house(kind, roof), x, y); return; }
  const { from, at: [sx, sy, w, h] } = PIECE[kind];
  const im = from === 'season' ? sheets[st.season] : art[from];
  const part = (px: number, py: number, pw: number, ph: number, dx = px - sx, dy = py - sy) => ctx.drawImage(im, px * T, py * T, pw * T, ph * T, x + dx * T, y + dy * T, pw * T, ph * T);
  if (kind === 'tree' || kind === 'hill') {
    // 맨 아랫줄 양 끝 칸은 다른 그림이라 빼고 그린다. 언덕 위 빈 가운데는 풀 조각으로 메운다
    if (kind === 'hill') for (const [gx, gy] of [[2, 1], [3, 1], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [3, 3]]) part(0, 1 + ((gx + gy) % 5), 1, 1, gx, gy);
    part(sx, sy, w, h - 1);
    part(sx + 1, sy + h - 1, w - 2, 1);
  } else if (kind === 'dock') [0, 1, 1, 1, 2].forEach((from3, dy) => part(sx, from3, w, 1, 0, dy)); // 테두리 있는 3×3 마루의 가운데 줄을 늘인다
  else part(sx, sy, w, h);
  if (kind === 'stall') [[8, 4, 0.7, 0.4], [9, 4, 1.4, 0.4], [8, 4, 0.7, 1.1], [10, 4, 1.4, 1.1]].forEach(([px, py, dx, dy]) => part(px, py, 1, 1, dx, dy));
}
function draw() {
  const cx = Math.round(Math.max(0, Math.min(W * T - view.width, hero.x - view.width / 2)));
  const cy = Math.round(Math.max(0, Math.min(H * T - view.height, hero.y - view.height / 2)));
  grounds[st.season] ??= ground(sheets[st.season]);
  ctx.drawImage(grounds[st.season], cx, cy, view.width, view.height, 0, 0, view.width, view.height);
  const items: { y: number; draw: () => void }[] = [];
  for (const p of props) {
    const [w, h] = sizeOf(p);
    const x = p.x * T - cx;
    const y = p.y * T - cy;
    if (x > view.width || y > view.height || x + w * T < 0 || y + h * T < 0) continue;
    const { kind } = p;
    items.push({ y: FLAT.has(kind) ? 0 : (p.y + h) * T - (kind === 'tree' ? 10 : 2), draw: () => drawProp(p, x, y) });
  }
  for (const a of [hero, clara, ...crowd.slice(0, st.crowd)]) {
    if (a.x < cx - 32 || a.y < cy - 8 || a.x > cx + view.width + 32 || a.y > cy + view.height + 48) continue;
    items.push({ y: a.y, draw: () => drawActor(a, cx, cy) });
  }
  items.sort((a, b) => a.y - b.y).forEach(i => i.draw());
  if (!st.night) return;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#39406e';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of props) if (isHouse(p.kind)) glow((p.x + sizeOf(p)[0] - 1) * T - cx, (p.y + sizeOf(p)[1] - 1) * T - cy, 40);
  glow(hero.x - cx, hero.y - cy - 12, 36);
  ctx.globalCompositeOperation = 'source-over';
}

const begun = performance.now();
let loadMs = 0;
let last = 0;
let frames = 0;
let worst = 0;
let busy = 0;
let since = 0;
function loop(now: number) {
  const gap = last ? now - last : 16;
  const dt = Math.min(50, gap);
  last = now;
  const t0 = performance.now();
  let dx = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
  let dy = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'));
  if (point) {
    const s = view.clientWidth / view.width;
    const cx = Math.max(0, Math.min(W * T - view.width, hero.x - view.width / 2));
    const cy = Math.max(0, Math.min(H * T - view.height, hero.y - view.height / 2));
    dx = point[0] / s + cx - hero.x;
    dy = point[1] / s + cy - hero.y;
    if (Math.hypot(dx, dy) < 4) dx = dy = 0;
  }
  walk(hero, dx, dy, 0.075, dt);
  wander(clara, dt);
  for (const a of crowd.slice(0, st.crowd)) wander(a, dt);
  draw();
  busy += performance.now() - t0;
  frames++;
  worst = Math.max(worst, gap);
  if (now - since > 1000) {
    $('info').textContent = `초당 ${Math.round((frames * 1000) / (now - since))}장 · 계산 ${(busy / frames).toFixed(1)}ms · 가장 끊긴 틈 ${Math.round(worst)}ms · 불러오기 ${Math.round(loadMs)}ms · ${view.width}×${view.height}`;
    since = now;
    frames = worst = busy = 0;
  }
  requestAnimationFrame(loop);
}

async function start() {
  for (const [key] of SEASONS) sheets.push(await load(`tilesets/seasonal sample (${key}).png`));
  art.goods = await load('icons & objects/cozy furnishings sampler.png');
  art.pots = await load('icons & objects/breakable pots (gray).png');
  art.parts = await load('tilesets/simplified full timber.png');
  const at = (x: number, y: number, sheet: CanvasImageSource, isDoll: boolean): Actor => ({ x: x * T, y: y * T, dir: 0, moving: false, t: 0, sheet, doll: isDoll, wait: Math.random() * 2000 });
  hero = at(28, 21, await doll('char_a_p1_0bas_humn_v01', '1out/char_a_p1_1out_fstr_v04', '4har/char_a_p1_4har_dap1_v13'), true);
  clara = at(29.6, 21, await doll('char_a_p1_0bas_humn_v01', '1out/char_a_p1_1out_pfpn_v01', '4har/char_a_p1_4har_bob1_v12'), true);
  clara.wait = 6000;
  const people: HTMLImageElement[] = [];
  for (const who of ['man', 'woman']) for (const v of [1, 2, 3, 4]) people.push(await load(`npcs/npc ${who} A v0${v}.png`));
  for (let i = 0; crowd.length < 80; i++) {
    const x = 3 + hash(i, 1) * (W - 6);
    const y = 11 + hash(i, 2) * 24;
    if (free(x * T, y * T)) crowd.push(at(x, y, people[crowd.length % people.length], false));
  }
  addEventListener('resize', resize);
  addEventListener('keydown', e => {
    if ((e.key === 'e' || e.key === ' ') && !e.repeat) talk();
    keys.add(e.key.toLowerCase());
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  view.onpointerdown = e => {
    view.setPointerCapture(e.pointerId);
    const s = view.clientWidth / view.width;
    const cx = Math.max(0, Math.min(W * T - view.width, hero.x - view.width / 2));
    const cy = Math.max(0, Math.min(H * T - view.height, hero.y - view.height / 2));
    if (!$('talk').hidden || Math.hypot(e.offsetX / s + cx - clara.x, e.offsetY / s + cy - (clara.y - 14)) < 18) talk();
    else point = [e.offsetX, e.offsetY];
  };
  view.onpointermove = e => { if (point) point = [e.offsetX, e.offsetY]; };
  view.onpointerup = view.onpointercancel = () => { point = null; };
  mood();
  resize();
  loadMs = performance.now() - begun;
  requestAnimationFrame(loop);
}
start().catch((e: unknown) => { $('info').textContent = `시작하지 못했다: ${e instanceof Error ? e.message : String(e)}`; });
