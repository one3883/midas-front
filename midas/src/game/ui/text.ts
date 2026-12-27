// 픽셀 한글 글씨 (갈무리 비트맵 글꼴, SIL OFL 1.1).
//
// 벡터 글꼴을 작게 그리면 획이 반 픽셀에 걸려 뭉개지므로, 갈무리의 BDF(픽셀이 정해진 원본)를
// scripts/build-font.mjs가 바꿔 둔 public/fonts/*.bin을 읽어 점 단위로 찍는다. 그래서 언제나 또렷하다.
// 영문·숫자는 Mana Seed 글꼴(묶은 font.png)이 있으면 그것으로 바꾼다 (dressFonts).
// 화면은 기준 1점을 2~3점으로 촘촘하게 그리므로(render/screen.ts DENSITY) 글씨는 그만큼 더 자세한 글꼴로 찍는다 (FACES).
// 한 번 만든 글자 줄 그림은 캐시에 두고 다시 쓴다.

import { DENSITY, ctx } from '../render/screen';
import { FONT_CELL, FONT_ROW } from './manaUi';

/** 글꼴: 7 = 작은 글씨, 9 = 본문, 11 = 이름·제목 */
export type FontKey = 7 | 9 | 11;

interface Glyph {
  dw: number; // 다음 글자까지 폭
  w: number;
  h: number;
  xo: number;
  yo: number;
  bits: Uint8Array; // 한 줄에 ceil(w/8) 바이트
}
interface BitmapFont {
  base: number; // 줄 위에서 기준선까지
  line: number; // 줄 높이
  glyphs: Map<number, Glyph>;
}

type Source = FontKey | 14;
const fonts = {} as Record<Source, BitmapFont>;

/** 줄 높이와 줄 위에서 기준선까지 (기준 점). 글꼴이 바뀌어도 화면 배치는 이 값 그대로다 */
const LINE: Record<FontKey, number> = { 7: 9, 9: 11, 11: 14 };
interface Face {
  src: Source; // 찍을 글꼴
  dot: number; // 글꼴 한 점을 캔버스 몇 점으로
  base: number; // 줄 위에서 기준선까지 (캔버스 점)
  bold?: boolean; // 세로획을 한 점 굵게
  smooth?: boolean; // 두 배로 키우며 계단진 귀퉁이를 메운다
}
/** 촘촘함(DENSITY)마다 쓰는 글꼴. 2일 때 작은 글씨와 본문이 16점 글꼴(갈무리14)이다 */
const FACES: Record<number, Record<FontKey, Face>> = {
  1: { 7: { src: 7, dot: 1, base: 8 }, 9: { src: 9, dot: 1, base: 10 }, 11: { src: 11, dot: 1, base: 12 } },
  2: { 7: { src: 14, dot: 1, base: 16, bold: true }, 9: { src: 14, dot: 1, base: 18, bold: true }, 11: { src: 11, dot: 2, base: 24, smooth: true } },
  3: { 7: { src: 11, dot: 2, base: 24 }, 9: { src: 14, dot: 2, base: 30 }, 11: { src: 11, dot: 3, base: 36 } },
};
const faceOf = (f: FontKey) => FACES[DENSITY][f];

/** 글꼴 파일을 읽어 둔다 (게임 시작 전에 한 번) */
export async function loadFonts() {
  await Promise.all(
    ([7, 9, 11, 14] as Source[]).map(async (k) => {
      const buf = await (await fetch(`/fonts/Galmuri${k}.bin`)).arrayBuffer();
      const v = new DataView(buf);
      const u8 = new Uint8Array(buf);
      let o = 4; // 'GMF1'
      const base = v.getUint8(o++);
      const line = v.getUint8(o++);
      const n = v.getUint32(o, true);
      o += 4;
      const glyphs = new Map<number, Glyph>();
      for (let i = 0; i < n; i++) {
        const cp = v.getUint32(o, true);
        o += 4;
        const dw = v.getInt8(o++);
        const w = v.getUint8(o++);
        const h = v.getUint8(o++);
        const xo = v.getInt8(o++);
        const yo = v.getInt8(o++);
        const len = Math.ceil(w / 8) * h;
        glyphs.set(cp, { dw, w, h, xo, yo, bits: u8.subarray(o, o + len) });
        o += len;
      }
      fonts[k] = { base, line, glyphs };
    }),
  );
}

