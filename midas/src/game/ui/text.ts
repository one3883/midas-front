// 픽셀 한글 글씨 (갈무리 비트맵 글꼴, SIL OFL 1.1).
//
// 벡터 글꼴을 작게 그리면 획이 반 픽셀에 걸려 뭉개지므로, 갈무리의 BDF(픽셀이 정해진 원본)를
// scripts/build-font.mjs가 바꿔 둔 public/fonts/*.bin을 읽어 점 단위로 찍는다. 그래서 언제나 또렷하다.
// 한 번 만든 글자 줄 그림은 캐시에 두고 다시 쓴다.

import { ctx } from '../render/screen';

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

const fonts = {} as Record<FontKey, BitmapFont>;

/** 글꼴 파일을 읽어 둔다 (게임 시작 전에 한 번) */
export async function loadFonts() {
  await Promise.all(
    ([7, 9, 11] as FontKey[]).map(async (k) => {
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

export const lineH = (f: FontKey) => fonts[f]?.line ?? 11;

const glyphOf = (f: BitmapFont, ch: string) => f.glyphs.get(ch.codePointAt(0)!) ?? f.glyphs.get(0x3f)!; // 없는 글자는 '?'

export function textWidth(s: string, f: FontKey = 9): number {
  const font = fonts[f];
  if (!font) return s.length * 6;
  let w = 0;
  for (const ch of s) w += glyphOf(font, ch).dw;
  return w;
}

const cache = new Map<string, HTMLCanvasElement>();

/** 글자 줄 하나를 점으로 찍은 작은 그림 */
function render(s: string, f: FontKey, color: string): HTMLCanvasElement {
  const key = `${f}|${color}|${s}`;
  let c = cache.get(key);
  if (c) return c;
  if (cache.size > 1000) cache.clear();
  const font = fonts[f];
  c = document.createElement('canvas');
  c.width = Math.max(1, textWidth(s, f));
  c.height = font.line;
  const g = c.getContext('2d')!;
  const im = g.createImageData(c.width, c.height);
  const r = parseInt(color.slice(1, 3), 16);
  const gg = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  let pen = 0;
  for (const ch of s) {
    const gl = glyphOf(font, ch);
    const bpr = Math.ceil(gl.w / 8);
    const top = font.base - gl.h - gl.yo; // BDF: yoff는 기준선에서 그림 아래끝까지
    for (let y = 0; y < gl.h; y++) {
      for (let x = 0; x < gl.w; x++) {
        if (!(gl.bits[y * bpr + (x >> 3)] & (0x80 >> (x & 7)))) continue;
        const px = pen + gl.xo + x;
        const py = top + y;
        if (px < 0 || py < 0 || px >= c.width || py >= c.height) continue;
        const k = (py * c.width + px) * 4;
        im.data[k] = r;
        im.data[k + 1] = gg;
        im.data[k + 2] = b;
        im.data[k + 3] = 255;
      }
    }
    pen += gl.dw;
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
  if (shadow) ctx.drawImage(render(s, f, shadow), Math.round(x) + 1, Math.round(y) + 1);
  ctx.drawImage(render(s, f, color), Math.round(x), Math.round(y));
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

/** 폭을 넘으면 뒤를 …로 자른다 */
export function clip(s: string, f: FontKey, maxW: number): string {
  if (maxW <= 0) return '';
  if (textWidth(s, f) <= maxW) return s;
  let t = s;
  while (t && textWidth(t + '…', f) > maxW) t = t.slice(0, -1);
  if (t) return t + '…';
  return s[0] && textWidth(s[0], f) <= maxW ? s[0] : '';
}
