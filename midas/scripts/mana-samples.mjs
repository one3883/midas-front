// Mana Seed 팩의 견본 그림에서 완성본 집을 오려 '@h6v2' 같은 이름의 시트로 만든다. pack-mana.mjs가 부른다.
// 견본은 배경까지 한 장이라, 집 시트에 없는 색을 가장자리부터 지우고 가장 큰 덩어리만 남긴다. 옮기고 지우고 팩의 다른 색판으로 바꾸기만 한다.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import zlib from 'node:zlib';
import pngjs from 'pngjs';

const { PNG } = pngjs;
const MOCKUPS = { h1: 'house 01', h2: 'house 02', h3: 'house 03', h4: 'house 04', h5: 'house 05', h6: 'house 06', h7: 'house 07', h9: 'house 9', st: 'stables, cutaway' };
/** 견본에서 계단 그늘이 져 집 시트에 없는 색이 된 벽 [x, y, 너비, 높이]. 배경으로 알고 지우지 않게 한다 */
const SHADED = { h9: [109, 537, 50, 46] };
const rgb = (d, i) => (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];

/** 지울 칸(bg)을 뺀 그림에서 가장 큰 덩어리의 네모 */
function largest(bg, w, h) {
  const id = new Int32Array(w * h);
  let best = 0, most = 0, n = 0;
  for (let s = 0; s < w * h; s++) {
    if (bg[s] || id[s]) continue;
    id[s] = ++n;
    const todo = [s];
    let count = 0;
    while (todo.length) {
      const i = todo.pop(), x = i % w, y = (i / w) | 0;
      count++;
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const j = b * w + a;
        if (a >= 0 && b >= 0 && a < w && b < h && !bg[j] && !id[j]) { id[j] = n; todo.push(j); }
      }
    }
    if (count > most) [most, best] = [count, n];
  }
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let i = 0; i < w * h; i++) if (id[i] === best) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { keep: (i) => id[i] === best, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** 폐허 집: 집의 칸마다 폐허 시트에서 꼭 맞는 짝 칸을 찾아 바꾼다 */
function ruin(house, sheets) {
  const found = [], { width: W, height: H, data: D } = house;
  for (const s of sheets) for (let ty = 0; ty < s.height / 16; ty++) for (let tx = 0; tx < s.width / 16; tx++) {
    const pts = [];
    for (let b = 0; b < 16; b++) for (let a = 0; a < 16; a++) {
      const i = ((ty * 16 + b) * s.width + tx * 16 + a) * 4;
      if (s.data[i + 3] > 200 && rgb(s.data, i)) pts.push([a, b, rgb(s.data, i)]);
    }
    if (pts.length < 50) continue;
    let best = 0, bx = 0, by = 0;
    for (let oy = -8; oy < H - 8; oy++) for (let ox = -8; ox < W - 8; ox++) {
      let m = 0;
      for (let k = 0; k < pts.length; k++) {
        const [a, b, c] = pts[k], x = ox + a, y = oy + b;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const j = (y * W + x) * 4;
        if (D[j + 3] && rgb(D, j) === c) m++;
        if (k === 40 && m < 8) break;
      }
      if (m > best) [best, bx, by] = [m, ox, oy];
    }
    if (best / pts.length > 0.3 && best > 45) found.push({ s, tx, ty, bx, by, fit: best / pts.length });
  }
  const out = PNG.sync.read(PNG.sync.write(house)), used = [];
  for (const { s, tx, ty, bx, by } of found.sort((a, b) => b.fit - a.fit)) {
    if (used.some(([x, y]) => Math.abs(x - bx) < 16 && Math.abs(y - by) < 16)) continue;
    used.push([bx, by]);
    for (let b = 0; b < 16; b++) for (let a = 0; a < 16; a++) {
      const x = bx + a, y = by + b, i = ((ty * 16 + b) * s.width + tx * 16 + a) * 4, j = (y * W + x) * 4;
      if (x < 0 || y < 0 || x >= W || y >= H || !out.data[j + 3]) continue;
      out.data.set(s.data[i + 3] > 200 ? s.data.subarray(i, i + 3) : [26, 24, 33], j);
    }
  }
  return out;
}

/** 성채 뜰의 돌바닥과 돌판 타일 (exterior v01 시트의 번호) */
const COURT_FLOOR = new Set([38, 39, 40, 54, 55, 56, 160, 161, 162, 176, 177, 178]);
/** 성채 견본 지도(tmx)를 한 장으로 그린다. 마을 회관과 남문이 여기서 조각을 오려 쓴다. bare = 성문 앞뜰 바닥을 비운다 (게임의 길이 보이게) */
function keepSample(dir, bare = false) {
  const text = readFileSync(join(dir, 'fortified keep header map.tmx'), 'utf8');
  const at = (tag, k) => tag.match(new RegExp(` ${k}="([^"]*)"`))?.[1]?.replace('&amp;', '&');
  const map = text.match(/<map [^>]*>/)[0], W = +at(map, 'width'), H = +at(map, 'height');
  const sets = [...text.matchAll(/<tileset [^>]*>/g)].map(([tag]) => {
    const x = readFileSync(join(dir, at(tag, 'source')), 'utf8'), head = x.match(/<tileset [^>]*>/)[0], name = at(head, 'name');
    return { first: +at(tag, 'firstgid'), name, tw: +at(head, 'tilewidth'), th: +at(head, 'tileheight'), cols: +at(head, 'columns'), file: join(dir, 'TSX files', at(x.match(/<image [^>]*>/)[0], 'source')) };
  });
  const out = new PNG({ width: W * 16, height: H * 16 });
  out.data.fill(0);
  for (const [, head, body] of text.matchAll(/<layer ([^>]*)>([\s\S]*?)<\/layer>/g)) {
    if (/collision/i.test(at(` ${head}`, 'name'))) continue;
    const [, how, raw] = body.match(/<data ([^>]*)>([\s\S]*?)<\/data>/);
    let ids;
    if (/csv/.test(how)) ids = raw.trim().split(',').map(Number);
    else {
      const z = Buffer.from(raw.trim(), 'base64'), u = /zstd/.test(how) ? zlib.zstdDecompressSync(z) : /gzip/.test(how) ? zlib.gunzipSync(z) : zlib.inflateSync(z);
      ids = Array.from({ length: u.length / 4 }, (_, i) => u.readUInt32LE(i * 4));
    }
    ids.forEach((gid, i) => {
      const id = gid & 0x0fffffff, set = id ? sets.filter((s) => s.first <= id).at(-1) : null;
      if (!set || /collision|grass/.test(set.name)) return; // 견본의 여름 풀밭은 빼서 계절마다 제 땅이 보인다
      const cx = i % W, cy = Math.floor(i / W);
      if (bare && /exterior/.test(set.name) && COURT_FLOOR.has(id - set.first) && ((cx >= 12 && cx < 37 && cy >= 5) || cy >= 14)) return;
      set.png ??= PNG.sync.read(readFileSync(set.file));
      const k = id - set.first, sx = (k % set.cols) * set.tw, sy = Math.floor(k / set.cols) * set.th, dx = (i % W) * 16, dy = Math.floor(i / W) * 16 + 16 - set.th;
      for (let y = 0; y < set.th; y++) for (let x = 0; x < set.tw; x++) {
        const px = dx + x, py = dy + y, s = ((sy + y) * set.png.width + sx + (gid >>> 31 ? set.tw - 1 - x : x)) * 4;
        if (px >= 0 && py >= 0 && px < out.width && py < out.height && set.png.data[s + 3]) set.png.data.copy(out.data, (py * out.width + px) * 4, s, s + 4);
      }
    });
  }
  return out;
}

/** 오린 견본 전부: [이름, 그림]. h1~h9·st는 색 번호가 붙고(@h6v2), 폐허는 @ruin-h2, 닭장은 @coopS·@coopL·@coopW, 성채는 @keep */
export function manaSamples(packs) {
  const home = join(packs, 'Iconic Homestead 2.1'), read = (...p) => PNG.sync.read(readFileSync(join(...p)));
  const sheets = [read(home, 'iconic_homestead v1.png'), ...[2, 3, 4].map((v) => read(home, 'alt palettes', `iconic_homestead v${v}.png`))];
  // 집에 쓰인 색과, 색판마다 같은 자리의 색
  const house = new Set(), swap = sheets.map(() => new Map());
  for (let y = 0; y < 448; y++) for (let x = 0; x < sheets[0].width; x++) {
    const i = (y * sheets[0].width + x) * 4;
    if (sheets[0].data[i + 3] < 255) continue;
    const c = rgb(sheets[0].data, i);
    if (!(x > 570 && y > 420)) house.add(c);
    for (let v = 1; v < 4; v++) if (!swap[v].has(c)) swap[v].set(c, rgb(sheets[v].data, i));
  }
  const out = new Map();
  for (const [name, file] of Object.entries(MOCKUPS)) {
    const src = read(home, 'mockups', `${file}.png`), w = name === 'st' ? 288 : src.width, h = src.height, bg = new Uint8Array(w * h), todo = [];
    const [kx, ky, kw, kh] = SHADED[name] ?? [0, 0, 0, 0];
    const push = (x, y) => {
      const i = y * w + x;
      if (x >= kx && y >= ky && x < kx + kw && y < ky + kh) return;
      if (x < 0 || y < 0 || x >= w || y >= h || bg[i] || house.has(rgb(src.data, (y * src.width + x) * 4))) return;
      bg[i] = 1;
      todo.push(i);
    };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (todo.length) { const i = todo.pop(), x = i % w, y = (i / w) | 0; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
    const box = largest(bg, w, h);
    for (let v = 0; v < 4; v++) {
      const png = new PNG({ width: box.w, height: box.h });
      png.data.fill(0);
      for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) {
        const X = box.x0 + x, Y = box.y0 + y;
        if (!box.keep(Y * w + X)) continue;
        const c = rgb(src.data, (Y * src.width + X) * 4), n = v ? swap[v].get(c) ?? c : c;
        png.data.set([n >> 16, (n >> 8) & 255, n & 255, 255], (y * box.w + x) * 4);
      }
      out.set(`@${name}v${v + 1}`, png);
    }
  }
  const broken = [read(home, 'iconic homestead burnt ruins v1.png'), read(home, 'iconic homestead ruins v1.png')];
  for (const name of ['h2', 'h3', 'h4']) out.set(`@ruin-${name}`, ruin(out.get(`@${name}v1`), broken));
  const coops = read(packs, 'Livestock Accessories', 'chicken coop samples.png');
  for (const [name, sx, sy, w, h] of [['coopL', 144, 96, 80, 100], ['coopW', 16, 96, 112, 68]]) {
    const png = new PNG({ width: w, height: h }), back = (sy * coops.width + sx + w - 1) * 4, plain = coops.data[back + 3] ? rgb(coops.data, back) : -1;
    png.data.fill(0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((sy + y) * coops.width + sx + x) * 4;
      if (coops.data[i + 3] && rgb(coops.data, i) !== plain) coops.data.copy(png.data, (y * w + x) * 4, i, i + 4);
    }
    out.set(`@${name}`, png);
  }
  // 학교 닭장: 가장 작은 견본. 계단이 벽보다 넉 점 내려와 있어 3×4칸의 바닥에 맞춘다
  const small = new PNG({ width: 48, height: 64 });
  small.data.fill(0);
  for (let y = 0; y < 52; y++) coops.data.copy(small.data, (y + 12) * 48 * 4, ((32 + y) * coops.width + 16) * 4, ((32 + y) * coops.width + 64) * 4);
  out.set('@coopS', small);
  out.set('@keep', keepSample(join(packs, 'Fortified Keep 1.3', 'sample maps')));
  out.set('@keepBare', keepSample(join(packs, 'Fortified Keep 1.3', 'sample maps'), true));
  return out;
}
