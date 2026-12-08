// 가게마다 문 곁에 영업시간 팻말을 세운다. 사용: node scripts/place-shop-hours.mjs [--dry]
//
// 가게 목록과 시간은 data/shopHours.json에 있다. 팻말 글은 게임이 그 파일에서 읽는다(rules/shops.ts).
// 그림은 Towns 소품 시트의 작은 글씨 안내판(2×2, 18~19열 11~12행)이고 `울타리·우물·장터` 레이어에 찍는다(지나갈 수 없다).
// `장소와 출입구`에 type="hours", 이름 "<가게> 영업시간" 점을 더한다. 점은 2×2 그림의 왼쪽 아래 칸이다.
// 자리: 문 둘레 풀밭이나 광장 바닥 2×2 가운데 문에서 가장 가까운 곳. 흙길과 문 앞 세 칸 너비는 막지 않는다.
// 다시 돌리면 예전 영업시간 팻말을 지우고 새로 놓는다. 끝나면 build-paper-map.mjs도 다시 돌린다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const TMX = join(here, '..', '..', '등잔주-Tiled', '등잔주-광장마을.tmx');
const SHOPS = JSON.parse(readFileSync(join(here, '..', 'data', 'shopHours.json'), 'utf8'));
const dry = process.argv.includes('--dry');
let src = readFileSync(TMX, 'utf8');
const W = Number(src.match(/<map\b[^>]*\bwidth="(\d+)"/)[1]), H = Number(src.match(/<map\b[^>]*\bheight="(\d+)"/)[1]), REACH = 6;
const L = {};
for (const m of src.matchAll(/<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">([^]*?)<\/data>/g)) {
  L[m[1]] = m[2].trim().split(/[^0-9]+/).map(Number);
}
const PROPS = '울타리·우물·장터';
const TOWN_PROPS = Number(src.match(/<tileset firstgid="([0-9]+)" name="Minifantasy_TownsProps"/)[1]);
const BOARD = [[0, 0, 18 + 11 * 28], [1, 0, 19 + 11 * 28], [0, 1, 18 + 12 * 28], [1, 1, 19 + 12 * 28]].map(([dx, dy, t]) => [dx, dy, TOWN_PROPS + t]);
const I = (x, y) => y * W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const objects = () => [...src.matchAll(/<object id="([0-9]+)" name="([^"]*)" type="([^"]*)" x="([0-9.]+)" y="([0-9.]+)"/g)]
  .map((m) => ({ id: +m[1], name: m[2], type: m[3], x: Math.floor(+m[4] / 8), y: Math.floor(+m[5] / 8) }));

// 예전 영업시간 팻말 지우기
for (const o of objects().filter((o) => o.type === 'hours')) {
  for (const [dx, dy, g] of BOARD) if (inMap(o.x + dx, o.y + dy - 1) && L[PROPS][I(o.x + dx, o.y + dy - 1)] === g) L[PROPS][I(o.x + dx, o.y + dy - 1)] = 0;
}
src = src.replace(/<object id="[0-9]+" name="[^"]*" type="hours"[^>]*><point\/><\/object>\r?\n?/g, '');

const road = (x, y) => inMap(x, y) && L['흙길'][I(x, y)] > 0;
const court = (x, y) => inMap(x, y) && L['광장과 뜰'][I(x, y)] > 0;
// 그림을 세울 수 있는 칸: 흙길이 아니고, 건물·물·밭·소품·나무·밑동이 없다 (광장 바닥은 괜찮다)
const BLOCKERS = ['미다스 강과 강기슭', '흙길', '경작지', '건물과 풍차', PROPS, '충돌', '숲 뒤줄', '숲 가운데줄', '숲 앞줄', '나무와 들꽃'];
const free = (x, y) => inMap(x, y) && x >= 8 && BLOCKERS.every((n) => !L[n][I(x, y)]);
const walkable = (x, y) => inMap(x, y) && (free(x, y) || road(x, y) || court(x, y)) && !L[PROPS][I(x, y)];

const doors = objects().filter((o) => o.type === 'door');
const placed = [], missing = [];
for (const shop of SHOPS) {
  const d = doors.find((o) => o.name === shop.name);
  if (!d) { missing.push(`${shop.name}(문 표식 없음)`); continue; }
  // 게임(map.ts room)처럼 문을 건물 앞벽 칸으로 올린다
  let dy = d.y;
  for (let k = 0; k <= 2; k++) if (L['건물과 풍차'][I(d.x, d.y - k)]) { dy = d.y - k; break; }
  const door = { x: d.x, y: dy };
  let best = null, bestD = Infinity;
  // 문 둘레가 흙길·골목으로 꽉 찬 가게는 조금 더 멀리 본다 (골목에 세우면 폭 3칸이 좁아진다)
  for (let reach = REACH; reach <= REACH + 6 && !best; reach += 2)
  for (let y = door.y - 2; y <= door.y + reach; y++) for (let x = door.x - reach; x <= door.x + reach; x++) {
    // (x, y) = 팻말 왼쪽 아래 칸. 그림은 (x..x+1, y-1..y)
    const cells = [[x, y - 1], [x + 1, y - 1], [x, y], [x + 1, y]];
    if (!cells.every(([cx, cy]) => free(cx, cy) || court(cx, cy))) continue;
    if (cells.some(([cx, cy]) => L[PROPS][I(cx, cy)] || placed.some((p) => p.x <= cx && cx <= p.x + 1 && p.y - 1 <= cy && cy <= p.y))) continue;
    // 문 앞 세 칸 너비(문 아래 줄부터)는 비워 둔다
    if (cells.some(([cx, cy]) => Math.abs(cx - door.x) <= 1 && cy > door.y)) continue;
    // 팻말 앞(아래 또는 양옆)에 설 칸이 있어야 읽을 수 있다
    if (![[x, y + 1], [x + 1, y + 1], [x - 1, y], [x + 2, y]].some(([cx, cy]) => walkable(cx, cy))) continue;
    const dist = Math.max(Math.abs(x + 0.5 - door.x), Math.abs(y - 0.5 - door.y)) + (y < door.y ? 2 : 0);
    if (dist < bestD) { bestD = dist; best = { x, y }; }
  }
  if (best) placed.push({ ...best, shop: shop.name, door });
  else missing.push(shop.name);
}

console.log(`영업시간 팻말 ${placed.length}개${missing.length ? `, 못 세운 곳: ${missing.join(', ')}` : ''}`);
for (const p of placed) console.log(`  ${p.shop}: 팻말 (${p.x},${p.y}) ← 문 (${p.door.x},${p.door.y})`);
if (dry) process.exit(0);

let nextId = Number(src.match(/nextobjectid="([0-9]+)"/)[1]);
const lines = [];
for (const p of placed) {
  for (const [dx, dy, g] of BOARD) L[PROPS][I(p.x + dx, p.y + dy - 1)] = g;
  lines.push(`<object id="${nextId++}" name="${p.shop} 영업시간" type="hours" x="${p.x * 8 + 4}" y="${p.y * 8 + 4}"><point/></object>`);
}
const eol = src.includes('\r\n') ? '\r\n' : '\n';
src = src.replace(/(<objectgroup id="[0-9]+" name="장소와 출입구"[^>]*>[^]*?)(<\/objectgroup>)/, (_, body, close) => body + lines.join(eol) + eol + close);
src = src.replace(/nextobjectid="[0-9]+"/, `nextobjectid="${nextId}"`);
src = src.replace(new RegExp(`(<layer id="[0-9]+" name="${PROPS}"[^>]*><data encoding="csv">)([^]*?)(</data>)`), (_, open, body, close) => {
  let i = 0;
  return open + body.replace(/[0-9]+/g, () => String(L[PROPS][i++])) + close;
});
writeFileSync(TMX, src);
console.log('저장했다.');
