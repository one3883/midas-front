// 갈무리 비트맵 글꼴(BDF)을 게임용 작은 바이너리로 바꾼다 → public/fonts/Galmuri{7,9,11,14}.bin
//
// 왜? 벡터 글꼴(woff2)을 10px처럼 작게 그리면 획이 반 픽셀에 걸려 뭉개진다 ('례', '계' 같은 글자).
// BDF에는 글자마다 픽셀이 정해져 있어서 그대로 찍으면 언제나 또렷하다.
// 갈무리 글꼴: SIL Open Font License 1.1 (node_modules/galmuri/ofl.md)
//
// 파일 형식 (작은 끝 순서, little-endian)
//   'GMF1' | u8 base(줄 위에서 기준선까지) | u8 line(줄 높이) | u32 글자 수
//   글자마다: u32 코드 | i8 다음 글자까지 폭 | u8 w | u8 h | i8 xoff | i8 yoff | 비트맵 (한 줄에 ceil(w/8) 바이트 × h줄)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const src = join(root, 'node_modules/galmuri/dist');
const out = join(root, 'public/fonts');
mkdirSync(out, { recursive: true });

/** 게임에 필요한 글자 범위 */
const RANGES = [
  [0x20, 0x7e], // 영문·숫자·기호
  [0xa0, 0xff], // 라틴-1 기호 (·, × 등)
  [0x2010, 0x206f], // 문장부호 (“ ” ‘ ’ … † ※ —)
  [0x2100, 0x215f], // ℃
  [0x2190, 0x21ff], // 화살표
  [0x2500, 0x25ff], // 상자·도형 (▶ ▼ ■)
  [0x2600, 0x26ff], // 기호 (★ ☆)
  [0x3000, 0x303f], // 한중일 문장부호 (「」 등)
  [0x3131, 0x318e], // 한글 자모
  [0xac00, 0xd7a3], // 한글 음절 전부
  [0xff01, 0xff5e], // 전각 문자
];
const keep = (cp) => RANGES.some(([a, b]) => cp >= a && cp <= b);

for (const name of ['Galmuri7', 'Galmuri9', 'Galmuri11', 'Galmuri14']) {
  const lines = readFileSync(join(src, `${name}.bdf`), 'utf8').split('\n');
  const descent = +lines.find((l) => l.startsWith('FONT_DESCENT')).split(' ')[1];
  const glyphs = [];
  let g = null;
  let inBitmap = false;
  for (const raw of lines) {
    const l = raw.trim();
    if (l.startsWith('STARTCHAR')) g = { rows: [] };
    else if (!g) continue;
    else if (l.startsWith('ENCODING')) g.cp = +l.split(' ')[1];
    else if (l.startsWith('DWIDTH')) g.dw = +l.split(' ')[1];
    else if (l.startsWith('BBX')) [g.w, g.h, g.xo, g.yo] = l.split(' ').slice(1).map(Number);
    else if (l === 'BITMAP') inBitmap = true;
    else if (l === 'ENDCHAR') {
      if (g.cp >= 0 && keep(g.cp)) glyphs.push(g);
      g = null;
      inBitmap = false;
    } else if (inBitmap) g.rows.push(l);
  }
  // 줄 높이: 한글 '가'의 높이를 기준으로 위 1px 여백, 아래는 글꼴의 아랫부분(descent)
  const ga = glyphs.find((x) => x.cp === 0xac00);
  const base = ga.h + ga.yo + 1;
  const lineH = base + descent;
  let size = 4 + 2 + 4;
  for (const x of glyphs) size += 9 + Math.ceil(x.w / 8) * x.h;
  const buf = Buffer.alloc(size);
  let o = 0;
  buf.write('GMF1', o);
  o += 4;
  buf.writeUInt8(base, o++);
  buf.writeUInt8(lineH, o++);
  buf.writeUInt32LE(glyphs.length, o);
  o += 4;
  for (const x of glyphs) {
    buf.writeUInt32LE(x.cp, o);
    o += 4;
    buf.writeInt8(x.dw, o++);
    buf.writeUInt8(x.w, o++);
    buf.writeUInt8(x.h, o++);
    buf.writeInt8(x.xo, o++);
    buf.writeInt8(x.yo, o++);
    const bpr = Math.ceil(x.w / 8);
    for (let r = 0; r < x.h; r++) {
      const hex = x.rows[r] ?? '';
      for (let b = 0; b < bpr; b++) buf.writeUInt8(parseInt(hex.slice(b * 2, b * 2 + 2) || '0', 16), o++);
    }
  }
  writeFileSync(join(out, `${name}.bin`), buf);
  console.log(`[font] ${name}: ${glyphs.length}자, 기준선 ${base}px, 줄 ${lineH}px, ${(size / 1024).toFixed(0)}KB`);
}
