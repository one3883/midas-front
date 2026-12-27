// 점 글꼴(TTF)의 글자를 점으로 읽는다. Mana Seed 글꼴은 획이 모두 네모 점이라, 점 하나의 한가운데가 획 안인지만 보면 된다.
// 돌려주는 것: { dw(다음 글자까지 폭), w, h, xo, top(기준선에서 위로 몇 점), on(x, y) } 또는 null(글꼴에 없는 글자)
import { readFileSync } from 'node:fs';

export function pixelFont(file) {
  const b = readFileSync(file), at = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) at[b.toString('latin1', 12 + i * 16, 16 + i * 16)] = b.readUInt32BE(20 + i * 16);
  const long = b.readInt16BE(at.head + 50), wide = b.readUInt16BE(at.hhea + 34);
  const loca = (g) => at.glyf + (long ? b.readUInt32BE(at.loca + g * 4) : b.readUInt16BE(at.loca + g * 2) * 2);
  const advance = (g) => b.readUInt16BE(at.hmtx + Math.min(g, wide - 1) * 4);
  let map = 0;
  for (let i = 0; i < b.readUInt16BE(at.cmap + 2); i++) { const o = at.cmap + b.readUInt32BE(at.cmap + 8 + i * 8); if (b.readUInt16BE(o) === 4) map = o; }
  if (!map) throw new Error(`${file}: 글자표(cmap 4)가 없다`);
  const seg = b.readUInt16BE(map + 6) / 2;
  const glyphOf = (cp) => {
    for (let k = 0; k < seg; k++) {
      if (cp > b.readUInt16BE(map + 14 + k * 2)) continue;
      const s = map + 16 + (seg + k) * 2, start = b.readUInt16BE(s), delta = b.readUInt16BE(s + seg * 2), ro = s + seg * 4, off = b.readUInt16BE(ro);
      if (cp < start) return 0;
      const g = off ? b.readUInt16BE(ro + off + (cp - start) * 2) : cp;
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  /** 획의 선분 [x1, y1, x2, y2] */
  const edges = (g) => {
    let p = loca(g);
    if (loca(g + 1) === p) return [];
    const n = b.readInt16BE(p);
    p += 10;
    const out = [];
    if (n < 0) { // 다른 글자를 모아 만든 글자
      for (let more = true; more;) {
        const f = b.readUInt16BE(p), part = b.readUInt16BE(p + 2);
        const [dx, dy] = f & 1 ? [b.readInt16BE(p + 4), b.readInt16BE(p + 6)] : [b.readInt8(p + 4), b.readInt8(p + 5)];
        if (f & 0xc8) throw new Error(`${file}: 늘려 쓴 글자 조각은 읽지 못한다`);
        for (const [a, c, d, e] of edges(part)) out.push([a + dx, c + dy, d + dx, e + dy]);
        p += f & 1 ? 8 : 6;
        more = !!(f & 0x20);
      }
      return out;
    }
    const ends = Array.from({ length: n }, (_, i) => b.readUInt16BE(p + i * 2));
    p += n * 2;
    p += 2 + b.readUInt16BE(p);
    const count = ends[n - 1] + 1, flags = [];
    while (flags.length < count) { const f = b[p++]; flags.push(f); if (f & 8) for (let r = b[p++]; r > 0; r--) flags.push(f); }
    const axis = (short, same) => { let v = 0; return flags.map((f) => { if (f & short) v += f & same ? b[p++] : -b[p++]; else if (!(f & same)) { v += b.readInt16BE(p); p += 2; } return v; }); };
    const xs = axis(2, 16), ys = axis(4, 32);
    let from = 0;
    for (const end of ends) { for (let i = from; i <= end; i++) { const j = i === end ? from : i + 1; out.push([xs[i], ys[i], xs[j], ys[j]]); } from = end + 1; }
    return out;
  };
  const unit = 128; // Mana Seed 글꼴은 모두 점 하나가 128이다
  return (cp) => {
    const g = glyphOf(cp);
    if (!g) return null;
    const lines = edges(g), dw = Math.round(advance(g) / unit);
    if (!lines.length) return { dw, w: 0, h: 0, xo: 0, top: 0, on: () => false };
    const xs = lines.map((l) => Math.round(l[0] / unit)), ys = lines.map((l) => Math.round(l[1] / unit));
    const xo = Math.min(...xs), top = Math.max(...ys), w = Math.max(...xs) - xo, h = top - Math.min(...ys);
    const on = (x, y) => {
      const px = (xo + x + 0.5) * unit, py = (top - y - 0.5) * unit;
      let turn = 0;
      for (const [x1, y1, x2, y2] of lines) if ((y1 > py) !== (y2 > py) && x1 + ((py - y1) / (y2 - y1)) * (x2 - x1) > px) turn += y2 > y1 ? 1 : -1;
      return turn !== 0;
    };
    return { dw, w, h, xo, top, on };
  };
}