/**
 * 영문·숫자·기호를 Mana Seed 글꼴로 바꾼다 (한글은 그 글꼴에 없어 갈무리 그대로다). sheet = 묶은 font.png
 * 칸 맨 윗줄의 점 수가 글자 폭이고, 그 아래가 글자다. 띄어쓰기 폭은 한글에 맞춘 갈무리 것을 쓴다
 */
export function dressFonts(sheet: HTMLImageElement) {
  const { w, h, base, from, to } = FONT_CELL;
  const c = document.createElement('canvas');
  c.width = sheet.width;
  c.height = sheet.height;
  const g = c.getContext('2d')!;
  g.drawImage(sheet, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height).data;
  for (const k of [7, 9, 11] as FontKey[]) {
    for (let cp = from; cp <= to; cp++) {
      const on = (x: number, y: number) => px[((FONT_ROW[k] * h + y) * c.width + (cp - from) * w + x) * 4 + 3] > 0;
      let dw = 0;
      while (dw < w && on(dw, 0)) dw++;
      if (!dw) continue; // 글꼴에 없는 글자
      const bits = new Uint8Array(2 * (h - 1));
      for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) bits[(y - 1) * 2 + (x >> 3)] |= 0x80 >> (x & 7);
      fonts[k].glyphs.set(cp, { dw, w, h: h - 1, xo: 0, yo: base - h, bits });
    }
  }
  cache.clear();
}

export const lineH = (f: FontKey) => (fonts[f] ? LINE[f] : 11);

/** 갈무리14에 없는 기호는 11에서 빌리고, 거기도 없으면 '?' */
const glyphOf = (f: BitmapFont, ch: string) => f.glyphs.get(ch.codePointAt(0)!) ?? fonts[11].glyphs.get(ch.codePointAt(0)!) ?? f.glyphs.get(0x3f)!;
const dotsWide = (s: string, f: BitmapFont) => { let w = 0; for (const ch of s) w += glyphOf(f, ch).dw; return w; };

export function textWidth(s: string, f: FontKey = 9): number {
  const face = faceOf(f), font = fonts[face.src];
  if (!font) return s.length * 6;
  return Math.ceil((dotsWide(s, font) * face.dot) / DENSITY);
}

const cache = new Map<string, HTMLCanvasElement>();

/** 글자 줄 하나를 점으로 찍은 작은 그림 (캔버스 점 크기) */
function render(s: string, f: FontKey, color: string): HTMLCanvasElement {
  const key = `${DENSITY}|${f}|${color}|${s}`;
  let c = cache.get(key);
  if (c) return c;
  if (cache.size > 1000) cache.clear();
  const face = faceOf(f), font = fonts[face.src], { dot } = face;
  const w = Math.max(1, dotsWide(s, font)) + 1, h = Math.ceil((LINE[f] * DENSITY) / dot) + 2, base = face.base / dot; // 굵은 획과 아래로 뻗는 글자(g, p)가 잘리지 않게 조금 넉넉히
  const on = new Uint8Array(w * h);
  let pen = 0;
  for (const ch of s) {
    const gl = glyphOf(font, ch);
    const bpr = Math.ceil(gl.w / 8);
    const thick = face.bold && !'WMwm%@#&'.includes(ch); // 획이 빽빽한 글자는 굵게 하면 뭉친다
    const top = base - gl.h - gl.yo; // BDF: yoff는 기준선에서 그림 아래끝까지
    for (let y = 0; y < gl.h; y++) for (let x = 0; x < gl.w; x++) {
      if (!(gl.bits[y * bpr + (x >> 3)] & (0x80 >> (x & 7)))) continue;
      const px = pen + gl.xo + x, py = top + y;
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      on[py * w + px] = 1;
      if (thick && px + 1 < w) on[py * w + px + 1] = 1;
    }
    pen += gl.dw;
  }
  c = document.createElement('canvas');
  c.width = w * dot;
  c.height = h * dot;
  const g = c.getContext('2d')!;
  const im = g.createImageData(c.width, c.height);
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? on[y * w + x] : 0);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const gx = (x / dot) | 0, gy = (y / dot) | 0;
    let v = at(gx, gy);
    if (face.smooth) { // 두 배로 키울 때 비스듬한 획의 계단을 메운다 (scale2x)
      const up = at(gx, gy - 1), down = at(gx, gy + 1), left = at(gx - 1, gy), right = at(gx + 1, gy);
      const side = x % 2 ? right : left, edge = y % 2 ? down : up;
      if (up !== down && left !== right && side === edge) v = side;
    }
    if (v) im.data.set([rgb[0], rgb[1], rgb[2], 255], (y * c.width + x) * 4);
  }
  g.putImageData(im, 0, 0);
  cache.set(key, c);
  return c;
}

