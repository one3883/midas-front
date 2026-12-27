// 도서관 그림 가운데 팩 조각을 겹쳐야 완성되는 것: 비스듬한 계단과 유리 진열장 (Grand Library 2.2).
// '@libStair' 같은 이름의 시트가 되어 render/manaRooms.ts가 쓴다. pack-mana.mjs가 부른다.
import pngjs from 'pngjs';
const { PNG } = pngjs;
const T = 16;
function sheet(src, w, h) {
  const png = new PNG({ width: w * T, height: h * T });
  png.data.fill(0);
  /** 팩의 [칸 x, y, 너비, 높이]를 (x, y)점에 얹는다. 반투명한 유리는 밑그림과 섞는다 */
  const lay = ([sx, sy, a, b], x, y) => {
    for (let j = 0; j < b * T; j++) for (let i = 0; i < a * T; i++) {
      const f = ((sy * T + j) * src.width + sx * T + i) * 4, alpha = src.data[f + 3] / 255;
      if (!alpha || x + i < 0 || y + j < 0 || x + i >= png.width || y + j >= png.height) continue;
      const k = ((y + j) * png.width + x + i) * 4, was = (png.data[k + 3] / 255) * (1 - alpha), all = alpha + was;
      for (let n = 0; n < 3; n++) png.data[k + n] = Math.round((src.data[f + n] * alpha + png.data[k + n] * was) / all);
      png.data[k + 3] = Math.round(all * 255);
    }
  };
  return { png, lay };
}
const GEM = { red: [9, 6, 1, 1], blue: [10, 6, 1, 1], green: [9, 7, 1, 1], gold: [10, 7, 1, 1], map: [7, 6, 2, 1], shard: [6, 7, 1, 1], shard2: [7, 7, 1, 1], shard3: [8, 7, 1, 1] };
/** 아래층에서 오른쪽 위로 오르는 계단. 무늬가 한 칸 옆·한 칸 위로 되풀이되므로 모자란 윗줄은 왼쪽 아래 칸을 이어 쓴다 */
function stair(src) {
  const { png, lay } = sheet(src, 6, 7);
  for (let x = 0; x < 5; x++) for (let y = 0; y < 7; y++) {
    let c = x, r = 9 + y;
    while (r < 12) { c--; r++; }
    if (c >= 0) lay([c, r, 1, 1], x * T, y * T);
  }
  // 맨 오른쪽 아치를 받치는 기둥
  const post = sheet(src, 1, 4);
  post.lay([4, 12, 1, 4], 0, 0);
  for (let y = 0; y < 4 * T; y++) for (let x = 0; x < 8; x++) post.png.data.copy(png.data, ((y + 3 * T) * png.width + 5 * T + x) * 4, (y * T + x) * 4, (y * T + x) * 4 + 4);
  return png;
}
/** 진열장: 치마판 위에 붉은 천, 그 위에 물건, 맨 위에 유리 */
function showcase(src, w, h, skirt, velvet, glass, goods) {
  const { png, lay } = sheet(src, w, h);
  lay(skirt, 0, (h - 1) * T);
  for (const [cut, x, y] of velvet) lay(cut, x, y);
  for (const [name, x, y] of goods) lay(GEM[name], x, y);
  lay(glass, 0, 0);
  return png;
}
export function libraryArt(sheets, read) {
  const src = read('Grand Library 2.2/grand library v01');
  const wide = (goods) => showcase(src, 3, 3, [8, 11, 3, 1], [[[7, 2, 3, 1], 0, 4], [[7, 2, 3, 1], 0, 16]], [7, 0, 3, 2], goods);
  const small = (goods) => showcase(src, 1, 3, [11, 10, 1, 1], [[[7, 5, 1, 1], 0, 4], [[7, 5, 1, 1], 0, 16]], [7, 3, 1, 2], goods);
  const art = {
    libStair: stair(src),
    libCaseGems: wide([['red', 2, 13], ['blue', 16, 13], ['green', 31, 13]]),
    libCaseMap: wide([['map', 1, 12], ['shard3', 31, 13]]),
    libCaseTall: showcase(src, 1, 4, [11, 10, 1, 1], [[[8, 3, 1, 3], 0, 1]], [9, 3, 1, 3], [['shard', 0, 6], ['gold', 0, 19], ['shard2', 0, 31]]),
    libCaseBlue: small([['blue', 0, 13]]), libCaseGold: small([['gold', 0, 13]]),
  };
  for (const [name, png] of Object.entries(art)) sheets.set(`@${name}`, png);
}