export const INK = '#f4ead2'; // UI Overhaul 창 위 기본 글씨
export const GOLD = '#ffd068'; // 이름·강조
export const DIM = '#d4c2a6'; // 보조 설명 글씨
export const DARK = '#3a2418'; // 밝은 꼬리표·양피지 위 글씨

/** 글씨 한 줄 (x, y = 줄의 왼쪽 위). shadow를 주면 오른쪽 아래로 한 칸 그림자 (지도 위에서 읽히게) */
export function text(s: string, x: number, y: number, f: FontKey = 9, color = INK, shadow?: string) {
  if (!s || !fonts[f]) return;
  const put = (color: string, dx: number) => {
    const c = render(s, f, color);
    ctx.drawImage(c, Math.round(x) + dx, Math.round(y) + dx, c.width / DENSITY, c.height / DENSITY);
  };
  if (shadow) put(shadow, 1 / Math.min(2, DENSITY)); // 획이 가늘어진 만큼 그림자도 가깝게
  put(color, 0);
}

/** 캔버스 그리기 영역을 사각형 안으로 잘라(clip) 글자가 창 밖으로 삐져나오지 않게 한다 */
export function clipRect(x: number, y: number, w: number, h: number, fn: () => void) {
  if (!ctx || w <= 0 || h <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.clip();
  try {
    fn();
  } finally {
    ctx.restore();
  }
}

/** 폭 maxW 안에 들어가게 줄을 나눈다. 띄어쓰기에서 먼저 나누고, 긴 낱말은 글자 단위로 */
export function wrap(s: string, f: FontKey, maxW: number): string[] {
  const safeMaxW = Math.max(4, Math.floor(maxW));
  const out: string[] = [];
  for (const para of s.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const tryLine = line ? `${line} ${word}` : word;
      if (textWidth(tryLine, f) <= safeMaxW) {
        line = tryLine;
        continue;
      }
      if (line) out.push(line);
      line = '';
      for (const ch of word) {
        if (line && textWidth(line + ch, f) > safeMaxW) {
          out.push(line);
          line = ch;
        } else line += ch;
      }
    }
    out.push(line);
  }
  return out;
}

/** 좁은 칸에 적는 값. 만 닢부터는 '1만', '1.2만'으로 줄인다 (정확한 값은 고르면 나온다) */
export const shortPrice = (n: number) => (n < 10000 ? String(n) : `${Math.floor(n / 1000) / 10}만`);

/** 폭을 넘으면 뒤를 …로 자른다 */
export function clip(s: string, f: FontKey, maxW: number): string {
  if (maxW <= 0) return '';
  if (textWidth(s, f) <= maxW) return s;
  let t = s;
  while (t && textWidth(t + '…', f) > maxW) t = t.slice(0, -1);
  if (t) return t + '…';
  return s[0] && textWidth(s[0], f) <= maxW ? s[0] : '';
}
